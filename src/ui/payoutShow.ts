/**
 * **The payout show**: a card that pays once is shown paying.
 *
 * The user, 2026-12-16: one-time payouts are invisible, so the cards that give
 * them do not feel worth a chair. The council is closed when a payout fires,
 * so the card comes to the player: a copy of the real card face appears at the
 * place of the event, counts the payout up on its own pay plate, and sends the
 * yield to the thing it paid (a bank in the top bar, a town's build, the draft
 * button). If the payout finished something, a plate at that thing says so and
 * names the card.
 *
 * This module only draws. The caller says what paid, how much, where it
 * happened and what it paid into. Nothing here reads the game state, and
 * nothing here takes a click: the layer ignores the pointer.
 *
 * With "reduce motion" set, the card fades in with its final figure and fades
 * out, and nothing flies.
 */

import type { OrderId } from '../sim/statecraftData';
import { element } from './dom';
import type { YieldKey } from './figures';
import { orderFaceNode, plateFigureNode } from './orderFace';
import { yieldMarkNode } from './yieldMark';
import './payoutShow.css';

/** A point in the viewport, in CSS pixels. */
export interface PayoutPoint {
  x: number;
  y: number;
}

/** What a payout finished, said at the thing it finished. */
export interface PayoutResult {
  /** The plate stands above this element. */
  anchor: HTMLElement;
  /** "Granary finished", "Draft ready". */
  title: string;
  /** "by The Army Contractors · 3 turns early". */
  by: string;
  /** Called when the plate appears, for a caller that lights the anchor. */
  onShown?: () => void;
}

/** One card paying once. */
export interface PayoutEvent {
  card: OrderId;
  voice: YieldKey;
  amount: number;
  /** Where the event happened. The card stands above this point. */
  origin: PayoutPoint;
  /** What the payout went into. Null sends nothing: the card only counts. */
  target: HTMLElement | null;
  result?: PayoutResult;
}

export interface PayoutShowOptions {
  /** A line above a row of cards, such as "Since your last turn". */
  heading?: string;
  /** A line under the row for the payouts that are not shown as cards. */
  more?: string;
}

export interface PayoutShow {
  /**
   * Plays the events. One event stands at its own origin. Several stand in a
   * row at the top of the map and fire one after another.
   */
  play(events: readonly PayoutEvent[], options?: PayoutShowOptions): void;
  /** Removes everything on the layer now. */
  clear(): void;
  dispose(): void;
}

// The timeline of one card, in milliseconds from the moment it appears.
const CARD_IN = 460;
const COUNT_FROM = 360;
const COUNT_FOR = 620;
const SEND_AT = 1180;
const TOKEN_FLIGHT = 640;
const TOKEN_GAP = 55;
const TOKENS = 7;
const CARD_OUT_AT = 2000;
const CARD_OUT = 420;
const RESULT_AT = 2150;
const RESULT_STAYS = 3600;
/** The gap between two cards of one row. */
const ROW_GAP = 560;

const CARD_WIDTH = 200;
/** An Order face is 21 by 25.8 em (`orderFace.css`). */
const CARD_HEIGHT = (CARD_WIDTH * 25.8) / 21;

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function centreOf(node: HTMLElement): PayoutPoint {
  const box = node.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

export function createPayoutShow(): PayoutShow {
  const layer = element('div', 'payout-layer');
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  let timers: number[] = [];
  let frames: number[] = [];
  let lit: HTMLElement[] = [];

  function later(ms: number, run: () => void): void {
    timers.push(window.setTimeout(run, ms));
  }

  function clear(): void {
    for (const timer of timers) window.clearTimeout(timer);
    for (const frame of frames) window.cancelAnimationFrame(frame);
    for (const node of lit) node.classList.remove('payout-hit');
    timers = [];
    frames = [];
    lit = [];
    layer.replaceChildren();
  }

  /** The figure on the card's own pay plate, counted from zero to the amount. */
  function countUp(face: HTMLElement, event: PayoutEvent): void {
    const start = performance.now();
    let shown = -1;
    const step = (): void => {
      const part = Math.min(1, (performance.now() - start) / COUNT_FOR);
      // Ease out, so the last few figures land slowly enough to read.
      const value = Math.round(event.amount * (1 - (1 - part) ** 3));
      if (value !== shown) {
        shown = value;
        face.querySelector('.of-pay-fig')?.replaceWith(plateFigureNode({ voice: event.voice, amount: value }));
      }
      if (part < 1) frames.push(window.requestAnimationFrame(step));
      else face.querySelector('.of-pay')?.classList.add('is-counted');
    };
    step();
  }

  /** The yield's marks fly from the card's plate to the target, on an arc. */
  function sendTokens(from: PayoutPoint, to: PayoutPoint, voice: YieldKey): void {
    for (let n = 0; n < TOKENS; n++) {
      const across = element('span', 'payout-token');
      across.dataset.voice = voice;
      across.style.left = `${from.x}px`;
      across.style.top = `${from.y}px`;
      const rise = element('span', 'payout-token-disc');
      rise.append(yieldMarkNode(voice));
      across.append(rise);
      layer.append(across);
      const timing = { duration: TOKEN_FLIGHT, delay: n * TOKEN_GAP, fill: 'both' as const };
      // Two moves make the arc: a steady one across, and one up or down that
      // first pulls back. A small spread at the start keeps the marks apart.
      const spread = (n - (TOKENS - 1) / 2) * 7;
      across.animate(
        [
          { transform: `translateX(${spread}px)`, opacity: 0 },
          { opacity: 1, offset: 0.1 },
          { opacity: 1, offset: 0.9 },
          { transform: `translateX(${to.x - from.x}px)`, opacity: 0 },
        ],
        { ...timing, easing: 'linear' },
      );
      rise.animate([{ transform: 'translateY(0) scale(1)' }, { transform: `translateY(${to.y - from.y}px) scale(0.7)` }], {
        ...timing,
        easing: 'cubic-bezier(0.45, -0.6, 0.85, 0.55)',
      });
      later(n * TOKEN_GAP + TOKEN_FLIGHT + 40, () => across.remove());
    }
  }

  /** The target takes the payout: it lifts once, and the amount shows under it. */
  function hit(event: PayoutEvent, target: HTMLElement): void {
    target.classList.remove('payout-hit');
    // Reading a layout figure restarts the animation when the class returns.
    void target.offsetWidth;
    target.classList.add('payout-hit');
    lit.push(target);
    later(900, () => target.classList.remove('payout-hit'));
    const box = target.getBoundingClientRect();
    const chip = plateFigureNode({ voice: event.voice, amount: event.amount }, 'payout-delta');
    chip.style.left = `${box.left + box.width / 2}px`;
    chip.style.top = `${box.bottom + 6}px`;
    layer.append(chip);
    later(2400, () => chip.remove());
  }

  function showResult(result: PayoutResult): void {
    const box = result.anchor.getBoundingClientRect();
    const plate = element('div', 'payout-result');
    plate.append(element('b', 'payout-result-title', result.title), element('span', 'payout-result-by', result.by));
    layer.append(plate);
    // Above the anchor when there is room, and under it when there is not.
    const above = box.top - plate.offsetHeight - 12;
    const top = above > 72 ? above : box.bottom + 12;
    const half = plate.offsetWidth / 2;
    const left = Math.min(window.innerWidth - half - 12, Math.max(half + 12, box.left + box.width / 2));
    plate.style.left = `${left}px`;
    plate.style.top = `${top}px`;
    plate.classList.add('is-shown');
    result.onShown?.();
    later(RESULT_STAYS, () => plate.classList.add('is-leaving'));
    later(RESULT_STAYS + 500, () => plate.remove());
  }

  function playCard(event: PayoutEvent, at: PayoutPoint, delay: number): void {
    const still = reducedMotion();
    later(delay, () => {
      const holder = element('div', 'payout-card');
      holder.style.left = `${at.x}px`;
      holder.style.top = `${at.y}px`;
      const ring = element('span', 'payout-ring');
      const face = orderFaceNode(event.card, {
        where: 'played',
        plate: { kind: 'pays', figures: [{ voice: event.voice, amount: still ? event.amount : 0 }] },
      });
      holder.append(ring, face);
      layer.append(holder);
      if (still) {
        holder.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' });
      } else {
        holder.animate(
          [
            { opacity: 0, transform: 'translate(-50%, -100%) translateY(28px) scale(0.55) rotate(-9deg)' },
            { opacity: 1, transform: 'translate(-50%, -100%) translateY(-7px) scale(1.06) rotate(3deg)', offset: 0.6 },
            { opacity: 1, transform: 'translate(-50%, -100%)' },
          ],
          { duration: CARD_IN, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)', fill: 'both' },
        );
        ring.animate([{ opacity: 0.9, transform: 'scale(0.5)' }, { opacity: 0, transform: 'scale(2.2)' }], {
          duration: 720,
          delay: 140,
          easing: 'ease-out',
          fill: 'both',
        });
        later(COUNT_FROM, () => countUp(face, event));
      }
      const target = event.target;
      if (target !== null) {
        later(SEND_AT, () => {
          if (!target.isConnected) return;
          const plate = face.querySelector<HTMLElement>('.of-pay') ?? face;
          if (!still) sendTokens(centreOf(plate), centreOf(target), event.voice);
          later(still ? 0 : TOKEN_FLIGHT, () => hit(event, target));
        });
      }
      later(CARD_OUT_AT, () => {
        const to = target !== null && target.isConnected ? centreOf(target) : at;
        const dx = still ? 0 : (to.x - at.x) * 0.22;
        const dy = still ? 0 : (to.y - (at.y - CARD_HEIGHT / 2)) * 0.22;
        holder.animate(
          [
            { opacity: 1, transform: 'translate(-50%, -100%)' },
            { opacity: 0, transform: `translate(-50%, -100%) translate(${dx}px, ${dy}px) scale(${still ? 1 : 0.35})` },
          ],
          { duration: CARD_OUT, easing: 'ease-in', fill: 'both' },
        );
        later(CARD_OUT + 20, () => holder.remove());
      });
      const result = event.result;
      if (result !== undefined) later(RESULT_AT, () => result.anchor.isConnected && showResult(result));
    });
  }

  function play(events: readonly PayoutEvent[], options: PayoutShowOptions = {}): void {
    clear();
    if (events.length === 0) return;
    const top = 76;
    if (events.length === 1 && options.heading === undefined) {
      const event = events[0]!;
      // The card's foot stands a little above the place of the event, and the
      // whole card stays on the screen and under the top bar.
      const x = Math.min(window.innerWidth - CARD_WIDTH / 2 - 12, Math.max(CARD_WIDTH / 2 + 12, event.origin.x));
      const y = Math.min(window.innerHeight - 24, Math.max(top + CARD_HEIGHT, event.origin.y - 34));
      playCard(event, { x, y }, 0);
      return;
    }
    const gap = 26;
    const width = events.length * CARD_WIDTH + (events.length - 1) * gap;
    const left = (window.innerWidth - width) / 2;
    const foot = top + 44 + CARD_HEIGHT;
    if (options.heading !== undefined) {
      const heading = element('div', 'payout-heading', options.heading);
      heading.style.top = `${top}px`;
      layer.append(heading);
      later(events.length * ROW_GAP + CARD_OUT_AT + CARD_OUT, () => heading.classList.add('is-leaving'));
    }
    events.forEach((event, index) => {
      playCard(event, { x: left + CARD_WIDTH / 2 + index * (CARD_WIDTH + gap), y: foot }, index * ROW_GAP);
    });
    if (options.more !== undefined) {
      const words = options.more;
      later((events.length - 1) * ROW_GAP + CARD_OUT_AT, () => {
        const more = element('div', 'payout-more', words);
        more.style.top = `${top + 44 + CARD_HEIGHT / 2}px`;
        layer.append(more);
        later(2600, () => more.classList.add('is-leaving'));
        later(3100, () => more.remove());
      });
    }
  }

  return {
    play,
    clear,
    dispose: () => {
      clear();
      layer.remove();
    },
  };
}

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

import { plateFor } from './orderPrints';
import { doctrineDef, isDoctrineId, isGovernmentId, orderDef } from '../sim/statecraftData';
import { governmentPaintingUrl } from './governmentPaintings';
import { element } from './dom';
import type { YieldKey } from './figures';
import { type OrderFaceId, type PlateVoice, orderFaceNode, plateFigureNode } from './orderFace';
import { yieldMarkNode } from './yieldMark';
import './payoutShow.css';

/** A point in the viewport, in CSS pixels. */
export interface PayoutPoint {
  x: number;
  y: number;
}

/**
 * A place on the screen: an element, or a function that says where a thing on
 * the map is now. The function may answer a point that is off the screen. The
 * yield then flies toward it and leaves the screen, and what would stand at
 * the place stands at the nearest edge.
 */
export type PayoutPlace = HTMLElement | (() => PayoutPoint | null);

/** What a payout finished, said at the thing it finished. */
export interface PayoutResult {
  /** The plate stands above this place. */
  anchor: PayoutPlace;
  /** One word over the title: "Finished", "Opened". */
  eyebrow: string;
  /** The thing: "Granary", "A new draft". */
  title: string;
  /** The card that did it, by name. */
  by: string;
  /** A short figure line under the card's name: "3 turns early · Tarsus". */
  detail?: string;
  /** Called when the plate appears, for a caller that lights the anchor. */
  onShown?: () => void;
}

// Payouts can also come from adopting a government or holding a Doctrine.
export function payoutArt(card: OrderFaceId) {
  if (isGovernmentId(card)) {
    const painting = governmentPaintingUrl(card);
    return painting ? {land:`url("${painting}")`,mark:undefined} : plateFor(card,null,true,'rare','sun');
  }
  if (isDoctrineId(card)) return plateFor(card,doctrineDef(card).decks[0],true,'rare','sun');
  const def = orderDef(card);
  return plateFor(card,def.decks[0],true,def.rarity);
}

/** One card paying once. */
export interface PayoutEvent {
  card: OrderFaceId;
  voice: YieldKey;
  amount: number;
  /** Where the event happened. The card stands above this point. */
  origin: PayoutPoint;
  /** What the payout went into. Null sends nothing: the card only counts. */
  target: PayoutPlace | null;
  result?: PayoutResult;
}

export interface PayoutShowOptions {
  /** A line above a row of cards, such as "Since your last turn". */
  heading?: string;
  /** A line under the row for the payouts that are not shown as cards. */
  more?: string;
}

/**
 * A card that grows, shown growing. A scaling card reads a count (towns
 * founded, units trained, trading posts). When the count moves, a small plate
 * at the place of the event names the card and shows its figure change.
 */
export interface ScalerTick {
  /** The card's name. */
  name: string;
  /** The card's figure before the event, as the card prints it: "+8%". */
  from: string;
  /** The figure after the event: "+10%". */
  to: string;
  /** The yield or meter the figure is in. It sets the ink and the mark. */
  voice?: PlateVoice;
  /**
   * For a card that pays in steps ("for every three trading posts"): how far
   * the count is toward the next step, after the event. The figure changes
   * only when `have` reaches `need`.
   */
  progress?: { have: number; need: number };
}

export interface PayoutShow {
  /**
   * Shows scaling cards growing, at the place of the event. Much shorter than
   * a payout: nothing flies and no card face appears. It does not remove a
   * payout that is playing.
   */
  tick(ticks: readonly ScalerTick[], origin: PayoutPoint): void;
  /**
   * Plays the events. One event stands at its own origin. Several stand in a
   * row at the top of the map and fire one after another.
   */
  play(events: readonly PayoutEvent[], options?: PayoutShowOptions): void;
  /** Removes everything on the layer now. */
  clear(): void;
  dispose(): void;
}

// The timeline of one card, in milliseconds from the moment it appears. The
// user asked for the first timings to run a fifth faster, and for the card to
// leave much faster than that (2026-12-16).
const CARD_IN = 370;
const COUNT_FROM = 290;
const COUNT_FOR = 500;
const SEND_AT = 940;
const TOKEN_FLIGHT = 510;
const TOKEN_GAP = 44;
const TOKENS = 7;
const CARD_OUT_AT = 1600;
const CARD_OUT = 170;
const RESULT_AT = 1700;
const RESULT_STAYS = 3400;
/** The gap between two cards of one row. */
const ROW_GAP = 450;
/** How far inside the screen's edge a thing for an off-screen place stands. */
const EDGE = 18;
/** The top bar's height and a little air: nothing of the show stands above this. */
const TOP = 76;

// The timeline of one scaler plate. The user asked for a very short animation
// (2026-12-17), so the whole of it is about a second.
const TICK_IN = 130;
const TICK_ROLL_AT = 240;
const TICK_OUT_AT = 1000;
const TICK_OUT = 160;
/** The gap between two plates of one event, in time and in height. */
const TICK_GAP = 90;
const TICK_STEP = 50;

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

/** A place as it is now: its box, and whether its middle is on the screen. */
interface Placed {
  centre: PayoutPoint;
  top: number;
  bottom: number;
  onScreen: boolean;
  node: HTMLElement | null;
}

function locate(place: PayoutPlace): Placed | null {
  if (typeof place === 'function') {
    const point = place();
    if (point === null) return null;
    const onScreen = point.x >= 0 && point.x <= window.innerWidth && point.y >= TOP && point.y <= window.innerHeight;
    return { centre: point, top: point.y, bottom: point.y, onScreen, node: null };
  }
  if (!place.isConnected) return null;
  const box = place.getBoundingClientRect();
  return { centre: centreOf(place), top: box.top, bottom: box.bottom, onScreen: true, node: place };
}

/** The nearest point that is on the screen, a little inside its edge. */
function insideScreen(point: PayoutPoint, margin: number): PayoutPoint {
  return {
    x: Math.min(window.innerWidth - margin, Math.max(margin, point.x)),
    y: Math.min(window.innerHeight - margin, Math.max(TOP + margin, point.y)),
  };
}

/** Fades a line out and removes it. */
function leave(node: HTMLElement): void {
  const fade = node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-in', fill: 'forwards' });
  fade.onfinish = () => node.remove();
}

export function createPayoutShow(): PayoutShow {
  const layer = element('div', 'payout-layer');
  layer.setAttribute('aria-hidden', 'true');
  // The Scaler plates have a layer and timers of their own, so a payout that
  // starts while a plate is up does not remove it.
  const tickLayer = element('div', 'payout-layer');
  tickLayer.setAttribute('aria-hidden', 'true');
  document.body.append(layer, tickLayer);
  let tickTimers: number[] = [];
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

  /**
   * The target takes the payout: it lifts once, and the amount shows under it.
   * A target that is off the screen shows the amount at the nearest edge.
   */
  function hit(event: PayoutEvent, placed: Placed): void {
    const target = placed.node;
    if (target !== null) {
      target.classList.remove('payout-hit');
      // Reading a layout figure restarts the animation when the class returns.
      void target.offsetWidth;
      target.classList.add('payout-hit');
      lit.push(target);
      later(800, () => target.classList.remove('payout-hit'));
    }
    const chip = plateFigureNode({ voice: event.voice, amount: event.amount }, 'payout-delta');
    const at = placed.onScreen ? { x: placed.centre.x, y: placed.bottom + 8 } : insideScreen(placed.centre, EDGE + 22);
    chip.style.left = `${at.x}px`;
    chip.style.top = `${at.y}px`;
    layer.append(chip);
    later(2000, () => chip.remove());
  }

  function showResult(result: PayoutResult): void {
    const placed = locate(result.anchor);
    if (placed === null) return;
    const plate = element('div', 'payout-result gilt-frame');
    const by = element('span', 'payout-result-by');
    by.append('by ', element('i', undefined, result.by));
    plate.append(
      element('span', 'payout-result-eyebrow', result.eyebrow),
      element('b', 'payout-result-title', result.title),
      element('span', 'payout-result-orn'),
      by,
    );
    if (result.detail !== undefined) plate.append(element('span', 'payout-result-detail', result.detail));
    const notch = element('span', 'payout-result-notch');
    plate.append(notch);
    layer.append(plate);
    const half = plate.offsetWidth / 2;
    const height = plate.offsetHeight;
    let left: number;
    let top: number;
    if (placed.onScreen) {
      // Above the place when there is room, and under it when there is not.
      const above = placed.top - height - 16;
      const under = above <= TOP;
      top = under ? placed.bottom + 16 : above;
      if (under) plate.dataset.side = 'under';
      left = placed.centre.x;
    } else {
      // The place is off the screen: the plate stands at the nearest edge, with no notch.
      const near = insideScreen(placed.centre, EDGE);
      top = Math.min(window.innerHeight - height - EDGE, Math.max(TOP, near.y - height / 2));
      left = near.x;
      plate.dataset.side = 'edge';
    }
    left = Math.min(window.innerWidth - half - EDGE, Math.max(half + EDGE, left));
    plate.style.left = `${left}px`;
    plate.style.top = `${top}px`;
    // The notch keeps pointing at the place when the plate was pushed sideways.
    notch.style.left = `${Math.min(half * 2 - 18, Math.max(18, placed.centre.x - (left - half)))}px`;
    plate.classList.add('is-shown');
    result.onShown?.();
    later(RESULT_STAYS, () => plate.classList.add('is-leaving'));
    later(RESULT_STAYS + 420, () => plate.remove());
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
      const art = payoutArt(event.card);
      face.style.setProperty('--picture', art.mark || 'none');
      face.style.setProperty('--sky', art.land);
      face.querySelector('.of-sub')?.remove();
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
          const placed = locate(target);
          if (placed === null) return;
          const plate = face.querySelector<HTMLElement>('.of-pay') ?? face;
          if (!still) sendTokens(centreOf(plate), placed.centre, event.voice);
          // The amount lands where the place is when the marks arrive: the
          // camera may still be moving.
          later(still ? 0 : TOKEN_FLIGHT, () => hit(event, locate(target) ?? placed));
        });
      }
      later(CARD_OUT_AT, () => {
        const to = (target !== null ? locate(target)?.centre : undefined) ?? at;
        const dx = still ? 0 : (to.x - at.x) * 0.22;
        const dy = still ? 0 : (to.y - (at.y - CARD_HEIGHT / 2)) * 0.22;
        holder.animate(
          [
            { opacity: 1, transform: 'translate(-50%, -100%)' },
            { opacity: 0, transform: `translate(-50%, -100%) translate(${dx}px, ${dy}px) scale(${still ? 1 : 0.35})` },
          ],
          { duration: CARD_OUT, easing: 'cubic-bezier(0.5, 0, 1, 0.6)', fill: 'both' },
        );
        later(CARD_OUT + 20, () => holder.remove());
      });
      const result = event.result;
      if (result !== undefined) later(RESULT_AT, () => showResult(result));
    });
  }

  function clearTicks(): void {
    for (const timer of tickTimers) window.clearTimeout(timer);
    tickTimers = [];
    tickLayer.replaceChildren();
  }

  function tickPlate(tick: ScalerTick, at: PayoutPoint, delay: number): void {
    const still = reducedMotion();
    const later = (ms: number, run: () => void): void => {
      tickTimers.push(window.setTimeout(run, ms));
    };
    later(delay, () => {
      const plate = element('div', 'scaler-tick');
      if (tick.voice !== undefined) plate.dataset.voice = tick.voice;
      plate.style.left = `${at.x}px`;
      plate.style.top = `${at.y}px`;
      const progress = tick.progress;
      // A step card's figure changes only when the count reaches the step.
      const grows = progress === undefined || progress.have >= progress.need;
      const figure = element('b', 'scaler-tick-fig', still || !grows ? tick.to : tick.from);
      const row = element('span', 'scaler-tick-row');
      row.append(figure);
      if (tick.voice !== undefined) row.append(plateFigureNode({ voice: tick.voice, amount: 0 }).lastElementChild!);
      plate.append(element('span', 'scaler-tick-name', tick.name), row);
      let newest: HTMLElement | null = null;
      if (progress !== undefined) {
        const pips = element('span', 'scaler-tick-pips');
        for (let n = 1; n <= progress.need; n++) {
          const pip = element('i', n < progress.have || (still && n === progress.have) ? 'is-full' : undefined);
          if (n === progress.have) newest = pip;
          pips.append(pip);
        }
        plate.append(pips);
      }
      tickLayer.append(plate);
      plate.animate(
        still
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { opacity: 0, transform: 'translate(-50%, -100%) translateY(10px) scale(0.8)' },
              { opacity: 1, transform: 'translate(-50%, -100%)' },
            ],
        { duration: TICK_IN, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)', fill: 'both' },
      );
      if (!still) {
        later(TICK_ROLL_AT, () => {
          newest?.classList.add('is-full', 'is-new');
          if (!grows) return;
          figure.textContent = tick.to;
          plate.classList.add('is-grown');
        });
      }
      later(TICK_OUT_AT, () => {
        plate.animate(
          [
            { opacity: 1, transform: 'translate(-50%, -100%)' },
            { opacity: 0, transform: `translate(-50%, -100%) translateY(${still ? 0 : -8}px)` },
          ],
          { duration: TICK_OUT, easing: 'ease-in', fill: 'both' },
        );
        later(TICK_OUT + 20, () => plate.remove());
      });
    });
  }

  function tick(ticks: readonly ScalerTick[], origin: PayoutPoint): void {
    clearTicks();
    const x = Math.min(window.innerWidth - 110, Math.max(110, origin.x));
    // The lowest plate stands a little above the place of the event, and the
    // others stand above it. The whole stack stays under the top bar.
    const foot = Math.min(window.innerHeight - 24, Math.max(TOP + ticks.length * TICK_STEP, origin.y - 30));
    ticks.forEach((one, index) => tickPlate(one, { x, y: foot - index * TICK_STEP }, index * TICK_GAP));
  }

  function play(events: readonly PayoutEvent[], options: PayoutShowOptions = {}): void {
    clear();
    if (events.length === 0) return;
    const top = TOP;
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
      later((events.length - 1) * ROW_GAP + CARD_OUT_AT + CARD_OUT, () => leave(heading));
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
        later(2600, () => leave(more));
      });
    }
  }

  return {
    tick,
    play,
    clear: () => {
      clear();
      clearTicks();
    },
    dispose: () => {
      clear();
      clearTicks();
      layer.remove();
      tickLayer.remove();
    },
  };
}

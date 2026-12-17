/**
 * **The orders screen as a card table** (batch SS10, part 2;
 * `src/ui/statecraftScreen.ts`, `src/ui/orderLive.ts`,
 * `src/ui/statecraftScreen.css`). The board of record is
 * `docs/plans/mockups/scholars-study/orders-screen-final-board.html`.
 *
 * This suite has no DOM, so it checks the pure readings and reads the rest as
 * source:
 *
 *   1. what a card says it pays: the tablet and the live line by kind;
 *   2. the face takes its tablet from the caller's live reading, and falls back
 *      to the sentence's first figure where there is none;
 *   3. the sheet's frame, its head and its keys;
 *   4. no page or stylesheet of the screen names a card row, a leader or a deck;
 *   5. the Council screen (stage 1 of the Council and In play board,
 *      `docs/plans/mockups/scholars-study/council-and-in-play/`): the layout
 *      for a window, the fan, the pay plate, the totals line and its chips,
 *      and a card held out of its chair.
 */

import { describe, expect, it } from 'vitest';

import { LEADER_IDS, leaderDef } from '../../src/sim/leaderData';
import {
  DECK_IDS,
  DOCTRINE_IDS,
  GOVERNMENT_IDS,
  ORDER_IDS,
  doctrineDef,
  orderDef,
  orderIsDealt,
} from '../../src/sim/statecraftData';
import {
  BRIEF_CARD,
  COUNCIL_FORMS,
  COUNCIL_FRAME,
  DOCTRINE_STACK,
  LARGE_CARD,
  LARGE_WINDOW_MIN_WIDTH,
  councilLayout,
  doctrineStackStep,
  fanPlacement,
} from '../../src/ui/councilLayout';
import { COUNCIL_VOICES } from '../../src/ui/councilTotals';
import { METER_GLYPH, YIELD_GLYPH } from '../../src/ui/figures';
import { firstFigure, orderFaceModel } from '../../src/ui/orderFace';
import { LIVE_WORDS, plateFigures, stagedLive, tabletOfFigure, tabletOfText } from '../../src/ui/orderLive';
import { ORDERS_WORDS } from '../../src/ui/statecraftScreen';
import { type BinderEntry, LAYER_WORDS, allOrders, binderAdmits } from '../../src/ui/ordersLayers';
import { ORDERS_MOTION } from '../../src/ui/ordersMotion';
import { braceBody, between, uiSource } from './sourceHelpers';

const STYLES = import.meta.glob(['../../src/ui/statecraftScreen.css', '../../src/ui/orderFace.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function style(tail: string): string {
  const key = Object.keys(STYLES).find((path) => path.endsWith(tail));
  const text = key === undefined ? undefined : STYLES[key];
  if (typeof text !== 'string' || text.length === 0) throw new Error(`ordersScreen test: ${tail} came back empty`);
  return text;
}

const SCREEN = uiSource('statecraftScreen.ts');
const LIVE = uiSource('orderLive.ts');
const LAYERS = uiSource('ordersLayers.ts');
const MOTION = uiSource('ordersMotion.ts');
const SHELF = uiSource('statecraftShelf.ts');

describe('what a card says it pays', () => {
  it('lifts a stamp figure into the tablet with its yield, and a meter with none', () => {
    expect(tabletOfFigure({ glyph: YIELD_GLYPH.gold, amount: 15 })).toEqual({ figure: '+15', yield: 'gold' });
    expect(tabletOfFigure({ glyph: YIELD_GLYPH.science, amount: -3 })).toEqual({ figure: '−3', yield: 'science' });
    expect(tabletOfFigure({ glyph: METER_GLYPH.happiness, amount: 2 })).toEqual({ figure: '+2', yield: null });
  });

  it('lifts the first value of a Scaler’s composed figure', () => {
    expect(tabletOfText(`+3${YIELD_GLYPH.science} +3${YIELD_GLYPH.culture}`)).toEqual({ figure: '+3', yield: 'science' });
    expect(tabletOfText('nothing here')).toBeNull();
  });

  it('writes the board’s live lines', () => {
    expect(LIVE_WORDS.staged).toBe('awaits your seal: on Confirm');
    expect(LIVE_WORDS.rule).toBe('in force');
    expect(LIVE_WORDS.idle).toBe('+0 now');
    expect(LIVE_WORDS.pays(`+15${YIELD_GLYPH.gold}`)).toBe(`pays +15${YIELD_GLYPH.gold} this turn`);
    expect(LIVE_WORDS.value(`+4${YIELD_GLYPH.production}`)).toBe(`its value now +4${YIELD_GLYPH.production}`);
    expect(LIVE_WORDS.counter(3, 4, 'towns reached')).toBe('3 of 4 towns reached');
  });

  it('gives a card played this visit no figure at all', () => {
    const staged = stagedLive();
    expect(staged.tablet).toBeNull();
    expect(staged.unmet).toBeNull();
    expect(staged.line).toEqual({ kind: 'waiting', text: LIVE_WORDS.staged });
  });

  it('picks the reading by kind: a commission, a Scaler, then the stamp', () => {
    const seated = braceBody(LIVE, 'export function seatedOrderLive(');
    const commission = seated.indexOf('orderDef(id).commission !== undefined');
    const scaler = seated.indexOf('scalerFace(state, seat, id)');
    const stamp = seated.indexOf('return liveOfStamp(state, seat, id, orderLines(state, seat, id, sheet), council);');
    expect(commission).toBeGreaterThan(-1);
    expect(scaler).toBeGreaterThan(commission);
    expect(stamp).toBeGreaterThan(scaler);
    expect(braceBody(LIVE, 'function orderLines(')).toContain("councilImpact(state, seat, { kind: 'order', id }, sheet)");
    // A card that pays on an occasion says what it has paid so far: the yields
    // of each turn and the one-time payouts together (`cardPayouts.ts`).
    expect(braceBody(LIVE, 'function paidSoFar(')).toContain('cardPaid(player, card)');
  });
});

describe('the face takes its tablet from the live reading', () => {
  const id = ORDER_IDS.find((one) => orderIsDealt(one) && firstFigure(orderDef(one).text ?? '') !== null)!;

  it('draws the caller’s figure, none when the caller says none, and the sentence’s otherwise', () => {
    expect(orderFaceModel(id, { where: 'played', tablet: { figure: '+15', yield: 'gold' } }).tablet).toEqual({
      figure: '+15',
      yield: 'gold',
    });
    expect(orderFaceModel(id, { where: 'played', tablet: null }).tablet).toBeNull();
    expect(orderFaceModel(id, { where: 'hand' }).tablet).not.toBeNull();
  });

  it('opens a card whose effect starts with a figure with no initial and no ornament', () => {
    // The user, 2026-11-17: "no red initial is fine".
    expect(uiSource('orderFace.ts')).not.toContain('of-opening');
  });
});

describe('the sheet', () => {
  it('is built on the shared frame, with its own keys', () => {
    expect(SCREEN).toContain('createModalShell({');
    expect(SCREEN).toContain('onKey,');
    const keys = braceBody(SCREEN, 'function onKey(event: KeyboardEvent)');
    expect(keys).toContain("event.key === 'Escape' && held !== null");
    expect(keys).toContain("event.key.startsWith('Arrow')");
    expect(keys).toContain('/^[1-9]$/.test(event.key)');
  });

  it('signs the arrangement at every door, and throws it away when the game goes', () => {
    const shell = between(SCREEN, 'const shell = createModalShell({', 'return {');
    expect(shell).toContain('onClose: () => {');
    expect(shell.slice(shell.indexOf('onClose'))).toContain('commitStaging();');
    expect(shell.slice(shell.indexOf('onDispose'))).not.toContain('commitStaging();');
  });

  it('heads the sheet with the whole council’s figure, and never a sum of the cards’ lines', () => {
    // Stage 2: one reading for the totals, the plates and the chips.
    const head = between(SCREEN, 'function paintHead(', '// --- the register');
    expect(head).toContain('const figures = councilFigures(exact);');
    expect(head).not.toContain('seatedOrderLive');
    expect(head).not.toContain('doctrineLive');
    expect(braceBody(uiSource('councilTotals.ts'), 'export function explainCouncil(')).toContain(
      "return councilImpact(state, seat, { kind: 'council' }, sheet);",
    );
  });

  it('prints a refusal in place of the hint for four seconds', () => {
    expect(SCREEN).toContain('const REFUSAL_MS = 4000;');
    expect(braceBody(SCREEN, 'function refuse(message: string)')).toContain('refusal = message;');
  });

  it('prints the totals as figures with their marks, and a plate’s reason with its marks taken off', () => {
    // The Council screen (stage 1) prints no live words of its own: the totals
    // are figures, and a card's plate is the face's (`orderFace.ts`).
    expect(SCREEN).toContain("const figure = plateFigureNode({ voice, amount: 0 }, 'council-total-fig');");
    expect(uiSource('orderFace.ts')).toContain("node.append(element('span', 'of-pay-why', stripRefs(plate.reason)));");
  });

  it('keeps its styles in its own file, and sets no rule on the shared sheet', () => {
    expect(SCREEN).toContain("import './statecraftScreen.css';");
    const css = style('statecraftScreen.css');
    expect(css).not.toMatch(/(^|[\s,}])\.statecraft-sheet\s*[,{]/);
    expect(css).not.toMatch(/#[a-z]+-overlay \.statecraft-sheet \{/);
    expect(css).toContain('#statecraft-overlay .orders-sheet {');
  });

  it('honours less motion: no count, no shake, no slide', () => {
    expect(braceBody(SCREEN, 'function countUp(')).toContain('if (!wantsMotion() || nodes.length === 0) return () => {};');
    expect(style('statecraftScreen.css')).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('keeps the screen words in one table, in plain words', () => {
    // Stage 2: the hint says a card can be dragged, and why the figures need not add up.
    expect(ORDERS_WORDS.hint).toBe(
      'Drag a card onto a chair, or click it and then a chair. Each figure is what one card adds alone, so the figures need not add up to the total.',
    );
    expect(ORDERS_WORDS.staged).toBe('played, not confirmed');
    for (const value of Object.values(ORDERS_WORDS)) {
      const text = typeof value === 'function' ? (value as (...args: never[]) => string).toString() : value;
      expect(text).not.toMatch(/\[\[|—/);
    }
  });
});

describe('no row is named', () => {
  const names = (source: string, word: string): boolean =>
    new RegExp(`(?<![\\w'])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w'])`).test(source);

  it('writes no card id, card name, leader or deck in the screen, its readings or its stylesheet', () => {
    const cards = [...ORDER_IDS, ...DOCTRINE_IDS];
    const cardNames = cards
      .map((id) => (DOCTRINE_IDS.includes(id as never) ? doctrineDef(id as never) : orderDef(id as never)).name)
      .filter((name) => name.includes(' '));
    for (const [tail, source] of [
      ['statecraftScreen.ts', SCREEN],
      ['orderLive.ts', LIVE],
      ['ordersLayers.ts', LAYERS],
      ['ordersMotion.ts', MOTION],
      ['statecraftShelf.ts', SHELF],
      ['councilTotals.ts', uiSource('councilTotals.ts')],
      ['councilLayout.ts', uiSource('councilLayout.ts')],
      ['statecraftScreen.css', style('statecraftScreen.css').replace(/\/\*[\s\S]*?\*\//g, '')],
    ] as const) {
      for (const id of cards) expect(names(source, id), `${tail} names ${id}`).toBe(false);
      for (const name of cardNames) expect(names(source, name), `${tail} names ${name}`).toBe(false);
      for (const id of DECK_IDS) expect(names(source, id), `${tail} names the deck ${id}`).toBe(false);
      for (const id of LEADER_IDS) {
        expect(names(source, id), `${tail} names ${id}`).toBe(false);
        expect(names(source, leaderDef(id).name), `${tail} names a figure`).toBe(false);
      }
    }
  });
});

describe('the hand and the deck (part B)', () => {
  const live = ORDER_IDS.filter((id) => orderIsDealt(id));
  const entry = (id: (typeof live)[number], chair: number | null): BinderEntry => ({
    id,
    chair,
    staged: false,
    live: null,
    opened: null,
  });

  it('filters the binder by type, deck, rarity, the seated ones and a name', () => {
    const military = live.find((id) => orderDef(id).type === 'military')!;
    const economic = live.find((id) => orderDef(id).type === 'economic' && orderDef(id).decks.length > 0)!;
    const filter = allOrders();
    expect(binderAdmits(entry(military, null), filter)).toBe(true);
    filter.type = 'military';
    expect(binderAdmits(entry(military, null), filter)).toBe(true);
    expect(binderAdmits(entry(economic, null), filter)).toBe(false);
    const other = allOrders();
    other.deck = orderDef(economic).decks[0]!;
    expect(binderAdmits(entry(economic, null), other)).toBe(true);
    other.deck = 'generic';
    expect(binderAdmits(entry(economic, null), other)).toBe(false);
    const rarity = allOrders();
    rarity.rarity = orderDef(economic).rarity;
    expect(binderAdmits(entry(economic, null), rarity)).toBe(true);
    const seated = allOrders();
    seated.seated = true;
    expect(binderAdmits(entry(economic, 3), seated)).toBe(true);
    expect(binderAdmits(entry(economic, null), seated)).toBe(false);
    const find = allOrders();
    find.find = orderDef(economic).name.slice(0, 6).toUpperCase();
    expect(binderAdmits(entry(economic, null), find)).toBe(true);
    find.find = 'no card is called this';
    expect(binderAdmits(entry(economic, null), find)).toBe(false);
  });

  it('keeps the board’s timings for the six moments', () => {
    expect(ORDERS_MOTION.liftMs).toBe(120);
    expect(ORDERS_MOTION.liftRise).toBe(16);
    expect(ORDERS_MOTION.previewDelayMs).toBe(300);
    expect(ORDERS_MOTION.tiltDeg).toBe(5);
    expect(ORDERS_MOTION.landingMs).toBe(180);
    expect(ORDERS_MOTION.landingWidenMs).toBe(80);
    expect(ORDERS_MOTION.crossFadeMs).toBe(120);
    expect(ORDERS_MOTION.settleMs).toBe(120);
    expect(ORDERS_MOTION.swapMs).toBe(180);
    const css = style('statecraftScreen.css');
    expect(css).toContain('transition: translate 120ms ease-out;');
    expect(css).toContain('translate: 0 -16px;');
    expect(css).toContain('animation: orders-preview-in 120ms ease-out both;');
  });

  it('gives every moment its less-motion form', () => {
    // The landing becomes a cross-fade in place; the settle and the slide do
    // nothing; the card that follows the pointer is not tilted.
    expect(braceBody(MOTION, 'export function animateLanding(')).toContain('if (!wantsMotion()) {');
    expect(braceBody(MOTION, 'export function settleConfirmed(')).toContain('if (!wantsMotion()) return;');
    expect(braceBody(MOTION, 'export function flyToHand(')).toContain('if (!wantsMotion()) return;');
    expect(braceBody(MOTION, 'export function placeGhost(')).toContain(
      "wantsMotion() ? `rotate(${ORDERS_MOTION.tiltDeg}deg)` : 'none'",
    );
    const css = style('statecraftScreen.css');
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('.orders-preview {\n    animation: none;');
    expect(reduced).toContain('translate: none;');
    expect(reduced).toContain('.order-face.is-shaking {\n    animation: none;');
  });

  it('opens the whole hand with H and the binder with D, and Esc closes a layer first', () => {
    const keys = braceBody(SCREEN, 'function onKey(event: KeyboardEvent)');
    const layerFirst = keys.indexOf("event.key === 'Escape' && layer !== null");
    const typing = keys.indexOf('target instanceof HTMLInputElement');
    expect(layerFirst).toBeGreaterThan(-1);
    // Esc closes the binder even from its search box, so it is asked first.
    expect(typing).toBeGreaterThan(layerFirst);
    expect(keys).toContain("toggleLayer(event.key.toLowerCase() === 'h' ? 'hand' : 'binder');");
    // The number keys seat a card only while no layer is open.
    expect(keys).toContain('/^[1-9]$/.test(event.key) && layer === null');
  });

  it('picks a card up from either layer and closes it, so the chairs can be seen', () => {
    expect(SCREEN).toContain('handViewNode(hand, held, (id, event) => {\n          layer = null;\n          take(id, event);');
    const binder = braceBody(SCREEN, 'function drawBinder(');
    expect(binder).toContain('layer = null;');
    expect(binder).toContain('if (entry.chair === null) take(entry.id, event);');
    expect(binder).toContain('else drop(entry.chair - 1, event);');
  });

  it('lifts a hand card at once, and a cut or compact card after the pause', () => {
    const enter = braceBody(SCREEN, 'function onPreviewEnter(event: Event)');
    expect(enter).toContain("if (kind === 'hand') {");
    expect(enter).toContain('ORDERS_MOTION.previewDelayMs');
    expect(enter).toContain("if (!compact && !face.hasAttribute('data-overflow')) return;");
  });

  it('labels the hand with its counts and the two keys, in plain words', () => {
    expect(ORDERS_WORDS.handOpens).toBe('opens it');
    expect(ORDERS_WORDS.handCards(9)).toBe('9 cards');
    // The deck's count and the binder's key are on the draft pile (stage 1).
    expect(ORDERS_WORDS.deckCount(40)).toBe('40 in your deck');
    expect(braceBody(SCREEN, 'function drawPile(')).toContain("deck.append(keyMark('D'));");
    expect(LAYER_WORDS.handNote(30)).toBe('30 Orders, sorted by type · click one to pick it up ·');
    expect(LAYER_WORDS.binderNote(40)).toBe('40 Orders, every one a full face · scroll for the rest ·');
    expect(LAYER_WORDS.inChair(3)).toBe('in chair 3');
  });

  it('names no function after a platform dialog', () => {
    for (const source of [SCREEN, LAYERS, MOTION]) {
      expect(source).not.toMatch(/function (confirm|alert|prompt)\(/);
    }
  });
});

describe('the screen fills the window, and the Council layout fits it (stage 1)', () => {
  it('fills the window on the shared frame, with no pale sheet round the cloth', () => {
    const css = style('statecraftScreen.css');
    expect(css).toContain('#statecraft-overlay {\n  place-items: stretch;\n  padding: 0;\n  background: var(--lampblack);');
    const sheet = css.slice(css.indexOf('#statecraft-overlay .orders-sheet {'), css.indexOf('}', css.indexOf('#statecraft-overlay .orders-sheet {')));
    expect(sheet).toContain('height: 100%;');
    expect(sheet).toContain('border: 0;');
    expect(sheet).toContain('var(--lampblack)');
    // Still the shared frame: one `close`, `hidden` as the whole state.
    expect(SCREEN).toContain('createModalShell({');
  });

  it('gives the board’s windows the board’s card forms (frames C6, C8 and C11)', () => {
    const six = councilLayout({ width: 1440, height: 900 }, 6);
    expect([six.form, six.rows, six.cols]).toEqual(['full', 2, 3]);
    const eight = councilLayout({ width: 1440, height: 900 }, 8);
    expect([eight.form, eight.rows, eight.cols]).toEqual(['full', 2, 4]);
    const eleven = councilLayout({ width: 1440, height: 900 }, 11);
    expect([eleven.form, eleven.rows, eleven.cols]).toEqual(['mid', 2, 6]);
    expect(COUNCIL_FORMS.full).toEqual({ width: 210, height: 258, inset: 6 });
    expect(COUNCIL_FORMS.mid).toEqual({ width: 176, height: 236, inset: 6 });
    // A smaller window: the compact forms, and the narrow government card.
    expect(councilLayout({ width: 1180, height: 900 }, 11)).toMatchObject({ form: 'compact', rows: 3, scroll: false });
    expect(councilLayout({ width: 1180, height: 700 }, 11)).toMatchObject({ form: 'narrow', rows: 2, scroll: false });
    // Six chairs are a cluster of two rows of three (the user, 2026-11-19), so a
    // short window takes the compact form rather than one row of six.
    expect(councilLayout({ width: 1440, height: 700 }, 6)).toMatchObject({ form: 'compact', rows: 2, scroll: false });
    expect(councilLayout({ width: 1180, height: 700 }, 11).government).toBe(COUNCIL_FRAME.government.narrow);
  });

  it('never runs the chairs off the window, and keeps the hand in view, from 1180 by 700 up', () => {
    for (const width of [1180, 1240, 1280, 1366, 1440, 1600, 1920, 2560]) {
      for (const height of [700, 720, 768, 800, 900, 1080, 1440]) {
        for (const chairs of [1, 3, 5, 6, 7, 8, 9, 11, 12]) {
          const layout = councilLayout({ width, height }, chairs);
          const where = `${width}x${height}, ${chairs} chairs`;
          expect(layout.scroll, where).toBe(false);
          const room = width - 2 * COUNCIL_FRAME.side - layout.government - COUNCIL_FRAME.columnGap;
          expect(layout.chairs.width, where).toBeLessThanOrEqual(room);
          expect(layout.fanView, where).toBeGreaterThanOrEqual(COUNCIL_FRAME.fanMin);
          expect(layout.rows * layout.cols, where).toBeGreaterThanOrEqual(chairs);
        }
      }
    }
  });

  it('gives the head and the council more height and the hand at most fanMax (the user’s comments on stage 3)', () => {
    expect(COUNCIL_FRAME.head).toBeGreaterThan(46);
    for (const [width, height] of [
      [1280, 720],
      [1440, 900],
      [1920, 1080],
    ] as const) {
      for (const chairs of [3, 5, 6, 8, 11, 12]) {
        const layout = councilLayout({ width, height }, chairs);
        const where = `${width}x${height}, ${chairs} chairs`;
        expect(layout.fanView, where).toBeLessThanOrEqual(COUNCIL_FRAME.fanMax);
        // Every pixel of the window is the head's, the council's, the band's or the hand's.
        const used = COUNCIL_FRAME.head + COUNCIL_FRAME.chairsTop + layout.chairs.height + COUNCIL_FRAME.band + layout.fanView + layout.spare;
        expect(used, where).toBe(height);
      }
    }
    // The heights are set from the layout, never written in the stylesheet.
    const paint = braceBody(SCREEN, 'function paint(): void');
    for (const name of ['--council-head-h', '--council-fan-h', '--council-spare-top']) expect(paint, name).toContain(`'${name}'`);
  });

  it('clusters six chairs or fewer, three to a row, in the middle of the room right of the government, and keeps the board’s layout from seven', () => {
    expect(COUNCIL_FRAME.cluster).toEqual({ most: 6, cols: 3 });
    const three = councilLayout({ width: 1440, height: 900 }, 3);
    expect([three.form, three.rows, three.cols]).toEqual(['full', 1, 3]);
    // The middle of the room right of the government (the user, 2026-11-19),
    // right of the page's centre: 832.5 at 1440 wide, as the board's six chairs sat.
    expect(three.cluster!.centre).toBe(COUNCIL_FRAME.side + COUNCIL_FRAME.government.wide + COUNCIL_FRAME.columnGap + (1440 - 2 * COUNCIL_FRAME.side - COUNCIL_FRAME.government.wide - COUNCIL_FRAME.columnGap) / 2);
    expect(three.cluster!.centre).toBe(832.5);
    const five = councilLayout({ width: 1440, height: 900 }, 5);
    expect([five.form, five.rows, five.cols]).toEqual(['full', 2, 3]);
    expect(five.cluster).not.toBeNull();
    // Six: two rows of three (the user, 2026-11-19), at both sizes the board is checked at.
    for (const [width, height] of [
      [1440, 900],
      [1280, 720],
    ] as const) {
      const six = councilLayout({ width, height }, 6);
      expect([six.rows, six.cols], `${width}x${height}`).toEqual([2, 3]);
      expect(six.cluster, `${width}x${height}`).not.toBeNull();
      // Above the hand: the hand keeps all of fanMax, so nothing overlaps it.
      expect(six.fanView, `${width}x${height}`).toBe(COUNCIL_FRAME.fanMax);
    }
    // Seven and more: the board's C8 and C11, with no cluster.
    for (const chairs of [7, 8, 11]) expect(councilLayout({ width: 1440, height: 900 }, chairs).cluster, String(chairs)).toBeNull();
    // Every cluster sits right of the page's centre, in the middle of the room
    // beside the government, and fits that room: it reaches neither the
    // government's column nor the window's right side.
    for (const width of [1180, 1280, 1440, 1920]) {
      for (const height of [720, 800, 900]) {
        for (const chairs of [1, 2, 3, 4, 5, 6]) {
          const layout = councilLayout({ width, height }, chairs);
          const where = `${width}x${height}, ${chairs} chairs`;
          const start = COUNCIL_FRAME.side + layout.government + COUNCIL_FRAME.columnGap;
          const room = width - COUNCIL_FRAME.side - start;
          expect(layout.cluster!.centre, where).toBe(start + room / 2);
          expect(layout.cluster!.centre, where).toBeGreaterThan(width / 2);
          expect(layout.cluster!.width, where).toBeLessThanOrEqual(room);
        }
      }
    }
    // The stylesheet centres the block in that room and moves it nowhere else;
    // the sides and the gap that place the room are the layout's.
    const css = style('statecraftScreen.css');
    const rule = css.slice(css.indexOf('#statecraft-overlay .orders-sheet[data-cluster] .orders-table {'));
    const body = rule.slice(0, rule.indexOf('}'));
    expect(body).toContain('margin-right: auto;');
    expect(body).toContain('margin-left: auto;');
    expect(body).not.toMatch(/\n\s*(left|position):/);
    expect(css).not.toContain('--council-cluster-shift');
    expect(SCREEN).not.toContain('--council-cluster-shift');
    expect(css).toContain('padding: 0 var(--council-side, 24px);');
    expect(css).toContain('gap: var(--council-gap, 25px);');
    expect(SCREEN).toContain("sheetNode?.style.setProperty('--council-side', `${COUNCIL_FRAME.side}px`);");
    expect(SCREEN).toContain("sheetNode?.style.setProperty('--council-gap', `${COUNCIL_FRAME.columnGap}px`);");
  });

  // Stage 8 (the user, 2026-11-19, on The Grand Vizier): the chair a card acts on is marked.
  it('marks the chair a card acts on from the sim’s own reading, for a card in force and a card held', () => {
    const ties = braceBody(SCREEN, 'function chairTies(');
    expect(ties).toContain('const board = stagedState(state, seat, arrangement);');
    expect(ties).toContain('chairsActedOn(board, seat, id)');
    expect(ties).toContain('chairsActedOn(board, seat, held)');
    // The government, each Doctrine and each Order in a chair can act on a chair.
    expect(ties).toContain('[sc.government, ...sc.doctrines, ...arrangement.flatMap(');
    const table = braceBody(SCREEN, 'function drawTable(');
    expect(table).toContain("legend.append(tieMark('actor', ORDERS_WORDS.tieActor));");
    expect(table).toContain('cell.dataset.tieTarget = actedBy.join');
    expect(table).toContain("legend.append(tieMark('held', ORDERS_WORDS.tieHeld));");
    // Quiet and still: a mark on the label, lit by hover or focus, never animated.
    const css = style('statecraftScreen.css');
    const rule = css.slice(css.indexOf('.council-tie {'));
    expect(rule.slice(0, rule.indexOf('}'))).not.toMatch(/animation|transition/);
    expect(css).toContain('.is-tie-lit .council-tie {');
    expect(SCREEN).toContain("body.addEventListener('focusin', (event) => lightTies(event.target));");
  });

  it('closes with the star chart’s ×, and has no second close hint', () => {
    const html = uiSource('index.html');
    expect(html).toContain('<button id="statecraft-close" class="tech-close" type="button" aria-label="Close" title="Close (Esc)">');
    expect(SCREEN).not.toContain("closeButton.replaceChildren(keyMark('Esc')");
    expect(SCREEN).not.toContain('council-close');
  });

  /**
   * **The crowded council** (ruled 2026-11-25, `docs/flags.md`, "Type scale
   * from typescale.com, and the crowded council"): where no fixed form fits,
   * the chairs take the brief card, whose height is the room's; where even
   * that at its least height does not fit, the chairs scroll in their own
   * room. The band and the hand stay at the foot of the window.
   */
  it('keeps the band and the hand at the foot with fifteen chairs at 1280 by 720, on the brief card', () => {
    const layout = councilLayout({ width: 1280, height: 720 }, 15);
    expect(layout.form).toBe('brief');
    expect(layout.scroll).toBe(false);
    expect(layout.rows * layout.cols).toBeGreaterThanOrEqual(15);
    // The band and the hand end at the window's foot.
    expect(layout.bandTop + COUNCIL_FRAME.band + layout.fanView).toBe(720);
    expect(layout.fanView).toBeGreaterThanOrEqual(COUNCIL_FRAME.fanMin);
    expect(layout.fanView).toBeLessThanOrEqual(COUNCIL_FRAME.fanMax);
    // The chairs fit beside the narrow government card.
    const room = 1280 - 2 * COUNCIL_FRAME.side - layout.government - COUNCIL_FRAME.columnGap;
    expect(layout.government).toBe(COUNCIL_FRAME.government.narrow);
    expect(layout.chairs.width).toBeLessThanOrEqual(room);
    // The card's height is the room's: the rows take the height left once the
    // hand has its share, with only a rounding left over.
    expect(layout.card.width).toBe(COUNCIL_FORMS.brief.width);
    expect(layout.card.height).toBeGreaterThanOrEqual(BRIEF_CARD.least);
    expect(layout.card.height).toBeLessThanOrEqual(BRIEF_CARD.most);
    expect(layout.spare).toBeLessThan(layout.rows);
    expect(layout.chairs.content).toBe(layout.chairs.height);
  });

  it('makes the brief card no shorter than its least height, and scrolls the chairs when even that does not fit', () => {
    const layout = councilLayout({ width: 1100, height: 600 }, 15);
    expect(layout.form).toBe('brief');
    expect(layout.scroll).toBe(true);
    expect(layout.card.height).toBe(BRIEF_CARD.least);
    // The chairs' room is the height between the head and the band; every row
    // is taller than it, so it scrolls.
    expect(layout.chairs.height).toBe(600 - COUNCIL_FRAME.head - COUNCIL_FRAME.chairsTop - COUNCIL_FRAME.band - COUNCIL_FRAME.fanMin);
    expect(layout.chairs.content).toBeGreaterThan(layout.chairs.height);
    expect(layout.fanView).toBe(COUNCIL_FRAME.fanMin);
    expect(layout.bandTop + COUNCIL_FRAME.band + layout.fanView).toBe(600);
  });

  it('keeps the band and the hand at the foot of every window, whatever the council', () => {
    for (const width of [1024, 1100, 1180, 1280, 1366, 1440, 1600, 1728, 1920, 2560]) {
      for (const height of [560, 600, 700, 720, 768, 900, 1117, 1440]) {
        for (let chairs = 1; chairs <= 18; chairs += 1) {
          const layout = councilLayout({ width, height }, chairs);
          const where = `${width}x${height}, ${chairs} chairs`;
          expect(layout.bandTop + COUNCIL_FRAME.band + layout.fanView, where).toBe(height);
          expect(layout.fanView, where).toBeGreaterThanOrEqual(COUNCIL_FRAME.fanMin);
          expect(layout.rows * layout.cols, where).toBeGreaterThanOrEqual(chairs);
          const room = width - 2 * COUNCIL_FRAME.side - layout.government - COUNCIL_FRAME.columnGap;
          expect(layout.chairs.width, where).toBeLessThanOrEqual(room);
          // Only the brief card scrolls, and only at its least height.
          if (layout.scroll) expect([layout.form, layout.card.height], where).toEqual(['brief', BRIEF_CARD.least]);
          if (layout.form === 'brief') expect(layout.card.height, where).toBeGreaterThanOrEqual(BRIEF_CARD.least);
        }
      }
    }
  });

  it('takes the large card on a large window where there is room, and never under 1600 px wide', () => {
    expect(COUNCIL_FORMS.large).toEqual({ width: 264, height: 256, inset: 6 });
    const wide = councilLayout({ width: 1728, height: 1117 }, 15);
    expect([wide.form, wide.rows, wide.cols]).toEqual(['large', 3, 5]);
    expect(wide.fanView).toBeGreaterThanOrEqual(COUNCIL_FRAME.fanMin);
    expect(councilLayout({ width: 1920, height: 1080 }, 6).form).toBe('large');
    for (const height of [700, 900, 1117, 1440]) {
      for (let chairs = 1; chairs <= 15; chairs += 1) {
        expect(councilLayout({ width: LARGE_WINDOW_MIN_WIDTH - 1, height }, chairs).form).not.toBe('large');
      }
    }
  });

  /**
   * The user, 2026-11-26 (`docs/flags.md`, "Text sizes"): "I think the width
   * of elements needs to be slightly bigger for 1728+". On a large window the
   * chairs, the government's column, the hand's cards and the slips are about
   * 12% wider than in commit 10d51025; under 1600 px wide nothing moves.
   */
  it('widens the Council’s parts by about 12% on a large window, and leaves a smaller window as it was', () => {
    expect(LARGE_CARD).toEqual({ least: 236, most: 264 });
    expect(COUNCIL_FRAME.government).toEqual({ wide: 200, narrow: 145 });
    expect(COUNCIL_FRAME.governmentLarge).toEqual({ wide: 224, narrow: 162 });
    // 1728 by 1117 with eleven and with fifteen chairs: the large card at its
    // most, beside the wider government column, with the hand in view.
    for (const [chairs, rows, cols] of [
      [11, 3, 4],
      [15, 3, 5],
    ] as const) {
      const layout = councilLayout({ width: 1728, height: 1117 }, chairs);
      expect([layout.form, layout.rows, layout.cols, layout.card.width, layout.government], String(chairs)).toEqual([
        'large',
        rows,
        cols,
        264,
        224,
      ]);
      expect(layout.fanView, String(chairs)).toBe(123);
      expect(layout.bandTop + COUNCIL_FRAME.band + layout.fanView).toBe(1117);
    }
    // Where the row has less room the card gives up width, down to the face's
    // own 236 px, before the chairs fall back to the full face.
    const eleven = councilLayout({ width: 1920, height: 1080 }, 11);
    expect([eleven.form, eleven.rows, eleven.cols, eleven.card.width]).toEqual(['large', 2, 6, 249]);
    for (const width of [1600, 1728, 1920, 2560]) {
      for (const height of [900, 1080, 1117, 1440]) {
        for (let chairs = 1; chairs <= 18; chairs += 1) {
          const layout = councilLayout({ width, height }, chairs);
          if (layout.form !== 'large') continue;
          const where = `${width}x${height}, ${chairs}`;
          expect(layout.card.width, where).toBeGreaterThanOrEqual(LARGE_CARD.least);
          expect(layout.card.width, where).toBeLessThanOrEqual(LARGE_CARD.most);
          // The row as drawn, with the hairline round each frame, fits the room.
          const room = width - 2 * COUNCIL_FRAME.side - layout.government - COUNCIL_FRAME.columnGap;
          expect(layout.chairs.width + layout.cols * 4, where).toBeLessThanOrEqual(room);
        }
      }
    }
    // Under 1600 px wide the government column keeps its widths.
    for (const chairs of [6, 8, 11, 15]) {
      const layout = councilLayout({ width: 1440, height: 900 }, chairs);
      expect(Object.values(COUNCIL_FRAME.government), String(chairs)).toContain(layout.government);
    }
    // The large face is drawn at 236 px in the box the layout gives it.
    const face = style('orderFace.css');
    expect(face).toContain(".order-face[data-large] {\n  --of-width: 236px;\n  --of-cord-y: 6.4em;\n  width: var(--council-card-w, 264px);");
    // The hand's cards, the slips and the band's controls, in the large window's query.
    const css = style('statecraftScreen.css');
    const query = css.slice(css.indexOf('@media (min-width: 1600px) {'));
    const block = query.slice(0, query.indexOf('\n}\n'));
    expect(block).toContain('.council-fan .order-face,\n  .orders-fly.order-face {\n    width: 240px;');
    expect(block).toContain('.council-slip {\n    width: 252px;');
    expect(block).toContain(".council-shelf[data-form='grid'] .council-slip {\n    width: 276px;");
    expect(block).toContain('.council-tab {\n    gap: 8px;\n    height: 38px;\n    padding: 0 14px;');
    // A smaller window keeps the slips' widths from before.
    expect(css).toContain('  width: 200px;\n  height: 100%;\n  padding: 5px 9px 5px 15px;');
    expect(css).toContain(".council-shelf[data-form='grid'] .council-slip {\n  width: 220px;");
  });

  it('keeps the chairs where they were scrolled across a draw, and scrolls them under a card carried to the edge', () => {
    const paint = braceBody(SCREEN, 'function paint(): void');
    expect(paint).toContain('const chairsScroll = chairsBefore?.scrollTop ?? 0;');
    expect(paint).toContain('table.scrollTop = chairsScroll;');
    // The edge the hidden chairs lie past fades, even where scroll bars hide.
    expect(paint).toContain("table.addEventListener('scroll', () => markChairsScroll(table), { passive: true });");
    expect(style('statecraftScreen.css')).toContain(
      "#statecraft-overlay .orders-sheet[data-scroll] .orders-table[data-more='below'] {",
    );
    expect(paint).toContain("sheetNode?.toggleAttribute('data-scroll', screenLayout.scroll);");
    expect(paint).toContain("sheetNode?.style.setProperty('--council-chairs-h', `${screenLayout.chairs.height}px`);");
    expect(braceBody(SCREEN, 'function onPressMove(')).toContain('scrollChairsNearEdge();');
    const edge = braceBody(SCREEN, 'function scrollChairsNearEdge(');
    expect(edge).toContain('requestAnimationFrame(step)');
    expect(edge).toContain('noteOver(chairUnder(pointer.x, pointer.y));');
    // The room scrolls up and down only, with a drawn bar.
    const css = style('statecraftScreen.css');
    const room = css.slice(css.indexOf("#statecraft-overlay .orders-sheet[data-scroll] .orders-table {"));
    const body = room.slice(0, room.indexOf('}'));
    expect(body).toContain('height: calc(var(--council-chairs-h) + 16px);');
    expect(body).toContain('overflow-y: auto;');
    expect(css).toContain("#statecraft-overlay .orders-sheet[data-scroll] .orders-table::-webkit-scrollbar {");
  });

  it('keeps every text at the type scale’s floor or more in the screen’s and the face’s rules', () => {
    // No px size under the large set's floor, 11.24 px, anywhere: a plain size
    // is drawn at every window size (`typeScale.test.ts`). The compact card takes
    // the full face's scale from its width variable, not from a font size.
    for (const tail of ['statecraftScreen.css', 'orderFace.css']) {
      const small = [...style(tail).matchAll(/font-size:\s*([\d.]+)px/g)].filter((match) => Number(match[1]) < 11.24);
      expect(small.map((match) => match[0]), tail).toEqual([]);
    }
    const face = style('orderFace.css');
    expect(face).toContain('font-size: max(var(--size-floor, 11.24px), calc(var(--of-h) * 12.5));');
    expect(face).toContain('font-size: max(var(--size-floor, 11.24px), calc(var(--of-h) * 11));');
  });

  it('draws the smaller forms as the same emblem, with the full face’s text sizes', () => {
    const face = style('orderFace.css');
    expect(face).toContain(".order-face[data-compact],\n.order-face-chair[data-compact] {\n  --of-width: 210px;\n  width: 187px;\n  height: 180px;");
    expect(face).toContain(".order-face[data-compact='narrow'],\n.order-face-chair[data-compact='narrow'] {\n  width: 145px;\n  height: 206px;");
    expect(face).toContain(".order-face[data-compact='mid'],\n.order-face-chair[data-compact='mid'] {\n  width: 176px;\n  height: 236px;");
    expect(SCREEN).toContain(
      "const compact = screenLayout.form === 'full' || screenLayout.form === 'large' ? null : screenLayout.form;",
    );
    expect(SCREEN).toContain('if (compact !== null) face.dataset.compact = compact;');
    expect(SCREEN).toContain("if (screenLayout.form === 'large') face.dataset.large = 'true';");
    // The brief card: the room's height, the type, the name and the plate, and
    // no rule text and no picture. The large card: the full face at 236 px.
    expect(face).toContain(".order-face[data-compact='brief'] {\n  height: var(--council-card-h, 120px);");
    const hidden = face.slice(face.indexOf(".order-face[data-compact='brief'] .of-pict,"));
    expect(hidden.slice(0, hidden.indexOf('}'))).toContain(".order-face[data-compact='brief'] .of-sub,");
    expect(hidden.slice(0, hidden.indexOf('}'))).toContain('display: none;');
    expect(face).toContain(".order-face[data-compact='brief'] .of-type {\n  display: block;");
    expect(face).toContain(".order-face[data-large] {\n  --of-width: 236px;");
    expect(braceBody(uiSource('orderFace.ts'), 'export function fitOrderFace(')).toContain(
      "if (card.dataset.compact === 'brief') fitBriefPlate(card);",
    );
  });

  it('tucks every Doctrine under the government, every strip one size (the user: "keep the cards lower in the stack the same size")', () => {
    const register = braceBody(SCREEN, 'function drawRegister(');
    expect(register).toContain('sc.doctrines.forEach((id, index) => {');
    expect(register).toContain('const strip = tuckedDoctrineNode(id, live?.plate ?? null);');
    expect(register).toContain('const law = governmentLive(state, seat, sc.government, sheet, council ?? undefined);');
    // Each strip lower in the stack keeps its place under the one above.
    expect(register).toContain('strip.style.zIndex = String(sc.doctrines.length - index);');
    const css = style('statecraftScreen.css');
    // Every strip the full width of the column, and every row one height.
    const tuck = css.slice(css.indexOf('\n.council-tuck {'), css.indexOf('}', css.indexOf('\n.council-tuck {')));
    expect(tuck).toContain('width: var(--council-gov-w, 200px);');
    expect(tuck).toContain('margin-top: -4px;');
    expect(css).toContain('.council-tucks {\n  display: grid;\n  grid-auto-rows: 1fr;\n}');
    // No strip is narrower for its place in the stack, here or on In play.
    expect(css).not.toContain('var(--tuck, 1)');
    expect(SCREEN).not.toContain("'--tuck'");
    expect(uiSource('inPlayScreen.ts')).not.toContain("'--tuck'");
    // The Council fits its stack: one measured height for every strip, and
    // the overlap its room allows.
    expect(css).toContain('.council-tucks[data-fitted] .council-tuck {\n  height: var(--tuck-h, auto);\n  margin-top: calc(-1 * var(--tuck-overlap, 4px));');
    expect(css).toContain('.council-tucks[data-fitted] .council-tuck:first-child {\n  margin-top: -4px;');
  });

  it('keeps the government column above the band over the hand, for one Doctrine to six (the layout ruling of 2026-11-20)', () => {
    // The step from one strip to the next: the usual 4 px overlap when the
    // stack fits, an even tighter step when it does not, never less than the
    // name line.
    expect(DOCTRINE_STACK).toEqual({ overlap: 4, minStep: 24, clearance: 8 });
    expect(doctrineStackStep(300, 3, 46)).toBe(42);
    expect(doctrineStackStep(150, 1, 46)).toBe(42);
    expect(doctrineStackStep(180, 6, 46)).toBe(27);
    expect(doctrineStackStep(100, 6, 46)).toBe(DOCTRINE_STACK.minStep);
    // Wherever the room holds the stack at the least step, the stack ends
    // inside the room, and every step is one even amount.
    for (const strip of [46, 49, 66]) {
      for (let count = 1; count <= 6; count += 1) {
        for (let room = 60; room <= 420; room += 7) {
          const step = doctrineStackStep(room, count, strip);
          expect(step, `${strip} ${count} ${room}`).toBeGreaterThanOrEqual(Math.min(DOCTRINE_STACK.minStep, strip - DOCTRINE_STACK.overlap));
          expect(step, `${strip} ${count} ${room}`).toBeLessThanOrEqual(strip - DOCTRINE_STACK.overlap);
          const least = strip - DOCTRINE_STACK.overlap + (count - 1) * DOCTRINE_STACK.minStep;
          if (least <= room) {
            expect(strip - DOCTRINE_STACK.overlap + (count - 1) * step, `${strip} ${count} ${room}`).toBeLessThanOrEqual(room);
          }
        }
      }
    }
    // The band's top is the layout's: the head, the council's room and the
    // spare height, which is the window less the band and the hand.
    for (const [width, height] of [
      [1280, 720],
      [1440, 900],
      [1920, 1080],
    ] as const) {
      for (const chairs of [3, 6, 8, 11, 13]) {
        const layout = councilLayout({ width, height }, chairs);
        if (layout.scroll) continue;
        const where = `${width}x${height}, ${chairs} chairs`;
        expect(layout.bandTop, where).toBe(COUNCIL_FRAME.head + COUNCIL_FRAME.chairsTop + layout.chairs.height + layout.spare);
        expect(layout.bandTop, where).toBe(height - COUNCIL_FRAME.band - layout.fanView);
      }
    }
    // The screen measures the government card's foot, takes the band from the
    // layout, and sets the step after every draw and when the fonts arrive.
    const fit = braceBody(SCREEN, 'function fitDoctrineStack(');
    expect(fit).toContain('const room = screenLayout.bandTop - foot - DOCTRINE_STACK.clearance;');
    expect(fit).toContain('const step = doctrineStackStep(room, strips.length, strip);');
    expect(fit).toContain("tucks.style.setProperty('--tuck-overlap', `${strip - step}px`);");
    expect(SCREEN.match(/fitDoctrineStack\(\);/g)?.length).toBe(2);
    // A stack tucked further shows each name at its strip's foot.
    const css = style('statecraftScreen.css');
    expect(css).toContain('.council-tucks[data-tight] .of-tuck-pay {\n  display: none;');
  });

  it('gives the compact column a seat with no chair words in sight and strips of one short line each', () => {
    const register = braceBody(SCREEN, 'function drawRegister(');
    expect(register).toContain("if (screenLayout.government < COUNCIL_FRAME.government.wide) column.dataset.narrow = 'true';");
    const css = style('statecraftScreen.css');
    // The chair words and their label stay for a screen reader only.
    expect(css).toContain('.council-gov[data-narrow] .gov-chairs > .gov-label,\n.council-gov[data-narrow] .gov-chair-words {');
    // One fixed short strip: the name on one line, the figures on one line, smaller.
    expect(css).toContain('.council-gov[data-narrow] .council-tuck {\n  height: 46px;');
    const pay = css.slice(css.indexOf('.council-gov[data-narrow] .council-tuck .of-tuck-pay {'));
    expect(pay.slice(0, pay.indexOf('}'))).toContain('flex-wrap: nowrap;');
    expect(pay.slice(0, pay.indexOf('}'))).toContain('font-size: var(--size-label);');
  });

  it('draws the screen again when the window changes size, and lets go of the listener', () => {
    expect(SCREEN).toContain("window.addEventListener('resize', onWindowResize);");
    expect(SCREEN).toContain("window.removeEventListener('resize', onWindowResize);");
  });
});

/**
 * **The three tabs over the hand** (ruled 2026-11-25, `docs/flags.md`,
 * "Statecraft screen: charters and commissions in tabs"). The readings and the
 * slips are `test/ui/statecraftShelf.test.ts`; this block pins how the screen
 * uses them.
 */
describe('the tabs over the hand: Orders, Commissions and Charters', () => {
  it('draws the tabs in the band, and under them the fan of Orders or a shelf of slips', () => {
    const band = braceBody(SCREEN, 'function drawBand(');
    expect(band).toContain("label.append(tabsNode(model, 'tab', chooseTab));");
    // The H key still opens the whole hand.
    expect(band).toContain("opens.append(keyMark('H'), element('span', 'orders-hand-key-words', ` ${ORDERS_WORDS.handOpens}`));");
    const paint = braceBody(SCREEN, 'function paint(): void');
    expect(paint).toContain('const hand = split.orders;');
    expect(paint).toContain(
      "const under = tab === 'orders' ? drawHand(sc, hand) : shelfNode(tab, shelfSlips(state, seat, tab, split), 'row');",
    );
  });

  it('fills the fan from the Orders tab only, which holds the cards a chair can take', () => {
    const hand = braceBody(SCREEN, 'function handOf(');
    expect(hand).toContain('const split = handSplit(sc, seated);');
    expect(braceBody(SHELF, 'export function handSplit(')).toContain('orders: seatable.filter((id) => !seated.has(id)),');
    // A drag starts only on a fan card or a chair, so a slip is never carried.
    expect(braceBody(SCREEN, 'function onPressStart(')).toContain("target.closest<HTMLElement>('.council-fan .orders-handcard')");
    expect(SHELF).toContain("const slip = element('article',");
    expect(SHELF).not.toMatch(/element\('button', 'council-slip/);
  });

  it('gives the whole-hand layer the same tabs and shelves', () => {
    const paint = braceBody(SCREEN, 'function paint(): void');
    expect(paint).toContain("tabs: tabsNode(tabs, 'viewtab', chooseTab),");
    expect(paint).toContain("shelf: tab === 'orders' ? null : shelfNode(tab, shelfSlips(state, seat, tab, split), 'grid'),");
    expect(braceBody(LAYERS, 'export function handViewNode(')).toContain('veil.append(split.tabs);');
  });

  it('opens on Orders each time, or on the tab of the card openAt names', () => {
    const shell = between(SCREEN, 'const shell = createModalShell({', 'return {');
    expect(shell).toContain('tab = openingTab;');
    expect(shell).toContain("openingTab = 'orders';");
    expect(braceBody(SCREEN, 'function endVisit(')).toContain("tab = 'orders';");
    expect(between(SCREEN, 'openAt(card: OrderId): void {', 'close: shell.close')).toContain('openingTab = shelfTabOf(card);');
  });

  it('puts a held card back before it changes tab, and sends a commission or charter from the binder to its slip', () => {
    expect(braceBody(SCREEN, 'function chooseTab(')).toContain('if (held !== null) putBack();');
    const binder = braceBody(SCREEN, 'function drawBinder(');
    expect(binder).toContain('const shelf = shelfTabOf(entry.id);');
    expect(binder).toContain('const never = neverSeatedError(sc, entry.id);');
  });

  it('keeps what has been seen in the screen alone, never in the game or a save', () => {
    expect(SCREEN).toContain('const seen = createSeenRecord();');
    // The record is read and written only through its own three verbs.
    expect(SHELF).not.toMatch(/statecraft\.[a-zA-Z]+\s*=[^=]/);
    expect(SHELF).not.toContain('applyCommand');
    // A new game is looked at before its first draft.
    expect(between(SCREEN, 'refresh(): void {', 'dispose: shell.dispose')).toContain('seen.sync(options.getState());');
    expect(uiSource('main.ts')).toContain("controls.refresh(next === null ? 0 : resumeSeat(game.state));\n    // The Statecraft screen looks at the new game now");
  });

  it('says in the hint why a shelf has no chair', () => {
    expect(braceBody(SCREEN, 'function paintHint(')).toContain(
      "hintNode.textContent = tab === 'orders' ? ORDERS_WORDS.hint : SHELF_WORDS.hint[tab];",
    );
  });

  it('styles the tabs and slips in the screen’s own sheet, the numbers in tabular mono', () => {
    const css = style('statecraftScreen.css');
    for (const rule of ['.council-tab-count {', '.council-slip-fig {']) {
      const body = css.slice(css.indexOf(rule), css.indexOf('}', css.indexOf(rule)));
      expect(body, rule).toContain('font-family: var(--face-num);');
      expect(body, rule).toContain('font-variant-numeric: tabular-nums;');
    }
    expect(css).toContain(".council-tab[aria-pressed='true'] {");
    expect(css).toContain('.council-slip.is-new {');
    expect(css).toContain('.council-slip.is-met {');
  });
});

describe('the fan (frame C6)', () => {
  it('turns and drops the cards on the board’s arc', () => {
    const nine = fanPlacement(9, 1240);
    expect(nine.cards.map((card) => card.rotate)).toEqual([-6.4, -4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8, 6.4]);
    expect(nine.cards.map((card) => card.drop)).toEqual([26, 14, 6, 2, 0, 2, 6, 14, 26]);
    const six = fanPlacement(6, 1240);
    expect(six.cards.map((card) => card.rotate)).toEqual([-4, -2.4, -0.8, 0.8, 2.4, 4]);
    expect(six.cards.map((card) => card.drop)).toEqual([10, 4, 0, 0, 4, 10]);
  });

  it('overlaps the cards evenly when they do not fit side by side, and keeps them in the room', () => {
    const many = fanPlacement(14, 1240);
    expect(many.step).toBeLessThan(COUNCIL_FRAME.fanCard.width);
    expect(many.cards[13]!.left + COUNCIL_FRAME.fanCard.width).toBeLessThanOrEqual(1240);
    expect(Math.max(...many.cards.map((card) => Math.abs(card.rotate)))).toBeLessThanOrEqual(6.4);
    expect(Math.max(...many.cards.map((card) => card.drop))).toBeLessThanOrEqual(26);
  });

  it('sets each card of the hand as the full face, with no figure', () => {
    const hand = braceBody(SCREEN, 'function drawHand(');
    expect(hand).toContain("dressOrderFace(face, id, { where: 'hand', inControl: true, plate: null });");
    expect(hand).toContain("face.dataset.form = 'fan';");
  });
});

describe('the pay plate (frames PL and PM)', () => {
  it('reads a stamp’s figures back to their yields and meters, signs kept', () => {
    expect(
      plateFigures([
        { glyph: YIELD_GLYPH.food, amount: 25 },
        { glyph: METER_GLYPH.happiness, amount: -3 },
        { glyph: METER_GLYPH.authority, amount: 2 },
      ]),
    ).toEqual([
      { voice: 'food', amount: 25 },
      { voice: 'happiness', amount: -3 },
      { voice: 'authority', amount: 2 },
    ]);
  });

  it('picks the plate by the reading: figures, "+0" and the reason, or none', () => {
    const plate = braceBody(LIVE, 'function plateOfStamp(');
    expect(plate).toContain("if (reading.figures.length > 0) return { kind: 'pays', figures: plateFigures(reading.figures) };");
    // Renown each turn is one of the stamp's figures since stage 8, read back to its voice by its glyph.
    expect(braceBody(LIVE, 'function voiceOfGlyph(')).toContain("if (glyph === RENOWN_FIGURE_GLYPH) return 'renown';");
    // A card that pays on an occasion has no plate, and so has a rule.
    expect(plate).toContain('if (!stampIsEmpty(reading)) return null;');
    expect(plate).toContain('if (!cardCanPay(card)) return null;');
    expect(plate).toContain('idleReasonWords(cardIdleReason(state, seat, card))');
    // A card played this visit shows no figure until Confirm.
    expect(stagedLive().plate).toBeNull();
  });

  it('draws the plate at the card’s foot in place of the tablet and the live line', () => {
    const id = ORDER_IDS.find((one) => orderIsDealt(one) && firstFigure(orderDef(one).text ?? '') !== null)!;
    const pays = { kind: 'pays' as const, figures: [{ voice: 'gold' as const, amount: 15 }] };
    expect(orderFaceModel(id, { where: 'played', plate: pays }).tablet).toBeNull();
    expect(orderFaceModel(id, { where: 'played', plate: null }).tablet).toBeNull();
    const face = uiSource('orderFace.ts');
    expect(face).toContain('if (state.plate === undefined) inner.append(colophonNode(model, state));');
    const css = style('orderFace.css');
    expect(css).toContain('.order-face .of-pay {');
    expect(css).toContain(".of-pay-fig[data-sign='minus'] {\n  color: var(--rubric, #ab3d1e);");
  });

  it('draws the government as a full card in the Doctrine’s frame, with the crown', () => {
    const model = orderFaceModel(GOVERNMENT_IDS[0]!, { where: 'played', plate: null });
    expect(model.kind).toBe('government');
    expect(model.frame).toBe('doctrine');
    expect(model.ink).toBe('gilt');
    expect(model.plate).toBe('Government');
    expect(model.suits).toEqual(['crowns']);
  });
});

describe('the totals line (frame N4), and the change a held card would make (frame CH)', () => {
  it('reads the totals, the plates and the chips from one reading: the whole council, folded', () => {
    // Stage 2 (`docs/plans/ui-critique-2026-10-16.md`, "After the Council screen
    // landed"): the council's own impact list, never the Ledger's split and never
    // a sum of the plates. A plate is a share of it and a chip a difference of it.
    const totals = uiSource('councilTotals.ts');
    expect(totals).not.toContain('meterCardShares');
    expect(totals).not.toContain('foldDeck');
    expect(braceBody(totals, 'export function councilPlate(')).toContain(
      'const amount = roundYield(council[voice]) - roundYieldDifference(council[voice], own[voice]);',
    );
    expect(braceBody(totals, 'export function councilChange(')).toContain('change[voice] = will[voice] - was[voice];');
    expect(SCREEN).not.toContain("from './ledgerScreen'");
  });

  it('puts the nine figures in the board’s order: the six yields, happiness and authority, then renown', () => {
    // Renown each turn joined the line in stage 7 (the user, 2026-11-19: "lets
    // add renown to the in-play and orders yield screen").
    expect(COUNCIL_VOICES).toEqual(['food', 'production', 'gold', 'science', 'culture', 'faith', 'happiness', 'authority', 'renown']);
  });

  it('measures the change once when the chair under the card changes, never on a pointer move', () => {
    const over = braceBody(SCREEN, 'function noteOver(');
    expect(over).toContain('if ((over?.index ?? null) === index) return;');
    // A card held out of a chair is measured against the chairs before the lift.
    expect(over).toContain('const base = beforeLift ?? ctx.arrangement;');
    expect(over).toContain('councilChange(ctx.state, ctx.seat, base, target, live ?? undefined)');
    expect(braceBody(SCREEN, 'function onPointerMove(')).not.toContain('councilChange');
    expect(braceBody(SCREEN, 'function onPressMove(')).not.toContain('councilChange');
    expect(SCREEN.match(/councilChange\(/g) ?? []).toHaveLength(1);
    expect(uiSource('councilTotals.ts')).toContain(
      'const was = councilFigures(now ?? foldImpactVoices(explainCouncil(stagedState(state, seat, before), seat)));',
    );
  });
});

describe('a card held out of its chair (the user, 2026-11-18)', () => {
  it('holds a seated card on a click, and a sealed card refuses with the reducer’s sentence', () => {
    const lift = braceBody(SCREEN, 'function lift(index: number,');
    expect(lift).toContain('const problem = removeError(ctx.state, ctx.seat, ctx.arrangement, index);');
    expect(lift).toContain('held = entry.card;');
  });

  it('takes the card off its chair when it is put down away from every chair', () => {
    const off = braceBody(SCREEN, 'function takeOff(');
    // The removal stands: the arrangement before the lift is not put back.
    expect(off).not.toContain('staged = beforeLift');
    expect(off).toContain('beforeLift = null;');
    const click = braceBody(SCREEN, 'function onClothClick(');
    expect(click).toContain("target.closest('button, [data-chair], .orders-veil, input, a, [data-nav]') !== null");
    expect(click).toContain('if (beforeLift !== null) takeOff();');
    expect(SCREEN).toContain("body.addEventListener('click', onClothClick);");
    // A click on the hand is away from every chair too.
    expect(braceBody(SCREEN, 'function take(id: OrderId,')).toContain('if (beforeLift !== null) takeOff();');
  });

  it('puts a held card back with Escape, and takes a card off its chair with Delete or Backspace', () => {
    const keys = braceBody(SCREEN, 'function onKey(event: KeyboardEvent)');
    expect(keys).toContain("(event.key === 'Delete' || event.key === 'Backspace') && layer === null");
    expect(keys.indexOf("event.key === 'Escape' && held !== null")).toBeLessThan(keys.indexOf("event.key === 'Delete'"));
    const byKey = braceBody(SCREEN, 'function takeOffByKey(');
    expect(byKey).toContain('const problem = removeError(ctx.state, ctx.seat, ctx.arrangement, index);');
    expect(byKey).toContain('staged = remove(ctx.arrangement, index);');
  });
});

/**
 * **Drag and drop beside click then click** (stage 2, Part B; the user,
 * 2026-11-18: "could we support both?"). This suite has no DOM, so it pins the
 * one claim that makes the rule true: a drag picks a card up and puts it down
 * through the very functions the clicks use, so a drag stages exactly what the
 * same clicks would.
 */
describe('drag and drop, beside click then click', () => {
  it('waits for a small move before a press is a drag, so a plain click is still a click', () => {
    expect(SCREEN).toContain('const DRAG_THRESHOLD = 6;');
    const move = braceBody(SCREEN, 'function onPressMove(');
    expect(move).toContain('if (Math.hypot(at.x - press.x, at.y - press.y) < DRAG_THRESHOLD) return;');
    // A release that never moved does nothing of its own: the click handlers do the rest.
    expect(braceBody(SCREEN, 'function onPressEnd(')).toContain('if (!wasDragging) return;');
  });

  it('picks a card up as a click does, and a sealed card refuses with its reason', () => {
    const begin = between(SCREEN, 'function beginDrag(', 'function onPressMove(');
    expect(begin).toContain('holdFromHand(from.id, at);');
    // The click's own lift: `removeError` refuses a sealed card with the reducer's sentence.
    expect(begin).toContain('lift(from.index, null);');
    expect(begin).toContain('if (held === null) return false;');
  });

  it('puts a card down as a second click does: on a chair, or away from every chair', () => {
    const end = braceBody(SCREEN, 'function onPressEnd(');
    expect(end).toContain('drop(index, null);');
    // A chair that refused: the card goes back where it came from.
    expect(end).toContain('if (held !== null) {\n        putBack();');
    // Away from every chair: the same two lines a click on the cloth runs.
    const away = 'if (beforeLift !== null) takeOff();\n    else putBack();';
    expect(end).toContain(away);
    expect(braceBody(SCREEN, 'function onClothClick(')).toContain(away);
  });

  it('shows the chips for the chair under the card, read from the page so a touch works too', () => {
    const move = braceBody(SCREEN, 'function onPressMove(');
    expect(move).toContain('noteOver(chairUnder(at.x, at.y));');
    expect(braceBody(SCREEN, 'function chairUnder(')).toContain('document.elementFromPoint(x, y)');
    expect(braceBody(SCREEN, 'function onPressStart(')).toContain('target.releasePointerCapture(event.pointerId)');
  });

  it('ends a drag with Escape, and ignores the click its release sends', () => {
    const keys = braceBody(SCREEN, 'function onKey(event: KeyboardEvent)');
    expect(keys).toContain('cancelDrag();\n      putBack();');
    expect(SCREEN).toContain("layerHost.addEventListener('click', onDragClick, true);");
    expect(SCREEN).toContain("layerHost.removeEventListener('click', onDragClick, true);");
  });

  it('lets the release of a cancelled drag do nothing, and sends the card back when the browser takes the pointer', () => {
    const end = braceBody(SCREEN, 'function onPressEnd(event: PointerEvent)');
    expect(end).toContain('cancelledPointer === event.pointerId');
    expect(end).toContain("if (event.type === 'pointercancel') {\n      putBack();");
    expect(braceBody(SCREEN, 'function cancelDrag()')).toContain('cancelledPointer = press?.pointerId ?? null;');
    // A press clears what an earlier cancel left, so no later click is lost.
    expect(braceBody(SCREEN, 'function onPressStart(event: PointerEvent)')).toContain('cancelledPointer = null;');
  });

  it('neither scrolls nor selects text while a card is carried, by mouse or by finger', () => {
    expect(braceBody(SCREEN, 'function onPressMove(')).toContain('event.preventDefault();');
    expect(SCREEN).toContain("window.addEventListener('pointermove', onPressMove, { passive: false });");
    const css = style('statecraftScreen.css');
    expect(css).toContain('.council-fan .orders-handcard,\n.orders-seat {\n  touch-action: none;');
    expect(css).toContain('user-select: none;');
  });
});

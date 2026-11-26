/**
 * **The In play board** (`src/ui/inPlayBoard.ts`, drawn by `inPlayScreen.ts`
 * with the forms of `inPlayForms.ts`): the fourth pass, approved 2026-11-26
 * (`docs/flags.md`, "In play: the user's comments on the fourth pass"). Core
 * tier, on the short game of `inPlayHelpers.ts` with commissions and a charter.
 *
 * What is held here:
 *
 *   - the three groups and their places, and like kinds together with a quiet
 *     line between them and no heading;
 *   - descending order at rest and with a voice pressed;
 *   - one headline figure on each plate, and one stripe for each other voice
 *     in the fixed order;
 *   - one card's timed effects as one pile with a count;
 *   - the full screen view's tabs and their counts;
 *   - a charter's figure: the new reading, and in no sum;
 *   - an open commission: no plate figure;
 *   - the line under the head: its three numbers add up;
 *   - the shelves fit the window at 1280 and at 1728 wide;
 *   - no raw keyword mark on a card.
 */

import { afterEach, describe, expect, it } from 'vitest';

import { COUNCIL_VOICES, type CouncilVoice } from '../../src/ui/councilTotals';
import {
  type BoardKind,
  type InPlayObject,
  BOARD_KINDS,
  CARD_RATIO,
  IN_PLAY_TABS,
  LARGE_STEP,
  KIND_GROUP,
  KIND_TAB,
  SHELF_ROWS,
  TAB_RUNS,
  boardObjects,
  cardHeight,
  exactFigure,
  fullCardWidth,
  groupCount,
  headlineVoice,
  inPlayShelves,
  pileTimed,
  plateFace,
  rightColumnWidth,
  shelfMeasures,
  shortFigure,
  sortObjects,
  tabCount,
} from '../../src/ui/inPlayBoard';
import { CARD_WORDS, cardLabel, inPlayCardNode, inPlayPlateNode } from '../../src/ui/inPlayForms';
import {
  IN_PLAY_GROUPS,
  allPieces,
  charterPlate,
  chairSources,
  inPlayBreakdown,
  inPlayLayout,
  readInPlay,
} from '../../src/ui/inPlayPieces';
import { roundYield } from '../../src/sim/yieldFormat';
import type { InPlayEntry } from '../../src/ui/inPlayPieces';
import type { OrderId } from '../../src/sim/statecraftData';
import { DEEDS, boardWithDeeds, inPlayFixture } from './inPlayHelpers';
import { type FakeNode, installFakeDom } from './keywordCardsHelpers';
import { braceBody, uiSource } from './sourceHelpers';

const SCREEN = uiSource('inPlayScreen.ts');
const deeds = (): ReturnType<typeof boardWithDeeds> => boardWithDeeds(inPlayFixture('opening'));

let restore: (() => void) | null = null;
afterEach(() => {
  restore?.();
  restore = null;
});

/** An object with these figures, for the sort and the plate. */
function object(key: string, pays: Partial<Record<CouncilVoice, number>> | null, kind: BoardKind = 'wonder'): InPlayObject {
  const entry = { key, kind, group: 'standing', form: 'wonder', name: key, sub: null, card: null, piece: null, subject: null, link: null } as unknown as InPlayEntry;
  return { key, kind, entry, members: [entry], pays, inNoSum: false };
}

describe('three groups, like kinds together', () => {
  it('puts Standing at the left, then the council above Temporary at the right', () => {
    expect([...IN_PLAY_GROUPS]).toEqual(['standing', 'council', 'temporary']);
    for (const kind of ['wonder', 'building', 'legacy', 'belief', 'met', 'charter'] as const) expect(KIND_GROUP[kind], kind).toBe('standing');
    for (const kind of ['government', 'doctrine', 'order'] as const) expect(KIND_GROUP[kind], kind).toBe('council');
    for (const kind of ['timed', 'open'] as const) expect(KIND_GROUP[kind], kind).toBe('temporary');
    // The board: Standing is the grid's first column, the council and Temporary share the second.
    const board = braceBody(SCREEN, 'function boardNode(objects: BoardObjects): HTMLElement');
    expect(board).toContain("if (group === 'standing') board.append(section);");
    expect(board).toContain('else right.append(section);');
  });

  it('lays each group in rows of like kinds, a line between two kinds, and no heading for a kind', () => {
    expect(SHELF_ROWS.standing.map((row) => row.kinds)).toEqual([['wonder', 'building'], ['legacy', 'belief'], ['met', 'charter']]);
    expect(SHELF_ROWS.standing.every((row) => row.parted)).toBe(true);
    // The council: the government and its Doctrines in the first row, then the Orders.
    expect(SHELF_ROWS.council.map((row) => row.kinds)).toEqual([['government', 'doctrine'], ['order']]);
    expect(SHELF_ROWS.temporary.map((row) => row.kinds)).toEqual([['timed'], ['open']]);
    const board = braceBody(SCREEN, 'function boardNode(objects: BoardObjects): HTMLElement');
    expect(board).toContain('if (index > 0 && row.parted) node.append(sepNode());');
    // A group has a name and a count, and nothing more; a run has no heading.
    expect(braceBody(SCREEN, 'function groupName(')).not.toContain("'small'");
    expect(braceBody(SCREEN, 'function runNode(')).not.toMatch(/'h[1-6]'/);
  });

  it('puts every piece of the layout on the board once, a timed card’s pieces in one pile', () => {
    const state = deeds();
    const layout = inPlayLayout(state, 0);
    const reading = readInPlay(state, 0, layout);
    const objects = boardObjects(layout, reading);
    const members = BOARD_KINDS.flatMap((kind) => objects[kind].flatMap((one) => one.members.map((entry) => entry.key)));
    const entries = [...layout.government, ...layout.stacks.flatMap((stack) => stack.entries)].map((entry) => entry.key);
    expect([...members].sort()).toEqual([...entries].sort());
    expect(groupCount(objects, 'council')).toBe(layout.government.length + objects.order.length);
  });
});

describe('the order of a kind', () => {
  it('puts the highest headline figure first at rest, and the six yields before the meters', () => {
    const list = [object('a', { gold: 12 }), object('b', { science: 900, culture: 30 }), object('c', { happiness: 40 }), object('d', { production: 200 })];
    expect(sortObjects(list, null).map((one) => one.key)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('sorts by the pressed voice, then what costs it, then what pays none of it last', () => {
    const list = [object('a', { gold: 12 }), object('b', { science: 9 }), object('c', { science: -4 }), object('d', { science: 90, gold: 1 })];
    expect(sortObjects(list, 'science').map((one) => one.key)).toEqual(['d', 'b', 'c', 'a']);
  });

  it('keeps each kind of the real board in descending order, at rest and with a voice pressed', () => {
    const state = deeds();
    const layout = inPlayLayout(state, 0);
    const objects = boardObjects(layout, readInPlay(state, 0, layout));
    for (const kind of BOARD_KINDS) {
      const rest = sortObjects(objects[kind], null).map((one) => headlineVoice(one.pays));
      const figures = sortObjects(objects[kind], null)
        .filter((one) => headlineVoice(one.pays) !== null && ['food', 'production', 'gold', 'science', 'culture', 'faith'].includes(headlineVoice(one.pays)!))
        .map((one) => one.pays![headlineVoice(one.pays)!]!);
      expect(figures, kind).toEqual([...figures].sort((a, b) => b - a));
      expect(rest.length, kind).toBe(objects[kind].length);
      for (const voice of COUNCIL_VOICES) {
        const pressed = sortObjects(objects[kind], voice).map((one) => one.pays?.[voice] ?? 0);
        const paying = pressed.filter((amount) => amount > 0);
        expect(paying, `${kind} ${voice}`).toEqual([...paying].sort((a, b) => b - a));
        // Nothing that pays it after something that pays none of it.
        const firstNone = pressed.findIndex((amount) => amount === 0);
        if (firstNone >= 0) expect(pressed.slice(firstNone).every((amount) => amount <= 0), `${kind} ${voice}`).toBe(true);
      }
    }
  });
});

describe('the pay plate: one figure, and a stripe for each other voice', () => {
  it('shows the headline figure at rest and the pressed voice with one pressed, the rest as stripes in the fixed order', () => {
    const pays = { renown: 2, culture: 30, food: 5, science: 900, happiness: 4 };
    expect(plateFace(pays, null)).toEqual({ voice: 'science', amount: 900, others: ['food', 'culture', 'happiness', 'renown'] });
    expect(plateFace(pays, 'culture')).toEqual({ voice: 'culture', amount: 30, others: ['food', 'science', 'happiness', 'renown'] });
    expect(plateFace(pays, 'gold')).toEqual({ voice: null, amount: 0, others: ['food', 'science', 'culture', 'happiness', 'renown'] });
    // Happiness, authority and renown head a plate only when none of the six is paid.
    expect(plateFace({ happiness: 3, authority: 7 }, null).voice).toBe('authority');
    expect(headlineVoice({ gold: -40, faith: 12 })).toBe('gold');
  });

  it('draws one figure and one stripe for each other voice, in order', () => {
    restore = installFakeDom().restore;
    const node = inPlayPlateNode(plateFace({ faith: 2, food: 9, production: 1300 }, null)) as unknown as FakeNode;
    expect(node.querySelectorAll('.ip-yf')).toHaveLength(1);
    expect(node.querySelector('.ip-yf')!.textContent).toBe('1.3k');
    expect(node.querySelector('.ip-stripes')!.childNodes.map((stripe) => stripe.dataset.voice)).toEqual(['food', 'faith']);
  });

  it('writes a figure whole, 1.2k from a thousand, with no plus sign and a real minus sign', () => {
    expect(shortFigure(999)).toBe('999');
    expect(shortFigure(1000)).toBe('1.0k');
    expect(shortFigure(1249)).toBe('1.2k');
    expect(shortFigure(9949)).toBe('9.9k');
    expect(shortFigure(9950)).toBe('10k');
    expect(shortFigure(-30)).toBe('−30');
    expect(shortFigure(12.6)).toBe('13');
    expect(exactFigure(4361)).toBe('4,361');
    for (const figure of [shortFigure(5), exactFigure(5)]) expect(figure).not.toContain('+');
  });
});

describe('Temporary: one card’s timed effects are one pile', () => {
  it('stacks one card on several holders with a count, sums the figures and keeps the turns', () => {
    const tag = (key: string, card: string, turns: number): InPlayEntry =>
      ({ key, kind: 'timed', group: 'temporary', form: 'timed', name: card, sub: key, card, piece: null, subject: null, turnsLeft: turns, link: null }) as unknown as InPlayEntry;
    const plates = new Map([
      ['a', [{ voice: 'science' as const, amount: 40 }]],
      ['b', [{ voice: 'science' as const, amount: 10 }, { voice: 'faith' as const, amount: 2 }]],
      ['c', [{ voice: 'culture' as const, amount: 5 }]],
    ]);
    const piles = pileTimed([tag('a', 'omen', 10), tag('b', 'omen', 20), tag('c', 'arms', 3)], { plates } as never);
    expect(piles).toHaveLength(2);
    expect(piles[0]!.key).toBe('pile:omen');
    expect(piles[0]!.members).toHaveLength(2);
    expect(piles[0]!.pays).toEqual({ science: 50, faith: 2 });
    expect(piles[0]!.turns).toEqual({ least: 10, most: 20 });
    // A card on one holder stays a piece.
    expect(piles[1]!.key).toBe('c');
    expect(piles[1]!.members).toHaveLength(1);
  });

  it('wears the count on the pile’s card', () => {
    restore = installFakeDom().restore;
    const entry = { key: 'a', kind: 'timed', group: 'temporary', form: 'timed', name: 'Omen Reading', sub: 'Ur', card: 'omen', piece: null, subject: null, turnsLeft: 10, link: null } as unknown as InPlayEntry;
    const pile: InPlayObject = { key: 'pile:omen', kind: 'timed', entry, members: [entry, entry, entry], pays: { science: 30 }, inNoSum: false, turns: { least: 10, most: 20 } };
    const node = inPlayCardNode(pile, null, {}, { width: 96 }) as unknown as FakeNode;
    expect(node.querySelector('.ip-count')!.textContent).toBe('×3');
    expect(node.className).toContain('is-pile');
  });
});

describe('commissions and charters', () => {
  it('shows a met commission, open commissions and a charter, each in its group', () => {
    const layout = inPlayLayout(deeds(), 0);
    const kinds = (id: string): string[] => layout.stacks.find((stack) => stack.id === id)!.entries.map((entry) => entry.card!);
    expect(kinds('met')).toEqual(expect.arrayContaining([DEEDS.lasting, DEEDS.once]));
    expect(kinds('open')).toEqual(expect.arrayContaining([...DEEDS.open]));
    expect(kinds('charter')).toContain(DEEDS.charter);
    const met = layout.stacks.find((stack) => stack.id === 'met')!.entries;
    // A reward that lasts is a piece of the walk; one paid once is shown, with no figure.
    expect(met.find((entry) => entry.card === DEEDS.lasting)!.piece).toEqual({ kind: 'commission', card: DEEDS.lasting });
    expect(met.find((entry) => entry.card === DEEDS.once)!.piece).toBeNull();
    expect(met.find((entry) => entry.card === DEEDS.once)!.metTurn).toBeDefined();
  });

  it('gives a charter the new reading as its figure, and puts it in no sum', () => {
    const state = deeds();
    const layout = inPlayLayout(state, 0);
    const reading = readInPlay(state, 0, layout);
    const key = `charter:${DEEDS.charter}`;
    const own = charterPlate(state, 0, DEEDS.charter as OrderId);
    expect(reading.plates.get(key)).toEqual(own.plate);
    // The Chapel in the first town pays: the figure is not empty.
    expect(own.plate.length).toBeGreaterThan(0);
    // In no sum: no piece, so not in the totals, and no row of the line under the head.
    expect(allPieces(layout).some((piece) => JSON.stringify(piece).includes(DEEDS.charter))).toBe(false);
    for (const voice of COUNCIL_VOICES) {
      const sheet = inPlayBreakdown(state, 0, layout, reading, voice);
      const rows = sheet.sections.flatMap((section) => section.rows.map((row) => row.label));
      expect(rows, voice).not.toContain(layout.stacks.find((stack) => stack.id === 'charter')!.entries[0]!.name);
    }
    const objects = boardObjects(layout, reading);
    expect(objects.charter[0]!.inNoSum).toBe(true);
  });

  it('draws a charter’s plate on a dotted rule, and an open commission’s with its count and no figure', () => {
    restore = installFakeDom().restore;
    const ref = inPlayPlateNode(plateFace({ culture: 12 }, null), { inNoSum: true }) as unknown as FakeNode;
    expect(ref.className).toContain('is-ref');
    const entry = { key: 'open:x', kind: 'open', group: 'temporary', form: 'open', name: 'The Strongroom', sub: null, card: 'theStrongroom', piece: null, subject: null, link: null } as unknown as InPlayEntry;
    const open: InPlayObject = { key: entry.key, kind: 'open', entry, members: [entry], pays: {}, inNoSum: false, share: 0.5 };
    const card = inPlayCardNode(open, null, { goal: { words: 'gold in your treasury', count: '1.4k / 1.5k', share: 0.92 } }, { width: 112 }) as unknown as FakeNode;
    expect(card.querySelectorAll('.ip-yf')).toHaveLength(0);
    expect(card.querySelector('.ip-have')!.textContent).toBe('1.4k / 1.5k');
    expect(card.querySelector('.ip-goal')!.textContent).toBe('gold in your treasury');
    // A voice pressed: an open commission pays none of it.
    const pressed = inPlayCardNode(open, 'science', {}, { width: 112 }) as unknown as FakeNode;
    expect(pressed.className).toContain('is-dim');
  });

  it('says a reward paid once in plain words, with no figure', () => {
    restore = installFakeDom().restore;
    const entry = { key: 'commission:x', kind: 'met', group: 'standing', form: 'commission', name: 'The Golden Bull', sub: null, card: 'x', piece: null, subject: null, metTurn: 89, link: null } as unknown as InPlayEntry;
    const met: InPlayObject = { key: entry.key, kind: 'met', entry, members: [entry], pays: {}, inNoSum: false };
    const card = inPlayCardNode(met, null, { note: { words: CARD_WORDS.metOnTurn, figure: '89' }, idle: CARD_WORDS.paidOnce }, { width: 96 }) as unknown as FakeNode;
    expect(card.querySelectorAll('.ip-yf')).toHaveLength(0);
    expect(card.querySelector('.ip-idle')!.textContent).toBe(CARD_WORDS.paidOnce);
  });
});

describe('the line under the head', () => {
  it('adds everything in play and the other sources up to your empire, from the game’s own fold', () => {
    const state = deeds();
    const layout = inPlayLayout(state, 0);
    const reading = readInPlay(state, 0, layout);
    for (const voice of COUNCIL_VOICES) {
      const sheet = inPlayBreakdown(state, 0, layout, reading, voice);
      expect(sheet.together, voice).toBe(roundYield(reading.total[voice]));
      expect(sheet.together + sheet.other, voice).toBe(sheet.empire);
      // The rows behind "other sources" add up to it.
      const rest = sheet.sections.filter((section) => section.heading !== 'In play' && section.heading !== 'By family').flatMap((section) => section.rows);
      expect(rest.reduce((sum, row) => sum + row.amount, 0), voice).toBe(sheet.other);
    }
  });
});

describe('the full screen view', () => {
  it('has a tab for each kind, in the board’s reading order, the council’s among them', () => {
    expect([...IN_PLAY_TABS]).toEqual(['wonders', 'buildings', 'legacies', 'beliefs', 'commissions', 'charters', 'council', 'temporary']);
    // Every kind's "more" opens a tab that holds it.
    for (const kind of BOARD_KINDS) expect(TAB_RUNS[KIND_TAB[kind]].flat(), kind).toContain(kind);
    // Empire buildings have their own tab, apart from the wonders.
    expect(TAB_RUNS.wonders.flat()).toEqual(['wonder']);
    expect(TAB_RUNS.buildings.flat()).toEqual(['building']);
    // The council's "more" opens the council's tab.
    expect(KIND_TAB.order).toBe('council');
  });

  it('counts each tab’s objects', () => {
    const state = deeds();
    const layout = inPlayLayout(state, 0);
    const objects = boardObjects(layout, readInPlay(state, 0, layout));
    expect(tabCount(objects, 'wonders')).toBe(objects.wonder.length);
    expect(tabCount(objects, 'commissions')).toBe(objects.met.length + objects.open.length);
    expect(tabCount(objects, 'council')).toBe(1 + objects.doctrine.length + objects.order.length);
    expect(tabCount(objects, 'temporary')).toBe(objects.timed.length + objects.open.length);
  });

  it('returns on “← In play”, Escape and the close control', () => {
    expect(SCREEN).toContain("link.append(element('span', undefined, `← ${IN_PLAY_WORDS.toInPlay}`), keyMark('Esc'));");
    const keys = braceBody(SCREEN, 'function onKey(event: KeyboardEvent): boolean');
    expect(keys.indexOf('if (tab !== null) {')).toBeLessThan(keys.indexOf('if (lens !== null) {'));
    expect(braceBody(SCREEN, 'function onCloseControl(event: Event): void')).toContain('event.stopImmediatePropagation();');
    // Registered before the shell's own listener, so it can stop that one.
    expect(SCREEN.indexOf("closeButton.addEventListener('click', onCloseControl);")).toBeLessThan(SCREEN.indexOf('const shell = createModalShell({'));
  });
});

describe('every kind keeps its shape (the user, 2026-11-26: "could we preserve the aspect ratios?")', () => {
  it('gives each kind one shape at both window sizes and in the full screen view, and only the type step between them', () => {
    const small = shelfMeasures(1280);
    const large = shelfMeasures(1728);
    for (const kind of BOARD_KINDS) {
      const shape = (width: number): number => width / cardHeight(kind, width);
      for (const width of [small.card[kind], large.card[kind], fullCardWidth(kind, 1280), fullCardWidth(kind, 1728)]) {
        expect(Math.abs(shape(width) - CARD_RATIO[kind]), kind).toBeLessThan(0.03);
      }
      expect(Math.abs(large.card[kind] / small.card[kind] - LARGE_STEP), kind).toBeLessThan(0.02);
    }
    // A building is a wonder's plate in shape, so a lone one in an early game is not narrow and tall.
    expect(CARD_RATIO.building).toBe(CARD_RATIO.wonder);
    expect(CARD_RATIO.wonder).toBeGreaterThan(1);
  });

  it('draws the timed tags and the open commissions in the shipped tag’s shape (206 by 125), no larger', () => {
    for (const kind of ['timed', 'open'] as const) {
      expect(CARD_RATIO[kind]).toBe(206 / 125);
      expect(shelfMeasures(1280).card[kind]).toBeLessThanOrEqual(206);
    }
  });

  it('weighs the kinds in a clear order, with no kind at less than half the height of another (the user: the government cards "way too small")', () => {
    for (const window of [1280, 1728]) {
      const measures = shelfMeasures(window);
      const height = (kind: BoardKind): number => cardHeight(kind, measures.card[kind]);
      const area = (kind: BoardKind): number => measures.card[kind] * height(kind);
      // The wonders and the government first, then the Orders and Doctrines, the legacies and beliefs, the commissions and charters.
      expect(area('wonder')).toBeGreaterThan(area('government'));
      expect(area('government')).toBeGreaterThan(area('order'));
      expect(area('order')).toBe(area('doctrine'));
      expect(area('order')).toBeGreaterThan(area('legacy'));
      expect(area('legacy')).toBe(area('belief'));
      expect(area('belief')).toBeGreaterThan(area('met'));
      expect(area('met')).toBe(area('charter'));
      // The timed tags are the shortest cards on the board.
      for (const kind of BOARD_KINDS) if (kind !== 'timed' && kind !== 'open') expect(height('timed'), kind).toBeLessThan(height(kind));
      const heights = BOARD_KINDS.map(height);
      expect(Math.min(...heights) * 2, `${window}`).toBeGreaterThan(Math.max(...heights));
      // The council's cards are no smaller than a legacy's.
      expect(measures.card.order).toBeGreaterThanOrEqual(measures.card.legacy);
    }
  });

  it('sets no row height in the stylesheet: a row is as tall as its cards’ shapes', () => {
    const css = uiSource('inPlayScreen.css');
    expect(css).not.toMatch(/--ip-card-h: \d+px/);
    expect(braceBody(css, '.ip-row {')).toContain('align-items: flex-start;');
    // The full faces on hover keep the shipped screen's width.
    for (const rule of ['.ip-scroll-face {', '.ip-deed-face {', '.ip-pile-face {', '.ip-tag,', '.ip-wonder,']) expect(css, rule).toContain(rule);
    for (const face of ['scroll', 'deed', 'pile']) expect(css, face).toMatch(new RegExp(`\\.ip-${face}-face \\{[^}]*width: 206px;`));
  });
});

describe('the shelves fit the window', () => {
  /** The kinds' counts of the mock-up's turn-101 empire. */
  const LATE: Record<BoardKind, number> = { wonder: 24, building: 9, legacy: 14, belief: 6, met: 6, charter: 3, government: 1, doctrine: 5, order: 12, timed: 3, open: 5 };

  for (const [window, body] of [
    [1280, 1232],
    [1728, 1680],
  ] as const) {
    it(`shows at least one of each kind and fits every row at ${window} wide`, () => {
      const shelves = inPlayShelves(body, window, LATE, 3);
      const measures = shelfMeasures(window);
      expect(shelves.rightWidth).toBe(rightColumnWidth(measures, body));
      expect(shelves.standingWidth + shelves.rightWidth + measures.columnGap).toBe(body);
      for (const kind of BOARD_KINDS) expect(shelves.shown[kind], kind).toBeGreaterThanOrEqual(1);
      expect(shelves.shown.government).toBe(1);
      // The council shows fewer Orders than it holds; the rest are behind "more".
      expect(shelves.shown.order).toBeLessThan(LATE.order);
      for (const group of ['standing', 'council', 'temporary'] as const) {
        for (const row of SHELF_ROWS[group]) {
          const width = group === 'standing' ? shelves.standingWidth : shelves.rightWidth;
          let used = 0;
          row.kinds.forEach((kind, index) => {
            const n = shelves.shown[kind];
            used += n * measures.card[kind] + (n - 1) * measures.gap + (n < LATE[kind] ? measures.gap + measures.more : 0);
            if (index > 0) used += row.parted ? measures.sep : measures.gap;
          });
          if (row.kinds.includes('order')) used += measures.more + measures.gap;
          expect(used, `${group} ${row.kinds.join(' ')}`).toBeLessThanOrEqual(width);
        }
      }
    });
  }
});

describe('the words', () => {
  it('prints no raw keyword mark on a card, and no number inside a sentence', () => {
    const state = deeds();
    const layout = inPlayLayout(state, 0);
    const objects = boardObjects(layout, readInPlay(state, 0, layout));
    for (const kind of BOARD_KINDS) {
      for (const one of objects[kind]) {
        expect(cardLabel(one, null, {}), one.key).not.toContain('[[');
        expect(cardLabel(one, 'science', {}), one.key).not.toContain('[[');
      }
    }
    for (const words of Object.values(CARD_WORDS)) if (typeof words === 'string') expect(words, words).not.toMatch(/\d/);
  });

  it('names where a chair beyond the government’s came from, or says nothing', () => {
    const state = deeds();
    const sources = chairSources(state, 0);
    const sc = state.players[0]!.statecraft;
    for (const [chair, name] of sources) {
      expect(chair).toBeLessThan(sc.slots.length);
      expect(name).not.toContain('[[');
    }
  });
});

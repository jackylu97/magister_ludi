/**
 * **The yield preview** (`src/ui/yieldPreview.ts`, drawn by `inPlayPlateNode`
 * and `inPlayPreviewNode` in `inPlayForms.ts`): one headline figure on a
 * piece's pay plate, and a thin stripe for each other voice it pays. The user
 * chose it on 2026-11-26 and kept it when In play went back to its stacks of
 * cards on 2026-11-29 (`docs/flags.md`, "In play: back to the stacks of
 * cards"). Core tier.
 *
 * What is held here:
 *
 *   - the headline voice and the stripes, in the fixed order;
 *   - a figure written whole, 1.2k from a thousand;
 *   - every In play piece at rest wears the preview, and the full forms the
 *     tray and the hover show keep every figure;
 *   - a charter's figure is drawn as in no sum.
 */

import { afterEach, describe, expect, it } from 'vitest';

import { edgeNode, inPlayPlateNode, inPlayPreviewNode, previewWords, topFormNode } from '../../src/ui/inPlayForms';
import type { InPlayEntry } from '../../src/ui/inPlayPieces';
import type { PlateFigure } from '../../src/ui/orderFace';
import { exactFigure, headlineVoice, plateFace, shortFigure } from '../../src/ui/yieldPreview';
import { type FakeNode, installFakeDom } from './keywordCardsHelpers';
import { braceBody, uiSource } from './sourceHelpers';

let restore: (() => void) | null = null;
afterEach(() => {
  restore?.();
  restore = null;
});

/** A sample piece of one form, as the forms read it. */
function entry(form: InPlayEntry['form'], extra: Partial<InPlayEntry> = {}): InPlayEntry {
  return { key: `sample:${form}`, stack: 'legacies', form, name: 'Sample', sub: 'legacy', card: null, piece: null, subject: null, link: null, ...extra } as InPlayEntry;
}

const THREE: PlateFigure[] = [
  { voice: 'food', amount: 9 },
  { voice: 'production', amount: 1300 },
  { voice: 'faith', amount: 2 },
];

describe('the pay plate: one figure, and a stripe for each other voice', () => {
  it('shows the headline figure, and the rest as stripes in the fixed order', () => {
    const pays = { renown: 2, culture: 30, food: 5, science: 900, happiness: 4 };
    expect(plateFace(pays)).toEqual({ voice: 'science', amount: 900, others: ['food', 'culture', 'happiness', 'renown'] });
    // With a voice named (the Faith sheet's tablets name none either), that voice's figure.
    expect(plateFace(pays, 'culture')).toEqual({ voice: 'culture', amount: 30, others: ['food', 'science', 'happiness', 'renown'] });
    expect(plateFace(pays, 'gold')).toEqual({ voice: null, amount: 0, others: ['food', 'science', 'culture', 'happiness', 'renown'] });
    // Happiness, authority and renown head a plate only when none of the six is paid.
    expect(plateFace({ happiness: 3, authority: 7 }).voice).toBe('authority');
    // A loss can head a plate: the largest by size.
    expect(headlineVoice({ gold: -40, faith: 12 })).toBe('gold');
    expect(headlineVoice({})).toBeNull();
  });

  it('draws one figure and one stripe for each other voice, in order', () => {
    restore = installFakeDom().restore;
    const node = inPlayPlateNode(plateFace({ faith: 2, food: 9, production: 1300 })) as unknown as FakeNode;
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

describe('every In play piece at rest wears the preview; the full forms keep every figure', () => {
  it('puts one figure and the stripes on a tucked edge', () => {
    restore = installFakeDom().restore;
    const edge = edgeNode(entry('legacy'), THREE) as unknown as FakeNode;
    expect(edge.querySelectorAll('.ip-plate')).toHaveLength(1);
    expect(edge.querySelectorAll('.ip-yf')).toHaveLength(1);
    expect(edge.querySelector('.ip-yf')!.dataset.voice).toBe('production');
    expect(edge.querySelector('.ip-stripes')!.childNodes.map((stripe) => stripe.dataset.voice)).toEqual(['food', 'faith']);
    // The old row of every figure is gone from the edge.
    expect(edge.querySelectorAll('.of-pay-fig')).toHaveLength(0);
  });

  it('puts one figure on a top form at rest, and every figure on the same form in full', () => {
    restore = installFakeDom().restore;
    const rest = topFormNode(entry('legacy'), THREE) as unknown as FakeNode;
    expect(rest.querySelectorAll('.ip-yf')).toHaveLength(1);
    expect(rest.querySelectorAll('.of-pay-fig')).toHaveLength(0);
    const full = topFormNode(entry('legacy'), THREE, { text: true }) as unknown as FakeNode;
    expect(full.querySelectorAll('.ip-plate')).toHaveLength(0);
    expect(full.querySelectorAll('.of-pay-fig')).toHaveLength(3);
  });

  it('shows a faint rule while a figure is read, and nothing for a rule', () => {
    restore = installFakeDom().restore;
    const reading = inPlayPreviewNode(entry('legacy'), undefined) as unknown as FakeNode;
    expect(reading.dataset.reading).toBe('true');
    const rule = inPlayPreviewNode(entry('legacy'), []) as unknown as FakeNode;
    expect(rule.querySelectorAll('.ip-yf')).toHaveLength(0);
    expect(rule.querySelector('.ip-stripes')).toBeNull();
    // An empty chair has no plate at all.
    const chair = edgeNode(entry('chair', { sub: null }), []) as unknown as FakeNode;
    expect(chair.querySelectorAll('.ip-plate')).toHaveLength(0);
  });

  it('draws an open commission’s count where a figure would be', () => {
    restore = installFakeDom().restore;
    const goal = { words: 'gold in your treasury', count: '1.4k / 1.5k', share: 0.92 };
    const edge = edgeNode(entry('open', { sub: 'open commission' }), undefined, { goal }) as unknown as FakeNode;
    expect(edge.querySelectorAll('.ip-plate')).toHaveLength(0);
    expect(edge.querySelector('.ip-have')!.textContent).toBe('1.4k / 1.5k');
    expect(edge.querySelector('.ip-edge-sub')!.textContent).toBe('gold in your treasury');
  });

  it('says the headline and the other voices to a reader, in words with no plus sign', () => {
    expect(previewWords(THREE)).toBe('1,300 production each turn. It also pays food, faith');
    expect(previewWords([])).toBe('');
  });

  it('marks a charter’s figure as in no sum, at rest and in full', () => {
    const forms = uiSource('inPlayForms.ts');
    expect(braceBody(forms, 'export function inPlayPreviewNode(')).toContain("inNoSum: entry.form === 'charter'");
    expect(braceBody(forms, 'function footFigures(')).toContain("entry.form === 'charter' ? 'ip-fig is-ref' : 'ip-fig'");
    const css = uiSource('inPlayScreen.css');
    expect(css).toContain('.is-ref .ip-yf {');
    expect(css).toContain('.ip-fig.is-ref .of-pay-fig {');
  });

  it('puts the preview in the government banner’s plate, each tucked Doctrine’s and each ability’s', () => {
    const screen = uiSource('inPlayScreen.ts');
    const left = braceBody(screen, 'function drawLeft(');
    expect(left).toContain("face.querySelector('.gov-pay')?.replaceChildren(inPlayPreviewNode(law, figures));");
    expect(left).toContain("strip.querySelector('.of-tuck-pay')?.replaceChildren(inPlayPreviewNode(entry, figures));");
    expect(braceBody(screen, 'function drawCrest(')).toContain('inPlayPreviewNode(entry, plateOf(entry))');
    // A piece with nothing to read is a rule at once, never a figure still to come.
    expect(braceBody(screen, 'function plateOf(entry: InPlayEntry): PlateFigure[] | undefined')).toContain(
      "if (entry.subject === null && entry.form !== 'charter') return [];",
    );
  });
});

/**
 * The marks the suggestions are drawn with (`suggestions.ts` decides what they
 * say).
 *
 * Three marks, the same on the star chart (night) and in a town's build list
 * (paper). The user's rulings, 2026-11-26 (`docs/flags.md`, "Suggestions for
 * research and building: the user's comments on the design pass"):
 *
 * - **The badge**: the kind's shape in the kind's colour, and no text. It sits
 *   at the top right of a technology's node and of a buy button, and after
 *   the name on a build row. Each kind has its own shape (Arms a triangle,
 *   Growth a diamond, Economy a circle, Learning a square), so colour is
 *   never the only sign. A screen reader hears "Suggested for growth".
 * - **The block in a hover card**: the reason, first in the card, in the
 *   card's own type and rules. It has a faint wash of the kind's colour and no
 *   coloured bar at its side.
 * - **The chip in the chart's foot**: the technology's name with its badge. A
 *   press queues the technology and shows its card (`techTree.ts`).
 *
 * The stylesheet draws them (`.advice-*` in `style.css`); the flair gallery
 * shows them (`src/flairGallery/`).
 */

import { element } from './dom';
import { renderDescriptor } from './keywords';
import { KIND_WORDS, type ReasonPart, type SuggestionKind, reasonText } from './suggestions';

/** The words a screen reader hears for a badge. */
export function badgeWords(kind: SuggestionKind): string {
  return `Suggested for ${KIND_WORDS[kind].toLowerCase()}`;
}

/** The kind's shape, drawn by the stylesheet. Hidden from a screen reader. */
function shape(kind: SuggestionKind): HTMLElement {
  const mark = element('i', `advice-shape is-${kind}`);
  mark.setAttribute('aria-hidden', 'true');
  return mark;
}

/**
 * The badge: the shape in a disc of the kind's colour. `where` adds the class
 * that places it (`is-node`, `is-row`, `is-buy`).
 */
export function adviceBadge(kind: SuggestionKind, where: 'node' | 'row' | 'buy'): HTMLElement {
  const badge = element('span', `advice-badge is-${kind} is-${where}`);
  badge.dataset.advice = kind;
  badge.append(shape(kind), element('span', 'sr-only', badgeWords(kind)));
  return badge;
}

/** A reason as nodes: the words with their keywords, the figures in the mono face. */
export function reasonNodes(reason: readonly ReasonPart[], linked: boolean): DocumentFragment {
  const fragment = document.createDocumentFragment();
  for (const part of reason) {
    if ('figure' in part) fragment.append(element('span', 'advice-figure', part.figure));
    else fragment.append(renderDescriptor(part.text, { linked }));
  }
  return fragment;
}

/**
 * The block a hover card opens with: "Suggested · Growth" in the kind's
 * colour, then the reason, then (for a town) the offer to buy.
 */
export function adviceBlock(
  kind: SuggestionKind,
  reason: readonly ReasonPart[] | null,
  options: { linked: boolean; buy?: readonly ReasonPart[] | null },
): HTMLElement {
  const block = element('div', `advice-block is-${kind}`);
  const head = element('p', 'advice-block-head');
  head.append(shape(kind), document.createTextNode(`Suggested · ${KIND_WORDS[kind]}`));
  block.append(head);
  if (reason !== null) {
    const line = element('p', 'advice-block-line');
    line.append(reasonNodes(reason, options.linked));
    block.append(line);
  }
  if (options.buy) {
    const line = element('p', 'advice-block-line is-buy');
    line.append(reasonNodes(options.buy, options.linked));
    block.append(line);
  }
  return block;
}

/**
 * One chip of the chart's foot: the badge and the technology's name. The
 * spoken label carries the reason, since the chip has no hover card of its
 * own.
 */
export function adviceChip(kind: SuggestionKind, name: string, reason: readonly ReasonPart[]): HTMLButtonElement {
  const chip = element('button', `advice-chip is-${kind}`);
  chip.type = 'button';
  chip.dataset.advice = kind;
  chip.append(shape(kind), element('span', 'advice-chip-name', name));
  chip.setAttribute('aria-label', `${name}. ${badgeWords(kind)}: ${reasonText(reason)} Press to add it to the research plan.`);
  return chip;
}

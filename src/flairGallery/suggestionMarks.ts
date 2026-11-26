/**
 * The suggestion marks (`src/ui/suggestionMarks.ts`), each kind on the two
 * grounds it prints on: the night chart and the paper build list. Drawn by the
 * game's own builders, so the gallery cannot drift from the game.
 */

import { adviceBadge, adviceBlock, adviceChip } from '../ui/suggestionMarks';
import { KIND_WORDS, SUGGESTION_KINDS, type ReasonPart } from '../ui/suggestions';
import { block, element } from './sheet';

/** A sample reason for each kind, in the words the game would print. */
const SAMPLE: Record<(typeof SUGGESTION_KINDS)[number], readonly ReasonPart[]> = {
  arms: [{ text: 'Bronzeworking gives the Spearman, a soldier stronger than your Warrior.' }],
  growth: [{ text: "Sinope's land holds Olives. Calendar lets a Worker build a Plantation there." }],
  economy: [{ text: 'Scholarship lets your towns build a Market. None of them has one yet.' }],
  learning: [{ text: 'Writing lets your towns build a Library. None of them has one yet.' }],
};

export function drawSuggestionMarks(root: HTMLElement): void {
  const night = block(root, 'On the star chart', 'The badge at a node’s top right, the chip in the foot, and the block a hover card opens with.');
  const nightRow = element('div', 'tech-sheet');
  nightRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:22px;align-items:flex-start;padding:18px;height:auto';
  for (const kind of SUGGESTION_KINDS) {
    const node = element('div', 'tech-node');
    node.style.cssText = 'position:relative;width:170px';
    node.append(element('span', 'tech-node-name', KIND_WORDS[kind]), adviceBadge(kind, 'node'));
    nightRow.append(node, adviceChip(kind, KIND_WORDS[kind], SAMPLE[kind]));
  }
  night.append(nightRow);
  const cards = element('div');
  cards.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;margin-top:12px';
  for (const kind of SUGGESTION_KINDS) {
    const card = element('div', 'info-card is-night');
    card.style.cssText = 'position:static;width:280px';
    card.append(adviceBlock(kind, SAMPLE[kind], { linked: false }));
    cards.append(card);
  }
  night.append(cards);

  const paper = block(root, 'In a town’s build list', 'The badge after a row’s name, the badge on a buy button, and the block in the row’s card.');
  const rows = element('div');
  rows.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start';
  for (const kind of SUGGESTION_KINDS) {
    const row = element('div', 'city-buildable');
    row.style.cssText = 'width:220px';
    row.append(element('span', 'city-buildable-name', KIND_WORDS[kind]), adviceBadge(kind, 'row'));
    const price = element('span', 'price-cell is-buy is-gold is-chip has-advice', '56');
    price.append(adviceBadge(kind, 'buy'));
    const card = element('div', 'city-row-card');
    card.style.cssText = 'position:static;width:280px';
    card.append(adviceBlock(kind, SAMPLE[kind], { linked: false, buy: [{ text: 'You hold ' }, { figure: '120' }, { text: ' gold, and the Worker costs ' }, { figure: '56' }, { text: ' gold. Bought now, it is ready this turn.' }] }));
    rows.append(row, price, card);
  }
  paper.append(rows);
}

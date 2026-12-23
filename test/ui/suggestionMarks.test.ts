/**
 * The suggestions on the two screens: the marks (`suggestionMarks.ts`), the
 * star chart's and the city panel's wiring, the switch, and the worker that
 * reads the bots' ranking (`suggestionRanker.ts`).
 *
 * The marks are built on the stand-in DOM (`keywordCardsHelpers.ts`). The
 * wiring is read off the source, because this suite has no document, and each
 * check names the user's ruling of 2026-11-26 it holds (`docs/flags.md`,
 * "Suggestions for research and building: the user's comments on the design
 * pass").
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { SeatRanking } from '../../src/ai/advisor';
import { adviceBadge, adviceBlock, adviceChip, badgeWords } from '../../src/ui/suggestionMarks';
import { createSuggestionRanker } from '../../src/ui/suggestionRanker';
import type { RankRequest } from '../../src/ui/suggestionRanker.worker';
import { SUGGESTION_KINDS, rankingKey } from '../../src/ui/suggestions';
import { type FakeNode, installFakeDom } from './keywordCardsHelpers';
import { braceBody, uiSource } from './sourceHelpers';
import { createGame } from '../sim/newGameHelpers';

const CSS = uiSource('style.css');
const HTML = uiSource('index.html');
const CHART = uiSource('techTree.ts');
const PANEL = uiSource('cityPanel.ts');
const MAIN = uiSource('main.ts');

/** One rule's body, by its exact selector at the start of a line. */
function rule(selector: string): string {
  const at = CSS.indexOf(`\n${selector} {`);
  if (at < 0) throw new Error(`rule not found: ${selector}`);
  return CSS.slice(at, CSS.indexOf('}', at));
}

/** Every text under a node, in order. */
function textOf(node: FakeNode): string {
  return node.textContent;
}

describe('the marks', () => {
  let restore: () => void;
  beforeEach(() => {
    ({ restore } = installFakeDom());
  });
  afterEach(() => restore());

  it('draws a badge as the kind’s shape and no text, with words for a screen reader only', () => {
    for (const kind of SUGGESTION_KINDS) {
      const badge = adviceBadge(kind, 'node') as unknown as FakeNode;
      expect(badge.className).toBe(`advice-badge is-${kind} is-node`);
      expect(badge.dataset.advice).toBe(kind);
      const [shape, words] = badge.childNodes;
      expect(shape!.className).toBe(`advice-shape is-${kind}`);
      expect(shape!.getAttribute('aria-hidden')).toBe('true');
      expect(words!.className).toBe('sr-only');
      expect(textOf(words!)).toBe(badgeWords(kind));
    }
    expect(badgeWords('economy')).toBe('Suggested for economy');
  });

  it('opens a card with the kind and the reason, keywords and figures drawn', () => {
    const block = adviceBlock('growth', [{ text: "Sinope's land holds [[resource:olives|Olives]]." }], {
      linked: false,
      buy: [{ text: 'You hold ' }, { figure: '200' }, { text: ' gold.' }],
    }) as unknown as FakeNode;
    expect(block.className).toBe('advice-block is-growth');
    const [head, line, buy] = block.childNodes;
    expect(textOf(head!)).toBe('Suggested · Growth');
    expect(textOf(line!)).toBe("Sinope's land holds Olives.");
    const keyword = line!.querySelector('.kw')!;
    expect(keyword.getAttribute('data-keyword')).toBe('resource:olives');
    // Unlinked inside the city's card, which takes no pointer.
    expect(keyword.getAttribute('data-ref')).toBeNull();
    expect(buy!.className).toBe('advice-block-line is-buy');
    expect(buy!.querySelector('.advice-figure')!.textContent).toBe('200');
    expect(textOf(buy!)).toBe('You hold 200 gold.');
    // Linked on the star chart, whose card is sticky.
    const linked = adviceBlock('arms', [{ text: '[[tech:mining|Mining]]' }], { linked: true }) as unknown as FakeNode;
    expect(linked.querySelector('.kw')!.getAttribute('data-ref')).toBe('tech:mining');
  });

  it('draws a foot chip as the name and the shape, with the reason spoken', () => {
    const chip = adviceChip('learning', 'Pottery', [{ text: 'Pottery lets your towns build a [[building:monument|Monument]].' }]) as unknown as FakeNode;
    expect(chip.tagName.toLowerCase()).toBe('button');
    expect(chip.className).toBe('advice-chip is-learning');
    expect(textOf(chip)).toBe('Pottery');
    expect(chip.getAttribute('aria-label')).toBe(
      'Pottery. Suggested for learning: Pottery lets your towns build a Monument. Press to add it to the research plan.',
    );
  });
});

describe('the star chart', () => {
  it('hangs the badge at the node’s top right, beside the plan’s numeral, with no text', () => {
    const paint = braceBody(CHART, 'function paintNode(');
    expect(paint).toContain("adviceBadge(advice.kind, 'node')");
    expect(paint).toContain('inside(face.place, card) ?? inside(face.refusal, card)');
    const badge = rule('.advice-badge.is-node');
    expect(badge).toContain('top: 0;');
    expect(badge).toContain('right: 0;');
    expect(rule('.tech-node:has(> .tech-node-place) > .advice-badge.is-node')).toContain('right: 14px;');
  });

  it('opens the hover card with the reason, linked, after the figures', () => {
    const card = braceBody(CHART, 'function techCard(');
    expect(card.indexOf('adviceBlock(advice.kind, advice.reason, { linked: true })')).toBeGreaterThan(card.indexOf('box.append(figures);'));
    expect(card.indexOf('adviceBlock(')).toBeLessThan(card.indexOf("'The price'"));
  });

  it('draws no coloured bar on the card’s block, and no fading anywhere', () => {
    for (const selector of ['.advice-block', '.info-card.is-night .advice-block']) {
      expect(rule(selector)).not.toMatch(/border-left|box-shadow: inset/);
    }
    const marks = [CSS.slice(CSS.indexOf('/* --- suggestions'), CSS.indexOf('.tech-chart::-webkit-scrollbar {'))];
    for (const text of marks) expect(text).not.toMatch(/animation|transition|opacity: 0\.[0-6]/);
  });

  it('lists the names in the foot; a press queues the technology and shows its card', () => {
    const strip = braceBody(CHART, 'function renderAdviceStrip(');
    expect(strip).toContain('adviceChip(suggestion.kind, techDef(suggestion.tech).name, suggestion.reason)');
    expect(strip).toContain('chooseResearchCommand(playerId, id, true)');
    expect(strip).toContain('showNode(id)');
    expect(strip).not.toMatch(/Step \d/);
    const show = braceBody(CHART, 'function showNode(');
    expect(show).toContain('card.focus({ preventScroll: true })');
    expect(show).toContain('info.showAt(');
  });

  it('keeps the plan and the suggestions in two boxes of one foot, so the plan never runs into them', () => {
    const foot = HTML.slice(HTML.indexOf('<div class="tech-foot">'), HTML.indexOf('</div>', HTML.indexOf('id="tech-advice"')));
    expect(foot).toContain('<footer id="tech-plan" class="tech-plan" hidden></footer>');
    expect(foot).toContain('id="tech-advice"');
    const plan = rule('.tech-plan');
    expect(plan).toContain('min-width: 0;');
    expect(plan).toContain('overflow-x: auto;');
    expect(rule('.tech-advice')).toContain('margin-left: auto;');
    // Both are laid out before the chart is packed into what height is left.
    for (const body of [braceBody(CHART, 'function renderChart('), braceBody(CHART, '  function render(): void {')]) {
      expect(body.indexOf('renderAdviceStrip()')).toBeGreaterThan(body.indexOf('renderPlanStrip()'));
    }
    const build = braceBody(CHART, 'function renderChart(');
    expect(build.indexOf('layoutField(')).toBeGreaterThan(build.indexOf('renderAdviceStrip()'));
  });

  it('paints one background across the chart and keeps the age labels', () => {
    expect(rule('.tech-age')).toContain('background: none;');
    expect(braceBody(CHART, 'function renderChart(')).toContain("element('span', 'tech-era-name', AGE_NAMES[band.age])");
  });

  it('repaints when the switch moves, and not when a ranking arrives on its own', () => {
    const render = braceBody(CHART, '  function render(): void {');
    expect(render).toContain('drawn.advice === advice');
    expect(MAIN).toContain("adviceStamp: () => (suggestionsOn ? 'on' : 'off')");
  });
});

describe('the city panel', () => {
  it('marks a suggested row with the badge alone, beside the name', () => {
    const list = braceBody(PANEL, 'function renderBuildables(');
    expect(list).toContain("adviceBadge(entry.kind, 'row')");
    expect(list).toContain('button.append(...rowBadge(item, button));');
    expect(list).toContain('totals.append(mark, figures);');
    expect(list).toContain('button.append(name, ...rowBadge(item, button), totals);');
    // No chip at the head of the list, and no reason printed under a row.
    expect(list).not.toMatch(/adv-head|adv-note|advice-note/);
  });

  it('shows the reason in the row’s card, at the left of the list', () => {
    const content = braceBody(PANEL, 'function rowCardContent(');
    expect(content).toContain('adviceBlock(advice?.kind ?? buy!.kind, advice?.reason ?? null, { linked: false, buy: buy?.reason ?? null })');
    // Every item card stands there since 2026-11-27, a suggested row's among
    // them (`rowCardSpot`).
    const show = braceBody(PANEL, 'function showRowCard(');
    expect(show).toContain('const spot = rowCardSpot(row, rail, frame, size, ROW_CARD_GAP);');
    expect(PANEL).toContain('const beside = Math.max(0, frame.right - rail.left + gap);');
    // Focus raises it as hover does.
    const bind = braceBody(PANEL, 'function bindRowCard(');
    expect(bind).toContain("anchor.addEventListener('focus', () => showRowCard(anchor, build, near));");
  });

  it('puts the offer to buy as a badge at the buy button’s top right, with no ring', () => {
    const list = braceBody(PANEL, 'function renderBuildables(');
    expect(list).toContain("plate.append(adviceBadge(offer.kind, 'buy'));");
    expect(list).toContain('bindRowCard(plate, () => rowCardContent(city, item, at, row.cells));');
    const badge = rule('.advice-badge.is-buy');
    expect(badge).toContain('top: 0;');
    expect(badge).toContain('right: 0;');
    expect(CSS).not.toMatch(/\.price-cell\.has-advice[^{]*\{[^}]*outline/);
  });

  it('repaints when the switch moves', () => {
    expect(braceBody(PANEL, '  function render(): void {')).toContain("options.adviceStamp?.() ?? ''");
  });
});

describe('the type scale', () => {
  it('sets every word of the marks through the roles, a sentence at the label size or more', () => {
    for (const selector of ['.advice-block-head', '.advice-block-line', '.advice-chip']) {
      expect(rule(selector)).toContain('font-size: var(--size-label);');
    }
  });
});

describe('the switch', () => {
  it('is on the landing and in the ☰ menu, checked for a new browser', () => {
    expect(HTML).toContain('<input id="suggestions-toggle" type="checkbox" checked />');
    expect(HTML).toContain('<input id="menu-suggestions" type="checkbox" checked />');
    expect(MAIN).toContain('let suggestionsOn = readSuggestionsOn(saveStorage);');
    expect(braceBody(MAIN, 'function setSuggestionsOn(')).toContain('writeSuggestionsOn(saveStorage, on);');
  });
});

describe('the worker that reads the bots’ ranking', () => {
  /** A stand-in worker that keeps what it was sent. */
  class FakeWorker {
    posted: RankRequest[] = [];
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    terminated = false;
    postMessage(message: RankRequest): void {
      this.posted.push(message);
    }
    terminate(): void {
      this.terminated = true;
    }
    reply(request: RankRequest, ranking: SeatRanking | null): void {
      this.onmessage?.({ data: { id: request.id, ranking, ms: 12 } });
    }
  }

  const CONFIG = { seed: 11, sizeName: 'duel', players: [{ name: 'Ada', color: '#d4502e', isHuman: true }, { name: 'Bors', color: '#3a7fe8' }] };
  const answer = (request: RankRequest): SeatRanking => ({
    key: request.key,
    turn: request.state.turn,
    seat: request.playerId,
    techs: [],
    towns: [],
    buys: [],
  });

  it('asks once for a key, waits for the newest while one is out, and keeps the answer for the turn', () => {
    const { state } = createGame(CONFIG);
    const fake = new FakeWorker();
    const ranker = createSuggestionRanker(() => fake as unknown as Worker);
    expect(ranker.current(state, 0)).toBeNull();
    ranker.want(state, 0);
    ranker.want(state, 0);
    expect(fake.posted).toHaveLength(1);
    expect(fake.posted[0]!.key).toBe(rankingKey(state, 0));
    // Two changes while the first is out: only the newest is sent after it.
    state.players[0]!.gold += 10;
    ranker.want(state, 0);
    state.players[0]!.gold += 10;
    ranker.want(state, 0);
    expect(fake.posted).toHaveLength(1);
    fake.reply(fake.posted[0]!, answer(fake.posted[0]!));
    expect(ranker.current(state, 0)?.key).toBe(fake.posted[0]!.key);
    expect(ranker.lastMs()).toBe(12);
    expect(fake.posted).toHaveLength(2);
    expect(fake.posted[1]!.key).toBe(rankingKey(state, 0));
    // A ranking for another seat or another turn is not used.
    expect(ranker.current(state, 1)).toBeNull();
    state.turn += 1;
    expect(ranker.current(state, 0)).toBeNull();
    ranker.dispose();
    expect(fake.terminated).toBe(true);
  });

  it('gives no ranking, and the fixed order, when the worker fails', () => {
    const { state } = createGame(CONFIG);
    const fake = new FakeWorker();
    const ranker = createSuggestionRanker(() => fake as unknown as Worker);
    ranker.want(state, 0);
    fake.onerror?.();
    expect(ranker.current(state, 0)).toBeNull();
    state.players[0]!.gold += 10;
    ranker.want(state, 0);
    expect(fake.posted).toHaveLength(1);
  });

  it('runs off the main thread: the page builds it as a module worker and never imports the bots', () => {
    const source = uiSource('suggestionRanker.ts');
    expect(source).toContain("new Worker(new URL('./suggestionRanker.worker.ts', import.meta.url), { type: 'module' })");
    // Only a type comes from the bots' side; their code runs in the worker.
    expect(source).not.toMatch(/import \{[^}]*\} from '\.\.\/ai\//);
    expect(MAIN).not.toMatch(/from '\.\/ai\/advisor'/);
  });
});

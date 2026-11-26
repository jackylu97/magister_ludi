/**
 * The type scale and its floors (ruled 2026-11-25, `docs/flags.md`, "Type
 * scale from typescale.com, and the crowded council").
 *
 * The scale is typescale.com's Major Second: a ratio of 1.125 from a base of
 * 16 px, so the steps are 11.24, 12.64, 14.22, 16, 18, 20.25, 22.78, 25.63,
 * 28.83, 32.44, 36.49, 41.05 and 46.18 px. On a window 1600 px wide or more
 * the base is 18 px, so every role is one step larger. The floors: no text
 * under the smallest step (11.24 px) at any window size, and no sentence under
 * 12.64 px. The tokens are named `--size-*` rather than the board's `--type-*`,
 * because `--type-*` already names the four chair-type inks.
 *
 * This file reads the game's stylesheets as text and checks the tokens, the
 * large-window step, the floors and the labels' voice, so a rule written later
 * under the floor fails here and not in a player's eyes.
 *
 * Sizes in `em` or `%` are relative to a scaled thing (a card face, a tag
 * scaled to the board) and are not read here: only `px` and `rem` sizes, the
 * px floors inside `max()` and `clamp()`, and the tokens are. The root size is
 * the browser's 16 px.
 */
import { describe, expect, it } from 'vitest';

import { LARGE_WINDOW_MIN_WIDTH } from '../../src/ui/councilLayout';
import { TEXT_FLOOR_PX } from '../../src/ui/techFit';
import { scaleSizes, tokenSize } from './typeScaleHelpers';

const SHEETS = import.meta.glob(
  ['../../src/style.css', '../../src/ui/*.css', '../../src/cardFaces.css', '../../src/displayFace.css'],
  { eager: true, query: '?raw', import: 'default' },
) as Record<string, string>;

const STYLE = Object.entries(SHEETS).find(([path]) => path.endsWith('/src/style.css'))![1];

/** The smallest step, which is the floor for every text. */
const FLOOR = 16 / 1.125 ** 3;
/** The step a sentence may not go under. */
const SENTENCE_FLOOR = 16 / 1.125 ** 2;

/** Every rule with a body and no nested block: the selector and its declarations. */
function rules(css: string): { selector: string; body: string }[] {
  const out: { selector: string; body: string }[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of text.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    out.push({ selector: match[1]!.trim().replace(/\s+/g, ' '), body: match[2]! });
  }
  return out;
}

/** The value of each `font-size` and `font` declaration in a rule's body. */
function fontValues(body: string): { property: string; value: string }[] {
  return [...body.matchAll(/(font-size|font)\s*:\s*([^;]+);/g)].map((decl) => ({ property: decl[1]!, value: decl[2]!.trim() }));
}

/** A size in px, from `font-size` or the size inside a `font` shorthand; none for em, %, calc and tokens. */
function sizesIn(body: string): number[] {
  const sizes: number[] = [];
  for (const { property, value } of fontValues(body)) {
    const found =
      property === 'font-size'
        ? /^([\d.]+)(px|rem)$/.exec(value)
        : /(?:^|\s)([\d.]+)(px|rem)(?=\s*\/|\s)/.exec(value);
    if (found) sizes.push(Number(found[1]) * (found[2] === 'rem' ? 16 : 1));
  }
  return sizes;
}

/** The px floors of a rule's `max(...)` and the least sizes of its `clamp(...)`. */
function floorsIn(body: string): number[] {
  const floors: number[] = [];
  for (const { value } of fontValues(body)) {
    for (const max of value.matchAll(/max\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)) {
      for (const px of max[1]!.matchAll(/(?:^|[\s,(])([\d.]+)px/g)) floors.push(Number(px[1]));
    }
    const clamp = /clamp\(\s*([\d.]+)px/.exec(value);
    if (clamp) floors.push(Number(clamp[1]));
  }
  return floors;
}

/** The tokens a rule's font sizes name: `--size-*` and `--scale-*`. */
function tokensIn(body: string): string[] {
  return fontValues(body).flatMap(({ value }) => [...value.matchAll(/var\((--(?:size|scale)-[\w-]+)/g)].map((m) => m[1]!));
}

/**
 * The rules allowed under the floor, each with its reason. Anything else under
 * 11.24 px fails.
 */
const UNDER_THE_FLOOR: Record<string, string> = {
  '.civ-yields.is-tight .civ-meter-icon': 'a drawn meter mark sized by the row it sits in, not text',
  '.civ-yields.is-tighter .civ-meter-icon': 'a drawn meter mark sized by the row it sits in, not text',
  '.suit-seat': 'the em base of the seated suit card, a card picture of a fixed 120 by 186 box; its words are set in em of it',
  '.suit-seat .suit-rank-numeral': 'a rank numeral drawn into the suit seat, part of the card picture',
  '.suit-ribbon-numeral': 'a rank numeral drawn into the suit ribbon, part of the card picture',
  '.suit-foot': 'the deck line at a suit card’s foot, in em of the card picture, with its own small floor',
  '.sc-chair .suit-seat .suit-rank-numeral, .sc-chair .suit-seat .suit-ribbon-numeral':
    'the rank numeral drawn into the suit seat of the flair gallery’s chair row, part of the card picture',
  '.sc-chair .suit-seat':
    'the em base of the seated suit card at three quarters, drawn only in the flair gallery’s chair row (`chairs.ts`), the retired orders screen’s chair kept as a specimen',
  '.sc-chair .suit-seat .suit-cartouche-numeral': 'SVG text in the cartouche of the flair gallery’s chair row, part of the card picture',
  '.rel-house-glyph': 'SVG text in the pantheon wheel’s 100-unit box, drawn at the wheel’s scale',
  '.rel-wheel-count': 'SVG text in the pantheon wheel’s 100-unit box, drawn at the wheel’s scale',
  '.rel-wheel-of': 'SVG text in the pantheon wheel’s 100-unit box, drawn at the wheel’s scale',
};

/**
 * The retired orders screen's labels (`.sc-*` in `style.css`). The new orders
 * screen (batch SS10 part 2) does not use them; they are drawn now only by the
 * flair gallery's chair row (`chairs.ts`) and by the Faith sheet's Bonuses
 * cards (`.sc-card-type`). They are at the floor, and keep the mono capitals
 * until those two surfaces are redrawn.
 */
const OLD_SCREEN_LABEL = (selector: string): boolean => selector.startsWith('.sc-');

describe('the type scale (ruled 2026-11-25)', () => {
  const sizes = scaleSizes(STYLE);
  const steps = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => sizes.get(n < 0 ? `--scale-minus-${-n}` : `--scale-${n}`)!);

  it('is one Major Second scale, from one base and one ratio', () => {
    const root = STYLE.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(root).toMatch(/--scale-base:\s*16px;/);
    expect(root).toMatch(/--scale-ratio:\s*1\.125;/);
    // typescale.com's Major Second at 16 px, to two places.
    expect(steps.map((step) => Math.round(step * 100) / 100)).toEqual([
      11.24, 12.64, 14.22, 16, 18, 20.25, 22.78, 25.63, 28.83, 32.44, 36.49, 41.05, 46.18,
    ]);
    // Each step is the one below it times the ratio.
    for (let index = 1; index < steps.length; index += 1) expect(steps[index]! / steps[index - 1]!).toBeCloseTo(1.125, 9);
  });

  it('puts every role on a step, with the label and the interface size on one', () => {
    const role = (name: string): number => Math.round(tokenSize(STYLE, name) * 100) / 100;
    expect({
      note: role('note'),
      label: role('label'),
      ui: role('ui'),
      body: role('body'),
      name: role('name'),
      heading: role('heading'),
      title: role('title'),
      display: role('display'),
    }).toEqual({ note: 11.24, label: 12.64, ui: 12.64, body: 14.22, name: 16, heading: 20.25, title: 32.44, display: 46.18 });
    // The plate size is a painting's caption, outside the scale.
    expect(tokenSize(STYLE, 'plate')).toBe(120);
    // The floor as a fixed size, for a rule that sizes its text from a box.
    expect(tokenSize(STYLE, 'floor')).toBeCloseTo(FLOOR, 9);
    expect(TEXT_FLOOR_PX).toBeCloseTo(FLOOR, 9);
  });

  it('steps every role up one step on a window 1600 px wide or more, by the base alone', () => {
    // The media query changes the base and nothing else.
    const query = /@media\s*\(min-width:\s*(\d+)px\)\s*\{\s*:root\s*\{([^{}]*)\}\s*\}/.exec(
      STYLE.replace(/\/\*[\s\S]*?\*\//g, ''),
    );
    expect(query).not.toBeNull();
    expect(Number(query![1])).toBe(LARGE_WINDOW_MIN_WIDTH);
    expect(LARGE_WINDOW_MIN_WIDTH).toBe(1600);
    expect(query![2]!.trim()).toBe('--scale-base: 18px;');
    // At 18 px every role is the next step of the 16 px scale.
    const large = scaleSizes(STYLE, 18);
    for (const role of ['note', 'label', 'ui', 'body', 'name', 'heading', 'title', 'display']) {
      expect(large.get(`--size-${role}`)!, role).toBeCloseTo(sizes.get(`--size-${role}`)! * 1.125, 9);
    }
    expect(large.get('--size-note')!).toBeCloseTo(steps[1]!, 9);
    // The fixed floor does not move.
    expect(large.get('--size-floor')!).toBeCloseTo(FLOOR, 9);
    // Every large-window query in the stylesheets is at the same width.
    for (const [path, css] of Object.entries(SHEETS)) {
      for (const match of css.matchAll(/@media[^{]*min-width:\s*(\d+)px/g)) {
        const width = Number(match[1]);
        if (width >= 1500) expect(width, path).toBe(LARGE_WINDOW_MIN_WIDTH);
      }
    }
  });

  it('sets no text under the floor, outside the stated exceptions', () => {
    const under: string[] = [];
    for (const [path, css] of Object.entries(SHEETS)) {
      for (const { selector, body } of rules(css)) {
        if (selector.startsWith('@')) continue;
        const plain = sizesIn(body).some((size) => size < FLOOR - 0.005);
        const floored = floorsIn(body).some((size) => size < FLOOR - 0.005);
        const token = tokensIn(body).some((name) => (sizes.get(name) ?? FLOOR) < FLOOR - 0.005);
        if ((plain || floored || token) && !(selector in UNDER_THE_FLOOR)) {
          under.push(`${path.replace('../../', '')}: ${selector}`);
        }
      }
    }
    expect(under).toEqual([]);
  });

  it('keeps every stated exception real, so the list cannot go stale', () => {
    const selectors = new Set(Object.values(SHEETS).flatMap((css) => rules(css).map((rule) => rule.selector)));
    for (const selector of Object.keys(UNDER_THE_FLOOR)) expect(selectors.has(selector), selector).toBe(true);
  });

  it('sets a hint and the other sentences at the 12.64 px step or more', () => {
    const sentences = [
      '.hint',
      '.help-list',
      '.tile-requires',
      '.goal-note',
      '.end-turn-list-foot',
      '.refusal-line',
      '.city-not-yet-why',
      '.tech-hint',
      '.info-card-notes',
      '.info-card-state',
      '.offer-foot-note',
      '.faith-card-none',
      '.city-board-caption',
      '.loading-stage-detail',
    ];
    const all = rules(STYLE);
    for (const selector of sentences) {
      const rule = all.find((each) => each.selector === selector && /font(-size)?\s*:/.test(each.body));
      expect(rule, selector).toBeDefined();
      const token = /font-size:\s*var\((--size-[a-z]+)\)/.exec(rule!.body)?.[1];
      expect(token, selector).toBeDefined();
      expect(sizes.get(token!)!, selector).toBeGreaterThanOrEqual(SENTENCE_FLOOR - 0.005);
    }
  });

  it('sets no label in mono capitals: a label is in small capitals of the names face', () => {
    // The Type and Main boards: a tracked mono label is one of the looks the
    // redesign leaves behind. Mono stays for figures.
    const caps: string[] = [];
    for (const [path, css] of Object.entries(SHEETS)) {
      for (const { selector, body } of rules(css)) {
        if (OLD_SCREEN_LABEL(selector) || path.endsWith('statecraftScreen.css')) continue;
        if (/text-transform:\s*uppercase/.test(body) && /var\(--face-num\)/.test(body)) {
          caps.push(`${path.replace('../../', '')}: ${selector}`);
        }
      }
    }
    expect(caps).toEqual([]);
  });
});

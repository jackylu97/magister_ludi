/**
 * The type scale and its floors (ruled 2026-11-25 and 2026-11-26,
 * `docs/flags.md`, "Type scale from typescale.com, and the crowded council"
 * and "Text sizes").
 *
 * Two sets of sizes. Under 1600 px wide (the small set) the roles have the
 * sizes they had before commit 10d51025: 11, 12, 13, 14, 16, 20, 32 and 44 px,
 * with floors of 11 px for any text and 12 px for a sentence. At 1600 px wide
 * or more (the large set) every role is a step of typescale.com's Major Second
 * (a ratio of 1.125) from a base of 18 px, with floors of 11.24 and 12.64 px.
 * The steps `--scale-*` are the Major Second from the base of the set in
 * force: 16 px in the small set and 18 px in the large set. The tokens are
 * named `--size-*` rather than the board's `--type-*`, because `--type-*`
 * already names the four chair-type inks.
 *
 * This file reads the game's stylesheets as text and checks both sets, the
 * media query that changes one into the other, the floors and the labels'
 * voice, so a rule written later under a floor fails here and not in a
 * player's eyes.
 *
 * Sizes in `em` or `%` are relative to a scaled thing (a card face, a tag
 * scaled to the board) and are not read here: only `px` and `rem` sizes, the
 * px floors inside `max()` and `clamp()`, and the tokens are. The root size is
 * the browser's 16 px.
 */
import { describe, expect, it } from 'vitest';

import { LARGE_WINDOW_MIN_WIDTH } from '../../src/ui/councilLayout';
import { TEXT_FLOOR_PX } from '../../src/ui/techFit';
import { type SizeSet, largeQuery, scaleSizes, tokenSize } from './typeScaleHelpers';

const SHEETS = import.meta.glob(
  ['../../src/style.css', '../../src/ui/*.css', '../../src/cardFaces.css', '../../src/displayFace.css'],
  { eager: true, query: '?raw', import: 'default' },
) as Record<string, string>;

const STYLE = Object.entries(SHEETS).find(([path]) => path.endsWith('/src/style.css'))![1];

/** The floor for any text in each set: the old 11 px, and the 16 px scale's smallest step. */
const FLOOR: Record<SizeSet, number> = { small: 11, large: 16 / 1.125 ** 3 };
/** The size a sentence may not go under in each set. */
const SENTENCE_FLOOR: Record<SizeSet, number> = { small: 12, large: 16 / 1.125 ** 2 };
/**
 * The floor for a plain px size: it is drawn at every window size, so it must
 * meet the higher of the two floors.
 */
const PLAIN_FLOOR = Math.max(FLOOR.small, FLOOR.large);
const SETS: readonly SizeSet[] = ['small', 'large'];
const ROLES = ['note', 'label', 'ui', 'body', 'name', 'heading', 'title', 'display'] as const;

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
 * a floor fails.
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

describe('the type scale (ruled 2026-11-25 and 2026-11-26)', () => {
  const small = scaleSizes(STYLE, 'small');
  const large = scaleSizes(STYLE, 'large');
  const SIZES: Record<SizeSet, Map<string, number>> = { small, large };
  const stepNames = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (n < 0 ? `--scale-minus-${-n}` : `--scale-${n}`));
  const roles = (set: SizeSet): Record<string, number> =>
    Object.fromEntries(ROLES.map((role) => [role, Math.round(tokenSize(STYLE, role, set) * 100) / 100]));

  it('keeps the small set, under 1600 px wide, at the sizes from before commit 10d51025 (the user, 2026-11-26)', () => {
    expect(roles('small')).toEqual({ note: 11, label: 12, ui: 13, body: 14, name: 16, heading: 20, title: 32, display: 44 });
    // The floor as a fixed size, for a rule that sizes its text from a box.
    expect(tokenSize(STYLE, 'floor', 'small')).toBe(FLOOR.small);
    // The plate size is a painting's caption, outside the scale, in both sets.
    expect(tokenSize(STYLE, 'plate', 'small')).toBe(120);
    expect(tokenSize(STYLE, 'plate', 'large')).toBe(120);
  });

  it('puts every role of the large set on a step of the Major Second from 18 px', () => {
    expect(roles('large')).toEqual({
      note: 12.64,
      label: 14.22,
      ui: 14.22,
      body: 16,
      name: 18,
      heading: 22.78,
      title: 36.49,
      display: 51.96,
    });
    // Each role names a step, so it is exact, not a rounded number.
    for (const role of ROLES) {
      const step = stepNames.find((name) => Math.abs(large.get(name)! - large.get(`--size-${role}`)!) < 1e-9);
      expect(step, role).toBeDefined();
    }
    // The large set is never smaller than the small set.
    for (const role of ROLES) expect(large.get(`--size-${role}`)!, role).toBeGreaterThan(small.get(`--size-${role}`)!);
    // The floor of the large set is the 16 px scale's smallest step, which the
    // star chart keeps on a large window.
    expect(tokenSize(STYLE, 'floor', 'large')).toBeCloseTo(FLOOR.large, 9);
    expect(TEXT_FLOOR_PX).toBeCloseTo(FLOOR.large, 9);
  });

  it('keeps the steps on one Major Second scale, from one base and one ratio', () => {
    const root = STYLE.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(root).toMatch(/--scale-base:\s*16px;/);
    expect(root).toMatch(/--scale-ratio:\s*1\.125;/);
    // typescale.com's Major Second at 16 px, to two places: the steps a rule
    // names for a size between the roles in the small set.
    const at16 = stepNames.map((name) => Math.round(small.get(name)! * 100) / 100);
    expect(at16).toEqual([11.24, 12.64, 14.22, 16, 18, 20.25, 22.78, 25.63, 28.83, 32.44, 36.49, 41.05, 46.18]);
    // Each step is the one below it times the ratio, and in the large set each
    // step is one step of the 16 px scale larger.
    for (let index = 1; index < stepNames.length; index += 1) {
      expect(small.get(stepNames[index]!)! / small.get(stepNames[index - 1]!)!).toBeCloseTo(1.125, 9);
    }
    for (const name of stepNames) expect(large.get(name)!, name).toBeCloseTo(small.get(name)! * 1.125, 9);
  });

  it('changes only the tokens on a window 1600 px wide or more, in one media query', () => {
    const query = largeQuery(STYLE);
    expect(query).not.toBeNull();
    expect(query!.width).toBe(LARGE_WINDOW_MIN_WIDTH);
    expect(LARGE_WINDOW_MIN_WIDTH).toBe(1600);
    // The base, the eight roles and the floor, and nothing else.
    const names = [...query!.body.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]!).sort();
    expect(names).toEqual(['--scale-base', ...ROLES.map((role) => `--size-${role}`), '--size-floor'].sort());
    expect(query!.body).toMatch(/--scale-base:\s*18px;/);
    // Every large-window query in the stylesheets is at the same width.
    for (const [path, css] of Object.entries(SHEETS)) {
      for (const match of css.matchAll(/@media[^{]*min-width:\s*(\d+)px/g)) {
        const width = Number(match[1]);
        if (width >= 1500) expect(width, path).toBe(LARGE_WINDOW_MIN_WIDTH);
      }
    }
  });

  it('sets no text under the floor of either set, outside the stated exceptions', () => {
    const under: string[] = [];
    for (const [path, css] of Object.entries(SHEETS)) {
      for (const { selector, body } of rules(css)) {
        if (selector.startsWith('@')) continue;
        // A plain size is drawn at every window size, so it meets the higher floor.
        const plain = sizesIn(body).some((size) => size < PLAIN_FLOOR - 0.005);
        const floored = floorsIn(body).some((size) => size < PLAIN_FLOOR - 0.005);
        // A token meets the floor of each set at its size in that set.
        const token = SETS.some((set) =>
          tokensIn(body).some((name) => (SIZES[set].get(name) ?? FLOOR[set]) < FLOOR[set] - 0.005),
        );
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

  it('sets a hint and the other sentences at 12 px or more under 1600 px wide, and 12.64 px or more on a large window', () => {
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
      for (const set of SETS) {
        expect(SIZES[set].get(token!)!, `${selector} (${set})`).toBeGreaterThanOrEqual(SENTENCE_FLOOR[set] - 0.005);
      }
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

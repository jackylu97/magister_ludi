/**
 * The display face's baseline correction (batch SS1b, `src/displayFace.css`).
 *
 * Newsreader puts its capitals about 0.1 em higher in a line box than
 * Instrument Serif did, and every padding in the interface was tuned for the
 * old face. The fix is one declaration of the face with `ascent-override` and
 * `descent-override`, the first face for letters in each page's `--face-display`. These tests
 * read the stylesheets, so the correction cannot be dropped from one page or
 * left behind when a face is added.
 */
import { describe, expect, it } from 'vitest';

const SHEETS = import.meta.glob(
  [
    '../../src/displayFace.css',
    '../../src/interfaceFaces.css',
    '../../src/style.css',
    '../../src/abacusSpike/style.css',
    '../../src/arenaPage/style.css',
    '../../src/mapgenPage/style.css',
    '../../src/piecesGallery/style.css',
    '../../src/spectate/style.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

function sheet(tail: string): string {
  const found = Object.entries(SHEETS).find(([path]) => path.endsWith(tail));
  if (found === undefined) throw new Error(`displayFace test: no stylesheet ends with ${tail}`);
  return found[1];
}

/** The body of every `@font-face` rule in a stylesheet. */
function fontFaces(css: string): string[] {
  return Array.from(css.matchAll(/@font-face\s*\{([^}]*)\}/g), (match) => match[1]!);
}

const PAGE_SHEETS = [
  'src/style.css',
  'src/abacusSpike/style.css',
  'src/arenaPage/style.css',
  'src/mapgenPage/style.css',
  'src/piecesGallery/style.css',
  'src/spectate/style.css',
];

describe('the display face', () => {
  const faces = fontFaces(sheet('src/displayFace.css'));

  it('declares the roman and the italic in all three ranges Google serves', () => {
    expect(faces).toHaveLength(6);
    for (const style of ['normal', 'italic']) {
      expect(faces.filter((body) => body.includes(`font-style: ${style};`))).toHaveLength(3);
    }
    for (const body of faces) {
      expect(body).toContain("font-family: 'Newsreader Centred';");
      expect(body).toMatch(/src: url\(https:\/\/fonts\.gstatic\.com\/s\/newsreader\//);
    }
  });

  it('moves the baseline to where the old face had it, and only that', () => {
    // Ascent minus descent is 0.68 em: Instrument Serif's 0.99 minus 0.31.
    for (const body of faces) {
      expect(body).toContain('ascent-override: 94%;');
      expect(body).toContain('descent-override: 26%;');
      expect(body).toContain('line-gap-override: 0%;');
      expect(body).not.toContain('size-adjust');
    }
  });

  it('uses centred Newsreader for titles with the original as fallback', () => {
    const css = sheet('src/interfaceFaces.css');
    expect(css).toMatch(/@import '\.{1,2}\/displayFace\.css';/);
    const stack = css.match(/--face-display:\s*([^;]+);/);
    expect(stack?.[1]).toMatch(/^'Plex Digits', 'Newsreader Centred', 'Newsreader', /);
  });

  it('uses the same three weights of IBM Plex Mono for digits in mixed text', () => {
    const css = sheet('src/interfaceFaces.css');
    const digits = fontFaces(css);
    expect(digits).toHaveLength(3);
    for (const weight of [400, 500, 600]) {
      const face = digits.find((body) => body.includes(`font-weight: ${weight};`));
      expect(face).toContain("font-family: 'Plex Digits';");
      expect(face).toContain('unicode-range: U+0030-0039;');
      expect(face).toContain('https://fonts.gstatic.com/s/ibmplexmono/');
    }
    expect(css).toContain("--face-ui: 'Plex Digits', 'Instrument Sans',");
    expect(css).toContain("--face-name: 'Plex Digits', Fraunces,");
    expect(css).toContain("--face-num: 'IBM Plex Mono',");
    expect(css).toContain('font-variant-numeric: tabular-nums;');
  });

  it.each(PAGE_SHEETS)('loads the shared interface fonts on %s', (path) => {
    const css = sheet(path);
    expect(css).toMatch(/@import '\.{1,2}\/interfaceFaces\.css';/);
    // An @import is read only before every other rule.
    const firstRule = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    expect(firstRule.startsWith('@import')).toBe(true);
  });
});

describe('the interface faces', () => {
  // The game mounts the room styles as well as the original screen styles.
  const styles = import.meta.glob(['../../src/**/*.css', '../../mockups/court-rooms/*.css'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>;

  it('keeps the card faces on cards and uses tokens for all other font stacks', () => {
    for (const [path, source] of Object.entries(styles)) {
      const css = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\s*\{[^}]+\}/g, '');
      expect(css, path).not.toContain('--face-mono');
      for (const [, family] of css.matchAll(/\bfont(?:-family)?\s*:\s*([^;}]+)/g)) {
        expect(family!.replace(/!important$/, '').trim(), path).toMatch(/(?:inherit|var\(--face-[a-z-]+\))$/);
      }
      if (!/\/(?:greatPersonCard|orderFace|draftTable)\.css$/.test(path)) {
        expect(css, path).not.toContain('var(--face-card-');
      }
    }
  });

  it('keeps capital captions on the label step even next to large names and totals', () => {
    for (const [path, selector] of [
      ['mockups/court-rooms/accounts.css', '#ledger .ledger-subtitle'],
      ['mockups/court-rooms/opening.css', '.cp-options h3'],
      ['src/ui/bonusesTab.css', '.bo-stat-label'],
      ['src/ui/draftTable.css', '& .offer-eyebrow'],
      ['src/ui/diplomacyScreen.css', '.dp-grp-h'],
    ] as const) {
      const css = styles['../../' + path]!;
      const start = css.indexOf(selector + ' {');
      expect(start, path).toBeGreaterThanOrEqual(0);
      expect(css.slice(start, css.indexOf('}', start)), selector).toContain('var(--size-label)');
    }
  });

  it('sets short labels in the same spaced capitals on setup, leaders, the board and the rooms', () => {
    for (const [path, selector] of [
      ['mockups/court-rooms/opening.css', '.cp-options h3'],
      ['src/ui/leaderCards.css', '.lc-eyebrow'],
      ['src/field.css', ':root #unit-panel h3'],
      ['src/ui/statecraftScreen.css', '.council-label'],
      ['mockups/court-rooms/observatory.css', '#research .tech-era'],
    ] as const) {
      const css = styles[`../../${path}`]!;
      const start = css.indexOf(selector);
      expect(start, path).toBeGreaterThanOrEqual(0);
      const rule = css.slice(start, css.indexOf('}', start));
      expect(rule, selector).toContain('var(--face-ui)');
      expect(rule, selector).toContain('letter-spacing: var(--label-spacing);');
      expect(rule, selector).toContain('text-transform: uppercase;');
    }
  });
});

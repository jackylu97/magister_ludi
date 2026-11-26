/**
 * Reads the type scale's tokens from `src/style.css` and works out their
 * sizes in pixels, for either set of sizes: the small set under 1600 px wide
 * (the `:root` block's own values) or the large set (the same block with the
 * large window's media query laid over it). Shared by `typeScale.test.ts` and
 * the tests that check a size by its token (`topBarYieldChips.test.ts`), so it
 * lives outside a test file.
 *
 * The tokens are custom properties whose values are `calc()` over other
 * tokens, so this resolves `var(--name)` and then works out the arithmetic:
 * numbers in px or without a unit, `*`, `/`, `+`, `-` and brackets.
 */

/** Which set of sizes: under 1600 px wide, or at 1600 px wide or more. */
export type SizeSet = 'small' | 'large';

/** The declarations of one rule body, by name. */
function declarationsOf(body: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const decl of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(decl[1]!, decl[2]!.trim());
  return out;
}

/** The body of the large window's media query on `:root`, and its width. */
export function largeQuery(css: string): { width: number; body: string } | null {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const match = /@media\s*\(min-width:\s*(\d+)px\)\s*\{\s*:root\s*\{([^{}]*)\}\s*\}/.exec(text);
  return match === null ? null : { width: Number(match[1]), body: match[2]! };
}

/**
 * The declarations of the `:root` rule that holds the type scale, for the
 * small set; for the large set, with the large window's media query laid over
 * them.
 */
export function scaleDeclarations(css: string, set: SizeSet = 'small'): Map<string, string> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of text.matchAll(/(^|[}\s]):root\s*\{([^{}]*)\}/g)) {
    const body = match[2]!;
    if (!body.includes('--size-note')) continue;
    const out = declarationsOf(body);
    if (set === 'large') {
      const query = largeQuery(css);
      if (query === null) throw new Error('typeScaleHelpers: no large-window query on :root in style.css');
      for (const [name, value] of declarationsOf(query.body)) out.set(name, value);
    }
    return out;
  }
  throw new Error('typeScaleHelpers: no :root rule with --size-note in style.css');
}

/** A tiny reader of `+ - * /` and brackets over plain numbers. */
function evaluate(expression: string): number {
  const tokens = expression.match(/\d*\.?\d+(?:e-?\d+)?|[()+\-*/]/g) ?? [];
  let at = 0;
  const peek = (): string | undefined => tokens[at];
  const take = (): string => tokens[at++]!;
  const primary = (): number => {
    const token = take();
    if (token === '(') {
      const value = sum();
      take();
      return value;
    }
    if (token === '-') return -primary();
    return Number(token);
  };
  const product = (): number => {
    let value = primary();
    while (peek() === '*' || peek() === '/') value = take() === '*' ? value * primary() : value / primary();
    return value;
  };
  const sum = (): number => {
    let value = product();
    while (peek() === '+' || peek() === '-') value = take() === '+' ? value + product() : value - product();
    return value;
  };
  return sum();
}

/** Every `--scale-*` and `--size-*` token in pixels, in one set of sizes. */
export function scaleSizes(css: string, set: SizeSet = 'small'): Map<string, number> {
  const declarations = scaleDeclarations(css, set);
  const sizes = new Map<string, number>();
  const resolve = (name: string, depth = 0): number => {
    if (sizes.has(name)) return sizes.get(name)!;
    const value = declarations.get(name);
    if (value === undefined || depth > 40) throw new Error(`typeScaleHelpers: cannot resolve ${name}`);
    const plain = value
      .replace(/var\((--[\w-]+)(?:,[^)]*)?\)/g, (_, inner: string) => String(resolve(inner, depth + 1)))
      .replace(/calc\(/g, '(')
      .replace(/px/g, '');
    const size = evaluate(plain);
    sizes.set(name, size);
    return size;
  };
  for (const name of declarations.keys()) {
    if (name.startsWith('--scale-') || name.startsWith('--size-')) resolve(name);
  }
  return sizes;
}

/** The size in pixels of one token, such as `ui` for `--size-ui` or `scale-1`, in one set of sizes. */
export function tokenSize(css: string, token: string, set: SizeSet = 'small'): number {
  const name = token.startsWith('--') ? token : token.startsWith('scale-') ? `--${token}` : `--size-${token}`;
  const size = scaleSizes(css, set).get(name);
  if (size === undefined) throw new Error(`typeScaleHelpers: no token ${name}`);
  return size;
}

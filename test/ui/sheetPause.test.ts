/**
 * Nothing endless moves behind a full-screen sheet.
 *
 * While a sheet is up, `<html>` wears `has-open-sheet`, and one rule in
 * `style.css` pauses the endless animations under the sheets. Measured on a
 * late save, the owed ring on the banner made Chrome re-layerize the whole page
 * on every display frame behind an open sheet. See the "Nothing endless moves
 * behind a sheet" part of the `modalShell.ts` docblock.
 *
 * Three parts:
 *   - the shell keeps the class, with a fake DOM (this suite has no jsdom);
 *   - the star chart and the Abacus keep it too, read from their source;
 *   - every endless animation in the stylesheets is on the pause rule, or is
 *     on a sheet, so a new one cannot run behind a sheet unnoticed.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SHEET_OPEN_CLASS, createModalShell, noteSheetShown } from '../../src/ui/modalShell';
import { braceBody, uiSource } from './sourceHelpers';

/** A class list on a set, with the four methods the shell uses. */
function fakeClassList() {
  const names = new Set<string>();
  return {
    add: (name: string) => void names.add(name),
    remove: (name: string) => void names.delete(name),
    contains: (name: string) => names.has(name),
    toggle: (name: string, force?: boolean) => {
      const on = force ?? !names.has(name);
      if (on) names.add(name);
      else names.delete(name);
      return on;
    },
  };
}

/** An element that counts the listeners bound to it. */
function fakeTarget() {
  const listeners = new Map<string, number>();
  return {
    listeners,
    addEventListener: (type: string) => void listeners.set(type, (listeners.get(type) ?? 0) + 1),
    removeEventListener: (type: string) => void listeners.set(type, (listeners.get(type) ?? 0) - 1),
  };
}

/** Stubs `window` and `document` with what the shell reads, and answers `<html>`'s class list. */
function fakePage() {
  const root = { classList: fakeClassList() };
  const host = { ...fakeTarget(), setTimeout: () => 1, clearTimeout: () => undefined };
  vi.stubGlobal('window', host);
  vi.stubGlobal('document', { activeElement: null, documentElement: root });
  return { root, window: host };
}

/** A shell over a fake overlay, with its × and body. */
function fakeShell() {
  const overlay = { ...fakeTarget(), hidden: true, inert: false, classList: fakeClassList() };
  const closeButton = { ...fakeTarget(), focus: () => undefined };
  const body = { replaceChildren: () => undefined };
  const shell = createModalShell({
    overlay: overlay as unknown as HTMLElement,
    body: body as unknown as HTMLElement,
    closeButton: closeButton as unknown as HTMLElement,
    draw: () => undefined,
  });
  return { shell, overlay };
}

afterEach(() => vi.unstubAllGlobals());

describe('the shell marks <html> while a sheet is up', () => {
  it('sets the class on open and clears it on close', () => {
    const { root } = fakePage();
    const { shell, overlay } = fakeShell();
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(false);
    shell.open();
    expect(overlay.hidden).toBe(false);
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(true);
    // A second open repaints and changes nothing.
    shell.open();
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(true);
    shell.close();
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(false);
    shell.dispose();
  });

  it('keeps the class while any one of two sheets is up', () => {
    const { root } = fakePage();
    const first = fakeShell();
    const second = fakeShell();
    first.shell.open();
    second.shell.open();
    first.shell.close();
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(true);
    second.shell.close();
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(false);
    first.shell.dispose();
    second.shell.dispose();
  });

  it('clears the class and unbinds the window listener on dispose', () => {
    const { root, window: host } = fakePage();
    const { shell } = fakeShell();
    expect(host.listeners.get('keydown')).toBe(1);
    shell.open();
    shell.dispose();
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(false);
    expect(host.listeners.get('keydown')).toBe(0);
  });

  it('counts an overlay that is not on the shell (the star chart, the Abacus)', () => {
    const { root } = fakePage();
    const chart = {} as HTMLElement;
    noteSheetShown(chart, true);
    // Told twice is the same as told once.
    noteSheetShown(chart, true);
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(true);
    noteSheetShown(chart, false);
    expect(root.classList.contains(SHEET_OPEN_CLASS)).toBe(false);
  });
});

describe('the two screens off the shell keep the mark', () => {
  it('writes it beside `hidden` in the star chart and the Abacus', () => {
    for (const name of ['techTree.ts', 'abacusScreen.ts']) {
      const setOpen = braceBody(uiSource(name), 'function setOpen(next: boolean): void {');
      expect(setOpen, name).toMatch(/overlay\.hidden = !next;\n(?:\s*\/\/[^\n]*\n)*\s*noteSheetShown\(overlay, next\);/);
    }
  });
});

/** Every stylesheet the game page loads: the main one and the screens' own. */
const SHEETS: Record<string, string> = {
  'style.css': uiSource('style.css'),
  ...Object.fromEntries(
    Object.entries(
      import.meta.glob('../../src/ui/*.css', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>,
    ).map(([path, text]) => [path.split('/').pop()!, text]),
  ),
};

/** The selectors of every rule that runs an animation without end, by file. */
function endlessHosts(css: string): string[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => ' '.repeat(comment.length));
  const hosts: string[] = [];
  for (const match of text.matchAll(/animation(?:-iteration-count)?\s*:[^;{}]*\binfinite\b/g)) {
    const open = text.lastIndexOf('{', match.index ?? 0);
    const start = Math.max(text.lastIndexOf('}', open), text.lastIndexOf('{', open - 1)) + 1;
    for (const selector of text.slice(start, open).split(',')) hosts.push(selector.trim().replace(/\s+/g, ' '));
  }
  return hosts;
}

/**
 * The endless animations that live on a sheet, so they keep running while it is
 * up: the glow on a card just added in In play.
 */
const ON_A_SHEET = new Set(['inPlayScreen.css [data-form].is-fresh']);

describe('every endless animation is paused behind a sheet', () => {
  const prefix = `:root.${SHEET_OPEN_CLASS} `;
  const css = uiSource('style.css');
  const at = css.indexOf(`\n${prefix}`);
  const paused = css
    .slice(at, css.indexOf('{', at))
    .split(',')
    .map((selector) => selector.trim().replace(/\s+/g, ' '));

  it('is one rule that only sets the play state', () => {
    expect(at).toBeGreaterThan(-1);
    expect(css.indexOf(`\n${prefix}`, css.indexOf('}', at))).toBe(-1);
    const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at)).trim();
    expect(body).toBe('animation-play-state: paused;');
    for (const selector of paused) expect(selector.startsWith(prefix), selector).toBe(true);
  });

  it('names every endless animation in the stylesheets, or it is on a sheet', () => {
    const named = paused.map((selector) => selector.slice(prefix.length));
    const missing: string[] = [];
    let seen = 0;
    for (const [file, text] of Object.entries(SHEETS)) {
      for (const host of endlessHosts(text)) {
        seen += 1;
        if (ON_A_SHEET.has(`${file} ${host}`)) continue;
        // A host may be narrowed with `:not(...)`, as the tutorial ring is.
        if (!named.some((selector) => selector === host || selector.startsWith(`${host}:not(`))) missing.push(`${file} ${host}`);
      }
    }
    expect(missing).toEqual([]);
    // The parse found the seven hosts there are today; a parse that found none would pass anything.
    expect(seen).toBeGreaterThanOrEqual(7);
  });
});

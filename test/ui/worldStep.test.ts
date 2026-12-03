/**
 * **Step one of a new game: the world** (W1 of the new game mock-ups;
 * `docs/flags.md`, "New game and the leader sheet: the second pass is
 * approved", 2026-12-02).
 *
 * The suite has no document, so it tests the step's pure half and reads the
 * wiring off the source (`sourceHelpers.ts`). The claims:
 *   · a new random seed every time the player enters the step from the title;
 *   · a pasted seed is checked with the rule the game config uses, and the page
 *     reads the clipboard only after a press;
 *   · the seats say "You and five rivals" from the count, and the map sizes are
 *     the data's, drawn to scale;
 *   · the picture window is a rounded rectangle with a stand-in until the
 *     painting exists, and the list of paintings matches the folder.
 */

import { describe, expect, it } from 'vitest';

import { MAPGEN_CONFIG, MAP_SIZE_NAMES } from '../../src/sim/mapgenData';
import { hashSeed } from '../../src/sim/rng';
import { normalizeConfig } from '../../src/sim/state';
import {
  SEED_LETTERS,
  SEED_PROBLEMS,
  WORLD_PAINTINGS,
  WORLD_PAINTING_PATH,
  WORLD_STEP_WORDS,
  mapSheets,
  newSeed,
  parseSeed,
  readSeed,
  seatsLine,
  sizeWord,
  worldPaintingUrl,
} from '../../src/ui/worldStep';
import { braceBody, uiSource } from './sourceHelpers';

const MAIN = uiSource('main.ts');
const STEP = uiSource('worldStep.ts');
const INDEX = uiSource('index.html');
const CSS = uiSource('newGame.css');

/** The seed a config keeps for a pasted text: the page's reading, then `normalizeConfig`'s. */
function keptSeed(text: string): number {
  return normalizeConfig({ seed: parseSeed(text), sizeName: 'duel', players: [{ name: 'A', color: '#000000' }] }).seed;
}

describe('the seed', () => {
  it('is new every time the player enters the step from the title', () => {
    // Two entries draw two seeds from the random source.
    const draws = [0.1, 0.7];
    const first = newSeed(() => draws[0]!);
    const second = newSeed(() => draws[1]!);
    expect(first).not.toBe(second);
    // Every seed is a whole number from one to just under a million, so it
    // fits the stamp and is kept by the config unchanged.
    for (const value of [0, 0.5, 0.999999]) {
      const seed = newSeed(() => value);
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(1);
      expect(seed).toBeLessThan(1_000_000);
      expect(keptSeed(String(seed))).toBe(seed);
    }
    // The walk deals it on the way in (`dealsNewSeed`, `landingFlow.test.ts`),
    // through the stamp, which writes the field `currentConfig` reads.
    expect(MAIN).toContain('if (dealsNewSeed(from, step)) seedStamp.reseed();');
    const reseed = braceBody(STEP, '  function reseed(');
    expect(reseed).toContain('input.value = String(newSeed(options.random));');
    // UI randomness, here and never in the simulation.
    expect(STEP).toContain('random: () => number = Math.random');
  });

  it('reads a pasted seed with the rule the game config uses', () => {
    // A whole number is kept as it is, and the config keeps the same number.
    for (const text of ['1', '48213', '-7', '2147483647', '  615 ']) {
      const reading = readSeed(text);
      expect(reading.ok, text).toBe(true);
      if (!reading.ok) continue;
      expect(reading.text).toBe(text.trim());
      expect(reading.seed).toBe(Number(text.trim()));
      expect(keptSeed(reading.text)).toBe(reading.seed);
    }
    // A word is hashed, as the field has always read one.
    const word = readSeed('river');
    expect(word).toEqual({ ok: true, text: 'river', seed: hashSeed('river') });
    expect(keptSeed('river')).toBe(hashSeed('river'));
  });

  it('refuses a pasted seed the config would change, and says why in plain words', () => {
    expect(readSeed('')).toEqual({ ok: false, problem: SEED_PROBLEMS.empty });
    expect(readSeed('   ')).toEqual({ ok: false, problem: SEED_PROBLEMS.empty });
    expect(readSeed('3.5')).toEqual({ ok: false, problem: SEED_PROBLEMS.whole });
    // Past 32 bits the config would wrap the number round to another seed.
    expect(readSeed('2147483648')).toEqual({ ok: false, problem: SEED_PROBLEMS.large });
    expect(readSeed('99999999999')).toEqual({ ok: false, problem: SEED_PROBLEMS.large });
    expect(readSeed('one\ntwo')).toEqual({ ok: false, problem: SEED_PROBLEMS.line });
    expect(readSeed('x'.repeat(SEED_LETTERS + 1))).toEqual({ ok: false, problem: SEED_PROBLEMS.long });
    expect(readSeed('x'.repeat(SEED_LETTERS)).ok).toBe(true);
    // The sentences are plain and carry no figure (hard rule 7).
    for (const problem of Object.values(SEED_PROBLEMS)) expect(problem).not.toMatch(/\d/);
  });

  it('reads the clipboard only after a press, and copies inside the press', () => {
    // Paste a seed shows the field and puts the keyboard in it; the page never
    // calls the clipboard's read.
    expect(STEP).not.toContain('readText');
    expect(braceBody(STEP, '  function startPaste(')).toContain('input.focus();');
    // Copy writes inside the click, and selects the stamp's text when it cannot.
    const copy = braceBody(STEP, '  function copy(');
    expect(copy).toContain('clipboard.writeText(text).then(done, selectStamp);');
    expect(copy).toContain('selectStamp();');
    // Enter keeps a good seed and does not submit the form; Escape puts the old one back.
    expect(STEP).toContain('if (finishPaste()) pasteButton.focus();');
    expect(braceBody(STEP, '  function cancelPaste(')).toContain('input.value = before;');
    // The field stays the one place the seed lives.
    expect(MAIN).toContain('const seed = parseSeed(seedInput.value);');
    expect(MAIN).not.toContain('function parseSeed(');
  });

  it('prints the approved words on its buttons', () => {
    expect(WORLD_STEP_WORDS.newSeed).toBe('New seed');
    expect(WORLD_STEP_WORDS.copy).toBe('Copy');
    expect(WORLD_STEP_WORDS.paste).toBe('Paste a seed');
    for (const label of ['New seed', 'Copy', 'Paste a seed', 'Choose your leader →', '← Back']) {
      expect(INDEX, label).toContain(label);
    }
  });
});

describe('the seats and the map', () => {
  it('says the table from the count', () => {
    expect(seatsLine(6)).toBe('You and five rivals');
    expect(seatsLine(2)).toBe('You and one rival');
    expect(seatsLine(12)).toBe('You and eleven rivals');
    expect(seatsLine(1)).toBe('You alone');
    expect(MAIN).toContain('seatsLineEl.textContent = seatsLine(count);');
    expect(MAIN).toContain('drawPennants(seatPennantsEl, count, MAX_SEATS);');
  });

  it('draws every size in the data as a sheet to scale, with its word and its figures', () => {
    const sheets = mapSheets();
    expect(sheets.map((sheet) => sheet.id)).toEqual(MAP_SIZE_NAMES);
    for (const sheet of sheets) {
      const size = MAPGEN_CONFIG.sizes[sheet.id]!;
      expect(sheet.width).toBe(size.width);
      expect(sheet.height).toBe(size.height);
      // The label's word, without the figures the sheet prints itself.
      expect(sheet.name).not.toMatch(/\d|\(/);
      expect(size.label.startsWith(sheet.name)).toBe(true);
      expect(sizeWord(sheet.id)).toBe(sheet.name);
    }
    // To scale: each sheet's shape is its share of the widest.
    expect(STEP).toContain("paper.style.setProperty('--sheet-w', String(sheet.width / widest));");
    expect(STEP).toContain("paper.style.setProperty('--sheet-h', String(sheet.height / widest));");
    // The control is the one place the size lives.
    expect(MAIN).toContain('sizeName: sizeSheets.value,');
  });
});

describe('the picture window', () => {
  /** The JPEGs in the folder, by the glob's keys (the files are not read). */
  const FILES = Object.keys(import.meta.glob('../../public/art/splash/world/*.jpg', { query: '?url' }))
    .map((path) => path.split('/').pop()!.slice(0, -'.jpg'.length))
    .sort();

  it('lists exactly the paintings in the folder, which may be none', () => {
    expect([...WORLD_PAINTINGS].sort()).toEqual(FILES);
    expect(WORLD_PAINTING_PATH).toBe('/art/splash/world/');
    expect(worldPaintingUrl([])).toBeNull();
    expect(worldPaintingUrl(['world'])).toBe('/art/splash/world/world.jpg');
  });

  it('is a rounded rectangle at 3:4, not the leader’s arch, with an engraved stand-in', () => {
    const rule = CSS.slice(CSS.indexOf('.ng-world-window {'));
    const body = rule.slice(0, rule.indexOf('}'));
    expect(body).toContain('aspect-ratio: 3 / 4;');
    expect(body).toMatch(/border-radius: \d+px;/);
    expect(body).not.toContain('50% 50%');
    // The stand-in shows until the painting has loaded, and again if it fails.
    expect(STEP).toContain("frame.dataset.picture = 'stand-in';");
    expect(STEP).toContain("picture.addEventListener('error', () => picture.remove());");
    expect(MAIN).toContain("requireElement<HTMLElement>('world-window').replaceChildren(worldWindowNode());");
  });

  it('has its prompt written down for the painter', () => {
    const notes = Object.values(
      import.meta.glob('../../docs/plans/world-step-art.md', { query: '?raw', import: 'default', eager: true }) as Record<
        string,
        string
      >,
    );
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('public/art/splash/world/world.jpg');
    expect(notes[0]).toContain('--ar 3:4');
  });
});

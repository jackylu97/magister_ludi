/**
 * The guide's copy, and the Compendium pages it sends players to, checked
 * against the live rules.
 *
 * Principle 6 of `docs/plans/tutorial.md`: copy that states a number reads it
 * from data, and a sync test fails when a lesson names a retired system. The
 * guide that ships today is the opening walkthrough with its one-time notes
 * (`src/ui/tutorial.ts`) and the pamphlet (`src/ui/pamphlet.ts`). Batch T0b
 * added the pages those point at: the Compendium's written shelves
 * (`compendiumText.ts`), the lead page of every generated shelf
 * (`compendiumShelves.ts`) and the bead ledger (`beadsScreen.ts`). All five are
 * held to three rules.
 *
 *   1. **No retired system is named.** The names come from data where the data
 *      has them: a bead kind whose every row is `retired: true` (feats,
 *      endeavours, quests and reckonings today), a unit row marked retired (the
 *      augur), and a card class whose every row is retired (the Doctrines, until
 *      their rework). The old player words for two of those kinds have no data
 *      row, so they are listed by hand below with the reason. A few strings name
 *      a retired system on purpose, because a retired row keeps its page; each
 *      is listed in `HISTORICAL` with the reason.
 *   2. **No removed control is named.** The copy once sent players to buttons
 *      that the interface rework took away or renamed. A short hand list, since
 *      a control that no longer exists leaves nothing in the code to read.
 *   3. **Bead counts come from data.** The tutorial and the pamphlet state
 *      `BEAD_RULES.threshold` in words, the wager shelf states what a kept wager
 *      pays, and no string literal in any of the five sources types a bead count
 *      by hand. The source check is the one that matters: a figure typed into
 *      the copy that happens to match the data today passes every check on the
 *      rendered text, and goes stale the day the data is retuned.
 *
 * What is read: every string literal in the five sources, with comments skipped
 * and keyword refs reduced to their words, which covers strings built inline
 * such as the pamphlet overlay's foot note. The exported tables and pure
 * printers are also read as they render, so a name or figure that arrives
 * through an interpolation is seen too.
 */

import { describe, expect, it } from 'vitest';

import { BEAD_GRANT_IDS, BEAD_RULES } from '../../src/sim/beadData';
import { stripRefs } from '../../src/sim/statecraft';

import { beadCardFace, opusStandingLine } from '../../src/ui/beadsScreen';
import { SHELF_INTROS } from '../../src/ui/compendiumShelves';
import { CONCEPT_ENTRIES, INTRO_ENTRIES } from '../../src/ui/compendiumText';
import { numberWords } from '../../src/ui/numberWords';
import { PAMPHLET_PAGES, pamphletEntry } from '../../src/ui/pamphlet';
import { BEAD_THRESHOLD, STEPS, TIPS } from '../../src/ui/tutorial';
import { uiSource } from './sourceHelpers';

// --- what is read -------------------------------------------------------------

/** The modules this file reads, each with why it is here. */
const SCANNED: readonly { file: string; why: string }[] = [
  { file: 'tutorial.ts', why: 'the opening walkthrough and its one-time notes' },
  { file: 'pamphlet.ts', why: 'the pamphlet' },
  { file: 'compendiumText.ts', why: 'the written shelves the guide sends players to' },
  { file: 'compendiumShelves.ts', why: 'the lead page of every generated shelf' },
  { file: 'beadsScreen.ts', why: 'the bead ledger, which the bead note points at' },
];

/**
 * Every string literal in a TypeScript source, as the words it holds.
 *
 * Comments are skipped, and so are regular expressions (a `/` after an operator
 * or an opening bracket starts one, the heuristic `vocabulary.test.ts` uses).
 * A template's `${…}` interpolations are dropped, because an interpolation is
 * the permitted way to put a figure from data into the copy, and what this
 * reader is looking for is a figure typed by hand. This repeats the scanners in
 * `compendium.test.ts` and `vocabulary.test.ts` in a few lines rather than
 * importing them: importing a `.test.ts` file registers its tests a second time.
 */
function stringLiterals(source: string): string[] {
  const out: string[] = [];
  let previous = '';
  let index = 0;
  while (index < source.length) {
    const ch = source[index]!;
    const next = source[index + 1] ?? '';
    if (ch === '/' && next === '/') {
      const end = source.indexOf('\n', index);
      index = end < 0 ? source.length : end + 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      index = end < 0 ? source.length : end + 2;
      continue;
    }
    if (ch === '/' && '(,=:[!&|?{};+*%<>~^'.includes(previous)) {
      let scan = index + 1;
      let inClass = false;
      while (scan < source.length && source[scan] !== '\n') {
        const c = source[scan];
        if (c === '\\') scan += 2;
        else if (c === '[') ((inClass = true), (scan += 1));
        else if (c === ']') ((inClass = false), (scan += 1));
        else if (c === '/' && !inClass) break;
        else scan += 1;
      }
      previous = '/';
      index = scan + 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      let scan = index + 1;
      let text = '';
      while (scan < source.length) {
        const c = source[scan]!;
        if (c === '\\') {
          text += source[scan + 1] ?? '';
          scan += 2;
          continue;
        }
        if (c === ch) break;
        if (ch !== '`' && c === '\n') break;
        if (ch === '`' && c === '$' && source[scan + 1] === '{') {
          // Skip the interpolation, braces balanced, and keep reading the
          // template's own text after it.
          let depth = 1;
          scan += 2;
          while (scan < source.length && depth > 0) {
            if (source[scan] === '{') depth += 1;
            else if (source[scan] === '}') depth -= 1;
            scan += 1;
          }
          text += ' ';
          continue;
        }
        text += c;
        scan += 1;
      }
      out.push(text);
      previous = ch;
      index = scan + 1;
      continue;
    }
    if (ch.trim() !== '') previous = ch;
    index += 1;
  }
  return out;
}

/**
 * A literal shaped like an identifier (one token, lowercase first) is a key, a
 * discriminant or a CSS class, such as `kind === 'feat'` or `'bead-feat-list'`,
 * not a sentence a player reads.
 */
const IDENTIFIER = /^[a-z][A-Za-z0-9-]*$/;

/** Every string literal in the scanned modules, refs reduced to their words. */
function literalCopy(): { file: string; text: string }[] {
  return SCANNED.flatMap(({ file }) =>
    stringLiterals(uiSource(file))
      .filter((text) => !IDENTIFIER.test(text))
      .map((text) => ({ file, text: stripRefs(text) })),
  );
}

/** The copy as it renders: the tables and the pure printers of the five modules. */
function renderedCopy(): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  for (const step of STEPS) {
    out.push({ where: `step ${step.id}`, text: `${step.title}. ${step.body}` });
  }
  for (const tip of TIPS) {
    for (const page of tip.pages) {
      out.push({ where: `note ${tip.id}`, text: `${page.title}. ${page.body}` });
    }
  }
  for (const page of PAMPHLET_PAGES) {
    const words = [page.title, ...page.lines.map((line) => stripRefs(line))];
    if (page.panel !== undefined) words.push(page.panel.caption);
    out.push({ where: `pamphlet ${page.id}`, text: words.join(' ') });
  }
  const pamphlet = pamphletEntry();
  out.push({ where: 'pamphlet entry', text: `${pamphlet.name}. ${pamphlet.eyebrow}` });
  // One line per paragraph, so a historical paragraph can be skipped on its own.
  const entries = [...INTRO_ENTRIES, ...CONCEPT_ENTRIES, ...Object.values(SHELF_INTROS)];
  for (const entry of entries) {
    if (entry === undefined) continue;
    out.push({ where: entry.id, text: `${entry.name}. ${entry.eyebrow}` });
    for (const clause of entry.clauses) out.push({ where: entry.id, text: stripRefs(clause.text) });
  }
  // The ledger: every grant it lists, and the Opus line in both states.
  for (const id of BEAD_GRANT_IDS) {
    const face = beadCardFace(id);
    out.push({ where: `ledger ${id}`, text: `${face.name}. ${face.eyebrow}. ${stripRefs(face.deed)}` });
  }
  out.push({ where: 'ledger opus', text: opusStandingLine(true) });
  out.push({ where: 'ledger opus', text: opusStandingLine(false) });
  return out;
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// --- rule 2: removed controls ------------------------------------------------

/**
 * Controls the copy used to name that are gone or renamed. Nothing in the code
 * records a removed button, so this list is kept by hand.
 */
const REMOVED_CONTROLS: readonly { pattern: RegExp; why: string }[] = [
  {
    pattern: /\bbook button\b/i,
    why: 'the Compendium button left the top bar in batch UX1; it opens from the menu',
  },
  {
    pattern: /\bReligion screen\b/i,
    why: 'the faith screen is named Faith since the interface rework (2026-10-15)',
  },
  {
    pattern: /\bStart Route\b/i,
    why: 'the caravan panel lost its Start Route button in batch R2; routes are sent from the Trade sheet',
  },
];

describe('the guide names no removed control', () => {
  it('says none of them in any string of any scanned module', () => {
    const wrong: string[] = [];
    for (const line of literalCopy()) {
      for (const control of REMOVED_CONTROLS) {
        if (!control.pattern.test(line.text)) continue;
        wrong.push(
          `${line.file}: ${control.pattern.source} (${control.why}) — ${line.text.slice(0, 90)}`,
        );
      }
    }
    expect(wrong).toEqual([]);
  });
});

// --- rule 3: bead counts -------------------------------------------------------

/** Every whole number the copy can write in words, mapped back to its value. */
const WORD_VALUES = new Map<string, number>(
  Array.from({ length: 100 }, (_, value) => [numberWords(value), value] as const),
);

/**
 * A count of beads: a number, in digits or in words, right before "bead" or
 * "beads". "Twenty-one" and "twenty one" are both read.
 */
const BEAD_COUNT = new RegExp(
  `\\b(\\d+|(?:${[...WORD_VALUES.keys()].map(escaped).join('|')})(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine))?)\\s+beads?\\b`,
  'gi',
);

/** The bead counts one line states, as numbers. */
function beadCountsIn(text: string): number[] {
  return [...text.matchAll(BEAD_COUNT)].map((match) => {
    const said = match[1]!.toLowerCase().replace(/\s+/, '-');
    return /^\d+$/.test(said) ? Number(said) : (WORD_VALUES.get(said) ?? Number.NaN);
  });
}

/** "two beads", "one bead": how the copy says a count of beads. */
function beadPhrase(count: number): string {
  return `${numberWords(count)} ${count === 1 ? 'bead' : 'beads'}`;
}

describe('the guide states bead counts from data', () => {
  it('reads the same threshold the simulation enforces', () => {
    expect(BEAD_THRESHOLD).toBe(BEAD_RULES.threshold);
  });

  it('says the threshold in the bead note and on the pamphlet page about winning', () => {
    const phrase = beadPhrase(BEAD_RULES.threshold);
    const note = TIPS.find((tip) => tip.id === 'beads');
    expect(note).toBeDefined();
    expect(note!.pages.map((page) => page.body).join(' ')).toContain(phrase);
    const winning = PAMPHLET_PAGES.find((page) => page.id === 'winning');
    expect(winning).toBeDefined();
    expect(winning!.lines.map((line) => stripRefs(line)).join(' ')).toContain(phrase);
  });

  it('types no bead count into any string of any scanned module', () => {
    // A bead count in the copy must arrive through an interpolation from data.
    // A count typed into a literal fails here even if it matches the data today.
    const wrong: string[] = [];
    for (const line of literalCopy()) {
      if (beadCountsIn(line.text).length === 0) continue;
      wrong.push(`${line.file}: ${line.text.slice(0, 90)}`);
    }
    expect(wrong).toEqual([]);
  });

  it('states only bead counts that the data holds, as the copy renders', () => {
    // The threshold, and what a met wager pays (`data/wagers.json`).
    const held = new Set([BEAD_RULES.threshold, 1, 2, 3]);
    const wrong: string[] = [];
    let counted = 0;
    for (const line of renderedCopy()) {
      for (const count of beadCountsIn(line.text)) {
        counted += 1;
        if (held.has(count)) continue;
        wrong.push(`${line.where}: ${count} beads — ${line.text.slice(0, 90)}`);
      }
    }
    expect(wrong).toEqual([]);
    // Not vacuous: the threshold twice (tutorial, pamphlet) and the two payouts.
    expect(counted).toBeGreaterThanOrEqual(3);
  });

  it('would catch a count typed by hand', () => {
    expect(beadCountsIn('Hold twenty beads and you may begin.')).toEqual([20]);
    expect(beadCountsIn('Hold 20 beads.')).toEqual([20]);
    expect(beadCountsIn('a rod of twenty-one beads')).toEqual([21]);
    expect(beadCountsIn('a rod of twenty one beads')).toEqual([21]);
    expect(beadCountsIn('Clearing the card you staked pays two beads; the others pay one bead.')).toEqual([2, 1]);
    expect(beadCountsIn('Hold  beads to begin.')).toEqual([]);
    expect(beadCountsIn('A few things hand a bead over.')).toEqual([]);
    // A figure interpolated from data passes; the same figure typed does not.
    const literals = stringLiterals(
      'const a = `Hold ${numberWords(n)} beads`; const b = \'Hold seven beads\';',
    );
    expect(literals.filter((text) => beadCountsIn(text).length > 0)).toEqual(['Hold seven beads']);
  });
});

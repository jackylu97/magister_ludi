/**
 * **The wager words** (`src/ui/wagerWords.ts`): a reply for every wager the
 * simulation has at every strength, Hermes's lines for every moment, and what
 * counts toward each wager. The lines are the approved design's (2026-11-27,
 * `~/code/webciv-review/victory-mock/victory-final.html`, "The lines").
 */

import { describe, expect, it } from 'vitest';

import { WAGER_METRICS, type WagerMark, wagerMetricIsCounted } from '../../src/sim/wagerMilestoneData';
import {
  HERMES_WORDS,
  WAGER_COUNTS_WORDS,
  WAGER_PAGE_WORDS,
  WAGER_REPLY_WORDS,
  WAGER_WHEN_WORDS,
  ageOnePassedLine,
  hermesAnswerMoment,
  hermesLine,
  wagerReply,
} from '../../src/ui/wagerWords';
import { uiSource } from './sourceHelpers';

/** Every line the pages can print. */
function everyLine(): string[] {
  return [
    ...Object.values(WAGER_REPLY_WORDS).flat(),
    ...Object.values(HERMES_WORDS).flat(),
    ...Object.values(WAGER_COUNTS_WORDS),
    ...Object.values(WAGER_WHEN_WORDS),
    ...Object.values(WAGER_PAGE_WORDS),
  ];
}

describe('the replies', () => {
  it('has a row for every wager the simulation deals, and no other', () => {
    expect(Object.keys(WAGER_REPLY_WORDS).sort()).toEqual([...WAGER_METRICS].sort());
    expect(WAGER_METRICS).toHaveLength(13);
  });

  it('has a line for one, two and three beads on every row, each its own', () => {
    for (const metric of WAGER_METRICS) {
      const row = WAGER_REPLY_WORDS[metric];
      expect(row, metric).toHaveLength(3);
      for (const mark of [0, 1, 2] as WagerMark[]) {
        expect(wagerReply(metric, mark).trim().length, `${metric} ${mark}`).toBeGreaterThan(0);
      }
      expect(new Set(row).size, metric).toBe(3);
    }
  });
});

describe('Hermes', () => {
  it('has a line for every moment', () => {
    for (const [moment, row] of Object.entries(HERMES_WORDS)) {
      expect(row.length, moment).toBeGreaterThan(0);
    }
  });

  it('answers a claim by its strength', () => {
    expect(hermesAnswerMoment(0)).toBe('afterOne');
    expect(hermesAnswerMoment(1)).toBe('afterTwo');
    expect(hermesAnswerMoment(2)).toBe('afterThree');
  });

  it('chooses a line from the age and the seat alone, so a reload says the same', () => {
    for (const moment of Object.keys(HERMES_WORDS) as (keyof typeof HERMES_WORDS)[]) {
      for (let age = 1; age <= 4; age++) {
        for (let seat = 0; seat < 6; seat++) {
          const line = hermesLine(moment, age, seat);
          expect(HERMES_WORDS[moment]).toContain(line);
          expect(hermesLine(moment, age, seat)).toBe(line);
        }
      }
    }
    // Nothing on the pages draws from the game's dice.
    expect(uiSource('wagerWords.ts')).not.toContain('Math.random');
  });
});

describe('what counts', () => {
  it('says what counts toward every wager', () => {
    expect(Object.keys(WAGER_COUNTS_WORDS).sort()).toEqual([...WAGER_METRICS].sort());
    for (const metric of WAGER_METRICS) expect(WAGER_COUNTS_WORDS[metric].length, metric).toBeGreaterThan(0);
  });

  it('says a counted wager counts from the age’s first turn, and the rest are read every turn', () => {
    expect(WAGER_METRICS.filter(wagerMetricIsCounted).sort()).toEqual(['buildings', 'faithGold', 'purchases', 'scienceCulture']);
    expect(WAGER_WHEN_WORDS.counted).toContain('first turn of this age');
    expect(WAGER_WHEN_WORDS.now).toContain('every turn');
  });
});

describe('the voice', () => {
  it('writes no figure into a sentence, no dash and no identifier', () => {
    for (const line of everyLine()) {
      if (line.includes('{turn}')) continue;
      expect(line, line).not.toMatch(/\d/);
      expect(line, line).not.toContain('—');
      expect(line, line).not.toMatch(/\b[a-z]+[A-Z]\w*/);
    }
  });

  it('says how many first-age marks were passed in words', () => {
    expect(ageOnePassedLine(2)).toBe('You have passed two of three.');
    expect(ageOnePassedLine(3)).toBe('You have passed all three.');
    expect(ageOnePassedLine(0)).not.toMatch(/\d/);
  });

  it('notes in the docblock that these pages carry no Flavour label, with the ruling’s date', () => {
    const words = uiSource('wagerWords.ts');
    expect(words).toContain('No "Flavour" label');
    expect(words).toContain('2026-11-27');
    expect(uiSource('wagerOffer.ts')).toContain('exception to hard rule 7');
  });
});

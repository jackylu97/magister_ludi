import { describe, expect, it } from 'vitest';

import { CENSUS_STATS } from '../../src/sim/census';
import {
  CENSUS_ACCOUNT_WORDS,
  CENSUS_MEASURED_IN,
  type CensusAccountKey,
  type CensusAccountRow,
  censusAccountKey,
  censusAccounts,
  censusHeadLine,
  censusPlaces,
} from '../../src/ui/censusWords';
import { uiSource } from './sourceHelpers';

/**
 * **The Census words** (`src/ui/censusWords.ts`): the seventeen lines the user
 * approved on 2026-11-27, and the one for a census of noughts. Each line is
 * chosen only from facts: the row's place, a tie, the gap to the first figure,
 * whether the row is the reader's, and whether the reader has explored the
 * capital. One test for each line's condition.
 */

/** A row; the reader's own when `you` is set. Capitals are named after the people. */
function row(people: string, figure: number, over: Partial<CensusAccountRow> = {}): CensusAccountRow {
  return { people, leader: `${people} Leader`, figure, capital: `${people}polis`, seen: true, you: false, ...over };
}

/** The keys of a ranking, in order. */
function keys(rows: CensusAccountRow[]): CensusAccountKey[] {
  return rows.map((_, index) => censusAccountKey(rows, index));
}

describe('a rival’s line', () => {
  it('first, seen and heard of', () => {
    const rows = [row('Malians', 100), row('Joseon', 50, { you: true })];
    expect(censusAccountKey(rows, 0)).toBe('rivalFirstSeen');
    rows[0]!.seen = false;
    expect(censusAccountKey(rows, 0)).toBe('rivalFirstHeard');
    expect(censusAccounts(rows, 'culture')[0]).toBe(
      'Of all the peoples I have visited, the Malians are the greatest in culture. I have not been to Malianspolis, and I write what their neighbours told me.',
    );
  });

  it('second, seen and heard of, with the gap to the first figure', () => {
    const rows = [row('Malians', 100), row('Qin', 85), row('Joseon', 10, { you: true })];
    expect(censusAccountKey(rows, 1)).toBe('rivalSecondSeen');
    expect(censusAccounts(rows, 'gold')[1]).toBe('After them I set the Qin, who follow close behind. I saw Qinpolis, and I believe it.');
    rows[1]!.seen = false;
    rows[1]!.figure = 50;
    expect(censusAccountKey(rows, 1)).toBe('rivalSecondHeard');
    expect(censusAccounts(rows, 'gold')[1]).toBe(
      'After them I set the Qin, who follow at some distance. So the traders say. I have not seen Qinpolis.',
    );
    rows[1]!.figure = 20;
    expect(censusAccounts(rows, 'gold')[1]).toContain('who follow far behind.');
  });

  it('between the second and the last, seen and heard of', () => {
    const rows = [row('Malians', 100), row('Qin', 80), row('Inca', 60), row('Joseon', 10, { you: true })];
    expect(censusAccountKey(rows, 2)).toBe('rivalBetweenSeen');
    expect(censusAccounts(rows, 'food')[2]).toBe(
      'Then come the Inca of Incapolis. They are neither the first nor the last, and they know it.',
    );
    rows[2]!.seen = false;
    expect(censusAccountKey(rows, 2)).toBe('rivalBetweenHeard');
    expect(censusAccounts(rows, 'food')[2]).toBe('Then come the Inca of Incapolis. Of them I know only what others told me.');
  });

  it('last, seen and heard of', () => {
    const rows = [row('Joseon', 100, { you: true }), row('Qin', 80), row('Persians', 10)];
    expect(censusAccountKey(rows, 2)).toBe('rivalLastSeen');
    rows[2]!.seen = false;
    expect(censusAccountKey(rows, 2)).toBe('rivalLastHeard');
    expect(censusAccounts(rows, 'faith')[2]).toBe(
      'Last, as I am told, are the Persians. No traveller I met had gone to Persianspolis to make sure.',
    );
  });

  it('level with the row above', () => {
    const rows = [row('Malians', 100), row('Qin', 100), row('Joseon', 10, { you: true })];
    expect(censusAccountKey(rows, 1)).toBe('rivalLevel');
    expect(censusAccounts(rows, 'science')[1]).toBe(
      'The Qin stand level with the Malians. I counted twice and could not part them.',
    );
  });

  it('is always heard of when the empire holds no town', () => {
    const rows = [row('Malians', 100, { capital: null, seen: true }), row('Qin', 80, { capital: null }), row('Inca', 60, { capital: null }), row('Joseon', 1, { you: true })];
    expect(keys(rows).slice(0, 3)).toEqual(['rivalFirstHeard', 'rivalSecondHeard', 'rivalBetweenHeard']);
    const lines = censusAccounts(rows, 'cities');
    expect(lines[0]).toContain('I have not been to any town of theirs');
    expect(lines[2]).toBe('Then come the Inca. Of them I know only what others told me.');
  });
});

describe('the reader’s own line', () => {
  it('first and well ahead, or with no one below', () => {
    const rows = [row('Joseon', 100, { you: true }), row('Qin', 70)];
    expect(censusAccountKey(rows, 0)).toBe('youFirstAhead');
    expect(censusAccounts(rows, 'culture')[0]).toBe(
      'No people stands above the Joseon in culture. I do not write this to please Joseon Leader, whose guest I was. I write it because I went and looked.',
    );
    expect(censusAccountKey([row('Joseon', 5, { you: true })], 0)).toBe('youFirstAhead');
  });

  it('first, with the next close behind', () => {
    const rows = [row('Joseon', 100, { you: true }), row('Qin', 80)];
    expect(censusAccountKey(rows, 0)).toBe('youFirstClose');
    expect(censusAccounts(rows, 'culture')[0]).toBe(
      'The Joseon stand first in culture, but the Qin are close behind. Joseon Leader asked me how close. I told the truth.',
    );
  });

  it('first, level with the next', () => {
    const rows = [row('Joseon', 100, { you: true }), row('Qin', 100), row('Inca', 3)];
    expect(keys(rows)).toEqual(['youFirstLevel', 'rivalLevel', 'rivalLastSeen']);
    expect(censusAccounts(rows, 'armyStrength')[0]).toBe(
      'The Joseon, whose guest I was, stand first in arms beside the Qin. Joseon Leader does not like to share the place.',
    );
  });

  it('close behind, at some distance and far behind, named against the first', () => {
    const rows = [row('Malians', 100), row('Qin', 95), row('Joseon', 85, { you: true }), row('Inca', 1)];
    expect(censusAccountKey(rows, 2)).toBe('youClose');
    expect(censusAccounts(rows, 'drafts')[2]).toBe(
      'Then the Joseon, whose guest I was. They follow close behind, and Joseon Leader asked me twice how the Malians do it.',
    );
    rows[2]!.figure = 40;
    expect(censusAccountKey(rows, 2)).toBe('youDistance');
    rows[2]!.figure = 39;
    expect(censusAccountKey(rows, 2)).toBe('youFar');
    expect(censusAccounts(rows, 'drafts')[2]).toBe(
      'Then the Joseon, whose guest I was. They follow far behind, and Joseon Leader did not hide it from me.',
    );
  });

  it('last: the sting for a player who trails', () => {
    const rows = [row('Malians', 100), row('Joseon', 90, { you: true })];
    expect(censusAccountKey(rows, 1)).toBe('youLast');
    expect(censusAccounts(rows, 'wondersHeld')[1]).toBe(
      'Last are the Joseon, whose guest I was. Joseon Leader asked me not to write it. I have written it.',
    );
  });

  it('level with the row above', () => {
    const rows = [row('Malians', 100), row('Qin', 60), row('Joseon', 60, { you: true }), row('Inca', 1)];
    expect(censusAccountKey(rows, 2)).toBe('youLevel');
    expect(censusAccounts(rows, 'citizens')[2]).toBe(
      'The Joseon, whose guest I was, stand level with the Qin. Joseon Leader would like it otherwise.',
    );
  });
});

describe('the census as a whole', () => {
  it('says there is nothing yet to count when every figure is zero', () => {
    const rows = [row('Malians', 0), row('Joseon', 0, { you: true }), row('Qin', 0)];
    expect(keys(rows)).toEqual(['nothingYet', 'nothingYet', 'nothingYet']);
    expect(censusAccounts(rows, 'landHeld')[1]).toBe('Of the Joseon there is nothing yet to count.');
  });

  it('gives tied rows the same place, and the census’s order still prints them', () => {
    expect(censusPlaces([9, 7, 7, 7, 2])).toEqual([1, 2, 2, 2, 5]);
    expect(censusPlaces([0, 0])).toEqual([1, 1]);
    expect(censusPlaces([5, -2])).toEqual([1, 2]);
  });

  it('names who took it in the line under the title', () => {
    expect(censusHeadLine('Hipparchus')).toBe(
      'The inquiries of Hipparchus, set down so that what the peoples have done may not fade with time.',
    );
  });

  it('reads a treasury below zero as far behind, never as ahead', () => {
    const rows = [row('Malians', 12), row('Qin', -4), row('Joseon', -9, { you: true })];
    expect(censusAccounts(rows, 'gold')[1]).toContain('who follow far behind');
    expect(censusAccountKey(rows, 2)).toBe('youLast');
  });
});

describe('the words', () => {
  it('has the seventeen approved lines for a row, the head, and the one for noughts, every one used', () => {
    const all = Object.keys(CENSUS_ACCOUNT_WORDS);
    expect(all).toHaveLength(19);
    // Each key but the head is reachable by some ranking in the tests above.
    const reachable: CensusAccountKey[] = [
      'nothingYet',
      'rivalFirstSeen',
      'rivalFirstHeard',
      'rivalSecondSeen',
      'rivalSecondHeard',
      'rivalBetweenSeen',
      'rivalBetweenHeard',
      'rivalLastSeen',
      'rivalLastHeard',
      'rivalLevel',
      'youFirstAhead',
      'youFirstClose',
      'youFirstLevel',
      'youClose',
      'youDistance',
      'youFar',
      'youLast',
      'youLevel',
    ];
    expect([...reachable, 'head'].sort()).toEqual([...all].sort());
  });

  it('fills every mark in every line, and puts no number in a sentence', () => {
    const rows = [row('Malians', 100), row('Qin', 80), row('Inca', 60), row('Joseon', 50, { you: true }), row('Persians', 10)];
    for (const stat of CENSUS_STATS) {
      for (const line of [...censusAccounts(rows, stat), censusHeadLine('Hipparchus')]) {
        expect(line, stat).not.toMatch(/[{}]/);
        expect(line, stat).not.toMatch(/\d/);
        expect(line, stat).not.toMatch(/—/);
      }
    }
    for (const template of Object.values(CENSUS_ACCOUNT_WORDS)) expect(/\d/.test(template)).toBe(false);
  });

  it('says what each kind of census measured, after "the greatest"', () => {
    for (const stat of CENSUS_STATS) {
      expect(CENSUS_MEASURED_IN[stat], stat).toMatch(/^in [a-z ]+$/);
    }
  });

  it('names the three kinds of 2026-11-27 plainly', () => {
    const rows = [row('Malians', 100), row('Joseon', 50, { you: true })];
    expect(censusAccounts(rows, 'cardYields')[0]).toContain('the greatest in yields from their cards.');
    expect(censusAccounts(rows, 'landHeld')[0]).toContain('the greatest in land.');
    expect(censusAccounts(rows, 'wondersHeld')[0]).toContain('the greatest in wonders.');
  });

  it('carries no Flavour label, and the file says why (the user, 2026-11-27)', () => {
    for (const template of Object.values(CENSUS_ACCOUNT_WORDS)) expect(template.toLowerCase()).not.toContain('flavour');
    const source = uiSource('censusWords.ts');
    expect(source).toContain('No "Flavour" label on this screen');
    expect(source).toContain('2026-11-27');
  });
});

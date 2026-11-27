/**
 * **The Census words**: the historian's line for each people on the census
 * scroll (`censusSheet.ts`), and the line under the scroll's title.
 *
 * The user asked for the census to read like Herodotus writing about the
 * peoples of the world (`docs/flags.md`, "The Ledger and the Census; roads'
 * pressure; the mission field (2026-11-27)"), and approved the seventeen lines
 * below on the final design ("Ledger and Census, final design: the user's
 * comments (2026-11-27)"). The design page is
 * `~/code/webciv-review/ledger-census/ledger-census-final.html`, section "The
 * Census words".
 *
 * No "Flavour" label on this screen
 * ---------------------------------
 * Hard rule 7 puts flavour in labelled places only. This screen is an
 * exception, by the user's word on 2026-11-27: *"i like the flavour text.
 * "Flavour" isn't needed, just write the flavour without marking it."* So
 * these lines print with no label. The rule's other halves still hold: plain
 * words, no identifiers, and no numbers in a sentence (the figure stands
 * beside the line, never in it).
 *
 * Only real facts choose a line
 * -----------------------------
 * A line is chosen from facts the game holds, and from nothing else:
 * - the row's place in the census, and whether it shares that place (a tie);
 * - how near the row is to the first figure (`CENSUS_GAP_SHARES`);
 * - whether the row is the reader's own empire;
 * - whether the reader has explored the hex of that empire's capital ("seen").
 * So a reload of the same game prints the same words. If every figure is
 * zero, there is nothing to rank, and every row says so.
 *
 * The pure half is all here, so each line's condition has a test
 * (`test/ui/censusWords.test.ts`).
 */

import type { CensusStat } from '../sim/census';

/**
 * Every line, as a template. `{name}` marks a fact the filler puts in:
 * - `{people}` the row's people ("Malians"), `{leader}` its leader;
 * - `{capital}` its capital, and `{ofCapital}` the same with "of" in front
 *   (empty when the empire holds no town);
 * - `{figure}` what was measured, as "in culture";
 * - `{gap}` how far behind the first figure the row is (`CENSUS_GAP_WORDS`);
 * - `{first}` the people in first place, `{next}` the people one place below,
 *   `{other}` the people one place above;
 * - `{taker}` the name that took the census.
 *
 * The keys that start `rival` are another empire's row; the keys that start
 * `you` are the reader's own.
 */
export const CENSUS_ACCOUNT_WORDS = {
  /** Under the title, on every census. */
  head: 'The inquiries of {taker}, set down so that what the peoples have done may not fade with time.',
  /** Every row, when every figure is zero. */
  nothingYet: 'Of the {people} there is nothing yet to count.',
  rivalFirstSeen:
    'Of all the peoples I have visited, the {people} are the greatest {figure}. I was at {capital} and saw it for myself.',
  rivalFirstHeard:
    'Of all the peoples I have visited, the {people} are the greatest {figure}. I have not been to {capital}, and I write what their neighbours told me.',
  rivalSecondSeen: 'After them I set the {people}, who follow {gap}. I saw {capital}, and I believe it.',
  rivalSecondHeard: 'After them I set the {people}, who follow {gap}. So the traders say. I have not seen {capital}.',
  rivalBetweenSeen: 'Then come the {people}{ofCapital}. They are neither the first nor the last, and they know it.',
  rivalBetweenHeard: 'Then come the {people}{ofCapital}. Of them I know only what others told me.',
  rivalLastSeen: 'Last are the {people}. They say it was not always so, and that it will not always be so.',
  rivalLastHeard: 'Last, as I am told, are the {people}. No traveller I met had gone to {capital} to make sure.',
  rivalLevel: 'The {people} stand level with the {other}. I counted twice and could not part them.',
  youFirstAhead:
    'No people stands above the {people} {figure}. I do not write this to please {leader}, whose guest I was. I write it because I went and looked.',
  youFirstClose:
    'The {people} stand first {figure}, but the {next} are close behind. {leader} asked me how close. I told the truth.',
  youFirstLevel:
    'The {people}, whose guest I was, stand first {figure} beside the {next}. {leader} does not like to share the place.',
  youClose:
    'Then the {people}, whose guest I was. They follow close behind, and {leader} asked me twice how the {first} do it.',
  youDistance:
    'Then the {people}, whose guest I was. They follow at some distance. {leader} heard the count and said nothing.',
  youFar: 'Then the {people}, whose guest I was. They follow far behind, and {leader} did not hide it from me.',
  youLast: 'Last are the {people}, whose guest I was. {leader} asked me not to write it. I have written it.',
  youLevel: 'The {people}, whose guest I was, stand level with the {other}. {leader} would like it otherwise.',
} as const;

/** Which line a row takes. Every key of the table except the head. */
export type CensusAccountKey = Exclude<keyof typeof CENSUS_ACCOUNT_WORDS, 'head'>;

/** How far behind the first figure a row is, in words. */
export const CENSUS_GAP_WORDS = {
  close: 'close behind',
  distance: 'at some distance',
  far: 'far behind',
} as const;

type CensusGap = keyof typeof CENSUS_GAP_WORDS;

/**
 * Where each gap word starts, as a share of the first figure: close behind is
 * four fifths of it or more, at some distance two fifths or more, and far
 * behind is the rest (the design page's rule).
 */
export const CENSUS_GAP_SHARES = { close: 0.8, distance: 0.4 } as const;

/**
 * What was measured, as the words after "the greatest": "the greatest in
 * culture". One row for each kind of census.
 */
export const CENSUS_MEASURED_IN: Readonly<Record<CensusStat, string>> = {
  technologies: 'in learning',
  science: 'in science',
  culture: 'in culture',
  food: 'in food',
  production: 'in labour',
  gold: 'in gold',
  faith: 'in faith',
  drafts: 'in statecraft',
  followers: 'in the number of their faithful',
  cities: 'in towns',
  citizens: 'in citizens',
  armyStrength: 'in arms',
  cardYields: 'in yields from their cards',
  landHeld: 'in land',
  wondersHeld: 'in wonders',
};

/** The word for a capital that is not there: an empire that holds no town. */
const NO_CAPITAL = 'any town of theirs';

/** One row of a census, as the words need it. Plain data, in the census's order. */
export interface CensusAccountRow {
  /** The people, as a sentence puts it after "the". */
  people: string;
  leader: string;
  figure: number;
  /** The capital's name, or `null` when the empire holds no town. */
  capital: string | null;
  /** True when the reader has explored the hex of this capital. */
  seen: boolean;
  /** True for the reader's own empire. */
  you: boolean;
}

/**
 * The place each row is printed with, from one. Rows with the same figure
 * share the place of the first of them ("a tie"); the census's own order still
 * decides which is printed first.
 */
export function censusPlaces(figures: readonly number[]): number[] {
  const places: number[] = [];
  figures.forEach((value, index) => {
    const above = index > 0 ? figures[index - 1] : undefined;
    places.push(above !== undefined && above === value ? places[index - 1]! : index + 1);
  });
  return places;
}

/** A row's figure as a share of the first figure. One for a row level with it. */
function shareOfFirst(rows: readonly CensusAccountRow[], index: number): number {
  const first = rows[0]?.figure ?? 0;
  const own = rows[index]?.figure ?? 0;
  if (own === first) return 1;
  return first > 0 ? own / first : 0;
}

function gapOf(share: number): CensusGap {
  if (share >= CENSUS_GAP_SHARES.close) return 'close';
  if (share >= CENSUS_GAP_SHARES.distance) return 'distance';
  return 'far';
}

/**
 * **Which line a row takes.** The rules, in the order they are asked:
 * - every figure is zero: there is nothing yet to count;
 * - the row is level with the row above: the "level" line;
 * - the reader's own row: first (level with the next, the next close behind,
 *   or well ahead), then last, then close, at some distance or far behind;
 * - a rival's row: first, then last, then second, then between; each in a
 *   "seen" and a "heard of" form, by whether the reader has explored its
 *   capital. A rival with no town is always "heard of".
 */
export function censusAccountKey(rows: readonly CensusAccountRow[], index: number): CensusAccountKey {
  const row = rows[index]!;
  if (rows.every((each) => each.figure === 0)) return 'nothingYet';
  const above = index > 0 ? rows[index - 1] : undefined;
  const below = rows[index + 1];
  const last = index === rows.length - 1;
  if (above !== undefined && above.figure === row.figure) return row.you ? 'youLevel' : 'rivalLevel';
  if (row.you) {
    if (index === 0) {
      if (below !== undefined && below.figure === row.figure) return 'youFirstLevel';
      if (below !== undefined && shareOfFirst(rows, index + 1) >= CENSUS_GAP_SHARES.close) return 'youFirstClose';
      return 'youFirstAhead';
    }
    if (last) return 'youLast';
    const gap = gapOf(shareOfFirst(rows, index));
    return gap === 'close' ? 'youClose' : gap === 'distance' ? 'youDistance' : 'youFar';
  }
  const seen = row.seen && row.capital !== null;
  if (index === 0) return seen ? 'rivalFirstSeen' : 'rivalFirstHeard';
  if (last) return seen ? 'rivalLastSeen' : 'rivalLastHeard';
  if (index === 1) return seen ? 'rivalSecondSeen' : 'rivalSecondHeard';
  return seen ? 'rivalBetweenSeen' : 'rivalBetweenHeard';
}

/**
 * Puts the facts into a template. Every `{name}` the template carries must be
 * in `facts`; the test sweep holds each line to that.
 */
export function fillCensusWords(template: string, facts: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => facts[name] ?? whole);
}

/** The historian's line for every row, in the census's order. */
export function censusAccounts(rows: readonly CensusAccountRow[], stat: CensusStat): string[] {
  return rows.map((row, index) => {
    const key = censusAccountKey(rows, index);
    const above = index > 0 ? rows[index - 1] : undefined;
    return fillCensusWords(CENSUS_ACCOUNT_WORDS[key], {
      people: row.people,
      leader: row.leader,
      capital: row.capital ?? NO_CAPITAL,
      ofCapital: row.capital === null ? '' : ` of ${row.capital}`,
      figure: CENSUS_MEASURED_IN[stat],
      gap: CENSUS_GAP_WORDS[gapOf(shareOfFirst(rows, index))],
      first: rows[0]?.people ?? '',
      next: rows[index + 1]?.people ?? '',
      other: above?.people ?? '',
    });
  });
}

/** The line under the title: who took the census. */
export function censusHeadLine(taker: string): string {
  return fillCensusWords(CENSUS_ACCOUNT_WORDS.head, { taker });
}

import { describe, expect, it } from 'vitest';

import {
  CENSUS_FOOT,
  CENSUS_STAT_WORDS,
  censusPage,
  censusRankMark,
} from '../../src/ui/censusSheet';
import { CENSUS_STATS } from '../../src/sim/census';
import type { CensusRecord, GameState } from '../../src/sim/state';
import { triumphDef } from '../../src/sim/triumphData';
import { RULES } from '../../src/sim/rulesData';
import { braceBody, uiSource } from './sourceHelpers';

/**
 * **The census's two surfaces**: the scroll and the Abacus's memory of it
 * (`docs/wager.md` §10/§11; the scroll is the design the user approved on
 * 2026-11-27, `docs/flags.md`, "Ledger and Census, final design").
 *
 * Pure builders and `?raw` source reading, no DOM. Everything that can be
 * quietly wrong is a fold: the order of the rows, a tie's shared place, the
 * historian's line on each row, which row is lifted, whether the Triumph is
 * drawn and which picture shows. The lines themselves are pinned one by one in
 * `censusWords.test.ts`.
 */

/**
 * A census of four seats on one figure. Seat 1's capital stands on a hex seat
 * 0 has explored; seat 2's on one it has not; seat 3 holds no town.
 */
function board(leaderId: number | null): { state: GameState; record: CensusRecord } {
  const record: CensusRecord = {
    turn: 42,
    stat: 'science',
    rows: [
      { playerId: 1, figure: 41 },
      { playerId: 0, figure: 33 },
      { playerId: 2, figure: 23 },
      { playerId: 3, figure: 0 },
    ],
    leaderId,
    taker: 'Hipparchus',
  };
  const tiles = [0, 1, 2, 3].map((col) => ({ col, row: 0 }));
  const state = {
    players: [
      { id: 0, name: 'Ada', color: '#aa0000' },
      { id: 1, name: 'Bors', color: '#00aa00', secondary: '#ffffff' },
      { id: 2, name: 'Cleo', color: '#0000aa' },
      { id: 3, name: 'Dag', color: '#aaaa00' },
    ],
    cities: [
      { id: 10, ownerId: 1, name: 'Borsby', col: 1, row: 0 },
      { id: 11, ownerId: 2, name: 'Cleoton', col: 2, row: 0 },
      { id: 12, ownerId: 0, name: 'Adahome', col: 0, row: 0 },
    ],
    map: { width: 4, height: 1, wrapX: false, tiles },
    // Seat 0 has explored its own hex and Bors's, and not Cleo's.
    visibility: [[1, 1, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 0]],
    census: { nextTurn: 60, taken: [{ ...record, turn: 20 }, record] },
  } as unknown as GameState;
  return { state, record };
}

// --- 1. the page ------------------------------------------------------------

describe('the census page', () => {
  it('reads the record, in the order the clerks wrote it', () => {
    const { state, record } = board(1);
    const page = censusPage(state, 0, record)!;
    expect(page.turn).toBe(42);
    expect(page.stat).toBe('science');
    expect(page.rows.map((row) => row.name)).toEqual(['Bors', 'Ada', 'Cleo', 'Dag']);
    expect(page.rows.map((row) => row.rank)).toEqual(['i', 'ii', 'iii', 'iv']);
    expect(page.rows.map((row) => row.count)).toEqual(['41', '33', '23', '0']);
  });

  it('counts the book: the second census is Book II', () => {
    const { state, record } = board(1);
    expect(censusPage(state, 0, record)!.book).toBe('II');
    expect(censusPage(state, 0, state.census.taken[0]!)!.book).toBe('I');
  });

  it('heads the scroll with who took it, and labels nothing as flavour', () => {
    const { state, record } = board(1);
    const page = censusPage(state, 0, record)!;
    expect(page.headLine).toBe(
      'The inquiries of Hipparchus, set down so that what the peoples have done may not fade with time.',
    );
    // The Abacus band's own line is kept for it.
    expect(page.takerLine).toBe('Hipparchus has taken the census of the world’s');
    expect(page.statWord).toBe('science');
    expect(page.statRate).toBe(' a turn');
    // The user, 2026-11-27: the flavour is written without the label.
    for (const line of [page.headLine, page.takerLine, ...page.rows.map((row) => row.account)]) {
      expect(line.toLowerCase()).not.toContain('flavour');
    }
  });

  it('writes the historian’s line for each row from the reader’s map', () => {
    const { state, record } = board(1);
    const lines = censusPage(state, 0, record)!.rows.map((row) => row.account);
    // Bors's capital is on a hex the reader has explored: seen.
    expect(lines[0]).toBe(
      'Of all the peoples I have visited, the Bors are the greatest in science. I was at Borsby and saw it for myself.',
    );
    // The reader's own row, at a little over four fifths of the first figure.
    expect(lines[1]).toContain('whose guest I was. They follow close behind');
    // Cleo's capital is on a hex the reader has not explored: heard of.
    expect(lines[2]).toBe('Then come the Cleo of Cleoton. Of them I know only what others told me.');
    // Dag holds no town, and is last.
    expect(lines[3]).toBe('Last, as I am told, are the Dag. No traveller I met had gone to any town of theirs to make sure.');
  });

  it('shares a place between tied rows', () => {
    const { state, record } = board(1);
    record.rows = [
      { playerId: 1, figure: 30 },
      { playerId: 0, figure: 30 },
      { playerId: 2, figure: 9 },
    ];
    const page = censusPage(state, 0, record)!;
    expect(page.rows.map((row) => row.rank)).toEqual(['i', 'i', 'iii']);
    expect(page.rows[1]!.account).toBe('The Ada, whose guest I was, stand level with the Bors. Ada would like it otherwise.');
  });

  it('lifts the local seat’s row and nobody else’s', () => {
    const { state, record } = board(1);
    expect(censusPage(state, 0, record)!.rows.filter((row) => row.you).map((row) => row.name)).toEqual(['Ada']);
    expect(censusPage(state, 2, record)!.rows.filter((row) => row.you).map((row) => row.name)).toEqual(['Cleo']);
  });

  it('wears each seat’s two banner inks', () => {
    const { state, record } = board(1);
    const page = censusPage(state, 0, record)!;
    expect(page.rows[0]!.color).toBe('#00aa00');
    expect(page.rows[0]!.secondary).toBe('#ffffff');
  });

  it('scales every bar to the leading figure, and never backwards', () => {
    const { state, record } = board(1);
    const page = censusPage(state, 0, record)!;
    expect(page.rows.map((row) => Math.round(row.fraction * 100))).toEqual([100, 80, 56, 0]);
    record.rows = [
      { playerId: 0, figure: 4 },
      { playerId: 1, figure: -9 },
    ];
    const red = censusPage(state, 0, record)!;
    expect(red.rows[1]!.fraction).toBe(0);
  });

  it('draws no bar at all on a page of noughts, and says there is nothing to count', () => {
    const { state, record } = board(null);
    record.rows = record.rows.map((row) => ({ ...row, figure: 0 }));
    const page = censusPage(state, 0, record)!;
    expect(page.rows.every((row) => row.fraction === 0)).toBe(true);
    expect(page.rows.every((row) => !row.leader)).toBe(true);
    expect(page.rows.every((row) => row.account.endsWith('there is nothing yet to count.'))).toBe(true);
  });

  it('shows the picture for its kind of census', () => {
    const { state, record } = board(1);
    expect(censusPage(state, 0, record)!.picture.url).toBe('/art/splash/wonders/houseOfWisdom.jpg');
  });

  it('skips a census measured on a figure this build no longer knows', () => {
    const { state, record } = board(1);
    record.stat = 'somethingRetired';
    expect(censusPage(state, 0, record)).toBeNull();
  });
});

// --- 2. the Triumph, inside the scroll --------------------------------------

describe('the Triumph inside the scroll', () => {
  it('is drawn on the leader’s own page and on nobody else’s', () => {
    const { state, record } = board(0);
    // The leader's record, as the phase writes it: earned on the census's turn,
    // in world age III.
    (state.players[0] as unknown as { triumphs: unknown[] }).triumphs = [
      { id: 'censusLeader', turn: record.turn, worldAge: 3 },
    ];
    const mine = censusPage(state, 0, record)!;
    expect(mine.triumph).not.toBeNull();
    // The renown the record paid: five for each age of the world.
    expect(mine.triumph!.pays).toBe(RULES.census.renown * 3);
    expect(mine.triumph!.name).toBe(triumphDef('censusLeader').name);
    expect(mine.triumph!.text).toBe(triumphDef('censusLeader').text);
    expect(censusPage(state, 1, record)!.triumph).toBeNull();
    expect(censusPage(state, 0, board(null).record)!.triumph).toBeNull();
  });

  it('prints no renown that was not paid: no record for the census’s turn, no block', () => {
    const { state, record } = board(0);
    expect(censusPage(state, 0, record)!.triumph).toBeNull();
    (state.players[0] as unknown as { triumphs: unknown[] }).triumphs = [
      { id: 'censusLeader', turn: record.turn - 1, worldAge: 2 },
    ];
    expect(censusPage(state, 0, record)!.triumph).toBeNull();
  });

  it('marks the leader’s row', () => {
    const { state, record } = board(1);
    const page = censusPage(state, 0, record)!;
    expect(page.rows.filter((row) => row.leader).map((row) => row.name)).toEqual(['Bors']);
  });

  it('raises no second sheet, and the suppression is a marker on the row', () => {
    const controls = uiSource('controls.ts');
    const body = braceBody(controls, 'function reportTriumphs(');
    expect(body).toContain('announce(');
    expect(body).toContain('triumphDef(triumph.id).quiet === true');
    expect(controls).not.toContain("'censusLeader'");
    expect(uiSource('censusSheet.ts')).not.toContain("'censusLeader'");
  });
});

// --- 3. the words -----------------------------------------------------------

describe('the words', () => {
  it('names every figure the world can measure', () => {
    for (const stat of CENSUS_STATS) {
      const words = CENSUS_STAT_WORDS[stat];
      expect(words, stat).toBeDefined();
      expect(words.word.length, stat).toBeGreaterThan(0);
      expect(/\d/.test(words.word), stat).toBe(false);
      expect(words.word, stat).toBe(words.word.toLowerCase());
    }
  });

  it('heads the three kinds of 2026-11-27 with plain words, and only the cards as a rate', () => {
    expect(CENSUS_STAT_WORDS.cardYields).toEqual({ word: 'yields from cards', glyph: '', rate: true });
    expect(CENSUS_STAT_WORDS.landHeld).toEqual({ word: 'land', glyph: '', rate: false });
    expect(CENSUS_STAT_WORDS.wondersHeld).toEqual({ word: 'wonders', glyph: '', rate: false });
    const { state, record } = board(1);
    record.stat = 'cardYields';
    const page = censusPage(state, 0, record)!;
    expect(`${page.statWord}${page.statRate}`).toBe('yields from cards a turn');
  });

  it('counts the ranks in Roman numerals', () => {
    expect([1, 2, 3, 4, 5, 8, 9, 10, 14, 40, 49].map(censusRankMark)).toEqual([
      'i',
      'ii',
      'iii',
      'iv',
      'v',
      'viii',
      'ix',
      'x',
      'xiv',
      'xl',
      'xlix',
    ]);
  });

  it('says at its foot that the clerks count again, in words and with no figure', () => {
    expect(CENSUS_FOOT).not.toContain('Abacus');
    expect(CENSUS_FOOT).toContain('again');
    expect(CENSUS_FOOT).not.toMatch(/\d/);
  });
});

// --- 4. the scroll, the blocker and the band --------------------------------

describe('the scroll', () => {
  it('is a pop-up on the shell, not a full-screen sheet', () => {
    const sheet = uiSource('censusSheet.ts');
    expect(sheet).toContain('createModalShell(');
    const html = uiSource('index.html');
    const overlay = html.slice(html.indexOf('id="census-overlay"'), html.indexOf('</div>', html.indexOf('id="census-overlay"')));
    expect(overlay).toContain('class="census-overlay"');
    expect(overlay).not.toContain('statecraft-overlay');
    expect(overlay).toContain('id="census-close"');
    expect(uiSource('main.ts')).toContain('gameDisposers.push(() => censusSheet?.dispose());');
  });

  it('sends the dismissal down one path and one path only', () => {
    // "Close the book" is the shell's own close button, so it, Escape, Enter
    // and a press on the board all reach the shell's `onClose`.
    const sheet = uiSource('censusSheet.ts');
    const create = braceBody(sheet, 'export function createCensusSheet(');
    expect(create).toContain('closeButton,');
    expect(create).toContain("if (event.key !== 'Enter') return false;");
    expect(create).toContain('onClose: () => {\n      endUnroll();\n      options.dismiss();');
    expect(create.match(/options\.dismiss\(/g)).toHaveLength(1);
    expect(uiSource('main.ts')).toContain("type: 'dismissCensus'");
  });

  it('puts the close button back on dispose, so the next game finds it', () => {
    const create = braceBody(uiSource('censusSheet.ts'), 'export function createCensusSheet(');
    expect(create).toContain('overlay.append(closeButton);');
    expect(create).toContain('frame.scroll.remove();');
  });

  it('unrolls once on an opening, not on a repaint, and not with reduced motion', () => {
    const create = braceBody(uiSource('censusSheet.ts'), 'export function createCensusSheet(');
    expect(create).toContain('unrollNext = true;');
    expect(braceBody(create, 'function render(')).toContain('if (stillMotion()) return;');
    const css = uiSource('censusSheet.css');
    expect(css).toContain('@keyframes census-unroll');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.census-scroll\.is-unrolling \.census-wrap/);
    // Kin to the wonder's ribbon, not its motion: none of the plate's keyframes.
    expect(css).not.toContain('plate-ribbon-draw');
    expect(css).not.toContain('plate-painting-rise');
  });

  it('is decorated from the game’s own marks, in the manner of the ribbon', () => {
    const sheet = uiSource('censusSheet.ts');
    for (const mark of ["orderFaceMarkUri('star')", "orderFaceMarkUri('sun')", "orderFaceMarkUri('moon')", "orderFaceMarkUri('flourish')"]) {
      expect(sheet).toContain(mark);
    }
    expect(sheet).toContain("'census-band plate-ribbon-edge'");
    const css = uiSource('censusSheet.css');
    for (const rule of ['.census-rod-marks', '.census-finial.is-sun', '.census-finial.is-moon', '.census-edge::before', '.census-corner']) {
      expect(css, rule).toContain(`${rule} {`);
    }
  });

  it('carries no age-progression line', () => {
    const sheet = uiSource('censusSheet.ts');
    expect(sheet).not.toContain('eraWord');
    expect(sheet).not.toContain('Æra');
  });

  it('has a style for every class it draws', () => {
    const css = uiSource('censusSheet.css');
    for (const rule of [
      '.census-overlay',
      '.census-scroll',
      '.census-rod',
      '.census-wrap',
      '.census-paper',
      '.census-head',
      '.census-book',
      '.census-title',
      '.census-by',
      '.census-rows',
      '.census-row',
      '.census-row.is-you',
      '.census-rank',
      '.census-people',
      '.census-account',
      '.census-figure',
      '.census-track',
      '.census-triumph',
      '.census-end',
      '.census-foot',
      '.census-close-book',
    ]) {
      expect(css, rule).toContain(`${rule} {`);
    }
  });
});

describe('the blocker', () => {
  it('is the sixth and reads the simulation’s own rule', () => {
    const blockers = uiSource('turnBlockers.ts');
    expect(blockers).toContain("{ kind: 'census' }");
    expect(blockers).toContain('censusBlocker(state, playerId)');
    expect(blockers.indexOf('censusBlocker(state, playerId)')).toBeGreaterThan(
      blockers.indexOf('wagerBlocker(state, playerId)'),
    );
    expect(uiSource('endTurnList.ts')).toContain("census: 'Read the census'");
    expect(uiSource('main.ts')).toContain('END_TURN_LABELS[blocker.kind]');
  });
});

describe('the Abacus page', () => {
  it('no longer keeps the last census, so the scroll does not send the reader there (2026-11-27)', () => {
    // The redesigned Abacus page shows the abacus, the wagers and the Great
    // Work. The census band is not part of it, so the scroll's foot says that
    // another census follows instead.
    expect(uiSource('abacusScreen.ts')).not.toContain('census');
    expect(uiSource('main.ts')).not.toContain('lastCensus(game.state)');
  });
});

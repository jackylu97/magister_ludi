import { describe, expect, it } from 'vitest';

import { CHRONICLE_MEASURES, type ChronicleRow } from '../../src/sim/chronicle';
import type { GameState } from '../../src/sim/state';
import {
  CHRONICLE_TABS,
  CHRONICLE_WORDS,
  chronicleChartSvg,
  chronicleFigureText,
  chronicleMarks,
  chronicleOffered,
  chronicleScale,
  chronicleSeries,
  chronicleTurnStep,
} from '../../src/ui/chronicleScreen';
import { braceBody, uiSource } from './sourceHelpers';

/**
 * **The Chronicle** (`src/ui/chronicleScreen.ts`): the end-of-game chart the
 * user approved on 2026-11-27. The series, the scale and the chart's markup
 * are pure, so this suite reads them without a DOM; the wiring is read off
 * the source.
 */

/** A row: each seat's figures, all zero but the score, food and gold given. */
function entry(playerId: number, score: number, gold = 0): { playerId: number; figures: number[] } {
  const figures = CHRONICLE_MEASURES.map(() => 0);
  figures[CHRONICLE_MEASURES.indexOf('score')] = score;
  figures[CHRONICLE_MEASURES.indexOf('gold')] = gold;
  return { playerId, figures };
}

/** Three seats over four turns; seat 2 falls after the second turn. */
function board(): GameState {
  const chronicle: ChronicleRow[] = [
    { turn: 10, seats: [entry(0, 10), entry(1, 20), entry(2, 5)] },
    { turn: 11, seats: [entry(0, 30), entry(1, 25), entry(2, 6, -4)] },
    { turn: 12, seats: [entry(0, 60), entry(1, 40)] },
    { turn: 13, seats: [entry(0, 500), entry(1, 45)] },
  ];
  return {
    players: [
      { id: 0, name: 'Ada', color: '#aa0000', beads: [{ turn: 12 }] },
      { id: 1, name: 'Bors', color: '#00aa00', secondary: '#ffffff', beads: [{ turn: 11 }] },
      { id: 2, name: 'Cleo', color: 'url(javascript:alert(1))', beads: [] },
      { id: 3, name: 'The wild', color: '#000000', barbarian: true, beads: [] },
    ],
    chronicle,
    census: { nextTurn: 30, taken: [{ turn: 11 }, { turn: 2 }] },
    wonders: [{ building: 'pyramids', cityId: 1, playerId: 0, turn: 13 }],
    winnerId: null,
  } as unknown as GameState;
}

describe('the series', () => {
  it('has a line for each leader with a row, in seat order, and a gap after one falls', () => {
    const series = chronicleSeries(board(), 0, 'score');
    expect(series.turns).toEqual([10, 11, 12, 13]);
    expect(series.seats.map((seat) => seat.name)).toEqual(['Ada', 'Bors', 'Cleo']);
    expect(series.values).toEqual([
      [10, 30, 60, 500],
      [20, 25, 40, 45],
      [5, 6, null, null],
    ]);
    expect(series.seats.filter((seat) => seat.you).map((seat) => seat.name)).toEqual(['Ada']);
  });

  it('reads the measure the tab names', () => {
    expect(chronicleSeries(board(), 0, 'gold').values[2]).toEqual([0, -4, null, null]);
  });

  it('is empty for a game with no rows yet', () => {
    const state = board();
    delete state.chronicle;
    const series = chronicleSeries(state, 0, 'score');
    expect(series.turns).toEqual([]);
    expect(series.seats).toEqual([]);
  });
});

describe('the marks', () => {
  it('reads each census, wonder and bead from the registers that carry a turn', () => {
    const marks = chronicleMarks(board());
    expect(marks.census).toEqual([11, 2]);
    expect(marks.wonders).toEqual([{ playerId: 0, turn: 13 }]);
    expect(marks.beads).toEqual([
      { playerId: 0, turn: 12 },
      { playerId: 1, turn: 11 },
    ]);
  });
});

describe('the scale', () => {
  it('fits the leader, or the rest', () => {
    const values = chronicleSeries(board(), 0, 'score').values;
    const leader = chronicleScale(values, false);
    expect(leader.low).toBe(0);
    expect(leader.top).toBeGreaterThanOrEqual(500);
    expect(leader.ticks[0]).toBe(0);
    expect(leader.ticks[leader.ticks.length - 1]).toBe(leader.top);
    const rest = chronicleScale(values, true);
    expect(rest.top).toBeLessThan(100);
    expect(rest.top).toBeGreaterThanOrEqual(45);
  });

  it('takes zero inside the range when a figure goes below it', () => {
    const scale = chronicleScale(chronicleSeries(board(), 0, 'gold').values, false);
    expect(scale.low).toBeLessThan(0);
    expect(scale.ticks).toContain(0);
  });

  it('labels the turns about eight times across', () => {
    expect(chronicleTurnStep(7)).toBe(1);
    expect(chronicleTurnStep(115)).toBe(25);
    expect(chronicleTurnStep(300)).toBe(50);
  });
});

describe('the chart’s markup', () => {
  function svg(over: Partial<Parameters<typeof chronicleChartSvg>[0]> = {}): string {
    const state = board();
    const series = chronicleSeries(state, 0, 'score');
    return chronicleChartSvg({
      series,
      marks: chronicleMarks(state),
      scale: chronicleScale(series.values, false),
      at: 3,
      pick: null,
      markSeat: 0,
      width: 800,
      height: 400,
      k: 1,
      ...over,
    });
  }

  it('draws one line a leader, in the banner ink, under a dark stroke', () => {
    const markup = svg();
    expect(markup.startsWith('<svg')).toBe(true);
    expect(markup).toContain('aria-label="Score over the turns, one line a leader"');
    expect(markup.match(/class="chronicle-line"/g)).toHaveLength(3);
    expect(markup.match(/class="chronicle-line-under"/g)).toHaveLength(3);
    expect(markup).toContain('stroke="#aa0000"');
    expect(markup).toContain('stroke="#00aa00"');
  });

  it('never puts an ink that is not a colour into the markup', () => {
    const markup = svg();
    expect(markup).not.toContain('javascript');
    expect(markup).toContain('stroke="#56505a"');
  });

  it('marks each census on the axis, and only the turns it has rows for', () => {
    expect(svg().match(/class="chronicle-census"/g)).toHaveLength(1);
  });

  it('marks one leader’s wonders and beads on its own line', () => {
    const mine = svg({ markSeat: 0 });
    expect(mine.match(/class="chronicle-wonder"/g)).toHaveLength(1);
    expect(mine.match(/class="chronicle-bead"/g)).toHaveLength(1);
    const theirs = svg({ markSeat: 1, pick: 1 });
    expect(theirs).not.toContain('chronicle-wonder');
    expect(theirs.match(/class="chronicle-bead"/g)).toHaveLength(1);
  });

  it('draws the pressed leader last and strong, and the others faint', () => {
    const markup = svg({ pick: 1 });
    const lines = [...markup.matchAll(/class="chronicle-line" data-seat="(\d+)"[^>]*stroke-opacity="([\d.]+)"/g)];
    expect(lines.map((line) => line[1])).toEqual(['0', '2', '1']);
    expect(lines.map((line) => line[2])).toEqual(['0.3', '0.3', '1']);
  });

  it('puts the cursor on its turn, with a dot on each line that has a figure there', () => {
    expect(svg().match(/class="chronicle-cursor"/g)).toHaveLength(1);
    // Turn 13: Cleo has fallen, so two dots.
    expect(svg({ at: 3 }).match(/class="chronicle-dot"/g)).toHaveLength(2);
    expect(svg({ at: 0 }).match(/class="chronicle-dot"/g)).toHaveLength(3);
  });

  it('shows a caret for a line above the top when scaled to the rest', () => {
    const state = board();
    const series = chronicleSeries(state, 0, 'score');
    const markup = chronicleChartSvg({
      series,
      marks: chronicleMarks(state),
      scale: chronicleScale(series.values, true),
      at: 3,
      pick: null,
      markSeat: null,
      width: 800,
      height: 400,
      k: 1,
    });
    expect(markup.match(/class="chronicle-over"/g)).toHaveLength(1);
  });

  it('grows the figures and the marks on a large window', () => {
    expect(svg({ k: 1.3 })).toContain(`font-size="${(11.5 * 1.3).toFixed(1)}"`);
    expect(svg()).toContain('font-size="11.5"');
  });

  it('writes whole figures, grouped', () => {
    expect(chronicleFigureText(18560)).toBe('18,560');
    expect(chronicleFigureText(-4)).toBe('−4');
  });
});

describe('the screen', () => {
  it('is offered once the game has ended', () => {
    const state = board();
    expect(chronicleOffered(state)).toBe(false);
    state.winnerId = 1;
    expect(chronicleOffered(state)).toBe(true);
  });

  it('has the approved design’s ten tabs and words', () => {
    expect(CHRONICLE_TABS.map((tab) => tab.label)).toEqual([
      'Score',
      'Towns',
      'Beads',
      'Wonders',
      'Science',
      'Culture',
      'Gold',
      'Production',
      'Faith',
      'Food',
    ]);
    for (const tab of CHRONICLE_TABS) expect(CHRONICLE_MEASURES).toContain(tab.measure);
    expect(CHRONICLE_WORDS.legend).toBe('▲ a census · ◆ a wonder · ● a bead');
    for (const text of Object.values(CHRONICLE_WORDS).flat(2)) expect(String(text)).not.toContain('—');
  });

  it('is a full-screen sheet on the shell, registered and disposed', () => {
    expect(uiSource('chronicleScreen.ts')).toContain('createModalShell(');
    const html = uiSource('index.html');
    expect(html).toMatch(/id="chronicle-overlay"\s*\n\s*class="statecraft-overlay"/);
    expect(html).toContain('id="chronicle-close"');
    expect(html).toContain('id="chronicle-body"');
    const main = uiSource('main.ts');
    expect(main).toContain('gameDisposers.push(() => chronicle?.dispose());');
    expect(main).toContain("screens.register(held('chronicleChart', 'screen', () => chronicle));");
    expect(main).toContain("onOpen: () => screens.opening('chronicleChart'),");
  });

  it('is reached from the Standings and from the menu, and only once the game has ended', () => {
    const victory = uiSource('victoryScreen.ts');
    expect(braceBody(victory, 'function drawHead(')).toContain('chronicleDoor.hidden = !chronicleOffered(options.getState());');
    expect(victory).toContain("chronicleDoor.textContent = 'The Chronicle';");
    expect(uiSource('main.ts')).toContain('openChronicle: () => chronicle?.open(),');
    expect(uiSource('index.html')).toMatch(/<div class="row" id="menu-chronicle-row" hidden>/);
    expect(uiSource('main.ts')).toContain('menuChronicleRow.hidden = !(chronicle?.offered ?? false);');
    expect(uiSource('chronicleScreen.css')).toContain('#menu-chronicle-row[hidden] {');
    expect(uiSource('victoryScreen.css')).toContain('#victory-overlay .st-door[hidden] {');
  });

  it('grows the chips and the text on a large window', () => {
    const css = uiSource('chronicleScreen.css');
    expect(css).toMatch(/@media \(min-width: 1600px\) \{\s*#chronicle-overlay \.chronicle-sheet \{\s*--chron-k: 1\.15;/);
    expect(css).toContain('width: calc(38px * var(--chron-k));');
  });
});

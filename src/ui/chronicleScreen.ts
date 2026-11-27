/**
 * **The Chronicle**: the game's figures turn by turn, as one chart with a line
 * for each leader. Offered once a game has ended: from the Standings (the
 * victory and defeat screen) and from the game menu.
 *
 * The user asked for the old Ledger's graphs to move to a view at the end of a
 * game (`docs/flags.md`, "The Ledger and the Census; roads' pressure; the
 * mission field (2026-11-27)"), and approved this design: "this looks great",
 * with "chips too small in the large version, text could be bigger throughout
 * too" (`docs/flags.md`, "The Ledger and the Census: the user's comments on
 * the mock-ups (2026-11-27)"). So at 1600 px wide or more the chips and the
 * text are about 30% larger (`chronicleScreen.css`). The design page is
 * `~/code/webciv-review/ledger-census/ledger-census-final.html`, section "The
 * chronicle".
 *
 * What it shows
 * -------------
 * - Tabs for ten measures: the score, towns, beads, wonders and the six
 *   yields a turn. The figures are the rows the simulation keeps
 *   (`GameState.chronicle`, `src/sim/chronicle.ts`); nothing here reads a
 *   turn that has gone.
 * - One chart, inline SVG with no chart library: a line for each leader in
 *   the banner colour, a cursor on one turn, and marks: a triangle on the turn
 *   axis for each census, and a diamond for each wonder and a dot for each
 *   bead on one leader's line (the pressed leader, or the reader's own).
 * - "Scale to the leader" or "Scale to the rest": the second fits the chart to
 *   the second-highest line, so a runaway leader does not flatten the others.
 * - At the side: the turn under the cursor, and a chip for each leader in
 *   order of that turn's figure. A press on a chip brings that leader's line
 *   forward and puts its marks on it.
 * - Two doors: the Standings, and back to the title.
 *
 * A game older than the field has no rows before the turn it was loaded; the
 * chart starts at the first row it has.
 *
 * The shell
 * ---------
 * A full-screen sheet on `modalShell.ts`: `hidden` is its only state, the ×
 * and Escape reach one `close`, and `dispose` unbinds and is registered in
 * `gameDisposers`. It wears `.statecraft-overlay` for the one cap rule.
 *
 * The pure half
 * -------------
 * The series, the marks, the scale and the chart's markup are pure functions
 * above the DOM, so the suite can test them without a DOM.
 */

import './chronicleScreen.css';

import { type ChronicleMeasure, chronicleFigure, chronicleRows } from '../sim/chronicle';
import { seatName, seatPeople } from '../sim/leaderData';
import { type GameState, realPlayers } from '../sim/state';
import { seatInks } from '../art/seatInks';
import { LARGE_WINDOW_MIN_WIDTH } from './councilLayout';
import { element } from './dom';
import { leaderPortraitFace, leaderPortraitUrl } from './leaderPortraits';
import { createModalShell } from './modalShell';

/** One tab: the measure, its name, and the note beside the chart's title. */
interface ChronicleTab {
  measure: ChronicleMeasure;
  label: string;
  note: string;
}

/** The tabs, in the approved design's order. Citizens are kept in the rows but have no tab. */
export const CHRONICLE_TABS: readonly ChronicleTab[] = [
  { measure: 'score', label: 'Score', note: 'the Standings’ own total' },
  { measure: 'towns', label: 'Towns', note: 'towns held' },
  { measure: 'beads', label: 'Beads', note: 'beads on the Abacus' },
  { measure: 'wonders', label: 'Wonders', note: 'wonders held' },
  { measure: 'science', label: 'Science', note: 'a turn' },
  { measure: 'culture', label: 'Culture', note: 'a turn' },
  { measure: 'gold', label: 'Gold', note: 'a turn' },
  { measure: 'production', label: 'Production', note: 'a turn' },
  { measure: 'faith', label: 'Faith', note: 'a turn' },
  { measure: 'food', label: 'Food', note: 'a turn' },
];

/** The screen's words. Plain, and no number inside a sentence. */
export const CHRONICLE_WORDS = {
  title: 'The Chronicle',
  byTurn: 'turn by turn',
  scaleLeader: 'Scale to the leader',
  scaleRest: 'Scale to the rest',
  turn: 'Turn',
  axis: 'turn',
  you: 'you',
  standings: 'The Standings',
  toTitle: 'Back to the title',
  empty: 'No turn has ended yet, so the chronicle has nothing to show.',
  keys: [
    ['← →', 'a turn'],
    ['Tab', 'a leader'],
    ['Esc', 'back'],
  ],
  legend: '▲ a census · ◆ a wonder · ● a bead',
} as const;

/** Has the game ended? The chronicle is offered only then. */
export function chronicleOffered(state: GameState): boolean {
  return state.winnerId !== null;
}

// --- the series -----------------------------------------------------------------

/** One leader on the chart. */
export interface ChronicleSeat {
  playerId: number;
  name: string;
  people: string;
  color: string;
  secondary: string;
  /** The leader's id, for the portrait, or `null` for a seat with no leader. */
  leader: string | null;
  you: boolean;
}

/** One measure over every kept turn. `values[seat][turn]` is `null` where the seat had no row. */
export interface ChronicleSeries {
  measure: ChronicleMeasure;
  turns: number[];
  seats: ChronicleSeat[];
  values: (number | null)[][];
}

/**
 * One measure for every leader who has a row on any kept turn, in seat order.
 * A leader out of the game has no row after the turn it fell, so its line
 * ends there.
 */
export function chronicleSeries(state: GameState, seat: number, measure: ChronicleMeasure): ChronicleSeries {
  const rows = chronicleRows(state);
  const seats: ChronicleSeat[] = [];
  const values: (number | null)[][] = [];
  for (const player of realPlayers(state)) {
    const line = rows.map((row) => {
      const entry = row.seats.find((each) => each.playerId === player.id);
      return entry === undefined ? null : chronicleFigure(entry, measure);
    });
    if (line.every((value) => value === null)) continue;
    const inks = seatInks(player);
    seats.push({
      playerId: player.id,
      name: seatName(state, player.id),
      people: seatPeople(state, player.id),
      color: inks.primary === '' ? '#56505a' : inks.primary,
      secondary: inks.secondary,
      leader: player.leader ?? null,
      you: player.id === seat,
    });
    values.push(line);
  }
  return { measure, turns: rows.map((row) => row.turn), seats, values };
}

/** The moments the chart marks, each with its turn. */
export interface ChronicleMarks {
  /** The turn of each census. */
  census: number[];
  /** Each wonder, by the empire that finished it. */
  wonders: { playerId: number; turn: number }[];
  /** Each bead, by the empire that earned it. */
  beads: { playerId: number; turn: number }[];
}

/** The marks, read from the registers that already carry a turn. */
export function chronicleMarks(state: GameState): ChronicleMarks {
  const beads: { playerId: number; turn: number }[] = [];
  for (const player of realPlayers(state)) {
    for (const bead of player.beads) beads.push({ playerId: player.id, turn: bead.turn });
  }
  return {
    census: (state.census?.taken ?? []).map((record) => record.turn),
    wonders: state.wonders.map((claim) => ({ playerId: claim.playerId, turn: claim.turn })),
    beads,
  };
}

// --- the scale ------------------------------------------------------------------

/** The chart's vertical range and the figures its rules stand at. */
export interface ChronicleScale {
  low: number;
  top: number;
  ticks: number[];
}

/** A round step at or above `raw`: 1, 2, 2.5 or 5 times a power of ten, and never under one. */
function niceStep(raw: number): number {
  if (!(raw > 1)) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const mantissa = raw / power;
  const nice = mantissa <= 1 ? 1 : mantissa <= 2 ? 2 : mantissa <= 2.5 ? 2.5 : mantissa <= 5 ? 5 : 10;
  return Math.max(1, nice * power);
}

/**
 * The scale for a series. "To the leader" fits the highest line; "to the
 * rest" (`pack`) fits the second highest with a little room, and a line above
 * the top is drawn at the top with a caret at its end. A measure that goes
 * below zero (gold, for an empire in debt) puts zero inside the range.
 */
export function chronicleScale(values: readonly (readonly (number | null)[])[], pack: boolean): ChronicleScale {
  const highs = values
    .map((line) => Math.max(...line.filter((value): value is number => value !== null)))
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => b - a);
  let lowest = 0;
  for (const line of values) for (const value of line) if (value !== null && value < lowest) lowest = value;
  const high = Math.max(0, pack && highs.length > 1 && highs[1]! > 0 ? highs[1]! * 1.15 : (highs[0] ?? 0));
  const step = niceStep((high - lowest) / 4);
  const top = Math.max(step, Math.ceil(high / step) * step);
  const low = Math.floor(lowest / step) * step;
  const ticks: number[] = [];
  for (let at = low; at <= top + step / 1000; at += step) ticks.push(Math.round(at * 1000) / 1000);
  return { low, top, ticks };
}

/** The turn labels' step: the smallest round step that keeps the axis to about eight labels. */
export function chronicleTurnStep(span: number): number {
  for (const step of [1, 2, 5, 10, 25, 50, 100, 200, 500]) if (span / step <= 8) return step;
  return 1000;
}

// --- the chart's markup ----------------------------------------------------------

/** Everything the chart needs, as plain data. */
export interface ChronicleChartInput {
  series: ChronicleSeries;
  marks: ChronicleMarks;
  scale: ChronicleScale;
  /** The index of the turn under the cursor. */
  at: number;
  /** The pressed leader, or `null`. The others are drawn faint. */
  pick: number | null;
  /** Whose wonders and beads are marked: the pressed leader, or the reader. */
  markSeat: number | null;
  width: number;
  height: number;
  /** 1, or about 1.3 on a large window: the marks, the lines and the figures grow by it. */
  k: number;
}

/** A whole figure, grouped: "18,560". */
export function chronicleFigureText(value: number): string {
  const sign = value < 0 ? '−' : '';
  return `${sign}${Math.abs(Math.round(value)).toLocaleString('en-US')}`;
}

/** A colour safe to put in an attribute: a hex ink, or a plain grey. */
function inkOf(color: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#56505a';
}

/** One decimal place is enough for a pixel. */
function px(value: number): string {
  return value.toFixed(1);
}

/**
 * **The chart, as an SVG string.** The DOM half sets it as the chart's inner
 * markup. Every value in it is a number this function made or an ink that
 * `inkOf` checked, so nothing from outside reaches the markup as text.
 */
export function chronicleChartSvg(input: ChronicleChartInput): string {
  const { series, marks, scale, at, pick, markSeat, width: W, height: H, k } = input;
  const F = 11.5 * k;
  const left = 54 * k;
  const right = 18;
  const top = 12;
  const bottom = 30 * k;
  const count = series.turns.length;
  const ceiling = scale.top + (scale.top - scale.low) * 0.04;
  const x = (index: number): number =>
    left + (W - left - right) * (count > 1 ? index / (count - 1) : 0.5);
  const y = (value: number): number => {
    const clamped = Math.max(scale.low, Math.min(value, ceiling));
    return top + (H - top - bottom) * (1 - (clamped - scale.low) / (scale.top - scale.low || 1));
  };
  const label = CHRONICLE_TABS.find((tab) => tab.measure === series.measure)?.label ?? '';
  const parts: string[] = [
    `<svg class="chronicle-svg" viewBox="0 0 ${px(W)} ${px(H)}" role="img" aria-label="${label} over the turns, one line a leader">`,
  ];

  // The rules and their figures.
  for (const tick of scale.ticks) {
    const ty = y(tick);
    parts.push(
      `<line class="chronicle-rule${tick === 0 ? ' is-zero' : ''}" x1="${px(left)}" x2="${px(W - right)}" y1="${px(ty)}" y2="${px(ty)}"/>`,
      `<text class="chronicle-axis" x="${px(left - 8)}" y="${px(ty + F / 3)}" text-anchor="end" font-size="${px(F)}">${chronicleFigureText(tick)}</text>`,
    );
  }

  // The turns along the foot.
  if (count > 0) {
    const step = chronicleTurnStep(series.turns[count - 1]! - series.turns[0]!);
    series.turns.forEach((turn, index) => {
      if (turn % step !== 0) return;
      parts.push(
        `<line class="chronicle-tick" x1="${px(x(index))}" x2="${px(x(index))}" y1="${px(H - bottom)}" y2="${px(H - bottom + 5)}"/>`,
        `<text class="chronicle-axis" x="${px(x(index))}" y="${px(H - bottom + 8 + F)}" text-anchor="middle" font-size="${px(F)}">${turn}</text>`,
      );
    });
    parts.push(
      `<text class="chronicle-axis" x="${px(W - right)}" y="${px(H - 3)}" text-anchor="end" font-size="${px(F)}">${CHRONICLE_WORDS.axis}</text>`,
    );
  }

  // Each census: a triangle on the turn axis.
  for (const turn of marks.census) {
    const index = series.turns.indexOf(turn);
    if (index < 0) continue;
    const base = H - bottom - 1;
    parts.push(
      `<path class="chronicle-census" d="M${px(x(index))} ${px(base - 7 * k)}l${px(4 * k)} ${px(7 * k)}h${px(-8 * k)}z"/>`,
    );
  }

  // The lines: the pressed leader last, so it is drawn on top.
  const order = series.seats.map((_, index) => index).sort((a, b) => {
    const pa = series.seats[a]!.playerId === pick ? 1 : 0;
    const pb = series.seats[b]!.playerId === pick ? 1 : 0;
    return pa - pb;
  });
  for (const index of order) {
    const seat = series.seats[index]!;
    const line = series.values[index]!;
    const faint = pick !== null && pick !== seat.playerId;
    const strong = pick === seat.playerId;
    let d = '';
    let pen = false;
    line.forEach((value, turn) => {
      if (value === null) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${px(x(turn))} ${px(y(value))}`;
      pen = true;
    });
    if (d === '') continue;
    const ink = inkOf(seat.color);
    parts.push(
      `<path class="chronicle-line-under" d="${d}" stroke-opacity="${faint ? 0.12 : 0.78}" stroke-width="${px((strong ? 6.5 : 4.5) * k)}"/>`,
      `<path class="chronicle-line" data-seat="${seat.playerId}" d="${d}" stroke="${ink}" stroke-opacity="${faint ? 0.3 : 1}" stroke-width="${px((strong ? 4 : 2.5) * k)}"/>`,
    );
    const end = line[line.length - 1];
    if (end !== null && end !== undefined && end > ceiling) {
      parts.push(
        `<path class="chronicle-over" d="M${px(W - right - 6)} ${px(top + 12)}l6 -11l6 11z" fill="${ink}"/>`,
      );
    }
  }

  // One leader's wonders and beads, on its own line.
  const marked = series.seats.findIndex((seat) => seat.playerId === markSeat);
  if (marked >= 0) {
    const line = series.values[marked]!;
    const pointAt = (turn: number): [number, number] | null => {
      const index = series.turns.indexOf(turn);
      const value = index < 0 ? null : line[index];
      if (value === null || value === undefined || value > ceiling) return null;
      return [x(index), y(value)];
    };
    const q = 6 * k;
    for (const wonder of marks.wonders) {
      if (wonder.playerId !== markSeat) continue;
      const point = pointAt(wonder.turn);
      if (point === null) continue;
      parts.push(
        `<path class="chronicle-wonder" d="M${px(point[0])} ${px(point[1] - q)}l${px(q * 0.85)} ${px(q)}l${px(-q * 0.85)} ${px(q)}l${px(-q * 0.85)} ${px(-q)}z"/>`,
      );
    }
    for (const bead of marks.beads) {
      if (bead.playerId !== markSeat) continue;
      const point = pointAt(bead.turn);
      if (point === null) continue;
      parts.push(`<circle class="chronicle-bead" cx="${px(point[0])}" cy="${px(point[1])}" r="${px(5.5 * k)}"/>`);
    }
  }

  // The cursor, and a dot on each line at its turn.
  if (count > 0) {
    const cx = x(at);
    parts.push(
      `<line class="chronicle-cursor" x1="${px(cx)}" x2="${px(cx)}" y1="${px(top)}" y2="${px(H - bottom)}"/>`,
    );
    series.seats.forEach((seat, index) => {
      const value = series.values[index]![at];
      if (value === null || value === undefined || value > ceiling) return;
      parts.push(
        `<circle class="chronicle-dot" cx="${px(cx)}" cy="${px(y(value))}" r="${px(4 * k)}" fill="${inkOf(seat.color)}"/>`,
      );
    });
  }
  parts.push('</svg>');
  return parts.join('');
}

// --- the screen -----------------------------------------------------------------

export interface ChronicleScreen {
  readonly isOpen: boolean;
  /** True once the game has ended: the menu shows its row only then. */
  readonly offered: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  refresh(): void;
  dispose(): void;
}

interface ChronicleScreenOptions {
  overlay: HTMLElement;
  body: HTMLElement;
  closeButton: HTMLElement;
  /** The other controls that open it, for the focus return (the menu's row). */
  doors?: () => readonly (HTMLElement | null | undefined)[];
  getState: () => GameState;
  getPlayerId: () => number;
  /** Opens the Standings. */
  openStandings: () => void;
  /** The landing screen's own journey. */
  toTitle: () => void;
  onOpen?: () => void;
}

/** True on a window of the type scale's large set. */
function largeWindow(): boolean {
  return typeof window !== 'undefined' && window.innerWidth >= LARGE_WINDOW_MIN_WIDTH;
}

export function createChronicleScreen(options: ChronicleScreenOptions): ChronicleScreen {
  const { overlay, body, closeButton } = options;
  const header = (closeButton.closest('header') ?? closeButton.parentElement) as HTMLElement | null;

  /** Which measure, which leader is pressed, which turn the cursor is on, and the scale. */
  let measure: ChronicleMeasure = 'score';
  let pick: number | null = null;
  let at = -1;
  let pack = false;
  /** The last series drawn, for the cursor's keys and the pointer. */
  let drawn: ChronicleSeries | null = null;

  // The tabs go into the fixed head once, beside the title, and come out on dispose.
  const tabs = element('div', 'chronicle-tabs');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Measure');
  const tabButtons = CHRONICLE_TABS.map((tab) => {
    const button = element('button', 'chronicle-tab', tab.label);
    button.type = 'button';
    button.dataset.measure = tab.measure;
    button.addEventListener('click', () => {
      measure = tab.measure;
      render();
    });
    tabs.append(button);
    return button;
  });
  if (header !== null) header.insertBefore(tabs, closeButton.closest('.chronicle-x') ?? closeButton);

  // The fixed parts of the body: the plate with the chart, the side, the foot.
  const plate = element('section', 'chronicle-plate');
  const plateHead = element('header', 'chronicle-plate-head');
  const plateTitle = element('h3', 'chronicle-plate-title');
  const plateNote = element('span', 'chronicle-plate-note');
  const scales = element('div', 'chronicle-scale');
  const scaleButtons = [CHRONICLE_WORDS.scaleLeader, CHRONICLE_WORDS.scaleRest].map((words, index) => {
    const button = element('button', 'chronicle-scale-button', words);
    button.type = 'button';
    button.addEventListener('click', () => {
      pack = index === 1;
      render();
    });
    scales.append(button);
    return button;
  });
  plateHead.append(plateTitle, plateNote, scales);
  const chart = element('div', 'chronicle-chart');
  chart.tabIndex = 0;
  chart.setAttribute('aria-label', 'The chart. The left and right arrows move the turn.');
  plate.append(plateHead, chart);

  const side = element('aside', 'chronicle-side');
  const turnBox = element('p', 'chronicle-turn');
  const chips = element('div', 'chronicle-chips');
  const doors = element('div', 'chronicle-doors');
  const standings = element('button', 'chronicle-door is-primary', CHRONICLE_WORDS.standings);
  standings.type = 'button';
  standings.addEventListener('click', () => {
    shell.close();
    options.openStandings();
  });
  const toTitle = element('button', 'chronicle-door', CHRONICLE_WORDS.toTitle);
  toTitle.type = 'button';
  toTitle.addEventListener('click', () => {
    shell.close();
    options.toTitle();
  });
  doors.append(standings, toTitle);
  side.append(turnBox, chips, doors);

  const field = element('div', 'chronicle-field');
  field.append(plate, side);
  const empty = element('p', 'chronicle-empty', CHRONICLE_WORDS.empty);

  const foot = element('footer', 'chronicle-foot');
  for (const [keys, words] of CHRONICLE_WORDS.keys) {
    const say = element('span', 'chronicle-say');
    say.append(element('kbd', undefined, keys), ` ${words}`);
    foot.append(say);
  }
  foot.append(element('span', 'chronicle-legend', CHRONICLE_WORDS.legend));

  /** The chart alone, at its measured size. Asked again by the pointer and the keys. */
  function drawChart(): void {
    const series = drawn;
    if (series === null) return;
    const state = options.getState();
    const width = Math.max(200, chart.clientWidth);
    const height = Math.max(160, chart.clientHeight);
    chart.innerHTML = chronicleChartSvg({
      series,
      marks: chronicleMarks(state),
      scale: chronicleScale(series.values, pack),
      at,
      pick,
      markSeat: pick ?? options.getPlayerId(),
      width,
      height,
      k: largeWindow() ? 1.3 : 1,
    });
    drawSide(series);
  }

  /** The turn under the cursor and the chips, in order of that turn's figure. */
  function drawSide(series: ChronicleSeries): void {
    turnBox.replaceChildren(
      element('small', undefined, CHRONICLE_WORDS.turn),
      String(series.turns[at] ?? ''),
    );
    const order = series.seats
      .map((seat, index) => ({ leader: seat, value: series.values[index]![at] ?? null }))
      .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
    chips.replaceChildren(
      ...order.map(({ leader: line, value }) => {
        const chip = element('button', 'chronicle-chip');
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(pick === line.playerId));
        chip.style.setProperty('--chip-ink', inkOf(line.color));
        chip.style.setProperty('--chip-ink-2', inkOf(line.secondary));
        const url = line.leader === null ? null : leaderPortraitUrl(line.leader);
        if (url !== null && line.leader !== null) {
          const face = leaderPortraitFace(line.leader);
          const portrait = element('img', 'chronicle-chip-face');
          portrait.alt = '';
          portrait.decoding = 'async';
          portrait.src = url;
          portrait.style.objectPosition = `${Math.round(face.x * 100)}% ${Math.round(face.y * 100)}%`;
          chip.append(portrait);
        } else {
          chip.append(element('span', 'chronicle-chip-face is-plain'));
        }
        const words = element('span', 'chronicle-chip-words');
        words.append(
          element('b', undefined, line.name),
          element('small', undefined, `${line.you ? `${CHRONICLE_WORDS.you} · ` : ''}the ${line.people}`),
        );
        chip.append(words, element('span', 'chronicle-chip-figure', value === null ? '' : chronicleFigureText(value)));
        chip.addEventListener('click', () => {
          pick = pick === line.playerId ? null : line.playerId;
          drawChart();
        });
        return chip;
      }),
    );
  }

  function render(): void {
    const state = options.getState();
    const series = chronicleSeries(state, options.getPlayerId(), measure);
    drawn = series;
    if (at < 0 || at >= series.turns.length) at = series.turns.length - 1;
    const tab = CHRONICLE_TABS.find((each) => each.measure === measure) ?? CHRONICLE_TABS[0]!;
    tabButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.measure === measure)));
    scaleButtons.forEach((button, index) => button.setAttribute('aria-pressed', String((index === 1) === pack)));
    plateTitle.textContent = `${tab.label}, ${CHRONICLE_WORDS.byTurn}`;
    plateNote.textContent = tab.note;
    if (series.turns.length === 0) {
      body.replaceChildren(empty, foot);
      return;
    }
    if (!field.isConnected) body.replaceChildren(field, foot);
    drawChart();
  }

  /** The cursor follows the pointer across the chart. */
  function onPointer(event: MouseEvent): void {
    const series = drawn;
    if (series === null || series.turns.length === 0) return;
    const box = chart.getBoundingClientRect();
    if (box.width === 0) return;
    const k = largeWindow() ? 1.3 : 1;
    const left = 54 * k;
    const span = box.width - left - 18;
    const share = span > 0 ? (event.clientX - box.left - left) / span : 0;
    const next = Math.max(0, Math.min(series.turns.length - 1, Math.round(share * (series.turns.length - 1))));
    if (next === at) return;
    at = next;
    drawChart();
  }

  /** The arrows move the cursor a turn (ten with Shift); Home and End go to the ends. */
  function onChartKey(event: KeyboardEvent): void {
    const series = drawn;
    if (series === null) return;
    const last = series.turns.length - 1;
    const by = event.shiftKey ? 10 : 1;
    let next = at;
    if (event.key === 'ArrowLeft') next = at - by;
    else if (event.key === 'ArrowRight') next = at + by;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else return;
    event.preventDefault();
    event.stopPropagation();
    at = Math.max(0, Math.min(last, next));
    drawChart();
  }

  chart.addEventListener('mousemove', onPointer);
  chart.addEventListener('click', onPointer);
  chart.addEventListener('keydown', onChartKey);
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => drawChart()) : null;
  resize?.observe(chart);

  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    doors: options.doors,
    draw: render,
    onOpen: () => options.onOpen?.(),
    // A fresh visit starts on the score, the last turn, no leader pressed.
    onShow: () => {
      measure = 'score';
      pick = null;
      at = -1;
      pack = false;
    },
    onDispose: () => {
      chart.removeEventListener('mousemove', onPointer);
      chart.removeEventListener('click', onPointer);
      chart.removeEventListener('keydown', onChartKey);
      resize?.disconnect();
      tabs.remove();
    },
  });

  return {
    get isOpen(): boolean {
      return shell.isOpen;
    },
    get offered(): boolean {
      return chronicleOffered(options.getState());
    },
    open: shell.open,
    close: shell.close,
    toggle: shell.toggle,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

/**
 * **The Standings**: how the game is going, and how it ended (`docs/flags.md`
 * item (uuuuu); the user, 2026-09-15: *"we need to draft a victory screen for
 * completing the magnum opus, and give the player a score based on their
 * empire results and the yields from their deck."*).
 *
 * The look is the approved mock-up of 2026-11-25
 * (`~/code/webciv-review/screen-flair/rites-standings-final.html`; the rulings
 * are in `docs/flags.md`, "Faith sheet and Standings: the second round of
 * mock-ups is ruled" and "Rites tab and Standings: the user's comments on the
 * final mock-ups").
 *
 * What the screen shows
 * ---------------------
 * - The screen takes the whole window as the dark table, inside a thin gilt
 *   line. A painted band runs across the top, with the title, the result line
 *   and the doors on it. The lapis ribbon's edge runs under the band.
 * - The main view is one plaque for each empire, in rank order: the pennant,
 *   the rank numeral, the leader's portrait with the face in the middle of the
 *   arched frame, the name and the score.
 * - A press on a plaque (or Enter on it) turns the plaques into rods, one for
 *   each empire. A rod is a bar of parts and its length is the score. The
 *   pressed empire's row is larger, with a gilt frame. A legend names the
 *   parts. A press on a part names its row and brings that part to the start
 *   of every rod, so the empires compare.
 * - Three ways go back to the plaques: Escape, a press on the dark ground
 *   between the rods, and the "The plaques" control. A second Escape closes
 *   the screen.
 * - The plaques and the rods are the whole screen. The table of every line
 *   is gone (the user, 2026-11-26: "lets get rid of the full reckoning, i
 *   dont think this is actually helpful for players"). A press on "Cards in
 *   play" lists that part's own lines in the line at the foot, so they can
 *   still be read.
 *
 * The parts are the reading
 * -------------------------
 * Every part is one line of `explainScore` (`src/sim/score.ts`), except one.
 * The lines that carry a `voice` marker (what the sources in play paid) are one
 * part and one row, "Cards in play" (the user, 2026-11-25: "condense cards in
 * play to a single value"). The grouping reads the marker and never the label
 * or the key, so a new marked line joins the part with no change here. A part's
 * value is the sum of its lines' values, and a rod's length is `foldScore`, never
 * a second sum written beside it (rule 5).
 *
 * The other lines get their ink and mark from their label (`LINE_LOOKS`). A
 * label is words and may be rewritten; a line whose label is not in the table
 * still shows as its own part, with a plain ink and its full label.
 *
 * One screen, two moments
 * -----------------------
 * The same screen opens from the corner panel's Standings mark or S on any
 * turn, and it is the last page of the Opus close (`opusClose.ts`), because the
 * standings are true either way: `explainScore` reads a state, not an ending.
 * Only the line under the title changes (`victoryHead`).
 *
 * It is a sheet on `modalShell.ts` and keeps that contract: `hidden` is its only
 * open state, the × and Escape reach one `close`, the keyboard goes back to the
 * door that opened it, and `dispose` unbinds and is registered in
 * `gameDisposers`. The screen claims Escape through the shell's `onKey` while
 * the rods are up, so one Escape goes back to the plaques. The
 * shell's own press on the ground never fires here, because the sheet fills the
 * window; the ground between the rods is this screen's own.
 *
 * The head in `index.html` is fixed markup (the title, the Abacus's door and
 * the ×). The band, the ribbon's edge, the result line and the two doors are
 * added to it once, when the screen is built, and taken out again by `dispose`,
 * because a new game builds the screen again on the same markup.
 *
 * The pure half
 * -------------
 * Which seat leads, how the lines become parts, what a part's equation reads
 * and what the line under the title says are pure folds above the DOM, because
 * this suite has no jsdom.
 */

import { seatName, seatPeople } from '../sim/leaderData';
import { type ScoreLine, explainScore, foldScore, opusBuildingId } from '../sim/score';
import { buildingDef } from '../sim/buildingData';
import { projectionCity } from './workRace';
import { type City, type GameState, citiesOf, cityById, playerById, realPlayers } from '../sim/state';
import { courtMarkDataUri } from '../art/courtMarks';
import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { inPlayMarkDataUri } from '../art/inPlayMarks';
import { leaderBannerInk } from '../art/leaderBanners';
import { meterMarkDataUri, renownMarkDataUri } from '../art/meterMarks';
import { AGE_MARK, newsMarkDataUri } from '../art/newsMarks';
import { orderFaceMarkUri } from '../art/orderFaceMarks';
import { pantheonMarkDataUri } from '../art/pantheonMarks';
import { seatInks } from '../art/seatInks';
import { yieldMarkDataUri } from '../art/yieldMarks';
import { eraNumeralWord } from './figures';
import { element } from './dom';
import { createModalShell } from './modalShell';
import { chronicleOffered } from './chronicleScreen';
import { tierLine, tierOf } from './difficultyTier';
import { isGoldenBead } from './beadMarks';
import { leaderPortraitFace, leaderPortraitUrl } from './leaderPortraits';
import { screenBand } from './screenBands';
import './plateRibbon.css';
import './victoryScreen.css';

/**
 * A score figure, **whole and never abbreviated**.
 *
 * `figure` compacts a thousand to `1k`, which is right for a rate on a chip and
 * wrong for every number on this screen: its promise is that the arithmetic
 * can be checked.
 */
function tally(value: number): string {
  return String(Math.round(value));
}

/**
 * What one of a row is worth, as `data/rules.json` writes it. A card row is
 * worth a fraction of a point for each yield (`perDeckYield`), and rounding
 * that to a whole number printed "× 0" beside a row that pays hundreds.
 */
export function weightText(weight: number): string {
  return `× ${String(Number(weight.toFixed(4)))}`;
}

/** One piece of the line under the title. `work` marks the work's name. */
export interface HeadPart {
  text: string;
  work?: boolean;
}

/** What the screen says under its title. */
interface VictoryHead {
  /** True once somebody has won. */
  won: boolean;
  /** The line under the title, in pieces so the work's name can be set apart. */
  parts: HeadPart[];
}

// --- the parts of a rod -------------------------------------------------------

/** The name of the one part that holds every marked line, and of its row. */
export const CARDS_IN_PLAY = 'Cards in play';

/** The key of that part. */
export const CARDS_KEY = 'cards';

/**
 * One part of a rod: one line of the reading, or every line that a source in
 * play paid, folded into one value.
 */
export interface StandingsPart {
  /** Stable across the seats: the ink, the mark and the press all find a part by it. */
  key: string;
  /** The short name on the legend and under the larger rod. */
  name: string;
  /** The row's own words: the line's label, or "Cards in play". */
  label: string;
  /** The lines of the reading it holds, in the reading's order. */
  lines: ScoreLine[];
  /** The sum of its lines' values. Each line is already whole, so nothing is lost. */
  value: number;
  /** True for the one part that folds the marked lines. */
  cards: boolean;
}

/**
 * **Does this line join "Cards in play"?** It does when it carries the marker
 * `explainScore` puts on what the sources in play paid. The marker's value is
 * not read: a yield, renown, happiness, authority or any later key all join.
 */
export function isCardsInPlayLine(line: ScoreLine): boolean {
  return line.voice !== undefined;
}

/** How a part looks: its key, its short name and its drawn mark. */
interface PartLook {
  key: string;
  name: string;
  mark: () => string;
}

/**
 * The look of each line that is its own part, by the line's label. The marks
 * are the game's own drawings (`src/art/`). The inks are in `victoryScreen.css`,
 * by key. A test holds this table to the labels `explainScore` writes today,
 * the two lines of a calibrated game included.
 */
const LINE_LOOKS: Readonly<Record<string, PartLook>> = {
  'Towns held': { key: 'towns', name: 'Towns held', mark: () => pantheonMarkDataUri('hearth') },
  Citizens: { key: 'citizens', name: 'Citizens', mark: () => inPlayMarkDataUri('legacy') },
  Technologies: { key: 'techs', name: 'Technologies', mark: () => yieldMarkDataUri('science') },
  'Wonders raised or held': { key: 'wonders', name: 'Wonders', mark: () => inPlayMarkDataUri('wonder') },
  'Great people called': { key: 'people', name: 'Great people', mark: () => renownMarkDataUri() },
  'Towns taken by force': { key: 'taken', name: 'Towns taken', mark: () => courtMarkDataUri('war') },
  'The age reached': { key: 'age', name: 'The age', mark: () => newsMarkDataUri(AGE_MARK) },
  'Rival units and camps defeated': { key: 'defeats', name: 'Units defeated', mark: () => pantheonMarkDataUri('war') },
  'Army strength': { key: 'army', name: 'Army strength', mark: () => meterMarkDataUri('authority') },
};

/** The closing wonder's line is labelled with the wonder's own name. */
const OPUS_KEY = 'opus';

/** The labels the look table knows, for the test that holds it to the reading. */
export function knownLineLabels(): string[] {
  return [...Object.keys(LINE_LOOKS), opusName()];
}

/** The look of one unmarked line. An unknown label keeps its own words and a plain ink. */
function lineLook(label: string): PartLook {
  const known = LINE_LOOKS[label];
  if (known !== undefined) return known;
  if (label === opusName()) return { key: OPUS_KEY, name: label, mark: () => orderFaceMarkUri('sun') };
  return { key: `line:${label}`, name: label, mark: () => '' };
}

/** The drawn mark of a part, by its key, as a `data:` URI; empty for none. */
function partMark(part: StandingsPart): string {
  if (part.cards) return inPlayMarkDataUri('door');
  return lineLook(part.label).mark();
}

/**
 * **The reading, as the parts of a rod.**
 *
 * Every unmarked line is its own part, in the reading's order. Every marked
 * line (`isCardsInPlayLine`) goes into one part, which stands where the first
 * marked line stood. The parts are the same for every seat, because the reading
 * returns the same lines for every seat.
 */
export function standingsParts(lines: readonly ScoreLine[]): StandingsPart[] {
  const parts: StandingsPart[] = [];
  let cards: StandingsPart | undefined;
  for (const line of lines) {
    if (isCardsInPlayLine(line)) {
      if (cards === undefined) {
        cards = { key: CARDS_KEY, name: CARDS_IN_PLAY, label: CARDS_IN_PLAY, lines: [], value: 0, cards: true };
        parts.push(cards);
      }
      cards.lines.push(line);
      cards.value += line.value;
      continue;
    }
    const look = lineLook(line.label);
    parts.push({ key: look.key, name: look.name, label: line.label, lines: [line], value: line.value, cards: false });
  }
  return parts;
}

/**
 * **What a part comes to, as figures**: "162 × 4 = 648" for a part of one line,
 * and the value alone for "Cards in play", whose lines have different weights.
 */
export function partEquation(part: StandingsPart): string {
  const only = part.lines[0];
  if (part.cards || part.lines.length !== 1 || only === undefined) return tally(part.value);
  return `${tally(only.count)} ${weightText(only.weight)} = ${tally(only.value)}`;
}

/** The short form under the larger rod: "162 × 4", or the value for "Cards in play". */
export function partBrief(part: StandingsPart): string {
  const only = part.lines[0];
  if (part.cards || part.lines.length !== 1 || only === undefined) return tally(part.value);
  return `${tally(only.count)} ${weightText(only.weight)}`;
}

/** A part's share of the longest rod, from 0 to 1. A table of noughts draws no rods. */
export function rodShare(value: number, top: number): number {
  return top > 0 ? Math.max(0, value) / top : 0;
}

// --- the page ----------------------------------------------------------------

/** One seat, read whole. */
interface VictoryColumn {
  playerId: number;
  /** The figure at that table. */
  name: string;
  /** The nation word a sentence puts after "the". */
  people: string;
  /** The seat's diorama ink. */
  color: string;
  /** The reading itself: one entry per line, in the reading's own order. */
  lines: ScoreLine[];
  /** The same reading as the parts of a rod (`standingsParts`). */
  parts: StandingsPart[];
  /** `foldScore(lines)`, and the length of the rod. */
  total: number;
  /** Place in the standings, from 0. */
  rank: number;
  /** The seat the player is reading their own empire in. */
  you: boolean;
  /** The seat that closed the game, if it is closed. */
  winner: boolean;
}

/** The whole screen, as data. */
interface VictoryPage {
  head: VictoryHead;
  /** The line labels, taken off the reading once: every seat carries them. */
  labels: string[];
  /** What one of each line is worth, likewise. */
  weights: number[];
  /** The parts every rod has, in order: the legend. */
  legend: { key: string; name: string }[];
  /** Every real seat, ordered by its own fold: the standings. */
  columns: VictoryColumn[];
  /** The highest score, which is the length of the longest rod. */
  top: number;
  /** The difficulty tier the game was played on, as `tierLine` prints it. */
  tier: string;
  /** The turn the game is on. */
  turn: number;
}

/** What the closing wonder is called, off its own marker and never by name. */
export function opusName(): string {
  const id = opusBuildingId();
  return id === undefined ? 'the great work' : buildingDef(id).name;
}

/**
 * **The town the work stands in**, or `null`.
 *
 * Read off the stones, as the score's own line is: the winner's towns first,
 * then any town, in case the town has changed hands since. `null` when no town
 * holds it (a game won by being the last empire standing, or a town razed).
 */
export function opusCity(state: GameState, winnerId: number | null): City | null {
  const id = opusBuildingId();
  if (id === undefined) return null;
  const holds = (city: City): boolean => city.buildings.includes(id);
  if (winnerId !== null) {
    const own = citiesOf(state, winnerId).find(holds);
    if (own) return own;
  }
  return state.cities.find(holds) ?? null;
}

// Projection closes the Work without building a wonder or granting a
// golden bead. A player can also win by conquest while still defending.
function completedProjection(state: GameState) {
  const winner = state.winnerId;
  if (winner === null) return;
  const projection = playerById(state, winner)?.work?.projection;
  if (projection && state.turn >= projection.endsTurn &&
      cityById(state, projection.cityId)?.ownerId === winner) return projection;
  return undefined;
}

export function wonByOpus(state: GameState): boolean {
  if (state.winnerId === null) return false;
  return !!completedProjection(state) || (playerById(state, state.winnerId)?.beads ?? []).some(isGoldenBead);
}

/** "Al-Ma’mun of the Abbasids", or the one name for a seat with no figure at its table. */
export function seatTitle(state: GameState, playerId: number): string {
  const name = seatName(state, playerId);
  const people = seatPeople(state, playerId);
  // A seat with no figure answers both questions with its own ink name, and
  // "Crimson of the Crimson" is a sentence about nothing.
  return people === name ? name : `${name} of the ${people}`;
}

/**
 * The line under the title, for one reader.
 *
 * - No winner, and this reader's empire has fallen: "Your last city is lost,
 *   and your empire has fallen. The others play on."
 * - No winner: "No empire has finished The Magnum Opus yet. The table is the
 *   score so far."
 * - Won by the Opus: "Al-Ma’mun of the Abbasids finished The Magnum Opus in
 *   Baghdad. The game is theirs.", and "You finished ... The game is yours." for
 *   the winner.
 * - Won by being the last empire left: the same two sentences with "is the last
 *   empire standing".
 *
 * `verb` is the word for what the winner did to the work. The standings say
 * "finished". The ending page of the Opus close (`opusClose.ts`) says "closed",
 * to match its line "The Great Work is closed". Both pages use this function,
 * so the winner, the work, the town and the last sentence are the same on both.
 */
export function victoryHead(state: GameState, playerId: number, verb: 'finished' | 'closed' = 'finished'): VictoryHead {
  const winnerId = state.winnerId;
  const work = opusName();
  if (winnerId === null && playerById(state, playerId)?.eliminated === true) {
    return { won: false, parts: [{ text: 'Your last city is lost, and your empire has fallen. The others play on.' }] };
  }
  if (winnerId === null) {
    return {
      won: false,
      parts: [
        { text: 'No empire has finished ' },
        { text: work, work: true },
        { text: ' yet. The table is the score so far.' },
      ],
    };
  }
  const mine = winnerId === playerId;
  const who = mine ? 'You' : seatTitle(state, winnerId);
  const whose = mine ? 'The game is yours.' : 'The game is theirs.';
  const projection = completedProjection(state);
  if (projection) {
    const city = projectionCity(state, playerId, winnerId, projection);
    return {
      won: true,
      parts: [
        { text: `${who} held ${city ?? 'the city'} through Projection and completed ` },
        { text: 'the Great Work', work: true },
        { text: '.' },
      ],
    };
  }
  if (!wonByOpus(state)) {
    return {
      won: true,
      parts: [{ text: mine ? `Yours is the last empire standing. ${whose}` : `${who} is the last empire standing. ${whose}` }],
    };
  }
  const city = opusCity(state, winnerId);
  return {
    won: true,
    parts: [
      { text: `${who} ${verb} ` },
      { text: work, work: true },
      { text: city === null ? `. ${whose}` : ` in ${city.name}. ${whose}` },
    ],
  };
}

/** The line as one plain string, for the tests and for a title attribute. */
export function headText(head: VictoryHead): string {
  return head.parts.map((part) => part.text).join('');
}

/** One seat, read whole. The rank is set once the seats are in order. */
function victoryColumn(state: GameState, playerId: number, localPlayerId: number): VictoryColumn {
  const lines = explainScore(state, playerId);
  return {
    playerId,
    name: seatName(state, playerId),
    people: seatPeople(state, playerId),
    color: state.players[playerId]?.color ?? '#000',
    lines,
    parts: standingsParts(lines),
    total: foldScore(lines),
    rank: 0,
    you: playerId === localPlayerId,
    winner: state.winnerId === playerId,
  };
}

/**
 * **The whole screen, folded.**
 *
 * `realPlayers` is the register for who counts (CLAUDE.md), so the wild has no
 * plaque. The order is each seat's own fold, highest first, and **the seat id
 * breaks a tie**: two empires on the same figure have to be shown in some
 * order, and the only one that is the same on every screen is the roster's.
 */
export function victoryPage(state: GameState, localPlayerId: number): VictoryPage {
  const columns = realPlayers(state)
    .map((player) => victoryColumn(state, player.id, localPlayerId))
    .sort((a, b) => (b.total === a.total ? a.playerId - b.playerId : b.total - a.total));
  columns.forEach((column, at) => {
    column.rank = at;
  });
  const template = columns.find((column) => column.you) ?? columns[0];
  return {
    head: victoryHead(state, localPlayerId),
    tier: tierLine(tierOf(state)),
    turn: state.turn,
    labels: (template?.lines ?? []).map((line) => line.label),
    weights: (template?.lines ?? []).map((line) => line.weight),
    legend: (template?.parts ?? []).map((part) => ({ key: part.key, name: part.name })),
    columns,
    top: columns.reduce((most, column) => Math.max(most, column.total), 0),
  };
}

/** A seat's part by key, or none when its reading has no such part. */
function partOf(column: VictoryColumn, key: string): StandingsPart | undefined {
  return column.parts.find((part) => part.key === key);
}

/** The highest value any seat has in one part. */
export function partTop(page: VictoryPage, key: string): number {
  return page.columns.reduce((most, column) => Math.max(most, partOf(column, key)?.value ?? 0), 0);
}

/** The parts some seat has points in: the ones the arrow keys step through. */
export function liveParts(page: VictoryPage): string[] {
  const live = page.legend.filter((entry) => partTop(page, entry.key) > 0).map((entry) => entry.key);
  return live.length > 0 ? live : page.legend.map((entry) => entry.key);
}

/** Which view the screen is in. */
export interface StandingsView {
  mode: 'plaques' | 'rods';
  /** The pressed empire, in the rods. */
  seat: number | null;
  /** The pressed part's key, in the rods. */
  part: string | null;
}

/** The view a fresh visit starts in. */
export function plaquesView(): StandingsView {
  return { mode: 'plaques', seat: null, part: null };
}

/** One line of a part that holds several: its short name and its points. */
export interface SayItem {
  name: string;
  figure: string;
}

/** The line at the foot, in pieces: a name in bold, a figure in mono, a sentence, and the lines of a part. */
export interface StandingsSay {
  lead: string | null;
  figure: string | null;
  text: string;
  /** The lines of "Cards in play" that paid the pressed empire any points, in the reading's order. */
  items: SayItem[];
}

/**
 * The short name of a marked line: its label up to " from ", so "Food from
 * cards in play" is "Food". A label with no " from " is used whole.
 */
export function lineShortName(label: string): string {
  const at = label.indexOf(' from ');
  return at > 0 ? label.slice(0, at) : label;
}

/**
 * **The line at the foot of the screen**, for one view.
 *
 * The sentence is words only (hard rule 7). A pressed part of one line names
 * its row in the reading's own words and shows what one of it is worth, "× 4
 * each", as a figure set apart in tabular mono; each rod shows its own count
 * and points beside it.
 *
 * "Cards in play" has no one weight. Since the table of every line is gone, a
 * press on it is the one place its lines can be read: the line names the part
 * and the pressed empire's sum, then each of its lines that paid any points,
 * by short name ("Food", "Renown") with its points. Lines with no points are
 * left out, so the line stays short.
 */
export function standingsSay(page: VictoryPage, view: StandingsView): StandingsSay {
  const column = page.columns.find((each) => each.playerId === view.seat);
  if (view.mode !== 'rods' || column === undefined) {
    return { lead: null, figure: null, text: 'Press an empire to see how its score is made.', items: [] };
  }
  if (view.part === null) {
    return {
      lead: column.name,
      figure: null,
      text: 'The length of a rod is the score. Press a part to compare it across the empires.',
      items: [],
    };
  }
  const part = partOf(column, view.part) ?? page.columns.map((each) => partOf(each, view.part ?? '')).find((each) => each !== undefined);
  const label = part?.label ?? page.legend.find((entry) => entry.key === view.part)?.name ?? '';
  const only = part !== undefined && !part.cards && part.lines.length === 1 ? part.lines[0] : undefined;
  if (only === undefined) {
    const own = partOf(column, view.part);
    const items = (own?.lines ?? [])
      .filter((line) => line.value > 0)
      .map((line) => ({ name: lineShortName(line.label), figure: tally(line.value) }));
    return {
      lead: label,
      figure: tally(own?.value ?? 0),
      text: items.length === 0 ? 'Nothing in play has paid points yet.' : '',
      items,
    };
  }
  return { lead: label, figure: `${weightText(only.weight)} each`, text: 'The part stands at the start of every rod.', items: [] };
}

// --- the screen --------------------------------------------------------------

export interface VictoryScreen {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  refresh(): void;
  dispose(): void;
}

interface VictoryScreenOptions {
  overlay: HTMLElement;
  body: HTMLElement;
  closeButton: HTMLElement;
  /** The corner panel's Standings mark, for the `aria-expanded` mirror and the focus return. */
  trigger?: HTMLElement | null;
  /**
   * The other controls that open this screen, for the focus return and the
   * `aria-expanded` mirror. Since batch SS2b each sheet has one door, so nothing
   * passes it today. See `modalShell.ts`.
   */
  doors?: () => readonly (HTMLElement | null | undefined)[];
  getState: () => GameState;
  getPlayerId: () => number;
  /** The landing screen's own journey, handed down rather than reached from here. */
  toTitle: () => void;
  /**
   * Opens the Chronicle (`chronicleScreen.ts`). Its door shows only once the
   * game has ended, so this is the victory and defeat screen's way to it.
   */
  openChronicle?: () => void;
  onOpen?: () => void;
}

/** How long the plaques take to become rods, and back. The ruling allows 250 ms at most. */
const MOVE_MS = 240;

/** The SVG namespace, for the pennants. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/** The shape of the game's banners (`src/art/leaderBanners.ts`), on its 64 by 80 grid. */
const PENNANT_PATH = 'M3 2H61V65L32 79L3 65Z';

/** True when the player asked the system for less motion. */
function stillMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Puts the face in the middle of a portrait frame.
 *
 * The portraits are 3:4, and a frame crops them: the arched frame of a plaque
 * is taller than 3:4, and the round frame of a rod is square and shows the head
 * only. The picture covers the frame (times `zoom`), and is moved so the face
 * point (`leaderPortraitFace`) is in the middle across and at `faceAt` down,
 * without showing an edge of the picture.
 */
function frameFace(frame: HTMLElement): void {
  const x = Number(frame.dataset.faceX);
  const y = Number(frame.dataset.faceY);
  const width = frame.clientWidth;
  const height = frame.clientHeight;
  if (!Number.isFinite(x) || !Number.isFinite(y) || width === 0 || height === 0) return;
  const round = frame.closest('.is-rods') !== null && frame.closest('.is-sel') === null;
  const small = frame.closest('.is-rods') !== null;
  const zoom = round ? 1.75 : small ? 1.3 : 1;
  const faceAt = round ? 0.46 : small ? 0.4 : 0.3;
  const unit = Math.max(width / 3, height / 4) * zoom;
  const pictureWidth = unit * 3;
  const pictureHeight = unit * 4;
  const left = Math.min(0, Math.max(width - pictureWidth, width / 2 - x * pictureWidth));
  const top = Math.min(0, Math.max(height - pictureHeight, height * faceAt - y * pictureHeight));
  frame.style.backgroundSize = `${pictureWidth.toFixed(1)}px ${pictureHeight.toFixed(1)}px`;
  frame.style.backgroundPosition = `${left.toFixed(1)}px ${top.toFixed(1)}px`;
}

export function createVictoryScreen(options: VictoryScreenOptions): VictoryScreen {
  const { overlay, body, closeButton, trigger } = options;
  const header = (closeButton.closest('header') ?? closeButton.parentElement) as HTMLElement | null;
  const sheet = (header?.parentElement ?? overlay) as HTMLElement;
  const titles = header?.querySelector<HTMLElement>('.statecraft-head-titles') ?? null;
  const abacus = header?.querySelector<HTMLElement>('.victory-abacus') ?? null;

  /** Which view the screen is in. A fresh visit starts on the plaques. */
  let view: StandingsView = plaquesView();
  /** The page last drawn, for the keys and the presses. */
  let page: VictoryPage | null = null;
  /** The frame queued to measure the portraits and the labels, if any. */
  let layoutFrame: number | undefined;
  /** The timer that ends the move's fade, if any. */
  let moveTimer: number | undefined;

  // --- the pieces added to the fixed head, once ------------------------------

  /**
   * The painted band. It opens on flat lapis and the painting fades in when it
   * has loaded, so a band never delays the screen. The file is the band's
   * asset key (`screenBands.ts`); `loading="lazy"` waits until the screen is
   * first shown.
   */
  const band = element('div', 'st-band');
  band.setAttribute('aria-hidden', 'true');
  const bandPicture = element('img', 'st-band-picture');
  const bandArt = screenBand('standings');
  bandPicture.alt = '';
  bandPicture.loading = 'lazy';
  bandPicture.decoding = 'async';
  bandPicture.style.objectPosition = bandArt.position;
  bandPicture.addEventListener('load', () => band.classList.add('is-painted'));
  bandPicture.src = bandArt.url;
  band.append(bandPicture, element('span', 'st-band-shade'));

  /** The lapis ribbon's edge under the band, with its stars, moons and suns (`plateRibbon.css`). */
  const strip = element('i', 'st-strip plate-ribbon-edge');
  strip.setAttribute('aria-hidden', 'true');
  strip.style.setProperty('--plate-star', `url("${orderFaceMarkUri('star')}")`);
  strip.style.setProperty('--plate-sun', `url("${orderFaceMarkUri('sun')}")`);
  strip.style.setProperty('--plate-moon', `url("${orderFaceMarkUri('moon')}")`);

  /** The line under the title, and the tier and turn under it. */
  const resultLine = element('p', 'standings-line');
  const tierLineNode = element('p', 'standings-tier');

  /** The Chronicle's door: shown only once the game has ended (`drawHead`). */
  const chronicleDoor = element('button', 'st-door');
  /** The doors beside the Abacus's. */
  const doors = drawDoors();

  sheet.insertBefore(band, sheet.firstChild);
  band.after(strip);
  titles?.append(resultLine, tierLineNode);
  if (header !== null) header.insertBefore(doors, abacus ?? closeButton);

  function drawDoors(): HTMLElement {
    const row = element('div', 'standings-doors');
    const stay = element('button', 'st-door');
    stay.type = 'button';
    stay.dataset.door = 'stay';
    stay.textContent = 'Continue playing';
    // The shell's own close, so this button, the × and Escape are one door
    // (`modalShell.ts`).
    stay.addEventListener('click', () => shell.close());

    const title = element('button', 'st-door');
    title.type = 'button';
    title.textContent = 'Back to the title';
    // The landing's own journey. The screen is shut first so the screen behind
    // the title card is not one this screen is still standing on.
    title.addEventListener('click', () => {
      shell.close();
      options.toTitle();
    });

    // The Chronicle: the game's figures turn by turn, offered once the game
    // has ended. This screen is shut first, as for the title.
    chronicleDoor.type = 'button';
    chronicleDoor.textContent = 'The Chronicle';
    chronicleDoor.hidden = true;
    chronicleDoor.addEventListener('click', () => {
      shell.close();
      options.openChronicle?.();
    });

    if (options.openChronicle !== undefined) row.append(chronicleDoor);
    row.append(stay, title);
    return row;
  }

  /** The line under the title, the tier and the turn. */
  function drawHead(at: VictoryPage): void {
    chronicleDoor.hidden = !chronicleOffered(options.getState());
    // A fallen empire can look at the board, but it has nothing left to play.
    const reader = at.columns.find((column) => column.you);
    const fallen = reader !== undefined && playerById(options.getState(), reader.playerId)?.eliminated === true;
    const stay = doors.querySelector<HTMLElement>('[data-door="stay"]');
    if (stay !== null) stay.textContent = fallen ? 'Look at the map' : 'Continue playing';
    resultLine.classList.toggle('is-won', at.head.won);
    resultLine.replaceChildren();
    for (const part of at.head.parts) {
      resultLine.append(part.work === true ? element('span', 'standings-work', part.text) : document.createTextNode(part.text));
    }
    tierLineNode.replaceChildren(
      element('span', 'standings-tier-value', at.tier),
      element('span', 'standings-turn', ` · turn ${at.turn}`),
    );
  }

  // --- one seat --------------------------------------------------------------

  /** The game's banner shape in the seat's ink, with the seat's charge on it. */
  function pennant(state: GameState, column: VictoryColumn): HTMLElement {
    const holder = element('span', 'st-pen');
    holder.setAttribute('aria-hidden', 'true');
    const player = playerById(state, column.playerId);
    const inks = seatInks(player);
    const ink = leaderBannerInk(player?.leader, inks.primary, inks.secondary);
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 64 80');
    const field = document.createElementNS(SVG_NS, 'path');
    field.setAttribute('d', PENNANT_PATH);
    field.setAttribute('fill', inks.primary === '' ? '#56505a' : inks.primary);
    const mark = document.createElementNS(SVG_NS, 'image');
    mark.setAttribute('href', heraldryMarkDataUri(heraldryFor(column.playerId, player?.charge, player?.leader), ink));
    mark.setAttribute('x', '0');
    mark.setAttribute('y', '5');
    mark.setAttribute('width', '64');
    mark.setAttribute('height', '64');
    svg.append(field, mark);
    holder.append(svg);
    return holder;
  }

  /**
   * The leader's portrait in the game's portrait frame (`.leader-portrait`),
   * with the face point for `frameFace`. A seat with no portrait shows its
   * charge on its ink, as the leader screen does.
   */
  function portrait(state: GameState, column: VictoryColumn): HTMLElement {
    const player = playerById(state, column.playerId);
    const frame = element('span', 'st-por leader-portrait');
    frame.setAttribute('aria-hidden', 'true');
    const leader = player?.leader;
    const url = leader === undefined ? null : leaderPortraitUrl(leader);
    if (leader !== undefined && url !== null) {
      const face = leaderPortraitFace(leader);
      frame.dataset.picture = 'painted';
      frame.dataset.faceX = String(face.x);
      frame.dataset.faceY = String(face.y);
      frame.style.backgroundImage = `url("${url}")`;
      return frame;
    }
    const inks = seatInks(player);
    frame.dataset.picture = 'charge';
    frame.style.setProperty('--portrait-field', inks.primary === '' ? '#56505a' : inks.primary);
    const plate = element('span', 'leader-portrait-plate');
    const mark = element('span', 'leader-portrait-mark');
    mark.style.setProperty('--canton-mark', `url("${heraldryMarkDataUri(heraldryFor(column.playerId, player?.charge, leader))}")`);
    plate.append(mark);
    frame.append(plate);
    return frame;
  }

  /** The name, with "you" and "winner" beside it. */
  function nameParts(target: HTMLElement, column: VictoryColumn): void {
    target.append(document.createTextNode(column.name));
    if (column.you) target.append(element('small', 'st-you', 'you'));
    if (column.winner) target.append(element('small', 'st-won', 'winner'));
  }

  /** The rank as a numeral: "I" on a plaque. */
  function rankNumeral(column: VictoryColumn): string {
    return eraNumeralWord(column.rank + 1);
  }

  /** What a screen reader hears for a seat. */
  function seatWords(column: VictoryColumn): string {
    return `${column.name}, place ${column.rank + 1}, ${tally(column.total)} points`;
  }

  /** One part's drawn mark, or nothing for a part with no mark. */
  function markNode(part: StandingsPart): HTMLElement | null {
    const uri = partMark(part);
    if (uri === '') return null;
    const mark = element('i', 'st-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.style.setProperty('--st-mark', `url("${uri}")`);
    return mark;
  }

  /**
   * A seat's rod. On a plaque it is a thin bar of plain pieces. In the rods
   * each part is a button; only the pressed empire's parts are tab stops, and
   * the arrow keys move between them.
   */
  function rodNode(at: VictoryPage, column: VictoryColumn, live: boolean): HTMLElement {
    const rod = element('span', 'st-rod');
    if (!live) rod.setAttribute('aria-hidden', 'true');
    const selected = column.playerId === view.seat;
    for (const part of column.parts) {
      if (part.value <= 0) continue;
      const share = `${(rodShare(part.value, at.top) * 100).toFixed(3)}%`;
      if (!live) {
        const piece = element('span', 'st-seg');
        piece.dataset.part = part.key;
        piece.style.flexBasis = share;
        rod.append(piece);
        continue;
      }
      const piece = element('button', 'st-seg');
      piece.type = 'button';
      piece.dataset.part = part.key;
      piece.dataset.seat = String(column.playerId);
      piece.dataset.focus = `seg:${column.playerId}:${part.key}`;
      piece.style.flexBasis = share;
      piece.tabIndex = selected ? 0 : -1;
      piece.setAttribute('aria-pressed', String(view.part === part.key));
      piece.setAttribute('aria-label', `${column.name}: ${part.label}, ${tally(part.value)} points`);
      if (view.part === part.key) piece.classList.add('is-part');
      const mark = markNode(part);
      if (mark !== null) piece.append(mark);
      rod.append(piece);
    }
    if (live && view.part !== null) {
      const part = partOf(column, view.part);
      const value = part?.value ?? 0;
      const equation = element('span', 'st-eq');
      equation.setAttribute('aria-hidden', 'true');
      equation.style.left = `${(rodShare(value, at.top) * 100).toFixed(3)}%`;
      // The count and the weight, then the points in bold.
      if (part !== undefined && !part.cards && part.lines.length === 1) {
        equation.append(document.createTextNode(`${partBrief(part)} = `));
      }
      equation.append(element('b', undefined, tally(value)));
      if (value > 0 && value >= partTop(at, view.part)) equation.append(element('em', undefined, 'the most'));
      rod.append(equation);
    }
    return rod;
  }

  /** The names of the larger rod's parts under it, each as wide as its part. */
  function labsNode(at: VictoryPage, column: VictoryColumn): HTMLElement {
    const labs = element('span', 'st-labs');
    labs.setAttribute('aria-hidden', 'true');
    for (const part of column.parts) {
      if (part.value <= 0) continue;
      const lab = element('span');
      lab.style.flexBasis = `${(rodShare(part.value, at.top) * 100).toFixed(3)}%`;
      lab.append(document.createTextNode(part.name), element('b', undefined, partBrief(part)));
      labs.append(lab);
    }
    return labs;
  }

  /** One plaque: a button that opens the rods on its empire. */
  function plaqueNode(state: GameState, at: VictoryPage, column: VictoryColumn): HTMLElement {
    const plaque = element('button', 'st-seat');
    plaque.type = 'button';
    if (column.rank === 0) plaque.classList.add('is-first');
    plaque.dataset.seat = String(column.playerId);
    plaque.dataset.focus = `plaque:${column.playerId}`;
    plaque.style.setProperty('--i', String(column.rank));
    plaque.setAttribute('aria-label', `${seatWords(column)}. Press to see how the score is made.`);
    const name = element('span', 'st-name');
    nameParts(name, column);
    plaque.append(
      pennant(state, column),
      element('span', 'st-rank', rankNumeral(column)),
      portrait(state, column),
      name,
      element('span', 'st-star'),
      element('span', 'st-score', tally(column.total)),
      rodNode(at, column, false),
    );
    return plaque;
  }

  /** One row of the rods: the name is the row's button, and each part is one. */
  function rodRowNode(state: GameState, at: VictoryPage, column: VictoryColumn): HTMLElement {
    const selected = column.playerId === view.seat;
    const row = element('div', 'st-seat');
    if (column.rank === 0) row.classList.add('is-first');
    if (selected) row.classList.add('is-sel');
    row.dataset.seat = String(column.playerId);
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', seatWords(column));
    const pick = element('button', 'st-name st-pick');
    pick.type = 'button';
    pick.dataset.seat = String(column.playerId);
    pick.dataset.focus = `pick:${column.playerId}`;
    pick.dataset.rank = `${rankNumeral(column).toLowerCase()}.`;
    pick.setAttribute('aria-pressed', String(selected));
    nameParts(pick, column);
    row.append(pennant(state, column), portrait(state, column), pick, rodNode(at, column, true));
    if (selected) row.append(labsNode(at, column));
    row.append(element('span', 'st-score', tally(column.total)));
    return row;
  }

  /** The row over the rods: the way back, and the legend, whose chips press a part too. */
  function toolsNode(at: VictoryPage): HTMLElement {
    const tools = element('div', 'st-tools');
    const back = element('button', 'st-door st-back');
    back.type = 'button';
    back.dataset.action = 'plaques';
    back.dataset.focus = 'back';
    back.append(document.createTextNode('← The plaques'), element('kbd', 'st-kbd', 'Esc'));
    const chips = element('div', 'st-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'The parts of a score');
    const template = at.columns.find((column) => column.you) ?? at.columns[0];
    for (const entry of at.legend) {
      const chip = element('button', 'st-chip');
      chip.type = 'button';
      chip.dataset.part = entry.key;
      chip.dataset.focus = `chip:${entry.key}`;
      chip.setAttribute('aria-pressed', String(view.part === entry.key));
      const ink = element('i', 'st-chip-ink');
      const part = template === undefined ? undefined : partOf(template, entry.key);
      const mark = part === undefined ? null : markNode(part);
      if (mark !== null) ink.append(mark);
      chip.append(ink, document.createTextNode(entry.name));
      chips.append(chip);
    }
    tools.append(back, chips);
    return tools;
  }

  /** The plaques or the rods. */
  function fieldNode(state: GameState, at: VictoryPage): HTMLElement {
    const rods = view.mode === 'rods';
    const field = element('div', `st-field ${rods ? 'is-rods' : 'is-plaques'}`);
    if (rods && view.part !== null) field.classList.add('has-part');
    if (rods) field.append(toolsNode(at));
    const row = element('div', 'st-row');
    // The plaques step down by one step for each place, so the last stands lowest.
    row.style.setProperty('--steps', String(Math.max(0, at.columns.length - 1)));
    for (const column of at.columns) row.append(rods ? rodRowNode(state, at, column) : plaqueNode(state, at, column));
    field.append(row);
    return field;
  }

  /**
   * The foot: the line that says what to do. Built once and kept in place, so
   * the line is one live region that a screen reader follows, rather than a
   * new one on every press.
   */
  const foot = element('footer', 'st-foot');
  const say = element('p', 'st-say');
  say.setAttribute('aria-live', 'polite');
  foot.append(say);

  /** The line at the foot, for the current view. */
  function drawSay(at: VictoryPage): void {
    const words = standingsSay(at, view);
    say.replaceChildren();
    if (words.lead !== null) say.append(element('b', undefined, `${words.lead}.`), document.createTextNode(' '));
    if (words.figure !== null) say.append(element('span', 'st-n', words.figure));
    for (const item of words.items) {
      say.append(element('span', 'st-say-gap', ' · '), document.createTextNode(`${item.name} `), element('span', 'st-n', item.figure));
    }
    if (words.text !== '') {
      if (words.figure !== null) say.append(element('span', 'st-say-gap', ' · '));
      say.append(document.createTextNode(words.text));
    }
  }

  // --- drawing ---------------------------------------------------------------

  /** The focus key of the element that has the keyboard, if it is one of ours. */
  function focusKeyNow(): string | null {
    const active = document.activeElement;
    return active instanceof HTMLElement && body.contains(active) ? (active.dataset.focus ?? null) : null;
  }

  /** Where each seat was before a change, for the move. */
  function seatRects(): Map<string, DOMRect> {
    const rects = new Map<string, DOMRect>();
    for (const seat of body.querySelectorAll<HTMLElement>('.st-seat[data-seat]')) {
      rects.set(seat.dataset.seat ?? '', seat.getBoundingClientRect());
    }
    return rects;
  }

  /**
   * The plaques move and become rows, or the rows move and become plaques: each
   * seat grows from where it was to where it is (`MOVE_MS`). With less motion
   * the change is at once.
   */
  function playMove(before: Map<string, DOMRect>): void {
    const field = body.querySelector<HTMLElement>('.st-field');
    if (field === null) return;
    field.classList.add('is-moving');
    for (const seat of field.querySelectorAll<HTMLElement>('.st-seat[data-seat]')) {
      const from = before.get(seat.dataset.seat ?? '');
      const to = seat.getBoundingClientRect();
      if (from === undefined || to.width === 0 || to.height === 0 || typeof seat.animate !== 'function') continue;
      seat.animate(
        [
          {
            transformOrigin: '0 0',
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
          },
          { transformOrigin: '0 0', transform: 'none' },
        ],
        { duration: MOVE_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      );
    }
    if (moveTimer !== undefined) window.clearTimeout(moveTimer);
    moveTimer = window.setTimeout(() => {
      moveTimer = undefined;
      field.classList.remove('is-moving');
    }, MOVE_MS + 10);
  }

  /** After a drawing has its sizes: the faces in the middle of their frames, and the labels that fit. */
  function layout(): void {
    layoutFrame = undefined;
    for (const frame of body.querySelectorAll<HTMLElement>('.st-por[data-face-x]')) frameFace(frame);
    for (const lab of body.querySelectorAll<HTMLElement>('.st-labs > span')) {
      lab.classList.remove('is-thin');
      if (lab.scrollWidth > lab.clientWidth + 1) lab.classList.add('is-thin');
    }
  }

  function scheduleLayout(): void {
    if (layoutFrame !== undefined) return;
    layoutFrame = window.requestAnimationFrame(layout);
  }

  /**
   * Draws the screen for the current view. `focus` names the control to put
   * the keyboard on afterwards; without it the control that had the keyboard
   * keeps it. `move` plays the change between the plaques and the rods.
   */
  function render(focus: string | null = null, move = false): void {
    const state = options.getState();
    const at = victoryPage(state, options.getPlayerId());
    page = at;
    if (view.seat !== null && !at.columns.some((column) => column.playerId === view.seat)) view = plaquesView();
    if (view.part !== null && !at.legend.some((entry) => entry.key === view.part)) view.part = null;
    drawHead(at);
    const keep = focus ?? focusKeyNow();
    const before = move && !stillMotion() ? seatRects() : null;
    const field = fieldNode(state, at);
    // The field is drawn new; the foot stays where it is.
    const old = body.querySelector(':scope > .st-field');
    if (old === null) body.prepend(field);
    else old.replaceWith(field);
    if (!foot.isConnected) body.append(foot);
    drawSay(at);
    if (before !== null) playMove(before);
    if (keep !== null) body.querySelector<HTMLElement>(`[data-focus="${CSS.escape(keep)}"]`)?.focus({ preventScroll: true });
    scheduleLayout();
  }

  // --- what a press or a key does --------------------------------------------

  function openRods(seat: number): void {
    view = { mode: 'rods', seat, part: null };
    render(`pick:${seat}`, true);
  }

  function pickSeat(seat: number): void {
    if (view.seat === seat) return;
    view = { ...view, seat };
    render(`pick:${seat}`, true);
  }

  function toPlaques(): void {
    const from = view.seat;
    view = plaquesView();
    render(from === null ? null : `plaque:${from}`, true);
  }

  function pressPart(key: string, focus: string): void {
    view = { ...view, part: view.part === key ? null : key };
    render(focus);
  }

  /** One listener for every press on the screen's body. */
  function onPress(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    if (target === null) return;
    const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'plaques') return toPlaques();
    const chip = target.closest<HTMLElement>('.st-chip[data-part]');
    if (chip !== null) return pressPart(chip.dataset.part ?? '', `chip:${chip.dataset.part ?? ''}`);
    const piece = view.mode === 'rods' ? target.closest<HTMLElement>('button.st-seg[data-part]') : null;
    if (piece !== null) return pressPart(piece.dataset.part ?? '', piece.dataset.focus ?? '');
    const seat = target.closest<HTMLElement>('.st-seat[data-seat]');
    if (seat !== null) {
      const id = Number(seat.dataset.seat);
      if (view.mode === 'plaques') return openRods(id);
      return pickSeat(id);
    }
    // The dark ground between the rods goes back to the plaques.
    if (view.mode === 'rods' && target.closest('.st-field') !== null && target.closest('.st-tools') === null) toPlaques();
  }

  /** Takes a key away from the board and the shell. */
  function claim(event: KeyboardEvent): true {
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  /**
   * The keys this screen answers beyond the shell's. Escape in the rods goes
   * back to the plaques; on the plaques it is left to the shell, which closes
   * the screen. In the rods the
   * up and down arrows change the empire and the left and right arrows change
   * the part. On the plaques the left and right arrows move between plaques.
   */
  function onKey(event: KeyboardEvent): boolean {
    if (event.key === 'Escape') {
      if (view.mode === 'rods') {
        toPlaques();
        return claim(event);
      }
      return false;
    }
    if (page === null || event.altKey || event.ctrlKey || event.metaKey) return false;
    const order = page.columns.map((column) => column.playerId);
    if (view.mode === 'plaques') {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return false;
      const active = focusKeyNow();
      const now = active?.startsWith('plaque:') === true ? order.indexOf(Number(active.slice('plaque:'.length))) : -1;
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = order[now < 0 ? 0 : (now + step + order.length) % order.length];
      if (next === undefined) return false;
      body.querySelector<HTMLElement>(`[data-focus="plaque:${next}"]`)?.focus({ preventScroll: true });
      return claim(event);
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const now = order.indexOf(view.seat ?? -1);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = order[(Math.max(0, now) + step + order.length) % order.length];
      if (next !== undefined) pickSeat(next);
      return claim(event);
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const live = liveParts(page);
      if (live.length === 0) return false;
      const now = view.part === null ? -1 : live.indexOf(view.part);
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = live[now < 0 ? (step > 0 ? 0 : live.length - 1) : (now + step + live.length) % live.length]!;
      const seat = view.seat ?? -1;
      view = { ...view, part: next };
      const own = body.querySelector(`[data-focus="seg:${seat}:${CSS.escape(next)}"]`) !== null;
      render(own ? `seg:${seat}:${next}` : `chip:${next}`);
      return claim(event);
    }
    return false;
  }

  body.addEventListener('click', onPress);
  // The star between the two rules on a plaque: the card corners' own star.
  body.style.setProperty('--st-star-mark', `url("${orderFaceMarkUri('star')}")`);

  /** The faces and the labels are measured again when the window changes size. */
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => scheduleLayout()) : null;
  resize?.observe(sheet);

  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    trigger,
    doors: options.doors,
    draw: () => render(),
    onOpen: () => options.onOpen?.(),
    // A fresh visit starts on the plaques.
    onShow: () => {
      view = plaquesView();
    },
    onClose: () => {
      view = plaquesView();
    },
    onKey,
    onDispose: () => {
      body.removeEventListener('click', onPress);
      body.style.removeProperty('--st-star-mark');
      resize?.disconnect();
      if (layoutFrame !== undefined) window.cancelAnimationFrame(layoutFrame);
      if (moveTimer !== undefined) window.clearTimeout(moveTimer);
      band.remove();
      strip.remove();
      resultLine.remove();
      tierLineNode.remove();
      doors.remove();
    },
  });

  return {
    get isOpen(): boolean {
      return shell.isOpen;
    },
    open: shell.open,
    close: shell.close,
    toggle: shell.toggle,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

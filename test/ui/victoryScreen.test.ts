/**
 * **The Standings**: `docs/flags.md` item (uuuuu), and the screen of the
 * rulings of 2026-11-25 and 2026-11-26 (the plaques, the rods, one part for
 * "Cards in play").
 *
 * No jsdom in this suite (`controls.test.ts`'s note), which is why the screen
 * is a pure fold above the DOM: what can be quietly wrong here is which seat
 * leads, how the lines of the score become the parts of a rod, whether a rod is
 * the fold of its score, what the line under the title and the line at the foot
 * say, and whether the doors and keys are the ones the game already has. Every
 * one of those is a value or a line of source.
 */

import { describe, expect, it } from 'vitest';

import { type ScoreLine, explainScore, foldScore, opusBuildingId } from '../../src/sim/score';
import { RULES } from '../../src/sim/rulesData';
import { seatName } from '../../src/sim/leaderData';
import { buildingDef } from '../../src/sim/buildingData';
import type { BeadCardId } from '../../src/sim/beadData';
import { bumpRevision, playerById, realPlayers } from '../../src/sim/state';
import {
  CARDS_IN_PLAY,
  CARDS_KEY,
  headText,
  isCardsInPlayLine,
  knownLineLabels,
  lineShortName,
  liveParts,
  opusCity,
  opusName,
  partBrief,
  partEquation,
  partTop,
  plaquesView,
  rodShare,
  seatTitle,
  standingsParts,
  standingsSay,
  victoryHead,
  victoryPage,
  weightText,
  wonByOpus,
} from '../../src/ui/victoryScreen';
import { LEADER_PORTRAITS, LEADER_PORTRAIT_FACES, leaderPortraitFace } from '../../src/ui/leaderPortraits';
import { SCREEN_BANDS, screenBand } from '../../src/ui/screenBands';
import { endingPaintingUrl } from '../../src/ui/endingPaintings';
import { rosterFor } from '../../src/ui/gameSetup';
import { seatLeaders } from '../../src/ui/leaderSelect';
import { found, game } from '../sim/statecraftHelpers';
import { newGame } from '../sim/newGameHelpers';
import { uiSource } from './sourceHelpers';

/** The bead the Opus row mints on completion, read off the row as the game reads it. */
function goldenBeadId(): BeadCardId {
  const grant = (buildingDef(opusBuildingId()!).onComplete ?? []).find((entry) => entry.grant === 'bead');
  if (grant === undefined || grant.grant !== 'bead') throw new Error('the Opus mints no bead');
  return grant.bead;
}

function bench() {
  const { state } = game();
  found(state, 0);
  bumpRevision(state);
  return state;
}

describe('the standings page', () => {
  it('tells a fallen empire that it has fallen', () => {
    const state = bench();
    state.players[0]!.eliminated = true;
    expect(headText(victoryHead(state, 0))).toBe('Your last city is lost, and your empire has fallen. The others play on.');
  });

  it('gives every row of every column one line of the reading', () => {
    const state = bench();
    const page = victoryPage(state, 0);
    expect(page.columns).toHaveLength(realPlayers(state).length);
    const reading = explainScore(state, 0);
    // The rows *are* the reading's lines: same labels, same order, same weights.
    expect(page.labels).toEqual(reading.map((line) => line.label));
    expect(page.weights).toEqual(reading.map((line) => line.weight));
    for (const column of page.columns) {
      expect(column.lines.map((line) => line.label)).toEqual(page.labels);
      // And the foot is the fold of the column above it, never a second sum.
      expect(column.total).toBe(foldScore(column.lines));
    }
  });

  it('reads the weights off the sheet rather than out of the drawing', () => {
    const state = bench();
    const page = victoryPage(state, 0);
    const at = page.labels.indexOf('Towns held');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(page.weights[at]).toBe(RULES.score.perTown);
  });

  it('prints a fractional weight as the rules write it, never rounded to nought', () => {
    expect(weightText(RULES.score.perTown)).toBe(`× ${RULES.score.perTown}`);
    expect(weightText(RULES.score.perDeckYield.food)).toBe(`× ${RULES.score.perDeckYield.food}`);
    expect(weightText(0.02)).toBe('× 0.02');
  });

  it('orders the columns by their own fold, and marks the local seat', () => {
    const state = bench();
    const page = victoryPage(state, 0);
    for (let at = 1; at < page.columns.length; at += 1) {
      expect(page.columns[at - 1]!.total).toBeGreaterThanOrEqual(page.columns[at]!.total);
    }
    expect(page.columns.filter((column) => column.you)).toHaveLength(1);
    expect(page.columns.find((column) => column.you)!.playerId).toBe(0);
    // The wild never has a column — `realPlayers` is the register for who counts.
    for (const column of page.columns) {
      expect(playerById(state, column.playerId)!.barbarian).toBe(false);
    }
  });

  it('says that no empire has finished the work until somebody has won', () => {
    const state = bench();
    const head = victoryHead(state, 0);
    expect(head.won).toBe(false);
    expect(headText(head)).toContain(opusName());
    // The work's name is its own piece, so the sheet can set it in red.
    expect(head.parts.filter((part) => part.work === true).map((part) => part.text)).toEqual([opusName()]);
  });

  it('names the winner, the work and its town: "yours" to the winner, "theirs" to the rest', () => {
    const state = bench();
    const town = found(state, 1);
    town.buildings.push(opusBuildingId()!);
    state.players[1]!.beads.push({ id: goldenBeadId(), kind: 'grant', family: 'culture', turn: state.turn });
    state.winnerId = 1;
    bumpRevision(state);
    expect(wonByOpus(state)).toBe(true);
    expect(opusCity(state, 1)?.id).toBe(town.id);

    const mine = victoryHead(state, 1);
    const theirs = victoryHead(state, 0);
    expect(mine.won).toBe(true);
    expect(headText(mine)).toBe(`You finished ${opusName()} in ${town.name}. The game is yours.`);
    expect(headText(theirs)).toBe(
      `${seatTitle(state, 1)} finished ${opusName()} in ${town.name}. The game is theirs.`,
    );
    // Words only: the figures live in the table (hard rule 7).
    expect(headText(theirs)).not.toMatch(/\d/);

    const page = victoryPage(state, 0);
    expect(page.columns.filter((column) => column.winner)).toHaveLength(1);
    expect(page.columns.find((column) => column.winner)!.playerId).toBe(1);
  });

  it('says "the last empire standing" for a game won without the Opus', () => {
    const state = bench();
    state.winnerId = 1;
    bumpRevision(state);
    // No golden bead on the winner's rod: the Opus did not close this game.
    expect(wonByOpus(state)).toBe(false);
    expect(headText(victoryHead(state, 1))).toBe('Yours is the last empire standing. The game is yours.');
    expect(headText(victoryHead(state, 0))).toBe(
      `${seatTitle(state, 1)} is the last empire standing. The game is theirs.`,
    );
    expect(seatTitle(state, 1)).toContain(seatName(state, 1));
  });
});

/** A line as `explainScore` writes one, for the folds that read lines alone. */
function scoreLine(label: string, count: number, weight: number, voice?: string): ScoreLine {
  const line: ScoreLine = { label, count, weight, value: Math.floor(count * weight) };
  // Any key: the grouping reads that a marker is there, never which one.
  if (voice !== undefined) (line as { voice?: string }).voice = voice;
  return line;
}

/** Six seats with figures at their tables, each with one town of a different size. */
function sixSeats() {
  const state = newGame({ seed: 4, sizeName: 'standard', players: seatLeaders(rosterFor(6), 'sejongTheGreat', 4), barbarians: true });
  const seats = realPlayers(state);
  seats.forEach((player, at) => {
    const town = found(state, player.id);
    // Sizes out of seat order, so the standings are not the roster.
    town.population = [3, 9, 1, 7, 5, 2][at] ?? 1;
  });
  bumpRevision(state);
  return state;
}

/** Every string a part, a legend row or a foot line can print. */
function printedWords(state: ReturnType<typeof sixSeats>): string[] {
  const page = victoryPage(state, 0);
  const words: string[] = [headText(page.head), page.tier];
  for (const entry of page.legend) words.push(entry.name);
  for (const column of page.columns) {
    words.push(column.name);
    for (const part of column.parts) words.push(part.name, part.label, partEquation(part), partBrief(part));
  }
  const seat = page.columns[0]!.playerId;
  for (const part of [null, ...page.legend.map((entry) => entry.key)]) {
    const say = standingsSay(page, { mode: 'rods', seat, part });
    words.push(say.lead ?? '', say.text, say.figure ?? '', ...say.items.flatMap((item) => [item.name, item.figure]));
  }
  return words;
}

describe('the plaques and the rods', () => {
  it('puts the six plaques in rank order, highest score first', () => {
    const state = sixSeats();
    const page = victoryPage(state, 0);
    expect(page.columns).toHaveLength(6);
    page.columns.forEach((column, at) => {
      expect(column.rank).toBe(at);
      expect(column.total).toBe(foldScore(column.lines));
      const next = page.columns[at + 1];
      if (next === undefined) return;
      // Highest first; the seat id breaks a tie.
      expect(column.total > next.total || (column.total === next.total && column.playerId < next.playerId)).toBe(true);
    });
    // The longest rod is first place's score.
    expect(page.top).toBe(page.columns[0]!.total);
    // Different sizes really did reorder the seats.
    expect(page.columns.map((column) => column.playerId)).not.toEqual(realPlayers(state).map((player) => player.id));
    // The plaques are drawn off the columns, in their order.
    const screen = uiSource('victoryScreen.ts');
    expect(screen).toContain('for (const column of at.columns) row.append(rods ? rodRowNode(state, at, column) : plaqueNode(state, at, column));');
  });

  it('folds every marked line into one part, whatever the marker says', () => {
    const lines = [
      scoreLine('Towns held', 7, 12),
      scoreLine('Citizens', 40, 4),
      scoreLine('Food from cards in play', 4634, 0.02, 'food'),
      scoreLine('Gold from cards in play', 498, 0.02, 'gold'),
      // The three another agent adds for the sources in play, and one nobody has written yet.
      scoreLine('Renown from sources in play', 900, 0.04, 'renown'),
      scoreLine('Happiness from sources in play', 120, 0.2, 'happiness'),
      scoreLine('Authority from sources in play', 75, 0.2, 'authority'),
      scoreLine('Something later', 10, 1, 'somethingLater'),
    ];
    expect(lines.filter(isCardsInPlayLine)).toHaveLength(6);
    const parts = standingsParts(lines);
    expect(parts.map((part) => part.key)).toEqual(['towns', 'citizens', CARDS_KEY]);
    const cards = parts[2]!;
    expect(cards.cards).toBe(true);
    expect(cards.label).toBe(CARDS_IN_PLAY);
    expect(cards.lines.map((line) => line.label)).toEqual(lines.slice(2).map((line) => line.label));
    expect(cards.value).toBe(lines.slice(2).reduce((sum, line) => sum + line.value, 0));
    // The fold of the parts is the fold of the lines.
    expect(parts.reduce((sum, part) => sum + part.value, 0)).toBe(foldScore(lines));
  });

  it('stands the one part where the first marked line stood', () => {
    const lines = [
      scoreLine('Towns held', 1, 12),
      scoreLine('Faith from cards in play', 100, 0.02, 'faith'),
      scoreLine('Technologies', 4, 6),
      scoreLine('Renown from sources in play', 50, 0.04, 'renown'),
    ];
    expect(standingsParts(lines).map((part) => part.key)).toEqual(['towns', CARDS_KEY, 'techs']);
  });

  it('makes each part the sum of its lines, and each rod the fold of the score', () => {
    const state = sixSeats();
    for (const column of victoryPage(state, 0).columns) {
      const marked = column.lines.filter(isCardsInPlayLine);
      expect(column.parts.filter((part) => part.cards)).toHaveLength(marked.length > 0 ? 1 : 0);
      expect(column.parts).toHaveLength(column.lines.length - marked.length + (marked.length > 0 ? 1 : 0));
      for (const part of column.parts) {
        expect(part.value).toBe(part.lines.reduce((sum, line) => sum + line.value, 0));
      }
      expect(column.parts.reduce((sum, part) => sum + part.value, 0)).toBe(foldScore(column.lines));
      expect(column.total).toBe(foldScore(explainScore(state, column.playerId)));
    }
  });

  it('takes the two lines of a calibrated game as two more parts', () => {
    const state = sixSeats();
    const plain = standingsParts(explainScore(state, 0));
    const lines = explainScore(state, 0, { perDefeat: 3, perArmyStrength: 0.5 });
    const parts = standingsParts(lines);
    expect(parts).toHaveLength(plain.length + 2);
    const keys = parts.map((part) => part.key);
    expect(keys).toContain('defeats');
    expect(keys).toContain('army');
    expect(keys.indexOf('army')).toBeLessThan(keys.indexOf(CARDS_KEY));
    expect(parts.reduce((sum, part) => sum + part.value, 0)).toBe(foldScore(lines));
  });

  it('has a look for every unmarked line the reading writes today', () => {
    // A label is words and may be rewritten: this is where that rewrite shows up.
    const state = sixSeats();
    const lines = explainScore(state, 0, { perDefeat: 3, perArmyStrength: 0.5 });
    for (const line of lines.filter((each) => !isCardsInPlayLine(each))) {
      expect(knownLineLabels(), line.label).toContain(line.label);
    }
    for (const part of standingsParts(lines)) expect(part.key.startsWith('line:'), part.label).toBe(false);
    // An unknown line still shows, as its own part under its own words.
    const odd = standingsParts([scoreLine('A line nobody drew', 3, 2)]);
    expect(odd.map((part) => [part.name, part.value])).toEqual([['A line nobody drew', 6]]);
  });

  it('writes a part in figures: count × weight = points, or the value alone for the cards', () => {
    const [citizens, cards] = standingsParts([
      scoreLine('Citizens', 162, 4),
      scoreLine('Food from cards in play', 5806, 0.02, 'food'),
      scoreLine('Production from cards in play', 9595, 0.04, 'production'),
    ]);
    expect(partEquation(citizens!)).toBe('162 × 4 = 648');
    expect(partBrief(citizens!)).toBe('162 × 4');
    expect(partEquation(cards!)).toBe(String(116 + 383));
    expect(partBrief(cards!)).toBe(String(116 + 383));
  });

  it('scales each rod to the highest score, and draws no rod for a table of noughts', () => {
    expect(rodShare(2554, 2554)).toBe(1);
    expect(rodShare(611, 2554)).toBeCloseTo(611 / 2554, 9);
    expect(rodShare(0, 0)).toBe(0);
  });

  it('marks the pressed empire, and names a pressed part in the game’s own words', () => {
    const state = sixSeats();
    const page = victoryPage(state, 0);
    const second = page.columns[1]!;
    // The plaques: what to do, and nothing pressed.
    const rest = standingsSay(page, plaquesView());
    expect(rest).toEqual({ lead: null, figure: null, text: 'Press an empire to see how its score is made.', items: [] });
    // A press on a plaque: the rods, opened on that empire.
    const rods = standingsSay(page, { mode: 'rods', seat: second.playerId, part: null });
    expect(rods.lead).toBe(second.name);
    // A part: its row's own label and what one of it is worth, as a figure.
    const citizens = second.parts.find((part) => part.key === 'citizens')!;
    const said = standingsSay(page, { mode: 'rods', seat: second.playerId, part: 'citizens' });
    expect(said.lead).toBe(citizens.label);
    expect(said.figure).toBe(`${weightText(citizens.lines[0]!.weight)} each`);
    // "Cards in play" names its sum; its lines are the next test's.
    const cards = standingsSay(page, { mode: 'rods', seat: second.playerId, part: CARDS_KEY });
    expect(cards.lead).toBe(CARDS_IN_PLAY);
    expect(cards.figure).toBe(String(second.parts.find((part) => part.key === CARDS_KEY)?.value ?? 0));
    // Each rod prints its own count and points beside it.
    const screen0 = uiSource('victoryScreen.ts');
    expect(screen0).toContain("equation.append(document.createTextNode(`${partBrief(part)} = `));");
    // Numbers stay out of the sentences (hard rule 7): they are in `figure`.
    for (const say of [rest, rods, said, cards]) expect(say.text).not.toMatch(/\d/);
    // The row of the pressed empire is the larger one, in the gilt frame.
    const screen = uiSource('victoryScreen.ts');
    expect(screen).toContain("if (selected) row.classList.add('is-sel');");
    expect(screen).toContain("pick.setAttribute('aria-pressed', String(selected));");
    expect(screen).toContain('if (view.mode === \'plaques\') return openRods(id);');
    const css = uiSource('victoryScreen.css');
    expect(css).toContain('.is-rods .st-seat.is-sel {');
  });

  it('marks the most in a part only where some empire has any', () => {
    const state = sixSeats();
    const page = victoryPage(state, 0);
    const most = partTop(page, 'citizens');
    expect(most).toBe(Math.max(...page.columns.map((column) => column.parts.find((part) => part.key === 'citizens')!.value)));
    // The arrow keys step through the parts somebody has points in.
    for (const key of liveParts(page)) expect(partTop(page, key)).toBeGreaterThan(0);
  });

  it('lists the lines of "Cards in play" in the foot line, since no table shows them now', () => {
    // A line for each source of points, three of them new and one nobody has written yet.
    const lines = [
      scoreLine('Towns held', 7, 12),
      scoreLine('Food from cards in play', 4634, 0.02, 'food'),
      scoreLine('Gold from cards in play', 10, 0.02, 'gold'),
      scoreLine('Renown from cards in play', 900, 0.04, 'renown'),
      scoreLine('Happiness from cards in play', 120, 0.2, 'happiness'),
      scoreLine('Something later', 10, 1, 'somethingLater'),
    ];
    const parts = standingsParts(lines);
    const column = { playerId: 0, name: 'Ada', people: 'Ada', color: '#000', lines, parts, total: foldScore(lines), rank: 0, you: true, winner: false };
    const page = { ...victoryPage(sixSeats(), 0), columns: [column], legend: parts.map((part) => ({ key: part.key, name: part.name })), top: column.total };
    const say = standingsSay(page, { mode: 'rods', seat: 0, part: CARDS_KEY });
    const cards = parts.find((part) => part.cards)!;
    // The part by name, and its sum.
    expect(say.lead).toBe(CARDS_IN_PLAY);
    expect(say.figure).toBe(String(cards.value));
    // Each line that paid points, by its short name; a line worth nothing is left out.
    expect(say.items).toEqual([
      { name: 'Food', figure: '92' },
      { name: 'Renown', figure: '36' },
      { name: 'Happiness', figure: '24' },
      { name: 'Something later', figure: '10' },
    ]);
    expect(say.items.reduce((sum, item) => sum + Number(item.figure), 0)).toBe(cards.value);
    expect(lineShortName('Faith from cards in play')).toBe('Faith');
    // A part with nothing in it says so in words.
    const empty = standingsParts([scoreLine('Food from cards in play', 0, 0.02, 'food')]);
    const bare = { ...column, lines: [], parts: empty, total: 0 };
    const none = standingsSay({ ...page, columns: [bare] }, { mode: 'rods', seat: 0, part: CARDS_KEY });
    expect(none.items).toEqual([]);
    expect(none.figure).toBe('0');
    expect(none.text).not.toMatch(/\d/);
  });

  it('prints no raw keyword reference anywhere', () => {
    for (const words of printedWords(sixSeats())) expect(words).not.toContain('[[');
  });
});

describe('the screen’s look', () => {
  it('opens on a band behind one asset key, with the win painting standing in', () => {
    expect(SCREEN_BANDS.standings.url).toBe(endingPaintingUrl(true));
    expect(screenBand('standings').standIn).toBe(true);
    const screen = uiSource('victoryScreen.ts');
    expect(screen).toContain("const bandArt = screenBand('standings');");
    expect(screen).toContain("bandPicture.loading = 'lazy';");
    expect(screen).toContain("bandPicture.decoding = 'async';");
    // Flat lapis until the painting has loaded.
    const css = uiSource('victoryScreen.css');
    const band = css.slice(css.indexOf('.st-band {'), css.indexOf('.st-band-picture {'));
    expect(band).toContain('background: var(--deep-lapis);');
  });

  it('knows where the face is in every leader portrait', () => {
    expect(Object.keys(LEADER_PORTRAIT_FACES).sort()).toEqual([...LEADER_PORTRAITS].sort());
    for (const id of LEADER_PORTRAITS) {
      const face = leaderPortraitFace(id);
      expect(face.x, id).toBeGreaterThan(0);
      expect(face.x, id).toBeLessThan(1);
      expect(face.y, id).toBeGreaterThan(0);
      expect(face.y, id).toBeLessThan(1);
    }
  });

  it('sets its text in the size tokens, never in plain pixels', () => {
    const css = uiSource('victoryScreen.css').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of css.matchAll(/(?:font-size|font)\s*:\s*([^;]+);/g)) {
      expect(match[1], match[0]).not.toMatch(/\d(px|rem)\b/);
    }
  });

  it('moves between the plaques and the rods in 250 ms at most, and at once with less motion', () => {
    const screen = uiSource('victoryScreen.ts');
    const ms = Number(/const MOVE_MS = (\d+);/.exec(screen)?.[1]);
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThanOrEqual(250);
    expect(screen).toContain("const before = move && !stillMotion() ? seatRects() : null;");
    expect(uiSource('victoryScreen.css')).toContain('@media (prefers-reduced-motion: reduce)');
  });
});

describe('the sheet itself', () => {
  const screen = uiSource('victoryScreen.ts');

  it('is on the shared frame, with no copy of the contract', () => {
    expect(screen).toContain('createModalShell({');
    expect(screen).not.toContain("window.addEventListener('keydown'");
    // The keyboard goes back to the door that opened it.
    expect(screen).toContain('trigger');
  });

  it('carries both journeys, and neither is a second one of its own', () => {
    // Continue playing is the shell's own close: one door, four ways in.
    expect(screen).toContain("stay.textContent = 'Continue playing';");
    expect(screen).toContain('stay.addEventListener(\'click\', () => shell.close());');
    expect(screen).toContain("title.textContent = 'Back to the title';");
    expect(screen).toContain('options.toTitle();');
    const main = uiSource('main.ts');
    expect(main).toContain('toTitle: () => showLanding(),');
  });

  it('keeps every control, with its key, and adds the ways between the views', () => {
    // The two doors beside the result line, the Abacus's door with its key and the ×.
    expect(screen).toContain("stay.textContent = 'Continue playing';");
    expect(screen).toContain("title.textContent = 'Back to the title';");
    const html = uiSource('index.html');
    const sheet = html.slice(html.indexOf('id="victory-overlay"'));
    const header = sheet.slice(0, sheet.indexOf('</header>'));
    expect(header).toContain('aria-keyshortcuts="A"');
    expect(header).toContain('<kbd>A</kbd>');
    expect(header).toContain('id="victory-close"');
    // The full reckoning is ruled out (2026-11-26): no door to it and no table.
    expect(screen).not.toContain('Show the full reckoning');
    expect(screen).not.toContain("element('table'");
    // The way back to the plaques, with its key.
    expect(screen).toContain("document.createTextNode('← The plaques'), element('kbd', 'st-kbd', 'Esc')");
    // The doors are added to the fixed head once and taken out by `dispose`.
    expect(screen).toContain('header.insertBefore(doors, abacus ?? closeButton);');
    expect(screen).toContain('doors.remove();');
  });

  it('goes back to the plaques on Escape, and leaves the last Escape to the shell', () => {
    const onKey = screen.slice(screen.indexOf('function onKey('), screen.indexOf("body.addEventListener('click', onPress);"));
    const escape = onKey.slice(onKey.indexOf("if (event.key === 'Escape') {"), onKey.indexOf('if (page === null'));
    // The rods go back to the plaques; on the plaques the shell closes the screen.
    expect(escape).toContain("if (view.mode === 'rods') {\n        toPlaques();");
    expect(escape).toContain('return false;');
    expect(escape).not.toContain('reckoning');
    // The arrow keys move between the empires and the parts.
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) expect(onKey).toContain(`'${key}'`);
    // Through the shell's own key hook, so its one window listener is the only one.
    expect(screen).toContain('    onKey,\n');
    // A press on the dark ground between the rods also goes back to the plaques.
    expect(screen).toContain("if (view.mode === 'rods' && target.closest('.st-field') !== null && target.closest('.st-tools') === null) toPlaques();");
  });

  it('is raised by the decided game, the corner panel’s Standings mark and S', () => {
    // The dock's sixth door until batch UX1, the bar's Standings tab until
    // batch SS2b, and the corner panel's Standings mark since, which the sheet
    // gives the keyboard back to.
    const main = uiSource('main.ts');
    expect(main).toContain('victory = createVictoryScreen({');
    expect(main).toContain('trigger: quickStandingsButton,');
    expect(main).toContain("case 's': victory?.open(); break;");
    expect(main).toContain('standings: () => victory?.open(),');
    expect(main).toContain("onOpen: () => screens.opening('standings'),");
    expect(main).not.toContain('hudDock.standingsButton');
  });

  it('carries the Abacus’s door in its header, since the Abacus left the bar', () => {
    const html = uiSource('index.html');
    const sheet = html.slice(html.indexOf('id="victory-overlay"'));
    const header = sheet.slice(0, sheet.indexOf('</header>'));
    expect(header).toContain('id="victory-abacus"');
    expect(header).toContain('aria-controls="abacus-overlay"');
    // The button is the Abacus screen's trigger, and the Abacus shuts this
    // sheet as it opens, so closing the Abacus lands on the Standings tab.
    // Since batch UX2 the shutting is the screen registry's: the Abacus is a
    // screen, and opening a screen closes the other screens, the standings
    // among them.
    const main = uiSource('main.ts');
    expect(main).toContain('trigger: victoryAbacusButton,');
    const abacus = main.slice(main.indexOf('abacus = createAbacusScreen({'));
    const onOpen = abacus.slice(abacus.indexOf('onOpen:'), abacus.indexOf('onChooseWager:'));
    expect(onOpen).toContain("screens.opening('abacus')");
    expect(main).toContain("screens.register(held('abacus', 'screen', () => abacus));");
    expect(main).toContain("screens.register(held('standings', 'screen', () => victory));");
    // And `A` still opens it from anywhere.
    expect(main).toContain('onToggleAbacus: () => abacus?.toggle(),');
  });

  it('has replaced the modal it was written to replace', () => {
    // The module is gone from the tree, its markup with it, and nothing still
    // calls the news shape it took.
    expect(() => uiSource('victoryModal.ts')).toThrow();
    const main = uiSource('main.ts');
    expect(main).not.toContain('createVictoryModal');
    expect(main).not.toContain('victory?.show({');
    const html = uiSource('index.html');
    expect(html).toContain('id="victory-body"');
    expect(html).toContain('id="victory-close"');
    // And it wears the cap rule's own class, like every other sheet on the
    // frame (CLAUDE.md's H5 rule).
    const overlay = html.slice(html.indexOf('id="victory-overlay"'));
    expect(overlay.slice(0, 200)).toContain('class="statecraft-overlay"');
  });
});

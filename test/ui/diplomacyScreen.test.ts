/**
 * The Diplomacy screen: every empire, where this seat stands with each, and the
 * two verbs that change it.
 *
 * `test/sim/war.test.ts` covers the rules; this covers the surface, and what a
 * surface can be *quietly* wrong about is its own:
 *
 *   1. **Which relation a row claims.** Peace, war and truce are exclusive and
 *      each has one sentence, so a row that said "at peace" through a truce
 *      would be offering a button the reducer refuses.
 *   2. **Which verb it offers, and why it is greyed.** Both come out of the
 *      simulation's own gates (`declareWarError`, `proposePeaceError`,
 *      `withdrawPeaceError`), so an offered button is a command the reducer
 *      takes — this interface's bargain everywhere a gate exists.
 *   3. **What the offer line says.** The peace mechanism has one surprising
 *      half — an offer stands and nothing happens until both do — and this is
 *      the one place the screen has to *explain* rather than report.
 *   4. **Who is on the sheet at all**: `diplomaticSeats`, so the wild and the
 *      fallen are not, and this file has no roster filter of its own.
 *   5. **Who you have met.** The user's ruling of 2026-09-03: an empire appears
 *      only once you have seen its land, its town or its pieces — or signed
 *      something with it; and, since 2026-09-04, a meeting is **permanent**
 *      (`Player.metSeats`, written the first time a seat is seen). The reading
 *      is `hasMetSeat` (`src/sim/diplomacy.ts`) — the register first, then the
 *      four board clauses that backfill it — and the sheet applies it through
 *      `metDiplomacyRows`. A gate this quiet is exactly the kind a surface can
 *      be wrong about in both directions: an empire nobody has met on the sheet
 *      is a leak, and an empire that has declared war left off it is a peace a
 *      player cannot sue for.
 *
 *   6. **The second pass of 2026-11-26** (`docs/flags.md`, "Foreign courts
 *      and Caravans: the user's comments on the second pass"): the list of
 *      courts puts an offer first and the sheet opens on it; while their offer
 *      is open there are no shelves; Accept and Deny send the right commands
 *      and the result prints on the paper; the shelves keep each kind under
 *      its heading with Towns last; the offer and your proposal have different
 *      grounds; Deals in force lists accepted deals only, with one way back;
 *      no raw keyword ref reaches the screen; the listeners go with the sheet.
 *
 * No jsdom in this suite (see `controls.test.ts`), so the sheet itself is not
 * rendered: what is covered is the pure half — every decision above is a
 * function — and, through the source exactly as `seatRoster.test.ts` reads its
 * rule, the wirings that span files.
 */

import { describe, expect, it } from 'vitest';
import { braceBody, uiSource } from './sourceHelpers';

import { applyCommand } from '../../src/sim/commands';
import { foundCityAt } from '../../src/sim/cities';
import { hasMetSeat } from '../../src/sim/diplomacy';
import { createMap, getTileAt, tileIndex } from '../../src/sim/map';
import { type City, type GameState, createUnit, bumpRevision, realPlayers } from '../../src/sim/state';
import { closeWar, openWar } from '../../src/sim/wars';
import {
  EXPLORED,
  isVisibleTo,
  recomputeVisibility,
  resetVisibility,
} from '../../src/sim/visibility';
import { RULES } from '../../src/sim/rulesData';
import {
  COURT_WORDS,
  GOODS_HEADINGS,
  PAPER_KINDS,
  SHELF_KINDS,
  WAR_CONFIRM_WORDS,
  agreedSentence,
  chosenCourt,
  courtStrip,
  dealPanel,
  dealsInForce,
  declareConfirm,
  diplomacyRows,
  metDiplomacyRows,
  offerWaiting,
  paperGroups,
  peaceButtonLabel,
  relationSentence,
  rosterNote,
  shortName,
  stripStep,
  tableView,
  termsWords,
  townGroups,
  townMatches,
} from '../../src/ui/diplomacyScreen';
import { recordWarLoss } from '../../src/sim/warLosses';
import { newGame } from '../sim/newGameHelpers';

function bench(seats = 2, wild = false): GameState {
  const colors = ['#a00', '#00a', '#0a0'];
  const state = newGame({
    seed: 3,
    sizeName: 'duel',
    ...(wild ? { barbarians: true } : {}),
    players: Array.from({ length: seats }, (_unused, index) => ({
      name: ['Ada', 'Bors', 'Cyra'][index]!,
      color: colors[index]!,
      isHuman: true,
    })),
  });
  state.map = createMap({ width: 12, height: 8, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(12 * 8).fill(null);
  state.units = [];
  state.cities = [];
  return state;
}

describe('the sheet’s rows', () => {
  it('lists every other real empire and nobody else', () => {
    const state = bench(3, true);
    const rows = diplomacyRows(state, 0);
    expect(rows.map((row) => row.playerId)).toEqual([1, 2]);
    // The wild has no seat at any table and never appears.
    expect(rows.some((row) => row.name === 'Barbarians')).toBe(false);
  });

  it('drops an empire that is gone', () => {
    const state = bench(3);
    state.players[2]!.eliminated = true;
    expect(diplomacyRows(state, 0).map((row) => row.playerId)).toEqual([1]);
  });

  it('reads peace, war and truce as three exclusive relations', () => {
    const state = bench();
    expect(diplomacyRows(state, 0)[0]!.relation).toBe('peace');
    expect(diplomacyRows(state, 0)[0]!.status).toBe('At peace');

    state.turn = 41;
    openWar(state, 0, 1);
    const atWarRow = diplomacyRows(state, 0)[0]!;
    expect(atWarRow.relation).toBe('war');
    expect(atWarRow.since).toBe(41);
    expect(atWarRow.status).toContain('41');

    closeWar(state, 0, 1);
    const truced = diplomacyRows(state, 0)[0]!;
    expect(truced.relation).toBe('truce');
    expect(truced.truceLeft).toBe(RULES.war.truceTurns);
    expect(truced.status).toContain(String(RULES.war.truceTurns));
  });

  it('greys the declare button with the reducer’s own sentence', () => {
    const state = bench();
    expect(diplomacyRows(state, 0)[0]!.declareError).toBeNull();
    openWar(state, 0, 1);
    expect(diplomacyRows(state, 0)[0]!.declareError).toContain('already at war');
    closeWar(state, 0, 1);
    expect(diplomacyRows(state, 0)[0]!.declareError).toContain('holds');
  });

  it('offers no peace where there is no war to sue over', () => {
    const state = bench();
    expect(diplomacyRows(state, 0)[0]!.peaceError).toContain('not at war');
  });

  it('shows both sides’ offers, and flips its own button to a withdrawal', () => {
    const state = bench();
    openWar(state, 0, 1);
    expect(peaceButtonLabel(diplomacyRows(state, 0)[0]!)).toBe('Offer peace');

    applyCommand(state, { type: 'proposePeace', playerId: 1, targetId: 0 });
    const theirs = diplomacyRows(state, 0)[0]!;
    expect(theirs.theyOffered).toBe(true);
    expect(theirs.weOffered).toBe(false);
    // The one face that matters: their offer standing makes this the button
    // that ends the war, and it says so.
    expect(peaceButtonLabel(theirs)).toBe('Accept peace');

    // Answering it ends the war inside that command (§12), so the row this
    // sheet draws next is a truce and not a war with two flags on it.
    applyCommand(state, { type: 'proposePeace', playerId: 0, targetId: 1 });
    const after = diplomacyRows(state, 0)[0]!;
    expect(after.relation).toBe('truce');
  });

  it('draws our own standing offer, and the war it has not ended yet', () => {
    const state = bench();
    openWar(state, 0, 1);
    applyCommand(state, { type: 'proposePeace', playerId: 0, targetId: 1 });
    const mine = diplomacyRows(state, 0)[0]!;
    expect(mine.weOffered).toBe(true);
    expect(mine.theyOffered).toBe(false);
    expect(peaceButtonLabel(mine)).toBe('Withdraw offer');
    // And the button is still offered, because withdrawing is legal.
    expect(mine.peaceError).toBeNull();
  });
});

describe('no war weariness line (removed 2026-11-23)', () => {
  it('prints nothing about weariness, however the war has gone', () => {
    // The user's ruling of 2026-11-23 (`docs/flags.md`, "Eight simpler rules",
    // item 1): a lost unit or town costs no happiness, so the courts screen has
    // no line for it.
    const state = bench();
    openWar(state, 0, 1);
    recordWarLoss(state, 0, 1, 'town');
    const row = diplomacyRows(state, 0)[0]!;
    expect('weariness' in row).toBe(false);
    expect('weariness' in dealPanel(state, 0, 1)).toBe(false);
    const screen = uiSource('diplomacyScreen.ts');
    expect(screen).not.toMatch(/weariness/i);
    expect(screen).not.toContain('dp-weary');
  });
});

describe('the met gate', () => {
  function town(state: GameState, seat: number, col: number, row: number): City {
    const tile = getTileAt(state.map, col, row);
    if (!tile) throw new Error('no tile');
    return foundCityAt(state, seat, tile);
  }

  /** One of that empire's owned hexes that is not the town square itself. */
  function ownedTileOf(state: GameState, city: City): number {
    const centre = tileIndex(state.map, city.col, city.row);
    const index = state.tileOwner.findIndex(
      (owner, at) => owner === city.id && at !== centre,
    );
    if (index < 0) throw new Error('the town claimed nothing');
    return index;
  }

  it('leaves an empire nobody has seen off the sheet, while the world still knows it', () => {
    const state = bench();
    town(state, 1, 10, 4);
    // The world's own list is unchanged — the gate is a *reading* of it, so a
    // test, a spectator or a bot can still ask about a relation nobody has met.
    expect(diplomacyRows(state, 0).map((row) => row.playerId)).toEqual([1]);
    expect(diplomacyRows(state, 0)[0]!.met).toBe(false);
    expect(metDiplomacyRows(state, 0)).toEqual([]);
    expect(hasMetSeat(state, 0, 1)).toBe(false);
  });

  it('meets an empire whose land is on your chart', () => {
    const state = bench();
    const theirs = town(state, 1, 10, 4);
    const index = ownedTileOf(state, theirs);
    state.visibility[0]![index] = EXPLORED;
    // Remembered ground, not watched ground: the territory layer draws the
    // current owner on any explored hex, so this is what the player can see.
    expect(hasMetSeat(state, 0, 1)).toBe(true);
    expect(metDiplomacyRows(state, 0).map((row) => row.playerId)).toEqual([1]);
  });

  it('meets an empire whose town you remember, and keeps it after the scout goes home', () => {
    const state = bench();
    town(state, 1, 10, 4);
    createUnit(state, 0, 'warrior', 9, 4);
    recomputeVisibility(state, 0);
    expect(state.citySightings[0]!.some((sighting) => sighting.ownerId === 1)).toBe(true);

    // The scout is recalled and every hex it lit is forgotten — the memory of
    // the town is the one thing that survives, and it is enough.
    state.units = [];
    recomputeVisibility(state, 0);
    state.visibility[0] = state.visibility[0]!.map(() => 0);
    expect(hasMetSeat(state, 0, 1)).toBe(true);
  });

  it('meets an empire whose piece is under your eye — and keeps it when it goes', () => {
    const state = bench();
    createUnit(state, 0, 'warrior', 4, 4);
    const theirs = createUnit(state, 1, 'warrior', 5, 4);
    recomputeVisibility(state, 0);
    expect(hasMetSeat(state, 0, 1)).toBe(true);

    // The gap this docblock used to name is **closed** (user, 2026-09-04; schema
    // 64): the sighting is written into `Player.metSeats` the turn it happens,
    // so a column that walked past and walked away is still an introduction.
    // The sim's own pins are `test/sim/visibility.test.ts`; this one is the
    // screen's, because the roster is what the ruling was about.
    theirs.col = 11;
    recomputeVisibility(state, 0);
    expect(isVisibleTo(state, 0, theirs.col, theirs.row)).toBe(false);
    expect(hasMetSeat(state, 0, 1)).toBe(true);
    expect(metDiplomacyRows(state, 0).map((row) => row.playerId)).toEqual([1]);
  });

  it('meets an empire that has declared war, so the peace can be sued for', () => {
    const state = bench();
    // Nothing seen, nothing owned: only the war row stands between them.
    openWar(state, 1, 0);
    const rows = metDiplomacyRows(state, 0);
    expect(rows.map((row) => row.playerId)).toEqual([1]);
    expect(rows[0]!.relation).toBe('war');
    expect(rows[0]!.peaceError).toBeNull();
  });

  it('meets an empire that has put a paper on the table', () => {
    const state = bench();
    town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    expect(metDiplomacyRows(state, 0)).toEqual([]);
    state.players[1]!.gold = 50;
    bumpRevision(state);
    applyCommand(state, {
      type: 'proposeDeal',
      playerId: 1,
      targetId: 0,
      give: { gold: 20 },
      take: {},
    } as never);
    expect(state.dealProposals).toHaveLength(1);
    expect(metDiplomacyRows(state, 0).map((row) => row.playerId)).toEqual([1]);
  });
});

describe('the roster’s second line', () => {
  it('says the one thing that must not need a click, and never a figure', () => {
    const state = bench();
    openWar(state, 0, 1);
    applyCommand(state, { type: 'proposePeace', playerId: 1, targetId: 0 });
    const row = diplomacyRows(state, 0)[0]!;
    expect(rosterNote(row)).toBe('They have offered peace.');
    // Counts are marks beside the name, never words in a sentence (rule 7).
    expect(/\d/.test(rosterNote(row) ?? '')).toBe(false);
  });

  it('says nothing at all about a quiet peace', () => {
    const state = bench();
    expect(rosterNote(diplomacyRows(state, 0)[0]!)).toBeNull();
  });
});

describe('the sentences', () => {
  it('names the turn a war opened, and never prints a bare "at war" with one', () => {
    expect(relationSentence('war', 41, 0)).toBe('At war since turn 41');
    expect(relationSentence('war', null, 0)).toBe('At war');
  });

  it('says "one turn" rather than a figure of one, with no dash', () => {
    expect(relationSentence('truce', null, 1)).toBe('Truce, one turn left');
    expect(relationSentence('truce', null, 4)).toBe('Truce, 4 turns left');
  });

  it('asks the confirm card a question with a verb on it, in one plain sentence and no list', () => {
    const request = declareConfirm('Bors');
    expect(request.title).toBe('Declare war on the Bors?');
    expect(request.confirmLabel).toBe('Declare war');
    // Escape and Cancel mean no, so the harmless answer says what it protects.
    expect(request.cancelLabel).toBe('Keep the peace');
    // The user, 2026-11-26: no lead line and no list, only what the war ends.
    expect(request.body).toBe('Your deals end, and all caravans return to their sender.');
    expect(request.body).toBe(WAR_CONFIRM_WORDS.body);
    expect(request.points ?? []).toEqual([]);
    expect(JSON.stringify(request)).not.toContain('This is what follows');
    expect(/\d/.test(request.body)).toBe(false);
    // A grave card, so Enter does not confirm.
    expect(request.tone).toBe('war');
  });
});

describe('the wiring that spans files', () => {
  // The sources come from the suite's shared glob (`sourceHelpers.ts`).
  const source = uiSource;

  it('gives the sheet one door: the Diplomacy mark in the corner panel', () => {
    // The dock's third door until batch UX1, the first of the bar's three tabs
    // until batch SS2b, and the corner panel's first mark since. The mark is
    // markup, so it cannot be built and never mounted.
    const html = source('index.html');
    const quick = html.slice(html.indexOf('id="empire-quick"'), html.indexOf('id="empire-drawer"'));
    expect(quick).toContain('id="quick-diplomacy" class="quick-button is-diplomacy"');
    expect(quick).toContain('aria-controls="diplomacy-overlay"');
    expect(source('topBar.ts')).not.toContain('diplomacyTab');
    // The dock is gone (batch UX3), and the open card's rows carry no second door.
    expect(html).not.toMatch(/id="(hud-dock|drawer)-diplomacy"/);
  });

  it('opens the sheet from that mark, through the same door `W` uses', () => {
    const main = source('main.ts');
    // The mark and `W` open the sheet, and the sheet's own opening closes
    // whatever else is up (the screen registry, batch UX2).
    expect(main).toContain('diplomacy: () => diplomacy?.open(),');
    expect(main).toContain('case \'w\': diplomacy?.open();');
    expect(main).toContain("onOpen: () => screens.opening('diplomacy'),");
    // The sheet gives the keyboard back to the mark.
    expect(main).toContain('trigger: quickDiplomacyButton,');
  });

  it('sends every write as a command, and never touches the state itself', () => {
    const screen = source('diplomacyScreen.ts');
    expect(screen).not.toContain('applyCommand');
    expect(screen).not.toContain('dispatch(');
    // And never the platform's own dialog — `confirmCard.ts`'s standing rule,
    // which `confirmCard.test.ts` pins across the whole of `src/ui`. The
    // confirm step is handed in as `askConfirm`, so this file has no opinion
    // about where the card lives.
    // `row.people` and not `row.name`: a war is declared on a *country*
    // (`seatPeople`, `docs/flags.md` (ppppp)), and the card reads "the Inca".
    expect(screen).toContain('askConfirm(declareConfirm(row.people)');
    // The card names no count, so the row carries no war consequences.
    expect(screen).not.toContain('warConsequences');
  });

  it('asks the audience through an option, and never imports the bot', () => {
    const screen = source('diplomacyScreen.ts');
    // §12's whole seam: the answer is the empire's own command, dispatched by
    // `main.ts` through the driver's funnel, and what crosses into this file is
    // a sentence. A screen that reached for the AI itself would be a screen that
    // could answer for a seat nobody asked.
    expect(screen).not.toContain("from '../ai/");
    expect(screen).toContain('askAudience');
    expect(screen).toContain('askCounter');
    const main = source('main.ts');
    // On this thread when there is no bot worker, and through the worker's
    // client otherwise, which falls back to the same call (`botTwin.ts`).
    expect(main).toContain('answerAudience(game, options)');
    expect(main).toContain('botTwin.audience(() => game, options)');
    expect(main).toContain('counterTerms(game.state, targetId, asker, give, take, ctx)');
  });

  it('closes every other surface when it opens, and is closed by the sweep', () => {
    // Both halves are the screen registry's (batch UX2): the sheet tells it
    // when it opens, and its registration is what the sweep closes.
    const main = source('main.ts');
    expect(main).toContain("onOpen: () => screens.opening('diplomacy'),");
    expect(main).toContain("screens.register(held('diplomacy', 'screen', () => diplomacy));");
    expect(main).toContain('gameDisposers.push(() => diplomacy?.dispose());');
  });
});

describe('the sheet\'s frame (the second pass, 2026-11-26)', () => {
  const css = Object.values(
    import.meta.glob('../../src/ui/diplomacyScreen.css', { eager: true, query: '?raw', import: 'default' }),
  )[0] as string;
  /** One rule's body, by its exact selector at the start of a line. */
  const rule = (selector: string): string => {
    const at = css.indexOf(`\n${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };

  it('takes the whole window as the dark table, and leaves the shared cap alone', () => {
    expect(rule('#diplomacy-overlay')).toContain('place-items: stretch;');
    const sheet = rule('#diplomacy-overlay .dp-sheet');
    expect(sheet).toContain('width: 100%;');
    expect(sheet).toContain('height: 100%;');
    expect(css).not.toMatch(/(^|\n)\.statecraft-sheet \{/);
    expect(uiSource('index.html')).toContain('<div class="statecraft-sheet dp-sheet">');
    // The head holds the title, the one door the screen paints, and the ×.
    expect(uiSource('index.html')).toContain('<div class="dp-head-acts"></div>');
    expect(uiSource('index.html')).not.toContain('dp-facts');
  });

  it('lays your side, the table, the leader\'s side and the list of courts side by side', () => {
    expect(rule('.dp-room')).toContain('grid-template-columns: var(--dp-side) minmax(0, 1fr) var(--dp-side) var(--dp-rail);');
    expect(rule(".dp-room[data-mode='letter']")).toContain('var(--dp-side-letter) minmax(0, 1fr) var(--dp-side-letter)');
    // Each shelf scrolls by itself.
    expect(rule('.dp-shelf')).toContain('overflow-y: auto;');
    // A long deal scrolls inside the paper, so the controls stay in view.
    expect(rule('.dp-paper .dp-paper-scroll')).toContain('overflow-y: auto;');
    expect(rule('.dp-acts')).toContain('flex: none;');
  });

  it('draws both portraits at one size, never wider than the picture holds', () => {
    const portrait = rule('.dp-seat .dp-portrait');
    expect(portrait).toContain('max-width: 360px;');
    expect(portrait).toContain('aspect-ratio: 3 / 4;');
    // About 14 per cent larger than the mock-up's 66 and 132 (the user,
    // 2026-11-27, docs/flags.md part K: "slightly larger").
    expect(portrait).toContain('width: calc(75 * var(--u));');
    expect(rule("[data-mode='letter'] .dp-seat .dp-portrait")).toContain('width: min(calc(150 * var(--u)), 100%);');
    // One rule for both seats in each state: no rule names one side's portrait.
    expect(css).not.toMatch(/\.is-(you|them)[^{]*\.dp-portrait/);
    const screen = uiSource('diplomacyScreen.ts');
    const draw = braceBody(screen, '  function draw(');
    expect(draw).toContain('you.append(drawSeat(state, seat, true, null));');
    expect(draw).toContain('them.append(drawSeat(state, chosen.playerId, false, chosen));');
  });

  it('sets every size from the role tokens, and stops all motion for reduced motion', () => {
    for (const match of css.matchAll(/font(?:-size)?:[^;]*;/g)) {
      expect(match[0], match[0]).not.toMatch(/\d+px/);
    }
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toMatch(/#diplomacy-overlay \*,[\s\S]*animation: none !important;/);
    // The goods fly to each side only without reduced motion.
    expect(braceBody(uiSource('diplomacyScreen.ts'), '  function draw(')).toContain('if (!still()) flight(chosen.playerId, seat);');
  });

  it('shuts the Deals in force panel on Escape before it shuts the sheet', () => {
    const screen = uiSource('diplomacyScreen.ts');
    expect(screen).toContain("if (event.key === 'Escape' && sidePanel !== null) {");
    expect(screen).toContain('closePanel();\n        return true;');
  });
});

// --- the list of courts, the table and the paper ------------------------------

/** A full lobby is twelve seats (`RULES.game.maxPlayers`), so eleven courts. */
const INKS = ['#a00', '#00a', '#0a0', '#a60', '#606', '#066', '#660', '#600', '#006', '#060', '#333', '#963'];

function table(seats: number, wild = false): GameState {
  const state = newGame({
    seed: 3,
    sizeName: 'duel',
    ...(wild ? { barbarians: true } : {}),
    players: Array.from({ length: seats }, (_unused, index) => ({
      name: `Seat ${index}`,
      color: INKS[index]!,
      isHuman: true,
    })),
  });
  state.map = createMap({ width: 12, height: 8, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(12 * 8).fill(null);
  state.units = [];
  state.cities = [];
  return state;
}

/** Seat 0 has met exactly these seats (the stored register `hasMetSeat` reads first). */
function meet(state: GameState, ids: number[]): void {
  state.players[0]!.metSeats = [...ids].sort((a, b) => a - b);
}

/** Every seat has a town and gold, so a paper can be written. */
function towns(state: GameState): GameState {
  state.players.forEach((player, index) => {
    if (player.barbarian) return;
    foundCityAt(state, player.id, getTileAt(state.map, 1 + index * 3, 4)!);
    player.gold = 200;
  });
  bumpRevision(state);
  return state;
}

const screen = uiSource('diplomacyScreen.ts');

describe('the list of courts', () => {
  it('lists exactly the other real players this seat has met, and never the wild', () => {
    const state = table(3, true);
    const others = (seat: number): number[] =>
      realPlayers(state).filter((player) => player.id !== seat).map((player) => player.id);
    meet(state, others(0));
    expect(courtStrip(state, 0).map((court) => court.playerId)).toEqual(others(0));
    // Seat 1 has met nobody, so its list is empty.
    expect(courtStrip(state, 1)).toEqual([]);
    const wild = state.players.find((player) => player.barbarian)!;
    expect(courtStrip(state, 0).some((court) => court.playerId === wild.id)).toBe(false);
    // A fallen empire has no court to treat with (`diplomaticSeats`).
    state.players[2]!.eliminated = true;
    expect(courtStrip(state, 0).map((court) => court.playerId)).toEqual([1]);
  });

  it('holds eleven courts at a full table, each once', () => {
    const state = table(12);
    meet(state, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    const ids = courtStrip(state, 0).map((court) => court.playerId);
    expect(ids).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(new Set(ids).size).toBe(11);
  });

  it('leaves a court not yet met off the list (the user: "just hide them fully")', () => {
    const state = table(3);
    expect(courtStrip(state, 0)).toEqual([]);
    expect(chosenCourt(courtStrip(state, 0), 1)).toBeNull();
    // A war is a meeting (the relation clause), and the court says so.
    state.turn = 41;
    openWar(state, 1, 0);
    const after = courtStrip(state, 0);
    expect(after.map((court) => court.playerId)).toEqual([1]);
    expect(after[0]!.label).toBe(`${after[0]!.row.name}, at war since turn 41`);
    expect(after[0]!.status).toBe('at war');
  });

  it('puts a court with an offer waiting first, and the sheet opens on it', () => {
    const state = towns(table(4));
    meet(state, [1, 2, 3]);
    expect(courtStrip(state, 0).map((court) => court.playerId)).toEqual([1, 2, 3]);
    expect(applyCommand(state, { type: 'proposeDeal', playerId: 3, targetId: 0, give: { gold: 20 }, take: {} } as never).ok).toBe(true);
    const strip = courtStrip(state, 0);
    expect(strip.map((court) => court.playerId)).toEqual([3, 1, 2]);
    expect(strip[0]!.offer).toBe(true);
    expect(strip[0]!.status).toBe('offer');
    expect(strip[0]!.label).toContain('an offer waits');
    // With no court chosen, the sheet draws the first court with an offer.
    expect(chosenCourt(strip, null)?.playerId).toBe(3);
    // A chosen court stays chosen.
    expect(chosenCourt(strip, 2)?.playerId).toBe(2);
    // A sheet opened again starts with no court chosen.
    expect(braceBody(screen, '    onClose: () => {')).toContain('selectedId = null;');
    // The notice beside End Turn opens the court with the offer on its paper.
    expect(uiSource('main.ts')).toContain("review: (id, offer) => (offer === 'pact' ? openPactCard(id) : diplomacy?.open(id, offer)),");
  });

  it('prints a short name under each banner and the whole name for a screen reader', () => {
    expect(shortName('Alexander the Great')).toBe('Alexander');
    expect(shortName('Jayavarman VII')).toBe('Jayavarman');
    expect(shortName('Genghis Khan')).toBe('Genghis');
    expect(shortName('Mansa Musa')).toBe('Mansa Musa');
    expect(shortName('Cleopatra')).toBe('Cleopatra');
    const court = braceBody(screen, '  function drawCourt(');
    expect(court).toContain("node.setAttribute('aria-label', court.label);");
    expect(court).toContain("element('span', 'dp-court-name', court.short)");
  });

  it('draws a court as an option in a list box', () => {
    const court = braceBody(screen, '  function drawCourt(');
    expect(court).toContain("node.setAttribute('role', 'option');");
    expect(court).toContain('node.tabIndex = active ? 0 : -1;');
    expect(court).toContain("node.addEventListener('click', () => choose(row.playerId));");
    // An offer that waits and a war are badges on the banner.
    expect(court).toContain("courtMarkNode('envelope', 'dp-badge-mark')");
    expect(court).toContain("courtMarkNode('war', 'dp-badge-mark')");
    const rail = braceBody(screen, '  function drawRail(');
    expect(rail).toContain("list.setAttribute('role', 'listbox');");
    expect(rail).toContain("list.setAttribute('aria-orientation', 'vertical');");
  });

  it('shows each court by its empire’s banner, not its leader’s portrait', () => {
    // The user, 2026-11-27 (docs/flags.md part K): "the banners on the right
    // be their civ banners and not the leader portrait".
    const court = braceBody(screen, '  function drawCourt(');
    expect(court).toContain('node.append(courtBanner(state, row.playerId));');
    expect(court).not.toContain('courtFace(');
    // The banner is the seat's colour and its charge, in the banner's ink.
    const banner = braceBody(screen, 'function courtBanner(');
    expect(banner).toContain("banner.style.setProperty('--court', inks.primary);");
    expect(banner).toContain("banner.style.setProperty('--metal', leaderBannerInk(player?.leader, inks.primary, inks.secondary));");
    expect(banner).toContain('heraldryMarkDataUri(heraldryFor(playerId, player?.charge, player?.leader))');
    // Cut to the game's banner shape (`src/art/leaderBanners.ts`, M3 2H61V65L32 79L3 65Z on 64 by 80).
    const css = uiSource('diplomacyScreen.css');
    const at = (selector: string): string => css.slice(css.indexOf(`\n${selector} {`), css.indexOf('}', css.indexOf(`\n${selector} {`)));
    expect(at('.dp-banner')).toContain('aspect-ratio: 64 / 80;');
    expect(at('.dp-banner-field')).toContain('clip-path: polygon(4.69% 2.5%, 95.31% 2.5%, 95.31% 81.25%, 50% 98.75%, 4.69% 81.25%);');
    expect(at('.dp-banner-mark')).toContain('mask: var(--charge) center / contain no-repeat;');
  });

  it('moves the keyboard between courts with the arrow keys, and only Enter chooses', () => {
    const state = table(5);
    meet(state, [1, 3, 4]);
    const strip = courtStrip(state, 0);
    expect(strip.map((court) => court.playerId)).toEqual([1, 3, 4]);
    expect(stripStep(strip, 1, 'ArrowDown')).toBe(3);
    expect(stripStep(strip, 3, 'ArrowRight')).toBe(4);
    expect(stripStep(strip, 4, 'ArrowDown')).toBe(4);
    expect(stripStep(strip, 3, 'ArrowUp')).toBe(1);
    expect(stripStep(strip, 1, 'ArrowLeft')).toBe(1);
    expect(stripStep(strip, 3, 'Home')).toBe(1);
    expect(stripStep(strip, 1, 'End')).toBe(4);
    expect(stripStep(strip, 1, 'Enter')).toBeNull();
    expect(stripStep(strip, 1, 'a')).toBeNull();
    expect(stripStep(courtStrip(table(3), 0), 1, 'ArrowDown')).toBeNull();
    expect(screen).toContain('if (stepStrip(event)) return true;');
    expect(braceBody(screen, '  function stepStrip(')).toContain(
      'const next = stripStep(strip, Number(active.dataset.court), event.key);',
    );
  });
});

describe('their offer on the table', () => {
  function offered(): GameState {
    const state = towns(table(2));
    meet(state, [1]);
    expect(applyCommand(state, { type: 'proposeDeal', playerId: 1, targetId: 0, give: { gold: 30 }, take: {} } as never).ok).toBe(true);
    return state;
  }

  it('shows their offer first when you open their court, and their peace offer at war', () => {
    const state = offered();
    const row = diplomacyRows(state, 0)[0]!;
    expect(offerWaiting(row, dealPanel(state, 0, 1))).toBe(state.dealProposals[0]!.id);
    // Your own paper to them is not an offer that waits on you.
    expect(offerWaiting(diplomacyRows(state, 1)[0]!, dealPanel(state, 1, 0))).toBeNull();
    const war = towns(table(2));
    meet(war, [1]);
    openWar(war, 0, 1);
    applyCommand(war, { type: 'proposePeace', playerId: 1, targetId: 0 });
    expect(offerWaiting(diplomacyRows(war, 0)[0]!, dealPanel(war, 0, 1))).toBe('peace');
  });

  it('draws no shelves while their offer is open, so you answer before you propose', () => {
    const offer = tableView({ offerOpen: true, result: null, war: false, waiting: false, thinking: false });
    expect(offer).toEqual({ mode: 'letter', ground: 'offer', ribbon: COURT_WORDS.theirOffer, ribbonMark: 'envelope', edit: false });
    const draw = braceBody(screen, '  function draw(');
    expect(draw).toContain("if (view.mode === 'bench') {");
    expect(draw.indexOf('drawShelf(chosen, model, model.yours')).toBeGreaterThan(draw.indexOf("if (view.mode === 'bench') {"));
    // Their offer comes before a result of your own paper.
    expect(draw).toContain('if (offerTerms !== null && result !== null && !result.theirs) result = null;');
  });

  it('makes Accept and Deny the two largest controls, with the keys A and D, and Change the terms quiet', () => {
    const acts = braceBody(screen, '  function drawActs(');
    expect(acts).toContain("const accept = button('dp-act is-yes', '');");
    expect(acts).toContain("accept.setAttribute('aria-keyshortcuts', 'A');");
    expect(acts).toContain("const deny = button('dp-act', '');");
    expect(acts).toContain("deny.setAttribute('aria-keyshortcuts', 'D');");
    expect(acts).toContain("const change = button('dp-quiet', COURT_WORDS.change);");
    expect(screen).toContain("const ACT_KEYS: Readonly<Record<string, string>> = { a: 'offer-accept', d: 'offer-deny', p: 'send' };");
    // The keys never fire while a field has the keyboard or under the confirm card.
    const keys = braceBody(screen, '  function actKey(');
    expect(keys).toContain('if (active instanceof HTMLInputElement');
    expect(keys).toContain('!overlay.contains(active)');
  });

  it('sends the right command for Accept and Deny, and prints the result on the paper', () => {
    const accept = braceBody(screen, '  function acceptOffer(');
    expect(accept).toContain('options.answerDeal(which, true);');
    expect(accept).toContain('options.offerPeace(row.playerId, true);');
    expect(accept).toContain("kind: 'agreed',");
    expect(accept).toContain('fly = true;');
    const deny = braceBody(screen, '  function sendDeny(');
    expect(deny).toContain('options.answerDeal(which, false);');
    expect(deny).toContain('options.declinePeace(row.playerId);');
    expect(braceBody(screen, '  function denyOffer(')).toContain("kind: 'denied',");
    // Change the terms answers no first, then copies their terms to your paper.
    const change = braceBody(screen, '  function changeTerms(');
    expect(change.indexOf('sendDeny(row, which)')).toBeLessThan(change.indexOf('drafts.set(row.playerId, terms);'));
    // The result shows on the paper: the stamp, the ground and one line.
    const paper = braceBody(screen, '  function drawPaper(');
    expect(paper).toContain('if (mine !== null) paper.dataset.result = mine.kind;');
    expect(paper).toContain("const stamp = element(");
    // And the goods go to each side, listed there as received.
    expect(braceBody(screen, '  function draw(')).toContain('const youGot = drawGot(state, agreed.terms.take);');
  });

  it('prints no turns to answer and no sentence under their offer, and no warning under your paper', () => {
    // The user, 2026-11-26, on the built screen: the paper says what is on it
    // and nothing more. The rule that ends an unanswered offer stays.
    expect(RULES.war.offerTurns).toBe(10);
    const paper = braceBody(screen, '  function drawPaper(');
    expect(paper).not.toContain('proposalTurnsLeft');
    expect(screen).not.toContain('turns to answer');
    const foot = braceBody(screen, '  function paperFoot(');
    expect(foot).not.toContain('If you accept');
    expect(foot).not.toContain('last copy');
    expect(screen).not.toContain('You lose its use');
    expect(foot).toContain('return writeWords(foot, mine.line);');
    // A paper the reducer refuses is greyed at Propose with the reducer's words.
    expect(braceBody(screen, '  function drawActs(')).toContain('send.title = plain(refused);');
    const state = offered();
    const row = diplomacyRows(state, 0)[0]!;
    const agreed = agreedSentence(state, row.name, { give: {}, take: {} }, true).map((part) => part.text).join('');
    expect(agreed).toBe('The war is over. Neither side gives anything.');
  });

  it('strikes through no title in any result: the stamp and the ground say it', () => {
    const css = Object.values(
      import.meta.glob('../../src/ui/diplomacyScreen.css', { eager: true, query: '?raw', import: 'default' }),
    )[0] as string;
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/line-through/.test(match[2]!)) continue;
      expect(match[1]!, match[1]).not.toMatch(/data-result|dp-paper/);
    }
  });

  it('names a long deal shortly, so it stays a line or two', () => {
    const state = offered();
    const many = termsWords(state, { luxuries: ['silk', 'wine', 'pearls', 'dyes', 'salt'], openBorders: true });
    expect(many.map((part) => part.text).join('')).toBe(`the 6 goods listed for ${RULES.war.dealTurns} turns`);
    expect(termsWords(state, {}).map((part) => part.text).join('')).toBe('nothing');
  });
});

describe('your proposal', () => {
  it('keeps each kind under its own heading, with Towns last on a shelf', () => {
    expect(SHELF_KINDS).toEqual(['gold', 'other', 'luxury', 'strategic', 'town']);
    expect(SHELF_KINDS[SHELF_KINDS.length - 1]).toBe('town');
    expect(PAPER_KINDS[PAPER_KINDS.length - 1]).toBe('town');
    expect(GOODS_HEADINGS).toEqual({
      luxury: 'Luxuries',
      strategic: 'Strategic resources',
      gold: 'Gold',
      other: 'Other terms',
      town: 'Towns',
    });
    // The shelf draws in that order, and the towns group last.
    const shelf = braceBody(screen, '  function drawShelf(');
    const order = ["shelfGroup('gold')", "shelfGroup('other', ' is-one')", "shelfGroup('luxury')", "shelfGroup('strategic')", 'drawTowns(side, terms, half, view)'];
    const at = order.map((call) => shelf.indexOf(call));
    for (const index of at) expect(index).toBeGreaterThan(-1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    // No small text under a heading.
    expect(braceBody(screen, '  function shelfGroup(')).not.toContain('note');
  });

  it('builds the paper from both shelves, in rows by kind', () => {
    const state = towns(table(2));
    const groups = paperGroups(state, { gold: 40, luxuries: ['silk'] }, { strategics: [{ id: 'iron', copies: 2 }], openBorders: true });
    expect(groups.map((group) => group.kind)).toEqual(['luxury', 'strategic', 'gold', 'other']);
    expect(groups.map((group) => group.label)).toEqual(['Luxuries', 'Strategic resources', 'Gold', 'Other terms']);
    expect(groups[0]!.give.map((item) => item.key)).toEqual(['luxury:silk']);
    expect(groups[0]!.take).toEqual([]);
    expect(groups[1]!.take.map((item) => item.key)).toEqual(['strategic:iron']);
    expect(paperGroups(state, {}, {})).toEqual([]);
    // Press or drag: a token is a button that writes its term, and a drag to
    // the table presses it.
    expect(screen).toContain("if (onTable && was.el.getAttribute('aria-pressed') !== 'true') was.el.click();");
    expect(screen).toContain("was.el.querySelector<HTMLButtonElement>('[data-remove]')?.click();");
    expect(braceBody(screen, '  function drawActs(')).toContain("send.setAttribute('aria-keyshortcuts', 'P');");
  });

  it('asks the bot\'s own valuation what would make it work, and writes the answer on the paper', () => {
    const ask = braceBody(screen, '  function askCounterFor(');
    expect(ask).toContain('const answer = ask(row.playerId, shown.give, shown.take);');
    expect(ask).toContain('drafts.set(row.playerId, { give: copyTerms(answer.terms.give), take: copyTerms(answer.terms.take) });');
    expect(uiSource('main.ts')).toContain('counterTerms(game.state, targetId, asker, give, take, ctx)');
  });

  it('lists towns in a peace with their sizes, those taken in this war first, and finds one by name', () => {
    const choices = [
      { cityId: 1, label: 'Uruk', population: 4, note: null, error: null },
      { cityId: 2, label: 'Kish', population: 9, note: null, error: null },
      { cityId: 3, label: 'Ur', population: 6, note: null, error: null, taken: true as const },
    ];
    const grouped = townGroups(choices);
    expect(grouped.taken.map((choice) => choice.label)).toEqual(['Ur']);
    expect(grouped.held.map((choice) => choice.label)).toEqual(['Kish', 'Uruk']);
    expect(townMatches('Uruk', 'ur')).toBe(true);
    expect(townMatches('Kish', 'ur')).toBe(false);
    expect(townMatches('Kish', '  ')).toBe(true);
    // The war row's own record says which towns were taken.
    const state = towns(table(2));
    openWar(state, 0, 1);
    const war = state.wars[0]!;
    const theirTown = state.cities.find((city) => city.ownerId === 1)!;
    war.taken = [{ by: 1, cityId: theirTown.id }];
    const theirs = dealPanel(state, 0, 1).theirs.cities.find((choice) => choice.cityId === theirTown.id)!;
    expect(theirs.taken).toBe(true);
  });
});

describe('the grounds of the table', () => {
  const css = Object.values(
    import.meta.glob('../../src/ui/diplomacyScreen.css', { eager: true, query: '?raw', import: 'default' }),
  )[0] as string;
  const body = (selector: string): string => {
    const at = css.indexOf(`\n${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };

  it('puts their offer, your proposal and a war on three different grounds and ribbons', () => {
    const facts = { result: null, waiting: false, thinking: false };
    expect(tableView({ ...facts, offerOpen: true, war: false }).ground).toBe('offer');
    expect(tableView({ ...facts, offerOpen: false, war: false }).ground).toBe('proposal');
    expect(tableView({ ...facts, offerOpen: false, war: true }).ground).toBe('war');
    // Their peace offer at war is still their offer.
    expect(tableView({ ...facts, offerOpen: true, war: true }).ground).toBe('offer');
    const grounds = ['offer', 'proposal', 'war'].map((ground) => body(`.dp-table[data-ground='${ground}']`));
    expect(new Set(grounds).size).toBe(3);
    const ribbons = ['offer', 'proposal', 'war'].map((ground) => body(`[data-ground='${ground}'] .dp-ribbon`));
    expect(new Set(ribbons).size).toBe(3);
    // Purple for their offer, blue for your proposal (the user, 2026-11-26),
    // both muted: a little less saturated and a little darker (2026-11-27).
    expect(ribbons[0]).toContain('var(--dp-offer)');
    expect(ribbons[1]).toContain('var(--dp-blue)');
    expect(body('#diplomacy-overlay .dp-sheet')).toContain('--dp-offer: #5e327b;');
    expect(body('#diplomacy-overlay .dp-sheet')).toContain('--dp-blue: #2e578a;');
  });

  it('mutes the purple and the blue: the same hue, less saturated and darker than 2026-11-26', () => {
    const hsl = (hex: string): { h: number; s: number; l: number } => {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const l = (max + min) / 2;
      const d = max - min;
      const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
      let h = 0;
      if (d !== 0) {
        if (max === r) h = 60 * (((g - b) / d) % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
      }
      return { h: (h + 360) % 360, s, l };
    };
    // Each pair: the colour of 2026-11-26, and the token or cloth that holds it now.
    const pairs: [string, string][] = [
      ['#6b2f93', '#5e327b'],
      ['#2a62a6', '#2e578a'],
      ['#3a1a50', '#311b41'],
      ['#26103a', '#21112f'],
      ['#17406f', '#1b395a'],
      ['#0e2a4d', '#11253e'],
      ['#24102f', '#1f1128'],
    ];
    for (const [was, now] of pairs) {
      expect(css, now).toContain(now);
      expect(css, was).not.toContain(was);
      const a = hsl(was);
      const b = hsl(now);
      expect(Math.abs(a.h - b.h), `${was} to ${now}: hue`).toBeLessThan(4);
      expect(b.s, `${was} to ${now}: saturation`).toBeLessThan(a.s);
      expect(b.s, `${was} to ${now}: only slightly`).toBeGreaterThan(a.s * 0.7);
      expect(b.l, `${was} to ${now}: lightness`).toBeLessThan(a.l);
      expect(b.l, `${was} to ${now}: only slightly`).toBeGreaterThan(a.l * 0.8);
    }
  });

  it('keeps the shelves live after a refusal, and still after an agreement', () => {
    const refused = tableView({ offerOpen: false, result: { kind: 'refused', theirs: false, peace: false }, war: false, waiting: false, thinking: false });
    expect(refused.mode).toBe('bench');
    expect(refused.edit).toBe(true);
    const agreed = tableView({ offerOpen: false, result: { kind: 'agreed', theirs: false, peace: false }, war: false, waiting: false, thinking: false });
    expect(agreed.edit).toBe(false);
    expect(agreed.ribbon).toBe(COURT_WORDS.theirAnswer);
    const theirs = tableView({ offerOpen: false, result: { kind: 'denied', theirs: true, peace: false }, war: false, waiting: false, thinking: false });
    expect(theirs.mode).toBe('letter');
    expect(theirs.ribbon).toBe(`${COURT_WORDS.theirOffer} · ${COURT_WORDS.denied}`);
  });
});

describe('Deals in force', () => {
  it('lists the accepted deals only, with every court, the newest first', () => {
    const state = towns(table(3));
    meet(state, [1, 2]);
    // A paper standing is not a deal in force.
    expect(applyCommand(state, { type: 'proposeDeal', playerId: 1, targetId: 0, give: { goldPerTurn: 2 }, take: {} } as never).ok).toBe(true);
    expect(dealsInForce(state, 0)).toEqual([]);
    expect(applyCommand(state, { type: 'acceptDeal', playerId: 0, dealId: state.dealProposals[0]!.id }).ok).toBe(true);
    state.turn += 3;
    expect(applyCommand(state, { type: 'proposeDeal', playerId: 0, targetId: 2, give: { goldPerTurn: 1 }, take: {} } as never).ok).toBe(true);
    expect(applyCommand(state, { type: 'acceptDeal', playerId: 2, dealId: state.dealProposals[0]!.id }).ok).toBe(true);
    const deals = dealsInForce(state, 0);
    expect(deals.map((deal) => deal.playerId)).toEqual([2, 1]);
    expect(deals[0]!.give).toEqual({ goldPerTurn: 1 });
    expect(deals[1]!.take).toEqual({ goldPerTurn: 2 });
    expect(deals[0]!.turnsLeft).toBe(RULES.war.dealTurns);
    expect(deals[0]!.fresh).toBe(true);
    expect(deals[1]!.turnsLeft).toBe(RULES.war.dealTurns - 3);
    // A deal that has run out is not listed.
    state.turn += RULES.war.dealTurns;
    expect(dealsInForce(state, 0)).toEqual([]);
  });

  it('has one way back, a large button at the bottom right, and no Back beside the close', () => {
    const panel = braceBody(screen, '  function drawDeals(');
    expect(panel.match(/button\(/g)).toHaveLength(1);
    expect(panel).toContain("const back = button('dp-act is-send', COURT_WORDS.returnToOffers);");
    expect(panel).toContain("back.addEventListener('click', closePanel);");
    expect(COURT_WORDS.returnToOffers).toBe('Return to offers');
    expect(panel).not.toMatch(/'Back'/);
    const css = Object.values(
      import.meta.glob('../../src/ui/diplomacyScreen.css', { eager: true, query: '?raw', import: 'default' }),
    )[0] as string;
    expect(css).toMatch(/\.dp-deals-foot \{[^}]*justify-content: flex-end;/);
    // The head's door is the way in.
    expect(braceBody(screen, '  function paintHead(')).toContain('COURT_WORDS.dealsInForce');
  });
});

describe('words and listeners', () => {
  it('prints no raw keyword ref and no figure in its own words', () => {
    for (const words of Object.values(COURT_WORDS)) {
      expect(words).not.toContain('[[');
      expect(words).not.toMatch(/\d/);
    }
    // Every sentence from the simulation or the bot is printed through
    // `stripRefs`, so no `[[kind:id|Name]]` reaches the screen.
    expect(screen).toContain("import { stripRefs } from '../sim/statecraft';");
    expect(braceBody(screen, 'function plain(')).toContain('return stripRefs(text);');
    for (const sentence of ['declare.title = plain(row.declareError);', 'accept.title = plain(acceptError);', 'send.title = plain(refused);']) {
      expect(screen).toContain(sentence);
    }
    expect(screen).not.toMatch(/textContent = [a-z.]*error\b/i);
  });

  it('takes its listeners with it when the sheet is disposed, and registers that with the game', () => {
    expect(screen).toContain("body.addEventListener('pointerdown', onPointerDown);");
    expect(screen).toContain("body.addEventListener('click', onClickCapture, true);");
    const dispose = braceBody(screen, '    onDispose: () => {');
    expect(dispose).toContain('endDrag();');
    expect(dispose).toContain("body.removeEventListener('pointerdown', onPointerDown);");
    expect(dispose).toContain("body.removeEventListener('click', onClickCapture, true);");
    // A drag's own listeners are on the document only while it lasts.
    const end = braceBody(screen, '  function endDrag(');
    for (const type of ['pointermove', 'pointerup', 'pointercancel']) {
      expect(end).toContain(`document.removeEventListener('${type}'`);
    }
    expect(uiSource('main.ts')).toContain('gameDisposers.push(() => diplomacy?.dispose());');
  });
});

describe('every action sends a command, and only through the handed-in verbs', () => {
  it('keeps the handed-in verbs, with the same shapes', () => {
    const shape = braceBody(screen, 'interface DiplomacyScreenOptions');
    expect(shape).toContain('declareWar: (targetId: number) => void;');
    expect(shape).toContain('proposeDeal: (targetId: number, give: DealTerms, take: DealTerms) => void;');
    expect(shape).toContain('answerDeal: (dealId: number, accept: boolean) => void;');
    expect(shape).toContain('declinePeace: (targetId: number) => void;');
    expect(shape).toContain('withdrawDeal: (dealId: number) => void;');
    expect(shape).toContain(
      'offerPeace: (\n    targetId: number,\n    standing: boolean,\n    offered?: { give: DealTerms; take: DealTerms },\n  ) => void;',
    );
  });

  it('sends each command from one place', () => {
    const declare = braceBody(screen, '  function drawSideFoot(');
    expect(declare).toContain('options.askConfirm(declareConfirm(row.people), () => {\n          options.declareWar(row.playerId);');
    const propose = braceBody(screen, '  function propose(');
    expect(propose).toContain('options.offerPeace(row.playerId, true, { give: shown.give, take: shown.take });');
    expect(propose).toContain('options.proposeDeal(row.playerId, shown.give, shown.take);');
    const acts = braceBody(screen, '  function drawActs(');
    expect(acts).toContain('options.withdrawDeal(standing);');
    expect(acts).toContain('options.offerPeace(row.playerId, false);');
    const count = (verb: string): number => screen.split(`options.${verb}(`).length - 1;
    expect(count('declareWar')).toBe(1);
    expect(count('proposeDeal')).toBe(1);
    expect(count('answerDeal')).toBe(2);
    expect(count('declinePeace')).toBe(1);
    expect(count('withdrawDeal')).toBe(1);
    expect(count('offerPeace')).toBe(3);
  });
});

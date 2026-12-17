/**
 * The Deal panel: the two columns, the papers on the table, and the bargains
 * already running.
 *
 * `test/sim/deals.test.ts` covers the rules; this covers the surface, and what
 * a deal panel can be *quietly* wrong about is its own:
 *
 *   1. **Which side may put what on the table.** Every row comes out of the
 *      simulation's own gates (`openBordersError`, `capitalCityOf`), so an
 *      offered tick-box is a term the reducer takes — this interface's bargain
 *      everywhere a gate exists.
 *   2. **Why a row is greyed.** A refused row is drawn and disabled *with its
 *      reason*, and the reason has to name the thing that would lift it — the
 *      technology, the seat of government.
 *   3. **What a paper says.** One function turns terms into words
 *      (`termLines`), so a standing offer and a live bargain cannot drift about
 *      what was agreed.
 *   4. **Who may answer a paper.** Accept is the other seat's verb and Withdraw
 *      is the proposer's, and both carry the reducer's own refusals.
 *
 * No jsdom in this suite (see `controls.test.ts`), so the panel itself is not
 * rendered: what is covered is the pure half — every decision above is a
 * function — and, through the source exactly as `diplomacyScreen.test.ts` reads
 * its rules, the wirings that span files.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { between, braceBody, uiSource } from './sourceHelpers';

import { type Command, applyCommand } from '../../src/sim/commands';
import { foundCityAt, lendableCopies } from '../../src/sim/cities';
import { dealSideError, luxuryLendingBan } from '../../src/sim/diplomacy';
import { createMap, getTileAt, tileIndex } from '../../src/sim/map';
import { improvementForResource } from '../../src/sim/improvementData';
import { RULES } from '../../src/sim/rulesData';
import { resourceDef } from '../../src/sim/resourceData';
import { type City, type GameState, createUnit, playerById, bumpRevision } from '../../src/sim/state';
import { closeWar, openWar } from '../../src/sim/wars';
import { resetVisibility } from '../../src/sim/visibility';
import {
  coinTermError,
  dealButtonLabel,
  dealFootSentence,
  dealPanel,
  diplomacyRows,
  draftError,
  STRATEGIC_WORDS,
  hiddenLuxuriesLine,
  loanNote,
  loanSentence,
  loanTurnsMark,
  resourceHold,
  luxuryRowShow,
  paperRunsLine,
  removeTerm,
  STRATEGIC_START_COPIES,
  stepStrategicCopies,
  strategicStartCopies,
  termItems,
  termLines,
  unusableNote,
  writeStrategicCopies,
} from '../../src/ui/diplomacyScreen';
import { newGame } from '../sim/newGameHelpers';
import { lendDoctrineEffects } from '../sim/statecraftHelpers';

function bench(): GameState {
  const state = newGame({
    seed: 7,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00', isHuman: true },
      { name: 'Bors', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width: 14, height: 8, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(14 * 8).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  return state;
}

function town(state: GameState, seat: number, col: number, row: number): City {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error('no tile');
  return foundCityAt(state, seat, tile);
}

/** Gives a seat a worked silk seam, so the panel has a luxury to offer. */
function giveSilk(state: GameState, city: City, col: number, row: number): void {
  const tile = getTileAt(state.map, col, row)!;
  tile.resource = 'silk';
  tile.improvement = 'plantation';
  state.tileOwner[tileIndex(state.map, col, row)] = city.id;
  // A bench writing the board by hand is a writer, and announces (the slate's
  // contract; `resourceCopies` reads off the economy clock since A1).
  bumpRevision(state);
}

describe('the two columns', () => {
  it('offers each empire its own luxuries, and marks the spares', () => {
    const state = bench();
    const mine = town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    giveSilk(state, mine, 2, 3);
    const model = dealPanel(state, 0, 1);
    expect(model.yours.luxuries.map((row) => row.label)).toEqual(['Silk']);
    expect(model.yours.luxuries[0]!.note).toBeNull();
    expect(model.yours.luxuries[0]!.copies).toBe(1);
    expect(model.theirs.luxuries).toEqual([]);

    giveSilk(state, mine, 4, 5);
    const spare = dealPanel(state, 0, 1);
    expect(spare.yours.luxuries[0]!.note).toBe('spare');
    expect(spare.yours.luxuries[0]!.copies).toBe(2);
  });

  it('carries what may actually be offered beside what is held', () => {
    // Batch R4, ruling 4 — "only trade away available copies". The row leads
    // with `spare` (`lendableCopies`, which is `dealSideError`'s own reading)
    // rather than with the held count, so the table can never quote a number the
    // reducer is about to refuse. No shipped luxury is spent by a unit today —
    // ivory went strategic — so the two agree on every row the game has; the
    // field exists because the rule is the reducer's, not this list's.
    const state = bench();
    const mine = town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    giveSilk(state, mine, 2, 3);
    giveSilk(state, mine, 4, 5);
    const model = dealPanel(state, 0, 1);
    expect(model.yours.luxuries[0]!.spare).toBe(2);
    expect(model.yours.luxuries[0]!.spare).toBe(model.yours.luxuries[0]!.copies);
  });

  it('keeps a strategic resource out of the luxuries and offers it in its own group', () => {
    // Ivory is strategic since batch R3 (ruling 1). A deal can lend a free copy
    // of a strategic resource (`docs/flags.md`, "Three rulings from the
    // Compendium review"), so it is offered, in the strategic group and never
    // among the luxuries.
    const state = bench();
    const mine = town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    const tile = getTileAt(state.map, 2, 3)!;
    tile.resource = 'ivory';
    tile.improvement = 'camp';
    state.tileOwner[tileIndex(state.map, 2, 3)] = mine.id;
    bumpRevision(state);
    expect(resourceDef('ivory').kind).toBe('strategic');
    const model = dealPanel(state, 0, 1);
    expect(model.yours.luxuries).toEqual([]);
    expect(model.yours.strategics.map((row) => row.id)).toEqual(['ivory']);
    expect(model.yours.strategics[0]!.error).toBeNull();
  });

  it('drops a lent seam out of the giver’s column, and keeps it out of the receiver’s', () => {
    const state = bench();
    const mine = town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    giveSilk(state, mine, 2, 3);
    applyCommand(state, {
      type: 'proposeDeal',
      playerId: 0,
      targetId: 1,
      give: { luxuries: ['silk'] },
      take: {},
    } as unknown as Command);
    applyCommand(state, {
      type: 'acceptDeal',
      playerId: 1,
      dealId: state.dealProposals[0]!.id,
    });
    const model = dealPanel(state, 0, 1);
    // The list *is* the gate: a seam already promised away is not in the
    // column at all, so there is nothing to grey.
    expect(model.yours.luxuries).toEqual([]);
    // The Bors hold it only on loan, so it is not on their side of the table
    // either (the user, 2026-11-27, docs/flags.md part K). Before that ruling
    // it was a row the reducer refused.
    expect(model.theirs.luxuries).toEqual([]);
    expect(dealSideError(state, 1, 0, { luxuries: ['silk'] }, false)).not.toBeNull();
  });

  it('greys the right of way and names the technology, on both sides', () => {
    const state = bench();
    town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    const shut = dealPanel(state, 0, 1);
    expect(shut.yours.openBorders.error).toContain('Writing');
    expect(shut.theirs.openBorders.error).toContain('Writing');

    playerById(state, 0)!.techsResearched.push('letters');
    bumpRevision(state);
    // One side is not enough, and the sentence says whose scribes are missing.
    expect(dealPanel(state, 0, 1).yours.openBorders.error).toContain('Bors');
    playerById(state, 1)!.techsResearched.push('letters');
    bumpRevision(state);
    const open = dealPanel(state, 0, 1);
    expect(open.yours.openBorders.error).toBeNull();
    expect(open.theirs.openBorders.error).toBeNull();
  });

  it('shows towns only on a war row, and never a seat of government', () => {
    const state = bench();
    town(state, 0, 3, 4);
    const capital = town(state, 1, 10, 4);
    const second = town(state, 1, 12, 6);

    const peaceRow = dealPanel(state, 0, 1);
    expect(peaceRow.peace).toBe(false);
    expect(peaceRow.theirs.cities).toEqual([]);

    openWar(state, 0, 1);
    const warRow = dealPanel(state, 0, 1);
    expect(warRow.peace).toBe(true);
    const names = warRow.theirs.cities.map((row) => row.label);
    expect(names).toContain(capital.name);
    expect(names).toContain(second.name);
    const seat = warRow.theirs.cities.find((row) => row.label === capital.name)!;
    expect(seat.error).toContain('seat of government');
    expect(seat.note).toBe('seat of government');
    expect(warRow.theirs.cities.find((row) => row.label === second.name)!.error).toBeNull();
  });

  it('says why nothing may be proposed while there is a war on', () => {
    const state = bench();
    town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    expect(dealPanel(state, 0, 1).blocked).toBeNull();
    openWar(state, 0, 1);
    // A war row writes a *peace* paper, so the panel is not blocked — it is a
    // different paper, and the button below says so.
    expect(dealPanel(state, 0, 1).blocked).toBeNull();
    expect(dealButtonLabel(dealPanel(state, 0, 1))).toBe('Propose peace');
    closeWar(state, 0, 1);
    expect(dealButtonLabel(dealPanel(state, 0, 1))).toBe('Propose');
  });
});

describe('what a paper says', () => {
  it('turns every term into one plain line, in the paper’s own order', () => {
    const state = bench();
    const mine = town(state, 0, 3, 4);
    expect(
      termLines(state, {
        gold: 40,
        goldPerTurn: 3,
        luxuries: ['silk'],
        strategics: [{ id: 'iron', copies: 4 }],
        openBorders: true,
        cities: [mine.id],
      }),
    ).toEqual(['40 gold', '3 gold a turn', 'Silk', 'Iron ×4', 'Open borders', mine.name]);
  });

  it('says "Nothing" rather than printing an empty list', () => {
    expect(termLines(bench(), {})).toEqual(['Nothing']);
  });

  it('names a town that is no longer on the board honestly', () => {
    expect(termLines(bench(), { cities: [999] })).toEqual(['a town']);
  });
});

describe('the papers on the table', () => {
  function withPaper(): GameState {
    const state = bench();
    town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    playerById(state, 0)!.gold = 100;
    bumpRevision(state);
    applyCommand(state, {
      type: 'proposeDeal',
      playerId: 0,
      targetId: 1,
      give: { gold: 40 },
      take: { goldPerTurn: 2 },
    } as unknown as Command);
    return state;
  }

  it('shows the proposer a withdrawal and the other seat an acceptance', () => {
    const state = withPaper();
    const mine = dealPanel(state, 0, 1).proposals;
    expect(mine).toHaveLength(1);
    expect(mine[0]!.mine).toBe(true);
    expect(mine[0]!.heading).toBe('You offer the Bors');
    expect(mine[0]!.withdrawError).toBeNull();
    expect(mine[0]!.acceptError).toBeNull();

    const theirs = dealPanel(state, 1, 0).proposals;
    expect(theirs).toHaveLength(1);
    expect(theirs[0]!.mine).toBe(false);
    expect(theirs[0]!.heading).toBe('The Ada offer you');
    expect(theirs[0]!.give).toEqual(['40 gold']);
    expect(theirs[0]!.take).toEqual(['2 gold a turn']);
    expect(theirs[0]!.acceptError).toBeNull();
  });

  it('greys Accept with the reducer’s own sentence when the board has moved', () => {
    const state = withPaper();
    playerById(state, 0)!.gold = 1;
    bumpRevision(state);
    expect(dealPanel(state, 1, 0).proposals[0]!.acceptError).toContain('not have that much coin');
  });

  it('lists a live bargain from each side, with the turns it has left', () => {
    const state = withPaper();
    applyCommand(state, {
      type: 'acceptDeal',
      playerId: 1,
      dealId: state.dealProposals[0]!.id,
    });
    const mine = dealPanel(state, 0, 1);
    expect(mine.proposals).toEqual([]);
    expect(mine.active).toHaveLength(1);
    expect(mine.active[0]!.turnsLeft).toBe(RULES.war.dealTurns);
    // The lump has already moved and is history; what stands is the tribute.
    expect(mine.active[0]!.give).toEqual(['Nothing']);
    expect(mine.active[0]!.take).toEqual(['2 gold a turn']);

    const theirs = dealPanel(state, 1, 0).active[0]!;
    expect(theirs.give).toEqual(['2 gold a turn']);
    expect(theirs.take).toEqual(['Nothing']);
  });
});

describe('the peace paper', () => {
  it('shows both seats the terms the peace button would sign', () => {
    const state = bench();
    town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    playerById(state, 1)!.gold = 100;
    bumpRevision(state);
    openWar(state, 0, 1);
    expect(dealPanel(state, 0, 1).peacePaper).toBeNull();

    applyCommand(state, {
      type: 'proposePeace',
      playerId: 0,
      targetId: 1,
      give: {},
      take: { gold: 50 },
    } as unknown as Command);

    const mine = dealPanel(state, 0, 1).peacePaper!;
    expect(mine.mine).toBe(true);
    expect(mine.heading).toBe('You offer the Bors');
    expect(mine.give).toEqual(['Nothing']);
    expect(mine.take).toEqual(['50 gold']);

    // And the same paper from the other side of the table, the other way round.
    const theirs = dealPanel(state, 1, 0).peacePaper!;
    expect(theirs.mine).toBe(false);
    expect(theirs.heading).toBe('The Ada offer you');
    expect(theirs.give).toEqual(['50 gold']);
    expect(theirs.take).toEqual(['Nothing']);

    // **Only theirs may be sent home** (§12): the seat that wrote a paper takes
    // it back with the peace button's Withdraw face, and the gate says so in
    // the reducer's own words.
    expect(theirs.declineError).toBeNull();
    expect(mine.declineError).toContain('nothing to refuse');
  });

  it('goes away with the war it rode on', () => {
    const state = bench();
    town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    openWar(state, 0, 1);
    applyCommand(state, {
      type: 'proposePeace',
      playerId: 0,
      targetId: 1,
      give: { goldPerTurn: 1 },
      take: {},
    } as unknown as Command);
    expect(dealPanel(state, 0, 1).peacePaper).not.toBeNull();
    applyCommand(state, { type: 'withdrawPeace', playerId: 0, targetId: 1 });
    expect(dealPanel(state, 0, 1).peacePaper).toBeNull();
  });
});

describe('the sentences', () => {
  it('explains the one thing a player cannot see: that a bargain lapses', () => {
    const sentence = dealFootSentence();
    expect(sentence).toContain('lapses');
    // Numbers never appear in written prose (hard rule 7): the countdown is on
    // the bargain's own row.
    expect(/\d/.test(sentence)).toBe(false);
  });
});

describe('the wiring that spans files', () => {
  // The sources come from the suite's shared glob (`sourceHelpers.ts`).
  const source = uiSource;

  it('sends every deal write as a command, and never touches the state itself', () => {
    const screen = source('diplomacyScreen.ts');
    expect(screen).not.toContain('applyCommand');
    expect(screen).not.toContain('dispatch(');
    // The panel's four writes all leave through the handed-in verbs.
    expect(screen).toContain('options.proposeDeal(');
    expect(screen).toContain('options.answerDeal(');
    expect(screen).toContain('options.withdrawDeal(');
    expect(screen).toContain('options.offerPeace(row.playerId, true, {');
  });

  it('wires all three bargain verbs through controls, from main', () => {
    const main = source('main.ts');
    expect(main).toContain('controls.proposeDealWith(');
    expect(main).toContain('controls.answerDealOf(');
    expect(main).toContain('controls.withdrawDealOf(');
    const controls = source('controls.ts');
    for (const type of ['proposeDeal', 'acceptDeal', 'declineDeal', 'withdrawDeal']) {
      expect(controls).toContain(`'${type}'`);
    }
  });

  it('keeps the draft out of the DOM, so a refresh does not sweep it away', () => {
    const screen = source('diplomacyScreen.ts');
    expect(screen).toContain('const drafts = new Map<number, DealDraft>()');
  });
});

describe('a seat under The Forbidden Silks (batch DT7)', () => {
  // The build list of 2026-12-16 rewrote The Forbidden Silks. Its old ban on
  // lending is lent back to the row here, and put back after each test.
  beforeEach(() => lendDoctrineEffects('theForbiddenSilks' as never, [{ kind: 'effectAmplifier', target: 'luxuryHappiness', percent: 100 }, { kind: 'rule', rule: 'noLuxuryLending' }]));
  it('greys its own luxuries with the reducer’s sentence, and leaves the other side alone', () => {
    const state = bench();
    const mine = town(state, 0, 3, 4);
    const theirs = town(state, 1, 10, 4);
    giveSilk(state, mine, 2, 3);
    giveSilk(state, mine, 4, 5);
    // Their luxury is wine: had it been silk too, both sides would hold their
    // own and the luxury rule (batch SS4) would hide it.
    const vines = getTileAt(state.map, 9, 3)!;
    vines.resource = 'wine';
    vines.improvement = improvementForResource('wine')!;
    state.tileOwner[tileIndex(state.map, 9, 3)] = theirs.id;
    state.players[0]!.statecraft.doctrines.push('theForbiddenSilks' as never);
    bumpRevision(state);

    const model = dealPanel(state, 0, 1);
    const row = model.yours.luxuries[0]!;
    expect(row.error).toBe(luxuryLendingBan(state, 0));
    expect(row.error).toContain('The Forbidden Silks');
    expect(row.spare).toBe(0);
    expect(row.note).toBeNull();
    expect(model.theirs.luxuries[0]!.error).toBeNull();
    // The other seat's panel says the same of this seat's column.
    expect(dealPanel(state, 1, 0).theirs.luxuries[0]!.error).toBe(luxuryLendingBan(state, 0));
  });
});

// --- the luxury rule (batch SS4, and part K of 2026-11-27) -----------------------

/**
 * The luxury rule in the deal table. A luxury is not shown when both sides
 * have their own copy, and the tray names it (the user, 2026-11-16, ruled as
 * option 1 in `docs/plans/ui-critique-2026-10-16.md`). A luxury either side
 * holds only on loan is not shown either, and is not named (the user,
 * 2026-11-27, `docs/flags.md` part K: "Luxuries on loan should just not show on
 * the trade screen"). Before that ruling the receiver's loan was a greyed row
 * and the giver's borrowed copy a refused one. The reducer still refuses a
 * borrowed copy (the ruling "A borrowed luxury cannot be lent on"), so the
 * table and the reducer agree. A luxury the other side does not have is shown
 * as usual.
 */
describe('the luxury rule', () => {
  /** Three seats: Ada (0) and Bors (1) at the table, Cyd (2) a third empire. */
  function three(): GameState {
    const state = newGame({
      seed: 7,
      sizeName: 'duel',
      players: [
        { name: 'Ada', color: '#a00', isHuman: true },
        { name: 'Bors', color: '#00a', isHuman: true },
        { name: 'Cyd', color: '#0a0', isHuman: true },
      ],
    });
    state.map = createMap({ width: 14, height: 8, terrain: 'grassland' });
    resetVisibility(state);
    state.tileOwner = new Array<number | null>(14 * 8).fill(null);
    state.units = [];
    state.cities = [];
    state.camps = [];
    state.nextEntityId = 1;
    return state;
  }

  /** A live loan of one silk from `from` to `to`, for `turns` more turns. */
  function lend(state: GameState, from: number, to: number, turns: number): void {
    const [a, b] = from < to ? [from, to] : [to, from];
    const gives = { luxuries: ['silk' as const] };
    state.deals.push({
      id: 900 + state.deals.length,
      a,
      b,
      terms: { a: from === a ? gives : {}, b: from === b ? gives : {} },
      untilTurn: state.turn + turns,
    });
    bumpRevision(state);
  }

  function setUp(): { state: GameState; ada: City; bors: City; cyd: City } {
    const state = three();
    const ada = town(state, 0, 2, 2);
    const bors = town(state, 1, 7, 2);
    const cyd = town(state, 2, 11, 5);
    return { state, ada, bors, cyd };
  }

  const silk = <T extends { id?: string }>(rows: readonly T[]): T | undefined =>
    rows.find((row) => row.id === 'silk');

  it('hides a luxury both sides have their own copy of, in both columns', () => {
    const { state, ada, bors } = setUp();
    giveSilk(state, ada, 1, 2);
    giveSilk(state, bors, 8, 2);
    const model = dealPanel(state, 0, 1);
    expect(silk(model.yours.luxuries)).toBeUndefined();
    expect(silk(model.theirs.luxuries)).toBeUndefined();
    // The column's head still counts what the empire holds.
    expect(model.yours.stock).toEqual({ kinds: 1, copies: 1 });
  });

  it('leaves off a luxury the other side holds only on loan, and does not name it', () => {
    const { state, ada, cyd } = setUp();
    giveSilk(state, ada, 1, 2);
    giveSilk(state, cyd, 12, 5);
    lend(state, 2, 1, 4);
    const model = dealPanel(state, 0, 1);
    expect(silk(model.yours.luxuries)).toBeUndefined();
    expect(model.yours.hidden).toEqual([]);
    // The column's head still counts what the empire holds.
    expect(model.yours.stock).toEqual({ kinds: 1, copies: 1 });
  });

  it('leaves it off when the loan is the seat’s own', () => {
    const { state, ada } = setUp();
    giveSilk(state, ada, 1, 2);
    giveSilk(state, ada, 3, 3);
    lend(state, 0, 1, 1);
    expect(silk(dealPanel(state, 0, 1).yours.luxuries)).toBeUndefined();
  });

  it('leaves their luxury off when the seat holds it only on loan', () => {
    const { state, bors, cyd } = setUp();
    giveSilk(state, bors, 8, 2);
    giveSilk(state, cyd, 12, 5);
    lend(state, 2, 0, 6);
    const model = dealPanel(state, 0, 1);
    expect(silk(model.theirs.luxuries)).toBeUndefined();
    expect(model.theirs.hidden).toEqual([]);
  });

  it('shows a luxury the other side does not have as an ordinary row', () => {
    const { state, ada } = setUp();
    giveSilk(state, ada, 1, 2);
    const row = silk(dealPanel(state, 0, 1).yours.luxuries)!;
    expect(row.borrowed).toBeUndefined();
    expect(row.error).toBeNull();
  });

  it('leaves off a copy the giver only borrowed, which the reducer refuses to lend on', () => {
    // The user's ruling, "A borrowed luxury cannot be lent on" (`docs/flags.md`):
    // the reducer refuses it, and the table does not offer it.
    const { state, cyd } = setUp();
    giveSilk(state, cyd, 12, 5);
    lend(state, 2, 0, 5);
    expect(dealSideError(state, 0, 1, { luxuries: ['silk'] }, false)).not.toBeNull();
    const model = dealPanel(state, 0, 1);
    expect(silk(model.yours.luxuries)).toBeUndefined();
    expect(model.yours.hidden).toEqual([]);
    // And from their side: the Bors' screen does not offer them Ada's borrowed silk.
    expect(silk(dealPanel(state, 1, 0).theirs.luxuries)).toBeUndefined();
  });

  it('counts only the owned copy as one to give, beside a borrowed one', () => {
    // One own silk and one borrowed silk: Ada can use two and lend one.
    const { state, ada, cyd } = setUp();
    giveSilk(state, ada, 1, 2);
    giveSilk(state, cyd, 12, 5);
    lend(state, 2, 0, 5);
    const row = silk(dealPanel(state, 0, 1).yours.luxuries)!;
    expect(row.copies).toBe(2);
    expect(row.spare).toBe(1);
    expect(row.spare).toBe(lendableCopies(state, 0, 'silk'));
    expect(row.error).toBeNull();
    expect(dealSideError(state, 0, 1, { luxuries: ['silk'] }, false)).toBeNull();
    // Giving the own copy leaves the borrowed one, so it is a spare and not a
    // last copy, and the row carries no borrowed note (Ada owns one).
    expect(row.note).toBe('spare');
    expect(row.borrowed).toBeUndefined();
  });

  it('draws a refused token that cannot be picked: a press shows the sentence and writes no term', () => {
    const screen = uiSource('diplomacyScreen.ts');
    const token = between(screen, '  function drawToken(', '  function drawShelf(');
    const refused = token.slice(token.indexOf('if (error !== null) {\n      token.setAttribute'), token.indexOf('token.addEventListener(\'click\', () => {\n      write('));
    expect(refused).toContain("token.setAttribute('aria-disabled', 'true');");
    expect(refused).toContain('refusal = { seatId: row.playerId, half, kind, text: plain(error) };');
    expect(refused).not.toContain('write(');
  });

  it('splits a hold into its own copies and its loans, off the simulation’s two figures', () => {
    const { state, ada, cyd } = setUp();
    giveSilk(state, ada, 1, 2);
    giveSilk(state, cyd, 12, 5);
    lend(state, 2, 0, 3);
    expect(resourceHold(state, 0, 'silk')).toEqual({ own: 1, loans: [{ lenderId: 2, turnsLeft: 3 }] });
    expect(resourceHold(state, 1, 'silk')).toEqual({ own: 0, loans: [] });
    const owns = { own: 1, loans: [] };
    const none = { own: 0, loans: [] };
    const borrows = { own: 0, loans: [{ lenderId: 2, turnsLeft: 3 }] };
    const both = { own: 1, loans: [{ lenderId: 2, turnsLeft: 3 }] };
    expect(luxuryRowShow(owns, owns)).toBe('hidden');
    expect(luxuryRowShow(owns, borrows)).toBe('onLoan');
    expect(luxuryRowShow(borrows, none)).toBe('onLoan');
    expect(luxuryRowShow(both, none)).toBe('open');
    expect(luxuryRowShow(owns, none)).toBe('open');
  });

  it('words a borrowed copy from the seat’s side, with each loan’s turns as a figure', () => {
    const { state } = setUp();
    expect(loanNote(state, 0, 1, 0, [{ lenderId: 1, turnsLeft: 1 }])).toEqual({
      head: 'Your copy is on loan',
      parts: [{ from: 'from them', turns: '1 turn left' }],
    });
    const theirs = loanNote(state, 0, 1, 1, [
      { lenderId: 0, turnsLeft: 6 },
      { lenderId: 2, turnsLeft: 4 },
    ]);
    // The words carry no identifier, and the turns are their own figure.
    expect(theirs.head).not.toMatch(/\d/);
    expect(loanSentence(theirs)).toBe('Their copy is on loan from you · 6 turns left; from the Cyd · 4 turns left');
    expect(loanTurnsMark(4)).toBe('4t');
  });

  it('draws no luxury token greyed for a loan: a row is offered or it is not there', () => {
    const screen = uiSource('diplomacyScreen.ts');
    expect(screen).toContain('const error = dealSideError(state, giverId, receiverId, { luxuries: [holding.id] }, war);');
    expect(screen).toContain("if (show === 'onLoan') continue;");
    const shelf = braceBody(screen, '  function drawShelf(');
    expect(shelf).not.toContain('greyed');
    expect(shelf).not.toContain('onLoan');
    const token = between(screen, '  function drawToken(', '  function drawShelf(');
    expect(token).not.toContain('is-greyed');
    expect(token).toContain("if (error !== null) {\n      token.setAttribute('aria-disabled', 'true');");
    expect(token.match(/aria-disabled/g)).toHaveLength(1);
    expect(uiSource('diplomacyScreen.css')).not.toContain('is-greyed');
  });

  it('names in the tray only the luxuries both sides own (batch SS6)', () => {
    const { state, ada, bors, cyd } = setUp();
    giveSilk(state, ada, 1, 2);
    giveSilk(state, ada, 3, 3);
    giveSilk(state, cyd, 12, 5);
    lend(state, 0, 1, 6);
    lend(state, 2, 1, 4);
    // Two loans to them: silk is left off Ada's column and not named.
    expect(dealPanel(state, 0, 1).yours.hidden).toEqual([]);
    // Bors with a copy of his own: silk leaves Ada's column, and the tray says so.
    giveSilk(state, bors, 8, 2);
    const model = dealPanel(state, 0, 1);
    expect(silk(model.yours.luxuries)).toBeUndefined();
    expect(model.yours.hidden).toEqual([resourceDef('silk').name]);
  });
});

describe('the treaty desk (batch SS6)', () => {
  it('splits a side into clauses with the keys that take each back, in termLines\' words', () => {
    const state = bench();
    const terms: Parameters<typeof termItems>[1] = { gold: 120, goldPerTurn: 4, luxuries: ['silk', 'wine'], openBorders: true };
    const items = termItems(state, terms);
    expect(items.map((item) => item.key)).toEqual(['gold', 'goldPerTurn', 'luxury:silk', 'luxury:wine', 'openBorders']);
    expect(items.map((item) => item.text)).toEqual(termLines(state, terms));
    expect(termItems(state, {})).toEqual([]);
    expect(termLines(state, {})).toEqual(['Nothing']);
  });

  it('lets a player read and remove a strategic loan from a counteroffer', () => {
    const terms: Parameters<typeof removeTerm>[0] = {
      strategics: [{ id: 'iron', copies: 3 }, { id: 'horses', copies: 1 }],
    };
    expect(termItems(bench(), terms)).toEqual([
      { key: 'strategic:iron', text: 'Iron ×3' },
      { key: 'strategic:horses', text: 'Horses ×1' },
    ]);
    removeTerm(terms, 'strategic:iron');
    expect(termLines(bench(), terms)).toEqual(['Horses ×1']);
    removeTerm(terms, 'strategic:horses');
    expect(terms).toEqual({});
  });

  it('takes a clause back by deleting the term, never by writing nothing', () => {
    const terms: Parameters<typeof removeTerm>[0] = { gold: 50, luxuries: ['silk', 'wine'], openBorders: true };
    removeTerm(terms, 'luxury:silk');
    expect(terms.luxuries).toEqual(['wine']);
    removeTerm(terms, 'luxury:wine');
    removeTerm(terms, 'gold');
    removeTerm(terms, 'openBorders');
    expect(terms).toEqual({});
  });

  it('says which luxuries are left off, as one plain line', () => {
    expect(hiddenLuxuriesLine([])).toBeNull();
    expect(hiddenLuxuriesLine(['Gold'])).toBe('Not shown: Gold. You both own it.');
    expect(hiddenLuxuriesLine(['Gold', 'Honey', 'Wine'])).toBe(
      'Not shown: Gold, Honey and Wine. You both own them.',
    );
  });

  it('runs the paper for the deal length only when a term lasts', () => {
    expect(paperRunsLine(false, {}, {})).toBeNull();
    expect(paperRunsLine(false, { gold: 40 }, {})).toBe('paid once');
    expect(paperRunsLine(false, {}, { goldPerTurn: 3 })).toBe(`for ${RULES.war.dealTurns} turns`);
    // A peace is followed by its truce.
    expect(paperRunsLine(true, {}, {})).toBe(`then a truce of ${RULES.war.truceTurns} turns`);
  });

  it('greys a lump larger than the treasury with the reducer\'s sentence, and the whole draft with it', () => {
    const state = bench();
    town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    playerById(state, 1)!.gold = 30;
    expect(coinTermError(state, 1, 0, 'gold', 30, false)).toBeNull();
    const refused = coinTermError(state, 1, 0, 'gold', 31, false);
    expect(refused).toBe(dealSideError(state, 1, 0, { gold: 31 }, false));
    expect(refused).not.toBeNull();
    expect(draftError(state, 0, 1, { give: {}, take: { gold: 31 } }, false)).toBe(refused);
    expect(draftError(state, 0, 1, { give: {}, take: { gold: 30 } }, false)).toBeNull();
  });

  it('counts the offers waiting on you, their papers and their standing peace, for the envelope', () => {
    const state = bench();
    town(state, 0, 3, 4);
    town(state, 1, 10, 4);
    playerById(state, 1)!.gold = 100;
    expect(diplomacyRows(state, 0)[0]!.waiting).toBe(0);
    const offer: Command = { type: 'proposeDeal', playerId: 1, targetId: 0, give: { gold: 10 }, take: {} };
    expect(applyCommand(state, offer).ok).toBe(true);
    expect(diplomacyRows(state, 0)[0]!.waiting).toBe(1);
    // Your own paper to them waits on them, not on you.
    expect(diplomacyRows(state, 1)[0]!.waiting).toBe(0);
  });

  it('draws the paper\'s goods through termItems, in rows by kind, each with the × that takes it back', () => {
    const screen = uiSource('diplomacyScreen.ts');
    expect(braceBody(screen, 'export function paperGroups(')).toContain('const mine = termItems(state, give);');
    const paper = braceBody(screen, '  function drawPaper(');
    expect(paper).toContain('const groups = paperGroups(state, shown.give, shown.take);');
    expect(paper).toContain('for (const item of items) cell.append(drawChip(state, item, shown[half], half, editable));');
    expect(braceBody(screen, '  function drawChip(')).toContain('removeTerm(terms, item.key);');
    // The gold field reads its figure the way the old fields did.
    expect(screen).toContain('const amount = readAmount(input.value);');
  });
});

// --- strategic loans (beta checklist row 14) -----------------------------------

/**
 * The strategic group in each tray (the ruling: "A deal can lend a free copy of
 * a strategic resource. The borrower can use it after researching its reveal
 * technology. Units already in play keep fighting when the loan ends.",
 * `docs/flags.md`). Every decision is the sim's: the rows are the giver's
 * holdings, the figure is `lendableCopies`, a row with no free copy carries
 * `dealSideError`'s sentence, and the words on the table are `termLines`'.
 */
describe('strategic loans', () => {
  /** A worked iron seam of `copies` copies for this city. */
  function giveIron(state: GameState, city: City, col: number, row: number, copies = 1): void {
    const tile = getTileAt(state.map, col, row)!;
    tile.resource = 'iron';
    tile.resourceCopies = copies;
    tile.improvement = improvementForResource('iron')!;
    state.tileOwner[tileIndex(state.map, col, row)] = city.id;
    bumpRevision(state);
  }

  function learnIron(state: GameState, seat: number): void {
    playerById(state, seat)!.techsResearched.push('bronzePanoply');
    bumpRevision(state);
  }

  function pair(): { state: GameState; ada: City; bors: City } {
    const state = bench();
    const ada = town(state, 0, 3, 4);
    const bors = town(state, 1, 10, 4);
    return { state, ada, bors };
  }

  it('offers the free copies of each side’s strategic resources, counted as the gate counts them', () => {
    const { state, ada, bors } = pair();
    learnIron(state, 0);
    learnIron(state, 1);
    giveIron(state, ada, 2, 3, 3);
    giveIron(state, bors, 11, 3, 2);
    const model = dealPanel(state, 0, 1);
    const mine = model.yours.strategics[0]!;
    expect(mine.label).toBe('Iron');
    expect(mine.copies).toBe(3);
    expect(mine.spare).toBe(lendableCopies(state, 0, 'iron'));
    expect(mine.spare).toBe(3);
    expect(mine.error).toBeNull();
    expect(mine.unusable).toBeUndefined();
    expect(model.theirs.strategics.map((row) => [row.id, row.spare])).toEqual([['iron', 2]]);
    // Unlike a luxury, a strategic row is not hidden when both sides hold it.
    expect(model.yours.hidden).toEqual([]);
  });

  it('strikes a row with no free copy, in the reducer’s own words', () => {
    const { state, ada } = pair();
    learnIron(state, 0);
    giveIron(state, ada, 2, 3, 1);
    // A legionary needs iron: the one copy is spoken for.
    createUnit(state, 0, 'legionary', 3, 4);
    bumpRevision(state);
    const refusal = dealSideError(state, 0, 1, { strategics: [{ id: 'iron', copies: 1 }] }, false);
    expect(refusal).toContain('spoken for');
    const row = dealPanel(state, 0, 1).yours.strategics[0]!;
    expect(row.error).toBe(refusal);
    expect(row.spare).toBe(0);
  });

  it('shows the other side’s strategic resources only when this seat can name them', () => {
    const { state, bors } = pair();
    learnIron(state, 1);
    giveIron(state, bors, 11, 3, 2);
    // Ada has not revealed iron, so the Bors' iron is not on her screen.
    expect(dealPanel(state, 0, 1).theirs.strategics).toEqual([]);
    learnIron(state, 0);
    expect(dealPanel(state, 0, 1).theirs.strategics.map((row) => row.id)).toEqual(['iron']);
  });

  it('lets a seat lend to an empire that cannot use it yet, and says so in the hover', () => {
    const { state, ada } = pair();
    learnIron(state, 0);
    giveIron(state, ada, 2, 3, 2);
    // The reducer takes the loan before the receiver has the reveal technology.
    expect(dealSideError(state, 0, 1, { strategics: [{ id: 'iron', copies: 1 }] }, false)).toBeNull();
    const row = dealPanel(state, 0, 1).yours.strategics[0]!;
    expect(row.error).toBeNull();
    expect(row.unusable).toBe(unusableNote(state, 1, 0, 'iron', 'bronzePanoply'));
    expect(row.unusable).toBe('The Bors cannot use iron until they learn Bronze Panoply');
    learnIron(state, 1);
    expect(dealPanel(state, 0, 1).yours.strategics[0]!.unusable).toBeUndefined();
  });

  it('names a strategic loan on the paper, on their offer, in the deals in force and in a peace', () => {
    const { state, ada } = pair();
    learnIron(state, 0);
    learnIron(state, 1);
    giveIron(state, ada, 2, 3, 2);
    const offer: Command = { type: 'proposeDeal', playerId: 0, targetId: 1, give: { strategics: [{ id: 'iron', copies: 1 }] }, take: {} };
    expect(applyCommand(state, offer).ok).toBe(true);
    expect(dealPanel(state, 0, 1).proposals[0]!.give).toEqual(['Iron ×1']);
    expect(dealPanel(state, 1, 0).proposals[0]!.give).toEqual(['Iron ×1']);
    expect(applyCommand(state, { type: 'acceptDeal', playerId: 1, dealId: state.dealProposals[0]!.id }).ok).toBe(true);
    const mine = dealPanel(state, 0, 1).active[0]!;
    expect(mine.give).toEqual(['Iron ×1']);
    expect(mine.take).toEqual(['Nothing']);
    expect(dealPanel(state, 1, 0).active[0]!.take).toEqual(['Iron ×1']);
    // The lent copy leaves the giver's free copies and joins the receiver's
    // holdings, where the receiver may not lend it on.
    expect(dealPanel(state, 0, 1).yours.strategics[0]!.spare).toBe(1);
    const borrowed = dealPanel(state, 1, 0).yours.strategics[0]!;
    expect(borrowed.error).toBe(dealSideError(state, 1, 0, { strategics: [{ id: 'iron', copies: 1 }] }, false));
    expect(borrowed.borrowed?.head).toBe('Your copy is on loan');

    // A peace paper names it the same way.
    const war = pair();
    learnIron(war.state, 0);
    giveIron(war.state, war.ada, 2, 3, 2);
    openWar(war.state, 0, 1);
    const peace: Command = { type: 'proposePeace', playerId: 0, targetId: 1, give: { strategics: [{ id: 'iron', copies: 1 }] }, take: {} };
    expect(applyCommand(war.state, peace).ok).toBe(true);
    expect(dealPanel(war.state, 0, 1).peacePaper!.give).toEqual(['Iron ×1']);
    expect(dealPanel(war.state, 1, 0).peacePaper!.take).toEqual(['Iron ×1']);
  });

  it('marks the last copy free to build with, which a borrowed copy can still be', () => {
    const { state, ada, bors } = pair();
    learnIron(state, 0);
    learnIron(state, 1);
    giveIron(state, ada, 2, 3, 1);
    expect(dealPanel(state, 0, 1).yours.strategics[0]!.free).toBe(1);
    // The Bors lend Ada a copy: she may still lend only her own, but lending it
    // leaves the borrowed one to build with.
    giveIron(state, bors, 11, 3, 2);
    const offer: Command = { type: 'proposeDeal', playerId: 1, targetId: 0, give: { strategics: [{ id: 'iron', copies: 1 }] }, take: {} };
    expect(applyCommand(state, offer).ok).toBe(true);
    expect(applyCommand(state, { type: 'acceptDeal', playerId: 0, dealId: state.dealProposals[0]!.id }).ok).toBe(true);
    const row = dealPanel(state, 0, 1).yours.strategics[0]!;
    expect(row.spare).toBe(1);
    expect(row.free).toBe(2);
    // The token says so on hover only when one copy is free to build with.
    expect(braceBody(uiSource('diplomacyScreen.ts'), '  function drawShelf(')).toContain(
      "if (choice.free === 1 && choice.error === null) titles.push('The last copy free to build with');",
    );
  });

  it('says the strategic group\'s own words plainly, with no figure', () => {
    expect(/\d/.test(STRATEGIC_WORDS.none)).toBe(false);
  });

  // --- the count (the ruling of 2026-11-23, "Strategic resources are traded
  // in a quantity") ------------------------------------------------------------

  const iron = (copies: number) => ({ strategics: [{ id: 'iron' as const, copies }] });

  it('starts a new row at four copies, or at every copy the side can lend when it has fewer', () => {
    expect(STRATEGIC_START_COPIES).toBe(4);
    expect([8, 5, 4, 3, 1].map(strategicStartCopies)).toEqual([4, 4, 4, 3, 1]);
    const { state, ada, bors } = pair();
    learnIron(state, 0);
    learnIron(state, 1);
    giveIron(state, ada, 2, 3, 6);
    giveIron(state, bors, 11, 3, 2);
    const model = dealPanel(state, 0, 1);
    expect(strategicStartCopies(model.yours.strategics[0]!.spare!)).toBe(4);
    expect(strategicStartCopies(model.theirs.strategics[0]!.spare!)).toBe(2);
  });

  it('steps the copies from one to the side’s free copies, and the reducer takes every step', () => {
    expect(stepStrategicCopies(4, 1, 6)).toBe(5);
    expect(stepStrategicCopies(6, 1, 6)).toBe(6);
    expect(stepStrategicCopies(2, -1, 6)).toBe(1);
    expect(stepStrategicCopies(1, -1, 6)).toBe(1);
    // A count above the free copies (a unit took one after the row was
    // written) comes down to them on either press.
    expect(stepStrategicCopies(7, -1, 3)).toBe(3);
    expect(stepStrategicCopies(7, 1, 3)).toBe(3);

    const { state, ada } = pair();
    learnIron(state, 0);
    giveIron(state, ada, 2, 3, 5);
    const spare = dealPanel(state, 0, 1).yours.strategics[0]!.spare!;
    expect(spare).toBe(5);
    for (let copies = 1; copies <= spare; copies++) {
      expect(draftError(state, 0, 1, { give: iron(copies), take: {} }, false)).toBeNull();
    }
    expect(draftError(state, 0, 1, { give: iron(spare + 1), take: {} }, false)).toBe(
      dealSideError(state, 0, 1, iron(spare + 1), false),
    );
  });

  it('writes a row in place and deletes the line when the last row goes', () => {
    const terms: Parameters<typeof writeStrategicCopies>[0] = {};
    writeStrategicCopies(terms, 'iron', 4);
    writeStrategicCopies(terms, 'horses', 2);
    writeStrategicCopies(terms, 'iron', 5);
    expect(terms).toEqual({ strategics: [{ id: 'iron', copies: 5 }, { id: 'horses', copies: 2 }] });
    removeTerm(terms, 'strategic:iron');
    expect(terms).toEqual({ strategics: [{ id: 'horses', copies: 2 }] });
    writeStrategicCopies(terms, 'horses', 0);
    expect(terms).toEqual({});
  });

  it('prints the count on the paper, on their offer, in the deals in force and in a peace', () => {
    const { state, ada } = pair();
    learnIron(state, 0);
    learnIron(state, 1);
    giveIron(state, ada, 2, 3, 5);
    expect(termItems(state, iron(3))).toEqual([{ key: 'strategic:iron', text: 'Iron ×3' }]);
    expect(applyCommand(state, { type: 'proposeDeal', playerId: 0, targetId: 1, give: iron(3), take: {} }).ok).toBe(true);
    expect(dealPanel(state, 0, 1).proposals[0]!.give).toEqual(['Iron ×3']);
    expect(dealPanel(state, 1, 0).proposals[0]!.give).toEqual(['Iron ×3']);
    expect(applyCommand(state, { type: 'acceptDeal', playerId: 1, dealId: state.dealProposals[0]!.id }).ok).toBe(true);
    expect(dealPanel(state, 0, 1).active[0]!.give).toEqual(['Iron ×3']);
    expect(dealPanel(state, 1, 0).active[0]!.take).toEqual(['Iron ×3']);
    // The giver's chip now offers the two copies left. The receiver holds the
    // three it borrowed and may lend none of them on.
    expect(dealPanel(state, 0, 1).yours.strategics[0]!.spare).toBe(2);
    expect(dealPanel(state, 1, 0).yours.strategics[0]!.copies).toBe(3);
    expect(dealPanel(state, 1, 0).yours.strategics[0]!.spare).toBe(0);

    const war = pair();
    learnIron(war.state, 0);
    giveIron(war.state, war.ada, 2, 3, 5);
    openWar(war.state, 0, 1);
    expect(applyCommand(war.state, { type: 'proposePeace', playerId: 0, targetId: 1, give: iron(4), take: {} }).ok).toBe(true);
    expect(dealPanel(war.state, 0, 1).peacePaper!.give).toEqual(['Iron ×4']);
  });

  it('prints no warning under the paper when the copies offered take every free copy', () => {
    // The user, 2026-11-26: the line under your proposal is not needed. Lending
    // every free copy is legal, so no refusal of the rules is lost with it.
    const { state, ada } = pair();
    learnIron(state, 0);
    giveIron(state, ada, 2, 3, 3);
    expect(draftError(state, 0, 1, { give: iron(3), take: {} }, false)).toBeNull();
    const screen = uiSource('diplomacyScreen.ts');
    expect(screen).not.toContain('takesEveryFreeCopy');
    expect(screen).not.toContain('every free copy of');
  });

  it('draws the copies stepper on the paper with named buttons, from one copy to the free copies', () => {
    const screen = uiSource('diplomacyScreen.ts');
    const step = braceBody(screen, '  function copiesStepper(');
    expect(step).toContain("button('dp-step-b', '−')");
    expect(step).toContain("button('dp-step-b', '+')");
    expect(step).toContain("element('span', 'dp-step-n', whole(copies))");
    expect(step).toContain('less.setAttribute(\'aria-label\', `Fewer copies of ${word}`)');
    expect(step).toContain('more.setAttribute(\'aria-label\', `More copies of ${word}`)');
    expect(step).toContain('less.disabled = copies <= 1;');
    expect(step).toContain('more.disabled = copies >= spare;');
    expect(step).toContain('stepStrategicCopies(loanedCopiesOf(terms, id), 1, spare)');
    // No colour is set in the code: the stylesheet owns every ink.
    expect(step).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });

  it('draws the group after the luxuries and writes the strategic term', () => {
    const screen = uiSource('diplomacyScreen.ts');
    const shelf = braceBody(screen, '  function drawShelf(');
    expect(shelf.indexOf("shelfGroup('strategic')")).toBeGreaterThan(shelf.indexOf("shelfGroup('luxury')"));
    expect(shelf).toContain("drawToken(row, half, 'strategic', `strategic:${id}`");
    // A picked token starts at its starting count; a row on the paper steps.
    expect(shelf).toContain('writeStrategicCopies(terms, id, on ? strategicStartCopies(choice.spare ?? 0) : 0);');
    expect(braceBody(screen, '  function drawChip(')).toContain('copiesStepper(terms, half, id, copies)');
    // A press on a struck token says why under its own group.
    expect(shelf).toContain("placeRefusal(row, half, 'strategic', ores.block);");
    // The old sentence that said strategic resources cannot be traded is gone.
    expect(screen).not.toContain('a strategic resource cannot be traded');
  });
});

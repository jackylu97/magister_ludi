/**
 * **A paper a person sends back** (batch X4, and the user's own report: the
 * rivals keep offering the same bargain).
 *
 * `test/sim/aiDiplomacy.test.ts` owns the memory's rules — what closes a pair,
 * what re-opens it — asked of the policy. This file owns the half that lives in
 * the interface, and it is a half because a bot answering a bot is not the case
 * anybody complained about: in the product a rival's paper is refused by a
 * *person*, through the Deal panel, and that command is dispatched by
 * `controls.ts` rather than by either bot harness. A memory nothing filled from
 * this chair would close the loop in a headless bench and leave it running in
 * the only game a player ever sees.
 *
 * Two claims, and neither can be made by mounting the panel (no jsdom in this
 * suite — `controls.test.ts`' note):
 *
 *   1. **The seam is there, and it is the only one.** `answerDealOf` reads the
 *      pending refusal before the dispatch and banks it after, in the same two
 *      lines the driver and the stepper use; and no other module under
 *      `src/ui/` sends a `declineDeal`, so there is no second path to keep in
 *      step. Read off the source.
 *   2. **It actually stops the re-write.** A bot's swap, refused exactly the way
 *      `answerDealOf` refuses it, is not written again next turn — asserted by
 *      asking the policy, which is the thing the player is complaining about.
 */

import { describe, expect, it } from 'vitest';
import { braceBody, uiSource } from './sourceHelpers';

import { pendingDealRefusal, rememberDealRefusal } from '../../src/ai/dealMemory';
import { valueContext } from '../../src/ai/bot';
import { diplomacyDecision } from '../../src/ai/diplomacy';
import { type Command, applyCommand } from '../../src/sim/commands';
import { foundCityAt } from '../../src/sim/cities';
import { createMap, getTileAt, tileIndex } from '../../src/sim/map';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from '../sim/newGameHelpers';

const UI_SOURCE = import.meta.glob('../../src/ui/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** One file's text with its comments taken out — a rule is *explained* in them. */
function code(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('the interface fills the refusal memory', () => {
  const controls = uiSource('controls.ts');

  it('banks a refusal in `answerDealOf`, around the dispatch, in the driver’s own two lines', () => {
    const body = braceBody(controls, 'function answerDealOf(');
    // Before the commit and after the result: the decline takes the paper off
    // the register, so the reading has to happen first, and a refusal the
    // reducer would not take is not a refusal.
    const read = body.indexOf('pendingDealRefusal(');
    const sent = body.indexOf('commit(command)');
    const banked = body.indexOf('rememberDealRefusal(');
    expect(read).toBeGreaterThan(-1);
    expect(sent).toBeGreaterThan(read);
    expect(banked).toBeGreaterThan(sent);
    expect(code(controls)).toContain("from '../ai/dealMemory'");
  });

  it('is the only place under src/ui that answers a paper with a refusal', () => {
    // A second path would be a second seam to keep in step, and the one thing
    // this memory cannot survive is a decline nobody banked.
    const senders = Object.keys(UI_SOURCE)
      .filter((path) => code(UI_SOURCE[path]!).includes("'declineDeal'"))
      .map((path) => path.slice(path.lastIndexOf('/') + 1));
    expect(senders).toEqual(['controls.ts']);
    // And it is one function inside that file: the panel calls it, the screen
    // calls the panel, and nothing dispatches for itself.
    const others = code(controls).split("'declineDeal'").length - 1;
    expect(others).toBe(1);
  });

  it('leaves a signature alone: only a refusal is remembered', () => {
    // `pendingDealRefusal` answers `null` for an `acceptDeal`, which is why the
    // one seam can serve both faces of the panel's one paper without a branch.
    const state = table();
    const paper: Command = {
      type: 'proposeDeal',
      playerId: 1,
      targetId: 0,
      give: { luxuries: ['silk'] },
      take: { luxuries: ['wine'] },
    } as unknown as Command;
    expect(applyCommand(state, paper).ok).toBe(true);
    const id = state.dealProposals[0]!.id;
    expect(
      pendingDealRefusal(state, { type: 'acceptDeal', playerId: 0, dealId: id } as Command),
    ).toBeNull();
    expect(
      pendingDealRefusal(state, { type: 'declineDeal', playerId: 0, dealId: id } as Command),
    ).not.toBeNull();
  });

  it('stops the rival re-writing the paper the player just sent back', () => {
    // The whole complaint, end to end: seat 1 is a bot holding two silks, seat 0
    // is the person. The bot offers the swap; the person refuses it the way the
    // Deal panel refuses it; the bot writes something else.
    const state = table();
    const first = diplomacyDecision(state, playerById(state, 1)!, ctxFor(state, 1))!;
    expect(first.command.type).toBe('proposeDeal');
    expect(applyCommand(state, first.command).ok).toBe(true);
    const row = state.dealProposals[0]!;
    expect(row.to).toBe(0);

    const decline = { type: 'declineDeal', playerId: 0, dealId: row.id } as unknown as Command;
    const refusal = pendingDealRefusal(state, decline);
    expect(applyCommand(state, decline).ok).toBe(true);
    rememberDealRefusal(state, refusal!);

    // Next turn, on a board that has not otherwise moved, the rival writes
    // nothing. A player who refused a deal is not offered the same goods again,
    // plain or sweetened, for `ai.war.refusedDealCooldownTurns` turns (the
    // user's ruling of 2026-11-27, `docs/flags.md` part J). The cooldown reads
    // the records this seam banks, so the silence shows the seam works.
    state.turn += 1;
    bumpRevision(state);
    expect(diplomacyDecision(state, playerById(state, 1)!, ctxFor(state, 1))).toBeNull();
  });

  it('lets the rival write the same paper again when the refusal is not banked', () => {
    // The control for the test above: the same refusal, not banked, and the
    // rival sends the same paper next turn. So the silence comes from the
    // memory, and not from the decline itself.
    const state = table();
    const first = diplomacyDecision(state, playerById(state, 1)!, ctxFor(state, 1))!;
    expect(applyCommand(state, first.command).ok).toBe(true);
    const row = state.dealProposals[0]!;
    const decline = { type: 'declineDeal', playerId: 0, dealId: row.id } as unknown as Command;
    expect(applyCommand(state, decline).ok).toBe(true);
    state.turn += 1;
    bumpRevision(state);
    const second = diplomacyDecision(state, playerById(state, 1)!, ctxFor(state, 1))!;
    expect(JSON.stringify(second.command)).toBe(JSON.stringify(first.command));
  });
});

/**
 * **An offer nobody answers counts as a refusal** (`rules.war.offerTurns`, the
 * default in `docs/flags.md`, second-pass comments on Foreign courts). It ends
 * inside the resolution the turn's last `endTurn` starts, so the memory reads
 * it before that command, as it reads a decline before the decline.
 */
describe('an offer that ends unanswered', () => {
  it('reads the offers the last end of turn would end, and nothing for any other', () => {
    const state = table();
    const first = diplomacyDecision(state, playerById(state, 1)!, ctxFor(state, 1))!;
    expect(applyCommand(state, first.command).ok).toBe(true);
    const row = state.dealProposals[0]!;
    // Not the offer's last turn: nothing ends.
    expect(pendingDealRefusal(state, { type: 'endTurn', playerId: 0 } as Command)).toBeNull();
    state.turn = row.untilTurn - 1;
    bumpRevision(state);
    // The last turn, but the other seat has still to end its own: the turn
    // does not resolve on this command, so nothing ends on it.
    expect(pendingDealRefusal(state, { type: 'endTurn', playerId: 0 } as Command)).toBeNull();
    expect(applyCommand(state, { type: 'endTurn', playerId: 1 } as Command).ok).toBe(true);
    expect(pendingDealRefusal(state, { type: 'endTurn', playerId: 0 } as Command)).not.toBeNull();
  });

  it('stops the rival re-writing a paper the player let run out', () => {
    const state = table();
    const first = diplomacyDecision(state, playerById(state, 1)!, ctxFor(state, 1))!;
    expect(first.command.type).toBe('proposeDeal');
    expect(applyCommand(state, first.command).ok).toBe(true);
    const row = state.dealProposals[0]!;
    // The player never answers. On the offer's last turn both seats end it:
    // the bot first, the person's press last, through `endTurn`'s seam.
    state.turn = row.untilTurn - 1;
    bumpRevision(state);
    expect(applyCommand(state, { type: 'endTurn', playerId: 1 } as Command).ok).toBe(true);
    const last = { type: 'endTurn', playerId: 0 } as Command;
    const lapsed = pendingDealRefusal(state, last);
    const result = applyCommand(state, last);
    expect(result.ok).toBe(true);
    rememberDealRefusal(state, lapsed!);
    expect(result.ok && result.offersEnded?.map((ended) => ended.proposal.id)).toEqual([row.id]);
    expect(state.dealProposals).toEqual([]);

    // Next turn the rival does not write the same paper again: it counts as a refusal.
    const second = diplomacyDecision(state, playerById(state, 1)!, ctxFor(state, 1));
    expect(JSON.stringify(second?.command ?? null)).not.toBe(JSON.stringify(first.command));
  });

  it('banks the lapse at every end of turn the interface and the driver send', () => {
    // The person's End Turn, and the bot driver's own end of a seat's turn.
    const end = braceBody(controls(), 'function endTurn(');
    const read = end.indexOf("pendingDealRefusal(getGame().state, { type: 'endTurn'");
    const sent = end.indexOf("const result = commit({ type: 'endTurn'");
    const banked = end.indexOf('rememberDealRefusal(getGame().state, lapsed)');
    expect(read).toBeGreaterThan(-1);
    expect(sent).toBeGreaterThan(read);
    expect(banked).toBeGreaterThan(sent);
    const driver = Object.values(
      import.meta.glob('../../src/ai/driver.ts', { query: '?raw', import: 'default', eager: true }),
    )[0] as string;
    expect(driver).toContain('const lapsed = pendingDealRefusal(game.state, command);');
    expect(driver).toContain('if (lapsed !== null) rememberDealRefusal(game.state, lapsed);');
  });
});

function controls(): string {
  return uiSource('controls.ts');
}

// --- the table ---------------------------------------------------------------

function at(state: GameState, col: number, row: number) {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

function claimBlock(state: GameState, city: City, cols: number[], rows: number[]): void {
  for (const col of cols) {
    for (const row of rows) state.tileOwner[tileIndex(state.map, col, row)] = city.id;
  }
}

function giveLuxury(
  state: GameState,
  city: City,
  col: number,
  row: number,
  id: 'silk' | 'wine',
): void {
  const tile = at(state, col, row);
  tile.resource = id;
  tile.improvement = 'plantation';
  state.tileOwner[tileIndex(state.map, col, row)] = city.id;
}

function ctxFor(state: GameState, seat: number) {
  return valueContext(state, playerById(state, seat)!);
}

/**
 * **The person and the rival**: seat 0 is a chair somebody is sitting in and
 * seat 1 is not, each holding two of a kind the other lacks — the one board on
 * which the bot's swap arm actually writes a paper.
 */
function table(): GameState {
  const state = newGame({
    seed: 17,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00', isHuman: true },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 16, height: 10, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(16 * 10).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  const mine = foundCityAt(state, 0, at(state, 3, 4));
  const theirs = foundCityAt(state, 1, at(state, 12, 4));
  claimBlock(state, mine, [2, 3, 4], [3, 4, 5]);
  claimBlock(state, theirs, [11, 12, 13], [3, 4, 5]);
  giveLuxury(state, mine, 2, 3, 'wine');
  giveLuxury(state, mine, 4, 5, 'wine');
  giveLuxury(state, theirs, 11, 3, 'silk');
  giveLuxury(state, theirs, 13, 5, 'silk');
  playerById(state, 1)!.gold = 500;
  bumpRevision(state);
  return state;
}

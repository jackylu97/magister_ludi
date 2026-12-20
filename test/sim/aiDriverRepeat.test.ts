/**
 * The driver and the stepper never send an accepted unit order again, in the
 * same seat's turn, to a piece that has not changed since.
 *
 * Why this exists: the reducer accepts a march that cannot take its first step
 * as a standing order (CLAUDE.md, "a move ordered at zero movement is accepted
 * as orders"), and nothing about the state changes. A bot arm that kept naming
 * such an order used to be asked again and again until the seat's command
 * budget ran out, about 390 identical `moveUnit`s in one turn (the browser
 * performance audit of 2026-10-06, finding 1). The arm that did it is fixed in
 * `bot.ts` (`wakeTheCampaign`); this file pins the loops' own guard, so the
 * next arm with the same fault costs one warning instead of a turn.
 *
 * The policy is replaced with a stub that always asks for the same march. That
 * is the fault exactly, with nothing else in the way. The stub goes in through
 * the loops' own `decide` option rather than `vi.mock`: the suite shares one
 * module graph per worker (`isolate: false` in vite.config.ts), so a mocked
 * module would be ignored whenever another file had already loaded the bot.
 */

import { beforeEach, describe, expect, it } from 'vitest';

import type { BotDecision } from '../../src/ai/decision';
import { driveBots, driveSeat, sentToAPiece } from '../../src/ai/driver';
import { createBotStepper } from '../../src/ai/stepper';
import { applyCommand, type Command, type MoveUnitCommand } from '../../src/sim/commands';
import { restoreState, snapshotState } from '../../src/sim/game';
import { bumpRevision, createUnit, unitById } from '../../src/sim/state';
import { foundCityAt } from '../../src/sim/cities';
import { rankThreshold } from '../../src/sim/ranks';
import { bareState } from './improvementHelpers';
import { openEveryWar } from './warHelpers';
import { getTileAt, mapRange, tileHex } from '../../src/sim/map';
import { createGame } from './newGameHelpers';

const stub = {
  command: null as Command | null,
  asks: 0,
  /** Called on every ask before the stub answers; lets a test change the piece. */
  onAsk: null as ((asks: number) => void) | null,
};

/** The stub policy: always the same march, counted. */
function decide(): BotDecision | null {
  stub.asks += 1;
  stub.onAsk?.(stub.asks);
  if (stub.command === null) return null;
  return {
    kind: 'unitOrder',
    command: stub.command,
    subject: 'the stub',
    summary: 'Always asks for the same march.',
    candidates: [],
  };
}
const decideCommand = (): Command | null => decide()?.command ?? null;

type Game = ReturnType<typeof createGame>;

/**
 * A two-seat game where seat 0's first piece has no movement left, and a march
 * for it that the reducer accepts without moving anything: the exact shape of
 * the audit's loop.
 */
function stuckMarch(): { game: Game; command: MoveUnitCommand } {
  const game = createGame({
    seed: 4242,
    sizeName: 'duel',
    players: [
      { name: 'Crimson', color: '#d4502e' },
      { name: 'Teal', color: '#1f8a85' },
    ],
    barbarians: false,
  });
  const unit = game.state.units.find((piece) => piece.ownerId === 0)!;
  unit.movesLeft = 0;
  const here = getTileAt(game.state.map, unit.col, unit.row)!;
  for (const tile of mapRange(game.state.map, tileHex(here), 3)) {
    if (tile.col === unit.col && tile.row === unit.row) continue;
    const command: MoveUnitCommand = {
      type: 'moveUnit',
      playerId: 0,
      unitId: unit.id,
      target: { col: tile.col, row: tile.row },
    };
    // Try it on a copy, so the game itself is untouched until the loop runs.
    const trial = restoreState(snapshotState(game.state));
    if (applyCommand(trial, command).ok) return { game, command };
  }
  throw new Error('no accepted march within three hexes of the first piece');
}

beforeEach(() => {
  stub.command = null;
  stub.asks = 0;
  stub.onAsk = null;
});

describe('an accepted unit order is not sent again to an unchanged piece', () => {
  it('is accepted by the reducer and changes nothing the second time (the fault itself)', () => {
    const { game, command } = stuckMarch();
    expect(applyCommand(game.state, command).ok).toBe(true);
    const unit = game.state.units.find((piece) => piece.id === command.unitId)!;
    const before = JSON.stringify(unit);
    expect(applyCommand(game.state, command).ok).toBe(true);
    expect(JSON.stringify(unit)).toBe(before);
  });

  it.each([
    ['theCollectedWorks', 'brahmagupta'],
    ['theCompanyOfTheStaple', 'lamassi'],
  ] as const)('spends both uses of %s in a single bot turn', (card, person) => {
    const game = createGame({
      seed: 4242, sizeName: 'duel', barbarians: false,
      players: [{ name: 'A', color: '#a00' }, { name: 'B', color: '#00b' }],
    });
    const { state } = game;
    const player = state.players[0]!;
    player.researching = 'alchemy';
    player.statecraft.orders.push(card);
    player.statecraft.slots.push({ card, sealedUntil: state.turn });
    const start = state.units.find(unit => unit.ownerId === player.id)!;
    // A town to hold the act's project in: since the city projects of
    // 2026-12-20 a scholar's and a merchant's act hold one in every town, and
    // an act with no town is refused.
    foundCityAt(state, player.id, getTileAt(state.map, start.col, start.row)!);
    const unit = createUnit(state, player.id, 'greatPerson', start.col, start.row, person);
    bumpRevision(state);
    const act = { type: 'greatPersonAct', playerId: player.id, unitId: unit.id } as const;
    const warnings: string[] = [];
    driveBots(game, {
      decide: (board, id) => id === player.id && unitById(board, unit.id) !== undefined ? act : null,
      warn: message => warnings.push(message),
    });
    expect(warnings).toEqual([]);
    expect(game.log.filter(command => command.type === 'greatPersonAct')).toEqual([act, act]);
    expect(unitById(state, unit.id)).toBeUndefined();
    expect(player.legacies.filter(entry => entry.id === person)).toHaveLength(1);
  });

  it.each(['theVolleyFire', 'theVarangianGuard'] as const)('uses both attacks from %s against the same target', card => {
    const game = createGame({
      seed: 1, sizeName: 'duel', barbarians: false,
      players: [{ name: 'A', color: '#a00' }, { name: 'B', color: '#00b' }],
    });
    const state = game.state = bareState();
    const player = state.players[0]!;
    const attacker = createUnit(state, 0, 'crossbowman', 6, 5);
    const defender = createUnit(state, 1, 'knight', 8, 5);
    if (card === 'theVolleyFire') {
      player.statecraft.doctrines.push(card);
    } else {
      player.statecraft.orders.push(card);
      player.statecraft.slots.push({ card, sealedUntil: state.turn });
      attacker.experience = rankThreshold('elite');
    }
    openEveryWar(state);
    const attack = { type: 'attack', playerId: 0, unitId: attacker.id, target: { col: defender.col, row: defender.row } } as const;
    const warnings: string[] = [];
    driveSeat(game, 0, {
      decide: () => attacker.hasAttacked || !unitById(state, defender.id) ? null : attack,
      warn: message => warnings.push(message),
    });
    expect(warnings).toEqual([]);
    expect(game.log.filter(command => command.type === 'attack')).toEqual([attack, attack]);
  });

  it('driveSeat sends it once, warns, and stops asking', () => {
    const { game, command } = stuckMarch();
    stub.command = command;
    const warnings: string[] = [];
    const report = driveSeat(game, 0, { warn: (message) => warnings.push(message), decide: decideCommand });
    const sent = game.log.filter((entry) => JSON.stringify(entry) === JSON.stringify(command));
    expect(sent.length).toBe(1);
    expect(report.repeated).toBeGreaterThanOrEqual(1);
    expect(report.refused).toBe(0);
    expect(warnings.some((message) => message.includes('asked again for the same moveUnit'))).toBe(true);
    // Before the guard, the seat was asked until `driver.commandsPerSeat` (400).
    expect(stub.asks).toBeLessThan(10);
  });

  it('the stepper does the same, one decision at a time', () => {
    const { game, command } = stuckMarch();
    stub.command = command;
    const warnings: string[] = [];
    const stepper = createBotStepper(game, { warn: (message) => warnings.push(message), decide });
    const sent: Command[] = [];
    for (let guard = 0; guard < 20; guard++) {
      const step = stepper.step();
      if (step === null || step.playerId !== 0) break;
      if (step.decision.command.type === 'moveUnit') sent.push(step.decision.command);
      if (step.decision.kind === 'endTurn' && stepper.stalled()) break;
    }
    expect(sent.length).toBe(1);
    expect(warnings.some((message) => message.includes('asked again for the same moveUnit'))).toBe(true);
    expect(stub.asks).toBeLessThan(10);
  });

  it('sends the same order again once the piece has changed', () => {
    // A worker pushed off its route, or a soldier whose march was cut short,
    // may be sent to the same hex again: that is a new decision about a piece
    // in a new place. Here the piece is hurt between the first and second asks.
    const { game, command } = stuckMarch();
    stub.command = command;
    stub.onAsk = (asks) => {
      if (asks !== 2) return;
      const unit = game.state.units.find((piece) => piece.id === command.unitId)!;
      unit.hp -= 1;
    };
    const report = driveSeat(game, 0, { warn: () => undefined, decide: decideCommand });
    const sent = game.log.filter((entry) => JSON.stringify(entry) === JSON.stringify(command));
    expect(sent.length).toBe(2);
    expect(report.repeated).toBeGreaterThanOrEqual(1);
  });

  it('does not hold commands that are not orders to a piece to the rule', async () => {
    // Two belief drafts in one turn are both answered with option nought, and
    // both are real decisions; only an order to a piece is held to "once".
    expect(sentToAPiece({ type: 'chooseBelief', playerId: 0, optionIndex: 0 } as Command)).toBe(false);
    expect(sentToAPiece({ type: 'endTurn', playerId: 0 })).toBe(false);
    expect(
      sentToAPiece({ type: 'moveUnit', playerId: 0, unitId: 1, target: { col: 0, row: 0 } }),
    ).toBe(true);
    expect(sentToAPiece({ type: 'foundCity', playerId: 0, settlerUnitId: 1 } as Command)).toBe(true);
  });
});

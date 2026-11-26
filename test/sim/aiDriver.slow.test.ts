/** Exercise driver regressions from recorded positions near the relevant decisions. */
import { describe, expect, it } from 'vitest';

import { driveBots, sentToAPiece } from '../../src/ai/driver';
import { createBotStepper } from '../../src/ai/stepper';
import { snapshotState } from '../../src/sim/game';
import { aiConfigFor } from '../../src/ai/aiConfig';
import type { Command } from '../../src/sim/commands';
import { PATIENCE } from './aiBotHelpers';
import { recordedGame } from './recordedGameHelpers';

describe('the march is re-asked on a played board (X7)', () => {
  it(
    're-asks a standing march, and never twice about one piece in one turn',
    () => {
      // The bound, read off a **played** game rather than off an arranged one:
      // the core file pins that a re-ask happens and that it is silent on a board
      // that has not moved, and what only a long game can say is that the arm
      // fires on boards nobody arranged and that the ask never doubles up.
      //
      // The stepper rather than `driveBots` because the claim is about
      // *decisions* — a re-issue is an ordinary `moveUnit` in the log and the
      // only thing that marks it as this arm's is the sentence it carries.
      const game = recordedGame('six-standard', 41);
      const stepper = createBotStepper(game, { warn: () => undefined });
      const asked = new Map<string, { command: Command; refusal: string | null }[]>();
      let reissues = 0;
      let commands = 0;
      let seatTurns = 0;
      for (let turn = 0; turn < 4; turn++) {
        for (const step of stepper.playTurn()) {
          if (step.decision.kind === 'endTurn') {
            seatTurns += 1;
            continue;
          }
          commands += 1;
          if (!step.decision.summary.startsWith('Re-asks a piece already under orders')) continue;
          reissues += 1;
          // A settler's answer is `foundCity`, whose piece is `settlerUnitId`; every
          // other re-asked order names its `unitId`. Two settlers re-asked in one
          // seat-turn used to share the key "undefined" and read as one piece
          // asked twice (2026-09-09, the X1d landing).
          const order = step.decision.command as { unitId?: number; settlerUnitId?: number };
          const unitId = order.unitId ?? order.settlerUnitId;
          expect(unitId, step.decision.summary).toBeDefined();
          const key = `${step.turn}/${step.playerId}/${unitId}`;
          const orders = asked.get(key) ?? [];
          orders.push({ command: step.decision.command, refusal: step.result.ok ? null : step.result.error });
          asked.set(key, orders);
        }
      }
      // Require an actual reissued march so the saved position cannot pass without exercising the rule.
      expect(reissues).toBeGreaterThan(0);
      // And never twice about one piece in one seat's turn — the sheet's bound,
      // asked of the commands rather than of the counter that enforces it.
      const budget = aiConfigFor(undefined, 0).driver.reaskPerTurn;
      for (const [where, orders] of asked) {
        expect(orders.length, JSON.stringify({ where, orders })).toBeLessThanOrEqual(budget);
      }
      // The command count does not run away with the empire: the arm can add at
      // most one order per marching piece per turn, and a seat marching that many
      // pieces would be a seat with nothing else to spend a turn on.
      expect(commands / seatTurns).toBeLessThan(20);
    },
    PATIENCE,
  );
});

describe('the driver is a pure function of the state', () => {
  it(
    'plays the same game twice',
    () => {
      const first = recordedGame('six-standard', 41);
      const second = recordedGame('six-standard', 41);
      for (const game of [first, second]) {
        for (let turn = 0; turn < 4; turn++) driveBots(game, { warn: (message) => { throw new Error(message); } });
      }
      expect(JSON.stringify(second.log)).toBe(JSON.stringify(first.log));
      expect(snapshotState(second.state)).toBe(snapshotState(first.state));
    },
    PATIENCE,
  );
});

/** Past the turn this game first looped on before the fix. */
const TURNS_TO_LOOP = 60;

describe('no seat sends the same unit order twice to an unchanged piece', () => {
  it(
    'plays the six-seat game that used to loop, with no repeated order and no guard firing',
    () => {
      // Seed 3, six bot seats on the standard board, the landing screen's own
      // roster. Before the fix a seat in a game like this one sent one
      // `moveUnit` hundreds of times in a turn: a dug-in warrior jammed behind a
      // friend, called back by `wakeTheCampaign` with the march it already held
      // (browser performance audit, 2026-10-06, finding 1). Two readings,
      // because they fail for different reasons. The log is asked whether an
      // identical order to a piece went out again in one seat's turn and left
      // the piece exactly as the copy before it had (the driver's guard). The
      // driver's report is asked whether the guard ever had to stop a seat (an
      // arm of the policy asking again).
      const game = recordedGame('driver-standard', 51);
      const pieceOf = (command: Command): string => {
        const id = 'unitId' in command ? command.unitId : (command as { settlerUnitId: number }).settlerUnitId;
        return JSON.stringify(game.state.units.find((unit) => unit.id === id) ?? null);
      };
      const idle: string[] = [];
      let repeated = 0;
      while (game.state.turn <= TURNS_TO_LOOP && game.state.winnerId === null) {
        const turn = game.state.turn;
        const after = new Map<string, string>();
        const reports = driveBots(game, {
          warn: () => undefined,
          report: (command) => {
            if (!sentToAPiece(command)) return;
            const key = `${command.playerId}|${JSON.stringify(command)}`;
            const piece = pieceOf(command);
            if (after.get(key) === piece) idle.push(`turn ${turn}: ${key}`);
            after.set(key, piece);
          },
        });
        for (const report of reports) repeated += report.repeated;
        if (game.state.turn === turn) break;
      }
      expect(game.state.turn).toBeGreaterThan(TURNS_TO_LOOP);
      expect(idle.slice(0, 5)).toEqual([]);
      expect(repeated).toBe(0);
    },
    PATIENCE,
  );
});

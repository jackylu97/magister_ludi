/** Check new purchases, solvency, command legality and replay from saved mature empires. */
import { describe, expect, it } from 'vitest';

import { explainEmpireGold } from '../../src/sim/empireGold';
import { dispatch, snapshotState } from '../../src/sim/game';
import { type GameState, realPlayers } from '../../src/sim/state';
import aiJson from '../../data/ai.json';
import { type Played, type Reading, PATIENCE, after, worstGold } from './aiBotHelpers';

import { driveBots } from '../../src/ai/driver';
import { foldEmpireRates } from '../../src/sim/yields/empire';
import { recordedGame } from './recordedGameHelpers';
import type { Command } from '../../src/sim/commands';

/**
 * The standing bill: the charges in `explainEmpireGold`, as a positive figure.
 * It is the same reading the bot's wage cover is sized from (`upkeepBill`,
 * `bot.ts`), and `aiBot.test.ts` reads the cover the same way.
 */
function upkeepBill(state: GameState, playerId: number): number {
  let bill = 0;
  for (const line of explainEmpireGold(state, playerId)) {
    if (line.gold < 0) bill -= line.gold;
  }
  return bill;
}

interface Continued extends Played {
  newCommands: Command[];
  faithRungsGained: number;
  windows: { turn: number; commands: Command[]; snapshot: string }[];
}
let continuation: Continued | null = null;
/** Run current bot decisions from four late positions. Historical purchases do not count. */
function continuedGames(): Continued {
  if (continuation) return continuation;
  const warnings: string[] = [];
  const curve: Reading[] = [];
  const newCommands: Command[] = [];
  const windows: Continued['windows'] = [];
  let stalls = 0;
  let faithRungsGained = 0;
  let game = recordedGame('bot-standard', 61);
  for (const turn of [61, 81, 101, 117]) {
    game = recordedGame('bot-standard', turn);
    const start = game.log.length;
    const rungs = realPlayers(game.state).reduce((sum, player) => sum + player.pantheon.rungs, 0);
    for (let i = 0; i < 4 && game.state.winnerId === null; i++) {
      const before = game.state.turn;
      for (const report of driveBots(game, { warn: (message) => warnings.push(message) })) {
        if (report.refused) warnings.push(`seat ${report.playerId}: ${report.refused} refusals`);
        if (!report.ended) stalls++;
      }
      expect(game.state.turn).toBe(before + 1);
      for (const player of realPlayers(game.state)) curve.push({
        turn: game.state.turn, playerId: player.id, gold: player.gold,
        netGold: foldEmpireRates(game.state, player.id).goldPerTurn ?? 0,
        cities: game.state.cities.filter((city) => city.ownerId === player.id).length,
        beads: player.beads.length, techs: player.techsResearched.length,
      });
    }
    faithRungsGained += realPlayers(game.state).reduce((sum, player) => sum + player.pantheon.rungs, 0) - rungs;
    const commands = game.log.slice(start);
    newCommands.push(...commands);
    windows.push({ turn, commands, snapshot: snapshotState(game.state) });
  }
  continuation = { game, warnings, stalls, curve, decidedAt: game.state.winnerId === null ? null : game.state.turn, newCommands, windows, faithRungsGained };
  return continuation;
}

describe('bot economy on saved late-game positions', () => {
  it(
    'plays them out with nothing refused and nothing stalled',
    () => {
      const played = continuedGames();
      expect(played.warnings).toEqual([]);
      expect(played.stalls).toBe(0);

      if (played.decidedAt === null) expect(played.game.state.turn).toBe(121);
    },
    PATIENCE,
  );

  it(
    'opens both banks rather than hoarding them',
    () => {
      const played = continuedGames();
      const bought = played.newCommands.filter((command) => command.type === 'purchaseItem');
      const banks = new Set(bought.map((command) => command.currency));

      expect(banks.has('gold')).toBe(true);
      const faithSpent =
        banks.has('faith') ||
        played.newCommands.some((command) => command.type === 'performRite') ||
        played.faithRungsGained > 0;
      expect(faithSpent).toBe(true);

      for (const player of realPlayers(played.game.state)) {
        const cover = aiJson.solvency.reserveTurnsOfUpkeep * upkeepBill(played.game.state, player.id);
        const available = Math.max(0, player.gold - cover);
        if (available === 0) continue;
        const retainedShare = available / (available + player.goldSpent);
        expect(retainedShare, `${player.name} kept ${available} gold above reserve and spent ${player.goldSpent}`)
          .toBeLessThan(1 / 3);
      }
    },
    PATIENCE,
  );

  it(
    'keeps every seat solvent after the opening',
    () => {
      const played = continuedGames();
      expect(played.warnings).toEqual([]);

      const floor = -50;
      const offenders = after(played, 60).filter((reading) => reading.gold < floor);
      expect(
        offenders
          .slice(0, 5)
          .map((reading) => `t${reading.turn} seat ${reading.playerId}: ${reading.gold}💰`),
      ).toEqual([]);

      expect(worstGold(played, 60).length).toBeGreaterThan(0);
    },
    PATIENCE,
  );

  it(
    'does not let net income live in the red',
    () => {
      const played = continuedGames();
      const late = after(played, 60);

      const floor = -30;
      const cushion = 10 * aiJson.solvency.arrearsTreasury;
      const worst = late.filter((reading) => reading.netGold < floor && reading.gold < cushion);
      expect(
        worst
          .slice(0, 5)
          .map((reading) => `t${reading.turn} seat ${reading.playerId}: ${reading.netGold}💰/t`),
      ).toEqual([]);
      expect(late.length).toBeGreaterThan(0);
    },
    PATIENCE,
  );

  it(
    'writes a log that replays byte for byte',
    () => {
      const played = continuedGames();
      for (const window of played.windows) {
        const rebuilt = recordedGame('bot-standard', window.turn);
        for (const command of window.commands) expect(dispatch(rebuilt, command).ok).toBe(true);
        expect(snapshotState(rebuilt.state)).toBe(window.snapshot);
      }
    },
    PATIENCE,
  );
});

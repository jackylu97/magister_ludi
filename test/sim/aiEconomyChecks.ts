/** Check new purchases, solvency, command legality and replay from saved mature empires. */
import { afterAll, describe, expect, it } from 'vitest';

import { explainEmpireGold } from '../../src/sim/empireGold';
import { type Game, snapshotState } from '../../src/sim/game';
import { type GameState, realPlayers } from '../../src/sim/state';
import aiJson from '../../data/ai.json';
import { type Played, type Reading, PATIENCE } from './aiBotHelpers';

import type { createBotContinuations } from '../support/botContinuations';
import { LATE_BOT_TURN, type RecordedGameId } from './recordedGameSpecs';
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

type EconomyReading = Omit<Reading, 'netGold'>;
interface Continued extends Omit<Played, 'curve'> {
  curve: EconomyReading[];
  newCommands: Command[];
  faithRungsGained: number;
  windows: { turn: number; commands: Command[]; snapshot: string }[];
}
/** These checks use banked gold. Net income would require an unused empire fold. */
export function observeEconomy(state: GameState): { curve: EconomyReading[]; faithRungs: number } {
  return {
    faithRungs: realPlayers(state).reduce((sum, player) => sum + player.pantheon.rungs, 0),
    curve: realPlayers(state).map((player) => ({
      turn: state.turn, playerId: player.id, gold: player.gold,
      cities: state.cities.filter((city) => city.ownerId === player.id).length,
      beads: player.beads.length, techs: player.techsResearched.length,
    })),
  };
}

/** Register alongside policy checks so overlapping turns run in the same worker. */
export function registerEconomyChecks(
  pool: ReturnType<typeof createBotContinuations<ReturnType<typeof observeEconomy>>>,
  replayPosition: (id: RecordedGameId, turn: number, commands: readonly Command[]) => Game,
): void {
  let continuation: Continued | null = null;
  afterAll(() => { continuation = null; });
  function continuedGames(): Continued {
    if (continuation) return continuation;
    const warnings: string[] = [];
    const curve: EconomyReading[] = [];
    const newCommands: Command[] = [];
    const windows: Continued['windows'] = [];
    let stalls = 0;
    let faithRungsGained = 0;
    const runs = [61, 81, 101, LATE_BOT_TURN['six-standard']].map((turn) => ({ turn, result: pool.get('six-standard', turn, 4) }));
    for (const { turn, result } of runs) {
      warnings.push(...result.warnings);
      stalls += result.stalls;
      for (const reading of result.observations) curve.push(...reading.curve);
      faithRungsGained += result.observations[result.observations.length - 1]!.faithRungs - result.initial.faithRungs;
      newCommands.push(...result.commands);
      windows.push({ turn, commands: result.commands, snapshot: snapshotState(result.game.state) });
    }
    const game = runs[runs.length - 1]!.result.game;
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

        if (played.decidedAt === null) expect(played.game.state.turn).toBe(LATE_BOT_TURN['six-standard'] + 4);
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
        const afterOpening = played.curve.filter((reading) => reading.turn >= 60);
        const offenders = afterOpening.filter((reading) => reading.gold < floor);
        expect(
          offenders
            .slice(0, 5)
            .map((reading) => `t${reading.turn} seat ${reading.playerId}: ${reading.gold}💰`),
        ).toEqual([]);

        expect(afterOpening.length).toBeGreaterThan(0);
      },
      PATIENCE,
    );

    it(
      'writes a log that replays byte for byte',
      () => {
        const played = continuedGames();
        for (const window of played.windows) {
          const rebuilt = replayPosition('six-standard', window.turn, window.commands);
          expect(snapshotState(rebuilt.state)).toBe(window.snapshot);
        }
      },
      PATIENCE,
    );
  });

}

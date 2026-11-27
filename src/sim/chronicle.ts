/**
 * **The chronicle**: one row of figures for each living empire at the end of
 * every turn, kept in the state so the end of a game can draw them as a chart
 * (`src/ui/chronicleScreen.ts`).
 *
 * The user asked for the old Ledger's graphs to move to a view offered at the
 * end of a game (`docs/flags.md`, "The Ledger and the Census; roads' pressure;
 * the mission field (2026-11-27)"), and approved the chart's design the same
 * day ("this looks great").
 *
 * What a row holds
 * ----------------
 * The turn, then for each empire still in the game eleven whole numbers, in the
 * order of `CHRONICLE_MEASURES`: the score, the six yields a turn, the towns,
 * the citizens, the beads and the wonders. Each one is a reading the game
 * already prints somewhere else:
 * - the score is the Standings' own total (`foldScore(explainScore(…))`);
 * - the six yields are the top bar's rates (`readEmpireRates`), floored as the
 *   census floors them, and gold is the net take, so it can be below zero;
 * - the towns and citizens are the towns the empire holds now;
 * - the beads are `Player.beads`, and the wonders are the wonders its towns
 *   hold (`wondersHeldBy`, the score's own count).
 *
 * Why rows and not a replay at the end
 * ------------------------------------
 * A save is the config and the command log, so a replay could rebuild every
 * turn's figures. On a late game that took about a minute and a half. A row is
 * eleven numbers an empire, read once a turn from readings the turn has
 * already made, so the chart opens at once.
 *
 * The rules never read it
 * -----------------------
 * Nothing in `src/sim/` reads `GameState.chronicle` except this file, and no
 * rule depends on it. It is written in one place: the `chronicle` phase in
 * `turn.ts`, near the end of the fixed order, after every phase that can change
 * a figure. It reads the state and the seeded generator is never touched, so a
 * replay of the same log writes the same rows.
 */

import { readEmpireRates } from './readings';
import { explainScore, foldScore } from './score';
import { type GameState, citiesOf, realPlayers, wondersHeldBy } from './state';

/**
 * The figures of one empire's entry, in this order. The order is part of the
 * saved shape: a row stores a list of numbers, and this list says which is
 * which. Add a measure only at the end.
 */
export const CHRONICLE_MEASURES = [
  'score',
  'food',
  'production',
  'gold',
  'science',
  'culture',
  'faith',
  'towns',
  'citizens',
  'beads',
  'wonders',
] as const;

export type ChronicleMeasure = (typeof CHRONICLE_MEASURES)[number];

/** One empire's figures at the end of one turn. */
export interface ChronicleEntry {
  playerId: number;
  /** One whole number for each of `CHRONICLE_MEASURES`, in that order. */
  figures: number[];
}

/** One turn of the chronicle: every empire still in the game, in seat order. */
export interface ChronicleRow {
  /** The turn that ended. */
  turn: number;
  seats: ChronicleEntry[];
}

/**
 * One empire's figures now, in the order of `CHRONICLE_MEASURES`. Pure: it
 * reads the state and writes nothing, so a test can ask it of any board.
 */
export function chronicleFigures(state: GameState, playerId: number): number[] {
  const player = state.players[playerId];
  const rates = readEmpireRates(state, playerId);
  const towns = citiesOf(state, playerId);
  let citizens = 0;
  for (const town of towns) citizens += town.population;
  const byMeasure: Record<ChronicleMeasure, number> = {
    score: foldScore(explainScore(state, playerId)),
    food: rates.foodPerTurn ?? 0,
    production: rates.productionPerTurn ?? 0,
    gold: rates.goldPerTurn ?? 0,
    science: rates.sciencePerTurn ?? 0,
    culture: rates.culturePerTurn ?? 0,
    faith: rates.faithPerTurn ?? 0,
    towns: towns.length,
    citizens,
    beads: player?.beads.length ?? 0,
    wonders: wondersHeldBy(state, playerId),
  };
  return CHRONICLE_MEASURES.map((measure) => Math.floor(byMeasure[measure]));
}

/**
 * This turn's row: every real empire that is still in the game, in seat order.
 * The wild is not an empire (`realPlayers`), and an empire that is out of the
 * game has no row, so its line on the chart ends on the turn it fell.
 */
export function chronicleRowOf(state: GameState): ChronicleRow {
  return {
    turn: state.turn,
    seats: realPlayers(state)
      .filter((player) => !player.eliminated)
      .map((player) => ({ playerId: player.id, figures: chronicleFigures(state, player.id) })),
  };
}

/**
 * **The one writer**: adds this turn's row. The body of the `chronicle` phase
 * in `turn.ts`, and called from nowhere else.
 *
 * A state made before the field existed has no list. The first row this
 * writes starts one, so such a game shows the chronicle from that turn on.
 */
export function recordChronicle(state: GameState): void {
  const rows = (state.chronicle ??= []);
  rows.push(chronicleRowOf(state));
}

/** Every row the game has kept, oldest first. Empty for a game with none yet. */
export function chronicleRows(state: GameState): readonly ChronicleRow[] {
  return state.chronicle ?? [];
}

/** One figure from an entry, by name. Zero for a measure an old row lacks. */
export function chronicleFigure(entry: ChronicleEntry, measure: ChronicleMeasure): number {
  return entry.figures[CHRONICLE_MEASURES.indexOf(measure)] ?? 0;
}

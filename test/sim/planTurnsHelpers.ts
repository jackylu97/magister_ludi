/**
 * The bot's plan length, written out off `data/ai.json` rather than imported from
 * the bot, so that a change to the formula fails the tests that read it.
 */
import aiJson from '../../data/ai.json';

/** The span the settings' forecasts are written over ("this many in 60 turns"). */
export const SPAN = aiJson.score.forecastTurns;

/** The turns a seat plans for on a turn: what the game has left, with a floor. */
export function planAt(turn: number): number {
  return Math.max(aiJson.priorities.horizonFloor, aiJson.score.gameTurns - turn);
}

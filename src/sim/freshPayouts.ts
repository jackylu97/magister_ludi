/**
 * **A card's payout fills its bar at once** (the user's ruling of 2026-12-25,
 * `docs/flags.md`): food grows the town, production finishes the build, science
 * learns the technology and culture deals the draft, on the trigger itself.
 *
 * About forty places in the rules pay a card's one-time yields, and each one
 * settles the bars it expects a card to fill. Several expected only some of
 * them: a commission settled food and culture and left its production and
 * science for the next turn. This function is the one check behind all of
 * them. A payout stays `fresh` until its bar is settled (`cardPayouts.ts`), so
 * the fresh payouts left at the end of a command or a phase are exactly the
 * ones a trigger did not settle.
 *
 * Two callers: `applyCommand`, after an accepted command, and
 * `runEndOfTurnPhases`, after each phase. Both are outside every completion, so
 * a production settlement started here never runs inside another one. That is
 * why the completion riders may leave their production for this function.
 */

import { settleCardPayouts } from './cardPayouts';
import { settleGrowthWindfall, settleProductionWindfall } from './cities';
import { type GameState, type Player, cityById, realPlayers } from './state';
import { settleCultureWindfall } from './statecraft/draft';
import { settleResearchWindfall } from './tech';

/**
 * How many payouts of one seat are settled in one call. A completion can pay
 * another card, so the sweep repeats until nothing is fresh. An ordinary game
 * never reaches this number. It stops the loop if cards ever feed each other
 * without end, and what is left is settled by the next call.
 */
const MOST_STEPS = 200;

export function settleFreshPayouts(state: GameState): void {
  for (const player of realPlayers(state)) {
    for (let step = 0; step < MOST_STEPS; step++) {
      if (!settleOneFresh(state, player)) break;
    }
  }
}

/** Settles the bar of the oldest fresh payout. False when none is left. */
function settleOneFresh(state: GameState, player: Player): boolean {
  const record = player.statecraft.payouts?.find(
    (entry) => entry.fresh === true && entry.yield !== 'gold' && entry.yield !== 'faith',
  );
  if (record === undefined) return false;
  if (record.yield === 'science') {
    settleResearchWindfall(state, player);
  } else if (record.yield === 'culture') {
    settleCultureWindfall(state, player);
  } else {
    const town = record.townId === undefined ? undefined : cityById(state, record.townId);
    // A town that fell or changed hands since it was paid settles nothing here.
    if (town === undefined || town.ownerId !== player.id) {
      settleCardPayouts(player, record.yield, record.townId, null);
    } else if (record.yield === 'food') {
      settleGrowthWindfall(state, town);
    } else {
      settleProductionWindfall(state, town);
    }
  }
  return true;
}

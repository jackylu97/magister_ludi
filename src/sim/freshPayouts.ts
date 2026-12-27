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
 * Two other payments wait for the same moment: the queue items The Registan
 * finishes, and The Welser House's great merchants.
 *
 * Two callers: `applyCommand`, after an accepted command, and
 * `runEndOfTurnPhases`, after each phase. Both are outside every completion, so
 * a production settlement started here never runs inside another one. That is
 * why the completion riders may leave their production for this function.
 */

import { settleCardPayouts } from './cardPayouts';
import { finishFrontItem, settleGrowthWindfall, settleProductionWindfall } from './cities';
import { grantOrQueueGreatPersonOffer } from './greatPeople';
import { type GameState, type Player, cityById, realPlayers } from './state';
import { settleCultureWindfall } from './statecraft/draft';
import { cardMerchantPrice } from './statecraft/evaluator';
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
      if (!settleOneFresh(state, player) && !settleOneQueue(state, player)) break;
    }
  }
  payMerchantLedgers(state);
}

/**
 * **Finishes the next item The Registan owes** (`PlayerStatecraft.queueFinishes`).
 * False when none is left. It runs here for the reason in the module's
 * docblock: the technology may have landed inside a production settlement.
 *
 * What a town finishes can complete another technology (a Symposium's science),
 * and that technology adds the towns again. The chain ends, because each step
 * takes one item off a queue and nothing puts one on.
 */
function settleOneQueue(state: GameState, player: Player): boolean {
  const waiting = player.statecraft.queueFinishes;
  const next = waiting?.shift();
  if (next === undefined) return false;
  if (waiting!.length === 0) delete player.statecraft.queueFinishes;
  const town = cityById(state, next.townId);
  if (town !== undefined && town.ownerId === player.id) finishFrontItem(state, player, town, next.card);
  return true;
}

/**
 * **A great merchant for each `value` gold spent** (The Welser House,
 * `cardMerchantPrice`). `Player.goldSpent` is the running total, so this reads
 * it after every command and phase, and no caller that spends gold needs to
 * announce anything. One large purchase can call several merchants. An offer
 * that finds another waiting is queued behind it.
 *
 * Calling a merchant spends no gold, so it cannot start itself again.
 */
function payMerchantLedgers(state: GameState): void {
  for (const player of realPlayers(state)) {
    const price = cardMerchantPrice(state, player.id);
    if (price === null) {
      if (player.merchantLedger !== undefined) delete player.merchantLedger;
      continue;
    }
    const ledger = (player.merchantLedger ??= { from: player.goldSpent, called: 0 });
    while (player.goldSpent - ledger.from >= price * (ledger.called + 1)) {
      ledger.called += 1;
      grantOrQueueGreatPersonOffer(state, player, 'merchant');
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

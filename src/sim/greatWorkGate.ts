/** The age opens from permanent achievements, without a second stored flag. */
import type { GameState } from './state';
import { GREAT_WORK } from './greatWorkData';
import { isOrderId, orderDef } from './statecraftData';

export function greatWorkOpen(state: GameState): boolean {
  return state.players.some(player => !player.barbarian && (
    player.techsResearched.includes(GREAT_WORK.openingTech) ||
    player.statecraft.orders.some(id => isOrderId(id) && orderDef(id).band >= GREAT_WORK.openingBand)
  ));
}

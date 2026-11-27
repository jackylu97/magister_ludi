/** Shared point writers keep card payouts and city contributions on the same bar. */
import type { GameState } from './state';
import { GREAT_WORK } from './greatWorkData';
import { bumpEconomy } from './slate';

export function addGreatWorkPoints(state: GameState, playerId: number, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const player = state.players[playerId];
  if (!player || player.barbarian) return;
  const work = player.work ??= { points: 0, boons: [] };
  const next = Math.min(GREAT_WORK.stagePoints * GREAT_WORK.stages.length, work.points + amount);
  if (next === work.points) return;
  work.points = next;
  bumpEconomy(state);
}

/** Attacks can remove unfinished progress, but completed stages remain earned. */
export function removeUnfinishedWork(state: GameState, playerId: number, percent: number): number {
  const work = state.players[playerId]?.work;
  if (!work || percent <= 0) return 0;
  const unfinished = work.points % GREAT_WORK.stagePoints;
  const removed = Math.min(unfinished, Math.floor(unfinished * percent / 100));
  if (removed > 0) {
    work.points -= removed;
    bumpEconomy(state);
  }
  return removed;
}

/**
 * A town's queue, checked as the reducer checks it. Its own file because both the
 * town's build choice (`bot.ts`) and the Great Work's (`greatWork.ts`) send a whole
 * queue, and `greatWork.ts` cannot import `bot.ts`.
 */

import type { City, GameState, Player, QueueItem } from '../sim/state';
import { buildError } from '../sim/tech';
import type { UnitTypeId } from '../sim/unitData';

/**
 * **The longest head of this proposal the reducer would actually take** — the
 * one place the bot builds a multi-row queue, and batch R5's answer to the
 * copies model.
 *
 * `setCityProduction` replaces a town's whole queue and `validateQueue` walks
 * the new one row by row, counting the unit rows it has already accepted against
 * the strategic copies the empire can spare. A row it refuses fails the **whole**
 * command, so a queue this bot assembles out of candidates each judged on its
 * own can be refused entire — the town then builds nothing, and because the
 * blocker never clears it proposes the same illegal queue again next turn.
 *
 * So the proposal is walked here exactly as the reducer walks it, and a row the
 * reducer would refuse is dropped rather than left in to sink the command. That
 * is the same treatment `queueAhead` already gave a row the world had killed
 * (a wonder a rival finished); this extends it to the one refusal that depends
 * on what stands *earlier in the same queue*.
 *
 * Building rows and projects pass through the same gate because they have their
 * own reasons to be refused — a wonder another town is raising, a duplicate —
 * and a walk that checked only the unit rows would let those sink the command
 * instead.
 */
export function acceptableQueue(
  state: GameState,
  player: Player,
  city: City,
  rows: readonly QueueItem[],
): QueueItem[] {
  const kept: QueueItem[] = [];
  const queued: UnitTypeId[] = [];
  for (const row of rows) {
    const replacing = { cityId: city.id, queued: [...queued] };
    if (buildError(state, player.id, row.kind, row.id, city, { replacing }) !== null) continue;
    kept.push(row);
    if (row.kind === 'unit') queued.push(row.id);
  }
  return kept;
}

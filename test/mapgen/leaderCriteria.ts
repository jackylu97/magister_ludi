/** A deterministic rotation covers every current leader without crowding a board. */
import { LEADER_IDS, type LeaderId } from '../../src/sim/leaderData';
import type { StartSeat } from '../../src/sim/startPositions';

export const SWEEP_SEEDS = 24;
export const CAST_SIZE = 6;
export function castFor(seed: number): StartSeat[] {
  return LEADER_IDS.filter((_, i) => (i - (seed - 1) * CAST_SIZE % LEADER_IDS.length + LEADER_IDS.length) % LEADER_IDS.length < CAST_SIZE)
    .map((leader) => ({ leader }));
}
export function seatOf(cast: readonly StartSeat[], leader: LeaderId): number {
  return cast.findIndex((seat) => seat.leader === leader);
}
export function appearances(seeds = SWEEP_SEEDS): Map<LeaderId, number> {
  const counts = new Map(LEADER_IDS.map((id) => [id, 0]));
  for (let seed = 1; seed <= seeds; seed++) {
    for (const seat of castFor(seed)) counts.set(seat.leader!, counts.get(seat.leader!)! + 1);
  }
  return counts;
}

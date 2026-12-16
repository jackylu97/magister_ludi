/** Forecast each wager track from the previous age's measured progress. One choice for each track. */
import type { GameState } from '../sim/state';
import { milestoneOffer } from '../sim/wagerMilestones';
import { worldAgeCountdown } from '../sim/worldClock';

export function appraiseMilestoneWagers(
  state: GameState,
  playerId: number,
  ai: { ageTurns: number; driftWeight: number },
  offer: NonNullable<ReturnType<typeof milestoneOffer>>,
) {
  const book = state.wagerBook!;
  const previous = book.ages[book.ages.length - 2];
  const previousSeat = previous?.seats.find((seat) => seat.playerId === playerId);
  const horizon = worldAgeCountdown(state)?.turnsLeft ?? ai.ageTurns;
  const elapsed = Math.max(1, (previous?.closed ?? state.turn) - (previous?.opened ?? state.turn));
  const choices = offer.options.flatMap((option, index) => {
    const m = option.metric;
    const flow = m === 'scienceCulture' || m === 'faithGold' || m === 'buildings' || m === 'purchases';
    const lastAge = previousSeat?.closing?.readings[m] ?? 0;
    const growth = flow ? lastAge : Math.max(0, lastAge - (previousSeat?.opening?.[m] ?? lastAge));
    const projected = option.now + growth * horizon / elapsed * ai.driftWeight;
    // A track pays one bead for each mark reached. The score is the marks the
    // forecast reaches, plus the share of the way to the next one, so a track
    // that almost reaches a mark beats one that is far from it.
    const beads = option.marks.filter((mark) => projected >= mark).length;
    const goal = option.marks[Math.min(2, beads)]!;
    const floor = beads === 0 ? 0 : option.marks[beads - 1]!;
    const share = beads === 3 ? 0 : Math.max(0, Math.min(1, (projected - floor) / (goal - floor)));
    return [{ index, beads, score: beads + share, share, now: option.now, goal, metric: m, projected }];
  });
  choices.sort((a, b) => b.score - a.score || b.share - a.share || a.index - b.index);

  return choices;
}

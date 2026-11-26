/** Forecast milestone choices from the previous age's measured progress. */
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
    return ([0, 1, 2] as const).map((mark) => {
      const goal = option.marks[mark];
      const share = Math.max(0, projected) / goal;
      const score = share >= 1 ? mark + 1 : share;
      return { index, mark, score, share, now: option.now, goal, metric: m, projected };
    });
  });
  choices.sort((a, b) =>
    b.score - a.score ||
    Number(b.now >= b.goal) - Number(a.now >= a.goal) ||
    b.share - a.share || a.index - b.index || a.mark - b.mark);

  return choices;
}

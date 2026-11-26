/** Pay milestone rewards and close each age after its final yields. */
import { type BeadFamily, isBeadGrantId } from './beadData';
import {
  awardBead,
  type BeadAward,
} from './beads';
import type { GameState } from './state';
import { ageClosesThisTurn, currentWorldAge } from './worldClock';
import { currentWagerAge, MILESTONE_RULES } from './wagerMilestoneData';
import { closeMilestoneAge, openMilestoneAge, payMilestones } from './wagerMilestones';

function payWagerBeads(
  state: GameState,
  playerId: number,
  family: BeadFamily,
  beads: number,
  awards: BeadAward[],
): void {
  const id = WAGER_BEAD_OF_FAMILY[family];
  if (!isBeadGrantId(id)) return;
  for (let paid = 0; paid < beads; paid += 1) {
    const award = awardBead(state, playerId, id, 0);
    if (award) awards.push(award);
  }
}

const WAGER_BEAD_OF_FAMILY: Record<BeadFamily, string> = {
  domination: 'theWagerOfArms',
  culture: 'theWagerOfTheMuse',
  science: 'theWagerOfTheLamp',
  economic: 'theWagerOfThePurse',
};

export function isWagerBeadId(id: string): boolean {
  return (
    id === WAGER_BEAD_OF_FAMILY.domination ||
    id === WAGER_BEAD_OF_FAMILY.culture ||
    id === WAGER_BEAD_OF_FAMILY.science ||
    id === WAGER_BEAD_OF_FAMILY.economic
  );
}

export function collectMilestoneAwards(state: GameState, awards: BeadAward[]): void {
  payMilestones(state, (playerId, metric, _mark, beads) => {
    const family = MILESTONE_RULES.families[metric] as BeadFamily;
    payWagerBeads(state, playerId, family, beads, awards);
  });
}

interface WagerReport { beads: BeadAward[]; wagerDealt?: number }

export function runWagers(state: GameState, report?: WagerReport): void {
  const book = state.wagerBook;
  const age = currentWagerAge(state);
  if (!book || !age) return;
  const awards: BeadAward[] = [];
  const worldAge = currentWorldAge(state);
  if (book.setup.mode === 'calibrated') collectMilestoneAwards(state, awards);
  // The book identifies the age that earned these yields, even if the clock
  // has already replaced its closing stamp with the next countdown.
  if (state.winnerId !== null || worldAge > age.age || (ageClosesThisTurn(state) && state.ageClose?.age === age.age)) {
    closeMilestoneAge(state);
    if (state.winnerId === null && worldAge > age.age && worldAge <= 4) {
      openMilestoneAge(state, worldAge);
      if (report && book.setup.mode === 'calibrated') report.wagerDealt = worldAge;
    }
  }
  if (report) report.beads.push(...awards);
}

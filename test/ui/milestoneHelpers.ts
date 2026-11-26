import { WAGER_METRICS, type WagerCalibration } from '../../src/sim/wagerMilestoneData';
import { openMilestoneAge } from '../../src/sim/wagerMilestones';
import { newGame } from '../sim/newGameHelpers';
export function milestoneUiState() {
  const marks = () => Object.fromEntries(WAGER_METRICS.map((id) => [id, [100, 200, 300]]));
  const calibration = { weights: { perArmyStrength: 1, perDefeat: 1 }, marks: {
    1: { score: [100, 200, 300] }, 2: marks(), 3: marks(), 4: marks(),
  } } as WagerCalibration;
  const state = newGame({ seed: 14, sizeName: 'duel',
    players: [{ name: 'Human', color: 'red', isHuman: true }, { name: 'Bot', color: 'blue' }],
    wagerSetup: { mode: 'calibrated', calibration } });
  openMilestoneAge(state, 2);
  return state;
}

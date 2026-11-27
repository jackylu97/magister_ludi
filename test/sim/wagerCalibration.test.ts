import { describe, expect, it } from 'vitest';
import { empiricalMarks, fitCalibration, heldOutReach, type Sample } from '../../scripts/wagerCalibrationAnalysis';
import { play, wagerRewards } from '../../scripts/wagerCalibrationGame';
import { WAGER_METRICS, defaultWagerSetup, wagerSetupCopy, type WagerMetric } from '../../src/sim/wagerMilestoneData';
import { militaryScoreLines } from '../../src/sim/score';
import { createGame, saveGame, loadGame, snapshotState } from '../../src/sim/game';
import { milestoneOffer } from '../../src/sim/wagerMilestones';
import measurements from '../../docs/plans/wager-study-results-2026-11-26.json';
import medians from '../../docs/plans/wager-playtest-medians-2026-11-26.json';

function samples(options: { noAgeTwoBuildings?: boolean } = {}): Sample[] {
  return ([1, 2, 3, 4] as const).flatMap((age) => Array.from({ length: 12 }, (_, i) => {
    const n = i + 1;
    const readings = Object.fromEntries(WAGER_METRICS.map((metric) => [metric, n])) as Record<WagerMetric, number>;
    return { seed: n, seat: 0, sizeName: 'duel', seatCount: 2, age, opened: 1, closed: 20, ending: 'age' as const,
      opening: undefined, closing: { readings: options.noAgeTwoBuildings && age === 2 ? { ...readings, buildings: 0 } : readings, army: n * 4, defeats: n * 2, scoreLines: [{ label: 'Citizens', count: n, value: n }] } };
  }));
}

describe('wager calibration', () => {
  it('uses the median recorded bot at each age for provisional playtest marks', () => {
    const setup = defaultWagerSetup();
    if (setup.mode !== 'calibrated') throw Error('Missing playtest calibration');
    const samples = measurements.games.flatMap(game => game.samples);
    for (const age of [1, 2, 3, 4] as const) {
      const rows = samples.filter(sample => sample.age === age && sample.closing).map(sample => sample.closing!);
      expect(rows).toHaveLength(age === 4 ? 6 : 27);
      for (const metric of age === 1 ? ['score'] as const : WAGER_METRICS) {
        const values = rows.map(row => row.readings[metric] + (metric === 'score'
          ? militaryScoreLines(row.defeats, row.army, setup.calibration.weights).reduce((sum, line) => sum + line.value, 0) : 0)).sort((a, b) => a - b);
        const median = (values[Math.floor((values.length - 1) / 2)]! + values[Math.floor(values.length / 2)]!) / 2;
        const middle = Math.max(2, Math.round(median));
        const marks = [Math.max(1, Math.min(middle - 1, Math.floor(median * .75))), middle, Math.max(middle + 1, Math.ceil(median * 1.25))];
        expect((setup.calibration.marks[age] as Record<string, number[]>)[metric], `Age ${age}, ${metric}`).toEqual(marks);
        expect((medians.ages[age] as Record<string, { median: number; seats: number }>)[metric]).toEqual({ median, seats: rows.length });
      }
    }
  });

  it('copies the default marks into new saves and opens the first-age wager', () => {
    const setup = defaultWagerSetup();
    const game = createGame({ seed: 14, sizeName: 'duel', wagerSetup: setup,
      players: [{ name: 'Human', color: 'red', isHuman: true }, { name: 'Bot', color: 'blue' }] });
    expect(milestoneOffer(game.state, 0)?.age).toBe(1);
    expect(snapshotState(loadGame(saveGame(game)).state)).toBe(snapshotState(game.state));
    if (setup.mode !== 'calibrated') throw Error('Missing playtest calibration');
    setup.calibration.marks[1].score[0] = 1;
    expect(defaultWagerSetup()).not.toEqual(setup);
    expect(game.config.wagerSetup).toEqual(defaultWagerSetup());
  });

  it('counts the first-age marks separately from later middle-mark rewards', () => {
    const ages = ([1, 2, 3, 4] as const).map(age => ({ age, opened: age, dealt: [], seats: [{
      playerId: 0, scienceCulture: 0, faithGold: 0, purchases: 0, buildings: 0,
      reached: [{ mark: age === 1 ? 0 as const : 1 as const, turn: age }],
    }] }));
    expect(wagerRewards(ages, 0)).toBe(7);
    expect(wagerRewards(ages.slice(0, 3), 0)).toBe(5);
    expect(wagerRewards(ages, 1)).toBe(0);
  });

  it('reports an unfinished age for every seat at a one-turn measurement cap', () => {
    const board = { sizeName: 'duel', seatCount: 2 };
    const result = play({
      policy: { name: 'unit test' }, boards: [board], leaders: ['alexanderTheGreat', 'mansaMusa'],
      trainingSeeds: [5], heldOutSeeds: [13], turnLimit: 1,
    }, 5, board, 'measure', { mode: 'measure' });
    expect(result.finalTurn).toBe(2);
    expect(result.samples.map((s) => [s.seat, s.age, s.ending])).toEqual([[0, 1, 'turn limit'], [1, 1, 'turn limit']]);
    expect(result.samples.every((s) => s.closing === null && s.opening !== undefined)).toBe(true);
    expect(result.seats.every((s) => !s.enteredAgeIV)).toBe(true);
  });

  it('selects the highest observed mark reached by the target share, including ties', () => {
    const reach = empiricalMarks([1, 1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9])!;
    expect(reach.map((r) => r.mark)).toEqual([2, 4, 8]);
    expect(reach.map((r) => r.reached)).toEqual([9, 6, 2]);
    expect(empiricalMarks([3, 3, 3, 3])![2]?.fraction).toBe(1);
  });

  it('prices the two lines from the measured counts and reprices the score before setting marks', () => {
    const data = samples();
    const proposal = fitCalibration(data);
    expect(proposal.issues).toEqual([]);
    const calibration = proposal.calibration!;
    expect(calibration.weights).toEqual({ perDefeat: 0.5, perArmyStrength: 0.25 });
    expect(calibration.marks[1].score).toEqual([12, 21, 33]);
    expect(calibration.marks[2].population).toEqual([4, 7, 11]);
    expect(proposal.ages[0]!.scoreLines.map((line) => line.share)).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(() => wagerSetupCopy({ mode: 'calibrated', calibration })).not.toThrow();
    // Held-out games use the score their calibrated rules already computed.
    const holdout = heldOutReach(data, calibration);
    expect(holdout[0]!.metrics[0]!.reach.map((r) => r.reached)).toEqual([1, 0, 0]);
  });

  it('keeps raw tied and zero marks for review and excludes ages cut short by the turn limit', () => {
    const data = samples({ noAgeTwoBuildings: true });
    const proposal = fitCalibration([...data, { ...data[0]!, ending: 'turn limit', closing: null, closed: null }]);
    expect(proposal.calibration).toBeNull();
    expect(proposal.issues).toContain('Zero, negative or coincident marks: age 2, buildings');
    expect(proposal.ages[1]?.metrics.find((m) => m.metric === 'buildings')?.reach?.map((r) => r.mark)).toEqual([0, 0, 0]);
    expect(proposal.ages[0]?.seats).toBe(12);
    expect(fitCalibration(data.filter((s) => s.age < 4)).issues).toContain('Missing age 4');
  });
});

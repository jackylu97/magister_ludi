import { describe, expect, it } from 'vitest';

import { type BeadCardId, anyBeadDef } from '../../src/sim/beadData';
import { abacusBeadInk } from '../../src/ui/abacusFamilies';
import { countingRows, trackProgress } from '../../src/ui/milestoneTable';
import { markCentres, rodBeads } from '../../src/ui/milestoneLayout';
import { OFFER_START, wagerOfferReading } from '../../src/ui/wagerOffer';
import { milestoneUiState } from './milestoneHelpers';

describe('the two faces of the milestone table', () => {
  it('keeps well-spaced marks in place, separating close labels at both ends', () => {
    expect(markCentres([2, 5, 8], 1, 9, 2)).toEqual([2, 5, 8]);
    expect(markCentres([0, 0, 0], 1, 9, 2)).toEqual([1, 3, 5]);
    expect(markCentres([10, 10, 10], 1, 9, 2)).toEqual([5, 7, 9]);
  });

  it('reports all immediate marks on a track and the distance to the next one', () => {
    const panel = wagerOfferReading(milestoneUiState(), 0, OFFER_START)!.panels[2]!;
    const progress = (now: number) => trackProgress({ ...panel, now });
    expect(progress(0)).toContain('100 to the next mark');
    expect(progress(100)).toBe('1 bead now · 100 to the next mark');
    expect(progress(275)).toBe('2 beads now · 25 to the next mark');
    expect(progress(300)).toBe('3 beads now');
    expect(trackProgress({ ...panel, pressable: false, note: 'Already paid.' })).toBe('Already paid.');
    expect(trackProgress({ ...panel, dress: 'closed' })).toBe('Closed for this age');
  });

  it('preserves the order, family and full count of a long rod, excluding the Opus', () => {
    const bead = (id: BeadCardId) => {
      const { kind, def } = anyBeadDef(id);
      return { id, kind, family: def.family, turn: 1 };
    };
    const earned = Array.from({ length: 10 }, (_, i) => bead(i % 2 ? 'theWagerOfArms' : 'theWagerOfTheLamp'));
    const [row] = countingRows([{ playerId: 3, name: 'Cleopatra', color: 0xabc, beads: [...earned, bead('theGoldenBead')] }]);
    expect(row).toEqual({ id: 3, name: 'Cleopatra', ink: '#000abc', beads: earned.map(b => abacusBeadInk(b.family)) });
  });

  it('keeps counters on each spindle before and after sliding, including twelve-seat games', () => {
    for (const seats of [2, 4, 6, 12]) {
      const height = 2.41 / Math.max(4, seats);
      for (const count of [0, 1, 6, 7, 8, 10, 15, 21, 30]) {
        const beads = rodBeads(count, height);
        expect(beads).toHaveLength(Math.max(7, count));
        beads.forEach((b, i) => {
          expect(b.ry).toBeLessThan(height / 2);
          expect(b.x - b.rx).toBeGreaterThan(-1.69);
          expect(b.start + b.rx).toBeLessThan(2.922);
          expect(b.x).toBeLessThanOrEqual(b.start);
          if (i) {
            const prev = beads[i - 1]!;
            expect(b.x - b.rx).toBeGreaterThan(prev.x + prev.rx);
            expect(b.start - b.rx).toBeGreaterThan(prev.start + prev.rx);
          }
        });
      }
    }
  });
});

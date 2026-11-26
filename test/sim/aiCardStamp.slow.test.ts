/** Compare bot card values with independent simulation effects on saved positions. */
import { beforeAll, describe, expect, it } from 'vitest';

import { snapshotState } from '../../src/sim/game';
import { recordedGame } from './recordedGameHelpers';
import { auditPositions, checkCardPositions, type Findings } from './aiCardAuditHelpers';

// These positions preserve the played-game coverage without replaying its opening.
const RECORDED = [41, 81, 121];
const PATIENCE = 1_200_000;

describe('card valuation on recorded economies', () => {
  describe('card values compared with simulated effects', () => {
    let findings: Findings;
    beforeAll(async () => {
      const snapshots = RECORDED.map((turn) => snapshotState(recordedGame('six-duel', turn).state));
      findings = await checkCardPositions(auditPositions(snapshots));
    }, PATIENCE);

    it('matches each card value to its simulated effects', () => {
      expect(findings.stamped).toBeGreaterThan(1000);
      expect(findings.stampOff).toEqual([]);
      expect(findings.meterLinesOff).toEqual([]);
    });

    it('counts current income once', () => {
      expect(findings.seenChecked).toBeGreaterThan(200);
      expect(findings.seenOff).toEqual([]);
    });

    it('keeps indirect effects out of current income', () => {
      expect(findings.unseenChecked).toBeGreaterThan(200);
      expect(findings.unseenOff).toEqual([]);
    });

    it('covers every effect type classified as current income', () => {
      const missing: string[] = [];
      for (const [shape, row] of findings.booksShapes) {
        if (row.walked > 0 && row.moved === 0) {
          missing.push(`${shape}: ${row.instances} cards, the walk prices ${row.walked} today, none moves the books`);
        }
      }
      expect(findings.booksShapes.size).toBeGreaterThan(15);
      expect(missing).toEqual([]);
    });
  });
});

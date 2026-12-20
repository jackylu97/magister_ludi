/** Compare bot card values with independent simulation effects on saved positions. */
import { beforeAll, describe, expect, it } from 'vitest';

import { snapshotState } from '../../src/sim/game';
import { recordedGame } from './recordedGameHelpers';
import { auditPositions, checkCardCases, representativeCardCases, type Findings } from './aiCardAuditHelpers';
import { LATE_BOT_TURN } from './recordedGameSpecs';

// Sample different economies. The full card-by-seat matrix is test:card-audit.
// The last recorded turn of the six-duel game follows the late position.
const RECORDED = [41, 81, LATE_BOT_TURN['six-duel'] + 4];
const PATIENCE = 180_000;

describe('card valuation on recorded economies', () => {
  describe('card values compared with simulated effects', () => {
    let findings: Findings;
    beforeAll(async () => {
      const snapshots = RECORDED.map((turn) => snapshotState(recordedGame('six-duel', turn).state));
      const positions = auditPositions(snapshots);
      const cases = representativeCardCases(positions.slice(0, RECORDED.length));
      // Controlled regressions put their interacting cards on seat zero.
      for (const state of positions.slice(RECORDED.length)) cases.push(...representativeCardCases([state]));
      findings = await checkCardCases(cases);
    }, PATIENCE);

    it('matches each card value to its simulated effects', () => {
      expect(findings.stamped).toBeGreaterThan(100);
      expect(findings.stampOff).toEqual([]);
      expect(findings.meterLinesOff).toEqual([]);
    });

    it('counts current income once', () => {
      expect(findings.seenChecked).toBeGreaterThan(20);
      expect(findings.seenOff).toEqual([]);
    });

    it('keeps indirect effects out of current income', () => {
      expect(findings.unseenChecked).toBeGreaterThan(20);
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

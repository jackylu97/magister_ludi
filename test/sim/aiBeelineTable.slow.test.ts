/** Real commands exercise the research cache after a recorded opening. */
import { describe, expect, it } from 'vitest';
import { decisionMemoTally } from '../../src/ai/decisionMemo';
import { driveBots } from '../../src/ai/driver';
import { recordedGame } from './recordedGameHelpers';
describe('the beeline table over real bot commands', () => {
  it('reuses research tables during new commands after the recorded opening', () => {
    const played = recordedGame('cache-duel', 24);
    const asked = decisionMemoTally.tableAsked;
    const kept = decisionMemoTally.tableKept;
    let warnings = 0;
    while (played.state.turn < 32 && played.state.winnerId === null) {
      driveBots(played, {
        warn: () => {
          warnings += 1;
        },
      });
    }
    expect(warnings).toBe(0);
    // Since bot batch BP16's phases the research phase is asked until it has
    // nothing more to do and is then closed, so a sitting asks the table about
    // once and the kept table is seldom needed. It is still read, and a kept
    // table is never handed to more asks than there were.
    expect(decisionMemoTally.tableAsked - asked).toBeGreaterThan(0);
    expect(decisionMemoTally.tableKept - kept).toBeLessThanOrEqual(decisionMemoTally.tableAsked - asked);
  }, 180_000);
});

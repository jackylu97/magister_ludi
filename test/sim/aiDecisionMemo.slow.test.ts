/** Compare cached and fresh calculations during a sequence of real bot turns. */
import { describe, expect, it } from 'vitest';
import { decisionMemoTally, setDecisionMemoShadow } from '../../src/ai/decisionMemo';
import { driveBots } from '../../src/ai/driver';
import { heldFieldsTally } from '../../src/sim/pathfind';
import { setSlateShadow, slateShadow } from '../../src/sim/slate';
import { recordedGame } from './recordedGameHelpers';

describe('a short game of real bot commands, with both shadow checks on', () => {
  it('hands back only what a fresh reading gives, and the memos answer', () => {
    const played = recordedGame('cache-duel', 28);
    const cards = decisionMemoTally.cardKept;
    const effects = decisionMemoTally.effectsKept;
    const fields = heldFieldsTally.kept;
    // The spend arm's kept "nothing to buy" (bot batch BP16) is checked under
    // the same switch.
    const spends = decisionMemoTally.spendAsked;
    const slate = slateShadow();
    setSlateShadow(true);
    setDecisionMemoShadow(true);
    let warnings = 0;
    try {
      while (played.state.turn < 36 && played.state.winnerId === null) {
        driveBots(played, {
          warn: () => {
            warnings += 1;
          },
        });
      }
    } finally {
      setDecisionMemoShadow(false);
      setSlateShadow(slate);
    }
    expect(warnings).toBe(0);
    expect(decisionMemoTally.cardKept - cards).toBeGreaterThan(0);
    expect(decisionMemoTally.effectsKept - effects).toBeGreaterThan(50);
    expect(heldFieldsTally.kept - fields).toBeGreaterThan(50);
    // Since bot batch BP16's phases the spend arm is asked once a sitting and
    // again only after the purse moved, so its memo is asked and seldom kept.
    expect(decisionMemoTally.spendAsked - spends).toBeGreaterThan(0);
  }, 120_000);
});


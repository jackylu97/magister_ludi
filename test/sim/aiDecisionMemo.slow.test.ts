/** Compare cached and fresh calculations during a sequence of real bot turns. */
import { beforeAll, describe, expect, it } from 'vitest';
import { decisionMemoShadow, decisionMemoTally, setDecisionMemoShadow } from '../../src/ai/decisionMemo';
import { driveBots } from '../../src/ai/driver';
import { heldFieldsTally } from '../../src/sim/pathfind';
import { setSlateShadow, slateShadow } from '../../src/sim/slate';
import { recordedGame } from './recordedGameHelpers';

describe('a short game of real bot commands, with both shadow checks on', () => {
  let result: { warnings: number; cards: number; effects: number; fields: number; spends: number; asked: number; kept: number };
  beforeAll(() => {
    const played = recordedGame('cache-duel', 28);
    const asked = decisionMemoTally.tableAsked;
    const kept = decisionMemoTally.tableKept;
    const decisionShadow = decisionMemoShadow();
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
        const turn = played.state.turn;
        driveBots(played, {
          warn: () => {
            warnings += 1;
          },
        });
        expect(played.state.turn).toBe(turn + 1);
      }
    } finally {
      setDecisionMemoShadow(decisionShadow);
      setSlateShadow(slate);
    }
    result = {
      warnings, cards: decisionMemoTally.cardKept - cards,
      effects: decisionMemoTally.effectsKept - effects, fields: heldFieldsTally.kept - fields,
      spends: decisionMemoTally.spendAsked - spends,
      asked: decisionMemoTally.tableAsked - asked, kept: decisionMemoTally.tableKept - kept,
    };
  }, 120_000);

  it('returns the same values as fresh calculations and reuses decision and path readings', () => {
    expect(result.warnings).toBe(0);
    expect(result.cards).toBeGreaterThan(0);
    expect(result.effects).toBeGreaterThan(50);
    expect(result.fields).toBeGreaterThan(50);
    expect(result.spends).toBeGreaterThan(0);
  });

  it('also exercises the research table during the same new commands', () => {
    expect(result.warnings).toBe(0);
    expect(result.asked).toBeGreaterThan(0);
    expect(result.kept).toBeLessThanOrEqual(result.asked);
  });
});

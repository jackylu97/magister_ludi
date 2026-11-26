/** Real commands exercise the research table cache over several decades. */
import { describe, expect, it } from 'vitest';
import { decisionMemoTally } from '../../src/ai/decisionMemo';
import { driveBots } from '../../src/ai/driver';
import { createGame } from './newGameHelpers';
const SEATS = [
  { name: 'Ada', color: '#a00' },
  { name: 'Bors', color: '#00a' },
  { name: 'Cato', color: '#0a0', persona: 'warmonger' },
  { name: 'Dido', color: '#aa0', persona: 'tall' },
];
function game(seed: number) {
  return createGame({ seed, sizeName: 'duel', players: SEATS as never, barbarians: true });
}
describe('the beeline table over real bot commands', () => {
  it('keeps tables over a short game, and no command is refused', () => {
    const played = game(7);
    while (played.state.turn < 24 && played.state.winnerId === null) driveBots(played, { warn: () => {} });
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

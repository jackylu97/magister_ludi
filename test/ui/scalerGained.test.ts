/** The figure the Scaler animation compares: only a card with the Scaler keyword has one. */
import { describe, expect, it } from 'vitest';

import { scalerGainedFace } from '../../src/ui/scalerValue';
import { bareState } from '../sim/improvementHelpers';

describe('the figure a Scaler has gained', () => {
  it('changes when the card counts another moment', () => {
    const state = bareState();
    const sc = state.players[0]!.statecraft;
    sc.orders.push('theGatheringHost');
    const before = scalerGainedFace(state, 0, 'theGatheringHost');
    sc.tallies.push({ card: 'theGatheringHost', count: 1 });
    const after = scalerGainedFace(state, 0, 'theGatheringHost');
    expect(before).not.toBeNull();
    expect(after).not.toBe(before);
  });

  it('holds until a step card reaches its step', () => {
    const state = bareState();
    const sc = state.players[0]!.statecraft;
    sc.tallies.push({ card: 'theMakersOfLand', count: 0 });
    const at = (count: number): string | null => {
      sc.tallies[0]!.count = count;
      return scalerGainedFace(state, 0, 'theMakersOfLand');
    };
    expect(at(2)).toBe(at(0));
    expect(at(3)).not.toBe(at(0));
  });

  it('gives no figure for a card that reads a count of the empire', () => {
    // The Book of Settlements pays for every town founded from the moment it is seated.
    expect(scalerGainedFace(bareState(), 0, 'theBookOfSettlements')).toBeNull();
  });
});

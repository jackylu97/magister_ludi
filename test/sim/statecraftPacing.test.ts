/**
 * The price of a draft, which is a pure function and belongs in the core tier.
 *
 * How often a draft lands is a pacing number. It is measured over eighty turns
 * of a scripted empire in `statecraftPacing.slow.test.ts`.
 */

import { describe, expect, it } from 'vitest';

import { draftCost } from '../../src/sim/statecraft';

describe('the price of a draft', () => {
  it('is the table the user approved on 2026-12-23', () => {
    // `docs/plans/draft-reform-2026-12-23.md`, section 2.
    const table = [0, 1, 2, 3, 4].map((tier) => [0, 1, 2, 3, 4].map((picks) => draftCost(tier, picks)));
    expect(table).toEqual([
      [15, 17, 18, 20, 21],
      [60, 66, 72, 78, 84],
      [240, 264, 288, 312, 336],
      [960, 1056, 1152, 1248, 1344],
      [3840, 4224, 4608, 4992, 5376],
    ]);
  });

  it('rises slowly inside a tier and jumps at a Reform', () => {
    for (let tier = 0; tier < 4; tier++) {
      for (let picks = 0; picks < 10; picks++) {
        expect(draftCost(tier, picks + 1)).toBeGreaterThan(draftCost(tier, picks));
        // Ten more hands in a tier still cost less than one hand of the next.
        expect(draftCost(tier, picks)).toBeLessThan(draftCost(tier + 1, 0));
      }
    }
  });

  it('keeps the Tier IV price in Tier V, which brings no government', () => {
    for (let picks = 0; picks < 10; picks++) expect(draftCost(5, picks)).toBe(draftCost(4, picks));
  });
});

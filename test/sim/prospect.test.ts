import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { type Command, applyCommand } from '../../src/sim/commands';
import { createUnit } from '../../src/sim/state';
import { ABILITY_IDS, TECH_IDS, abilityDef, techDef } from '../../src/sim/techData';
import { at, bareState } from './improvementHelpers';

/**
 * The Survey action is removed (the user's ruling of 2026-11-27,
 * `docs/plans/age-four-and-tiers-build-2026-11-27.md`, batch 3). These tests
 * check that an old `prospect` command is refused and changes nothing, and
 * that a hill keeps no survey fields.
 */
describe('the removed Survey action', () => {
  it('refuses an old prospect command and leaves the state unchanged', () => {
    const state = bareState();
    foundCityAt(state, 0, at(state, 5, 5));
    at(state, 5, 4).hills = true;
    const worker = createUnit(state, 0, 'worker', 5, 4);
    const before = JSON.stringify(state);
    const old = { type: 'prospect', playerId: 0, unitId: worker.id } as unknown as Command;
    const result = applyCommand(state, old);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Unknown command type "prospect"/);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('leaves no survey fields on a hill', () => {
    const state = bareState();
    const tile = at(state, 5, 4);
    tile.hills = true;
    expect('vein' in tile).toBe(false);
    expect('surveyed' in tile).toBe(false);
    expect('surfacedBy' in tile).toBe(false);
  });
});

/**
 * **"Scout", everywhere a player reads** (ruled 2026-09-03).
 *
 * The `isExplorer` marker is code vocabulary and stays. It is named for the
 * kind of unit, and a second pathfinder would be one too. A player reads the
 * name of the unit they actually have, so no rules text in the data says
 * "explorer" while the roster holds one scout.
 *
 * A sweep of the data rather than a check of one string, because the failure
 * this guards against is the next row someone writes with the code's word.
 */
describe('the word a player reads for a scout', () => {
  const EXPLORER = /\bexplorers?\b/i;

  it('is never “explorer” in a technology’s rules', () => {
    for (const id of TECH_IDS) {
      const note = techDef(id).note;
      if (note === undefined) continue;
      expect(EXPLORER.test(note), `${id}: ${note}`).toBe(false);
    }
  });

  it('is never “explorer” in an ability’s summary', () => {
    for (const id of ABILITY_IDS) {
      const { summary } = abilityDef(id);
      expect(EXPLORER.test(summary), `${id}: ${summary}`).toBe(false);
    }
  });
});

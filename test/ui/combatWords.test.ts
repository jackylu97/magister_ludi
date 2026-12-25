/** The notice for a fight another seat started (`src/ui/combatWords.ts`). */
import { describe, expect, it } from 'vitest';

import { attackOutcomeWords } from '../../src/ui/combatWords';

describe('the notice for an attack on your unit', () => {
  it('says when the attacker died, and when it joined you', () => {
    const base = { attackerId: 7, attackerSurvived: true, capturedUnitId: null };
    expect(attackOutcomeWords(base, 'a warrior')).toBe('was attacked by a warrior');
    expect(attackOutcomeWords({ ...base, attackerSurvived: false }, 'a warrior')).toBe('killed a warrior that attacked it');
    expect(attackOutcomeWords({ ...base, attackerSurvived: false, capturedUnitId: 7 }, 'a warrior')).toBe(
      'beat a warrior that attacked it, and it joined you',
    );
  });
});

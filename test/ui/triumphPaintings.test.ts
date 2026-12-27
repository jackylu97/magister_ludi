/**
 * The Triumph paintings (`src/ui/triumphPaintings.ts`): one file for each Triumph,
 * and none without a row.
 */
import { describe, expect, it } from 'vitest';

import { TRIUMPH_IDS } from '../../src/sim/triumphData';
import { triumphPaintingUrl } from '../../src/ui/triumphPaintings';

const FILES = Object.keys(import.meta.glob('../../public/art/splash/triumphs/*.jpg', { query: '?url' }))
  .map((path) => path.replace('../../public', ''))
  .sort();

describe('the Triumph paintings', () => {
  it('has one file for each Triumph', () => {
    expect(TRIUMPH_IDS.map(triumphPaintingUrl).sort()).toEqual(FILES);
  });
});

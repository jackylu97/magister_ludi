/**
 * The Great Work paintings (`src/ui/greatWorkPaintings.ts`): the list and the
 * folder agree, and every boon has a picture.
 */
import { describe, expect, it } from 'vitest';

import { WORK_BOONS, WORK_BOON_IDS } from '../../src/sim/greatWorkData';
import { GREAT_WORK_PAINTINGS, greatWorkPaintingUrl } from '../../src/ui/greatWorkPaintings';

const FILES = Object.keys(import.meta.glob('../../public/art/splash/greatWork/*.jpg', { query: '?url' }))
  .map((path) => path.replace('../../public', ''))
  .sort();

describe('the Great Work paintings', () => {
  it('names every file in the folder, and no other', () => {
    expect(GREAT_WORK_PAINTINGS.map(greatWorkPaintingUrl).sort()).toEqual(FILES);
  });

  it('has a picture for every boon', () => {
    for (const id of WORK_BOON_IDS) expect(GREAT_WORK_PAINTINGS, id).toContain(WORK_BOONS[id].element);
  });
});

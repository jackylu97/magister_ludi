/**
 * The painted views of the independent towns and of the discoveries, against
 * the folders the page loads them from. The files are not read.
 */
import { describe, expect, it } from 'vitest';

import { DISCOVERY_IDS } from '../../src/sim/discoveryData';
import { INDEPENDENT_IDS } from '../../src/sim/independentData';
import { TOWN_PAINTINGS, TOWN_PAINTINGS_PATH, townPaintingUrl } from '../../src/ui/townPaintings';

const names = (files: Record<string, unknown>) =>
  Object.keys(files)
    .map((path) => path.split('/').pop()!.slice(0, -'.jpg'.length))
    .sort();
const FILES = names(import.meta.glob('../../public/art/splash/towns/*.jpg', { query: '?url' }));

describe('the paintings of the discoveries', () => {
  it('are one for each row, since the draft card asks for every one', () => {
    const files = names(import.meta.glob('../../public/art/splash/discoveries/*.jpg', { query: '?url' }));
    expect(files).toEqual([...DISCOVERY_IDS].sort());
  });
});

describe('the paintings of the independent towns', () => {
  it('are exactly the files in the folder, in order', () => {
    expect([...TOWN_PAINTINGS]).toEqual(FILES);
  });

  it('belong to towns the table knows', () => {
    for (const id of TOWN_PAINTINGS) expect(INDEPENDENT_IDS as readonly string[]).toContain(id);
    expect(townPaintingUrl('kyoto')).toBe(`${TOWN_PAINTINGS_PATH}kyoto.jpg`);
    expect(townPaintingUrl('nowhere')).toBeNull();
  });
});

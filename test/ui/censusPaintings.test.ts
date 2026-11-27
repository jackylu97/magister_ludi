/**
 * The census pictures (`src/ui/censusPaintings.ts`): one row for each kind of
 * census, a stand-in from the wonder paintings until the user's own painting
 * arrives, and the two folders held to the table.
 */
import { describe, expect, it } from 'vitest';

import { CENSUS_STATS } from '../../src/sim/census';
import { CENSUS_PAINTINGS, CENSUS_PAINTINGS_PATH, censusPainting } from '../../src/ui/censusPaintings';
import { WONDER_PAINTINGS } from '../../src/ui/wonderPaintings';

/** The census folder's pictures, by the glob's keys (the files are not read). */
const OWN = Object.keys(import.meta.glob('../../public/art/splash/census/*.{jpg,webp}', { query: '?url' }))
  .map((path) => path.split('/').pop()!)
  .sort();

describe('the census pictures', () => {
  it('has one row for each kind of census', () => {
    expect(Object.keys(CENSUS_PAINTINGS).sort()).toEqual([...CENSUS_STATS].sort());
  });

  it('borrows only wonder paintings the game has, while a kind waits for its own', () => {
    for (const stat of CENSUS_STATS) {
      const row = CENSUS_PAINTINGS[stat];
      if (!row.standIn) continue;
      expect(WONDER_PAINTINGS, stat).toContain(row.file.replace(/\.jpg$/, ''));
      expect(censusPainting(stat).url, stat).toBe(`/art/splash/wonders/${row.file}`);
    }
  });

  it('names an own painting only when it is in the census folder, and every file there has a row', () => {
    const named = CENSUS_STATS.filter((stat) => !CENSUS_PAINTINGS[stat].standIn).map((stat) => CENSUS_PAINTINGS[stat].file);
    expect([...named].sort()).toEqual(OWN);
    for (const stat of CENSUS_STATS) {
      if (CENSUS_PAINTINGS[stat].standIn) continue;
      expect(censusPainting(stat).url).toBe(`${CENSUS_PAINTINGS_PATH}${CENSUS_PAINTINGS[stat].file}`);
    }
  });

  it('has a prompt for every kind in the art brief', () => {
    const brief = Object.values(
      import.meta.glob('../../docs/plans/census-art.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>,
    )[0]!;
    for (const stat of CENSUS_STATS) expect(brief, stat).toContain(`\`${stat}\``);
    expect(brief).not.toContain('—');
  });
});

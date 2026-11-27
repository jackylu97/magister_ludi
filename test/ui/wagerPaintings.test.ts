/**
 * The wager pictures (`src/ui/wagerPaintings.ts`): Hermes's painting in the
 * wagers' folder, one row for each wager, a belief's vignette standing in until
 * a wager's own painting arrives, and the folders held to the table.
 */
import { describe, expect, it } from 'vitest';

import { WAGER_METRICS } from '../../src/sim/wagerMilestoneData';
import { BELIEF_PICTURES } from '../../src/ui/beliefPictures';
import {
  HERMES_PAINTING,
  WAGER_PAINTINGS,
  WAGER_PAINTINGS_PATH,
  hermesPaintingUrl,
  wagerPaintingUrl,
} from '../../src/ui/wagerPaintings';

/** The wagers' folder, by the glob's keys (the files are not read). */
const OWN = Object.keys(import.meta.glob('../../public/art/splash/wagers/*.{jpg,webp}', { query: '?url' }))
  .map((path) => path.split('/').pop()!)
  .sort();

const BRIEF = Object.values(
  import.meta.glob('../../docs/plans/wager-art.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>,
)[0]!;

describe('the wager pictures', () => {
  it('has Hermes’s painting in the wagers’ folder, the user’s draft until the final one', () => {
    expect(HERMES_PAINTING.standIn).toBe(false);
    expect(OWN).toContain(HERMES_PAINTING.file);
    expect(hermesPaintingUrl()).toBe(`${WAGER_PAINTINGS_PATH}${HERMES_PAINTING.file}`);
  });

  it('has one row for each wager the simulation deals', () => {
    expect(Object.keys(WAGER_PAINTINGS).sort()).toEqual([...WAGER_METRICS].sort());
  });

  it('borrows only belief vignettes the game has, while a wager waits for its own', () => {
    for (const metric of WAGER_METRICS) {
      const row = WAGER_PAINTINGS[metric];
      if (!row.standIn) continue;
      expect(BELIEF_PICTURES, metric).toContain(row.file.replace(/\.jpg$/, ''));
      expect(wagerPaintingUrl(metric)).toBe(`/art/splash/beliefs/${row.file}`);
    }
  });

  it('names an own painting only when it is in the wagers’ folder, and every file there has a row', () => {
    const named = [HERMES_PAINTING.file, ...WAGER_METRICS.filter((m) => !WAGER_PAINTINGS[m].standIn).map((m) => WAGER_PAINTINGS[m].file)];
    expect([...named].sort()).toEqual(OWN);
  });

  it('has a prompt for every wager and for Hermes in the art brief, with no dash', () => {
    for (const metric of WAGER_METRICS) expect(BRIEF, metric).toContain(`\`${metric}\``);
    expect(BRIEF).toContain('Hermes, the wide picture');
    expect(BRIEF).not.toContain('—');
  });
});

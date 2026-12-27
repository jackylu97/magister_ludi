/**
 * Which independent towns have a painted view, and where the file is.
 *
 * The paintings are the user's splash art: one 3:1 JPEG a town in
 * `public/art/splash/towns/`, named by the town's row id in
 * `data/independents.json` and made by `scripts/splashArt.py towns`.
 *
 * The list is written out, not read from the folder, for the reason
 * `wonderPaintings.ts` gives. `test/ui/townPaintings.test.ts` holds the list to
 * the folder in both directions. A new town can land before its painting: the
 * towns page then shows a borrowed one (`foreignCourts.ts`).
 */

/** Row ids of the towns with a painting. The file is `<id>.jpg`. */
export const TOWN_PAINTINGS: readonly string[] = [
  'akkad',
  'antananarivo',
  'antwerp',
  'armagh',
  'bologna',
  'bruges',
  'ferrara',
  'hattusa',
  'ife',
  'jingdezhen',
  'khiva',
  'kilwa',
  'kumasi',
  'kyoto',
  'lalibela',
  'malacca',
  'mohenjoDaro',
  'nalanda',
  'novgorod',
  'palmyra',
  'siena',
  'tlaxcala',
  'toledo',
  'valletta',
  'visby',
  'zurich',
];

/** The folder the page loads the paintings from (a path under `public/`). */
export const TOWN_PAINTINGS_PATH = '/art/splash/towns/';

const PAINTED = new Set(TOWN_PAINTINGS);

/** The address of a town's painting, or `null` when it has none. */
export function townPaintingUrl(id: string): string | null {
  return PAINTED.has(id) ? `${TOWN_PAINTINGS_PATH}${id}.jpg` : null;
}

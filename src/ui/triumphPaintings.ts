/**
 * **The Triumph paintings**: one 16:9 picture for each Triumph, shown on the
 * plate of the Triumph sheet (`triumphModal.ts`).
 *
 * The files are in `public/art/splash/triumphs/`, named by the Triumph's row id
 * in `data/triumphs.json` and made by `scripts/splashArt.py triumphs`. Every
 * Triumph has one. `test/ui/triumphPaintings.test.ts` fails if a row has no file
 * or a file has no row.
 */

import type { TriumphId } from '../sim/triumphData';

/** The folder the paintings load from (a path under `public/`). */
export const TRIUMPH_PAINTINGS_PATH = '/art/splash/triumphs/';

/** The address of a Triumph's painting. */
export function triumphPaintingUrl(id: TriumphId): string {
  return `${TRIUMPH_PAINTINGS_PATH}${id}.jpg`;
}

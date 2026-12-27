/**
 * **The Great Work paintings**: a square picture for each of the six boons, the
 * closed door shown before the Work opens (`locked`), and the city to defend at
 * the end (`projection`). The Great Work page (`src/court/work.js`) shows them.
 *
 * The files are in `public/art/splash/greatWork/`, made by
 * `scripts/splashArt.py greatWork`. `test/ui/greatWorkPaintings.test.ts` holds
 * this list to the folder.
 */

export const GREAT_WORK_PAINTINGS = ['earth', 'water', 'air', 'metal', 'fire', 'wood', 'locked', 'projection'] as const;

export type GreatWorkPainting = (typeof GREAT_WORK_PAINTINGS)[number];

/** The folder the paintings load from (a path under `public/`). */
export const GREAT_WORK_PAINTINGS_PATH = '/art/splash/greatWork/';

/** The address of one of the paintings. */
export function greatWorkPaintingUrl(name: GreatWorkPainting): string {
  return `${GREAT_WORK_PAINTINGS_PATH}${name}.jpg`;
}

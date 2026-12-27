/**
 * **The census paintings**: one picture for each kind of census, shown in the
 * painted head of the census scroll (`censusSheet.ts`).
 *
 * The user asked for "a splash for each type of census" (`docs/flags.md`, "The
 * Ledger and the Census: the user's comments on the mock-ups (2026-11-27)").
 * Every kind has its own painting in `public/art/splash/census/`, named by the
 * kind's id and made by `scripts/splashArt.py census` (16:9). The Ledger's window
 * shows the same pictures. The prompts are in
 * `docs/plans/splash-art-batch-2-2026-12-27.md`.
 *
 * A new kind can borrow a wonder painting until it has its own: name the wonder's
 * file and set `standIn` to `true`. `test/ui/censusPaintings.test.ts` holds the
 * table to both folders.
 *
 * The head shows a wide band cut from the middle of the 16:9 painting (about
 * 16 by 4.3), so the subject must sit in the middle band. `position` is the CSS
 * `object-position` that cuts it.
 */

import type { CensusStat } from '../sim/census';
import { WONDER_PAINTINGS_PATH } from './wonderPaintings';

/** One kind's picture. */
export interface CensusPainting {
  /** The file name, in the census folder or, for a stand-in, the wonders folder. */
  file: string;
  /** The CSS `object-position` that cuts the band out of the picture. */
  position: string;
  /** True while a wonder painting stands in for the census's own. */
  standIn: boolean;
}

/** The folder the census's own paintings load from (a path under `public/`). */
export const CENSUS_PAINTINGS_PATH = '/art/splash/census/';

/**
 * One row for each kind of census. Each `position` keeps the subject in the band
 * and above the words, which cover the band's lower half.
 */
export const CENSUS_PAINTINGS: Readonly<Record<CensusStat, CensusPainting>> = {
  technologies: { file: 'technologies.jpg', position: 'center 66%', standIn: false },
  science: { file: 'science.jpg', position: 'center 48%', standIn: false },
  culture: { file: 'culture.jpg', position: 'center 45%', standIn: false },
  food: { file: 'food.jpg', position: 'center 45%', standIn: false },
  production: { file: 'production.jpg', position: 'center 42%', standIn: false },
  gold: { file: 'gold.jpg', position: 'center 60%', standIn: false },
  faith: { file: 'faith.jpg', position: 'center 45%', standIn: false },
  drafts: { file: 'drafts.jpg', position: 'center 62%', standIn: false },
  followers: { file: 'followers.jpg', position: 'center 35%', standIn: false },
  cities: { file: 'cities.jpg', position: 'center 55%', standIn: false },
  citizens: { file: 'citizens.jpg', position: 'center 30%', standIn: false },
  armyStrength: { file: 'armyStrength.jpg', position: 'center 60%', standIn: false },
  cardYields: { file: 'cardYields.jpg', position: 'center 72%', standIn: false },
  landHeld: { file: 'landHeld.jpg', position: 'center 25%', standIn: false },
  wondersHeld: { file: 'wondersHeld.jpg', position: 'center 22%', standIn: false },
};

/** The picture a kind of census shows: its address and where the band is cut. */
export function censusPainting(stat: CensusStat): { url: string; position: string } {
  const row = CENSUS_PAINTINGS[stat];
  const folder = row.standIn ? WONDER_PAINTINGS_PATH : CENSUS_PAINTINGS_PATH;
  return { url: `${folder}${row.file}`, position: row.position };
}

/**
 * **The census paintings**: one picture for each kind of census, shown in the
 * painted head of the census scroll (`censusSheet.ts`).
 *
 * The user asked for "a splash for each type of census" (`docs/flags.md`, "The
 * Ledger and the Census: the user's comments on the mock-ups (2026-11-27)").
 * No painting exists yet. Until one does, each kind borrows the wonder
 * painting the approved design chose for it. The prompts for the fifteen
 * paintings are in `docs/plans/census-art.md`.
 *
 * How a painting drops in
 * -----------------------
 * The scroll asks this table for a picture and never names a file. When the
 * user's painting for a kind arrives:
 * 1. put it in `public/art/splash/census/`, named by the kind's id, for
 *    example `science.jpg` (16:9, at most 1600 wide);
 * 2. change that kind's row here to `{ file: 'science.jpg', position: …,
 *    standIn: false }`.
 * `test/ui/censusPaintings.test.ts` holds the table to both folders: a
 * stand-in must be a wonder painting the game has, and an own painting must be
 * in the census folder.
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

/** Where the approved design cut the band from a wonder painting. */
const WONDER_BAND = 'center 38%';

/** One row for each kind of census. The stand-ins are the approved design's. */
export const CENSUS_PAINTINGS: Readonly<Record<CensusStat, CensusPainting>> = {
  technologies: { file: 'greatLibrary.jpg', position: WONDER_BAND, standIn: true },
  science: { file: 'houseOfWisdom.jpg', position: WONDER_BAND, standIn: true },
  culture: { file: 'theatreOfDionysus.jpg', position: WONDER_BAND, standIn: true },
  food: { file: 'hangingGardens.jpg', position: WONDER_BAND, standIn: true },
  production: { file: 'pyramids.jpg', position: WONDER_BAND, standIn: true },
  gold: { file: 'colossus.jpg', position: WONDER_BAND, standIn: true },
  faith: { file: 'hagiaSophia.jpg', position: WONDER_BAND, standIn: true },
  drafts: { file: 'forbiddenCity.jpg', position: WONDER_BAND, standIn: true },
  followers: { file: 'notreDame.jpg', position: WONDER_BAND, standIn: true },
  cities: { file: 'wallsOfUruk.jpg', position: WONDER_BAND, standIn: true },
  citizens: { file: 'circusMaximus.jpg', position: WONDER_BAND, standIn: true },
  armyStrength: { file: 'terracottaArmy.jpg', position: WONDER_BAND, standIn: true },
  // The three kinds of 2026-11-27 have no design yet. Each borrows a wonder
  // painting near its subject: a palace for the cards, a border wall for the
  // land, and a wonder of the old world for the wonders.
  cardYields: { file: 'weiyangPalace.jpg', position: WONDER_BAND, standIn: true },
  landHeld: { file: 'greatWall.jpg', position: WONDER_BAND, standIn: true },
  wondersHeld: { file: 'statueOfZeus.jpg', position: WONDER_BAND, standIn: true },
};

/** The picture a kind of census shows: its address and where the band is cut. */
export function censusPainting(stat: CensusStat): { url: string; position: string } {
  const row = CENSUS_PAINTINGS[stat];
  const folder = row.standIn ? WONDER_PAINTINGS_PATH : CENSUS_PAINTINGS_PATH;
  return { url: `${folder}${row.file}`, position: row.position };
}

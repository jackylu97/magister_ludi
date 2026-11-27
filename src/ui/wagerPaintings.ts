/**
 * **The wager pictures**: Hermes's wide painting on the offer page, and one
 * small painting for each wager, in the arched window at the left of its panel.
 *
 * The approved design of 2026-11-27 (`docs/flags.md`, "Victory page and wagers:
 * approved for the build") asks for both. The user made a draft of Hermes
 * ("not final, but a point of inspiration"), and it stands until the final
 * painting arrives. No wager painting exists yet: until one does, each wager
 * borrows a belief's vignette. The prompts are in `docs/plans/wager-art.md`.
 *
 * How a painting drops in
 * -----------------------
 * The pages ask this table for a picture and never name a file. When a
 * painting arrives:
 * 1. put it in `public/art/splash/wagers/`, named as the table below names it
 *    (Hermes is `hermes.jpg`; a wager is its id, for example `armyStrength.jpg`);
 * 2. for a wager, change its row here to `{ file: 'armyStrength.jpg', standIn:
 *    false }`.
 * `test/ui/wagerPaintings.test.ts` holds the table to both folders.
 */

import type { WagerMetric } from '../sim/wagerMilestoneData';
import { BELIEF_PICTURES_PATH } from './beliefPictures';

/** One picture: its file, and whether a belief's vignette stands in for it. */
export interface WagerPainting {
  file: string;
  /** True while a belief's vignette stands in for the wager's own painting. */
  standIn: boolean;
}

/** The folder the wager pages' own paintings load from (a path under `public/`). */
export const WAGER_PAINTINGS_PATH = '/art/splash/wagers/';

/**
 * Hermes Trismegistus, the wide painting across the top of the offer page.
 * It is 2:1, and the page shows its upper part at the page's full width.
 */
export const HERMES_PAINTING: WagerPainting = { file: 'hermes.jpg', standIn: false };

/** One row for each wager. The stand-ins are belief vignettes chosen for their subject. */
export const WAGER_PAINTINGS: Readonly<Record<WagerMetric, WagerPainting>> = {
  score: { file: 'cathedralsOfTheSky.jpg', standIn: true },
  sixYields: { file: 'goddessOfTheHarvest.jpg', standIn: true },
  scienceCulture: { file: 'starReaders.jpg', standIn: true },
  faithGold: { file: 'theAlmsBox.jpg', standIn: true },
  purchases: { file: 'patronOfMerchants.jpg', standIn: true },
  population: { file: 'congregation.jpg', standIn: true },
  cityProduction: { file: 'godOfTheForge.jpg', standIn: true },
  buildings: { file: 'templeSpires.jpg', standIn: true },
  improvements: { file: 'harvestBlessing.jpg', standIn: true },
  luxuries: { file: 'lordOfTheHoard.jpg', standIn: true },
  routeYields: { file: 'theLongRoad.jpg', standIn: true },
  peopleYields: { file: 'cultOfHeroes.jpg', standIn: true },
  armyStrength: { file: 'warriorMonks.jpg', standIn: true },
};

/** The address of a picture: the wagers' folder, or the beliefs' for a stand-in. */
function paintingUrl(row: WagerPainting): string {
  return `${row.standIn ? BELIEF_PICTURES_PATH : WAGER_PAINTINGS_PATH}${row.file}`;
}

/** The address of Hermes's painting. */
export function hermesPaintingUrl(): string {
  return paintingUrl(HERMES_PAINTING);
}

/** The address of a wager's painting. */
export function wagerPaintingUrl(metric: WagerMetric): string {
  return paintingUrl(WAGER_PAINTINGS[metric]);
}

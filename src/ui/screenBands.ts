/**
 * The painted head bands of the working screens, by asset key.
 *
 * The screen audit (2026-11-25) gives each working screen a painted band
 * across its top, under the lapis ribbon. A band is painted at 3:1 and shown
 * much wider, so the screen cuts a strip from the middle of it.
 *
 * Each screen asks for its band by key and never by file. When the user's
 * painting for a band arrives, only its row here changes: the file, where the
 * strip is cut, and `standIn: false`. The prompt for each painting is in
 * `docs/plans/splash-art-prompts-2026-11-21.md`.
 *
 * Until then a band can borrow another painting. The Standings borrow the
 * win ending (`endingPaintings.ts`), cut at the height the approved mock-up
 * cut it (`~/code/webciv-review/screen-flair/final/make-assets.py`: rows 196
 * to 356 of 816).
 */

import { endingPaintingUrl } from './endingPaintings';

/** The screens that have a head band. */
export type ScreenBandKey = 'standings';

/** One band: the file, and where the strip is cut from it. */
export interface ScreenBand {
  /** The picture's address, a path under `public/`. */
  url: string;
  /** The CSS `object-position` that cuts the strip out of the picture. */
  position: string;
  /** True while another screen's painting stands in for the band. */
  standIn: boolean;
}

export const SCREEN_BANDS: Readonly<Record<ScreenBandKey, ScreenBand>> = {
  standings: { url: endingPaintingUrl(true), position: 'center 30%', standIn: true },
};

/** The band a screen shows. */
export function screenBand(key: ScreenBandKey): ScreenBand {
  return SCREEN_BANDS[key];
}

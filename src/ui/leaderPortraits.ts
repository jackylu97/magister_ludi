/**
 * Which leaders have a painted portrait, and where the file is.
 *
 * The portraits are the user's splash art: one 3:4 JPEG a leader in
 * `public/art/splash/leaders/`, named by the leader's row id
 * (`public/art/splash/README.md`), made by `scripts/splashArt.py leaders`.
 * All sixteen leaders have one (2026-11-21). A leader with none would show the seat's charge on its ink in the portrait
 * window (`leaderPicture` in `leaderSelect.ts`).
 *
 * The list is written out, not read from the folder, for the reason
 * `wonderPaintings.ts` gives: a file in `public/` is not part of the module
 * graph, so the page cannot ask which files exist. `test/ui/leaderPortraits.test.ts`
 * holds the list to the folder in both directions.
 */

/** Row ids of the leaders with a portrait. The file is `<id>.jpg`. */
export const LEADER_PORTRAITS: readonly string[] = [
  'alexanderTheGreat',
  'cleopatra',
  'cyrusTheGreat',
  'genghisKhan',
  'harunAlRashid',
  'ibnBattutaOfTangier',
  'jayavarmanVII',
  'joan',
  'justinian',
  'lorenzoDeMedici',
  'mansaMusa',
  'mehmedTheConqueror',
  'nezahualcoyotl',
  'pachacuti',
  'qinShiHuang',
  'sejongTheGreat',
];

/** The folder the page loads the portraits from (a path under `public/`). */
export const LEADER_PORTRAITS_PATH = '/art/splash/leaders/';

const PAINTED = new Set(LEADER_PORTRAITS);

/** The address of a leader's portrait, or `null` when there is none. */
export function leaderPortraitUrl(id: string): string | null {
  return PAINTED.has(id) ? `${LEADER_PORTRAITS_PATH}${id}.jpg` : null;
}

/** Where the face is in a portrait, as fractions of its width and height from the top left. */
export interface PortraitFace {
  x: number;
  y: number;
}

/**
 * The middle of each leader's face, measured by eye on the 720 by 960 files.
 *
 * The faces are not all in the middle of the picture: Mansa Musa's is left of
 * it and Cleopatra's is right of it. A small or tall frame that crops the
 * picture uses this point to put the face in the middle of the frame (the
 * user, 2026-11-26, on the Standings: "make sure each leader portrait is
 * centered"). A new portrait without a row here gets `PORTRAIT_FACE_FALLBACK`.
 */
export const LEADER_PORTRAIT_FACES: Readonly<Record<string, PortraitFace>> = {
  alexanderTheGreat: { x: 0.47, y: 0.24 },
  cleopatra: { x: 0.62, y: 0.27 },
  cyrusTheGreat: { x: 0.5, y: 0.27 },
  genghisKhan: { x: 0.51, y: 0.22 },
  harunAlRashid: { x: 0.49, y: 0.36 },
  ibnBattutaOfTangier: { x: 0.5, y: 0.25 },
  jayavarmanVII: { x: 0.6, y: 0.34 },
  joan: { x: 0.55, y: 0.17 },
  justinian: { x: 0.46, y: 0.25 },
  lorenzoDeMedici: { x: 0.57, y: 0.23 },
  mansaMusa: { x: 0.43, y: 0.21 },
  mehmedTheConqueror: { x: 0.59, y: 0.31 },
  nezahualcoyotl: { x: 0.55, y: 0.37 },
  pachacuti: { x: 0.47, y: 0.35 },
  qinShiHuang: { x: 0.51, y: 0.23 },
  sejongTheGreat: { x: 0.52, y: 0.33 },
};

/** The face point for a portrait with no measured row: the middle, a quarter of the way down. */
export const PORTRAIT_FACE_FALLBACK: PortraitFace = { x: 0.5, y: 0.25 };

/** The middle of a leader's face in their portrait. */
export function leaderPortraitFace(id: string): PortraitFace {
  return LEADER_PORTRAIT_FACES[id] ?? PORTRAIT_FACE_FALLBACK;
}

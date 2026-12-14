/** Ship badges combine an age-specific rig with a hull shaped for the role.
 * The same rig and canton keys drive the model and the badge. The three small
 * class symbols remain available for ships without a rig. */

import { type MarkPath, ink, dot } from './resourceMarks';

/** The grid both sets are drawn on. Tabler's, like the badge files. */
export const NAVAL_MARK_BOX = 24;

/** The weight both sets are stroked at, in grid units. The vendored house 2.75. */
export const NAVAL_MARK_STROKE = 2.2;

/** The lighter weight the canton's filled shapes are outlined at. */
const CANTON_FILLED = 1.6;

/** How a hull is rigged: the number on the roster row. */
export type NavalRig = 1 | 2 | 3 | 4 | 5;

/** Which class the canton names. `UnitDef.canton`'s three values. */
export type NavalCanton = 'chevrons' | 'rook' | 'crosshair';

/** Every rig, in rank order — the flair page reads this to lay out its rows. */
export const NAVAL_RIGS: readonly NavalRig[] = [1, 2, 3, 4, 5];

/** Every canton, in the order the three classes are listed in the design. */
export const NAVAL_CANTONS: readonly NavalCanton[] = ['chevrons', 'rook', 'crosshair'];

/** One drawing, plus the sentence that says what it depicts. `SiteMark`'s shape. */
interface NavalMark {
  /** What the mark is a picture of. The row `CREDITS.md` prints. */
  note: string;
  paths: readonly MarkPath[];
  /** Where the drawing came from — upstream and its licence, or this hand. */
  credit: string;
}

// Keep the rig above y=13, with two clear units before the hull. A thin
// corner glyph disappears first when the board shrinks to play size.
function shape(note: string, d: string): NavalMark {
  return { note, credit: 'Original artwork for Magister Ludi',
    paths: [{ d, fill: true, width: 0, fillRule: 'evenodd' }] };
}

export const NAVAL_RIG_MARKS: Record<NavalRig, NavalMark> = {
  1: shape('A low pennant', 'M5 13V4H9L19 8L9 10V13Z'),
  2: shape('One square sail', 'M10 1H14V4H19L17 13H7L5 4H10Z'),
  3: shape('One sail beside a tower', 'M2 13V5H9V13ZM11 13V1L21 13Z'),
  4: shape('Two swept sails', 'M2 13L12 1V13ZM15 4L22 13H15Z'),
  5: shape('Three high sails', 'M2 13L3 6H7V13ZM10 13V1H15V13ZM18 13V6H21L22 13Z'),
};

export const NAVAL_HULLS: Record<NavalCanton, NavalMark> = {
  chevrons: shape('Fast ships have a slim curved hull', 'M0 14Q12 18 24 14Q12 27 0 14Z'),
  rook: shape('Heavy ships have a deep square hull', 'M1 15H23L19 22H5ZM9 17H15V20H9Z'),
  crosshair: shape('Ranged ships have three round ports', 'M0 15H24L21 18H3Z'+dot(6,21,1.8)+dot(12,21,1.8)+dot(18,21,1.8)),
};

// For any future ship without a rig.
export const NAVAL_CANTON_MARKS: Record<NavalCanton, NavalMark> = {
  chevrons: {
    note: 'two chevrons pointing forward — the light line: nimble, and gone',
    credit: 'Tabler Icons “chevrons-right” (MIT)',
    paths: [ink('M7 7l5 5l-5 5'), ink('M13 7l5 5l-5 5')],
  },
  rook: {
    note: 'a chess rook — the heavy line: the tower ship’s castle, and the line',
    credit: 'Tabler Icons “chess-rook” (MIT)',
    paths: [
      ink('M8 9V5h2v2h4V5h2v4'),
      ink('M8 9h8l-1 5H9Z'),
      ink('M9 14l-1 5h8l-1-5'),
      ink('M6.5 19h11'),
    ],
  },
  crosshair: {
    note: 'a ringed crosshair — the ranged line: it strikes at a distance',
    credit: 'Tabler Icons “crosshair” (MIT)',
    paths: [
      ink('M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13'),
      ink('M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4'),
      { d: 'M12 10.6a1.4 1.4 0 1 0 0 2.8a1.4 1.4 0 1 0 0-2.8', fill: true, width: CANTON_FILLED },
    ],
  },
};

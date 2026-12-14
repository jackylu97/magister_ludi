/** Ship badges combine an age-specific rig with a hull shaped for the role.
 * The same rig and canton keys drive the model and the badge. The three small
 * class symbols remain available for ships without a rig. */

import { type MarkPath, ink, dot } from './resourceMarks';

/** Shared grid for the filled ship silhouettes and fallback class marks. */
export const NAVAL_MARK_BOX = 24;

/** Default stroke for the fallback marks. The filled ships use zero width. */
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
  1: shape('A long pennant', 'M4 13V1L13 2.7Q16 4 22 2L18.5 6L21 9Q13 11 8 8V13Z'),
  2: shape('A billowing square sail', 'M10 .4H13.8V2.8H20.8Q17.5 8 20 13H3Q6.2 8 4 2.8H10ZM6.7 10.6H10.2Q8.2 7.8 9.2 4.8Z'),
  3: shape('A high sail beside a tower', 'M1.5 13V5H4V7H6V5H8.5V13ZM10.5 13V.4Q20.6 4 22.5 13ZM13 4.8V11H16Z'),
  4: shape('Twin curved sails', 'M.6 13Q3 5 13 .1Q10.8 8 13 13ZM6 10.7H8.6L9 5.9ZM14.7 13Q16.6 9 14.5 2.6Q21.7 6.4 23.4 13Z'),
  5: shape('Three tall sails', 'M1 13Q3.2 8 1.5 5H7V13ZM8.8 13Q11 6 8.5 .8H15.8Q14 6.2 16 13ZM17.8 13V4H22.8Q20.8 8.1 23 13Z'),
};

export const NAVAL_HULLS: Record<NavalCanton, NavalMark> = {
  chevrons: shape('A shallow hull with a high prow', 'M.2 14.5Q9 17.6 23.8 14.1Q17.6 22 6 21.3Z'),
  rook: shape('A deep hull with a bright stripe', 'M.4 15H23.6L19 22.5H5ZM5 17.2L7 19.6L19.2 17.2Z'),
  crosshair: shape('Three round ports', 'M.2 15H23.8L21 18.1H3Z' + dot(5.8,21,1.95) + dot(12,21,1.95) + dot(18.2,21,1.95)),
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

/**
 * The pictures, inks and seal marks of the rites on the Faith sheet's Rites
 * tab, by rite.
 *
 * The approved mock-up of 2026-11-25
 * (`~/code/webciv-review/screen-flair/rites-standings-final.html`) puts each
 * rite on a tablet with a 1:1 painting, and stamps a town that keeps a rite
 * with a wax seal in the rite's ink. There are no rite paintings yet. Until
 * they come, each rite borrows a belief painting (`beliefPictures.ts`), the
 * same stand-ins the mock-up used, and the altar of the great rite borrows The
 * Eternal Flame. The seal marks are drawn marks the game already has for other
 * things.
 *
 * The Rites tab asks for a rite's look here by rite id and never names a file.
 * When a painting arrives, only its row changes: `picture` becomes the new
 * file and `standIn` becomes `false`. The prompts for the nine paintings and
 * the altar are in `docs/plans/splash-art-prompts-2026-11-21.md`, section 13.
 *
 * The rows are a list, in the order the rail shows them (the mock-up's order).
 * `test/ui/ritesTab.test.ts` holds the list to `LIVE_RITE_IDS` in both
 * directions, so a new rite cannot reach the tab without a row here.
 */

import { cityMarkDataUri } from '../art/cityMarks';
import { HELD_MARK, newsMarkDataUri } from '../art/newsMarks';
import { orderFaceMarkUri } from '../art/orderFaceMarks';
import { pantheonMarkDataUri } from '../art/pantheonMarks';
import { yieldMarkDataUri } from '../art/yieldMarks';
import type { RiteId } from '../sim/religionData';
import { beliefPictureUrl } from './beliefPictures';

/** One rite's look on the Rites tab. */
export interface RiteEmblem {
  rite: RiteId;
  /** The painting's address, a path under `public/`, or `null` for none (the seal mark stands in). */
  picture: string | null;
  /** True while another painting stands in for the rite's own. */
  standIn: boolean;
  /** The rite's ink: the tablet's edge, the wax of its seal, the marks on its foot. */
  ink: string;
  /** The drawn mark pressed into the rite's seal, as a data URI. */
  seal: () => string;
}

/** A belief painting borrowed for a rite until its own is painted. */
function borrowed(belief: string): string | null {
  return beliefPictureUrl(belief);
}

/** The boundary rite keeps its existing painting after the source belief was removed. */
// The other rites still borrow paintings from active beliefs.
export const RITE_EMBLEMS: readonly RiteEmblem[] = [
  { rite: 'riteOfTheHarvest', picture: borrowed('goddessOfTheHarvest'), standIn: true, ink: '#306f29', seal: () => yieldMarkDataUri('food') },
  { rite: 'omenReading', picture: borrowed('courtAugurs'), standIn: true, ink: '#2757b8', seal: () => pantheonMarkDataUri('sky') },
  { rite: 'consecrationOfTheBounds', picture: '/art/splash/rites/consecrationOfTheBounds.jpg', standIn: false, ink: '#7b3fa8', seal: () => pantheonMarkDataUri('stone') },
  { rite: 'blessingOfArms', picture: borrowed('holyOrder'), standIn: true, ink: '#9b1b3a', seal: () => cityMarkDataUri('siege') },
  { rite: 'riteOfPlenty', picture: borrowed('feastDays'), standIn: true, ink: '#a8780f', seal: () => yieldMarkDataUri('gold') },
  { rite: 'vigilOfArms', picture: borrowed('cultOfHeroes'), standIn: true, ink: '#bd4729', seal: () => pantheonMarkDataUri('war') },
  { rite: 'nightWatch', picture: borrowed('starReaders'), standIn: true, ink: '#1c3f7a', seal: () => orderFaceMarkUri('moon') },
  { rite: 'riteOfFasting', picture: borrowed('theLongPrayer'), standIn: true, ink: '#176b66', seal: () => newsMarkDataUri(HELD_MARK) },
  { rite: 'riteOfTheSabbath', picture: borrowed('theQuietHours'), standIn: true, ink: '#994074', seal: () => yieldMarkDataUri('faith') },
];

/** The look of a rite with no row: plain ink and the faith mark. Only a rite added without a row would meet it. */
const PLAIN: Omit<RiteEmblem, 'rite'> = {
  picture: null,
  standIn: true,
  ink: '#56505a',
  seal: () => yieldMarkDataUri('faith'),
};

/** A rite's look. */
export function riteEmblem(rite: RiteId): RiteEmblem {
  return RITE_EMBLEMS.find((row) => row.rite === rite) ?? { rite, ...PLAIN };
}

/** Where a rite stands on the rail: its row's place, and a rite with no row after every row. */
export function riteRailOrder(rite: RiteId): number {
  const at = RITE_EMBLEMS.findIndex((row) => row.rite === rite);
  return at < 0 ? RITE_EMBLEMS.length : at;
}

/** The altar of the great rite in the middle of the towns. */
export const RITE_ALTAR = {
  picture: borrowed('theEternalFlame'),
  standIn: true,
} as const;

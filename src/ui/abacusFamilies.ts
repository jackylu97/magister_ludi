/**
 * **The one translation between the rules' bead families and the abacus's.**
 *
 * They are the same four things named twice: `data/view3d.json` calls them
 * conquest, culture, philosophy and commerce, and `data/beads.json` calls them
 * domination, culture, science and economic. The 3D abacus wants the first
 * names, and the rules give the second, so the map lives here, at the one seam
 * that needs both.
 *
 * The wager pages draw their prize beads in the abacus's own colours (the
 * user's ruling of 2026-11-27, `docs/flags.md`: "the glass beads look different
 * than the abacus"), so the colours are read here too.
 *
 * Only a type comes from the 3D module, so a page that draws a bead in DOM does
 * not load three.js for it.
 */

import type { FamilyId } from '../render3d/abacus3d';
import { VIEW3D } from '../render3d/lookData';
import type { BeadFamily } from '../sim/beadData';

export const STAGE_FAMILY: Readonly<Record<BeadFamily, FamilyId>> = {
  domination: 'conquest',
  culture: 'culture',
  science: 'philosophy',
  economic: 'commerce',
};

/** The CSS colour a family's bead has on the 3D abacus. */
export function abacusBeadInk(family: BeadFamily): string {
  const id = STAGE_FAMILY[family];
  const row = VIEW3D.abacus.families.find((entry) => entry.id === id);
  const color = row?.color ?? VIEW3D.abacus.bead.waitingColor;
  return `#${color.toString(16).padStart(6, '0')}`;
}

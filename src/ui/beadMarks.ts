/**
 * **The marks a bead is drawn with**: the four families' words and inks, a bead
 * row's face, a seat's rod slot by slot, and the bead chip and golden slot that
 * draw them.
 *
 * These lived in `beadsScreen.ts`, the bead ledger, until the victory page of
 * 2026-11-27 (`docs/flags.md`, "Victory page and wagers: approved for the
 * build") took that screen out. The top bar, the Compendium, the chronicle, the
 * bead page (`beadModal.ts`), the Opus close and the standings all draw beads,
 * so the drawing moved here, to one module, rather than being copied into each.
 *
 * Nothing here is state of its own. The rods are `Player.beads`, the threshold
 * is `data/beads.json`'s rules row, and the claimant of a row is
 * `GameState.beads.claimed`.
 *
 * Pure builders, because this suite has no jsdom: everything that can be
 * quietly wrong (which words a face carries, where the golden slot falls on a
 * rod) is a function above the two small DOM builders at the foot.
 */

import { type BeadCardId, type BeadFamily, type BeadKind, BEAD_RULES, anyBeadDef } from '../sim/beadData';
import { BUILDING_IDS, buildingDef } from '../sim/buildingData';
import type { EarnedBead } from '../sim/state';
import { element } from './dom';
import { eraWord, figure } from './figures';

// --- the four families ------------------------------------------------------

/**
 * What a family is called, what it is drawn as, and which ink it is drawn in.
 *
 * The inks are the specimen's four accents, used for what they already mean:
 * vermilion for war, grape for rite, lapis for knowledge, gilt for money. The
 * glyph is from the interface's existing symbol channel.
 */
interface BeadFamilyMark {
  /** "Domination". Sentence-cased for a heading; lowercased where a clause wants it. */
  word: string;
  glyph: string;
  /** A CSS custom property name, never a literal colour. */
  ink: string;
}

export const BEAD_FAMILY_MARK: Record<BeadFamily, BeadFamilyMark> = {
  domination: { word: 'Domination', glyph: '⚔', ink: '--vermilion' },
  culture: { word: 'Culture', glyph: '❧', ink: '--grape' },
  science: { word: 'Science', glyph: '✦', ink: '--lapis' },
  // Deep gilt, because a mark on paper needs 3:1 and plain gilt is 2.51:1.
  economic: { word: 'Economic', glyph: '⇄', ink: '--deep-gilt' },
};

/**
 * The age a deck is, in the numerals the player knows. One name every bead
 * surface asks, so a change to how ages are numbered is a one-line change.
 */
export function deckEraWord(age: number): string {
  return eraWord(age);
}

// --- one row's face ---------------------------------------------------------

/** Who has taken a row, as a face needs to read it. */
interface BeadClaimView {
  playerName: string;
  turn: number;
}

/** One bead row, as words. Everything on it except the DOM that draws it. */
interface BeadCardFace {
  id: BeadCardId;
  kind: BeadKind;
  name: string;
  family: BeadFamily;
  /** "reward": the row's class. */
  eyebrow: string;
  /** The row's source and text, in its own player-facing words. */
  deed: string;
  /** "Taken by Crimson on turn 84", or that nobody has. */
  claim: string;
}

/** "Taken by Crimson on turn 84", or that nobody has taken it. */
export function beadClaimLine(claim: BeadClaimView | null): string {
  if (claim === null) return 'Open. Nobody has taken it';
  return `Taken by ${claim.playerName} on turn ${figure(claim.turn)}`;
}

/**
 * One row's whole face. The claimant comes from the caller, because asking the
 * world is the simulation's job and this function is pure.
 */
export function beadCardFace(id: BeadCardId, options: { claim?: BeadClaimView | null } = {}): BeadCardFace {
  const { kind, def } = anyBeadDef(id);
  // A reward has no deed to print, since nobody races for it, so its source
  // leads and its text follows.
  const source = 'source' in def && typeof def.source === 'string' ? def.source : null;
  return {
    id,
    kind,
    name: def.name,
    family: def.family,
    eyebrow: 'reward',
    deed: source === null ? def.text : `${source} ${def.text}`,
    claim: beadClaimLine(options.claim ?? null),
  };
}

// --- the rods ---------------------------------------------------------------

/**
 * One position on a rod. `golden` is the last slot, after the slots the
 * threshold counts. It is drawn empty until the seat holds the golden bead.
 */
export interface RodSlot {
  kind: 'bead' | 'empty' | 'golden';
  family?: BeadFamily;
  /** The bead in this slot: the earned bead, or the golden bead once held. */
  bead?: EarnedBead;
}

/**
 * The ids of the golden bead: whatever bead a game-ending building mints when it
 * is finished (`BuildingDef.endsTheGame`). Read off the building's marker, the
 * one `realiseItem` reads to close the game, rather than by naming the row.
 */
const GOLDEN_BEAD_IDS: readonly BeadCardId[] = BUILDING_IDS.filter((id) => buildingDef(id).endsTheGame === true).flatMap(
  (id) => (buildingDef(id).onComplete ?? []).flatMap((grant) => (grant.grant === 'bead' ? [grant.bead] : [])),
);

/** Whether this is the golden bead, which only finishing the Magnum Opus mints. */
export function isGoldenBead(earned: EarnedBead): boolean {
  return GOLDEN_BEAD_IDS.includes(earned.id);
}

/**
 * How many of a seat's beads count toward the threshold: all of them except the
 * golden bead. Beads earned past the threshold still count.
 */
export function beadsTowardThreshold(beads: readonly EarnedBead[]): number {
  return beads.filter((earned) => !isGoldenBead(earned)).length;
}

/**
 * A seat's rod, slot by slot: one slot for each bead the threshold asks for,
 * filled from the left in the order the beads were earned, then the golden
 * slot. The golden bead goes only in the golden slot, and a bead past the
 * threshold has no slot (the tally beside the rod still counts it).
 */
export function abacusRodSlots(beads: readonly EarnedBead[], threshold: number = BEAD_RULES.threshold): RodSlot[] {
  const counted = Math.max(0, Math.floor(threshold));
  const toward = beads.filter((earned) => !isGoldenBead(earned));
  const golden = beads.find((earned) => isGoldenBead(earned));
  const slots: RodSlot[] = [];
  for (let i = 0; i < counted; i++) {
    const earned = toward[i];
    slots.push(earned ? { kind: 'bead', family: earned.family, bead: earned } : { kind: 'empty' });
  }
  slots.push(golden ? { kind: 'golden', bead: golden } : { kind: 'golden' });
  return slots;
}

/** What the golden slot says to the pointer: what mints the bead, or when it was minted. */
export function goldenSlotTitle(slot: RodSlot): string {
  if (slot.bead === undefined) return 'The golden bead. Only the Magnum Opus mints it';
  return `The golden bead, minted on turn ${figure(slot.bead.turn)} by finishing the Magnum Opus`;
}

/** The bead's name, family and the turn it was earned. */
export function beadHoverText(earned: EarnedBead): string {
  const { def } = anyBeadDef(earned.id);
  const mark = BEAD_FAMILY_MARK[earned.family];
  return `${def.name}, ${mark.word.toLowerCase()}, turn ${figure(earned.turn)}`;
}

// --- the two drawings -------------------------------------------------------

/** A bead chip, in its family's ink. The bead page's 2D rod draws these. */
export function beadChipNode(family: BeadFamily, title?: string): HTMLElement {
  const mark = BEAD_FAMILY_MARK[family];
  const chip = element('span', 'bead-chip');
  chip.style.setProperty('--bead-ink', `var(${mark.ink})`);
  chip.setAttribute('aria-hidden', 'true');
  if (title !== undefined) chip.title = title;
  return chip;
}

/** The golden slot at the end of a rod: hollow with a gilt rim, filled once held. */
export function goldenSlotNode(slot: RodSlot): HTMLElement {
  const node = element('span', 'bead-slot is-golden');
  node.classList.toggle('is-held', slot.bead !== undefined);
  node.title = goldenSlotTitle(slot);
  return node;
}

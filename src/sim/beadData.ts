/** Beads awarded by wagers, research and completed Great Works. */
import beadsJson from '../../data/beads.json';

export type BeadFamily = 'domination' | 'culture' | 'science' | 'economic';
export type BeadKind = 'grant';
export type BeadGrantId = keyof typeof beadsJson.grants;
export type BeadCardId = BeadGrantId;

export interface BeadGrantDef {
  name: string;
  family: BeadFamily;
  source: string;
  text: string;
  /**
   * The row may be awarded more than once: the wagers, Multiplication, a broken
   * Projection, and a rival's capital. A rival's capital pays once for each
   * town, which `awardBeadGrant` checks with the town's id (`BeadClaim.cityId`).
   */
  repeatable?: boolean;
}

export const BEAD_DATA = beadsJson as unknown as {
  rules: { threshold: number };
  grants: Record<BeadGrantId, BeadGrantDef>;
};
export const BEAD_RULES = BEAD_DATA.rules;
export const BEAD_GRANT_IDS = Object.keys(BEAD_DATA.grants) as BeadGrantId[];

export function isBeadFamily(value: unknown): value is BeadFamily {
  return value === 'domination' || value === 'culture' || value === 'science' || value === 'economic';
}

export function isBeadGrantId(value: unknown): value is BeadGrantId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(BEAD_DATA.grants, value);
}

export function isBeadCardId(value: unknown): value is BeadCardId {
  return isBeadGrantId(value);
}

export function beadGrantDef(id: BeadGrantId): BeadGrantDef {
  const def = BEAD_DATA.grants[id];
  if (!def) throw new Error(`Unknown bead "${String(id)}"`);
  return def;
}

export function anyBeadDef(id: BeadCardId): { kind: BeadKind; def: BeadGrantDef } {
  return { kind: 'grant', def: beadGrantDef(id) };
}

/** Reject incomplete rows before a reward can refer to them. */
export function beadDataProblems(): string[] {
  const problems: string[] = [];
  if (!(BEAD_RULES.threshold > 0)) problems.push('The bead threshold must be positive');
  if (BEAD_GRANT_IDS.length === 0) problems.push('No bead grants are defined');
  for (const id of BEAD_GRANT_IDS) {
    const def = beadGrantDef(id);
    for (const field of ['name', 'source', 'text'] as const) {
      if (typeof def[field] !== 'string' || def[field].length === 0) problems.push(`${id}: missing ${field}`);
    }
    if (!isBeadFamily(def.family)) problems.push(`${id}: unknown bead family`);
  }
  return problems;
}

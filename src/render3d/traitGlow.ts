/**
 * The trait glow: a one-time gilt glow on the pieces that gained a line trait
 * (Scientific batch S10).
 *
 * A line trait changes no unit type. When Mechanics lands, every Catapult on
 * the board gains the Onager trait and nothing about its sculpt, its badge or
 * its name on the board changes. So the board marks the moment once: each
 * piece that gained the trait glows in gilt for a little over a second and
 * then settles back to exactly how it looked before. A lasting badge on the
 * piece is a later art decision, so nothing stays.
 *
 * A trait briefly tints the black outline gold. Hover takes priority.
 *
 * This module is the arithmetic and the clock. It reads nothing from the game
 * state, so it cannot change the piece fingerprint (`signUnits`), and a
 * dropped frame loses part of an effect, never a unit. `UnitLayer` writes the
 * wash and `Renderer3D` steps the clock in its frame loop.
 */

import { VIEW3D } from './lookData';

/**
 * The glow's ink: `units.traitGlow.color` in `data/view3d.json`, the
 * interface's gilt (`--gilt` in `style.css`), the ink of "yours".
 */
export const TRAIT_GLOW_COLOR = VIEW3D.units.traitGlow.color;

/**
 * The glow's three timing tunables, read from `units.traitGlow` in
 * `data/view3d.json`, where every renderer tunable lives.
 *
 * A copy of the file's values rather than the values themselves, so the Flair
 * Cabinet's sliders can turn it live through `setTraitGlowTuning` without
 * writing into the loaded look.
 */
interface TraitGlowTuning {
  /** How long the whole glow lasts, in milliseconds. Zero or less is no glow. */
  durationMs: number;
  /** How far toward gilt the outline goes at the top of the glow, 0 to 1. */
  peak: number;
  /** The share of the duration spent rising. The rest is spent settling. */
  rise: number;
}

const TUNING: TraitGlowTuning = {
  durationMs: VIEW3D.units.traitGlow.durationMs,
  peak: VIEW3D.units.traitGlow.peak,
  rise: VIEW3D.units.traitGlow.rise,
};

/** The glow's live tunables. Read at call time, so a gallery knob takes effect at once. */
export function traitGlowTuning(): Readonly<TraitGlowTuning> {
  return TUNING;
}

/** Sets some of the tunables. For the Flair Cabinet's sliders. */
export function setTraitGlowTuning(next: Partial<TraitGlowTuning>): void {
  if (next.durationMs !== undefined) TUNING.durationMs = next.durationMs;
  if (next.peak !== undefined) TUNING.peak = Math.max(0, Math.min(1, next.peak));
  if (next.rise !== undefined) TUNING.rise = Math.max(0.01, Math.min(0.99, next.rise));
}

/**
 * How strong the glow is `elapsed` milliseconds after it started: 0 to `peak`,
 * or `null` once it is over.
 *
 * It rises with an ease-out over the first `rise` share of the duration, so the
 * piece lights quickly, then settles with an ease-in-out to exactly nothing at
 * the end, so the last frame of the glow already looks like the resting piece.
 * A duration of zero or less is no glow at all.
 */
export function traitGlowStrength(
  elapsed: number,
  tuning: Readonly<TraitGlowTuning> = TUNING,
): number | null {
  const { durationMs, peak, rise } = tuning;
  if (!(durationMs > 0) || elapsed >= durationMs) return null;
  const t = Math.max(0, elapsed) / durationMs;
  if (t < rise) return peak * Math.sin((Math.PI / 2) * (t / rise));
  const settle = (t - rise) / (1 - rise);
  return peak * 0.5 * (1 + Math.cos(Math.PI * settle));
}

/**
 * The strength above which the outline is drawn at the hover width.
 *
 * Two widths and no tween between them, because the width is one attribute the
 * layer can only set to the rest or the hover value (`setUnitOutline`). The
 * colour carries the smooth part; the width marks the strong middle of it.
 */
export const TRAIT_GLOW_WIDEN_AT = VIEW3D.units.traitGlow.widenAt;

/**
 * The glows in flight, by unit id: when each one started.
 *
 * `DeathAnimations3D`'s shape. It only says how far through its glow a piece
 * is, and forgets a glow once it is over. A second glow on a piece that is
 * still glowing starts it again from the top.
 */
export class TraitGlows {
  private readonly startedAt = new Map<number, number>();

  /** Starts a glow on each piece. Does nothing when the duration is zero or less. */
  start(unitIds: readonly number[], now: number): void {
    if (!(traitGlowTuning().durationMs > 0)) return;
    for (const unitId of unitIds) this.startedAt.set(unitId, now);
  }

  /** True while at least one glow is in flight. Keeps the render loop awake. */
  get pending(): boolean {
    return this.startedAt.size > 0;
  }

  /** The pieces glowing now, in the order their glows were started. */
  activeUnits(): number[] {
    return [...this.startedAt.keys()];
  }

  /**
   * How strong this piece's glow is now, or `null` when it has none. A glow
   * that has run its course answers `null` and is forgotten, so the caller's
   * `null` branch is where it writes the resting wash back.
   */
  strength(unitId: number, now: number): number | null {
    const started = this.startedAt.get(unitId);
    if (started === undefined) return null;
    const strength = traitGlowStrength(now - started);
    if (strength === null) this.startedAt.delete(unitId);
    return strength;
  }

  /** Forgets one glow, without waiting for it to end. */
  forget(unitId: number): void {
    this.startedAt.delete(unitId);
  }

  /** Forgets every glow. */
  clear(): void {
    this.startedAt.clear();
  }
}

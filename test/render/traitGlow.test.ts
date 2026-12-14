/**
 * The trait glow (Scientific batch S10): a one-time gilt glow on the pieces
 * that gained a line trait in the turn that just resolved.
 *
 * Check the clock, visibility and unit fingerprint. The painted unit layer
 * tests cover the glow colour and what happens when the pointer moves away.
 */

import { describe, expect, it, vi } from 'vitest';

import viewJson from '../../data/view3d.json';
import { VIEW3D } from '../../src/render3d/lookData';
import { Renderer3D } from '../../src/render3d/renderer3d';
import { UnitLayer } from '../../src/render3d/pieces';
import {
  TRAIT_GLOW_COLOR,
  TRAIT_GLOW_WIDEN_AT,
  TraitGlows,
  setTraitGlowTuning,
  traitGlowStrength,
  traitGlowTuning,
} from '../../src/render3d/traitGlow';

const PIECES = import.meta.glob('../../src/render3d/pieces.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const GLOW = import.meta.glob('../../src/render3d/traitGlow.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const TUNING = { durationMs: 1000, peak: 0.8, rise: 0.25 };

describe('the glow’s clock', () => {
  it('starts at nothing, rises to its peak, and settles back to nothing', () => {
    expect(traitGlowStrength(0, TUNING)).toBeCloseTo(0, 6);
    expect(traitGlowStrength(250, TUNING)).toBeCloseTo(0.8, 6);
    // Rising through the first quarter, falling through the rest.
    let last = -1;
    for (let t = 0; t <= 250; t += 25) {
      const s = traitGlowStrength(t, TUNING)!;
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
    for (let t = 275; t < 1000; t += 25) {
      const s = traitGlowStrength(t, TUNING)!;
      expect(s).toBeLessThanOrEqual(last);
      last = s;
    }
    // Its last frame already looks like the resting piece.
    expect(traitGlowStrength(999, TUNING)!).toBeLessThan(0.001);
  });

  it('never goes past its peak', () => {
    for (let t = 0; t < 1000; t += 7) {
      expect(traitGlowStrength(t, TUNING)!).toBeLessThanOrEqual(0.8 + 1e-9);
    }
  });

  it('ends after its duration', () => {
    expect(traitGlowStrength(1000, TUNING)).toBeNull();
    expect(traitGlowStrength(5000, TUNING)).toBeNull();
  });

  it('is no glow at all with a duration of zero', () => {
    expect(traitGlowStrength(0, { ...TUNING, durationMs: 0 })).toBeNull();
    expect(traitGlowStrength(0, { ...TUNING, durationMs: -10 })).toBeNull();
  });
});

describe('the glows in flight', () => {
  it('reports a glow until it ends, then forgets it', () => {
    const glows = new TraitGlows();
    glows.start([7, 9], 100);
    expect(glows.pending).toBe(true);
    expect(glows.activeUnits()).toEqual([7, 9]);
    expect(glows.strength(7, 100)).toBeCloseTo(0, 6);
    const length = traitGlowTuning().durationMs;
    expect(glows.strength(7, 100 + length / 2)).toBeGreaterThan(0);
    expect(glows.strength(7, 100 + length)).toBeNull();
    expect(glows.activeUnits()).toEqual([9]);
    expect(glows.strength(42, 100)).toBeNull();
  });

  it('starts nothing while the duration is zero', () => {
    const before = { ...traitGlowTuning() };
    try {
      setTraitGlowTuning({ durationMs: 0 });
      const glows = new TraitGlows();
      glows.start([1, 2], 0);
      expect(glows.pending).toBe(false);
    } finally {
      setTraitGlowTuning(before);
    }
  });
});

describe('a piece the board is not drawing', () => {
  /** A renderer with nothing but the three fields `glowUnits` reads. */
  function renderer(drawn: readonly number[]) {
    const start = vi.fn();
    const invalidate = vi.fn();
    const runtime = Object.assign(Object.create(Renderer3D.prototype), {
      state: {},
      units: { isDrawing: (id: number) => drawn.includes(id) },
      glows: { start, pending: false },
      invalidate,
    }) as Renderer3D;
    return { runtime, start, invalidate };
  }

  it('is skipped: only the drawn pieces glow', () => {
    const f = renderer([2, 5]);
    f.runtime.glowUnits([1, 2, 3, 5]);
    expect(f.start).toHaveBeenCalledOnce();
    expect(f.start.mock.calls[0]![0]).toEqual([2, 5]);
    expect(f.invalidate).toHaveBeenCalledOnce();
  });

  it('starts nothing and wakes nothing when none is drawn', () => {
    const f = renderer([]);
    f.runtime.glowUnits([1, 3]);
    expect(f.start).not.toHaveBeenCalled();
    expect(f.invalidate).not.toHaveBeenCalled();
  });

  it('is refused by the unit layer, which has no body for it', () => {
    const layer = new UnitLayer();
    expect(layer.isDrawing(1)).toBe(false);
    expect(layer.setGlow(1, 0.5)).toBe(false);
    expect(() => layer.endGlow(1)).not.toThrow();
  });

  it('drops out of the clock when the layer stops drawing it mid-glow', () => {
    const setGlow = vi.fn((id: number) => id === 4);
    const endGlow = vi.fn();
    const glows = new TraitGlows();
    glows.start([3, 4], 0);
    const runtime = Object.assign(Object.create(Renderer3D.prototype), {
      glows,
      units: { setGlow, endGlow },
    }) as unknown as { stepGlows(now: number): boolean };
    const length = traitGlowTuning().durationMs;
    expect(runtime.stepGlows(length / 2)).toBe(true);
    expect(glows.activeUnits()).toEqual([4]);
    // The end of the glow writes the resting look back.
    expect(runtime.stepGlows(length)).toBe(false);
    expect(endGlow).toHaveBeenCalledWith(4);
    expect(glows.pending).toBe(false);
  });
});

describe('the piece fingerprint', () => {
  it('hashes nothing about a glow', () => {
    const source = Object.values(PIECES)[0]!;
    const at = source.indexOf('export function signUnits(');
    expect(at).toBeGreaterThanOrEqual(0);
    const body = source.slice(at, source.indexOf('\n}\n', at));
    expect(body.toLowerCase()).not.toContain('glow');
    expect(body.toLowerCase()).not.toContain('trait');
  });

  it('reads nothing from the game state', () => {
    // The glow's module is arithmetic and a clock: no import from the sim, so
    // it cannot come to depend on a unit field the fingerprint does not cover.
    const source = Object.values(GLOW)[0]!;
    expect(source).not.toMatch(/from '\.\.\/sim\//);
  });
});

describe('the tunables live in data/view3d.json', () => {
  it('reads the colour, the timing and the widen point from units.traitGlow', () => {
    const spec = viewJson.units.traitGlow;
    expect(TRAIT_GLOW_COLOR).toBe(Number.parseInt(spec.color.slice(1), 16));
    expect(TRAIT_GLOW_COLOR).toBe(VIEW3D.units.traitGlow.color);
    expect(TRAIT_GLOW_WIDEN_AT).toBe(spec.widenAt);
    expect(traitGlowTuning()).toEqual({
      durationMs: spec.durationMs,
      peak: spec.peak,
      rise: spec.rise,
    });
  });

  it('keeps no tuned figure in the module itself', () => {
    // The code holds the algorithm and the file holds the numbers (CLAUDE.md):
    // every constant above is read from `VIEW3D`, never written as a literal.
    const source = Object.values(GLOW)[0]!;
    expect(source).toContain('VIEW3D.units.traitGlow.color');
    expect(source).toContain('VIEW3D.units.traitGlow.widenAt');
    expect(source).not.toMatch(/0xc8901f|durationMs: 1400|peak: 0\.85|= 0\.25;/);
  });
});

/**
 * Transparent double-sided materials drawn in one pass (the render speed pass of
 * 2026-11-16, `docs/plans/render-performance-2026-11-16.md`).
 *
 * three draws a transparent material with `side: DoubleSide` twice for each
 * object, back faces and then front faces, and asks for the program again
 * between the two. At turn 130 that was about two hundred program lookups and
 * some eighty draw calls on every frame. Where every quad of a mesh faces the
 * same way (a decal lies flat, a bar, a badge or a pin faces the camera), one of
 * the two passes draws no pixel, so the material asks for one pass. The yield light and embers use Three.js’s single-pass shader material.
 */

import { describe, expect, it } from 'vitest';
import { Color, DoubleSide, Texture } from 'three';
import { TileIcons, UnitBadges } from '../../src/render3d/badges3d';
import { createPaintedMotes } from '../../src/render3d/paintedYieldLight';

import { VIEW3D } from '../../src/render3d/lookData';
import { MaterialLibrary } from '../../src/render3d/toon';

describe('transparent double-sided quads', () => {
  it('draw the board\'s overlays, bars and rings in one pass, on top or not', () => {
    const materials = new MaterialLibrary(VIEW3D.look.rampSteps, VIEW3D.palette.ink!);
    for (const onTop of [false, true]) {
      const material = materials.overlay(0x336699, .5, onTop);
      expect(material.transparent).toBe(true);
      expect(material.side).toBe(DoubleSide);
      expect(material.forceSinglePass).toBe(true);
    }
    materials.dispose();
  });

  it('draw tile icons, ground tokens and pennons in one pass', () => {
    // Supply blank atlases to exercise the real materials without a DOM or canvas.
    const icons: TileIcons = Reflect.construct(TileIcons, [new Texture()]);
    const badges: UnitBadges = Reflect.construct(UnitBadges, [new Texture()]);
    try {
      expect(icons.tokenMaterial.map).toBe(icons.material.map);
      for (const material of [
        icons.material, icons.flatMaterialAt(0.5), icons.tokenMaterial,
        badges.material, badges.wildMaterial,
      ]) {
        expect(material.transparent).toBe(true);
        expect(material.side).toBe(DoubleSide);
        expect(material.forceSinglePass).toBe(true);
      }
    } finally {
      icons.dispose();
      badges.dispose();
    }
  });

  it('draw painted lights in one pass', () => {
    const mote = createPaintedMotes([{ x: 0, y: 0, z: 0, color: new Color('white'), mode: 'spark', size: .2, phase: 0, rnd: 0, strength: 1 }]);
    expect(mote.material.side).toBe(DoubleSide);
    expect(mote.material.forceSinglePass).toBe(true);
    mote.geometry.dispose();
    mote.material.dispose();
  });
});

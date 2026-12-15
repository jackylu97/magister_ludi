/**
 * The two shaders the whole look is built out of: a banded toon material and an
 * inverted-hull outline material. Adapted from the look-dev prototype; the only
 * change is that the ramp floor now comes from `view3d.json` instead of being a
 * constant, and the library also hands out the unlit materials the overlays use.
 *
 * Toon banding
 * ------------
 * `MeshToonMaterial` looks up `dot(N, L)` in a 1D `gradientMap` instead of using
 * it directly, so the ramp texture *is* the lighting model. Ours is an N-pixel
 * `DataTexture` with `NearestFilter`, which is the entire trick: three pixels,
 * no interpolation, three flat bands of light on every surface.
 *
 * The bands do not run to black. The darkest step is ~0.45, because a toon ramp
 * that bottoms out at zero gives you a cel-shaded cartoon; keeping the shadow
 * band light and letting the cool hemisphere fill colour it is what reads as
 * painted cardboard under a lamp.
 *
 * Outlines
 * --------
 * Inverted hull: draw the same geometry again, back faces only, pushed outward
 * along the surface normal, in near-black. From the camera the expanded shell is
 * hidden behind the real mesh everywhere except at the silhouette, where it
 * spills out as a rim.
 *
 * The push uses a *smoothed* normal (`aHullNormal`), not the render normal.
 * Everything here is flat-shaded, so the render normals are per-face and
 * duplicated at every edge; pushing along those would blow the mesh apart into
 * separate floating faces and the "outline" would be a cloud of dark shards.
 * `computeHullNormals` re-welds by position and averages, so the shell stays a
 * closed surface. It is applied in `begin_vertex`, before the instance matrix,
 * so instance scale multiplies the thickness — harmless here because every
 * instance is scaled uniformly and only by a few percent.
 */

import {
  AlwaysStencilFunc,
  BackSide,
  BufferAttribute,
  type BufferGeometry,
  DataTexture,
  DoubleSide,
  FrontSide,
  GreaterDepth,
  NotEqualStencilFunc,
  type IUniform,
  MeshBasicMaterial,
  MeshToonMaterial,
  type Texture,
  NearestFilter,
  RedFormat,
  ReplaceStencilOp,
  UnsignedByteType,
  Vector3,
} from 'three';

import { VIEW3D } from './lookData';

/**
 * An N-band lighting ramp. `steps` of 1 is legal and gives unlit flat colour,
 * which is a genuinely useful thing to flip to when judging a palette.
 */
function makeGradientMap(steps: number, floor: number): DataTexture {
  const n = Math.max(1, Math.round(steps));
  const data = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 1 : i / (n - 1);
    data[i] = Math.round((floor + (1 - floor) * t) * 255);
  }
  const texture = new DataTexture(data, n, 1, RedFormat, UnsignedByteType);
  // Nearest on both filters is what keeps the bands hard. Mipmaps would blur
  // the ramp back into a smooth falloff at a distance.
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

// --- hull normals ----------------------------------------------------------

/** Quantised position key, so vertices that coincide weld even after float math. */
function positionKey(x: number, y: number, z: number): string {
  const q = (v: number): number => Math.round(v * 1e4);
  return `${q(x)},${q(y)},${q(z)}`;
}

/**
 * Per-vertex smoothed normals, welded by position, written onto the geometry as
 * `aHullNormal`. Idempotent: calling it twice on the same geometry is a no-op.
 */
export function computeHullNormals(geometry: BufferGeometry): void {
  if (geometry.getAttribute('aHullNormal')) return;

  const position = geometry.getAttribute('position');
  const count = position.count;
  const index = geometry.getIndex();
  const triCount = index ? index.count / 3 : count / 3;

  const accum = new Map<string, Vector3>();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const ab = new Vector3();
  const ac = new Vector3();
  const faceNormal = new Vector3();

  const vertexAt = (i: number, out: Vector3): Vector3 =>
    out.set(position.getX(i), position.getY(i), position.getZ(i));

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    vertexAt(i0, a);
    vertexAt(i1, b);
    vertexAt(i2, c);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    // Left un-normalised: the cross product's length is twice the triangle
    // area, so large faces weigh more and a fan of slivers cannot drag the
    // averaged normal around.
    faceNormal.crossVectors(ab, ac);
    for (const i of [i0, i1, i2]) {
      const key = positionKey(position.getX(i), position.getY(i), position.getZ(i));
      const existing = accum.get(key);
      if (existing) existing.add(faceNormal);
      else accum.set(key, faceNormal.clone());
    }
  }

  const out = new Float32Array(count * 3);
  const normal = new Vector3();
  for (let i = 0; i < count; i++) {
    const key = positionKey(position.getX(i), position.getY(i), position.getZ(i));
    const summed = accum.get(key);
    if (summed && summed.lengthSq() > 1e-12) normal.copy(summed).normalize();
    else normal.set(0, 1, 0);
    out[i * 3] = normal.x;
    out[i * 3 + 1] = normal.y;
    out[i * 3 + 2] = normal.z;
  }
  geometry.setAttribute('aHullNormal', new BufferAttribute(out, 3));
}

// --- material library ------------------------------------------------------

interface ToonOptions {
  /** Transparency. Omitted means fully opaque. */
  opacity?: number;
  /**
   * Multiply the ink by the geometry's own `color` attribute.
   *
   * Only the prisms ask for this, and only for the contact shading baked into
   * them by `bakeContactShading` (`geometry.ts`). It has to be a material flag
   * rather than something the geometry can turn on by itself, so it joins the
   * cache key: a material with vertex colours enabled and a geometry without
   * the attribute renders black.
   */
  vertexColors?: boolean;
}

/**
 * Owns every material in the scene, so there is exactly one place a look change
 * has to write to. Materials are cached by colour, opacity, vertex colour and
 * whether they mark a unit's visible body in the stencil. Otherwise this is also
 * the instancing key — two kinds of geometry sharing a colour share a material,
 * and the `InstancedMesh` split falls out of the geometry alone.
 *
 * Overlay materials are kept in a separate cache because they are a different
 * *kind* of thing: unlit, double-sided, and depth-tested but not depth-writing.
 */
export class MaterialLibrary {
  private readonly cache = new Map<string, MeshToonMaterial>();
  private readonly overlayCache = new Map<string, MeshBasicMaterial>();
  private readonly silhouetteCache = new Map<string, MeshBasicMaterial>();
  private gradientMap: DataTexture;
  private readonly rampFloor: number;

  readonly outlineWidth: IUniform<number> = { value: 0 };
  readonly outline: MeshBasicMaterial;
  readonly unitOutline: MeshBasicMaterial;

  constructor(rampSteps: number, outlineColor: number) {
    this.rampFloor = VIEW3D.look.rampFloor;
    this.gradientMap = makeGradientMap(rampSteps, this.rampFloor);
    this.outline = new MeshBasicMaterial({ color: outlineColor, side: BackSide });
    this.outline.onBeforeCompile = (shader) => {
      shader.uniforms.uOutlineWidth = this.outlineWidth;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec3 aHullNormal;\nuniform float uOutlineWidth;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed += aHullNormal * uOutlineWidth;',
        );
    };
    // Opaque pieces mark their visible pixels first. Clip the expanded shell
    // against that mask so separate parts cannot draw seams across the figure.
    this.unitOutline = new MeshBasicMaterial({
      side: DoubleSide, depthWrite: false,
      stencilWrite: true, stencilRef: 1, stencilFunc: NotEqualStencilFunc,
      stencilFuncMask: 1, stencilWriteMask: 0,
    });
    this.unitOutline.onBeforeCompile = shader => {
      shader.uniforms.uUnitOutlineWidth = { value: VIEW3D.units.outlineWidth };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec3 aHullNormal;
uniform float uUnitOutlineWidth;
#ifdef USE_INSTANCING
attribute float unitOutlineWidth;
#endif`)
        // Expand in the camera plane after the idle and sailing transforms.
        // Projected normals keep the same edge width on curved and flat faces.
        .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
vec2 rimDirection = (mat3(modelViewMatrix) * (mat3(instanceMatrix) * aHullNormal)).xy;
float rimWidth = unitOutlineWidth;
#else
vec2 rimDirection = (mat3(modelViewMatrix) * aHullNormal).xy;
float rimWidth = uUnitOutlineWidth;
#endif
vec2 rimScale = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
gl_Position.xy += rimDirection / max(length(rimDirection), 0.2) * rimScale * rimWidth;`);
    };
  }

  /** A toon material for this colour, created once and shared thereafter. */
  get(color: number, options: ToonOptions = {}): MeshToonMaterial {
    return this.toon(color, options, false);
  }

  /** A unit's body marks visible pixels so ghosts cannot paint through it. */
  unit(color: number, options: ToonOptions = {}): MeshToonMaterial {
    return this.toon(color, options, true);
  }

  private toon(color: number, options: ToonOptions, unit: boolean): MeshToonMaterial {
    const opacity = options.opacity ?? 1;
    const vertexColors = options.vertexColors ?? false;
    const key = `${color}|${opacity}|${vertexColors ? 1 : 0}|${unit ? 1 : 0}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const material = new MeshToonMaterial({
      color,
      gradientMap: this.gradientMap,
      vertexColors,
      // Faceting is baked into the geometry (see `flatten` in `geometry.ts`),
      // not requested here: `MeshToonMaterial` does not implement `flatShading`,
      // and setting it would be silently dropped.
      transparent: opacity < 1,
      opacity,
      ...(unit ? {
        stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc,
        stencilZPass: ReplaceStencilOp, stencilWriteMask: 1,
      } : {}),
    });
    this.cache.set(key, material);
    return material;
  }

  /**
   * An unlit material for a decal.
   *
   * `depthWrite: false` with `depthTest: true` is the combination that lets a
   * tint float a hair above a tile top without either z-fighting it or punching
   * a hole in the pieces standing on it.
   *
   * `onTop` turns the depth test *off* as well, which is the difference between
   * a decal that belongs to the board and one that belongs to the interface.
   * A territory tint is scenery: it must be hidden by the trees and the pieces
   * standing on the ground it colours, or every unit inside your borders would
   * be washed in your own colour. A yield pip, a route dot or a selection ring
   * is not scenery — it is the game *talking to the player*, and a pip a pine
   * tree can stand in front of is a pip the player cannot count. Those are drawn
   * with the test off and late (see `instances.ts` for the render orders), so
   * nothing on the board can occlude them.
   *
   * Depth testing is the only difference. Both kinds stay out of the depth
   * buffer, and both are sorted back-to-front by three's transparent pass, which
   * is what keeps two of them on the same tile — an HP bar's backing and its
   * fill, a pinned dot and its ring — layered the way they were built.
   */
  overlay(color: number, opacity: number, onTop = false, vertexColors = false): MeshBasicMaterial {
    const key = `${color}|${opacity}|${onTop ? 1 : 0}|${vertexColors ? 1 : 0}`;
    const existing = this.overlayCache.get(key);
    if (existing) return existing;
    const material = new MeshBasicMaterial({
      color,
      vertexColors,
      transparent: true,
      opacity,
      depthWrite: false,
      depthTest: !onTop,
      // Decals are flat and the camera never goes below the board, but a
      // single-sided quad that ends up back-facing simply vanishes, and that
      // failure is much more expensive to debug than this is to enable.
      side: DoubleSide,
      // One pass, not three's two. three draws a transparent double-sided
      // material twice for each object, back faces and then front faces, and
      // changes `side` and asks for the program again between the two. Every
      // quad of one of these meshes faces the same way (a decal lies flat, a
      // bar faces the camera), so one of the two passes drew no pixel. The
      // render speed pass of 2026-11-16 measured the two passes as an extra
      // draw call and two program lookups for each object on every frame.
      forceSinglePass: true,
    });
    this.overlayCache.set(key, material);
    return material;
  }

  /**
   * The x-ray ghost of a unit: what shows through the pine tree standing in
   * front of it.
   *
   * `depthFunc: GreaterDepth` inverts the depth
   * test, so this material draws **only where something is already in front of
   * it** — a fragment passes when its own depth is *greater* than what the depth
   * buffer already holds. The unit's ordinary solid pass has already run and
   * written its own depth and marked the stencil. The frontmost ghost fragment
   * tests equal rather than greater; the stencil refuses rear fragments that
   * would otherwise show through the body's own front. That is
   * what keeps the pass free on an unoccluded board and, more importantly, what
   * keeps the *solid* render honest: a mountain still occludes the real piece;
   * all that changes is that a faint player-coloured shape appears where it did.
   *
   * `depthWrite: false` for the same reason every decal has it — a ghost must
   * not punch its own occluder out of the depth buffer for whatever is drawn
   * next. Two overlapping ghosts therefore blend rather than sorting, which at
   * this alpha is not a picture anybody can tell apart from the right one.
   *
   * `map` is for the billboard art style: passing the sprite's own texture keeps
   * `alphaTest` and so ghosts the *cut-out figure* rather than the whole card.
   * Its colour comes through multiplied by the player's ink rather than replaced
   * by it — a genuinely flat fill through a texture's alpha needs a shader of
   * its own, and that is a lot of machinery for the art style that is not the
   * default (`units.style` is `pieces`).
   *
   * Cached by colour and texture, exactly like every other material here, so a
   * whole army of one player is one more `InstancedMesh` and not one per unit.
   */
  silhouette(color: number, map: Texture | null = null): MeshBasicMaterial {
    const key = `${color}|${map ? map.uuid : 'flat'}`;
    const existing = this.silhouetteCache.get(key);
    if (existing) return existing;
    const material = new MeshBasicMaterial({
      color,
      map,
      transparent: true,
      opacity: VIEW3D.units.silhouetteAlpha,
      depthTest: true,
      depthFunc: GreaterDepth,
      depthWrite: false,
      // A solid sculpt ghosts from its front faces only: drawing the back ones
      // too would blend the shape over itself and double the alpha. A billboard
      // is a single quad and, like the sprite material it is ghosting, is drawn
      // double-sided so it cannot vanish by ending up back-facing.
      side: map ? DoubleSide : FrontSide,
      alphaTest: map ? VIEW3D.units.sprite.alphaTest : 0,
      toneMapped: false,
      // Visible unit bodies mark stencil bit 0 after scenery has drawn.
      // GreaterDepth alone also admits the rear of a club through its own
      // front, making the opaque sculpt appear translucent. Skip those pixels
      // while retaining the hint through terrain and trees.
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: NotEqualStencilFunc,
      stencilFuncMask: 1,
      stencilWriteMask: 0,
    });
    this.silhouetteCache.set(key, material);
    return material;
  }

  setRampSteps(steps: number): void {
    const next = makeGradientMap(steps, this.rampFloor);
    for (const material of this.cache.values()) {
      material.gradientMap = next;
      material.needsUpdate = true;
    }
    this.gradientMap.dispose();
    this.gradientMap = next;
  }

  /**
   * Marks every material for recompilation. Needed when the shadow map is
   * toggled: the flag changes which defines the programs were built with, and
   * three does not notice by itself.
   */
  invalidatePrograms(): void {
    for (const material of this.cache.values()) material.needsUpdate = true;
    for (const material of this.overlayCache.values()) material.needsUpdate = true;
    this.outline.needsUpdate = true;
    this.unitOutline.needsUpdate = true;
  }

  dispose(): void {
    for (const material of this.cache.values()) material.dispose();
    for (const material of this.overlayCache.values()) material.dispose();
    for (const material of this.silhouetteCache.values()) material.dispose();
    this.cache.clear();
    this.overlayCache.clear();
    this.silhouetteCache.clear();
    this.outline.dispose();
    this.unitOutline.dispose();
    this.gradientMap.dispose();
  }
}

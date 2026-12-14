import { BufferGeometry, Color, DataTexture, Float32BufferAttribute, LinearFilter, MeshBasicMaterial } from 'three';
import baked from '../../art/terrain-study/work-light.json';
// @ts-expect-error The terrain kit is JavaScript.
import { surfacePatch } from '../terrainStudy/surfacePatch.js';
// @ts-expect-error The terrain kit is JavaScript.
import { WATER_LEVEL } from '../terrainStudy/surface.js';

const { side, extent, footprints } = baked;
const files = Object.keys(footprints);
const columns = Math.ceil(Math.sqrt(files.length));
const span = side * columns;
const white = new Color(0xffffff);

/** Loaded with the first sculpt. The bake stores welded vertex occlusion
 * followed by a soft contact mask. All copies share one texture per layer. */
export class WorkLight {
  private readonly shaded = new Set<string>();
  private readonly ink = new Uint8Array(span * span * 4);
  private readonly atlas = new DataTexture(this.ink, span, span);
  readonly material = new MeshBasicMaterial({
    map: this.atlas, transparent: true, opacity: .60, alphaTest: .004, depthWrite: false,
    toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });

  constructor() {
    this.atlas.magFilter = this.atlas.minFilter = LinearFilter;
  }

  shade(file: string, shape: BufferGeometry): void {
    const encoded = footprints[file as keyof typeof footprints];
    if (!encoded) return;
    const data = atob(encoded), color = shape.getAttribute('color');
    if (data.length !== color.count + side * side) {
      console.warn('Skipping stale contact bake for', file);
      return;
    }
    this.shaded.add(file);
    for (let i = 0; i < color.count; i++) {
      const gain = 1 - .62 * Math.pow(data.charCodeAt(i) / 255, 1.06);
      color.setXYZ(i, color.getX(i) * gain, color.getY(i) * gain, color.getZ(i) * gain);
    }
    const slot = files.indexOf(file), x = (slot % columns) * side, y = Math.floor(slot / columns) * side;
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
      const pixel = 4 * ((y + j) * span + x + i);
      this.ink[pixel] = 7;
      this.ink[pixel + 1] = 10;
      this.ink[pixel + 2] = 15;
      this.ink[pixel + 3] = data.charCodeAt(color.count + j * side + i);
    }
    this.atlas.needsUpdate = true;
  }

  /** A small, terrain-following patch. The bake is completely transparent
   * beyond radius .78, leaving room for filtering inside this polygon. */
  contact(top: BufferGeometry, file: string, center: { x: number; z: number }, yaw: number, scale: number, sea: boolean): BufferGeometry | undefined {
    const slot = files.indexOf(file);
    if (!this.shaded.has(file)) return undefined;
    const radius = .82 * scale;
    const boundary = Array.from({ length: 16 }, (_, i) => {
      const a = i * Math.PI / 8;
      return [center.x + radius * Math.cos(a), center.z + radius * Math.sin(a)];
    });
    // The grey strokes in the mine clearing sit up to .010 above the surface.
    const patch: BufferGeometry = surfacePatch(top, boundary, white, file === 'mine' ? .012 : .004);
    patch.deleteAttribute('color');
    patch.deleteAttribute('normal');
    const pos = patch.getAttribute('position'), uv = new Float32Array(pos.count * 2);
    const c = Math.cos(yaw) / (scale * extent), s = Math.sin(yaw) / (scale * extent);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) - center.x, z = pos.getZ(i) - center.z;
      if (sea) pos.setY(i, WATER_LEVEL + .005);
      uv[i * 2] = (slot % columns + .5 + x * c - z * s) / columns;
      uv[i * 2 + 1] = (Math.floor(slot / columns) + .5 + x * s + z * c) / columns;
    }
    patch.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    return patch;
  }

  dispose(): void {
    this.atlas.dispose();
    this.material.dispose();
  }
}

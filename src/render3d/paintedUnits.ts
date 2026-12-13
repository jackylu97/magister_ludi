// @ts-expect-error Shared procedural naval catalogue remains JavaScript.
import { navalVariants } from '../terrainStudy/navalUnitModels.js';
// @ts-expect-error Shared procedural mounted catalogue remains JavaScript.
import { mountedVariants } from '../terrainStudy/mountedUnitModels.js';
import { AlwaysStencilFunc, BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, ReplaceStencilOp } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Unit } from '../sim/state';
import { greatPersonDef, isGreatPersonId, type Family } from '../sim/greatPeopleData';
import { isWaterTerrain, type TerrainId } from '../sim/terrainData';
import { UNIT_UNLOCK_TECH, techDef } from '../sim/techData';
import { UNIT_TYPE_IDS, type UnitTypeId } from '../sim/unitData';
import { ageThatOpens } from '../sim/leaderData';
// @ts-expect-error The approved shared study asset packer remains JavaScript.
import { packUnitAsset } from '../terrainStudy/unitAssets.js';
// @ts-expect-error The approved shared study sculpts remain JavaScript.
import { createPrimitiveUnitScene } from '../terrainStudy/primitiveUnitModels.js';
// @ts-expect-error The study inventory remains JavaScript.
import { paintedUnitTypes, unitReviewVariants } from '../terrainStudy/unitCatalog.js';
import { buildNorthStarUnit, installUnitIdle, northStarUnitModel, northStarUnitTurn, type NorthStarUnitAsset } from './northStarUnits';

export interface PaintedUnitModel {
  readonly geometry: BufferGeometry;
  readonly height: number;
  readonly radius: number;
  /** Actual underside samples in the unrotated model's local coordinates. */
  readonly contacts: [number, number, number][];
  readonly yaw: number;
  readonly waterborne?: boolean;
  /** Some of the vertices take the seat's second colour. */
  readonly trimmed?: boolean;
}

interface PackedUnitAsset {
  fixed: BufferGeometry;
  owner: BufferGeometry;
  /** The parts that take the seat's second colour. A piece with none has no such geometry. */
  trim?: BufferGeometry;
  height: number;
  radius: number;
  contacts: [number, number, number][];
}

// The siege sculpt can be reviewed before its gameplay data row lands.
type UnitArtState = Pick<Unit, 'person' | 'trade'> & { type: Unit['type'] | 'siegeElephant' };
type RegisterMaterial = (material: MeshStandardMaterial) => void;
const implementedTypes = new Set<string>([...paintedUnitTypes, 'siegeElephant']);

/** The accepted study poses; equipment variants share the infantry's facing. */
function studyYaw(type: UnitArtState['type']): number {
  if (type === 'horseman' || type === 'horseArcher' || mountedVariants.includes(type)) return -.35;
  if (navalVariants.includes(type)) return -.65;
  if (type === 'catapult' || type === 'trebuchet') return -.60;
  if (type === 'warElephant' || type === 'siegeElephant') return -.58;
  if (type === 'trader' || type === 'rihlaCaravan') return -.62;
  if (type === 'settler') return 2.92;
  return type === 'warrior' || unitReviewVariants.includes(type) ? -.16 : .12;
}

/**
 * How much decoration a piece carries, 0 to 3: the age of the technology that opens it, less one. A piece that no
 * technology opens is of the first age. The user, 2026-11-15: "increase the decoration on each piece as they become
 * more advanced".
 */
export function unitDecorationTier(type: string): number {
  const gate = UNIT_UNLOCK_TECH.get(type as UnitTypeId);
  // A piece that no technology opens (a leader's piece, a hull that waits for its technology) has the age of its
  // column on the chart. Without this a gendarme would be plainer than the knight it stands beside.
  const age = gate ? techDef(gate).age : (UNIT_TYPE_IDS as readonly string[]).includes(type) ? ageThatOpens(type as UnitTypeId) : undefined;
  return age === undefined ? 0 : Math.max(0, Math.min(3, age - 1));
}

/**
 * A piece that stands as an alternate design. The test scene marks a unit with one, to show the scout's and the
 * settler's alternates side by side. The game marks none: it draws the design that `UNIT_VARIANTS` names.
 */
const artVariants = new WeakMap<object, string>();
export function setUnitArtVariant(unit: object, variant: string): void { artVariants.set(unit, variant); }

/** Geometry and owner pigments shared by resting, moving and falling pieces. */
export class PaintedUnitKit {
  private readonly models = new Map<string, PaintedUnitModel>();
  private readonly sculptures = new Map<string, { asset: NorthStarUnitAsset; poses: Map<string, PaintedUnitModel> }>();
  private readonly materials = new Map<number, MeshStandardMaterial>();
  private disposed = false;

  constructor(private readonly registerMaterial: RegisterMaterial, figures?: ReadonlyMap<string, PaintedUnitModel>) {
    // The game supplies the land figures. Review pages can still request the original pieces.
    if (figures) for (const [key, model] of figures) this.models.set(key, model);
  }

  resolve(unit: UnitArtState, terrain?: TerrainId): PaintedUnitModel | null {
    if (this.disposed || !implementedTypes.has(unit.type)) return null;
    const embarked = terrain !== undefined && isWaterTerrain(terrain) && !navalVariants.includes(unit.type);
    const family: Family = unit.type === 'greatPerson' && isGreatPersonId(unit.person)
      ? greatPersonDef(unit.person).family : 'scholar';
    const variant = embarked ? undefined : artVariants.get(unit);
    const key = embarked ? 'embarked' : unit.type === 'greatPerson' ? `greatPerson:${family}` : variant ? `${unit.type}:${variant}` : unit.type;
    // A north-star model, when `NORTH_STAR_UNITS` names one for this type (`northStarUnits.ts`).
    const northStar = embarked ? null : northStarUnitModel(unit.type);
    if (northStar) {
      let sculpture = this.sculptures.get(northStar);
      if (!sculpture) {
        sculpture = { asset: buildNorthStarUnit(northStar), poses: new Map() };
        this.sculptures.set(northStar, sculpture);
      }
      // Units can share a mesh while facing different directions. Ground contacts depend on the pose.
      const yaw = northStarUnitTurn(unit.type) ?? studyYaw(unit.type);
      const cached = sculpture.poses.get(unit.type);
      if (cached?.yaw === yaw) return cached;
      const pose = { ...sculpture.asset, yaw, trimmed: true };
      sculpture.poses.set(unit.type, pose);
      return pose;
    }
    const cached = this.models.get(key);
    if (cached) return cached;

    const packed = packUnitAsset(createPrimitiveUnitScene(embarked ? 'embarked' : unit.type, { family, tier: embarked ? 0 : unitDecorationTier(unit.type), ...(variant ? { variant } : {}) }), { trim: true }) as PackedUnitAsset;
    const trim = packed.trim;
    let geometry: BufferGeometry | null = null;
    try {
      for (const [part, owner] of [[packed.fixed, 0], [packed.owner, 1], ...(trim ? [[trim, 2] as const] : [])] as const) {
        const count = part.getAttribute('position').count;
        part.setAttribute('paintedOwner', new Float32BufferAttribute(new Float32Array(count).fill(owner), 1));
        // The study welds profitable meshes; the production bucket contract is
        // indexed even for a small part whose vertices could not be shared.
        if (!part.index) part.setIndex(Array.from({ length: count }, (_, index) => index));
      }
      geometry = mergeGeometries([packed.fixed, packed.owner, ...(trim ? [trim] : [])], false);
      if (!geometry) throw new Error(`Could not merge painted unit ${key}`);
      geometry.name = `Painted unit ${key}`;
      geometry.userData.paintedUnitAsset = key;
      // A hull rides a slow swell when the visual test version's idle motion
      // is on (switch 8, `installBob` in `visualTestLook.ts`). The mark is on
      // the geometry, so the outline shell and the ghost that borrow it move too.
      if (embarked || navalVariants.includes(unit.type)) {
        geometry.setAttribute('paintedBob', new Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count).fill(1), 1));
      }
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const model: PaintedUnitModel = {
        geometry, height: packed.height, radius: packed.radius,
        contacts: packed.contacts, yaw: embarked ? -.65 : studyYaw(unit.type), waterborne: embarked || navalVariants.includes(unit.type),
        // A piece with parts in the seat's second colour needs the material that reads it.
        ...(trim ? { trimmed: true } : {}),
      };
      this.models.set(key, model);
      return model;
    } catch (error) {
      geometry?.dispose();
      throw error;
    } finally {
      packed.fixed.dispose();
      packed.owner.dispose();
      trim?.dispose();
    }
  }

  /**
   * The material of a piece in a seat's colours. Today's pieces read only
   * `bodyColor`. A north-star model (`model.trimmed`) also reads `trimColor`,
   * the seat's second colour, and has its own material for each pair.
   */
  material(model: PaintedUnitModel, bodyColor: number, trimColor = bodyColor): MeshStandardMaterial {
    if (this.disposed) throw new Error('Painted unit kit has been disposed');
    const trimmed = model.trimmed === true;
    // Colours are 24 bits; a trimmed pair sits above them and cannot meet a plain colour's key.
    const materialKey = trimmed ? (bodyColor + 1) * 0x1000000 + trimColor : bodyColor;
    const cached = this.materials.get(materialKey);
    if (cached) return cached;
    const material = new MeshStandardMaterial({
      color: 0xffffff, vertexColors: true, flatShading: true, roughness: .94, metalness: 0,
      stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp, stencilWriteMask: 1,
    });
    material.name = `Painted unit pigment ${bodyColor.toString(16).padStart(6, '0')}`;
    const ownerColor = { value: new Color(bodyColor) }, ownerTrim = { value: new Color(trimColor) };
    try {
      // Register the lighting first, then preserve its hook and changing cache
      // key. Only the enamel receives seat/routed ink; ivory and gilt stay fixed.
      this.registerMaterial(material);
      const originalHook = material.onBeforeCompile;
      const originalKey = material.customProgramCacheKey.bind(material);
      material.onBeforeCompile = function(shader, renderer): void {
        originalHook.call(this, shader, renderer);
        shader.uniforms.paintedUnitBodyColor = ownerColor;
        shader.vertexShader = `attribute float paintedOwner;\nvarying float vPaintedOwner;\n${shader.vertexShader}`
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaintedOwner = paintedOwner;');
        shader.fragmentShader = `uniform vec3 paintedUnitBodyColor;\nvarying float vPaintedOwner;\n${shader.fragmentShader}`
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), paintedUnitBodyColor, vPaintedOwner);');
      };
      material.customProgramCacheKey = () => `${originalKey()}:painted-unit-owner-v1`;
      if (trimmed) {
        const ownerHook = material.onBeforeCompile;
        material.onBeforeCompile = function(shader, renderer): void {
          ownerHook.call(this, shader, renderer);
          shader.uniforms.paintedUnitTrimColor = ownerTrim;
          // `paintedOwner` is 2 on a vertex that takes the second colour. The line above this one has already
          // multiplied it by the first colour, so the mix is written again from the vertex colour.
          shader.fragmentShader = `uniform vec3 paintedUnitTrimColor;\n${shader.fragmentShader}`
            .replace('diffuseColor.rgb *= mix(vec3(1.0), paintedUnitBodyColor, vPaintedOwner);',
              'diffuseColor.rgb *= vPaintedOwner > 1.5 ? paintedUnitTrimColor : mix(vec3(1.0), paintedUnitBodyColor, vPaintedOwner);');
        };
        material.customProgramCacheKey = () => `${originalKey()}:painted-unit-owner-v1:trim`;
        installUnitIdle(material);
      }
      this.materials.set(materialKey, material);
      return material;
    } catch (error) {
      material.dispose();
      throw error;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const model of this.models.values()) model.geometry.dispose();
    for (const { asset } of this.sculptures.values()) asset.geometry.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.models.clear();
    this.sculptures.clear();
    this.materials.clear();
  }
}

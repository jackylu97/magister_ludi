import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoxGeometry, BufferGeometry, Color, InstancedMesh, Material, Matrix4, Mesh, MeshStandardMaterial, ShaderLib, Vector3 } from 'three';
import { buildPaintedBoard, type PaintedBoard, type PaintedBoardMaterials, type PaintedVegetationAssets } from '../../src/render3d/paintedBoard.js';
import { newGame } from '../sim/newGameHelpers';
import { PaintedWorksLayer, PAINTED_WORK_ASSET_NAMES, type PaintedWorksAssets } from '../../src/render3d/paintedWorks';
import { installPaintedSurface, uninstallPaintedSurface, samplePaintedSurface, pickPaintedSurface } from '../../src/render3d/paintedSurface';
import { terraceFarmSurface } from '../../src/render3d/terraceFarmSurface';
import { createTileSurfaceSampler } from '../../src/render3d/paintedTileSurface';
import { createMap } from '../../src/sim/map';
// @ts-expect-error No declarations for the standalone art modules.
import { createMountainRanges } from '../../src/terrainStudy/mountainRanges.js';
// @ts-expect-error No declarations for the standalone art modules.
import { centre, neighbour } from '../../src/terrainStudy/surface.js';

const boards: PaintedBoard[] = [], disposables: (BufferGeometry | Material)[] = [];
function fixture(width = 4, height = 3) {
  const map = createMap({ width, height, terrain: 'grassland' });
  map.tiles.forEach(tile => { tile.feature = 'forest'; });
  const mat = (color = '#799741') => { const m = new MeshStandardMaterial({ color, vertexColors: true }); disposables.push(m); return m; };
  const materials: PaintedBoardMaterials = {
    ground: Object.fromEntries(['grassland', 'plains', 'desert', 'tundra', 'snow', 'mountain', 'ocean', 'coast', 'lake', 'oasis', 'floodplain'].map(k => [k, mat()])),
    earth: mat('#948653'), mergedLand: mat('#ffffff'), mergedWater: mat('#ffffff'), mergedDetails: mat('#ffffff'),
    water: { river: mat('#8198d0'), bank: mat(), shallows: mat(), foam: mat() },
    features: { shrub: mat(), stone: mat(), fertile: mat(), bank: mat(), pool: mat(), shallow: mat(), reeds: mat() },
  };
  const geometry = new BoxGeometry(.3, .8, .3); disposables.push(geometry);
  const asset = { geometry, shoulderGeometry: geometry, material: mat() };
  const assets: PaintedVegetationAssets = { broadleaves: [asset, asset, asset], cypresses: [asset, asset], escarpments: [asset, asset, asset], limestone: asset, broadleaf: asset, rangeMaterial: mat() };
  function build(shadows = true) { const board = buildPaintedBoard(map, assets, materials, shadows); boards.push(board); return board; }
  return { map, materials, assets, build };
}
afterEach(() => {
  boards.splice(0).forEach(board => board.dispose()); disposables.splice(0).forEach(item => item.dispose());
  vi.restoreAllMocks();
});

/** Every mesh of a built board, in build order, so identities can be compared. */
function meshesOf(board: PaintedBoard): Mesh[] {
  const meshes: Mesh[] = [];
  board.group.traverse(object => { if (object instanceof Mesh) meshes.push(object); });
  return meshes;
}

describe('production painted board', () => {
  it.each(['grassland', 'plains'] as const)('keeps the roots fixed and bends flower tips in the %s detail batch', terrain => {
    const { map, build } = fixture(6, 5);
    for (const tile of map.tiles) { tile.feature = 'none'; tile.terrain = terrain; }
    const weights = meshesOf(build()).map(mesh => mesh.geometry.getAttribute('grassWind')).filter(Boolean);
    expect(weights.length).toBeGreaterThan(0);
    const values = weights.flatMap(w => Array.from(w.array));
    expect(values).toContain(0);
    expect(values.some(w => w > 60 && w < 128)).toBe(true);
    expect(values.every(w => w < 128)).toBe(true);
  });

  it('draws only tropical species in a jungle, including at the edges of a clearing', () => {
    const { assets, map, build } = fixture();
    const sculpt = (name: string) => {
      const geometry = assets.broadleaf.geometry.clone();
      geometry.userData = { paintedAsset: name };
      disposables.push(geometry);
      return { geometry, material: assets.broadleaf.material };
    };
    assets.broadleaves = ['oak', 'pear', 'rain-tree', 'birch', 'banana', 'kapok'].map(sculpt);
    assets.cypresses = ['fir', 'palm', 'snow-fir', 'winter-fir'].map(sculpt);
    map.tiles.forEach(tile => { tile.feature = 'jungle'; });
    map.tiles[5]!.feature = 'none';
    const trees = build().exportBatches().filter(batch => batch.source === assets.broadleaf.material);
    expect(new Set(trees.map(batch => batch.base?.userData.paintedAsset)))
      .toEqual(new Set(['rain-tree', 'palm', 'banana', 'kapok']));
  });

  it('draws the visible trees in source order and restores them on all three map copies', () => {
    const { assets, map, build } = fixture();
    assets.broadleaf.material.userData.canopySway = { x: .045, z: .028 };
    const board = build();
    const index = board.exportBatches().findIndex(batch => batch.source === assets.broadleaf.material && batch.detail === 'near');
    expect(index).toBeGreaterThanOrEqual(0);
    const template = board.exportBatches()[index]!;
    const meshes = board.copies.map(copy => copy.children[index] as InstancedMesh);
    const cells = template.geometry.getAttribute('paintedCell');
    const grades = template.geometry.getAttribute('paintedSuppress');
    const distances = template.geometry.getAttribute('paintedReservationDistance');
    const all = Array.from({ length: template.count! }, (_, i) => i);
    function check(slots: number[]) {
      const expected = slots.flatMap(i => Array.from(template.matrix!.array.slice(16 * i, 16 * i + 16)));
      for (const mesh of meshes) {
        expect(mesh.count).toBe(slots.length);
        expect(Array.from(mesh.instanceMatrix.array.slice(0, slots.length * 16))).toEqual(expected);
        expect(Array.from(mesh.geometry.getAttribute('paintedCell').array.slice(0, slots.length))).toEqual(slots.map(i => cells.getX(i)));
        expect(Array.from(mesh.instanceColor!.array.slice(0, slots.length * 3))).toEqual(
          slots.flatMap(i => Array.from(template.color!.array.slice(i * 3, i * 3 + 3))),
        );
      }
      expect(board.exportBatches()[index]!.count).toBe(all.length);
    }
    board.applyFog(null);
    check(all);
    const cell = cells.getX(0);
    board.suppressTile(cell, 2);
    const cleared = all.filter(i => cells.getX(i) !== cell || grades.getX(i) === 0);
    expect(cleared.length).toBeLessThan(all.length);
    check(cleared);
    board.unsuppressTile(cell);
    check(all);
    board.reserveFootprints(new Map([[cell, 1]]));
    const reserved = all.filter(i => cells.getX(i) !== cell || distances.getX(i) <= 0 || distances.getX(i) >= 2);
    expect(reserved.length).toBeLessThan(all.length);
    check(reserved);
    board.applyFog(map.tiles.map((_, i) => i === cell ? 0 : 1));
    check(all.filter(i => cells.getX(i) !== cell));
    board.reserveFootprints(new Map());
    board.applyFog(null);
    check(all);
  });

  it('shares canonical terrain across three translated wrap copies and picks every cell', () => {
    const { map, build } = fixture();
    const original = JSON.stringify(map), board = build();
    expect(JSON.stringify(map)).toBe(original);
    expect(board.group.children.map(copy => copy.position.x)).toEqual([-board.wrapWidth, 0, board.wrapWidth]);
    expect(board.pickMeshes).toHaveLength(3);
    expect(new Set(board.pickMeshes.map(mesh => mesh.geometry)).size).toBe(1);
    const cells = board.pickMeshes[0]!.geometry.getAttribute('paintedCell');
    expect([...new Set(Array.from(cells.array))].sort((a, b) => a - b)).toEqual(map.tiles.map((_, i) => i));
    expect(board.treedCells).toEqual(map.tiles.map((_, i) => i));
    board.group.traverse(object => {
      expect(object.matrixAutoUpdate).toBe(false);
      expect(object.matrixWorldAutoUpdate).toBe(false);
    });
  });

  it('changes fog and clearing independently without replacing terrain or instance buffers', () => {
    const { map, build } = fixture(), board = build();
    const meshes: Mesh[] = []; board.group.traverse(object => { if (object instanceof Mesh) meshes.push(object); });
    const geometry = meshes.map(mesh => mesh.geometry);
    const matrices = meshes.filter(mesh => mesh instanceof InstancedMesh).map(mesh => mesh.instanceMatrix);
    const fog = board.fogTexture, initialVersion = fog.version;
    expect(board.isCellVisible(0)).toBe(false);
    expect(board.applyFog(new Array(map.tiles.length).fill(2))).toBe(map.tiles.length);
    expect(board.suppressTile(0, 1)).toBe(true);
    expect(board.isCellVisible(0, 0)).toBe(true);
    expect(board.isCellVisible(0, 1)).toBe(false);
    expect(board.isCellVisible(0, 2)).toBe(true);
    expect(board.suppressTile(0, 2)).toBe(true);
    expect(board.isCellVisible(0, 2)).toBe(false);
    board.applyFog([]); expect(board.isCellVisible(0)).toBe(false);
    board.unsuppressTile(0); expect(board.isCellVisible(0, 2)).toBe(false);
    board.applyFog([1]); expect(board.isCellVisible(0, 2)).toBe(true);
    expect(Array.from(fog.image.data!.slice(0, 8))).toEqual([127, 0, 0, 0, 0, 0, 0, 0]);
    const unchangedVersion = fog.version;
    expect(board.applyFog([1])).toBe(0);
    expect(board.unsuppressTile(0)).toBe(false);
    expect(fog.version).toBe(unchangedVersion);
    expect(fog.version).toBeGreaterThan(initialVersion);
    expect(meshes.map(mesh => mesh.geometry)).toEqual(geometry);
    expect(meshes.filter(mesh => mesh instanceof InstancedMesh).map(mesh => mesh.instanceMatrix)).toEqual(matrices);
    board.applyFog(null); expect(board.isCellVisible(1)).toBe(true);
  });

  it('gives a mountain’s loose stone to the hill it lies on, so a town there clears it', () => {
    // The range plan places the stones at a mountain's foot from the mountain,
    // and many of them land on the hill beside it. Clearing is per cell, so a
    // stone keyed to the mountain stayed among the houses of a town founded on
    // that hill (seen in the game, 2026-11-16).
    const { map, build } = fixture(8, 5);
    map.tiles.forEach(tile => { tile.feature = 'none'; tile.hills = true; });
    const mountainCell = 2 * 8 + 3;
    map.tiles[mountainCell]!.terrain = 'mountain'; map.tiles[mountainCell]!.hills = false;
    const board = build();
    const owner = board.renderMap.tiles[mountainCell]!;
    // The same plan the board was built from, to know where each stone lies.
    const plan = createMountainRanges(board.renderMap);
    const around = [owner, ...[0, 1, 2, 3, 4, 5].map(d => neighbour(owner, board.renderMap, d))];
    const stones = (plan.pieces.get(owner) ?? []).filter((piece: { asset?: string }) => piece.asset === 'talus');
    const onHills = stones.map((piece: { x: number; z: number }) => {
      const nearest = around.reduce((best, tile) => {
        const c = centre(tile), b = centre(best);
        return Math.hypot(piece.x - c.x, piece.z - c.z) < Math.hypot(piece.x - b.x, piece.z - b.z) ? tile : best;
      });
      return { piece, cell: nearest.row * map.width + nearest.col };
    }).filter((stone: { cell: number }) => stone.cell !== mountainCell);
    expect(onHills.length).toBeGreaterThan(0);
    const matrix = new Matrix4();
    for (const { piece, cell } of onHills) {
      const cells: number[] = [];
      board.group.children[1]!.traverse(object => {
        if (!(object instanceof InstancedMesh)) return;
        for (let i = 0; i < object.count; i++) {
          object.getMatrixAt(i, matrix);
          if (Math.abs(matrix.elements[12]! - piece.x) < 1e-4 && Math.abs(matrix.elements[14]! - piece.z) < 1e-4)
            cells.push(object.geometry.getAttribute('paintedCell').getX(i));
        }
      });
      // The near batch and the map-scale batch each hold the stone once.
      expect(cells.length).toBeGreaterThan(0);
      expect(cells.every(found => found === cell)).toBe(true);
    }
    // A town on the hill clears the stone; the mountain keeps its own rock.
    const hill = onHills[0].cell;
    board.applyFog(null);
    board.suppressTile(hill, 2);
    expect(board.isCellVisible(hill, 2)).toBe(false);
    expect(board.isCellVisible(mountainCell, 2)).toBe(true);
  });

  it('restores a forest clearing when a work goes away and keeps clearing from other sources', () => {
    const { build } = fixture(), board = build();
    board.applyFog(null);
    board.reserveFootprints(new Map([[0, .84], [1, .67]]), new Set([0, 1]));
    expect(board.isCellVisible(0, 1)).toBe(false);
    expect(board.isCellVisible(1, 1)).toBe(false);
    board.suppressTile(1, 1);
    board.reserveFootprints(new Map());
    expect(board.isCellVisible(0, 1)).toBe(true);
    expect(board.isCellVisible(1, 1)).toBe(false);
  });

  it('reserves prop footprints reversibly without replacing terrain or exposing hidden cells', () => {
    const {build} = fixture(), board = build();
    const geometry = board.pickMeshes.map(mesh => mesh.geometry);
    board.applyFog(null); board.suppressTile(1, 1);
    expect(board.reserveFootprints(new Map([[0, .54], [1, .72]]))).toBe(2);
    expect(board.fogTexture.image.data![2]).toBe(Math.round(.54 * 255));
    expect(board.fogTexture.image.data![5]).toBe(1);
    expect(board.reserveFootprints(new Map([[0, .54], [1, .72]]))).toBe(0);
    board.applyFog(new Array(12).fill(0));
    expect(board.isCellVisible(0)).toBe(false);
    expect(board.reserveFootprints(new Map())).toBe(2);
    expect(board.fogTexture.image.data![2]).toBe(0);
    expect(board.fogTexture.image.data![5]).toBe(1);
    expect(board.pickMeshes.map(mesh => mesh.geometry)).toEqual(geometry);
    // A reservation is a rule about props standing near a building, so the
    // distance rides the instances and nothing else (#10): a surface batch used
    // to carry four million zeroes of it. What the shader reads there is stated
    // on the material instead, colour pass and depth pass alike.
    board.group.traverse(object => {
      if (!(object instanceof Mesh)) return;
      const distances = object.geometry.getAttribute('paintedReservationDistance');
      if (object instanceof InstancedMesh) { expect(distances).toBeDefined(); return; }
      expect(distances).toBeUndefined();
      // `defaultAttributeValues` is three's own escape hatch and typed only on
      // `ShaderMaterial`; every material carries it and the board writes it.
      const defaults = (material: object): Record<string, number[]> =>
        (material as {defaultAttributeValues: Record<string, number[]>}).defaultAttributeValues;
      expect(defaults(object.material).paintedReservationDistance).toEqual([0]);
      expect(defaults(object.customDepthMaterial!).paintedReservationDistance).toEqual([0]);
    });
  });

  /**
   * #10: the merged land's pigment `uv` was `position.xz * .6` stored eight
   * bytes a vertex for one reader. The board keeps the number and drops the
   * bytes, so the pin is on both halves — no attribute, and the macro three
   * builds `vBumpMapUv` from re-pointed at the coordinate itself.
   */
  it('derives the merged land’s pigment coordinate instead of storing it', () => {
    const {build} = fixture(), board = build();
    let land = 0;
    board.group.traverse(object => {
      if (!(object instanceof Mesh) || object instanceof InstancedMesh) return;
      expect(object.geometry.getAttribute('uv')).toBeUndefined();
      if (!object.geometry.getAttribute('turfWeight')) return;
      land++;
      const shader = {vertexShader: 'void main() {\n#include <uv_vertex>\n#include <begin_vertex>\n}', fragmentShader: 'void main() {\n#include <opaque_fragment>\n}', uniforms: {}};
      object.material.onBeforeCompile(shader, {} as never);
      expect(shader.vertexShader).toContain('#undef BUMPMAP_UV');
      expect(shader.vertexShader).toContain('#define BUMPMAP_UV (position.xz * .6)');
      expect(object.material.customProgramCacheKey()).toContain('painted-derived-uv');
    });
    expect(land).toBeGreaterThan(0);
  });

  it('keeps the shadow depth cache when charted terrain only changes its fog wash', () => {
    const {map, build} = fixture(), board = build();
    board.applyFog(new Array(map.tiles.length).fill(2));
    const revision = board.shadowRevision;
    board.applyFog(new Array(map.tiles.length).fill(1));
    expect(board.shadowRevision).toBe(revision);
    board.applyFog(new Array(map.tiles.length).fill(0));
    expect(board.shadowRevision).toBeGreaterThan(revision);
  });

  it('switches the world’s shadows on the board it already built', () => {
    const {map, build} = fixture(), board = build();
    // A lived-in board: charted, with a town's clutter suppressed and a prop
    // footprint reserved. None of it may move because a checkbox did.
    board.applyFog(new Array(map.tiles.length).fill(2));
    board.suppressTile(1, 2);
    board.reserveFootprints(new Map([[0, .54]]));
    const meshes = meshesOf(board), picks = [...board.pickMeshes];
    const geometry = meshes.map(mesh => mesh.geometry);
    const matrices = meshes.filter(mesh => mesh instanceof InstancedMesh).map(mesh => mesh.instanceMatrix);
    const materials = meshes.map(mesh => mesh.material as Material);
    const depths = meshes.map(mesh => mesh.customDepthMaterial);
    const casting = meshes.filter(mesh => mesh.castShadow);
    const fog = Array.from(board.fogTexture.image.data!), bytes = board.geometryBytes;
    const versions = materials.map(material => material.version);
    expect(casting.length).toBeGreaterThan(0);

    const built = vi.spyOn(BufferGeometry.prototype, 'setAttribute');
    const freed = vi.spyOn(BufferGeometry.prototype, 'dispose');
    expect(board.setShadows(false)).toBe(true);
    expect(meshes.filter(mesh => mesh.castShadow)).toEqual([]);
    // Idempotent, and never a second walk for the state it is already in.
    expect(board.setShadows(false)).toBe(false);
    expect(board.setShadows(true)).toBe(true);
    expect(meshes.filter(mesh => mesh.castShadow)).toEqual(casting);
    // Not one vertex built or freed, and every buffer still the same object.
    expect([built.mock.calls.length, freed.mock.calls.length]).toEqual([0, 0]);
    expect(meshesOf(board)).toEqual(meshes);
    expect(meshes.map(mesh => mesh.geometry)).toEqual(geometry);
    expect(meshes.filter(mesh => mesh instanceof InstancedMesh).map(mesh => mesh.instanceMatrix)).toEqual(matrices);
    expect(meshes.map(mesh => mesh.material)).toEqual(materials);
    expect(meshes.map(mesh => mesh.customDepthMaterial)).toEqual(depths);
    expect(board.pickMeshes).toEqual(picks);
    expect(board.geometryBytes).toBe(bytes);
    // The fog wash, the suppression grade and the reservation are all where the
    // toggle found them.
    expect(Array.from(board.fogTexture.image.data!)).toEqual(fog);
    expect(board.isCellVisible(1, 2)).toBe(false);
    // Whether a program samples a shadow map is a compile-time fact for three,
    // so the colour materials are told to recompile. Depth is not: it never
    // sampled one.
    expect(materials.map(material => material.version > versions[materials.indexOf(material)]!)).not.toContain(false);
  });

  it('remembers what each batch casts, so a board built dark lights up correctly', () => {
    const { build } = fixture();
    const lit = build(true), dark = build(false);
    expect(meshesOf(dark).filter(mesh => mesh.castShadow)).toEqual([]);
    dark.setShadows(true);
    // Far-LOD clones and water never cast, whichever way the board was built.
    const names = (board: PaintedBoard): string[] =>
      meshesOf(board).map((mesh, i) => `${i}:${mesh.castShadow}:${mesh.visible}`);
    expect(names(dark)).toEqual(names(lit));
  });

  /**
   * Receiving is a per-batch fact as much as casting is, and an expensive one:
   * the flag compiles the PCF sampling chunks into that batch's program. The
   * detail pigment lies on ground that samples the same shadow directly beneath
   * it, so it was taken out of the receiving set and not a pixel moved. The
   * water was measured the same way and stays in — a headland's shadow on a
   * river reads on the water itself. See `decorateMesh`.
   */
  it('keeps the water receiving and takes the detail pigment out', () => {
    const { map, build } = fixture(6, 5);
    // A board that actually has all three: sea for the water batch, an oasis
    // pool for the detail batch, turf for the land.
    map.tiles.forEach((tile, i) => {
      if (i % 5 === 0) { tile.terrain = 'ocean'; tile.feature = 'none'; }
      else if (i % 5 === 1) { tile.feature = 'oasis'; }
    });
    const byFamily = new Map<string, Set<boolean>>();
    for (const mesh of meshesOf(build())) {
      const family = String(mesh.userData.paintedFamily);
      if (!byFamily.has(family)) byFamily.set(family, new Set());
      byFamily.get(family)!.add(mesh.receiveShadow);
    }
    expect([...byFamily.get('merged details') ?? []]).toEqual([false]);
    expect([...byFamily.get('merged water') ?? []]).toEqual([true]);
    expect([...byFamily.get('merged land') ?? []]).toEqual([true]);
    // Every other family is left receiving: the cut is named, never a default.
    for (const [family, flags] of byFamily)
      if (family !== 'merged details') expect([...flags], family).toEqual([true]);
  });

  it('carries the cast fact, not the live flag, through an exported board', () => {
    const { build } = fixture();
    const lit = build(true).exportBatches().map(batch => batch.castShadow);
    const dark = build(false).exportBatches().map(batch => batch.castShadow);
    expect(dark).toEqual(lit);
    expect(lit).toContain(true);
  });

  it('gives terrain, foliage and their shadow passes the same cell ownership in every wrap', () => {
    const { build, materials, assets } = fixture();
    materials.mergedLand.onBeforeCompile = shader => { shader.uniforms.approvedPaint = { value: new Color('#799741') }; };
    const board = build();
    expect(assets.broadleaf.geometry.getAttribute('paintedCell')).toBeUndefined();
    let instances = 0;
    board.group.traverse(object => {
      if (!(object instanceof Mesh)) return;
      expect(object.geometry.getAttribute('paintedCell')).toBeDefined();
      expect(object.geometry.getAttribute('paintedSuppress')).toBeDefined();
      expect(object.customDepthMaterial).toBeDefined();
      if (object instanceof InstancedMesh) {
        instances++;
        expect(object.geometry.getAttribute('paintedCell').count).toBe(object.count);
      }
    });
    expect(instances).toBeGreaterThan(0);
    const mesh = board.pickMeshes[0]!;
    // Invoke the shader hooks against Three's real shader source; this catches
    // lost clone hooks and missing shadow discard without needing a GPU.
    const compile = (material: Material, source: typeof ShaderLib.standard) => {
      const shader = { uniforms: {}, vertexShader: source.vertexShader, fragmentShader: source.fragmentShader };
      material.onBeforeCompile(shader as Parameters<Material['onBeforeCompile']>[0], undefined!); return shader;
    };
    const color = compile(mesh.material as Material, ShaderLib.standard);
    expect(color.uniforms).toHaveProperty('approvedPaint');
    expect(color.uniforms).toHaveProperty('paintedFog');
    expect(color.fragmentShader).toContain('vPaintedFog.x < .1');
    // The remembered register, both halves: the sun turned down inside the
    // painterly composition, and the cool shift mixed back out by the lit
    // weight afterwards. See `paintedFogLook.ts`.
    expect(color.fragmentShader).toContain('float paintedSun = mix(paintedFogShadowedSun, 1.0, paintedLit);');
    expect(color.fragmentShader).toContain('outgoingLight = mix(paintedCool, outgoingLight, paintedLit);');
    expect(color.vertexShader).not.toContain('paintedOtherUv');
    const depth = compile(mesh.customDepthMaterial!, ShaderLib.depth);
    expect(depth.vertexShader).toContain('texture2D(paintedFog, paintedUv)');
    expect(depth.fragmentShader).toContain('vPaintedFog.y + .1 >= vPaintedFog.z');
    expect(depth.fragmentShader).toContain('if (vPaintedReserved > .5) discard;');
    expect(color.fragmentShader).toContain('if (vPaintedReserved > .5) discard;');
  });

  it('preserves all terrain and feature variants and keeps full geometry for shadow baking', () => {
    const { map, build } = fixture(5, 3);
    const kinds = ['grassland', 'plains', 'desert', 'tundra', 'snow', 'mountain', 'ocean', 'coast', 'lake'] as const;
    map.tiles.forEach((tile, i) => { tile.terrain = kinds[i % kinds.length]!; tile.feature = 'none'; });
    map.tiles[0]!.hills = true; map.tiles[1]!.feature = 'forest'; map.tiles[2]!.feature = 'oasis'; map.tiles[3]!.feature = 'jungle'; map.tiles[4]!.feature = 'floodplain';
    const board = build();
    expect(board.renderMap.tiles.map(tile => tile.terrain)).toEqual(map.tiles.map(tile => tile.terrain));
    const peaks = board.pickMeshes.filter(mesh => mesh.userData.paintedPickOnly);
    expect(peaks.length).toBeGreaterThan(0);
    for (const peak of peaks) {
      const cell = peak.geometry.getAttribute('paintedCell').getX(0);
      expect(peak.userData.paintedCellVisible(cell, 0)).toBe(false);
      board.applyFog(null);
      expect(peak.userData.paintedCellVisible(cell, 0)).toBe(true);
      board.suppressTile(cell, 2);
      expect(peak.userData.paintedCellVisible(cell, 2)).toBe(false);
      expect(peak.userData.paintedCellVisible(cell, 0)).toBe(true);
      board.applyFog([]);
    }
    const cells = new Set(board.pickMeshes.flatMap(mesh => Array.from(mesh.geometry.getAttribute('paintedCell').array)));
    expect(cells.size).toBe(map.tiles.length);
    const land = board.pickMeshes.find(mesh => mesh.geometry.boundingBox!.max.y > .05)!;
    board.applyFog(null);
    board.updateDetail(10); expect(land.visible).toBe(false);
    board.setBakeDetail(true); expect(land.visible).toBe(true);
    board.setBakeDetail(false); expect(land.visible).toBe(false);
    board.updateDetail(30); expect(land.visible).toBe(true);
    board.dispose(); expect(board.applyFog([2])).toBe(0);
  });

  it('shares river visibility between the two banks, including the wrap seam, without sharing land', () => {
    const { map, build } = fixture();
    map.tiles[0]!.riverEdges = 1 << 3; map.tiles[3]!.riverEdges = 1;
    const board = build();
    let shared = 0;
    for (const mesh of board.pickMeshes) {
      const owner = mesh.geometry.getAttribute('paintedCell'), other = mesh.geometry.getAttribute('paintedOther');
      if (!other) continue;
      for (let i = 0; i < owner.count; i++) {
        if (owner.getX(i) === other.getX(i)) continue;
        shared++;
        expect(new Set([owner.getX(i), other.getX(i)])).toEqual(new Set([0, 3]));
        expect(mesh.geometry.getAttribute('position').getY(i)).toBeCloseTo(.04);
      }
    }
    expect(shared).toBeGreaterThan(0);
  });

  it('keeps every approved prop at overview while bounding batches to a portion of the map', () => {
    const { build } = fixture(40, 2), board = build();
    board.applyFog(null);
    const visibleProps = () => {
      const props: InstancedMesh[] = [];
      board.group.traverseVisible(object => { if (object instanceof InstancedMesh) props.push(object); });
      return props;
    };
    const near = visibleProps().reduce((count, mesh) => count + mesh.count, 0);
    board.updateDetail(10);
    const distant = visibleProps();
    expect(distant.reduce((count, mesh) => count + mesh.count, 0)).toBe(near);
    expect(near).toBe(board.instanceCount);
    // Whole-map prop bounds intersected both adjacent wrap copies even when
    // only a narrow fringe was onscreen, submitting all their hidden trees.
    expect(Math.max(...distant.map(mesh => mesh.boundingSphere!.radius))).toBeLessThan(20);
    for (const mesh of distant) {
      expect(mesh.geometry.getAttribute('paintedCell').array).toBeInstanceOf(Uint16Array);
      expect(mesh.geometry.getAttribute('paintedSuppress').array).toBeInstanceOf(Uint8Array);
    }
  });

  it('culls wholly hidden batches through zoom and shadow baking, then restores the same buffers', () => {
    const {map, build} = fixture(24, 2), board = build();
    const visible = () => {
      const meshes: Mesh[] = [];
      board.group.traverseVisible(object => { if (object instanceof Mesh) meshes.push(object); });
      return meshes;
    };
    expect(visible()).toHaveLength(0);
    board.applyFog(null);
    const full = visible(), geometry = full.map(mesh => mesh.geometry);
    const levels = new Uint8Array(map.tiles.length); levels[0] = 2;
    board.applyFog(levels);
    expect(visible().length).toBeGreaterThan(0);
    expect(visible().length).toBeLessThan(full.length);
    const near = visible();
    for (const mesh of near) expect(Array.from(mesh.geometry.getAttribute('paintedCell').array)).toContain(0);
    board.updateDetail(10);
    expect(visible().length).toBeGreaterThan(0);
    board.setBakeDetail(true);
    expect(visible()).toEqual(near);
    board.setBakeDetail(false);
    board.applyFog([]);
    for (const [pixels, baking] of [[10, false], [10, true], [40, false]] as const) {
      board.updateDetail(pixels); board.setBakeDetail(baking);
      expect(visible()).toHaveLength(0);
    }
    board.setBakeDetail(false);
    board.applyFog(null);
    expect(visible()).toEqual(full);
    expect(visible().map(mesh => mesh.geometry)).toEqual(geometry);
  });

  it('retains a shared river batch when only the bank across a chunk or wrap boundary is charted', () => {
    const {map, build} = fixture(12, 2);
    for (const [a,b] of [[5,6], [11,0]]) {
      map.tiles[a]!.riverEdges = 1;
      map.tiles[b]!.riverEdges = 1 << 3;
    }
    const board = build();
    for (const cell of [0,6]) {
      const levels = new Uint8Array(map.tiles.length); levels[cell] = 1;
      board.applyFog(levels);
      const otherBank = board.pickMeshes.filter(mesh => {
        const owner = mesh.geometry.getAttribute('paintedCell'), other = mesh.geometry.getAttribute('paintedOther');
        return other && !Array.from(owner.array).includes(cell) && Array.from(other.array).includes(cell);
      });
      expect(otherBank).toHaveLength(3);
      for (const pixels of [40,10]) {
        board.updateDetail(pixels);
        expect(otherBank.every(mesh => mesh.visible)).toBe(true);
      }
    }
    board.applyFog([]);
    expect(board.pickMeshes.every(mesh => !mesh.visible)).toBe(true);
  });

  it('combines overview land into spatial regions while preserving close picking chunks', () => {
    const {map, build} = fixture(40, 2), board = build();
    board.applyFog(null);
    const close = board.pickMeshes.filter(mesh => mesh.parent === board.group.children[1]);
    expect(close).toHaveLength(7);
    board.updateDetail(10);
    const far = board.group.children[1]!.children.filter((mesh): mesh is Mesh =>
      mesh instanceof Mesh && !(mesh instanceof InstancedMesh) && mesh.visible && mesh.geometry.hasAttribute('turfWeight'));
    expect(far).toHaveLength(3);
    const cells = far.flatMap(mesh => [...new Set(Array.from(mesh.geometry.getAttribute('paintedCell').array))]);
    expect(cells.sort((a,b) => a-b)).toEqual(map.tiles.map((_,i) => i));
    expect(far.every(mesh => !mesh.castShadow)).toBe(true);
    board.setBakeDetail(true);
    expect(close.every(mesh => mesh.visible && mesh.castShadow)).toBe(true);
    expect(far.every(mesh => !mesh.visible)).toBe(true);
    board.setBakeDetail(false);
    expect(far.every(mesh => mesh.visible)).toBe(true);
  });
});


describe('constructed terrace ground', () => {
  it('replaces hill faces at both LODs, picks the shelves, and restores hills without rebaking buffers', () => {
    const { map, build } = fixture();
    map.tiles.forEach(tile => { tile.hills = true; tile.feature = 'none'; });
    const board = build(), cell = 5, tile = map.tiles[cell]!;
    const state = newGame({ seed: 9, sizeName: 'duel', players: [{ name: 'Review', color: '#aabbcc', isHuman: true }] });
    state.map = map; state.units = []; state.cities = [];
    const material = new MeshStandardMaterial({ vertexColors: true });
    const asset = new BoxGeometry(.3, .4, .3);
    const assets = { material, ...Object.fromEntries(PAINTED_WORK_ASSET_NAMES.map(name => [name, asset])) } as PaintedWorksAssets;
    const works = new PaintedWorksLayer(assets, () => undefined);
    const batches = board.exportBatches().filter(batch => batch.geometry.hasAttribute('paintedRelief'));
    const originals = batches.map(batch => ({ geometry: batch.geometry, position: batch.geometry.getAttribute('position'),
      index: batch.geometry.index!, values: Array.from(batch.geometry.index!.array) }));
    const install = () => installPaintedSurface(map, board.renderMap, [...board.pickMeshes, ...works.surfaceMeshes]);
    try {
      install(); const oldHeight = samplePaintedSurface(tile);
      tile.improvement = 'terraces';
      expect(board.replaceHillRelief(new Set([cell]))).toBe(true);
      works.build(state, board.renderMap);
      install();
      const [surface, skirt] = terraceFarmSurface(board.renderMap.tiles[cell]!);
      const x = Math.sqrt(3) * (tile.col + tile.row % 2 * .5), z = tile.row * 1.5;
      const sample = createTileSurfaceSampler(surface, x, z);
      for (const [dx, dz] of [[0, 0], [.2, .25], [-.3, .2], [.1, -.3]])
        expect(samplePaintedSurface(tile, dx, dz)).toBeCloseTo(sample(dx!, dz!)!, 5);
      expect(pickPaintedSurface(map, { origin: new Vector3(x, 4, z), direction: new Vector3(0, -1, 0) })?.tile).toBe(tile);
      surface.dispose(); skirt.dispose();
      for (const saved of originals) {
        expect(saved.geometry.getAttribute('position')).toBe(saved.position);
        expect(saved.geometry.index).toBe(saved.index);
        const owner = saved.geometry.getAttribute('paintedCell'), relief = saved.geometry.getAttribute('paintedRelief');
        for (let i = 0; i < saved.values.length; i += 3) {
          const a = saved.values[i]!;
          if (owner.getX(a) === cell && relief.getX(a)) expect(saved.index.getX(i + 1)).toBe(a);
          else expect([saved.index.getX(i), saved.index.getX(i + 1), saved.index.getX(i + 2)]).toEqual(saved.values.slice(i, i + 3));
        }
      }
      expect(board.replaceHillRelief(new Set([cell]))).toBe(false);
      // Fog removes the works, then restores the same recipe without exposing hidden props.
      works.build(state, board.renderMap, map.tiles.map(() => 0));
      expect(works.surfaceMeshes).toHaveLength(0);
      works.build(state, board.renderMap);
      expect(works.surfaceMeshes).toHaveLength(3);
      tile.improvement = undefined;
      expect(board.replaceHillRelief(new Set())).toBe(true);
      works.build(state, board.renderMap); install();
      expect(works.surfaceMeshes).toHaveLength(0);
      expect(samplePaintedSurface(tile)).toBe(oldHeight);
      expect(tile.hills).toBe(true);
      originals.forEach(saved => expect(Array.from(saved.index.array)).toEqual(saved.values));
    } finally { uninstallPaintedSurface(map); works.dispose(); asset.dispose(); material.dispose(); }
  });
});

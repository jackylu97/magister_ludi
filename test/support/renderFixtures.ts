/** Reuse renderer setup without sharing mutable worlds or render-plan caches. */
import { createWorldFixture } from '../../src/flairGallery/worldFixture';
import type { GameMap } from '../../src/sim/map';
import type { GameState } from '../../src/sim/state';
import type { TerrainPacket } from '../../src/terrainStudy/terrainPacket';
// @ts-expect-error Approved terrain JavaScript.
import { prepareTerrainMap, packTerrainMap, restoreTerrainMap, riverStyleKey, coastStyle } from '../../src/terrainStudy/surface.js';

/** Use within a file with fixed simulation rules. This world is never used for bot planning. */
export function createRenderWorldCopies(): () => GameState {
  let original: GameState | undefined;
  return () => {
    original ??= createWorldFixture();
    return structuredClone(original);
  };
}

/**
 * Prepared terrain includes hill data and wrapping in weak maps. The worker
 * transfer format carries those values. Restoring a copied packet gives every
 * reference calculation a new map identity without preparing unchanged hills.
 */
export function createPreparedTerrainCopies(): (map: GameMap, wrap?: boolean) => GameMap {
  let held: { key: string; packet: TerrainPacket } | undefined;
  return (map, wrap = true) => {
    // Include all map data so a future fixture edit cannot reuse stale terrain.
    const key = JSON.stringify([map, wrap, riverStyleKey(), coastStyle()]);
    if (held?.key !== key) {
      held = { key, packet: structuredClone(packTerrainMap(prepareTerrainMap(map, { wrap })) as TerrainPacket) };
    }
    return restoreTerrainMap(structuredClone(held.packet)) as GameMap;
  };
}

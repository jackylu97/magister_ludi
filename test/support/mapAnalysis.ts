/** Cache analyses only for maps registered as shared, read-only test fixtures. */
import type { GameMap } from '../../src/sim/map';
import { mapgenFor } from '../../src/sim/mapgenData';
import { RESOURCE_DATA } from '../../src/sim/resourceData';
import { IMPROVEMENT_DATA } from '../../src/sim/improvementData';
import { TERRAIN_DATA } from '../../src/sim/terrainData';
import { RULES } from '../../src/sim/rulesData';
import { carveContinents, landRegions } from '../../src/sim/resources';
import { planStartPositions } from '../../src/sim/startPositions';

const analyses = new WeakMap<GameMap, Map<string, unknown>>();

/** Called by the generated-map fixture library, never for a live game map. */
export function registerReadOnlyMap(map: GameMap): void {
  if (!analyses.has(map)) analyses.set(map, new Map());
}

function analysis<T>(map: GameMap, key: string, compute: () => T): T {
  const held = analyses.get(map);
  if (!held) return compute();
  if (!held.has(key)) held.set(key, compute());
  // Typed arrays, result arrays and tile records belong to the caller.
  return structuredClone(held.get(key) as T);
}

export function resourceTilesFor(map: GameMap): GameMap['tiles'] {
  return analysis(map, 'resources', () => map.tiles.filter((tile) => tile.resource !== undefined));
}

export function startPlanFor(map: GameMap, count: number): ReturnType<typeof planStartPositions> {
  // Tests can replace data rows in place. Values, not object identity, form the key.
  const key = JSON.stringify(['starts', count, mapgenFor(map), RESOURCE_DATA, TERRAIN_DATA, IMPROVEMENT_DATA, RULES]);
  return analysis(map, key, () => planStartPositions(map, count));
}

export function startsFor(map: GameMap, count: number): ReturnType<typeof planStartPositions>['starts'] {
  return startPlanFor(map, count).starts;
}

export function continentsFor(map: GameMap, config: Parameters<typeof carveContinents>[1]): ReturnType<typeof carveContinents> {
  return analysis(map, JSON.stringify(['continents', config, TERRAIN_DATA]), () => carveContinents(map, config));
}

export function regionsFor(map: GameMap): ReturnType<typeof landRegions> {
  return analysis(map, JSON.stringify(['regions', TERRAIN_DATA]), () => landRegions(map));
}

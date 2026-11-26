import { describe, expect, it } from 'vitest';
import { carveContinents, landRegions } from '../../src/sim/resources';
import { chooseStartPositions } from '../../src/sim/startPositions';
import { MAPGEN_CONFIG } from '../../src/sim/mapgen';
import { mapFor } from '../mapgen/fixtures';
import { continentsFor, regionsFor, resourceTilesFor, startsFor } from './mapAnalysis';

describe('shared map analyses', () => {
  it('matches independent calculations and isolates returned arrays and tiles', () => {
    const map = mapFor(1, 'duel');
    const starts = startsFor(map, 2);
    const expectedStarts = chooseStartPositions(map, 2);
    expect(starts).toEqual(expectedStarts);
    starts[0]!.col = -1;
    starts.pop();
    expect(startsFor(map, 2)).toEqual(expectedStarts);
    expect(startsFor(map, 1)).toEqual(chooseStartPositions(map, 1));
    const continents = continentsFor(map, MAPGEN_CONFIG.resources);
    const expectedContinents = carveContinents(map, MAPGEN_CONFIG.resources);
    expect(continents).toEqual(expectedContinents);
    continents.of.fill(-99);
    continents.core.fill(0);
    expect(continentsFor(map, MAPGEN_CONFIG.resources)).toEqual(expectedContinents);
    const regions = regionsFor(map);
    expect(regions).toEqual(landRegions(map));
    regions.fill(-99);
    expect(regionsFor(map)).toEqual(landRegions(map));
    const tiles = resourceTilesFor(map);
    const expectedTiles = map.tiles.filter((tile) => tile.resource !== undefined);
    expect(tiles).toEqual(expectedTiles);
    tiles[0]!.resource = undefined;
    tiles.pop();
    expect(resourceTilesFor(map)).toEqual(expectedTiles);
  });

  it('uses changed calculation options and bypasses reuse for mutable maps', () => {
    const map = mapFor(1, 'duel');
    const config = { ...MAPGEN_CONFIG.resources };
    const original = continentsFor(map, config);
    config.continentTargetTiles = 30;
    config.minContinentTiles = 10;
    const changed = continentsFor(map, config);
    expect(changed).toEqual(carveContinents(map, config));
    expect(changed.count).not.toBe(original.count);
    const live = structuredClone(map);
    const before = resourceTilesFor(live).length;
    const tile = live.tiles.find((candidate) => candidate.resource === undefined)!;
    tile.resource = 'wheat';
    expect(resourceTilesFor(live)).toHaveLength(before + 1);
  });
});

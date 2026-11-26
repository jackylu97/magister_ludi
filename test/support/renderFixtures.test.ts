import { describe, expect, it } from 'vitest';
import { createMap } from '../../src/sim/map';
import { bumpRevision } from '../../src/sim/state';
import { createPreparedTerrainCopies, createRenderWorldCopies } from './renderFixtures';
// @ts-expect-error Approved terrain JavaScript.
import { prepareTerrainMap, packTerrainMap, riverStyle, setRiverStyle, terrainMapWraps } from '../../src/terrainStudy/surface.js';

describe('copied render fixtures', () => {
  it('keeps worlds independent, including nested tile and city data', () => {
    const world = createRenderWorldCopies();
    const original = world();
    const copy = world();
    copy.map.tiles[0]!.road = 99;
    copy.cities[0]!.population = 99;
    bumpRevision(copy);
    expect(world()).toEqual(original);
  });

  it('preserves hill and wrap metadata on independent prepared maps', () => {
    const terrain = createPreparedTerrainCopies();
    const raw = createRenderWorldCopies()().map;
    const first = terrain(raw);
    const next = terrain(raw);
    expect(next).not.toBe(first);
    expect(next.tiles[0]).not.toBe(first.tiles[0]);
    expect(packTerrainMap(next)).toEqual(packTerrainMap(prepareTerrainMap(raw, { wrap: true })));
    expect(terrainMapWraps(next)).toBe(true);
    first.tiles[0]!.terrain = 'ocean';
    expect(terrain(raw)).toEqual(next);
    expect(terrainMapWraps(terrain(raw, false))).toBe(false);
  });

  it('rebuilds after map edits or a river-style change', () => {
    const terrain = createPreparedTerrainCopies();
    const raw = createMap({ width: 5, height: 4, terrain: 'grassland' });
    const original = terrain(raw);
    raw.tiles[0]!.terrain = 'coast';
    raw.tiles[7]!.hills = true;
    raw.tiles[7]!.riverEdges = 1;
    const edited = terrain(raw);
    expect(edited).not.toEqual(original);
    expect(packTerrainMap(edited)).toEqual(packTerrainMap(prepareTerrainMap(raw, { wrap: true })));
    const style = riverStyle();
    try {
      setRiverStyle({ crest: 0.125, toe: 0.075, corner: 0.065, organic: true });
      const changed = terrain(raw);
      expect(changed).not.toEqual(edited);
      expect(packTerrainMap(changed)).toEqual(packTerrainMap(prepareTerrainMap(raw, { wrap: true })));
    } finally { setRiverStyle(style); }
  });
});

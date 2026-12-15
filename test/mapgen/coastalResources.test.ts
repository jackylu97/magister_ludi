import { describe, expect, it } from 'vitest';
import { resourceCensus } from '../../src/dev/mapReport';
import { createGame, loadGame, saveGame } from '../../src/sim/game';
import { type GameMap, tileNeighbors } from '../../src/sim/map';
import { NEW_WORLD } from '../../src/sim/mapgenData';
import { resourceDef, tileSuitsResource } from '../../src/sim/resourceData';
import { isWaterTerrain } from '../../src/sim/terrainData';
import { mapFor } from './fixtures';

const seed = 1020;
const size = 'duel';
const settings = NEW_WORLD.resources;
const shore = (map: GameMap) => map.tiles.filter(tile =>
  tile.terrain === 'coast' && tileNeighbors(map, tile).some(t => !isWaterTerrain(t.terrain)),
).length;
const deposits = (map: GameMap, kind: 'luxury' | 'bonus') => map.tiles.filter(tile =>
  tile.terrain === 'coast' && tile.resource && resourceDef(tile.resource).kind === kind,
);

describe('coastal resources in new worlds', () => {
  it('budgets against the first ring of water and places both kinds on legal coast', () => {
    const map = mapFor(seed, size, NEW_WORLD);
    const length = shore(map);
    expect(length).toBeGreaterThan(0);
    expect(length).toBeLessThan(map.tiles.filter(t => t.terrain === 'coast').length);
    const bonuses = deposits(map, 'bonus');
    const luxuries = deposits(map, 'luxury');
    expect(bonuses.length).toBe(Math.round(length * settings.seaBonusPer1000ShoreTiles / 1000));
    expect(luxuries.length).toBe(Math.round(length * settings.seaLuxuryPer1000ShoreTiles / 1000));
    for (const tile of [...bonuses, ...luxuries]) {
      expect(tileSuitsResource(tile, resourceDef(tile.resource!))).toBe(true);
      expect(tileNeighbors(map, tile).every(t => !t.resource || t.resource === tile.resource)).toBe(true);
    }
  });

  it('keeps land and discoveries fixed when either sea budget changes', () => {
    const full = mapFor(seed, size, NEW_WORLD);
    const noBonuses = mapFor(seed, size, { resources: { ...settings, seaBonusPer1000ShoreTiles: 0 } });
    const noLuxuries = mapFor(seed, size, { resources: { ...settings, seaLuxuryPer1000ShoreTiles: 0 } });
    expect(deposits(noBonuses, 'bonus')).toHaveLength(0);
    expect(deposits(noLuxuries, 'luxury')).toHaveLength(0);
    expect(deposits(noBonuses, 'luxury')).toEqual(deposits(full, 'luxury'));
    expect(deposits(noLuxuries, 'bonus')).toHaveLength(deposits(full, 'bonus').length);
    const land = (map: GameMap) => map.tiles.filter(t => t.terrain !== 'coast');
    expect(land(noBonuses)).toEqual(land(full));
    expect(land(noLuxuries)).toEqual(land(full));
  });

  it('replays both resource layouts from the saved settings', () => {
    const config = { seed, sizeName: size, players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Basil', color: '#1f8a85', isHuman: false },
    ] };
    const old = createGame(config);
    const fresh = createGame({ ...config, mapgenOverrides: NEW_WORLD });
    expect(resourceCensus(fresh.state)).toMatchObject({
      shoreTiles: shore(fresh.state.map),
      seaBonuses: deposits(fresh.state.map, 'bonus').length,
      seaLuxuries: deposits(fresh.state.map, 'luxury').length,
    });
    expect(deposits(fresh.state.map, 'bonus').length).toBeGreaterThan(deposits(old.state.map, 'bonus').length);
    for (const game of [old, fresh]) {
      expect(loadGame(saveGame(game)).state.map).toEqual(game.state.map);
    }
  });
});

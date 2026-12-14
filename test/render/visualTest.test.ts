/**
 * The visual test version (batch V1, `docs/flags.md` item (nnnnnnn)): the URL
 * option that sets the switches, and the pure helpers behind four of the
 * switches. The pictures themselves are checked by eye; these tests pin the
 * parts that are arithmetic.
 */

import { describe, expect, it } from 'vitest';

import type { GameMap } from '../../src/sim/map';
import {
  RETIRED_SWITCH_IDS, VISUAL_SWITCHES, allOff, allOn, changedSwitches, formatVisualTest, parseVisualTest,
} from '../../src/render3d/visualTest';
import { pinScaleFor, SEA_GLSL } from '../../src/render3d/visualTestLook';
import { planPaintedRoads, territoryHoles, territoryRegion, type BorderStyle } from '../../src/render3d/paintedGround';
import { LAKE, RIVER, createSeaField } from '../../src/render3d/seaField';
import { VIEW3D } from '../../src/render3d/lookData';
// @ts-expect-error The organic river builder is JavaScript, like the board build it serves.
import { createOrganicRivers } from '../../src/render3d/organicRivers.js';
import { createMap } from '../../src/sim/map';
import type { GameState } from '../../src/sim/state';
import type { BufferGeometry } from 'three';
// @ts-expect-error The terrain modules remain JavaScript.
import { prepareTerrainMap, riverCarveAt, setRiverStyle } from '../../src/terrainStudy/surface.js';
// @ts-expect-error The shared farm planner is JavaScript.
import { northStarFarmPlan } from '../../src/terrainStudy/northStarWorks.js';
// @ts-expect-error The farm paint module is JavaScript.
import { fieldOutline } from '../../src/terrainStudy/cropPaint.js';
// @ts-expect-error The terrain modules remain JavaScript.
import { terrainMesh } from '../../src/terrainStudy/terrainMesh.js';

describe('the vtest URL option', () => {
  it('turns everything on but the quieter pins when it is missing, empty or "all"', () => {
    for (const value of [null, undefined, '', 'all', ' ALL ']) {
      const state = parseVisualTest(value);
      for (const def of VISUAL_SWITCHES) expect(state[def.key]).toBe(def.key !== 'pins');
      expect(state.border).toBe('drape');
    }
  });

  it('turns everything off with "none"', () => {
    const state = parseVisualTest('none');
    for (const def of VISUAL_SWITCHES) expect(state[def.key]).toBe(false);
  });

  it('turns on exactly the numbers listed', () => {
    const state = parseVisualTest('1,3,5');
    expect(VISUAL_SWITCHES.filter((def) => state[def.key]).map((def) => def.id)).toEqual([1, 3, 5]);
  });

  it('reads the border style after 3, and takes the draped style without one', () => {
    expect(parseVisualTest('3').border).toBe('drape');
    expect(parseVisualTest('3:drape').border).toBe('drape');
    expect(parseVisualTest('2,3:wash').border).toBe('wash');
    expect(parseVisualTest('2,3:wash').rivers).toBe(true);
    expect(parseVisualTest('3:noon').border).toBe('drape');
  });

  it('ignores numbers and options it does not know', () => {
    const state = parseVisualTest('4,99,x,99');
    expect(VISUAL_SWITCHES.filter((def) => state[def.key]).map((def) => def.id)).toEqual([4]);
  });

  it('writes a state back that reads as the same state', () => {
    const samples = [allOn(), allOff(), parseVisualTest('1,3,5'), parseVisualTest('2,3:wash'), parseVisualTest('3:drape'),
      { ...allOn(), border: 'wash' as const }];
    for (const state of samples) expect(parseVisualTest(formatVisualTest(state))).toEqual(state);
    expect(formatVisualTest(allOn())).toBe('all');
    expect(formatVisualTest(allOff())).toBe('none');
  });

  it('names the switches that differ, in switch order', () => {
    const changed = changedSwitches(allOff(), parseVisualTest('6,2,4'));
    expect(changed.map((def) => def.key)).toEqual(['rivers', 'organicRivers', 'pins']);
  });

  it('numbers the thirteen switches 1 to 14, each once, with 7 left unused', () => {
    expect(VISUAL_SWITCHES.map((def) => def.id)).toEqual([1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14]);
    expect(new Set(VISUAL_SWITCHES.map((def) => def.key)).size).toBe(13);
  });

  // Number 7 was the cloud shadows, removed on 2026-11-16. An old address that names it must turn nothing on,
  // and no later switch may take the number.
  it('keeps the retired numbers out of use', () => {
    expect(RETIRED_SWITCH_IDS).toContain(7);
    for (const id of RETIRED_SWITCH_IDS) expect(VISUAL_SWITCHES.some((def) => def.id === id)).toBe(false);
    expect(VISUAL_SWITCHES.filter((def) => parseVisualTest('7')[def.key])).toEqual([]);
    expect(VISUAL_SWITCHES.filter((def) => parseVisualTest('6,7,8')[def.key]).map((def) => def.id)).toEqual([6, 8]);
  });

  // The user asked for the cloud shadows to go (2026-11-14). While the code stayed, every painted material still
  // carried their uniforms and a branch, and the calm sea still worked out two noise values it then multiplied by
  // zero. This pins that none of it comes back by accident.
  it('leaves nothing of the cloud shadows in the shaders or the settings', async () => {
    const FS_SPECIFIER = 'node:fs';
    const fs = (await import(/* @vite-ignore */ FS_SPECIFIER)) as { readFileSync(path: string, encoding: string): string };
    for (const path of ['src/render3d/visualTestLook.ts', 'src/render3d/paintedLook.js', 'src/terrainStudy/painterly.js', 'src/render3d/renderer3d.ts']) {
      expect(fs.readFileSync(path, 'utf8')).not.toMatch(/vtestCloud|installClouds|CLOUD_GLSL|visualOn\('clouds'\)/);
    }
    const settings = VIEW3D.visualTest as unknown as Record<string, unknown>;
    expect(settings['clouds']).toBeUndefined();
    expect(Object.keys(VIEW3D.visualTest.coast.open.sun).filter((key) => key.startsWith('cloud'))).toEqual([]);
  });
});

describe('the quieter pins (switch 6)', () => {
  const pins = VIEW3D.visualTest.pins;
  it('are full size near, the far scale far, and in between between', () => {
    expect(pinScaleFor(pins.nearPixels + 50)).toBe(1);
    expect(pinScaleFor(pins.farPixels - 10)).toBe(pins.farScale);
    const middle = pinScaleFor((pins.nearPixels + pins.farPixels) / 2);
    expect(middle).toBeGreaterThan(pins.farScale);
    expect(middle).toBeLessThan(1);
  });
});

/** A small flat map, not wrapping: rows of letters, `.` land, `c` coast, `o` ocean, `l` lake. */
function mapOf(rows: string[]): GameMap {
  const height = rows.length, width = rows[0]!.length;
  const terrain: Record<string, string> = { '.': 'grassland', c: 'coast', o: 'ocean', l: 'lake' };
  const tiles = rows.flatMap((line, row) => [...line].map((letter, col) => ({ col, row, terrain: terrain[letter]! })));
  return { width, height, tiles } as unknown as GameMap;
}

describe('the border outline (switch 3)', () => {
  const style: BorderStyle = { ...VIEW3D.visualTest.borders, holeMax: 2, fillNeighbours: 4, fillPasses: 2 };
  const map = mapOf(['.......', '.......', '.......', '.......', '.......']);
  const W = 7;
  const at = (col: number, row: number): number => row * W + col;

  it('finds a hole closed on every side by one seat', () => {
    const owner: (number | undefined)[] = map.tiles.map(() => undefined);
    for (let row = 1; row <= 3; row++) for (let col = 1; col <= 4; col++) owner[at(col, row)] = 0;
    owner[at(2, 2)] = undefined;
    const holes = territoryHoles(owner, map, style.holeMax);
    expect([...(holes.get(0) ?? [])]).toEqual([at(2, 2)]);
  });

  it('never calls a pocket next to another seat a hole', () => {
    const owner: (number | undefined)[] = map.tiles.map(() => undefined);
    for (let row = 1; row <= 3; row++) for (let col = 1; col <= 4; col++) owner[at(col, row)] = 0;
    owner[at(2, 2)] = undefined;
    owner[at(3, 2)] = 1;
    expect(territoryHoles(owner, map, style.holeMax).get(0)).toBeUndefined();
  });

  it('closes a hole and leaves the outside alone', () => {
    const owner: (number | undefined)[] = map.tiles.map(() => undefined);
    for (let row = 1; row <= 3; row++) for (let col = 1; col <= 4; col++) owner[at(col, row)] = 0;
    owner[at(2, 2)] = undefined;
    const region = territoryRegion(owner, map, style);
    expect(region[at(2, 2)]).toBe(0);
    expect(region[at(0, 0)]).toBeUndefined();
    expect(region[at(6, 4)]).toBeUndefined();
  });

  it('does not fill a hex between two seats', () => {
    const owner: (number | undefined)[] = map.tiles.map(() => undefined);
    for (const [col, row] of [[1, 1], [2, 1], [1, 2], [1, 3]] as const) owner[at(col, row)] = 0;
    for (const [col, row] of [[3, 1], [3, 2], [3, 3]] as const) owner[at(col, row)] = 1;
    const region = territoryRegion(owner, map, { ...style, holeMax: 0 });
    expect(region[at(2, 2)]).toBeUndefined();
  });
});

describe('the sea field (switch 1)', () => {
  it('evaluates shader derivatives and texture lookups outside the shore-distance branch', () => {
    const shader = SEA_GLSL.fragmentHead;
    const before = shader.indexOf('float soft = fwidth(shore)');
    const gate = shader.indexOf('if (shore <= shorePaintReach + 2.0 * soft)');
    expect(before).toBeGreaterThanOrEqual(0);
    expect(gate).toBeGreaterThan(before);
    const block = shader.slice(gate, shader.indexOf('// Ripples:', gate));
    expect(block).toContain('wet = smoothstep(sandEdge, sandEdge + .03, reach)');
    expect(block).not.toMatch(/\b(?:fwidth|dFdx|dFdy|texture\w*)\s*\(/);
  });
  // Land on the left, a column of coast, then ocean; a lake in the land.
  const map = mapOf(['..ccoo', '.lccoo', '..ccoo', '..ccoo']);
  const field = createSeaField(map as never, { shoreReach: 1.2, edgeReach: 1.5, wraps: false });
  const tile = (col: number, row: number) => map.tiles[row * map.width + col]! as never;
  const centre = (col: number, row: number): [number, number] => [Math.sqrt(3) * (col + (row % 2) * 0.5), row * 1.5];

  it('is negative inside a coast hex and positive inside an ocean hex', () => {
    const [cx, cz] = centre(3, 2), [ox, oz] = centre(4, 2);
    expect(field.sample(tile(3, 2), cx, cz)[1]).toBeLessThan(0);
    expect(field.sample(tile(4, 2), ox, oz)[1]).toBeGreaterThan(0);
  });

  it('measures the shore from the land edge and caps it', () => {
    const [x, z] = centre(2, 2);
    const near = field.sample(tile(2, 2), x - 0.7, z)[0];
    const far = field.sample(tile(5, 2), ...centre(5, 2))[0];
    expect(near).toBeGreaterThanOrEqual(0);
    expect(near).toBeLessThan(0.3);
    expect(far).toBe(1.2);
  });

  it('counts the hexes out from land, and marks a lake', () => {
    const coast = field.sample(tile(2, 2), ...centre(2, 2))[2];
    const ocean = field.sample(tile(5, 2), ...centre(5, 2))[2];
    expect(ocean).toBeGreaterThan(coast);
    expect(field.sample(tile(1, 1), ...centre(1, 1))[2]).toBe(LAKE);
  });

  it('keeps a river\'s old paint on the water under a land hex', () => {
    const river = mapOf(['....', '....', '....']);
    (river.tiles[1 * 4 + 1] as { riverEdges?: number }).riverEdges = 1;
    const fieldOnLand = createSeaField(river as never, { shoreReach: 1.2, edgeReach: 1.5, wraps: false });
    const [x, z] = centre(1, 1);
    expect(fieldOnLand.sample(river.tiles[1 * 4 + 1] as never, x + 0.8, z)[0]).toBe(RIVER);
  });
});

describe('the organic roads (switch 5)', () => {
  // A row of road on open grassland with a river edge under one link, and a
  // lone road hex.
  const map = createMap({ width: 8, height: 5, terrain: 'grassland' });
  for (const col of [2, 3, 4]) map.tiles[2 * 8 + col]!.road = 0;
  map.tiles[2 * 8 + 6]!.road = 0;
  map.tiles[2 * 8 + 3]!.riverEdges = 1; map.tiles[2 * 8 + 4]!.riverEdges = 1 << 3;
  const state = { map } as unknown as GameState;
  const prepared = prepareTerrainMap(map, { wrap: true }) as GameMap;
  const plan = planPaintedRoads(state, prepared, VIEW3D.visualTest.organicRoads);

  it('draws on every roaded hex and on no other', () => {
    expect([...plan.keys()].sort((a, b) => a - b)).toEqual([18, 19, 20, 22]);
  });

  it('keeps every mark of a hex inside that hex', () => {
    for (const [cell, marks] of plan) {
      const tile = prepared.tiles[cell]!, cx = Math.sqrt(3) * (tile.col + (tile.row % 2) * .5), cz = tile.row * 1.5;
      for (const mark of marks) for (const [x, z] of mark.polygon) expect(Math.hypot(x - cx, z - cz)).toBeLessThan(1.05);
    }
  });

  it('lays a plank bridge on both banks of a river it crosses, and none elsewhere', () => {
    // A raised road is free geometry too, so a bridge is told by its plank and rail colours.
    const timber = new Set([VIEW3D.visualTest.organicRoads.bridge, VIEW3D.visualTest.organicRoads.rail].map((hex) => hex.replace('#', '').toLowerCase()));
    const decks = (cell: number): number => (plan.get(cell) ?? []).filter((mark) => mark.deck !== undefined && timber.has(mark.color.getHexString())).length;
    expect(decks(19)).toBeGreaterThan(0);
    expect(decks(20)).toBeGreaterThan(0);
    expect(decks(18)).toBe(0);
  });
});

describe('the organic rivers (switch 4)', () => {
  it('keeps the full farm, including yard and parcel edges, off the curved banks of a junction', () => {
    const map = createMap({ width: 8, height: 6, terrain: 'grassland' });
    // East, southeast and southwest edges meeting at a fork.
    map.tiles[19]!.riverEdges = 3;
    map.tiles[20]!.riverEdges = (1 << 3) | (1 << 2);
    map.tiles[27]!.riverEdges = (1 << 4) | (1 << 5);
    const prepared = prepareTerrainMap(map, { wrap: true }) as GameMap;
    const rivers = createOrganicRivers(prepared, VIEW3D.visualTest.organicRivers);
    for (const cell of [19, 20, 27]) {
      const tile = prepared.tiles[cell]!;
      const bank = { ...tile, riverCarve: rivers.carve(tile) };
      const { fields, yard, boundary } = northStarFarmPlan(bank, VIEW3D.visualTest.works);
      expect(yard).toBeDefined();
      expect(fields.length).toBeGreaterThanOrEqual(3);
      let clearance = Infinity;
      const parcels = [...fields, yard];
      const painted = [...parcels.map((plot) => fieldOutline(plot, .124)), fieldOutline(boundary, .204)];
      for (const polygon of [...parcels, ...painted]) {
        expect(polygon.length).toBeGreaterThanOrEqual(3);
        for (let i = 0; i < polygon.length; i++) {
          const [x, z] = polygon[i], [u, v] = polygon[(i + 1) % polygon.length];
          for (let n = 0; n <= 16; n++) {
            const point = riverCarveAt(bank, x + (u - x) * n / 16, z + (v - z) * n / 16);
            clearance = Math.min(clearance, point.edge);
          }
        }
      }
      expect(clearance).toBeGreaterThan(bank.riverCarve.bank);
    }
  });

  it('paints a ribbon on both banks of a river edge, and nothing on a far hex', () => {
    // The ground is joined across an organic river; the board sets this style.
    setRiverStyle({ crest: 0, toe: 0, corner: .0008, organic: true, clearance: .2 });
    const map = createMap({ width: 8, height: 6, terrain: 'grassland' });
    map.tiles[2 * 8 + 3]!.riverEdges = 1; map.tiles[2 * 8 + 4]!.riverEdges = 1 << 3;
    const prepared = prepareTerrainMap(map, { wrap: true }) as GameMap;
    const rivers = createOrganicRivers(prepared, VIEW3D.visualTest.organicRivers);
    expect(rivers.polygonCount).toBeGreaterThan(0);
    const piecesOn = (col: number, row: number): BufferGeometry | null => {
      const tile = prepared.tiles[row * 8 + col]!;
      const [top] = terrainMesh(tile) as [BufferGeometry];
      return rivers.pieces(tile, top);
    };
    expect(piecesOn(3, 2)?.getAttribute('position').count ?? 0).toBeGreaterThan(0);
    expect(piecesOn(4, 2)?.getAttribute('position').count ?? 0).toBeGreaterThan(0);
    expect(piecesOn(0, 5)).toBeNull();
    setRiverStyle(null);
  });
});

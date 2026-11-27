/**
 * **The Caravans chart's land**, shape 4 of the shape study (the user,
 * 2026-11-26: "4 is great"), with the gouache planes and a lighter unknown.
 *
 * What is defended here, on a generated map with real coasts:
 *
 *   1. The shape is a pure function of the state: drawn twice, it is the same.
 *   2. The study's guarantees: every town the chart shows sits clear of the
 *      coast; every road and land-route point is on land; no town is under the
 *      unknown; an island with a town survives.
 *   3. The unknown is a lighter grey than the sea.
 *   4. The planes show each hex's owner as the seat last saw it.
 *   5. The chosen route has a wider dark casing under the red.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { tileIndex, tileNeighbors } from '../../src/sim/map';
import { type GameState, bumpRevision, newGame } from '../../src/sim/state';
import { isWaterTerrain } from '../../src/sim/terrainData';
import { EXPLORED, HIDDEN, VISIBLE } from '../../src/sim/visibility';
import { insideLoops, loopArea, valueNoise } from '../../src/ui/chartShape';
import {
  GOUACHE,
  OTHER_SHARE,
  OWN_SHARE,
  chartGround,
  chartPoint,
  chartSeam,
  chartTowns,
  landmarksOf,
  mixInk,
  ownershipAsSeen,
  planeColour,
  sealPath,
  seenColumnsOf,
  wayPoints,
  worldShape,
} from '../../src/ui/caravanChart';
import { chartScene, tradeContext } from '../../src/ui/tradeScreen';
import { MIN_INK_DISTANCE, inkDistance } from '../../src/art/seatInks';
import { uiSource } from './sourceHelpers';

/**
 * A generated duel map, explored by seat 0 west of a column, with three towns
 * of seat 0 on the coast, one of seat 1, a road along the shore, and one town
 * on a one-hex island made in open water.
 */
function world(): {
  state: GameState;
  island: { col: number; row: number };
  road: { col: number; row: number }[];
} {
  const state = newGame({
    seed: 7,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#25346b', isHuman: true },
      { name: 'B', color: '#3c8f86', isHuman: true },
    ],
    barbarians: false,
  });
  state.units = [];
  state.cities = [];
  state.wars = [];
  const { map } = state;
  // A coastal land tile: land with a water neighbour.
  const coastal = map.tiles.filter(
    (tile) => !isWaterTerrain(tile.terrain) && tile.terrain !== 'mountain' && tileNeighbors(map, tile).some((n) => isWaterTerrain(n.terrain)),
  );
  // An island: a water tile whose neighbours and their neighbours are all water.
  const open = map.tiles.find(
    (tile) =>
      isWaterTerrain(tile.terrain) &&
      tile.row > 2 &&
      tile.row < map.height - 3 &&
      tileNeighbors(map, tile).every((n) => isWaterTerrain(n.terrain) && tileNeighbors(map, n).every((m) => isWaterTerrain(m.terrain))),
  )!;
  open.terrain = 'grassland' as never;
  const picked: typeof coastal = [];
  for (const tile of coastal) {
    if (picked.every((other) => Math.abs(other.col - tile.col) + Math.abs(other.row - tile.row) > 6)) picked.push(tile);
    if (picked.length === 4) break;
  }
  foundCityAt(state, 0, picked[0]!);
  foundCityAt(state, 0, picked[1]!);
  foundCityAt(state, 0, picked[2]!);
  foundCityAt(state, 1, picked[3]!);
  foundCityAt(state, 0, open);
  // A road: land neighbours of the first town, walked along the shore.
  const road: { col: number; row: number }[] = [];
  let at = picked[0]!;
  for (let step = 0; step < 6; step += 1) {
    const next = tileNeighbors(map, at).find(
      (n) => !isWaterTerrain(n.terrain) && !road.some((r) => r.col === n.col && r.row === n.row) && !(n.col === picked[0]!.col && n.row === picked[0]!.row),
    );
    if (!next) break;
    next.road = 0;
    road.push({ col: next.col, row: next.row });
    at = next;
  }
  // Seat 0 has seen everything but a band of columns.
  const grid = state.visibility[0]!;
  for (const tile of map.tiles) {
    const index = tileIndex(map, tile.col, tile.row);
    grid[index] = tile.col % 23 > 18 ? HIDDEN : EXPLORED;
  }
  for (const city of state.cities) grid[tileIndex(map, city.col, city.row)] = VISIBLE;
  bumpRevision(state);
  return { state, island: { col: open.col, row: open.row }, road };
}

function shapeOf(state: GameState, routes: { col: number; row: number }[][] = []) {
  const ground = chartGround(state, 0);
  const towns = chartTowns(state, 0);
  const seam = chartSeam(state.map.width, seenColumnsOf(state.map, ground), towns.filter((t) => t.mine).map((t) => t.col));
  return { ...worldShape(state, 0, seam, ground, towns, routes), ground, towns, seam };
}

describe('the land’s shape (shape 4, the hand-drawn coast)', () => {
  it('is the same every time for one state: no randomness at draw time', () => {
    const { state } = world();
    const a = shapeOf(state);
    const b = shapeOf(state);
    expect(a.shape).toEqual(b.shape);
    expect(a.shape.land.length).toBeGreaterThan(0);
    // The wobble is the renderer's hash, never Math.random or the game's Rng.
    expect(valueNoise(3.3, 4.4, 9)).toBe(valueNoise(3.3, 4.4, 9));
    const source = uiSource('chartShape.ts');
    expect(source).not.toMatch(/Math\.random|state\.rng|\.rng\b/);
    expect(source).toContain("import { hashSigned } from '../render3d/hash';");
  });

  it('keeps every town clear of the coast, out of the unknown, and an island with a town', () => {
    const { state, island } = world();
    const { shape, towns, seam } = shapeOf(state);
    expect(towns.length).toBeGreaterThanOrEqual(5);
    for (const town of towns) {
      const at = chartPoint(state.map.width, seam, town.col, town.row);
      expect(insideLoops(shape.land, at.x, at.y), town.name).toBe(true);
      for (let k = 0; k < 8; k += 1) {
        const x = at.x + Math.cos((k * Math.PI) / 4) * 0.5;
        const y = at.y + Math.sin((k * Math.PI) / 4) * 0.5;
        expect(insideLoops(shape.land, x, y), `${town.name} clear of the coast`).toBe(true);
      }
      expect(insideLoops(shape.known, at.x, at.y), `${town.name} not under the unknown`).toBe(true);
    }
    // The one-hex island with a town is a loop of its own, and it holds the town.
    const at = chartPoint(state.map.width, seam, island.col, island.row);
    const own = shape.land.filter((loop) => insideLoops([loop], at.x, at.y));
    expect(own.length).toBeGreaterThan(0);
    expect(Math.min(...own.map(loopArea))).toBeLessThan(20);
  });

  it('keeps every road and land-route point on land', () => {
    const { state, road } = world();
    const ground = chartGround(state, 0);
    const towns = chartTowns(state, 0);
    const seam = chartSeam(state.map.width, seenColumnsOf(state.map, ground), towns.filter((t) => t.mine).map((t) => t.col));
    // A land route along the road and on to the second town.
    const second = towns.filter((town) => town.mine)[1]!;
    const routes = [[...road, { col: second.col, row: second.row }]];
    const { shape } = worldShape(state, 0, seam, ground, towns, routes);
    const ways = wayPoints(state, ground, seam, routes);
    expect(ways.length).toBeGreaterThan(road.length);
    for (const point of ways) expect(insideLoops(shape.land, point.x, point.y), `${point.x} ${point.y}`).toBe(true);
  });

  it('draws the edge of the unknown and each empire’s border with the same natural outline', () => {
    const { state } = world();
    const { shape } = shapeOf(state);
    expect(shape.known.length).toBeGreaterThan(0);
    expect(shape.owners.length).toBeGreaterThan(0);
    for (const entry of shape.owners) for (const loop of entry.loops) expect(loop.length).toBeGreaterThan(8);
    const chart = uiSource('chartShape.ts');
    expect(chart).toContain('known: tidy(contour(field(known, guardKnown), G), 1.5)');
    expect(chart).toContain('loops: tidy(contour(field(mask(');
  });

  it('works on a raster of four cells to a hex, and caches while the ground is unchanged', () => {
    const chart = uiSource('chartShape.ts');
    expect(chart).toContain('const R = input.cells ?? 4;');
    const caravans = uiSource('caravanChart.ts');
    expect(caravans).toContain('if (cached === null || cached.key !== key) {');
  });

  it('places landmarks only on solid land, never on a town or next to one, nor on a road', () => {
    const { state } = world();
    const { shape, ground, towns, seam } = shapeOf(state);
    const marks = landmarksOf(state, ground, seam, towns, shape.land);
    for (const mark of marks) {
      expect(insideLoops(shape.land, mark.x, mark.y)).toBe(true);
      for (const town of towns) {
        const at = chartPoint(state.map.width, seam, town.col, town.row);
        expect(Math.hypot(at.x - mark.x, at.y - mark.y)).toBeGreaterThan(0.6);
      }
    }
    expect(landmarksOf(state, ground, seam, towns, shape.land)).toEqual(marks);
  });
});

describe('the gouache palette and the unknown', () => {
  it('draws the unknown a lighter grey than the sea (the user: "lets make the unknown a lighter grey")', () => {
    const css = uiSource('tradeScreen.css');
    const token = (name: string): string => new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)![1]!;
    const light = (ink: string): number => {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(ink.slice(at, at + 2), 16));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const sea = token('--cc-sea');
    const unknown = token('--cc-unknown');
    expect(unknown).not.toBe(sea);
    expect(light(unknown)).toBeGreaterThan(light(sea) + 30);
    // A plain tone: the unknown carries no pattern and no picture of the ground.
    expect(css).toMatch(/\.cc-svg \.cc-fog \{[^}]*fill: var\(--cc-unknown\);/);
  });

  it('paints every empire’s land from its own banner colour, the player’s more strongly (the user: "should roughly correspond with your leader choice")', () => {
    expect(planeColour('#3c8f86', false)).toBe(mixInk(GOUACHE.cream, '#3c8f86', OTHER_SHARE));
    expect(OWN_SHARE).toBeGreaterThanOrEqual(0.5);
    expect(OWN_SHARE).toBeGreaterThan(OTHER_SHARE);
    expect(uiSource('caravanChart.ts')).not.toMatch(/salmon:/);
    const hue = (ink: string): number => {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(ink.slice(at, at + 2), 16) / 255) as [number, number, number];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const d = max - min;
      const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h / 6) * 360;
    };
    const lightness = (ink: string): number => {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(ink.slice(at, at + 2), 16) / 255) as [number, number, number];
      return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
    };
    // A red banner (Qin Shi Huang's cinnabar) comes out close to the study's salmon.
    expect(inkDistance(planeColour('#a83224', true, '#1c1a1a'), '#eba27c')).toBeLessThan(90);
    // A navy banner (Sejong) stays blue and light: apart from the dark sea and the grey unknown.
    const navy = planeColour('#25346b', true, '#f3f1ea');
    expect(Math.abs(hue(navy) - hue('#25346b'))).toBeLessThan(12);
    expect(lightness(navy)).toBeGreaterThan(0.6);
    expect(inkDistance(navy, '#6a6571')).toBeGreaterThan(120);
    expect(inkDistance(navy, '#26222e')).toBeGreaterThan(300);
    // A banner with no colour of its own (Harun al-Rashid's black) lends its second ink.
    expect(Math.abs(hue(planeColour('#1c1a1a', true, '#d4a934')) - hue('#d4a934'))).toBeLessThan(8);
    // Every leader's own plane stays clear of the unclaimed cream and of the grey unknown.
    const leaders: [string, string][] = [
      ['#6b2d7a', '#e3b93a'], ['#3a78b5', '#efe6d2'], ['#2c3e9e', '#d9a521'], ['#d81e2c', '#f5f1e6'],
      ['#a83224', '#1c1a1a'], ['#8b2635', '#e0b21a'], ['#c9a27a', '#1e6a45'], ['#1fb3a5', '#c98b2e'],
      ['#0f7c8c', '#dcae3a'], ['#e6c419', '#27306e'], ['#e8dcae', '#1c3f7a'], ['#7b5ea7', '#e0b548'],
      ['#1c1a1a', '#d4a934'], ['#5a1e4a', '#d9b23c'], ['#25346b', '#f3f1ea'], ['#b5651d', '#0d6b78'],
      ['#2e8b6e', '#f3ecd8'], ['#e0852a', '#234b9a'], ['#c8341b', '#4a7fc1'], ['#55a832', '#efe3c8'],
    ];
    for (const [ink, second] of leaders) {
      const own = planeColour(ink, true, second);
      expect(inkDistance(own, GOUACHE.cream), ink).toBeGreaterThanOrEqual(100);
      expect(inkDistance(own, '#6a6571'), ink).toBeGreaterThan(120);
      // The player's plane stays apart from any neighbour on the chart whose
      // banner the game holds apart: it darkens a step until it is.
      for (const [other] of leaders) {
        if (other === ink || inkDistance(ink, other) < MIN_INK_DISTANCE) continue;
        const theirs = planeColour(other, false);
        expect(inkDistance(planeColour(ink, true, second, [theirs]), theirs), `${ink} beside ${other}`).toBeGreaterThanOrEqual(29);
      }
    }
    expect(uiSource('tradeScreen.css')).toContain('--cc-cream: #f3deb0;');
  });

  it('shows each explored hex’s owner as it is now, in sight or not, and no owner on unexplored ground', () => {
    // The user's ruling of 2026-11-27 (`docs/flags.md` part F): "new cities and
    // city borders should appear there".
    const { state } = world();
    const theirs = state.cities.find((city) => city.ownerId === 1)!;
    const mine = state.cities.find((city) => city.ownerId === 0)!;
    const index = tileIndex(state.map, theirs.col, theirs.row);
    state.visibility[0]![index] = VISIBLE;
    expect(ownershipAsSeen(state, 0)[index]).toBe(1);
    // Out of sight now: still shown, with its owner today.
    state.visibility[0]![index] = EXPLORED;
    expect(ownershipAsSeen(state, 0)[index]).toBe(1);
    // Never explored: no owner.
    state.visibility[0]![index] = HIDDEN;
    expect(ownershipAsSeen(state, 0)[index]).toBe(-1);
    // The seat's own land always shows as its own.
    const own = tileIndex(state.map, mine.col, mine.row);
    state.visibility[0]![own] = EXPLORED;
    expect(ownershipAsSeen(state, 0)[own]).toBe(0);
  });

  it('rims a seal dark inside a cream halo, so it reads on its own empire’s plane', () => {
    const css = uiSource('tradeScreen.css');
    expect(css).toMatch(/\.cc-seal \{[^}]*stroke: rgba\(29, 26, 32, 0\.85\);/);
    expect(css).toMatch(/\.cc-seal-halo \{[^}]*stroke: #fbf1d6;/);
    expect(uiSource('caravanChart.ts')).toContain('<path class="cc-seal-halo" d="${outline}"/>');
  });

  it('draws a town as a wax seal: the same seal for the same town every time', () => {
    expect(sealPath(7.5, 12)).toBe(sealPath(7.5, 12));
    expect(sealPath(7.5, 12)).not.toBe(sealPath(7.5, 13));
    expect(sealPath(7.5, 12)).toMatch(/^M[\d.-]+ [\d.-]+(Q[\d. -]+)+Z$/);
  });
});

describe('the chosen route', () => {
  it('lies on a wider dark casing so it reads on salmon', () => {
    const { state } = world();
    const mine = state.cities.filter((city) => city.ownerId === 0);
    const ctx = tradeContext(state, 0);
    const row = ctx.rows.find((entry) => entry.from.id === mine[0]!.id && entry.available && entry.modes.includes('land'));
    if (row === undefined) return;
    const scene = chartScene(ctx, { origin: row.from.id, chosen: { from: row.from.id, to: row.to.id, mode: 'land' }, lit: null }, chartTowns(state, 0), []);
    const kinds = scene.lines.map((line) => line.kind);
    expect(kinds.indexOf('pick-case')).toBeGreaterThanOrEqual(0);
    expect(kinds.indexOf('pick-case')).toBeLessThan(kinds.indexOf('pick'));
    const css = uiSource('tradeScreen.css');
    const width = (selector: string): number =>
      Number(new RegExp(`${selector.replace(/\./g, '\\.')} \\{[^}]*stroke-width: ([\\d.]+);`).exec(css)![1]);
    expect(width('.cc-line.is-pick-case')).toBeGreaterThan(width('.cc-line.is-pick') + 3);
  });
});

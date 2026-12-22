import { Color, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { createRenderWorldCopies, createPreparedTerrainCopies } from '../support/renderFixtures';
import { createWorksFixture } from '../../src/flairGallery/worksFixture';
import { createTileSurfaceSampler } from '../../src/render3d/paintedTileSurface';
import { terraceFarmSurface } from '../../src/render3d/terraceFarmSurface';
import { VIEW3D } from '../../src/render3d/lookData';
import { type GroundPlan, type OrganicRoadStyle, PaintedGroundLayer, planPaintedRoads } from '../../src/render3d/paintedGround';
import { foundCityAt } from '../../src/sim/cities';
import { getTileAt, tileIndex, tileNeighbors } from '../../src/sim/map';
import type { GameState } from '../../src/sim/state';
const world = createRenderWorldCopies();
const terrain = createPreparedTerrainCopies();

/**
 * The road plan keeps each hex's marks and plans again only the hexes a change
 * can reach (`planRoadCells` in `paintedGround.ts`). These tests hold its
 * output equal to a plan made from nothing after each change, and check that a
 * hex the change cannot reach keeps the very marks it had.
 */

/** A plan from nothing: a prepared map of its own, which no cache has seen. */
function fullPlan(state: GameState, organic: OrganicRoadStyle | null): GroundPlan {
  return planPaintedRoads(state, terrain(state.map), organic);
}

/** The same cells, in the same order, with marks equal field by field. */
function expectSamePlan(kept: GroundPlan, full: GroundPlan): void {
  expect([...kept.keys()]).toEqual([...full.keys()]);
  for (const [cell, marks] of full) expect(kept.get(cell)).toEqual(marks);
}

/**
 * The cells a change at `cell` can reach: the hex itself and the hexes up to
 * `rings` away. A straight road reads its own links (one ring). An organic road
 * also reads the links of its linked neighbours (two rings).
 */
function reach(state: GameState, cell: number, rings: number): Set<number> {
  const near = new Set([cell]);
  for (let ring = 0; ring < rings; ring++) for (const at of [...near]) {
    for (const other of tileNeighbors(state.map, state.map.tiles[at]!)) near.add(tileIndex(state.map, other.col, other.row));
  }
  return near;
}

/** Every hex outside `near` that is in both plans holds the same marks object in both. */
function expectKeptOutside(before: GroundPlan, after: GroundPlan, near: Set<number>): void {
  let kept = 0;
  for (const [cell, marks] of after) {
    if (near.has(cell) || !before.has(cell)) continue;
    expect(marks).toBe(before.get(cell));
    kept++;
  }
  expect(kept).toBeGreaterThan(0);
}

it('lifts an existing road over the terraces and returns it to the hill when cleared', () => {
  const state = createWorksFixture(), cell = tileIndex(state.map, 7, 6);
  const tile = state.map.tiles[cell]!;
  for (const offset of [-1, 0, 1]) state.map.tiles[cell + offset]!.road = 0;
  delete tile.improvement;
  const prepared = terrain(state.map);
  const plan = () => planPaintedRoads(state, prepared, VIEW3D.visualTest.organicRoads).get(cell)!;
  const original = plan();
  tile.improvement = 'terraces';
  const raised = plan();
  expect(raised).not.toEqual(original);
  expect(plan()).toBe(raised);

  const [surface, skirt] = terraceFarmSurface(prepared.tiles[cell]!);
  const x = Math.sqrt(3) * tile.col, z = tile.row * 1.5;
  const height = createTileSurfaceSampler(surface, x, z);
  surface.dispose();
  skirt.dispose();
  const path = raised.filter(mark => mark.trail);
  expect(path.length).toBeGreaterThan(0);
  for (const { polygon, heights } of path) {
    const a = polygon[0]!, b = polygon[3]!;
    const dx = (a[0] + b[0]) / 2 - x, dz = (a[1] + b[1]) / 2 - z;
    const ground = height(dx, dz);
    if (ground !== undefined) expect(heights![0]!).toBeGreaterThan(ground);
  }
  delete tile.improvement;
  expect(plan()).toEqual(original);
});

describe.each([
  ['the straight roads', null],
  ['the organic roads', VIEW3D.visualTest.organicRoads],
] as const)('the road plan, %s', (_name, organic) => {
  it('matches a plan from nothing after a road is laid, a road is pillaged, a town is founded and an owner changes', () => {
    const state = world();
    const prepared = terrain(state.map);
    const cellAt = (col: number, row: number): number => tileIndex(state.map, col, row);
    const rings = organic ? 2 : 1;
    let plan = planPaintedRoads(state, prepared, organic);
    expectSamePlan(plan, fullPlan(state, organic));

    // A road laid beside the road on row 9.
    const laid = cellAt(12, 10);
    expect(state.map.tiles[laid]!.road).toBeUndefined();
    state.map.tiles[laid]!.road = 0;
    let next = planPaintedRoads(state, prepared, organic);
    expectSamePlan(next, fullPlan(state, organic));
    expect(next.has(laid)).toBe(true);
    expectKeptOutside(plan, next, reach(state, laid, rings));
    plan = next;

    // A road pillaged on the east bank of the river crossing on row 7: the west
    // bank loses its half of the bridge.
    const bank = cellAt(12, 7);
    expect(state.map.tiles[bank]!.road).toBeDefined();
    delete state.map.tiles[bank]!.road;
    next = planPaintedRoads(state, prepared, organic);
    expectSamePlan(next, fullPlan(state, organic));
    expect(next.has(bank)).toBe(false);
    expectKeptOutside(plan, next, reach(state, bank, rings));
    plan = next;

    // A town founded beside the lone road hex at (3, 10), and then a road laid
    // into it. The plan follows whatever roads the founding itself laid.
    const town = foundCityAt(state, 1, getTileAt(state.map, 3, 11)!);
    const founded = cellAt(town.col, town.row);
    next = planPaintedRoads(state, prepared, organic);
    expectSamePlan(next, fullPlan(state, organic));
    plan = next;
    state.map.tiles[founded]!.road = 1;
    next = planPaintedRoads(state, prepared, organic);
    expectSamePlan(next, fullPlan(state, organic));
    expect(next.has(founded)).toBe(true);
    expectKeptOutside(plan, next, reach(state, founded, rings));
    plan = next;

    // A road hex changes hands: the plan reads whether a hex is paved, not by whom.
    const owned = cellAt(9, 8);
    state.tileOwner[owned] = state.cities[1]!.id;
    state.map.tiles[owned]!.road = 1;
    next = planPaintedRoads(state, prepared, organic);
    expectSamePlan(next, fullPlan(state, organic));
    expect(next).toBe(plan);
  });

  it('plans every hex again for a new map, so one game never draws another game\'s roads', () => {
    const first = world();
    const prepared = terrain(first.map);
    const plan = planPaintedRoads(first, prepared, organic);
    // Another game on the same prepared board, with one road fewer.
    const second = world();
    delete second.map.tiles[tileIndex(second.map, 3, 10)]!.road;
    const other = planPaintedRoads(second, prepared, organic);
    expectSamePlan(other, fullPlan(second, organic));
    for (const [cell, marks] of other) expect(marks).not.toBe(plan.get(cell));
  });
});

describe('the hand-drawn road line', () => {
  const style = VIEW3D.visualTest.organicRoads;

  it('joins both edges of the raised road at the same height, including hills and world wrap', () => {
    const state = world(), { map } = state;
    for (const tile of map.tiles) delete tile.road;
    const pairs = [[8, 9, 9], [12, 13, 10], [map.width - 1, 0, 7]] as const;
    for (const [a, b, row] of pairs) for (const col of [a, b]) map.tiles[tileIndex(map, col, row)]!.road = 0;
    const plan = fullPlan(state, style);
    for (const [a, b, row] of pairs) {
      // Both dead ends begin at the crossing and run away from each other.
      const left = plan.get(tileIndex(map, a, row))![0]!, right = plan.get(tileIndex(map, b, row))![0]!;
      const wrap = b === 0 ? Math.sqrt(3) * map.width : 0;
      for (const [i, j] of [[0, 3], [3, 0]] as const) {
        expect(left.heights![i]).toBeCloseTo(right.heights![j]!, 7);
        expect(left.polygon[i]![0]).toBeCloseTo(right.polygon[j]![0] + wrap, 7);
        expect(left.polygon[i]![1]).toBeCloseTo(right.polygon[j]![1], 7);
      }
    }
  });

  it('seats each approach on the deck when the channel runs off the hex edge', () => {
    const state = world(), { map } = state;
    for (const tile of map.tiles) delete tile.road;
    const west = tileIndex(map, 11, 7), east = tileIndex(map, 12, 7);
    for (const cell of [west, east]) map.tiles[cell]!.road = 0;
    const prepared = terrain(map);
    const offset = .115, halfWidth = .092, bank = .07;
    for (const cell of [west, east]) {
      const x = (cell === west ? 1 : -1) * Math.sqrt(3) / 2 + offset;
      Object.assign(prepared.tiles[cell]!, { riverCarve: { bank, depth: .055,
        segments: Float32Array.from([x, -.5, halfWidth, 1, x, .5, halfWidth, 1]) } });
    }
    const plan = planPaintedRoads(state, prepared, style);
    const plank = new Color(style.bridge);
    const seam = 12 * Math.sqrt(3);
    const decks = [west, east].map(cell => {
      const marks = plan.get(cell)!;
      const deck = marks.find(m => m.color.equals(plank) && m.heights?.every(h => h === m.heights![0]))!;
      const road = marks[0]!;
      // Both ends land in the middle of the entrance, flush with the planks.
      for (const axis of [0, 1] as const) {
        const mid = (deck.polygon[0]![axis] + deck.polygon[3]![axis]) / 2;
        expect((road.polygon[0]![axis] + road.polygon[3]![axis]) / 2).toBeCloseTo(mid, 7);
      }
      expect(road.heights![0]).toBeCloseTo(deck.heights![0]!, 7);
      expect(deck.polygon[1]![0]).toBeCloseTo(seam, 7);
      return deck;
    });
    expect(decks[0]!.polygon[0]![0]).toBeLessThan(seam + offset - halfWidth - bank);
    expect(decks[1]!.polygon[0]![0]).toBeGreaterThan(seam + offset + halfWidth + bank);
    expect(decks[0]!.heights![0]).toBeCloseTo(decks[1]!.heights![0]!, 7);
  });

  it('keeps paint on the path and off the timber in the merged road batch', () => {
    const state = world(), { map } = state;
    for (const tile of map.tiles) delete tile.road;
    for (const col of [11, 12]) map.tiles[tileIndex(map, col, 7)]!.road = 0;
    const prepared = terrain(map), plan = planPaintedRoads(state, prepared, style);
    const layer = new PaintedGroundLayer('painted-roads', () => undefined);
    try {
      layer.build(state, prepared, plan);
      const geometry = (layer.group.children[0] as Mesh).geometry;
      const uv = geometry.getAttribute('trail'), color = geometry.getAttribute('color');
      expect(uv.count).toBe(geometry.getAttribute('position').count);
      const timber = new Color(style.bridge);
      let brushed = 0, deck = 0;
      for (let i = 0; i < uv.count; i++) {
        if (uv.getY(i) >= 0) {
          expect(Number.isFinite(uv.getX(i))).toBe(true);
          brushed++;
        }
        if (Math.abs(color.getX(i) - timber.r) < 1e-6 && Math.abs(color.getY(i) - timber.g) < 1e-6) {
          expect(uv.getY(i)).toBeLessThan(0);
          deck++;
        }
      }
      expect(brushed).toBeGreaterThan(0);
      expect(deck).toBeGreaterThan(0);
    } finally {
      layer.dispose();
    }
  });

  it('is the same line for the same roads, on two boards that share nothing', () => {
    const first = fullPlan(world(), style), second = fullPlan(world(), style);
    expect(first.size).toBeGreaterThan(0);
    expect(first).not.toBe(second);
    expectSamePlan(first, second);
  });

  it('moves with each of its knobs, and with nothing else', () => {
    const drawn = fullPlan(world(), style);
    for (const knob of ['flow', 'wobble', 'widthVary'] as const) {
      expect(style[knob]).toBeGreaterThan(0);
      const plain = fullPlan(world(), { ...style, [knob]: 0 });
      expect([...plain.keys()]).toEqual([...drawn.keys()]);
      expect([...plain].some(([cell, marks]) => JSON.stringify(marks) !== JSON.stringify(drawn.get(cell)))).toBe(true);
    }
  });

  it('narrows a dead end toward its tip', () => {
    const state = world();
    for (const tile of state.map.tiles) delete tile.road;
    // Two road hexes side by side: each is a dead end.
    state.map.tiles[tileIndex(state.map, 12, 10)]!.road = 0;
    state.map.tiles[tileIndex(state.map, 13, 10)]!.road = 0;
    const marks = fullPlan(state, { ...style, widthVary: 0, wobble: 0 }).get(tileIndex(state.map, 12, 10))!;
    // The road's top is the quads in the two paving tones; each quad's first and last corners are the two edges at one sample.
    const tones = new Set([new Color(style.core).getHexString(), new Color(style.core).multiplyScalar(style.slabShade).getHexString()]);
    const widths = marks.filter(mark => mark.polygon.length === 4 && mark.heights && tones.has(mark.color.getHexString()))
      .map(mark => Math.hypot(mark.polygon[0]![0] - mark.polygon[3]![0], mark.polygon[0]![1] - mark.polygon[3]![1]));
    expect(widths.length).toBeGreaterThan(4);
    expect(widths[0]!).toBeCloseTo(style.coreWidth, 3);
    expect(widths[widths.length - 1]!).toBeLessThan(style.coreWidth * .6);
  });
});

/**
 * **The chart of towns** on the Caravans screen (`src/ui/caravanChart.ts`).
 *
 * The pure half: where a hex is drawn, where the east to west wrap is cut, what
 * the seat is allowed to see, which names find a place, and how the view zooms.
 * The DOM half is the screen's, and its listeners are pinned in
 * `tradeScreen.test.ts`.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { tileIndex } from '../../src/sim/map';
import { bumpRevision } from '../../src/sim/state';
import { EXPLORED, HIDDEN, VISIBLE } from '../../src/sim/visibility';
import {
  GROUND_BLANK,
  GROUND_LAND,
  GROUND_WATER,
  HEX_ROW,
  calmGround,
  cellsPath,
  chartGround,
  chartPoint,
  chartSeam,
  chartTowns,
  contourLoops,
  fitView,
  linePath,
  loopsPath,
  placeLabels,
  roadPath,
  seenColumnsOf,
  smoothLoop,
  townIsCharted,
  zoomView,
} from '../../src/ui/caravanChart';
import { uiSource } from './sourceHelpers';
import { at, bareState } from '../sim/improvementHelpers';

describe('where a hex is drawn', () => {
  it('is its column from the seam, half a hex east on an odd row, rows at the hex spacing', () => {
    expect(chartPoint(80, 0, 0, 0)).toEqual({ x: 0.5, y: 0.5 });
    expect(chartPoint(80, 0, 3, 1)).toEqual({ x: 4, y: HEX_ROW + 0.5 });
    // A seam at column 70 puts column 70 at the west edge and column 2 east of 79.
    expect(chartPoint(80, 70, 70, 0).x).toBe(0.5);
    expect(chartPoint(80, 70, 79, 0).x).toBe(9.5);
    expect(chartPoint(80, 70, 2, 0).x).toBe(12.5);
  });
});

describe('the wrap seam', () => {
  it('cuts through the middle of the widest band of unexplored columns', () => {
    const seen = new Array<boolean>(20).fill(false);
    for (const col of [2, 3, 4, 5, 12, 13]) seen[col] = true;
    // Unseen runs: 6..11 (6 wide) and 14..1 round the seam (8 wide).
    expect(chartSeam(20, seen, [3])).toBe((14 + 4) % 20);
  });

  it('measures a band round the map’s own column 0 as one band', () => {
    const seen = new Array<boolean>(20).fill(true);
    for (const col of [18, 19, 0, 1, 2]) seen[col] = false;
    expect(chartSeam(20, seen, [])).toBe(0);
  });

  it('cuts between the seat’s own towns when every column is explored, never through them', () => {
    const seen = new Array<boolean>(80).fill(true);
    // An empire across the map's column 0: towns at 74, 78, 1 and 5.
    const own = [74, 78, 1, 5];
    const seam = chartSeam(80, seen, own);
    const xs = own.map((col) => chartPoint(80, seam, col, 0).x);
    // Drawn in one piece: the towns span 11 columns on the chart, not 70.
    expect(Math.max(...xs) - Math.min(...xs)).toBe(11);
  });

  it('keeps a line that crosses the seam from being drawn across the chart', () => {
    const state = bareState(20, 4);
    const map = state.map;
    const cells = [
      { col: 18, row: 1 },
      { col: 19, row: 1 },
      { col: 0, row: 1 },
      { col: 1, row: 1 },
    ];
    // Seam at 0: the step 19 → 0 jumps the width and is broken.
    const d = cellsPath(map, 0, cells);
    expect(d.match(/M/g)).toHaveLength(2);
    // Seam at 10: the four cells are neighbours on the chart, one line.
    expect(cellsPath(map, 10, cells).match(/M/g)).toHaveLength(1);
    // A spoke is one straight line, whatever lies between its ends.
    expect(linePath(map, 10, { cells: [cells[0]!, cells[3]!], kind: 'spoke' })).toMatch(/^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/);
  });
});

describe('what the seat has explored', () => {
  it('draws unexplored ground blank, and land and water only where the seat has looked', () => {
    const state = bareState(12, 6);
    at(state, 4, 2).terrain = 'coast' as never;
    const grid = state.visibility[0]!;
    grid.fill(HIDDEN);
    grid[tileIndex(state.map, 3, 2)] = EXPLORED;
    grid[tileIndex(state.map, 4, 2)] = VISIBLE;
    const ground = chartGround(state, 0);
    expect(ground[tileIndex(state.map, 3, 2)]).toBe(GROUND_LAND);
    expect(ground[tileIndex(state.map, 4, 2)]).toBe(GROUND_WATER);
    expect(ground[tileIndex(state.map, 5, 2)]).toBe(GROUND_BLANK);
    let known = 0;
    for (const kind of ground) if (kind !== GROUND_BLANK) known += 1;
    expect(known).toBe(2);
    const seen = seenColumnsOf(state.map, ground);
    expect(seen.map((value, col) => (value ? col : -1)).filter((col) => col >= 0)).toEqual([3, 4]);
    // Nothing is filled in for unexplored ground: the explored mask is the chart.
    const calm = calmGround(state.map, ground, new Set());
    let explored = 0;
    for (const value of calm.explored) explored += value;
    expect(explored).toBe(2);
  });

  it('draws a road only where the seat has looked', () => {
    const state = bareState(12, 6);
    state.visibility[0]!.fill(HIDDEN);
    for (const col of [3, 4, 5]) at(state, col, 2).road = 0;
    for (const col of [3, 4]) state.visibility[0]![tileIndex(state.map, col, 2)] = EXPLORED;
    const ground = chartGround(state, 0);
    // One pair of explored neighbours carries a road: one segment, not two.
    expect(roadPath(state, ground, 0, new Set()).match(/M/g)).toHaveLength(1);
  });

  it('draws every town of the seat’s, a foreign town in sight as it is, one out of sight as last seen, and none it never found', () => {
    const state = bareState(30, 8);
    state.wars = [];
    const mine = foundCityAt(state, 0, at(state, 3, 3));
    const seenNow = foundCityAt(state, 1, at(state, 10, 3));
    const remembered = foundCityAt(state, 1, at(state, 16, 3));
    const unknown = foundCityAt(state, 1, at(state, 24, 3));
    const grid = state.visibility[0]!;
    grid.fill(HIDDEN);
    grid[tileIndex(state.map, mine.col, mine.row)] = VISIBLE;
    grid[tileIndex(state.map, seenNow.col, seenNow.row)] = VISIBLE;
    grid[tileIndex(state.map, remembered.col, remembered.row)] = EXPLORED;
    // Explored, but the town was founded after the seat last looked.
    grid[tileIndex(state.map, unknown.col, unknown.row)] = EXPLORED;
    state.citySightings[0] = [
      { cityId: remembered.id, col: remembered.col, row: remembered.row, name: 'Old Name', ownerId: 1 },
    ];
    bumpRevision(state);
    const towns = chartTowns(state, 0);
    expect(towns.map((town) => town.id).sort()).toEqual([mine.id, seenNow.id, remembered.id].sort());
    expect(towns.find((town) => town.id === seenNow.id)!.inSight).toBe(true);
    const old = towns.find((town) => town.id === remembered.id)!;
    expect(old.inSight).toBe(false);
    expect(old.name).toBe('Old Name');
    expect(townIsCharted(state, 0, unknown)).toBe(false);
    expect(townIsCharted(state, 0, remembered)).toBe(true);
    expect(townIsCharted(state, 0, mine)).toBe(true);
  });
});

describe('the ground, drawn calmer (the user, 2026-11-26: "a little less detailed")', () => {
  it('traces a patch of hexes as one closed, rounded outline, and a lake inside it as a hole', () => {
    const width = 12;
    const height = 9;
    const block = new Set<number>();
    for (let row = 2; row <= 6; row += 1) for (let col = 3; col <= 8; col += 1) block.add(row * width + col);
    const one = contourLoops(width, height, 0, (index) => block.has(index));
    expect(one).toHaveLength(1);
    // The outline passes between hex centres, inside the patch's outer centres
    // and outside its inner ones: no scalloped hex edge.
    for (const point of one[0]!) {
      expect(point.x).toBeGreaterThan(chartPoint(width, 0, 2, 4).x);
      expect(point.x).toBeLessThan(chartPoint(width, 0, 9, 4).x + 0.5);
    }
    block.delete(4 * width + 5);
    const holed = contourLoops(width, height, 0, (index) => block.has(index));
    expect(holed).toHaveLength(2);
    // Rounding keeps a loop closed and only adds points.
    const round = smoothLoop(holed[0]!);
    expect(round.length).toBe(holed[0]!.length * 4);
    expect(loopsPath([round]).match(/Z/g)).toHaveLength(1);
  });

  it('draws nothing across the seam', () => {
    const width = 10;
    // Land in columns 9 and 0 only: with the seam at 0 they lie at the two
    // edges of the chart, so they are two loops, never one drawn across it.
    const inside = (index: number): boolean => index % width === 9 || index % width === 0;
    expect(contourLoops(width, 4, 0, inside)).toHaveLength(2);
    expect(contourLoops(width, 4, 5, inside)).toHaveLength(1);
  });

  it('leaves out a tiny island and a tiny lake, but never the island a town stands on', () => {
    const state = bareState(20, 10);
    for (const tile of state.map.tiles) tile.terrain = 'coast' as never;
    // A one-hex island at (4, 4), a two-hex island with a town at (12, 4) and (13, 4).
    at(state, 4, 4).terrain = 'grassland' as never;
    at(state, 12, 4).terrain = 'grassland' as never;
    at(state, 13, 4).terrain = 'grassland' as never;
    state.visibility[0]!.fill(EXPLORED);
    const ground = chartGround(state, 0);
    const keep = new Set([tileIndex(state.map, 12, 4)]);
    const calm = calmGround(state.map, ground, keep);
    expect(calm.land[tileIndex(state.map, 4, 4)]).toBe(0);
    expect(calm.land[tileIndex(state.map, 12, 4)]).toBe(1);
    expect(calm.land[tileIndex(state.map, 13, 4)]).toBe(1);
    // A one-hex lake in a field of land is drawn as land.
    for (const tile of state.map.tiles) tile.terrain = 'grassland' as never;
    at(state, 8, 5).terrain = 'coast' as never;
    const lake = calmGround(state.map, chartGround(state, 0), new Set());
    expect(lake.land[tileIndex(state.map, 8, 5)]).toBe(1);
    // The explored mask is never changed.
    expect([...lake.explored].every((value) => value === 1)).toBe(true);
  });
});

describe('the names', () => {
  const view = { width: 400, height: 300 };

  it('places the most important first and leaves out a name with no free place', () => {
    const placed = placeLabels(
      [
        { id: 1, text: 'A', x: 100, y: 100, width: 60, height: 16, priority: 10 },
        { id: 2, text: 'B', x: 102, y: 100, width: 60, height: 16, priority: 5 },
        { id: 3, text: 'C', x: 300, y: 200, width: 60, height: 16, priority: 1 },
      ],
      [],
      view,
    );
    const ids = placed.map((label) => label.id);
    expect(ids[0]).toBe(1);
    expect(ids).toContain(3);
    // The two names on one spot do not overlap.
    const boxes = placed.map((label) => [label.left, label.top, label.left + 60, label.top + 16] as const);
    for (let a = 0; a < boxes.length; a += 1) {
      for (let b = a + 1; b < boxes.length; b += 1) {
        const [l1, t1, r1, b1] = boxes[a]!;
        const [l2, t2, r2, b2] = boxes[b]!;
        expect(r1 < l2 || l1 > r2 || b1 < t2 || t1 > b2).toBe(true);
      }
    }
  });

  it('never lets two names overlap: in a crowd the least important are left out', () => {
    const crowd = [];
    for (let id = 0; id < 30; id += 1) {
      crowd.push({ id, text: 'Name', x: 200, y: 150, width: 70, height: 16, priority: 50 - id });
    }
    const placed = placeLabels(crowd, [{ x: 200, y: 150, radius: 8 }], view);
    expect(placed.length).toBeLessThan(30);
    expect(placed[0]!.id).toBe(0);
    for (let a = 0; a < placed.length; a += 1) {
      for (let b = a + 1; b < placed.length; b += 1) {
        const p = placed[a]!;
        const q = placed[b]!;
        expect(p.left + 70 < q.left || p.left > q.left + 70 || p.top + 16 < q.top || p.top > q.top + 16).toBe(true);
      }
      // And none covers the town mark.
      const p = placed[a]!;
      expect(p.left + 70 < 192 || p.left > 208 || p.top + 16 < 142 || p.top > 158).toBe(true);
    }
  });

  it('keeps a name off the town marks and inside the chart', () => {
    const placed = placeLabels(
      [{ id: 1, text: 'Edge', x: 4, y: 4, width: 50, height: 16, priority: 1 }],
      [{ x: 4, y: 20, radius: 8 }],
      view,
    );
    for (const label of placed) {
      expect(label.left).toBeGreaterThanOrEqual(2);
      expect(label.top).toBeGreaterThanOrEqual(2);
    }
  });

  it('names a town only when the screen names it, or while it is pointed at or focused', () => {
    const chart = uiSource('caravanChart.ts');
    const labels = chart.slice(chart.indexOf('function drawLabels('), chart.indexOf('// --- the pointer'));
    expect(labels).toContain('if (town.id === pointed) priority = 200;');
    expect(labels).toContain("else if (said?.named !== true) continue;");
    for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) {
      expect(chart).toContain(`mark.addEventListener('${event}',`);
    }
  });
});

describe('the zoom', () => {
  it('fits a box into the chart, centred, and never closer than the fit allows', () => {
    const fit = fitView({ x0: 10, y0: 10, x1: 30, y1: 20 }, { width: 456, height: 356 }, 30, 28);
    expect(fit.k).toBe(20);
    expect(fit.tx + 20 * fit.k).toBe(456 / 2);
    expect(fit.ty + 15 * fit.k).toBe(356 / 2);
    // A tiny explored patch is not blown up past the most a fit may use.
    expect(fitView({ x0: 0, y0: 0, x1: 2, y1: 2 }, { width: 800, height: 600 }, 30).k).toBe(30);
  });

  it('zooms about the pointer, inside its limits', () => {
    const view = { k: 10, tx: 0, ty: 0 };
    const at = { x: 100, y: 50 };
    const near = zoomView(view, 2, at, { min: 5, max: 64 });
    expect(near.k).toBe(20);
    // The point under the pointer stays under it.
    expect((at.x - near.tx) / near.k).toBeCloseTo((at.x - view.tx) / view.k);
    expect(zoomView(view, 100, at, { min: 5, max: 64 }).k).toBe(64);
    expect(zoomView(view, 0.01, at, { min: 5, max: 64 }).k).toBe(5);
  });

  it('takes + and - and 0 from the keyboard, the arrows while the chart has focus, the wheel, a drag and a pinch', () => {
    const chart = uiSource('caravanChart.ts');
    const keys = chart.slice(chart.indexOf('function handleKey('), chart.indexOf('const onZoomIn'));
    expect(keys).toContain("event.key === '+' || event.key === '='");
    expect(keys).toContain("event.key === '-' || event.key === '_'");
    expect(keys).toContain("event.key === '0'");
    expect(keys).toContain("event.key.startsWith('Arrow')");
    expect(chart).toContain("root.addEventListener('wheel', onWheel, { passive: false });");
    expect(chart).toContain("root.addEventListener('pointerdown', onPointerDown);");
    expect(chart).toContain('pinch = { distance:');
    // Every mark is a button with an accessible name, in reading order.
    expect(chart).toContain("mark.setAttribute('aria-label', say);");
    expect(chart).toContain('the Tab key walks the chart the way an eye does');
  });

  it('glides to a choice in at most 250 ms, and at once with reduced motion', () => {
    const chart = uiSource('caravanChart.ts');
    const ms = Number(/const FRAME_MS = (\d+);/.exec(chart)?.[1]);
    expect(ms).toBeGreaterThan(0);
    expect(ms).toBeLessThanOrEqual(250);
    const glide = chart.slice(chart.indexOf('function glideTo('), chart.indexOf('function frame('));
    expect(glide).toContain("matchMedia('(prefers-reduced-motion: reduce)')");
    expect(glide).toContain('if (!animate || still');
    // A move by the player stops a glide and stands until the next choice.
    const setView = chart.slice(chart.indexOf('function setView('), chart.indexOf('function viewOf('));
    expect(setView).toContain('stopMotion();');
    expect(setView).toContain('moved = true;');
    // The fit control and the 0 key go back to the default view.
    expect(chart).toContain('function fit(): void {\n    frame(home, true);');
  });

  it('folds the key behind one small control', () => {
    const chart = uiSource('caravanChart.ts');
    expect(chart).toContain("keyToggle.textContent = 'Key';");
    expect(chart).toContain('key.hidden = true;');
    expect(chart).toContain("keyToggle.setAttribute('aria-expanded', String(!key.hidden));");
  });

  it('draws nothing from the game’s randomness and changes no state', () => {
    const chart = uiSource('caravanChart.ts');
    expect(chart).not.toMatch(/state\.rng|Math\.random|applyCommand|dispatch\(/);
  });
});

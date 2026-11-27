/**
 * The count beside a yield glyph when a hex pays more than the stack holds
 * (`yieldFigure` and `addYieldGlyphs` in `lens3d.ts`, `NUMBER_CHIP_CELLS` in
 * `badges3d.ts`).
 *
 * The user, 2026-11-27 (`docs/flags.md`): "when the yields become double
 * digits, they should show in a single chip instead of one for each digit."
 * The claims:
 *
 *   1. A count from 5 to 9 is the numeral disc, a count from 10 to 99 is one
 *      chip, and a count from 100 is a wide chip with its other two digits
 *      printed over it, inside its paper.
 *   2. Every chip has its own atlas cell, the atlas still fits a texture of
 *      4096 pixels, and the chip quads come from those cells.
 *   3. The lens draws fewer quads than a disc for each digit did.
 *   4. On a hex with several yields the rows do not overlap and stay inside
 *      the hex, on the board and in the city screen's plaque.
 */

import { describe, expect, it } from 'vitest';
import { InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';

import {
  BARE_DIGIT_CELLS,
  NUMBER_CHIP_CELLS,
  TILE_ICON_CELLS,
  type TileIcons,
  WIDE_CHIP_CELLS,
  YIELD_KEYS,
  numberChipSpan,
  paperRadiusFraction,
  tileAtlasSize,
  tileIconIndex,
  tileIconRect,
} from '../../src/render3d/badges3d';
import { BoardGeometry } from '../../src/render3d/board3d';
import { BoardTileYields } from '../../src/render3d/boardTileYields';
import { RENDER_ORDER } from '../../src/render3d/instances';
import { cellCenter } from '../../src/render3d/layout';
import {
  type FigureMark,
  LensLayer,
  NO_LENS,
  YIELD_FIGURE_MAX,
  figureShape,
  plaqueAnchor,
  plaqueLayout,
  plaqueStyle,
  yieldDiscWidth,
  yieldFigure,
  yieldRowLayout,
  yieldRowWidth,
} from '../../src/render3d/lens3d';
import { VIEW3D } from '../../src/render3d/lookData';
import { MaterialLibrary } from '../../src/render3d/toon';
import { createMap } from '../../src/sim/map';
import type { GameState } from '../../src/sim/state';
import type { TileYield } from '../../src/sim/terrainData';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from '../sim/newGameHelpers';

const LENS = VIEW3D.lens;
const SIZE = LENS.numeralSize;
const STEP = SIZE * LENS.numeralChipStep;

const ids = (marks: readonly FigureMark[]): [string, number][] => marks.map((mark) => [mark.set, mark.id]);

describe('the figure beside a yield glyph', () => {
  it('prints 9 as the numeral disc', () => {
    const marks = yieldFigure(9);
    expect(ids(marks)).toEqual([['numeral', 9]]);
    expect(marks[0]!.width).toBeCloseTo(SIZE, 12);
    expect(numberChipSpan(1)).toBe(1);
  });

  it('prints 10 and 27 as one chip each, as wide as two digits', () => {
    for (const value of [10, 27]) {
      const marks = yieldFigure(value, 0.4);
      expect(ids(marks)).toEqual([['numberChip', value]]);
      expect(marks[0]!.x).toBeCloseTo(0.4, 12);
      // One more digit's advance than the disc, and no more.
      expect(marks[0]!.width).toBeCloseTo(SIZE + STEP, 12);
    }
  });

  it('prints 104 as a wide chip with its other two digits over it', () => {
    const marks = yieldFigure(104);
    expect(ids(marks)).toEqual([['wideChip', 1], ['bareDigit', 0], ['bareDigit', 4]]);
    const [paper, tens, units] = marks as [FigureMark, FigureMark, FigureMark];
    expect(paper.width).toBeCloseTo(SIZE + 2 * STEP, 12);
    // The second and third places, one digit's advance apart, and the leading
    // digit (printed on the paper) one advance to the left of the middle.
    expect(tens.x).toBeCloseTo(paper.x, 12);
    expect(units.x - tens.x).toBeCloseTo(STEP, 12);
    // A bare digit's quad stays inside the paper's quad.
    for (const digit of [tens, units]) {
      expect(digit.x - digit.width / 2).toBeGreaterThanOrEqual(paper.x - paper.width / 2 - 1e-12);
      expect(digit.x + digit.width / 2).toBeLessThanOrEqual(paper.x + paper.width / 2 + 1e-12);
    }
  });

  it('prints a count past the largest chip as the largest chip, never a mark the atlas lacks', () => {
    expect(ids(yieldFigure(YIELD_FIGURE_MAX))).toEqual([['wideChip', 9], ['bareDigit', 9], ['bareDigit', 9]]);
    expect(yieldFigure(5000)).toEqual(yieldFigure(YIELD_FIGURE_MAX));
  });

  it('keeps the glyph first and the pair centred on the hex', () => {
    for (const value of [9, 10, 27, 104]) {
      const row = yieldRowLayout(value);
      expect(row.glyphs).toHaveLength(1);
      const chip = row.figure[0]!;
      const start = row.glyphs[0]! - yieldDiscWidth() / 2;
      const end = chip.x + chip.width / 2;
      expect((start + end) / 2, String(value)).toBeCloseTo(0, 10);
      // The gap between the glyph and the chip is the numeral's gap.
      expect(chip.x - chip.width / 2 - (row.glyphs[0]! + yieldDiscWidth() / 2)).toBeCloseTo(LENS.numeralGap, 10);
    }
  });

  it('is narrower than a disc for each digit was', () => {
    for (const value of [10, 27, 104]) {
      const digits = String(value).length;
      const before = yieldDiscWidth() + LENS.numeralGap + digits * SIZE;
      expect(yieldRowWidth(yieldRowLayout(value)), String(value)).toBeLessThan(before);
    }
  });
});

describe('the chips in the tile atlas', () => {
  it('has a cell for every chip, and every quad reads its own cell', () => {
    expect(NUMBER_CHIP_CELLS).toEqual(Array.from({ length: 90 }, (_, i) => i + 10));
    expect(WIDE_CHIP_CELLS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(BARE_DIGIT_CELLS).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const geometry = new BoardGeometry();
    const sets = [
      ['numberChip', NUMBER_CHIP_CELLS],
      ['wideChip', WIDE_CHIP_CELLS],
      ['bareDigit', BARE_DIGIT_CELLS],
    ] as const;
    for (const [set, cells] of sets) {
      for (const id of cells) {
        expect(tileIconIndex({ set, id })).toBeGreaterThanOrEqual(0);
        // The quad's corners are the cell's rectangle (to float32), so a quad cannot print another cell.
        const rect = tileIconRect({ set, id });
        const uv = figureShape(geometry, { set, id, x: 0, width: SIZE }).getAttribute('uv');
        const us = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
        const vs = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
        expect(Math.min(...us)).toBeCloseTo(rect.u0, 6);
        expect(Math.max(...us)).toBeCloseTo(rect.u1, 6);
        expect(Math.min(...vs)).toBeCloseTo(rect.v0, 6);
        expect(Math.max(...vs)).toBeCloseTo(rect.v1, 6);
      }
    }
    geometry.dispose();
  });

  it('still fits a texture of 4096 pixels on each side', () => {
    const layout = tileAtlasSize();
    expect(layout.columns * layout.rows).toBeGreaterThanOrEqual(TILE_ICON_CELLS.length);
    expect(layout.width).toBeLessThanOrEqual(4096);
    expect(layout.height).toBeLessThanOrEqual(4096);
  });
});

// --- the lens -------------------------------------------------------------

function flatState(): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [{ name: 'A', color: '#a00', isHuman: true }],
  });
  state.map = createMap({ width: 10, height: 8, terrain: 'grassland' });
  resetVisibility(state);
  state.units = [];
  state.cities = [];
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  return state;
}

const fakeIcons = {
  material: new MeshBasicMaterial({ depthTest: false, depthWrite: false }),
  standingMaterial: new MeshBasicMaterial(),
} as unknown as TileIcons;

function yields(partial: Partial<TileYield>): TileYield {
  return { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0, ...partial };
}

/** The lens over one hex that pays these yields, built with a set price rather than the ground's. */
function lensOver(paid: TileYield): { meshes: InstancedMesh[]; geometry: BoardGeometry; dispose(): void } {
  const state = flatState();
  const geometry = new BoardGeometry();
  const materials = new MaterialLibrary(VIEW3D.look.rampSteps, VIEW3D.palette.ink!);
  const layer = new LensLayer(new BoardTileYields(() => ({ ...paid })));
  layer.build(state, { ...NO_LENS, yields: true, yieldCells: [{ col: 4, row: 4 }] }, geometry, materials, fakeIcons, new Quaternion(), null);
  const meshes = layer.group.children.filter((child): child is InstancedMesh => child instanceof InstancedMesh);
  return { meshes, geometry, dispose: () => { layer.dispose(); geometry.dispose(); materials.dispose(); } };
}

/** Vertices drawn, counted the way the GPU sees them: a quad's vertices times its instances, over the three wrap copies. */
function vertices(meshes: readonly InstancedMesh[]): number {
  return meshes.reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count * mesh.count, 0);
}

describe('the yields lens with counts of ten or more', () => {
  const QUAD = 4;
  const COPIES = 3;

  it('draws one quad for the glyph and one for the chip, for 10 and for 27', () => {
    for (const value of [10, 27]) {
      const { meshes, dispose } = lensOver(yields({ food: value }));
      // Two quads where a disc for each digit was three.
      expect(vertices(meshes), String(value)).toBe(2 * QUAD * COPIES);
      expect(meshes.map((mesh) => mesh.count)).toEqual([COPIES, COPIES]);
      dispose();
    }
  });

  it('draws 9 as the glyph and its disc, as it always has', () => {
    const { meshes, dispose } = lensOver(yields({ gold: 9 }));
    expect(vertices(meshes)).toBe(2 * QUAD * COPIES);
    dispose();
  });

  it('draws 104 in four quads, one fewer than before, with the digits over the paper', () => {
    const { meshes, dispose } = lensOver(yields({ production: 104 }));
    expect(vertices(meshes)).toBe(4 * QUAD * COPIES);
    // The paper is drawn at the figures' order and the bare digits after it.
    const orders = meshes.map((mesh) => mesh.renderOrder);
    expect(Math.max(...orders)).toBeGreaterThan(RENDER_ORDER.tileIcon);
    expect(Math.max(...orders)).toBeLessThan(RENDER_ORDER.tileIcon + 0.5);
    expect(orders.filter((order) => order === RENDER_ORDER.tileIcon)).toHaveLength(2);
    dispose();
  });

  it('draws fewer vertices for 12 food, 3 production and 11 gold than one disc for each digit', () => {
    const { meshes, dispose } = lensOver(yields({ food: 12, production: 3, gold: 11 }));
    // Food: glyph and chip. Production: a stack of three. Gold: glyph and chip.
    expect(vertices(meshes)).toBe((2 + 3 + 2) * QUAD * COPIES);
    // A disc for each digit drew three quads for each of the two counts.
    expect(vertices(meshes)).toBeLessThan((3 + 3 + 3) * QUAD * COPIES);
    dispose();
  });

  it('places the chip where the layout says', () => {
    const { meshes, geometry, dispose } = lensOver(yields({ food: 27 }));
    const centre = cellCenter(4, 4);
    const row = yieldRowLayout(27);
    const chip = meshes.find((mesh) => mesh.geometry === figureShape(geometry, row.figure[0]!))!;
    expect(chip.geometry).toBe(geometry.numberChips[27 - 10]);
    const matrix = new Matrix4();
    const at = new Vector3(), scale = new Vector3(), turn = new Quaternion();
    // The middle wrap copy is the one at the hex itself.
    chip.getMatrixAt(1, matrix);
    matrix.decompose(at, turn, scale);
    expect(at.x).toBeCloseTo(centre.x + row.figure[0]!.x, 5);
    expect(at.z).toBeCloseTo(centre.z, 5);
    expect(scale.x).toBeCloseTo(row.figure[0]!.width, 5);
    expect(scale.z).toBeCloseTo(SIZE, 5);
    dispose();
  });
});

// --- several yields on one hex ---------------------------------------------

interface Box { left: number; right: number; top: number; bottom: number; what: string }

/**
 * The inked extent of every mark of a laid-out hex, relative to the hex's
 * centre: a glyph's coloured disc, and a figure's paper (its quad less the
 * margin every disc in the atlas leaves). Coins of one stack overlap by design
 * and are boxed as one run.
 */
function boxes(laid: ReturnType<typeof plaqueLayout>, anchor: number): Box[] {
  const disc = yieldDiscWidth();
  const paperDepth = 2 * paperRadiusFraction() * SIZE;
  const margin = (0.5 - paperRadiusFraction()) * SIZE;
  const out: Box[] = [];
  laid.cells.forEach((cell, index) => {
    const z = anchor + cell.z;
    const coins = cell.row.glyphs.map((x) => cell.x + x);
    out.push({ left: Math.min(...coins) - disc / 2, right: Math.max(...coins) + disc / 2, top: z - disc / 2, bottom: z + disc / 2, what: `row ${index} glyphs` });
    const paper = cell.row.figure.find((mark) => mark.set !== 'bareDigit');
    if (paper) {
      const x = cell.x + paper.x;
      out.push({ left: x - paper.width / 2 + margin, right: x + paper.width / 2 - margin, top: z - paperDepth / 2, bottom: z + paperDepth / 2, what: `row ${index} chip` });
    }
  });
  return out;
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** Inside the pointy-top hex of the board's radius: `|x| ≤ √3/2·R` and `|z| ≤ R − |x|/√3`. */
function insideHex(x: number, z: number): boolean {
  const radius = VIEW3D.board.hexRadius;
  return Math.abs(x) <= (Math.sqrt(3) / 2) * radius + 1e-9 && Math.abs(z) <= radius - Math.abs(x) / Math.sqrt(3) + 1e-9;
}

function checkHex(amounts: number[], layout: Parameters<typeof plaqueLayout>[0], anchor: number): void {
  const laid = plaqueLayout(layout, amounts);
  const marks = boxes(laid, anchor);
  for (let i = 0; i < marks.length; i++) {
    for (let j = i + 1; j < marks.length; j++) {
      expect(overlaps(marks[i]!, marks[j]!), `${amounts} ${marks[i]!.what} and ${marks[j]!.what}`).toBe(false);
    }
    const box = marks[i]!;
    for (const [x, z] of [[box.left, box.top], [box.right, box.top], [box.left, box.bottom], [box.right, box.bottom]] as const) {
      expect(insideHex(x, z), `${amounts} ${box.what} corner (${x.toFixed(3)}, ${z.toFixed(3)})`).toBe(true);
    }
  }
}

describe('a hex with several yields', () => {
  it('lays 12 food, 3 production and 11 gold out as three rows that do not touch, inside the hex', () => {
    const laid = plaqueLayout('stack', [12, 3, 11]);
    // One row for each yield, top to bottom in the game's order, centred as a group.
    expect(laid.cells.map((cell) => cell.z)).toEqual([-LENS.rowSpacing, 0, LENS.rowSpacing].map((z) => expect.closeTo(z, 12)));
    expect(ids(laid.cells[0]!.row.figure)).toEqual([['numberChip', 12]]);
    expect(laid.cells[1]!.row.figure).toEqual([]);
    expect(ids(laid.cells[2]!.row.figure)).toEqual([['numberChip', 11]]);
    checkHex([12, 3, 11], 'stack', 0);
  });

  it('keeps every voice at three digits inside the hex, on the board and in the city plaque', () => {
    const all = YIELD_KEYS.map(() => 104);
    checkHex(all, 'stack', 0);
    checkHex([12, 3, 11], 'stack', 0);
    checkHex([27, 10, 9, 104], 'stack', 0);
    // The city screen's plaque, at its own place on the hex (the variant the data names).
    const style = plaqueStyle();
    for (const amounts of [[12, 3, 11], [27, 10, 9, 104]]) {
      const laid = plaqueLayout(style.layout, amounts);
      checkHex(amounts, style.layout, plaqueAnchor(style, laid.depth));
    }
  });
});

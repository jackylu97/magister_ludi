/**
 * The painted look's performance knobs — the register.
 *
 * CLAUDE.md: "code holds algorithms, never tuned constants". The shadow map
 * sizes, the LOD band and the whole of the contact pass used to be literals
 * sitting in `paintedLook.js`, `paintedBoard.js` and `terrainStudy/lighting.js`,
 * which meant a weak device could not be dialled down without an edit to the
 * renderer. They are rows of `data/view3d.json` now, and this is the test that
 * keeps the sheet and the source honest about each other: a row nothing reads
 * is a knob that does nothing, and a read of a row that is not there is
 * `undefined` reaching three.js as `NaN`.
 */

import { describe, expect, it } from 'vitest';

import viewJson from '../../data/view3d.json';
import { VIEW3D } from '../../src/render3d/lookData';

// A row is usually a plain number; `lod.distantCells` is a small table of them,
// one entry per prop family, and the register cares about the row names either way.
const SHEET = viewJson.painted as Record<string, Record<string, unknown>>;

/**
 * Every renderer source, as text — through Vite's raw glob rather than
 * `node:fs`, the way the other source-reading registers here do it, because the
 * project carries no node typings.
 */
const SOURCES = {
  ...import.meta.glob('../../src/render3d/**/*.{ts,js}', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('../../src/terrainStudy/**/*.{ts,js}', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('../../src/ui/**/*.ts', { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>;

function sources(): string[] {
  return Object.entries(SOURCES)
    .filter(([path]) => !path.endsWith('lookData.ts') && !path.endsWith('.d.ts'))
    .map(([, text]) => text);
}

function fileText(path: string): string {
  const found = Object.entries(SOURCES).find(([key]) => key.endsWith(path));
  expect(`${path}: ${found !== undefined}`).toBe(`${path}: true`);
  return found![1];
}

/** What the source actually reads, group by group — through an alias or straight. */
function readsInSource(): Map<string, Set<string>> {
  const reads = new Map<string, Set<string>>();
  const note = (group: string, leaf: string): void => {
    if (!reads.has(group)) reads.set(group, new Set());
    reads.get(group)!.add(leaf);
  };
  for (const text of sources()) {
    if (!text.includes('VIEW3D.painted')) continue;
    for (const match of text.matchAll(/VIEW3D\.painted\.(\w+)/g)) note(match[1]!, '');
    for (const match of text.matchAll(/VIEW3D\.painted\.(\w+)\.(\w+)/g)) note(match[1]!, match[2]!);
    // The common shape is a hoisted alias — `const knobs = VIEW3D.painted.contact`
    // — and every `knobs.thing` after it is a read of that group.
    for (const match of text.matchAll(/(?:const|let)\s*(\w+)\s*=\s*VIEW3D\.painted\.(\w+)/g)) {
      const [, alias, group] = match;
      for (const use of text.matchAll(new RegExp(`\\b${alias}\\.(\\w+)`, 'g'))) note(group!, use[1]!);
    }
  }
  return reads;
}

describe('the painted performance knobs', () => {
  const reads = readsInSource();

  it('parses the whole sheet into VIEW3D', () => {
    expect(VIEW3D.painted).toEqual(SHEET);
  });

  it('is read group for group, with nothing in the sheet unread', () => {
    expect([...reads.keys()].sort()).toEqual(Object.keys(SHEET).sort());
    for (const [group, rows] of Object.entries(SHEET)) {
      const used = [...(reads.get(group) ?? [])].filter(Boolean).sort();
      expect(`${group}: ${used.join(',')}`).toBe(`${group}: ${Object.keys(rows).sort().join(',')}`);
    }
  });

  it('ships exactly the figures the literals held', () => {
    // That batch moved the numbers out of the code; it changed none of them.
    // `lod.distantCells` arrived later and held no literal: it is the grid the
    // overview's stand-in sculpts are clustered on, one entry per prop family.
    // `fog` arrived with the shadowed treatment and carries the figures the
    // user dialled in on the four-way review — `docs/plans/painted-fog-study.md`
    // — including two that are palette *names* rather than inks.
    // `shadows.periodFit` arrived later still and held no literal either: it is
    // the canonical-period bake, and `periodMargin` is the world-unit slack the
    // wrapped lookup needs where one band meets the next. The static map's size
    // became a device tier after the WebGL audit of 2026-10-06 (finding 1):
    // `staticMapSize` is now the standard tier at 4096, down from the single
    // 8192 figure, with `staticMapTiers` and `lowMemoryGiB` beside it.
    // `canvas` arrived with the same audit (finding 8): `maxPixelRatio` is the
    // 1.5 cap the renderer used to hold as a literal, and `pixelBudget` is new,
    // the most drawing-buffer pixels the painted game asks for.
    // `build.workers` arrived with the third render speed pass and held no
    // literal: the most board workers that build the land at once.
    // `build.share` arrived with the fourth: one part works out the map's shape
    // and rivers and hands them to the others.
    // `canvas.restUnderCover` arrived with the fifth and held no literal: the
    // board's motion frames are not drawn while a screen hides the whole board.
    // `canvas.restUnderSheets` arrived with its second batch: the same under a
    // parchment sheet or the star chart, which dim the board.
    // `groundTexture` arrived on 2026-11-18 and held no literal: the ground
    // paint texture (stages 1 and 2 of its plan), on. Its band is the plain
    // land's zoom switch, as `lod` is the props'.
    expect(SHEET).toEqual({
      canvas: { maxPixelRatio: 1.5, reducedPixelRatio: 1.25, pixelBudget: 4500000, restUnderCover: true, restUnderSheets: true },
      build: { workers: 4, share: true, surfaceWarmQuietMs: 160, surfaceWarmBudgetMs: 4 },
      groundTexture: { enabled: true, texelsPerUnit: 32, budgetMiB: 256, nearPixels: 90, farPixels: 100, anisotropy: 4, bakeSquare: 1024, bakeSamples: 4, bakeStepMiB: 2, bakeAfterMs: 1000 },
      shadows: {
        staticMapSize: 4096, staticMapTiers: { low: 2048, high: 8192 }, lowMemoryGiB: 4,
        counterMapSize: 2048, counterCoverage: 0.1, periodFit: true, periodMargin: 3,
      },
      lod: {
        nearPixels: 25, farPixels: 29,
        normalTrees: { closeRadius: 6, normalRadius: 6.5, cells: { x: 5, y: 7, z: 5 } },
        distantCells: { groves: { x: 2, y: 3, z: 2 } },
      },
      contact: {
        resolution: 512, radius: 0.1, thickness: 0.25, distanceExponent: 2, samples: 12,
        denoiseRadius: 4, denoiseDepthPhi: 2, denoiseNormalPhi: 6,
        renderScale: 0.5, scaledDenoiseRadius: 2,
        blendIntensity: 0.32, paintedBlendIntensity: 0.12,
        fadeStartPixels: 1.5, fadeRangePixels: 1.5,
      },
      fog: {
        paper: 'cream', ink: 'inkBlue',
        sunFalloff: 0.5, revealMs: 300,
        shadowedSun: 0.35, shadowedCool: 0.22, shadowedShade: 0.88,
        chartCloud: 0.31, chartRule: 0.095, ruleWidth: 0.032,
        chartLift: 0.055, chartSea: 'teal', chartSeaMix: 0.35, chartSeaRegion: 2, chartSoak: 7,
      },
    });
  });

  it('leaves no literal behind in the code the knobs came out of', () => {
    const look = fileText('src/render3d/paintedLook.js');
    const board = fileText('src/render3d/paintedBoard.js');
    const lighting = fileText('src/terrainStudy/lighting.js');
    expect(look).not.toContain('8192');
    expect(look).not.toContain('2048');
    expect(board.split('\n').find((line: string) => line.includes('showingDistant = pixels <'))).toContain('lod.');
    expect(lighting).not.toContain('512, 512');
    expect(lighting).not.toContain('samples: 12');
  });
});

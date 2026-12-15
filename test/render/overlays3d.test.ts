import { describe, expect, it } from 'vitest';
import {
  InstancedMesh,
  type BufferGeometry,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';

import {
  MEDALLION_CELLS,
  MEDALLION_TURNS,
  type MedallionId,
  type TileIcons,
} from '../../src/render3d/badges3d';
import { BoardGeometry } from '../../src/render3d/board3d';
import {
  TerritoryLayer,
  borderBandMatrix,
  playerColor,
  playerSecondaryColor,
  borderCornerMatrix,
} from '../../src/render3d/cities3d';
import { RENDER_ORDER } from '../../src/render3d/instances';
import { cellCenter, directionDelta, tileScale, tileTopY } from '../../src/render3d/layout';
import { LensLayer } from '../../src/render3d/lens3d';
import { contrastRatio, VIEW3D } from '../../src/render3d/lookData';
import leaderData from '../../data/leaders.json';
import { OverlayLayer } from '../../src/render3d/overlays';
import { MaterialLibrary } from '../../src/render3d/toon';
import { foundCityAt } from '../../src/sim/cities';
import {
  createMap,
  getTileAt,
  tileIndex,
  type Tile,
} from '../../src/sim/map';
import { type GameState } from '../../src/sim/state';
import { DIRECTION_COUNT, computeFreshwater, neighborInDirection } from '../../src/sim/water';
import { resetVisibility } from '../../src/sim/visibility';
import type { LensView } from '../../src/ui/mapView';
import { newGame } from '../sim/newGameHelpers';

/**
 * How many copies of every instance the board keeps for the horizontal wrap: one
 * a world to the west, one where the tile is, one a world to the east. Named
 * because every instance count in this file is a multiple of it.
 */
const WRAP_COPIES = 3;

/**
 * How many strips a border edge is drawn with: the line, and the inner stitch
 * behind it where the sheet asks for one (batch H7, `docs/flags.md` (oooo)).
 *
 * Read off the data rather than written as two, because `territory.stitchWidth`
 * at zero is a real thing to ask for and this file's counts are the register
 * that the second strip costs exactly *one* more instance per edge — never one
 * per frame, and never a second sweep.
 */
const BORDER_STRIPS = VIEW3D.territory.stitchWidth > 0 ? 2 : 1;

/**
 * The fraction of the ideal hex a prism's top face actually covers: a `tileGap`
 * narrower so the grout shows, times the tile's own hashed size jitter. The band
 * arithmetic has to agree with both or a border lies in the gutter.
 */
function faceFraction(tile: Tile): number {
  return (1 - VIEW3D.board.tileGap) * tileScale(tile);
}

/**
 * A two-player state on a flat grassland rectangle, with fresh water recomputed
 * so `tile.freshwater` is real data rather than whatever `newGame` left.
 */
function flatState(width = 12, height = 8): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  // The board was replaced under this state; the fog grids were sized for the
  // old one. See `resetVisibility`.
  resetVisibility(state);
  state.units = [];
  state.cities = [];
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  computeFreshwater(state.map);
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

/** Every instanced mesh in a layer group, paired with its single material. */
function decals(group: { children: unknown[] }): { mesh: InstancedMesh; material: MeshBasicMaterial }[] {
  const out: { mesh: InstancedMesh; material: MeshBasicMaterial }[] = [];
  for (const child of group.children) {
    if (!(child instanceof InstancedMesh)) continue;
    const material = child.material as Material;
    if (Array.isArray(material)) continue;
    out.push({ mesh: child, material: material as MeshBasicMaterial });
  }
  return out;
}

/** The colours a layer painted, as hex, ignoring how many instances of each. */
function colorsOf(group: { children: unknown[] }): number[] {
  return decals(group).map((entry) => entry.material.color.getHex());
}

function lensView(overrides: Partial<LensView> = {}): LensView {
  return {
    mode: 'none',
    cells: null,
    resources: false,
    resourceCells: null,
    yields: false,
    yieldCells: null,
    playerId: 0,
    ...overrides,
  };
}

/**
 * A stand-in for the tile-icon atlas.
 *
 * The real one rasterises twenty-five SVGs into a canvas, which needs a DOM the
 * simulation tests do not have — and the lens layer only ever asks it for one
 * thing, the material every flat mark is drawn with. So the tests hand over a
 * material with the two properties that *are* the feature (no depth test, no
 * depth write) and assert the layer's arithmetic around it. Which mark is which
 * is then a question about geometry, not about colour: every glyph shares one
 * material and is told apart by its cell of the atlas.
 */
const fakeIcons = {
  material: new MeshBasicMaterial({ depthTest: false, depthWrite: false }),
  // The standing half of the same atlas: the resource markers, which are
  // depth-tested world objects. See `test/resources3d.test.ts` for what is
  // asserted about them; nothing in this file draws one.
  standingMaterial: new MeshBasicMaterial(),
  // The quieter half, for the turn medallions on a *committed* route: the real
  // one memoises a material per opacity, and identity is the whole of the
  // feature — buckets are keyed on it, so two voices must be two objects and
  // one voice must be one. The stub memoises the same way for the same reason.
  flatMaterialAt(opacity: number): Material {
    const key = Math.round(Math.max(0, Math.min(1, opacity)) * 1000) / 1000;
    if (key >= 1) return fakeIcons.material;
    const found = fakeFaded.get(key);
    if (found) return found;
    const made = new MeshBasicMaterial({ depthTest: false, depthWrite: false, opacity: key });
    fakeFaded.set(key, made);
    return made;
  },
} as unknown as TileIcons;

const fakeFaded = new Map<number, MeshBasicMaterial>();

/** The fixed camera's rotation, which every standing marker is turned by. */
const faceCamera = new Quaternion();

/** The geometries a layer drew, ignoring how many instances of each. */
function shapesOf(group: { children: unknown[] }): BufferGeometry[] {
  return decals(group).map((entry) => entry.mesh.geometry);
}

/**
 * The whole point of the `onTop` decal kind: it is the interface talking, and
 * nothing on the board — a pine tree, a mountain cone, a piece — may occlude it.
 * That is expressed as `depthTest: false` on a mesh drawn after everything else,
 * so these two properties *are* the feature.
 */
function expectDrawnOverTheBoard(
  group: { children: unknown[] },
  order: number = RENDER_ORDER.onTop,
): void {
  const drawn = decals(group);
  expect(drawn.length).toBeGreaterThan(0);
  for (const { mesh, material } of drawn) {
    expect(material.depthTest).toBe(false);
    expect(material.depthWrite).toBe(false);
    // The layer, named rather than written out: the flat tile icons and the
    // badges now sit one and two steps above the interface's own decals (see
    // `RENDER_ORDER`), and the numbers only stay consistent while every test
    // reads them off the one list.
    if (order === RENDER_ORDER.onTop && material.stencilWrite) {
      expect([RENDER_ORDER.plinth, RENDER_ORDER.hoverCorners]).toContain(mesh.renderOrder);
      expect(mesh.renderOrder).toBeLessThan(RENDER_ORDER.tileIcon);
      expect(material.stencilWriteMask).toBe(0);
    } else {
      expect(mesh.renderOrder).toBe(order);
    }
  }
}

describe('board overlays draw over the board', () => {
  const geometry = new BoardGeometry();
  const materials = new MaterialLibrary(VIEW3D.look.rampSteps, VIEW3D.palette.ink!);

  it('draws yield glyphs on a forested tile, above the trees standing on it', () => {
    const state = flatState();
    // The reported bug: the marks on a forest tile were behind its pine trees.
    at(state, 4, 4).feature = 'forest';

    const layer = new LensLayer();
    layer.build(
      state,
      lensView({ yields: true, yieldCells: [{ col: 4, row: 4 }] }),
      geometry,
      materials,
      fakeIcons,
      faceCamera,
    );

    // Grassland forest yields 1 food and 1 production: one sheaf and one hammer,
    // three wrap copies each.
    const shapes = shapesOf(layer.group);
    expect(shapes).toContain(geometry.yieldGlyphs.food);
    expect(shapes).toContain(geometry.yieldGlyphs.production);
    expect(shapes).not.toContain(geometry.yieldGlyphs.gold);
    for (const { mesh } of decals(layer.group)) expect(mesh.count).toBe(3);
    // A yield glyph is a readout printed on the face, one step above the washes
    // the interface prints there — `test/render/lens3d.test.ts` holds the rest
    // of that argument, including the pass the order lives in.
    expectDrawnOverTheBoard(layer.group, RENDER_ORDER.tileIcon);
    layer.dispose();
  });

  it('draws nothing at all until the icon atlas has arrived', () => {
    const state = flatState();
    const layer = new LensLayer();
    // The atlas rasterises in the background; a board asked for yields before it
    // lands shows the plain board rather than a field of blanks.
    layer.build(
      state,
      lensView({ yields: true, yieldCells: [{ col: 4, row: 4 }] }),
      geometry,
      materials,
      null,
      faceCamera,
    );
    expect(decals(layer.group)).toHaveLength(0);
    layer.dispose();
  });

  it('draws every interaction decal over the board too', () => {
    const state = flatState();
    const layer = new OverlayLayer();
    layer.build(
      state.map,
      {
        reachable: [{ col: 1, row: 1 }],
        attackable: [{ col: 7, row: 1 }],
        path: [{ col: 2, row: 1 }],
        committed: [{ col: 3, row: 1 }],
        hover: { col: 4, row: 1 },
        selection: { col: 5, row: 1 },
        worked: [],
        locked: [],
      },
      geometry,
      materials,
    );
    expectDrawnOverTheBoard(layer.group);
    // The worked hexes no longer draw an outline here: a city's hexes are the
    // lens layer's plaques now, and the outlines are deleted.
    const pinned = [{ col: 6, row: 1 }];
    layer.build(state.map, {
      reachable: [], attackable: [], path: [], committed: [], hover: null, selection: null,
      worked: pinned, locked: pinned,
    }, geometry, materials);
    expect(decals(layer.group)).toHaveLength(0);
    layer.dispose();
  });

  it('draws target rings on the affected cells and clears them when the action closes', () => {
    const state = flatState(), layer = new OverlayLayer();
    const base = { reachable: [], path: [], committed: [], hover: null, selection: null, worked: [], locked: [] };
    layer.build(state.map, { ...base, actionPreview: [{ col: 1, row: 2 }, { col: 4, row: 1 }] }, geometry, materials);
    const rings = decals(layer.group).filter(entry => entry.mesh.geometry === geometry.ring);
    expect(rings.reduce((count, ring) => count + ring.mesh.count, 0)).toBe(2 * WRAP_COPIES);
    // Each ring has a light fill under it, so a site does not read as a hover
    // ring or as part of the movement frontier (`OverlaySpec.actionPreviewColor`).
    const fills = decals(layer.group).filter(entry => entry.mesh.geometry === geometry.decal);
    expect(fills.reduce((count, fill) => count + fill.mesh.count, 0)).toBe(2 * WRAP_COPIES);
    layer.build(state.map, base, geometry, materials);
    expect(shapesOf(layer.group)).not.toContain(geometry.ring);
    layer.dispose();
  });

  it('turns the diamonds without moving or rebuilding the base and hides it with the unit', () => {
    const layer = new OverlayLayer();
    const { marks } = layer;
    const ring = marks.ring;
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' } as Parameters<typeof ring.onBeforeCompile>[0];
    ring.onBeforeCompile(shader, {} as Parameters<typeof ring.onBeforeCompile>[1]);
    const { turn, plinth } = shader.uniforms;
    const base = new Vector3(4, .3, 5);
    marks.place(base, .4, 0);
    const at = plinth.value.clone();
    expect(turn.value.x).toBeCloseTo(1);
    marks.place(base, .4, VIEW3D.units.plinthTurnSeconds / 4);
    expect(turn.value.y).toBeCloseTo(1);
    expect(plinth.value).toEqual(at);
    expect(marks.ring).toBe(ring);
    expect(ring.visible).toBe(true);
    marks.place(undefined, .4, 2);
    expect(ring.visible).toBe(false);
    layer.dispose();
  });

  it('keeps every leader’s field and makes the diamonds legible in both modes', () => {
    const layer = new OverlayLayer();
    const { marks } = layer;
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' } as Parameters<typeof marks.ring.onBeforeCompile>[0];
    marks.ring.onBeforeCompile(shader, {} as Parameters<typeof marks.ring.onBeforeCompile>[1]);
    for (const { name, colors } of Object.values(leaderData.leaders)) {
      const field = parseInt(colors.primary.slice(1), 16);
      const trim = parseInt(colors.secondary.slice(1), 16);
      for (const armed of [false, true]) {
        marks.select(field, armed, trim);
        const accent = shader.uniforms.accent.value.getHex();
        expect(marks.ring.color.getHex(), name).toBe(field);
        expect(contrastRatio(field, accent), name).toBeGreaterThanOrEqual(3);
        if (contrastRatio(field, trim) >= 3) expect(accent, name).toBe(trim);
      }
    }
    layer.dispose();
  });

  it('keeps the plinth in the seat colour and the ground corners in the accent', () => {
    // H7 gave a seat a colour worth naming, and the user found the selection
    // ring still wearing the data file's terracotta (2026-09-11, (qqqq)). The
    // ring says *whose piece is chosen*, so it takes the seat's primary where
    // the renderer hands one down — `lockedColor`'s arrangement exactly — and
    // the accent only where there is no seat. The hover ring is the cursor's
    // and belongs to nobody, so it keeps the accent either way.
    const state = flatState();
    const bare = {
      reachable: [],
      attackable: [],
      path: [],
      committed: [],
      hover: { col: 4, row: 1 },
      selection: { col: 5, row: 1 },
      worked: [],
      locked: [],
    };
    const seat = 0x8b2635;
    const withSeat = new OverlayLayer();
    withSeat.build(state.map, { ...bare, selectionColor: seat }, geometry, materials);
    const inks = colorsOf(withSeat.group);
    expect(inks).toContain(seat);
    expect(inks).toContain(VIEW3D.overlay.hoverColor);
    expect(inks).not.toContain(VIEW3D.overlay.selectionColor);
    withSeat.dispose();

    const noSeat = new OverlayLayer();
    noSeat.build(state.map, bare, geometry, materials);
    expect(colorsOf(noSeat.group)).toContain(VIEW3D.overlay.selectionColor);
    noSeat.dispose();
  });

  it('draws one frontier, keeps tile centers clear, and reuses it on hover', () => {
    const state = flatState(), layer = new OverlayLayer();
    const overlay = { reachable: [{col:2,row:2},{col:3,row:2}], path: [], committed: [],
      hover: null, selection: null, worked: [], locked: [] };
    layer.build(state.map, overlay, geometry, materials);
    const drawn = decals(layer.group);
    expect(drawn).toHaveLength(2);
    expect(shapesOf(layer.group)).not.toContain(geometry.decal);
    expect(drawn.every(({mesh}) => mesh.count === WRAP_COPIES)).toBe(true);
    expect(colorsOf(layer.group)).toContain(VIEW3D.overlay.rangeColor);
    expectDrawnOverTheBoard(layer.group);
    const frontier = drawn.map(({mesh}) => mesh.geometry);
    layer.build(state.map, {...overlay, hover:{col:3,row:2}}, geometry, materials);
    expect(shapesOf(layer.group)).toEqual(expect.arrayContaining(frontier));
    const corners = decals(layer.group).filter(({material}) => material === layer.marks.corners);
    expect(corners).toHaveLength(1);
    expect(corners[0]!.mesh.geometry).toBe(layer.marks.plane);
    expect(corners[0]!.mesh.count).toBe(WRAP_COPIES);
    expectDrawnOverTheBoard(layer.group);
    layer.build(state.map, {...overlay, reachable:[]}, geometry, materials);
    expect(decals(layer.group)).toHaveLength(0);
    layer.dispose();
  });

  it('keeps the last two movement outlines and releases both when the ground changes', () => {
    const map = createMap({ width: 12, height: 8, terrain: 'grassland' });
    const layer = new OverlayLayer();
    const disposed: BufferGeometry[] = [];
    function draw(col: number, row: number, cells = [{ col, row }], ground = map) {
      layer.build(ground, { reachable: cells, selection: { col, row }, hover: null,
        path: [], committed: [], worked: [], locked: [] }, geometry, materials);
      return shapesOf(layer.group).filter(shape => shape !== layer.marks.plane);
    }
    function track(strips: BufferGeometry[]) {
      expect(strips).toHaveLength(2);
      for (const strip of strips) strip.addEventListener('dispose', () => disposed.push(strip));
      return strips;
    }
    const cells = [{ col: 1, row: 2 }, { col: 2, row: 2 }];
    const first = track(draw(1, 2, cells));
    const second = track(draw(3, 2, cells));
    expect(second[0]).not.toBe(first[0]);
    expect(draw(3, 2, [])).toHaveLength(0);
    expect(draw(1, 2, cells.slice().reverse())[0]).toBe(first[0]);
    const third = track(draw(1, 2));
    expect(disposed).toEqual(second);
    expect(draw(1, 2, cells)[1]).toBe(first[1]);

    layer.invalidateSurface();
    const refreshed = track(draw(1, 2, cells));
    expect(refreshed[0]).not.toBe(first[0]);
    expect(disposed).toEqual([...second, ...first, ...third]);

    const other = createMap({ width: 12, height: 8, terrain: 'grassland' });
    const replacement = track(draw(1, 2, cells, other));
    expect(replacement[0]).not.toBe(refreshed[0]);
    layer.dispose();
    expect(disposed).toEqual([...second, ...first, ...third, ...refreshed, ...replacement]);
  });

  /**
   * **The turn medallions** (batch U1, `docs/flags.md` (bbb)): the mark on the
   * hex each turn of a march ends on, the number in the middle.
   *
   * The board is *told* which hexes those are and which number each wears —
   * `pathTurnMarks` (`sim/pathfind.ts`) is the reader, and `test/sim/
   * pathfind.test.ts` is where the arithmetic is pinned. What is asserted here
   * is the other half of that contract: the layer draws one mark per mark it
   * was handed, on that hex, out of that number's own atlas cell, and nowhere
   * else.
   */
  describe('the turn medallions', () => {
    /** The one call these tests vary, with everything else quiet. */
    function drawMarks(
      state: GameState,
      marks: { col: number; row: number; turn: number }[],
      committedMarks: { col: number; row: number; turn: number }[] = [],
    ): OverlayLayer {
      const layer = new OverlayLayer();
      layer.build(
        state.map,
        {
          reachable: [],
          path: marks.map((mark) => ({ col: mark.col, row: mark.row })),
          pathMarks: marks,
          committed: committedMarks.map((mark) => ({ col: mark.col, row: mark.row })),
          committedMarks,
          hover: null,
          selection: null,
          worked: [],
          locked: [],
        },
        geometry,
        materials,
        fakeIcons,
      );
      return layer;
    }

    /** The medallion instances a layer drew, by the cell each came out of. */
    function medallionsOf(layer: OverlayLayer): { id: MedallionId; count: number }[] {
      const found: { id: MedallionId; count: number }[] = [];
      for (const entry of decals(layer.group)) {
        const index = geometry.medallions.indexOf(entry.mesh.geometry);
        if (index < 0) continue;
        found.push({ id: MEDALLION_CELLS[index]!, count: entry.mesh.count });
      }
      return found;
    }

    it('marks each turn’s resting hex, and no other hex on the route', () => {
      const state = flatState();
      const layer = drawMarks(state, [
        { col: 3, row: 2, turn: 1 },
        { col: 5, row: 2, turn: 2 },
        { col: 6, row: 2, turn: 3 },
      ]);

      // Three marks, three cells, and one instance apiece per wrap copy: the
      // route's other hexes carry a dot and no number.
      const drawn = medallionsOf(layer);
      expect(drawn.map((entry) => entry.id).sort()).toEqual([1, 2, 3]);
      for (const entry of drawn) expect(entry.count).toBe(WRAP_COPIES);
      layer.dispose();
    });

    it('draws nothing at all when the route carries no schedule', () => {
      const state = flatState();
      const layer = new OverlayLayer();
      layer.build(
        state.map,
        {
          reachable: [],
          path: [{ col: 3, row: 2 }, { col: 4, row: 2 }],
          committed: [],
          hover: null,
          selection: null,
          worked: [],
          locked: [],
        },
        geometry,
        materials,
        fakeIcons,
      );
      expect(medallionsOf(layer)).toEqual([]);
      layer.dispose();
    });

    it('draws nothing until the atlas has rasterised', () => {
      // A medallion is a *printed* mark; there is no colour-only stand-in for a
      // number, so the layer says nothing rather than something wrong.
      const state = flatState();
      const layer = new OverlayLayer();
      layer.build(
        state.map,
        {
          reachable: [],
          path: [{ col: 3, row: 2 }],
          pathMarks: [{ col: 3, row: 2, turn: 1 }],
          committed: [],
          hover: null,
          selection: null,
          worked: [],
          locked: [],
        },
        geometry,
        materials,
        null,
      );
      expect(medallionsOf(layer)).toEqual([]);
      layer.dispose();
    });

    it('prints the committed route’s quieter than the hovered one’s', () => {
      const state = flatState();
      const layer = drawMarks(
        state,
        [{ col: 3, row: 2, turn: 1 }],
        [{ col: 8, row: 6, turn: 2 }],
      );
      const found = decals(layer.group).filter(
        (entry) => geometry.medallions.indexOf(entry.mesh.geometry) >= 0,
      );
      expect(found).toHaveLength(2);
      const opacities = found.map((entry) => entry.material.opacity).sort((a, b) => a - b);
      expect(opacities[0]).toBeLessThan(opacities[1]!);
      // And the data says the same thing, which is where the decision lives.
      expect(VIEW3D.overlay.medallionQuietOpacity).toBeLessThan(
        VIEW3D.overlay.medallionOpacity,
      );
      layer.dispose();
    });

    it('sends a march past the set’s ceiling to the overflow cell', () => {
      const state = flatState();
      const layer = drawMarks(state, [{ col: 4, row: 4, turn: MEDALLION_TURNS + 5 }]);
      expect(medallionsOf(layer).map((entry) => entry.id)).toEqual(['more']);
      layer.dispose();
    });

    it('sits over the route dots and under the piece’s own badge', () => {
      const state = flatState();
      const layer = drawMarks(state, [{ col: 3, row: 2, turn: 1 }]);
      const medallion = decals(layer.group).find(
        (entry) => geometry.medallions.indexOf(entry.mesh.geometry) >= 0,
      );
      expect(medallion).toBeDefined();
      expect(medallion!.mesh.renderOrder).toBe(RENDER_ORDER.tileIcon);
      expect(RENDER_ORDER.tileIcon).toBeGreaterThan(RENDER_ORDER.onTop);
      expect(RENDER_ORDER.tileIcon).toBeLessThan(RENDER_ORDER.badge);
      layer.dispose();
    });

    /**
     * CLAUDE.md's standing rule for this project's art: *a new visual asset
     * joins the flair gallery in the same pass that ships it*. The medallion is
     * the hardest mark in the game to look at in place — it is only on screen
     * while a route is — so a stall is not a courtesy here, it is the only
     * place the thing can be judged. Read from the source, because a stall that
     * quietly stopped being built would go unnoticed exactly as long as nobody
     * opened the page.
     */
    it('has a stall in the flair cabinet, with a size knob', () => {
      const gallery = import.meta.glob('../../src/flairGallery/*.ts', {
        query: '?raw',
        import: 'default',
        eager: true,
      }) as Record<string, string>;
      const stall = Object.entries(gallery).find(([path]) => path.endsWith('/route.ts'))?.[1];
      expect(stall).toBeDefined();
      // The stall reads the atlas rather than drawing a picture of a medallion,
      // which is the cabinet's own bargain ("Nothing is reproduced").
      expect(stall).toContain("tileIconIndex({ set: 'medallion'");
      expect(stall).toContain('medallionIdFor');
      // And a slider on the one number a look-dev page is for.
      expect(stall).toContain('OVERLAY.medallionScale');
      expect(stall).toContain('slider(');
      const main = Object.entries(gallery).find(([path]) => path.endsWith('/main.ts'))?.[1];
      expect(main).toContain('drawRouteMedallions');
    });

    it('is sized to sit on the hex without covering the piece standing on it', () => {
      // A fraction of the hex, and under the ring that marks the hex itself —
      // the mark says "you will be here on turn three", and a mark that hid the
      // piece would be answering a question nobody asked.
      expect(VIEW3D.overlay.medallionScale).toBeGreaterThan(0);
      expect(VIEW3D.overlay.medallionScale).toBeLessThan(VIEW3D.overlay.ringOuter);
    });
  });

  it('keeps attackable tiles distinct inside the movement frontier', () => {
    const state = flatState();
    const layer = new OverlayLayer();
    // A tile that is *both* walkable and defended: the two sets overlap all the
    // time, and the fight has to be the thing that reads.
    layer.build(
      state.map,
      {
        reachable: [{ col: 2, row: 2 }],
        attackable: [{ col: 2, row: 2 }],
        path: [],
        committed: [],
        hover: null,
        selection: null,
        worked: [],
        locked: [],
      },
      geometry,
      materials,
    );

    const colors = colorsOf(layer.group);
    expect(colors).toContain(VIEW3D.overlay.attackColor);
    expect(colors).toContain(VIEW3D.overlay.rangeColor);
    expectDrawnOverTheBoard(layer.group);
    layer.dispose();
  });

  it('draws no attack tint when nothing is attackable', () => {
    const state = flatState();
    const layer = new OverlayLayer();
    layer.build(
      state.map,
      {
        reachable: [{ col: 2, row: 2 }],
        path: [],
        committed: [],
        hover: null,
        selection: null,
        worked: [],
        locked: [],
      },
      geometry,
      materials,
    );
    // The field is optional, so a caller with nothing to say about combat says
    // nothing and gets nothing.
    expect(colorsOf(layer.group)).not.toContain(VIEW3D.overlay.attackColor);
    layer.dispose();
  });

  /**
   * The settler lens's hover preview lives in *this* layer and not in the lens,
   * because it changes on every mouse move and the lens is a few thousand
   * instances rebuilt only when the lens itself changes. So what is pinned here
   * is that the overlay draws it at all, in an ink of its own, and that a caller
   * with nothing to preview draws nothing — the arithmetic of *which* cells is
   * the UI's (`siteRadiusCells` in `controls.ts`), asked of `mapRange`.
   */
  it('previews a prospective city’s work radius in an ink of its own', () => {
    const state = flatState();
    const layer = new OverlayLayer();
    const radius = [
      { col: 4, row: 4 },
      { col: 5, row: 4 },
      { col: 4, row: 5 },
    ];
    layer.build(
      state.map,
      {
        reachable: [],
        path: [],
        committed: [],
        hover: { col: 4, row: 4 },
        selection: null,
        worked: [],
        locked: [],
        siteRadius: radius,
      },
      geometry,
      materials,
    );

    const colors = colorsOf(layer.group);
    expect(colors).toContain(VIEW3D.overlay.siteRadiusColor);
    // Distinct from every other mark this layer draws, or the preview would read
    // as reachable ground or as a selection.
    expect(VIEW3D.overlay.siteRadiusColor).not.toBe(VIEW3D.overlay.selectionColor);
    expect(VIEW3D.overlay.siteRadiusColor).not.toBe(VIEW3D.overlay.hoverColor);
    // One chip per cell, times the wrap copies, and inset from the hex so a
    // preview under the reachable wash still reads as chips.
    const chips = decals(layer.group).filter(
      ({ material }) => material.color.getHex() === VIEW3D.overlay.siteRadiusColor,
    );
    expect(chips).toHaveLength(1);
    expect(chips[0]!.mesh.count).toBe(radius.length * WRAP_COPIES);
    expect(VIEW3D.overlay.siteRadiusScale).toBeLessThan(1);
    expectDrawnOverTheBoard(layer.group);
    layer.dispose();
  });

  it('draws no radius preview when the settler lens is down', () => {
    const state = flatState();
    const layer = new OverlayLayer();
    layer.build(
      state.map,
      {
        reachable: [{ col: 2, row: 2 }],
        path: [],
        committed: [],
        hover: null,
        selection: null,
        worked: [],
        locked: [],
      },
      geometry,
      materials,
    );
    // Optional like `attackable`: the UI hands over an empty list — or nothing
    // at all — whenever the lens is not up, and no chip is drawn.
    expect(colorsOf(layer.group)).not.toContain(VIEW3D.overlay.siteRadiusColor);
    layer.dispose();
  });

  /**
   * Every band instance a territory layer drew, across every wrap copy.
   *
   * The bands are the *only* thing sharing `geometry.borderBand`, so counting
   * that geometry's buckets counts borders and nothing else — the tint is a
   * hexagon and a worked-tile ring is a ring.
   */
  function bandCount(group: { children: unknown[] }, geo: BoardGeometry): number {
    let total = 0;
    for (const { mesh } of decals(group)) {
      if (mesh.geometry === geo.borderBand) total += mesh.count;
    }
    return total;
  }

  /** Every band's world position, wrap copies collapsed to the middle one. */
  function bandCentres(group: { children: unknown[] }, geo: BoardGeometry): Vector3[] {
    const out: Vector3[] = [];
    const matrix = new Matrix4();
    for (const { mesh } of decals(group)) {
      if (mesh.geometry !== geo.borderBand) continue;
      // Three copies of every band, at −period, 0 and +period; the middle one is
      // the tile where it actually stands. See `InstanceCollector.copyOffsets`.
      for (let i = 1; i < mesh.count; i += WRAP_COPIES) {
        mesh.getMatrixAt(i, matrix);
        out.push(new Vector3().setFromMatrixPosition(matrix));
      }
    }
    return out;
  }

  /** How many edges of this player's territory face somebody else's ground. */
  function ownershipEdges(state: GameState, playerId: number): number {
    const owner = new Map<number, number>();
    for (const city of state.cities) owner.set(city.id, city.ownerId);
    let edges = 0;
    for (let index = 0; index < state.tileOwner.length; index++) {
      const cityId = state.tileOwner[index];
      if (cityId === null || cityId === undefined) continue;
      if (owner.get(cityId) !== playerId) continue;
      const tile = state.map.tiles[index]!;
      for (let d = 0; d < DIRECTION_COUNT; d++) {
        const neighbour = neighborInDirection(state.map, tile, d);
        const other = neighbour
          ? state.tileOwner[tileIndex(state.map, neighbour.col, neighbour.row)]
          : null;
        const otherPlayer = other === null || other === undefined ? undefined : owner.get(other);
        if (otherPlayer !== playerId) edges += 1;
      }
    }
    return edges;
  }

  it('draws a band on exactly the edges where ownership changes, and none inside', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state, 5, 4));

    const layer = new TerritoryLayer();
    layer.build(state, geometry, materials);

    // The interior is silent: a claim of N tiles has far fewer boundary edges
    // than 6N, and the difference is every edge between two of this player's own
    // hexes — the ones that used to be painted and are now nothing at all.
    const edges = ownershipEdges(state, 0);
    expect(edges).toBeGreaterThan(0);
    expect(edges).toBeLessThan(6 * state.tileOwner.filter((id) => id !== null).length);
    expect(bandCount(layer.group, geometry)).toBe(edges * WRAP_COPIES * BORDER_STRIPS);
    layer.dispose();
  });

  it('has both sides draw their own half of a contested edge', () => {
    const state = flatState();
    // Two capitals three hexes apart: their first rings do not overlap, but the
    // tiles between them will be claimed by one or the other.
    foundCityAt(state, 0, at(state, 4, 4));
    foundCityAt(state, 1, at(state, 6, 4));

    // A tile of A's, with a tile of B's next door: the frontier, by hand, so the
    // test does not depend on how far a new city's first claim reaches.
    const mine = at(state, 5, 4);
    const theirs = at(state, 6, 4);
    state.tileOwner[tileIndex(state.map, mine.col, mine.row)] = state.cities[0]!.id;
    state.tileOwner[tileIndex(state.map, theirs.col, theirs.row)] = state.cities[1]!.id;

    const layer = new TerritoryLayer();
    layer.build(state, geometry, materials);

    // Two seats' **primaries** on the board, and both of them drew bands — plus
    // the one trim they share, since neither seat names a second ink of its own
    // and both fall back through `seatInks` to the board's (batch H7). A third
    // bucket rather than a third sweep: the stitch is collected in the same walk
    // and keys on its own colour, exactly as the line does.
    const inks = new Set(
      decals(layer.group)
        .filter(({ mesh }) => mesh.geometry === geometry.borderBand)
        .map(({ material }) => material.color.getHex()),
    );
    expect(inks.has(playerColor(state, 0))).toBe(true);
    expect(inks.has(playerColor(state, 1))).toBe(true);
    expect(inks.has(playerSecondaryColor(state, 0))).toBe(true);
    expect(inks.size).toBe(BORDER_STRIPS === 1 ? 2 : 3);

    // The shared edge is drawn twice, once from each side, and the two bands sit
    // on opposite sides of the edge itself — each inside its own hex, meeting in
    // the middle. Anything else is one nation's paint on another's ground.
    const edge = 0;
    const ours = new Vector3().setFromMatrixPosition(borderBandMatrix(mine, edge));
    const centre = cellCenter(mine.col, mine.row);
    const seam = {
      x: centre.x + directionDelta(edge).x / 2,
      z: centre.z + directionDelta(edge).z / 2,
    };
    expect(Math.hypot(ours.x - centre.x, ours.z - centre.z)).toBeLessThan(
      Math.hypot(seam.x - centre.x, seam.z - centre.z),
    );
    // And it really is drawn there: the layer's own band centres include ours.
    const drawn = bandCentres(layer.group, geometry);
    expect(
      drawn.some((at) => Math.hypot(at.x - ours.x, at.z - ours.z) < 1e-6),
    ).toBe(true);
    layer.dispose();
  });

  it('lays every band flat on its own tile, inside the prism it belongs to', () => {
    const state = flatState();
    const tile = at(state, 5, 4);
    const centre = cellCenter(tile.col, tile.row);
    const apothem =
      (Math.hypot(directionDelta(0).x, directionDelta(0).z) / 2) * faceFraction(tile);

    for (let d = 0; d < DIRECTION_COUNT; d++) {
      const at3 = new Vector3().setFromMatrixPosition(borderBandMatrix(tile, d));
      // On the tile's own face, lifted by the shared overlay lift — the same
      // height the tint sits at, so a border cannot float over its own ground.
      expect(at3.y).toBeCloseTo(tileTopY(tile) + VIEW3D.overlay.lift, 10);
      // Inside the hex: pulled back from the seam by half the band's width, so
      // the neighbour's own half has room on the far side.
      const reach = Math.hypot(at3.x - centre.x, at3.z - centre.z);
      expect(reach).toBeCloseTo(
        apothem - (VIEW3D.board.hexRadius * VIEW3D.territory.borderWidth) / 2,
        10,
      );
    }
  });

  /** How many mitre pieces a layer put down, wrap copies included. */
  function cornerCount(group: { children: unknown[] }, geo: BoardGeometry): number {
    let total = 0;
    for (const { mesh } of decals(group)) {
      if (mesh.geometry === geo.borderCorner) total += mesh.count;
    }
    return total;
  }

  /**
   * A territory of exactly the named tiles, claimed for player 0.
   *
   * By hand rather than by founding cities: these tests are about the *shape* of
   * an outline — a lone hex, a domino — and a city's first ring is whatever the
   * rules say it is.
   */
  function claim(state: GameState, cells: readonly Tile[]): void {
    foundCityAt(state, 0, at(state, 9, 6));
    state.tileOwner.fill(null);
    for (const cell of cells) {
      state.tileOwner[tileIndex(state.map, cell.col, cell.row)] = state.cities[0]!.id;
    }
  }

  /**
   * One band's four corners in world space, as the pair of ends and the pair of
   * lips: local +x runs along the edge toward the corner shared with
   * `direction + 1`, local +z points inward, into the tile.
   */
  function bandCorners(matrix: Matrix4): {
    outerAhead: Vector3;
    innerAhead: Vector3;
    outerBehind: Vector3;
    innerBehind: Vector3;
    length: number;
  } {
    const position = new Vector3();
    const rotation = new Quaternion();
    const scale = new Vector3();
    matrix.decompose(position, rotation, scale);
    const along = new Vector3(1, 0, 0).applyQuaternion(rotation).multiplyScalar(scale.x / 2);
    const across = new Vector3(0, 0, 1).applyQuaternion(rotation).multiplyScalar(scale.z / 2);
    return {
      outerAhead: position.clone().add(along).sub(across),
      innerAhead: position.clone().add(along).add(across),
      outerBehind: position.clone().sub(along).sub(across),
      innerBehind: position.clone().sub(along).add(across),
      length: scale.x,
    };
  }

  /**
   * How close two of these points have to be to be the same point.
   *
   * Loose by the standards of the rest of this file because one side of every
   * comparison has been through a `Float32Array`: the mitre's corners are
   * *vertices*, and a buffer attribute is single precision, so the arithmetic
   * agrees to about a part in 10^9 and no further.
   */
  const SAME_POINT = 1e-6;

  /** The mitre's own four points, in world space, deduplicated. */
  function cornerPoints(geo: BoardGeometry, matrix: Matrix4): Vector3[] {
    const attribute = geo.borderCorner.getAttribute('position');
    const out: Vector3[] = [];
    for (let i = 0; i < attribute.count; i++) {
      const point = new Vector3(
        attribute.getX(i),
        attribute.getY(i),
        attribute.getZ(i),
      ).applyMatrix4(matrix);
      if (!out.some((seen) => seen.distanceTo(point) < SAME_POINT)) out.push(point);
    }
    return out;
  }

  function hasPoint(points: readonly Vector3[], wanted: Vector3): boolean {
    return points.some((point) => point.distanceTo(wanted) < SAME_POINT);
  }

  it('mitres every corner a border turns, and none it runs straight through', () => {
    const state = flatState();
    const lone = at(state, 3, 3);
    claim(state, [lone]);

    const layer = new TerritoryLayer();
    layer.build(state, geometry, materials);

    // A country of one hex: all six edges face the world, so the line turns at
    // all six of its vertices.
    expect(bandCount(layer.group, geometry)).toBe(6 * WRAP_COPIES * BORDER_STRIPS);
    expect(cornerCount(layer.group, geometry)).toBe(6 * WRAP_COPIES * BORDER_STRIPS);
    layer.dispose();

    // A domino. Each hex now has one *interior* edge, and the two vertices at
    // either end of it are where the outline passes from one tile to the other —
    // the line carries on there through the neighbour's own band, so neither
    // tile turns and neither draws a mitre. Four turns each, eight in all, which
    // is exactly the corner set of the domino's outline.
    const partner = neighborInDirection(state.map, lone, 0)!;
    claim(state, [lone, partner]);
    const both = new TerritoryLayer();
    both.build(state, geometry, materials);
    expect(bandCount(both.group, geometry)).toBe(10 * WRAP_COPIES * BORDER_STRIPS);
    expect(cornerCount(both.group, geometry)).toBe(8 * WRAP_COPIES * BORDER_STRIPS);
    both.dispose();
  });

  it('stops a turning band inside its own hex, and runs a straight one to the corner', () => {
    const tile = at(flatState(), 3, 3);
    const side = VIEW3D.board.hexRadius * faceFraction(tile);
    const turns = [true, true, true, true, true, true];

    for (let d = 0; d < DIRECTION_COUNT; d++) {
      // Both ends turning: the band must end short of its own face's corners.
      // The bug this replaced ran every band *past* them, which is what left a
      // pair of spurs sticking out of the hexagon at every vertex of a border.
      expect(bandCorners(borderBandMatrix(tile, d, turns)).length).toBeLessThan(side);
      // Neither end turning: the line carries on into the next tile of the same
      // country, so the band runs the full side of the *ideal* hex — reaching
      // the vertex it shares with that tile rather than the corner of its own
      // shrunken face, which is what keeps the line from going dashed once per
      // tile across the grout.
      expect(bandCorners(borderBandMatrix(tile, d)).length).toBeCloseTo(
        VIEW3D.board.hexRadius,
        12,
      );
    }
  });

  it('tiles the joint: the mitre meets both bands lip to lip, and nothing twice', () => {
    const tile = at(flatState(), 3, 3);
    const turns = [true, true, true, true, true, true];

    for (let corner = 0; corner < DIRECTION_COUNT; corner++) {
      const ahead = bandCorners(borderBandMatrix(tile, corner, turns));
      const behind = bandCorners(
        borderBandMatrix(tile, (corner + 1) % DIRECTION_COUNT, turns),
      );
      // The two bands' inner end caps already meet, at the point one band-width
      // in from both edges. That is the mitre apex, and it is why the corner
      // piece can be a tiling rather than a patch laid over the top: at less
      // than full opacity an overlap would print a dark notch at exactly the
      // vertex a player reads to see where their ground stops.
      // Both sides of *this* one are matrix arithmetic, so it holds to double
      // precision: the two bands genuinely end on the same point.
      expect(ahead.innerAhead.distanceTo(behind.innerBehind)).toBeLessThan(1e-12);

      const points = cornerPoints(geometry, borderCornerMatrix(tile, corner));
      expect(points).toHaveLength(4);
      // …and the piece is bounded by that apex, the two bands' outer end caps,
      // and the hex vertex itself: it fills the turn and claims nothing else.
      expect(hasPoint(points, ahead.innerAhead)).toBe(true);
      expect(hasPoint(points, ahead.outerAhead)).toBe(true);
      expect(hasPoint(points, behind.outerBehind)).toBe(true);
    }
  });

  it('winds the mitre the way a band is wound, or it is a hole', () => {
    // Counter-clockwise seen from +y, exactly as `riverSegment` is: the border
    // ink is drawn FrontSide, so a flipped kite is an invisible one — and an
    // invisible mitre looks precisely like the notch it was added to close.
    const attribute = geometry.borderCorner.getAttribute('position');
    expect(attribute.count % 3).toBe(0);
    for (let i = 0; i < attribute.count; i += 3) {
      const ax = attribute.getX(i + 1) - attribute.getX(i);
      const az = attribute.getZ(i + 1) - attribute.getZ(i);
      const bx = attribute.getX(i + 2) - attribute.getX(i);
      const bz = attribute.getZ(i + 2) - attribute.getZ(i);
      // Negative in (x, z), which is counter-clockwise once the +y viewpoint
      // flips the handedness of the plane. `riverSegment` is wound the same way.
      expect(ax * bz - az * bx).toBeLessThan(0);
      // Flat on the ground, facing the sky, like every other overlay shape.
      expect(attribute.getY(i)).toBe(0);
    }
  });

  it('leaves the territory tint depth-tested, because it is scenery', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state, 5, 4));

    const layer = new TerritoryLayer();
    layer.build(state, geometry, materials);
    const drawn = decals(layer.group);
    expect(drawn.length).toBeGreaterThan(0);
    for (const { mesh, material } of drawn) {
      // A tint that ignored depth would wash over every tree and every piece
      // standing inside your own borders.
      expect(material.depthTest).toBe(true);
      expect(mesh.renderOrder).toBe(RENDER_ORDER.overlay);
    }
    layer.dispose();
  });
});

describe('the settler lens tints a site rather than scoring it', () => {
  // The user's ruling of 2026-11-21: one flat tint a hex, "in the way they do
  // it" in Civ VI and VII. The painted board tints its own ground in its
  // shader (`settlerGroundKinds`, pinned in `adviceMarks.test.ts`). These tests
  // are the frozen toon board's fallback, which draws one decal a hex.
  const geometry = new BoardGeometry();
  const materials = new MaterialLibrary(VIEW3D.look.rampSteps, VIEW3D.palette.ink!);
  const LENS = VIEW3D.lens;

  /** The colours the lens paints over one named tile. */
  function washOver(state: GameState, col: number, row: number): number[] {
    const layer = new LensLayer();
    layer.build(
      state,
      lensView({ mode: 'settler', cells: [{ col, row }] }),
      geometry,
      materials,
      fakeIcons,
      faceCamera,
    );
    const colors = colorsOf(layer.group);
    layer.dispose();
    return colors;
  }

  it('tints a coastal tile in the coast colour', () => {
    const state = flatState();
    at(state, 3, 3).terrain = 'coast';
    computeFreshwater(state.map);
    expect(washOver(state, 4, 3)).toEqual([LENS.siteCoastColor]);
  });

  it('tints a fresh-water tile in the fresh water colour', () => {
    const state = flatState();
    at(state, 3, 5).terrain = 'lake';
    computeFreshwater(state.map);
    expect(washOver(state, 4, 5)).toEqual([LENS.siteFreshColor]);
  });

  it('gives a tile with both one tint, the fresh water one, and no ring', () => {
    const state = flatState();
    at(state, 3, 3).terrain = 'coast';
    at(state, 5, 3).terrain = 'lake';
    computeFreshwater(state.map);
    expect(washOver(state, 4, 3)).toEqual([LENS.siteFreshColor]);
  });

  it('tints legal ground with no water in the dry colour', () => {
    const state = flatState();
    computeFreshwater(state.map);
    expect(washOver(state, 6, 4)).toEqual([LENS.siteDryColor]);
  });

  it('draws the light red on land the rules refuse, and nothing on water or a mountain', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state, 5, 4));
    expect(washOver(state, 5, 4)).toEqual([LENS.siteRefusedColor]);
    expect(washOver(state, 6, 4)).toEqual([LENS.siteRefusedColor]);
    at(state, 9, 6).terrain = 'coast';
    expect(washOver(state, 9, 6)).toEqual([]);
    at(state, 9, 2).terrain = 'mountain';
    expect(washOver(state, 9, 2)).toEqual([]);
    // Light: clearly weaker than the three tints of legal ground.
    expect(LENS.siteRefusedOpacity).toBeLessThan(LENS.siteOpacity * 0.7);
    expect(LENS.siteRefusedOpacity).toBeLessThan(LENS.siteDryOpacity * 0.7);
  });

  it('adds no ring for a resource: the badge names it', () => {
    const state = flatState();
    at(state, 6, 4).resource = 'wheat';
    computeFreshwater(state.map);
    expect(washOver(state, 6, 4)).toEqual([LENS.siteDryColor]);
  });

  it('uses three colours that differ from each other', () => {
    expect(new Set([LENS.siteFreshColor, LENS.siteCoastColor, LENS.siteDryColor]).size).toBe(3);
  });
});

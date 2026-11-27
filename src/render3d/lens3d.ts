/**
 * The lenses: a second decal layer that answers questions about every tile at
 * once.
 *
 * Three things live here, and they are deliberately not the same kind of thing:
 *
 *   · the **yield glyphs** — what does this ground *make*? A sheaf, a hammer, a
 *                   coin, a flask, a mask and a flame — the interface's six
 *                   yield voices — stacked per point like fanned coins, sat on
 *                   the tile's own face. They are a *switch*, not a lens:
 *                   they sit on the face and compete with nothing, so they can
 *                   be up under any lens (see `LensView.yields`, and the
 *                   reasoning in `mapView.ts`). They replaced coloured pips,
 *                   which could say how many and never which — see `LensSpec`.
 *   · the **resource markers** — what is *on* this ground? A parchment roundel
 *                   with the resource's mark, **standing up** on a short pin over
 *                   every tile carrying one the viewing player may be told about.
 *                   The diorama already grows wheat and stands cattle on the
 *                   board; the roundel is what makes it nameable, which props
 *                   alone never are. A switch for the same reason the glyphs are
 *                   one, and the switch starts on (`LENS_DEFAULTS`): naming the
 *                   ground is not a question the player should have to go and ask.
 *   · the **settler lens** — where may a city go, and what kind of site is it?
 *                   Every tile the reducer would refuse is washed **crimson** —
 *                   the ink this interface says no in, and never a darkening,
 *                   which on a fogged board reads as "unexplored" rather than as
 *                   "forbidden". Every tile
 *                   it would accept is read for the two things that actually
 *                   decide where a capital goes: **blue** for a tile touching
 *                   the coast, **green** for a tile with fresh water, and a
 *                   ringed blend of the two for a tile with both. An estuary —
 *                   harbour and drinking water on one hex — is the premium site
 *                   in this game, and it is the one the eye should find first,
 *                   so it is the only grade that carries a ring as well as a
 *                   wash. Over any of those, a **grape** ring marks a hex
 *                   carrying a luxury: not a grade of site at all but a thing
 *                   to aim at, which is why it is also drawn on the ground the
 *                   crimson is refusing. The prospective city's own work radius
 *                   is *not* here — it follows the pointer, so it belongs to the
 *                   overlay layer (see `OverlayState.siteRadius`).
 *   · the **faith lens** — whose argument is winning, and where? Every hex a
 *                   town owns is washed in the ink of whoever **founded** the
 *                   religion pressing hardest on that town, at an alpha that is
 *                   how hard. It is the one lens with no palette of its own, and
 *                   that is the point: the question is *whose*, and the board
 *                   already answers "whose" in twelve tinctures. Over the wash,
 *                   three things are ringed — a **holy site**, which is the
 *                   strongest thing on the board and the only one a rival can
 *                   take away; a town that **follows** a faith, ringed strong in
 *                   its founder's ink (user, 2026-08-28 — the wash says whose
 *                   ground this is, and a player still had to hunt for whose
 *                   *town* it is); and a town **pressed** by one but following
 *                   none yet, ringed faint in whichever founder's ink is
 *                   pressing hardest. See `addFaithWash`.
 *   · the **explorer lens** — where is there still something to find? Every
 *                   unclaimed ruin and village the seat has charted is ringed in
 *                   gold, every camp it has charted in crimson. The
 *                   settler lens's opposite number in shape as well as in
 *                   subject: that one grades a whole map because every hex is a
 *                   candidate, this one marks a handful because the failure it
 *                   fixes is walking past one. See `addDiscoveryWash`.
 *
 * Site semantics, not a desirability score
 * ----------------------------------------
 * This used to be a pale-to-green wash graded by `startScore`, the map
 * generator's own idea of a good start. It looked informative and told the
 * player almost nothing they could act on: a single number, relative to whatever
 * happened to be on screen, that answered "is this ground nice" rather than
 * "what would a city here *be*". Coast and fresh water are the two facts a
 * settler is actually deciding between, they are both binary, and a tile that
 * has both is worth a mark of its own.
 *
 * Shared rules, not a second opinion
 * ----------------------------------
 * Validity comes from `foundingErrorAt` — the *reducer's* own rule, extracted so
 * that the lens and the `foundCity` command cannot disagree — the yields come
 * from `foldTile`, the function the citizens are assigned with, and fresh
 * water is asked of `hasFreshWater`, the one accessor for it. A lens that
 * painted its own idea of the rules would be worse than no lens: it would be a
 * promise the game breaks.
 *
 * Why a layer of its own
 * ----------------------
 * It is not in `overlays.ts` because the two rebuild on completely different
 * events. Overlays are torn down and rebuilt on every hover — many times a
 * second while the mouse moves — and a lens covering a whole map is a few
 * thousand instances. Rebuilding *that* per hover would be the one thing this
 * renderer refuses to do. A lens is rebuilt only when the lens itself changes,
 * or when the state under it changes in a way it is showing (borders, cities),
 * and never per frame.
 *
 * Two planes, so the two readouts stop colliding
 * ----------------------------------------------
 * The roundels used to lie flat on the face at the same height and the same
 * centre as the yield stacks, which meant a wheat hill printed a sheaf, two
 * hammers and a roundel on top of each other and the player could read none of
 * them. They are Civ 5 markers now: upright, camera-facing, floated
 * `resourceMarkerLift` over the tile on an ink-coloured pin, and anchored
 * `resourceMarkerOffset` toward the hex's upper edge so the pin is not planted in
 * the middle of a stack of coins. The yield glyphs did not move and did not
 * change; the collision was resolved by taking one of the two off the ground
 * rather than by shuffling both around on it.
 *
 * A marker is also depth-tested where a flat readout is not, and that follows
 * from the same decision: something standing in the diorama has to be hidden by
 * the mountain in front of it, exactly as a unit badge is (see `badges3d.ts`),
 * or the board grows a field of floating dots with nothing under them.
 *
 * Instancing keeps the cost flat: every glyph of one atlas cell is one draw call
 * whether there are ten of them or ten thousand, every pin on the whole board is
 * one more, and the site wash has exactly four grades — refused, coastal, fresh,
 * both — so it stays four buckets however large the map is.
 */

import { type BufferGeometry, Color, Group, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';

import {
  cityAt,
  foundingErrorAt,
  tileOwnerCityId,
} from '../sim/cities';
import { type GameMap, type Tile, getTileAt, tileIndex } from '../sim/map';
import { holySites, pressureTotals } from '../sim/religion';
import { type GameState, type ReligionId, cityReligion } from '../sim/state';
import { readSites } from '../sim/readings';
import { visibleResourceAt } from '../sim/tech';
import { isWaterTerrain } from '../sim/terrainData';
import { hasFreshWater, isCoastal } from '../sim/water';
import type { CellRef, LensView } from '../ui/mapView';

import { type TickStyle, addCornerTicks, addPips, addRuinLight, pipsFor } from './adviceMarks';
import { BARE_DIGIT_CELLS, NUMBER_CHIP_CELLS, type TileIcons, WIDE_CHIP_CELLS, YIELD_KEYS, numberChipSpan } from './badges3d';
import { type BoardTileYields, type TileYieldSample, sameTileYieldSamples, seenTileYields } from './boardTileYields';
export { seenTileYields } from './boardTileYields';
import { playerColor } from './cities3d';
import { type OutlineStrip, type PlaqueBack, citizenCells, citizenGroundKinds, CitizenMarks, pinHeadMaterial, plaqueBackMaterial, plaqueMargin, workedOutline } from './citizenMarks';
import type { BoardGeometry } from './board3d';
import { type FogLevels, knowsCell } from './fog3d';
import { InstanceCollector, RENDER_ORDER, disposeInstancedGroup } from './instances';
import { seatSeesKind } from './sites3d';
import { cellCenter, tileTopY, wrapWidth } from './layout';
import { VIEW3D } from './lookData';
import type { MaterialLibrary } from './toon';
import { visualOn } from './visualTest';
import { shareUniforms } from './visualTestLook';

const LENS = VIEW3D.lens;
const ADVICE = LENS.advice;
const OVERLAY = VIEW3D.overlay;
const PINS = VIEW3D.visualTest.pins;

/**
 * The quieter pins of the visual test version (switch 6, batch V1): the
 * roundel's own material again, made smaller as the board zooms out by one
 * shared uniform (`vtestPinScale`, written by the renderer from the zoom), and
 * a second copy that mixes the print toward a faint paper colour for a pin on
 * a hex its viewer has already improved. Faint is a colour here, never an
 * opacity, as everywhere else in the alpha-tested atlas. Two materials for the
 * whole board, so the switch costs at most two buckets of draws.
 */
const pinMaterials = new WeakMap<TileIcons, { normal: MeshBasicMaterial; faded: MeshBasicMaterial }>();
function quietPins(icons: TileIcons): { normal: MeshBasicMaterial; faded: MeshBasicMaterial } {
  const known = pinMaterials.get(icons);
  if (known) return known;
  const make = (fade: number): MeshBasicMaterial => {
    const material = icons.standingMaterial.clone();
    // A pin is a readout, so nothing in the scene hides it (the user,
    // 2026-11-13: pins "sometimes are hidden by trees"). It skips the depth
    // test and is drawn after the board's solid things.
    // A transparent double-sided material is drawn in two passes by three, back faces and then front faces; every
    // pin faces the camera, so the back pass drew nothing and cost a draw call and two program lookups for each mesh
    // on every frame. One pass draws the same pixels (`MaterialLibrary.overlay`).
    if (PINS.onTop) { material.depthTest = false; material.depthWrite = false; material.transparent = true; material.forceSinglePass = true; }
    const fadeTo = new Color(PINS.fadeTo);
    material.onBeforeCompile = shader => {
      shareUniforms(shader, ['vtestPinScale']);
      shader.uniforms.vtestPinFade = { value: fade };
      shader.uniforms.vtestPinFadeTo = { value: fadeTo };
      shader.vertexShader = `uniform float vtestPinScale;\n${shader.vertexShader}`
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= vtestPinScale;');
      shader.fragmentShader = `uniform float vtestPinFade;\nuniform vec3 vtestPinFadeTo;\n${shader.fragmentShader}`
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vtestPinFadeTo, vtestPinFade);');
    };
    material.customProgramCacheKey = () => `vtest-pin:${fade}`;
    return material;
  };
  const made = { normal: make(0), faded: make(PINS.improvedFade) };
  pinMaterials.set(icons, made);
  return made;
}

/** Which of the settler lens's three tints a legal hex takes. Fresh water is the better fact, so it wins over coast. */
export function siteTintOf(map: GameMap, tile: Tile): 'fresh' | 'coast' | 'dry' {
  return hasFreshWater(tile) ? 'fresh' : isCoastal(map, tile) ? 'coast' : 'dry';
}

/** The numbers `PaintedBoard.applySetBack` takes for the settler lens. */
export const SITE_GROUND = { none: 0, fresh: 4, coast: 5, dry: 6, refused: 7 } as const;

/** What the settler lens says about one hex, or `null` for a hex it leaves alone. */
export function siteKindOf(state: GameState, playerId: number, tile: Tile): 'fresh' | 'coast' | 'dry' | 'refused' | null {
  // Water and mountains have no tint. Nobody expects to settle there, and a red sea would be the old lens again.
  if (isWaterTerrain(tile.terrain) || tile.terrain === 'mountain') return null;
  // The reducer's own rule for `foundCity`, asked for this seat: too close to a town, foreign land, and the rest.
  return foundingErrorAt(state, playerId, tile) !== null ? 'refused' : siteTintOf(state.map, tile);
}

/**
 * The settler lens's ground for `PaintedBoard.applySetBack`, one number for
 * each cell: one of three tints for a hex of land that would take a city, a
 * light red for a hex of land where the rules refuse one, and nothing for
 * water and mountains. One sweep, when the lens is built.
 */
export function settlerGroundKinds(state: GameState, playerId: number, tiles: readonly Tile[]): Uint8Array {
  const ground = new Uint8Array(state.map.tiles.length);
  for (const tile of tiles) {
    const kind = siteKindOf(state, playerId, tile);
    if (kind !== null) ground[tileIndex(state.map, tile.col, tile.row)] = SITE_GROUND[kind];
  }
  return ground;
}

/** The plain board: what the renderer starts with and falls back to. */
export const NO_LENS: LensView = {
  mode: 'none',
  cells: null,
  resources: false,
  resourceCells: null,
  yields: false,
  yieldCells: null,
  playerId: 0,
  revealResources: false,
};

/** Are two cell restrictions the same? Identity first, then value. */
function sameCells(
  a: readonly CellRef[] | null,
  b: readonly CellRef[] | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i]!.col !== b[i]!.col || a[i]!.row !== b[i]!.row) return false;
  }
  return true;
}

/** Are two lens views asking for the same picture? */
export function sameLens(a: LensView, b: LensView): boolean {
  if (a.mode !== b.mode || a.playerId !== b.playerId) return false;
  if (a.citizens?.cityId !== b.citizens?.cityId || a.citizens?.manage !== b.citizens?.manage || a.citizens?.hover !== b.citizens?.hover
    || (a.citizens?.lensOn ?? false) !== (b.citizens?.lensOn ?? false)) return false;
  if (a.yields !== b.yields || a.resources !== b.resources) return false;
  if (!sameCells(a.advice ?? null, b.advice ?? null)) return false;
  // A restriction only means anything while the half it scopes is up; comparing
  // it when that half is down would rebuild the layer for a change nobody can
  // see.
  if (a.yields && !sameCells(a.yieldCells, b.yieldCells)) return false;
  if (a.resources) {
    // Same reason the cell restrictions are only compared while their half is
    // up: flipping the reveal with the roundels down changes nothing drawn.
    if ((a.revealResources ?? false) !== (b.revealResources ?? false)) return false;
    if (!sameCells(a.resourceCells, b.resourceCells)) return false;
  }
  return sameCells(a.cells, b.cells);
}

export class LensLayer {
  private lastGlyphs?: TileYieldSample;
  private glyphSeat = -1;

  constructor(private readonly yieldPrices?: BoardTileYields) {}

  /** An Order can change glyphs without changing the set of tiles under the lens. */
  glyphValuesChanged(state: GameState): boolean {
    const shown = this.lastGlyphs;
    return !!shown && !!this.yieldPrices &&
      !sameTileYieldSamples(shown, this.yieldPrices.sample(state, this.glyphSeat, shown.tiles));
  }
  readonly group = new Group();
  private citizenMarks: CitizenMarks | null = null;
  /** The plaques' and pin heads' textures by size and by seat colour (`addPlaque`), and the one quad they are drawn on. */
  private readonly plaques = new Map<string, MeshBasicMaterial | null>();
  private plaqueQuad: PlaneGeometry | null = null;
  /**
   * While a city screen is open: one number for each cell, for the painted
   * board's set-back ground (`PaintedBoard.applySetBack`). Null otherwise.
   * `citizenManage` says whether the Manage citizens mode is on, which sets
   * the ground back fully. The renderer reads both after each `build`.
   */
  citizenGround: Uint8Array | null = null;
  citizenManage = false;
  /**
   * While the settler lens is up: one number for each cell, for the same
   * set-back path. A hex of land that takes no city is set back, and every
   * other hex is left alone. Null otherwise. The renderer reads it after each
   * `build`.
   */
  settlerGround: Uint8Array | null = null;
  private faintSource: MeshBasicMaterial | null = null;
  private faintGlyphs: MeshBasicMaterial | null = null;
  /** The quieter figures of a free hex while the player's yields lens is on (`plaque.lensOn.otherOpacity`). */
  private quietGlyphs: MeshBasicMaterial | null = null;
  /** The outline around the looked-at city's work (`workedOutline`), kept until the set of hexes changes. */
  private outline: { key: string; map: GameMap; strips: OutlineStrip[] } | null = null;
  private drawCallCount = 0;

  /**
   * Rebuilds the whole layer. Cheap to call and never called per frame — see the
   * module docblock for what does call it.
   *
   * `icons` is the tile atlas (`badges3d.ts`), or null while it is still
   * rasterising — or forever, in a browser with no 2D context. Both halves that
   * need it simply draw nothing in that case, exactly as the units stand without
   * badges until theirs arrives.
   *
   * `faceCamera` is the camera's own rotation, resolved once by the caller and
   * baked into every marker's instance matrix. The camera angle never changes in
   * this renderer, so "face the camera" is a constant rather than a per-frame
   * job — the same bargain the unit badges and the HP bars make.
   */
  build(
    state: GameState | null,
    lens: LensView,
    geometry: BoardGeometry,
    materials: MaterialLibrary,
    icons: TileIcons | null,
    faceCamera: Quaternion,
    levels: FogLevels = null,
    /** True when the painted board sets the ground back itself; false draws the fallback wash decals. */
    groundShaded = false,
  ): void {
    this.lastGlyphs = undefined;
    disposeInstancedGroup(this.group);
    this.drawCallCount = 0;
    // A city screen is the local seat's own city. The pointer may rest on anybody's.
    const hover = lens.citizens?.hover;
    const city = lens.citizens && state?.cities.find(town => town.id === lens.citizens!.cityId && (hover !== undefined || town.ownerId === lens.playerId));
    const citizens = city && state ? citizenCells(state, city, levels) : null;
    if (citizens && city && state && hover === undefined) {
      this.citizenMarks ??= new CitizenMarks();
      this.citizenMarks.update(state, city, citizens, faceCamera, materials, lens.citizens!.manage, groundShaded);
      this.group.add(this.citizenMarks.group);
      this.citizenGround = citizenGroundKinds(state.map, citizens);
      this.citizenManage = lens.citizens!.manage;
    } else {
      this.citizenMarks?.clear();
      this.citizenGround = null;
      this.citizenManage = false;
    }
    // The settler lens sets back the land that takes no city. An open city screen has the ground to itself.
    this.settlerGround = state && lens.mode === 'settler' && !this.citizenGround
      ? settlerGroundKinds(state, lens.playerId, resolveTiles(state.map, lens.cells, levels))
      : null;
    if (!state) return;
    // Every half is independent and any of them may be off; with all of them off
    // there is nothing to build and no collector worth allocating.
    if (lens.mode === 'none' && !lens.yields && !lens.resources && !lens.advice?.length) return;

    const { map } = state;
    const collector = new InstanceCollector({
      copyOffsets: [-wrapWidth(map), 0, wrapWidth(map)],
    });

    // The wash first, and the marks after it — though the *order* no longer
    // rests on that. A wash is an `onTop` decal and a flat mark is a
    // `RENDER_ORDER.tileIcon` one, so the glyphs are drawn over the tint they
    // are printed on by a number rather than by a collection order, which is
    // what makes them survive an oasis pool or a floodplain wash as well (see
    // `tileIconFlags` in `badges3d.ts` — the bug was a *pass*, not an order).
    // The resource markers are not in that argument at all; they stand up and
    // are sorted by the depth buffer like everything else in the diorama.
    if (lens.mode === 'settler') {
      // The painted board tints its own ground (`settlerGround`). The frozen toon board has no such path and takes decals.
      if (!groundShaded) {
        this.addSiteWash(state, lens.playerId, resolveTiles(map, lens.cells, levels), collector, geometry);
      }
      // The recommended sites, over the tints. Only in this lens: a mark the
      // board wore all the time would be advice nobody asked for.
      this.addSettleMarkers(state, lens.playerId, collector, levels);
    }
    if (lens.mode === 'faith') {
      this.addFaithWash(
        state,
        resolveTiles(map, lens.cells, levels),
        collector,
        geometry,
        levels,
      );
    }
    if (lens.mode === 'explorer') {
      this.addDiscoveryWash(
        state,
        resolveTiles(map, lens.cells, levels),
        collector,
        geometry,
        levels,
        lens.playerId,
        faceCamera,
      );
    }
    if (lens.advice && lens.advice.length > 0) this.addAdviceTicks(state, lens.advice, collector, levels);
    if (lens.resources && icons) {
      this.addResourceMarkers(
        state,
        lens.playerId,
        resolveTiles(map, lens.resourceCells, levels),
        collector,
        geometry,
        icons,
        faceCamera,
        lens.revealResources ?? false,
      );
    }
    if (lens.yields && icons) {
      this.addYieldGlyphs(
        // A city's own hexes replace the general set, but not under the pointer
        // when the player has the yields on: there the plaques join what shows.
        citizens && hover !== 'over'
          ? citizens.yieldTiles.filter((tile) => lens.citizens!.manage || citizens.kinds.get(tileIndex(map, tile.col, tile.row)) !== 'free')
          : resolveTiles(map, lens.yieldCells, levels),
        collector,
        geometry,
        icons,
        // The seat the lens is drawn for — per TILE, through `tileContextAt`,
        // so a hex inside a city's territory prices with that city's own
        // context (a lighthouse's food on water shows on the glyphs exactly as
        // it does on the info card — the 2026-09-03 surface fix). Contexts are
        // cached per owning city inside, because building one is a fold.
        state,
        lens.playerId,
        citizens && city ? {
          kinds: citizens.kinds, seat: playerColor(state, city.ownerId), faintFree: hover === undefined,
          over: hover === 'over', strong: hover === 'over' || lens.citizens!.lensOn === true,
        } : undefined,
      );
    }
    // One light outline around the whole of the looked-at city's work, in all three situations.
    if (citizens && city) this.addWorkedOutline(map, city.id, citizens.kinds, collector);

    this.drawCallCount = collector.flush(this.group, materials, false) + (this.citizenMarks?.group.children.length ?? 0);
  }

  /**
   * A tile's yields as rows of glyphs, one row per yield that is not zero and
   * the rows centred as a group — so a 2/0/0 tile shows one row in the middle of
   * the hex rather than one row above an empty gap.
   *
   * Up to `yieldStackMax` marks are stacked, and past it the row collapses to
   * **one glyph and a numeral**. That is the whole of the pip rework's
   * arithmetic and it is a deliberate break with what the pips did: they drew
   * four dots and fattened the last one, which said "four or more" and nothing
   * else. A city centre on a wheat hill makes six hammers, and six is a number
   * the player is entitled to read.
   *
   * Stacked, not spaced
   * -------------------
   * The marks used to stand apart, one disc-and-a-gap per point, and four of
   * them ate the width of the hex they were printed on — on a board that also
   * has terrain, props, borders and a unit to show. They now overlap like a
   * fanned stack of coins: each steps `yieldStackStep` of a disc's *diameter*
   * along the row, so four points cost about half the width three gaps did, and
   * a stack still reads as "four of these" rather than as a bar. What keeps them
   * countable at that overlap is the drop shadow baked into each disc, offset
   * against the direction of the stack, so every coin lands on a dark edge of
   * the one before it (see `drawYieldCell` in `badges3d.ts`).
   *
   * Each mark is one cell of the shared tile atlas, so a whole board of yields
   * is *one* instanced draw per distinct cell: the six voices, plus one for each
   * distinct figure on screen (a digit from 5 to 9, a number chip from 10 to 99,
   * and the pieces of a three-digit chip), however large the map is. The
   * shadows cost none of their own because they travel inside the same stamp.
   *
   * A count of ten or more is one chip, not a disc for each digit (the user,
   * 2026-11-27): see `yieldFigure` and `NUMBER_CHIP_CELLS` in `badges3d.ts`.
   */
  private addYieldGlyphs(
    tiles: readonly Tile[],
    collector: InstanceCollector,
    geometry: BoardGeometry,
    icons: TileIcons,
    state: GameState,
    playerId: number,
    /**
     * While a city is looked at (its screen is open, or the pointer rests on
     * it): which of its hexes are worked and pinned, so that their figures get
     * a plaque and a pin head, and the seat's colour for the pin.
     */
    marks?: {
      kinds: ReturnType<typeof citizenCells>['kinds']; seat: number; faintFree: boolean;
      /**
       * True when the pointer rests on a city and the player has the yields
       * on, so `tiles` is the whole board. Then nothing moves: every hex keeps
       * the board's own layout and place, and the city's worked hexes only
       * gain their backing.
       */
      over: boolean;
      /** True when the player's yields lens is on. In an open city a free hex's figures are then quieter. */
      strong: boolean;
    },
  ): void {
    const kinds = marks?.kinds;
    const identity = new Quaternion();
    const glyph = new Vector3(LENS.glyphSize, 1, LENS.glyphSize);
    // Scratch for each figure mark's size: `compose` copies it into the matrix.
    const figureScale = new Vector3();

    const sample = this.yieldPrices?.sample(state, playerId, tiles);
    this.lastGlyphs = sample;
    this.glyphSeat = playerId;
    const values = sample?.values ?? seenTileYields(state, playerId, tiles);
    if (kinds && this.faintSource !== icons.material) {
      this.faintGlyphs?.dispose();
      this.faintSource = icons.material;
      this.faintGlyphs = icons.material.clone();
      this.faintGlyphs.transparent = true;
      this.faintGlyphs.opacity = VIEW3D.territory.citizens.freeYieldOpacity;
      this.quietGlyphs?.dispose();
      this.quietGlyphs = icons.material.clone();
      this.quietGlyphs.transparent = true;
      this.quietGlyphs.opacity = VIEW3D.territory.citizens.plaque.lensOn.otherOpacity;
    }
    const variant = kinds ? plaqueStyle() : null;
    for (const [index, tile] of tiles.entries()) {
      const value = values[index]!;
      const kind = kinds?.get(tileIndex(state.map, tile.col, tile.row));
      const material = kind === 'free' && marks!.faintFree ? (marks!.strong ? this.quietGlyphs! : this.faintGlyphs!) : icons.material;
      const rows = YIELD_KEYS.filter((key) => value[key] > 0);
      if (rows.length === 0) continue;
      // Only the looked-at city's own hexes take the variant's layout and place. Every other hex on the board is
      // drawn as it always is. This was a fault: the variant's place was given to every hex while a city was under
      // the pointer, so with the yields on, the yields of the whole map moved up when the pointer came to a city.
      const style = kind !== undefined ? variant : null;

      const centre = cellCenter(tile.col, tile.row);
      const y = tileTopY(tile) + OVERLAY.lift + LENS.glyphLift;
      // A city's hexes use the plaque variant's layout and place, worked or free, so that all of them line up.
      const laid = plaqueLayout(style && !marks!.over ? style.layout : 'stack', rows.map((key) => value[key]));
      const anchor = style && !marks!.over ? plaqueAnchor(style, laid.depth) : 0;
      // The backing shows in one case: the pointer on a city while the yields are on for the whole board. In an
      // open city, and under the pointer with the yields off, the outline says which hexes the city works, and a
      // pinned hex has only its pin head.
      if (style && (kind === 'worked' || kind === 'pinned') && (marks!.over || kind === 'pinned')) {
        this.addPlaque(collector, centre.x, y, centre.z + anchor, laid, style, kind === 'pinned' ? marks!.seat : null, marks!.over);
      }
      rows.forEach((key, rowIndex) => {
        const cell = laid.cells[rowIndex]!;
        const x = centre.x + cell.x, z = centre.z + anchor + cell.z;
        const shape = geometry.yieldGlyphs[key];
        // The glyphs first and in order, left to right: the instances of one
        // mesh draw in the order they are collected, so each coin of a stack is
        // laid over the one to its left along with the shadow that separates
        // them.
        for (const offset of cell.row.glyphs) {
          collector.add(shape, [], new Matrix4().compose(new Vector3(x + offset, y, z), identity, glyph), { material, order: RENDER_ORDER.tileIcon });
        }
        // The count: one mark, or for three digits a wide chip and two bare digits over it.
        for (const mark of cell.row.figure) {
          collector.add(figureShape(geometry, mark), [], new Matrix4().compose(new Vector3(x + mark.x, y, z), identity, figureScale.set(mark.width, 1, LENS.numeralSize)),
            { material, order: mark.set === 'bareDigit' ? BARE_DIGIT_ORDER : RENDER_ORDER.tileIcon });
        }
      });
    }
  }

  /**
   * The outline around the looked-at city's work: its worked hexes, its pinned
   * hexes and its own hex, as one shape (`workedOutline` in `citizenMarks.ts`).
   * The shapes are kept until the set of hexes changes, so a rebuild of the
   * layer for another reason costs two `add` calls and nothing else.
   */
  private addWorkedOutline(map: GameMap, cityId: number, kinds: ReturnType<typeof citizenCells>['kinds'], collector: InstanceCollector): void {
    const cells = [...kinds].filter(([, kind]) => kind === 'worked' || kind === 'pinned' || kind === 'centre').map(([cell]) => cell).sort((a, b) => a - b);
    const key = `${cityId}:${cells.join(',')}`;
    if (!this.outline || this.outline.map !== map || this.outline.key !== key) {
      this.outline?.strips.forEach((strip) => strip.geometry.dispose());
      this.outline = { key, map, strips: workedOutline(map, cells.map((cell) => ({ col: cell % map.width, row: Math.floor(cell / map.width) }))) };
    }
    for (const strip of this.outline.strips) {
      collector.add(strip.geometry, [strip.color], new Matrix4(), { onTop: true, opacity: strip.opacity, order: strip.order });
    }
  }

  /**
   * The backing under a worked hex's yield figures, and the pin head of a
   * pinned hex (idea e, "the yields are the mark"; see `citizenMarks.ts`).
   *
   * `backed` is false wherever the outline already says which hexes the city
   * works, and then only the pin head of a pinned hex is drawn.
   *
   * The backing is one more flat quad behind the figures, in the same
   * collector, sized to them: the content plus `plaque.padX` each side and
   * `plaque.padZ` above and below. Sizes are rounded up to `plaque.step`, and
   * each size has one small texture, kept until the layer is disposed. So a
   * city adds one draw call for each size its hexes need (a handful) and one
   * for the pin heads. Which backing, which layout and where it sits are the
   * variant's (`plaque.styles`, chosen by `plaque.style`).
   */
  private addPlaque(collector: InstanceCollector, x: number, y: number, z: number, laid: PlaqueLayout, style: PlaqueStyle, pinSeat: number | null, backed: boolean): void {
    const spec = VIEW3D.territory.citizens.plaque;
    const snap = (size: number): number => Math.ceil(size / spec.step - 1e-6) * spec.step;
    const width = snap(laid.width + spec.padX * 2), depth = snap(laid.depth + spec.padZ * 2);
    // Only the pill wears the seat's colour on its edge. The others say "pinned" with the pin head alone.
    const edgeSeat = style.back === 'pill' ? pinSeat : null;
    this.plaqueQuad ??= new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const flat = new Quaternion();
    if (backed) {
      const key = `${style.back}:${width.toFixed(3)}x${depth.toFixed(3)}:${edgeSeat ?? ''}`;
      if (!this.plaques.has(key)) this.plaques.set(key, plaqueBackMaterial(style.back, width, depth, edgeSeat));
      const plaque = this.plaques.get(key);
      const margin = plaqueMargin() * 2, foot = style.back === 'tag' ? spec.foot : 0;
      // The tag's quad is deeper than its paper by the foot, which is below the paper.
      if (plaque) collector.add(this.plaqueQuad, [], new Matrix4().compose(new Vector3(x, y, z + foot / 2), flat, new Vector3(width + margin, 1, depth + foot + margin)),
        { material: plaque, order: RENDER_ORDER.tileIcon - 0.5 });
    }
    if (pinSeat === null) return;
    if (!this.plaques.has(`pin:${pinSeat}`)) this.plaques.set(`pin:${pinSeat}`, pinHeadMaterial(pinSeat));
    const pin = this.plaques.get(`pin:${pinSeat}`);
    // The pin head stands just above the figures, as the camera sees it, so that it covers no coin, or at the
    // left end of a bar. It has its own dark rim and shadow, so it needs no backing under it.
    const at = style.pin === 'left' ? new Vector3(x - width / 2, y, z) : new Vector3(x, y, z - depth / 2 - spec.pinSize * spec.pinRise);
    if (pin) collector.add(this.plaqueQuad, [], new Matrix4().compose(at, flat, new Vector3(spec.pinSize, 1, spec.pinSize)),
      { material: pin, order: RENDER_ORDER.tileIcon + 0.5 });
  }

  /**
   * The resource switch: a standing marker over every tile carrying a resource
   * this player may be told about.
   *
   * Two instances per marker and they are deliberately different kinds of thing:
   *
   *   the roundel  the same atlas cell the flat version printed, on an upright
   *                quad turned to the fixed camera — the class-badge pattern
   *                exactly (`badges3d.ts`), down to the constant orientation and
   *                the depth test. It floats `resourceMarkerLift` over the tile
   *                face, measured to its centre, which is enough to clear the
   *                diorama props growing under it.
   *   the pin      one tapered spike in board ink, from the face up to the
   *                roundel's centre, where the roundel's own opaque paper hides
   *                its top. It is what makes the roundel read as *planted in
   *                this hex* rather than as an interface dot that happens to be
   *                floating nearby, and it is one instanced draw for the whole
   *                board however many resources are on it.
   *
   * The anchor is nudged toward the hex's upper-*left* corner rather than sitting
   * on its centre — `resourceMarkerOffset` up-screen and `resourceMarkerOffsetX`
   * across. That is not decoration, and it is now answering two collisions with
   * one move. The yield stacks are printed flat across the middle of the face, so
   * a pin planted there would come up through them; and a unit standing on the
   * tile floats its class badge centre-top over its own head (`badgeCenterY`),
   * which is exactly where a marker lifted straight up the middle would be. The
   * lateral half is what separates those two, because the camera's tilt squashes
   * z on screen and leaves x untouched: a nudge across the hex buys far more
   * clearance per world unit than a nudge up it.
   *
   * A tile with a city on it draws no marker at all. The roundel says "this
   * ground carries wheat", and a town standing on that ground is already the
   * louder thing to look at — a pin through a city's own roofs reads as litter,
   * and the wheat is not lost: the panel that grew out of that tile is made of
   * it. The suppression is a *drawing* decision and lives here for exactly that
   * reason; hovering the city still names the wheat, because that question is
   * asked of the simulation (below) and not of this layer.
   *
   * Visibility is asked of `visibleResourceAt` — the *simulation's* own answer,
   * the one the hover readout reads — so the lens and the card can never
   * disagree about whether a player has heard of iron yet. The diorama prop
   * under the marker asks the same question from the board's side
   * (`reveal3d.ts`), so marker, prop and yield arrive on one turn.
   *
   * `reveal` is the one way past that gate and it is a *view* switch, not a rule
   * change: it makes the layer read `tile.resource` directly instead of asking
   * the simulation, for a viewer who is nobody's seat (`mapgen.html`). Nothing a
   * player looks through ever sets it — see `LensView.revealResources`.
   */
  private addResourceMarkers(
    state: GameState,
    playerId: number,
    tiles: readonly Tile[],
    collector: InstanceCollector,
    geometry: BoardGeometry,
    icons: TileIcons,
    faceCamera: Quaternion,
    reveal: boolean,
  ): void {
    const upright = new Quaternion();
    const disc = new Vector3(LENS.resourceIconSize, LENS.resourceIconSize, 1);
    const fadedDisc = disc.clone().multiplyScalar(PINS.improvedScale);
    const lift = LENS.resourceMarkerLift;
    // The pins' own material is used whenever they are drawn over the scene, with the quieting on or off.
    const quieter = visualOn('pins');
    const quiet = quieter || (VIEW3D.visualTest.northStar && PINS.onTop) ? quietPins(icons) : null;

    for (const tile of tiles) {
      // `reveal` does not answer the question differently — it declines to ask
      // it. See `LensView.revealResources`: the tech gate is still the game's
      // rule, and the only viewer allowed past it is one that is not a seat.
      const id = reveal ? (tile.resource ?? null) : visibleResourceAt(state, playerId, tile);
      if (id === null) continue;
      // A town on the tile wears no pin. See the docblock: the *readout* still
      // answers, because that question is asked of the simulation and not of
      // this layer.
      if (cityAt(state, tile.col, tile.row)) continue;
      const centre = cellCenter(tile.col, tile.row);
      // The quieter pins (switch 6): smaller and faint on a hex this viewer has
      // already improved, since the work standing there already says it.
      const improved = quieter && tile.improvement !== undefined
        && state.cities.find(city => city.id === tileOwnerCityId(state, tile.col, tile.row))?.ownerId === playerId;
      // −z is up-screen and −x is left under this camera (see `atlasDecal`), so
      // subtracting both is "toward the tile's upper-left corner".
      const x = centre.x - LENS.resourceMarkerOffsetX;
      const z = centre.z - LENS.resourceMarkerOffset;
      const ground = tileTopY(tile);

      // The pin first, so a marker's own paper is drawn over the top of it in
      // the one bucket where draw order still decides anything.
      collector.add(
        geometry.resourceStem,
        [LENS.resourceStemColor],
        new Matrix4().compose(
          new Vector3(x, ground + LENS.glyphLift, z),
          upright,
          new Vector3(LENS.resourceStemRadius, lift, LENS.resourceStemRadius),
        ),
        { outlined: false },
      );
      collector.add(
        geometry.resourceMarkers[id],
        // No ink of its own: the disc *is* the texture. The colour list still has
        // to be something — see the same note on the unit badges.
        [],
        new Matrix4().compose(new Vector3(x, ground + lift, z), faceCamera, improved ? fadedDisc : disc),
        // A pin drawn over the scene also claims the readouts' place in the draw order, after every tree and building.
        { material: quiet ? (improved ? quiet.faded : quiet.normal) : icons.standingMaterial, ...(quiet && PINS.onTop ? { order: RENDER_ORDER.tileIcon } : {}) },
      );
    }
  }

  /**
   * **The recommended sites**: gilt corner ticks, and one to three pips.
   *
   * The user's ruling of 2026-11-21: "lets have settler recommendations also
   * use the corner ticks, with the advice panel". So a site wears the same mark
   * as a worker's recommended hex, with no pin and no banner. The best site's
   * ticks are heavier. The pips at the foot of the hex say how near the best
   * score a site is (`pipsFor`). The words are the advice panel's
   * (`src/ui/advicePanel.ts`), shown while the pointer rests on the hex.
   *
   * The list is the simulation's (`readSites`, over `explainSite`). This layer
   * draws it and decides nothing.
   *
   * The fog is asked twice. The reading gates on the seat's own chart. This
   * gates on `knowsCell`, the fog view being painted, so that a board painted
   * for another viewer draws no mark on black ground.
   */
  private addSettleMarkers(
    state: GameState,
    playerId: number,
    collector: InstanceCollector,
    levels: FogLevels,
  ): void {
    const sites = readSites(state, playerId);
    const best = sites[0]?.reading.total ?? 0;
    sites.forEach((candidate, rank) => {
      const tile = getTileAt(state.map, candidate.col, candidate.row);
      if (tile === undefined) return;
      if (!knowsCell(levels, state.map, tile.col, tile.row)) return;
      const centre = cellCenter(tile.col, tile.row), y = tileTopY(tile) + OVERLAY.lift;
      addCornerTicks(collector, centre.x, y, centre.z, { best: rank === 0 });
      addPips(collector, centre.x, y, centre.z, pipsFor(candidate.reading.total, best));
    });
  }

  /**
   * The settler lens: one flat tint on each hex that would take a city, and no
   * tint on a hex that would not.
   *
   * The user's ruling of 2026-11-21, on the marks of the second mocks: "could
   * we take inspiration from civ 6/7, and look at how they do their tile
   * highlighting? ... if we simplified the coloring in the way they do it'd be
   * easier." And before that: "i want the player to still be able to see at a
   * glance freshwater, coastal and illegal spots".
   *
   * So each legal land hex has one of three tints, all flat and each at one
   * strength:
   *
   *   - fresh water (`hasFreshWater`): a dark blue-green;
   *   - coast (`isCoastal`), with no fresh water: a sky blue;
   *   - neither: a straw yellow.
   *
   * A hex with fresh water and coast takes the fresh water tint, because that
   * is the better fact. The three differ in lightness as well as hue, so that a
   * colour-blind player can tell them apart.
   *
   * Land the rules refuse (`foundingErrorAt`, the reducer's own rule, asked
   * for the settler's owner) has a fourth tint, a light red, much weaker than
   * the three (the user, 2026-11-22: "could we add a red highlight on land
   * tiles that can't be settled on? just a light red tint, not as heavy as
   * before"). Water and mountains have no tint (`siteKindOf`).
   *
   * **This method is the fallback.** The painted board tints its own ground in
   * its shader, from `settlerGroundKinds` (`SET_BACK_PAINT` in
   * `paintedFogLook.ts`, "The tints"), and sets the refused land back a little.
   * That leaves no gap and no overlap where neighbours differ in height, and
   * the trees take the tint with the ground. The frozen toon board has no such
   * path, so it gets one decal a hex from here, at the hex's full size so that
   * neighbours meet edge to edge.
   *
   * The heavy crimson wash, the estuary ring and the luxury ring are gone.
   * Every resource the seat can name keeps its badge under this lens (the
   * user, 2026-11-22: "the settler screen should not hide bonus resources, or
   * other resources").
   *
   * Cost: nothing on the painted board (texels and one uniform). Here, four buckets of one instanced draw each.
   */
  private addSiteWash(
    state: GameState,
    playerId: number,
    tiles: readonly Tile[],
    collector: InstanceCollector,
    geometry: BoardGeometry,
  ): void {
    const identity = new Quaternion();
    const scale = new Vector3(1, 1, 1);
    const ink = { fresh: LENS.siteFreshColor, coast: LENS.siteCoastColor, dry: LENS.siteDryColor, refused: LENS.siteRefusedColor };
    const strength = { fresh: LENS.siteOpacity, coast: LENS.siteOpacity, dry: LENS.siteDryOpacity, refused: LENS.siteRefusedOpacity };
    for (const tile of tiles) {
      const kind = siteKindOf(state, playerId, tile);
      if (kind === null) continue;
      const centre = cellCenter(tile.col, tile.row);
      collector.add(
        geometry.territory,
        [ink[kind]],
        new Matrix4().compose(new Vector3(centre.x, tileTopY(tile) + OVERLAY.lift, centre.z), identity, scale),
        { onTop: true, opacity: strength[kind] },
      );
    }
  }

  /**
   * The faith wash: the tide, painted on the ground the towns it is pulling at
   * own.
   *
   * **The tide is a fact about towns, and this lens does not invent a second
   * one.** `pressureTotals` — the simulation's own fold of `explainPressure`, the
   * list the religion panel prints — is asked once per city, and every hex that
   * city owns takes its answer. There is no per-hex pressure rule anywhere in
   * this game and there must not be one here: a lens that painted its own idea
   * of the rules would be a promise the game breaks (see the module docblock),
   * and "how strongly is this faith pulling at that town" is exactly the
   * question a player is asking when they raise this.
   *
   * So **unclaimed ground gets nothing**, and that is honest rather than a gap:
   * the tide does not act on empty hexes, and a wash there would be inventing a
   * reading the sim has never taken. It is the settler lens's silence, one
   * subject over.
   *
   * The wash's ink is the pressing religion's **founder's** — never the tile
   * owner's — which is the whole information: a crimson wash over indigo
   * territory is Crimson's faith winning in Indigo's country, and that is a
   * sentence with no other way to be said on a board.
   *
   * Over it, three rings, and they answer three different questions:
   *
   *   holy site    the anchor. The strongest thing on the board and the only one
   *                a rival can take away (`docs/religion-v2.md`), so it is ringed
   *                tight and bright, in its own religion's ink. It is *ground*,
   *                and it survives on remembered hexes exactly as the site
   *                layer's ruins do — the improvement rule.
   *   follows      the town's own vote. The wash already says whose ground this
   *                is; it does not say whose *town* it is, and a player hunting
   *                for the cities that follow their faith among forty washed
   *                hexes is the gap the 2026-08-28 ruling closed. Strong ring,
   *                the founder's ink, drawn whenever `cityReligion` names a
   *                majority — which can differ from the wash's own "who is
   *                winning here" the instant a town is one convert from turning.
   *   pressed      the town has no majority yet but something is pulling at it.
   *                Faint ring, the ink of whichever faith's `pressureTotals` is
   *                highest here, so a quiet town about to turn is findable before
   *                it does.
   *
   * `follows` and `pressed` are asked of one town, not of one hex — a fact about
   * the city, ringed on the city's own tile — where the wash is a fact about
   * every hex the city owns. They can point at different founders on the same
   * town: a city can follow a fading faith while a stronger one presses it from
   * outside, and the ring says which is which where the wash alone could not.
   *
   * Fog gates the two city rings the way the faith hover card does
   * (`faithHoverReading` in `faithHover.ts`): a town on explored ground is
   * ringed whoever its faith names, in sight or not (the user's ruling of
   * 2026-11-27, `docs/flags.md` part F, which shows rival towns' religion on
   * the Spread chart out of sight too). Nothing is drawn for a town on ground
   * the seat has never explored.
   *
   * The sweep is hoisted the way the simulation hoists its own: `holySites` once
   * for the whole layer, and `pressureTotals` once per city rather than once per
   * hex. A build that asked per tile would be four thousand passes over forty
   * towns.
   */
  private addFaithWash(
    state: GameState,
    tiles: readonly Tile[],
    collector: InstanceCollector,
    geometry: BoardGeometry,
    levels: FogLevels,
  ): void {
    if (state.religions.length === 0) return;
    const identity = new Quaternion();
    const unit = new Vector3(1, 1, 1);
    const sites = holySites(state);

    const anchor = (tile: Tile): Vector3 => {
      const centre = cellCenter(tile.col, tile.row);
      return new Vector3(centre.x, tileTopY(tile) + OVERLAY.lift, centre.z);
    };

    // One fold per town, keyed by city id, and every hex that town owns reads
    // it. `state.tileOwner` is a parallel array over `map.tiles`, so the lookup
    // is by index and a tile already holds its own address.
    //
    // The city rings are folded in the same pass — `pressureTotals` is the
    // expensive half of both questions and this loop is the one place it is
    // asked per city rather than per hex or per ring.
    const dominant = new Map<number, { color: number; opacity: number }>();
    const rings = new Map<number, { religion: ReligionId; strong: boolean }>();
    for (const city of state.cities) {
      const totals = pressureTotals(state, city, sites);
      let best = -1;
      let most = 0;
      for (const religion of state.religions) {
        // Strictly greater, so a tie is broken by **founding order** — the one
        // order the state carries, and the same tie-break `convertCitizen` takes.
        const total = totals[religion.id] ?? 0;
        if (total > most) {
          best = religion.id;
          most = total;
        }
      }
      if (best >= 0 && most > 0) {
        const founder = state.religions[best]!.founderId;
        // The ramp: `faithMinOpacity` at a single point of pressure, `faithOpacity`
        // at `faithFullPressure` and no further. A floor rather than zero, because
        // a town one point from turning must be visible.
        const share = Math.min(1, most / Math.max(1, LENS.faithFullPressure));
        dominant.set(city.id, {
          color: playerColor(state, founder),
          opacity: LENS.faithMinOpacity + (LENS.faithOpacity - LENS.faithMinOpacity) * share,
        });
      }

      // The ring: the town's own majority if it has one — a fact about the city,
      // asked of the city, never derived from the wash's "who is winning"
      // — and failing that, whichever faith is pressing hardest, the same `best`
      // this loop already found.
      const follows = cityReligion(city);
      if (follows !== null) {
        rings.set(city.id, { religion: follows, strong: true });
      } else if (best >= 0 && most > 0) {
        rings.set(city.id, { religion: best, strong: false });
      }
    }

    for (const tile of tiles) {
      // `state.tileOwner` holds a **city** id, or null for unclaimed ground.
      const owner = state.tileOwner[tileIndex(state.map, tile.col, tile.row)];
      if (owner === undefined || owner === null) continue;
      const wash = dominant.get(owner);
      if (!wash) continue;
      collector.add(
        geometry.territory,
        [wash.color],
        new Matrix4().compose(anchor(tile), identity, unit),
        { onTop: true, opacity: wash.opacity },
      );
    }

    // The anchors. Ground, so the improvement rule: remembered hexes keep them.
    for (const site of sites) {
      if (!knowsCell(levels, state.map, site.col, site.row)) continue;
      const tile = getTileAt(state.map, site.col, site.row);
      if (!tile) continue;
      const religion = state.religions[site.religion];
      if (!religion) continue;
      collector.add(
        geometry.ring,
        [playerColor(state, religion.founderId)],
        new Matrix4().compose(
          anchor(tile),
          identity,
          new Vector3(LENS.faithSiteRingScale, 1, LENS.faithSiteRingScale),
        ),
        { onTop: true, opacity: LENS.faithSiteRingOpacity },
      );
    }

    // The city rings, on every town on explored ground. See the docblock
    // above and `faithHoverReading`, whose rule this mirrors.
    for (const city of state.cities) {
      const ring = rings.get(city.id);
      if (!ring) continue;
      if (!knowsCell(levels, state.map, city.col, city.row)) continue;
      const tile = getTileAt(state.map, city.col, city.row);
      if (!tile) continue;
      const religion = state.religions[ring.religion];
      if (!religion) continue;
      const scale = ring.strong ? LENS.faithFollowRingScale : LENS.faithPressedRingScale;
      const opacity = ring.strong ? LENS.faithFollowRingOpacity : LENS.faithPressedRingOpacity;
      collector.add(
        geometry.ring,
        [playerColor(state, religion.founderId)],
        new Matrix4().compose(anchor(tile), identity, new Vector3(scale, 1, scale)),
        { onTop: true, opacity },
      );
    }
  }

  /**
   * The explorer lens: corner ticks and a soft tint on each hex that matters
   * to an explorer.
   *
   * The user's ruling of 2026-11-21, on the mock with corner ticks and no
   * pins: "i like this one. Could we add a slight highlight, a bit more toned
   * down than what we had before. Could we also do a lighting effect to make
   * the ruins more obvious?"
   *
   * Two kinds of hex, and nothing else (the user, 2026-11-22: "the scouting
   * indicator is confusing, i'm not sure why thats there, explorer lens should
   * just highlight barb camps and ruins"):
   *
   *   - a discovery the seat can name (`tile.discovery`, which a claim deletes;
   *     gated by `seatSeesKind`, the site layer's own gate): gilt ticks, a gilt
   *     tint, and a still light (`addRuinLight`) so that it shows from far out;
   *   - a barbarian camp the seat has charted: heavy ticks in a bright red and
   *     a stronger red tint, and no light.
   *
   * The tint is `advice.tintOpacity`, well under the old wash
   * (`discoveryOpacity`, `campOpacity`), and the full ring is gone.
   *
   * The fog rule is the site layer's: this lens never marks a hex the board is
   * not drawing the thing on. Discoveries come through `resolveTiles`, camps
   * through `knowsCell` on the list they are stored in.
   */
  private addDiscoveryWash(
    state: GameState,
    tiles: readonly Tile[],
    collector: InstanceCollector,
    geometry: BoardGeometry,
    levels: FogLevels,
    viewerId: number | null,
    faceCamera: Quaternion,
  ): void {
    const identity = new Quaternion();
    const scale = new Vector3(ADVICE.tintScale, 1, ADVICE.tintScale);
    const marked = new Set<number>();

    const mark = (tile: Tile, color: number, opacity: number, style: TickStyle): Vector3 | null => {
      const cell = tileIndex(state.map, tile.col, tile.row);
      if (marked.has(cell)) return null;
      marked.add(cell);
      const centre = cellCenter(tile.col, tile.row);
      const at = new Vector3(centre.x, tileTopY(tile) + OVERLAY.lift, centre.z);
      collector.add(geometry.territory, [color], new Matrix4().compose(at, identity, scale), { onTop: true, opacity });
      addCornerTicks(collector, at.x, at.y, at.z, style);
      return at;
    };

    for (const tile of tiles) {
      if (tile.discovery === undefined) continue;
      if (!seatSeesKind(state, viewerId, tile.discovery)) continue;
      const at = mark(tile, LENS.discoveryColor, ADVICE.tintOpacity, {});
      if (at) addRuinLight(collector, at.x, at.y, at.z, faceCamera);
    }

    // Walked over `state.camps`, the list the site layer draws from, so the two
    // cannot disagree about which camps exist.
    for (const camp of state.camps) {
      if (!knowsCell(levels, state.map, camp.col, camp.row)) continue;
      const tile = getTileAt(state.map, camp.col, camp.row);
      // The camp's mark has the weight of the ruin's: a stronger tint and the heavy ticks, in the hostile colour, and no light.
      if (tile) mark(tile, LENS.campColor, ADVICE.campTintOpacity, { best: true, color: ADVICE.campTickColor });
    }

  }

  /**
   * Worker advice: corner ticks on the hexes the advice names, the best first
   * and heavier (`LensView.advice`). The words are the advice panel's.
   */
  private addAdviceTicks(state: GameState, cells: readonly CellRef[], collector: InstanceCollector, levels: FogLevels): void {
    cells.forEach((cell, rank) => {
      const tile = getTileAt(state.map, cell.col, cell.row);
      if (!tile || !knowsCell(levels, state.map, tile.col, tile.row)) return;
      const centre = cellCenter(tile.col, tile.row);
      addCornerTicks(collector, centre.x, tileTopY(tile) + OVERLAY.lift, centre.z, rank === 0 ? { best: true } : { pale: true });
    });
  }

  get drawCalls(): number {
    return this.drawCallCount;
  }

  dispose(): void {
    this.citizenMarks?.dispose();
    this.faintGlyphs?.dispose();
    this.quietGlyphs?.dispose();
    this.outline?.strips.forEach((strip) => strip.geometry.dispose());
    this.outline = null;
    for (const material of this.plaques.values()) { material?.map?.dispose(); material?.dispose(); }
    this.plaques.clear();
    this.plaqueQuad?.dispose();
    disposeInstancedGroup(this.group);
  }
}

/** One variant of the plaque: how the figures are laid out, what is behind them, and where they sit. */
export interface PlaqueStyle {
  /** `stack`: one row a yield, coins fanned. `column`: one row a yield, a coin and a figure. `row`: all in one row. `grid`: in columns. */
  layout: 'stack' | 'column' | 'row' | 'grid';
  back: PlaqueBack;
  /** Where the figures' centre sits, in hex radii down the screen from the hex's centre. The tag ignores it: its foot is at the centre. */
  offsetZ: number;
  /** Where a pinned hex's pin head sits on the backing. */
  pin: 'top' | 'left';
}

/** The plaque variant the data names (`territory.citizens.plaque.style`). An unknown name is the first variant. */
export function plaqueStyle(): PlaqueStyle {
  const spec = VIEW3D.territory.citizens.plaque;
  const styles = spec.styles as Record<string, PlaqueStyle>;
  return styles[spec.style] ?? styles.a!;
}

/** Where each yield's figures go, about the content's centre, and the size of the content. */
export interface PlaqueLayout {
  cells: { x: number; z: number; row: YieldRowLayout }[];
  width: number;
  depth: number;
}

/**
 * The layout of a city hex's yield figures, for one variant. `amounts` are the
 * yields that are not zero, in the game's order.
 *
 * One function for the four layouts, so that a variant is data and not a
 * second code path:
 *
 *   - `stack`: the board's own readout. One row a yield, the coins fanned, and
 *     a figure past `yieldStackMax`. The width follows the widest row.
 *   - `column`: one row a yield, always one coin and a figure. Every row has
 *     the same width, so the backing is the same width on every hex.
 *   - `row`: one coin and a figure for each yield, side by side. The height is
 *     the same on every hex.
 *   - `grid`: the same cells in `plaque.columns` columns.
 */
export function plaqueLayout(layout: PlaqueStyle['layout'], amounts: readonly number[]): PlaqueLayout {
  const spec = VIEW3D.territory.citizens.plaque, disc = yieldDiscWidth(), count = amounts.length;
  if (layout === 'stack') {
    const rows = amounts.map((amount) => yieldRowLayout(amount));
    return {
      cells: rows.map((row, i) => ({ x: 0, z: (i - (count - 1) / 2) * LENS.rowSpacing, row })),
      width: Math.max(0, ...rows.map((row) => yieldRowWidth(row))),
      depth: (count - 1) * LENS.rowSpacing + disc,
    };
  }
  const rows = amounts.map((amount) => numberedRowLayout(amount));
  const widths = rows.map((row) => yieldRowWidth(row)), widest = Math.max(0, ...widths);
  if (layout === 'column') {
    return { cells: rows.map((row, i) => ({ x: 0, z: (i - (count - 1) / 2) * LENS.rowSpacing, row })), width: widest, depth: (count - 1) * LENS.rowSpacing + disc };
  }
  const columns = layout === 'row' ? count : Math.min(count, Math.max(1, spec.columns));
  const lines = Math.ceil(count / columns), pitch = widest + spec.cellGap;
  if (layout === 'row') {
    // Each cell takes its own width, so a hex with one yield has a short bar and a hex with four has a long one.
    const total = widths.reduce((sum, w) => sum + w, 0) + spec.cellGap * (count - 1);
    let x = -total / 2;
    return { cells: rows.map((row, i) => { const at = x + widths[i]! / 2; x += widths[i]! + spec.cellGap; return { x: at, z: 0, row }; }), width: total, depth: disc };
  }
  return {
    cells: rows.map((row, i) => {
      const line = Math.floor(i / columns), inLine = Math.min(columns, count - line * columns), col = i % columns;
      return { x: (col - (inLine - 1) / 2) * pitch, z: (line - (lines - 1) / 2) * LENS.rowSpacing, row };
    }),
    width: columns * widest + (columns - 1) * spec.cellGap,
    depth: (lines - 1) * LENS.rowSpacing + disc,
  };
}

/**
 * Where the content's centre sits, down the screen from the hex's centre, in
 * board units. A tag stands above the centre with the tip of its foot on it.
 * Every other variant sits at its own fixed place.
 */
export function plaqueAnchor(style: PlaqueStyle, depth: number): number {
  const spec = VIEW3D.territory.citizens.plaque;
  if (style.back === 'tag') return -(depth / 2 + spec.padZ + spec.foot);
  return style.offsetZ * VIEW3D.board.hexRadius;
}

/** The width of one row as laid out: from the left edge of its first mark to the right edge of its last. */
export function yieldRowWidth(row: YieldRowLayout): number {
  const disc = yieldDiscWidth();
  let left = Infinity, right = -Infinity;
  for (const x of row.glyphs) { left = Math.min(left, x - disc / 2); right = Math.max(right, x + disc / 2); }
  for (const mark of row.figure) { left = Math.min(left, mark.x - mark.width / 2); right = Math.max(right, mark.x + mark.width / 2); }
  return right > left ? right - left : 0;
}

/** Where one row's marks sit along x, as offsets from the tile's centre. */
export interface YieldRowLayout {
  /** One centre per disc of the stack, left to right. A single entry when the
   * row has collapsed to a glyph and a count. */
  glyphs: number[];
  /** The marks that print the count, in the order they are drawn. Empty for a stack. */
  figure: FigureMark[];
}

/**
 * One mark of a yield's count: which cell of the tile atlas, where the centre
 * of its quad sits along x, and how wide the quad is. Every quad is
 * `numeralSize` deep.
 *
 *   - `numeral`: a digit on a disc, for a count from 5 to 9.
 *   - `numberChip`: one chip with the whole number on it, from 10 to 99.
 *   - `wideChip` and `bareDigit`: a three-digit chip with its leading digit,
 *     and the two digits printed over it after it.
 */
export interface FigureMark {
  set: 'numeral' | 'numberChip' | 'wideChip' | 'bareDigit';
  id: number;
  x: number;
  width: number;
}

/**
 * The largest count a chip prints. No hex comes near it, and a larger yield
 * prints as this rather than as a mark the atlas does not have.
 */
export const YIELD_FIGURE_MAX = 999;

/**
 * Bare digits are drawn after every chip's paper. Each atlas cell is its own
 * mesh, and meshes at one render order draw in the order their buckets were
 * first filled, so without this a wide chip collected later would cover the
 * digits of an earlier one. Between the figures and a pin head (`+0.5`).
 */
const BARE_DIGIT_ORDER = RENDER_ORDER.tileIcon + 0.25;

/**
 * The marks that print one count, centred on `centre` along x. Pure, like
 * `yieldRowLayout`, so a test can read the figure for any number.
 *
 * One digit is the numeral disc. Two digits are one chip. Three digits are the
 * wide chip with the leading digit and the other two printed over it, each at
 * its own place `numeralChipStep` apart, which is where the painter sets the
 * digits of a two-digit chip too (`drawNumberChipCell` in `badges3d.ts`).
 */
export function yieldFigure(amount: number, centre = 0): FigureMark[] {
  const value = Math.min(YIELD_FIGURE_MAX, Math.max(0, Math.round(amount)));
  const digits = digitsOf(value);
  const size = LENS.numeralSize;
  if (digits.length === 1) return [{ set: 'numeral', id: digits[0]!, x: centre, width: size }];
  if (digits.length === 2) return [{ set: 'numberChip', id: value, x: centre, width: size * numberChipSpan(2) }];
  const step = size * LENS.numeralChipStep;
  return [
    { set: 'wideChip', id: digits[0]!, x: centre, width: size * numberChipSpan(3) },
    ...digits.slice(1).map((digit, i): FigureMark => ({ set: 'bareDigit', id: digit, x: centre + i * step, width: size })),
  ];
}

/** The width of a count's figure: the chip's, which the bare digits of a three-digit chip stay inside. */
export function yieldFigureWidth(amount: number): number {
  return LENS.numeralSize * numberChipSpan(digitsOf(Math.min(YIELD_FIGURE_MAX, Math.max(0, Math.round(amount)))).length);
}

/** The board's quad for one figure mark. The arrays are indexed by the cell lists in `badges3d.ts`. */
export function figureShape(geometry: BoardGeometry, mark: FigureMark): BufferGeometry {
  switch (mark.set) {
    case 'numeral': return geometry.numerals[mark.id]!;
    case 'numberChip': return geometry.numberChips[NUMBER_CHIP_CELLS.indexOf(mark.id)]!;
    case 'wideChip': return geometry.wideChips[WIDE_CHIP_CELLS.indexOf(mark.id)]!;
    case 'bareDigit': return geometry.bareDigits[BARE_DIGIT_CELLS.indexOf(mark.id)]!;
  }
}

export function yieldDiscWidth(): number {
  return LENS.glyphSize * LENS.yieldDiscRadius * 2;
}

/**
 * One row of a tile's yield readout, laid out about x = 0.
 *
 * Pure arithmetic, and separated from the collecting for two reasons. It is the
 * half that decides whether the readout is legible — how far four coins overlap,
 * where the count sits beside its glyph — and it is the half a test can hold
 * still and read off, where instance matrices for an amount no real tile reaches
 * cannot be produced at all (nothing on this board makes five of one yield yet;
 * the day something does, this is already the code that will draw it).
 *
 * Two shapes, and the threshold between them is `yieldStackMax`:
 *
 *   1…max   a stack. Each disc steps `yieldStackStep` of its own *printed*
 *           diameter, so they overlap like fanned coins, and the run is centred
 *           as a whole.
 *   max+1…  one disc and the number, as a pair centred the same way. The
 *           number is one mark however many digits it has: a numeral disc
 *           for one digit, and a chip as wide as its digits for more
 *           (`yieldFigure`).
 */
export function yieldRowLayout(amount: number): YieldRowLayout {
  const disc = yieldDiscWidth();
  const count = Math.max(0, Math.round(amount));
  if (count === 0) return { glyphs: [], figure: [] };

  if (count <= LENS.yieldStackMax) {
    const step = disc * LENS.yieldStackStep;
    const glyphs: number[] = [];
    for (let i = 0; i < count; i++) glyphs.push((i - (count - 1) / 2) * step);
    return { glyphs, figure: [] };
  }

  return numberedRowLayout(count);
}

/** One coin and the amount as a figure, laid out about x = 0. What `yieldRowLayout` uses past `yieldStackMax`. */
export function numberedRowLayout(amount: number): YieldRowLayout {
  const disc = yieldDiscWidth();
  const count = Math.max(0, Math.round(amount));
  if (count === 0) return { glyphs: [], figure: [] };
  const chip = yieldFigureWidth(count);
  const width = disc + LENS.numeralGap + chip;
  const glyphX = -width / 2 + disc / 2;
  return { glyphs: [glyphX], figure: yieldFigure(count, glyphX + disc / 2 + LENS.numeralGap + chip / 2) };
}

/**
 * A cheap fingerprint of everything the faith lens draws.
 *
 * `signCities`' trick one subject over, and here for its stated reason: the
 * layer is instanced, so it has to be *told* when to rebuild, and a hash cannot
 * be forgotten the way a notification can. The tide moves in a phase nobody
 * calls this file from, and a lens showing last turn's converts would be the
 * quietest kind of wrong.
 *
 * Two things move the picture and both are here:
 *
 *   followers      what each town believes, which is the wash's colour and now
 *                  also the strong city ring's — a town's majority is exactly
 *                  what `cityReligion` reads off this same field. Folded per
 *                  religion **by id order** rather than by walking the object,
 *                  because `Object.keys` order is not an order the state
 *                  carries (hard rule 2, at the scale of a hash).
 *   pressureBank   how close each town is to turning, which is not drawn but is
 *                  the cheapest available proxy for "the tide moved at all" —
 *                  a town that banked pressure this turn without converting
 *                  anybody has still changed what the wash, and the faint
 *                  pressed ring, should say, because both are a function of
 *                  *pressure* and not of followers.
 *
 * What is deliberately **not** here is a fold of `pressureTotals` itself. That
 * is the expensive derivation this fingerprint exists to avoid running per
 * frame — a road built, a temple finished or a holy site pillaged moves it
 * without moving either of the two above, and each of those already moves a
 * fingerprint the renderer checks (`signRoadCells`, `signCities`,
 * `signImprovements`) and rebuilds the lens from. This one covers the tide's own
 * phase, which nothing else would.
 *
 * Proclamations used to be a third thing here — a decaying `ReligionPulse`
 * that pressed less every turn until it expired, so the fingerprint had to fold
 * the turn itself whenever one stood. The 2026-08-28 ruling made a proclamation
 * an instant lump banked straight into `pressureBank`, so that whole third of
 * this function is gone rather than kept idle: `pressureBank`'s own term
 * already covers what a proclamation does to the picture, and a fold that could
 * only ever contribute nothing would be a shape a future reader had to be told
 * to ignore.
 */
export function signReligion(state: GameState): number {
  let h = 2166136261 ^ state.religions.length;
  for (const city of state.cities) {
    const followers = city.followers;
    const bank = city.pressureBank;
    if (followers === undefined && bank === undefined) continue;
    h = Math.imul(h ^ city.id, 16777619);
    for (const religion of state.religions) {
      h = Math.imul(h ^ ((followers?.[religion.id] ?? 0) + 1), 16777619);
      // A bank may hold quarters of a point (a road's pressure), so it is
      // counted in quarters: XOR would drop the fraction.
      h = Math.imul(h ^ (Math.round((bank?.[religion.id] ?? 0) * 4) + 1), 16777619);
    }
  }
  return h >>> 0;
}

/** A positive integer's decimal digits, most significant first. */
function digitsOf(value: number): number[] {
  const digits = String(Math.max(0, Math.round(value))).split('').map(Number);
  return digits.length > 0 ? digits : [0];
}

/**
 * The tiles a lens covers: the named cells, or the whole map — minus anything
 * the local seat has never seen.
 *
 * Fog cuts every half of this layer at `hidden`, and none of them at `explored`.
 * That split is a decision per readout and it comes out the same way three
 * times, because all three of these answer questions about the *ground*:
 *
 *   yield glyphs      what does this hex make. Terrain is static, so a
 *                     remembered hex makes exactly what it made when it was
 *                     last looked at. Nothing is leaked by saying so.
 *   resource roundels the same argument: wheat does not walk away. (What a
 *                     player may be *told* about a resource is still the
 *                     technology question `visibleResourceAt` answers — two
 *                     independent gates, and a tile has to pass both.)
 *   the settler wash  where may a city go. This is the one with a leak in it,
 *                     and it is deliberate: validity is computed from live
 *                     truth, so a remembered hex that a rival has since claimed
 *                     or built next to reads as refused before this player could
 *                     know why. Civ does the same, the alternative is a lens
 *                     that recommends sites the reducer will refuse, and a lens
 *                     that disagrees with the command it advertises would be
 *                     worse than no lens (see the module docblock).
 *
 * Terra Incognita gets nothing at all, which needs no argument: there is no
 * ground there yet.
 */
function resolveTiles(
  map: GameMap,
  cells: readonly CellRef[] | null,
  levels: FogLevels,
): Tile[] {
  const tiles: Tile[] = [];
  if (!cells) {
    for (const tile of map.tiles) {
      if (knowsCell(levels, map, tile.col, tile.row)) tiles.push(tile);
    }
    return tiles;
  }
  for (const cell of cells) {
    const tile = getTileAt(map, cell.col, cell.row);
    if (tile && knowsCell(levels, map, tile.col, tile.row)) tiles.push(tile);
  }
  return tiles;
}

/**
 * The surface the UI requires of a map renderer.
 *
 * `src/ui/controls.ts` decides what a click *means* — select this unit, preview
 * that route, issue this order — and it must not care whether the board it is
 * driving is a stack of 2D canvases or a WebGL diorama. This interface is that
 * boundary, and it lives here, with the consumer, rather than beside either
 * implementation: the UI is what declares the contract, and both renderers
 * satisfy it.
 *
 * It is deliberately small. Everything a renderer offers *beyond* this — the 2D
 * renderer's grid toggle and terrain cache, the 3D renderer's shadow toggle and
 * look parameters — stays off the interface and is reached through the concrete
 * type by `main.ts`, which knows which renderer it built. Only the things input
 * handling genuinely needs are here.
 *
 * The 2D pipelines are frozen. `Renderer` satisfies this interface exactly as it
 * already was; the only change on that side was to import `HoverInfo` from here
 * instead of declaring it, so the two renderers speak about a hovered tile in
 * one vocabulary.
 */

import type { TileYield } from '../sim/terrainData';
import type { Hex } from '../sim/hex';
import type { Command } from '../sim/commands';
import type { Tile } from '../sim/map';
import type { GameState } from '../sim/state';
import type { UnitTypeId } from '../sim/unitData';
import type { GreatPersonId } from '../sim/greatPeopleData';

export interface CitizenReading extends CellRef {
  kind: 'worked' | 'pinned' | 'free';
  values: TileYield;
}

/** An offset cell. Structurally what the simulation calls a path waypoint. */
export interface CellRef {
  col: number;
  row: number;
}

/**
 * A hex a march comes to rest on at the end of a turn, and which turn that is —
 * what a renderer draws a **turn medallion** on.
 *
 * Handed to the board beside the route it belongs to (`setPathPreview`,
 * `setCommittedPath`) rather than worked out there, which is this interface's
 * one standing rule: the renderer is told what to draw and never why. Which
 * hexes those are is `pathTurnMarks` (`sim/pathfind.ts`) — the same loop, the
 * same purse and the same step price as the "~N turns" the unit sheet prints,
 * so the marks on the board and the number beside it cannot disagree.
 */
interface TurnMarkRef extends CellRef {
  /** Turns from now, counting `pathTurns`' way: the first rest is 1. */
  turn: number;
}

/**
 * A unit as it was the instant before it left the board.
 *
 * Everything the renderer needs to draw one more time — which piece, in whose
 * colour, standing where. It exists because a death animation outlives its
 * subject: by the time the topple starts, the unit is no longer in
 * `state.units` and cannot be looked up by id.
 */
export interface FallenUnit {
  id: number;
  type: UnitTypeId;
  ownerId: number;
  col: number;
  row: number;
  /** Keep a named person's family emblem after the sim removes the unit. */
  person?: GreatPersonId;
}

/** Where something on the board landed on screen, in viewport CSS pixels. */
export interface ScreenPoint {
  x: number;
  y: number;
  /** False when the point is far enough outside the viewport to be hidden. */
  onScreen: boolean;
}

/**
 * Which board-wide lens the player has up. `none` is the plain board.
 *
 * Declared here rather than beside the layer that draws it, for the reason the
 * whole file exists: the UI decides what the board should be showing, and a
 * renderer either implements the contract or does not. `src/render3d/lens3d.ts`
 * owns what each mode *looks* like.
 *
 * Two modes are questions a *piece* asks, and both are raised automatically when
 * one is picked up (see `effectiveLens` in `controls.ts`): `settler` is "where
 * should this go", `explorer` is "where is there something left to find". They
 * are exclusive of each other for the reason every mode is — a tile carries one
 * wash — and no unit is ever both, so the precedence between them has never had
 * to be exercised.
 *
 * The third is a question the *world* asks and no piece does: `faith` is "whose
 * argument is winning, and where" — the tide of religion, painted in the ink of
 * whoever founded the faith that is pressing. It is not raised by picking
 * anything up, because there is no religious piece a player carries around that
 * wants a board-wide answer; it is a lens a player *goes and asks for*, like a
 * strategic-view toggle in Civ.
 *
 * Yields and resources are deliberately *not* members. A lens answers "which of
 * these questions am I asking" and the modes are exclusive because a tile can
 * only carry one wash; the yield glyphs and the resource roundels sit on the
 * tile face and compete with nothing, so making either an exclusive mode meant a
 * player could not ask "where can a city go" and "what is on this ground" at the
 * same time — which is one question, asked twice. They are independent switches
 * on `LensView` instead.
 */
export type LensMode = 'none' | 'settler' | 'explorer' | 'faith';

/**
 * What the switches start at, before the player has touched anything.
 *
 * The resource roundels are on from the first frame, as they are in Civ V: a
 * board whose wheat and iron go unnamed until a menu is found is a board hiding
 * the one fact most opening decisions turn on. The yield glyphs stay off,
 * because they are a screenful of numerals over every hex, and that is something
 * a player asks for when they want it.
 */
export const LENS_DEFAULTS: { readonly yields: boolean; readonly resources: boolean } = {
  yields: false,
  resources: true,
};

/**
 * Which lens, over which tiles, through whose eyes — plus the two switches that
 * are not lenses.
 */
export interface LensView {
  /**
   * Set while a city screen is open. The board sets the ground the city does
   * not work back a little, gives each worked hex a warm rim, and replaces
   * the general yield overlay with the yields of that city's hexes. With
   * `manage` true (outside tile buying) it sets that ground back fully
   * and draws the outlines.
   */
  citizens?: {
    cityId: number;
    manage: boolean;
    /**
     * Set when no city screen is open and the pointer rests on this city: the
     * board shows the plaques of its worked hexes and no shade. 'only' shows
     * just those hexes' yields; 'over' is for a player who has the yields on,
     * and adds the plaques to what already shows.
     */
    hover?: 'only' | 'over';
    /**
     * True when a city screen is open and the player's own yields switch is
     * on. The worked hexes' scrim is then much stronger and a free hex's
     * figures are quieter, as they are on the main map under that switch.
     */
    lensOn?: boolean;
  };
  mode: LensMode;
  /**
   * Restrict the mode's wash to these cells, or `null` for the whole map.
   *
   * Only the wash: the glyphs and the roundels carry their own `yieldCells` and
   * `resourceCells`, because the three are independent and an open city panel
   * scopes one of them without touching the others.
   */
  cells: readonly CellRef[] | null;
  /**
   * Draw the resource roundels. Independent of `mode` — they may be up under any
   * lens, including `none`, and they start up (see `LENS_DEFAULTS`).
   *
   * *Which* resources get a roundel is not this flag's business: the renderer
   * asks the simulation what this seat may be told about, through
   * `visibleResourceAt`, so the board and the hover card cannot disagree.
   */
  resources: boolean;
  /**
   * Restrict the roundels to these cells, or `null` for the whole map.
   * Meaningless while `resources` is false.
   */
  resourceCells: readonly CellRef[] | null;
  /**
   * Draw the yield glyphs. Independent of `mode` — they may be up under any lens,
   * including `none`.
   *
   * The UI decides this from two sources it does not distinguish here: the
   * player's own toggle (the `Y` key and the switch in the lens menu), and the
   * automatic rule that an open city panel always shows the glyphs for the tiles
   * that city could work. The renderer is told only the answer.
   */
  yields: boolean;
  /**
   * Restrict the glyphs to these cells, or `null` for the whole map. Meaningless
   * while `yields` is false.
   *
   * This is what makes the automatic city-panel rule possible: opening a city
   * shows yields for its work radius *only*, which reads as "here is what this
   * city could work" rather than as the whole board lighting up.
   */
  yieldCells: readonly CellRef[] | null;
  /**
   * The hexes that worker advice names, best first, or nothing. Each wears
   * corner ticks, and the best one's are heavier. It is not a lens mode: the
   * ticks show under any lens while a worker is selected.
   */
  advice?: readonly CellRef[];
  /** Whose question it is. The settler lens judges ownership through it. */
  playerId: number;
  /**
   * Roundel **every** resource on the board, whatever `playerId` has researched.
   *
   * A view-level reveal and nothing more: the simulation is not asked a different
   * question and no player learns anything — `visibleResourceAt` still decides
   * what the *game* shows, and this flag simply says "do not ask it". The board
   * draws every prop for a viewer who is not a seat at all (`reveal3d.ts` veils
   * nothing when there is no seat); this is the roundels' half of the same
   * omniscience, for the same viewer.
   *
   * Off everywhere in the game, and it must stay off: the flag exists for the
   * mapgen inspection page (`mapgen.html`), which is an omniscient spectator
   * judging what the generator dealt and has no business being told that the
   * iron it placed is a secret. Any surface a *player* looks through leaves this
   * alone and lets the tech gate answer.
   */
  revealResources?: boolean;
}

/** What is under the cursor. */
export interface HoverInfo {
  tile: Tile;
  /**
   * Un-wrapped column under the cursor — which copy of the cylinder was hit.
   * The 2D renderer draws its highlight there directly; the 3D renderer draws
   * overlays in every copy and only reports it.
   */
  worldCol: number;
  row: number;
  axial: Hex;
}

/**
 * A screen over the board, by how much of the board it lets through
 * (`setCoverCheck`). `opaque`: the screen hides every pixel of it (the orders
 * screen, the Abacus, the landing). `dimmed`: the board shows through a dark
 * ground (the parchment sheets, the star chart), and the user accepted that
 * its motion stops there (`docs/flags.md`, "After rendering pass five").
 */
export type BoardCover = 'opaque' | 'dimmed';

export interface MapView {
  /** Visible tile values for the open city. Replaced when the lens updates. */
  readonly citizenReadings?: readonly CitizenReading[];

  dispose?(): void;
  /** Screen position (viewport CSS pixels) → hovered tile, or null off the map. */
  pick(screenX: number, screenY: number): HoverInfo | null;
  setHover(hover: HoverInfo | null): void;
  getHover(): HoverInfo | null;

  /**
   * Optional: the unit whose *badge* is under a screen position, or `null`.
   *
   * A second picking question, and a different one from `pick`. The tag floating
   * over a piece is what a player aims at when they mean "that unit" — it is the
   * part of a unit that is legible at game zoom, and it stands clear of the
   * ground the piece is on. So it is a click target everywhere on the board, and
   * it is the one gesture that still reaches a garrison while a city panel has
   * turned that city's own ground into a citizen board. See the precedence table
   * in `src/ui/controls.ts`.
   *
   * `playerId` is the seat asking, and only that seat's badges answer: a badge
   * is a way to select, and there is nothing to select on somebody else's piece.
   * A click on an enemy tag falls through to the ordinary tile contract, which
   * is what a click on the enemy piece under it has always done.
   *
   * Optional for the usual reason: it is a 3D feature and the 2D pipelines are
   * frozen, so `controls.ts` calls it as `renderer.pickUnitBadge?.(…)` and under
   * `?art=flat` selection is exactly the tile contract it always was.
   */
  projectUnitBadge?(unitId: number, playerId: number): { x: number; y: number; radius: number } | null;
  pickUnitBadge?(screenX: number, screenY: number, playerId: number): number | null;

  /** Visible owned model under the pointer, including its sculpted silhouette. */
  pickUnitModel?(screenX: number, screenY: number, playerId: number): number | null;

  /** A click and its final hover can share model hits while the board stays the same. */
  withReleaseModelPick?(release: () => void): void;
  /** Strengthens one unit's outline without rebuilding the board or army. */
  setHoveredUnitId?(unitId: number | null): void;

  /** The unit drawn with a selection marker, or `null`. */
  setSelectedUnitId(id: number | null): void;
  /** Tiles marked "you can move here this turn". */
  setReachable(cells: readonly CellRef[]): void;

  /**
   * Optional: tiles marked "you can attack this, this turn".
   *
   * A separate call from `setReachable` because they are separate questions —
   * a melee unit can attack a tile it could not walk to (something is standing
   * on it) and an archer can attack tiles far outside its movement entirely.
   * The UI decides which tiles by asking `previewCombat` per candidate, so the
   * tint marks exactly the attacks the reducer would accept.
   *
   * Optional, like every renderer-specific feature: the frozen 2D pipelines do
   * not draw it, and combat there still works from the cursor and the card.
   */
  setAttackable?(cells: readonly CellRef[]): void;
  /**
   * The route drawn under the cursor, start tile excluded.
   *
   * `marks` is the same route read as a schedule: one entry per turn of the
   * march, on the hex it comes to rest on, for the **turn medallions** the
   * ruling of 2026-09-08 asks for (`docs/flags.md` (bbb)). Second and optional
   * rather than a call of its own, because a route and where it stops each turn
   * are one answer to one question and two setters would be two ways for them
   * to fall out of step. A caller that omits it draws a route with no
   * medallions on it, which is what the frozen 2D pipeline does.
   */
  setPathPreview(cells: readonly CellRef[], marks?: readonly TurnMarkRef[]): void;

  /**
   * Optional: the route the selected unit has already *committed* to — the
   * waypoints of its stored order, which end-of-turn resolution will walk.
   *
   * A different thing from `setPathPreview` and it must not look like one: the
   * preview is a proposal that follows the cursor and disappears when it moves,
   * this is a decision already taken. Renderers draw it more quietly (see
   * `overlays.ts`: dimmer, smaller, and broken into a dashed run) so that the
   * two can be on screen together — which they are constantly, since hovering a
   * new destination for a marching unit shows exactly that comparison.
   *
   * `marks` is `setPathPreview`'s, one route over: where this piece will be at
   * the end of each turn it keeps walking. Drawn quieter than the preview's for
   * the route's own reason — a decision already taken is not a proposal.
   *
   * Optional for the usual reason: it is a 3D feature and the 2D pipelines are
   * frozen. Under `?art=flat` a marching unit's route simply is not drawn, and
   * the unit sheet still says where it is going.
   */
  setCommittedPath?(cells: readonly CellRef[], marks?: readonly TurnMarkRef[]): void;

  /**
   * Optional: the trade route under the cursor — the run a caravan would shuttle
   * if it were sent to the town being hovered.
   *
   * A third thing from `setPathPreview` and `setCommittedPath`, and it must not
   * look like either: a walk preview is "click and this piece goes there", a
   * committed path is "this piece is already going there", and this is "send
   * this caravan and it will run *this* for twenty turns, paying a town every
   * one of them". Renderers draw it in the gilt the world reserves for things
   * worth something, dashed like a road rather than solid like a march (see
   * `overlays.ts` and `OverlaySpec.routeColor`), so all three can be on screen
   * together — which they are, the moment somebody in send mode hovers a
   * candidate while a marching unit is selected.
   *
   * The cells are the whole route including its destination and excluding the
   * caravan's own tile, exactly as `setPathPreview` takes them, and `null`
   * clears it. Which cells those are is the interface's answer, asked of the
   * simulation's own pathfinder: the board is told *what to draw*, never *why*.
   *
   * Optional for the usual reason: it is a 3D feature and the 2D pipelines are
   * frozen. Under `?art=flat` a candidate town simply shows no preview, and the
   * send panel still says how far away it is.
   */
  previewRoute?(cells: readonly CellRef[] | null): void;

  /** Slides a piece along the tiles it just walked. Cosmetic; see `animation.ts`. */
  animateMove(unitId: number, from: CellRef, walked: readonly CellRef[]): void;

  /**
   * Optional: topples a piece that has just been killed.
   *
   * It takes a *description* of the dead unit rather than an id, and that is
   * forced by the architecture rather than chosen: the simulation removed the
   * unit before this is called, so there is nothing left to look up. Whoever
   * saw it die — `src/ui/controls.ts`, which captured the board before it
   * dispatched the attack — hands over what the piece looked like and where it
   * was standing.
   *
   * Cosmetic and powerless, exactly like `animateMove`: the state is already
   * final, and a dropped frame loses an effect rather than a unit.
   */
  animateDeath?(fallen: FallenUnit): void;

  /**
   * Optional: a one-time gilt glow on these pieces (Scientific batch S10).
   *
   * The caller is the turn hand-over in `controls.ts`, and the pieces are the
   * ones that gained a line trait in the turn that just resolved. A trait
   * changes no unit type, so nothing else on the board moves when a whole line
   * gains one, and the glow is how the player sees which pieces changed.
   *
   * Cosmetic and powerless, like `animateMove`: it reads nothing from the
   * state that the piece fingerprint does not already cover, and it does not
   * change the fingerprint. An id the board is not drawing (a piece in fog, or
   * one gone since) is skipped.
   *
   * Optional for the usual reason: the 2D pipelines are frozen.
   */
  glowUnits?(unitIds: readonly number[]): void;

  /** Snaps every in-flight piece to its real tile. Called before a new order. */
  skipAnimations(): void;

  /**
   * Optional: how much longer, in milliseconds, pieces already in flight keep
   * moving. `0` when the board is still.
   *
   * A *read* and nothing more — it starts nothing, promises nothing and may be
   * ignored. It exists because one caller has something to say that must not be
   * said over a walk in progress: End Turn animates the standing orders the
   * click resolved, and the turn card and the camera glide that follow would
   * otherwise land on top of them (see `endTurn` in `controls.ts`). Only the
   * renderer holds those clocks, so only the renderer can answer.
   *
   * Optional for the usual reason: the 2D pipelines are frozen. Absent, the
   * caller reads `0` and hands the turn over immediately, which is exactly the
   * behaviour those renderers have always had.
   */
  pendingAnimationMs?(): number;

  /** Points the renderer at a state; rebuilds whatever the change invalidated. */
  setGameState(state: GameState | null): void;
  /** Marks the view as needing a redraw. */
  invalidate(): void;
  /** Re-reads the viewport size. */
  resize(): void;

  /** A press can stay active between pointer events. Terrain preparation can resume after release. */
  setBoardPointerHeld?(held: boolean): void;
  panByScreen(dx: number, dy: number): void;
  /** Zooms by a multiplier about a screen point; > 1 zooms in. */
  zoomBy(factor: number, screenX: number, screenY: number): void;

  /** Optional: only the 2D renderer draws a hex grid to toggle. */
  toggleGrid?(): void;

  /**
   * Optional: brightens the selected unit's ring while move mode is armed.
   *
   * Move mode changes what the *next left click* will do, which is exactly the
   * kind of state a player will otherwise forget they are in. The crosshair
   * cursor and the context card both say so, and this is the third voice: the
   * piece that is about to be ordered looks ready to be ordered.
   *
   * Optional because it is a 3D feature and the 2D pipelines are frozen. Under
   * `?art=flat` move mode still works — it just shows in the cursor and the
   * card rather than on the board.
   */
  setMoveModeHighlight?(on: boolean): void;

  /**
   * Optional: marks the tiles a city's citizens work, and which of them the
   * player pinned there.
   *
   * `locked` is the honoured subset of `cells` — a pin on a tile the city
   * cannot currently work is not drawn, because there is no citizen on it to
   * mark. Renderers may ignore it entirely and draw every worked tile alike.
   *
   * Optional for the same reason `panToCells` is — it is a 3D feature, and the
   * 2D pipelines are frozen. A city panel opened under `?art=flat` simply gets
   * no dots on the board.
   */
  setWorkedTiles?(cells: readonly CellRef[], locked?: readonly CellRef[]): void;

  /**
   * Optional: marks the ground a city founded on the hovered hex would work —
   * the settler lens's hover preview, and an empty list whenever that lens is
   * down or the pointer is off the board.
   *
   * A *hover*-frequency call, unlike `setLens`: the UI recomputes it on every
   * mouse move and the renderer is expected to ignore an unchanged list, which
   * is why the cells are handed over rather than the hovered hex. Which tiles a
   * city works is a rules question (`workRadius`), and it is answered where
   * every other rules question in this file is — in the UI, against the
   * simulation — so a renderer never has to know the radius.
   *
   * Optional like `setWorkedTiles`, and for the same reason: the 2D pipelines
   * are frozen, and a settler picked up under `?art=flat` simply gets no
   * preview.
   */
  setSiteRadius?(cells: readonly CellRef[]): void;
  /** Marks cells affected by the action under the pointer or keyboard focus. */
  setActionPreview?(cells: readonly CellRef[]): void;

  /**
   * Optional: draws the board through one player's eyes — fog of war.
   *
   * `null` is an omniscient board, which is what the renderer starts at and what
   * the frozen 2D pipelines do forever.
   *
   * Whose eyes is a *UI* decision, exactly like `localPlayerId` (CLAUDE.md, hard
   * rule 3): the simulation is omniscient and keeps a visibility grid per player
   * (`state.visibility`), and this says which of those grids the board should be
   * masked by. So the renderer is told a seat and nothing else — not what is
   * hidden, not what changed, not why — and it reads the grid the sim already
   * maintains.
   *
   * Calling it is the seat-change gesture and it repaints the whole board. That
   * is per-instance work, never a rebuild (see `render3d/fog3d.ts`), and it is a
   * dev-harness action rather than something the product does.
   */
  setFogSeat?(playerId: number | null): void;

  /**
   * Optional: puts a lens over the board — see `LensView` and `lens3d.ts`.
   *
   * The UI decides *which* lens and over *which tiles*; the renderer only draws
   * it. Optional, like every other renderer-specific feature: under the frozen
   * 2D pipelines the lens menu still switches, and simply shows nothing.
   */
  setLens?(lens: LensView): void;

  /**
   * Optional: projects a tile to a screen position, the inverse of `pick`.
   *
   * This is what lets DOM elements — the city banners — be positioned over the
   * board. Only the 3D renderer implements it, so the banner overlay simply
   * does not appear under the frozen 2D renderers.
   *
   * `rise` lifts the projected point along world Y, and the default of nothing
   * is the tile's own top face. The city banner is the one caller that passes
   * anything (it hangs above the flagpole, clear of the pieces standing on the
   * hex — `cityBanners.ts`, "Where the plate hangs").
   */
  projectCell?(col: number, row: number, rise?: number): ScreenPoint | null;

  /** Architectural flag anchor for city banners; other labels use projectCell. */
  projectCityBanner?(col: number, row: number, rise?: number): ScreenPoint | null;
  /** Changes when the camera, viewport or city flag anchors can move a banner. */
  readonly cityBannerProjectionRevision?: number;
  /** CSS viewport height and zoom from the same projection as the labels. */
  readonly cityBannerView?: { readonly radius: number; readonly screenHeight: number };

  /**
   * Optional: a callback run after every frame the renderer actually draws.
   *
   * The banner overlay's heartbeat. It has to be driven by the renderer rather
   * than by its own `requestAnimationFrame` loop, because the whole point of
   * render-on-demand is that nothing runs per frame when nothing moved — and a
   * second loop repositioning DOM sixty times a second over a still board would
   * quietly undo that.
   */
  setFrameListener?(listener: (() => void) | null): void;

  /**
   * Optional: the page's answer to "is a screen over the board right now, and
   * what kind?" (`BoardCover`, or null for none). While one is up, the 3D
   * renderer does not draw the frames it would draw only for the board's
   * motion; each kind has its own setting, so the two can be switched apart.
   * Frames asked for by anything else are still drawn. The frozen 2D pipelines
   * have no motion frames and do not implement it.
   */
  setCoverCheck?(check: (() => BoardCover | null) | null): void;

  /**
   * Optional: brings a group of cells into view, centring on them.
   *
   * The UI calls this when the local seat changes, to show the player their own
   * pieces. `animate` asks for a smooth move; false means jump, and the caller
   * passes false when the viewer prefers reduced motion or when there is nothing
   * to transition *from* (a brand-new game).
   *
   * Optional because it is a 3D feature. The 2D pipelines are frozen and do not
   * implement it, so every call site is `renderer.panToCells?.(…)` and a seat
   * change under `?art=sprites` simply does not move the camera.
   */
  panToCells?(cells: readonly CellRef[], animate: boolean): void;

  /**
   * Optional: the boot camera move for a brand-new game (2026-08-30) — jumps
   * to a cell (the founder's, by `openingFocus`) and zooms in close, per
   * `camera.openingFrustum`. Called once, after the ordinary `panToCells` a fresh
   * `refresh()` already did, so it *replaces* that framing rather than
   * competing with it.
   *
   * Optional for the usual reason: it is a 3D feature and the 2D pipelines
   * are frozen, so a fresh game under `?art=flat` opens at its ordinary
   * whole-board framing instead.
   */
  focusOpening?(cell: CellRef): void;

  /**
   * Optional: pans **and** zooms to frame a group of cells — the "show me
   * this city's work radius" gesture that opening a city panel makes.
   *
   * Unlike `panToCells`, which deliberately leaves the zoom alone, this picks
   * whatever zoom shows the given cells with a little margin, exactly as
   * `fitToViewport` does for the whole board. It never widens the diorama's
   * normal zoom-out ceiling the way `fitToViewport` does, though — a work
   * radius is a handful of tiles, not a map, and letting the camera zoom out
   * past its usual band for one would look like a lurch rather than a frame.
   *
   * `animate` glides both together; false — reduced motion, or a fresh game
   * with nothing to transition from — jumps straight there. There is no
   * matching "un-frame": closing whatever asked for this leaves the camera
   * exactly where the player left it (see `src/ui/controls.ts`'s
   * `setOpenCity`), which is the ordinary Civ behaviour and the reason this
   * method has no counterpart called on close.
   *
   * Optional for the usual reason: it is a 3D feature and the 2D pipelines
   * are frozen, so a city opened under `?art=flat` simply does not move the
   * camera.
   */
  frameCells?(cells: readonly CellRef[], animate: boolean): void;

  /**
   * Optional: says which city's screen is open, so the board can wash down
   * everything outside that city's work radius — the city screen's vignette.
   *
   * `null` is "no city screen", and it is the whole of the close protocol. The
   * renderer is never told that a panel was dismissed, or how: the UI has one
   * derived answer to "which city is open" (`controls.openCity()`), this is that
   * answer, and it is passed on the same `refreshOverlays` sweep that already
   * refreshes the worked-tile dots and the lens. So Escape, a click on the
   * board, selecting a unit, switching seats, starting a new game and loading a
   * save all clear the wash without any of them knowing it exists — which is the
   * property a parallel "vignette on" flag would have quietly lost the first
   * time somebody added a seventh way to close the panel.
   *
   * `animate` has the same meaning it has on `frameCells`: the caller passes
   * false for reduced motion, and the wash lands instantly. The renderer is told
   * rather than asked, exactly as it is about every other motion in this
   * interface.
   *
   * Optional for the usual reason — it is a 3D feature, and the frozen 2D
   * pipelines simply have no wash.
   */
  setCityFocus?(cell: CellRef | null, animate: boolean): void;

  /**
   * Optional: told once per accepted command, for state a board fingerprint
   * cannot see moving.
   *
   * Everything else that keeps the yields lens honest — a farm's
   * `signImprovedCells`, a chop's `signFeatureCells`, a border's
   * `signTerritory` — is a fact about the *board*: some tile's improvement,
   * feature or owner actually changed, and the per-frame loop already
   * fingerprints those. A Statecraft card or a belief with a hex `pays`
   * effect changes what a hex *makes* without moving a single tile, improvement
   * or border, so no fingerprint stirs and the lens would keep showing last
   * turn's coins forever. `commit`, in `src/ui/controls.ts` — the one place a
   * command reaches the reducer — is the seam: it calls this once after every
   * *accepted* command (a rejection changes nothing, hard rule 1), and the
   * renderer updates the open yield overlay before the next draw if needed.
   * The command type lets the renderer reuse the overlay when a unit moves
   * across known ground and the standing yields stay the same.
   *
   * Optional for the usual reason — the 2D pipelines are frozen and have no
   * yields lens to keep honest.
   */
  noteStateChanged?(command?: Command['type']): void;
}

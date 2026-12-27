/**
 * The city labels floating over the board: name, size, when it grows, and what
 * is being built.
 *
 * DOM elements rather than geometry, and the reasons are the ones that always
 * decide this: text in WebGL means a font atlas, a texture upload per string and
 * a draw call per label, while a `<div>` is crisp at every zoom, respects the
 * user's font size, and can be clicked. The board is a diorama; the labels are
 * an interface *over* it, and they are allowed to look like one.
 *
 * Positioning
 * -----------
 * Each banner is absolutely positioned from `renderer.projectCell`, which is the
 * inverse of picking, and is repositioned by the renderer's frame listener —
 * never by a loop of its own. That is the whole trick that keeps this compatible
 * with render-on-demand: if the camera did not move, no frame was drawn, the
 * listener did not fire, and nothing here ran. A banner off the edge of the
 * viewport is hidden rather than left to stretch the page.
 *
 * The listener itself is *not* claimed here. There is one slot on the renderer
 * and, since the floating damage numbers arrived, more than one thing that
 * needs the beat — so `reposition` is exported and `main.ts`, which owns the
 * page, holds the slot and calls everybody who wants it.
 *
 * Two kinds of banner
 * -------------------
 * Your own cities are buttons: clicking one opens its panel. Everybody else's
 * are labels — name and size only, no production, no click.
 *
 * The growth ring
 * ---------------
 * The Civ staple, and the user's ruling of 2026-09-03 (`docs/flags.md`, "Batch:
 * city banner growth countdown", look re-ruled the same day): a town shows how
 * close its next citizen is as a **circular bar around the size figure** it
 * already prints. No icon and no second figure — the ring is drawn on the badge
 * that was already there, so the banner gains a reading and not a chip.
 *
 * Two arcs, and they are two different tenses:
 *
 *   the fill    the basket against the threshold — *what has been banked*, a
 *               fact about now, in the lifted food green.
 *   the ahead   what this turn's surplus would add on top of it, in the same
 *               green at low opacity — *what the next resolution does*, drawn
 *               beyond the fill and clamped at the rim, because a ring that
 *               wrapped would say a town is further from growing than it is.
 *
 * Three states fall out of the two arcs and one colour:
 *
 *   growing    both arcs, green. The pale one is the step the town takes when
 *              End Turn lands.
 *   stalled    the fill alone: nothing is being banked (a settler at the front
 *              of the queue, or a happiness deficit at the bottom of the
 *              ladder), so there is no step to draw. The ring simply stops.
 *   starving   the fill in the alarm ink, and no pale arc — the basket is
 *              *falling*, which is not a slower version of stalled but the
 *              opposite direction, and the one state on this banner worth
 *              flinching at.
 *
 * The turn count did not go away, it moved off the glass: `GrowthRing.label`
 * carries "grows in 3 turns" / "growth stalled" / "starving" as the badge's
 * tooltip and its accessible name. A ring is a *glance*, and the exact figure is
 * one hover (or one screen reader) away — which is also why the ring is drawn
 * with no text of its own to read out.
 *
 * It is your own cities' ring and nobody else's, which is production's rule
 * rather than the size's, and for production's reason: a rival's countdown is
 * that empire's food surplus read off tiles this seat cannot see, and a banner
 * is not a place to hand one seat another's ledger. The size on a rival's
 * banner is a thing you can *count* by looking; the turn to its next citizen is
 * not.
 *
 * The wound on the foot
 * ---------------------
 * The user, 2026-09-07 (`docs/flags.md`, "In flight right now", item ii): "we
 * need an hp bar for cities, maybe it can be integrated with the city banner".
 * It is integrated, and the whole of the design is that **a whole town has no
 * bar at all** — the piece's own rule (`hpBarFill` in `render3d/pieces.ts`
 * returns `null` at full health), taken as read rather than re-argued: a full
 * bar over every town on the map is forty pieces of furniture saying nothing,
 * and the reading a player needs is *which* of their towns is hurt, from across
 * the board, without opening one.
 *
 * Where it is drawn, precisely, so it can be judged on `flair.html`:
 *
 *   · a **channel** absolutely positioned inside the banner pill, on its foot —
 *     `bottom: 2px`, three pixels tall, rounded like the pill. It starts to the
 *     right of the size badge (`left: 33px`) rather than at the pill's left
 *     edge, because the badge is a 26px roundel in a 32px box and a bar run
 *     under it would cut across the seat's own tincture; it ends 11px short of
 *     the right edge, which is what clears the pill's 999px cap at that height.
 *     So the bar is a rule under the *name and the queue*, inside the plate,
 *     which is what "integrated with the banner" has to mean on a pill.
 *   · the channel's ground is parchment at a whisper — the growth ring's track
 *     ink exactly. The specimen's ink-outlined channel is for parchment ground;
 *     the banner's ground is ink, and an ink rim on ink is not a channel, it is
 *     nothing. One convention on this surface, and the ring already set it.
 *   · the fill is `hp / cityMaxHp` of the channel, in the **alarm ink** and only
 *     that ink. The board's bar carries a second, calmer colour above half
 *     because it is drawn on every hurt piece in a battle line and has to sort
 *     them; a banner shows one town, and the two other things on this pill that
 *     can change colour (the ring's green, the ring's alarm) are about food. A
 *     third hue here would be a third quantity to learn. Present-and-vermilion
 *     is the reading: this town is hurt.
 *   · the fill never draws as nothing (`min-width` in the stylesheet). That is
 *     `hpBarFillWidth`'s rule and its reason, one surface over: a town at the
 *     floor is a town that still stands, and an empty channel over a live city
 *     reads as a razed one.
 *
 * **Walls are not a second bar**, and that is the sim's ruling rather than a
 * layout choice: a town has one pool of hit points and its walls are *in* it
 * (`explainCityMaxHp` folds `combat.cityBaseHp` plus every `BuildingDef.cityHp`
 * into one figure). So a palisade lengthens the bar rather than adding a
 * segment to it, and the one state the three beats turn on — `cityBeatenDown`,
 * the floor a besieger cannot push past — is the bar sitting on its minimum. It
 * is said in words rather than drawn a second time: the hover reads "Walls down
 * · 1/115 hp" there and "84/115 hp" everywhere else, the same figures in the
 * same order as the city panel's own chip, so the glance and the panel cannot
 * disagree.
 *
 * The siege mark
 * --------------
 * The user, 2026-09-10 (`docs/flags.md` (gggg), mid-playtest): *"we need an icon
 * for when a city is under siege"*. U8 argued the opposite here — that a
 * condition belongs in the panel's sentence and the plate had carried enough —
 * and a day of play answered it: the sentence is behind a click, a siege is the
 * one condition a player has to notice *without* clicking, and the towns it
 * matters most about are the ones they are not looking at.
 *
 * The red gate stays beside the name. A gold spark follows it when a project
 * is active. A town can have several projects and be under siege at once.
 * The owner can read both conditions and the time left on each project.
 *
 * `underSiege` is derived and never stored, so the reading is a *field*: one
 * `siegeField` per owning empire, hoisted once for the whole sweep
 * (`visibleCityBanners`) exactly as a sim sweep hoists one, never one per
 * banner. And it is a signature term like every other thing this plate says, so
 * the DOM under a town is rewritten when a siege closes and when it lifts, and
 * at no other time — nothing here polls.
 *
 * Whose banners carry it: **every town in sight, yours and theirs**, which is
 * the wound's rule and its reason. The pieces that close a ring are pieces on
 * the board, and the board already draws every one of them this seat can see.
 *
 * The trading post mark
 * ---------------------
 * The user, 2026-12-26: *"connected icons give the benefit of giving the player
 * confidence that their cities are actually connected."* A small market stall
 * after the siege and celebration marks says that a town of yours is connected.
 * Your capital always has it. While your trading post is being established the
 * mark is faint and a ring fills round it. A town that is not connected has no
 * mark. On another empire's town the mark says that your established trading
 * post is there. The mark is only ever about this seat's own posts, so it shows
 * nothing about another seat's, and it stays when the town is out of sight.
 *
 * The panel keeps its sentence. A glance and a sentence are not a duplication:
 * the mark says *this town is cut off*, and the panel says what it is costing.
 * The 3D piece is untouched — a town's flag flies its seat and its faith, and a
 * condition that can change twice in three turns is not a thing to rebuild a
 * sculpt for.
 *
 * Whose banners carry one: **every town in sight, yours and theirs**. A
 * rival's countdown is that empire's food ledger read off tiles this seat
 * cannot see; a rival's hit points are a fact about a thing this seat is
 * looking at, and the board already draws exactly that bar over every hurt
 * *piece* on the map whoever owns it. A town out of sight has no bar: its
 * health is hidden with the pieces that would be fighting over it.
 *
 * The garrison row
 * ----------------
 * The user's ruling of 2026-09-09 (`docs/flags.md` (ooo), U8): *"I'm still
 * unhappy with the city banners and unit visibility. Is it difficult to have the
 * list of units in a city appear above the banner?"* — and it is not. The pieces
 * standing on a town's own hex are listed **above the plate** as a row of
 * roundels, one per piece, centred over the pill and overlapping its top edge by
 * a few pixels so the row reads as standing *in* the town (the user, 2026-09-10:
 * *"so it's clearer that the unit is 'in' the city"* — U8 shipped with a clear
 * gap, and a day of play said the gap read as floating). The U6 objection
 * (*"it makes it look like the unit is part of the city"*) was to a badge set
 * *into* the plate's face; a roundel resting on its edge is a piece at the gate,
 * not a field of the label, and the overlap is kept small for that reason
 * (`style.css`, `.city-banner-garrison`).
 *
 * Four passes came before it and each is worth a line, because the failures are
 * all the same failure. U4 hung a mark over the 3D flagpole and the plate
 * covered it. U5 set a roundel at the pill's fly and the user could not find it.
 * U6 moved it to the hoist and hid the piece's own tag — *part of the city*. U7
 * gave up on the plate carrying anything and lifted it above the pole so the
 * pieces' own 3D roundels could stand under it, and the pieces stayed invisible:
 * a tag forty pixels wide floating on a diorama is not a list, however correctly
 * it is placed. So the list is DOM, on the surface that is already an interface.
 *
 * What a roundel is, precisely:
 *
 *   the drawing   the atlas's own cell for that unit class, printed into a small
 *                 canvas (`ui/unitRoundels.ts`) — the same mark the board floats
 *                 over the piece, and the wild's red print for a wild one (the
 *                 user's V2 ruling). One drawing, two printers.
 *   the rim       the piece's **owner's** ink, which is the board's rule read off
 *                 `unitColor`: a captured town garrisoned by its captor shows the
 *                 captor's colour, because the row is about pieces and not about
 *                 the town under them.
 *   the wound     a hit bar under the roundel of a piece that is hurt, and under
 *                 nobody else's — `hpBarFill`'s rule, asked rather than restated,
 *                 so a wounded warrior and a wounded town appear and disappear by
 *                 one law. The pip floor is `hpBarFillWidth`'s, for its reason.
 *   the selection the piece in hand is ringed the way the board rings it:
 *                 `badges.selectedRimShade`, the same lift toward white.
 *   the press     a click selects that piece, through the one seam every other
 *                 way of aiming at a piece ends at (`controls.selectPiece`). Only
 *                 your own answer, which is `ownUnitsAt`'s rule.
 *
 * Past four it **fans** — the roundels overlap rather than widening a row that
 * would otherwise outgrow the plate it hangs over — and past eight the remainder
 * is a `+N` chip, which is the numeral the board's own stack marks stop at.
 *
 * The row is rebuilt off the board's own piece fingerprint (`signUnits`) and
 * never per frame: `refresh` re-walks the pieces only when that hash moves, and
 * the row's own signature term decides whether the DOM under one banner is
 * rewritten. The *projection* still runs per drawn frame, which is what the
 * plate has always done — see `reposition`.
 *
 * A town **out of sight** carries no row at all. Pieces are hidden out of
 * sight everywhere on the board, and the row is a list of pieces.
 *
 * Where the plate hangs
 * ---------------------
 * At the top of the flagpole, plus one dialled gap (`city.bannerClearance`) —
 * which is where it hung before U7 and where it hangs again. U7's rise cleared
 * everything a piece could float on that hex, because the pieces' own roundels
 * had to be legible *under* the plate; the row above the plate carries those
 * icons now, so there is nothing over the pole left to clear and the plate comes
 * back down to the town it is labelling. `tallestPieceRise` retired with the
 * arrangement it measured.
 *
 * `reposition` projects a point `BANNER_RISE` above the tile's top face rather
 * than the face itself (`projectCell`'s `rise`). A world rise and not a pixel
 * margin, which is the one part of U7 worth keeping: the plate's foot sits where
 * the camera says it sits at every zoom, where the `-46px` it replaced was right
 * at exactly one.
 *
 * Two states, since the ruling of 2026-11-27
 * ------------------------------------------
 * The user, 2026-11-27 (`docs/flags.md`, part F): "Lets not fade cities that
 * are out of view, the 'last seen' indicator is confusing and unneeded."
 *
 *   known       a town on a hex the local seat has explored (`townKnownTo`).
 *               The banner is read live from the town, in sight or not: its
 *               name, its owner and its size as they are now. Out of sight it
 *               is drawn the same way, with no fade and no mark, but it leaves
 *               out what the pieces would tell: the health bar, the garrison
 *               row and the siege mark.
 *   unknown     a town on ground the seat has never explored: no banner.
 *
 * Your own cities are always in sight (a city sees its own centre), so the
 * button half of this is untouched by fog.
 *
 * The open city has no banner
 * ----------------------------
 * While a city's screen is open, that city's own banner is missing — its name
 * already lives in the panel, and a label floating over the same ground the
 * panel is about would be the interface saying it twice, right where the panel
 * blocks the yield pips on the tiles just north of it.
 *
 * `hiddenCityId` (read from `CityBannersOptions.openCity` every `refresh()`,
 * never pushed in as an event) is the whole of that rule: whichever city that
 * returns is left out of the list built for this frame, full stop. Nothing
 * here asks *why* a screen is closed, so every way one closes — Escape, a
 * click-out, picking up a unit, the End Turn blocker landing on a different
 * city, a seat change, the city itself being captured or destroyed, a load or
 * a new game — brings the banner back for free the next time `refresh()` runs,
 * because the derived value simply stops naming it. An imperative
 * hide()/show() pair would have to be called from every one of those paths and
 * would drift the day a new one was added; a value re-read from the source of
 * truth cannot.
 */

import { independentAt } from '../sim/independents';
import { leaderBannerInk } from '../art/leaderBanners';
import {
  explainFoodCarried,
  growthSurplus,
  growthThreshold,
  queueItemName,
  turnsToBuild,
  turnsToFill,
} from '../sim/cities';
import { type SiegeField, cityBeatenDown, cityMaxHp, siegeField, underSiege } from '../sim/combat';
import type { Game } from '../sim/game';
import { tileIndex } from '../sim/map';
import { type ProjectId, isProjectId, projectDef } from '../sim/projectData';
import { keepsFestival, timedTurnsLeft } from '../sim/statecraft';
import { foldOnRevision, readCurrentTown } from '../sim/readings';
import { type CityReading, foldCity } from '../sim/yields/town';
import { type City, type GameState, type Unit, isBarbarian } from '../sim/state';
import { unitDef, unitHp, unitMaxHp } from '../sim/unitData';
// The empire's live share of a piece's maximum health — iron's ten points (R2).
import { unitHealthBonus } from '../sim/resourceEffects';
import { isVisibleTo, townKnownTo } from '../sim/visibility';
import { cityDisplayName } from './cityDisplay';
import { CITY_BANNER_MASK, cityMarkDataUri } from '../art/cityMarks';
import { cityHoldsPost, postTermTurns } from '../sim/routes';
import { connectionReading, connectionWords } from './tradeLines';
import { element } from './dom';
// A piece's rank and its chevrons (batch WC3), for the corner chip on a
// garrison roundel.
import { type RankId, rankName, rankOf } from '../sim/ranks';
import { rankMarkDataUri } from '../art/rankMarks';
import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { seatInks } from '../art/seatInks';
import { type BadgeClass, cssHex } from '../render3d/badges3d';
import { badgeClassFor } from '../render3d/board3d';
import { VIEW3D, shade } from '../render3d/lookData';
import { badgeIsSpent, hpBarFill, hpBarFillWidth, signUnits, unitColor } from '../render3d/pieces';
import { dressRoundel, roundelZoom } from './unitRoundels';
import type { MapView, ScreenPoint } from './mapView';

/** Keep names legible on the map and leave room for the models up close. */
export function cityBannerScale(radius: number): number {
  return Math.max(.68, Math.min(1.12, .94 * (VIEW3D.camera.openingFrustum / radius) ** .38));
}

interface CityBannersOptions {
  /** An element covering the viewport, above the canvas. */
  container: HTMLElement;
  renderer: MapView;
  getGame: () => Game;
  localPlayerId: () => number;
  /** Called when the player clicks one of their own banners. */
  onOpenCity: (cityId: number) => void;
  /** Opens the sheet of an independent town, for a press on its banner. */
  onOpenTown: (cityId: number) => void;
  /**
   * The city whose screen is open, or `null`.
   *
   * Read fresh at the top of every `refresh()` — see the module docblock's
   * "The open city has no banner" — rather than told imperatively, so this
   * module never has to special-case any of the ways a city screen closes.
   */
  openCity: () => City | null;
  /**
   * The pointer moved onto a banner, or off one (`null`).
   *
   * A banner is DOM floating *above* its city, so the board's own hover picking
   * never sees it — the tile under the cursor is whatever is behind the label.
   * This is how "hovering a city" still means the city when the pointer is on
   * its name rather than on its ground.
   */
  onHoverCity?: (cityId: number | null) => void;
  /**
   * The piece in hand, or `null` — read fresh every `refresh()`, exactly as the
   * open city is, so the ring on the row follows the selection with no event to
   * forget to send.
   */
  selectedUnitId?: () => number | null;
  /**
   * The player pressed a roundel in a town's garrison row: select that piece.
   *
   * The **unit** and not its tile, which is where this parts company with the
   * board's own badge (`selectOnTile` cycles a stack, because a fan of tags
   * round one hex centre gives the pointer no way to say which piece it meant).
   * A row is a list: the third roundel is the third piece, and a press on it
   * that selected the first would be the list lying about what it is. It still
   * ends at the one seam every other way of aiming at a piece ends at — see
   * `controls.selectPiece`, whose own rule decides which pieces answer at all.
   */
  onSelectPiece?: (unitId: number) => void;
  /** The named garrison icon under the pointer, sharing the board's outline. */
  onHoverPiece?: (unitId: number | null) => void;
}

export interface CityBanners {
  /**
   * Re-reads the cities: adds and removes banners, and rewrites their text.
   * Call after anything that could change a city; this repositions them too.
   */
  refresh(): void;
  /**
   * Moves every banner to where its city is on screen. Runs per drawn frame.
   *
   * Exposed rather than self-registered, because the renderer has exactly one
   * frame-listener slot (see `MapView.setFrameListener`) and there is now more
   * than one thing that wants the beat — the banners and the floating damage
   * numbers. Composition belongs to whoever owns the page, so `main.ts` holds
   * the slot and calls both. One listener, one owner, no subscription system.
   */
  reposition(): void;
  dispose(): void;
}

interface Banner {
  root: HTMLElement;
  /**
   * The seat's canton at the head of the plate: its charge, the field in the
   * owner's primary and the device in its secondary. One node, repainted when
   * the town changes hands — a captured town flies the new owner's banner, and
   * that is the only thing that ever moves it.
   */
  canton: HTMLElement;
  name: HTMLElement;
  /** The badge and its ring, one box: what carries the growth tooltip. */
  size: HTMLElement;
  pop: HTMLElement;
  ring: RingParts;
  /**
   * The yoke beside the name, drawn iff this town is a puppet. One node, shown
   * and hidden — building it per banner and toggling `hidden` is what every
   * other part of this card does, and a node created on demand would be a
   * fourth lifecycle in a file that has three.
   */
  yoke: HTMLElement;
  /**
   * The portcullis beside the name, drawn iff this town is cut off. The yoke's
   * lifecycle exactly — one node, shown and hidden. See "The siege mark".
   */
  siege: HTMLElement;
  celebration: HTMLElement;
  conditions: HTMLElement;
  /** This seat's trading post here. See "The trading post mark". */
  post: HTMLElement;
  /**
   * The torch beside the name, drawn iff this town is in unrest (batch WC1).
   * The yoke's lifecycle exactly. See `buildUnrestMark`.
   */
  unrest: HTMLElement;
  /** The channel on the banner's foot. See "The wound on the foot". */
  health: HealthParts;
  /**
   * The row of roundels above the plate. One box per banner, its children
   * rebuilt when the pieces standing in the town change — see "The garrison
   * row".
   */
  garrison: HTMLElement;
  production: HTMLElement;
  /** Last text written, so an unchanged banner is not rewritten every frame. */
  signature: string;
  col: number;
  row: number;
  screenX?: number;
  screenY?: number;
  screenScale?: number;
}

/**
 * What one banner should say, whoever it is about, in sight or not.
 *
 * A single shape for both, because the DOM element is the same element: a town
 * that slips out of sight loses its bar and its row rather than being torn
 * down and rebuilt somewhere else, or every banner on a contested frontier
 * would flicker as the fog breathed.
 */
interface BannerFacts {
  cityId: number;
  col: number;
  row: number;
  name: string;
  ownerId: number;
  /** The town is independent, and this is its patron's seat, or `null` without one. Absent for any other town. */
  independent?: { patron: number | null };
  /** The town's size now. */
  pop: string;
  /**
   * When the next citizen arrives, or `null` on a banner that has no business
   * saying: a rival's. See "The growth ring".
   */
  growth: GrowthRing | null;
  /**
   * The wound on the banner's foot, or `null` for a town that is whole — and
   * for a town out of sight. See "The wound on the foot". Not behind the `mine`
   * gate the ring and the queue sit behind: this is a fact about a thing this
   * seat is looking at, not the food ledger's kind of fact.
   */
  health: HealthBar | null;
  /**
   * What is standing on the town's own hex, or `null` for a hex with nothing on
   * it, and for a town out of sight, where pieces are hidden. See "The
   * garrison row".
   *
   * Outside the `mine` gate for the wound's reason exactly: a garrison in sight
   * is a thing this seat is *looking at*, and the board already draws every
   * piece it can see whoever owns it.
   */
  garrison: GarrisonRow | null;
  production: string;
  /**
   * True while this is **your** town and it is held as a puppet (`City.puppet`).
   *
   * The user's ruling of 2026-09-09, and the DOM half of it: the 3D banner flies
   * a yoke under the seat's charge (`CityLook.puppet`), and this is the same
   * mark beside the name, where the name actually is. "Which of my six towns are
   * puppets" is otherwise a question answered by opening six city panels.
   *
   * Behind the `mine` gate with the queue and the ring, not beside the health
   * bar: whether a rival's conquest has been annexed yet is a fact about the
   * inside of somebody else's empire, and this banner does not report those.
   */
  puppet: boolean;
  /**
   * The town is cut off — `underSiege`, read off a hoisted field. See "The
   * siege mark".
   *
   * Beside the wound rather than behind the `mine` gate, and for the wound's
   * reason: a ring of enemies round a town is a thing this seat is *looking
   * at*. False out of sight, where the pieces that make a siege are hidden.
   */
  besieged: boolean;
  /** Project timers belong to the owner, like the production estimate. */
  /** The city projects it celebrates. `turns` is `null` for a Festival it always celebrates. */
  celebrations: { project: ProjectId; turns: number | null }[];
  /** This seat's trading post here, or `null` for no mark. See "The trading post mark". */
  post: PostMark | null;
  /**
   * The town is in unrest — taken by force and not yet pacified (`City.unrest`,
   * batch WC1). The DOM half of the torch the board flies under the banner's
   * fly (`CityLook.unrest`).
   *
   * Outside the `mine` gate, and for the board's reason: the flag over every
   * town this seat knows of already flies the torch (`CityLook.unrest`), so the
   * label beside it says the same, in sight or not.
   */
  unrest: boolean;
  mine: boolean;
}

/**
 * The ring's own geometry, in the units of its `viewBox`.
 *
 * Here rather than in the stylesheet because the arcs are *drawn* from it — a
 * dash length is a fraction of the circumference, so JavaScript has to know the
 * radius — and a second copy in CSS is how a ring ends up with its stroke on a
 * different circle than its dashes were cut for. The stylesheet keeps the inks
 * and nothing else.
 *
 * The box is a hair wider than the size badge inside it (see
 * `.city-banner-size`), so the ring stands clear of the badge's rim rather than
 * doubling it. Exported for the one thing no assertion about either half alone
 * can catch: that the badge still *fits* inside the ring drawn around it.
 */
export const RING = { box: 26, radius: 11.5, width: 2.5 } as const;

/** The circumference the two dash patterns are cut from. */
const RING_CIRCUMFERENCE = 2 * Math.PI * RING.radius;

/** What a banner says about a town's next citizen. See "The growth ring". */
interface GrowthRing {
  /** 0…1 of the circle: the basket against the threshold, banked. */
  filled: number;
  /** 0…1 of the circle beyond `filled`: what this turn adds. Zero when nothing is. */
  ahead: number;
  /** The one state that takes the alarm ink. */
  starving: boolean;
  /** The turn count in plain words, for the tooltip and the screen reader. */
  label: string;
}

/**
 * The ring from what a town has banked, what it banks this turn and what it
 * owes: the arithmetic half, with no state and no DOM in it.
 *
 * Split from `cityGrowthRing` for `visibleCityBanners`' reason — the three
 * states are the part that can be quietly wrong on every banner at once, and
 * this way each of them is one assertion rather than a manufactured empire.
 *
 * Two rules do the work, and both are about not lying at the rim:
 *
 *   · **the ahead arc is clamped, not wrapped.** A town one turn from growing
 *     often banks more than it owes; drawn honestly that arc would run past
 *     twelve o'clock and start again, which reads as *further away*. It stops
 *     at the rim, and the tooltip says `Grows next turn`.
 *   · **a deficit draws no ahead arc at all.** There is no step forward to
 *     draw. The fill turns vermilion instead, which is the whole of the alarm.
 *
 * `turnsToFill` is the sim's own estimate and is asked rather than divided here,
 * exactly as the city panel's Growth line asks it: a ring promising a turn count
 * the panel disagrees with is worse than a ring with no count behind it. Its two
 * honest answers do the work — `0` when the basket already covers the threshold
 * (the citizen lands at the next resolution, whatever the surplus is doing),
 * `null` when nothing is being banked.
 */
export function growthRing(surplus: number, basket: number, threshold: number): GrowthRing {
  // A threshold of nothing is not reachable through `growthThreshold`, but a
  // hand-edited save is a thing and a division by zero would paint `NaN` dashes
  // — which SVG renders as no ring at all, silently, on every town.
  const filled = threshold <= 0 ? 1 : clamp01(basket / threshold);
  if (surplus < 0) return { filled, ahead: 0, starving: true, label: 'Starving' };
  const reached = threshold <= 0 ? 1 : clamp01((basket + surplus) / threshold);
  return {
    filled,
    ahead: Math.max(0, reached - filled),
    starving: false,
    label: growthWords(turnsToFill(threshold - basket, surplus)),
  };
}

/** A fraction of the circle: nothing before the start, nothing past the rim. */
function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * The countdown's words as the second clause of a sentence.
 *
 * `GrowthRing.label` is written as a line on its own — it is a tooltip, and a
 * tooltip is a sentence — so the badge's accessible name, which reads "Size 4 ·
 * grows in 3 turns", lowers its first letter rather than keeping a second
 * capital mid-line. One helper so the two readings cannot drift.
 */
function lower(words: string): string {
  return words.charAt(0).toLowerCase() + words.slice(1);
}

/** The countdown spoken: what the tooltip and the screen reader get. */
function growthWords(turns: number | null): string {
  if (turns === null) return 'Growth stalled';
  if (turns === 0) return 'Grows next turn';
  return `Grows in ${turns} ${turns === 1 ? 'turn' : 'turns'}`;
}

/**
 * One town's ring, read off the simulation.
 *
 * `growthSurplus` and not the subtraction, for the city panel's stated reason:
 * what a town banks is its harvest less what its citizens eat, less a settler at
 * the front of the queue, less whatever a happiness deficit takes — and the ring
 * must show the step the basket will actually take.
 */
export function cityGrowthRing(
  state: GameState,
  city: City,
  // The town's published list for this revision (`readCity`), when the caller
  // has it. Without it `growthSurplus` folds the whole town again, which on
  // every banner refresh was most of what the banners cost.
  quote?: CityReading,
  total = foldCity(state, city, [], undefined, quote),
): GrowthRing {
  return growthRing(
    growthSurplus(
      state,
      city,
      total,
      // Any other town a route touches comes through the memo too (batch DT18).
      explainFoodCarried(state, city, foldOnRevision(state)),
    ),
    city.foodBasket,
    growthThreshold(city.population),
  );
}

/** What a banner says about a town's hurt. See "The wound on the foot". */
interface HealthBar {
  /** 0…1 of the channel: the hit points still standing, against `cityMaxHp`. */
  filled: number;
  /**
   * The walls are down — `cityBeatenDown`, the floor a besieger cannot push a
   * town past and the predicate the three beats of an assault turn on. Not a
   * second drawing: it is what the hover's first clause says.
   */
  breached: boolean;
  /** The figures in plain words, for the tooltip and the screen reader. */
  label: string;
}

/**
 * The bar from a town's hit points against its maximum, or `null` for a town
 * with no bar to draw: the arithmetic half, with no state and no DOM in it.
 *
 * Split from `cityHealthBar` for `growthRing`'s reason exactly — the states are
 * the part that can be quietly wrong on every banner at once — and pure so the
 * gallery can drive it from a slider without a game running.
 *
 * `null` at full health is **the** rule of this bar and not an optimisation:
 * a banner at full health is the banner that shipped yesterday, and the reading
 * asked for is which towns are hurt. It is the piece's own rule (`hpBarFill`),
 * so a wounded town and a wounded warrior appear and disappear by one law.
 *
 * `breached` is passed in rather than derived from the two figures, because
 * "the walls are down" is a floor the simulation owns (`cityBeatenDown`) and a
 * banner that compared hit points against one of its own would be a second copy
 * of the rule the assault is resolved by.
 */
export function healthBar(hp: number, max: number, breached: boolean): HealthBar | null {
  // A maximum of nothing is not reachable through `cityMaxHp`, but a
  // hand-edited save is a thing and a division by zero paints a `NaN` width —
  // which the DOM resolves to no width at all, silently, on every hurt town.
  if (!(max > 0)) return null;
  const filled = clamp01(hp / max);
  if (filled >= 1) return null;
  // The panel's own chip, word for word (`renderBand`), so the glance and the
  // screen a click away cannot print the same town's toughness two ways. The
  // breach takes a clause in front of it rather than a colour of its own.
  const figures = `${hp}/${max} hp`;
  return { filled, breached, label: breached ? `Walls down · ${figures}` : figures };
}

/**
 * One town's bar, read off the simulation.
 *
 * `cityMaxHp` and not `combat.cityBaseHp`, which is the trap CLAUDE.md names:
 * a town's maximum is the base plus every wall it has built, and a bar measured
 * against the base would report a town with stone walls as wounded the day it
 * finished them.
 */
export function cityHealthBar(city: City, state?: GameState): HealthBar | null {
  return healthBar(city.hp, cityMaxHp(city, city, state), cityBeatenDown(city));
}

// --- the garrison row -------------------------------------------------------

/**
 * How long the row is allowed to get, and when it starts overlapping.
 *
 * Both are the user's ruling of 2026-09-09 (`docs/flags.md` (ooo)) rather than
 * numbers chosen here, and both are about the row staying a *glance*: four
 * roundels sit side by side over a plate whose own width is a town's name, five
 * would start to outgrow it, and past eight a player is counting rather than
 * reading — which is the point the board's own stack marks stop at too.
 */
export const GARRISON_ROW = { cap: 8, fanFrom: 4 } as const;

/** One piece in a town, as the row draws it. */
interface GarrisonPiece {
  unitId: number;
  /** The atlas cell its mark is printed from — `badgeClassFor`, the board's own. */
  badge: BadgeClass;
  ownerId: number;
  /** The wild's roundel is printed on red, mark inverted to bone (the V2 ruling). */
  wild: boolean;
  /** The rim's ink, as CSS: the *piece's owner's*, exactly as the board rims it. */
  ink: string;
  /**
   * How full its hit bar is, or `null` for a piece that is whole and draws none.
   * `hpBarFill`'s rule and its figure — never a second reading of a wound.
   */
  hurt: number | null;
  /** The piece in hand, which is ringed the way the board rings it. */
  selected: boolean;
  /** This seat may command it, so its roundel is a control. See `commandable`. */
  mine: boolean;
  /** The seat's own unit with nothing left to do this turn: drawn faint, as on the board (`badgeIsSpent`). */
  spent: boolean;
  /** What it is, in plain words, for the tooltip and the screen reader. */
  label: string;
  /**
   * Its rank, or `null` for a piece without one (batch WC3). The roundel wears
   * the rank's chevrons at its corner, as the board's badge does, because a
   * piece standing in a town has given its badge to this row.
   */
  rank: RankId | null;
}

/** A town's row: what it draws, whether it fans, and what it could not fit. */
interface GarrisonRow {
  /** In the stack's own order (`state.units`), capped at `GARRISON_ROW.cap`. */
  pieces: GarrisonPiece[];
  /** How many more are standing there than the row drew. Zero, or the `+N`. */
  more: number;
  /** True once the roundels overlap rather than standing apart. */
  fanned: boolean;
}

/**
 * Every unit standing on a town's own hex, by the tile that town stands on.
 *
 * One walk over the pieces rather than one walk per city, for `tileOwnerField`'s
 * reason a layer down: a map-wide question asked once per town is quadratic on
 * the boards this interface is meant to survive. Hoisted once per refresh and
 * handed to `visibleCityBanners`, exactly as a sweep hoists a field — and, since
 * U8, re-walked only when the board's own piece fingerprint moves (see
 * `createCityBanners`).
 *
 * `state.units` order throughout, which is the state's own and therefore the
 * order the board fans a stack in and the order a click cycles it in. A row that
 * sorted by strength would put the third roundel over the second piece.
 */
export function garrisonsByCell(state: GameState): Map<number, Unit[]> {
  const towns = new Set<number>();
  for (const city of state.cities) towns.add(tileIndex(state.map, city.col, city.row));
  const out = new Map<number, Unit[]>();
  for (const unit of state.units) {
    const cell = tileIndex(state.map, unit.col, unit.row);
    if (!towns.has(cell)) continue;
    const list = out.get(cell);
    if (list) list.push(unit);
    else out.set(cell, [unit]);
  }
  return out;
}

/**
 * Whether a press on this piece's roundel is a control for this seat.
 *
 * `ownUnitsAt`'s rule in `controls.ts`, read one surface over rather than
 * re-derived: your own piece, and not a caravan walking a route — a trader on
 * its route answers no orders at all (the user, 2026-09-06), so a roundel that
 * offered to pick one up would be offering an empty hand. A rival's roundel is
 * a reading and not a control, which is the `mine` rule this banner has always
 * kept for its buttons.
 */
export function commandable(unit: Unit, seat: number): boolean {
  return unit.ownerId === seat && unit.trade === undefined;
}

/**
 * One town's row, read off the pieces standing on its hex.
 *
 * The list is passed in rather than looked up, so the map-wide walk happens once
 * per refresh (see `garrisonsByCell`) and this stays a function of a stack.
 *
 * `null` for an empty hex, which is the health bar's rule and its reason: a row
 * of nothing over every quiet town on the map is forty pieces of furniture
 * saying nothing, and what a player needs to see from across the board is which
 * of their towns is *held*.
 */
export function garrisonRow(
  state: GameState,
  garrison: readonly Unit[],
  seat: number,
  selectedUnitId: number | null,
): GarrisonRow | null {
  if (garrison.length === 0) return null;
  const pieces: GarrisonPiece[] = [];
  for (const unit of garrison.slice(0, GARRISON_ROW.cap)) {
    const wild = isBarbarian(state, unit.ownerId);
    const bonus = unitHealthBonus(state, unit.ownerId);
    const hurt = hpBarFill(unit, bonus);
    const name = unitDef(unit.type).name;
    const selected = unit.id === selectedUnitId;
    // The board's own rim: `unitColor` rather than the player's raw colour, so a
    // caravan on a route reads as busy here exactly as it does out on the map.
    // The wild takes the parchment rim the board gives it — its ink is the disc
    // now, and a red ring round a red disc is a ring nobody sees.
    const rim = wild ? VIEW3D.badges.wildRimColor : unitColor(state, unit);
    const rank = rankOf(unit);
    // "Veteran Swordsman": the rank in front of the name, as the unit panel's
    // header line puts it under the name.
    const named = rank === null ? name : `${rankName(rank)} ${name}`;
    pieces.push({
      unitId: unit.id,
      badge: badgeClassFor(unit.type),
      ownerId: unit.ownerId,
      wild,
      ink: selected ? selectedRim(rim) : cssHex(rim),
      hurt,
      selected,
      mine: commandable(unit, seat),
      spent: badgeIsSpent(unit, seat),
      // The figures follow the town's own hover (`healthBar`): the same order,
      // the same words, one hover away from a drawing that is only a glance.
      label: hurt === null ? named : `${named} · ${unitHp(unit, bonus)}/${unitMaxHp(unit, bonus)} hp`,
      rank,
    });
  }
  return {
    pieces,
    more: Math.max(0, garrison.length - GARRISON_ROW.cap),
    fanned: garrison.length > GARRISON_ROW.fanFrom,
  };
}

/**
 * The rim a *selected* piece's roundel takes: the board's own lift toward white.
 *
 * `shade` at `badges.selectedRimShade`, which is the one line in `addBadge` that
 * says what a selection looks like on a badge. Asked rather than restated, so
 * the row and the board cannot mark the piece in hand two different ways.
 */
export function selectedRim(ink: number): string {
  return cssHex(shade(ink, VIEW3D.badges.selectedRimShade));
}

/**
 * What a known town's banner says, read live from the town.
 *
 * `inSight` is false for a town on explored ground the seat cannot see now. It
 * is drawn the same way, without the three things the pieces would tell: the
 * health bar, the garrison row and the siege mark.
 *
 * Production and its turn estimate are computed from the same functions the
 * city panel and the simulation use, so a banner can never promise a turn
 * count the panel disagrees with.
 */
function townFacts(
  state: GameState,
  city: City,
  mine: boolean,
  seat: number,
  garrison: readonly Unit[],
  selectedUnitId: number | null,
  besieged: () => boolean,
  inSight: boolean,
): BannerFacts {
  const facts: BannerFacts = {
    cityId: city.id,
    col: city.col,
    row: city.row,
    name: cityDisplayName(state, city),
    ownerId: city.ownerId,
    pop: `${city.population}`,
    growth: null,
    // Outside the `mine` gate, deliberately: a town's hurt is a fact about a
    // thing this seat is looking at, and the board already draws the same bar
    // over every hurt piece it can see whoever owns it. See "The wound on the
    // foot".
    health: inSight ? cityHealthBar(city, state) : null,
    // For the wound's reason: a garrison in sight is a thing this
    // seat is looking at. See "The garrison row".
    garrison: inSight ? garrisonRow(state, garrison, seat, selectedUnitId) : null,
    production: '',
    puppet: mine && city.puppet === true,
    // Read off the sweep's own field rather than asked here, so the whole
    // refresh builds one field per empire — see "The siege mark". Asked only
    // in sight, so a town out of sight builds no field.
    besieged: inSight && besieged(),
    celebrations: [],
    post: postMark(state, city, seat),
    // Presence of the record is the state. See `BannerFacts.unrest`.
    unrest: city.unrest !== undefined,
    mine,
  };
  const independent = independentAt(state, city.id);
  if (independent !== undefined) facts.independent = { patron: independent.patron ?? null };
  if (!mine) return facts;

  // A project stamps one timed entry per effect. Renewals replace all of
  // them together, so a single countdown per project covers every effect.
  for (const entry of city.timed ?? []) {
    if (!isProjectId(entry.card)) continue;
    const turns = timedTurnsLeft(state, entry);
    if (turns && !facts.celebrations.some(row => row.project === entry.card)) {
      facts.celebrations.push({ project: entry.card, turns });
    }
  }
  // The Joyous Entries: a Festival with no end turn, unless one with turns runs.
  if (!facts.celebrations.some(row => row.project === 'festival') && keepsFestival(state, city)) {
    facts.celebrations.push({ project: 'festival', turns: null });
  }
  const end = (row: { turns: number | null }): number => row.turns ?? Number.MAX_SAFE_INTEGER;
  facts.celebrations.sort((a, b) => end(a) - end(b));

  // The town's list, read once through the revision memo and shared by the
  // ring and the countdown below. Asked without it, each of the two folded the
  // whole town again on every banner refresh (about 5 to 9 ms a refresh for six
  // towns on a turn-100 Standard map), and `updatePanel` refreshes the banners
  // after every selection and command. Same fold, same figures.
  const { reading: quote, total } = readCurrentTown(state, city);
  // Yours only, on the far side of the `mine` gate it shares with production —
  // see "The growth ring".
  facts.growth = cityGrowthRing(state, city, quote, total);
  const item = city.queue[0];
  if (item) {
    // `turnsToBuild` at the front of the queue rather than the subtraction
    // spelled out here: it is the same arithmetic every other estimate in the
    // interface reads, and since the Age I rework it also knows that a
    // barracks fills the basket faster while a unit is at the front.
    const turns = turnsToBuild(state, city, item, 0, quote, total.production);
    const suffix = turns === null ? '' : ` · ${turns}t`;
    facts.production = `${queueItemName(item)}${suffix}`;
  } else {
    facts.production = 'idle';
  }
  return facts;
}

/**
 * Every banner that should be on screen: every town the seat knows of (see the
 * module docblock's "Two states"), asked of the simulation's own visibility
 * rather than re-derived here, plus one further exclusion: `hiddenCityId`'s
 * banner is left out, because its name is on a panel instead (see "The open
 * city has no banner").
 *
 * Exported and pure — `state`, `seat` and `hiddenCityId` are plain arguments
 * rather than closures — so the derivation can be pinned by a test with no
 * renderer, no `container`, and no DOM.
 *
 * The last two arguments are the garrison row's, and both default to the honest
 * answer for a caller that has none: nothing selected, and the walk done here.
 * The live surface passes its own **cached** walk (see `createCityBanners`),
 * which is the whole of "the row rebuilds off `signUnits`".
 */
export function visibleCityBanners(
  state: GameState,
  seat: number,
  hiddenCityId: number | null,
  selectedUnitId: number | null = null,
  garrisons: ReadonlyMap<number, Unit[]> = garrisonsByCell(state),
): BannerFacts[] {
  const facts: BannerFacts[] = [];
  // One siege field per empire that owns a banner on screen, built the first
  // time one of its towns is asked about and kept for the rest of the sweep —
  // `tileOwnerField`'s bargain, one surface up. `underSiege` is derived from
  // where every army stands, so asking it per banner would flood the map once
  // per label. Lifetime: this call.
  const fields = new Map<number, SiegeField>();
  const besieged = (city: City): boolean => {
    let field = fields.get(city.ownerId);
    if (field === undefined) {
      field = siegeField(state, city.ownerId);
      fields.set(city.ownerId, field);
    }
    return underSiege(state, city, field);
  };

  for (const city of state.cities) {
    if (!townKnownTo(state, seat, city)) continue;
    if (city.id === hiddenCityId) continue;
    facts.push(
      townFacts(
        state,
        city,
        city.ownerId === seat,
        seat,
        garrisons.get(tileIndex(state.map, city.col, city.row)) ?? [],
        selectedUnitId,
        () => besieged(city),
        isVisibleTo(state, seat, city.col, city.row),
      ),
    );
  }
  return facts;
}

/** The three circles of one ring, kept so a repaint is two attribute writes. */
interface RingParts {
  svg: SVGSVGElement;
  ahead: SVGCircleElement;
  fill: SVGCircleElement;
}

/**
 * The ring as elements: a track, the pale arc, the banked arc — in that order,
 * so the fill is painted last and a rounding overlap never eats into it.
 *
 * SVG rather than a conic gradient, for two reasons that both come from what
 * this has to do: an arc that *starts* partway round the circle (the pale one
 * begins where the fill ends) is one `stroke-dashoffset` here and a hand-built
 * multi-stop gradient string there, and a stroked circle is antialiased on a
 * curve while a conic gradient's edges stair-step at this size.
 *
 * Built once per banner and never rebuilt: a repaint writes dash lengths onto
 * the two circles, which is the same discipline the text half of this module
 * has always kept.
 */
function buildRing(): RingParts {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'city-banner-ring');
  svg.setAttribute('viewBox', `0 0 ${RING.box} ${RING.box}`);
  // Decoration: the words it stands for are the badge's accessible name, and a
  // reader that announced the drawing too would say the town twice.
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const circle = (role: string): SVGCircleElement => {
    const node = document.createElementNS(NS, 'circle');
    node.setAttribute('class', `city-banner-ring-${role}`);
    node.setAttribute('cx', `${RING.box / 2}`);
    node.setAttribute('cy', `${RING.box / 2}`);
    node.setAttribute('r', `${RING.radius}`);
    node.setAttribute('fill', 'none');
    node.setAttribute('stroke-width', `${RING.width}`);
    return node;
  };

  const track = circle('track');
  const ahead = circle('ahead');
  const fill = circle('fill');
  svg.append(track, ahead, fill);
  return { svg, ahead, fill };
}

/**
 * Paints one arc: `span` of the circle, starting `from` (both 0…1).
 *
 * A dash pattern of "as much as the arc, then the whole circle" leaves exactly
 * one run of ink; a negative offset walks its start round to where the previous
 * arc stopped. Rounded to a hundredth of a unit, because a dash length carried
 * to the fifteenth decimal place is a longer attribute string than the whole
 * element and moves nothing.
 */
function paintArc(circle: SVGCircleElement, span: number, from: number): void {
  const length = span * RING_CIRCUMFERENCE;
  circle.setAttribute('stroke-dasharray', `${length.toFixed(2)} ${RING_CIRCUMFERENCE.toFixed(2)}`);
  circle.setAttribute('stroke-dashoffset', `${(-from * RING_CIRCUMFERENCE).toFixed(2)}`);
}

/** The channel and the ink in it, kept so a repaint is one width write. */
export interface HealthParts {
  root: HTMLElement;
  fill: HTMLElement;
}

/**
 * The bar as elements: a channel with one fill in it, built once per banner and
 * never rebuilt — the ring's discipline, and the text half's before it.
 *
 * Exported with its painter so `flair.html` can show the real bar rather than a
 * drawing of one. That is the cabinet's standing bargain (`flairGallery/main.ts`,
 * "Nothing is reproduced"): the gallery may lay this out and give it a ground,
 * and it may not own a second copy of what a width means.
 */
export function buildHealthBar(): HealthParts {
  const root = document.createElement('div');
  root.className = 'city-banner-health';
  const fill = document.createElement('span');
  fill.className = 'city-banner-health-fill';
  root.append(fill);
  return { root, fill };
}

/**
 * Paints one bar, or takes it away.
 *
 * The width is a **percentage of the channel** rather than a pixel count,
 * because the channel is as wide as the banner is and a banner is as wide as
 * its town's name: a fraction resolved in CSS cannot go stale when a city is
 * renamed or its queue changes length. Rounded to a hundredth of a percent for
 * `paintArc`'s reason — a width carried to the fifteenth decimal place is a
 * longer string than the element and moves nothing.
 *
 * `display` and not the `hidden` attribute, for the size box's reason: the
 * stylesheet gives this element a `display` of its own and an author rule
 * outranks `[hidden]`.
 */
export function paintHealthBar(parts: HealthParts, bar: HealthBar | null): void {
  parts.root.style.display = bar === null ? 'none' : '';
  if (bar === null) {
    parts.root.removeAttribute('title');
    parts.root.removeAttribute('role');
    parts.root.removeAttribute('aria-label');
    return;
  }
  parts.fill.style.width = `${(bar.filled * 100).toFixed(2)}%`;
  // The drawing is a glance and the figures are one hover away — the ring's
  // bargain. `role="img"` is what makes a label on a plain element reliably its
  // accessible *name* rather than a hint some readers drop.
  parts.root.title = bar.label;
  parts.root.setAttribute('role', 'img');
  parts.root.setAttribute('aria-label', bar.label);
}

// --- the siege mark ---------------------------------------------------------

/**
 * What the mark is called, everywhere it is said.
 *
 * One string rather than two, for the growth label's reason: the hover, the
 * accessible name and the gallery's caption are the same words, so a rename is
 * one edit and the surfaces cannot drift. Plain, and about the town rather than
 * about the rules that produced it — "cut off" and "blockaded" are both true and
 * neither is what a player would say.
 */
const SIEGE_WORDS = 'Under siege';

const CELEBRATION_WORDS = 'Celebrating';

function conditionMark(kind: keyof typeof CITY_BANNER_MASK, label: string): HTMLElement {
  const mark = element('span', `city-banner-${kind}`);
  mark.style.setProperty('--condition-mark', CITY_BANNER_MASK[kind]);
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', label);
  mark.title = label;
  mark.hidden = true;
  return mark;
}

export function buildSiegeMark(): HTMLElement {
  return conditionMark('siege', SIEGE_WORDS);
}

export function buildCelebrationMark(): HTMLElement {
  return conditionMark('celebration', CELEBRATION_WORDS);
}

export function paintSiegeMark(mark: HTMLElement, besieged: boolean): void {
  mark.hidden = !besieged;
}

/** The two icons share a label so a siege never hides a celebration. */
function paintConditions(banner: Banner, facts: BannerFacts): void {
  const { conditions, siege, celebration } = banner;
  celebration.hidden = !facts.celebrations.length;
  conditions.replaceChildren();
  conditions.hidden = siege.hidden && celebration.hidden;
  for (const mark of [siege, celebration]) {
    if (mark.hidden) {
      mark.removeAttribute('tabindex');
      mark.removeAttribute('aria-describedby');
    } else {
      mark.removeAttribute('title');
      mark.tabIndex = 0;
      mark.setAttribute('aria-describedby', conditions.id);
    }
  }
  if (conditions.hidden) return;
  if (facts.besieged) {
    const warning = element('strong', 'city-siege-heading', SIEGE_WORDS);
    warning.style.setProperty('--condition-mark', CITY_BANNER_MASK.siege);
    conditions.append(warning);
  }
  if (celebration.hidden) return;
  const heading = element('strong', 'city-celebration-heading', CELEBRATION_WORDS);
  heading.style.setProperty('--condition-mark', CITY_BANNER_MASK.celebration);
  conditions.append(heading);
  for (const { project, turns } of facts.celebrations) {
    const line = element('span', 'city-celebration-row', projectDef(project).name);
    line.append(element('b', '', turns === null ? 'always' : `${turns} ${turns === 1 ? 'turn' : 'turns'}`));
    conditions.append(line);
  }
}

/** Only measure the banner the player inspects. The map clips its labels
 * at the top bar and both sides, and scales banners as the camera moves. */
function placeConditions(root: HTMLElement, tip: HTMLElement, container: HTMLElement): void {
  if (tip.hidden) return;
  const bounds = container.getBoundingClientRect();
  const { left, top, width } = root.getBoundingClientRect();
  if (!width) return;
  const scale = width / root.offsetWidth;
  const middle = left + width / 2;
  const margin = tip.offsetWidth * scale / 2 + 8;
  const x = Math.max(bounds.left + margin, Math.min(middle, bounds.right - margin));
  tip.style.setProperty('--offset', `${(x - middle) / scale}px`);
  tip.classList.toggle('is-below', top - bounds.top < (tip.offsetHeight + 40) * scale);
}

// --- the trading post mark --------------------------------------------------

/** What the trading post mark says. See "The trading post mark". */
export interface PostMark {
  /** How much of the term has passed, from 0 to 1. At 1 the post is established and there is no ring. */
  filled: number;
  words: string;
}

/** The mark for this seat on this town, or `null` for none. */
export function postMark(state: GameState, city: City, seat: number): PostMark | null {
  const reading = connectionReading(state, city, seat);
  if (reading === null) return cityHoldsPost(state, city, seat) ? { filled: 1, words: 'Your trading post' } : null;
  switch (reading.status) {
    case 'capital':
      return { filled: 1, words: 'Your capital is always connected' };
    case 'connected':
      return { filled: 1, words: 'Connected: your trading post is established' };
    case 'connecting':
      return { filled: 1 - reading.turnsLeft / postTermTurns(), words: connectionWords(reading) };
    case 'apart':
      return null;
  }
}

/** The mark as an element, hidden until the town has one. Exported for `flair.html`. */
export function buildPostMark(): HTMLElement {
  return conditionMark('post', '');
}

export function paintPostMark(mark: HTMLElement, post: PostMark | null): void {
  mark.hidden = post === null;
  if (post === null) return;
  mark.classList.toggle('is-growing', post.filled < 1);
  mark.style.setProperty('--post-filled', post.filled.toFixed(3));
  mark.title = post.words;
  mark.setAttribute('aria-label', post.words);
}

// --- the unrest mark --------------------------------------------------------

/**
 * What the unrest mark is called, everywhere it is said: the hover, the
 * accessible name and the gallery's caption. `SIEGE_WORDS`' reason.
 */
const UNREST_WORDS = 'In unrest';

/**
 * The torch as an element, hidden until the town falls into unrest (batch WC1,
 * `docs/flags.md` (rrrrrr) part 1: *"an unrest mark on the town's banner"*).
 *
 * The yoke's construction and the siege mark's (`cityMarkDataUri`, a mask in
 * one colour), because the three are sentences in one alphabet on one plate. It
 * wears the plate's own ink at full strength: unrest is a standing condition
 * like the yoke rather than the emergency the siege mark's alarm ink is for,
 * but it is a condition the owner has something to do about, so it does not
 * whisper. The words are on the hover, and the city panel says the rest.
 *
 * Exported with its painter so `flair.html` can show the real mark.
 */
export function buildUnrestMark(): HTMLElement {
  const mark = document.createElement('span');
  mark.className = 'city-banner-unrest';
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', UNREST_WORDS);
  mark.title = `${UNREST_WORDS} — it makes no production, science or culture until it is pacified`;
  mark.style.setProperty('--unrest-mark', `url("${cityMarkDataUri('unrest')}")`);
  mark.hidden = true;
  return mark;
}

/** Shows the mark, or takes it away. Presence is the whole of its state. */
export function paintUnrestMark(mark: HTMLElement, unrest: boolean): void {
  mark.hidden = !unrest;
}

// --- the garrison row, as elements ------------------------------------------

/**
 * The row as an element: an empty box, built once per banner and filled when the
 * pieces standing in the town change.
 *
 * Exported with its painter so `flair.html` can show the real row rather than a
 * drawing of one. That is the cabinet's standing bargain (`flairGallery/main.ts`,
 * "Nothing is reproduced"): the gallery may lay this out and give it a ground,
 * and it may not own a second copy of what a roundel, a fan or a `+N` means.
 */
export function buildGarrisonRow(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'city-banner-garrison';
  // The zoom that makes the printed cell's *paper* fill the element it is worn
  // on, written once per row from the atlas's own overlap rather than typed into
  // the stylesheet. See `roundelZoom`.
  root.style.setProperty('--roundel-zoom', `${(roundelZoom() * 100).toFixed(2)}%`);
  // How faint a spent unit's roundel is: the board's own figure.
  root.style.setProperty('--roundel-spent', String(VIEW3D.badges.spentOpacity));
  return root;
}

/**
 * Paints one row, or takes it away.
 *
 * **Rebuilt wholesale**, which is the one place this module does that and is
 * exactly what its caller's gate buys: the children of this box are a list whose
 * *length* changes, so a patch would be a diff of the same information the
 * signature already carries. It is rebuilt when the pieces move and at no other
 * time — never per frame, and never per refresh.
 *
 * `display` and not the `hidden` attribute, for the size box's reason: the
 * stylesheet gives this element a `display` of its own and an author rule
 * outranks `[hidden]`.
 */
export function paintGarrisonRow(
  root: HTMLElement,
  row: GarrisonRow | null,
  onSelectPiece?: (unitId: number) => void,
  onHoverPiece?: (unitId: number | null) => void,
): void {
  root.style.display = row === null ? 'none' : '';
  root.replaceChildren();
  // Toggled before the empty case returns: a row that emptied while it was
  // fanned would otherwise keep the class, and the next piece to walk in would
  // find it already overlapping.
  root.classList.toggle('is-fanned', row?.fanned === true);
  if (row === null) return;

  for (const piece of row.pieces) {
    const seat = document.createElement('span');
    seat.className = 'city-banner-piece';
    seat.dataset.piece = String(piece.unitId);
    seat.classList.toggle('is-selected', piece.selected);
    seat.classList.toggle('is-wild', piece.wild);
    seat.classList.toggle('is-spent', piece.spent);
    seat.style.setProperty('--roundel-ink', piece.ink);
    // The drawing is a glance and the name is one hover away — the ring's
    // bargain, and the bar's. `role="img"` is what makes a label on a span
    // reliably the element's accessible *name* rather than a hint some readers
    // drop.
    seat.title = piece.label;
    seat.setAttribute('role', 'img');
    seat.setAttribute('aria-label', piece.label);

    const disc = document.createElement('span');
    disc.className = 'city-banner-piece-disc';
    dressRoundel(disc, piece.badge, piece.wild);
    seat.append(disc);

    // **The rank chip** (batch WC3): the rank's chevrons at the roundel's
    // upper-left corner, where the board stands the same mark on the badge
    // this row has taken over. A mask in the banner's ink on a parchment chip,
    // so it reads over any seat's rim.
    if (piece.rank !== null) {
      const chip = document.createElement('span');
      chip.className = 'city-banner-piece-rank';
      chip.setAttribute('aria-hidden', 'true');
      chip.style.setProperty('--rank-mark', `url("${rankMarkDataUri(piece.rank)}")`);
      seat.append(chip);
    }

    if (piece.hurt !== null) {
      const bar = document.createElement('span');
      bar.className = 'city-banner-piece-bar';
      const fill = document.createElement('span');
      fill.className = 'city-banner-piece-fill';
      // The board's own two colours and its own pip floor: `hpBarFillWidth` as a
      // fraction of the bar it is drawn in, so a piece at one hit point still
      // draws something here exactly as it does out on the map, and neither
      // surface can decide on its own how hurt a piece looks.
      fill.style.width = `${((hpBarFillWidth(piece.hurt) / VIEW3D.hpBar.width) * 100).toFixed(2)}%`;
      fill.style.background = cssHex(
        piece.hurt > 0.5 ? VIEW3D.hpBar.goodColor : VIEW3D.hpBar.fillColor,
      );
      bar.append(fill);
      seat.append(bar);
    }

    // A press is a control only on your own piece, and the class is what hands
    // the disc the pointer back and says so with the cursor. The handler stops
    // the press reaching the pill under it, or selecting a piece would also open
    // the city screen it is standing in.
    if (piece.mine && onSelectPiece) {
      seat.classList.add('is-own');
      seat.onclick = (event: MouseEvent): void => {
        event.stopPropagation();
        onSelectPiece(piece.unitId);
      };
    }
    if (piece.mine && onHoverPiece) {
      seat.addEventListener('pointerenter', () => onHoverPiece(piece.unitId));
      seat.addEventListener('pointerleave', () => onHoverPiece(null));
    }
    root.append(seat);
  }

  if (row.more > 0) {
    const more = document.createElement('span');
    more.className = 'city-banner-piece-more';
    more.textContent = `+${row.more}`;
    root.append(more);
  }
}

/**
 * The row's signature: what has to change before its DOM is rewritten.
 *
 * Every term is something the row *draws* — which piece, in what mark, in whose
 * ink, how hurt, whether it is the one in hand, and since batch WC3 what rank
 * its corner chip shows — so a stack that has not
 * moved costs a string compare, and a blow landing on the second piece rewrites
 * the row it is drawn in. The `+N` is in it because a ninth piece arriving
 * changes the chip and nothing else.
 */
export function garrisonSignature(row: GarrisonRow | null): string {
  if (row === null) return '';
  const pieces = row.pieces
    .map(
      (piece) =>
        `${piece.unitId}:${piece.badge}:${piece.ink}:${piece.hurt?.toFixed(3) ?? ''}:${
          piece.selected ? 1 : 0
        }:${piece.mine ? 1 : 0}:${piece.spent ? 1 : 0}:${piece.rank ?? ''}`,
    )
    .join(',');
  return `${pieces}+${row.more}${row.fanned ? 'f' : ''}`;
}

// --- where the plate hangs --------------------------------------------------

const CITY_LOOK = VIEW3D.city;

/**
 * How far above the tile's top face the banner's foot is anchored, in world
 * units. See "Where the plate hangs".
 *
 * The flagpole the town flies its own colours from, plus the one dialled gap —
 * which is where the plate hung before U7 and where U8 puts it back. U7 raised
 * it over everything a *piece* could float on that hex, because the pieces' own
 * roundels had to be legible under it; the garrison row above the plate carries
 * those icons now, so nothing over the pole is left to clear and the label comes
 * back down to the town it names. `tallestPieceRise` retired with the
 * arrangement it measured.
 */
export function bannerRise(): number {
  return CITY_LOOK.poleHeight + CITY_LOOK.bannerClearance;
}

/**
 * The rise, resolved once for the page.
 *
 * Nothing in it can change while a game is running — the look table is loaded
 * data and the roster is fixed — so `reposition`, which runs per drawn frame,
 * reads a constant rather than walking the roster sixty times a second.
 */
export const BANNER_RISE = bannerRise();

export function createCityBanners(options: CityBannersOptions): CityBanners {
  const {
    container,
    renderer,
    getGame,
    localPlayerId,
    onOpenCity,
    onOpenTown,
    openCity,
    onHoverCity,
    selectedUnitId,
    onSelectPiece,
    onHoverPiece,
  } = options;
  const banners = new Map<number, Banner>();
  let lastProjectionRevision: number | undefined;
  let hoveredBannerId: number | null = null;
  let hoveredPieceBannerId: number | null = null;

  function hoverPiece(cityId: number, unitId: number | null): void {
    if (unitId === null && hoveredPieceBannerId !== cityId) return;
    hoveredPieceBannerId = unitId === null ? null : cityId;
    onHoverPiece?.(unitId);
  }

  function clearBannerHover(cityId: number): void {
    hoverPiece(cityId, null);
    if (hoveredBannerId !== cityId) return;
    hoveredBannerId = null;
    onHoverCity?.(null);
  }

  /**
   * The pieces standing in each town, re-walked only when the board's own piece
   * fingerprint moves.
   *
   * `signUnits` is the hash the 3D unit layer rebuilds on (`render3d/pieces.ts`)
   * — id, hex, hit points, owner, type, charges, person, route — which is
   * exactly the set of facts a roundel draws. So this layer is a fingerprint
   * reader like that one, and for the same reason: `refresh()` runs on every
   * accepted command and every selection, and a walk over the whole army each
   * time to answer "did anybody move" is the walk the fingerprint exists to
   * replace.
   *
   * The state object is part of the key beside the hash. A load or a new game
   * hands this module a different `GameState` that could in principle hash the
   * same, and the cached list would then be pieces from a game that is over.
   */
  let walked: { state: GameState; stamp: number; cells: Map<number, Unit[]> } | null = null;
  function garrisons(state: GameState): ReadonlyMap<number, Unit[]> {
    const stamp = signUnits(state);
    if (walked && walked.state === state && walked.stamp === stamp) return walked.cells;
    walked = { state, stamp, cells: garrisonsByCell(state) };
    return walked.cells;
  }

  function build(cityId: number): Banner {
    const root = document.createElement('div');
    root.className = 'city-banner';

    // **The canton**, first on the plate and first in the reading: whose town
    // this is, said in the seat's own two inks (batch H7, `docs/flags.md`
    // (oooo)) — the **field** in the primary and the **device** in the
    // secondary. The heraldry rule kept one ink over: a charge is never printed
    // in the colour of the ground it stands on, which is what a parchment canton
    // was buying. Same drawing as the flag on the board flies (`heraldryMarks`),
    // masked here rather than fetched, which is the whole bargain of a mark that
    // is data: ink on parchment in one surface, gold on maroon in the next.
    const canton = document.createElement('span');
    canton.className = 'city-banner-canton';
    canton.setAttribute('aria-hidden', 'true');

    const name = document.createElement('span');
    name.className = 'city-banner-name';
    // The town's own mark, in the same hand as the flag's — one drawing, two
    // printers (`src/art/cityMarks.ts`): the board traces it into the icon
    // atlas, and here it is a mask in `currentColor`, so the yoke on the banner
    // and the yoke on the flag are the same yoke.
    const yoke = document.createElement('span');
    yoke.className = 'city-banner-yoke';
    yoke.setAttribute('role', 'img');
    yoke.setAttribute('aria-label', 'Held as a puppet');
    yoke.title = 'Held as a puppet — annex it to govern it';
    yoke.style.setProperty('--yoke-mark', `url("${cityMarkDataUri('puppet')}")`);
    yoke.hidden = true;
    // The second town mark, in the same hand and on the same terms — see "The
    // siege mark".
    const siege = buildSiegeMark();
    const celebration = buildCelebrationMark();
    const post = buildPostMark();
    const conditions = element('span', 'city-banner-conditions');
    conditions.id = `city-conditions-${cityId}`;
    conditions.setAttribute('role', 'tooltip');
    conditions.hidden = true;
    // And the third, the torch of a town in unrest (batch WC1).
    const unrest = buildUnrestMark();
    const pop = document.createElement('span');
    pop.className = 'city-banner-pop';
    // The badge and the ring share one box and one centre — the ring is *about*
    // the size figure, so it is drawn on it rather than beside it.
    const size = document.createElement('span');
    size.className = 'city-banner-size';
    const ring = buildRing();
    size.append(ring.svg, pop);
    const production = document.createElement('span');
    production.className = 'city-banner-production';
    // Last in the DOM and first on the eye: the channel is positioned on the
    // pill's foot rather than laid out in its row, so the order here is the
    // reading order — name, queue, and then the wound underneath both.
    const health = buildHealthBar();
    // And the garrison row, which is positioned *above* the pill rather than laid
    // out in its row (see "The garrison row"): last in the DOM because it is the
    // only child that is not part of the label, and first in the reading because
    // it is what the eye lands on over a town somebody is holding.
    const garrison = buildGarrisonRow();

    root.append(canton, size, name, yoke, unrest, siege, celebration, post, production, health.root, conditions, garrison);
    // The banner sits inside the viewport, and the viewport turns a pointer
    // press into a pan or a move order. Without this, clicking a banner would
    // also send the selected unit to whichever tile happened to be under the
    // cursor — which is never the city's, because the banner floats above it.
    for (const event of ['pointerdown', 'pointerup'] as const) {
      root.addEventListener(event, (e) => e.stopPropagation());
    }
    // Enter/leave rather than over/out: these do not fire for movement between
    // the banner's own children, so hovering the name and then the production
    // line is one hover, not four events.
    root.addEventListener('pointerenter', () => {
      hoveredBannerId = cityId;
      onHoverCity?.(cityId);
      placeConditions(root, conditions, container);
    });
    root.addEventListener('focusin', () => placeConditions(root, conditions, container));
    root.addEventListener('pointerleave', () => clearBannerHover(cityId));
    container.append(root);
    return {
      root,
      canton,
      name,
      size,
      pop,
      ring,
      yoke,
      siege,
      celebration,
      conditions,
      post,
      unrest,
      health,
      garrison,
      production,
      signature: '',
      col: 0,
      row: 0,
    };
  }

  /**
   * Every banner that should be on screen this frame: `visibleCityBanners`
   * plus the two live reads it takes as plain arguments, so the pure
   * derivation stays testable without either of them.
   */
  function visibleBanners(): BannerFacts[] {
    const { state } = getGame();
    return visibleCityBanners(
      state,
      localPlayerId(),
      openCity()?.id ?? null,
      selectedUnitId?.() ?? null,
      garrisons(state),
    );
  }

  function refresh(): void {
    // Positioning a banner needs `projectCell`, which only the 3D renderer has.
    // Under the frozen 2D pipelines there is nowhere to put these, so there are
    // none — rather than a stack of unpositioned labels in the top-left corner.
    if (!renderer.projectCell) return;

    const { state } = getGame();
    const seen = new Set<number>();

    for (const facts of visibleBanners()) {
      seen.add(facts.cityId);
      let banner = banners.get(facts.cityId);
      if (!banner) {
        banner = build(facts.cityId);
        banners.set(facts.cityId, banner);
        lastProjectionRevision = undefined;
      }
      if (banner.col !== facts.col || banner.row !== facts.row) lastProjectionRevision = undefined;
      banner.col = facts.col;
      banner.row = facts.row;

      const player = state.players[facts.ownerId];
      banner.root.classList.toggle('is-mine', facts.mine);
      banner.root.classList.toggle('is-independent', facts.independent !== undefined);
      // **The seat's pair**, through the one door (batch H7): the primary is the
      // plate's rim and the size roundel's ground, the secondary the canton's
      // device. Written outside the signature gate beside the classes above, for
      // the classes' reason — a property costs nothing to re-apply, and a colour
      // that only *sometimes* took part in the signature is how a captured town
      // keeps its old owner's ink until its name or its queue happens to move.
      const inks = seatInks(player);
      banner.root.style.setProperty('--banner-color', player?.color ?? '#9fb0c2');
      banner.root.style.setProperty('--banner-trim', inks.secondary);
      // An independent town flies its patron's crest beside its own colour. With
      // no patron the canton is hidden.
      const crestId = facts.independent === undefined ? facts.ownerId : facts.independent.patron;
      const crest = crestId === null ? undefined : state.players[crestId];
      banner.canton.style.display = crestId === null ? 'none' : '';
      if (crestId !== null) {
        const ink = seatInks(crest);
        banner.canton.style.setProperty('--canton-field', crest?.color ?? '#9fb0c2');
        banner.canton.style.setProperty('--canton-device', leaderBannerInk(crest?.leader, ink.primary, ink.secondary));
        banner.canton.style.setProperty(
          '--canton-mark',
          `url("${heraldryMarkDataUri(heraldryFor(crestId, crest?.charge, crest?.leader))}")`,
        );
      }

      // The alarm ink is a class and is toggled outside the signature gate,
      // beside the other two: a class costs nothing to re-apply and a flag that
      // only *sometimes* took part in the signature is exactly how a starving
      // town keeps its calm colour until its arc happens to move.
      banner.size.classList.toggle('is-bad', facts.growth?.starving === true);

      const growth = facts.growth;
      // **The ring's two arcs are signature terms**, at the precision a dash is
      // actually cut to (`paintArc` rounds a length to the hundredth of a unit,
      // which is about the fourth decimal of a fraction) rather than raw: the
      // module's rule is that a banner is rewritten when what it says changes,
      // and a basket filling is a thing it says. Without them a town's ring
      // would sit still until its name, size or queue happened to move.
      const arcs = growth === null ? '' : `${growth.filled.toFixed(4)}/${growth.ahead.toFixed(4)}`;
      // **The bar is a signature term too**, and this is the whole of "it
      // rebuilds only when the town's hit points move": nothing here polls, and
      // a banner is rewritten exactly when what it says changes. The label
      // carries the figures and the breach, so a blow that lands and a wall
      // that finishes both move it; the fraction is carried beside it at the
      // precision the width is written to, so a town healing a point at a time
      // repaints and a town at rest does not. The 3D city fingerprint
      // (`signCities`/`CityLook`) is deliberately *not* where this lives: that
      // one gates the houses, the pole and the walls, and hit points change
      // none of them — a town would rebuild its sculpt every time it was
      // scratched, and the banner is not in that layer at all.
      const hurt = facts.health;
      const wound = hurt === null ? '' : `${hurt.filled.toFixed(4)}/${hurt.label}`;
      // **The garrison row is a signature term too**, and this is the whole of
      // "it rebuilds when the pieces move and never otherwise": the walk above
      // it is gated on `signUnits`, and this decides whether *this* town's row
      // is rewritten from the walk's answer. A piece marching in or out, a blow
      // landing on one of them, a seat capturing one, the player picking one up
      // — each moves a term, and a quiet garrison moves none.
      const held = garrisonSignature(facts.garrison);
      // **The siege is a signature term too**, and this is the whole of "the
      // mark is a fingerprint, never a frame": a ring closing and a ring
      // lifting each move it, and a town nobody is besieging moves nothing. It
      // is one bit rather than a figure because the mark has one state — see
      // "The siege mark".
      const signature = `${facts.pop}|${arcs}|${growth?.label ?? ''}|${wound}|${held}|${
        facts.name
      }|${facts.production}|${facts.puppet ? 1 : 0}|${
        facts.besieged ? 1 : 0
      }|${facts.unrest ? 1 : 0}|${facts.celebrations.map(row => `${row.project}:${row.turns}`).join(',')}|${
        facts.post === null ? '' : `${facts.post.filled.toFixed(3)}/${facts.post.words}`}`;
      if (signature !== banner.signature) {
        banner.signature = signature;
        // A signature term for the reason every other one is: annexing a town
        // is a thing this banner says, so it is rewritten when that changes and
        // never polled.
        banner.yoke.hidden = !facts.puppet;
        paintSiegeMark(banner.siege, facts.besieged);
        paintConditions(banner, facts);
        paintPostMark(banner.post, facts.post);
        paintUnrestMark(banner.unrest, facts.unrest);
        banner.pop.textContent = facts.pop;
        banner.pop.hidden = facts.pop === '';
        // A banner with neither figure loses the whole box rather than keeping
        // a hole where a badge used to be. Hidden with
        // `display` and not the attribute, because the rules below give this
        // box a `display` of its own and an author rule outranks `[hidden]`.
        banner.size.style.display = facts.pop === '' && growth === null ? 'none' : '';
        // The words the ring stands for, on the box that holds it: the drawing
        // is `aria-hidden` and a bare size figure read aloud says nothing about
        // growth. `role="img"` is what makes a label on a span reliably the
        // element's accessible *name* rather than a hint some readers drop.
        if (growth) {
          banner.size.title = growth.label;
          banner.size.setAttribute('role', 'img');
          banner.size.setAttribute('aria-label', `Size ${facts.pop} · ${lower(growth.label)}`);
        } else {
          banner.size.removeAttribute('title');
          banner.size.removeAttribute('role');
          banner.size.removeAttribute('aria-label');
        }
        // The pale arc starts where the banked one stops, which is the whole of
        // "what this turn adds *on top of* what is already in".
        paintArc(banner.ring.fill, growth?.filled ?? 0, 0);
        paintArc(banner.ring.ahead, growth?.ahead ?? 0, growth?.filled ?? 0);
        banner.ring.svg.style.display = growth === null ? 'none' : '';
        paintHealthBar(banner.health, facts.health);
        // Replacing a hovered icon does not reliably dispatch pointerleave.
        // Only its own row clears it; unrelated city refreshes cannot steal it.
        hoverPiece(facts.cityId, null);
        paintGarrisonRow(banner.garrison, facts.garrison, onSelectPiece,
          (unitId) => hoverPiece(facts.cityId, unitId));
        banner.name.textContent = facts.name;
        banner.production.textContent = facts.production;
        banner.production.title = banner.conditions.hidden ? facts.production : '';
        banner.production.dataset.time = facts.production.split(' · ').pop() ?? '';
        banner.production.hidden = facts.production === '';
        if (hoveredBannerId === facts.cityId) placeConditions(banner.root, banner.conditions, container);
      }

      // Rebound every refresh: the seat can change under a banner, and a label
      // that used to be yours must stop being a button.
      banner.root.onclick = facts.mine
        ? () => onOpenCity(facts.cityId)
        : facts.independent !== undefined
          ? () => onOpenTown(facts.cityId)
          : null;
    }

    for (const [id, banner] of [...banners]) {
      if (seen.has(id)) continue;
      clearBannerHover(id);
      banner.root.remove();
      banners.delete(id);
    }
    reposition();
  }

  /**
   * Moves every banner to where its city is on screen. Runs per drawn frame.
   *
   * The point is `BANNER_RISE` above the tile's top face rather than the face
   * itself, which is the whole of U7: the plate hangs from a world point over
   * the flagpole, so the pieces standing on the hex keep their own roundels
   * underneath it at every zoom. See "Where the plate hangs".
   */
  /** The points of one `reposition`, kept between calls so a frame allocates no list. */
  const placed: [number, Banner, ScreenPoint | null][] = [];
  function reposition(): void {
    const project = renderer.projectCityBanner ?? renderer.projectCell;
    if (!project) return;
    // Water and unit animations can draw another frame while every flag stays put.
    const revision = renderer.cityBannerProjectionRevision;
    if (revision !== undefined && revision === lastProjectionRevision) return;
    lastProjectionRevision = revision;
    const view = renderer.cityBannerView;
    let scale = 1;
    if (view && container.dataset.style !== 'current') {
      scale = cityBannerScale(view.radius);
      // A shorter screen leaves less room for the production text.
      const distance = view.radius * Math.max(1, 650 / Math.max(view.screenHeight, 1));
      const detail = distance > 21 ? 'seal' : distance > 13 ? 'name' : distance > 9 ? 'time' : 'full';
      if (container.dataset.detail !== detail) container.dataset.detail = detail;
    }
    const scaling = scale === 1 ? '' : ` scale(${scale})`;
    placed.length = 0;
    for (const [cityId, banner] of banners) placed.push([cityId, banner, project.call(renderer, banner.col, banner.row, BANNER_RISE)]);
    for (const [cityId, banner, point] of placed) {
      if (!point || !point.onScreen) {
        clearBannerHover(cityId);
        if (banner.root.style.display !== 'none') banner.root.style.display = 'none';
        continue;
      }
      if (banner.root.style.display === 'none') banner.root.style.display = '';
      const x = Math.round(point.x), y = Math.round(point.y);
      if (x !== banner.screenX || y !== banner.screenY || scale !== banner.screenScale) {
        banner.root.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)${scaling}`;
        banner.screenX = x;
        banner.screenY = y;
        banner.screenScale = scale;
      }
    }
    placed.length = 0;
  }

  refresh();

  return {
    refresh,
    reposition,
    dispose(): void {
      if (hoveredPieceBannerId !== null) hoverPiece(hoveredPieceBannerId, null);
      if (hoveredBannerId !== null) clearBannerHover(hoveredBannerId);
      for (const banner of banners.values()) banner.root.remove();
      banners.clear();
    },
  };
}

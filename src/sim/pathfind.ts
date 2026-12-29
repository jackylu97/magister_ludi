/**
 * Movement queries over the wrapped board: A* for "how do I get there?" and
 * Dijkstra for "where can I get to?".
 *
 * Both are pure reads. They answer questions about the world as it stands; the
 * answers are executed by `movement.ts` and only ever committed by the reducer.
 *
 * Cost model
 * ----------
 * Edge cost is a property of the *destination* tile, never of the edge: entering
 * a forest costs 2 no matter which side you came from. `tileMoveCost` is the one
 * implementation, and `findPath`, `reachableTiles` and the executor all call it,
 * so a highlight can never disagree with what the move actually spends.
 *
 * It is a property of the destination *and of the mover*: a unit whose row
 * carries `ignoresTerrainCost` pays the floor for every hex it can enter at all.
 * That second term went into the evaluator rather than beside its three callers
 * for exactly the reason the first one is there — a reachable set computed by
 * one rule and walked by another is a promise the board breaks.
 *
 * And since Entry XXV it is a property of the destination, the mover *and the
 * tile the step is taken from*: a step that slides along an enemy's zone of
 * control pays the ground's price **plus `rules.movement.zocExtraCost`**. That
 * is the one thing a price cannot be asked of a lone tile, which is why
 * `stepCost` — `from`, `to`, mover, board — is now THE evaluator and
 * `tileMoveCost` is the ground's own half of it.
 *
 * The toll is the whole of the zone of control (user, 2026-08-28: "make ZOC as
 * +1"). It used to be a *lock* — the step completed and then emptied the purse
 * — which needed a turn boundary, a purse inside both searches and a clause in
 * the walk, and none of that is left: a price that is only ever a number is a
 * price four readers cannot disagree about.
 *
 * Since Entry XXVII the mover is a `MoveProfile` rather than a bare `UnitDef`,
 * because the second thing a step's price now depends on is the mover's
 * *empire*: a civilian whose owner holds the embark ability may walk onto
 * embarkable water, which is ground that is otherwise impassable to everything.
 * The rule is in `tileMoveCost` and nowhere else, so pathing, the reachable
 * highlight, the walk and the "~N turns" estimate all inherit it for free — and
 * so does everything downstream of `canTransit`, the `moveUnit` command
 * included. Combat units never embark, which is why an embarked civilian cannot
 * be reached by a melee: see the ledger entry, where that quirk is stated rather
 * than patched around.
 *
 * Since the Themes Build it is a property of the mover's *allowance* as well:
 * crossing the shore costs `rules.movement.shoreCrossing`, which as shipped is
 * everything the piece has for the turn (`MoveProfile.full`). Wading out and
 * wading ashore are the same crossing and cost the same — the rule is symmetric
 * — and it is the reason a landing is a decision rather than a detour.
 *
 * Since the trade pass it is a property of the **pair of hexes** in a second
 * way: a step whose two ends are both paved costs `roadStepCost` — a third of a
 * point — and the ground's price is *replaced* rather than discounted. That is
 * the other thing a lone tile cannot answer, and it is the reason `stepCost`
 * takes `from` at all (Entry XXV was built for roads a year before there were
 * any). Movement points are therefore exact **thirds**, and every running total
 * in this file goes through `snapMovement`; see its docblock for why a float
 * third is a bug waiting for a fourth step.
 *
 * Because every step costs a positive number — `rules.movement.minStepCost` off
 * a road, `roadStepCost` on one — there are no zero-cost edges, which is what
 * lets both searches settle a node the first time they pop it. The zone of
 * control keeps that guarantee for free now that it is a toll: `zocExtraCost` is
 * added to an already-positive price and is itself positive, so a bound step is
 * strictly dearer than the same step in open country and never cheaper than
 * nothing. The A* heuristic is scaled by `cheapestStepCost` rather than by the
 * floor, so it stays admissible over paved ground — and a toll only ever makes
 * an edge dearer, which is the direction admissibility can absorb.
 *
 * Blocking
 * --------
 * See `units.ts`: a friendly unit blocks *stopping* only, an enemy **soldier**
 * blocks *transit* as well. So the frontier expands through friendly tiles but
 * never reports them as destinations, and `reachableTiles` never highlights a
 * tile the unit could not legally end its move on.
 *
 * **A step that ends the march is a stop** (`docs/flags.md` (xxxxxx), the user,
 * 2026-10-17). A shore crossing spends the whole allowance, so the piece rests
 * on the hex it lands on whatever it held, and `findPath` admits such a landing
 * only where `canStopOn` would (`endsTheMarch`, `landingCheck`). The walk goes
 * round a hex it has to rest on and may not (`findPathAround`, called from
 * `advanceAlongPath`).
 *
 * **Friendly is everybody nobody has declared on**, since `docs/flags.md`
 * (ooooo): a piece of a seat this empire is at peace with blocks *stopping*
 * exactly as one of its own does, and a war is what turns a piece into a wall.
 * One reading of that — `atWar`, per piece, hoisted into `TransitField` — and
 * the zone of control asks it too, so "they are in my way" and "they hold this
 * ground against me" are one question with one answer.
 *
 * The one hex a march may end on that somebody else is standing on is a **swap**
 * (rule 3): two of one seat's soldiers trading places, which is `planSwap` and
 * the one thing in this file that prices two walks instead of one.
 *
 * An enemy's **civilians alone** block neither, for an army at war with them:
 * that hex is ground taken by walking onto it, and the taking is `arriveOnTile`'s
 * (see the last clause of `canTransit`, and `takesByWalking` for the composed
 * reading the fight and the interface ask).
 *
 * Both questions are **hoisted**, since the M-series: `transitField` sweeps the
 * board once per search and `canTransit` reads one byte per hex instead of
 * walking `state.cities` and `state.units` per edge. The rule is unchanged in
 * every clause — the field is the same two readings, taken once — and a caller
 * that hoists nothing still gets the walks. See `TransitField`.
 *
 * Determinism
 * -----------
 * The open set is a binary heap ordered by `(f, tileIndex)` — a total order on
 * distinct nodes, so the result never depends on insertion order, heap
 * implementation details, or the order neighbours happen to come back in. Two
 * routes of exactly equal cost always resolve to the same one, which is what the
 * replay guarantee needs: the same command log must produce the same path.
 *
 * Neighbours come from `mapNeighbors`, so every step is wrap-aware and a path
 * may cross the east–west seam whenever that is shorter.
 */

import { cityAt, tileOwnerField } from './cities';
import {
  type GameMap,
  type Tile,
  NEIGHBOUR_SLOTS,
  getTileAt,
  neighbourTable,
  tileHex,
  tileIndex,
  wrappedDistance,
} from './map';
import { RULES } from './rulesData';
// The resource half of the road rule. A function-level edge only — nothing at
// this module's top level calls into it — and the same shape of cycle
// `./statecraft` below already makes, since that reaches `cities.ts` too.
import { foldRulePercent, resourceRulePercent } from './resourceEffects';
import {
  cardBehaviorRule,
  cardBorderToll,
  cardBorderZoc,
  cardRulePercent,
  cardZocIgnored,
  foldCardRulePercent,
} from './statecraft/evaluator';
import { type GameState, type Unit, playerById } from './state';
import { slateShadow } from './slate';
import { atWar } from './wars';
// Open borders, read at the same seam and for the same reason `atWar` is: one
// clause in `closedBordersFor`, so the four readers of `stepCost` inherit it.
import { bordersOpenTo } from './deals';
import { techsGrant } from './techData';
import {
  type TerrainId,
  isEmbarkableTerrain,
  isOceanTerrain,
  isWaterTerrain,
  moveCost,
} from './terrainData';
import { isCoastal } from './water';
import { type UnitDef, isCivilian, isCombatant, isExplorer, isNaval, unitDef } from './unitData';
import { fullMovement, hasStackingRoom, stacksFreely, undefendedCiviliansOn } from './units';

/** An offset cell. The wire/serialisation form of a position. */
export interface Cell {
  col: number;
  row: number;
}

// --- exact thirds -----------------------------------------------------------

/**
 * The denominator every movement point in this game is a whole multiple of.
 *
 * **Fifteen** since Machinery (`docs/history/tech-gifts.md` §7 — *"roads at a fifth
 * instead of a third"*), and fifteen for exactly that reason: it is the least
 * common multiple of the two road fractions the game now has, so a third is five
 * fifteenths, a fifth is three, and both are exact. It was three while a road
 * could only cost `rules.movement.roadCostThirds` over three, and nothing else in
 * the game is fractional.
 *
 * The change costs the older arithmetic nothing. IEEE division is correctly
 * rounded, so `5k / 15` and `k / 3` are the *same double* for every integer `k`
 * — every movement figure a save from before this pass holds still snaps to
 * itself, and the two searches' `best` arrays still compare equal costs equal.
 *
 * It is written down once so the halves of the claim — the price of a road step,
 * the empire's discount on it, and the snapping that keeps a running total exact
 * — cannot be given different denominators.
 */
const MOVEMENT_DENOMINATOR = 15;

/**
 * What one step **along a road** costs an empire that has learnt nothing about
 * roads: `rules.movement.roadCostThirds` thirds of a point.
 *
 * The **base**, not the price. Since batch E a road's fraction is a fact about
 * the *mover's empire* (`MoveProfile.roadStep`, folded off
 * `cardRulePercent(…, 'roadStepCost')`), and `stepCost` reads the profile. This
 * constant is what a mover with no profile pays and what the discount is taken
 * of, and it is still `rules.movement.roadCostThirds` read in the one place.
 */
export const roadStepCost = (RULES.movement.roadCostThirds * (MOVEMENT_DENOMINATOR / 3)) / MOVEMENT_DENOMINATOR;

/**
 * The base road price with an empire's own percentage on it, snapped onto the
 * denominator — Interior Lines' −40 turning a third into a fifth exactly.
 * (Machinery carried the same −40 until batch TT1 cut it, `docs/flags.md`
 * (iiiiiii).)
 *
 * The sign is `CardRule`'s own throughout: a negative percentage is a discount.
 * Clamped at the denominator's own smallest step rather than at zero, because a
 * free edge would break the "no zero-cost edges" guarantee both searches settle
 * on.
 */
export function roadStepCostWith(percent: number): number {
  if (percent === 0) return roadStepCost;
  const priced = snapMovement((roadStepCost * (100 + percent)) / 100);
  return Math.max(1 / MOVEMENT_DENOMINATOR, priced);
}

/**
 * The cheapest any single step can be, whatever it crosses — the floor a road
 * pushed below `minStepCost`.
 *
 * `findPath`'s heuristic multiplies this by the hexes remaining, so it must be
 * the *cheapest* edge that exists or the estimate stops being admissible and A*
 * stops being optimal. Before roads that was `minStepCost`; with roads on the
 * board a straight line of highway is cheaper per hex than the floor, and a
 * heuristic that had not noticed would quietly return second-best routes over
 * exactly the ground a player built to be fast.
 *
 * The shore crossing is folded in for the same reason and with the opposite
 * sign: as shipped it is `'all'` — the mover's whole allowance, which is never
 * below the floor — so it changes nothing here, but a game tuned to a *number*
 * could name a shore step cheaper than a road, and a minimum that had not
 * noticed would be an overestimate. Folding the setting in keeps the claim true
 * for whatever the data says rather than for the values shipped today.
 */
export const cheapestStepCost = Math.min(
  RULES.movement.minStepCost,
  roadStepCost,
  typeof RULES.movement.shoreCrossing === 'number'
    ? RULES.movement.shoreCrossing
    : Number.POSITIVE_INFINITY,
);

/**
 * `cheapestStepCost` for **this mover** — the constant, or this empire's own
 * road price when that is cheaper still.
 *
 * The heuristic's admissibility is the whole of why it takes a mover: an empire
 * under Interior Lines, or holding horses, has an edge below the constant, and an estimate built on the
 * constant would overestimate a highway and A* would stop returning the cheapest
 * route over exactly the ground that empire paved. One reading, asked once per
 * search, off a profile that was hoisted once per sweep.
 */
function cheapestStepCostFor(mover?: MoveProfile): number {
  // **Admiralty's landing is free**, so an empire holding it has an edge of zero
  // and an estimate built on anything above it would overestimate exactly the
  // step the card was taken for. The road's argument one clause over, and the
  // same floor: what a search may assume is the cheapest edge *this* mover has.
  if (mover?.freeLanding === true) return 0;
  // City centers also use this road price. The bound already assumes a road,
  // so it remains valid when a city has no Tile.road mark.
  return Math.min(cheapestStepCost, mover?.roadStep ?? Number.POSITIVE_INFINITY);
}

/**
 * Snaps a movement figure onto the exact third it must be a multiple of.
 *
 * **Why every accumulation goes through it.** A third is not representable in
 * binary, so `1/3 + 1/3 + 1/3` is `0.9999999999999999` and a column with one
 * point left would find a fourth road step it had not paid for. The integer
 * numerator *is* representable, so the arithmetic is done there and divided
 * back: every running total in this file, and the `movesLeft` the walk writes,
 * is `k / 3` for an integer `k` and two totals that mean the same number are the
 * same double.
 *
 * That last property is the one the searches lean on. `best[index]` comparisons,
 * the settle-once guarantee and the agreement between the four readers of
 * `stepCost` all rest on equal costs comparing equal — and IEEE arithmetic is
 * deterministic, so a replay reproduces it exactly on any machine.
 */
export function snapMovement(points: number): number {
  return Math.round(points * MOVEMENT_DENOMINATOR) / MOVEMENT_DENOMINATOR;
}

/**
 * Is this step taken **along a road** — both feet on paving?
 *
 * A city center counts as paved even without a road mark. The shared paving
 * test asks nothing about whose road it is:
 * anybody walks a highway, which is Civ's rule and the honest one (an invader
 * uses your roads). The builder's seat on the field is for maintenance, and
 * maintenance alone.
 *
 * Both tiles, and that is exactly why a step's price needs `from` as well as
 * `to` (Entry XXV, built for this before roads existed): a road is a *thing
 * between two hexes*, so a caravan stepping off the highway into a forest pays
 * the forest, and one stepping onto the highway from a forest pays the forest
 * too. Half a road is no road.
 */
function isRoadStep(from: Tile, to: Tile, mover?: MoveProfile): boolean {
  if (mover?.burnsRoads?.burns(from) === true) return false;
  return pavedForMovement(from, mover) && pavedForMovement(to, mover);
}

/** City centers join roads without creating a road mark or maintenance charge. */
function pavedForMovement(tile: Tile, mover?: MoveProfile): boolean {
  // The Grenzers: a hex the mover's empire owns counts as paved for it.
  return tile.road !== undefined || mover?.cityTiles?.has(tile) === true || mover?.ownGround?.has(tile) === true;
}

/**
 * Is this step a **shore crossing** — one foot wet and one foot dry?
 *
 * `isRoadStep`'s sibling and the second rule that is a fact about the *pair* of
 * hexes rather than about either one of them, which is why it is here and not in
 * `tileMoveCost`. Symmetric on purpose: wading out and wading ashore are the
 * same crossing, so `isWaterTerrain` is asked of both ends and the step is a
 * crossing exactly when the two answers differ.
 *
 * Two movers are exempt and each for a different reason:
 *
 *   · **A ship** (`naval`). A hull entering a coastal city's hex is coming into
 *     port, and a hull leaving one is putting to sea; neither is a piece
 *     learning to swim. `tileMoveCost` already refuses it every other dry hex on
 *     the map, so this exemption cannot widen where a ship may go.
 *   · **No mover at all.** An absent profile is "the ground's own price to a
 *     land unit" (see `tileMoveCost`), and that reading has no allowance to
 *     spend — the crossing's price is a fact about the piece.
 *
 * The terrain question is `isWaterTerrain` rather than `openWater`, and
 * deliberately the wider of the two: a lake shore is a shore, and a mover that
 * cannot cross the water at all is refused by `tileMoveCost` long before a price
 * is asked for.
 */
export function isShoreStep(from: Tile, to: Tile, mover?: MoveProfile): boolean {
  if (mover === undefined || mover.naval) return false;
  return isWaterTerrain(from.terrain) !== isWaterTerrain(to.terrain);
}

/**
 * What a shore crossing costs this mover — `rules.movement.shoreCrossing`, read
 * in the one place.
 *
 * `'all'` is the mover's **whole allowance** and not a large constant, because
 * the rule is "the crossing ends your marching" and a constant would end a
 * warrior's turn while leaving a four-point column half a move to spend. Paying
 * more than the purse holds is already legal everywhere in this game — the walk
 * forgives the balance and floors at zero — so a price equal to a full refill
 * empties any purse that could still start the step, whatever is left in it.
 */
export function shoreStepCost(mover: MoveProfile, from?: Tile, to?: Tile): number {
  // **Admiralty lands the men for nothing** (`MoveProfile.freeLanding`). Only
  // the landing: the pair of hexes is what says which way the piece is going, so
  // the two ends are handed in and a caller that asks the bare question ("what
  // does a crossing cost this mover") gets the crossing's own price. Wading
  // *out* still ends the turn, which is the half of the rule that keeps a sea a
  // sea — and it is priced here rather than at any of the four readers, so the
  // highlight, the estimate and the march cannot disagree about a free landing.
  if (mover.freeLanding === true && from && to) {
    if (isWaterTerrain(from.terrain) && !isWaterTerrain(to.terrain)) return 0;
  }
  const rule = RULES.movement.shoreCrossing;
  return snapMovement(rule === 'all' ? mover.full : rule);
}

/** A tile a unit can reach this turn, with what getting there costs. */
interface ReachableTile {
  tile: Tile;
  /** Total movement points spent walking from the unit's tile to this one. */
  cost: number;
  /**
   * True when getting there is a **swap** — one of this seat's soldiers is
   * standing on it and would walk the route back (`planSwap`, rule 3).
   *
   * Written only when it is true, so a board with nobody's columns crossing is
   * the list it always was. It is presentation: the interface tints the hex for
   * what it is, and the order that takes it is the same `moveUnit` every other
   * hex in the list takes.
   */
  swap?: true;
}

/**
 * Everything about the *mover* a step's price depends on, resolved once.
 *
 * A struct rather than the bare `UnitDef` this used to be, and for `zocField`'s
 * reason exactly: both terms are facts about the whole sweep, asked per edge.
 * The row is one lookup; embarkation is a lookup *and* a question about the
 * mover's empire, which is precisely the sort of thing that must not be
 * re-derived tens of thousands of times inside one search.
 *
 * It is also where the seam is. `def` answers "what can this piece do with the
 * ground"; `embarks` answers "may this piece be on the water at all", which is a
 * fact about the unit's **owner** as much as about the unit. Keeping them in one
 * value is what lets `stepCost` stay a pure function of (map, from, to, mover,
 * field) with nothing to look up.
 */
export interface MoveProfile {
  /** The mover's row, or absent for "the ground's own price". See `tileMoveCost`. */
  def?: UnitDef;
  /**
   * True when this piece may cross **embarkable** water: a civilian whose owner
   * holds the embark ability (Sailing, today — `techsGrant` is the register).
   *
   * Civilians only — plus the explorer since 2026-08-29. It is emphatically not
   * how a *ship* is on the water: a hull does not embark, it belongs there. See
   * `naval` below and `moveProfile`.
   */
  embarks: boolean;
  /**
   * True when this piece is a **ship** (`isNaval`), which inverts the whole
   * question a step asks of the ground.
   *
   * Embarkation *widens* what a land piece may enter; this **replaces** it. A
   * hull may cross `embarkable` water — coast today, the ocean when the Astrolabe
   * opens it — and exactly one kind of dry land: `ports`. Every other hex on the
   * map is impassable to it, which is one clause in `tileMoveCost` and therefore
   * one clause the four readers of `stepCost` inherit by construction.
   */
  naval: boolean;
  /**
   * True when this mover may cross the **deep ocean** — its owner holds The
   * Astrolabe (`oceanGoing`).
   *
   * `embarks` widens what a land piece may enter and `naval` replaces the
   * question outright; this widens *which water* either of them means, which is
   * why it is a third flag and not a fourth arm. It is asked of a hull and of an
   * embarked settler alike, so the day the ocean opens it opens for both at once
   * — which is exactly what `tileMoveCost`'s docblock promised it would.
   */
  ocean: boolean;
  /**
   * What a full turn's marching is worth to this piece — `fullMovement`, the
   * allowance it refills to.
   *
   * The fourth fact about the mover a step's price depends on, and it arrived
   * with the shore crossing (the Themes Build): under
   * `rules.movement.shoreCrossing: 'all'` the price of getting one's feet wet
   * *is* the allowance, so the evaluator needs the number. Hoisted here for
   * `embarks`' reason exactly — it reads a card's stamp through `fullMovement`,
   * which is not a lookup to repeat tens of thousands of times inside a search.
   *
   * It is the **refill**, never what the piece is holding right now. A price
   * that shrank as a unit spent its points would be a price two of the four
   * readers disagree about: `reachableTiles` prices from a purse and `pathTurns`
   * prices across turn boundaries, and both must ask what the crossing *costs*
   * rather than what this piece can afford. Affordability is the walk's own
   * clause and stays there.
   */
  full: number;
  /**
   * True when this piece's empire **lands for free** — Admiralty's
   * (`cardBehaviorRule`'s `freeLanding`).
   *
   * The sixth fact about the mover a step's price depends on, and it is a fact
   * about the **empire** exactly as `embarks` and `roadStep` are: the answer is
   * a walk of this seat's whole card table, which is not a lookup to repeat tens
   * of thousands of times inside one search. Hoisted here, so the highlight, the
   * estimate and the march quote the free landing by construction — a price
   * computed anywhere but `stepCost` is a price two of the four readers would
   * disagree about.
   *
   * It is the **landing** alone: a step from water onto land. Embarking still
   * costs the whole allowance, which is what keeps a sea a sea.
   */
  freeLanding?: boolean;
  /**
   * True when this piece **walks past a picket for nothing** — Riders of the
   * Steppe's (`cardZocIgnored`, the `ignored` zone-of-control rule).
   *
   * `freeLanding`'s sibling in every respect and hoisted for its reason: the
   * answer is a walk of this seat's whole card table *and* a question about the
   * mover's own silhouette, which is not a lookup to repeat tens of thousands of
   * times inside one search. Read in `stepCost`, where the toll is added, so the
   * highlight, the estimate and the march quote the free ride by construction —
   * a mover excused anywhere but there is a mover two of the four readers would
   * disagree about.
   *
   * It excuses the **toll** and nothing else: the picket is a price and never a
   * wall (the 2026-08-28 ruling), so there is nothing else here to excuse.
   * Written only when it is true, `freeLanding`'s bargain, so a profile from a
   * world with no such card in it is the object it always was.
   */
  ignoresZoc?: boolean;
  /**
   * True when this piece's empire **walks the woods at the open-ground price**:
   * The Woodland Bands (Expansionist batch E3, `BehaviorRuleId`'s `woodsWalk`).
   *
   * Hoisted for `freeLanding`'s reason: the answer is a walk of the empire's
   * card table, and a step's price is asked tens of thousands of times inside
   * one search. Read in `tileMoveCost`, so the highlight, the estimate and the
   * march agree. Written only when it is true.
   */
  ignoresWoods?: boolean;
  /**
   * What one step **along a road** costs this mover — `roadStepCost`, with the
   * mover's empire's own `roadStepCost` percentage on it (Interior Lines' −40, a
   * third becoming a fifth).
   *
   * **Two vocabularies feed that percentage** since batch R2: the cards' rule and
   * a strategic resource's, whose whole bonus in horses' case is that this
   * empire's roads are quicker to march along. They are summed and the price is
   * taken once, so two sources of a discount read as one total rather than as two
   * multiplications — `ruleFactor`'s bargain (`meters.ts`) one ledger over.
   *
   * The fifth fact about the mover a step's price depends on, and hoisted for
   * `embarks`' reason exactly: the answer is a walk of this empire's whole card
   * table and its holdings, and a step's price is asked tens of thousands of
   * times inside one search. It is a fact about the **empire**, never about the paving — anybody
   * walks a highway (`isRoadStep`), and what changes is what *this* army's carts
   * make of one.
   *
   * Read in exactly two places, and no fifth reader of `stepCost` may price a
   * road anywhere else: `stepCost` itself, and `cheapestStepCostFor` so that
   * A*'s estimate stays admissible for an empire whose roads are cheaper than
   * the constant.
   *
   * **Absent means the base**, and that is a real answer rather than a hole:
   * a caller with no mover at all is asking "the ground's own price"
   * (`tileMoveCost`), and a probe assembled by hand — `layFoundingRoad`'s, which
   * chooses where a decreed road *goes* over ground that has none yet — is
   * deliberately asking what a road is worth to nobody in particular. Only
   * `moveProfile` writes it, because only `moveProfile` knows whose piece this
   * is.
   */
  roadStep?: number;
  /** City centers count as paving. Hoisted once, so an edge does not scan cities. */
  cityTiles?: ReadonlySet<Tile>;
  /**
   * The **land** hexes a ship may stand on at all: coastal city centres, and
   * nothing else (the user's ruling, 2026-08-29 — "a coastal city's hex is the
   * one land hex a ship may enter; it garrisons there like any unit").
   *
   * **Every** coastal town, not only this seat's, and the asymmetry that makes
   * it right is already in the movement rules: `canTransit` refuses a hex
   * holding a foreign city outright, so a hull can never *march* into somebody
   * else's harbour, while `canHoldTakenGround` — the one reading that
   * deliberately drops that clause, because the foreign town is the thing being
   * taken — lets a melee hull walk into a beaten one and capture it. That is
   * the second half of the ruling ("a naval melee unit takes a city like a land
   * melee does") and it needed no naval clause anywhere in `combat.ts`: the hex
   * is simply ground this piece can be on.
   *
   * Owner-free, therefore, and hoisted once per sweep rather than per seat.
   *
   * Held as a set of `Tile` objects rather than of indices because
   * `tileMoveCost` is a pure function of a tile and a mover and has no map to
   * take an index against — and object identity is exact here, since `getTile`
   * and `getTileAt` both hand back the very entries of `map.tiles`. It is only
   * ever asked `.has`, never iterated, so nothing about an outcome depends on
   * its order.
   *
   * Hoisted once per sweep, `zocField`'s bargain: the answer is a walk of
   * `state.cities` and asking it per edge would be that walk tens of thousands
   * of times. Its lifetime is that one sweep, for `tileOwnerField`'s reason —
   * a port set that outlived its loop would answer with a city list the state
   * has moved past.
   *
   * **The second reading, since the sea-route pass (2026-09-03).** A mover that
   * is not a ship but is *confined to the water* — a caravan running a **sea
   * route** — carries the two harbours its route joins here, and `tileMoveCost`
   * refuses it every other dry hex on the map. It is one sentence read for a
   * piece that swims rather than one that sails: *these are the dry hexes this
   * mover may set foot on*. The two readings do not overlap, because
   * `moveProfile` writes this key only for a hull; a land mover has it only when
   * a caller narrows one deliberately (`routeProfile`, `trade.ts`), which is the
   * safe direction — see `findPath`'s `mover` parameter.
   *
   * Absent otherwise, which is every mover in a game with no navy and no sea
   * route in it.
   */
  ports?: ReadonlySet<Tile>;
  /**
   * The territory this mover is **barred from at peace** — another empire's
   * ground, when the two are not at war (`docs/war-diplomacy.md`, section 3).
   *
   * `ports`' opposite number: that one widens where a hull may stand, this one
   * narrows where an army may go, and both are facts about *the mover's
   * empire* resolved once for the whole sweep. Hoisted for `zocField`'s
   * bargain exactly — the answer is a walk of `state.cities` plus a walk of the
   * roster, and asking it per edge would be both of those tens of thousands of
   * times inside one search. Its lifetime is that one sweep, for
   * `tileOwnerField`'s stated reason.
   *
   * **Absent for every mover it does not bind**, which is nearly all of them: a
   * civilian (a caravan included — a trader is a civilian in combat terms, and
   * "traders free" is that fact rather than a rule of its own), the wild, a
   * seat at war with everybody it has a border with, and every game that has
   * never declared anything. Absence is the fast path and it is the common one.
   */
  closed?: ClosedBorders;
  /**
   * **The enemy land that slows this mover** (The Border Marches): what a step
   * onto a hex costs beyond its usual price. Absent unless an empire at war with
   * this mover holds the card, so nearly every search pays nothing for it. Read
   * in `stepCost` and nowhere else. See `slowGroundFor`.
   */
  slowGround?: SlowGround;
  /**
   * **The enemy hexes whose road this mover burns as it enters** (The Akinji).
   * A road step needs both hexes paved, and the hex the mover leaves has lost
   * its road by then. So a step out of such a hex is never a road step, and the
   * highlight prices what the march will spend. Absent without the card.
   */
  burnsRoads?: BurntGround;
  /**
   * **The land this mover's empire owns, when it counts as road** (The
   * Grenzers). Read by `pavedForMovement`, so a step between two such hexes, or
   * between one and a road, is a road step for every reader of `stepCost`.
   * Absent without the card.
   */
  ownGround?: OwnGround;
}

/** The hexes that count as road for one mover. See `MoveProfile.ownGround`. */
interface OwnGround {
  has(tile: Tile): boolean;
}

/** The toll of enemy land, for one mover and one sweep. See `MoveProfile.slowGround`. */
interface SlowGround {
  /** The extra movement a step onto this hex costs. `0` on most hexes. */
  toll(tile: Tile): number;
  /** The tolls as text, for a memo that keys a route on the mover's profile. */
  print: string;
}

/** The hexes an army burns as it marches. See `MoveProfile.burnsRoads`. */
interface BurntGround {
  burns(tile: Tile): boolean;
  /** The enemies as text, for a memo that keys a route on the mover's profile. */
  print: string;
}

/**
 * Which hexes a mover may not enter because somebody else holds them and
 * nobody has declared anything. See `MoveProfile.closed`.
 *
 * A field rather than a predicate over the state for `ZocField`'s reason: it is
 * asked per edge and its answer changes only when a border moves or a war
 * starts.
 */
interface ClosedBorders {
  /** True when this hex is foreign ground this mover may not set foot on. */
  bars(tile: Tile): boolean;
}

/**
 * The dry hexes a ship may enter: every **coastal** city centre on the map.
 *
 * One rule, in one place, and the coastal half is `isCoastal`'s — the same test
 * `isCoastalCity` and a harbour's site ask, so a town that may build a hull is a
 * town a hull may sit in and the two cannot drift.
 *
 * Foreign towns are deliberately **in** the set, and the seat filter that used
 * to be here would have been a second answer to a question the movement rules
 * already answer better: `canTransit` refuses any hex holding somebody else's
 * city, so a hull cannot march into a stranger's harbour, and
 * `canHoldTakenGround` — which drops that clause precisely because the foreign
 * town is what is being taken — lets a melee hull walk in and capture. See
 * `MoveProfile.ports`.
 *
 * `state.cities` in array order, though the result is a set and the order cannot
 * reach an outcome — the discipline, not the requirement.
 */
export function navalPorts(state: GameState): ReadonlySet<Tile> {
  const ports = new Set<Tile>();
  for (const city of state.cities) {
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile || !isCoastal(state.map, tile)) continue;
    ports.add(tile);
  }
  return ports;
}

/**
 * The profile `unit` is moving with as things stand.
 *
 * `movePurse`'s sibling: the two things a caller has to hoist before a sweep,
 * and both are asked of the state exactly once. An owner who has vanished
 * (impossible in play, reachable from a hand-edited save) simply cannot embark,
 * which is the strictest honest answer.
 */
/**
 * The borders this piece may not cross, or `undefined` when none bind it.
 *
 * **THE** implementation of "civilians pass, military blocked, traders free"
 * (the war ruling, section 3), and it is deliberately written as three
 * questions about the *mover* and one about the *ground*:
 *
 *   · a **civilian** is never bound. `isCivilian` is the same predicate the
 *     capture rule and the stacking rules read, and a caravan is one by
 *     construction (`trades` implies no combat strength), so "traders free" is
 *     a consequence rather than a clause somebody has to remember;
 *   · the **wild** is never bound. It has no diplomacy and every border is open
 *     to it, which is the game the barbarians have always played;
 *   · a seat with **nobody to be barred by** gets `undefined`, so the whole
 *     mechanism costs one `Set.size` check in every game that has not declared
 *     anything.
 *
 * The scout is bound, and that is the ruling read plainly rather than an
 * oversight: a scout is a combat unit (`isCombatant` — it is the one that may
 * embark), it is "military" in every other rule in this simulation, and Civ V
 * turns it back at a closed border exactly like a warrior. An empire that wants
 * to see what is behind a neighbour's fields buys Open Borders or declares.
 *
 * **Open borders is the fourth question and it is about the ground's owner**
 * (schema 57): a border the holder has opened in a live bargain bars nobody,
 * so the clause sits beside `atWar` and reads the same way — one register, one
 * function, no second gate. It is asked of the *holder's* half of the deal,
 * because that is who granted the passage; a one-sided right of way is a
 * bargain this vocabulary can express, and both empires having signed one is
 * simply two clauses answering true.
 *
 * The barred set is built from `state.players` order and read only by `.has`,
 * so nothing about an outcome can depend on it.
 */
function closedBordersFor(state: GameState, unit: Unit, def: UnitDef): ClosedBorders | undefined {
  if (isCivilian(def)) return undefined;
  const owner = playerById(state, unit.ownerId);
  if (owner === undefined || owner.barbarian === true) return undefined;
  const barred = new Set<number>();
  for (const other of state.players) {
    if (other.id === owner.id || other.barbarian === true) continue;
    if (atWar(state, owner.id, other.id)) continue;
    if (bordersOpenTo(state, other.id, owner.id)) continue;
    barred.add(other.id);
  }
  if (barred.size === 0) return undefined;
  const field = tileOwnerField(state);
  const { map } = state;
  return {
    bars(tile: Tile): boolean {
      const holder = field.at(tileIndex(map, tile.col, tile.row));
      return holder !== null && barred.has(holder);
    },
  };
}

/**
 * **What the borders of this mover's enemies cost it** (The Border Marches), or
 * `undefined` when no enemy holds the card.
 *
 * An enemy is an empire at war with the mover's owner, and every empire is an
 * enemy of the barbarians. The cards are asked once for each enemy and the owner
 * field is built once for the sweep, and only when a card answers.
 */
function slowGroundFor(state: GameState, unit: Unit): SlowGround | undefined {
  let tolls: Map<number, number> | undefined;
  for (const other of state.players) {
    if (other.id === unit.ownerId || other.barbarian === true) continue;
    const toll = cardBorderToll(state, other.id);
    if (toll <= 0 || !atWar(state, other.id, unit.ownerId)) continue;
    (tolls ??= new Map()).set(other.id, toll);
  }
  if (tolls === undefined) return undefined;
  const found = tolls;
  const field = tileOwnerField(state);
  const { map } = state;
  return {
    toll(tile: Tile): number {
      const holder = field.at(tileIndex(map, tile.col, tile.row));
      return holder === null ? 0 : (found.get(holder) ?? 0);
    },
    print: [...found].map(([id, toll]) => `${id}:${toll}`).join(','),
  };
}

/**
 * **The enemy hexes this mover burns as it marches** (The Akinji), or `undefined`
 * for a mover without the card, a civilian, or an empire at peace.
 */
function burntGroundFor(state: GameState, unit: Unit, def: UnitDef): BurntGround | undefined {
  if (def.category !== 'military' || !cardBehaviorRule(state, unit.ownerId, 'marchPillages', unit.type)) {
    return undefined;
  }
  const enemies = new Set<number>();
  for (const other of state.players) {
    if (other.id !== unit.ownerId && atWar(state, unit.ownerId, other.id)) enemies.add(other.id);
  }
  if (enemies.size === 0) return undefined;
  const field = tileOwnerField(state);
  const { map } = state;
  return {
    burns(tile: Tile): boolean {
      const holder = field.at(tileIndex(map, tile.col, tile.row));
      return holder !== null && enemies.has(holder);
    },
    print: [...enemies].join(','),
  };
}

/**
 * **The empire's own land as road** (The Grenzers), or `undefined` without the
 * card. Dry land only: a road does not cross water. The owner field is built
 * once for the sweep.
 */
function ownGroundFor(state: GameState, unit: Unit): OwnGround | undefined {
  if (!cardBehaviorRule(state, unit.ownerId, 'bordersAreRoads')) return undefined;
  const field = tileOwnerField(state);
  const { map } = state;
  return {
    has: (tile) => !isWaterTerrain(tile.terrain) && field.at(tileIndex(map, tile.col, tile.row)) === unit.ownerId,
  };
}

export function moveProfile(state: GameState, unit: Unit): MoveProfile {
  const def = unitDef(unit.type);
  const owner = playerById(state, unit.ownerId);
  const cityTiles = new Set<Tile>();
  for (const city of state.cities) {
    const tile = getTileAt(state.map, city.col, city.row);
    if (tile) cityTiles.add(tile);
  }
  const cities = cityTiles.size ? { cityTiles } : {};
  // The borders this piece may not cross, hoisted here beside the embark and
  // port lookups and for their reason: a fact about the mover's *empire*, asked
  // of the state exactly once for the sweep. `undefined` for everything it does
  // not bind, which is the common case — see `closedBordersFor`.
  const closed = closedBordersFor(state, unit, def);
  // The Border Marches and The Akinji, asked once for the sweep and written only
  // when they bind this mover, for the same reason.
  const slow = slowGroundFor(state, unit);
  const burnt = burntGroundFor(state, unit, def);
  const own = ownGroundFor(state, unit);
  const enemyLand = {
    ...(slow === undefined ? {} : { slowGround: slow }),
    ...(burnt === undefined ? {} : { burnsRoads: burnt }),
    ...(own === undefined ? {} : { ownGround: own }),
  };
  // A ship is answered first and separately, because the two abilities are not
  // degrees of one thing: a hull does not embark onto the water, it is refused
  // the land. Its ports are hoisted here for the sweep, beside the embark
  // lookup, so nothing downstream asks the state a second time.
  const ocean = owner !== undefined && techsGrant(owner.techsResearched, 'oceanGoing');
  // What a whole turn is worth to this piece, asked once for the sweep: the
  // shore crossing is priced off it. `fullMovement` and not `unit.movesLeft`,
  // for the reason on the field.
  const full = fullMovement(unit, state);
  // What a road is worth to *this empire's* carts, asked once for the sweep and
  // never per edge. `cardRulePercent` is the one reading of a rule's percentage
  // and `foldCardRulePercent` its one fold, exactly as the settler's discount and
  // the army's payroll are read — see `MoveProfile.roadStep`.
  // **Both vocabularies, summed once** — a card's rule (Interior Lines) and,
  // since batch R2, a strategic resource's (horses, whose whole bonus is that this empire's
  // roads are quicker to march along). Summed before the price is taken, exactly
  // as `ruleFactor` sums the two halves for a city's rules, so two sources of a
  // discount read as one total rather than as two multiplications one after the
  // other. The sign is `CardRule`'s throughout: a negative percentage is a
  // discount.
  const roadStep = roadStepCostWith(
    owner === undefined
      ? 0
      : foldCardRulePercent(cardRulePercent(state, owner.id, 'roadStepCost')) +
        foldRulePercent(resourceRulePercent(state, owner.id, 'roadStepCost')),
  );
  // Admiralty's landing, asked once for the sweep beside the road's price and
  // for its reason: a fact about the empire, never about the water. Written only
  // when it is true, so a profile from a world with no such card in it is the
  // object it always was — `closed`'s bargain one field over.
  const freeLanding =
    owner !== undefined && cardBehaviorRule(state, owner.id, 'freeLanding')
      ? { freeLanding: true as const }
      : {};
  // Riders of the Steppe's, asked once for the sweep beside the landing and for
  // its reason — a fact about the empire *and* this piece's silhouette, and a
  // step's price is asked tens of thousands of times inside one search. Written
  // only when it is true, `freeLanding`'s bargain one field over. The whole
  // piece is passed, so a rule narrowed to a rank (The Chosen Men's Elite
  // units, Dominion batch D11) is read for a piece that holds the rank now.
  const ignoresZoc =
    owner !== undefined && cardZocIgnored(state, owner.id, unit)
      ? { ignoresZoc: true as const }
      : {};
  // The Woodland Bands (Expansionist batch E3), asked once for the sweep and
  // for the landing's reason. Every land piece of the empire, civilians
  // included (the triage's reading 28). Written only when it is true.
  const ignoresWoods =
    owner !== undefined && cardBehaviorRule(state, owner.id, 'woodsWalk')
      ? { ignoresWoods: true as const }
      : {};
  if (isNaval(def)) {
    // Spread rather than assigned, so a mover nothing bars has *no key* and a
    // profile from a world with no diplomacy in it is the object it always was.
    return {
      def,
      embarks: false,
      naval: true,
      ocean,
      full,
      roadStep,
      ...cities,
      ...freeLanding,
      ...ignoresZoc,
      ports: navalPorts(state),
      ...(closed === undefined ? {} : { closed }),
      ...enemyLand,
    };
  }
  // A civilian, or the explorer (user, 2026-08-29: "sailing should also allow
  // scouts to embark") — the one combat unit that may take to the water, read
  // off its row's marker rather than its name, so a later explorer inherits it.
  // Wayfinding's next step (`militaryEmbark`): a soldier may take to the water
  // too. Read as a *widening of who* rather than as a second ability to cross
  // with — `embark` is still the gate on the water itself, so an empire holding
  // the second verb without the first embarks nobody, which is the honest
  // reading of a tree where Wayfinding descends from Sailing.
  const mayEmbark =
    isCivilian(def) ||
    isExplorer(def) ||
    (owner !== undefined && techsGrant(owner.techsResearched, 'militaryEmbark'));
  const embarks =
    mayEmbark && owner !== undefined && techsGrant(owner.techsResearched, 'embark');
  return {
    def,
    embarks,
    naval: false,
    ocean,
    full,
    roadStep,
    ...cities,
    ...freeLanding,
    ...ignoresZoc,
    ...ignoresWoods,
    ...(closed === undefined ? {} : { closed }),
    ...enemyLand,
  };
}

/**
 * Movement points for `mover` to enter this tile, or `null` if it cannot be on
 * this ground at all.
 *
 * THE movement-cost evaluator, and the reason it takes a *mover* rather than
 * only a tile: `ignoresTerrainCost` (`unitData.ts`) is a rule about the price of
 * a step and embarkation is a rule about whether there is a price at all, so
 * both belong where the price is decided and nowhere else. All the readers go
 * through here — `findPath`, `reachableTiles` and `advanceAlongPath` — which is
 * what stops a highlight promising a march the walk will not deliver.
 *
 * `mover` is optional and its absence means *the ground's own price to a land
 * unit*, asked by the callers that are not about a particular piece:
 * `isPassable`, which wants only the `null`, and the interface's route estimate
 * for a unit it has not been handed.
 *
 * The two abilities are read from opposite sides of impassability, and that is
 * the whole of what each one means:
 *
 *   · **`embarks` widens.** Water has `moveCost: null`, so it is the ground the
 *     `null` came from, and an embarked civilian pays `movement.embarkCost` for
 *     the water its terrain row calls `embarkable` (the coast and the lake).
 *     The ocean and mountains are untouched. `isEmbarkableTerrain` is a
 *     narrower question than `isWaterTerrain` on purpose.
 *   · **`ignoresTerrainCost` narrows a price that already exists**, strictly
 *     *after* impassability, so no ability makes a mountain walkable — see
 *     `UnitDef.ignoresTerrainCost`. A scout does not get the sea for free
 *     either: it embarks (the explorer is the one combat unit that may, since
 *     2026-08-29) and pays the same `embarkCost` a settler does.
 *
 * The floor is `rules.movement.minStepCost` rather than a literal 1, so the
 * ability costs whatever the game says a step costs at minimum, and the "no
 * zero-cost edges" guarantee both searches settle on holds for a scout too.
 */
/**
 * The water this mover may be on at all: what the terrain table calls
 * `embarkable` (the coast and the lake), plus the **ocean** once the mover's
 * empire holds The Astrolabe.
 *
 * One reading, asked by both arms of the water clause below, which is what keeps
 * "the ocean opened" from being two rules that could drift: a hull and an
 * embarked settler cross exactly the same sea. It is a *widening* rather than a
 * second table, so mountains stay untouched and nothing about the unopened
 * game changes by a byte.
 *
 * A lake works as the coast does here (the user's ruling of 2026-10-16,
 * `docs/flags.md` (wwwwww)). An embarked piece may cross one, and a hull may
 * enter one from a port beside it. No lake touches the sea, so a hull reaches a
 * lake only through a town that stands beside both.
 */
function openWater(terrain: TerrainId, mover?: MoveProfile): boolean {
  if (isEmbarkableTerrain(terrain)) return true;
  return mover?.ocean === true && isOceanTerrain(terrain);
}

export function tileMoveCost(tile: Tile, mover?: MoveProfile): number | null {
  // **The hills do not slow a slinger** (`UnitDef.ignoresHillCost`, batch L3b).
  // Asked of the *ground's own price* rather than as a discount on the answer,
  // and that is the whole of what the marker means: the hex is priced as the
  // flat land under the climb, so a wooded hill still costs the wood and a
  // mountain is still a mountain. Read here beside `ignoresTerrainCost` for that
  // flag's stated reason — one place the price of a step is decided, and
  // therefore one place the highlight, the estimate and the march agree.
  const climbs = tile.hills && mover?.def?.ignoresHillCost !== true && mover?.ignoresWoods !== true;
  // **The woods at the open-ground price** (The Woodland Bands, Expansionist
  // batch E3): the hex is priced as if nothing grew on it, the hill's reading
  // one field over. Only forest and jungle carry a price of their own
  // (`moveCostOverride`), so the rule reaches those two and nothing else.
  const ground = moveCost(tile.terrain, mover?.ignoresWoods === true ? 'none' : tile.feature, climbs);
  if (ground === null) {
    // A ship's water is the *same* water an embarked settler crosses, and that
    // is deliberate: `isEmbarkableTerrain` is the one reading of "which sea is
    // open", so the day The Astrolabe opens the ocean it opens for both at once
    // and neither this function nor its four readers change.
    if (mover?.naval === true && openWater(tile.terrain, mover)) {
      return RULES.movement.minStepCost;
    }
    if (!mover?.embarks || !openWater(tile.terrain, mover)) return null;
    return RULES.movement.embarkCost;
  }
  // **The land half of the naval rule, and it is a refusal.** A hull pays the
  // floor to enter one of its empire's own coastal city hexes — the launch and
  // the garrison, which is the one thing a ship does ashore — and nothing at all
  // for any other dry ground, whatever the terrain table says it costs a
  // warrior. Read strictly *before* `ignoresTerrainCost`, which is a discount on
  // a price that exists and must never become a way onto a hex.
  if (mover?.naval === true) {
    return mover.ports?.has(tile) === true ? RULES.movement.minStepCost : null;
  }
  // **The land half of the sea-route rule, and it is the same refusal one deck
  // down.** A caravan sent by sea is confined to the water and to the two
  // harbours its route joins (`MoveProfile.ports`, second reading), so every
  // other dry hex is impassable to it — which is what makes a sea route
  // *entirely* a sea route rather than a march with a swim in the middle. Read
  // before `ignoresTerrainCost` for the naval clause's reason exactly: a
  // discount is never a way onto a hex. The ground keeps its own price where it
  // is admitted, so the four readers of `stepCost` price this path exactly as
  // they price the piece's ordinary march over it.
  if (mover?.ports !== undefined && !mover.ports.has(tile)) return null;
  return mover?.def?.ignoresTerrainCost ? RULES.movement.minStepCost : ground;
}

/**
 * True when land units can enter the tile at all, ignoring who is standing on it.
 *
 * Deliberately **land**, and it stayed that way when embarkation landed: this is
 * what a city site, a spawn tile and a barbarian's target ask, and every one of
 * them means "is this dry ground". A city on the ocean floor and a camp on the
 * water are the two things it is here to refuse. "May *this* piece go there" is
 * `canTransit`, which takes the piece.
 */
export function isPassable(tile: Tile): boolean {
  return tileMoveCost(tile) !== null;
}

/**
 * May `unit` move *through* this tile? Ground this mover can be on, with nothing
 * **hostile** standing on it that could swing back and no **foreign city** on it
 * either. Friendly units are walked past, not around; a friendly city is ground
 * like any other; and a hex holding nothing but an enemy's civilians is ground a
 * soldier at war with them takes by walking onto it (the last clause below).
 *
 * **Hostile, since the passing ruling** (`docs/flags.md` (ooooo), rule 1: *"units
 * should be able to move past units that are blocking them if they have enough
 * movement… this should apply only on civs you're not at war with"*). A piece
 * belonging to a seat this empire has not declared on is not a wall — it is a
 * hex the column files through, exactly as it files through one of its own —
 * and only a seat at war holds ground. The wild is at war with everybody
 * (`atWar`), so a raider blocks as it always did and no barbarian clause was
 * needed here or in the field.
 *
 * Transit is the whole of what that widens: `canStopOn` refuses to *rest* on a
 * stranger's hex one function down, so two empires at peace still never share a
 * hex. The two questions were always different and this is the ruling that makes
 * the difference visible.
 *
 * The city clause is what makes a town capturable at all (2026-08-28): before
 * it, nothing asked a hex "is this somebody's else's city", so a unit could
 * `moveUnit` onto an empty foreign city hex, and once it stood there the town
 * had no military slot left for anybody's attack to resolve against — a march
 * had made the place uncapturable. Taking a foreign city is capture's job
 * (`capturesCity` in `combat.ts`, an *arrival*, not a step), never an ordinary
 * march's — so this asks `cityAt` and refuses transit outright when the tile
 * holds a city that is not the mover's own. There are no alliances, so "own"
 * is the only exemption; a captured city reads as its new owner's the instant
 * `captureCity` writes it, so the winner may walk in that same turn.
 *
 * `mover` defaults to the unit's own profile so every existing caller reads the
 * same as it always did, and the two sweeps pass theirs in — the default is a
 * `playerById` per edge otherwise, which is the lookup `moveProfile` exists to
 * do once.
 */
export function canTransit(
  state: GameState,
  unit: Unit,
  tile: Tile,
  mover: MoveProfile = moveProfile(state, unit),
  ground?: TransitField,
): boolean {
  if (tileMoveCost(tile, mover) === null) return false;
  return transitPast(unit, tile, mover, standingOn(state, tile, unit.ownerId, ground));
}

/**
 * What is standing on this hex against this seat: **the field when a search
 * brought one**, the walks otherwise (the M-series hoist; `docs/flags.md`
 * (fffff)'s follow-up row).
 *
 * The two linear walks used to open `state.cities` and `state.units` per *edge*
 * — forty towns and three hundred pieces on a developed board, tens of thousands
 * of edges in one sweep. That is `zocField`'s bargain word for word, and it is
 * taken here the same way: one pass over the board per search, one byte per
 * tile, and an edge nowhere near anybody costs a single array read. See
 * `transitField`.
 *
 * The seat is compared rather than assumed. A field is a reading *against one
 * owner*, and a caller that handed one built for somebody else would be handed a
 * quietly wrong board; the compare costs nothing and makes that impossible, so a
 * mismatch falls back to the walks rather than lying. `undefined` — nobody
 * hoisted anything — takes the same road.
 *
 * It is a function of its own so that `canStopOn` can read the hex **once** for
 * both of its questions: the gate's and its own.
 */
function standingOn(
  state: GameState,
  tile: Tile,
  ownerId: number,
  ground?: TransitField,
): number {
  if (ground !== undefined && ground.ownerId === ownerId) {
    return ground.blocked[tileIndex(state.map, tile.col, tile.row)]!;
  }
  return standingBits(state, tile, ownerId);
}

/**
 * `canTransit` minus the ground, over a hex already read — the three clauses
 * about *who is there*, in the order the ruling states them.
 *
 * Split out for `standingOn`'s reason and no other: it is `canTransit`'s body,
 * and `canTransit`'s docblock is the rule of record for every line of it.
 */
function transitPast(unit: Unit, tile: Tile, mover: MoveProfile, standing: number): boolean {
  if ((standing & FOREIGN_CITY) !== 0) return false;
  /**
   * **A closed border is a wall, not a toll** (the war ruling, section 3).
   *
   * It is one clause *here* rather than a gate of its own, and that is the whole
   * design: everything downstream of `canTransit` inherits it by construction —
   * `findPath` will not route through it, `reachableTiles` will not highlight
   * it, `canStopOn` refuses a march that would end there, and `moveUnit` is
   * refused with the same reading the highlight drew. A parallel gate would be
   * the one thing the movement rules cannot afford: a promise the board breaks.
   *
   * It is a wall rather than a `zocExtraCost`-style toll because it is not a
   * price at all — there is no amount of movement that buys passage — and it
   * therefore belongs with impassability rather than in `stepCost`.
   *
   * Asked of the mover's hoisted `closed` field, which is absent for a
   * civilian, for a caravan, for the wild, and for every seat with nobody to be
   * barred by. See `closedBordersFor`.
   */
  if (mover.closed?.bars(tile) === true) return false;
  /**
   * **A piece that can swing back is the wall, and only that.** Asked here
   * rather than beside the town above, so the closed border keeps its place in
   * the order: a hex a wall bars is refused without anybody counting who is
   * standing on it.
   *
   * At war with the seat that holds it and armed, so it holds ground: there is
   * no amount of movement that buys passage past a spearman, which is the whole
   * of what a front line is. A piece of a seat at peace sets no bit here at all
   * — see `standingBits`, and the ruling quoted at the head of this function.
   */
  if ((standing & HOSTILE_SOLDIER) !== 0) return false;
  /**
   * **A hex holding nothing but somebody else's civilians is not a wall** — it
   * is ground a soldier takes by walking onto it (`docs/flags.md`, the archer
   * ruling: "a settler is taken by walking onto it").
   *
   * The rule was already half here. A melee blow on a lone civilian has been an
   * *advance* since 2026-08-28 — the attacker steps onto the hex and
   * `arriveOnTile` hands over everybody standing on it — so the ground was
   * always enterable; what was missing was a way to say so with a march, which
   * left an archer with no gesture but a shot. Written as one clause in
   * `canTransit` for the reason the closed-border clause above gives: everything
   * downstream inherits it by construction, so the route the highlight draws,
   * the route `findPath` returns and the step `advanceAlongPath` spends are one
   * answer rather than three that could drift.
   *
   * Two conditions now, where there were three: **at war** and **civilian** are
   * the bit itself (`HOSTILE_CIVILIAN`, swept per piece against this seat), and
   * the third is asked of the mover —
   *
   *   · **Armed.** A settler does not capture a settler. `isCombatant` is the
   *     same question the fight asks of an attacker, and it is what keeps this
   *     a rule about soldiers taking ground rather than a new way for a worker
   *     to be stolen by a worker.
   *
   * The clause that used to read "at war with **every** one of them" has moved
   * down to `canStopOn`, where it belongs: a neighbour's cart parked among an
   * enemy's is now something a column walks *through* (rule 1) and still never
   * rests on, so the taking cannot reach anybody this empire is at peace with.
   *
   * The foreign-city clause above already ran, so a town nobody is holding is
   * still refused: a city is taken by capture, never by a march.
   */
  if ((standing & HOSTILE_CIVILIAN) !== 0 && !isCombatant(unitDef(unit.type))) return false;
  return true;
}

/**
 * May `unit` end its move on this tile? Everything `canTransit` wants, plus **no
 * stranger standing here**, plus room under the stacking cap for the unit's own
 * category. The unit is excluded from its own count, so "may I stay here?" is
 * always true.
 *
 * **The stranger clause is rule 1's other half** (`docs/flags.md` (ooooo)).
 * Transit now admits a hex held by a seat this empire is at peace with, so the
 * refusal that used to fall out of `canTransit` has to be said here or two
 * empires at peace would share a hex: a piece is *passed through*, never rested
 * on. It is asked of the peaceful bit alone, because the hostile ones are
 * already answered above — a soldier at war is a wall, and a hex of enemy
 * civilians is ground this piece is taking, which is exactly the one case where
 * somebody else's piece is standing where the march ends.
 *
 * **A caravan is neither a stranger nor stopped by one** (`docs/flags.md`
 * (kkkkkk)). Going out, it sets no bit at all one function down (`pieceBits`),
 * so a hex holding nothing but somebody else's carts reads as empty ground to
 * every gate in this file. Coming in, the stranger clause below excuses a
 * caravan *mover*, so a cart may come to rest among a neighbour's pieces — the
 * overlap the ruling asks for in as many words. The cap half was always true
 * (`hasStackingRoom` answers a caravan before it counts anything), so all three
 * halves of "a trader is a marker, not a piece" are readings of `stacksFreely`
 * and of nothing else.
 *
 * `trading` is the piece this one is **changing places with** (rule 3, the
 * swap): it is stepping the other way in the same command, so it is excused
 * from the count rather than blocking a hex it is about to leave. Nothing else
 * passes it, and it is the mover's own `exceptId` rather than a second
 * exemption because a swapping piece is never standing on the hex it is asking
 * about — see `planSwap`, which is the only caller.
 */
export function canStopOn(
  state: GameState,
  unit: Unit,
  tile: Tile,
  mover: MoveProfile = moveProfile(state, unit),
  ground?: TransitField,
  trading?: Unit,
): boolean {
  if (tileMoveCost(tile, mover) === null) return false;
  // One reading of the hex for both questions — see `standingOn`.
  const standing = standingOn(state, tile, unit.ownerId, ground);
  if (!transitPast(unit, tile, mover, standing)) return false;
  const { category } = unitDef(unit.type);
  // **…and a caravan is stopped by nobody either** — the other half of the
  // marker (`docs/flags.md` (kkkkkk), the user: *"players at peace can just have
  // overlap"*). A cart takes no slot and bars no hex, so the hex it comes to
  // rest on is nobody's to refuse it; the two clauses together are "it does not
  // interact with units", said once from each side. Only the *peaceful* bit is
  // excused: at war a hostile soldier is still a wall to a caravan exactly as it
  // is to everybody else, and that refusal has already run in `transitPast`.
  if ((standing & PEACEFUL_UNIT) !== 0 && !stacksFreely(category)) return false;
  // Nobody stands here, so there is nobody for the stacking cap to count.
  if (ground?.ownerId === unit.ownerId && ground.occupied[tileIndex(state.map, tile.col, tile.row)] === 0) {
    return true;
  }
  return hasStackingRoom(state, tile.col, tile.row, category, trading?.id ?? unit.id);
}

/**
 * Is this hex one `unit` **takes by walking onto it** rather than one it attacks
 * — somebody else's civilians standing on ground this piece could come to rest
 * on (`docs/flags.md`, the archer ruling)?
 *
 * The composed reading, and the *whole* of the question both the fight and the
 * interface ask: `planCombat` refuses a bombardment of such a hex ("a settler is
 * taken by walking onto it"), and `controls.ts` reads a right-click on one as a
 * march. It is written here rather than in `combat.ts` so that the movement rule
 * and the two rules built on it cannot disagree — the second half is literally
 * `canStopOn`, which is the function that decides whether the march this refusal
 * sends the player to would be accepted.
 *
 * `canStopOn` carries every condition worth naming and none of them twice: the
 * ground under the mover's own profile, the foreign town that is never walked
 * into, the war the taking needs, that the mover is armed at all, and room under
 * the stacking cap. So the clause in front of it is only the one thing
 * `canStopOn` cannot tell an empty meadow from — that there is somebody standing
 * here to take.
 *
 * **One hex escapes that list and is still answered `true`**: somebody else's
 * caravan at peace (`docs/flags.md` (kkkkkk)). A cart blocks nobody now, so the
 * march is legal and this says so — and the three readers all want that answer,
 * because every one of them is asking "is the right button a march or a blow"
 * and a blow at peace is refused anyway. What is *taken* there is nothing at
 * all: the war moved to `arriveOnTile`, which is the one place the taking
 * happens and the one place that can refuse it.
 *
 * It answers **false** for a hex the piece could never stand on, and that is the
 * rule and not a gap: an embarked worker on the coast is ridden down by a
 * landsman like anything else, because a capture that could not be walked into
 * would be a capture with nowhere to happen (`canAdvanceOnto` in `combat.ts`
 * says the same thing from the other side).
 */
export function takesByWalking(state: GameState, unit: Unit, tile: Tile): boolean {
  if (undefendedCiviliansOn(state, tile.col, tile.row, unit.ownerId) === null) return false;
  return canStopOn(state, unit, tile);
}

// --- the swap ---------------------------------------------------------------

/**
 * Two of one seat's soldiers changing places: who moves, and along which route
 * each of them walks (`docs/flags.md` (ooooo), rule 3).
 *
 * The **whole** of the order, resolved before anything moves, because the swap
 * is one command that spends two pieces and a half-taken one would be a board
 * with a column in two places at once. `path` is the mover's, `back` is the same
 * hexes read the other way round, and the last cell of `back` is the hex the
 * mover is standing on right now.
 */
export interface SwapPlan {
  /** The piece standing on the target hex. It walks `back`. */
  sitter: Unit;
  /** The mover's route: the hexes it steps onto in order, the sitter's last. */
  path: Cell[];
  /** The sitter's route: the same hexes reversed, the mover's own hex last. */
  back: Cell[];
}

/**
 * Can this piece walk the **whole** of `path` on the points it is holding right
 * now?
 *
 * `pathTurns` asked as a yes-or-no — same purse, same `stepCost`, same "a step
 * onto a tile always succeeds while any movement remains" — and it is a separate
 * loop for one reason: the estimate *stops counting* at a waypoint nothing can
 * walk on (an order about to be abandoned is not an order about to take
 * forever), while this has to answer **no** to exactly that. A swap is refused
 * before it happens or not at all, so the question it asks is the strict one.
 *
 * It prices through `stepCost` like the four readers and adds nothing of its
 * own; `canTransit` is asked beside it because a route found for one piece is
 * being walked by another, and the two may not be able to cross the same ground
 * (a hull and a spearman are both soldiers of the same seat).
 */
function walkFitsThisTurn(
  state: GameState,
  unit: Unit,
  path: readonly Cell[],
  mover: MoveProfile = moveProfile(state, unit),
): boolean {
  const { map } = state;
  let from = getTileAt(map, unit.col, unit.row);
  if (!from) return false;
  const field = zocField(state, unit.ownerId);
  const ground = transitField(state, unit.ownerId);
  let budget = Math.max(0, unit.movesLeft);
  for (const cell of path) {
    // Nothing left to start the step with: the march would stop here and store
    // the rest, which is a march and not a swap.
    if (budget <= 0) return false;
    const to = getTileAt(map, cell.col, cell.row);
    if (!to) return false;
    if (!canTransit(state, unit, to, mover, ground)) return false;
    const price = stepCost(map, from, to, mover, field);
    if (price === null) return false;
    budget = Math.max(0, snapMovement(budget - price.cost));
    from = to;
  }
  return true;
}

/**
 * The cheapest route to a hex this piece may **walk onto but not rest on** —
 * `findPath`'s search with the goal admitted by `canTransit`.
 *
 * The one caller is `planSwap`, and the narrowing is the whole of why it is
 * safe: the goal is a hex holding one of this seat's own soldiers, which rule 1
 * already lets the column file through, and what happens when it gets there is
 * the sitter's walk rather than a stacking rule quietly bent. Every other clause
 * of the search — the ground, the tolls, the ties, the order — is `findPath`'s
 * unchanged.
 */
function findSwapPath(
  state: GameState,
  unit: Unit,
  goal: Tile,
  mover: MoveProfile = moveProfile(state, unit),
): Cell[] | null {
  return searchPath(state, unit, goal, mover, undefined, canTransit).path;
}

/**
 * The swap `unit` would make by being ordered onto `tile`, or `null` when that
 * is not a swap — which is nearly always.
 *
 * **One reading, two readers**, and that is the whole design: the highlight asks
 * it to decide whether to offer the hex (`reachableTiles`), and the reducer asks
 * it to decide whether to accept the order (`applyMoveUnit`). They therefore
 * agree hex for hex by construction, including the ties inside A* — a plan built
 * twice is built the same way twice, so the sitter is priced along the very
 * route the mover will walk.
 *
 * Five refusals, and each is the ruling's own sentence:
 *
 *   · **a military piece.** `isCombatant` of both, the same predicate the fight
 *     and the picket read. A worker does not trade places with anybody and
 *     nobody trades places with a worker — a civilian is carried, taken or left,
 *     never exchanged;
 *   · **its own seat's.** Somebody else's soldier is fought or walked past, and
 *     `canTransit` has already decided which;
 *   · **a route it can walk at all**, priced through `stepCost` like every other
 *     march (`findSwapPath`);
 *   · **both walks fit this turn.** The mover's whole path and the sitter's
 *     whole way back, each out of its own purse (`walkFitsThisTurn`). A swap is
 *     not a standing order: a piece that cannot complete the exchange now does
 *     not start it, because the half-walked version is two columns tangled in a
 *     pass with nobody's order intact;
 *   · **each has room where it lands**, with the other excused from the count
 *     for the hex it is leaving (`canStopOn`'s `trading`). That is what refuses
 *     the trade between a hull and a spearman without a naval clause: the ground
 *     each is asked to stand on is asked of its own profile.
 *
 * The sitter is the **first** of this seat's soldiers standing there, in
 * `state.units` order, which is the same tie-break every sweep of the board
 * takes. Today the stacking cap makes that a list of one.
 */
export function planSwap(state: GameState, unit: Unit, tile: Tile): SwapPlan | null {
  if (!isCombatant(unitDef(unit.type))) return null;
  if (tile.col === unit.col && tile.row === unit.row) return null;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  let sitter: Unit | undefined;
  for (const piece of state.units) {
    if (piece.id === unit.id) continue;
    if (piece.ownerId !== unit.ownerId) continue;
    if (piece.col !== tile.col || piece.row !== tile.row) continue;
    if (!isCombatant(unitDef(piece.type))) continue;
    sitter = piece;
    break;
  }
  if (sitter === undefined) return null;

  const mover = moveProfile(state, unit);
  const path = findSwapPath(state, unit, tile, mover);
  if (path === null || path.length === 0) return null;
  // The reverse: the hexes of the outward route read backwards, ending on the
  // hex the mover is standing on. The sitter's own first step is the mover's
  // last one taken the other way, which is what makes this *one* route walked
  // from both ends rather than two routes that could disagree about the ground.
  const back: Cell[] = [];
  for (let at = path.length - 2; at >= 0; at--) back.push({ ...path[at]! });
  back.push({ col: here.col, row: here.row });

  const sitterProfile = moveProfile(state, sitter);
  if (!walkFitsThisTurn(state, unit, path, mover)) return null;
  if (!walkFitsThisTurn(state, sitter, back, sitterProfile)) return null;
  if (!canStopOn(state, unit, tile, mover, undefined, sitter)) return null;
  if (!canStopOn(state, sitter, here, sitterProfile, undefined, unit)) return null;
  return { sitter, path, back };
}

// --- what is standing on the board ------------------------------------------

/** A hex with somebody else's town on it. One bit of `TransitField.blocked`. */
const FOREIGN_CITY = 1;
/**
 * A hex with a piece on it that **can swing back**: a seat this empire is at war
 * with, armed. The wall.
 */
const HOSTILE_SOLDIER = 2;
/**
 * A hex with an enemy **civilian** on it: ground an armed piece takes by walking
 * onto it, and a wall to everybody else.
 */
const HOSTILE_CIVILIAN = 4;
/**
 * A hex with a piece of a seat this empire is **at peace with** on it: walked
 * through, never rested on (`docs/flags.md` (ooooo), rule 1).
 *
 * Three bits where there was one, and the split is the ruling: what a foreign
 * piece does to a march now depends on whether anybody has declared anything, so
 * the field has to have asked. Every one of them is a fact about a *pair* of
 * seats, which is why a field is worthless to anybody but the seat it was swept
 * for — see `TransitField.ownerId`.
 */
const PEACEFUL_UNIT = 8;

/**
 * What stands in one mover's way, against one seat, resolved once per search.
 *
 * `zocField`'s twin and built for the same measurement: the two questions
 * `canTransit` asks of a hex — *is somebody else's town here* (`cityAt`, a walk
 * of `state.cities`) and *is somebody else's piece here* (`hasForeignUnit`, a
 * walk of `state.units`) — were linear scans **per edge**. On the developed
 * standard fixture that is forty-one towns and two hundred and seventy-three
 * pieces, sixty thousand times in one bot's turn; measured, the unit walk alone
 * was the single dearest self-time row in an End Turn.
 *
 * One byte per tile and both bits in it, because the pair is always asked
 * together and one array read is cheaper than two. `ownerId` rides along so the
 * reading can never be spent against the wrong seat — see `canTransit`, which
 * compares it and falls back to the walks rather than trusting a stranger's
 * field.
 *
 * **Lifetime is one search**, exactly as the zone of control's is, and for the
 * identical reason: a piece that moves changes the answer, and a field held
 * across a mutation would be a promise the board breaks. Nothing stores one on
 * the state.
 *
 * The board is swept by **array order** and marked by tile index — nothing here
 * iterates a `Map` or a `Set`, and the marks are idempotent, so the field is a
 * pure function of the state whatever order the pieces happen to be in.
 */
interface TransitField {
  /** The seat this reading is *against*. A field is worthless to anybody else. */
  readonly ownerId: number;
  /**
   * Per tile index: `FOREIGN_CITY`, `HOSTILE_SOLDIER`, `HOSTILE_CIVILIAN` and
   * `PEACEFUL_UNIT`, or nothing. The three piece bits are OR'd across everybody
   * standing there, so a hex carrying an enemy's worker and a neighbour's scout
   * reads as both and each clause finds its own answer.
   *
   * That OR is also why the caravan's exemption is written where the bits are
   * *made* rather than where they are read: once they are folded together, no
   * reader can tell which piece put which bit in. See `pieceBits`.
   */
  readonly blocked: Uint8Array;
  /**
   * Per tile index: 1 when any piece stands here, this seat's own included, so
   * `canStopOn` can skip the stacking walk for the many hexes nobody stands on.
   */
  readonly occupied: Uint8Array;
}

/**
 * The bits one standing piece sets against `ownerId` — the whole of what the
 * gates above know about somebody else's unit, in one place.
 *
 * Written once and read twice, which is the point: `transitField` sweeps the
 * board with it and `standingBits` walks one hex with it, so the hoisted field
 * and the fallback walk cannot mean different things. A piece of this seat's own
 * sets nothing at all — a column files through its own army, and whether it may
 * *stop* there is the stacking cap's question and always was.
 *
 * `atWar` is asked per piece rather than per edge, which is the bargain the
 * whole field is: a walk of `state.wars` a few hundred times per search instead
 * of tens of thousands. The wild answers true against everybody, so the raiders
 * keep the wall they always had.
 */
function pieceBits(piece: Unit, ownerId: number, atWarWith: SeatAtWar): number {
  if (piece.ownerId === ownerId) return 0;
  /**
   * **A caravan is a marker on the ground, not a piece in the way**
   * (`docs/flags.md` (kkkkkk), the user: *"think of the trader unit as just a
   * placeholder position for pillaging, but otherwise does not interact with
   * units"*). It sets **no bit at all**, so it is neither a wall nor a hex
   * somebody may not rest on, at war or at peace, for a mover of any kind —
   * another caravan included.
   *
   * It is written *here* and could not honestly be written anywhere downstream,
   * which is the whole argument for the line: the bits are OR'd across
   * everybody standing on the hex (`TransitField.blocked`), so by the time
   * `canStopOn` reads them a hex holding a neighbour's cart and a hex holding a
   * neighbour's spearman are the same byte. The only moment a caravan can be
   * excused is the moment its own bits are counted, and this is that moment —
   * shared by the sweep (`transitField`) and the one-hex walk (`standingBits`),
   * so the field and its fallback cannot mean different things.
   *
   * The bug it fixes is the one the ruling was written for: an international
   * route's goal is the partner's doorstep, and one peaceful foreign piece
   * parked there denied the path — a rival's *caravan* most of all, since a
   * caravan is exactly what stands on a trade partner's gate.
   *
   * Asked of `stacksFreely` rather than of `trades`, and the two are not the
   * same question. `trades` is a marker about **commerce** — a cargo hull, if
   * one is ever built, would carry it and would still be a ship that holds its
   * hex — while this is a question about **the ground**: does this piece occupy
   * the hex at all. `stacksFreely` is already the reading of "takes nobody's
   * slot" (`units.ts`), and after this line it is the reading of "stands in
   * nobody's way" too, which is the ruling's own sentence said once.
   */
  if (stacksFreely(unitDef(piece.type).category)) return 0;
  if (!atWarWith(piece.ownerId)) return PEACEFUL_UNIT;
  return isCombatant(unitDef(piece.type)) ? HOSTILE_SOLDIER : HOSTILE_CIVILIAN;
}

/** The answer to "is this seat at war with the one a sweep is reading for?" */
type SeatAtWar = (seat: number) => boolean;

/**
 * `atWar` against one seat, asked once for each other seat in a sweep.
 *
 * A board sweep meets a few hundred pieces and only a handful of seats, so most of
 * its asks repeat the one before. The answers live as long as the sweep that made
 * this reader, and no sweep writes a war, so none of them can go stale.
 */
function warReader(state: GameState, ownerId: number): SeatAtWar {
  const known: boolean[] = [];
  return (seat) => (known[seat] ??= atWar(state, ownerId, seat));
}

/**
 * What is standing on one hex, off `state.units` — the walk the field replaces,
 * kept for every caller that hoisted nothing.
 *
 * `foreignCityOn`'s sibling, and the same promise: one hex, the same bits, the
 * same `pieceBits` the sweep marked them with.
 */
function standingBits(state: GameState, tile: Tile, ownerId: number): number {
  let bits = foreignCityOn(state, tile, ownerId) ? FOREIGN_CITY : 0;
  const atWarWith = warReader(state, ownerId);
  for (const piece of state.units) {
    if (piece.col !== tile.col || piece.row !== tile.row) continue;
    bits |= pieceBits(piece, ownerId, atWarWith);
  }
  return bits;
}

/**
 * The field, swept once.
 *
 * A piece or a town whose coordinates are not a hex of this board is skipped
 * rather than wrapped, and that is the exact reading the two walks give: both
 * compare `col` and `row` for equality against a tile the caller already holds,
 * so a position that is not a canonical in-range pair matches no tile at all.
 * Wrapping it in here would invent a blocker on the far side of the seam.
 */
export function transitField(state: GameState, ownerId: number): TransitField {
  const held = fieldsHeldFor(state);
  if (held === null) return sweepTransitField(state, ownerId);
  const kept = held.transit[ownerId];
  heldFieldsTally.asked += 1;
  if (kept !== undefined) {
    heldFieldsTally.kept += 1;
    if (slateShadow()) shadowField('transitField', ownerId, kept, sweepTransitField(state, ownerId));
    return kept;
  }
  const fresh = sweepTransitField(state, ownerId);
  held.transit[ownerId] = fresh;
  return fresh;
}

// --- fields held for a reader that writes nothing (bot batch BP14) -----------

/**
 * **The two fields of a search, kept while a reader that writes nothing asks**
 * (bot batch BP14, the decision-speed pass).
 *
 * Every search sweeps the board twice before its first step: `transitField`
 * (who stands where, and what is a wall) and `zocField` (who holds ground). A
 * bot decision asks many searches of one board that nothing moves. BP14 counted
 * 3,069 transit sweeps and 4,267 zone sweeps in five late turns of seed 42, and
 * 85% to 88% of them swept a board for a seat that had been swept already in
 * the same decision.
 *
 * `withFieldsHeld` opens the scope, and the bot opens it around each decision
 * (`nextBotDecision`, `src/ai/bot.ts`). Inside it each field is swept once for
 * each board and seat, and kept until the outermost scope closes. Outside it,
 * a caller gets fresh fields. The movement range also opens a scope for its swap checks.
 *
 * **Why the kept field is the fresh one.** A field is a function of the board
 * object it is asked of and the seat: `state.units`, `state.cities`,
 * `state.wars`, `state.players` (the Great Wall's law), `state.tileOwner` and
 * the map. A reader inside the scope writes to none of them on the real board.
 * The boards it builds for itself (a copy with one piece moved, a copy with a
 * town or a technology added) are new objects with their own entry, and each
 * is written only as it is built, before any search is asked of it. The entry
 * is also checked against the board's revision and the identity and length of
 * the arrays it reads, so a board written in place is swept again. With the
 * slate's shadow on (`setSlateShadow`) every kept field is swept again and
 * compared.
 */
interface HeldFields {
  revision: number;
  units: readonly Unit[];
  unitCount: number;
  cities: GameState['cities'];
  cityCount: number;
  wars: GameState['wars'];
  players: GameState['players'];
  tileOwner: GameState['tileOwner'];
  map: GameState['map'];
  /** By seat id. */
  transit: (TransitField | undefined)[];
  /** By seat id. */
  zoc: (ZocField | undefined)[];
}

let heldFields: WeakMap<GameState, HeldFields> | null = null;
let heldDepth = 0;

/**
 * Fields asked inside the scope, and how many were answered from what it kept.
 * For the measurement and the tests; nothing in a search reads it.
 */
export const heldFieldsTally = { asked: 0, kept: 0 };

/**
 * Runs `read` with the search fields kept for each board and seat. Only a
 * reader that writes no board may open it. Nested scopes share the outer one,
 * and everything kept is dropped when the outermost closes.
 */
export function withFieldsHeld<T>(read: () => T): T {
  if (heldDepth === 0) heldFields = new WeakMap();
  heldDepth += 1;
  try {
    return read();
  } finally {
    heldDepth -= 1;
    if (heldDepth === 0) heldFields = null;
  }
}

/**
 * **The scope that is open now**, as an object that stays the same until the
 * outermost `withFieldsHeld` closes, or `null` outside one.
 *
 * The route surveys (`routeSurveys.ts`) keep a few things for the length of a
 * scope, as this file keeps the fields. They key them on this object, so what
 * they keep is dropped with the scope. Read it; never write to it.
 */
export function fieldsHeldScope(): object | null {
  return heldFields;
}

/** This board's kept fields, or `null` outside the scope. A board that changed starts afresh. */
function fieldsHeldFor(state: GameState): HeldFields | null {
  if (heldFields === null) return null;
  const held = heldFields.get(state);
  if (
    held !== undefined &&
    held.revision === state.revision &&
    held.units === state.units &&
    held.unitCount === state.units.length &&
    held.cities === state.cities &&
    held.cityCount === state.cities.length &&
    held.wars === state.wars &&
    held.players === state.players &&
    held.tileOwner === state.tileOwner &&
    held.map === state.map
  ) {
    return held;
  }
  const fresh: HeldFields = {
    revision: state.revision,
    units: state.units,
    unitCount: state.units.length,
    cities: state.cities,
    cityCount: state.cities.length,
    wars: state.wars,
    players: state.players,
    tileOwner: state.tileOwner,
    map: state.map,
    transit: [],
    zoc: [],
  };
  heldFields.set(state, fresh);
  return fresh;
}

/** The shadow check of a kept field: throws when a fresh sweep differs. */
function shadowField(what: string, ownerId: number, kept: object, fresh: object): void {
  const print = (field: object): string =>
    JSON.stringify(field, (_key, value: unknown) => (value instanceof Uint8Array ? Array.from(value).join('') : value));
  if (print(kept) === print(fresh)) return;
  throw new Error(`field shadow: the kept ${what} for seat ${ownerId} is stale`);
}

/** `transitField`'s sweep, taken fresh. */
function sweepTransitField(state: GameState, ownerId: number): TransitField {
  const { map } = state;
  const blocked = new Uint8Array(map.tiles.length);
  const occupied = new Uint8Array(map.tiles.length);
  const onBoard = (col: number, row: number): boolean =>
    col >= 0 && col < map.width && row >= 0 && row < map.height;
  const atWarWith = warReader(state, ownerId);
  for (const unit of state.units) {
    if (!onBoard(unit.col, unit.row)) continue;
    const at = tileIndex(map, unit.col, unit.row);
    occupied[at] = 1;
    blocked[at]! |= pieceBits(unit, ownerId, atWarWith);
  }
  for (const city of state.cities) {
    if (city.ownerId === ownerId) continue;
    if (!onBoard(city.col, city.row)) continue;
    blocked[tileIndex(map, city.col, city.row)]! |= FOREIGN_CITY;
  }
  return { ownerId, blocked, occupied };
}

/**
 * Somebody else's town on this hex, off `state.cities` — the walk the field
 * replaces, kept for every caller that hoisted nothing.
 *
 * `cityAt` returns the *first* city standing on a hex and this asks whose it is,
 * which is the reading `canTransit` has always taken; two towns cannot share a
 * hex, so the field's bit and this sentence are the same answer.
 */
function foreignCityOn(state: GameState, tile: Tile, ownerId: number): boolean {
  const city = cityAt(state, tile.col, tile.row);
  return city !== undefined && city.ownerId !== ownerId;
}

// --- zone of control --------------------------------------------------------

/**
 * The enemy pieces whose zone of control binds one mover, resolved once.
 *
 * A field rather than a query because the rule is asked per *edge* — tens of
 * thousands of times inside one sweep — while its answer changes only when
 * somebody moves. `sources` is every hex an enemy projects from, deduplicated
 * by tile (two raiders sharing a hex are one place, and a garrison standing in
 * its own city is the same); `adjacent` is the fast reject, one byte per tile
 * index, so an edge nowhere near an enemy costs a single array read.
 */
interface ZocField {
  /** Hexes an enemy combat unit or an enemy city projects control from. */
  readonly sources: readonly Tile[];
  /** Per tile index: 1 when at least one source stands one hex away. */
  readonly adjacent: Uint8Array;
  /** Per tile index: 1 when this hex is one of `sources`. */
  readonly isSource: Uint8Array;
}

/**
 * Who exerts a zone of control against `ownerId`, as of right now.
 *
 * Three clauses, and they are the whole rule:
 *
 *   - **A piece of a seat this empire is at war with.** *Foreign* until the
 *     passing ruling (`docs/flags.md` (ooooo), rule 2: *"units should not exert
 *     ZOC if you're not at war with them"*) — a picket is a thing an army does
 *     to an enemy, and a neighbour's spearman standing on the road at peace is
 *     traffic, not a line. `atWar` is the same register `canTransit`'s wall
 *     reads, so the two halves of "that seat is hostile" can never drift, and
 *     the wild is at war with everybody — which is what still makes the raiders
 *     bind an empire without a barbarian special case.
 *   - **Combat units only.** A settler does not hold a line; `isCombatant` is
 *     the same predicate that decides who may be attacked and who is captured,
 *     so a civilian exerts nothing here for the reason it defends nothing there.
 *     Ranged and melee are alike: a hex within reach of an archer is a hex you
 *     do not stroll along, and `ignoresTerrainCost` is about the *ground*, so a
 *     scout is bound exactly as a swordsman is.
 *   - **Enemy cities.** A town is a garrison that cannot be killed by a march,
 *     and Civ V's rule is that it holds ground like one. At war, for the piece
 *     clause's reason exactly: nobody is picketed by a neighbour's gate.
 *   - **Enemy *borders*, for a seat whose law says so** — the Great Wall, and
 *     the only card in the game that speaks to this field (`rule: 'borders'`). Every hex
 *     that empire owns projects control exactly as one of its spearmen would,
 *     which means that inside such a border **every step pays the toll**: a
 *     mover crossing it is always leaving one owned hex alongside another, so it
 *     pays `zocExtraCost` on top of the ground for every hex of the crossing.
 *     That is the intent and it is Civ V's Great Wall — a wall is not a fence,
 *     it is a country that is slow to cross.
 *
 * The clause is a *source*, and that is the whole of why it costs nothing else:
 * the toll's arithmetic (`zocBinds`, `stepCost`) and its four readers are
 * untouched, because they only ever ask this field what it projects from. It is
 * hoisted once per search like everything else here.
 *
 * The border sweep is **positional** — `state.tileOwner` by index, resolved
 * through `tileOwnerField` — for that field's stated reason: this runs inside a
 * search and asking ownership by coordinate would be a walk of `state.cities`
 * per hex of the map.
 */
export function zocField(state: GameState, ownerId: number): ZocField {
  // Kept for a reader that writes nothing (bot batch BP14); see `withFieldsHeld`.
  const held = fieldsHeldFor(state);
  if (held === null) return sweepZocField(state, ownerId);
  const kept = held.zoc[ownerId];
  heldFieldsTally.asked += 1;
  if (kept !== undefined) {
    heldFieldsTally.kept += 1;
    if (slateShadow()) shadowField('zocField', ownerId, kept, sweepZocField(state, ownerId));
    return kept;
  }
  const fresh = sweepZocField(state, ownerId);
  held.zoc[ownerId] = fresh;
  return fresh;
}

/** `zocField`'s sweep, taken fresh. */
function sweepZocField(state: GameState, ownerId: number): ZocField {
  const { map } = state;
  const sources: Tile[] = [];
  const isSource = new Uint8Array(map.tiles.length);
  const project = (col: number, row: number): void => {
    const tile = getTileAt(map, col, row);
    if (!tile) return;
    const index = tileIndex(map, tile.col, tile.row);
    if (isSource[index] === 1) return;
    isSource[index] = 1;
    sources.push(tile);
  };

  // The sweep order is what makes two runs agree. `atWar` once a seat rather than
  // once a piece, which is `transitField`'s reader one field over.
  const atWarWith = warReader(state, ownerId);
  for (const unit of state.units) {
    if (unit.ownerId === ownerId) continue;
    if (!atWarWith(unit.ownerId)) continue;
    if (!isCombatant(unitDef(unit.type))) continue;
    project(unit.col, unit.row);
  }
  for (const city of state.cities) {
    if (city.ownerId === ownerId) continue;
    if (!atWarWith(city.ownerId)) continue;
    project(city.col, city.row);
  }
  // The Great Wall, last, so a game where nobody holds it is byte-identical to
  // the one this answered before the card existed. Asked once per *seat* rather
  // than once per hex: the walk of the map only happens for an empire whose law
  // actually says this, which in almost every game is none of them.
  const walled: number[] = [];
  for (const player of state.players) {
    if (player.id === ownerId) continue;
    // At war, like the two clauses above and for their reason: the Wall is a
    // country that is slow to *cross*, and an army crossing a neighbour's
    // country at peace is a guest with a right of way rather than an invader
    // picking its way past the stones.
    if (!atWarWith(player.id)) continue;
    if (cardBorderZoc(state, player.id)) walled.push(player.id);
  }
  if (walled.length > 0) {
    const owner = tileOwnerField(state);
    for (let index = 0; index < map.tiles.length; index++) {
      const holder = owner.at(index);
      if (holder === null || !walled.includes(holder)) continue;
      const tile = map.tiles[index]!;
      project(tile.col, tile.row);
    }
  }

  if (sources.length === 0) return { sources, adjacent: new Uint8Array(0), isSource };
  const adjacent = new Uint8Array(map.tiles.length);
  const table = neighbourTable(map);
  for (const source of sources) {
    const first = tileIndex(map, source.col, source.row) * NEIGHBOUR_SLOTS;
    for (let slot = first; slot < first + NEIGHBOUR_SLOTS; slot++) {
      const next = table[slot]!;
      if (next < 0) break;
      adjacent[next] = 1;
    }
  }
  return { sources, adjacent, isSource };
}

/**
 * THE zone-of-control rule: is stepping `from` → `to` a slide along a picket,
 * and therefore dearer by `rules.movement.zocExtraCost`?
 *
 * Civ V's rule exactly, and the "same piece" clause is the whole of it: leaving
 * one enemy's shadow for another's is a march, not a slide, and only a step that
 * stays alongside **the same** source is bound. So walking *into* contact is
 * free, walking *out* of it is free, and walking *around* a picket is what
 * costs — which is what makes a line of spearmen a line rather than a set of
 * six-hex tolls.
 *
 * The step still happens. This is a price, never a wall; `to` was already
 * cleared by `canTransit`, so an enemy-held hex was never on the table. What it
 * *was* until 2026-08-28 is a lock that emptied the purse, and the toll is the
 * user's ruling in its place — same predicate, ordinary arithmetic.
 */
export function zocBinds(map: GameMap, field: ZocField, from: Tile, to: Tile): boolean {
  if (field.sources.length === 0) return false;
  const fromAt = tileIndex(map, from.col, from.row);
  const toAt = tileIndex(map, to.col, to.row);
  if (field.adjacent[fromAt] !== 1) return false;
  if (field.adjacent[toAt] !== 1) return false;
  // The source that binds this step stands beside both ends, so it is one of the
  // six hexes beside `from`. Those six are the only ones asked, however many
  // sources the field holds: at war with the wild, it can hold hundreds.
  const table = neighbourTable(map);
  const nearFrom = fromAt * NEIGHBOUR_SLOTS;
  const nearTo = toAt * NEIGHBOUR_SLOTS;
  for (let slot = nearFrom; slot < nearFrom + NEIGHBOUR_SLOTS; slot++) {
    const hex = table[slot]!;
    if (hex < 0) break;
    if (field.isSource[hex] !== 1) continue;
    for (let other = nearTo; other < nearTo + NEIGHBOUR_SLOTS; other++) {
      if (table[other] === hex) return true;
    }
  }
  return false;
}

/**
 * Is this unit standing in an enemy's zone of control right now?
 *
 * The interface's question, not the searches' — it is what the unit sheet says
 * out loud so a player is not left to discover the rule by losing a turn to it.
 * A unit in contact may still march away for nothing; what it may not do is
 * sidestep along the line.
 */
export function inZoneOfControl(state: GameState, unit: Unit): boolean {
  // A piece whose law excuses it from the toll is not pinned by anything, so the
  // sheet does not say it is: `stepCost` charges it nothing, and a panel that
  // warned about a price nobody pays would be the interface disagreeing with the
  // march.
  if (cardZocIgnored(state, unit.ownerId, unit)) return false;
  const field = zocField(state, unit.ownerId);
  if (field.sources.length === 0) return false;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return false;
  return field.adjacent[tileIndex(state.map, here.col, here.row)] === 1;
}

// --- what a caravan's search reads of the board -------------------------------

/**
 * **Everything a search reads of the board for a mover that stacks freely**, against
 * one seat: one entry for each hex. The route surveys (`routeSurveys.ts`) keep a
 * caravan's paths while this print stays the same.
 *
 * The list comes from reading the search (`searchPath`, `findPathToFirst`,
 * `pathTurns`) for a mover whose category stacks freely (a caravan), whose profile
 * has no closed borders and who is not a ship. For each hex the search asks:
 *
 *   · the ground's price (`tileMoveCost`): the terrain, the hills and the feature;
 *   · whether the hex is paved (`pavedForMovement`): a road on it, or a town's centre;
 *   · who stands in the way (`transitPast`): somebody else's town, and a piece of a
 *     seat at war with this one. These are three bits of `TransitField.blocked`;
 *   · the zone of control (`zocBinds`): whether an enemy projects control from it.
 *
 * Two things the search reads are left out, because they cannot change the answer
 * for such a mover:
 *
 *   · a piece of a seat at peace (`PEACEFUL_UNIT`), which only `canStopOn` asks
 *     about, and it excuses a mover that stacks freely;
 *   · who stands where at all (`TransitField.occupied`, `landingCheck`), which only
 *     leads to the stacking cap, and a mover that stacks freely always fits.
 *
 * The rest of what a search reads is about the mover (its profile, its hex, its
 * goals), and the caller keys on that itself. The board's size is in the print,
 * because the neighbours of a hex are a fact about the size.
 */
export interface FreeStackerGround {
  width: number;
  height: number;
  /** By tile index: `blocked` bits 1, 2 and 4, then zone of control (8), paved by road (16), a town's centre (32), hills (64). */
  bits: Uint8Array;
  /** By tile index. */
  terrain: readonly TerrainId[];
  /** By tile index. */
  feature: readonly Tile['feature'][];
}

/** The bits of `TransitField.blocked` that can stop a mover that stacks freely. */
const FREE_STACKER_WALLS = FOREIGN_CITY | HOSTILE_SOLDIER | HOSTILE_CIVILIAN;

/** `FreeStackerGround` for this seat, read now. Uses the kept fields inside `withFieldsHeld`. */
export function freeStackerGround(state: GameState, ownerId: number): FreeStackerGround {
  const { map } = state;
  const count = map.tiles.length;
  const blocked = transitField(state, ownerId).blocked;
  const zoc = zocField(state, ownerId);
  const bits = new Uint8Array(count);
  const terrain: TerrainId[] = new Array<TerrainId>(count);
  const feature: Tile['feature'][] = new Array<Tile['feature']>(count);
  for (let index = 0; index < count; index++) {
    const tile = map.tiles[index]!;
    let code = blocked[index]! & FREE_STACKER_WALLS;
    if (zoc.isSource[index] === 1) code |= 8;
    if (tile.road !== undefined) code |= 16;
    if (tile.hills) code |= 64;
    bits[index] = code;
    terrain[index] = tile.terrain;
    feature[index] = tile.feature;
  }
  // The centres the way `moveProfile` finds them, so the print and the profile's
  // `cityTiles` name the same hexes.
  for (const city of state.cities) {
    const tile = getTileAt(map, city.col, city.row);
    if (tile) bits[tileIndex(map, tile.col, tile.row)]! |= 32;
  }
  return { width: map.width, height: map.height, bits, terrain, feature };
}

/** True when two prints are the same, hex for hex. */
export function sameFreeStackerGround(a: FreeStackerGround, b: FreeStackerGround): boolean {
  if (a.width !== b.width || a.height !== b.height || a.bits.length !== b.bits.length) return false;
  for (let index = 0; index < a.bits.length; index++) {
    if (a.bits[index] !== b.bits[index]) return false;
    if (a.terrain[index] !== b.terrain[index]) return false;
    if (a.feature[index] !== b.feature[index]) return false;
  }
  return true;
}

// --- the purse --------------------------------------------------------------

/**
 * What a mover may still spend before its turn ends, and what it gets back
 * after.
 *
 * Two numbers, because "how many turns is that march" is two questions: this
 * turn is short by whatever has already been spent, every later one is a full
 * allowance. `pathTurns` is the reader — the searches stopped needing a purse
 * the day the zone of control became a toll, since a toll is paid out of the
 * same purse as the ground and needs nobody to say where a turn ends.
 *
 * `refill` is `fullMovement`, so a card that pays movement pays it here too —
 * there is still exactly one place a movement allowance is decided.
 */
interface MovePurse {
  /** Points left in the turn a walk or a search starts in. */
  left: number;
  /** The allowance every later turn refills to. Never zero — `fullMovement` floors at 1. */
  refill: number;
}

/** The purse `unit` is spending from as things stand. */
function movePurse(state: GameState, unit: Unit): MovePurse {
  return { left: Math.max(0, unit.movesLeft), refill: fullMovement(unit, state) };
}

// --- the step evaluator -----------------------------------------------------

/** What one step off a tile costs, and why it costs that. */
interface StepPrice {
  /**
   * Movement points this step asks, **everything included**: the destination's
   * ground (`tileMoveCost`), or `roadStepCost` when both hexes are paved, plus
   * `zocExtraCost` when the step slides along a picket. Always a whole third.
   *
   * The "everything included" is load-bearing. Nothing downstream of this
   * function may add a term of its own — the four readers subtract this number
   * from a purse and that is the whole of their arithmetic — which is what
   * stops a highlight and a march disagreeing about a toll.
   */
  cost: number;
  /**
   * True when the toll is in `cost`. Presentation only: a panel may say *why* a
   * step is dear, and nothing in the sim reads it to price anything a second
   * time.
   */
  zoc: boolean;
}

/**
 * THE step evaluator: the price of moving `from` → `to`, or `null` when nothing
 * can walk on `to` at all.
 *
 * Four readers and they must never drift: `findPath`, `reachableTiles`,
 * `advanceAlongPath` (the walk the reducer actually commits) and `pathTurns`
 * (the interface's "~N turns"). Everything about a step's price is decided here
 * — the ground, the mover's abilities, and the zone of control — so a highlight
 * cannot promise a march the walk will not deliver.
 *
 * `mover` and `field` are passed in rather than derived, because both are facts
 * about the whole sweep and re-deriving them per edge would be the same lookup
 * a few thousand times. Every caller hoists them; see `zocField` and
 * `moveProfile`.
 *
 * **The road replaces the ground's half, it does not discount it** (the trade
 * pass). A step between two paved hexes costs `roadStepCost` whatever grows on
 * the destination or however steep it is — a wooded hill on a highway is a road
 * — which is Civ's rule and the reason `Tile.road` is worth building at all. It
 * is asked strictly *after* impassability, exactly as `ignoresTerrainCost` is
 * (see `tileMoveCost`): no road makes a mountain walkable, because no road was
 * ever laid on one. The zone of control rides **on top** of whichever price
 * won, on a road or off it, and so it is the one term that is added rather than
 * substituted: a highway through a picket is a cheap step with a toll on it.
 * Rivers are untouched.
 *
 * **The shore replaces the ground too, and it outranks the road** (the Themes
 * Build). A step with one foot wet and one dry costs
 * `rules.movement.shoreCrossing` — the mover's whole allowance as shipped — so
 * embarking and landing each end the turn's marching, which is the classic rule
 * and the thing that makes a sea a sea rather than a slow field. It is priced
 * here rather than in `tileMoveCost` for the road's exact reason: it is a fact
 * about the *pair* of hexes, and pricing it here is what makes the four readers
 * agree by construction — the highlight stops at the water's edge, the "~N
 * turns" estimate counts the extra turn, and the walk spends what both of them
 * promised.
 */
export function stepCost(
  map: GameMap,
  from: Tile,
  to: Tile,
  mover: MoveProfile | undefined,
  field: ZocField,
): StepPrice | null {
  const ground = tileMoveCost(to, mover);
  if (ground === null) return null;
  // The shore is asked **before** the road, because a crossing is not a step a
  // highway can make cheap: a road runs to the water's edge and stops there, and
  // a caravan wading off the end of one is wading, not driving. (Nothing lays
  // paving on water, so the two can only ever meet on the dry half of the step.)
  // Like the road, it *replaces* the ground's price rather than discounting it.
  let base = isRoadStep(from, to, mover) ? (mover?.roadStep ?? roadStepCost) : ground;
  if (mover !== undefined && isShoreStep(from, to, mover)) base = shoreStepCost(mover, from, to);
  // **Riders of the Steppe walk past the picket for nothing.** Asked here, where
  // the toll is added, so the four readers cannot disagree about one step — and
  // asked of the resolved profile rather than of the cards, because a step is
  // priced thousands of times a search (`MoveProfile.ignoresZoc`).
  const zoc = mover?.ignoresZoc === true ? false : zocBinds(map, field, from, to);
  // Snapped for `snapMovement`'s reason: the base may be a road's third and the
  // toll is a whole point, and a sum of the two has to compare equal to itself
  // in the searches' `best` arrays.
  // The Border Marches' toll rides on top of the winning price, as the zone of
  // control's does.
  const extra = (zoc ? RULES.movement.zocExtraCost : 0) + (mover?.slowGround?.toll(to) ?? 0);
  return { cost: extra === 0 ? base : snapMovement(base + extra), zoc };
}

/**
 * The running total after paying `price` from a total of `spent`.
 *
 * One line, and it is kept as a function anyway: it is the seam the two
 * searches share with the walk, and it was where the zone of control's own
 * arithmetic used to live. A fifth reader that grows a running total of its own
 * adds it here or the four stop agreeing.
 */
function stepArrival(spent: number, price: StepPrice): number {
  return snapMovement(spent + price.cost);
}

/**
 * How many more turns of marching `path` costs `unit`, as an estimate.
 *
 * The fourth reader of `stepCost`, and it lives here rather than in the panel
 * that prints it for the reason the other three are here: an estimate quoted by
 * arithmetic of its own is an estimate that disagrees with the march the turn
 * change will walk — and the zone of control is exactly the sort of rule a
 * hand-rolled copy would have missed.
 *
 * An estimate rather than a promise (hence the `~` where it is printed): the
 * board can change under a stored order, and the reducer re-decides all of it at
 * the time. An impassable waypoint stops the count rather than inventing a
 * number — that order is about to be abandoned, not about to take forever.
 *
 * The answer is *turn changes until arrival*, so it is never zero: a standing
 * order is resolved at the turn change and not before, and a column that gets
 * there on this turn's remaining points is still one turn away. Each refill it
 * needs on top of that is one more — which is where a zone of control shows up
 * in a number a player can read, since a march that pays a toll at every hex
 * runs the purse down sooner and asks for a refill it would not have needed.
 *
 * `purse` defaults to what the unit is actually holding, which is the reading
 * every interface wants ("~N turns from now"). One caller passes a **full** one:
 * a trade route's range (`measureLeg` in `trade.ts`) is a fact about the
 * distance between two cities and must not shorten because the caravan walked
 * into town before it was sent. It is the same arithmetic either way, which is
 * the whole reason the purse is a parameter rather than a second loop.
 */
export function pathTurns(
  state: GameState,
  unit: Unit,
  path: readonly Cell[],
  purse: MovePurse = movePurse(state, unit),
  // The unit's own profile, for a caller that has already built it on this
  // board (the route surveys build one for each origin). It must be
  // `moveProfile(state, unit)` and nothing narrower.
  mover: MoveProfile = moveProfile(state, unit),
): number {
  return pathArrival(state, unit, path, purse, mover).turns;
}

/**
 * `pathTurns`, with the movement left on arrival. A Worker that arrives with some
 * left can build on the same turn; one that arrives with none builds a turn later.
 */
export function pathArrival(
  state: GameState,
  unit: Unit,
  path: readonly Cell[],
  purse: MovePurse = movePurse(state, unit),
  mover: MoveProfile = moveProfile(state, unit),
): { turns: number; left: number } {
  const { map } = state;
  const field = zocField(state, unit.ownerId);
  let from = getTileAt(map, unit.col, unit.row);
  let turns = 0;
  let budget = purse.left;
  for (const cell of path) {
    if (budget <= 0) {
      turns += 1;
      budget = purse.refill;
    }
    const to = getTileAt(map, cell.col, cell.row);
    if (!from || !to) break;
    const price = stepCost(map, from, to, mover, field);
    if (price === null) break;
    budget = Math.max(0, snapMovement(budget - price.cost));
    from = to;
  }
  return { turns: turns + 1, left: budget };
}

/** A hex a march comes to rest on at the end of a turn, and which turn that is. */
interface PathTurnMark {
  col: number;
  row: number;
  /** Turns from now, counting the way `pathTurns` counts: the first is 1. */
  turn: number;
}

/**
 * **Where** the march stops each turn — `pathTurns` read out cell by cell
 * instead of summed.
 *
 * The same question the estimate answers ("how long is this walk"), asked so
 * the board can say it on the board: one mark on the hex the first turn ends
 * on, one on the hex the second ends on, and so on to the destination, whose
 * mark is `pathTurns` itself. That equality is the contract — the same loop,
 * the same purse, the same `stepCost` — and it is what stops the medallions on
 * the route disagreeing with the "~N turns" the unit sheet prints beside them.
 *
 * One mark per turn, never one per hex: the marks are the *rests*, so a route
 * that takes four turns carries four of them however many hexes long it is. The
 * final cell always carries one, because a march that ends mid-turn still ends.
 *
 * An estimate, with `pathTurns`' caveats and its stopping rule: a waypoint
 * nothing can walk on ends the count, and the marks end with it rather than
 * inventing rests beyond a route that is about to be abandoned.
 *
 * `purse` defaults to what the unit is holding, exactly as it does one function
 * up — a preview of a route the player has not committed to yet is priced from
 * the points the piece has now.
 */
export function pathTurnMarks(
  state: GameState,
  unit: Unit,
  path: readonly Cell[],
  purse?: MovePurse,
): PathTurnMark[] {
  if (path.length === 0) return [];
  const allowance = purse ?? movePurse(state, unit);
  const { map } = state;
  const mover = moveProfile(state, unit);
  const field = zocField(state, unit.ownerId);
  let from = getTileAt(map, unit.col, unit.row);
  let turns = 0;
  let budget = allowance.left;
  const marks: PathTurnMark[] = [];
  for (const cell of path) {
    if (budget <= 0) {
      turns += 1;
      budget = allowance.refill;
    }
    const to = getTileAt(map, cell.col, cell.row);
    if (!from || !to) break;
    const price = stepCost(map, from, to, mover, field);
    if (price === null) break;
    budget = Math.max(0, snapMovement(budget - price.cost));
    from = to;
    // The last cell reached on this turn wins the mark: written every step and
    // overwritten until the budget runs out, which is cheaper and harder to get
    // wrong than looking ahead to see whether the next step still fits.
    const turn = turns + 1;
    const last = marks[marks.length - 1];
    if (last !== undefined && last.turn === turn) {
      last.col = cell.col;
      last.row = cell.row;
    } else {
      marks.push({ col: cell.col, row: cell.row, turn });
    }
  }
  return marks;
}

// --- open set ---------------------------------------------------------------

/**
 * Binary min-heap keyed by `(priority, index)`.
 *
 * The tile index is part of the key, not a tiebreak bolted on afterwards, which
 * makes the ordering a total order over distinct tiles and the search's output a
 * pure function of its input. See the module docblock.
 */
class TileHeap {
  private readonly priorities: number[] = [];
  private readonly indices: number[] = [];

  get size(): number {
    return this.indices.length;
  }

  private less(a: number, b: number): boolean {
    const pa = this.priorities[a]!;
    const pb = this.priorities[b]!;
    if (pa !== pb) return pa < pb;
    return this.indices[a]! < this.indices[b]!;
  }

  private swap(a: number, b: number): void {
    const p = this.priorities[a]!;
    this.priorities[a] = this.priorities[b]!;
    this.priorities[b] = p;
    const i = this.indices[a]!;
    this.indices[a] = this.indices[b]!;
    this.indices[b] = i;
  }

  push(index: number, priority: number): void {
    this.priorities.push(priority);
    this.indices.push(index);
    let child = this.indices.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (!this.less(child, parent)) break;
      this.swap(child, parent);
      child = parent;
    }
  }

  pop(): number {
    const top = this.indices[0]!;
    const lastPriority = this.priorities.pop()!;
    const lastIndex = this.indices.pop()!;
    if (this.indices.length > 0) {
      this.priorities[0] = lastPriority;
      this.indices[0] = lastIndex;
      let parent = 0;
      for (;;) {
        const left = parent * 2 + 1;
        const right = left + 1;
        let smallest = parent;
        if (left < this.indices.length && this.less(left, smallest)) smallest = left;
        if (right < this.indices.length && this.less(right, smallest)) smallest = right;
        if (smallest === parent) break;
        this.swap(parent, smallest);
        parent = smallest;
      }
    }
    return top;
  }
}

// --- A* ---------------------------------------------------------------------

/** Every neighbour tile of `tile`, wrap-aware, in `HEX_DIRECTIONS` order. */
function neighborsOf(map: GameMap, tile: Tile): Tile[] {
  const result: Tile[] = [];
  const table = neighbourTable(map);
  const first = tileIndex(map, tile.col, tile.row) * NEIGHBOUR_SLOTS;
  for (let slot = first; slot < first + NEIGHBOUR_SLOTS; slot++) {
    const at = table[slot]!;
    if (at < 0) break;
    const neighbor = map.tiles[at];
    if (neighbor) result.push(neighbor);
  }
  return result;
}

/**
 * The cheapest route from `unit`'s tile to `goal`, as the offset cells to step
 * onto in order — the start tile is *not* included, the goal always is.
 *
 * Returns `null` when no route exists, when the goal is where the unit already
 * stands, or when the goal is not somewhere the unit could legally stop.
 *
 * `mover` defaults to the unit's own profile, exactly as `canTransit` and
 * `canStopOn` next door default theirs, and for the third time it is the same
 * bargain: the profile is a fact about the *whole search* and asking the tables
 * per neighbour would be the same lookup a few thousand times. Passing one
 * explicitly asks a different question — "what route would a mover **like this**
 * take from here" — and there is exactly one caller that wants it:
 * `layFoundingRoad` (`cities.ts`) surveys with `embarks: false`, because The
 * Founders' Road builds a road and a road does not cross water even where the
 * empire's caravans could swim it. An override that widened what the mover may
 * do would be a way to path a piece somewhere it cannot go; narrowing is safe by
 * construction, and nothing in the simulation widens.
 *
 * The heuristic is `wrappedDistance × minStepCost`: at most one step's minimum
 * cost per remaining hex, therefore never an overestimate, therefore optimal.
 */
export function findPath(
  state: GameState,
  unit: Unit,
  goal: Tile,
  mover: MoveProfile = moveProfile(state, unit),
): Cell[] | null {
  return searchPath(state, unit, goal, mover).path;
}

/**
 * What one search found — the route, and, when there was none, **the proof**.
 *
 * `findPath` is `searchPath(…).path` and always was; the second field is the
 * thing a search already knows and used to throw away. A search that fails has
 * drained its heap, which means it settled every hex this mover could transit to
 * from where it stands — so the array is the whole reachable set, and any *other*
 * goal outside it is unreachable without asking again. See `findPathToFirst`,
 * the one caller that spends it.
 *
 * `null` where the search never ran the loop at all (no start tile, the goal is
 * where the mover stands, the goal is ground it may not stop on): those are
 * refusals about the *goal*, and they prove nothing about the ground.
 */
interface PathSearch {
  path: Cell[] | null;
  /** Settled flags by tile index, iff the heap drained. Read by lookup only. */
  exhausted: Uint8Array | null;
}

/**
 * The cheapest route to one goal, with the search's own reachability proof.
 *
 * The body of `findPath` unchanged — every clause, every order, every tie —
 * lifted here so that a caller with a *list* of goals may spend what a failed
 * search learned instead of learning it again. Nothing about the route it
 * returns depends on which of the two doors a caller came in by.
 */
function searchPath(
  state: GameState,
  unit: Unit,
  goal: Tile,
  mover: MoveProfile = moveProfile(state, unit),
  // The third fact about the whole search, and the newest: what is standing on
  // the board. Taken from the caller where one search follows another on a board
  // nothing has moved on (`findPathToFirst`), swept here otherwise.
  hoisted?: TransitField,
  // **How the goal is admitted**, and there are exactly two answers. A march
  // ends where the piece may come to rest (`canStopOn`, the default, which is
  // every caller but one); a **swap** ends where the piece may merely walk
  // (`canTransit`), because the hex it is aiming at is a friend's and the rest
  // of the rule is the friend's own walk — see `planSwap`. A predicate rather
  // than a flag so the two answers are the two functions themselves and nothing
  // here reimplements either.
  admits: (
    state: GameState,
    unit: Unit,
    tile: Tile,
    mover: MoveProfile,
    ground?: TransitField,
  ) => boolean = canStopOn,
  // **Hexes this search may not use at all**, by tile index: the hexes a
  // detour steps around (`findPathAround`, flags item (xxxxxx) part 3).
  // Absent for every other caller.
  avoid?: Uint8Array,
): PathSearch {
  const { map } = state;
  const start = getTileAt(map, unit.col, unit.row);
  if (!start) return { path: null, exhausted: null };

  const startIndex = tileIndex(map, start.col, start.row);
  const goalIndex = tileIndex(map, goal.col, goal.row);
  if (startIndex === goalIndex) return { path: null, exhausted: null };

  // Swept **after** the two refusals above rather than in a default argument:
  // those two cost a subtraction each, and a search that never runs the loop
  // should not pay for a walk of the board.
  const ground = hoisted ?? transitField(state, unit.ownerId);
  const goalHex = tileHex(goal);
  if (!admits(state, unit, goal, mover, ground)) return { path: null, exhausted: null };
  // The other fact about the whole search, hoisted for `mover`'s reason: who
  // holds ground against it. See `stepCost`.
  const field = zocField(state, unit.ownerId);
  // `cheapestStepCost`, not `minStepCost`: a road is cheaper than the floor, so
  // an estimate built on the floor would overestimate a highway and A* would
  // stop returning the cheapest route over exactly the ground a player paved.
  const floor = cheapestStepCostFor(mover);
  const heuristic = (tile: Tile): number => wrappedDistance(map, tileHex(tile), goalHex) * floor;

  const count = map.tiles.length;
  const best = new Float64Array(count).fill(Infinity);
  const cameFrom = new Int32Array(count).fill(-1);
  const settled = new Uint8Array(count);

  best[startIndex] = 0;
  const open = new TileHeap();
  open.push(startIndex, heuristic(start));
  // Who stands where, swept the first time a landing has to be asked about.
  // See `landingCheck`.
  const landingFits = landingCheck(state, unit, mover, ground);

  while (open.size > 0) {
    const current = open.pop();
    if (settled[current] === 1) continue;
    settled[current] = 1;
    if (current === goalIndex) break;

    const tile = map.tiles[current]!;
    for (const neighbor of neighborsOf(map, tile)) {
      const index = tileIndex(map, neighbor.col, neighbor.row);
      if (settled[index] === 1) continue;
      if (avoid !== undefined && avoid[index] === 1) continue;
      // Transit is all an intermediate tile needs, so a path may thread between
      // friendly units. The goal was already checked with the stricter
      // `canStopOn`, which implies this.
      if (!canTransit(state, unit, neighbor, mover, ground)) continue;
      const price = stepCost(map, tile, neighbor, mover, field);
      if (price === null) continue;
      // **Except where the step ends the march** (flags item (xxxxxx) part 1):
      // a shore crossing spends the whole allowance, so the piece comes to rest
      // on the hex it lands on, and that hex must be one it may rest on. The
      // goal was checked by `admits` already.
      if (index !== goalIndex && !landingFits(tile, neighbor, price)) continue;

      // Every edge is strictly positive — the ground's price, and a toll on top
      // of it where a picket binds the step — so the heuristic stays admissible
      // and a node still settles the first time it is popped.
      const candidate = stepArrival(best[current]!, price);
      if (candidate >= best[index]!) continue;
      best[index] = candidate;
      cameFrom[index] = current;
      open.push(index, candidate + heuristic(neighbor));
    }
  }

  // The heap drained without the goal settling: nothing outside `settled` is
  // reachable from here at all, and that is a fact about the ground rather than
  // about this goal. See `PathSearch.exhausted`.
  if (settled[goalIndex] !== 1) return { path: null, exhausted: settled };

  const reversed: Cell[] = [];
  for (let at = goalIndex; at !== startIndex; at = cameFrom[at]!) {
    const tile = map.tiles[at]!;
    reversed.push({ col: tile.col, row: tile.row });
  }
  reversed.reverse();
  return { path: reversed, exhausted: null };
}

/**
 * The cheapest route to the **first** of these goals that has one, in the
 * caller's own order — `findPath` in a loop, minus the searches a failed search
 * has already answered.
 *
 * Written for the trade routes (`routeLegPath` and `measureLeg`, `trade.ts`): a leg abroad ends on
 * the partner's *doorstep*, so the goal is a list of six hexes and the survey
 * takes the first that answers. Where the partner is across water, all six fail
 * — and each failure used to flood the whole continent again, six times a pair,
 * which measured as the single dearest row of the Trade screen's reading
 * (`docs/flags.md` item (fffff)).
 *
 * The saving is a proof, not a heuristic, and it is stated so that nobody has to
 * take it on trust: a search that fails has drained its heap, therefore settled
 * every hex this mover can transit to from where it stands, therefore a goal
 * outside that set has no route either — and `canTransit` and `stepCost` do not
 * read the goal, so the set is the same whichever hex was being aimed at. A goal
 * *inside* the set is searched exactly as it would have been on its own, so the
 * route handed back is the route the loop always handed back, hex for hex.
 *
 * A search that refused before the loop (the goal is where the mover stands, or
 * ground it may not stop on) proves nothing and leaves the standing proof alone.
 */
export function findPathToFirst(
  state: GameState,
  unit: Unit,
  goals: readonly Tile[],
  mover: MoveProfile = moveProfile(state, unit),
  // **A proof kept across calls** (`SearchProof`). Absent for every caller but
  // the route surveys, and then the proof lives for this one call.
  proof?: SearchProof,
): Cell[] | null {
  let exhausted: Uint8Array | null = proof?.exhausted ?? null;
  // Swept once for the whole list, on the same argument the proof below rests
  // on: nothing moves between these searches, so what is standing on the board
  // is one fact about all six doorsteps rather than six readings of it.
  const ground = transitField(state, unit.ownerId);
  for (const goal of goals) {
    if (exhausted !== null && exhausted[tileIndex(state.map, goal.col, goal.row)] !== 1) continue;
    const found = searchPath(state, unit, goal, mover, ground);
    if (found.path !== null) return found.path;
    if (found.exhausted !== null) {
      exhausted = found.exhausted;
      if (proof !== undefined) proof.exhausted = exhausted;
    }
  }
  return null;
}

/**
 * **What one failed search proved, kept for the next call** (the route surveys,
 * `routeSurveys.ts`).
 *
 * `findPathToFirst`'s own proof, carried from one call to the next. A failed
 * search settled every hex its mover can reach from where it stands, so a later
 * goal outside that set has no route either. The proof holds only while three
 * things stay the same between the calls, and the caller that keeps one must
 * make sure they do:
 *
 *   · the board, which is not written between the calls;
 *   · the mover's hex, because the set is what can be reached *from there*;
 *   · the profile, field for field.
 *
 * It also needs a mover that never makes a step that ends the march
 * (`endsTheMarch`). The landing rule excuses the goal hex, so a goal could be
 * reached by a landing that a search for another goal refused. A mover that may
 * not embark never crosses a shore, so it never makes such a step. The only
 * caller keeps a proof for a caravan's land route, which may not embark
 * (`routeProfile`, `trade.ts`).
 */
export interface SearchProof {
  /** The settled flags of a failed search, by tile index, or `null` while none has failed. */
  exhausted: Uint8Array | null;
}

// --- landings and detours (flags item xxxxxx) ----------------------------------

/**
 * **Does this step end the march on the hex it lands on**, whatever the purse
 * holds?
 *
 * A shore crossing priced at the mover's whole allowance does
 * (`rules.movement.shoreCrossing: 'all'`): from land onto water or from water
 * onto land, the walk pays everything and the piece rests where it landed
 * (`advanceAlongPath`'s `wouldRestHere`). A free landing (Admiralty,
 * `MoveProfile.freeLanding`) costs less than the allowance and does not end
 * the march, so it is not one of these. The price is `stepCost`'s, so this
 * asks nothing about the step that the four readers do not already agree on.
 *
 * The user's ruling, 2026-10-17 (`docs/flags.md` (xxxxxx)): a march may only
 * plan such a step onto a hex where the piece may stop. Before it, `findPath`
 * planned the landing through any hex it could pass, a full town included, and
 * the walk then waited at the water's edge for good.
 */
export function endsTheMarch(from: Tile, to: Tile, mover: MoveProfile, price: StepPrice): boolean {
  // The price first: it is one comparison, and this is asked on every edge.
  return price.cost >= mover.full && isShoreStep(from, to, mover);
}

/**
 * **The landing rule, asked per edge by `searchPath`**: a step that ends the
 * march (`endsTheMarch`) must land on a hex the piece may rest on
 * (`canStopOn`).
 *
 * It keeps one piece of memory for the search: which hexes have anybody
 * standing on them, swept once, the first time a landing is asked about. A hex
 * nobody stands on is a hex `canStopOn` answers exactly as `canTransit` did a
 * line earlier in the search (no stranger, room for anybody), so only an
 * occupied landing pays for the full question. The sweep is by `state.units`
 * array order and marks by tile index, so nothing about the answer depends on
 * an iteration order.
 */
function landingCheck(
  state: GameState,
  unit: Unit,
  mover: MoveProfile,
  ground: TransitField,
): (from: Tile, to: Tile, price: StepPrice) => boolean {
  const { map } = state;
  let occupied: Uint8Array | null = null;
  return (from, to, price) => {
    if (!endsTheMarch(from, to, mover, price)) return true;
    if (occupied === null) {
      occupied = new Uint8Array(map.tiles.length);
      for (const piece of state.units) {
        if (piece.id === unit.id) continue;
        if (piece.col < 0 || piece.col >= map.width || piece.row < 0 || piece.row >= map.height) continue;
        occupied[tileIndex(map, piece.col, piece.row)] = 1;
      }
    }
    if (occupied[tileIndex(map, to.col, to.row)] !== 1) return true;
    return canStopOn(state, unit, to, mover, ground);
  };
}

/**
 * **A route to `goal` that does not use any of the `avoid` hexes** (tile
 * indices), or `null` when there is none: `findPath`'s search with those hexes
 * taken off the board.
 *
 * The one caller is the walk (`advanceAlongPath`), and the reason is the
 * user's ruling of 2026-10-17 (`docs/flags.md` (xxxxxx) part 3): *"The unit
 * should reroute its pathing if there's a unit blocking the tile it plans to
 * move onto next turn"*. When the hex a march has to rest on holds a piece
 * that leaves it no room, the walk asks this for a way round that hex and
 * walks it; when there is none, the piece waits as it always did. Every
 * other clause of the search is `findPath`'s unchanged, so the detour is
 * priced through `stepCost` and obeys the landing rule above.
 *
 * `mover` defaults to the piece's own profile. The walk passes a narrowed one
 * for a route on dry land (the water closed to it), which is the safe
 * direction for the reason `findPath`'s docblock gives.
 */
export function findPathAround(
  state: GameState,
  unit: Unit,
  goal: Tile,
  avoid: readonly number[],
  mover: MoveProfile = moveProfile(state, unit),
): Cell[] | null {
  const mask = new Uint8Array(state.map.tiles.length);
  for (const index of avoid) mask[index] = 1;
  return searchPath(state, unit, goal, mover, undefined, canStopOn, mask).path;
}

// --- reachability -----------------------------------------------------------

/**
 * Every tile `unit` could legally end this turn on, with the cost of getting
 * there. Ordered by tile index so the result is stable.
 * An optional radius restricts the entire path to that distance from the unit.
 * It can omit detours or report a higher cost than an unrestricted path.
 * Ordinary movement highlights and execution use the unrestricted query.
 *
 * The frontier stops expanding at a node once the unit would arrive there with
 * no movement left, but such a node is still *reported*: entering a tile always
 * succeeds while any movement remains, even when the tile costs more than that
 * (see `movement.ts`). That is exactly what the executor does, so the highlight
 * and the move can never disagree.
 *
 * A zone-of-control toll rides that same clause and needs no clause of its own.
 * It is a strictly positive addition to an ordinary price, so a bound step is
 * reported when the mover can start it and the frontier stops behind it exactly
 * where the purse runs out — the rule drawn on the board rather than explained
 * in a tooltip, and by the same arithmetic a forest is.
 */
export function reachableTiles(state: GameState, unit: Unit, options: { swaps?: boolean; radius?: number; readTiles?: Set<number> } = {}): ReachableTile[] {
  const start = getTileAt(state.map, unit.col, unit.row);
  if (!start || unit.movesLeft <= 0) return [];
  // Each swap checks two routes on the same board as the movement range.
  return withFieldsHeld(() => reachableFrom(state, unit, start, options.swaps !== false, options.radius, options.readTiles));
}

function reachableFrom(state: GameState, unit: Unit, start: Tile, swaps: boolean, radius?: number, readTiles?: Set<number>): ReachableTile[] {
  const { map } = state;
  const results: ReachableTile[] = [];
  const budget = unit.movesLeft;
  // `findPath`'s reason: one table lookup for the whole sweep, and the same
  // profile the executor will spend the points with.
  const mover = moveProfile(state, unit);
  const field = zocField(state, unit.ownerId);
  // And the third of the three, for `searchPath`'s reason: the highlight asks
  // every hex it settles what is standing on it, and the answer moves only when
  // somebody does.
  const ground = transitField(state, unit.ownerId);
  const count = map.tiles.length;
  const best = new Float64Array(count).fill(Infinity);
  const settled = new Uint8Array(count);
  const startIndex = tileIndex(map, start.col, start.row);
  readTiles?.add(startIndex);
  const origin = tileHex(start);

  best[startIndex] = 0;
  const open = new TileHeap();
  open.push(startIndex, 0);

  while (open.size > 0) {
    const current = open.pop();
    if (settled[current] === 1) continue;
    settled[current] = 1;

    const cost = best[current]!;
    if (current !== startIndex) {
      const tile = map.tiles[current]!;
      if (canStopOn(state, unit, tile, mover, ground)) results.push({ tile, cost });
      // **The swap is a destination too** (rule 3). Asked only of the hexes the
      // march itself was refused — which is the handful holding somebody, out
      // of a whole reachable field — and asked through `planSwap`, the same
      // reading the reducer will accept the order with. That is what keeps the
      // promise this function exists to keep: every hex in the list is a
      // `moveUnit` that will be accepted, and every accepted `moveUnit` is a hex
      // in the list.
      else if (swaps && planSwap(state, unit, tile) !== null) results.push({ tile, cost, swap: true });
    }
    // Arriving with nothing left ends the move: no step can follow.
    if (cost >= budget) continue;

    const tile = map.tiles[current]!;
    for (const neighbor of neighborsOf(map, tile)) {
      // Local AI searches can omit long detours. Ordinary callers keep the
      // full range, and every retained path uses the same movement prices.
      if (radius !== undefined && wrappedDistance(map, origin, tileHex(neighbor)) > radius) continue;
      const index = tileIndex(map, neighbor.col, neighbor.row);
      // A blocked frontier matters too: removing that occupant can open a path.
      // Callers that cache the range also include adjacent control sources.
      readTiles?.add(index);
      if (settled[index] === 1) continue;
      if (!canTransit(state, unit, neighbor, mover, ground)) continue;
      const price = stepCost(map, tile, neighbor, mover, field);
      if (price === null) continue;

      const candidate = stepArrival(cost, price);
      if (candidate >= best[index]!) continue;
      best[index] = candidate;
      open.push(index, candidate);
    }
  }

  results.sort((a, b) => tileIndex(map, a.tile.col, a.tile.row) - tileIndex(map, b.tile.col, b.tile.row));
  return results;
}

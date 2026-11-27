import { wagerIncome } from './wagerMilestoneData';
/**
 * Tile improvements: what a worker may build, what it costs them, what a worker
 * may clear away, and what a raider may tear out again.
 *
 * Pure logic over `GameState`, exactly like `cities.ts` and `combat.ts`. The two
 * commands in `commands.ts` validate with `improvementError` / `pillageError`
 * and then call the mechanism here, and the unit sheet enables its buttons with
 * the same two functions — so an offered button and an accepted command are one
 * rule, and the sentence a player reads on a refusal is the reducer's own. That
 * is `foundingError`'s bargain, kept for a second verb.
 *
 * The charge model (design ledger, M7, decided 2026-08-22)
 * -------------------------------------------------------
 * A worker is **three instant builds in a box**, not a permanent servant with a
 * task queue. `Unit.chargesLeft` counts them down, an improvement's `chargeCost`
 * says how many one build spends, and a worker that reaches zero is removed from
 * the board. Three things follow, and each is why the model was chosen:
 *
 *   · **No partial-progress tile state.** There is no half-built farm for two
 *     simultaneous turns to argue about, no "who was working on this" field, and
 *     no rule for what happens when the worker dies mid-job. One validated
 *     command per spend, resolved in log order like everything else.
 *   · **The spend is previewable.** A charge buys a *known* delta, so the
 *     panel can print "Farm +1🌾" from the same contribution machinery the turn
 *     pipeline banks with (see `improvementYieldDelta`).
 *   · **No worker-stealing annuity.** A captured worker is worth its remaining
 *     charges and nothing more, so there is no incentive to farm an opponent's
 *     labourers forever. Capture needs no rule of its own: it moves `ownerId`
 *     and `chargesLeft` rides along.
 *
 * Building spends **all** remaining movement, which is the one place this differs
 * from pillaging. Laying out a farm is the turn's work; a raid is a thing a
 * column does on its way past, so it costs a single point and the unit rides on.
 *
 * Own territory only, in v1
 * -------------------------
 * A worker may only build inside its own empire's borders. Civ V allows building
 * on unclaimed ground and Civ VI does not, and the reason to take the stricter
 * reading first is that the looser one needs a rule for what happens when the
 * ground is later claimed by somebody else — which is a rule about tile
 * ownership, and tile ownership is a city's (see `state.ts`). "Your cities' land"
 * is one lookup, it is the same lookup `hasResource` makes, and it means an
 * improvement always has an owner who can lose it.
 *
 * The same rule buys the chop its answer to a question it would otherwise have
 * to invent: hammers have to land *somewhere*, and "the city whose territory
 * holds the tile" is a city that already exists by the time the axe is legal.
 *
 * Clearing (`chopFeature`, 2026-08-23)
 * -----------------------------------
 * The worker's other verb: spend a charge, take the forest off the hex, bank a
 * one-time lump of production into the city that owns the ground. It is the
 * charge model read backwards — a *known* delta, previewable, instant, with no
 * partial-progress state — and it is gated, costed and paid entirely out of the
 * `chop` table in `data/improvements.json`, so the day the jungle is designed
 * the whole feature arrives as one JSON object. See `chopErrorAt` for the rules,
 * the resource-protection decision included.
 *
 * Taking one out again (`removeImprovement`, 2026-09-05)
 * -----------------------------------------------------
 * The worker's fourth verb, and the cheapest thing in this file: on your own
 * ground, take the improvement off the hex, spend the turn, spend no charge, and
 * be paid nothing. It is the *opposite* of a raid rather than a cheaper one —
 * pillage is a raider's verb on somebody else's land and an act of war, this is
 * housekeeping on your own — and it is the only way an empire has of putting a
 * hex back the way it found it. See `removeImprovementError` for the rules.
 */

import { tileHasFreshWater } from './improvementFields';
import {
  claimTile,
  nearestOwnedCity,
  payClaimedHexes,
  refreshCityDerived,
  refreshRingDerived,
  refreshTileDerived,
  settleGrowthWindfall,
  settleProductionWindfall,
  tileContextAt,
  tileOwnerCityId,
  tileOwnerPlayerId,
  townHoldsWork,
  withinReachOfBorders,
} from './cities';
import {
  explainTileYield,
  foldTile,
  foldTileLines,
  type TileYieldContext,
  type TileYieldContribution,
} from './yields/hex';
import {
  IMPROVEMENT_IDS,
  isApostleWork,
  isGreatPersonWork,
  type ImprovementId,
  type WorkFamily,
  chopDef,
  chopYield,
  improvementCountsAs,
  improvementDef,
  improvementForResource,
  isCardOpenedWork,
  isRetiredImprovement,
  isUniqueImprovement,
  isImprovementId,
  isTendedWork,
  prospectDef,
} from './improvementData';
// The figure's half of a unique row's gate. A leaf over the roster and the
// chart, which this module does not import back — the same bargain `tech.ts`
// strikes for the soldier and the hall.
import { leaderOpensImprovement, leaderThatOpensImprovement, seatPeople } from './leaderData';
import {
  type Tile,
  getTileAt,
  mapRange,
  markHex,
  damageImprovement,
  raiseImprovement,
  razeImprovement,
  tileHex,
  tileIndex,
  tileNeighbors,
  wrappedDistance,
} from './map';
import { type ResourceId, resourceDef, resourceIsVisibleTo } from './resourceData';
import { type HexMarkId, RULES } from './rulesData';
import { cardThatOpensImprovement, orderDef } from './statecraftData';
import { type FeatureId } from './terrainData';
import {
  type WindfallPayout,
  cardActionRule,
  cardBehaviorRule,
  cardShoreRaids,
  cardUnlocksImprovement,
  farmWaterOf,
  payWindfallGrants,
  windfallPayout,
  windfallPayoutIsEmpty,
  timedEffectIsLive,
} from './statecraft/evaluator';
import { recordScalingOccasion, settleCultureWindfall } from './statecraft/draft';
import {
  type City,
  type GameState,
  type Player,
  type Unit,
  cityById,
  playerById,
  realPlayers,
  removeUnit,
  unitById,
} from './state';
// Dominion batch D3: The Chevauchée's strike and The Harrying's unrest, both
// paid where a pillage is paid.
import { type TownStrike, pieceStrength, strikeTownsNear } from './combat';
import { inUnrest, startUnrest, unrestGarrison } from './unrest';
import { atWar, recordWarPillage } from './wars';
import { hasTech, settleResearchWindfall } from './tech';
import { techDef } from './techData';
import {
  TILE_YIELD_KEYS,
  type TileYield,
  emptyTileYield,
  featureDef,
  isWaterTerrain,
  terrainDef,
} from './terrainData';
import { isExplorer, unitDef, unitMaxHp } from './unitData';
// The empire's live share of a piece's maximum health — iron's ten points (R2).
import { unitHealthBonus } from './resourceEffects';
import { greatPersonDef, isGreatPersonId } from './greatPeopleData';
import { bumpEconomy } from './slate';
import { recomputeVisibility } from './visibility';

const IMPROVEMENTS = RULES.improvements;

// --- what a unit is ---------------------------------------------------------

/**
 * True when this unit type carries charges at all.
 *
 * Asked of the data (`UnitDef.charges`), never of the string `"worker"` — the
 * same discipline `foundsCity` and `escalation` keep, so a future engineer is
 * one data row rather than a second branch in every rule.
 *
 * A worker is not the only piece with charges: a prophet, an apostle, an
 * inquisitor, a great person and an augur carry them too, and spend them on
 * acts of their own. The interface asks this to show a piece's charges. A
 * rule about the worker's verbs asks `buildsImprovements`.
 */
export function isBuilder(unit: Unit): boolean {
  return unitDef(unit.type).charges !== undefined;
}

/**
 * True when this piece's charges are for building improvements: a worker,
 * and any future row with charges and no act of its own.
 *
 * Every other piece with charges spends them on an act its row marks: a
 * prophet (`prophesies`), an apostle (`proclaims`), an inquisitor (`purges`),
 * a great person (`greatWork`) and an augur (`consecrates`). Such a piece may
 * not build, chop, take an improvement out or survey a hill. A prophet plants
 * its holy site with `plantHolySite`, and a great person lays its work with
 * `greatPersonWork`. Before tidy batch Z1 the build command took both, so a
 * holy site could stand with no religion founded, and a work could stand with
 * no legacy, tally or spent moment.
 *
 * Read off the markers and never off a type name, so a new piece with charges
 * for some other act needs its own marker here.
 */
export function buildsImprovements(unit: Unit): boolean {
  if (!isBuilder(unit)) return false;
  const def = unitDef(unit.type);
  return (
    def.prophesies !== true &&
    def.proclaims !== true &&
    def.purges !== true &&
    def.greatWork !== true
  );
}

/** Charges this unit has left. 0 for anything that never had any. */
export function chargesLeft(unit: Unit): number {
  return unit.chargesLeft ?? 0;
}

// --- building ---------------------------------------------------------------

/**
 * The row as the noun of a refusal — "a lumbermill", but "floating gardens":
 * a plural name takes no article. The test is grammar (the trailing s), never
 * a row id, so a future plural row inherits it for free. `ARow` is the same
 * phrase opening a sentence; `rowNeeds` is its verb ("needs"/"need").
 * Found the day the worker panel started printing every refusal (2026-09-04):
 * "A floating gardens cannot be built on grassland" had never been on screen.
 */
export function aRow(def: { name: string }): string {
  const noun = def.name.toLowerCase();
  if (noun.endsWith('s')) return noun;
  // A name that brings its own article ("The Canoness") takes no second one.
  if (noun.startsWith('the ')) return noun;
  // "An outpost" (Expansionist batch E4): the first row whose name opens on a
  // vowel and that a worker can be refused.
  return /^[aeiou]/.test(noun) ? `an ${noun}` : `a ${noun}`;
}

function ARow(def: { name: string }): string {
  const phrase = aRow(def);
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

function rowNeeds(def: { name: string }): string {
  return def.name.toLowerCase().endsWith('s') ? 'need' : 'needs';
}

/** A hex as a refusal sentence names it. */
function whereIs(tile: Tile): string {
  return `(${tile.col}, ${tile.row})`;
}

/**
 * The two facts about a hex that `improvementGroundError` asks first, whichever
 * row is being asked about: whose ground it is, and whether a town stands on it.
 * Each is a walk of `state.cities`. A caller that asks many rows about one hex, as
 * the bot's plan does, takes this once and hands it in. It lasts as long as the
 * caller's sweep, because it is a reading of the board as it stands.
 */
interface HexStanding {
  /** A board preview can index towns that already hold the proposed work once. */
  townsWithWork?: ReadonlySet<number>;
  owner: number | null;
  town: City | undefined;
}

export function hexStanding(state: GameState, tile: Tile): HexStanding {
  let town: City | undefined;
  for (const city of state.cities) {
    if (city.col === tile.col && city.row === tile.row) {
      town = city;
      break;
    }
  }
  return { owner: tileOwnerPlayerId(state, tile.col, tile.row), town };
}

/**
 * Why this **ground** cannot take an apostle's mission (`isApostleWork`), or
 * `null` when it could (the ruling of 2026-11-27, `docs/religion-v2.md`,
 * "Missions"). It is the whole of `improvementGroundError` for that row, and
 * `buildMissionError` (`religion.ts`) asks it after the apostle's own
 * questions. A bot asks it of a hex no apostle stands on yet.
 *
 * The refusals, in the order a player would think of them:
 *
 *   · no town on the hex, in the sentence every row is refused a town with;
 *   · **the land must be no empire's.** The ruling's own clause, and the
 *     reverse of every other row's;
 *   · not water, and not ground no piece can stand on (a mountain);
 *   · no improvement already on the hex. A pillaged work is not an
 *     improvement any more, so a mission may go up over its ruins;
 *   · no barbarian camp on the hex.
 *
 * **A resource does not refuse it.** A mission on a resource opens nothing,
 * because it is not a great person's work (`isGreatPersonWork`). If an
 * empire's borders later take the hex, its worker can build the improvement
 * the resource wants over the mission. Refusing the hex would have kept
 * missions off good ground for no rule a player could act on.
 */
export function missionGroundError(
  state: GameState,
  tile: Tile,
  standing: HexStanding = hexStanding(state, tile),
): string | null {
  const mission = IMPROVEMENT_IDS.find(isApostleWork);
  if (mission === undefined) return 'There is no mission to raise';
  const def = improvementDef(mission);
  if (standing.town !== undefined) return `${standing.town.name} stands on ${whereIs(tile)}`;
  if (standing.owner !== null) return `${def.name}s stand only on land that no empire owns`;
  if (isWaterTerrain(tile.terrain)) return `${ARow(def)} cannot be built on water`;
  if (terrainDef(tile.terrain).moveCost === null) return `${ARow(def)} cannot be built on ${tile.terrain}`;
  if (tile.improvement !== undefined) {
    return `${whereIs(tile)} already has ${aRow(improvementDef(tile.improvement))}`;
  }
  if (state.camps.some((camp) => camp.col === tile.col && camp.row === tile.row)) {
    return `A barbarian camp stands on ${whereIs(tile)}`;
  }
  return null;
}

/**
 * Why this **ground** cannot take this improvement, or `null` when it could —
 * every question about the hex, and not one about the empire's tree.
 *
 * The *ground's* half of the rule, split out for the reason `foundingErrorAt` is
 * split out of `foundingError`: a lens, an AI valuation or a "where could I
 * farm?" overlay wants to ask it of a hex with no worker standing on it, and a
 * second implementation of the constraint shape would be a second implementation
 * that disagrees.
 *
 * **Why there are two readings** (user, playthrough note 1: "worker menu should
 * not show every improvement grayed out — just the ones that are valid on the
 * tile"). The two questions a worker's sheet asks are genuinely different, and
 * they want different answers:
 *
 *   · *What could this hex ever take?* — this function. A row it refuses is a
 *     row that has no business on the sheet at all: a town hex takes nothing,
 *     and a silk forest takes the plantation the silk is asking for. Printing
 *     eight dead rows there is a menu of things that will never become
 *     available however the game goes, which is noise rather than onboarding.
 *   · *Why can I not press this one now?* — `improvementErrorAt`, which is this
 *     plus the tree. A row the ground accepts and the technology refuses is
 *     printed and greyed, because that one *is* an argument: go and learn
 *     Mining.
 *
 * So the panel filters on this reading and greys on the whole one (see
 * `improvementOptions` in `controls.ts`), and neither can drift from the other,
 * because `improvementErrorAt` is literally this function followed by the gate.
 *
 * The constraint shape is a plain AND of four optional filters, read straight
 * off the row (see `improvementData.ts`), and the messages name the filter that
 * actually refused so the player is told the one true thing rather than "you
 * cannot build that here".
 *
 * Two clauses are not filters on the row and are written here because they are
 * facts about the *ground*, not about the improvement:
 *
 *   · **`freshwaterTerrain` widens `validTerrain` on ground that can drink** —
 *     the first seam in the AND, and the only reason a farm reaches a riverside
 *     desert. See the field's docblock for why it is a union rather than a
 *     fifth filter.
 *   · **`hillsIf` waives `requiresHills` on ground that has a reason** — the
 *     second seam, and the only reason a farm reaches a hill. See
 *     `hillsWaived`; the refusal a dry, bare hill gets is the one it always
 *     got.
 *   · **`adjacentImprovement` widens `validTerrain` on ground whose neighbour
 *     has been worked** — the third seam, and the only reason floating gardens
 *     reach the sea. See `hasAdjacentImprovement`; a bare coast is refused by
 *     the missing boat rather than by the terrain, because that is the sentence
 *     a player can act on.
 *   · **A seam claims its own hex.** A resource some improvement opens will take
 *     that improvement and no other, so the wrong one is refused by name. See
 *     the clause; it is `chopErrorAt`'s protection rule read forwards.
 *
 * **The borders are ground.** A hex outside this empire's territory answers here
 * rather than in the gate, which is what makes the sheet quiet on somebody
 * else's land: whose ground this is is a fact about the hex a worker is standing
 * on, not a thing the player is one technology away from fixing.
 *
 * And one row is excused nearly all of it. **A great person's work stands
 * anywhere its planter can stand** (user, 2026-08-27), so a row carrying
 * `greatPerson` skips the four ground filters *and* the seam clause and is asked
 * one question instead: is this ground somewhere a piece could come to rest —
 * not water, not impassable. That is not a loosening of the constraint shape, it
 * is the observation that a work's constraint was never the ground: it is the
 * person, who exists once, arrives by an offer nobody can farm, and is spent
 * planting it. The seam exemption is the visible half of the same decision — a
 * citadel on an iron hill is not a mistake a player discovers three turns later,
 * it is a citadel on an iron hill, and `openedResource` hands over the iron.
 */
export function improvementGroundError(
  state: GameState,
  ownerId: number,
  tile: Tile,
  improvementId: ImprovementId,
  standing: HexStanding = hexStanding(state, tile),
): string | null {
  const def = improvementDef(improvementId);
  // **An apostle's mission has its own ground** (the ruling of 2026-11-27): land
  // no empire owns, which every other row is refused.
  if (isApostleWork(improvementId)) return missionGroundError(state, tile, standing);

  const owner = standing.owner;
  if (owner !== null && owner !== ownerId) return `${whereIs(tile)} belongs to player ${owner}`;

  // A town is what a city tile has instead of an improvement. Refused here
  // rather than left to look odd on the board: the board already clears a city
  // tile's scatter, so a farm there would be furrows drawn through the streets.
  if (standing.town !== undefined) return `${standing.town.name} stands on ${whereIs(tile)}`;

  // **Beyond the borders** (Expansionist batch E4). An outpost goes only there:
  // on unowned ground with no work on it, at most its own reach from the
  // borders (the triage's reading 33). A tended work may go there too while a
  // seated card reaches that far (The Garden Frontier, reading 34). Every other
  // row stays inside the borders, which is the rule this clause has always
  // been. The work's claim is `claimGroundForWork`'s.
  const beyond = def.beyondBorders;
  if (beyond !== undefined && owner !== null) {
    return `${ARow(def)} ${rowNeeds(def)} unowned ground beyond your borders`;
  }
  if (owner === null) {
    const reach = beyond ?? 0;
    if (reach <= 0) return `${whereIs(tile)} is not in your territory`;
    if (!withinReachOfBorders(state, ownerId, tile, reach)) {
      return `${whereIs(tile)} is more than ${reach} ${reach === 1 ? 'hex' : 'hexes'} beyond your borders`;
    }
    // Wild ground only: a work already standing out there is not this
    // worker's to replace.
    if (tile.improvement !== undefined) {
      return `${whereIs(tile)} already has ${aRow(improvementDef(tile.improvement))}`;
    }
  }

  if (tile.improvement === improvementId) {
    return `${whereIs(tile)} already has ${aRow(def)}`;
  }
  // **A row that marks an improved hex** (Expansionist batch E9, The Burning
  // Season; the triage's readings 9 to 11). A hex that already carries the
  // mark is refused, whatever stands on it now, because the mark is written
  // once. On an improved hex the build writes the mark and keeps the work
  // (`markInsteadOf`), so the seam clause below does not apply: the work that
  // opens the seam stays.
  const mark = def.marksImproved;
  if (mark !== undefined && tile.marks?.includes(mark) === true) {
    return `${whereIs(tile)} is already ${IMPROVEMENTS.hexMarks[mark].name.toLowerCase()}`;
  }
  const marking = markInsteadOf(tile, improvementId) !== undefined;
  // **One in each town** (The Keeps, Expansionist batch E4; the triage's reading
  // 31): the town that owns this hex may hold the row on no other hex.
  if (def.onePerTown) {
    const limit = townWorkLimitError(state, tile, improvementId, standing.townsWithWork);
    if (limit) return limit;
  }

  // **The work's exemption**, asked once and read by every clause below. See the
  // docblock: presence of `greatPerson` is the marker, exactly as it is in
  // `improvementError`'s symmetric clause, so nothing here names an id.
  const anywhere = def.greatPerson !== undefined;
  if (anywhere) {
    // The one question a work is still asked, and it is about *standing* rather
    // than about the row: a civilian who holds Sailing may be embarked on the
    // coast (Entry XXVII), and an academy floating on the water would be a
    // building nobody could have walked to. Impassable ground is the same
    // question read off the terrain table rather than off a list here — the
    // mountain is the only one today and a second one inherits this for free.
    if (isWaterTerrain(tile.terrain)) {
      return `${ARow(def)} cannot be built on water`;
    }
    if (terrainDef(tile.terrain).moveCost === null) {
      return `${ARow(def)} cannot be built on ${tile.terrain}`;
    }
  }
  if (!anywhere && def.validTerrain !== undefined && !def.validTerrain.includes(tile.terrain)) {
    // The two widening seams, asked in the order a player would: is this ground
    // the row takes outright, ground it takes when watered, or ground it takes
    // when a neighbour has already been worked?
    //
    // `freshwaterTerrain` *widens* the list on ground that can drink (user,
    // 2026-08-26 — a riverside desert or tundra takes a farm; grassland and
    // plains never needed the water). `adjacentImprovement` widens it on ground
    // whose neighbourhood gives it a reason (the playtest notes, 2026-09-03 —
    // a coast beside a fishing boat takes floating gardens). Each answers with
    // its own refusal, and the difference between them is what a player does
    // next: ground the row will never accept, against ground it would accept if
    // one more thing were true.
    const widened = def.adjacentImprovement;
    const byNeighbour = widened !== undefined && widened.terrain.includes(tile.terrain);
    if (!(def.freshwaterTerrain ?? []).includes(tile.terrain) && !byNeighbour) {
      return `${ARow(def)} cannot be built on ${tile.terrain}`;
    }
    if (byNeighbour) {
      if (!hasAdjacentImprovement(state, tile, widened!.improvement)) {
        return (
          `${ARow(def)} on ${tile.terrain} ${rowNeeds(def)} a ` +
          `${improvementDef(widened!.improvement).name.toLowerCase()} beside it`
        );
      }
    } else if (!drinks(state, ownerId, tile, improvementId)) {
      return `${ARow(def)} on ${tile.terrain} ${rowNeeds(def)} fresh water`;
    }
  }
  // **Land beside it** (The Polders, Expansionist batch E4; the triage's
  // reading 32): so many of the six hexes around this one are land inside the
  // builder's borders.
  if (!anywhere && def.landBeside !== undefined) {
    let land = 0;
    for (const next of tileNeighbors(state.map, tile)) {
      if (isWaterTerrain(next.terrain)) continue;
      if (tileOwnerPlayerId(state, next.col, next.row) === ownerId) land += 1;
    }
    if (land < def.landBeside) {
      return `${ARow(def)} ${rowNeeds(def)} ${def.landBeside} of your land hexes beside it`;
    }
  }
  if (!anywhere && def.requiresRiver && tile.riverEdges === 0) return `${ARow(def)} needs a river`;
  if (!anywhere && def.requiresDryGround && drinks(state, ownerId, tile, improvementId)) return `${ARow(def)} needs land without fresh water`;
  if (!anywhere && def.validFeatures !== undefined && !def.validFeatures.includes(tile.feature)) {
    // A bare hex fails this clause as the feature "none", which is a word for
    // the data and not for a player — so the refusal names what the row wants
    // instead of what the hex lacks.
    if (tile.feature === 'none') {
      const wants = def.validFeatures.filter((feature) => feature !== 'none');
      return `${ARow(def)} ${rowNeeds(def)} ${wants.join(' or ')}`;
    }
    return `${ARow(def)} cannot be built in ${tile.feature}`;
  }
  if (
    !anywhere &&
    def.requiresHills !== undefined &&
    def.requiresHills !== tile.hills &&
    !hillsWaived(state, ownerId, tile, improvementId)
  ) {
    return def.requiresHills
      ? `${ARow(def)} ${rowNeeds(def)} hills`
      : `${ARow(def)} ${rowNeeds(def)} flat ground`;
  }
  if (!anywhere && def.requiresAdjacentMountain && (tile.mountainsBeside ?? 0) === 0) {
    return `${ARow(def)} ${rowNeeds(def)} an adjacent mountain`;
  }
  if (!anywhere && def.requiresAdjacentHighGround && (tile.mountainsBeside ?? 0) === 0 &&
      !tileNeighbors(state.map, tile).some(next => next.hills || next.terrain === 'mountain')) {
    return `${ARow(def)} needs a hill or mountain beside it`;
  }
  if (!anywhere && def.requiresResource !== undefined) {
    if (tile.resource === undefined || !def.requiresResource.includes(tile.resource)) {
      return `${ARow(def)} ${rowNeeds(def)} a resource it can work`;
    }
  }
  // **The ground the seam is on belongs to the seam.** A resource that some
  // improvement opens (`improvementForResource`, the table's own inverse) will
  // take that improvement and no other, so a farm on a deer forest or a mine on
  // wheat is refused here rather than left as a mistake a player discovers three
  // turns later by noticing the luxury never arrived. Honey was the row that
  // made this urgent: it is the only luxury whose home is bare flat grassland,
  // which is *exactly* where a farm goes, and the farm's +1🌾 reads plausible
  // enough that nobody suspects the plantation they never built.
  //
  // Two things bound it, and both are deliberate:
  //
  //   · **Revealed only**, `chopErrorAt`'s rule and for its reason: a refusal
  //     naming a resource the player has not researched the word for would leak
  //     the map through an error message.
  //   · **A bonus resource nothing improves stays free** — `improvementForResource`
  //     answers `null` for it, and bare ground is bare ground.
  //   · **A great person's work is exempt** (`anywhere`, above). The seam rule
  //     protects a player from spending a *charge* on the wrong thing, and a
  //     work is not a charge — it is a person. And since 2026-08-27 the work
  //     opens the seam it stands on anyway (`openedResource`), so refusing it
  //     here would be refusing the player the very thing the rule protects.
  //
  // It is not a trap door: an improvement *replaces* whatever stands on the tile
  // (see `buildImprovementAt`), so a farm laid over an unrevealed seam is
  // recoverable the day the seam is named.
  if (!isGreatPersonWork(improvementId) && !marking && tile.resource !== undefined) {
    const owningPlayer = playerById(state, ownerId);
    const wanted = improvementForResource(tile.resource);
    if (
      wanted !== null &&
      // Asked through `improvementCountsAs` and never by comparing the two ids,
      // so a **variant** of the row the seam wants is the row the seam wants: a
      // terrace is a farm, and wheat on a hillside is as content with one as it
      // is with the other (batch L8).
      !improvementCountsAs(improvementId, wanted) &&
      owningPlayer !== undefined &&
      resourceIsVisibleTo(tile.resource, owningPlayer.techsResearched)
    ) {
      return (
        `${resourceDef(tile.resource).name} wants a ` +
        `${improvementDef(wanted).name.toLowerCase()}`
      );
    }
  }
  return null;
}

/**
 * Why this tile cannot take this improvement *for this empire*, or `null` when
 * it can — the ground's every question, and then the tree's.
 *
 * The technology **last**, after every question about the ground, which is the
 * opposite of `buildError`'s order and is the whole of what makes the worker
 * sheet readable. That sheet lists the improvements a hex could take and greys
 * only the ones the *tree* is holding back (see `improvementOptions` in
 * `controls.ts`); if the gate were asked first, a worker standing on flat
 * grassland would be told "a mine needs Mining" about a hill it is not on, and
 * the sheet would advertise six things this hex will never accept. Asked here,
 * "the only thing refusing this is the technology" is exactly
 * `improvementErrorAt(…) === improvementTechError(…)`.
 *
 * Written as the composition rather than as a walk of its own, so the ordering
 * is not a convention two functions have to keep separately: the ground reading
 * (`improvementGroundError`, whose docblock has the clauses and the reason
 * there are two readings) is asked whole, and the gate is what is left.
 */
export function improvementErrorAt(
  state: GameState,
  ownerId: number,
  tile: Tile,
  improvementId: ImprovementId,
): string | null {
  return (
    improvementGroundError(state, ownerId, tile, improvementId) ??
    // A retired row is refused before the figure and the tree: no technology
    // or card will ever open it again.
    improvementRetiredError(improvementId) ??
    // **The figure, then the tree** (batch L8), and in that order for the
    // ordering's own reason read one kind up: "only one realm builds this" is a
    // fact a player can never act on, and telling them about a technology they
    // could go and learn for a row they will never be allowed to lay would be
    // the false sentence `buildError` refuses to print about a soldier.
    improvementLeaderError(state, ownerId, improvementId) ??
    improvementCardError(state, ownerId, improvementId) ??
    improvementTechError(state, ownerId, improvementId)
  );
}

/**
 * Is this row **this empire's to lay at all**, ground aside — the figure's
 * question and the tree's, and nothing about a hex.
 *
 * The reading a *sheet* wants (`leaderUniqueRows`, `src/ui/leaderSheet.ts`):
 * `isUnlocked` answers it for a soldier and a hall, and an improvement is not a
 * queue row, so this is the same two questions asked of the two functions that
 * own them rather than a third gate that could disagree with either.
 */
export function improvementOpenTo(
  state: GameState,
  ownerId: number,
  improvementId: ImprovementId,
): boolean {
  return (
    improvementRetiredError(improvementId) === null &&
    improvementLeaderError(state, ownerId, improvementId) === null &&
    improvementCardError(state, ownerId, improvementId) === null &&
    improvementTechError(state, ownerId, improvementId) === null
  );
}

/**
 * Why a **retired** row may not be built, or `null` for a row in the game
 * (`ImprovementDef.retired`; the Floating Gardens, retired on 2026-11-27).
 *
 * It asks nothing about the empire or the hex, so no seat and no ground can
 * open the row. A work of the row that already stands is left alone: this
 * refuses a new build only.
 */
export function improvementRetiredError(improvementId: ImprovementId): string | null {
  if (!isRetiredImprovement(improvementId)) return null;
  const def = improvementDef(improvementId);
  return `${ARow(def)} ${rowNeeds(def) === 'need' ? 'are' : 'is'} no longer built`;
}

/**
 * Does a hex touching this one carry that improvement? The third seam in the AND.
 *
 * The ring of six and **not** the tile itself, which is the one place this
 * differs from `hasAdjacentImprovement` in `statecraft.ts` (whose reach includes
 * the town's own centre, because a town founded *on* a shrine is not further
 * from it than its neighbour is). Two improvements never stand on one hex, so
 * "beside" is the only reading available here and including the tile would be a
 * clause that can never fire.
 *
 * The improvement is named by the *row* (`AdjacentImprovement.improvement`),
 * never spelled into this function, so a second row that wants a neighbour is a
 * JSON edit.
 */
function hasAdjacentImprovement(
  state: GameState,
  tile: Tile,
  improvement: ImprovementId,
): boolean {
  for (const neighbour of tileNeighbors(state.map, tile)) {
    if (neighbour.improvement === improvement) return true;
  }
  return false;
}

/**
 * Is this row's `requiresHills` waived on this tile? The second seam in the AND.
 *
 * The *reasons* live on the row (`ImprovementDef.hillsIf`) and are evaluated
 * here, in one place, so a second improvement that wants a terraced hillside is
 * a JSON edit. Neither reason is about the improvement: one asks whether the
 * ground can drink, the other whether the ground is already this improvement's
 * own seam — "wheat on a hill wants a farm and can take nothing else, so
 * refusing the farm makes it unimprovable" (user, 2026-08-27).
 *
 * The mine carries `ownResource` for the same problem read the other way round
 * (batch R6, `docs/flags.md` (oooooo)). Niter is the one mine-opened resource
 * that spawns on flat ground, and the mine is the only improvement that opens
 * it, so without the waiver a flat niter seam could not be worked at all — only
 * a city standing on it or an academy planted on it would hand over the copies.
 * `requiresHills` still refuses a mine on flat ground that carries nothing,
 * which is the rule the waiver is a narrow exception to.
 *
 * `ownResource` asks **revealed** seams only, which is the seam clause's rule a
 * few lines down and is here for that rule's reason: a hex that quietly became
 * buildable would be the map leaking through a button. That gate is load-bearing
 * now rather than theoretical — niter needs Physics, so before Physics the flat
 * hex refuses the mine with the sentence it has always given.
 *
 * A third reason stood here between L3c and L8 — `townTerraces`, waived by a
 * hall Pachacuti's towns raised — and it left with the hall (`docs/flags.md`
 * (bbbbb)). The Terraces are a row of their own now: a hillside they will take
 * is a fact about *their* row, which names no `requiresHills` at all, rather
 * than a waiver bolted onto the farm's.
 */
/**
 * **Would this row have fresh water on this hex?** The map's water, or for a
 * farm the builder's farm water (Expansionist batch E3: The Water Courts
 * water a farm beside a farm they already water, so a farm may be placed there
 * as if on fresh water; the triage's reading 22). A Qanat waters the hexes
 * beside it in the same way (Scientific batch S5). Every other row asks the
 * map alone, because only farms carry the water.
 */
function drinks(state: GameState, ownerId: number, tile: Tile, improvementId: ImprovementId): boolean {
  if (tileHasFreshWater(state, tile)) return true;
  if (!improvementCountsAs(improvementId, 'farm')) return false;
  // The water reaches a hex only beside one of this empire's farms, or beside
  // one of its works that waters the hexes around it (Scientific batch S5, the
  // Qanat), so the law is asked only there: most dry hexes answer without it.
  const besideSource = tileNeighbors(state.map, tile).some(
    (next) =>
      next.improvement !== undefined &&
      (improvementCountsAs(next.improvement, 'farm') ||
        improvementDef(next.improvement).watersBeside === true) &&
      tileOwnerPlayerId(state, next.col, next.row) === ownerId,
  );
  if (!besideSource) return false;
  return farmWaterOf(state, ownerId)?.wouldWater(tile) === true;
}

function hillsWaived(
  state: GameState,
  ownerId: number,
  tile: Tile,
  improvementId: ImprovementId,
): boolean {
  const waivers = improvementDef(improvementId).hillsIf;
  if (waivers === undefined) return false;
  for (const waiver of waivers) {
    if (waiver === 'freshwater' && drinks(state, ownerId, tile, improvementId)) return true;
    if (waiver === 'ownResource' && tile.resource !== undefined) {
      const owner = playerById(state, ownerId);
      const wanted = improvementForResource(tile.resource);
      if (
        wanted !== null &&
        // Through the same predicate the seam clause asks, so a variant of the
        // row the seam wants keeps the waiver its base row has.
        improvementCountsAs(improvementId, wanted) &&
        owner !== undefined &&
        resourceIsVisibleTo(tile.resource, owner.techsResearched)
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Why a **figure's** row is not this empire's to build, or `null` when it is.
 *
 * The improvements' half of the unique gate (batch L8), and it is
 * `improvementTechError`'s sibling in every respect: a fact about the *empire*
 * rather than about the hex, asked after every question about the ground, and
 * written in one place so the menu, the sheet and the reducer say the same
 * sentence. A row with no `unlockedByLeader` on it is never refused, which is
 * the escape hatch the tree's gate keeps for a row nothing gates.
 *
 * A row **nobody** names opens for nobody — the improvements' bench, exactly as
 * the roster's is (`isUnlocked`, `tech.ts`): `leaderOpensImprovement` answers
 * `false` for every seat, and the refusal is a refusal rather than a fall
 * through, or a row parked for a figure who does not exist yet would be
 * buildable by everybody the day it was written.
 */
export function improvementLeaderError(
  state: GameState,
  ownerId: number,
  improvementId: ImprovementId,
): string | null {
  const def = improvementDef(improvementId);
  if (def.unlockedByLeader !== true) return null;
  const seat = playerById(state, ownerId);
  if (leaderOpensImprovement(seat?.leader, improvementId)) return null;
  const figure = leaderThatOpensImprovement(improvementId);
  return figure === null
    ? `${ARow(def)} ${rowNeeds(def)} a leader no realm plays`
    : `Only ${figure}'s realm may build ${def.name.toLowerCase()}`;
}

/**
 * Why the **cards** refuse this improvement to this player, or `null` when they
 * do not. Two kinds of row are gated this way (`isCardOpenedWork`): a tended
 * work opens once the seat has drafted the charter that names it, and a row
 * marked `unlockedByCard` opens while a seated card names it (Expansionist
 * batch E4). Both are asked of `cardUnlocksImprovement`.
 */
export function improvementCardError(
  state: GameState,
  ownerId: number,
  improvementId: ImprovementId,
): string | null {
  // Every other row answers here as open.
  if (!isCardOpenedWork(improvementId)) return null;
  if (cardUnlocksImprovement(state, ownerId, improvementId)) return null;
  const def = improvementDef(improvementId);
  const card = cardThatOpensImprovement(improvementId);
  if (card === null) return `${ARow(def)} ${rowNeeds(def)} a card no deck deals`;
  // A row a seated card opens waits for the card to sit in a chair.
  const seated = orderDef(card).charter ? '' : ' in a chair';
  return `${ARow(def)} ${rowNeeds(def)} the card ${orderDef(card).name}${seated}`;
}

/**
 * Why the *tree* refuses this improvement to this player, or `null` when it does
 * not — the one place the sentence is written.
 *
 * Split out because two callers need it separately from the ground: the second
 * half of `improvementErrorAt` above, and the worker sheet, which asks it of
 * an improvement it is about to grey rather than hide. An improvement with no
 * `requiresTech` is never refused, which is the same escape hatch `isUnlocked`
 * keeps for a unit nothing gates.
 */
export function improvementTechError(
  state: GameState,
  ownerId: number,
  improvementId: ImprovementId,
): string | null {
  const def = improvementDef(improvementId);
  const gate = def.requiresTech;
  if (gate === undefined || hasTech(state, ownerId, gate)) return null;
  return `${ARow(def)} ${rowNeeds(def)} ${techDef(gate).name}`;
}

/**
 * Whose hand this piece plants with — the family whose work it may lay down, or
 * `null` for a spade.
 *
 * **The symmetric clause, read off the markers rather than off any name.**
 * A worker plants ordinary improvements and no work; a great person plants its
 * own family's work and nothing else; a **prophet** plants the holy site and
 * nothing else; and a piece whose charges are some other act (an augur's
 * rites, an apostle's or an inquisitor's charges) plants nothing at all —
 * which is what `undefined` here means, as against `null`.
 *
 * The augur arm fixed a quiet old hole: an augur has `charges`, so `isBuilder`
 * admitted it and it could spend a rite's charge on a farm. The apostle and the
 * inquisitor had the same hole until tidy batch Z1, which reads all of them
 * through `buildsImprovements`. Nothing in this function compares a type
 * against a string.
 *
 * The family a prophet or a great person plants is still answered here, so a
 * refusal can say which verb lays it. Neither plants through the build
 * command (`improvementError`).
 */
function plantingHandOf(unit: Unit): WorkFamily | null | undefined {
  const def = unitDef(unit.type);
  if (def.prophesies === true) return 'prophet';
  if (def.greatWork === true) {
    const person = unit.person;
    return person !== undefined && isGreatPersonId(person)
      ? greatPersonDef(person).family
      : undefined;
  }
  if (!buildsImprovements(unit)) return undefined;
  return null;
}

/**
 * Why this unit cannot build this improvement where it stands, or `null`.
 *
 * **The** gate: the `buildImprovement` command refuses with this sentence and
 * the unit sheet lists exactly the improvements it answers `null` for, so a
 * button the panel offers is a command the reducer takes.
 *
 * The unit's own questions are asked here and the ground's are delegated to
 * `improvementErrorAt`, in that order and for `foundingError`'s reason: a
 * warrior standing on perfect farmland should be told it is a warrior, not told
 * about the farmland.
 *
 * **Only a piece whose charges are for building may build** (tidy batch Z1,
 * `buildsImprovements`). A prophet's holy site and a great person's work are
 * refused here: each has its own command (`plantHolySite`, `greatPersonWork`),
 * and that command founds the religion or spends the person. Laid through
 * this one, the stones would stand with neither.
 *
 * It deliberately does *not* check who is asking or whether their turn has
 * ended. Those are questions about the actor, not about the work, and they
 * belong to the command.
 */
export function improvementError(
  state: GameState,
  unitId: number,
  improvementId: unknown,
): string | null {
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.hp <= 0) return `Unit ${unit.id} is not alive`;

  const def = unitDef(unit.type);
  if (!isBuilder(unit)) return `A ${def.name} cannot build improvements`;
  if (!isImprovementId(improvementId)) {
    return `Unknown improvement "${String(improvementId)}"`;
  }
  // **A worker may not plant a great person's work, and nothing else plants
  // through this command.** One symmetric clause, asked of the data flags that
  // mark both sides (`ImprovementDef.greatPerson` and the unit's markers), so
  // nothing here compares an id against `"academy"` or a type against
  // `"greatPerson"`. It sits in `improvementError` rather than in
  // `improvementErrorAt` because it is a fact about the **actor**, not about
  // the ground. That is what lets `greatPersonWorkError` and
  // `plantHolySiteError` hand the ground's half to that function whole.
  const planter = plantingHandOf(unit);
  const wanted = improvementDef(improvementId).greatPerson ?? null;
  const what = improvementDef(improvementId).name.toLowerCase();
  if (planter === undefined) return `${ARow(def)} builds nothing`;
  if (planter !== null && planter === wanted) {
    return `${ARow(def)} lays ${aRow(improvementDef(improvementId))} with its own order, not as a build`;
  }
  if (planter !== wanted) {
    if (wanted !== null) return `${ARow(def)} cannot build a ${what}`;
    return `${def.name}s leave a work behind, not a ${what}`;
  }
  if (chargesLeft(unit) < workChargeCost(state, unit, improvementId)) {
    return `This ${def.name.toLowerCase()} has no charges left`;
  }
  if (unit.movesLeft <= 0) return `This ${unitDef(unit.type).name.toLowerCase()} has no movement left`;

  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return `Unit ${unit.id} is not on the map`;
  return improvementErrorAt(state, unit.ownerId, tile, improvementId);
}

/**
 * Lays the improvement down and charges the worker for it. Validates nothing —
 * the rules are `improvementError`'s job; this is the mechanism.
 *
 * Three mutations and each is a rule:
 *
 *   · the tile gains the improvement, **instantly**. There is no progress to
 *     bank and therefore nothing for two simultaneous seats to contend over.
 *   · the worker spends the improvement's `chargeCost`, and is *removed* when
 *     that empties it. Removal goes through `removeUnit`, so the piece leaves
 *     the board by the one path every disappearance takes and the owner's fog is
 *     refreshed without this function knowing that fog exists.
 *   · the worker spends **all** its remaining movement. Building is the turn's
 *     work; a worker that could lay a farm and then walk three hexes would be a
 *     worker that improves an empire in an afternoon.
 *
 * **The farm pays this instant.** The owning city's derived state is refreshed
 * on the spot through `refreshTileDerived` (`cities.ts`), which is the register
 * `setLockedTiles` opened: a player who has just spent a worker's charge on a
 * wheat field should see the food in the panel and in the top bar now, not after
 * they end their turn. It is done in the *mechanism* rather than in the reducer
 * so that everything which lays an improvement — the command today, an AI
 * tomorrow — gets it without having to remember, and it is asked of the ground's
 * owner rather than of the worker's, because those are not always the same
 * player and the panel that is lying belongs to the first one.
 *
 * Returns whether the worker survived, which is what the interface needs to know
 * to decide whether it still has something selected.
 */
export function buildImprovementAt(
  state: GameState,
  unit: Unit,
  tile: Tile,
  improvementId: ImprovementId,
): boolean {
  // **The spade and the calendar together** (batch D2d): `raiseImprovement` is
  // the one writer of the hex's age stamp, so a farm always knows the turn it
  // was cut.
  // Whether the hex lay beyond the borders, asked before anything is claimed.
  const unowned = tileOwnerPlayerId(state, tile.col, tile.row) === null;
  // **A burn on an improved hex** (Expansionist batch E9, The Burning Season;
  // the triage's readings 1 and 9 to 11): the row writes its mark and the work
  // on the hex stays, with its age stamp. The worker's charge and movement and
  // the moment's riders are the same as for a build, so The Flood Festival
  // pays for either (reading 11). The hex is inside the borders (an improved
  // hex beyond them is refused), so nothing is claimed and no seam changes.
  const mark = markInsteadOf(tile, improvementId);
  if (mark !== undefined) {
    markHex(tile, mark);
    refreshTileDerived(state, tile);
    payWorkLaidRiders(state, unit.ownerId, tile, improvementId);
    return spendBuilderCharge(state, unit, improvementId);
  }
  // What the new row replaces, for the ring below: a farm laid over a work ends
  // the work.
  const previous = { ...tile };
  raiseImprovement(tile, improvementId, state.turn);
  recordScalingOccasion(state, unit.ownerId, 'improvementBuilt');
  if (isUniqueImprovement(improvementId)) recordScalingOccasion(state, unit.ownerId, 'uniqueImprovementBuilt');
  // **The seam the spade opened** (batch M3, `slate.ts`): an improvement is one
  // of `openedResource`'s clauses, so what the empire holds — and the happiness
  // a unique luxury pays — is not what it was on the line above. Announced at
  // the write, beside the tile refresh that answers the same question for the
  // town's own panel.
  bumpEconomy(state);
  refreshTileDerived(state, tile);
  // **The ground the work claims** (Expansionist batch E4): an outpost's hex and
  // the unowned ring around it, or a tended hex laid beyond the borders. Before
  // the riders below, so a rider that pays the nearest town pays a town that
  // already holds the hex.
  claimGroundForWork(state, unit.ownerId, tile, improvementId, unowned);
  refreshWateredNeighbours(state, tile, improvementId);
  refreshRingDerived(state, tile, previous);
  payWorkLaidRiders(state, unit.ownerId, tile, improvementId);
  return spendBuilderCharge(state, unit, improvementId);
}

/**
 * **What this build costs this worker, in charges.** The one reading of a build's
 * price, asked by the gate (`improvementError`) and by the spending
 * (`spendBuilderCharge`), so the two cannot disagree. It is the row's `chargeCost`,
 * or nought for a row marked `tended` under The Wildwood Compact (batch DT12).
 *
 * The law is the worker's owner's, because the worker is the one spending. A burn
 * that only writes a mark is still the Burned Country row, so it is free too.
 */
export function workChargeCost(state: GameState, unit: Unit, improvementId: ImprovementId): number {
  const def = improvementDef(improvementId);
  if (def.tended === true && cardActionRule(state, unit.ownerId, 'tendedWorksFree')) return 0;
  return def.chargeCost;
}

/**
 * The worker's half of a build: all its movement, and the row's charges. A
 * worker with no charge left is removed. Returns whether it survived.
 */
function spendBuilderCharge(state: GameState, unit: Unit, improvementId: ImprovementId): boolean {
  unit.movesLeft = 0;
  const left = chargesLeft(unit) - workChargeCost(state, unit, improvementId);
  if (left <= 0) {
    removeUnit(state, unit.id);
    return false;
  }
  unit.chargesLeft = left;
  return true;
}

/**
 * **The mark this build writes instead of laying the row**, or `undefined`
 * when the row is laid as usual (Expansionist batch E9, The Burning Season).
 *
 * A row with `marksImproved` marks a hex that holds an improvement, the
 * cards' `improved` test: any work but a tended work (the triage's reading
 * 9). Bare ground and a tended work take the row itself. The one reading of
 * the case: the ground clauses, the build and the worker sheet's preview all
 * ask it.
 */
export function markInsteadOf(tile: Tile, improvementId: ImprovementId): HexMarkId | undefined {
  const mark = improvementDef(improvementId).marksImproved;
  if (mark === undefined) return undefined;
  if (tile.improvement === undefined || isTendedWork(tile.improvement)) return undefined;
  return mark;
}

/**
 * **The riders on laying a work down** (batch S): The Flood Festival pays faith
 * for each hex of burned country, The Prospectors' Notes pay production for a
 * mine or a quarry, and The Founding Gift pays production for an Academy
 * (Scientific batch S5). The improvement is handed down as a fact so a rider
 * can name the one it pays for, and the hex is where the grant lands, so a
 * town's production goes to the town nearest the work.
 *
 * Two callers: `buildImprovementAt`, for a worker's build, and
 * `greatPersonWorkAt` (`greatPeople.ts`), for a great person's work (the
 * triage's reading 35, and new reading 75: a work laid by a great person is a
 * work built). A grant of hammers goes through `settleProductionWindfall`, the
 * register's entry 3. The wild pays no riders.
 *
 * **The hex is a fact of the moment too** (Magisterial batch MG9, The Landmark
 * Bounds; the triage's reading 29), so a rider's tile test (`on`) can ask
 * what now stands there: a great-person work. It is carried only when the row
 * now stands on the hex. A burn that marks an improved hex keeps the work that
 * stood there (`markInsteadOf`), so the hex would answer for that work and
 * not for the burn, and the moment names no hex.
 */
export function payWorkLaidRiders(
  state: GameState,
  playerId: number,
  tile: Tile,
  improvementId: ImprovementId,
): void {
  const builder = playerById(state, playerId);
  if (!builder || builder.barbarian === true) return;
  const laid = tile.improvement === improvementId;
  const payout = windfallPayout(state, builder.id, 'improvementBuilt', 0, 0, {
    improvement: improvementId,
    ...(laid ? { hex: { col: tile.col, row: tile.row } } : {}),
  });
  if (windfallPayoutIsEmpty(payout)) return;
  const touched = payWindfallGrants(state, builder, payout, { col: tile.col, row: tile.row });
  for (const town of touched) settleProductionWindfall(state, town);
  settleCultureWindfall(state, builder);
  settleResearchWindfall(state, builder);
}

/**
 * **The towns beside a work that waters the hexes around it** (Scientific
 * batch S5, the Qanat) are re-seated when the work is built or pillaged: a
 * farm beside it may belong to a town other than the one that owns the work's
 * own hex, and its Irrigation food changes on the spot. Every other row
 * changes no hex but its own, which `refreshTileDerived` already covers.
 */
export function refreshWateredNeighbours(
  state: GameState,
  tile: Tile,
  improvementId: ImprovementId,
): void {
  if (improvementDef(improvementId).watersBeside !== true) return;
  const seated: number[] = [];
  const own = tileOwnerCityId(state, tile.col, tile.row);
  if (own !== null) seated.push(own);
  for (const next of tileNeighbors(state.map, tile)) {
    const townId = tileOwnerCityId(state, next.col, next.row);
    if (townId === null || seated.includes(townId)) continue;
    seated.push(townId);
    const town = cityById(state, townId);
    if (town) refreshCityDerived(state, town);
  }
}

/**
 * **The ground a work claims when it is laid** (Expansionist batch E4). Two
 * cases, and in each the ground joins the builder's nearest town
 * (`nearestOwnedCity`):
 *
 *   · a row with `claimsUnowned` (Outposts): every unowned hex within that many
 *     hexes of the work, the work's own hex included, in map order. Each hex
 *     counts toward The Wide Country's goal (the `hexClaimed` tally; the
 *     triage's reading 35);
 *   · any other work laid on unowned ground (The Garden Frontier's tended
 *     works): the hex alone (the triage's reading 34).
 *
 * Ground somebody owns is never taken: `claimTile` refuses it. The town is
 * re-seated and the empire's map redrawn, as `claimClearedCampGround` does for a
 * cleared camp. This is entry 27 of the register of mid-turn yield changes
 * (`refreshCityDerived`, `cities.ts`). Returns the town that gained ground, or
 * `null` when nothing was claimed.
 */
function claimGroundForWork(
  state: GameState,
  playerId: number,
  tile: Tile,
  improvementId: ImprovementId,
  unowned: boolean,
): City | null {
  const radius = improvementDef(improvementId).claimsUnowned;
  if (radius === undefined && !unowned) return null;
  const seat = workClaimant(state, playerId, tile);
  if (!seat) return null;
  let claimed = 0;
  if (radius !== undefined) {
    // `mapRange` walks in map order, so the hexes are claimed in the same
    // order in every replay.
    for (const near of mapRange(state.map, tileHex(tile), Math.max(0, Math.floor(radius)))) {
      if (claimTile(state, seat, near)) claimed += 1;
    }
    recordScalingOccasion(state, playerId, 'hexClaimed', claimed);
    payClaimedHexes(state, seat, claimed);
  } else if (claimTile(state, seat, tile)) {
    claimed = 1;
  }
  if (claimed === 0) return null;
  refreshCityDerived(state, seat);
  recomputeVisibility(state, playerId);
  return seat;
}

/**
 * The town that takes the ground when this empire lays a work on this hex: its
 * nearest town (`nearestOwnedCity`). If the hex is unowned, both branches of
 * `claimGroundForWork` give the work's own hex to this town. The preview's
 * ghost board asks the same function (`explainImprovementPreview`).
 */
function workClaimant(state: GameState, playerId: number, tile: Tile): City | null {
  return nearestOwnedCity(state, playerId, { col: tile.col, row: tile.row });
}

/**
 * What building this improvement here would add to the tile's yield, right now.
 *
 * Entry VIII's glanceable delta, computed the only honest way `buildingYieldDelta`
 * is: the *same* evaluator is asked twice — once as the tile stands, once with
 * the candidate on it — and the difference is reported. A second implementation
 * that just read `improvementDef(id).yields` would be right today and wrong the
 * first time an improvement replaced a feature or a renewal changed the sum.
 *
 * The candidate tile is a shallow copy, so nothing is mutated and nothing is
 * cloned beyond one small object.
 */
export function improvementYieldDelta(
  tile: Tile,
  improvementId: ImprovementId,
  ctx?: TileYieldContext,
): TileYield {
  const now = foldTile(tile, ctx);
  const after = foldTile(tileWithWork(tile, improvementId), ctx);
  return yieldDifference(after, now);
}

/** `after` minus `now`, voice by voice. */
function yieldDifference(after: TileYield, now: TileYield): TileYield {
  const delta = emptyTileYield();
  for (const key of TILE_YIELD_KEYS) delta[key] = after[key] - now[key];
  return delta;
}

/**
 * A copy of this hex as it would stand once the build is done. The real hex is
 * not changed.
 *
 * A row that marks an improved hex (Expansionist batch E9, The Burning Season)
 * leaves the work and adds its mark, so the copy has the mark and keeps the
 * work. Any other row stands on the copy in place of what was there.
 *
 * `turn` is the turn the work goes up. `raiseImprovement` writes it as the
 * hex's age stamp, so the preview passes it and a card that reads the age of
 * a work sees a new one. `improvementYieldDelta` passes none and keeps the
 * stamp the hex has, so the bot's figures do not change.
 */
function tileWithWork(tile: Tile, improvementId: ImprovementId, turn?: number): Tile {
  const mark = markInsteadOf(tile, improvementId);
  if (mark !== undefined) return { ...tile, marks: [...(tile.marks ?? []), mark] };
  const work: Tile = { ...tile, improvement: improvementId };
  if (turn !== undefined) work.improvedOn = turn;
  return work;
}

/**
 * The worker sheet's preview of one build: the hex's breakdown with the work in
 * place, the breakdown as it stands, and the difference.
 */
export interface ImprovementPreview {
  /**
   * The hex's breakdown once the work stands, which is what the hover card on
   * the board prints after the build.
   */
  lines: TileYieldContribution[];
  /** The hex's breakdown as it stands now. */
  before: TileYieldContribution[];
  /** The fold of `lines` minus the fold of `before`. */
  delta: TileYield;
}

/**
 * **What this hex would pay this empire once the improvement stands on it**
 * (`docs/flags.md` item (lllllll), batch W1). The worker sheet's label and
 * hover card read this.
 *
 * Both breakdowns come from the hex's own fold, `explainTileYield`, with the
 * context that the hover card and the yields lens use (`tileContextAt`): the
 * context of the town that owns the hex. That context holds the lines that
 * only a town can answer for: a follower belief (Harvest Blessing), an Order
 * with a scope (The Provincial Fair), a rite, a building's tile yield, a
 * consecration, and a Cistern's water. Before batch W1 the sheet read the
 * empire's context (`yieldContextFor`) and missed all of them.
 *
 * The reading after the build is taken on a **ghost board**: a shallow copy of
 * the state whose map holds a copy of this hex with the work on it
 * (`tileWithWork`). The ghost is needed because some facts in the context come
 * from the rest of the board, and the build changes them:
 *
 *   - a luxury that the work opens can pay on this hex. Whales and tyrian dye
 *     pay on every fishing boat, and the boat on the seam is one of them;
 *   - a farm is watered by a chain of farms (The Water Courts) or by a Qanat
 *     beside it, and the field that says so is read off the farms on the board;
 *   - a card condition can count the works or the luxuries an empire holds.
 *
 * A hex outside the borders joins the builder's nearest town when the work
 * goes up (`claimGroundForWork`), so the ghost gives the hex to that town
 * (`workClaimant`) and reads it in that town's context.
 *
 * **Pure.** Nothing in `state` is written. The ghost replaces the arrays it
 * changes (the tiles, the owners) with new ones and shares every other field.
 * The memos are keyed on the state object (`slate.ts`, the law's memo), so a
 * reading taken on the ghost is never seen by the real state.
 *
 * Not counted: what the build changes on other hexes, such as a farm further
 * down a watered chain, or the mines beside a new mine under Mining Districts.
 */
export function explainImprovementPreview(
  state: GameState,
  playerId: number,
  tile: Tile,
  improvementId: ImprovementId,
  before = explainTileYield(tile, tileContextAt(state, playerId, tile)),
  repair = false,
): ImprovementPreview {
  const damaged = repair && tile.damagedImprovement?.id === improvementId ? tile.damagedImprovement : undefined;
  const work = damaged ? { ...tile } : tileWithWork(tile, improvementId, state.turn);
  // Repair preserves the original build turn. Orders can price an older work differently.
  if (damaged) raiseImprovement(work, damaged.id, damaged.improvedOn ?? state.turn);
  const ghost = boardWithWork(state, playerId, work, markInsteadOf(tile, improvementId) === undefined);
  const lines = explainTileYield(work, tileContextAt(ghost, playerId, work));
  return { lines, before, delta: yieldDifference(foldTileLines(lines), foldTileLines(before)) };
}

/**
 * A shallow copy of the state whose map holds `work` in place of the real hex
 * at its coordinates. If `claims` is set and the hex is unowned, the copy also
 * gives the hex to the town the build would give it to (`workClaimant`). A
 * burn that only marks a hex claims nothing (`buildImprovementAt`).
 */
function boardWithWork(state: GameState, playerId: number, work: Tile, claims: boolean): GameState {
  const index = tileIndex(state.map, work.col, work.row);
  const tiles = state.map.tiles.slice();
  tiles[index] = work;
  let tileOwner = state.tileOwner;
  if (claims && tileOwner[index] === null) {
    const seat = workClaimant(state, playerId, work);
    if (seat) {
      tileOwner = tileOwner.slice();
      tileOwner[index] = seat.id;
    }
  }
  return { ...state, map: { ...state.map, tiles }, tileOwner };
}

// --- taking an improvement out again ----------------------------------------

/**
 * Why this worker cannot tear out the improvement it is standing on, or `null`
 * when it can.
 *
 * **The** gate: the `removeImprovement` command refuses with this sentence and
 * the unit sheet greys its Remove row with it, so an offered row is a command
 * the reducer takes — `chopError`'s bargain for a fourth verb.
 *
 * The clauses, and each is a rule rather than a guard:
 *
 *   · **alive, and a builder.** Asked of the data (`buildsImprovements`) like
 *     every other verb in this file, so the day a second labouring row exists
 *     it inherits the verb by having charges and no other act, rather than by
 *     being named here.
 *   · **movement left.** Taking a farm up is the turn's work, exactly as laying
 *     one down is (see `removeImprovementAt`), so a worker that has spent its
 *     purse has spent its turn.
 *   · **your own ground.** This is the clause that makes the verb the *opposite*
 *     of a raid rather than a cheaper one (`docs/flags.md`, the playthrough's
 *     note 12): pillage is what you do to somebody else's works and it is an act
 *     of war; this is what you do to your own, and it is housekeeping. Answered
 *     in `improvementGroundError`'s own two sentences, because "whose ground is
 *     this" is one question and should not have two answers.
 *   · **something to remove.** Pillage's sentence one verb over. A town hex needs
 *     no clause of its own: a city tile has a town on it instead of an
 *     improvement, so it falls out of this one.
 *
 * There is deliberately **no charge clause** — the verb spends none — and **no
 * clause about the wild**. The wild never captures a city and therefore never
 * owns ground (see `combat.ts`), so a stolen worker standing on an empire's farm
 * is refused by the borders clause above, in the sentence that is actually true
 * of it. A second clause saying so would be a rule about a case the first one
 * has already answered.
 */
export function removeImprovementError(state: GameState, unitId: number): string | null {
  return workerMaintenanceError(state, unitId, 'remove');
}

/** A worker can restore any damaged work on land its empire now owns. */
export function repairImprovementError(state: GameState, unitId: number): string | null {
  return workerMaintenanceError(state, unitId, 'repair');
}

function workerMaintenanceError(state: GameState, unitId: number, action: 'remove' | 'repair'): string | null {
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.hp <= 0) return `Unit ${unit.id} is not alive`;

  const def = unitDef(unit.type);
  if (!buildsImprovements(unit)) return `A ${def.name} cannot ${action} improvements`;
  if (unit.movesLeft <= 0) return `This ${def.name.toLowerCase()} has no movement left`;

  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return `Unit ${unit.id} is not on the map`;
  const where = `(${tile.col}, ${tile.row})`;

  const owner = tileOwnerPlayerId(state, tile.col, tile.row);
  if (owner === null) return `${where} is not in your territory`;
  if (owner !== unit.ownerId) return `${where} belongs to player ${owner}`;
  if (action === 'repair') return repairGroundError(state, tile);
  if (tile.improvement === undefined) return `There is nothing to remove on ${where}`;
  return null;
}

/**
 * Takes the improvement off the tile. Validates nothing — the rules are
 * `removeImprovementError`'s job; this is the mechanism.
 *
 * Two mutations, and each is a rule:
 *
 *   · **the improvement goes, and nothing else does.** A pillage tears the road
 *     up with the farm because a raid takes what has been *built* on a hex and a
 *     road is built — but this is not a raid. The road is this empire's own, laid
 *     by its own caravans, and a worker sent to take a farm up has not been asked
 *     about the highway running through it. Roads are otherwise permanent (the
 *     user's ruling) and this verb does not become the second thing that removes
 *     one. `roadFree` stays with the road it is a fact about, for the same reason.
 *   · **the worker spends all its remaining movement**, which is
 *     `buildImprovementAt`'s rule read backwards and is the ruling's own words:
 *     it costs the worker's action for the turn like a build does. What it does
 *     **not** cost is a charge — the worker is never removed by this verb, which
 *     is why it returns nothing where its two siblings return whether the piece
 *     survived. Taking a farm up is a day's labour and it builds nothing, so
 *     charging a charge for it would price undoing a mistake at the same rate as
 *     making one.
 *
 * Nothing is paid out. No salvage, no timber, no refund: the empire spent a
 * charge on that farm and the charge is gone. The hex simply goes bare, which
 * the board draws the way it draws a pillaged one (the monotone suppression
 * rule, `instances.ts`).
 *
 * **This is not how you replace a farm with a mine.** An improvement already
 * *replaces* whatever stands on the hex — `improvementGroundError` refuses only
 * the improvement that is already there — so swapping one for another was always
 * one command, and on a resource hex the seam clause refuses the swap whether or
 * not the ground is bare first. What this verb is the only way to reach is
 * **bare ground**: an empire that farmed a hex it now wants back as it was had,
 * until this ruling, no way to ask for that short of inviting a raider.
 *
 * The refresh is `buildImprovementAt`'s, owed to the same panel: the ground stops
 * paying the instant the farm comes up, and the town quoting it is this player's
 * own (register entry 22, see `refreshCityDerived`).
 */
export function removeImprovementAt(state: GameState, unit: Unit, tile: Tile): void {
  const previous = { ...tile };
  // The age goes with the work — see `razeImprovement`. Ground cleared back to
  // bare is ground with no history to inherit.
  razeImprovement(tile);
  // `buildImprovementAt`'s announcement, the other way round: bare ground holds
  // no seam (batch M3, `slate.ts`).
  bumpEconomy(state);
  refreshTileDerived(state, tile);
  // A Qanat taken up dries the farms beside it (Scientific batch S5).
  if (previous.improvement) refreshWateredNeighbours(state, tile, previous.improvement);
  // A work taken up stops paying the hexes beside it (batch DT16).
  refreshRingDerived(state, tile, previous);
  unit.movesLeft = 0;
}

/** Called after the worker's ownership check. A second active work can fill a town's limit. */
export function repairGroundError(state: GameState, tile: Tile): string | null {
  const damaged = tile.damagedImprovement;
  if (damaged === undefined) return `There is nothing to repair on ${whereIs(tile)}`;
  // **A pillaged mission is gone** (the ruling of 2026-11-27): it is an
  // apostle's work, and the damage kept no record of the religion it pressed,
  // so a worker cannot raise it again. An apostle can raise a new one.
  if (isApostleWork(damaged.id)) {
    return `${ARow(improvementDef(damaged.id))} cannot be repaired; an apostle can raise a new one`;
  }
  return improvementDef(damaged.id).onePerTown ? townWorkLimitError(state, tile, damaged.id) : null;
}

function townWorkLimitError(state: GameState, tile: Tile, id: ImprovementId, townsWithWork?: ReadonlySet<number>): string | null {
  const def = improvementDef(id);
  const townId = tileOwnerCityId(state, tile.col, tile.row);
  if (townId === null) return null;
  const held = townsWithWork?.has(townId) ?? townHoldsWork(state, townId, tile, id);
  if (!held) return null;
  return `${cityById(state, townId)?.name ?? 'This town'} already has ${aRow(def)}`;
}

/** A repair restores the original work and spends the worker's remaining movement. */
export function repairImprovementAt(state: GameState, unit: Unit, tile: Tile): void {
  const damaged = tile.damagedImprovement!;
  const previous = { ...tile };
  raiseImprovement(tile, damaged.id, damaged.improvedOn ?? state.turn);
  bumpEconomy(state);
  refreshTileDerived(state, tile);
  refreshWateredNeighbours(state, tile, damaged.id);
  refreshRingDerived(state, tile, previous);
  unit.movesLeft = 0;
}

// --- clearing features ------------------------------------------------------

/**
 * The city whose territory holds this tile, or `null` for unclaimed ground.
 *
 * One lookup, shared by the gate, the mechanism and the worker sheet's preview,
 * so "+20⚙ → Uruk" on the button names the city the hammers actually land in.
 * Two implementations of "which city gets this" is exactly how a preview starts
 * lying.
 */
export function chopCity(state: GameState, tile: Tile): City | null {
  const cityId = tileOwnerCityId(state, tile.col, tile.row);
  if (cityId === null) return null;
  return cityById(state, cityId) ?? null;
}

/**
 * Would clearing this tile strip a resource of the ground it was placed on?
 *
 * The protection rule, and the one place it is written. Deer are placed in
 * forest, coffee in jungle, dyes in either — read off `validFeatures` in
 * `resources.json` rather than from a hand-kept list here, so the question is
 * literally "would the chop leave this resource somewhere it could never have
 * been generated". A resource that is happy on bare ground (`'none'` in its
 * list, which is most of the table) is never protected.
 */
function needsItsFeature(tile: Tile): boolean {
  if (tile.resource === undefined) return false;
  const valid = resourceDef(tile.resource).validFeatures;
  return valid !== undefined && !valid.includes('none');
}

/**
 * Why this ground cannot be cleared by this player, or `null` when it can.
 *
 * The *ground's* half, split out for `improvementErrorAt`'s reason: a lens, an
 * AI valuation or a "where are my chops?" overlay wants to ask it of a hex with
 * no worker on it, and a second implementation of the constraint would be a
 * second implementation that disagrees.
 *
 * The clauses, in the order a player thinks of them, with the technology **last**
 * for exactly the reason `improvementErrorAt` puts it last: the worker sheet's
 * Chop row is greyed with whatever this says, and "the only thing refusing this
 * is the tree" has to be a comparison the sheet can make
 * (`chopErrorAt(…) === chopTechError(…)`) rather than a fact it has to re-derive.
 *
 * **The resource-protection rule (decided 2026-08-23).** A chop is refused while
 * the tile carries a resource whose placement required the feature *and* that
 * resource is **revealed** to this player *and* the tile is **unimproved** — the
 * camp is worth more than the timber, and the game says so instead of letting a
 * player quietly delete their own deer. Both qualifiers are doing work. Revealed,
 * because a refusal that mentioned a resource the player has not researched the
 * word for would leak the map through an error message. Unimproved, because once
 * the camp stands the deer are *secured* — `openedResource` asks for the
 * improvement, never for the feature — so the timber is a legitimate second
 * harvest rather than a loss. An unrevealed seam is choppable and is simply gone,
 * which is the honest reading of "you did not know it was there".
 */
export function chopErrorAt(
  state: GameState,
  ownerId: number,
  tile: Tile,
): string | null {
  const where = `(${tile.col}, ${tile.row})`;

  const city = chopCity(state, tile);
  if (city === null) return `${where} is not in your territory`;
  if (city.ownerId !== ownerId) return `${where} belongs to player ${city.ownerId}`;

  // A town's tile keeps whatever feature it was founded in — nothing clears it,
  // and the board has already suppressed the trees under the houses. Chopping
  // there would be hammers for a picture that does not change, so it is refused
  // where every other "a town stands here" is refused.
  for (const standing of state.cities) {
    if (standing.col === tile.col && standing.row === tile.row) {
      return `${standing.name} stands on ${where}`;
    }
  }

  const def = chopDef(tile.feature);
  if (def === null) {
    return tile.feature === 'none'
      ? `There is nothing to clear on ${where}`
      : `${featureDef(tile.feature).name} cannot be cleared`;
  }

  if (needsItsFeature(tile) && tile.improvement === undefined) {
    const resource = tile.resource!;
    const player = playerById(state, ownerId);
    if (player && resourceIsVisibleTo(resource, player.techsResearched)) {
      const needed = improvementForResource(resource);
      const first = needed === null ? 'work it' : `build a ${improvementDef(needed).name.toLowerCase()}`;
      return (
        `The ${resourceDef(resource).name.toLowerCase()} here needs the ` +
        `${featureDef(tile.feature).name.toLowerCase()} — ${first} before you clear it`
      );
    }
  }

  return chopTechError(state, ownerId, tile.feature);
}

/**
 * Why the *tree* refuses to clear this feature, or `null` when it does not.
 *
 * `improvementTechError`'s sibling, and split out for the same two callers: the
 * last clause of `chopErrorAt`, and the worker sheet, which greys its Chop row
 * with the technology named rather than hiding it. A feature nothing can clear
 * answers with the ground's sentence, because "jungle needs a technology" would
 * be a promise the table does not make.
 */
export function chopTechError(
  state: GameState,
  ownerId: number,
  feature: Tile['feature'],
): string | null {
  const def = chopDef(feature);
  if (def === null) {
    return feature === 'none'
      ? 'There is nothing to clear here'
      : `${featureDef(feature).name} cannot be cleared`;
  }
  if (hasTech(state, ownerId, def.tech)) return null;
  return `Clearing ${featureDef(feature).name.toLowerCase()} needs ${techDef(def.tech).name}`;
}

/**
 * Why this unit cannot clear the feature it is standing in, or `null`.
 *
 * **The** gate: the `chopFeature` command refuses with this sentence and the
 * unit sheet enables its Chop row with it, so an offered button is a command the
 * reducer takes. The unit's own questions here and the ground's delegated, in
 * that order and for `improvementError`'s reason — a warrior standing in a
 * magnificent forest should be told it is a warrior.
 *
 * The action gating is `improvementError`'s, clause for clause: alive, a
 * builder, charges enough for the cost, and movement left to act. Chopping is
 * the same kind of work as building and it is deliberately not cheaper.
 */
export function chopError(state: GameState, unitId: number): string | null {
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.hp <= 0) return `Unit ${unit.id} is not alive`;

  const def = unitDef(unit.type);
  if (!buildsImprovements(unit)) return `A ${def.name} cannot clear features`;

  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return `Unit ${unit.id} is not on the map`;

  // The charge cost is the *feature's*, so it has to be read before it can be
  // checked — and a hex with nothing to clear is answered by the ground rather
  // than by "no charges left", which would be a sentence about the wrong thing.
  const chop = chopDef(tile.feature);
  if (chop !== null) {
    if (chargesLeft(unit) < chop.chargeCost) {
      return `This ${def.name.toLowerCase()} has no charges left`;
    }
    if (unit.movesLeft <= 0) return `This ${unitDef(unit.type).name.toLowerCase()} has no movement left`;
  }
  return chopErrorAt(state, unit.ownerId, tile);
}

/**
 * What clearing this feature banks *for this empire, right now*, before any
 * card rider — `explainUnitCost`'s bargain (hard rule 5, one scale over)
 * applied to a windfall's own base instead of to a standing yield.
 *
 * **A cleared forest pays more the more technologies the chopping empire
 * holds** (the user's ruling, 2026-08-28): `rules.improvements.chopPerTech`
 * per technology in `techsResearched`, the same count `highestAge` and
 * `explainUnitCost`'s age band both read off that array — the opening kit
 * included, so a fresh empire's very first chop already scales by its
 * starting tech. It grows on the *base*, never as a rider: a rider is a card
 * one empire chose to hold, and every empire standing on the same turn prices
 * the same wood the same way, exactly as `unitCostFactor`'s age band is a fact
 * about the tree and not about a hand of cards. That is also why it is
 * composed here, once, and handed to `windfallPayout` as `base` rather than
 * folded into that function: `windfallPayout`'s `lines` are the register of
 * what the *cards* did to a payout, and the ground's own price has never been
 * one of them (see its docblock).
 *
 * Deliberately slower than a unit's own age ladder
 * (`RULES.production.unitCostAgeMultiplier`) so a chop is never the *better*
 * buy purely for having waited — early clearing stays the efficient one, the
 * whole point of the ruling.
 *
 * `label` is the one sentence the preview, the basket and the announcement all
 * quote — "Forest 20 · +30% for 6 technologies" — so a scaled chop reads the
 * same figure everywhere it is printed. No `+0%` clause when nothing scaled,
 * which is `explainUnitCost`'s reading of "does this line change anything"
 * applied to a label instead of to a `UnitCostLine`.
 */
export function chopBaseFor(
  state: GameState,
  playerId: number,
  feature: FeatureId,
): { production: number; label: string } {
  const raw = chopYield(feature).production;
  const techs = playerById(state, playerId)?.techsResearched.length ?? 0;
  const factor = 1 + techs * RULES.improvements.chopPerTech;
  const production = Math.floor(raw * factor);
  const noun = feature === 'jungle' ? 'Jungle' : 'Forest';
  if (production === raw) return { production, label: `${noun} ${raw}` };
  const percent = Math.round(techs * RULES.improvements.chopPerTech * 100);
  const techWord = techs === 1 ? 'technology' : 'technologies';
  // "for 6 technologies" read as a duration in play (the user heard "for 6
  // turns"); "grown by" says what the aging actually is.
  return { production, label: `${noun} ${raw} · grown +${percent}% by your ${techs} ${techWord}` };
}

/**
 * Takes the feature off the tile and banks the timber. Validates nothing — the
 * rules are `chopError`'s job; this is the mechanism.
 *
 * Four mutations, and each is the same rule `buildImprovementAt` writes:
 *
 *   · the feature goes, **instantly**, making `Tile.feature` the second field on
 *     a tile that changes during play. Yield, movement cost and defence all
 *     follow through the evaluators that already read the feature, so nothing
 *     here knows they exist — but the *stored* derived state does have to be
 *     told, so the owning city goes through `refreshTileDerived` like every
 *     other mid-turn yield mutation. A felled forest is a tile worth a different
 *     amount to a citizen standing on it, whether or not the timber it paid
 *     happens to finish something (`settleProductionWindfall`, which refreshes
 *     for its own reason and only when an item completes).
 *   · the owning city banks the production, once, into `hammerBasket` — the same
 *     pool `collectYields` pays into, so a chop simply arrives as a very good
 *     turn's work rather than as a second kind of production.
 *   · the worker spends the chop's `chargeCost` and is *removed* at zero, through
 *     `removeUnit` like every other disappearance.
 *   · the worker spends **all** its remaining movement. Felling a wood is the
 *     turn's work, exactly as laying a farm is.
 *
 * Returns whether the worker survived, which is what the interface needs in
 * order to decide whether it still has something selected.
 */
export function chopFeatureAt(state: GameState, unit: Unit, tile: Tile): boolean {
  // **The printed number, riders included** (Entry XVIII.5 and `windfallPayout`).
  // The Woodwrights makes a scaled 26⚙ chop a 52⚙ chop — it does not multiply a
  // bare 20⚙ settlement afterwards — so the figure banked here is already the
  // whole of what this empire's law says a felled wood is worth: the tech-scaled
  // base (`chopBaseFor`) composed with every rider, and nothing downstream ever
  // sees either the raw yield or the unscaled base again.
  const payout = windfallPayout(
    state,
    unit.ownerId,
    'chop',
    chopBaseFor(state, unit.ownerId, tile.feature).production,
  );
  // The Burning Way. A `freeChop` empire spends no charge at all, so a worker
  // clearing a forest is not one job closer to being used up.
  const cost = cardActionRule(state, unit.ownerId, 'freeChop')
    ? 0
    : (chopDef(tile.feature)?.chargeCost ?? 1);
  const city = chopCity(state, tile);
  if (city) city.hammerBasket += payout.amount;
  const player = playerById(state, unit.ownerId);
  if (player) {
    payWindfallGrants(state, player, payout, { col: tile.col, row: tile.row });
    // The Woodwrights' ten culture may have filled the meter. A one-time grant
    // settles its bucket the instant it lands, and culture's settlement is a
    // draft.
    settleCultureWindfall(state, player);
  }

  const previous = { ...tile };
  tile.feature = 'none';
  // Removing the trees also removes a charter work that needs the canopy.
  const work = tile.improvement ?? tile.damagedImprovement?.id;
  if (work && isCardOpenedWork(work)) {
    const features = improvementDef(work).validFeatures;
    if (features && !features.includes('none')) razeImprovement(tile);
  }
  bumpEconomy(state);
  refreshTileDerived(state, tile);
  refreshRingDerived(state, tile, previous);
  unit.movesLeft = 0;
  const left = chargesLeft(unit) - cost;
  if (left <= 0) {
    removeUnit(state, unit.id);
    return false;
  }
  unit.chargesLeft = left;
  return true;
}

// --- surveying --------------------------------------------------------------

/**
 * Why this unit cannot survey the hill it is standing on, or `null` when it can.
 *
 * **The** gate: the `prospect` command refuses with this sentence and the unit
 * sheet enables its Survey row with it, so an offered button is a command the
 * reducer takes — `chopError`'s bargain for a third verb.
 *
 * The clauses, and each is a rule rather than a guard:
 *
 *   · **alive, and the right kind of piece.** A worker or an **explorer**: the
 *     one reads ground for a living and the other is the empire's eyes, and
 *     both are asked of the data (`buildsImprovements`, `isExplorer`) rather
 *     than of a type name, exactly as every other verb in this file asks.
 *   · **movement left.** The act *is* the turn (see `prospectAt`), so a piece
 *     that has already spent its purse has already spent its turn.
 *   · **a hill.** The layer is under the hills and nowhere else.
 *   · **not asked before.** `Tile.surveyed` is permanent and public; asking a
 *     hill twice is spending a turn on an answer already written on the map.
 *   · **not under a town.** Where every other verb in this file refuses one, and
 *     for the same reason: a city tile has a town on it instead of ground.
 *   · **the technology.** Last, after every question about the ground, which is
 *     `improvementErrorAt`'s order and is what makes the sheet readable: "the
 *     only thing refusing this is the tree" is exactly
 *     `prospectError(…) === prospectTechError(…)`.
 *
 * There is deliberately **no territory clause** and **no resource clause**.
 * Surveying is what an explorer does in the wilds, so it does not ask whose
 * ground this is; and a hill that already carries a seam is surveyable and
 * simply comes up barren, because a refusal there would be the map leaking
 * through a button — the seam a player has not researched the word for is
 * exactly the one a refusal would announce.
 */
export function prospectError(state: GameState, unitId: number): string | null {
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.hp <= 0) return `Unit ${unit.id} is not alive`;

  const def = unitDef(unit.type);
  if (!buildsImprovements(unit) && !isExplorer(def)) return `A ${def.name} cannot survey ground`;
  if (unit.movesLeft <= 0) return `This ${unitDef(unit.type).name.toLowerCase()} has no movement left`;

  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return `Unit ${unit.id} is not on the map`;
  const where = `(${tile.col}, ${tile.row})`;
  if (!tile.hills) return `${where} is not a hill`;
  if (tile.surveyed) return `${where} has already been surveyed`;
  for (const city of state.cities) {
    if (city.col === tile.col && city.row === tile.row) {
      return `${city.name} stands on ${where}`;
    }
  }

  return prospectTechError(state, unit.ownerId);
}

/**
 * Why the *tree* refuses this empire the survey, or `null`.
 *
 * `chopTechError`'s sibling and split out for its two callers: the last clause
 * of `prospectError`, and the worker sheet, which greys its Survey row with the
 * technology named rather than hiding it. The gate is `data/improvements.json`'s
 * `prospect.tech`, so nothing here spells a tech id.
 */
export function prospectTechError(state: GameState, ownerId: number): string | null {
  const { tech } = prospectDef();
  if (hasTech(state, ownerId, tech)) return null;
  return `Surveying a hill needs ${techDef(tech).name}`;
}

/**
 * Does this empire know that **something sleeps** under this hill?
 *
 * The whole of the Geomancy reveal (ruled 2026-09-03), and it is one derived
 * reading in one place rather than a field, a flag or a per-seat map: an empire
 * that holds the survey's own technology is shown *where* the seams are and
 * never *which*, so the turn a worker spends still buys the only thing it ever
 * bought — the name of the thing under the hill.
 *
 * The clauses, cheapest and rarest first, because this is asked once per tile
 * per fingerprint on the render side:
 *
 *   · **a seam is actually there** (`Tile.vein`). Rare — a few dozen hexes on a
 *     board — so it is asked first and every other clause is paid for only by
 *     the hills that carry one.
 *   · **nobody has asked yet** (`Tile.surveyed`). A surveyed hill has its answer
 *     written on the map for everybody; the mark is for the question, not the
 *     answer, and `prospectAt` deletes the vein on a strike anyway.
 *   · **it is a hill.** Implied by the placement rule (`veinGroundAt`) and asked
 *     anyway, because `prospectError` refuses on exactly this and a marker that
 *     could appear where the verb refuses would be a promise the sheet breaks.
 *   · **the empire holds the technology.** Asked of `prospectDef().tech` like
 *     every other gate in this file, so nothing here spells a tech id.
 *
 * What it deliberately does **not** ask is the fog: that is the drawing layer's
 * question and it has a rule for it already (a survey note follows the
 * *improvement* rule — drawn on any hex the seat has ever charted — see
 * `sites3d.ts`), exactly as `seatSeesKind` leaves the fog to the layer that
 * knows what a fog level is.
 *
 * The kind is not returned and must not be: this answers "is there a question
 * here", and the answer to the question is the resource itself, which surfaces
 * through the ordinary reveal flow the moment a survey turns it over.
 */
export function seatSeesSleepingVein(state: GameState, playerId: number, tile: Tile): boolean {
  if (tile.vein === undefined) return false;
  if (tile.surveyed === true) return false;
  if (!tile.hills) return false;
  return hasTech(state, playerId, prospectDef().tech);
}

/**
 * Why surveying this hill would tell this empire nothing it does not already
 * know, or `null`.
 *
 * **Not a rule** — `prospectError` is unchanged and the reducer still takes the
 * command, which is deliberate (ruled 2026-09-03): a survey of an unmarked hill
 * is legal, it simply confirms what the chart already says. This is the
 * *interface's* sentence, and it exists because once an empire holds Geomancy
 * the board is telling it where every seam is: a Survey row still offered on
 * the ninety hills in between would be an invitation to spend a turn on an
 * answer already printed on the hex.
 *
 * So it fires only for an empire that can see the marks. Before Geomancy the
 * row is greyed by the tree (`prospectTechError`) and the hills all look alike,
 * which is the game the survey used to be and is still the game a replayed old
 * log plays.
 */
export function barrenHillError(state: GameState, playerId: number, tile: Tile): string | null {
  if (!hasTech(state, playerId, prospectDef().tech)) return null;
  if (tile.surveyed === true) return null;
  if (!tile.hills) return null;
  if (seatSeesSleepingVein(state, playerId, tile)) return null;
  return 'Nothing sleeps under this hill';
}

/** What asking a hill turned out to be worth. */
export interface ProspectReport {
  /** The seam that came up, or `null` — the hill was barren. */
  struck: ResourceId | null;
  /** The assay, riders folded in. Zero when there was nowhere to bank it. */
  gold: number;
  /** The city that received the assay, or `null` when none did. */
  cityName: string | null;
  /** Why the assay was forfeited, or `null`. */
  warning: string | null;
  /**
   * Every rider that touched the occasion, verbatim from
   * `WindfallPayout.lines` — Entry XVIII.5's record of what changed a printed
   * number. Empty when no card touched it.
   */
  lines: WindfallPayout['lines'];
}

/**
 * Asks the hill. Validates nothing — the rules are `prospectError`'s job; this
 * is the mechanism.
 *
 * **Deterministic, and resolved off the map rather than off the dice.** The
 * answer was seeded at generation (`placeVeins`, `veins.ts`) and this only turns
 * it over, which is what makes a survey replay: `state.rng` is not touched, so a
 * log that surveys twenty hills produces the same twenty answers in the same
 * order however the rest of the turn went.
 *
 * Three mutations, and the first two are one move:
 *
 *   · **the seam surfaces.** `tile.vein` becomes `tile.resource` and the vein
 *     key is deleted. A *move*, never a write beside a write, because a vein is
 *     only ever seeded under a hill that carries no surface resource — so there
 *     is nothing to overwrite and no rule needed for what would happen if there
 *     were.
 *   · **the hill is marked asked.** `tile.surveyed`, on a strike and on a barren
 *     hill alike, which is the whole design: the map fills in with certainty
 *     either way, and "surveyed" means *asked* rather than *paid*.
 *   · **the surveyor's turn is spent.** All of it, exactly as felling a wood
 *     spends it, and **no charge**: the cost of a survey is the turn, so a
 *     worker is not one job closer to being used up for having read a hillside.
 *
 * **A strike is public.** Everybody's board shows ore on that hill from then on,
 * because it is an ordinary `Tile.resource` from then on — the reveal machinery,
 * the lens, the hover card and the yield all read it through the rules they
 * already had, and no seat needs to be told. The per-seat alternative (each
 * empire surveying the same hill for itself) would have meant a resource that is
 * on the tile for one player and not for another, which is a second kind of
 * resource and a second implementation of every rule that reads one. It is
 * deliberately not built.
 *
 * The **assay** is an Entry XVIII windfall like the camp bounty it is shaped
 * after: `windfallPayout` composes the printed figure with every rider *before*
 * anything is banked, and it lands in the treasury with the empire's nearest
 * owned city named for the ledger line. An empire with no cities at all collects
 * nothing and is told so, which is `settleCampBounty`'s honest reading of the
 * same situation.
 */
export function prospectAt(state: GameState, unit: Unit, tile: Tile): ProspectReport {
  const report: ProspectReport = {
    struck: null,
    gold: 0,
    cityName: null,
    warning: null,
    lines: [],
  };

  // The seam first, then the mark, then the turn. Order is not load-bearing
  // here — nothing below reads what is above — but it is the order the sentence
  // is read in, and the mark going on last would be a hill that was struck
  // without ever having been asked.
  if (tile.vein !== undefined && tile.resource === undefined) {
    report.struck = tile.vein;
    tile.resource = tile.vein;
    // Who found it (Expansionist batch E3, The Prospectors): written once,
    // here, on the strike and never on a barren survey. See `Tile.surfacedBy`.
    tile.surfacedBy = unit.ownerId;
  }
  delete tile.vein;
  tile.surveyed = true;
  unit.movesLeft = 0;

  const player = playerById(state, unit.ownerId);
  if (player) {
    const payout = windfallPayout(state, unit.ownerId, 'prospect', IMPROVEMENTS.assayGold);
    report.lines = payout.lines;
    const city = nearestOwnedCity(state, unit.ownerId, { col: tile.col, row: tile.row });
    if (city) {
      report.gold = payout.amount;
      report.cityName = city.name;
      player.gold += wagerIncome(state, player.id, 'faithGold', report.gold);
    // The banks are a line of the meters too — see `collectYields` (batch M3).
    bumpEconomy(state);
    } else {
      // Nowhere to carry the samples. Said out loud rather than banked into
      // nothing — `settleCampBounty`'s ruling, and for its reason.
      report.warning = 'no city to receive the assay';
    }
    const touched = payWindfallGrants(state, player, payout, { col: tile.col, row: tile.row });
    // **The strike is an occasion of its own** (the Geomancy pass, 2026-09-05).
    // The survey above pays for the *asking* — barren or not, which is the
    // layer's whole thesis — and this pays for the answer, so a card written on
    // one is silent on the other. Composed after the seam has surfaced, so a
    // rider that reads the board reads ore; `base` is nothing, because a strike
    // has no figure of its own until a card names one.
    if (report.struck !== null) {
      const strike = windfallPayout(state, unit.ownerId, 'veinFound');
      report.lines = [...report.lines, ...strike.lines];
      for (const grown of payWindfallGrants(state, player, strike, {
        col: tile.col,
        row: tile.row,
      })) {
        if (!touched.includes(grown)) touched.push(grown);
      }
    }
    // The three settlements every windfall that pays into a bucket owes — the
    // register in CLAUDE.md, entries 3 and 9: a hammer, a beaker or a point of
    // culture banked here is banked *now*, and a draft it fills opens on the
    // spot rather than at the end of the turn.
    for (const grown of touched) settleProductionWindfall(state, grown);
    settleCultureWindfall(state, player);
    settleResearchWindfall(state, player);
  }

  // A struck hill is a hill worth a different amount to a citizen standing on
  // it *now*, whether or not anybody ends the turn — register entry 17 (see
  // `refreshCityDerived`). A barren one changed nothing and is refreshed anyway,
  // because the ground it stands on is the same ground either way and a
  // conditional refresh is a second rule about when a tile counts.
  refreshTileDerived(state, tile);
  return report;
}

// --- pillaging --------------------------------------------------------------

/* A tended improvement survives a raid, even if the road below it is destroyed. */
export function pillageableImprovement(tile: Tile): ImprovementId | undefined {
  const id = tile.improvement;
  return id !== undefined && !isTendedWork(id) ? id : undefined;
}

/**
 * Why this unit cannot pillage where it stands, or `null` when it can.
 *
 * A raid is a military verb: civilians do not tear out irrigation, and the
 * question is asked of `UnitDef.category` rather than of combat strength,
 * because "does this thing fight" and "is this thing an army" are different
 * questions and stacking already answers the second one.
 *
 * "Somebody else's" is read as *not yours* rather than as "a named rival's", so
 * an improvement standing on nobody's ground — which cannot arise in play, since
 * cities are never destroyed and territory follows a capture — is still fair
 * game rather than a case with no rule.
 */
export function pillageError(state: GameState, unitId: number): string | null {
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.hp <= 0) return `Unit ${unit.id} is not alive`;

  const def = unitDef(unit.type);
  if (def.category !== 'military') return `A ${def.name} cannot pillage`;
  if (unit.movesLeft <= 0) return `This ${unitDef(unit.type).name.toLowerCase()} has no movement left`;

  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return `Unit ${unit.id} is not on the map`;
  // **Two things are pillageable, and a road is the second** (the trade pass).
  // A hex carrying a road and no improvement is a legal target: tearing up a
  // highway is the only thing anybody can do about somebody else's roads, and
  // roads are otherwise permanent (the user's ruling).
  // A tended work cannot be pillaged (`ImprovementDef.tended`), so a tended
  // hex with no road under it offers nothing to burn.
  if (pillageableImprovement(tile) === undefined && tile.road === undefined) {
    return `There is nothing to pillage on (${tile.col}, ${tile.row})`;
  }

  const owner = tileOwnerPlayerId(state, tile.col, tile.row);
  if (owner === unit.ownerId) {
    return `(${tile.col}, ${tile.row}) is your own ground`;
  }
  /**
   * **Burning another empire's works is an act of war** (the war ruling,
   * section 5). The combat clause's twin, said in the same words for the same
   * reason: a raid is violence and the only thing that makes violence legal is
   * a declaration.
   *
   * Asked of the *ground's owner* rather than of anybody standing on it,
   * because that is who the farm belongs to — and only when the hex is owned at
   * all: nobody's ground is nobody's business, so a road across the wilderness
   * and a camp's own works stay pillageable by anyone, exactly as they were.
   * `atWar` answers *true* for the wild on both sides, so the raiders' own
   * burning pass is untouched.
   */
  if (owner !== null && !atWar(state, unit.ownerId, owner)) {
    // The seat's people, never its palette colour (2026-11-18).
    const them = seatPeople(state, owner);
    return `You are not at war with the ${them}`;
  }
  return null;
}

/**
 * What one raid took and what it paid, for the line somebody announces it in.
 *
 * `CampBounty`'s shape one verb over (`camps.ts`), and built the same way for
 * the same reason: by the time the call returns the farm is *gone*, the coins
 * are indistinguishable from every other coin in the treasury and the raider's
 * bar has simply moved, so no diff of two boards can say what happened here.
 * It **reports rather than announces** — `arriveOnTile`'s discipline — because
 * the same raid happens inside a command, inside the wild's own sweep and inside
 * a replay, and only one of those has a notice bar.
 */
export interface PillageReport {
  /** The seat that struck the works. */
  ownerId: number;
  /** The empire whose ground it was, or `null` for nobody's. */
  fromOwnerId: number | null;
  col: number;
  row: number;
  /** The improvement torn out, or `undefined` when only a road was. */
  improvement?: ImprovementId;
  /** True when a road went with it. */
  road: boolean;
  /**
   * The **salvage** banked — the raid's own figure with its percentage riders
   * folded in. Zero when it was forfeited.
   *
   * `CampBounty.gold`'s reading exactly: a rider's own gold *grant* (The Iron
   * Price's fifteen) is paid beside this by `payWindfallGrants` and is not in
   * this number, because a grant is a voice the occasion never paid and lands in
   * the same bank whatever occasion opened it.
   */
  gold: number;
  /** Hit points actually restored — capped, so this is what the bar moved by. */
  heal: number;
  /** Why the salvage was forfeited, or `null`. */
  warning: string | null;
  /**
   * The towns The Chevauchée's strike reached from this hex and the hexes the
   * raid spread to, and what each took (Dominion batch D3). Absent when nothing
   * was struck.
   */
  strikes?: TownStrike[];
  /** The towns The Harrying threw into unrest (Dominion batch D3). Absent when none. */
  unrest?: number[];
  /**
   * The enemy works beside the hex that The Horde burnt too, each a full
   * pillage with its own salvage (Dominion batch D3). Absent when none.
   */
  spread?: { col: number; row: number; improvement: ImprovementId; gold: number }[];
}

/**
 * Damages the work, removes the road and pays the raider.
 *
 * One movement point, not the whole allowance, and that is the Civ reading: a
 * column burns a farm as it rides past. It is also what makes pillaging a
 * *tempo* move rather than a turn spent — the difference between harassment and
 * a siege. **Tyranny takes even that point back** (`freePillage`, the user's
 * Governments marks of 2026-09-08): the law is read at the one seam that spends
 * it, so an empire whose raids are free needs no second verb and no branch
 * anywhere else.
 *
 * While damaged, the work has no effect. A worker can repair it without
 * spending a charge. A caravan can lay a new road on the tile.
 *
 * The refresh is `buildImprovementAt`'s, read from the other end and owed to the
 * other player: the raid takes the farm's food away *now*, and the panel it has
 * to stop lying to is the **victim's**. Asking the ground who to tell
 * (`refreshTileDerived`) is what gets that right without a rule of its own.
 *
 * **A raid heals, and it heals everybody** (2026-08-28, the user's ruling).
 * `improvements.pillageHeal` is the base and it is handed to `windfallPayout`
 * beside the gold, so Scorched Earth's own heal is *added to the printed figure*
 * rather than being the only way to get one. One number, composed once, capped
 * once — Entry XVIII.5's discipline applied to the thing that is not a yield.
 *
 * **The wild burns and takes nothing but the bandage.** A barbarian pillager
 * keeps the heal — that is the whole of why the wild bothers — and the salvage
 * is forfeited with the reason said out loud, which is `settleCampBounty`'s
 * precedent read from the other side: the wild has no treasury anything spends
 * from, so banking coins into it would be inventing a bookkeeping nobody reads.
 * The grants and the culture settlement go with it, for the reason there is
 * nothing to pay them from: the wild holds no cards, so both are empty anyway
 * and skipping them keeps this verb from calling into Statecraft on behalf of a
 * seat that has none.
 *
 * **Dominion batch D3 added four things a pillage can do, and the wild does
 * none of them.** An empire's pillage also raises its record
 * (`Player.hexesPillaged`) and its tally, and its riders can heal the raider
 * fully (The Yam), strike the enemy towns nearby (The Chevauchée), throw an
 * ungarrisoned enemy town beside the hex into unrest (The Harrying) and burn
 * the enemy works beside the hex (The Horde). All of it is paid in
 * `payPillage` and the spread below, and both are reached only when the
 * raider is not the wild's, so a barbarian raid moves no empire's record or
 * tally whatever cards are in play.
 */
export function pillageAt(state: GameState, unit: Unit, tile: Tile): PillageReport {
  const report: PillageReport = {
    ownerId: unit.ownerId,
    fromOwnerId: tileOwnerPlayerId(state, tile.col, tile.row),
    col: tile.col,
    row: tile.row,
    road: tile.road !== undefined,
    // Present and empty unless a work is razed below, so a bare road's report
    // says plainly that no improvement went with it.
    improvement: undefined,
    gold: 0,
    heal: 0,
    warning: null,
  };
  const previous = { ...tile };
  // Tended works survive a raid on the road beneath them.
  const improvement = pillageableImprovement(tile);
  if (improvement !== undefined) {
    report.improvement = improvement;
    damageImprovement(tile, state.turn);
  }
  delete tile.road;
  // The free-road mark goes with the road it is a fact *about*. Left behind it
  // would be a maintenance exemption sitting on bare ground, waiting for the
  // next caravan to inherit a highway nobody pays for — and `layRoad` never
  // clears it, because `layRoad` never touches a hex that already has a road.
  delete tile.roadFree;
  // A burnt plantation is a luxury the empire no longer holds — the same write
  // `buildImprovementAt` announces, made by a raider (batch M3, `slate.ts`).
  bumpEconomy(state);
  refreshTileDerived(state, tile);
  // A burnt Qanat dries the farms beside it (Scientific batch S5).
  if (report.improvement !== undefined) refreshWateredNeighbours(state, tile, report.improvement);
  // A burnt work stops paying the hexes beside it (batch DT16).
  refreshRingDerived(state, tile, previous);
  // Tyranny's `freePillage`, and the one place the raid's single point is
  // spent — so a law that says pillaging costs no movement is one clause read
  // here rather than a second pillage verb. The gate is untouched: a column
  // with nothing left still cannot burn a farm (`pillageError`), because what
  // the law withholds is the point, not the price of admission.
  //
  // The **raider's own row** travels with the question since Riders of the
  // Steppe (`CardRuleEffect.class`): Tyranny names no silhouette and excuses
  // everybody exactly as it did, and the horse Order excuses the horse alone.
  if (!cardBehaviorRule(state, unit.ownerId, 'freePillage', unit.type)) {
    unit.movesLeft = Math.max(0, unit.movesLeft - 1);
  }
  const player = playerById(state, unit.ownerId);
  if (!player) return report;
  // Tyranny, Scorched Earth, The Burning Way, The Iron Price — four rows on one
  // occasion, and they compose without knowing about each other because they are
  // all riders on `windfallPayout`. The salvage and the bandage are both bases:
  // the gold grants add to the first as ordinary lines, a rider's `heal` adds to
  // the second, and neither is a multiplication after the fact.
  //
  // **The raider travels with the occasion** since Dominion batch D3, so a
  // rider may name the pieces it pays for (`CardWindfallRiderEffect.class`):
  // The Yam's full heal is for mounted raiders. Before D3 no raider was named,
  // and a rider that asks for a class and is handed no actor does not ride, so
  // this is also what makes the Mandekalu's own salvage rider
  // (`data/units.json`) pay for the first time.
  // The raider and its own strength (Dominion batch D8, The Plunder Economy's
  // "production equal to 50% of your unit's strength").
  const facts = { actor: unit.type, strength: pieceStrength(unit) };
  const payout = windfallPayout(
    state,
    player.id,
    'pillage',
    IMPROVEMENTS.pillageGold,
    IMPROVEMENTS.pillageHeal,
    facts,
  );
  const wild = player.barbarian === true;
  if (wild) {
    report.warning = 'the wild has no treasury to carry the salvage to';
  } else {
    // The towns the riders' food and hammers landed in, settled once below.
    const touched: City[] = [];
    report.gold = payPillage(state, player, unit, tile, payout, report, touched);
    // **The Horde** (Dominion batch D3, the triage's reading 5): every enemy
    // work beside the hex is pillaged too, each a full pillage with its
    // salvage, its riders, its tally and its record, while the raider's
    // movement (above) and its heal (below) are spent once. The hexes it
    // spreads to do not spread again. Neighbours in the map's own order, so a
    // replay burns them in the same order.
    if (payout.pillageBeside === true) {
      for (const near of tileNeighbors(state.map, tile)) {
        if (near.improvement === undefined || isTendedWork(near.improvement)) continue;
        const owner = tileOwnerPlayerId(state, near.col, near.row);
        if (owner === null || owner === unit.ownerId) continue;
        if (!atWar(state, unit.ownerId, owner)) continue;
        const previousNear = { ...near };
        const burnt = near.improvement;
        damageImprovement(near, state.turn);
        delete near.road;
        delete near.roadFree;
        bumpEconomy(state);
        // The victim's town is refreshed for every hex burnt, as for the raid's
        // own hex (`refreshCityDerived`'s register, entry 5).
        refreshTileDerived(state, near);
        refreshWateredNeighbours(state, near, burnt);
        refreshRingDerived(state, near, previousNear);
        const more = windfallPayout(state, player.id, 'pillage', IMPROVEMENTS.pillageGold, 0, facts);
        const gold = payPillage(state, player, unit, near, more, report, touched);
        (report.spread ??= []).push({ col: near.col, row: near.row, improvement: burnt, gold });
      }
    }
    // **Food and hammers settle the instant they land** (the register in
    // CLAUDE.md): The Plunder Trains' grain and hammers in the capital, Spoils
    // of War's hammers in the nearest town. Food through `settleGrowthWindfall`,
    // which settles the hammers too when the town grows; otherwise the hammers
    // alone. Before Dominion batch D3 the pillage settled neither, so Spoils of
    // War's hammers waited for the end of the turn.
    for (const town of touched) {
      if (!settleGrowthWindfall(state, town)) settleProductionWindfall(state, town);
    }
    settleCultureWindfall(state, player);
    // **And the beakers settle too** (The Saddle, the user's tree pass of
    // 2026-09-10: *"pillaging tiles yield science and culture"*). A grant that
    // fills the research bar has to finish the node the instant it lands, for
    // the reason the culture settlement beside it exists: a pool left over its
    // threshold is a completion the next phase would pay, and a raid that
    // finished a technology has finished it now. The one research-completion
    // routine, never a second one.
    settleResearchWindfall(state, player);
  }
  // The Scourge of God (Dominion batch D8): the timed effects the riders hang
  // on the raider, for the raid's own hex.
  if (!wild) hangOnRaider(state, unit, payout.actorTimed ?? []);
  if (!wild && payout.healFull === true) {
    // The Yam (Dominion batch D3): the raider is made whole, and the heal is
    // reported the same way as the bandage below, as what the bar moved by.
    const before = unit.hp;
    unit.hp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
    report.heal = unit.hp - before;
  } else if (payout.heal > 0) {
    // Capped at the type's maximum, like every other heal in the game: a raid
    // patches a column up, it does not make it new. Reported as what the bar
    // actually moved by rather than as what was offered, so a full-strength
    // raider's line does not promise twenty-five points it never took.
    const before = unit.hp;
    unit.hp = Math.min(unitMaxHp(unit, unitHealthBonus(state, unit.ownerId)), unit.hp + payout.heal);
    report.heal = unit.hp - before;
  }
  return report;
}

/**
 * **The Longships' raid** (Dominion batch D14, the `shoreRaid` rule, the
 * triage's reading 35). It runs at the end of a turn, in the `drill` phase,
 * after the harvest.
 *
 * Empires are taken in `realPlayers` order, and each empire's units in
 * `state.units` order, listed before anything is burnt. `cardShoreRaids` says
 * how many hexes each unit raids: none for a land unit or without the card,
 * one for a ship, and two under Double Time. Each raid takes the first hex
 * beside the ship, in the map's neighbour order, that:
 *
 *   · is land, not water;
 *   · carries an improvement that is not a tended work;
 *   · is owned by an empire at war with the ship's owner.
 *
 * Each raid is a full pillage through `pillageAt` with that hex: salvage,
 * riders, tally and record, and The Horde's spread when the law holds it. The
 * ship spends a movement point as any raider does. That costs nothing at the
 * end of a turn, because `resetMovement` refills the allowance later in the
 * same resolution.
 *
 * Returns the reports in the order the raids happened. The turn adds them to
 * `TurnReport.pillages`, so the victim hears of each raid as it hears of the
 * wild's.
 */
export function raidFromTheSea(state: GameState): PillageReport[] {
  const reports: PillageReport[] = [];
  for (const player of realPlayers(state)) {
    const fleet = state.units.filter((unit) => unit.ownerId === player.id);
    for (const ship of fleet) {
      const times = cardShoreRaids(state, ship);
      for (let raid = 0; raid < times; raid++) {
        const target = shoreTarget(state, ship);
        if (target === null) break;
        reports.push(pillageAt(state, ship, target));
      }
    }
  }
  return reports;
}

/** The first enemy improvement on land beside this ship, in neighbour order, or `null`. */
function shoreTarget(state: GameState, ship: Unit): Tile | null {
  const here = getTileAt(state.map, ship.col, ship.row);
  if (!here) return null;
  for (const near of tileNeighbors(state.map, here)) {
    if (isWaterTerrain(near.terrain)) continue;
    if (near.improvement === undefined || isTendedWork(near.improvement)) continue;
    const owner = tileOwnerPlayerId(state, near.col, near.row);
    if (owner === null || owner === ship.ownerId) continue;
    if (!atWar(state, ship.ownerId, owner)) continue;
    return near;
  }
  return null;
}

/**
 * **Hangs a rider's timed effects on the raider** (Dominion batch D8, The
 * Scourge of God: "units that have pillaged in the last five turns gain +6
 * strength"). The expiry is absolute, `state.turn` plus the turns, and the
 * effects are read by the ordinary evaluators while they are live. A row that
 * `renews` drops the raider's live entries from the same card first, so a
 * second raid refreshes the window instead of stacking it, as a landing does
 * (`hangLandfall`, `movement.ts`). Not announced, for `hangLandfall`'s reason:
 * only the combat ledger reads a piece's own timed effects.
 */
function hangOnRaider(state: GameState, unit: Unit, hung: NonNullable<WindfallPayout['actorTimed']>): void {
  if (hung.length === 0) return;
  for (const { card, turns, effects, renews } of hung) {
    const expiresTurn = state.turn + turns;
    const kept = (unit.timed ?? []).filter(
      (entry) => renews !== true || entry.card !== card || !timedEffectIsLive(state, entry),
    );
    for (const effect of effects) kept.push({ card, effect, expiresTurn });
    unit.timed = kept;
  }
}

/**
 * **What an empire's pillage of one hex pays**, and its salvage in gold
 * (Dominion batch D3 split it out of `pillageAt` so The Horde's extra hexes are
 * paid exactly as the raid's own hex is).
 *
 *   · the salvage into the treasury and the riders' grants
 *     (`payWindfallGrants`);
 *   · the lifetime record (`Player.hexesPillaged`, The Sagas; this is its one
 *     writer) and the tally (`hexPillaged`, The Captive Craftsmen);
 *   · the war's count of the hexes this side pillaged (`recordWarPillage`,
 *     Danegeld; Dominion batch D6);
 *   · The Chevauchée's strike on the enemy towns near the hex
 *     (`strikeTownsNear`, `combat.ts`);
 *   · The Harrying's unrest in each ungarrisoned enemy town beside the hex.
 *
 * Never called for the wild. The towns a grant's food or hammers landed in are
 * added to `touched`; settling them, and the culture and research
 * settlements, are the caller's, once for the whole raid.
 */
function payPillage(
  state: GameState,
  player: Player,
  unit: Unit,
  tile: Tile,
  payout: WindfallPayout,
  report: PillageReport,
  touched: City[],
): number {
  player.gold += wagerIncome(state, player.id, 'faithGold', payout.amount);
  // The lifetime record and the tally, one each for every hex burnt.
  player.hexesPillaged = (player.hexesPillaged ?? 0) + 1;
  // The bank and the record are both lines of the meters (`collectYields`,
  // batch M3, and the `hexesPillaged` count), so the write is announced.
  bumpEconomy(state);
  recordScalingOccasion(state, player.id, 'hexPillaged');
  // The war's own count of the hexes each side pillaged (Dominion batch D6,
  // Danegeld). Nothing is counted on ground nobody owns, or outside a war.
  recordWarPillage(state, player.id, tileOwnerPlayerId(state, tile.col, tile.row) ?? player.id);
  for (const town of payWindfallGrants(state, player, payout, { col: tile.col, row: tile.row })) {
    if (!touched.includes(town)) touched.push(town);
  }
  for (const strike of payout.strikes ?? []) {
    const hits = strikeTownsNear(state, unit, tile, strike.range, strike.percent);
    if (hits.length > 0) (report.strikes ??= []).push(...hits);
  }
  if (payout.unrestBeside === true) {
    for (const city of state.cities) {
      if (city.ownerId === player.id) continue;
      if (!atWar(state, player.id, city.ownerId)) continue;
      const there = getTileAt(state.map, city.col, city.row);
      if (!there || wrappedDistance(state.map, tileHex(tile), tileHex(there)) !== 1) continue;
      if (inUnrest(city)) continue;
      if (unrestGarrison(state, city) !== null) continue;
      startUnrest(city);
      bumpEconomy(state);
      // Unrest stops the town's production, science and culture now
      // (`explainUnrestGate`), so the town is re-seated on the raid's own path
      // (`refreshCityDerived`'s register, entry 5), as the burnt hex's is.
      refreshCityDerived(state, city);
      (report.unrest ??= []).push(city.id);
    }
  }
  return payout.amount;
}


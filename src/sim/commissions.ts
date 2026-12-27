import { awardBeadGrant } from './beads';
/**
 * A commission tracks its goal from draft until the commissions phase pays its reward.
 * Reached goals read the current board. Counted goals read events since the draft.
 * The fulfilment record supplies lasting effects and prevents a second payment.
 */

import { TECH_IDS, techDef } from './techData';
import {
  bestMeleeFor,
  buildingProductionCost,
  claimUnownedBeside,
  countedLuxuryCopies,
  doctrineOfferCanOpen,
  openDoctrineOffer,
  payOccasionRiders,
  realiseItem,
  settleGrowthWindfall,
  settlePopulationWindfall,
  settleProductionWindfall,
  tileOwnerPlayerId,
} from './cities';
import { envoysIn } from './independents';
import { authorityOf } from './meters';
import { planRecruitment } from './renown';
import { hasAbility } from './tech';
import type { Family } from './greatPeopleData';
import { grantGreatPersonOffer, grantOrQueueGreatPersonOffer, greatPersonBag } from './greatPeople';
import { type WorkFamily, improvementDef, isGreatPersonWork, isTendedWork } from './improvementData';
import { type Tile, getTileAt, neighborTiles, tileHex } from './map';
import { resourcesOfKind } from './resourceData';
import { bumpEconomy } from './slate';
import {
  type City,
  type GameState,
  type Player,
  capitalCityOf,
  citiesOf,
  cityReligion,
  playerById,
  realPlayers,
  tileOwnerField,
} from './state';
import { BUILDING_IDS, buildingDef, isWonder } from './buildingData';
import { explainEmpireLines, foldEmpireLines } from './yields/empire';
import { cityContext, foldTile } from './yields/hex';
import { foldCity } from './yields/town';
import {
  type PlayerStatecraft,
  type WindfallPayout,
  cardBehaviorRule,
  cityScopeAdmits,
  commissionFulfilledTurn,
  garrisonedUnitIds,
  groundFactsFor,
  heldReligions,
  opusCityOf,
  payWindfallGrants,
  settleCultureWindfall,
  recordScalingOccasion,
  revealedTileCount,
  slotTypesOf,
  tallyOf,
  tileConditionHolds,
} from './statecraft';
// Straight from its own layer rather than through the `statecraft.ts` index:
// through the index, the build warns of a circular import between chunks.
import { refitSlots } from './statecraft/council';
import {
  countCitiesAdmitted,
  publicWorksInTown,
  countTilesInBorders,
  ghostWorksInTown,
  ordersHeldCount,
  tradePartnerSeats,
  tradingPartnerSeats,
} from './statecraft/evaluator';
import {
  type CitizensTarget,
  type CommissionFigure,
  type CommissionGoal,
  type CommissionReward,
  type CommissionSpec,
  type GoalMeasure,
  type OrderId,
  type TileCondition,
  countedTypeOf,
  isOrderId,
  isBoon,
  orderDef,
} from './statecraftData';
// Commerce batch T4: The World's Fair writes posts through the third writer.
import { commissionGoalScale, openCommissions } from './statecraft/draft';
export { openCommissions };
import { explainRouteOwnerYieldBetween, foldRouteYield, writeEstablishedPost } from './trade';
import { routeAge, routeCities, routeIsLive, routeMode } from './routes';
import { type UnitTypeId, isCombatant, unitDef } from './unitData';
import { signedPlain } from './yieldFormat';

// --- the figures ------------------------------------------------------------

/** The cards' `tended` test, asked by the `tendedTiles` figure. */
const TENDED: TileCondition = { test: 'tended' };

/**
 * One figure about this empire, as it stands now. The one place each
 * `CommissionFigure` is measured, so a goal, its reward and the HUD chip read
 * the same number.
 */
export function commissionFigure(
  state: GameState,
  playerId: number,
  figure: CommissionFigure,
  /**
   * Supplies filters such as a town's minimum population or a hex's minimum yield.
   */
  goal?: CommissionGoal,
): number {
  const player = state.players[playerId];
  if (!player) return 0;
  switch (figure) {
    case 'sameElementStages': {
      const boons = player.work?.boons ?? [];
      return boons.reduce((largest, boon) => Math.max(largest, boons.filter(other => other.element === boon.element).length), 0);
    }
    case 'authoritySurplus':
      return Math.max(0, authorityOf(state, playerId));
    case 'publicWorks':
      return citiesOf(state, playerId).reduce((sum, city) => sum + publicWorksInTown(state, city), 0);
    case 'townsHeld':
      return citiesOf(state, playerId).length;
    case 'treasury':
      return player.gold;
    case 'empirePopulation':
      return citiesOf(state, playerId).reduce((total, city) => total + city.population, 0);
    case 'townsAtPopulation': {
      const floor = goal?.kind === 'reached' ? goal.populationAtLeast : undefined;
      return floor === undefined ? 0 : countCitiesAdmitted(state, playerId, { test: 'populationAtLeast', value: floor });
    }
    case 'luxuryCopies': {
      // The luxury this empire holds most copies of. `resourceCopies` is the
      // net figure, so copies received in a deal count and copies lent away do
      // not — the sheet's "counting copies you receive in deals". Under The
      // Commenda half of each lent copy counts, rounded down
      // (`countedLuxuryCopies`, Commerce batch T5; the triage's reading 2).
      let most = 0;
      for (const id of resourcesOfKind('luxury')) {
        most = Math.max(most, countedLuxuryCopies(state, playerId, id));
      }
      return most;
    }
    case 'routeYieldTotal': {
      // What the Trade screen prints as "You get" for each running route, added
      // up over every route and all six yields. `state.units` order.
      let total = 0;
      for (const unit of state.units) {
        if (unit.ownerId !== playerId || !routeIsLive(state, unit)) continue;
        const pair = routeCities(state, unit);
        if (pair === null) continue;
        const bag = foldRouteYield(explainRouteOwnerYieldBetween(state, pair.from, pair.to, routeMode(unit.trade!), routeAge(state, unit.trade!)));
        total += bag.food + bag.production + bag.gold + bag.science + bag.culture + bag.faith;
      }
      return total;
    }
    case 'tradeRoutes': {
      let routes = 0;
      for (const unit of state.units) {
        if (unit.ownerId === playerId && unit.trade !== undefined) routes += 1;
      }
      return routes;
    }
    case 'hexesOwned': {
      const owners = tileOwnerField(state);
      let hexes = 0;
      for (let index = 0; index < state.tileOwner.length; index++) {
        if (owners.at(index) === playerId) hexes += 1;
      }
      return hexes;
    }
    case 'improvedTilesWorked': {
      // Any work counts, improved or tended, and a hex counts once. So The Two
      // Harvests (Expansionist batch E9), which makes a farm tended as well as
      // improved, changes nothing here (the triage's reading 14).
      let worked = 0;
      for (const city of state.cities) {
        if (city.ownerId !== playerId) continue;
        for (const at of city.workedTiles) {
          if (getTileAt(state.map, at.col, at.row)?.improvement !== undefined) worked += 1;
        }
      }
      return worked;
    }
    case 'improvedOnlyTilesWorked': {
      // Commission: Break the Sod (Expansionist batch E5): the cards' `improved`
      // reading, so a tended work does not count (the triage's reading 2) unless
      // the seat holds Arcadia. See `townFigure`.
      let worked = 0;
      for (const city of citiesOf(state, playerId)) worked += townFigure(state, city, figure) ?? 0;
      return worked;
    }
    case 'oneTownWorkedHexes': {
      // The Heartland (Expansionist batch E5): the best one town does.
      const best = bestTownFor(state, playerId, goal?.kind === 'reached' ? goal.hexYieldAtLeast : undefined);
      return best === null ? 0 : best.hexes;
    }
    case 'originalCapitalsHeld': {
      // Another empire's first town (`City.originalCapitalOf`, Dominion batch
      // D6) that this empire holds now, however it came to. The empire's own
      // first town never counts, even taken back.
      let held = 0;
      for (const city of citiesOf(state, playerId)) {
        if (city.originalCapitalOf !== undefined && city.originalCapitalOf !== playerId) held += 1;
      }
      return held;
    }
    // The Guarantor Powers: the envoys in every independent town, now.
    case 'envoys':
      return (state.independents ?? []).reduce((sum, town) => sum + envoysIn(state, town, playerId), 0);
    case 'empiresMet': {
      // Commission: The First Embassy. `realPlayers`, so neither the wild nor
      // an independent town is an empire met.
      const met = playerById(state, playerId)?.metSeats ?? [];
      return realPlayers(state).filter((other) => other.id !== playerId && met.includes(other.id)).length;
    }
    case 'garrisonedTowns': {
      // Commission: Man the Walls (Dominion batch D11): the towns with a unit
      // standing in them, asked through the `garrisoned` scope so the goal and
      // the reward's scope cannot disagree (the triage's reading 17).
      let manned = 0;
      for (const city of citiesOf(state, playerId)) {
        if (cityScopeAdmits(state, city, { test: 'garrisoned' }, playerId)) manned += 1;
      }
      return manned;
    }
    case 'garrisonedUnits':
      return garrisonedUnitIds(state, playerId).size;
    case 'unitsAbroad':
      // The Eagles Abroad: military units on a hex this empire does not own.
      return state.units.filter(
        (unit) =>
          unit.ownerId === playerId &&
          isCombatant(unitDef(unit.type)) &&
          tileOwnerPlayerId(state, unit.col, unit.row) !== playerId,
      ).length;
    case 'revealedTiles':
      return revealedTileCount(state, playerId);
    case 'tendedTiles': {
      // Owned, not worked: Six Gardens asks for tended land the empire holds.
      // The map's tile list and the owner field share one index.
      //
      // Asked through the cards' own `tended` test with this empire's ground
      // facts (Expansionist batch E9), so under The Two Harvests a farm, mine
      // or lumber mill counts here exactly as it counts for a card, and once
      // (the triage's reading 14).
      const owners = tileOwnerField(state);
      const tiles = state.map.tiles;
      const ground = groundFactsFor(state, playerId);
      let tended = 0;
      for (let index = 0; index < tiles.length; index++) {
        const tile = tiles[index]!;
        if (tile.improvement === undefined || owners.at(index) !== playerId) continue;
        if (tileConditionHolds(tile, TENDED, undefined, undefined, state.turn, ground)) tended += 1;
      }
      return tended;
    }
    case 'goldIncome': {
      // The headline the top bar shows, floored: every town's fold plus the
      // empire's own lines, the same sum the empire reading makes. Folded here
      // rather than read through `readEmpire`, because this runs inside an
      // end-of-turn phase and the readings stay out of reach of the reducer
      // (test/sim/slateRegister.test.ts).
      let gold = 0;
      for (const city of citiesOf(state, playerId)) gold += foldCity(state, city, [], city.queue[0]).gold;
      gold += foldEmpireLines(explainEmpireLines(state, playerId)).gold;
      return Math.floor(gold);
    }
    case 'followingCityShare': {
      // The world's towns, every seat's, against the ones flying a faith this
      // empire is paid by. Rounded down, so "more than half" is asked as 51.
      const follows = followsHeldReligion(state, playerId);
      let total = 0;
      let following = 0;
      for (const city of state.cities) {
        total += 1;
        if (follows(city)) following += 1;
      }
      return total === 0 ? 0 : Math.floor((following * 100) / total);
    }
    case 'rivalCapitalsFollowing': {
      const follows = followsHeldReligion(state, playerId);
      let capitals = 0;
      for (const rival of realPlayers(state)) {
        if (rival.id === playerId) continue;
        const capital = capitalCityOf(state, rival.id);
        if (capital && follows(capital)) capitals += 1;
      }
      return capitals;
    }
    case 'townPopulation':
      return citiesOf(state, playerId).reduce((total, city) => total + city.population, 0);
    case 'namedWorkHexes':
      return goal?.kind === 'reached' && goal.work
        ? countTilesInBorders(state, playerId, { test: 'improvement', improvement: goal.work }) : 0;
    case 'researchBeforeAlchemyComplete':
      return TECH_IDS.every(id => id === 'alchemy' || techDef(id).charter || player.techsResearched.includes(id)) ? 1 : 0;
    case 'foreignTownsFollowing':
    case 'foreignFollowingPopulation': {
      const follows = followsHeldReligion(state, playerId);
      const foreign = state.cities.filter(city => city.ownerId !== playerId && follows(city));
      return figure === 'foreignTownsFollowing' ? foreign.length : foreign.reduce((sum, city) => sum + city.population, 0);
    }
    case 'firstAgeResearchComplete':
      return TECH_IDS.every(id => techDef(id).age !== 1 || player.techsResearched.includes(id)) ? 1 : 0;
    case 'firstThreeAgesResearchComplete':
      // The Sum of Knowledge (the ruling of 2026-12-03): the ordinary
      // technologies of ages one to three. A charter technology is opened by a
      // card, so a seat that never drafted its charter could not meet the goal.
      return TECH_IDS.every(id => techDef(id).age > 3 || techDef(id).charter || player.techsResearched.includes(id)) ? 1 : 0;
    case 'academyHexes':
      // The Lynx-Eyed Academy (Scientific batch S8, the triage's reading 53):
      // the count The Republic of Letters pays by, asked through the same walk
      // (`countTilesInBorders`), so the two cards cannot disagree about how
      // many Academies an empire holds, and a work The Studium Generale counts
      // as an Academy counts here too.
      return countTilesInBorders(state, playerId, ACADEMY);
    case 'opusCost': {
      // The Great Instrument (Scientific batch S9, the triage's reading 51):
      // what the row that ends the game costs this empire now, through the
      // one building fold. Found by its marker, never by name.
      const opus = BUILDING_IDS.find((id) => buildingDef(id).endsTheGame === true);
      return opus === undefined ? 0 : buildingProductionCost(opus, state, playerId);
    }
    case 'citiesAdmitted': {
      // Commission: The Great Fair (Commerce batch T4, the triage's reading
      // 10): the towns the goal's own scope admits, through the
      // `citiesAdmitted` count's walk. With no scope it counts nothing, as the
      // count does.
      const scope = goal?.kind === 'reached' ? goal.admits : undefined;
      if (scope === undefined) return 0;
      const admitted = countCitiesAdmitted(state, playerId, scope);
      // **Every town, or nothing** (Devotion batch DV5, Commission: The State
      // Church; the triage's reading 23): with `every`, the count stands only
      // while the scope admits every town the empire holds.
      if (goal?.kind === 'reached' && goal.every === true && admitted < citiesOf(state, playerId).length) {
        return 0;
      }
      return admitted;
    }
    case 'dealPartners':
      return tradingPartnerSeats(state, playerId).length;
    case 'tradePartnerEmpires':
      // The World's Fair (Commerce batch T4, the triage's reading 11): the
      // `tradePartnerEmpires` count's walk, which the reward reads again.
      return tradePartnerSeats(state, playerId).length;
    case 'ordersHeld':
      // Commission: The Roll of the Senate (Magisterial batch MG4, the
      // triage's reading 7): the `ordersHeld` count's walk, so the goal counts
      // itself and every other Order held, seated or not, as The Universal
      // Library does.
      return ordersHeldCount(state, playerId);
    case 'councilInOrder':
      // Commission: The Golden Bull (Magisterial batch MG7, the triage's
      // reading 18). Yes or no, so the goal asks for 1.
      return councilInOrder(player) ? 1 : 0;
    case 'worksHeld':
      return countTilesInBorders(state, playerId, { test: 'greatWork' });
    case 'workFamilies':
      // Commission: The Patron's Gallery (Magisterial batch MG8, the
      // triage's reading 32).
      return workFamiliesHeld(state, playerId).length;
    case 'oneTownWorksWorked': {
      // Commission: The Ideal City (Magisterial batch MG9, the triage's
      // reading 33): the best town among those holding enough wonders.
      const floor = goal?.kind === 'reached' ? goal.wondersAtLeast : undefined;
      let best = 0;
      for (const city of citiesOf(state, playerId)) {
        if (townWonders(city) < (floor ?? 0)) continue;
        best = Math.max(best, townWorksWorked(state, city, floor));
      }
      return best;
    }
    case 'worksBesideWork': {
      // Commission: The Paradise Garden (Magisterial batch MG15, the
      // triage's reading 41): the best of this empire's works.
      let best = 0;
      for (const work of worksBeside(state, playerId)) best = Math.max(best, work.beside);
      return best;
    }
  }
}

/**
 * The cards' own tile tests for "a great-person work or a tended hex", asked
 * of each hex beside a work by the `worksBesideWork` figure.
 */
const WORK_OR_TENDED: TileCondition = { test: 'any', of: [{ test: 'greatWork' }, { test: 'tended' }] };

/**
 * **Each great-person work in this empire's borders, with the hexes beside
 * it that carry a great-person work or a tended work** (Magisterial batch
 * MG15, Commission: The Paradise Garden; the triage's reading 41).
 *
 * The works are walked in tile index order, so the first work that meets a
 * goal is a fact about the board. A work counts when this empire owns its
 * hex (`tileOwnerField`) and it is a great-person work (`isGreatPersonWork`,
 * so a Holy Site counts). Its six neighbours are asked through the cards'
 * own tests with this empire's ground facts, so a farm that The Two
 * Harvests makes tended counts, as it does for the `tendedTiles` figure. A
 * neighbour counts whoever owns it, as the `beside` tile test reads it.
 */
function worksBeside(state: GameState, playerId: number): { tile: Tile; beside: number }[] {
  const owners = tileOwnerField(state);
  const tiles = state.map.tiles;
  const ground = groundFactsFor(state, playerId);
  const found: { tile: Tile; beside: number }[] = [];
  for (let index = 0; index < tiles.length; index++) {
    const tile = tiles[index]!;
    const work = tile.improvement;
    if (work === undefined || !isGreatPersonWork(work) || owners.at(index) !== playerId) continue;
    let beside = 0;
    for (const next of neighborTiles(state.map, tileHex(tile))) {
      if (tileConditionHolds(next, WORK_OR_TENDED, undefined, undefined, state.turn, ground)) beside += 1;
    }
    found.push({ tile, beside });
  }
  return found;
}

/**
 * **The work a `worksBesideWork` goal names** (Magisterial batch MG15,
 * Commission: The Paradise Garden; the triage's reading 41): the first of
 * this empire's great-person works, in map order, with at least `atLeast`
 * works or tended hexes beside it. `null` when no work has that many.
 */
export function gardenWorkFor(state: GameState, playerId: number, atLeast: number): Tile | null {
  for (const work of worksBeside(state, playerId)) {
    if (work.beside >= atLeast) return work.tile;
  }
  return null;
}

/**
 * **The world wonders standing in one town** (Magisterial batch MG9,
 * Commission: The Ideal City). The class the data declares (`isWonder`), as
 * the `hasWonder` scope and the `wonders` count read it, so a captured wonder
 * counts and the Magnum Opus does not.
 */
function townWonders(city: City): number {
  let held = 0;
  for (const id of city.buildings) if (isWonder(id)) held += 1;
  return held;
}

/**
 * **The great-person works one town's citizens work** (Magisterial batch MG9,
 * Commission: The Ideal City). The `greatWork` tile test's reading
 * (`isGreatPersonWork`), asked of each hex in `City.workedTiles`, so a work
 * counts whoever laid it, and a Holy Site counts.
 */
export function townWorksWorked(state: GameState, city: City, wondersReserved = 0): number {
  let worked = Math.max(0, ghostWorksInTown(state, city) - wondersReserved);
  for (const cell of city.workedTiles) {
    const work = getTileAt(state.map, cell.col, cell.row)?.improvement;
    if (work !== undefined && isGreatPersonWork(work)) worked += 1;
  }
  return worked;
}

/**
 * **The town an `oneTownWorksWorked` goal names** (Magisterial batch MG9,
 * Commission: The Ideal City; the triage's reading 33): the first of this
 * empire's towns, in founding order, that holds at least `wondersAtLeast`
 * world wonders and works at least `works` great-person works. `null` when
 * no town meets both.
 */
export function worksTownFor(
  state: GameState,
  playerId: number,
  wondersAtLeast: number | undefined,
  works: number,
): City | null {
  for (const city of citiesOf(state, playerId)) {
    if (townWonders(city) < (wondersAtLeast ?? 0)) continue;
    if (townWorksWorked(state, city, wondersAtLeast) >= works) return city;
  }
  return null;
}

/** An Academy, as The Republic of Letters' tile test names it. */
const ACADEMY: TileCondition = { test: 'improvement', improvement: 'academy' };

/**
 * **Is this council in order?** (Magisterial batch MG7, Commission: The Golden
 * Bull; the triage's reading 18.) Yes when every Military, Economic and Civic
 * chair holds a card that counts as the chair's type. A card counts as its
 * own type, or as the chair's type when it is unsorted (`countedTypeOf`, the
 * reading the cards that count the council by type use). A chair a malice
 * holds is left out, because no verb can move a malice. An empty typed chair
 * fails. Wildcard chairs are not read.
 *
 * Read from the chairs as they stand, in chair order. A card's type is the
 * row's own, so a rule that lets a card sit in any chair changes nothing here.
 */
export function councilInOrder(player: Player): boolean {
  const sc = player.statecraft;
  const chairs = slotTypesOf(sc);
  for (let index = 0; index < chairs.length; index++) {
    const chair = chairs[index]!;
    if (chair === 'wildcard') continue;
    const card = sc.slots[index]?.card;
    if (card === undefined || !isOrderId(card)) return false;
    if (countedTypeOf(card, chair) !== chair) return false;
  }
  return true;
}

/**
 * **The families of the great-person works in this empire's borders**
 * (Magisterial batch MG8, Commission: The Patron's Gallery; the triage's
 * reading 32), each once, in the order the map first shows them.
 *
 * A hex counts when this empire owns it (`tileOwnerField`, the sweep reading)
 * and it carries a great-person work. The family is the work's own
 * (`ImprovementDef.greatPerson`), so a Holy Site counts as the prophet's
 * family. Who laid the work does not matter, and the work need not be
 * worked. A work that stands in for an Academy under The Studium Generale
 * still counts as its own family. An array, never a set, so the order is the
 * map's.
 */
export function workFamiliesHeld(state: GameState, playerId: number): WorkFamily[] {
  const owners = tileOwnerField(state);
  const tiles = state.map.tiles;
  const families: WorkFamily[] = [];
  for (let index = 0; index < tiles.length; index++) {
    const work = tiles[index]!.improvement;
    if (work === undefined || owners.at(index) !== playerId) continue;
    const family = improvementDef(work).greatPerson;
    if (family !== undefined && !families.includes(family)) families.push(family);
  }
  return families;
}

/**
 * **A figure read for one town alone**, or `null` when the figure has no town
 * reading (Expansionist batch E5). The Domesday Survey's reward pays each town
 * from its own count of the improved or tended hexes it works, and Break the
 * Sod's goal sums its own count over the towns.
 */
export function townFigure(state: GameState, city: City, figure: CommissionFigure): number | null {
  if (figure === 'townPopulation') return city.population;
  if (figure !== 'improvedTilesWorked' && figure !== 'improvedOnlyTilesWorked') return null;
  // Arcadia (batch DT12): tended works count as improved "for every card", and a
  // commission is a card, so Break the Sod's goal counts them too.
  const tendedCounts =
    figure === 'improvedTilesWorked' || cardBehaviorRule(state, city.ownerId, 'tendedCountsImproved');
  let worked = 0;
  for (const at of city.workedTiles) {
    const work = getTileAt(state.map, at.col, at.row)?.improvement;
    if (work === undefined) continue;
    if (!tendedCounts && isTendedWork(work)) continue;
    worked += 1;
  }
  return worked;
}

/**
 * **The town that works the most rich hexes** (The Heartland, Expansionist
 * batch E5; the triage's reading 40), with its count, or `null` for an empire
 * with no town. A hex counts when it carries a work, improved or tended, and
 * its six yields, as the town works it, add up to at least `atLeast` (any work
 * counts when the floor is absent). Ties go to the earlier town.
 */
export function bestTownFor(
  state: GameState,
  playerId: number,
  atLeast: number | undefined,
): { city: City; hexes: number } | null {
  let best: { city: City; hexes: number } | null = null;
  for (const city of citiesOf(state, playerId)) {
    const ctx = cityContext(state, city);
    let hexes = 0;
    for (const at of city.workedTiles) {
      const tile = getTileAt(state.map, at.col, at.row);
      if (!tile || tile.improvement === undefined) continue;
      if (atLeast !== undefined) {
        const paid = foldTile(tile, ctx);
        const total = paid.food + paid.production + paid.gold + paid.science + paid.culture + paid.faith;
        if (total < atLeast) continue;
      }
      hexes += 1;
    }
    if (best === null || hexes > best.hexes) best = { city, hexes };
  }
  return best;
}

/** Does a town follow a religion this empire is paid by? `heldReligions`' reading. */
function followsHeldReligion(state: GameState, playerId: number): (city: City) => boolean {
  const held = heldReligions(state, playerId).map((religion) => religion.id);
  return (city) => {
    const kept = cityReligion(city);
    return kept !== null && held.includes(kept);
  };
}

// --- progress ---------------------------------------------------------------

/** How far one part of a goal has come. `have` is capped by nothing. */
interface CommissionGoalProgress {
  goal: CommissionGoal;
  have: number;
  need: number;
  met: boolean;
}

/** Read each goal from its tally or the current board. Draft previews use the same figures. */
export function commissionProgress(
  state: GameState,
  playerId: number,
  card: OrderId,
): CommissionGoalProgress[] {
  const spec = orderDef(card).commission;
  const sc = state.players[playerId]?.statecraft;
  if (!spec || !sc) return [];
  // Under The Prorogation a goal that came back asks for more. The goal handed on
  // carries the new number, so every reader of it says the same figure.
  const scale = commissionGoalScale(sc, card);
  return spec.goals.map((row) => {
    const goal = scale === 1 ? row : { ...row, count: row.count * scale };
    const have =
      goal.kind === 'counted' ? tallyOf(sc, card) : commissionFigure(state, playerId, goal.figure, goal);
    return { goal, have, need: goal.count, met: have >= goal.count };
  });
}

/** Group Orders for the Statecraft screen. Boons have already paid on draft. */
export function commissionCollection(sc: PlayerStatecraft) {
  const seatable: OrderId[] = [];
  const charters: OrderId[] = [];
  const fulfilled: OrderId[] = [];
  for (const id of sc.orders) {
    const def = orderDef(id);
    if (def.commission) {
      if (commissionFulfilledTurn(sc, id) !== undefined) fulfilled.push(id);
    } else if (def.charter) charters.push(id);
    else if (!isBoon(id)) seatable.push(id);
  }
  return { seatable, charters, open: openCommissions(sc), fulfilled };
}

// --- the phase --------------------------------------------------------------

/**
 * One commission fulfilled during a turn's resolution, for the turn report.
 * `lines` say what was paid, in plain words.
 */
export interface CommissionReport {
  playerId: number;
  card: OrderId;
  name: string;
  /** The turn the goal was met on (the turn that was ending). */
  turn: number;
  lines: string[];
}

/** Resolve each seat's open commissions in collection order after periodic boons. */
export function runCommissions(state: GameState): CommissionReport[] {
  const reports: CommissionReport[] = [];
  for (const player of realPlayers(state)) {
    const sc = player.statecraft;
    for (const card of openCommissions(sc)) {
      const spec = orderDef(card).commission!;
      const progress = commissionProgress(state, player.id, card);
      if (progress.length === 0 || !progress.every((part) => part.met)) continue;
      if (commissionRewardWaits(state, player, spec)) continue;
      const scale = commissionGoalScale(sc, card);
      sc.commissionsFulfilled = [...(sc.commissionsFulfilled ?? []), { card, turn: state.turn }];
      bumpEconomy(state);
      const lines = payCommission(state, player, card, spec, scale);
      // The count has done its work. It goes, so that a commission that comes
      // back (The Prorogation), now or under a Doctrine taken later, starts its
      // count again at nothing.
      sc.tallies = sc.tallies.filter((row) => row.card !== card);
      // **The moment a commission is met** (Dominion batch D11, The Ovation;
      // the triage's reading 34), once for each commission and after its
      // reward, so a rider sees the empire the reward left.
      recordScalingOccasion(state, player.id, 'commissionMet');
      payOccasionRiders(state, player, 'commissionMet');
      reports.push({ playerId: player.id, card, name: orderDef(card).name, turn: state.turn, lines });
    }
  }
  return reports;
}

/**
 * Keep the whole reward pending when a required offer cannot pay.
 * Scholars have their own queue. Other great people can also pay by filling an incomplete renown pool.
 */
export function commissionRewardWaits(state: GameState, player: Player, spec: CommissionSpec): boolean {
  for (const reward of spec.reward) {
    if (reward.doctrineOffer && !doctrineOfferCanOpen(state, player)) return true;
    const family = reward.greatPerson;
    if (!family || family === 'scholar') continue;
    if (player.greatPersonOffer) return true;
    if (planRecruitment(state, player) === null) continue;
    if (!hasAbility(state, player.id, 'ancestorRites')) return true;
    if (greatPersonBag(state, player, family === 'any' ? undefined : family).wanted === 0) return true;
  }
  return false;
}

/**
 * Pays one commission's reward and says what it paid.
 *
 * Every figure is read first, before anything is banked, so a reward scaled by
 * the treasury reads the treasury as it stood when the goal was met.
 */
function payCommission(
  state: GameState,
  player: Player,
  card: OrderId,
  spec: CommissionSpec,
  /** What the goal just met was multiplied by (`commissionGoalScale`). */
  scale: number,
): string[] {
  const source = orderDef(card).name;
  const payout: WindfallPayout = {
    amount: 0,
    grants: [],
    heal: 0,
    units: [],
    healAll: false,
    timed: [],
    renown: [],
    pressure: [],
    lines: [],
    claims: [],
  };
  const lines: string[] = [];
  const people: (Family | 'any')[] = [];
  const capital = capitalCityOf(state, player.id);
  // The town that met the goal, read before anything is paid (Dominion batch
  // D6): Take the City's Barracks goes up there.
  const goalTown = commissionGoalTown(state, player.id, card, scale);
  // The work that met the goal, read before anything is paid (Magisterial
  // batch MG15): The Paradise Garden claims the land around it.
  const goalHex = spec.reward.some((reward) => (reward.claimWithin ?? 0) > 0)
    ? commissionGoalHex(state, player.id, card, scale)
    : null;
  // The empires the routes reach, read before anything is paid (Commerce batch
  // T4, The World's Fair): the goal's own walk, read again now.
  const partners = spec.reward.some((reward) => reward.postsInPartnerCapitals === true)
    ? tradePartnerSeats(state, player.id)
    : [];
  // Citizens, buildings and chairs land after the windfall, so they are kept
  // here in row order.
  const citizens: { amount: number; to: CitizensTarget }[] = [];
  const buildings: CommissionReward['building'][] = [];
  // The rewards paid to each town from its own figure (The Domesday Survey),
  // and whether the goal's town is marked (The Heartland), Expansionist batch E5.
  const eachTown: CommissionReward[] = [];
  let mark = false;
  let chairs = 0;
  let doctrine = false;
  let claimRadius = 0;
  for (const reward of spec.reward) {
    if (reward.bead && awardBeadGrant(state, player.id, reward.bead)) lines.push('Gain a bead.');
    if (reward.healAll) payout.healAll = true;
    if (reward.markTown === true) mark = true;
    if (reward.doctrineOffer === true) doctrine = true;
    if (reward.claimWithin !== undefined && reward.claimWithin > 0) {
      claimRadius = Math.max(claimRadius, Math.floor(reward.claimWithin));
    }
    if (reward.eachTown === true) {
      eachTown.push(reward);
      continue;
    }
    const amount = rewardAmount(state, player.id, card, reward);
    if (reward.yield !== undefined && amount !== 0) {
      // **Toward the Magnum Opus** (Scientific batch S9, The Great Instrument):
      // the grant's own `toOpus`, so it lands in the town raising the Opus, or
      // in `Player.opusBank` when no town is (`payWindfallGrants`).
      const toOpus = reward.toOpus === true && reward.yield === 'production';
      payout.grants.push({ card, source, yield: reward.yield, amount, ...(toOpus ? { toOpus: true } : {}) });
      const opusTown = toOpus ? opusCityOf(state, player.id) : null;
      const where = toOpus
        ? opusTown !== null
          ? ` toward the Magnum Opus in ${opusTown.name}`
          : ' kept toward the Magnum Opus'
        : (reward.yield === 'food' || reward.yield === 'production') && capital
          ? ` in ${capital.name}`
          : '';
      lines.push(`${signedPlain(amount)} ${reward.yield}${where}`);
    }
    if (reward.unit !== undefined) {
      const type = reward.unit === 'bestMelee' ? bestMeleeFor(state, player.id) : reward.unit;
      if (type !== null) payout.units.push({ card, source, type });
    }
    if (reward.timed !== undefined) {
      payout.timed.push({ card, source, turns: reward.timed.turns, effects: reward.timed.effects });
      lines.push(`${source}'s reward holds for ${reward.timed.turns} turns`);
    }
    if (reward.greatPerson !== undefined) people.push(reward.greatPerson);
    if (reward.citizens !== undefined && reward.citizens > 0) {
      citizens.push({ amount: Math.floor(reward.citizens), to: reward.citizensTo ?? 'capital' });
    }
    if (reward.building !== undefined) buildings.push(reward.building);
    if (reward.wildcardChairs !== undefined && reward.wildcardChairs > 0) {
      chairs += Math.floor(reward.wildcardChairs);
    }
  }
  const realized: { type: UnitTypeId; cityName: string }[] = [];
  const touched = payWindfallGrants(state, player, payout, undefined, realized);
  // The settlement register's own rule, as `payPeriodicBoon` keeps it: a grant
  // that filled a basket settles it the instant it lands.
  for (const city of touched) settleGrowthWindfall(state, city);
  settleCultureWindfall(state, player);
  for (const piece of realized) lines.push(`a free ${unitDef(piece.type).name} in ${piece.cityName}`);
  for (const family of people) {
    const grant = family === 'scholar' ? grantOrQueueGreatPersonOffer : grantGreatPersonOffer;
    lines.push(grant(state, player, family));
  }
  // **Citizens** (Dominion batch D6, Commission: Clear the Frontier) through
  // the population windfall, which pays the growth riders for each one and
  // re-seats the town (`refreshCityDerived`'s register, entry 13).
  for (const grant of citizens) {
    for (const town of citizenTowns(state, player.id, grant.to)) {
      settlePopulationWindfall(state, town, grant.amount);
      lines.push(`${signedPlain(grant.amount)} citizens in ${town.name}`);
    }
  }
  // **A building in the town that met the goal** (Commission: Take the City),
  // through `realiseItem` as a building grant is. Nothing when that town is no
  // longer this empire's or already has it.
  for (const id of buildings) {
    if (id === undefined || !goalTown || goalTown.ownerId !== player.id) continue;
    if (goalTown.buildings.includes(id)) continue;
    realiseItem(state, goalTown, { kind: 'building', id });
    lines.push(`a free ${buildingDef(id).name} in ${goalTown.name}`);
  }
  // **Each town from its own figure** (The Domesday Survey, Expansionist batch
  // E5): read for every town before anything is paid, then paid town by town.
  for (const reward of eachTown) lines.push(...payEachTown(state, player, card, reward));
  // **Your trading post in each partner's capital** (Commerce batch T4, The
  // World's Fair; the triage's reading 11), in the order the routes first
  // reach the partners. Each post is written established, and the writer pays
  // the moment a post is established once for it (The Fondaci). A capital
  // that already holds your established post, and a partner with no capital,
  // give nothing.
  for (const seat of partners) {
    const capital = capitalCityOf(state, seat);
    if (!capital) continue;
    if (writeEstablishedPost(state, capital, player.id)) {
      lines.push(`your trading post in ${capital.name}`);
    }
  }
  // **The land around the goal's work** (Magisterial batch MG15, Commission:
  // The Paradise Garden; the triage's reading 41): every unowned hex within
  // the radius joins the nearest town, through the one routine that claims
  // land around a work. It re-seats that town and redraws the empire's map.
  // A goal with no work claims nothing.
  if (claimRadius > 0 && goalHex !== null) {
    const seat = claimUnownedBeside(state, player.id, { col: goalHex.col, row: goalHex.row }, claimRadius);
    if (seat !== null) {
      lines.push(`the unowned land within ${claimRadius} hexes of your great-person work joins ${seat.name}`);
    }
  }
  // **The goal's town is marked** (The Heartland): its lasting effects are
  // scoped to it (`markedBy`), and they live from this turn on.
  if (mark && goalTown && goalTown.ownerId === player.id) {
    markGoalTown(state, goalTown, card);
    lines.push(`${goalTown.name} is marked for the rest of the game`);
  }
  // **Wildcard chairs for the rest of the game** (Commission: A Victor's
  // Peace). Written down, then the council is resized to them, keeping every
  // card where it sits (`refitSlots`, which announces the new chair).
  if (chairs > 0) {
    player.statecraft.chairsWon = (player.statecraft.chairsWon ?? 0) + chairs;
    refitSlots(state, player);
    lines.push(chairs === 1 ? 'one more Wildcard chair' : `${chairs} more Wildcard chairs`);
  }
  // **A Doctrine offer of the government's tier** (Magisterial batch MG7,
  // Commission: The Golden Bull), last, because an offer is the loudest thing
  // a reward does. Through the helper a building's Doctrine grant uses. The
  // phase has already checked that one can open (`commissionRewardWaits`).
  if (doctrine && openDoctrineOffer(state, player)) {
    lines.push(`a Doctrine draft of your government's tier`);
  }
  return lines;
}

/**
 * **The town that met a commission's goal**, or `null` (Dominion batch D6). For
 * a counted goal it is the last town the goal counted (`OrderTally.town`): the
 * town Take the City or The Captured Marvel took. `null` when the goal counts
 * no towns, or when the town has since been razed.
 *
 * The one reading of "that town" for a reward, so a later goal that one town
 * meets (The Heartland's) names its town here and every reward that reads it
 * follows.
 */
export function commissionGoalTown(state: GameState, playerId: number, card: OrderId, scale = 1): City | null {
  const sc = state.players[playerId]?.statecraft;
  if (!sc) return null;
  // **A goal one town meets by a figure** (The Heartland, Expansionist batch
  // E5): the town that holds the figure's best count now.
  for (const goal of orderDef(card).commission?.goals ?? []) {
    if (goal.kind !== 'reached') continue;
    if (goal.figure === 'oneTownWorkedHexes') {
      return bestTownFor(state, playerId, goal.hexYieldAtLeast)?.city ?? null;
    }
    // **The first town that meets both floors** (Magisterial batch MG9, The
    // Ideal City; the triage's reading 33), so the town the reward marks is
    // a town that met the goal.
    if (goal.figure === 'oneTownWorksWorked') {
      return worksTownFor(state, playerId, goal.wondersAtLeast, goal.count * scale);
    }
  }
  const id = sc.tallies.find((row) => row.card === card)?.town;
  if (id === undefined) return null;
  return state.cities.find((city) => city.id === id) ?? null;
}

/**
 * **The hex that met a commission's goal**, or `null` (Magisterial batch
 * MG15, Commission: The Paradise Garden; the triage's reading 41).
 * `commissionGoalTown`'s sibling for a goal that one work meets: the first
 * great-person work in map order whose `worksBesideWork` count meets the
 * goal (`gardenWorkFor`). `null` for any other goal, or when no work meets
 * it now.
 *
 * Read by the reward before anything is paid, in the same phase that
 * checked the goal, so the work the reward claims around is the work that
 * met the goal.
 */
export function commissionGoalHex(state: GameState, playerId: number, card: OrderId, scale = 1): Tile | null {
  for (const goal of orderDef(card).commission?.goals ?? []) {
    if (goal.kind === 'reached' && goal.figure === 'worksBesideWork') {
      return gardenWorkFor(state, playerId, goal.count * scale);
    }
  }
  return null;
}

/**
 * **Pays one reward to every town, each from its own figure** (Expansionist
 * batch E5, The Domesday Survey; the triage's reading 44). Every town's figure
 * is read first, in founding order, and then each town is paid through the
 * one windfall delivery, at its own centre, so the food or production lands in
 * that town and settles at once. Says what it paid, town by town.
 *
 * Since Dominion batch D11 (Commission: Man the Walls) a reward with no
 * `fromFigure` pays its `amount` flat, and `scope` says which towns are paid.
 * The scope is asked of every town before anything is paid, as the figures
 * are, so a payment cannot change which towns the reward reaches.
 */
function payEachTown(state: GameState, player: Player, card: OrderId, reward: CommissionReward): string[] {
  const source = orderDef(card).name;
  const lines: string[] = [];
  if (reward.yield === undefined) return lines;
  const figure = reward.fromFigure;
  const owed = citiesOf(state, player.id).map((city) => ({
    city,
    amount: !cityScopeAdmits(state, city, reward.scope, player.id)
      ? 0
      : figure === undefined
        ? (reward.amount ?? 0)
        : (reward.amount ?? 0) * (townFigure(state, city, figure) ?? 0),
  }));
  for (const { city, amount } of owed) {
    if (amount === 0) continue;
    const payout: WindfallPayout = {
      amount: 0,
      grants: [{ card, source, yield: reward.yield, amount }],
      heal: 0,
      units: [],
      healAll: false,
      timed: [],
      renown: [],
      pressure: [],
      lines: [],
      claims: [],
    };
    for (const town of payWindfallGrants(state, player, payout, { col: city.col, row: city.row })) {
      if (!settleGrowthWindfall(state, town)) settleProductionWindfall(state, town);
    }
    lines.push(`${signedPlain(amount)} ${reward.yield} in ${city.name}`);
  }
  return lines;
}

/**
 * **Marks a town for a commission**, for the empire that holds it now
 * (Expansionist batch E5, The Heartland). The one writer of `City.markedBy`.
 * The mark is read by the `markedBy` town scope, which can reach the meters,
 * so the write is announced (the slate register).
 */
function markGoalTown(state: GameState, city: City, card: OrderId): void {
  const marks = city.markedBy ?? [];
  if (marks.some((mark) => mark.card === card && mark.owner === city.ownerId)) return;
  city.markedBy = [...marks, { card, owner: city.ownerId }];
  bumpEconomy(state);
}

/**
 * What a reward reads off the goal it pays for (`CommissionReward.fromGoal`,
 * Dominion batch D6): the citizens of the towns the goal counted, or the world
 * wonders in them, as kept by the tally (`OrderTally`). Nought for a goal that
 * kept nothing.
 */
export function commissionGoalMeasure(
  state: GameState,
  playerId: number,
  card: OrderId,
  measure: GoalMeasure,
): number {
  const held = state.players[playerId]?.statecraft.tallies.find((row) => row.card === card);
  if (!held) return 0;
  return measure === 'population' ? (held.people ?? 0) : (held.wonders ?? 0);
}

/**
 * The towns a reward's citizens go to (Dominion batch D6): the capital, or the
 * `n` smallest towns, ties going to the earlier town (The Wide Country, the
 * Expansionist triage's reading 35).
 */
function citizenTowns(state: GameState, playerId: number, to: CitizensTarget): City[] {
  if (to === 'eachTown') return citiesOf(state, playerId);
  if (to === 'capital') {
    const capital = capitalCityOf(state, playerId);
    return capital ? [capital] : [];
  }
  const towns = citiesOf(state, playerId).map((city, order) => ({ city, order }));
  towns.sort((x, y) => x.city.population - y.city.population || x.order - y.order);
  return towns.slice(0, Math.max(0, Math.floor(to.smallest))).map((entry) => entry.city);
}

/**
 * One reward line's figure: flat, a share of a figure read now, or (Dominion
 * batch D6) a share of what the goal counted.
 */
function rewardAmount(
  state: GameState,
  playerId: number,
  card: OrderId,
  reward: CommissionReward,
): number {
  const amount = reward.amount ?? 0;
  if (reward.fromGoal !== undefined) return amount * commissionGoalMeasure(state, playerId, card, reward.fromGoal);
  if (reward.fromFigure === undefined) return amount;
  const scaled = amount * commissionFigure(state, playerId, reward.fromFigure);
  // A basket holds whole food and whole hammers (Scientific batch S9, The
  // Great Instrument's tenth of the Opus), so a share of a figure paid into
  // one is floored. The banks keep their figure as it comes.
  return reward.yield === 'food' || reward.yield === 'production' ? Math.floor(scaled) : scaled;
}

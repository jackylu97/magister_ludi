/**
 * **The independent towns' end of turn** (`docs/plans/independent-towns-2026-12-23.md`):
 * the towns grow with the ages, wars with them lapse, quests are judged and
 * drawn, and each patron is named again. `runIndependents` runs at the start of
 * the `commissions` phase, so a goal met this turn is seen this turn.
 *
 * A quest is judged from the board and from counts the player already keeps, so
 * no other system announces anything to it.
 */

import { BUILDING_IDS, type BuildingId, buildingDef, isWonder } from './buildingData';
import { bestOfClassFor, controlledResources, payOccasionRiders, realiseItem, spawnTileFor } from './cities';
// Function-level edges, like the others in this file: a town that joins an empire
// changes hands through the one verb for it.
import { annexTown } from './combat';
import { hasMetSeat } from './diplomacy';
import { greatPersonPool } from './greatPeople';
import { INDEPENDENT_RULES, independentAge } from './independentData';
import { placeGarrison } from './independentSeats';
import { courtOf, openCourt, settlePatron, townPeaceTurn } from './independents';
import { getTileAt, tileHex, tileIndex, wrappedDistance } from './map';
import { type ResourceId, resourceDef } from './resourceData';
import { nextInt } from './rng';
import { routeIsLive } from './routes';
import { bumpEconomy } from './slate';
import { cardBehaviorRule, cardPatronLevy } from './statecraft/evaluator';
import {
  type City,
  type GameState,
  type IndependentCourt,
  type IndependentTown,
  type Player,
  type TownQuest,
  capitalCityOf,
  citiesOf,
  cityById,
  playerById,
  realPlayers,
} from './state';
import { buildError, prereqsMet } from './tech';
import { TECH_IDS, type TechId, highestAge, isCharterTech, techColumn, techDef } from './techData';
import { explainRouteGates, routeSlots, tradersOf } from './trade';
import { HIDDEN } from './visibility';
import { atWar, closeWar } from './wars';

// --- the end of a turn ------------------------------------------------------

/** What an independent town did for a player at the end of a turn, for the turn's messages. */
export interface IndependentNews {
  playerId: number;
  cityId: number;
  /** `joined`: The Attalid Bequest. `envoy`: The Bureau of Tributaries. */
  kind: 'joined' | 'envoy';
}

export function runIndependents(state: GameState, news: IndependentNews[] = []): void {
  if (!state.independents?.length) return;
  const players = realPlayers(state).filter((player) => !player.eliminated);
  const age = averageAge(players);
  // The towns that join an empire this turn (The Attalid Bequest). They change
  // hands after the walk, because a change of hands takes the town off the list
  // this loop walks.
  const joining: { town: IndependentTown; city: City; playerId: number }[] = [];
  for (const town of state.independents) {
    const city = cityById(state, town.cityId);
    if (!city) continue;
    if (age > town.age) raiseTown(state, town, city, age);
    for (const player of players) {
      if (!hasMetSeat(state, player.id, town.seat)) continue;
      const court = courtOf(town, player.id) ?? openCourt(town, player.id);
      const peace = townPeaceTurn(state, town, player.id);
      if (peace !== null) {
        if (state.turn < peace) continue;
        closeWar(state, player.id, town.seat);
        delete court.attackedTurn;
        placeGarrison(state, town.seat, city, town.age);
      }
      if (!runQuest(state, town, city, player, court)) continue;
      if (cardBehaviorRule(state, player.id, 'questsPayAnotherTown')) {
        const paid = payAnotherTown(state, town, player, joining.map((entry) => entry.town));
        if (paid !== null) news.push({ playerId: player.id, cityId: paid.cityId, kind: 'envoy' });
      }
      if (!cardBehaviorRule(state, player.id, 'questsJoinPatronTown')) continue;
      // The quest's own envoy counts before the patron is asked for.
      settlePatron(state, town);
      if (town.patron !== player.id) continue;
      joining.push({ town, city, playerId: player.id });
      break;
    }
    if (joining.some((entry) => entry.town === town)) continue;
    settlePatron(state, town);
    sendClientLevy(state, town);
  }
  for (const { city, playerId } of joining) {
    annexTown(state, city, playerId);
    news.push({ playerId, cityId: city.id, kind: 'joined' });
  }
}

/**
 * **A finished quest also wins an envoy in another town** (The Bureau of
 * Tributaries). The town is picked evenly from `state.rng` among the other
 * independent towns this player has met and is not at war with, in the order
 * they were placed. Nothing is drawn when no town qualifies. The envoy lasts as
 * an envoy from a quest does, and the town's patron is named again at once,
 * because the walk may already have passed that town. Returns the town, or `null`.
 */
function payAnotherTown(
  state: GameState,
  from: IndependentTown,
  player: Player,
  leaving: readonly IndependentTown[],
): IndependentTown | null {
  const others = (state.independents ?? []).filter(
    (town) =>
      town !== from &&
      !leaving.includes(town) &&
      cityById(state, town.cityId) !== undefined &&
      hasMetSeat(state, player.id, town.seat) &&
      !atWar(state, player.id, town.seat),
  );
  if (others.length === 0) return null;
  const town = others[nextInt(state.rng, 0, others.length)]!;
  const court = courtOf(town, player.id) ?? openCourt(town, player.id);
  court.quests += 1;
  bumpEconomy(state);
  settlePatron(state, town);
  return town;
}

/**
 * **The unit an independent town sends its patron** (The Client Levies). The
 * count of turns starts when the empire is the patron and its card is seated,
 * whichever came later, and it is one absolute turn on the town. This is the
 * field's one writer beside `settlePatron`, which clears it when the patron
 * changes. A card taken out of its chair clears it too.
 *
 * The unit is the best of its kind the empire can train. It appears in the
 * capital and costs the usual upkeep. An empire with no capital, with nothing of
 * the kind to train, or with no room round its capital misses that unit and
 * waits for the next one.
 */
function sendClientLevy(state: GameState, town: IndependentTown): void {
  const levy = town.patron === undefined ? null : cardPatronLevy(state, town.patron);
  if (levy === null) {
    delete town.nextLevyTurn;
    return;
  }
  if (town.nextLevyTurn === undefined) {
    town.nextLevyTurn = state.turn + levy.turns;
    return;
  }
  if (state.turn < town.nextLevyTurn) return;
  town.nextLevyTurn = state.turn + levy.turns;
  const capital = capitalCityOf(state, town.patron!);
  const type = bestOfClassFor(state, town.patron!, levy.class);
  if (!capital || type === null) return;
  const tile = spawnTileFor(state, capital, type);
  if (tile) realiseItem(state, capital, { kind: 'unit', id: type, tile }, { untrained: true });
}

/** The mean of the players' own ages, rounded down. */
function averageAge(players: readonly Player[]): number {
  if (players.length === 0) return 1;
  let total = 0;
  for (const player of players) total += highestAge(player.techsResearched);
  return Math.floor(total / players.length);
}

/**
 * The world has moved on an age: the town grows, learns the technologies of the
 * ages behind it (its strength is read from the best unit it could train), and
 * changes its garrison for the new age's units.
 */
function raiseTown(state: GameState, town: IndependentTown, city: City, age: number): void {
  town.age = age;
  const seat = playerById(state, town.seat);
  if (seat) {
    seat.techsResearched = TECH_IDS.filter((id) => techDef(id).age < age && !isCharterTech(id));
  }
  city.population = Math.max(city.population, independentAge(age).population);
  city.largestSize = city.population;
  placeGarrison(state, town.seat, city, age);
  bumpEconomy(state);
}

// --- quests -----------------------------------------------------------------

/** What a quest's goal stands at. `gone` means it can no longer be met. */
export type QuestStanding = 'open' | 'met' | 'gone';

/** Judges this player's quest here and shows the next one. True when a quest was finished. */
function runQuest(state: GameState, town: IndependentTown, city: City, player: Player, court: IndependentCourt): boolean {
  if (court.quest !== undefined) {
    const standing = questStanding(state, city, player, court.quest);
    if (standing === 'open') return false;
    delete court.quest;
    if (standing === 'met') {
      court.quests += 1;
      court.nextQuestTurn = state.turn + INDEPENDENT_RULES.questGapTurns;
      // One count for the whole game. A war forgets the town's own count, but
      // never this one.
      player.questsCompleted = (player.questsCompleted ?? 0) + 1;
      bumpEconomy(state);
      payOccasionRiders(state, player, 'questCompleted');
      return true;
    }
  }
  if (court.nextQuestTurn !== undefined && state.turn < court.nextQuestTurn) return false;
  delete court.nextQuestTurn;
  const quest = drawQuest(state, town, city, player);
  if (quest !== null) court.quest = quest;
  return false;
}

const greatPeopleGained = (player: Player): number => player.greatPeopleRecruited;
const wondersClaimed = (state: GameState, playerId: number): number =>
  state.wonders.filter((wonder) => wonder.playerId === playerId).length;

export function questStanding(state: GameState, city: City, player: Player, quest: TownQuest): QuestStanding {
  switch (quest.kind) {
    case 'camp':
      if (state.camps.some((camp) => camp.col === quest.col && camp.row === quest.row)) return 'open';
      return player.campsCleared > quest.had ? 'met' : 'gone';
    case 'route':
      return tradersOf(state, player.id).some((unit) => unit.trade?.to === city.id && routeIsLive(state, unit))
        ? 'met'
        : 'open';
    case 'tech':
      return player.techsResearched.includes(quest.tech) ? 'met' : 'open';
    case 'building':
      return citiesOf(state, player.id).some((town) => town.buildings.includes(quest.building)) ? 'met' : 'open';
    case 'wonder':
      if (wondersClaimed(state, player.id) > quest.had) return 'met';
      return openWonder(state, player) ? 'open' : 'gone';
    case 'project':
      return (player.projectsCompleted ?? 0) > quest.had ? 'met' : 'open';
    case 'greatPerson':
      if (greatPeopleGained(player) > quest.had) return 'met';
      return greatPersonPool(state, player, 1).length > 0 ? 'open' : 'gone';
    case 'luxury':
      return controlledResources(state, player.id, 'luxury').includes(quest.resource) ? 'met' : 'open';
  }
}

/** Could one of this player's towns begin some wonder now? */
function openWonder(state: GameState, player: Player): boolean {
  const towns = citiesOf(state, player.id);
  return BUILDING_IDS.some(
    (id) => isWonder(id) && towns.some((town) => buildError(state, player.id, 'building', id, town) === null),
  );
}

/** Two quests that ask for the same thing have the same key. */
function questKey(quest: TownQuest): string {
  switch (quest.kind) {
    case 'camp':
      return `camp:${quest.col},${quest.row}`;
    case 'tech':
      return `tech:${quest.tech}`;
    case 'building':
      return `building:${quest.building}`;
    case 'luxury':
      return `luxury:${quest.resource}`;
    default:
      return quest.kind;
  }
}

/**
 * Picks a quest for this player: a kind first, evenly over the kinds that have
 * a goal to offer, then a goal within it. So a kind with many goals, such as
 * the buildings, is not shown more often. A goal another town already shows
 * this player is left out. The route quest is not in that rule, because it
 * names this town.
 */
function drawQuest(state: GameState, town: IndependentTown, city: City, player: Player): TownQuest | null {
  const shown = new Set<string>();
  for (const other of state.independents ?? []) {
    const quest = other === town ? undefined : courtOf(other, player.id)?.quest;
    if (quest !== undefined && quest.kind !== 'route') shown.add(questKey(quest));
  }
  const kinds = questGoals(state, city, player)
    .map((goals) => goals.filter((goal) => !shown.has(questKey(goal))))
    .filter((goals) => goals.length > 0);
  if (kinds.length === 0) return null;
  const goals = kinds[nextInt(state.rng, 0, kinds.length)]!;
  return goals[nextInt(state.rng, 0, goals.length)]!;
}

/** Every goal the town could ask this player for now, in lists by kind. */
function questGoals(state: GameState, city: City, player: Player): TownQuest[][] {
  const { map } = state;
  const capital = capitalCityOf(state, player.id);
  if (!capital) return [];
  const seen = state.visibility[player.id];
  const known = (col: number, row: number): boolean => (seen?.[tileIndex(map, col, row)] ?? HIDDEN) !== HIDDEN;
  const here = tileHex(getTileAt(map, city.col, city.row)!);

  const camps: TownQuest[] = [];
  for (const camp of state.camps) {
    if (!known(camp.col, camp.row)) continue;
    if (wrappedDistance(map, here, tileHex(getTileAt(map, camp.col, camp.row)!)) > INDEPENDENT_RULES.campRange) continue;
    camps.push({ kind: 'camp', col: camp.col, row: camp.row, had: player.campsCleared });
  }

  const routes: TownQuest[] = [];
  const sends = tradersOf(state, player.id).some((unit) => unit.trade?.to === city.id);
  if (!sends && !atWar(state, player.id, city.ownerId) && routeSlots(state, player.id) > 0) {
    const inRange = citiesOf(state, player.id).some((from) =>
      explainRouteGates(state, player.id, from.id, city.id).some((gate) => gate.refusal === null),
    );
    if (inRange) routes.push({ kind: 'route' });
  }

  const column = Math.max(0, ...player.techsResearched.map((id) => techColumn(id)));
  const techs: TownQuest[] = TECH_IDS.filter(
    (id: TechId) =>
      !player.techsResearched.includes(id) &&
      !isCharterTech(id) &&
      prereqsMet(state, player.id, id) &&
      techColumn(id) <= column + INDEPENDENT_RULES.techColumns &&
      player.researching !== id,
  ).map((tech) => ({ kind: 'tech', tech }));

  const towns = citiesOf(state, player.id);
  const buildings: TownQuest[] = BUILDING_IDS.filter(
    (id: BuildingId) =>
      !isWonder(id) &&
      buildingDef(id).empireBuilding !== true &&
      !towns.some((town) => town.buildings.includes(id)) &&
      buildError(state, player.id, 'building', id, capital) === null,
  ).map((building) => ({ kind: 'building', building }));

  const held = controlledResources(state, player.id, 'luxury');
  const luxuries = new Set<ResourceId>();
  for (const tile of map.tiles) {
    const id = tile.resource;
    if (id === undefined || resourceDef(id).kind !== 'luxury' || held.includes(id) || !known(tile.col, tile.row)) continue;
    const owner = state.tileOwner[tileIndex(map, tile.col, tile.row)];
    const holder = owner === null || owner === undefined ? undefined : cityById(state, owner);
    if (holder === undefined || holder.ownerId === player.id) luxuries.add(id);
  }

  return [
    camps,
    routes,
    techs,
    buildings,
    openWonder(state, player) ? [{ kind: 'wonder', had: wondersClaimed(state, player.id) }] : [],
    [{ kind: 'project', had: player.projectsCompleted ?? 0 }],
    greatPersonPool(state, player, 1).length > 0 ? [{ kind: 'greatPerson', had: greatPeopleGained(player) }] : [],
    [...luxuries].map((resource) => ({ kind: 'luxury', resource })),
  ];
}

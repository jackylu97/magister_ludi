/**
 * Suggestions for what to research and what to build, with a reason for each.
 *
 * The user, 2026-11-26 (`docs/flags.md`, "Suggestions for what to research and
 * what to build" and the ruling table after it): newer players need guidance
 * on what to research and build, in the manner of the advisors of
 * Civilization V, with a colour for each kind of advice. The design page is
 * `~/code/webciv-review/advice-mock/advice-design-pass.html`.
 *
 * What this module does
 * ---------------------
 * - It reads facts from the seat's own empire and turns each one into a
 *   suggestion: a target (a technology, or a row of a town's build list), one
 *   of four kinds, and a reason in plain words.
 * - It takes the bots' ranking (`SeatRanking`, `src/ai/advisor.ts`) when one
 *   is in hand, and uses it to order the suggestions and to decide whether one
 *   shows at all. Without a ranking it uses a fixed order: Arms, then Growth,
 *   then the rest.
 * - It caps the list: three on the chart and two in a town, the strongest
 *   whatever their kinds, and one offer to buy in a town.
 * - It holds no ranking of its own. The bots price the improvements a
 *   technology lets a Worker build on the seat's land, so a resource fact
 *   passes the same show rule as every other fact (the user's ruling of
 *   2026-11-26, "The bots' technology valuation").
 *
 * Pure: no document, no clock, no randomness. The same state and the same
 * ranking always give the same suggestions.
 *
 * The four kinds
 * --------------
 * Arms (soldiers and defence), Growth (food, and the luxuries that keep towns
 * happy), Economy (gold and production) and Learning (science, culture and
 * faith). The fact decides the kind; the ranking never does.
 *
 * Only what the seat can see
 * --------------------------
 * The bots read the whole board. A reason here never does:
 *
 * - a resource is read only on a hex the seat has explored, in its own land,
 *   and only when the seat can name it (`resourceIsVisibleTo`);
 * - an enemy is read only on a hex the seat sees now (`isVisibleTo`);
 * - a ranking may promote or drop a suggestion, and never writes words.
 *
 * The words
 * ---------
 * A reason is a list of parts. A text part may carry keyword refs (`ref`, the
 * describers' mark), so a surface draws it through `renderDescriptor` and a
 * name opens its Compendium entry. A figure part is a number, drawn in the
 * mono face; only the offer to buy has one, because the figures are its point.
 * `reasonText` is the plain reading for a label or a title.
 */

import SUGGESTION_DATA from '../../data/suggestions.json';
import type { SeatRanking } from '../ai/advisor';
import { BUILDING_IDS, buildingCategories, buildingDef, isWonder, isFortification } from '../sim/buildingData';
import { openedResource, workRadiusOf } from '../sim/cities';
import { improvementDef, improvementForResource } from '../sim/improvementData';
import { buildsImprovements } from '../sim/improvements';
import { leaderOpensUnit } from '../sim/leaderData';
import { mapRange, offsetToAxial, tileHex, tileIndex, wrappedDistance, type Tile } from '../sim/map';
import { type PurchasableItem, explainPurchaseCost, purchaseError } from '../sim/purchase';
import {
  type CityYieldKey,
  type ResourceId,
  resourceDef,
  resourceIsVisibleTo,
  resourceYield,
} from '../sim/resourceData';
import { RULES } from '../sim/rulesData';
import { type City, type GameState, type Player, type QueueItem, type Unit, citiesOf, cityReligion, playerById } from '../sim/state';
import { cityScopeAdmits, indefinite, ref, stripRefs } from '../sim/statecraft';
import { type OrderId, isOrderId, orderDef } from '../sim/statecraftData';
import { buildError, gatingTech, isUnlocked, researchExpansion, researchPlan } from '../sim/tech';
import { ALL_TECH_IDS, type TechId, isCharterTech, liveUnlocks, techColumn, techDef } from '../sim/techData';
import { type UnitDef, type UnitTypeId, UNIT_TYPE_IDS, isFieldSoldier, requiredResourcesOf, unitDef } from '../sim/unitData';
import { isExploredBy, isVisibleTo } from '../sim/visibility';
import { atWar } from '../sim/wars';
import type { BuildingId } from '../sim/buildingData';
import type { BuildingPreviewLine } from '../sim/yields/town';
import { explainBuildingPreview } from '../sim/yields/town';
import { charterOpening } from './charterTech';
import { YIELD_NAME } from './figures';

// --- the numbers -------------------------------------------------------------

/**
 * The limits and the show rule, from `data/suggestions.json`:
 *
 * - `chartLimit`: suggestions on the chart at once (three, the design's cap);
 * - `townLimit`: build suggestions in one town (two);
 * - `stepLimit`: the most technologies a hand-written fact may ask the player
 *   to research to reach its target, when no ranking is in hand;
 * - `enemyNear`: how many hexes from a town an enemy may stand and count as
 *   "near" it;
 * - `showRule`: with a ranking in hand, a suggestion shows only if its target
 *   is in the first `techTop` rows of the bots' research table, the first
 *   `buildTop` rows of its town's build table, or the first `buyTop` rows of
 *   the seat's purchases.
 */
export const SUGGESTION_RULES: {
  chartLimit: number;
  townLimit: number;
  stepLimit: number;
  enemyNear: number;
  showRule: { techTop: number; buildTop: number; buyTop: number };
} = SUGGESTION_DATA;

// --- the shapes --------------------------------------------------------------

export type SuggestionKind = 'arms' | 'growth' | 'economy' | 'learning';

/** The kinds in their fixed order: the order used when no ranking is in hand. */
export const SUGGESTION_KINDS: readonly SuggestionKind[] = ['arms', 'growth', 'economy', 'learning'];

/** Each kind's name, as a player reads it. */
export const KIND_WORDS: Record<SuggestionKind, string> = {
  arms: 'Arms',
  growth: 'Growth',
  economy: 'Economy',
  learning: 'Learning',
};

/** One part of a reason: words (which may hold keyword refs), or a figure. */
export type ReasonPart = { text: string } | { figure: string };

/** The facts a reason can state. One sentence shape for each. */
export type SuggestionFact =
  | 'resourceTech'
  | 'strongerSoldier'
  | 'charter'
  | 'newBuilding'
  | 'newWonder'
  | 'defence'
  | 'worker'
  | 'orderPays'
  | 'buildingAdds'
  | 'noDefender'
  | 'buy';

export interface TechSuggestion {
  kind: SuggestionKind;
  tech: TechId;
  fact: SuggestionFact;
  reason: readonly ReasonPart[];
}

export interface BuildSuggestion {
  kind: SuggestionKind;
  item: QueueItem;
  fact: SuggestionFact;
  reason: readonly ReasonPart[];
}

export interface BuySuggestion {
  kind: SuggestionKind;
  item: PurchasableItem;
  price: number;
  reason: readonly ReasonPart[];
}

export interface TownSuggestions {
  builds: BuildSuggestion[];
  buy: BuySuggestion | null;
}

/** A suggestion before it is chosen: the sort key the fixed order uses. */
interface Candidate<T> {
  value: T;
  kind: SuggestionKind;
  /** Lower first, compared in order. Only compared within one kind. */
  order: number[];
  /** Technologies still to research to reach the target. Zero for a build. */
  steps: number;
}

/** The plain reading of a reason, for a label, a title or a test. */
export function reasonText(reason: readonly ReasonPart[]): string {
  return reason.map((part) => ('figure' in part ? part.figure : stripRefs(part.text))).join('');
}

// --- the setting -------------------------------------------------------------

/** The browser's memory of the switch. Never in a save. */
export const SUGGESTIONS_KEY = 'magisterludi:suggestions:v1';

/** The half of `Storage` the switch uses, so a test can pass a map. */
export interface SuggestionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** On unless the player turned it off. A storage that throws reads as on. */
export function readSuggestionsOn(storage: SuggestionStorage): boolean {
  try {
    return storage.getItem(SUGGESTIONS_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Writes the switch. A storage that refuses keeps the choice for this page only. */
export function writeSuggestionsOn(storage: SuggestionStorage, on: boolean): void {
  try {
    storage.setItem(SUGGESTIONS_KEY, on ? 'on' : 'off');
  } catch {
    // The page keeps its own copy (main.ts); nothing else to do.
  }
}

// --- when the ranking must be asked again ------------------------------------

/**
 * What the bots' ranking for this seat depends on that a command can change:
 * the turn, the seat, the research, the treasury, the towns and their queues,
 * and the number of the seat's pieces. A move or a hover changes none of it,
 * so the ranking is asked again only after research is chosen, a build is
 * queued or bought, or the turn ends.
 */
export function rankingKey(state: GameState, seat: number): string {
  const player = playerById(state, seat);
  if (player === undefined) return `${state.turn}|${seat}|none`;
  const towns = citiesOf(state, seat)
    .map((city) => `${city.id}:${city.buildings.length}:${city.queue.map((item) => `${item.kind[0]}${item.id}`).join(',')}`)
    .join(';');
  const pieces = state.units.reduce((count, unit) => count + (unit.ownerId === seat ? 1 : 0), 0);
  const plan = researchPlan(player).join(',');
  return [state.turn, seat, player.techsResearched.length, plan, Math.floor(player.gold), pieces, towns].join('|');
}

/**
 * The ranking, when it is about this seat and this turn; otherwise `null`. A
 * ranking from earlier in the same turn is still used after a command, until
 * the fresh one arrives (see `src/ui/suggestionRanker.ts`).
 */
export function rankingFor(ranking: SeatRanking | null, state: GameState, seat: number): SeatRanking | null {
  if (ranking === null || ranking.turn !== state.turn || ranking.seat !== seat) return null;
  return ranking;
}

// --- the seat's view ---------------------------------------------------------

/** A resource in the seat's land that nothing opens yet. */
interface LandResource {
  tile: Tile;
  city: City;
  resource: ResourceId;
  improvement: NonNullable<ReturnType<typeof improvementForResource>>;
  /** The technology the improvement needs, or `null` when it needs none. */
  tech: TechId | null;
  /** Inside the seat's borders. A hex in reach but not yet owned is `false`. */
  owned: boolean;
}

/** What one reading knows about the seat, gathered once. */
interface SeatView {
  state: GameState;
  seat: number;
  player: Player;
  land: LandResource[];
  /** Resources the seat holds open somewhere in its land. */
  opened: Set<ResourceId>;
  /** The strongest soldier the seat can train now, or `null` for none. */
  best: { unit: UnitTypeId; strength: number } | null;
}

function seatView(state: GameState, seat: number): SeatView | null {
  const player = playerById(state, seat);
  if (player === undefined || player.eliminated || player.barbarian) return null;
  const cities = new Map(state.cities.map((city) => [city.id, city]));
  const cityHexes = new Set(state.cities.map((city) => `${city.col},${city.row}`));
  const land: LandResource[] = [];
  const opened = new Set<ResourceId>();
  const seen = new Set<number>();
  const consider = (tile: Tile, city: City, owned: boolean): void => {
    const index = tileIndex(state.map, tile.col, tile.row);
    if (seen.has(index)) return;
    seen.add(index);
    const resource = tile.resource;
    if (resource === undefined) return;
    // The seat's own eyes: explored, and a resource it can name.
    if (!isExploredBy(state, seat, tile.col, tile.row)) return;
    if (!resourceIsVisibleTo(resource, player.techsResearched)) return;
    if (owned && openedResource(state, tile, seat) !== null) {
      opened.add(resource);
      return;
    }
    if (cityHexes.has(`${tile.col},${tile.row}`)) return;
    if (tile.improvement !== undefined) return;
    const improvement = improvementForResource(resource);
    if (improvement === null) return;
    land.push({ tile, city, resource, improvement, tech: improvementDef(improvement).requiresTech ?? null, owned });
  };
  // The seat's borders first.
  for (const tile of state.map.tiles) {
    const cityId = state.tileOwner[tileIndex(state.map, tile.col, tile.row)];
    if (cityId === null || cityId === undefined) continue;
    const city = cities.get(cityId);
    if (city === undefined || city.ownerId !== seat) continue;
    consider(tile, city, true);
  }
  // Then the hexes each town can come to work, which nobody owns yet. A young
  // capital owns one ring, and the resources a player plans around lie in the
  // two rings beyond it (the user, 2026-11-26: "The early game should probably
  // look at hexes in the three hex ring around my capital").
  for (const city of citiesOf(state, seat)) {
    for (const tile of mapRange(state.map, offsetToAxial(city.col, city.row), workRadiusOf(state, city))) {
      const cityId = state.tileOwner[tileIndex(state.map, tile.col, tile.row)];
      if (cityId !== null && cityId !== undefined) continue;
      consider(tile, city, false);
    }
  }
  const view: SeatView = { state, seat, player, land, opened, best: null };
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (!isFrontLine(def) || !resourcesHeld(view, def)) continue;
    if (!isUnlocked(state, seat, 'unit', id)) continue;
    if (view.best === null || def.combatStrength > view.best.strength) {
      view.best = { unit: id, strength: def.combatStrength };
    }
  }
  return view;
}

/** A soldier a town trains: a land fighter, in the game, built rather than bought. */
function isSoldierRow(def: UnitDef): boolean {
  return (
    isFieldSoldier(def) &&
    def.retired !== true &&
    def.awaitsTech !== true &&
    def.routeOnly !== true &&
    def.greatWork !== true &&
    def.purchase?.exclusive !== true
  );
}

/**
 * A soldier of the front line: one that fights hand to hand, on foot or
 * mounted. "A stronger soldier" compares these alone, because a bow or a
 * siege engine is stronger in a different way, and the sentence would not be
 * true of it.
 */
function isFrontLine(def: UnitDef): boolean {
  return isSoldierRow(def) && (def.modelClass === 'melee' || def.modelClass === 'mounted');
}

/** The resource a unit needs, held open somewhere in the seat's land. */
function resourcesHeld(view: SeatView, def: UnitDef): boolean {
  const needs = requiredResourcesOf(def);
  return needs.length === 0 || needs.some((resource) => view.opened.has(resource));
}

/** A unit that builds improvements: a Worker, and any later row like it. */
function buildsWorks(type: UnitTypeId): boolean {
  // `buildsImprovements` reads the piece's type and nothing else.
  return buildsImprovements({ type } as Unit);
}

// --- kinds --------------------------------------------------------------------

/** The kind a yield serves: food grows, gold and production are the economy, the rest is learning. */
function kindOfYield(key: CityYieldKey): SuggestionKind {
  if (key === 'food') return 'growth';
  if (key === 'production' || key === 'gold') return 'economy';
  return 'learning';
}

/** The largest of six yields, or `null` when none is above nought. Ties keep the table's order. */
function mainYield(yields: Partial<Record<CityYieldKey, number>>): CityYieldKey | null {
  let best: CityYieldKey | null = null;
  for (const key of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
    const amount = yields[key] ?? 0;
    if (amount > 0 && (best === null || amount > (yields[best] ?? 0))) best = key;
  }
  return best;
}

/**
 * A resource's kind: a luxury keeps towns happy and growing, a strategic
 * resource arms soldiers, and a bonus resource serves its largest yield once
 * improved.
 */
function kindOfResource(resource: ResourceId, improvement: LandResource['improvement']): SuggestionKind {
  const def = resourceDef(resource);
  if (def.kind === 'strategic') return 'arms';
  const own = resourceYield(resource);
  const added = improvementDef(improvement).yields as Partial<Record<CityYieldKey, number>>;
  const total: Partial<Record<CityYieldKey, number>> = {};
  for (const key of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
    total[key] = ((own as Partial<Record<CityYieldKey, number>>)[key] ?? 0) + (added[key] ?? 0);
  }
  const key = mainYield(total);
  return key === null ? 'growth' : kindOfYield(key);
}

/**
 * What a set of resource hexes pays once improved: each hex's own yields and
 * its improvement's, summed. Used only to choose a resource fact's label (the
 * kind whose hexes pay most). The order of the suggestions is the bots' own
 * (the user's ruling of 2026-11-26, `docs/flags.md`, "The bots' technology
 * valuation").
 */
function landValue(entries: readonly LandResource[]): number {
  let total = 0;
  for (const entry of entries) {
    const own = resourceYield(entry.resource) as Partial<Record<CityYieldKey, number>>;
    const added = improvementDef(entry.improvement).yields as Partial<Record<CityYieldKey, number>>;
    for (const key of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
      total += (own[key] ?? 0) + (added[key] ?? 0);
    }
  }
  return total;
}

/** A building's kind, read off its own row: a wall is arms, otherwise its largest yield. */
function kindOfBuilding(id: BuildingId): SuggestionKind | null {
  const def = buildingDef(id);
  if (isFortification(id)) return 'arms';
  const key = mainYield(def);
  if (key !== null) return kindOfYield(key);
  return (def.happiness ?? 0) > 0 ? 'growth' : null;
}

// --- names ---------------------------------------------------------------------

function techName(id: TechId): string {
  return ref('tech', id, techDef(id).name);
}

function unitName(id: UnitTypeId): string {
  return ref('unit', id, unitDef(id).name);
}

function buildingName(id: BuildingId): string {
  return ref(isWonder(id) ? 'wonder' : 'building', id, buildingDef(id).name);
}

function aBuilding(id: BuildingId): string {
  const name = buildingDef(id).name;
  if (isWonder(id) || /^the /i.test(name)) return buildingName(id);
  return `${buildingDef(id).article ?? indefinite(name)} ${buildingName(id)}`;
}

function resourceName(id: ResourceId): string {
  return ref('resource', id, resourceDef(id).name);
}

function improvementName(id: LandResource['improvement']): string {
  return ref('improvement', id, improvementDef(id).name);
}

/** "Sinope's land holds Olives." or "Your land holds Olives and Cotton." */
function landWords(entries: readonly LandResource[]): string {
  const names: ResourceId[] = [];
  for (const entry of entries) if (!names.includes(entry.resource)) names.push(entry.resource);
  const named = names.slice(0, 2).map(resourceName);
  const more = names.length > 2 ? ' and other resources' : '';
  const towns = new Set(entries.map((entry) => entry.city.id));
  const town = towns.size === 1 ? entries[0]!.city.name : null;
  // Words for land the town owns, and other words for a hex it has yet to claim.
  if (entries.every((entry) => entry.owned)) {
    return `${town === null ? 'Your land' : `${town}'s land`} holds ${named.join(' and ')}${more}.`;
  }
  return `${town === null ? 'Your towns have' : `${town} has`} ${named.join(' and ')}${more} within reach.`;
}

// --- the technologies ------------------------------------------------------------

/** Every technology the seat could aim at, with the road to it. */
function openRoads(view: SeatView): { tech: TechId; road: TechId[] }[] {
  // A technology in the plan, or being researched, stays: a suggestion stays
  // while its fact holds (the user's ruling of 2026-11-26).
  const { state, seat, player } = view;
  const roads: { tech: TechId; road: TechId[] }[] = [];
  for (const tech of ALL_TECH_IDS) {
    if (player.techsResearched.includes(tech)) continue;
    // A charter technology is the seat's only when it holds the charter.
    if (isCharterTech(tech) && !player.charteredTechs.includes(tech)) continue;
    const road = researchExpansion(state, seat, tech);
    if (road.length === 0) continue;
    roads.push({ tech, road });
  }
  return roads;
}

/** The soldiers this technology itself opens for the seat (not its prerequisites). */
function soldiersOpenedBy(view: SeatView, tech: TechId, road: readonly TechId[]): UnitTypeId[] {
  const { state, seat, player } = view;
  const earlier = road.slice(0, -1);
  const reaches = (column: number, techs: readonly TechId[]): boolean =>
    techs.some((id) => !isCharterTech(id) && techColumn(id) >= column);
  const opened: UnitTypeId[] = [];
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (!isFrontLine(def) || def.unlockedByCard === true) continue;
    if (!resourcesHeld(view, def)) continue;
    if (isUnlocked(state, seat, 'unit', id)) continue;
    const gate = gatingTech('unit', id);
    if (def.unlockedByLeader === true) {
      if (!leaderOpensUnit(player.leader, id)) continue;
      if (gate === null) {
        const column = def.column ?? 1;
        const columns = player.techsResearched.filter((held) => !isCharterTech(held));
        if (reaches(column, [tech]) && !reaches(column, earlier) && !reaches(column, columns)) opened.push(id);
        continue;
      }
    }
    if (gate === tech) opened.push(id);
  }
  return opened;
}

/** The hand-written facts for every technology the seat could aim at. */
function techCandidates(view: SeatView, roads: readonly { tech: TechId; road: TechId[] }[]): Candidate<TechSuggestion>[] {
  const { player } = view;
  const out: Candidate<TechSuggestion>[] = [];
  const roster = (tech: TechId): number => ALL_TECH_IDS.indexOf(tech);

  for (const { tech, road } of roads) {
    const steps = road.length;

    // A stronger soldier than the best the seat can train now.
    const best = view.best;
    let strongest: UnitTypeId | null = null;
    for (const id of soldiersOpenedBy(view, tech, road)) {
      const strength = unitDef(id).combatStrength;
      if (strength <= (best?.strength ?? 0)) continue;
      if (strongest === null || strength > unitDef(strongest).combatStrength) strongest = id;
    }
    if (strongest !== null) {
      const own = unitDef(strongest).unlockedByLeader === true;
      const than = best === null ? 'stronger than any soldier you can train now' : `stronger than your ${unitName(best.unit)}`;
      const text = own
        ? `${techName(tech)} opens the ${unitName(strongest)}, your own soldier, ${than}.`
        : `${techName(tech)} gives the ${unitName(strongest)}, a soldier ${than}.`;
      out.push({
        value: { kind: 'arms', tech, fact: 'strongerSoldier', reason: [{ text }] },
        kind: 'arms',
        order: [-unitDef(strongest).combatStrength, steps, roster(tech)],
        steps,
      });
    }

    // A resource in the seat's land that this technology lets a Worker improve.
    const entries = view.land.filter((entry) => entry.tech === tech);
    if (entries.length > 0) {
      // Every hex the technology opens counts, and the label is the kind
      // whose hexes pay the most together.
      const shown = entries;
      const worth = new Map<SuggestionKind, number>();
      for (const entry of entries) {
        const each = kindOfResource(entry.resource, entry.improvement);
        worth.set(each, (worth.get(each) ?? 0) + landValue([entry]));
      }
      const kind = SUGGESTION_KINDS.reduce((best, each) => ((worth.get(each) ?? -1) > (worth.get(best) ?? -1) ? each : best));
      const works = [...new Set(shown.map((entry) => entry.improvement))];
      const work =
        works.length === 1
          ? `build ${indefinite(improvementDef(works[0]!).name)} ${improvementName(works[0]!)} there`
          : 'improve them';
      out.push({
        value: {
          kind,
          tech,
          fact: 'resourceTech',
          reason: [{ text: `${landWords(shown)} ${techName(tech)} lets a Worker ${work}.` }],
        },
        kind,
        order: [steps, roster(tech)],
        steps,
      });
    }

    // A charter the seat holds: its technology is the seat's alone, at a lower price.
    if (isCharterTech(tech)) {
      const opener = charterOpening(tech, player);
      if (opener !== null && player.statecraft.orders.includes(opener)) {
        const percent = RULES.research.charterCostPercent;
        const price = percent === 50 ? 'half the usual price' : percent < 100 ? 'less than the usual price' : 'the usual price';
        out.push({
          value: {
            kind: 'learning',
            tech,
            fact: 'charter',
            reason: [{ text: `You hold ${ref('order', opener, orderDef(opener).name)}. ${techName(tech)} is yours alone, and costs you ${price}.` }],
          },
          kind: 'learning',
          order: [steps, roster(tech)],
          steps,
        });
      }
    }
  }
  return out;
}

/**
 * The general facts, asked only of the bots' first choice when no hand-written
 * fact covers it: a building no town of the seat has, or a wonder nobody has
 * finished. Both are things the empire can use the turn the technology lands.
 */
function generalTechCandidate(view: SeatView, tech: TechId, steps: number): Candidate<TechSuggestion> | null {
  const { state, seat } = view;
  const towns = citiesOf(state, seat);
  for (const id of liveUnlocks(tech).buildings) {
    if (gatingTech('building', id) !== tech) continue;
    const kind = kindOfBuilding(id);
    if (kind === null) continue;
    // A building is a reason only if a town of the seat could stand it: the
    // site (a coast for a Lighthouse) and, for a Cathedral, a town that
    // follows a religion. An inland empire was told to learn Sailing for a
    // Lighthouse it could never build (the user, 2026-11-26).
    const def = buildingDef(id);
    const fits = towns.some(
      (city) =>
        (def.requiresSite === undefined || cityScopeAdmits(state, city, def.requiresSite)) &&
        (def.requiresReligion !== true || cityReligion(city) !== null),
    );
    if (!fits) continue;
    if (isWonder(id)) {
      if (state.wonders.some((claim) => claim.building === id)) continue;
      return {
        value: {
          kind,
          tech,
          fact: 'newWonder',
          reason: [{ text: `${techName(tech)} lets your towns build ${buildingName(id)}, a wonder.` }],
        },
        kind,
        order: [steps],
        steps,
      };
    }
    if (towns.some((city) => city.buildings.includes(id))) continue;
    return {
      value: {
        kind,
        tech,
        fact: 'newBuilding',
        reason: [{ text: `${techName(tech)} lets your towns build ${aBuilding(id)}. None of them has one yet.` }],
      },
      kind,
      order: [steps],
      steps,
    };
  }
  return null;
}

/**
 * **The technologies to suggest**, best first, at most `chartLimit`.
 *
 * With no ranking: the hand-written facts within `stepLimit` steps, in the
 * fixed order of kinds. With a ranking: the facts whose technology is in the
 * first `techTop` rows of the bots' table, plus the bots' first choice if a
 * general fact covers it, ordered by the bots' score. Either way at most one
 * of each technology, and nothing when nothing passes.
 */
export function techSuggestions(state: GameState, seat: number, ranking: SeatRanking | null = null): TechSuggestion[] {
  const view = seatView(state, seat);
  if (view === null) return [];
  const roads = openRoads(view);
  const candidates = techCandidates(view, roads);
  const rule = SUGGESTION_RULES;
  const ranked = rankingFor(ranking, state, seat);
  if (ranked === null) {
    return choose(candidates.filter((candidate) => candidate.steps <= rule.stepLimit), rule.chartLimit, null, (value) => value.tech);
  }
  const place = new Map(ranked.techs.map((row, index) => [row.tech, { index, score: row.score }]));
  // Every fact must be near the top of the bots' table. The bots price the
  // improvements a technology opens on the seat's land themselves, so a
  // resource fact has no rule of its own (the user's ruling of 2026-11-26).
  const shown = candidates.filter(
    (candidate) => (place.get(candidate.value.tech)?.index ?? Infinity) < rule.showRule.techTop,
  );
  const first = ranked.techs[0]?.tech;
  if (first !== undefined && !candidates.some((candidate) => candidate.value.tech === first)) {
    const road = roads.find((entry) => entry.tech === first);
    const general = road === undefined ? null : generalTechCandidate(view, first, road.road.length);
    if (general !== null) shown.push(general);
  }
  return choose(shown, rule.chartLimit, (value) => place.get(value.tech)?.score ?? -Infinity, (value) => value.tech);
}

/**
 * Picks at most `limit`, one of each target.
 *
 * With `score`, best score first, ties by the fixed order. Without, the fixed
 * order: the kinds in `SUGGESTION_KINDS` order, then each fact's own order.
 */
function choose<T>(
  candidates: readonly Candidate<T>[],
  limit: number,
  score: ((value: T) => number) | null,
  target: (value: T) => string,
): T[] {
  const fixed = (a: Candidate<T>, b: Candidate<T>): number => {
    const kinds = SUGGESTION_KINDS.indexOf(a.kind) - SUGGESTION_KINDS.indexOf(b.kind);
    if (kinds !== 0) return kinds;
    for (let index = 0; index < Math.max(a.order.length, b.order.length); index += 1) {
      const difference = (a.order[index] ?? 0) - (b.order[index] ?? 0);
      if (difference !== 0) return difference;
    }
    return 0;
  };
  const sorted = [...candidates].sort((a, b) => {
    if (score !== null) {
      const difference = score(b.value) - score(a.value);
      if (difference !== 0 && !Number.isNaN(difference)) return difference;
    }
    return fixed(a, b);
  });
  // The strongest first, whatever their kinds: two luxuries beside a capital
  // are two Economy suggestions, and both are worth showing. The kind is a
  // label on a suggestion, not a place it competes for (the user, 2026-11-26:
  // "give the strongest suggestions, and then label the suggestion with it's
  // highest value yield").
  const chosen: T[] = [];
  const targets = new Set<string>();
  for (const candidate of sorted) {
    if (chosen.length >= limit) break;
    if (targets.has(target(candidate.value))) continue;
    targets.add(target(candidate.value));
    chosen.push(candidate.value);
  }
  return chosen;
}

// --- a town ------------------------------------------------------------------

/** The key a build row is compared by: "unit:worker", "building:granary". */
export function itemKey(item: { kind: string; id: string }): string {
  return `${item.kind}:${item.id}`;
}

/** Does the Order's own row name this building, or the category it belongs to? */
function orderNamesBuilding(order: OrderId, id: BuildingId): boolean {
  const row = JSON.stringify(orderDef(order).effects ?? []);
  return row.includes(`"${id}"`) || buildingCategories(id).some((kind) => row.includes(`"category":"${kind}"`));
}

/** The seat's soldiers standing in the town. */
function hasDefender(state: GameState, city: City): boolean {
  return state.units.some(
    (unit) => unit.ownerId === city.ownerId && unit.col === city.col && unit.row === city.row && isFieldSoldier(unitDef(unit.type)),
  );
}

/** The nearest enemy soldier the seat can see within `enemyNear` hexes of the town, or `null`. */
function enemyInSight(state: GameState, seat: number, city: City): Unit | null {
  const centre = state.map.tiles[tileIndex(state.map, city.col, city.row)];
  if (centre === undefined) return null;
  let nearest: { unit: Unit; distance: number } | null = null;
  for (const unit of state.units) {
    if (unit.ownerId === seat || !atWar(state, seat, unit.ownerId)) continue;
    if (!isFieldSoldier(unitDef(unit.type))) continue;
    if (!isVisibleTo(state, seat, unit.col, unit.row)) continue;
    const tile = state.map.tiles[tileIndex(state.map, unit.col, unit.row)];
    if (tile === undefined) continue;
    const distance = wrappedDistance(state.map, tileHex(centre), tileHex(tile));
    if (distance > SUGGESTION_RULES.enemyNear) continue;
    if (nearest === null || distance < nearest.distance) nearest = { unit, distance };
  }
  return nearest?.unit ?? null;
}

/** May this town start this row now? The queue's own gate. */
function queueable(state: GameState, seat: number, city: City, item: QueueItem): boolean {
  if (city.queue.some((queued) => queued.kind === item.kind && queued.id === item.id)) return false;
  return buildError(state, seat, item.kind, item.id, city) === null;
}

/** The strongest soldier this town can start now, the cheaper row on a tie. */
function strongestQueueable(view: SeatView, city: City): UnitTypeId | null {
  let best: UnitTypeId | null = null;
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (!isSoldierRow(def)) continue;
    if (!queueable(view.state, view.seat, city, { kind: 'unit', id })) continue;
    if (best === null || def.combatStrength > unitDef(best).combatStrength) best = id;
  }
  return best;
}

/** The builders the seat has, and the ones its towns are making. */
function builderCount(state: GameState, seat: number): number {
  let count = 0;
  for (const unit of state.units) if (unit.ownerId === seat && buildsImprovements(unit)) count += 1;
  for (const city of citiesOf(state, seat)) {
    for (const item of city.queue) if (item.kind === 'unit' && buildsWorks(item.id)) count += 1;
  }
  return count;
}

/** The hand-written facts for one town. */
function townCandidates(
  view: SeatView,
  city: City,
  preview: (id: BuildingId) => readonly BuildingPreviewLine[],
): Candidate<BuildSuggestion>[] {
  const { state, seat } = view;
  const out: Candidate<BuildSuggestion>[] = [];

  // A town with no defender and an enemy the seat can see near it.
  if (!hasDefender(state, city)) {
    const enemy = enemyInSight(state, seat, city);
    const soldier = enemy === null ? null : strongestQueueable(view, city);
    if (enemy !== null && soldier !== null) {
      const who = playerById(state, enemy.ownerId)?.barbarian === true ? 'a barbarian' : 'an enemy';
      out.push({
        value: {
          kind: 'arms',
          item: { kind: 'unit', id: soldier },
          fact: 'defence',
          reason: [{ text: `${city.name} has no defender, and ${who} ${unitName(enemy.type)} stands near it.` }],
        },
        kind: 'arms',
        order: [0],
        steps: 0,
      });
    }
  }

  // A resource in this town's land that a Worker could improve now, and no Worker.
  const ready = view.land.filter(
    // A Worker can only improve a hex inside the borders.
    (entry) => entry.owned && entry.city.id === city.id && (entry.tech === null || view.player.techsResearched.includes(entry.tech)),
  );
  if (ready.length > 0 && builderCount(state, seat) === 0) {
    const worker = UNIT_TYPE_IDS.find((id) => buildsWorks(id) && queueable(state, seat, city, { kind: 'unit', id }));
    if (worker !== undefined) {
      const first = ready[0]!;
      const kind = kindOfResource(first.resource, first.improvement);
      const workName = improvementDef(first.improvement).name;
      out.push({
        value: {
          kind,
          item: { kind: 'unit', id: worker },
          fact: 'worker',
          reason: [{
            text:
              `${resourceName(first.resource)} in ${city.name}'s land has no ${improvementName(first.improvement)}, ` +
              `and you have no ${unitName(worker)} to build ${workName.endsWith('s') ? 'them' : 'one'}.`,
          }],
        },
        kind,
        order: [0],
        steps: 0,
      });
    }
  }

  // A seated Order that pays for a building this town has not built.
  for (const id of buildingsWorthAsking(state, seat, city)) {
    if (isWonder(id)) continue;
    for (const line of preview(id)) {
      if (line.card === undefined || !isOrderId(line.card)) continue;
      const key = mainYield(line);
      if (key === null) continue;
      out.push({
        value: {
          kind: kindOfYield(key),
          item: { kind: 'building', id },
          fact: 'orderPays',
          reason: [{
            // "Adds food to a town with a Stable" is true only when the Order's
            // own row names the building or its category. An Order that pays
            // for something the building raises (The Kermis pays for spare
            // happiness, and a Stable gives happiness) gets the plainer words.
            text: orderNamesBuilding(line.card, id)
              ? `Your Order ${ref('order', line.card, orderDef(line.card).name)} adds ${YIELD_NAME[key]} ` +
                `to a town with ${aBuilding(id)}, and ${city.name} has none.`
              : `${capitalise(aBuilding(id))} in ${city.name} would raise the ${YIELD_NAME[key]} ` +
                `your Order ${ref('order', line.card, orderDef(line.card).name)} pays there.`,
          }],
        },
        kind: kindOfYield(key),
        order: [-(line[key] ?? 0)],
        steps: 0,
      });
      break;
    }
  }
  return out;
}

/** The buildings this town may start now and has not queued. */
function buildingsWorthAsking(state: GameState, seat: number, city: City): BuildingId[] {
  const out: BuildingId[] = [];
  for (const id of BUILDING_IDS) {
    if (city.buildings.includes(id) || buildingDef(id).retired === true) continue;
    if (!queueable(state, seat, city, { kind: 'building', id })) continue;
    out.push(id);
  }
  return out;
}

/** The general facts, asked only of the bots' first row for a town with no hand-written fact. */
function generalTownCandidate(
  view: SeatView,
  city: City,
  item: QueueItem,
  preview: (id: BuildingId) => readonly BuildingPreviewLine[],
): Candidate<BuildSuggestion> | null {
  const { state, seat } = view;
  if (!queueable(state, seat, city, item)) return null;
  if (item.kind === 'building') {
    const total: Partial<Record<CityYieldKey, number>> = {};
    for (const line of preview(item.id)) {
      for (const key of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
        total[key] = (total[key] ?? 0) + line[key];
      }
    }
    const key = mainYield(total);
    if (key === null) return null;
    return {
      value: {
        kind: kindOfYield(key),
        item,
        fact: 'buildingAdds',
        reason: [{ text: `${capitalise(aBuilding(item.id))} would add ${YIELD_NAME[key]} in ${city.name}.` }],
      },
      kind: kindOfYield(key),
      order: [0],
      steps: 0,
    };
  }
  if (item.kind === 'unit' && isSoldierRow(unitDef(item.id)) && !hasDefender(state, city)) {
    return {
      value: { kind: 'arms', item, fact: 'noDefender', reason: [{ text: `${city.name} has no defender.` }] },
      kind: 'arms',
      order: [1],
      steps: 0,
    };
  }
  return null;
}

/** "a Library" → "A Library", leaving a keyword mark's insides alone. */
function capitalise(text: string): string {
  return text.length === 0 ? text : `${text[0]!.toUpperCase()}${text.slice(1)}`;
}

/**
 * **What to build in this town, and what to buy**, best first.
 *
 * `preview` is the city panel's kept building preview, so the list and the
 * suggestions read one answer (the panel asks for it anyway). Without one the
 * simulation's own `explainBuildingPreview` is asked.
 */
export function townSuggestions(
  state: GameState,
  seat: number,
  city: City,
  ranking: SeatRanking | null = null,
  preview: (id: BuildingId) => readonly BuildingPreviewLine[] = (id) => explainBuildingPreview(state, city, id),
): TownSuggestions {
  const none: TownSuggestions = { builds: [], buy: null };
  if (city.ownerId !== seat || city.puppet === true) return none;
  const view = seatView(state, seat);
  if (view === null) return none;
  const candidates = townCandidates(view, city, preview);
  const rule = SUGGESTION_RULES;
  const ranked = rankingFor(ranking, state, seat);
  let builds: BuildSuggestion[];
  if (ranked === null) {
    builds = choose(candidates, rule.townLimit, null, (value) => itemKey(value.item));
  } else {
    const rows = ranked.towns.find((town) => town.cityId === city.id)?.builds ?? [];
    const place = new Map(rows.map((row, index) => [itemKey(row.item), { index, score: row.score }]));
    const shown = candidates.filter((candidate) => (place.get(itemKey(candidate.value.item))?.index ?? Infinity) < rule.showRule.buildTop);
    const first = rows[0]?.item;
    if (first !== undefined && !candidates.some((candidate) => itemKey(candidate.value.item) === itemKey(first))) {
      const general = generalTownCandidate(view, city, first, preview);
      if (general !== null) shown.push(general);
    }
    builds = choose(shown, rule.townLimit, (value) => place.get(itemKey(value.item))?.score ?? -Infinity, (value) => itemKey(value.item));
  }
  return { builds, buy: buySuggestion(view, city, builds, ranked) };
}

/**
 * **One offer to buy**: the first build suggestion the treasury can pay for
 * now. With a ranking, it must also be in the first `buyTop` rows of the
 * seat's purchases. Without one, only a town with no defender and an enemy in
 * sight is offered a purchase, because the turn it saves is the point.
 */
function buySuggestion(
  view: SeatView,
  city: City,
  builds: readonly BuildSuggestion[],
  ranked: SeatRanking | null,
): BuySuggestion | null {
  const { state, seat, player } = view;
  for (const build of builds) {
    if (build.item.kind === 'project') continue;
    const item: PurchasableItem = build.item.kind === 'unit' ? { kind: 'unit', id: build.item.id } : { kind: 'building', id: build.item.id };
    if (ranked === null) {
      if (build.fact !== 'defence') continue;
    } else {
      const top = ranked.buys.slice(0, SUGGESTION_RULES.showRule.buyTop);
      if (!top.some((row) => row.cityId === city.id && itemKey(row.item) === itemKey(item))) continue;
    }
    if (purchaseError(state, seat, city.id, item, 'gold') !== null) continue;
    const price = explainPurchaseCost(state, seat, city.id, item, 'gold');
    if (price === null) continue;
    const name = item.kind === 'unit' ? unitName(item.id) : buildingName(item.id);
    const plain = item.kind === 'unit' ? unitDef(item.id).name : buildingDef(item.id).name;
    const article = item.kind === 'building' && (isWonder(item.id) || /^the /i.test(plain)) ? '' : 'the ';
    return {
      kind: build.kind,
      item,
      price: price.total,
      reason: [
        { text: 'You hold ' },
        { figure: String(Math.floor(player.gold)) },
        { text: ` gold, and ${article}${name} costs ` },
        { figure: String(price.total) },
        { text: ' gold. Bought now, it is ready this turn.' },
      ],
    };
  }
  return null;
}

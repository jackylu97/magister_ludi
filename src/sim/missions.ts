/**
 * **Missions** (`docs/plans/missions-2026-12-23.md`): the readers.
 *
 * A mission is what an apostle or a prophet leaves in a town. It opens some
 * turns after the preacher arrives, and from then on it presses its religion on
 * that town every turn. While the town follows the religion, a mission in
 * another empire's town also pays the empire that sent it.
 *
 * The record is `City.missions`, and it holds the turn the mission opens on as
 * an absolute turn, so nothing here counts down. The writers are in
 * `missionErrands.ts`. This file only reads, so the tide (`religion.ts`) and
 * the empire's yields (`yields/empire.ts`) can both import it without a cycle.
 */

import { allyBy } from './pacts';
import { RULES } from './rulesData';
import { type City, type GameState, type Mission, type ReligionId, cityReligion } from './state';
import { alliancePayTimes, cardPressureRule } from './statecraft/evaluator';
import { atWar } from './wars';

/** The mission of this religion in this town, open or not. A town holds at most one of each religion. */
export function missionOf(city: City, religion: ReligionId): Mission | undefined {
  return city.missions?.find((one) => one.religion === religion);
}

/** Has this mission opened? Before that it presses nothing and pays nothing. */
export function missionIsOpen(state: GameState, mission: Mission): boolean {
  return state.turn >= mission.opensTurn;
}

/** How many turns until this mission opens. Nought once it is open. */
export function missionTurnsLeft(state: GameState, mission: Mission): number {
  return Math.max(0, mission.opensTurn - state.turn);
}

/**
 * How many turns a new mission of this empire takes to open. A card may shorten
 * it. It is asked once, when the preacher arrives, and written into the record
 * as an absolute turn, so a card taken later does not change a mission that is
 * already waiting.
 */
export function missionOpenTurns(state: GameState, playerId: number): number {
  const left = RULES.religion.missionOpenTurns + cardPressureRule(state, playerId, 'missionOpenTurns');
  // The Apostolic Camera's half, of what the other cards leave.
  const percent = 100 + cardPressureRule(state, playerId, 'missionOpenPercent');
  return Math.max(1, Math.ceil((left * percent) / 100));
}

/**
 * What an open mission of this empire presses on this town each turn. In
 * another empire's town the sender's cards may raise it.
 */
export function missionPressure(state: GameState, playerId: number, city: City): number {
  const percent = city.ownerId === playerId ? 0 : cardPressureRule(state, playerId, 'foreignMissionPercent');
  return Math.max(0, Math.floor((RULES.religion.missionStrength * (100 + percent)) / 100));
}

/**
 * **How many times a mission in a faith ally's town pays this empire.** The
 * alliance adds a part to the mission's own pay, and The Grand Alliance doubles
 * that part, so a mission that pays twice then pays three times.
 */
export function faithAllianceMultiple(state: GameState, playerId: number): number {
  return 1 + (RULES.pacts.faithMissionMultiple - 1) * alliancePayTimes(state, playerId);
}

/** What one mission pays its sender in a turn. */
export interface MissionPay {
  faith: number;
  culture: number;
}

/**
 * What a mission in this town pays while the town follows its religion, whether
 * or not it does so now. The list of towns prints this before the preacher sets
 * out. A mission in the sender's own town pays nothing.
 */
export function missionWage(state: GameState, playerId: number, city: City): MissionPay {
  if (city.ownerId === playerId) return { faith: 0, culture: 0 };
  const rules = RULES.religion;
  const faith =
    rules.missionFaith +
    cardPressureRule(state, playerId, 'missionFaith') +
    Math.floor(city.population / Math.max(1, rules.missionCitizensPerFaith));
  // A faith alliance with the town's owner.
  const times = allyBy(state, playerId, 'faith') === city.ownerId ? faithAllianceMultiple(state, playerId) : 1;
  return { faith: faith * times, culture: rules.missionCulture * times };
}

/**
 * What this mission pays this turn: its wage while it is open, the town follows
 * its religion, and its sender is not at war with the town's owner. Peace
 * brings the pay back, because the mission itself stays.
 */
export function missionPay(state: GameState, city: City, mission: Mission): MissionPay {
  const none = { faith: 0, culture: 0 };
  if (!missionIsOpen(state, mission)) return none;
  if (cityReligion(city) !== mission.religion) return none;
  if (city.ownerId !== mission.by && atWar(state, mission.by, city.ownerId)) return none;
  return missionWage(state, mission.by, city);
}

/** One of an empire's missions and the town it is in. */
export interface PlacedMission {
  city: City;
  mission: Mission;
}

/** Every mission this empire has sent, in `state.cities` order. */
export function missionsOf(state: GameState, playerId: number): PlacedMission[] {
  const out: PlacedMission[] = [];
  for (const city of state.cities) {
    for (const mission of city.missions ?? []) if (mission.by === playerId) out.push({ city, mission });
  }
  return out;
}

/** What all of an empire's missions pay this turn, and how many of them pay. */
export function explainMissionPay(state: GameState, playerId: number): MissionPay & { towns: number } {
  const total = { faith: 0, culture: 0, towns: 0 };
  for (const { city, mission } of missionsOf(state, playerId)) {
    const pay = missionPay(state, city, mission);
    if (pay.faith === 0 && pay.culture === 0) continue;
    total.faith += pay.faith;
    total.culture += pay.culture;
    total.towns += 1;
  }
  return total;
}

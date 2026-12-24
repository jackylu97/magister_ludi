/**
 * **The independent towns, as data** (`docs/plans/independent-towns-2026-12-23.md`).
 *
 * A row is a town: its name, the yield each envoy pays, and the bonus its
 * patron holds. The bonus is written in the card effect vocabulary, so
 * `liveEffects` reads it and the describers print it with no new code. The
 * numbers that every town shares are in `rules`.
 */

import INDEPENDENTS_JSON from '../../data/independents.json';
import { type BuildingId, isBuildingId } from './buildingData';
import type { CardEffect } from './statecraftData';
import { type UnitTypeId, isUnitTypeId } from './unitData';

/** Written out, because a town's id is also a `CardId`. Checked against the sheet below. */
export type IndependentId =
  | 'ragusa'
  | 'malacca'
  | 'kilwa'
  | 'chinguetti'
  | 'khiva'
  | 'siena'
  | 'kyoto'
  | 'varanasi'
  | 'echternach'
  | 'toledo';

/** The yields an envoy may pay. Food is left out: it would grow only the capital. */
export type EnvoyYield = 'gold' | 'science' | 'culture' | 'faith' | 'production';

export interface IndependentDef {
  name: string;
  /** What each envoy pays the player's capital each turn. */
  yield: EnvoyYield;
  /** The patron's bonus, in player prose. */
  text: string;
  effects: CardEffect[];
}

/** What a town is in one age. */
export interface IndependentAge {
  population: number;
  /** The unit that stands in the town. */
  centre: UnitTypeId;
  /** The unit that stands beside it. */
  outer: UnitTypeId;
}

export interface IndependentRules {
  /** The least distance from every start and from every other independent town. */
  minDistance: number;
  /** The distance from its nearest start that a site is scored toward. */
  preferredDistance: number;
  walls: BuildingId;
  /** What one envoy pays. */
  envoyYield: number;
  /** How many envoys a town's first patron needs. */
  firstPatronEnvoys: number;
  /** Turns between a finished quest and the next one. */
  questGapTurns: number;
  /** How near a camp must be for the town to ask for it. */
  campRange: number;
  /** A town asks for a technology in this many of the next columns. */
  techColumns: number;
  /** Turns without an attack before the town makes peace. */
  peaceTurns: number;
  color: string;
  /** One row for each age, first age first. A later age uses the last row. */
  ages: IndependentAge[];
}

const SHEET = INDEPENDENTS_JSON as unknown as {
  rules: IndependentRules;
  towns: Record<IndependentId, IndependentDef>;
};

export const INDEPENDENT_RULES: IndependentRules = SHEET.rules;
export const INDEPENDENT_IDS = Object.keys(SHEET.towns) as IndependentId[];

export function isIndependentId(value: unknown): value is IndependentId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SHEET.towns, value);
}

export function independentDef(id: IndependentId): IndependentDef {
  return SHEET.towns[id];
}

/** The row for an age. An age past the end of the table uses the last row. */
export function independentAge(age: number): IndependentAge {
  const { ages } = INDEPENDENT_RULES;
  return ages[Math.min(Math.max(1, age), ages.length) - 1]!;
}

const YIELDS: readonly string[] = ['gold', 'science', 'culture', 'faith', 'production'];
for (const id of INDEPENDENT_IDS) {
  const def = SHEET.towns[id];
  if (!YIELDS.includes(def.yield)) throw new Error(`independents.json: ${id} pays an unknown yield`);
  if (def.effects.length === 0) throw new Error(`independents.json: ${id} has no bonus`);
}
if (!isBuildingId(INDEPENDENT_RULES.walls)) throw new Error('independents.json: walls is not a building');
for (const age of INDEPENDENT_RULES.ages) {
  if (!isUnitTypeId(age.centre) || !isUnitTypeId(age.outer)) {
    throw new Error('independents.json: an age names an unknown unit');
  }
}

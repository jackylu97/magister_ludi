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
import { type ResourceId, isResourceId, resourceDef } from './resourceData';
import type { GameState } from './state';
import type { CardEffect } from './statecraftData';
import { type UnitTypeId, isUnitTypeId } from './unitData';

/** Written out, because a town's id is also a `CardId`. Checked against the sheet below. */
export type IndependentId =
  | 'malacca'
  | 'kilwa'
  | 'khiva'
  | 'siena'
  | 'kyoto'
  | 'toledo'
  | 'mohenjoDaro'
  | 'jingdezhen'
  | 'zurich'
  | 'bruges'
  | 'palmyra'
  | 'lalibela'
  | 'nalanda'
  | 'ife'
  | 'tlaxcala'
  | 'valletta'
  | 'antwerp'
  | 'bologna'
  | 'ferrara'
  | 'armagh'
  | 'novgorod'
  | 'visby'
  | 'kumasi'
  | 'hattusa'
  | 'akkad'
  | 'antananarivo';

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
  /** How many towns the map gets for each empire. The product is rounded to the nearest whole number. */
  townsPerEmpire: number;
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

// --- the resources a patron holds -------------------------------------------

/**
 * The luxury a row's bonus gives its patron (the `holdsLuxury` rule), or
 * `undefined`. Read off the row and not off the patron's live effects, because
 * an empire's holdings are asked for while that list is being built.
 */
function luxuryOf(def: IndependentDef): ResourceId | undefined {
  for (const effect of def.effects) {
    if (effect.kind === 'rule' && effect.rule === 'holdsLuxury') return effect.resource;
  }
  return undefined;
}

/**
 * **The luxuries this player has one copy of as a patron** (Jingdezhen's
 * porcelain), in the order the towns were placed. A change of patron is
 * announced (`settlePatron`), so a reading remembered on the economy clock or
 * the ground clock may ask this.
 */
export function patronLuxuries(state: GameState, playerId: number): ResourceId[] {
  const list: ResourceId[] = [];
  for (const town of state.independents ?? []) {
    if (town.patron !== playerId) continue;
    const id = luxuryOf(SHEET.towns[town.row]);
    if (id !== undefined) list.push(id);
  }
  return list;
}

/**
 * **Does a patronage give this player a copy of each strategic resource it does
 * not hold?** (Hattusa, the `holdsMissingStrategics` rule.) Which resources
 * those are is `netCopies`' question (`cities.ts`).
 */
export function patronLendsStrategics(state: GameState, playerId: number): boolean {
  return (state.independents ?? []).some(
    (town) =>
      town.patron === playerId &&
      SHEET.towns[town.row].effects.some(
        (effect) => effect.kind === 'rule' && effect.rule === 'holdsMissingStrategics',
      ),
  );
}

/** The town whose patron alone holds this luxury, or `undefined` for a luxury that the map can have. */
export function patronLuxuryTown(id: ResourceId): IndependentId | undefined {
  return LUXURY_TOWNS.get(id);
}

/** Kept, because every live deal is asked about it each time copies are counted. */
const LUXURY_TOWNS: ReadonlyMap<ResourceId, IndependentId> = new Map(
  INDEPENDENT_IDS.flatMap((row) => {
    const id = luxuryOf(SHEET.towns[row]);
    return id === undefined ? [] : [[id, row] as const];
  }),
);

/** The row for an age. An age past the end of the table uses the last row. */
export function independentAge(age: number): IndependentAge {
  const { ages } = INDEPENDENT_RULES;
  return ages[Math.min(Math.max(1, age), ages.length) - 1]!;
}

if (!(INDEPENDENT_RULES.townsPerEmpire > 0)) throw new Error('independents.json: townsPerEmpire must be above 0');
const YIELDS: readonly string[] = ['gold', 'science', 'culture', 'faith', 'production'];
for (const id of INDEPENDENT_IDS) {
  const def = SHEET.towns[id];
  if (!YIELDS.includes(def.yield)) throw new Error(`independents.json: ${id} pays an unknown yield`);
  if (def.effects.length === 0) throw new Error(`independents.json: ${id} has no bonus`);
  for (const effect of def.effects) {
    if (effect.kind !== 'rule' || effect.rule !== 'holdsLuxury') continue;
    if (!isResourceId(effect.resource) || resourceDef(effect.resource).kind !== 'luxury') {
      throw new Error(`independents.json: ${id} gives a luxury that does not exist`);
    }
  }
}
if (!isBuildingId(INDEPENDENT_RULES.walls)) throw new Error('independents.json: walls is not a building');
for (const age of INDEPENDENT_RULES.ages) {
  if (!isUnitTypeId(age.centre) || !isUnitTypeId(age.outer)) {
    throw new Error('independents.json: an age names an unknown unit');
  }
}

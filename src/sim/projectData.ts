/**
 * Typed access to the `projects` table in `data/buildings.json`.
 *
 * A **project** is the third thing a city's queue can hold. Since the user's
 * rulings of 2026-12-20 (`docs/plans/city-projects-2026-12-20.md`) a project
 * is built like a building: it has a production cost, it completes when the
 * town has paid that cost, and it leaves the queue. A town may build the same
 * project again later.
 *
 * On completion a project pays three things (`completeProject`, `cities.ts`):
 *
 *   1. a **burst** of its yield: the cost the town paid times the row's
 *      `burst.multiple`, floored once;
 *   2. **renown**: the cost paid times `production.projects.renownShare` in
 *      `data/rules.json`, floored once, toward the row's `renownFamily`, or
 *      toward no family when the row names none;
 *   3. a **ten-turn effect** on the town: the row's `effects`, hung on
 *      `City.timed` with an absolute end turn. The same project does not stack
 *      in one town: completing it again starts its turns again.
 *
 * The cost is the same for every project and depends on the owner's research
 * age alone (`production.projects.hammersByAge`). No card or building changes it
 * in this build.
 *
 * The Great Work project is the exception and does not change. It is a row
 * that never completes: the town sends one of its yields to the Great Work
 * instead (`greatWork.ts`). It keeps its own flat `cost` and pays none of the
 * three things above.
 *
 * Why it lives in `buildings.json`
 * --------------------------------
 * That file holds what a city may put in its queue that is not a unit. A
 * project shares a building's vocabulary: a display name, a technology that
 * gates it (declared in `data/techs.json`'s `unlocks.projects`), and effects
 * written in the card vocabulary. The module is separate from
 * `buildingData.ts` because the types have little else in common.
 *
 * Why a project id is a card id
 * -----------------------------
 * The ten-turn effect is a list of ordinary `CardEffect`s on `City.timed`, so
 * the same evaluator that reads a rite reads it, and its happiness and its
 * yield appear as labelled lines in the existing explain lists (rule 5). A
 * timed effect names the card that hung it, so `ProjectId` is one of the id
 * spaces of `CardId` (`statecraftData.ts`), and `anyCardDef` answers a
 * project's name and effects.
 *
 * This module is a leaf. It imports types only, so `techData.ts` (which
 * imports `isProjectId`) does not form a cycle with it.
 */

import buildingsJson from '../../data/buildings.json';
import type { Family } from './greatPeopleData';
import type { CardEffect } from './statecraftData';

export type ProjectId = keyof typeof buildingsJson.projects;

/** The yields a project's burst may pay. Production is not one of them. */
export type ProjectYield = 'food' | 'gold' | 'science' | 'culture' | 'faith';

/** The yields a burst may pay, in table order. */
export const PROJECT_YIELDS: readonly ProjectYield[] = ['food', 'gold', 'science', 'culture', 'faith'];

/** What one completion of a project pays at once. */
export interface ProjectBurst {
  yield: ProjectYield;
  /** The burst is the cost paid times this, floored once. */
  multiple: number;
}

export interface ProjectDef {
  /**
   * The Great Work project (`greatWork.ts`). It never completes, and none of
   * the three completion payments below apply to it.
   */
  greatWork?: true;
  name: string;
  /**
   * The Great Work project's flat cost. The other projects have none: their
   * cost is the age table in `data/rules.json` (`projectCostAt`).
   */
  cost?: number;
  /** What a completion pays at once. Every project except the Great Work has one. */
  burst?: ProjectBurst;
  /**
   * The family of great people the completion's renown goes toward. Absent
   * means the renown goes to the pool and toward no family.
   */
  renownFamily?: Family;
  /**
   * The effect a completion hangs on its town for `effectTurns` turns, in the
   * card vocabulary. Read by the same evaluator that reads a rite.
   */
  effects?: CardEffect[];
  note: string;
}

interface ProjectTable {
  projects: Record<ProjectId, ProjectDef>;
}

const PROJECT_DATA: ProjectTable = buildingsJson as unknown as ProjectTable;

export const PROJECT_IDS = Object.keys(PROJECT_DATA.projects) as ProjectId[];

export function projectDef(id: ProjectId): ProjectDef {
  return PROJECT_DATA.projects[id];
}

/**
 * Runtime guard. Production queues arrive from save files and (eventually)
 * sockets, so a `ProjectId` may be any string at all — `isBuildingId`'s twin.
 */
export function isProjectId(value: unknown): value is ProjectId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(PROJECT_DATA.projects, value)
  );
}

/** Is this the Great Work project, which never completes? */
export function isGreatWorkProject(id: ProjectId): boolean {
  return projectDef(id).greatWork === true;
}

/**
 * What a project costs at a research age, read off the table in
 * `data/rules.json`. The Great Work project is its own flat row.
 *
 * The table is passed in because this module may not import the rules or the
 * tree at run time (see the module docblock). `projectCost` in `cities.ts` is
 * the reading every surface uses: it supplies the owner's age and the table.
 */
export function projectCostAt(id: ProjectId, age: number, hammersByAge: readonly number[]): number {
  const def = projectDef(id);
  if (def.greatWork === true) return def.cost ?? 0;
  if (hammersByAge.length === 0) return 0;
  const at = Math.min(hammersByAge.length, Math.max(1, Math.floor(age))) - 1;
  return hammersByAge[at] ?? 0;
}

/** The burst one completion pays for a cost paid, or `null` for a row with none. */
export function projectBurstFor(
  id: ProjectId,
  cost: number,
): { yield: ProjectYield; amount: number } | null {
  const burst = projectDef(id).burst;
  if (burst === undefined) return null;
  return { yield: burst.yield, amount: Math.floor(cost * burst.multiple) };
}

/**
 * The renown one completion pays for a cost paid, and the family it goes
 * toward (`null` for none). A Great Work row pays none.
 */
export function projectRenownFor(
  id: ProjectId,
  cost: number,
  share: number,
): { family: Family | null; amount: number } {
  const def = projectDef(id);
  if (def.greatWork === true) return { family: null, amount: 0 };
  return { family: def.renownFamily ?? null, amount: Math.floor(cost * share) };
}

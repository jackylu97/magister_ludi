/**
 * Typed access to the `projects` table in `data/buildings.json`.
 *
 * A **project** is the third thing a city's queue can hold, and the only one
 * that never finishes: it costs hammers like a building, completes like a
 * building, and then stays exactly where it stood so the city starts paying for
 * it again. That is the whole of Entry XXVI — *a queue is never idle* — and it
 * is why a project is a repeatable item rather than a mode the city is switched
 * into: everything the queue already knows how to do (price a row, estimate its
 * turns, overflow into the next item, be finished early by a chop) works on it
 * unchanged. The rate limiter is the queue chain's own stop: a settlement that
 * reaches a project pays it once and ends there (`settleProductionQueue`).
 *
 * Why it lives in `buildings.json`
 * --------------------------------
 * That file is not "the buildings" so much as *what a city may put in its
 * queue that is not a unit*, and a project shares a building's whole
 * vocabulary — a display name, a flat hammer cost, a technology that gates it
 * (declared forwards in `data/techs.json`'s `unlocks.projects`, exactly as a
 * building's is). A third data file would have bought a second `unlocks` key
 * and a second loader for one field's difference. The module is separate from
 * `buildingData.ts` because the *types* have nothing in common past the cost:
 * a building is a standing thing with yields, a project is a conversion.
 *
 * What a project pays, and why it is not a windfall
 * -------------------------------------------------
 * `pays` is a printed figure banked straight into the owner's pool the moment
 * the item completes. It deliberately does **not** go through Entry XVIII's
 * windfall path, and the reason is arithmetic rather than taste: the hammers a
 * project consumes were already staged on their way into the basket (Entry
 * XVII — city percentages, then the meter tiers, floored once, in
 * `collectYields`), so a payout that then rode the modifier pipeline a second
 * time would be charging one conversion two multiplications. A project is the
 * city's own exchange rate on hammers it has *already earned*: 20⚙ in, 5🪙 out,
 * and the number on the row is the number the treasury receives.
 *
 * Three of the four banks it may pay into are the ones nothing settles — gold,
 * science and faith all accumulate and are read where they lie.
 *
 * **Culture is the fourth, and it arrived by the door this docblock left open**
 * (Pageants, Code of Laws, `docs/history/tech-gifts.md` §7). `Player.culturePool` is a
 * *basket* whose filling is a draft (Entry XV), so a project paying it owes
 * `settleCultureWindfall` — and that is exactly how it joined: `payProject`
 * calls the wrapper, the way every other filler of that basket does, rather
 * than a field being added here and hoped over. It is entry 18 of the mid-turn
 * settlement register in CLAUDE.md by way of `settleProduction`, which already
 * stood there.
 */

import buildingsJson from '../../data/buildings.json';
export type ProjectId = keyof typeof buildingsJson.projects;

/**
 * What one completion of a project banks for its owner.
 *
 * Every field optional and every field read by `payProject` (`cities.ts`), so
 * a designer adding `"faith": 3` to a row needs no code at all. Food and
 * production are absent on purpose — production would be a project that pays
 * for itself, and food belongs to a basket with a settlement of its own
 * (`settleGrowthWindfall`).
 *
 * `culture` is the one voice here that is a **basket** rather than a bank, and
 * it is why `payProject` ends with `settleCultureWindfall`: a pool that fills is
 * a draft owed, and the wrapper is the one place that debt is paid.
 */
export interface ProjectPayout {
  gold?: number;
  science?: number;
  faith?: number;
  culture?: number;
}
export interface ProjectDef {
  /** Sends a selected city yield to the Great Work instead of converting production. */
  greatWork?: true;
  name: string;
  cost: number;
  pays: ProjectPayout;
  note: string;
}

interface ProjectTable {
  projects: Record<ProjectId, ProjectDef>;
}

const BASE_PROJECTS: ProjectTable = buildingsJson as unknown as ProjectTable;
const PROJECT_DATA = BASE_PROJECTS;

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

/**
 * "20⚙ → 5🪙", the rate a project trades at, said in the glyphs of the yields
 * it is between.
 *
 * Here rather than in the panel because it is a fact about the row and two
 * surfaces quote it (the build list's price and the hover card's headline), and
 * a second implementation is how a retuned cost stops matching its own label.
 * The glyphs are passed in, because `src/sim` may not know what a UI prints.
 */
export function projectRate(id: ProjectId, glyphs: Record<keyof ProjectPayout, string>): string {
  if (projectDef(id).greatWork === true) return 'Selected yield becomes Great Work points';
  const def = projectDef(id);
  const parts: string[] = [];
  for (const key of ['gold', 'science', 'faith', 'culture'] as const) {
    const amount = def.pays[key];
    if (amount !== undefined && amount !== 0) parts.push(`${amount}${glyphs[key]}`);
  }
  return parts.join(' · ');
}

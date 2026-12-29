/**
 * **What this seat's towns will raise in the next `priorities.buildPlanTurns`
 * turns**, in hammers a turn, so that a card that says "+30% toward buildings" is
 * worth the hammers it adds to those rows and to nothing else.
 *
 * The user's ruling of 2026-12-28 (`docs/flags.md`): *"Could we just apply the build
 * X faster cards towards it's priority ranking, and see the yields saved from those
 * cards?"* Before it, such a card was a share of a fixed 6 hammers in every town,
 * whatever the towns were building.
 *
 * Each town's own queue comes first, front to back. When it runs out:
 *
 *   · soldiers the army is short of, and a settler while the seat has ground for a
 *     town, shared between the towns by what each makes;
 *   · then the buildings and wonders the town may raise now, best worth for each
 *     hammer first, until a city project pays more. A wonder goes to the town that
 *     makes most, and only one town raises it.
 *
 * It is a forecast and not the build arm (`productionTable`, `bot.ts`), which folds
 * every row of every town and is far too dear to ask for a card.
 */
import { onContext } from './prices';
import type { ValueContext } from './value';
import { withGuard } from './decisionMemo';
import { levyReading } from './campaign';
import { BUILDING_IDS, type BuildingId, type ProductionCategory, isWonder } from '../sim/buildingData';
import { bestMeleeFor, buildingProductionCost, projectCost, unitProductionCost } from '../sim/cities';
import { PROJECT_IDS, type ProjectId } from '../sim/projectData';
import { townHoldsBuilding } from '../sim/statecraft/evaluator';
import { type City, type QueueItem, bankedTowardItem, citiesOf } from '../sim/state';
import { slateMemo } from '../sim/slate';
import { buildError } from '../sim/tech';
import { UNIT_TYPE_IDS, type UnitTypeId, isFieldSoldier, unitDef } from '../sim/unitData';


/** One row a town will put hammers into. */
export interface PlannedRow {
  city: City;
  category: ProductionCategory | 'project';
  unit?: UnitTypeId;
  building?: BuildingId;
  project?: ProjectId;
  /** Hammers a turn over the plan, before any bonus the plan is asked about. */
  hammers: number;
}

/** A building or wonder a town may raise now. */
interface OpenChoice {
  id: BuildingId;
  category: 'building' | 'wonder';
  /** The hammers it still needs. */
  owed: number;
  /** What it is worth for each hammer of its whole price. */
  pays: number;
}

/** A town with hammers left after its queue, its soldiers and its settler. */
interface OpenTown {
  city: City;
  left: number;
  choices: OpenChoice[];
  project: { id: ProjectId; pays: number } | null;
}

export interface BuildPlan {
  /** The rows already queued, and the pieces the seat is short of. */
  queued: PlannedRow[];
  open: OpenTown[];
}

const PLAN_MEMO = new WeakMap<ValueContext, BuildPlan>();
/**
 * Whether a plan is being made. One flag for the file and not one for each context:
 * a price inside the plan may be read on a copy of the context (a rite's one town),
 * and a flag on the context itself let such a copy start the plan again without end.
 */
let planning = false;

/**
 * The plan, or `null` while it is being made: ranking a building reads its cards'
 * effects, and one of them may be a production bonus that asks for the plan.
 *
 * `rate` is what a town makes a turn, and `worth` and `projectWorth` what a building
 * and a project are worth to one town. They are passed in because this file is a leaf
 * under `value.ts`.
 */
export function buildPlan(
  ctx: ValueContext,
  rate: (city: City) => number,
  worth: (id: BuildingId) => number,
  projectWorth: (id: ProjectId, city: City) => number,
): BuildPlan | null {
  if (planning) return null;
  return onContext(PLAN_MEMO, ctx, () => {
    planning = true;
    try {
      return withGuard(() => makePlan(ctx, rate, worth, projectWorth));
    } finally {
      planning = false;
    }
  });
}

function makePlan(
  ctx: ValueContext,
  rate: (city: City) => number,
  worth: (id: BuildingId) => number,
  projectWorth: (id: ProjectId, city: City) => number,
): BuildPlan {
  const { state, playerId } = ctx;
  const turns = Math.max(1, ctx.ai.priorities.buildPlanTurns);
  const rows: PlannedRow[] = [];
  const towns = citiesOf(state, playerId)
    .map((city) => ({ city, made: Math.max(0, rate(city)) * turns, left: 0 }))
    .sort((a, b) => b.made - a.made || a.city.id - b.city.id);
  const spend = (town: (typeof towns)[number], row: Omit<PlannedRow, 'city' | 'hammers'>, cost: number): number => {
    const spent = Math.min(town.left, Math.max(0, cost));
    if (spent <= 0) return 0;
    town.left -= spent;
    rows.push({ city: town.city, ...row, hammers: spent / turns });
    return spent;
  };

  // What is already queued.
  let settlers = 0;
  let soldiers = 0;
  for (const town of towns) {
    town.left = town.made;
    for (const item of town.city.queue) {
      const cost = costOf(ctx, item) - Math.max(0, bankedTowardItem(town.city, item));
      // A civilian cannot defend a town. A soldier due after this plan ends
      // cannot cover the current shortage either.
      if (item.kind === 'unit' && cost <= town.left) {
        const def = unitDef(item.id);
        if (def.foundsCity === true) settlers += 1;
        else if (isFieldSoldier(def)) soldiers += 1;
      }
      spend(town, rowOf(item), cost);
    }
  }

  // The army it is short of, and the next town.
  let made = 0;
  for (const town of towns) made += town.left;
  const soldier = bestMeleeFor(state, playerId);
  const pieces: { unit: UnitTypeId; hammers: number }[] = [];
  const settler = UNIT_TYPE_IDS.find((id) => unitDef(id).foundsCity === true && unitDef(id).retired !== true);
  if (settler !== undefined && settlers === 0 && ctx.expansion !== null && ctx.expansion.payoff > 0) {
    pieces.push({ unit: settler, hammers: unitProductionCost(state, playerId, settler) });
  }
  if (soldier !== null && soldier !== undefined) {
    const short = Math.max(0, levyReading(ctx).shortfall - soldiers);
    pieces.push({ unit: soldier, hammers: short * unitProductionCost(state, playerId, soldier) });
  }
  const share = Math.min(1, Math.max(0, ctx.ai.priorities.buildPlanUnitShare));
  const wanted = pieces.reduce((sum, piece) => sum + piece.hammers, 0);
  const cut = wanted <= 0 || made <= 0 ? 0 : Math.min(1, (made * share) / wanted);
  for (const piece of pieces) {
    for (const town of towns) {
      if (made > 0) spend(town, { category: 'unit', unit: piece.unit }, (piece.hammers * cut * town.made) / Math.max(1, totalOf(towns)));
    }
  }

  // Then the buildings and wonders, best worth for each hammer first. What each
  // town may raise is asked once here, and `fillPlan` orders it.
  const raising = new Set<BuildingId>();
  for (const row of rows) if (row.building !== undefined && isWonder(row.building)) raising.add(row.building);
  const priced = new Map<BuildingId, number>();
  const open: OpenTown[] = [];
  for (const town of towns) {
    if (town.left <= 0) continue;
    const choices: OpenChoice[] = [];
    const shelf = townShelf(ctx, town.city);
    for (const { id, cost } of shelf.buildings) {
      if (raising.has(id)) continue;
      if (!priced.has(id)) priced.set(id, worth(id) / cost);
      const pays = priced.get(id)!;
      if (pays <= 0) continue;
      choices.push({
        id,
        category: isWonder(id) ? 'wonder' : 'building',
        owed: cost - Math.max(0, bankedTowardItem(town.city, { kind: 'building', id })),
        pays,
      });
    }
    // A project can be raised again and again, so it takes what is left once no
    // building pays more for a hammer.
    let project: OpenTown['project'] = null;
    for (const { id, cost } of shelf.projects) {
      const pays = projectWorth(id, town.city) / Math.max(1, cost);
      if (pays > 0 && (project === null || pays > project.pays)) project = { id, pays };
    }
    open.push({ city: town.city, left: town.left, choices, project });
  }
  return { queued: rows, open };
}

/**
 * **The plan's rows**, with the free hammers given out. `boost` is what a bonus
 * multiplies a row's pay for a hammer by, so the same towns can be planned with a
 * card and without it.
 */
export function fillPlan(
  ctx: ValueContext,
  plan: BuildPlan,
  boost: (city: City, choice: OpenChoice) => number = () => 1,
): PlannedRow[] {
  const turns = Math.max(1, ctx.ai.priorities.buildPlanTurns);
  // The ranking leaves out what a building adds to the rest of its town, so a
  // project has to pay clearly more to come first.
  const handicap = Math.min(1, Math.max(0, ctx.ai.priorities.buildPlanProjectShare));
  const rows = [...plan.queued];
  const raising = new Set<BuildingId>();
  for (const town of plan.open) {
    let left = town.left;
    const choices = town.choices
      .map((choice) => ({ choice, pays: choice.pays * boost(town.city, choice) }))
      .sort((a, b) => b.pays - a.pays);
    for (const { choice, pays } of choices) {
      if (left <= 0 || pays <= (town.project?.pays ?? 0) * handicap) break;
      if (raising.has(choice.id)) continue;
      if (choice.category === 'wonder') raising.add(choice.id);
      const spent = Math.min(left, Math.max(0, choice.owed));
      left -= spent;
      rows.push({ city: town.city, category: choice.category, building: choice.id, hammers: spent / turns });
    }
    if (left > 0 && town.project !== null) {
      rows.push({ city: town.city, category: 'project', project: town.project.id, hammers: left / turns });
    }
  }
  return rows;
}

interface TownShelf {
  buildings: { id: BuildingId; cost: number }[];
  projects: { id: ProjectId; cost: number }[];
}

/**
 * What a town may raise that it has not queued, and the price. It reads the board
 * alone, so it is kept for the board (`slateMemo`): one decision prices several
 * copies of the context, and each makes its own plan.
 */
function townShelf({ state, playerId }: ValueContext, city: City): TownShelf {
  return slateMemo(state, 'revision', 'botTownShelf', String(city.id), () => ({
    buildings: BUILDING_IDS.filter((id) =>
      !townHoldsBuilding(state, city, id) &&
      !city.queue.some((item) => item.kind === 'building' && item.id === id) &&
      buildError(state, playerId, 'building', id, city) === null)
      .map((id) => ({ id, cost: buildingProductionCost(id, state, playerId) }))
      .filter((row) => row.cost > 0),
    projects: PROJECT_IDS.filter((id) => buildError(state, playerId, 'project', id, city) === null)
      .map((id) => ({ id, cost: projectCost(state, playerId, id) })),
  }));
}

/** The plan with no bonus on it, which every bonus is compared with. Made once. */
const PLAIN_ROWS = new WeakMap<BuildPlan, readonly PlannedRow[]>();
export function plainRows(ctx: ValueContext, plan: BuildPlan): readonly PlannedRow[] {
  let rows = PLAIN_ROWS.get(plan);
  if (rows === undefined) {
    rows = fillPlan(ctx, plan);
    PLAIN_ROWS.set(plan, rows);
  }
  return rows;
}

function totalOf(towns: readonly { made: number }[]): number {
  return towns.reduce((sum, town) => sum + town.made, 0);
}

function costOf(ctx: ValueContext, item: QueueItem): number {
  if (item.kind === 'unit') return unitProductionCost(ctx.state, ctx.playerId, item.id);
  if (item.kind === 'project') return projectCost(ctx.state, ctx.playerId, item.id);
  return buildingProductionCost(item.id, ctx.state, ctx.playerId);
}

function rowOf(item: QueueItem): Omit<PlannedRow, 'city' | 'hammers'> {
  if (item.kind === 'unit') return { category: 'unit', unit: item.id };
  if (item.kind === 'project') return { category: 'project', project: item.id };
  return { category: isWonder(item.id) ? 'wonder' : 'building', building: item.id };
}

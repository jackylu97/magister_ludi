/** Reprice a saved position. These are diagnostics, not the original bot decisions. */
import { readFileSync, writeFileSync } from 'node:fs';
import { restoreState } from '../src/sim/game';
import { citiesOf } from '../src/sim/state';
import { productionTable, valueContext, workerAdvice } from '../src/ai/bot';
import { buildImprovementPlan, explainWorkerCraving, rankPlanFor } from '../src/ai/plan';
import { explainCountStep } from '../src/ai/value';
import { explainNextTown } from '../src/ai/chain';

const [path, playerInput, output] = process.argv.slice(2);
const input = readFileSync(path!, 'utf8');
const playerId = Number(playerInput);
const state = restoreState(input);
const player = state.players[playerId]!;
const ctx = valueContext(state, player);
const plan = buildImprovementPlan(state, player, ctx);
const cities = citiesOf(state, playerId);
const workers = state.units.filter(unit => unit.ownerId === playerId && unit.type === 'worker');
const results = {
  turn: state.turn, leader: player.leader, nextTown: explainNextTown(state, player, ctx),
  dealCountReward: explainCountStep('activeDealAges', ctx.age, ctx),
  partnerCountReward: explainCountStep('dealPartners', 1, ctx),
  cities: cities.slice(0, 2).map(city => {
    const table = productionTable(state, player, city);
    return { id: city.id, name: city.name, queue: city.queue,
      ranked: table.ranked.slice(0, 8),
      candidates: table.candidates.filter(row => row.chosen || /worker|settler/i.test(row.label)),
      workerCraving: explainWorkerCraving(plan, state, city, ctx, 'worker'),
    };
  }),
  workers: workers.map(worker => ({ id: worker.id, col: worker.col, row: worker.row, sleep: worker.sleeping,
    pathLength: worker.path?.length ?? 0,
    ranked: rankPlanFor(plan, state, worker, ctx).slice(0, 4).map(row => ({ score: row.score, distance: row.distance, label: row.entry.label })),
    advice: workerAdvice(state, playerId, worker.id, { count: 3, walk: 6, near: 0 }),
  })),
  withoutRemoteWorkers: (() => {
    // This isolated counterfactual measures the jobs reserved for workers on long routes.
    const copy = restoreState(input);
    const removed = copy.units.filter(unit => unit.ownerId === playerId && unit.type === 'worker' && (unit.path?.length ?? 0) > 20);
    copy.units = copy.units.filter(unit => !removed.includes(unit));
    const copyPlayer = copy.players[playerId]!;
    const copyCtx = valueContext(copy, copyPlayer);
    const copyPlan = buildImprovementPlan(copy, copyPlayer, copyCtx);
    return { removed: removed.map(unit => unit.id), cities: citiesOf(copy, playerId).slice(0, 2).map(city => ({ id: city.id,
      workerCraving: explainWorkerCraving(copyPlan, copy, city, copyCtx, 'worker'),
      ranked: productionTable(copy, copyPlayer, city).ranked.slice(0, 3).map(row => ({ item: row.item, score: row.score })),
    })) };
  })(),
};
writeFileSync(output!, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ turn: results.turn, leader: results.leader,
  nextTown: results.nextTown.total, dealCountReward: results.dealCountReward.total, partnerCountReward: results.partnerCountReward.total,
  cities: results.cities.map(row => ({ name: row.name, ranked: row.ranked.slice(0, 3).map(row => ({ item: row.item, score: row.score })), workerCraving: row.workerCraving.total })),
  workers: results.workers,
  withoutRemoteWorkers: { removed: results.withoutRemoteWorkers.removed, cities: results.withoutRemoteWorkers.cities.map(row => ({ id: row.id, workerCraving: row.workerCraving.total, ranked: row.ranked })) },
}));

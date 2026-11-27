/** Reprice saved positions to separate development choices from available opportunities. */
import { readFileSync, writeFileSync } from 'node:fs';
import { restoreState, snapshotState } from '../src/sim/game';
import { applyCommand } from '../src/sim/commands';
import { citiesOf } from '../src/sim/state';
import { explainGrowthPercent, foodUpkeep, growthSurplus, growthThreshold } from '../src/sim/cities';
import { readCurrentTown } from '../src/sim/readings';
import { authorityOf, happinessOf } from '../src/sim/meters';
import { focusReading, productionTable, techGoalTable, valueContext } from '../src/ai/bot';
import { setAiTuning } from '../src/ai/aiConfig';
import { siteClaims } from '../src/ai/settlerSites';

const [path, playerInput, output, tuningInput] = process.argv.slice(2);
if (!path || !output || playerInput === undefined) throw Error('Supply a snapshot, player id and output path.');
const input = readFileSync(path, 'utf8');
const playerId = Number(playerInput);
if (tuningInput) setAiTuning(JSON.parse(tuningInput), { playerId, afterPersona: true });
const state = restoreState(input);
const before = snapshotState(state);
const player = state.players[playerId]!;
const ctx = valueContext(state, player);
const towns = citiesOf(state, playerId);
const claims = siteClaims(state, playerId, ctx.sites, ctx.ai.expansion.siteSearchRadius);
const cities = [];
for (const city of towns.slice(0, 2)) {
  const table = productionTable(state, player, city);
  const selected = new Set(['settler', 'worker', 'granary', 'monument', 'library', 'market']);
  const focus = focusReading(state, city, ctx);
  const placements = [];
  for (const lean of ['default', 'food', 'production', 'gold'] as const) {
    const copy = restoreState(input);
    const result = applyCommand(copy, { type: 'setCitizenFocus', playerId, cityId: city.id, focus: lean });
    if (!result.ok) throw Error(result.error);
    const town = copy.cities.find(row => row.id === city.id)!;
    const yields = readCurrentTown(copy, town).total;
    const remaining = Math.max(0, growthThreshold(town.population) - town.foodBasket);
    const surplus = growthSurplus(copy, town, yields);
    const unstaged = yields.food - foodUpkeep(town);
    placements.push({ focus: lean, yields, worked: town.workedTiles,
      growth: { surplus, unstaged, percentages: explainGrowthPercent(copy, town),
        turnsByRules: surplus > 0 ? Math.ceil(remaining / surplus) : null,
        turnsBeforeModifiers: unstaged > 0 ? Math.ceil(remaining / unstaged) : null,
      },
    });
  }
  cities.push({ id: city.id, name: city.name, population: city.population, focus: city.focus ?? 'default',
    queue: city.queue, buildings: city.buildings, foodBasket: city.foodBasket,
    ranked: table.ranked.slice(0, 6).map(row => ({ item: row.item, score: row.score })),
    development: table.ranked.filter(row => selected.has(row.item.id)),
    refused: table.candidates.filter(row => row.rejected), focusTable: focus, placements,
  });
  await new Promise(resolve => setTimeout(resolve, 100));
}
const research = techGoalTable(state, player);
if (snapshotState(state) !== before) throw Error('Diagnostic changed the original snapshot.');
const report = { snapshot: path, turn: state.turn, playerId, leader: player.leader,
  tuning: tuningInput ? JSON.parse(tuningInput) : null,
  authority: authorityOf(state, playerId), happiness: happinessOf(state, playerId),
  prices: ctx.prices, sites: ctx.sites.length, claims,
  expansion: ctx.expansion, cities,
  research: { goal: research.goal, candidates: research.candidates.filter(row => row.score !== undefined).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 6) },
};
writeFileSync(output, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ leader: report.leader, turn: report.turn, sites: report.sites, claims: claims.length,
  authority: report.authority, happiness: report.happiness, research: report.research.goal,
  cities: cities.map(city => ({ name: city.name, focus: city.focus, preferredFocus: city.focusTable.best,
    ranked: city.ranked.slice(0, 3), development: city.development.map(row => ({ item: row.item, score: row.score })) })),
}));

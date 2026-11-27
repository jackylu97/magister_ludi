/** Inspect recorded economies without running bot planning or changing tuning. */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createGame, dispatch, snapshotState } from '../src/sim/game';
import type { Command } from '../src/sim/commands';
import { citiesOf, realPlayers, type GameConfig } from '../src/sim/state';
import { ownedTiles } from '../src/sim/cities';
import { getTileAt } from '../src/sim/map';
import { readEmpire } from '../src/sim/readings';
import { explainDeckLedger } from '../src/sim/ledgerFold';
import { isCombatant, unitDef } from '../src/sim/unitData';
import { orderDef } from '../src/sim/statecraftData';

const [recording, output, focusInput] = process.argv.slice(2);
const focusId = Number(focusInput);
const saved: { config: GameConfig; log: Command[] } = JSON.parse(gunzipSync(readFileSync(recording!)).toString());
const game = createGame(saved.config);
const state = game.state;
const history: unknown[] = [];
const samples: unknown[] = [];
const counts = saved.config.players.map(() => ({} as Record<string, number>));
const citiesLost = saved.config.players.map(() => 0);
const previousOwners = new Map<number, number>();
const wars: unknown[] = [];
const workerActivity: Record<number, { built: number; moves: number; sleeps: number; cancels: number }> = {};

function sample(turn: number) {
  const rows = realPlayers(state).map(player => {
    const towns = citiesOf(state, player.id);
    const units = state.units.filter(unit => unit.ownerId === player.id);
    const tiles = towns.flatMap(city => ownedTiles(state, city));
    const worked = towns.flatMap(city => city.workedTiles.map(hex => getTileAt(state.map, hex.col, hex.row)!));
    const rates = readEmpire(state, player.id).totals;
    const ratesRounded = Object.fromEntries(Object.entries(rates).map(([key, value]) => [key, Math.round(value)]));
    const activeDeals = state.deals.filter(deal => (deal.a === player.id || deal.b === player.id) && deal.untilTurn > state.turn);
    const deck = explainDeckLedger(state, player.id).map(row => ({ ...row, total: Object.values(row.paid).reduce((a, b) => a + b, 0) })).sort((a, b) => b.total - a.total).slice(0, 8);
    return {
      id: player.id, leader: player.leader, cities: towns.length, population: towns.reduce((sum, city) => sum + city.population, 0),
      rates: ratesRounded, total: Math.round(Object.values(rates).reduce((a, b) => a + b, 0)),
      techs: player.techsResearched.length, drafts: player.statecraft.drafts,
      workers: units.filter(unit => unit.type === 'worker').map(unit => ({ id: unit.id, col: unit.col, row: unit.row, charges: unit.chargesLeft, sleep: unit.sleeping, pathLength: unit.path?.length ?? 0, target: unit.path?.at(-1), activity: workerActivity[unit.id] })),
      trained: player.unitsBuilt,
      military: units.filter(unit => isCombatant(unitDef(unit.type))).length,
      routes: units.filter(unit => unit.trade).length, activeDeals: activeDeals.length,
      owned: tiles.length, improved: tiles.filter(tile => tile.improvement).length, damaged: tiles.filter(tile => tile.damagedImprovement).length,
      worked: worked.length, workedImproved: worked.filter(tile => tile.improvement).length,
      captures: player.citiesCaptured ?? 0, citiesLost: citiesLost[player.id], unitsLost: player.unitsLost ?? 0,
      wars: state.wars.filter(war => war.a === player.id || war.b === player.id),
      commands: { ...counts[player.id] },
      ...(player.id === focusId ? {
        deck, orders: player.statecraft.orders.map(id => ({ id, name: orderDef(id).name })),
        slots: player.statecraft.slots,
        towns: towns.map(city => ({ id: city.id, name: city.name, founded: city.foundedTurn, pop: city.population,
          buildings: city.buildings, buildingTurns: city.buildingTurns, queue: city.queue,
          worked: city.workedTiles.map(hex => { const tile = getTileAt(state.map, hex.col, hex.row)!; return { col: hex.col, row: hex.row, terrain: tile.terrain, resource: tile.resource, improvement: tile.improvement }; }),
        })),
      } : {}),
    };
  });
  samples.push({ turn, seats: structuredClone(rows) });
  writeFileSync(`${output}.${turn}.snapshot.json`, snapshotState(state));
  writeFileSync(output!, JSON.stringify({ recording, config: saved.config, samples, history, wars }, null, 2));
  console.log(JSON.stringify({ turn, seats: rows.map(({ leader, cities, population, total, rates, workers, improved, workedImproved, worked, military, routes, activeDeals, citiesLost }) => ({ leader, cities, population, total, rates, workers: workers.length, improved, workedImproved, worked, military, routes, activeDeals, citiesLost })) }));
}

for (const [index, command] of saved.log.entries()) {
  const turn = state.turn;
  const worker = 'unitId' in command ? state.units.find(unit => unit.id === command.unitId && unit.type === 'worker') : undefined;
  const order = command.type === 'chooseOrder' ? state.players[command.playerId]?.statecraft.pendingOrder?.options[command.optionIndex] : undefined;
  const result = dispatch(game, command);
  if (!result.ok) throw new Error(`Command ${index}: ${result.error}`);
  if (counts[command.playerId]) counts[command.playerId]![command.type] = (counts[command.playerId]![command.type] ?? 0) + 1;
  if (worker) {
    const row = workerActivity[worker.id] ??= { built: 0, moves: 0, sleeps: 0, cancels: 0 };
    if (command.type === 'buildImprovement' || command.type === 'repairImprovement') row.built++;
    if (command.type === 'moveUnit') row.moves++;
    if (command.type === 'sleepUnit') row.sleeps++;
    if (command.type === 'cancelOrder') row.cancels++;
  }
  if (command.playerId === focusId && (worker || ['chooseOrder', 'slotOrder', 'chooseResearch', 'setCityProduction', 'purchaseItem', 'foundCity', 'offerDeal', 'acceptDeal'].includes(command.type))) {
    history.push({ turn, command, ...(order ? { order } : {}) });
  }
  if (command.type === 'declareWar' || command.type === 'offerPeace') wars.push({ turn, command });
  for (const city of state.cities) {
    const owner = previousOwners.get(city.id);
    if (owner !== undefined && owner !== city.ownerId && citiesLost[owner] !== undefined) citiesLost[owner]!++;
    previousOwners.set(city.id, city.ownerId);
  }
  if (state.turn !== turn && [20, 40, 60, 80].includes(turn)) sample(turn);
  if (state.turn > 80) break;
}

/**
 * The seven decisions named in step 0 of `docs/plans/bot-decision-forecasts.md`,
 * read from the recorded games. Run it on two revisions to see which choices
 * changed:
 *
 *   npx vite-node scripts/audit-bot-decisions.ts > before.json
 *
 * It prints one JSON row for each decision, with the time that the decision
 * took. It sends no command to a recorded game. The upgrade row completes a
 * technology on its own copy of the board.
 */
import { expansionChain } from '../src/ai/chain';
import { explainSiteOutput, explainSiteValue, nextBotDecision, techGoalTable, valueContext } from '../src/ai/bot';
import { grantCapturedTechnology } from '../src/sim/tech';
import { foldCity } from '../src/sim/yields/town';
import { explainGreatWorkContribution, foldGreatWorkContribution } from '../src/sim/greatWork';
import { getTileAt } from '../src/sim/map';
import { playerById, type GameState, type Player } from '../src/sim/state';
import { unitDef } from '../src/sim/unitData';
import { techDef, ALL_TECH_IDS } from '../src/sim/techData';
import { recordedGame } from '../test/sim/recordedGameHelpers';
import { LATE_BOT_TURN, type RecordedGameId } from '../test/sim/recordedGameSpecs';
import type { BotDecision } from '../src/ai/decision';

function seat(id: RecordedGameId, turn: number, playerId: number): { state: GameState; player: Player } {
  const { state } = recordedGame(id, turn);
  return { state, player: playerById(state, playerId)! };
}

function timed<T>(read: () => T): { ms: number; value: T } {
  const at = performance.now();
  const value = read();
  return { ms: Math.round((performance.now() - at) * 10) / 10, value };
}

const round = (value: number): number => Math.round(value * 100) / 100;

function row(name: string, ms: number, facts: Record<string, unknown>): void {
  console.log(JSON.stringify({ name, ms, ...facts }));
}

function decisionFacts(decision: BotDecision | null): Record<string, unknown> {
  if (decision === null) return { command: null };
  const candidates = decision.candidates
    .filter((candidate) => candidate.rejected === undefined)
    .map((candidate) => `${candidate.label} ${round(candidate.score)}`);
  return { command: decision.command, summary: decision.summary, candidates };
}

// Read one board first, so that the first timed row does not pay for warming up.
nextBotDecision(recordedGame('cache-duel', 20).state, 0);

{
  const { state, player } = seat('driver-standard', 51, 4);
  const tech = ALL_TECH_IDS.find((id) => techDef(id).name === 'Bronze Panoply')!;
  const plan = timed(() => techGoalTable(state, player));
  const top = [...plan.value.candidates].filter((c) => c.rejected === undefined).sort((a, b) => b.score - a.score);
  const panoply = top.find((candidate) => candidate.label === 'Bronze Panoply');
  const before = new Map(state.units.filter((u) => u.ownerId === player.id).map((u) => [u.id, u.type]));
  grantCapturedTechnology(state, player, tech);
  const upgraded = state.units.filter((u) => before.has(u.id) && before.get(u.id) !== u.type);
  row('unit upgrades', plan.ms, {
    owned: [...before.values()].reduce<Record<string, number>>((sum, id) => ({ ...sum, [id]: (sum[id] ?? 0) + 1 }), {}),
    upgraded: upgraded.map((u) => `${u.id}: ${before.get(u.id)} to ${u.type} (${unitDef(before.get(u.id)!).combatStrength} to ${unitDef(u.type).combatStrength})`),
    score: panoply === undefined ? null : round(panoply.score),
    top: top.slice(0, 4).map((c) => `${c.label} ${round(c.score)}`),
  });
}
{
  const { state, player } = seat('driver-standard', 61, 4);
  const plan = timed(() => techGoalTable(state, player));
  const castellany = plan.value.candidates.find((candidate) => candidate.label === 'Castellany');
  row('switching research', plan.ms, {
    researching: player.researching,
    pool: player.sciencePool,
    goal: plan.value.goal,
    castellany: castellany === undefined ? null : round(castellany.score),
    left: castellany?.terms?.filter((term) => term.label.includes('left standing')).map((term) => round(term.value)),
  });
}
// In the version 304 recordings these players can reroll their current hands.
// The standard game's late offer now costs 110 faith. The earlier one cost 50.
for (const [name, id, turn, playerId] of [
  ['free person reroll', 'six-duel', LATE_BOT_TURN['six-duel'] + 4, 2],
  ['free belief reroll', 'worker-standard', 57, 2],
  ['person reroll, 110 faith', 'six-standard', LATE_BOT_TURN['six-standard'] + 4, 1],
  ['person reroll, 80 faith', 'six-duel', LATE_BOT_TURN['six-duel'], 3],
  ['reform before scoring', 'decision-standard', 97, 0],
] as const) {
  const { state } = seat(id, turn, playerId);
  const decided = timed(() => nextBotDecision(state, playerId));
  row(name, decided.ms, decisionFacts(decided.value));
}
{
  const { state, player } = seat('six-standard', 21, 4);
  const ctx = valueContext(state, player);
  for (const [col, hexRow] of [[48, 20], [53, 21]] as const) {
    const tile = getTileAt(state.map, col, hexRow)!;
    const read = timed(() => explainSiteValue(state, ctx.realm, ctx, tile));
    const chain = expansionChain(
      state,
      player,
      ctx,
      { tile: { col, row: hexRow }, score: read.value.total, output: explainSiteOutput(state, ctx, tile), distance: 4, dangerous: false, costs: { authority: 3, happiness: 1 } },
      { id: ctx.expansion!.settler, walking: false, coming: 0, ahead: 0 },
    );
    row(`town site (${col}, ${hexRow})`, read.ms, {
      score: round(read.value.total),
      expansion: round(chain.worth),
      terms: chain.terms.map((term) => `${round(term.value)} ${term.label}`),
    });
  }
}
{
  const { state, player } = seat('six-standard', LATE_BOT_TURN['six-standard'], 4);
  const town = state.cities.find((city) => city.name === 'Cinderhold');
  const offers: Record<string, number> = {};
  if (town !== undefined) {
    const yields = foldCity(state, town);
    for (const workYield of ['production', 'science', 'culture'] as const) {
      const lines = explainGreatWorkContribution(state, town, yields, { kind: 'project', id: 'greatWork', workYield });
      offers[workYield] = round(foldGreatWorkContribution(lines));
    }
  }
  row('Great Work funding', 0, { player: player.name, queue: town?.queue[0] ?? null, offers });
}

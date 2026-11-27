/** Diagnose the new victory path from a saved test position. One run uses one process. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { recordedGame } from '../test/sim/recordedGameHelpers';
import type { RecordedGameId } from '../test/sim/recordedGameSpecs';
import { driveBots } from '../src/ai/driver';
import { adoptHarnessMemory, readHarnessMemory } from '../src/ai/harnessMemory';
import { readEmpireRates } from '../src/sim/readings';
import { realPlayers } from '../src/sim/state';
import { greatWorkOpen, greatWorkProgress } from '../src/sim/greatWork';
import { GREAT_WORK } from '../src/sim/greatWorkData';
import { restoreState, snapshotState, type Game } from '../src/sim/game';

const [recording = 'six-standard', from = '101', output = '/tmp/great-work-study', limit = '160', faithRate] = process.argv.slice(2);
if (faithRate !== undefined) {
  if (!(Number(faithRate) > 0) || !Number.isFinite(Number(faithRate))) throw new Error('The faith rate must be positive and finite.');
  GREAT_WORK.pointsPerFaith = Number(faithRate);
}
const saved = recording.endsWith('.json.gz') ? JSON.parse(gunzipSync(readFileSync(recording)).toString()) : null;
const game: Game = saved ? { config: saved.config, log: saved.log, state: restoreState(saved.snapshot) }
  : recordedGame(recording as RecordedGameId, Number(from));
if (saved?.memory) adoptHarnessMemory(game.state, saved.memory);
mkdirSync(output, { recursive: true });
const source = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '--', 'src/ai', 'src/sim', 'data', 'scripts/greatWorkStudy.ts'], { encoding: 'utf8' })
  .split('\0').filter(file => file && existsSync(file)).sort();
const hash = createHash('sha256');
for (const file of files) hash.update(file).update('\0').update(readFileSync(file)).update('\0');
const sourceHash = hash.digest('hex');
// This arithmetic check isolates the price effect from cards, saved banks and combat.
const voices = ['production', 'science', 'culture', 'gold', 'faith'] as const;
const equalIncome = [...voices, 'rounded' as const].map(profile => {
  const income = Object.fromEntries(voices.map(voice => [voice, profile === 'rounded' ? 200 : voice === profile ? 1000 : 0]));
  const pointsPerTurn = Math.max(income.production!, income.science!, income.culture!)
    + income.gold! * GREAT_WORK.pointsPerGold + income.faith! * GREAT_WORK.pointsPerFaith;
  return { profile, totalIncome: 1000, pointsPerTurn,
    turnsIncludingProjection: Math.ceil(GREAT_WORK.stagePoints * GREAT_WORK.stages.length / pointsPerTurn) + GREAT_WORK.projectionTurns };
});
const seatReadings = () => realPlayers(game.state).map(player => ({
  id: player.id, name: player.name, decks: player.decks, eliminated: !!player.eliminated,
  cities: game.state.cities.filter(city => city.ownerId === player.id).length,
  beads: player.beads.length, gold: player.gold, faith: player.faithPool,
  rates: readEmpireRates(game.state, player.id), work: greatWorkProgress(game.state, player.id),
}));
let opening: { turn: number; alreadyOpen: boolean; seats: ReturnType<typeof seatReadings> } | null = null;
const turns: { turn: number; elapsedMs: number; seats: ReturnType<typeof seatReadings> }[] = [];
const started = performance.now();
const markOpening = (alreadyOpen = false) => {
  if (!opening && greatWorkOpen(game.state)) {
    opening = { turn: game.state.turn, alreadyOpen, seats: seatReadings() };
    writeFileSync(join(output, 'opening.json.gz'), gzipSync(JSON.stringify({ config: game.config, log: game.log,
      snapshot: snapshotState(game.state), memory: readHarnessMemory(game.state) })));
  }
};
markOpening(true);
const save = () => {
  const report = { source, sourceHash, recording, from: Number(from), rules: GREAT_WORK, equalIncome, opening, turn: game.state.turn,
    winnerId: game.state.winnerId, brokenProjections: (game.state.greatWorkEvents ?? []).filter(event => event.kind === 'projectionBroken'),
    events: game.state.greatWorkEvents ?? [], elapsedMs: performance.now() - started, turns };
  writeFileSync(join(output, 'report.json'), JSON.stringify(report, null, 2));
  writeFileSync(join(output, 'checkpoint.json.gz'), gzipSync(JSON.stringify({ config: game.config, log: game.log,
    snapshot: snapshotState(game.state), memory: readHarnessMemory(game.state) })));
};
while (game.state.turn < Number(limit) && game.state.winnerId === null) {
  const turn = game.state.turn;
  const begin = performance.now();
  driveBots(game, { warn: message => { throw new Error(message); }, report: () => markOpening() });
  if (game.state.turn === turn && game.state.winnerId === null) throw new Error(`Bot game stalled at turn ${turn}`);
  turns.push({ turn: game.state.turn, elapsedMs: performance.now() - begin, seats: seatReadings() });
  save();
  console.log(JSON.stringify({ turn: game.state.turn, open: opening?.turn ?? null, winner: game.state.winnerId, elapsedMs: turns.at(-1)!.elapsedMs }));
  await new Promise(resolve => setTimeout(resolve, 0));
}
save();

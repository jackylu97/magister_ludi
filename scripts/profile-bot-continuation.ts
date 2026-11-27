/** Profile real planning after restoring a saved input; setup is outside the measurement. */
import { Session } from 'node:inspector/promises';
import { writeFileSync } from 'node:fs';
import { driveBots } from '../src/ai/driver';
import { recordedGame } from '../test/sim/recordedGameHelpers';
import { LATE_BOT_TURN, RECORDED_GAMES, type RecordedGameId } from '../test/sim/recordedGameSpecs';
import { digest, digestOfState } from '../test/sim/aiDigestHelpers';

const [name = 'six-standard', start = String(LATE_BOT_TURN['six-standard']), length = '2', out = '/tmp/bot-continuation', count = '1', mode = 'profile'] = process.argv.slice(2);
if (!(name in RECORDED_GAMES)) throw new Error(`Unknown fixture ${name}`);
if (mode !== 'profile' && mode !== 'counts') throw new Error('Use profile or counts mode');
const turns = Number(length), turn = Number(start), runs = Number(count);
if (![turns, turn, runs].every(value => Number.isInteger(value) && value > 0)) throw new Error('Use positive integer turn and run counts');
// Warm common paths without spending another late-game run on setup.
const warm = recordedGame('cache-duel', 20);
driveBots(warm, { warn: message => { throw new Error(message); } });
const summaries = [];
for (let run = 0; run < runs; run++) {
  const game = recordedGame(name as RecordedGameId, turn);
  const from = game.log.length;
  const session = new Session();
  session.connect();
  await session.post('Profiler.enable');
  if (mode === 'counts') await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
  else await session.post('Profiler.start');
  const times: number[] = [];
  const cpu = process.cpuUsage(), began = performance.now();
  try {
    for (let step = 0; step < turns && game.state.winnerId === null; step++) {
      const before = game.state.turn, at = performance.now();
      const reports = driveBots(game, { warn: message => { throw new Error(message); } });
      if (game.state.turn !== before + 1 || reports.some(row => row.refused || !row.ended)) throw new Error('Bot continuation failed');
      times.push(performance.now() - at);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  } finally {
    const elapsedMs = performance.now() - began, used = process.cpuUsage(cpu);
    if (mode === 'counts') {
      const { result } = await session.post('Profiler.takePreciseCoverage');
      await session.post('Profiler.stopPreciseCoverage');
      writeFileSync(`${out}-${run}.counts.json`, JSON.stringify(result));
    } else {
      const { profile } = await session.post('Profiler.stop');
      writeFileSync(`${out}-${run}.cpuprofile`, JSON.stringify(profile));
    }
    session.disconnect();
    const commands = game.log.slice(from);
    summaries.push({ run, mode, fixture: name, from: turn, to: game.state.turn, elapsedMs,
      cpuMs: (used.user + used.system) / 1000, turnMs: times,
      state: digestOfState(game.state), commands: digest(JSON.stringify(commands)), count: commands.length });
    console.log(JSON.stringify(summaries[summaries.length - 1]));
  }
}
writeFileSync(`${out}.json`, JSON.stringify(summaries, null, 2));
if (summaries.some(row => row.state !== summaries[0]!.state || row.commands !== summaries[0]!.commands)) throw new Error('Repeated runs made different decisions');

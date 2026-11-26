/** Explicit fixture maintenance. Normal tests only read the checked-in files. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { readHarnessMemory } from '../src/ai/harnessMemory';
import { continueWithBotsThinking } from '../test/ui/botWorkerHelpers';
import { driveBots } from '../src/ai/driver';
import { createGame, dispatch, snapshotState } from '../src/sim/game';
import { SCHEMA_VERSION } from '../src/sim/state';
import { RECORDED_GAMES, type RecordedGameId } from '../test/sim/recordedGameSpecs';
import type { RecordedGame } from '../test/sim/recordedGameHelpers';

const args = process.argv.slice(2);
const saveAt = args.indexOf('--save-dir');
const saveDir = saveAt < 0 ? undefined : args.splice(saveAt, 2)[1];
const names = args.length ? args : Object.keys(RECORDED_GAMES);
const source = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
mkdirSync('test/fixtures/games', { recursive: true });
for (const name of names) {
  if (!(name in RECORDED_GAMES)) throw new Error(`Unknown fixture ${name}`);
  const id = name as RecordedGameId;
  const spec = RECORDED_GAMES[id];
  const game = createGame(spec.config);
  const fixture: RecordedGame = { fixtureVersion: 1, schemaVersion: SCHEMA_VERSION, source, config: game.config, log: game.log, positions: [] };
  const capture = () => {
    if (spec.turns.includes(game.state.turn) && !fixture.positions.some((p) => p.turn === game.state.turn)) {
      fixture.positions.push({ turn: game.state.turn, logLength: game.log.length, snapshot: snapshotState(game.state), memory: readHarnessMemory(game.state) });
      console.log(`${id}: recorded turn ${game.state.turn}`);
    }
  };
  capture();
  if (saveDir && id.startsWith('six-')) {
    const save = JSON.parse(readFileSync(`${saveDir}/${id.slice(4)}.save.json`, 'utf8'));
    if (save.schemaVersion !== SCHEMA_VERSION) throw new Error('Incompatible input save');
    // The saved config is authoritative, including omitted default persona fields.
    fixture.config = save.config;
    const replayed = createGame(save.config);
    Object.assign(game, replayed);
    fixture.log = game.log;
    fixture.positions = [];
    capture();
    for (const command of save.log) {
      const result = dispatch(game, command);
      if (!result.ok) throw new Error(`${id}: refused saved command ${game.log.length}: ${result.error}`);
      capture();
    }
  } else {
    const last = Math.max(...spec.turns);
    while (game.state.turn < last && game.state.winnerId === null) {
      const before = game.state.turn;
      if (id === 'worker-standard') continueWithBotsThinking(game, 1, 'page');
      else driveBots(game, { warn: (message) => { throw new Error(`${id}: ${message}`); } });
      if (game.state.turn === before) throw new Error(`${id}: stalled at ${before}`);
      capture();
    }
  }
  if (fixture.positions.length !== spec.turns.length) throw new Error(`${id}: game ended before all required positions`);
  writeFileSync(`test/fixtures/games/${id}.json.gz`, gzipSync(JSON.stringify(fixture), { level: 9 }));
  console.log(`${id}: saved ${fixture.positions.length} positions and ${fixture.log.length} commands`);
}

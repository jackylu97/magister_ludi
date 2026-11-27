/** Explicit fixture maintenance. Normal tests only read the checked-in files. */
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { readHarnessMemory } from '../src/ai/harnessMemory';
import { continueWithBotsThinking } from '../test/ui/botWorkerHelpers';
import { driveBots } from '../src/ai/driver';
import { createGame, dispatch, snapshotState } from '../src/sim/game';
import { SCHEMA_VERSION } from '../src/sim/state';
import { RECORDED_GAMES, type RecordedGameId, type RecordedGameSpec } from '../test/sim/recordedGameSpecs';
import type { RecordedGame } from '../test/sim/recordedGameHelpers';

import { installRecordedRules, recordedRulesKey } from '../test/sim/recordedRules';

const args = process.argv.slice(2);
const resumeAt = args.indexOf('--resume-at');
const resumeTurn = resumeAt < 0 ? undefined : Number(args.splice(resumeAt, 2)[1]);
if (resumeTurn !== undefined && (!Number.isInteger(resumeTurn) || resumeTurn < 1)) throw new Error('--resume-at needs a positive turn');
const commandAt = args.indexOf('--resume-before-command');
const resumeCommand = commandAt < 0 ? undefined : Number(args.splice(commandAt, 2)[1]);
if (resumeCommand !== undefined && (!Number.isInteger(resumeCommand) || resumeCommand < 1)) throw new Error('--resume-before-command needs a positive command count');
if (resumeCommand !== undefined && resumeTurn !== undefined) throw new Error('Choose a turn or a command boundary, not both');
const resuming = resumeTurn !== undefined || resumeCommand !== undefined;
const replayAt = args.indexOf('--replay-existing');
const replayExisting = replayAt >= 0;
if (replayExisting) args.splice(replayAt, 1);
if (replayExisting && resuming) throw new Error('A full replay cannot also resume bot planning');
const saveAt = args.indexOf('--save-dir');
const saveDir = saveAt < 0 ? undefined : args.splice(saveAt, 2)[1];
const names = args.length ? args : Object.keys(RECORDED_GAMES);
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim().length > 0;
const source = `${revision}${dirty ? '+working-tree' : ''}`;
mkdirSync('test/fixtures/games', { recursive: true });
for (const name of names) {
  if (!(name in RECORDED_GAMES)) throw new Error(`Unknown fixture ${name}`);
  const id = name as RecordedGameId;
  const spec: RecordedGameSpec = RECORDED_GAMES[id];
  const restoreRules = installRecordedRules(spec.rules);
  try {
    const game = createGame(spec.config);
    const fixture: RecordedGame = { fixtureVersion: 1, schemaVersion: SCHEMA_VERSION, source, ...(spec.rules ? { rulesKey: recordedRulesKey() } : {}), config: game.config, log: game.log, positions: [] };
    const capture = () => {
      if (spec.turns.includes(game.state.turn) && !fixture.positions.some((p) => p.turn === game.state.turn)) {
        fixture.positions.push({ turn: game.state.turn, logLength: game.log.length, snapshot: snapshotState(game.state), memory: readHarnessMemory(game.state) });
        console.log(`${id}: recorded turn ${game.state.turn}`);
      }
    };
    capture();
    if (replayExisting || resuming || (saveDir && id.startsWith('six-'))) {
      const save = replayExisting || resuming
        ? JSON.parse(gunzipSync(readFileSync(`test/fixtures/games/${id}.json.gz`)).toString()) as RecordedGame
        : JSON.parse(readFileSync(`${saveDir}/${id.slice(4)}.save.json`, 'utf8'));
      if (!replayExisting && !resuming && save.schemaVersion !== SCHEMA_VERSION) throw new Error('Incompatible input save');
      // Rebuild with current rules. Never accept old state bytes or skip a rejected command.
      // Driver memory starts empty, as it does when loading a player command log.
      if (replayExisting || resuming) fixture.source += `; command replay from ${save.schemaVersion}`;
      if (resumeCommand !== undefined) fixture.source += `; new bot decisions after command ${resumeCommand}`;
      // The saved config is authoritative, including omitted default persona fields.
      fixture.config = save.config;
      const replayed = createGame(save.config);
      Object.assign(game, replayed);
      fixture.log = game.log;
      fixture.positions = [];
      capture();
      for (const command of save.log) {
        // The fixture only needs its declared window. A newer victory rule can
        // make commands after that window invalid without changing its inputs.
        if (replayExisting && game.state.turn >= Math.max(...spec.turns)) break;
        if (resumeTurn !== undefined && game.state.turn >= resumeTurn) break;
        if (resumeCommand !== undefined && game.log.length >= resumeCommand) break;
        const result = dispatch(game, command);
        if (!result.ok) throw new Error(`${id}: turn ${game.state.turn}, refused saved command ${game.log.length}: ${result.error}`);
        capture();
      }
      if (replayExisting && save.schemaVersion === SCHEMA_VERSION) {
        // Adding checkpoints must not change existing continuation inputs. Keep
        // driver memory only when a fresh replay reproduces that position exactly.
        for (const position of fixture.positions) {
          const previous = (save as RecordedGame).positions.find((entry) => entry.turn === position.turn);
          if (previous?.snapshot === position.snapshot) position.memory = previous.memory;
        }
      }
    }
    if (resumeTurn !== undefined && game.state.turn !== resumeTurn) throw new Error(`${id}: saved commands do not reach turn ${resumeTurn}`);
    if (resumeCommand !== undefined && game.log.length !== resumeCommand) throw new Error(`${id}: saved commands do not reach command ${resumeCommand}`);
    if ((!replayExisting && !(saveDir && id.startsWith('six-'))) || resuming) {
      const last = Math.max(...spec.turns);
      while (game.state.turn < last && game.state.winnerId === null) {
        const before = game.state.turn;
        if (id === 'worker-standard') continueWithBotsThinking(game, 1, 'page');
        else driveBots(game, { warn: (message) => { throw new Error(`${id}: ${message}`); } });
        if (game.state.turn === before) throw new Error(`${id}: stalled at ${before}`);
        capture();
        // Yield between turns so a requested stop can reach the CLI's signal handler.
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }
    if (fixture.positions.length !== spec.turns.length) {
      const partial = `test/fixtures/games/${id}.partial.json.gz`;
      writeFileSync(partial, gzipSync(JSON.stringify({ ...fixture, terminal: {
        turn: game.state.turn, winnerId: game.state.winnerId, snapshot: snapshotState(game.state), memory: readHarnessMemory(game.state),
      } }), { level: 9 }));
      throw new Error(`${id}: winner ${game.state.winnerId} at turn ${game.state.turn}, before all required positions; saved ${partial}`);
    }
    const path = `test/fixtures/games/${id}.json.gz`;
    writeFileSync(`${path}.tmp`, gzipSync(JSON.stringify(fixture), { level: 9 }));
    renameSync(`${path}.tmp`, path);
    console.log(`${id}: saved ${fixture.positions.length} positions and ${fixture.log.length} commands`);
  } finally { restoreRules(); }
}

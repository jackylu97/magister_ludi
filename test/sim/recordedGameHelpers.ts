/** Load test inputs without planning their opening again. No runtime saves use this format. */
// @ts-expect-error Node is provided by Vitest, outside the browser TypeScript target.
import { readFileSync } from 'node:fs';
// @ts-expect-error Node is provided by Vitest, outside the browser TypeScript target.
import { gunzipSync } from 'node:zlib';
import { restoreState, type Game } from '../../src/sim/game';
import { SCHEMA_VERSION } from '../../src/sim/state';
import type { Command } from '../../src/sim/commands';
import { adoptHarnessMemory, type HarnessMemory } from '../../src/ai/harnessMemory';
import type { RecordedGameId } from './recordedGameSpecs';
import { recordedRulesKey } from './recordedRules';

export interface RecordedPosition {
  turn: number;
  logLength: number;
  snapshot: string;
  memory?: HarnessMemory;
}
export interface RecordedGame {
  fixtureVersion: 1;
  schemaVersion: number;
  source: string;
  rulesKey?: string;
  config: Game['config'];
  log: Command[];
  positions: RecordedPosition[];
}
const stored = new Map<RecordedGameId, RecordedGame>();

function recording(id: RecordedGameId): RecordedGame {
  let fixture = stored.get(id);
  if (fixture === undefined) {
    const path = new URL(`../fixtures/games/${id}.json.gz`, import.meta.url);
    fixture = JSON.parse(gunzipSync(readFileSync(path)).toString()) as RecordedGame;
    if (fixture.fixtureVersion !== 1 || fixture.schemaVersion !== SCHEMA_VERSION) {
      throw new Error(`${id}: incompatible test fixture; run npm run test:record -- ${id}`);
    }
    stored.set(id, fixture);
  }
  if (fixture.rulesKey !== undefined && fixture.rulesKey !== recordedRulesKey()) {
    throw new Error(`${id}: recorded card rules do not match the active test rules`);
  }
  return fixture;
}

function positionAt(id: RecordedGameId, turn: number): RecordedPosition {
  const fixture = recording(id);
  const position = fixture.positions.find((position) => position.turn === turn);
  if (position === undefined) throw new Error(`${id}: no recorded position at turn ${turn}`);
  return position;
}

/** The cache holds only input data. Every caller receives an independently restored game. */
export function recordedGame(id: RecordedGameId, turn: number): Game {
  const fixture = recording(id);
  const position = positionAt(id, turn);
  const state = restoreState(position.snapshot);
  if (state.turn !== turn || position.logLength > fixture.log.length) throw new Error(`${id}: invalid recorded position`);
  if (position.memory) adoptHarnessMemory(state, position.memory);
  return {
    config: JSON.parse(JSON.stringify(fixture.config)) as Game['config'],
    state,
    log: JSON.parse(JSON.stringify(fixture.log.slice(0, position.logLength))) as Command[],
  };
}

/** Return a command window and its recorded result without running the bot again. */
export function recordedCommandWindow(id: RecordedGameId, from: number, to: number): {
  game: Game; commands: Command[]; expectedSnapshot: string;
} {
  if (to <= from) throw new Error('A recorded command window must end after its starting turn');
  const start = positionAt(id, from);
  const end = positionAt(id, to);
  if (end.logLength <= start.logLength || end.logLength > recording(id).log.length) {
    throw new Error(`${id}: invalid command window`);
  }
  return {
    game: recordedGame(id, from),
    commands: structuredClone(recording(id).log.slice(start.logLength, end.logLength)),
    expectedSnapshot: end.snapshot,
  };
}

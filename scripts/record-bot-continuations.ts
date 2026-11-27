/** Update short policy baselines explicitly after reviewing an intentional bot or rules change. */
import { writeFileSync } from 'node:fs';
import { driveBots } from '../src/ai/driver';
import { recordedGame } from '../test/sim/recordedGameHelpers';
import { digest, digestOfState } from '../test/sim/aiDigestHelpers';
import { SCHEMA_VERSION } from '../src/sim/state';
import { LATE_BOT_TURN } from '../test/sim/recordedGameSpecs';
const pins: Record<string, { state: string; commands: string; count: number }> = {};
for (const id of ['six-duel', 'six-standard'] as const) {
  for (const turn of [1, 41, 81, LATE_BOT_TURN[id]]) {
    const game = recordedGame(id, turn);
    const start = game.log.length;
    for (let i = 0; i < 2 && game.state.winnerId === null; i++) {
      const before = game.state.turn;
      driveBots(game, { warn: (message) => { throw new Error(message); } });
      if (game.state.turn !== before + 1) throw new Error(`${id}: turn ${before} stalled`);
    }
    const commands = game.log.slice(start);
    pins[`${id}/${turn}`] = { state: digestOfState(game.state), commands: digest(JSON.stringify(commands)), count: commands.length };
    console.log(`${id}/${turn}: ${commands.length} commands`);
  }
}
const output = process.argv[2] ?? 'test/fixtures/games/continuation-pins.json';
writeFileSync(output, JSON.stringify({ schemaVersion: SCHEMA_VERSION, turns: 2, pins }, null, 2) + '\n');

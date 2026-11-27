/** Compare draft thresholds from the same replayed position. This changes only the study process. */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createGame, dispatch } from '../src/sim/game';
import { TIER_LADDER } from '../src/sim/statecraftData';
import { greatWorkOpen } from '../src/sim/greatWorkGate';
import { currentWorldAge } from '../src/sim/worldClock';
import { realPlayers, type GameConfig } from '../src/sim/state';
import type { Command } from '../src/sim/commands';
import { GREAT_WORK } from '../src/sim/greatWorkData';
import { driveBots } from '../src/ai/driver';
const [source, thresholdText, output] = process.argv.slice(2);
const threshold = Number(thresholdText);
if (!source || !output || !Number.isSafeInteger(threshold) || threshold <= TIER_LADDER[GREAT_WORK.openingBand - 1]!.drafts) {
 throw new Error('Supply a recorded checkpoint, a draft threshold above Tier IV, and an output path.');
}
const saved: { config: GameConfig; log: Command[] } = JSON.parse(gunzipSync(readFileSync(source)).toString());
const baseline = TIER_LADDER[GREAT_WORK.openingBand]!.drafts;
TIER_LADDER[GREAT_WORK.openingBand]!.drafts = threshold;
const game = createGame(saved.config);
for (const command of saved.log) {
 const result = dispatch(game, command);
 if (!result.ok) throw new Error(result.error);
 if (realPlayers(game.state).some(p => p.statecraft.drafts >= baseline) || greatWorkOpen(game.state)) break;
}
const start = game.state.turn;
const started = performance.now();
let previousAge = currentWorldAge(game.state);
let opening: { turn: number; previousAge: number; command: Command } | null = null;
while (game.state.turn < 150 && !greatWorkOpen(game.state) && game.state.winnerId === null) {
 const before = game.state.turn;
 driveBots(game, { warn: m => { throw new Error(m); }, report: command => {
  if (!opening && greatWorkOpen(game.state)) opening = { turn: game.state.turn, previousAge, command };
  previousAge = currentWorldAge(game.state);
 } });
 if (before === game.state.turn && !greatWorkOpen(game.state)) throw new Error('Stalled');
 console.log(JSON.stringify({threshold, turn: game.state.turn, elapsedMs: performance.now()-started}));
}
const result = { source, threshold, start, opening, finalTurn: game.state.turn, elapsedMs: performance.now()-started,
 ages: (game.state.wagerBook?.ages ?? []).map(a => ({age:a.age,opened:a.opened,closed:a.closed})),
 seats: realPlayers(game.state).map(p => ({name:p.name,drafts:p.statecraft.drafts,alchemy:p.techsResearched.includes('alchemy')}))};
writeFileSync(output, JSON.stringify(result,null,2));
console.log(JSON.stringify(result));

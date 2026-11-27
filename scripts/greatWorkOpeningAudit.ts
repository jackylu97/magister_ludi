/** Replay recorded commands to identify the exact action that opened Age V. No bot planning runs. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { createGame, dispatch } from '../src/sim/game';
import type { Command } from '../src/sim/commands';
import { greatWorkOpen } from '../src/sim/greatWorkGate';
import { currentWorldAge } from '../src/sim/worldClock';
import { realPlayers, type GameConfig } from '../src/sim/state';
import { orderDef } from '../src/sim/statecraftData';

const [directory, output] = process.argv.slice(2);
if (!directory || !output) throw new Error('Supply a calibration output directory and a report path.');
const records = readdirSync(directory).filter(name => /^checkpoint-measure-.*\.json\.gz$/.test(name)).sort();
const report = records.map(name => {
  const saved: { config: GameConfig; log: Command[] } = JSON.parse(gunzipSync(readFileSync(join(directory, name))).toString());
  const game = createGame(saved.config);
  let firstDraft34: { commandCount: number; turn: number } | null = null;
  for (const [index, command] of saved.log.entries()) {
    const previousAge = currentWorldAge(game.state);
    const chosenOrder = command.type === 'chooseOrder'
      ? game.state.players[command.playerId]?.statecraft.pendingOrder?.options[command.optionIndex] : undefined;
    const result = dispatch(game, command);
    if (!result.ok) throw new Error(`${name}: command ${index} was refused: ${result.error}`);
    if (!firstDraft34 && realPlayers(game.state).some(player => player.statecraft.drafts >= 34)) {
      firstDraft34 = { commandCount: index + 1, turn: game.state.turn };
    }
    if (greatWorkOpen(game.state)) return { recording: name, turn: game.state.turn, previousAge,
      commandCount: index + 1, command, chosenOrder, firstDraft34,
      seats: realPlayers(game.state).map(player => ({ playerId: player.id, name: player.name,
        drafts: player.statecraft.drafts, alchemy: player.techsResearched.includes('alchemy'),
        tierVOrders: player.statecraft.orders.filter(id => orderDef(id).band === 5),
      })),
    };
  }
  return { recording: name, turn: game.state.turn, previousAge: currentWorldAge(game.state), firstDraft34, didNotOpen: true };
});
writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
for (const row of report) console.log(JSON.stringify(row));

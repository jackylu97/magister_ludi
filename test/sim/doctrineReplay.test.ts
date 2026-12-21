import { expect, it } from 'vitest';
import { dispatch, loadGame, saveGame, snapshotState } from '../../src/sim/game';
import { recordedCommandWindow } from './recordedGameHelpers';

it('replays a charter and its single Doctrine across saves on both sides of the pick', () => {
  const { game, commands } = recordedCommandWindow('decision-standard', 1, 41);
  const first = commands.findIndex((command) => command.type === 'adoptGovernment');
  expect(first).toBeGreaterThanOrEqual(0);
  for (const command of commands.slice(0, first)) expect(dispatch(game, command).ok).toBe(true);
  const charter = commands[first];
  if (charter.type !== 'adoptGovernment') throw new Error('Missing charter');
  const { playerId } = charter;
  const sc = game.state.players[playerId].statecraft;
  expect(sc.pendingGovernment).toBeDefined();
  expect(sc.pendingOrder).toBeUndefined();
  expect(dispatch(game, charter).ok).toBe(true);
  expect(sc.pendingDoctrine).toBeDefined();
  expect(sc.pendingOrder).toBeUndefined();
  const resumed = loadGame(saveGame(game));
  expect(snapshotState(resumed.state)).toBe(snapshotState(game.state));
  expect(dispatch(resumed, { type: 'chooseDoctrine', playerId, optionIndex: 0 }).ok).toBe(true);
  const after = loadGame(saveGame(resumed));
  expect(snapshotState(after.state)).toBe(snapshotState(resumed.state));
  expect(after.state.players[playerId].statecraft.pendingDoctrine).toBeUndefined();
  expect(after.state.players[playerId].statecraft.pendingOrder).toBeUndefined();
});

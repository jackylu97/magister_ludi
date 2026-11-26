/** Compare full replay and checkpoint loading on recorded command logs. */
import { describe, expect, it } from 'vitest';

import { recordedGame } from '../sim/recordedGameHelpers';
import { lastLoaderMetrics, loadSlotAsync } from '../../src/ui/gameLoader';
import {
  AUTOSAVE_SLOT,
  QUICKSAVE_SLOT,
  createAutosaver,
  makeSavePayload,
  memorySaveStorage,
  writeSave,
} from '../../src/ui/saves';
import {
  checkpointsFor,
  fakeWorkerFactory,
  replayedState,
  stateText,
} from './gameLoaderHelpers';

describe('load checkpoints on recorded command logs', () => {
  it('a checkpoint and its tail land on the same state as the full replay', async () => {
    let game = recordedGame('loader-standard', 31);
    // Loading is the subject here. Replay the stored log to preserve optional
    // undefined fields that the JSON snapshot deliberately omits.
    game.state = replayedState(game);
    const autosaveState = stateText(game.state);
    const storage = memorySaveStorage();
    const { checkpoints } = checkpointsFor();
    const auto = createAutosaver({ storage, onWarn: () => undefined, checkpoints, defer: (t) => t() });
    auto.save(game, 1000);
    await auto.flush();
    const at = game.log.length;

    game = recordedGame('loader-standard', 41);
    game.state = replayedState(game);
    await writeSave(storage, QUICKSAVE_SLOT, makeSavePayload(game, 'Quick Save', 2000));

    const whole = await loadSlotAsync(storage, AUTOSAVE_SLOT, { checkpoints });
    if (whole === null || !whole.ok) throw new Error('expected the autosave to load');
    expect(lastLoaderMetrics()).toMatchObject({ mode: 'checkpoint', resumedFrom: at });
    expect(stateText(whole.game.state)).toBe(autosaveState);

    const tail = await loadSlotAsync(storage, QUICKSAVE_SLOT, {
      checkpoints,
      workerFactory: fakeWorkerFactory(),
    });
    if (tail === null || !tail.ok) throw new Error('expected the quick save to load');
    expect(lastLoaderMetrics()).toMatchObject({ mode: 'worker', resumedFrom: at });
    expect(stateText(tail.game.state)).toBe(stateText(replayedState(game)));
    expect(stateText(tail.game.state)).toBe(stateText(game.state));
  }, 600_000);
});

/** Optional opening-to-late-game diagnosis. Routine tests use short saved-position continuations. */
import { playSeatedGame, sixSeatSpec, digestOfState } from '../test/sim/aiDigestHelpers';
import { expectSixSeatDigest } from '../test/sim/aiDigestPins';
for (const size of ['duel', 'standard'] as const) {
  const played = playSeatedGame(sixSeatSpec(size));
  await expectSixSeatDigest(size, played);
  console.log(JSON.stringify({ size, turns: played.turnsPlayed, digest: digestOfState(played.game.state), winner: played.winnerId }));
}

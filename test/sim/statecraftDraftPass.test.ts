/**
 * **The draft pass** (batch B1, `docs/flags.md` (aaaaaa); the user, 2026-09-15:
 * *"how it's difficult to find the card you're looking for with our long spans
 * of time between drafts, and how expensive re-rolls are"*).
 *
 * Two changes to the *draw* and none to a card, each pinned here at the
 * mechanism: the reroll's ladder is **zeroed by adoption**, and the meter is
 * **flatter**, measured. Two more were ruled and dropped before landing (a line
 * to follow, a card held back from a passed hand — the separate-decks rework
 * of the pool made both redundant); nothing of either is pinned because
 * nothing of either shipped.
 */

import { describe, expect, it } from 'vitest';

import type { Command } from '../../src/sim/commands';
import { dispatch } from '../../src/sim/game';
import { adoptGovernmentAt } from '../../src/sim/statecraft';
import { createGame } from './newGameHelpers';

function game(seed = 7) {
  return createGame({
    seed,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Bey', color: '#1f8a85', isHuman: true },
    ],
    barbarians: false,
  });
}

describe('the reroll starts again under a new government', () => {
  /** Puts the seat in Tier I with the choice of its governments waiting. */
  function climbToCharter(g: ReturnType<typeof game>): void {
    const player = g.state.players[0]!;
    player.statecraft.pendingOrder = { options: ['theFieldMass'] };
    expect(dispatch(g, { type: 'reform', playerId: 0 } as Command).ok).toBe(true);
    expect(player.statecraft.pendingGovernment?.tier).toBe(1);
  }

  it('zeroes rerollsTaken on adoption, and nowhere else', () => {
    const g = game();
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    sc.rerollsTaken = 3;
    // A pick and a pass leave the bill standing — the ladder is not a discount
    // for drafting.
    sc.pendingOrder = { options: ['theFieldMass', 'theCountryFair'] };
    dispatch(g, { type: 'chooseOrder', playerId: 0, optionIndex: 0 } as Command);
    expect(sc.rerollsTaken).toBe(3);
    sc.pendingOrder = { options: ['theCountryFair'] };
    dispatch(g, { type: 'skipOrderOffer', playerId: 0 } as Command);
    expect(sc.rerollsTaken).toBe(3);

    climbToCharter(g);
    sc.rerollsTaken = 3;
    const adopted = adoptGovernmentAt(g.state, player, 0);
    expect(adopted).not.toBeNull();
    expect(sc.rerollsTaken).toBe(0);
  });

  it('zeroes it through the command too', () => {
    const g = game();
    const sc = g.state.players[0]!.statecraft;
    climbToCharter(g);
    sc.rerollsTaken = 5;
    const result = dispatch(g, { type: 'adoptGovernment', playerId: 0, choiceIndex: 0 } as Command);
    expect(result.ok).toBe(true);
    expect(sc.rerollsTaken).toBe(0);
  });
});

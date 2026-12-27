import { expect, it } from 'vitest';
import { createGame } from '../../src/sim/game';
import { LEADER_IDS } from '../../src/sim/leaderData';
import { rankSites } from '../../src/sim/sites';

it('prefers the legal starting tile for each leader before the first move', () => {
  for (const [index, leader] of LEADER_IDS.entries()) {
    const { state } = createGame({
      seed: index + 1, sizeName: 'standard',
      players: ['#ff2700', '#0055ee', '#338877'].map((color, i) => ({
        isHuman: i === 0, name: 'Seat ' + i, leader: LEADER_IDS[(index + i) % LEADER_IDS.length], color,
      })),
    });
    const { col, row } = state.units.find(u => u.type === 'settler' && u.ownerId === 0)!;
    expect(rankSites(state, 0)[0], leader).toMatchObject({ col, row });
  }
}, 60_000);

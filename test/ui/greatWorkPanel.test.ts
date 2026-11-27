import { describe, expect, it } from 'vitest';
import { greatWorkQueueCommand } from '../../src/ui/greatWorkPanel';
import { foldCityAllocation } from '../../src/sim/yields/town';
import { bankedTowardItem } from '../../src/sim/state';
import { accepted, fixture } from '../sim/greatWorkHelpers';

describe('Great Work funding controls', () => {
  it('changes the funding yield without losing queued work or stored production', () => {
    const { state, capital } = fixture();
    capital.queue = [{ kind: 'unit', id: 'worker' }];
    capital.hammerBasket = 12;
    for (const workYield of ['production', 'science', 'culture'] as const) {
      accepted(state, greatWorkQueueCommand(0, capital, workYield));
      expect(capital.queue).toEqual([{ kind: 'project', id: 'greatWork', workYield }, { kind: 'unit', id: 'worker' }]);
      expect(bankedTowardItem(capital, { kind: 'unit', id: 'worker' })).toBe(12);
      const contributions = foldCityAllocation(state, capital).work.filter(line => line.points > 0);
      expect(contributions.length).toBeGreaterThan(0);
      expect(contributions.every(line => line.yield === workYield)).toBe(true);
    }
    accepted(state, greatWorkQueueCommand(0, capital, null));
    expect(capital.queue).toEqual([{ kind: 'unit', id: 'worker' }]);
    expect(capital.hammerBasket).toBe(12);
  });
});

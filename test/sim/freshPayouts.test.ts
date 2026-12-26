/**
 * A card's one-time payout fills its bar on the trigger (`src/sim/freshPayouts.ts`,
 * the user's ruling of 2026-12-25).
 */

import { describe, expect, it } from 'vitest';

import { logCardPayout } from '../../src/sim/cardPayouts';
import {
  foundCityAt,
  growthSettledBy,
  growthThreshold,
  refreshCityDerived,
  settleGrowthWindfall,
} from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { settleFreshPayouts } from '../../src/sim/freshPayouts';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { nextDraftCost } from '../../src/sim/statecraft';
import { explainTechCost, foldTechCost } from '../../src/sim/tech';
import { at, bareState } from './improvementHelpers';

function town(state: GameState, col: number, row: number, population: number): City {
  const city = foundCityAt(state, 0, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** What a trigger that forgot to settle leaves behind: the amount banked and the payout fresh. */
function pay(state: GameState, yieldKey: 'food' | 'production' | 'science' | 'culture', amount: number, city?: City): void {
  const player = playerById(state, 0)!;
  if (yieldKey === 'food') city!.foodBasket += amount;
  else if (yieldKey === 'production') city!.hammerBasket += amount;
  else if (yieldKey === 'science') player.sciencePool += amount;
  else player.culturePool += amount;
  logCardPayout(state, player, { card: 'a', yield: yieldKey, amount, townId: city?.id });
}

describe('a payout fills its bar at once', () => {
  it('grows a town by every citizen the food pays for, and the preview says the same', () => {
    const state = bareState();
    const city = town(state, 5, 5, 2);
    city.foodBasket = 0;
    const grant = growthThreshold(2) + growthThreshold(3);
    const promised = growthSettledBy(state, city, grant);
    city.foodBasket = grant;
    settleGrowthWindfall(state, city);
    expect(city.population).toBe(4);
    expect(promised).toBe(4);
    expect(growthSettledBy(state, city, 0)).toBeNull();
  });

  it('settles all four bars after a command, in every town that was paid', () => {
    const state = bareState();
    const player = playerById(state, 0)!;
    const first = town(state, 5, 5, 3);
    const second = town(state, 11, 5, 3);
    first.foodBasket = 0;
    second.queue = [{ kind: 'building', id: 'monument' }];
    player.researching = 'mining';
    pay(state, 'food', growthThreshold(3), first);
    pay(state, 'production', 1000, second);
    pay(state, 'science', foldTechCost(explainTechCost(state, player, 'mining')));
    pay(state, 'culture', nextDraftCost(state, player));

    // Any accepted order reaches the check.
    const result = applyCommand(state, { type: 'setLockedTiles', playerId: 0, cityId: first.id, cells: [] });
    expect(result.ok).toBe(true);
    expect(first.population).toBe(4);
    expect(second.buildings).toContain('monument');
    expect(player.techsResearched).toContain('mining');
    expect(player.statecraft.pendingOrder).toBeDefined();
    expect(player.statecraft.payouts!.some((record) => record.fresh === true)).toBe(false);
  });

  it('completes a technology with the science a bought unit pays (Royal Army)', () => {
    const state = bareState();
    const player = playerById(state, 0)!;
    const city = town(state, 5, 5, 4);
    // The ability belongs to this leader: "Gaining a military unit grants science
    // equal to half its strength."
    player.leader = 'alexanderTheGreat';
    bumpRevision(state);
    player.researching = 'mining';
    player.gold = 10000;
    // One point short of the technology, so the card's payout is what fills the bar.
    player.sciencePool = foldTechCost(explainTechCost(state, player, 'mining')) - 1;
    const result = applyCommand(state, {
      type: 'purchaseItem', playerId: 0, cityId: city.id, item: { kind: 'unit', id: 'warrior' }, currency: 'gold',
    });
    expect(result.ok).toBe(true);
    expect(player.techsResearched).toContain('mining');
  });

  it('leaves a bar alone when no card paid into it', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    city.foodBasket = growthThreshold(3);
    settleFreshPayouts(state);
    expect(city.population).toBe(3);
  });

  it('drops a payout whose town changed hands', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    pay(state, 'food', growthThreshold(3), city);
    city.ownerId = 1;
    settleFreshPayouts(state);
    expect(city.population).toBe(3);
    expect(playerById(state, 0)!.statecraft.payouts![0]!.fresh).toBeUndefined();
  });
});

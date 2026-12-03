import { expect, it } from 'vitest';
import { AI } from '../../src/ai/aiConfig';
import { valueContext } from '../../src/ai/bot';
import { captureHappinessCost } from '../../src/ai/prices';
import { surplusPointWorth } from '../../src/ai/value';
import { foundCityAt } from '../../src/sim/cities';
import { bumpRevision } from '../../src/sim/state';
import { at, bareState } from './improvementHelpers';

it('prices a captured town as a puppet without changing the town', () => {
  const state = bareState(24, 12);
  const home = foundCityAt(state, 0, at(state, 4, 5));
  const target = foundCityAt(state, 1, at(state, 15, 5));
  home.population = 9;
  target.population = 1;
  bumpRevision(state);
  const small = captureHappinessCost(state, 0, target, AI);
  target.population = 30;
  bumpRevision(state);
  expect(captureHappinessCost(state, 0, target, AI)).toBeGreaterThan(small);
  expect(target.ownerId).toBe(1);
  expect(target.puppet).not.toBe(true);
});

it('prices the food and production a spare happiness point gives each town', () => {
  const state = bareState();
  foundCityAt(state, 0, at(state, 4, 5));
  const player = state.players[0]!;
  player.statecraft.orders.push('theKermis');
  player.statecraft.slots = [{ card: 'theKermis', sealedUntil: state.turn }];
  bumpRevision(state);
  const ctx = valueContext(state, player, undefined, undefined, 'chains');
  // The Kermis pays for every three spare points (the ruling of 2026-12-03),
  // so the point that takes two spare to three is worth a helping, and the
  // point that takes one to two is worth nothing yet.
  expect(surplusPointWorth(ctx, 'happiness', 2)).toBeGreaterThan(0);
  expect(surplusPointWorth(ctx, 'happiness', 1)).toBe(0);
  expect(surplusPointWorth(ctx, 'happiness', -1)).toBe(0);
});

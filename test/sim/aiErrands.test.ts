/**
 * **Patronage, conversion, trade routes and alliances, as a bot forecasts them**
 * (step 7 of `docs/plans/bot-decision-forecasts.md`).
 *
 *   - a patronage is worth what the town's bonus adds to this empire, for as long
 *     as the seat is likely to keep it;
 *   - a mission is worth the difference it makes to a town, and a town that would
 *     convert anyway earns only the turns gained;
 *   - a running route is ended only for a better one that pays for what is lost;
 *   - a defence alliance is worth the help an ally could really bring.
 */

import { describe, expect, it } from 'vitest';

import { aiConfigFor } from '../../src/ai/aiConfig';
import { botSitting, nextBotDecision, valueContext } from '../../src/ai/bot';
import { envoyOutcome, explainPatronBonus, patronTurns } from '../../src/ai/envoys';
import { missionProspects, rankMissions } from '../../src/ai/missions';
import { allianceWorth } from '../../src/ai/pacts';
import { routeSwap } from '../../src/ai/routes';
import { scoreEffects } from '../../src/ai/value';
import { foundCityAt, growthSurplus, refreshCityDerived } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { type IndependentId, INDEPENDENT_RULES } from '../../src/sim/independentData';
import { createMap, getTileAt } from '../../src/sim/map';
import { forecastTide, foundReligion } from '../../src/sim/religion';
import { postTermTurns } from '../../src/sim/routes';
import {
  type City,
  type GameState,
  type IndependentTown,
  type Player,
  type Unit,
  bumpRevision,
  createUnit,
  playerById,
} from '../../src/sim/state';
import type { CardEffect } from '../../src/sim/statecraftData';
import { startRouteAt } from '../../src/sim/trade';
import { TECH_IDS } from '../../src/sim/techData';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { openWar } from '../../src/sim/wars';
import { newGame } from './newGameHelpers';

type Spot = readonly [col: number, row: number, population: number];

/** Open grassland, one list of towns for each seat, all of it seen by seat 0. */
function board(...seats: readonly (readonly Spot[])[]): { state: GameState; player: Player; towns: City[][] } {
  const names = ['Ada', 'Bors', 'Cato'];
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: names.slice(0, Math.max(2, seats.length)).map((name, index) => ({ name, color: `#${index}${index}${index}` })),
  });
  state.map = createMap({ width: 40, height: 20, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(40 * 20).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.turn = 40;
  const towns = seats.map((spots, seat) =>
    spots.map(([col, row, population]) => {
      const city = foundCityAt(state, seat, getTileAt(state.map, col, row)!);
      city.population = population;
      city.largestSize = population;
      city.foundedTurn = 1;
      city.queue = [{ kind: 'unit', id: 'warrior' }];
      refreshCityDerived(state, city);
      return city;
    }),
  );
  for (const player of state.players) player.metSeats = state.players.filter((one) => one !== player).map((one) => one.id);
  for (const spots of seats.slice(1)) for (const [col, row] of spots) createUnit(state, 0, 'scout', col - 1, row);
  recomputeAllVisibility(state);
  bumpRevision(state);
  return { state, player: playerById(state, 0)!, towns };
}

const contextOf = (state: GameState) => valueContext(state, playerById(state, 0)!);

describe('a patronage', () => {
  /** An independent town of this row, on a far city that seat 1 holds on the bench. */
  function independent(state: GameState, city: City, row: IndependentId): IndependentTown {
    const town = { seat: 1, cityId: city.id, row, age: 1, courts: [] } as IndependentTown;
    state.independents = [town];
    bumpRevision(state);
    return town;
  }
  // One citizen each, so an unhappy empire takes no percentage off the figures.
  const four: Spot[] = [[4, 4, 1], [10, 4, 1], [4, 10, 1], [10, 10, 1]];

  it('of Malacca pays 16 gold and 12 food with four Harbours, and what is planned with none', () => {
    const { state, towns } = board(four, [[25, 10, 4]]);
    const malacca = independent(state, towns[1]![0]!, 'malacca');
    const none = explainPatronBonus(contextOf(state), malacca);
    // No Harbour stands, so only the Harbours the towns are expected to build count.
    expect(none.terms.some((term) => /^(gold|food) \+/.test(term.label))).toBe(false);
    for (const city of towns[0]!) city.buildings.push('harbour');
    bumpRevision(state);
    const labels = explainPatronBonus(contextOf(state), malacca).terms.map((term) => term.label);
    expect(labels.some((label) => label.startsWith('gold +16 '))).toBe(true);
    expect(labels.some((label) => label.startsWith('food +12 '))).toBe(true);
    expect(explainPatronBonus(contextOf(state), malacca).total).toBeGreaterThan(none.total);
  });

  it('of Kilwa pays 3 gold for each different luxury', () => {
    const { state, towns } = board([[4, 4, 4]], [[25, 10, 4]]);
    const kilwa = independent(state, towns[1]![0]!, 'kilwa');
    const gold = (): string | undefined =>
      explainPatronBonus(contextOf(state), kilwa).terms.find((term) => term.label.startsWith('gold +'))?.label;
    expect(gold()).toBeUndefined();
    const spots = [[5, 4], [3, 4]] as const;
    for (const [at, id] of (['wine', 'silk'] as const).entries()) {
      const tile = getTileAt(state.map, spots[at]![0], spots[at]![1])!;
      tile.resource = id;
      tile.improvement = 'plantation';
    }
    state.players[0]!.techsResearched.push(...TECH_IDS);
    bumpRevision(state);
    expect(gold()).toMatch(/^gold \+6 /);
  });

  it('is won once: more envoys to a town the seat already leads bring no second bonus', () => {
    const { state, towns } = board(four, [[25, 10, 4]]);
    const city = towns[1]![0]!;
    const town = independent(state, city, 'malacca');
    town.courts = [{ by: 0, quests: INDEPENDENT_RULES.firstPatronEnvoys - 1 }];
    bumpRevision(state);
    expect(envoyOutcome(state, 0, city, 'post')).toMatchObject({ gain: 1, patron: true });
    town.patron = 0;
    bumpRevision(state);
    expect(envoyOutcome(state, 0, city, 'post')).toMatchObject({ gain: 1, patron: false });
  });

  it('is likely to last less while a rival sends envoys quickly', () => {
    const { state, towns } = board(four, [[25, 10, 4]], [[33, 4, 4]]);
    const town = independent(state, towns[1]![0]!, 'malacca');
    expect(patronTurns(state, town, 0, 3)).toBe(Infinity);
    town.courts = [{ by: 2, quests: 2 }];
    expect(patronTurns(state, town, 0, 3)).toBeLessThan(Infinity);
    expect(patronTurns(state, town, 0, 5)).toBeGreaterThan(patronTurns(state, town, 0, 3));
  });
});

describe('a mission', () => {
  function faithful(theirs: Spot[], ours: Spot[] = [[5, 5, 4]]): ReturnType<typeof board> & { faith: number } {
    const set = board(ours, theirs);
    const religion = foundReligion(set.state, set.player);
    set.towns[0]![0]!.followers = { [religion.id]: ours[0]![2] };
    bumpRevision(set.state);
    return { ...set, faith: religion.id };
  }
  const worth = (state: GameState, city: City): number =>
    missionProspects(state, playerById(state, 0)!, contextOf(state)).find((row) => row.city.id === city.id)?.worth.total ?? 0;

  it('is worth less in a town that is about to convert by itself', () => {
    const { state, towns, faith } = faithful([[20, 5, 8]]);
    const town = towns[1]![0]!;
    const cold = worth(state, town);
    town.followers = { [faith]: 4 };
    // The holy city's road reaches it, so its own pressure goes on without a mission.
    town.missions = [{ religion: faith, by: 1, opensTurn: state.turn }];
    bumpRevision(state);
    const warm = worth(state, town);
    expect(cold).toBeGreaterThan(0);
    expect(warm).toBeLessThan(cold);
  });

  it('is worth less when it opens later', () => {
    const { state, player, towns } = faithful([[20, 5, 8]]);
    const ctx = contextOf(state);
    const prospects = missionProspects(state, player, ctx);
    const at = (col: number): number =>
      rankMissions(state, player, ctx, prospects, getTileAt(state.map, col, 5)!, 2).find((row) => row.city === towns[1]![0])!.worth.total;
    expect(at(6)).toBeLessThan(at(19));
  });

  it('is worth something in a town of the seat’s own that follows nobody', () => {
    const { state, towns } = faithful([], [[5, 5, 4], [30, 15, 6]]);
    expect(worth(state, towns[0]![1]!)).toBeGreaterThan(0);
  });

  it('stops growing when the town is converted, and loses to stronger pressure', () => {
    const { towns } = board([[5, 5, 4]], [[20, 5, 6]]);
    const town = towns[1]![0]!;
    const before = JSON.stringify(town);
    const alone = forecastTide(town, 0, 60, [10], [], null);
    const against = forecastTide(town, 0, 60, [10, 40], [], null);
    expect(alone.turnsHeld).toBeGreaterThan(50);
    expect(alone.citizens).toBeLessThanOrEqual(6);
    expect(against.citizens).toBeLessThan(alone.citizens);
    expect(JSON.stringify(town)).toBe(before);
  });

  it('makes The Excommunications worth something only with a war and a town that follows', () => {
    const SLOW: CardEffect[] = [{ kind: 'rule', rule: 'faithfulEnemiesSlow', percent: -50 }];
    const { state, towns, faith } = faithful([[20, 5, 8]]);
    expect(scoreEffects(SLOW, contextOf(state))).toBe(0);
    openWar(state, 0, 1);
    bumpRevision(state);
    const war = scoreEffects(SLOW, contextOf(state));
    towns[1]![0]!.followers = { [faith]: 8 };
    bumpRevision(state);
    expect(scoreEffects(SLOW, contextOf(state))).toBeGreaterThan(war);
  });
});

describe('a running route', () => {
  /** One slot, filled by a route from the first town to the second, `age` turns old. */
  function running(ours: Spot[], age: number, reached = true): { state: GameState; player: Player; towns: City[]; cart: Unit } {
    const { state, player, towns } = board(ours);
    towns[0]![0]!.buildings.push('market');
    const cart = createUnit(state, 0, 'trader', ours[0]![0], ours[0]![1]);
    state.turn = 40 - age;
    startRouteAt(state, cart, towns[0]![0]!, towns[0]![1]!, 'land');
    state.turn = 40;
    if (reached) cart.trade!.reached = true;
    recomputeAllVisibility(state);
    bumpRevision(state);
    return { state, player, towns: towns[0]!, cart };
  }
  const swapOf = ({ state, player }: { state: GameState; player: Player }) => routeSwap(state, player, contextOf(state));
  const poorThenRich: Spot[] = [[4, 5, 2], [9, 5, 2], [4, 12, 24]];

  it('is ended for a better partner, and its caravan takes that partner', () => {
    const set = running(poorThenRich, 30);
    const swap = swapOf(set);
    expect(swap).not.toBeNull();
    expect(swap!.next.pay.total).toBeGreaterThan(swap!.now.total);
    const sitting = botSitting(0);
    const verbs: string[] = [];
    for (let step = 0; step < 60; step++) {
      const decision = nextBotDecision(set.state, 0, sitting);
      if (decision === null) break;
      expect(applyCommand(set.state, decision.command).ok).toBe(true);
      verbs.push(decision.command.type);
    }
    expect(verbs.filter((verb) => verb === 'cancelRoute')).toHaveLength(1);
    expect([set.cart.trade!.from, set.cart.trade!.to]).toEqual([swap!.next.from.id, swap!.next.to.id]);
  });

  it('is kept until its first trip is done', () => {
    expect(swapOf(running(poorThenRich, 30, false))).toBeNull();
  });

  it('is kept when no partner is better, and the board is left as it was', () => {
    const set = running([[4, 5, 8], [9, 5, 8]], 30);
    const before = JSON.stringify(set.state);
    expect(swapOf(set)).toBeNull();
    expect(JSON.stringify(set.state)).toBe(before);
  });

  it('counts a post that is nearly established', () => {
    const nearly = swapOf(running(poorThenRich, postTermTurns() - 1));
    const fresh = swapOf(running(poorThenRich, 1));
    const now = (swap: ReturnType<typeof swapOf>): number => swap?.now.total ?? Infinity;
    expect(now(nearly)).toBeGreaterThan(now(fresh));
  });

  it('counts for nothing with an enemy beside its road', () => {
    const set = running(poorThenRich, 30);
    const raider = createUnit(set.state, 1, 'warrior', 7, 5);
    openWar(set.state, 0, 1);
    set.cart.trade!.hexes = [5 * 40 + 6, 5 * 40 + 7];
    recomputeAllVisibility(set.state);
    bumpRevision(set.state);
    expect(raider.ownerId).toBe(1);
    expect(swapOf(set)!.now.total).toBe(0);
  });

  it('is kept while a town needs its food', () => {
    const set = running(poorThenRich, 30);
    const [from, fed] = set.towns;
    from!.buildings.push('granary', 'well', 'granary', 'well');
    for (const tile of set.state.map.tiles) if (Math.abs(tile.col - 9) <= 3 && Math.abs(tile.row - 5) <= 3) tile.terrain = 'desert';
    const kept = (size: number): boolean => {
      fed!.population = size;
      refreshCityDerived(set.state, fed!);
      bumpRevision(set.state);
      return swapOf(set) === null;
    };
    // The centre alone feeds one citizen. The second lives on what the route brings.
    expect(kept(1)).toBe(false);
    expect(kept(2)).toBe(true);
    expect(growthSurplus(set.state, fed!)).toBe(0);
  });
});

describe('a defence alliance', () => {
  /** Seat 2 is strong beside seat 0. Seat 1 is the ally, and `wall` puts sea between it and seat 2. */
  function worth(wall: boolean): number {
    const { state, player } = board([[8, 10, 4]], [[20, 4, 4]], [[14, 10, 4]]);
    if (wall) {
      for (const tile of state.map.tiles) if (tile.col >= 16 && tile.col <= 18) tile.terrain = 'ocean';
      for (const tile of state.map.tiles) if (tile.col >= 30 && tile.col <= 32) tile.terrain = 'ocean';
    }
    for (let index = 0; index < 6; index++) createUnit(state, 2, 'warrior', 11 + (index % 3), 12 + Math.floor(index / 3));
    for (let index = 0; index < 6; index++) createUnit(state, 1, 'warrior', 21 + (index % 3), 6 + Math.floor(index / 3));
    recomputeAllVisibility(state);
    bumpRevision(state);
    return allianceWorth(state, player, playerById(state, 1)!, 'defence', aiConfigFor(player.persona, 0));
  }

  it('is worth more with an ally that can reach the danger than with one across the sea', () => {
    expect(worth(false)).toBeGreaterThan(worth(true));
    expect(worth(true)).toBeLessThanOrEqual(0);
  });

  it('is worth nothing with nobody to fear', () => {
    const { state, player } = board([[8, 10, 4]], [[20, 10, 4]]);
    expect(allianceWorth(state, player, playerById(state, 1)!, 'defence', aiConfigFor(player.persona, 0))).toBe(0);
  });
});


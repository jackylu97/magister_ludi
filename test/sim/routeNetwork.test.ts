/**
 * The two readings the Caravans chart added (2026-11-26), and the proof that
 * they change no outcome.
 *
 *   · `readRoutes` keeps each offered leg's path (`RouteReadingRow.legs`), the
 *     gate's own survey it used to drop. Every route, mode, figure, refusal and
 *     count it returned before is returned the same.
 *   · `readRouteNetwork` walks each running route's way out and lists the hexes
 *     it still has to pave, and the towns that will reach the capital once they
 *     are laid (`connectedCities` with those hexes counted as road).
 *   · `explainRouteHomeShareBetween` is the tail `explainRouteOwnerYieldBetween`
 *     already added, split out so the screen can print each end of a route.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { tileIndex } from '../../src/sim/map';
import { readRouteNetwork, readRoutes } from '../../src/sim/readings';
import { connectedCities, layRoad } from '../../src/sim/roads';
import { type City, type GameState, bumpRevision, createUnit } from '../../src/sim/state';
import {
  caravanProbeFor,
  explainRouteGates,
  explainRouteHomeShareBetween,
  explainRouteOwnerYieldBetween,
  explainRouteSenderYieldBetween,
  explainRouteYieldBetween,
  foldRouteYield,
  routeLegPath,
  routeIsInternational,
  startRouteAt,
} from '../../src/sim/trade';
import { applyCommand } from '../../src/sim/commands';
import { VISIBLE, isExploredBy } from '../../src/sim/visibility';
import { at, bareState } from './improvementHelpers';

/** Four towns of seat 0, two of seat 1 at peace and in sight, and one route running. */
function world(): { state: GameState; mine: City[]; theirs: City[] } {
  const state = bareState(60, 12);
  state.wars = [];
  const mine = [
    foundCityAt(state, 0, at(state, 3, 3)),
    foundCityAt(state, 0, at(state, 9, 3)),
    foundCityAt(state, 0, at(state, 3, 8)),
    foundCityAt(state, 0, at(state, 9, 8)),
  ];
  const theirs = [foundCityAt(state, 1, at(state, 15, 4)), foundCityAt(state, 1, at(state, 15, 9))];
  mine[0]!.buildings.push('market', 'market', 'market', 'granary', 'library', 'barracks');
  mine[0]!.population = 8;
  for (const town of theirs) state.visibility[0]![tileIndex(state.map, town.col, town.row)] = VISIBLE;
  createUnit(state, 1, 'worker', 4, 4);
  state.players[0]!.gold = 5000;
  bumpRevision(state);
  const bought = applyCommand(state, {
    type: 'buyRoute',
    playerId: 0,
    fromCityId: mine[0]!.id,
    toCityId: mine[3]!.id,
    mode: 'land',
  });
  if (!bought.ok) throw new Error(bought.error);
  return { state, mine, theirs };
}

describe('readRoutes, with the legs kept', () => {
  it('returns the same routes, modes, figures, refusals and counts as the gate and the folds', () => {
    const { state } = world();
    const reading = readRoutes(state, 0);
    // Every ordered pair of a town of seat 0's and a town on its chart, in
    // `state.cities` order twice over, as before.
    const pairs: [City, City][] = [];
    for (const from of state.cities) {
      if (from.ownerId !== 0) continue;
      for (const to of state.cities) {
        if (to.id === from.id || !isExploredBy(state, 0, to.col, to.row)) continue;
        pairs.push([from, to]);
      }
    }
    expect(reading.rows.map((row) => [row.from.id, row.to.id])).toEqual(pairs.map(([a, b]) => [a.id, b.id]));
    for (const row of reading.rows) {
      const gates = explainRouteGates(state, 0, row.from.id, row.to.id);
      const modes = gates.filter((line) => line.refusal === null).map((line) => line.mode);
      expect(row.modes).toEqual(modes);
      expect(row.available).toBe(modes.length > 0);
      expect(row.refusal).toBe(modes.length > 0 ? null : (gates.find((line) => line.mode === 'land')?.refusal ?? null));
      for (const pay of row.pays) {
        const lines = explainRouteOwnerYieldBetween(state, row.from, row.to, pay.mode);
        expect(pay.lines).toEqual(lines);
        expect(pay.total).toEqual(foldRouteYield(lines));
        expect(pay.abroad).toBe(routeIsInternational(row.from, row.to));
      }
      // The legs are the gate's own surveys, for the offered modes only.
      for (const leg of row.legs) {
        const gate = gates.find((line) => line.mode === leg.mode)!;
        expect(gate.refusal).toBeNull();
        expect(leg.path).toEqual(gate.path);
        expect(leg.turns).toBe(gate.turns);
      }
      expect(row.legs.map((leg) => leg.mode)).toEqual(modes);
      const land = gates.find((line) => line.mode === 'land' && line.refusal === null);
      expect(row.turns).toBe((land ?? gates.find((line) => line.refusal === null))?.turns ?? null);
    }
  });

  it('splits the seat’s take into the far end and the origin with no figure lost', () => {
    const { state, mine, theirs } = world();
    for (const [from, to] of [
      [mine[1]!, mine[2]!],
      [mine[0]!, theirs[0]!],
    ] as const) {
      const owner = explainRouteOwnerYieldBetween(state, from, to, 'land');
      const far = routeIsInternational(from, to)
        ? explainRouteSenderYieldBetween(state, from, to, 'land')
        : explainRouteYieldBetween(state, from, to, 'land');
      expect(owner).toEqual([...far, ...explainRouteHomeShareBetween(state, from, to, 'land')]);
    }
  });
});

describe('readRouteNetwork', () => {
  it('walks each running route’s way out with the roster’s caravan, and lists what it has still to pave', () => {
    const { state, mine } = world();
    const network = readRouteNetwork(state, 0);
    expect(network.legs).toHaveLength(1);
    const leg = network.legs[0]!;
    expect([leg.from.id, leg.to.id, leg.mode]).toEqual([mine[0]!.id, mine[3]!.id, 'land']);
    const probe = caravanProbeFor(state, 0, mine[0]!)!;
    expect(leg.path).toEqual(routeLegPath(state, probe, mine[0]!, mine[3]!, 'land'));
    // No road yet: every hex walked is still to pave but the far town's centre.
    expect(leg.unpaved).toBe(leg.path!.length - 1);
    expect(network.paving.size).toBe(leg.unpaved);
    expect(network.paving.has(tileIndex(state.map, mine[3]!.col, mine[3]!.row))).toBe(false);
    // The far town joins the capital once the road is laid, not before.
    expect(network.joined).not.toContain(mine[3]!.id);
    expect(network.joinedWhenLaid).toContain(mine[3]!.id);
  });

  it('counts a laid hex as laid, and a sea route as paving nothing', () => {
    const { state, mine } = world();
    const first = readRouteNetwork(state, 0).legs[0]!;
    const step = first.path![1]!;
    layRoad(at(state, step.col, step.row), 0);
    bumpRevision(state);
    expect(readRouteNetwork(state, 0).legs[0]!.unpaved).toBe(first.unpaved - 1);
    // A sea route: its leg is walked and drawn, and it paves nothing.
    const cart = createUnit(state, 0, 'trader', mine[1]!.col, mine[1]!.row);
    cart.trade = { from: mine[1]!.id, to: mine[2]!.id, outbound: true, sea: true };
    bumpRevision(state);
    const sea = readRouteNetwork(state, 0).legs.find((leg) => leg.unitId === cart.id)!;
    expect(sea.mode).toBe('sea');
    expect(sea.unpaved).toBe(0);
  });

  it('is one object a revision', () => {
    const { state } = world();
    expect(readRouteNetwork(state, 0)).toBe(readRouteNetwork(state, 0));
  });
});

describe('connectedCities with roads assumed', () => {
  it('answers exactly as before when nothing is assumed, and joins through the assumed hexes', () => {
    const state = bareState(30, 6);
    const home = foundCityAt(state, 0, at(state, 3, 3));
    const far = foundCityAt(state, 0, at(state, 9, 3));
    bumpRevision(state);
    expect(connectedCities(state, 0)).toEqual([]);
    const between = new Set<number>();
    for (let col = home.col + 1; col < far.col; col += 1) between.add(tileIndex(state.map, col, 3));
    expect(connectedCities(state, 0, between).map((entry) => entry.city.id)).toEqual([far.id]);
    // Nothing was written: the board still has no road.
    for (const index of between) expect(state.map.tiles[index]!.road).toBeUndefined();
    expect(connectedCities(state, 0)).toEqual([]);
  });

  it('never fills through another seat’s ground, assumed or not', () => {
    const state = bareState(30, 6);
    state.wars = [];
    const home = foundCityAt(state, 0, at(state, 3, 3));
    const far = foundCityAt(state, 0, at(state, 13, 3));
    const theirs = foundCityAt(state, 1, at(state, 8, 1));
    bumpRevision(state);
    const between = new Set<number>();
    for (let col = home.col + 1; col < far.col; col += 1) between.add(tileIndex(state.map, col, 3));
    const blocked = [...between].some((index) => state.tileOwner[index] === theirs.id);
    const joined = connectedCities(state, 0, between).map((entry) => entry.city.id);
    expect(joined.includes(far.id)).toBe(!blocked);
  });
});

void startRouteAt;

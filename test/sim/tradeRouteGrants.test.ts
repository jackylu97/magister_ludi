/**
 * Two route grants from the rulings of 2026-11-27 (`docs/flags.md`, "Playtest
 * notes and rulings of 2026-11-27", part G): "Unlocking currency should unlock
 * 1 trade route for free. All trade route related wonders should give 2
 * additional trade routes."
 *
 * - Currency carries a `routeRider` effect, the same shape The Golden Roads
 *   carries, so `explainRouteSlots` lists it as a line of its own and the
 *   technology's unlock list prints it as a rule.
 * - The three wonders about trade routes each give 2 route slots: the Colossus
 *   (it gave 1), Machu Picchu (it gave 2 already) and the Great Stelae of
 *   Aksum (its effect pays on routes; it gave none).
 */

import { describe, expect, it } from 'vitest';

import { BUILDING_IDS, type BuildingId, buildingDef } from '../../src/sim/buildingData';
import { foundCityAt } from '../../src/sim/cities';
import { bumpRevision, playerById } from '../../src/sim/state';
import { describeBuildingRow, stripRefs } from '../../src/sim/statecraft';
import { techDef } from '../../src/sim/techData';
import { techGifts } from '../../src/sim/techUnlocks';
import { explainRouteSlots, routeSlots } from '../../src/sim/trade';
import { techRuleClauses } from '../../src/ui/techRuleWords';
import { at, bareState } from './improvementHelpers';

/** The wonders whose rows are about trade routes, and the figure each gives. */
const ROUTE_WONDERS: readonly BuildingId[] = ['colossus', 'machuPicchu', 'greatStelaeOfAksum'];

describe('Currency grants a trade route', () => {
  it('carries the route rider, and prints it in the unlock list as a rule', () => {
    expect(techDef('currency').effects).toEqual([{ kind: 'routeRider', extra: 1 }]);
    const gifts = techGifts('currency').map((gift) => `${gift.kind}:${gift.id}`);
    expect(gifts).toContain('techEffect:currency');
    expect(techRuleClauses('currency').map(stripRefs)).toEqual(['Trade routes +1']);
    // The node still opens what it opened before.
    for (const opened of ['unit:trader', 'building:market', 'building:mausoleum']) {
      expect(gifts).toContain(opened);
    }
  });

  it('adds one route slot to an empire that knows it, and none to one that does not', () => {
    const state = bareState();
    foundCityAt(state, 0, at(state, 3, 3));
    foundCityAt(state, 1, at(state, 9, 6));
    const without = playerById(state, 1)!;
    without.techsResearched = without.techsResearched.filter((id) => id !== 'currency');
    bumpRevision(state);
    // The fixture holds Currency for seat 0 and no building that gives a slot.
    expect(explainRouteSlots(state, 0)).toEqual([{ source: 'Technology · Currency', slots: 1 }]);
    expect(routeSlots(state, 0)).toBe(1);
    expect(explainRouteSlots(state, 1)).toEqual([]);
    expect(routeSlots(state, 1)).toBe(0);
  });
});

describe('each wonder about trade routes gives 2 routes', () => {
  it('reads 2 on each row, and prints it on the wonder', () => {
    for (const id of ROUTE_WONDERS) {
      const def = buildingDef(id);
      expect(def.wonder, id).toBe(true);
      expect(def.routeSlots, id).toBe(2);
      const words = describeBuildingRow(id).map((clause) => stripRefs(clause.text));
      expect(words, id).toContain('+2 trade routes for your empire');
    }
  });

  it('adds 2 slots to the empire that holds one', () => {
    for (const id of ROUTE_WONDERS) {
      const state = bareState();
      const town = foundCityAt(state, 0, at(state, 3, 3));
      bumpRevision(state);
      const before = routeSlots(state, 0);
      town.buildings.push(id);
      bumpRevision(state);
      expect(routeSlots(state, 0) - before, id).toBe(2);
      expect(explainRouteSlots(state, 0), id).toContainEqual({
        source: `${buildingDef(id).name} · ${town.name}`,
        slots: 2,
      });
    }
  });

  it('leaves no other wonder with a route slot', () => {
    // The list above is the whole of the wonders that grant routes, so a new
    // route wonder is added there on purpose.
    const granting = BUILDING_IDS.filter(
      (id) => buildingDef(id).wonder === true && (buildingDef(id).routeSlots ?? 0) !== 0,
    );
    expect([...granting].sort()).toEqual([...ROUTE_WONDERS].sort());
  });
});

/**
 * **The age IV build of 2026-11-27** (`docs/plans/age-four-and-tiers-build-2026-11-27.md`).
 *
 * The rows are data. This file checks that each one does what the user ruled,
 * through the same folds the game reads:
 *
 *   - Cartography (id `prospecting`): +3 authority, and a new city starts with
 *     +3 population and claims 3 more hexes;
 *   - The Golden Roads (id `theSilkRoad`): two more trade routes, +3 gold on
 *     each route, and a road step at half price;
 *   - the Printing House: +10% culture in its town, and +3 gold, +3 culture on
 *     each route that leaves its town;
 *   - the Forge, the Bank and the Observatory as changed;
 *   - The Alembic, Uraniborg and The Book of Fires, the three alchemy buildings
 *     that took the bead buildings' places and grant no bead;
 *   - The Holy Office: apostles gain +1 charge;
 *   - the production ladder of mines, lumber mills and quarries;
 *   - The Age of Improvement, widened to Doctrines, wonders and great people;
 *   - The Spice Exchange at half rate with no cap.
 */

import { describe, expect, it, onTestFinished } from 'vitest';

import { grantsABead } from '../../src/sim/buildingData';
import { foundCityAt, ownedTiles, refreshCityDerived } from '../../src/sim/cities';
import { improvementForResource } from '../../src/sim/improvementData';
import { resourceDef } from '../../src/sim/resourceData';
import { raiseImprovement, type Tile } from '../../src/sim/map';
import { explainAuthority } from '../../src/sim/meters';
import { moveProfile, roadStepCostWith } from '../../src/sim/pathfind';
import { explainRouteYieldBetween } from '../../src/sim/routeYields';
import {
  type City,
  type GameState,
  addBuilding,
  bumpRevision,
  createUnit,
  playerById,
} from '../../src/sim/state';
import {
  cardCombatLines,
  cardExtraCharges,
  explainCardCityYields,
  explainCardPercentYields,
} from '../../src/sim/statecraft';
import { type DoctrineId, type OrderId } from '../../src/sim/statecraftData';
import { routeSlots } from '../../src/sim/trade';
import { type TechId } from '../../src/sim/techData';
import { computeFreshwater, neighborInDirection, setRiverEdge } from '../../src/sim/water';
import { cityBuildingLine, explainCityBuildings, foldCity, productionModifiers } from '../../src/sim/yields/town';
import { cityContext, foldTile } from '../../src/sim/yields/hex';
import { at, bareState } from './improvementHelpers';
import { lendDoctrineEffects } from './statecraftHelpers';

/** One town of the given size for seat 0, with an empty queue. */
function town(state: GameState, col: number, row: number, population = 4): City {
  const city = foundCityAt(state, 0, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Seat 0 learns these technologies. */
function learn(state: GameState, ...techs: TechId[]): void {
  const player = playerById(state, 0)!;
  for (const tech of techs) if (!player.techsResearched.includes(tech)) player.techsResearched.push(tech);
  bumpRevision(state);
}

/** Puts an Order in a chair for seat 0. */
function slot(state: GameState, id: string): void {
  const sc = playerById(state, 0)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** What a domestic route from one town to the other pays, summed by voice. */
function route(state: GameState, from: City, to: City): { gold: number; culture: number } {
  const lines = explainRouteYieldBetween(state, from, to);
  return {
    gold: lines.reduce((sum, line) => sum + line.gold, 0),
    culture: lines.reduce((sum, line) => sum + line.culture, 0),
  };
}

/** What one building's own row pays in a town, at the town's size. */
function rowPays(state: GameState, city: City, building: string): { production: number; science: number } {
  const lines = explainCityBuildings(state, city)
    .filter((entry) => entry.building === building)
    .map((entry) => cityBuildingLine(entry, city.population));
  return {
    production: lines.reduce((sum, line) => sum + line.production, 0),
    science: lines.reduce((sum, line) => sum + line.science, 0),
  };
}

/** A card's percentage of one voice in a town. */
function percentOf(state: GameState, city: City, card: string, voice: string): number {
  return explainCardPercentYields(state, city)
    .filter((line) => line.card === card && line.yield === voice)
    .reduce((sum, line) => sum + line.percent, 0);
}

describe('Cartography', () => {
  it('gives +3 authority', () => {
    const state = bareState(24, 10);
    town(state, 3, 4);
    const cartography = () =>
      explainAuthority(state, 0)
        .filter((line) => line.source.includes('Cartography'))
        .reduce((sum, line) => sum + line.value, 0);
    expect(cartography()).toBe(0);
    learn(state, 'prospecting');
    expect(cartography()).toBe(3);
  });

  it('starts a new city with +3 population and 3 more hexes', () => {
    const state = bareState(30, 10);
    const before = foundCityAt(state, 0, at(state, 3, 4));
    bumpRevision(state);
    learn(state, 'prospecting');
    const after = foundCityAt(state, 0, at(state, 20, 4));
    bumpRevision(state);
    expect(after.population).toBe(before.population + 3);
    expect(ownedTiles(state, after).length).toBe(ownedTiles(state, before).length + 3);
  });
});

describe('The Golden Roads', () => {
  it('gives two more trade routes', () => {
    const state = bareState(24, 10);
    const home = town(state, 3, 4);
    addBuilding(state, home, 'market');
    bumpRevision(state);
    const before = routeSlots(state, 0);
    learn(state, 'theSilkRoad');
    expect(routeSlots(state, 0)).toBe(before + 2);
  });

  it('pays +3 gold on each of your trade routes, both ways', () => {
    const state = bareState(24, 10);
    const a = town(state, 3, 4);
    const b = town(state, 14, 4);
    const there = route(state, a, b).gold;
    const back = route(state, b, a).gold;
    learn(state, 'theSilkRoad');
    expect(route(state, a, b).gold).toBe(there + 3);
    expect(route(state, b, a).gold).toBe(back + 3);
  });

  it('halves the price of a road step, so units move about twice as far along roads', () => {
    const state = bareState(24, 10);
    town(state, 3, 4);
    const walker = createUnit(state, 0, 'warrior', 8, 4);
    bumpRevision(state);
    const before = moveProfile(state, walker).roadStep ?? roadStepCostWith(0);
    learn(state, 'theSilkRoad');
    const after = moveProfile(state, walker).roadStep ?? roadStepCostWith(0);
    expect(after).toBe(roadStepCostWith(-50));
    expect(after).toBeLessThan(before);
    // Five fifteenths become two. The denominator of fifteen cannot write a
    // sixth of a point (two and a half fifteenths), and the snap rounds the
    // half down, so a unit moves two and a half times as far along roads.
    expect([before * 15, after * 15].map(Math.round)).toEqual([5, 2]);
  });
});

describe('the Printing House', () => {
  it('pays +3 gold and +3 culture on routes that leave its town, and nothing on routes that arrive', () => {
    const state = bareState(24, 10);
    const press = town(state, 3, 4);
    const other = town(state, 14, 4);
    const out = route(state, press, other);
    const home = route(state, other, press);
    addBuilding(state, press, 'printingHouse');
    bumpRevision(state);
    expect(route(state, press, other)).toEqual({ gold: out.gold + 3, culture: out.culture + 3 });
    expect(route(state, other, press)).toEqual(home);
  });

  it('gives +10% culture in its town and no flat yield', () => {
    const state = bareState(24, 10);
    const press = town(state, 3, 4);
    const before = foldCity(state, press);
    addBuilding(state, press, 'printingHouse');
    bumpRevision(state);
    expect(percentOf(state, press, 'printingHouse', 'culture')).toBe(10);
    expect(percentOf(state, press, 'printingHouse', 'science')).toBe(0);
    expect(percentOf(state, press, 'printingHouse', 'production')).toBe(0);
    expect(foldCity(state, press).science).toBe(before.science);
  });
});

describe('the Forge, the Bank and the Observatory', () => {
  it('Forge: +4 production and +10% production in its town, and nothing toward units', () => {
    const state = bareState(24, 10);
    const city = town(state, 3, 4);
    addBuilding(state, city, 'workshop');
    bumpRevision(state);
    addBuilding(state, city, 'forge');
    bumpRevision(state);
    expect(percentOf(state, city, 'forge', 'production')).toBe(10);
    expect(rowPays(state, city, 'forge').production).toBe(4);
    const towardUnits = productionModifiers(state, city, { kind: 'unit', id: 'warrior' as never });
    expect(towardUnits.filter((line) => line.source.includes('Forge'))).toEqual([]);
  });

  it('Bank: +20% gold in its town, with no trade route', () => {
    const state = bareState(24, 10);
    const city = town(state, 3, 4);
    addBuilding(state, city, 'market');
    addBuilding(state, city, 'bank');
    bumpRevision(state);
    expect(percentOf(state, city, 'bank', 'gold')).toBe(20);
  });

  it('Observatory: +3 science and +10% science', () => {
    const state = bareState(24, 10);
    const city = town(state, 3, 4);
    addBuilding(state, city, 'observatory');
    bumpRevision(state);
    expect(percentOf(state, city, 'observatory', 'science')).toBe(10);
    expect(rowPays(state, city, 'observatory').science).toBe(3);
  });
});

describe('the three alchemy buildings', () => {
  it('grant no bead', () => {
    for (const id of ['theAlembic', 'uraniborg', 'theBookOfFires'] as const) {
      expect(grantsABead(id), id).toBe(false);
    }
  });

  it('The Alembic: its town gains +1 science for every two citizens', () => {
    const state = bareState(24, 10);
    const city = town(state, 3, 4, 8);
    addBuilding(state, city, 'theAlembic');
    bumpRevision(state);
    expect(rowPays(state, city, 'theAlembic')).toEqual({ production: 0, science: 4 });
  });

  it('Uraniborg: each town with a University gains +3 science', () => {
    const state = bareState(30, 10);
    const seat = town(state, 3, 4);
    const scholars = town(state, 14, 4);
    const plain = town(state, 25, 4);
    addBuilding(state, seat, 'university');
    addBuilding(state, scholars, 'university');
    addBuilding(state, seat, 'uraniborg');
    bumpRevision(state);
    const paid = (city: City): number =>
      explainCardCityYields(state, city)
        .filter((line) => line.card === 'uraniborg')
        .reduce((sum, line) => sum + line.science, 0);
    expect(paid(seat)).toBe(3);
    expect(paid(scholars)).toBe(3);
    expect(paid(plain)).toBe(0);
  });

  it('The Book of Fires: your units gain +6 strength', () => {
    const state = bareState(24, 10);
    const city = town(state, 3, 4);
    const soldier = createUnit(state, 0, 'warrior', 8, 4);
    bumpRevision(state);
    const strength = (): number =>
      cardCombatLines(state, {
        unit: soldier,
        side: 'attack',
        tile: at(state, 8, 4),
        vsBarbarians: false,
        vsCity: false,
        targetHp: 100,
        targetMaxHp: 100,
      }).reduce((sum, line) => sum + line.amount, 0);
    const before = strength();
    addBuilding(state, city, 'theBookOfFires');
    bumpRevision(state);
    expect(strength()).toBe(before + 6);
  });
});

describe('The Holy Office', () => {
  it('gives apostles made after it one more charge', () => {
    const state = bareState(24, 10);
    town(state, 3, 4);
    expect(cardExtraCharges(state, 0, 'apostle')).toBe(0);
    learn(state, 'theHolyOffice');
    expect(cardExtraCharges(state, 0, 'apostle')).toBe(1);
    expect(cardExtraCharges(state, 0, 'missionary' as never)).toBe(0);
  });
});

describe('the production ladder of mines, lumber mills and quarries', () => {
  /** A town with a mine on a hill, a lumber mill in a forest and a quarry on stone. */
  function works(): { state: GameState; city: City; mine: Tile; mill: Tile; quarry: Tile } {
    const state = bareState(16, 10);
    const city = town(state, 5, 5);
    const centre = at(state, 5, 5);
    const mine = neighborInDirection(state.map, centre, 0)!;
    mine.hills = true;
    raiseImprovement(mine, 'mine', state.turn);
    const mill = neighborInDirection(state.map, centre, 2)!;
    mill.feature = 'forest';
    raiseImprovement(mill, 'lumbermill', state.turn);
    const quarry = neighborInDirection(state.map, centre, 4)!;
    quarry.resource = 'stone' as never;
    raiseImprovement(quarry, 'quarry', state.turn);
    // The shared fixture holds every technology that opens a thing, these five
    // among them. Take them away, so the test can learn them one at a time.
    const player = playerById(state, 0)!;
    player.techsResearched = player.techsResearched.filter((tech) => !LADDER.includes(tech));
    bumpRevision(state);
    return { state, city, mine, mill, quarry };
  }

  const LADDER: readonly TechId[] = ['siegecraft', 'ironWorking', 'engineering', 'machinery', 'feudalism'];

  const production = (state: GameState, city: City, tile: Tile): number =>
    foldTile(tile, cityContext(state, city)).production;

  it('raises each by +1 production at the technologies the user approved', () => {
    const { state, city, mine, mill, quarry } = works();
    const base = { mine: production(state, city, mine), mill: production(state, city, mill), quarry: production(state, city, quarry) };
    const step = (tech: TechId, expected: { mine: number; mill: number; quarry: number }): void => {
      learn(state, tech);
      expect(
        { mine: production(state, city, mine), mill: production(state, city, mill), quarry: production(state, city, quarry) },
        tech,
      ).toEqual({ mine: base.mine + expected.mine, mill: base.mill + expected.mill, quarry: base.quarry + expected.quarry });
    };
    step('siegecraft', { mine: 0, mill: 0, quarry: 1 });
    step('ironWorking', { mine: 1, mill: 0, quarry: 1 });
    step('engineering', { mine: 1, mill: 1, quarry: 1 });
    step('machinery', { mine: 2, mill: 2, quarry: 1 });
    step('feudalism', { mine: 2, mill: 2, quarry: 2 });
  });

  it('no longer raises mines at Cartography', () => {
    const { state, city, mine } = works();
    const before = production(state, city, mine);
    learn(state, 'prospecting');
    expect(production(state, city, mine)).toBe(before);
  });
});

describe('The Age of Improvement, widened to every card', () => {
  /**
   * A town with a dry farm, a farm beside a river, a camp and a mine. Each
   * carries a line from another card class: a Doctrine (Bound to the Soil, on
   * farms), two wonders (the Temple of Artemis, on camps, and the Hanging
   * Gardens, on farms with fresh water in every town since the ruling of
   * 2026-12-03) and a great person's legacy (Ea-nasir, on mines).
   */
  function board(): { state: GameState; city: City; farm: Tile; wet: Tile; camp: Tile; mine: Tile } {
    const state = bareState(16, 10);
    const city = town(state, 5, 5, 6);
    const centre = at(state, 5, 5);
    const farm = neighborInDirection(state.map, centre, 0)!;
    raiseImprovement(farm, 'farm', state.turn);
    const wet = neighborInDirection(state.map, centre, 3)!;
    setRiverEdge(state.map, wet, 3);
    computeFreshwater(state.map);
    raiseImprovement(wet, 'farm', state.turn);
    const camp = neighborInDirection(state.map, centre, 1)!;
    raiseImprovement(camp, 'camp', state.turn);
    const mine = neighborInDirection(state.map, centre, 4)!;
    mine.hills = true;
    raiseImprovement(mine, 'mine', state.turn);
    const player = playerById(state, 0)!;
    player.statecraft.doctrines.push('boundToTheSoil' as DoctrineId);
    player.legacies = [{ id: 'eaNasir', age: 1 } as never];
    addBuilding(state, city, 'templeOfArtemis');
    addBuilding(state, city, 'hangingGardens');
    bumpRevision(state);
    return { state, city, farm, wet, camp, mine };
  }

  type Bag = { food: number; production: number; gold: number };
  const bag = (state: GameState, city: City, tile: Tile): Bag => {
    const all = foldTile(tile, cityContext(state, city));
    return { food: all.food, production: all.production, gold: all.gold };
  };

  it('doubles what Doctrines, wonders and great people pay on improved hexes', () => {
    // Bound to the Soil's farm line from before the Expansionist build of
    // 2026-12-18 (it pays on unique improvements now), lent for this test.
    const restore = lendDoctrineEffects('boundToTheSoil' as DoctrineId, [
      { kind: 'pays', where: 'hex', on: { test: 'improvement', improvement: 'farm' }, food: 1, production: 1 },
    ]);
    onTestFinished(restore);
    const { state, city, farm, wet, camp, mine } = board();
    expect(wet.freshwater).toBe(true);
    const before = { farm: bag(state, city, farm), wet: bag(state, city, wet), camp: bag(state, city, camp), mine: bag(state, city, mine) };
    slot(state, 'theAgeOfImprovement');
    // The Doctrine: +1 food and +1 production on a farm, once more.
    expect(bag(state, city, farm)).toEqual({ ...before.farm, food: before.farm.food + 1, production: before.farm.production + 1 });
    // The Doctrine and the Hanging Gardens (+1 food) on the farm with fresh
    // water.
    expect(bag(state, city, wet)).toEqual({ ...before.wet, food: before.wet.food + 2, production: before.wet.production + 1 });
    // The unscoped Temple of Artemis: +1 food on a camp, once more.
    expect(bag(state, city, camp)).toEqual({ ...before.camp, food: before.camp.food + 1 });
    // Ea-nasir's legacy: +2 gold on a mine, once more.
    expect(bag(state, city, mine)).toEqual({ ...before.mine, gold: before.mine.gold + 2 });
  });

  it('does not double the hex\'s own yield where no card pays', () => {
    const state = bareState(16, 10);
    const city = town(state, 5, 5, 6);
    const farm = neighborInDirection(state.map, at(state, 5, 5), 0)!;
    raiseImprovement(farm, 'farm', state.turn);
    bumpRevision(state);
    const before = bag(state, city, farm);
    slot(state, 'theAgeOfImprovement');
    expect(bag(state, city, farm)).toEqual(before);
  });
});

describe('The Spice Exchange', () => {
  it('pays +2% science and culture for each different luxury, with no cap', () => {
    // The age IV build of 2026-11-27: half the old +4%, and the cap of eight
    // luxuries (+32%) is gone. Ten luxuries pay +20%.
    const state = bareState(24, 12);
    const city = town(state, 8, 6);
    slot(state, 'theSpiceExchange');
    expect(percentOf(state, city, 'theSpiceExchange', 'science')).toBe(0);
    const luxuries = ['silk', 'wine', 'spices', 'incense', 'dyes', 'tea', 'coffee', 'cotton', 'sugar', 'olives'];
    const player = playerById(state, 0)!;
    luxuries.forEach((luxury, i) => {
      const tile = at(state, 4 + (i % 5) * 2, i < 5 ? 2 : 10);
      state.tileOwner[tile.row * state.map.width + tile.col] = city.id;
      const reveal = resourceDef(luxury as never).requiresTech;
      if (reveal && !player.techsResearched.includes(reveal)) player.techsResearched.push(reveal);
      tile.resource = luxury as never;
      raiseImprovement(tile, improvementForResource(luxury as never)!, state.turn);
    });
    bumpRevision(state);
    expect(percentOf(state, city, 'theSpiceExchange', 'science')).toBe(20);
    expect(percentOf(state, city, 'theSpiceExchange', 'culture')).toBe(20);
  });
});

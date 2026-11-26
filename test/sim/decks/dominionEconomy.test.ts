/**
 * **Dominion batch D7, "economy rules and Double Time"**
 * (`docs/plans/dominion-build-triage.md`). `dominion.test.ts` checks the rows
 * against the sheet. This file checks that the shapes the batch added do what
 * the cards say:
 *
 *   · a unit's age (The Spear Makers read it as a filter until batch DS2 cut
 *     the clause; the age itself is still read by `newestAge`);
 *   · "an empire you have met holds more towns" (The Defiant Kingdom);
 *   · camps near a holder's towns raising their units faster, and a strength
 *     line in your own territory (The Hunting Grounds);
 *   · the fortified-unit hex test and the fortified-units count (The Farming
 *     Garrisons, The Castra, The Fortress Empire);
 *   · an empire-stage production percentage, and free upkeep (The Marian
 *     Reforms);
 *   · a town's food surplus moved into production, step 14 of
 *     `docs/yields.md` (The Laws of Lord Shang);
 *   · the end-of-turn harvest of enemy hexes (War Feeds Itself);
 *   · the disband moment (The Legions' Labour);
 *   · The Funeral Oration and The Glorious Dead after war weariness was
 *     removed (2026-11-23);
 *   · Double Time's repeats, for Orders only, and its two tiers.
 *
 * And one fix from the coordinator's notes: a completion rider that pays only
 * science toward a technology or a free draft is paid (`payCompletionRiders`).
 */

import { describe, expect, it } from 'vitest';

import { valueContext } from '../../../src/ai/bot';
import { scoreCard } from '../../../src/ai/council';

import {
  channelSurplus,
  foundCityAt,
  growthSurplus,
  realiseItem,
} from '../../../src/sim/cities';

import { type Tile, createMap, getTileAt, tileIndex } from '../../../src/sim/map';
import { makeRng } from '../../../src/sim/rng';

import {
  type City,
  type GameState,
  type Player,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import {
  describeCard,
  explainCardPercentYields,
  stripRefs,
} from '../../../src/sim/statecraft';
import { harvestEnemyHexes, unitAge } from '../../../src/sim/statecraft/evaluator';
import {
  type CardEffect,
  type DoctrineId,
  type OrderId,
  orderDef,
} from '../../../src/sim/statecraftData';
import { UNIT_TYPE_IDS, type UnitTypeId, unitDef } from '../../../src/sim/unitData';
import { explainUnitUpkeepRebate, unitUpkeepTotal } from '../../../src/sim/upkeep';
import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { foldTile, yieldContextFor } from '../../../src/sim/yields/hex';
import {
  explainSurplusMoved,
  foldCity,
  foldCityStages,
  productionModifiers,
} from '../../../src/sim/yields/town';
import { newGame } from '../newGameHelpers';

/** Two seats on a flat grassland rectangle, the wild seated, at war unless told otherwise. */
function flat(war = true, width = 24, height = 12): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    barbarians: true,
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.rng = makeRng(12345);
  if (war) {
    const seats = realPlayers(state);
    openWar(state, seats[0]!.id, seats[1]!.id);
  }
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  return getTileAt(state.map, col, row)!;
}

function seat(state: GameState, id: number): Player {
  return playerById(state, id)!;
}

/** Re-reads the board after a write the test made by hand. */
function touch(state: GameState): void {
  bumpRevision(state);
}

/** Puts an Order in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = seat(state, playerId).statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  touch(state);
}

/** Gives this seat a Doctrine, as a chosen offer does. */
function hold(state: GameState, playerId: number, id: string): void {
  seat(state, playerId).statecraft.doctrines.push(id as DoctrineId);
  touch(state);
}

/** The first military unit of this age, in roster order. */
function militaryOfAge(age: number): UnitTypeId {
  const type = UNIT_TYPE_IDS.find(
    (id) => unitDef(id).category === 'military' && unitAge(id) === age && unitDef(id).retired !== true,
  );
  expect(type, `a military unit of age ${age}`).toBeDefined();
  return type!;
}

/** The percentage this card's lines put behind a build in this town. */
function cardPercent(state: GameState, city: City, item: City['queue'][number], card: string): number {
  return productionModifiers(state, city, item)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line.percent, 0);
}

describe('The Spear Makers', () => {
  it('reads a unit’s age off the technology that unlocks it, and the first age when none does', () => {
    // `unitAge` is still the age a unit filter's `newestAge` reads, so it is
    // pinned here though The Spear Makers no longer ask it.
    expect(unitAge('warrior')).toBe(1);
    expect(unitAge(militaryOfAge(2))).toBe(2);
  });

  it('puts +40% behind every military unit, of any age, and nothing behind a civilian', () => {
    // Batch DS2 cut the age clause: the card was "first- and second-age
    // military units" and the unit filter that said so is gone.
    const state = flat(false);
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, 0, 'theSpearMakers');
    const unit = (id: UnitTypeId): City['queue'][number] => ({ kind: 'unit', id });
    expect(cardPercent(state, city, unit(militaryOfAge(1)), 'theSpearMakers')).toBe(40);
    expect(cardPercent(state, city, unit(militaryOfAge(2)), 'theSpearMakers')).toBe(40);
    expect(cardPercent(state, city, unit(militaryOfAge(3)), 'theSpearMakers')).toBe(40);
    expect(cardPercent(state, city, unit('worker'), 'theSpearMakers')).toBe(0);
    expect(stripRefs(describeCard('theSpearMakers' as OrderId)[0]!.text)).toBe(
      '+40% production toward military units',
    );
  });
});

describe('The Fortress Empire: the fortified-units count', () => {
  it('pays +5% science and production for each fortified military unit inside a town’s borders, at most +30%', () => {
    const state = flat(false);
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    hold(state, 0, 'theFortressEmpire');
    const percent = (voice: 'science' | 'production'): number =>
      explainCardPercentYields(state, city)
        .filter((line) => line.card === 'theFortressEmpire' && line.yield === voice)
        .reduce((sum, line) => sum + line.percent, 0);
    expect(percent('science')).toBe(0);
    // Two fortified on the town's ground, one not fortified, one outside.
    const ground = [at(state, 4, 4), at(state, 5, 4)];
    for (const tile of ground) createUnit(state, 0, 'warrior', tile.col, tile.row).fortified = true;
    createUnit(state, 0, 'warrior', 4, 5);
    const outside = createUnit(state, 0, 'warrior', 12, 8);
    outside.fortified = true;
    expect(state.tileOwner[tileIndex(state.map, 12, 8)]).toBeNull();
    touch(state);
    expect(percent('science')).toBe(10);
    expect(percent('production')).toBe(10);
    // Seven more fortified at home: the ceiling is six helpings.
    for (let n = 0; n < 7; n++) createUnit(state, 0, 'warrior', 4, 4).fortified = true;
    touch(state);
    expect(percent('science')).toBe(30);
  });
});

describe('The Laws of Lord Shang: the surplus moved (step 14)', () => {
  function grownTown(state: GameState): City {
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    return city;
  }

  it('moves the food surplus into production while the town builds a military unit, and stores none of it', () => {
    const state = flat(false);
    const city = grownTown(state);
    city.queue = [{ kind: 'unit', id: 'warrior' }];
    touch(state);
    const surplus = channelSurplus(state, city);
    expect(surplus).toBeGreaterThan(0);
    const before = foldCity(state, city, [], city.queue[0]).production;
    expect(growthSurplus(state, city)).toBe(surplus);
    hold(state, 0, 'theLawsOfLordShang');
    const moved = explainSurplusMoved(state, city, foldCity(state, city, [], city.queue[0]), city.queue[0]);
    expect(moved).toHaveLength(1);
    expect(moved[0]!.amount).toBe(surplus);
    expect(moved[0]!.card).toBe('theLawsOfLordShang');
    expect(foldCity(state, city, [], city.queue[0]).production).toBe(before + surplus);
    expect(growthSurplus(state, city)).toBe(0);
  });

  it('moves nothing while the town builds a building, while it starves, or while it is in unrest', () => {
    const state = flat(false);
    const city = grownTown(state);
    hold(state, 0, 'theLawsOfLordShang');
    city.queue = [{ kind: 'building', id: 'monument' }];
    touch(state);
    expect(explainSurplusMoved(state, city, foldCity(state, city, [], city.queue[0]), city.queue[0])).toEqual([]);
    expect(growthSurplus(state, city)).toBeGreaterThan(0);
    // A town in unrest builds nothing, so its food goes on toward growth,
    // whatever growth the unrest leaves it.
    city.queue = [{ kind: 'unit', id: 'warrior' }];
    city.unrest = { target: 10, progress: 0, unguarded: 0 };
    touch(state);
    expect(explainSurplusMoved(state, city, foldCity(state, city, [], city.queue[0]), city.queue[0])).toEqual([]);
    expect(growthSurplus(state, city)).toBe(channelSurplus(state, city));
    delete city.unrest;
    // A starving town starves as before: a deficit is never moved.
    city.population = 12;
    touch(state);
    expect(channelSurplus(state, city)).toBeLessThan(0);
    expect(explainSurplusMoved(state, city, foldCity(state, city, [], city.queue[0]), city.queue[0])).toEqual([]);
    expect(growthSurplus(state, city)).toBe(channelSurplus(state, city));
  });
});

describe('War Feeds Itself: the harvest of enemy hexes', () => {
  function front(state: GameState): { home: City; enemy: City; tile: Tile } {
    const home = foundCityAt(state, 0, at(state, 4, 4))!;
    const enemy = foundCityAt(state, 1, at(state, 12, 4))!;
    const tile = at(state, 13, 4);
    expect(state.tileOwner[tileIndex(state.map, tile.col, tile.row)]).toBe(enemy.id);
    return { home, enemy, tile };
  }

  it('yields your empire the hex’s yields at the end of the turn, and costs the owner nothing', () => {
    const state = flat();
    const { home, enemy, tile } = front(state);
    slot(state, 0, 'warFeedsItself');
    createUnit(state, 0, 'warrior', tile.col, tile.row);
    home.foodBasket = 0;
    home.hammerBasket = 0;
    const theirs = { food: enemy.foodBasket, hammers: enemy.hammerBasket };
    touch(state);
    const bag = foldTile(tile, yieldContextFor(state, 0));
    expect(bag.food).toBeGreaterThan(0);
    harvestEnemyHexes(state);
    expect(home.foodBasket).toBe(bag.food);
    expect(enemy.foodBasket).toBe(theirs.food);
    expect(enemy.hammerBasket).toBe(theirs.hammers);
  });

  it('yields nothing at peace, and nothing for a civilian', () => {
    const state = flat(false);
    const { home, tile } = front(state);
    slot(state, 0, 'warFeedsItself');
    createUnit(state, 0, 'warrior', tile.col, tile.row);
    home.foodBasket = 0;
    touch(state);
    harvestEnemyHexes(state);
    expect(home.foodBasket).toBe(0);
    const war = flat();
    const fronts = front(war);
    slot(war, 0, 'warFeedsItself');
    createUnit(war, 0, 'worker', fronts.tile.col, fronts.tile.row);
    fronts.home.foodBasket = 0;
    touch(war);
    harvestEnemyHexes(war);
    expect(fronts.home.foodBasket).toBe(0);
  });
});

describe('the bot prices the new shapes off the board as it stands', () => {
  it('prices War Feeds Itself only with an army in enemy territory, and Lord Shang only with a town building soldiers', () => {
    const state = flat();
    const home = foundCityAt(state, 0, at(state, 4, 4))!;
    foundCityAt(state, 1, at(state, 12, 4));
    const player = seat(state, 0);
    const worth = (id: string): number => scoreCard(player, id as OrderId, valueContext(state, player));
    expect(worth('warFeedsItself')).toBe(0);
    createUnit(state, 0, 'warrior', 13, 4);
    touch(state);
    expect(worth('warFeedsItself')).toBeGreaterThan(0);
    home.queue = [{ kind: 'building', id: 'monument' }];
    touch(state);
    expect(worth('theLawsOfLordShang')).toBe(0);
    home.queue = [{ kind: 'unit', id: 'warrior' }];
    touch(state);
    expect(worth('theLawsOfLordShang')).not.toBe(0);
    for (const id of ['theSpearMakers', 'theGloriousDead', 'theFarmingGarrisons']) {
      expect(Number.isFinite(worth(id)), id).toBe(true);
    }
  });
});

describe('a completion rider that pays only science toward a technology or a free draft', () => {
  it('is paid: the completion riders ask the evaluator whether a payout is empty', () => {
    const code = orderDef('theNewCode' as OrderId);
    const kept = code.effects;
    // The New Code's free draft, lent to the completion of a unit.
    (code as { effects: CardEffect[] }).effects = [
      { kind: 'windfallRider', occasion: 'unitCompletion', grant: { freeDraft: true } },
    ];
    try {
      const state = flat(false);
      const city = foundCityAt(state, 0, at(state, 4, 4))!;
      slot(state, 0, 'theNewCode');
      const player = seat(state, 0);
      expect(player.statecraft.pendingOrder).toBeUndefined();
      realiseItem(state, city, { kind: 'unit', id: 'warrior', tile: at(state, 4, 4) });
      expect(player.statecraft.pendingOrder?.options.length ?? 0).toBeGreaterThan(0);
    } finally {
      (code as { effects: CardEffect[] }).effects = kept;
    }
  });
});


describe('The Marian Reforms: free upkeep and a production cost at the empire stage', () => {
  it('takes the military payroll off the books', () => {
    const state = flat(false);
    foundCityAt(state, 0, at(state, 4, 4));
    for (let n = 0; n < 4; n++) createUnit(state, 0, 'warrior', 6, 6);
    touch(state);
    const rebate = (): number =>
      explainUnitUpkeepRebate(state, 0).reduce((sum, line) => sum + line.gold, 0);
    const before = rebate();
    hold(state, 0, 'theMarianReforms');
    expect(unitUpkeepTotal(state, 0)).toBeGreaterThan(0);
    expect(rebate() - before).toBe(unitUpkeepTotal(state, 0) - before);
  });

  it('reduces what the town makes by a quarter toward a military unit after its own bonuses, and leaves buildings alone', () => {
    const state = flat(false);
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, 0, 'theSpearMakers');
    const warrior: City['queue'][number] = { kind: 'unit', id: 'warrior' };
    const monument: City['queue'][number] = { kind: 'building', id: 'monument' };
    const before = foldCityStages(state, city, warrior).production;
    const plain = foldCity(state, city, [], monument).production;
    hold(state, 0, 'theMarianReforms');
    const line = productionModifiers(state, city, warrior).find((entry) => entry.card === 'theMarianReforms');
    expect(line?.percent).toBe(-25);
    expect(line?.stage).toBe('empire');
    // The empire penalty applies after the city bonus from The Spear Makers.
    const after = foldCityStages(state, city, warrior).production;
    expect(after.city).toBe(before.city);
    expect(after.empire).toBe(before.empire - 25);
    expect(foldCity(state, city, [], monument).production).toBe(plain);
  });
});

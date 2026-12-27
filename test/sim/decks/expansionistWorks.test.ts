import { useFixtures } from '../expansionistWorksFixtures';
useFixtures();
/**
 * **The Expansionist works, claims and borders** (batch E4 of
 * `docs/plans/expansionist-build-triage.md`). `expansionist.test.ts` checks the
 * rows against the sheet; this file checks what the cards do:
 *
 *   · The Keeps: a work row a seated card opens, one in each town, that pays
 *     what the hexes around it pay and gives its defender +5 (reading 31);
 *   · The Polders: a work on the coast beside your land that yields as a farm on
 *     grassland (reading 32);
 *   · Outposts: a work beyond the borders that claims the unowned ring around
 *     it, and a town founded on it takes that land (reading 33);
 *   · The Garden Frontier: tended works on unowned ground near the borders
 *     (reading 34);
 *   · The Fish Traps: a worker reaches a lake as it reaches the coast, embarked
 *     with Sailing, since the lake ruling of 2026-10-16 (it replaced reading 27);
 *   · The Staked Claims: every unowned hex within two hexes of a new town
 *     (reading 15);
 *   · Rule input 1: the hexes claimed, and its old reward of two citizens in
 *     each of the three smallest towns (reading 35). Since batch E7 the card
 *     leaves an institution instead (`expansionistThemeCards.test.ts`), and no
 *     card uses the old reward, so it is tested on a stand-in reward;
 *   · The Encroaching Fields, Migration and The Great Migration: the two
 *     ten-turn phases (readings 36 to 38);
 *   · the words of all ten.
 *
 * The Garden Frontier is retired since batch E7 of
 * `docs/plans/expansionist-themes-triage.md`. A save may still hold it, so its
 * test stays and seats the row directly (that triage's reading 7).
 */

import { describe, expect, it } from 'vitest';

import {
  foundCityAt,
  refreshCityDerived,
  tileOwnerCityId,
  tileOwnerPlayerId,
} from '../../../src/sim/cities';
import { previewCombat } from '../../../src/sim/combat';
import { applyCommand } from '../../../src/sim/commands';

import { improvementCountsAs, improvementDef, improvementYield } from '../../../src/sim/improvementData';
import { improvementCardError, improvementError } from '../../../src/sim/improvements';
import { mapRange, neighborTiles, raiseImprovement, tileHex, tileIndex } from '../../../src/sim/map';

import { findPath, moveProfile, shoreStepCost, stepCost, tileMoveCost, zocField } from '../../../src/sim/pathfind';

import { RULES } from '../../../src/sim/rulesData';
import {
  type City,
  type GameState,
  bumpRevision,
  createUnit,
  playerById,
} from '../../../src/sim/state';
import { describeCard, stripRefs, tallyOf } from '../../../src/sim/statecraft';
import { type OrderId } from '../../../src/sim/statecraftData';
import { TILE_YIELD_KEYS, readTileYield, terrainDef } from '../../../src/sim/terrainData';
import { explainTileYield, foldTile, yieldContextFor } from '../../../src/sim/yields/hex';
import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** Puts a card in the seat's collection only: a charter, which is never seated. */
function hold(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  bumpRevision(state);
}

/** Takes every card out of this seat's chairs. */
function unseat(state: GameState, playerId: number): void {
  playerById(state, playerId)!.statecraft.slots = [];
  bumpRevision(state);
}

/** One town of the given size for a seat, with an empty queue. */
function town(state: GameState, playerId: number, col: number, row: number, population: number): City {
  const city = foundCityAt(state, playerId, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Builds through the reducer, as a player's command would. */
function build(state: GameState, unitId: number, improvement: string): void {
  const result = applyCommand(state, {
    type: 'buildImprovement',
    playerId: 0,
    unitId,
    improvement: improvement as never,
  });
  expect(result.ok, result.ok ? '' : result.error).toBe(true);
}

const said = (id: string): string[] => describeCard(id as never).map((clause) => stripRefs(clause.text));

describe('the Expansionist batch E4: The Keeps', () => {
  it('opens the Keep when the charter is held and limits it to one in each town', () => {
    const state = bareState();
    const city = town(state, 0, 3, 5, 6);
    const worker = createUnit(state, 0, 'worker', 4, 5);
    bumpRevision(state);
    expect(improvementError(state, worker.id, 'townKeep')).toBe('A keep needs the card The Keeps');
    hold(state, 0, 'theKeeps');
    expect(improvementError(state, worker.id, 'townKeep')).toBeNull();
    build(state, worker.id, 'townKeep');
    expect(at(state, 4, 5).improvement).toBe('townKeep');
    // One in each town: another hex of the same town is refused.
    const second = createUnit(state, 0, 'worker', 3, 4);
    bumpRevision(state);
    expect(improvementError(state, second.id, 'townKeep')).toBe(`${city.name} already has a keep`);
    // Emptying the chairs leaves the charter active.
    unseat(state, 0);
    expect(improvementCardError(state, 0, 'townKeep')).toBeNull();
    expect(at(state, 4, 5).improvement).toBe('townKeep');
  });

  it('pays what each hex around it pays, inside your borders only, never a town or another Keep', () => {
    const state = bareState();
    town(state, 0, 3, 5, 6);
    const keep = at(state, 4, 5);
    raiseImprovement(keep, 'townKeep', state.turn);
    // A farm on one owned neighbour, so the copy is not the bare grass alone.
    const ring = neighborTiles(state.map, tileHex(keep));
    const owned = ring.filter(
      (tile) => tileOwnerPlayerId(state, tile.col, tile.row) === 0 && tileOwnerCityId(state, tile.col, tile.row) !== null,
    );
    const farmed = owned.find((tile) => !(tile.col === 3 && tile.row === 5))!;
    raiseImprovement(farmed, 'farm', state.turn);
    // Another Keep beside it is never copied.
    const rival = owned.find((tile) => tile !== farmed && !(tile.col === 3 && tile.row === 5))!;
    raiseImprovement(rival, 'townKeep', state.turn);
    bumpRevision(state);
    const ctx = yieldContextFor(state, 0);
    const copied = ring.filter(
      (tile) =>
        tileOwnerPlayerId(state, tile.col, tile.row) === 0 &&
        !(tile.col === 3 && tile.row === 5) &&
        tile !== rival,
    );
    // Some hexes are left out: the town's centre, the other Keep, and the
    // unowned second ring.
    expect(copied.length).toBeGreaterThan(0);
    expect(copied.length).toBeLessThan(ring.length);
    const expected = improvementYield('townKeep');
    for (const tile of copied) {
      const theirs = foldTile(tile, ctx);
      for (const voice of TILE_YIELD_KEYS) expected[voice] += theirs[voice];
    }
    const line = explainTileYield(keep, ctx).find((entry) => entry.source === 'Keep')!;
    for (const voice of TILE_YIELD_KEYS) expect(line[voice], voice).toBe(expected[voice]);
    expect(line.food).toBeGreaterThan(0);
    // A context-less reading copies nothing.
    const bare = explainTileYield(keep).find((entry) => entry.source === 'Keep')!;
    expect(bare.food + bare.production + bare.gold).toBe(0);
  });

  it('gives no strength to whoever defends the hex (batch DS3 cut the clause)', () => {
    // The spec of 2026-11-10 removed "units on its tile gain +5 strength", so
    // the Keep's row carries no `defense` and the fight reads no Keep line.
    // A citadel still carries one.
    expect(improvementDef('townKeep').defense).toBeUndefined();
    const state = bareState();
    town(state, 0, 3, 5, 6);
    raiseImprovement(at(state, 4, 5), 'townKeep', state.turn);
    createUnit(state, 0, 'warrior', 4, 5);
    const attacker = createUnit(state, 1, 'warrior', 5, 5);
    bumpRevision(state);
    const plan = previewCombat(state, attacker.id, { col: 4, row: 5 });
    expect(plan.ok === false ? plan.error : 'ok').toBe('ok');
    if (plan.ok) {
      expect(plan.defenderLines.find((line) => line.source === 'Keep')).toBeUndefined();
    }
  });
});

describe('the Expansionist batch E4: The Polders', () => {
  it('raises a polder on a coast hex beside two of your land hexes, for one charge', () => {
    const state = bareState();
    town(state, 0, 3, 5, 3);
    const coast = at(state, 4, 5);
    coast.terrain = 'coast';
    const worker = createUnit(state, 0, 'worker', 4, 5);
    bumpRevision(state);
    expect(improvementError(state, worker.id, 'polder')).toBe('A polder needs the card The Polders');
    hold(state, 0, 'thePolders');
    expect(improvementError(state, worker.id, 'polder')).toBeNull();
    // With too little of your land beside it, refused by the count.
    const land = neighborTiles(state.map, tileHex(coast)).filter(
      (tile) => tile.terrain !== 'coast' && tileOwnerPlayerId(state, tile.col, tile.row) === 0,
    );
    expect(land.length).toBeGreaterThanOrEqual(2);
    const drowned = land.slice(0, land.length - 1);
    for (const tile of drowned) tile.terrain = 'coast';
    bumpRevision(state);
    expect(improvementError(state, worker.id, 'polder')).toBe('A polder needs 2 of your land hexes beside it');
    for (const tile of drowned) tile.terrain = 'grassland';
    bumpRevision(state);
    const before = worker.chargesLeft!;
    build(state, worker.id, 'polder');
    expect(coast.improvement).toBe('polder');
    expect(worker.chargesLeft).toBe(before - 1);
  });

  /**
   * The build of 2026-12-18 made the polder a unique improvement: +3 food and
   * +2 production on the coast hex, one in each town. Since the Tier III build
   * of 2026-12-27 each improved hex beside it adds 1 food, and not only a farm. It no longer yields as a farm or counts as one.
   */
  it('pays +3 food and +2 production on the coast, +1 food for each improved hex beside it, and is not a farm', () => {
    const state = bareState();
    town(state, 0, 3, 5, 3);
    const coast = at(state, 4, 5);
    coast.terrain = 'coast';
    raiseImprovement(coast, 'polder', state.turn);
    bumpRevision(state);
    const paid = foldTile(coast, yieldContextFor(state, 0));
    const sea = readTileYield(terrainDef('coast').yield);
    expect(improvementYield('polder')).toMatchObject({ food: 3, production: 2, gold: 0 });
    expect(paid.food).toBe(sea.food + 3);
    expect(paid.production).toBe(sea.production + 2);
    // A farm beside it adds one food, and so does a mine.
    const [field, hill] = neighborTiles(state.map, tileHex(coast)).filter(
      (tile) => tile.terrain !== 'coast' && !(tile.col === 3 && tile.row === 5),
    );
    raiseImprovement(field!, 'farm', state.turn);
    bumpRevision(state);
    expect(foldTile(coast, yieldContextFor(state, 0)).food).toBe(sea.food + 4);
    raiseImprovement(hill!, 'mine', state.turn);
    bumpRevision(state);
    expect(foldTile(coast, yieldContextFor(state, 0)).food).toBe(sea.food + 5);
    expect(coast.terrain).toBe('coast');
    expect(improvementCountsAs('polder', 'farm')).toBe(false);
    expect(improvementDef('polder').onePerTown).toBe(true);
  });
});

describe('the Expansionist batch E4: Outposts', () => {
  it('goes only on unowned wild ground within three hexes of the borders', () => {
    const state = bareState(16, 10);
    town(state, 0, 2, 5, 3);
    const worker = createUnit(state, 0, 'worker', 5, 5);
    bumpRevision(state);
    // The ground takes it; the card is what is missing.
    expect(improvementError(state, worker.id, 'outpost')).toBe('An outpost needs the card Outposts');
    hold(state, 0, 'outposts');
    expect(improvementError(state, worker.id, 'outpost')).toBeNull();
    // Inside the borders: refused.
    worker.col = 3;
    bumpRevision(state);
    expect(improvementError(state, worker.id, 'outpost')).toBe('An outpost needs unowned ground beyond your borders');
    // Too far out: refused with the reach.
    worker.col = 8;
    bumpRevision(state);
    expect(improvementError(state, worker.id, 'outpost')).toBe('This tile is more than 3 hexes beyond your borders');
  });

  it('gives a town founded on it the land it claimed, and the town stands in its place', () => {
    const state = bareState(16, 10);
    const home = town(state, 0, 2, 5, 3);
    hold(state, 0, 'outposts');
    const worker = createUnit(state, 0, 'worker', 6, 5);
    bumpRevision(state);
    build(state, worker.id, 'outpost');
    const ring = [...mapRange(state.map, tileHex(at(state, 6, 5)), 1)];
    const city = foundCityAt(state, 0, at(state, 6, 5));
    for (const tile of ring) expect(tileOwnerCityId(state, tile.col, tile.row)).toBe(city.id);
    expect(at(state, 6, 5).improvement).toBeUndefined();
    expect(home.id).not.toBe(city.id);
  });


  it('claims its hex and the unowned ring around it for the nearest town, and counts toward Rule input 1', () => {
    const state = bareState(16, 10);
    const home = town(state, 0, 2, 5, 3);
    hold(state, 0, 'outposts');
    slot(state, 0, 'commerceOpenMarket');
    const worker = createUnit(state, 0, 'worker', 6, 5);
    bumpRevision(state);
    build(state, worker.id, 'outpost');
    const ring = [...mapRange(state.map, tileHex(at(state, 6, 5)), 1)];
    for (const tile of ring) expect(tileOwnerCityId(state, tile.col, tile.row), `${tile.col},${tile.row}`).toBe(home.id);
    const sc = playerById(state, 0)!.statecraft;
    expect(tallyOf(sc, 'commerceOpenMarket' as OrderId)).toBe(ring.length);
  });
});

/**
 * **The Fish Traps since the lake ruling** (the user, 2026-10-16, `docs/flags.md`
 * (wwwwww)): a lake is water like the coast. A worker lays fish traps on a coast
 * hex by standing on it, embarked, which needs Sailing. It lays them on a lake
 * the same way now, so the charter opens the row and changes nothing about
 * movement. E4's lake rule for workers (`MoveProfile.wades`) is gone.
 */
describe('the Expansionist batch E4: The Fish Traps', () => {
  it('reaches a lake as it reaches the coast: embarked, with Sailing, charter or not', () => {
    const state = bareState();
    town(state, 0, 3, 5, 3);
    const lake = at(state, 4, 5);
    lake.terrain = 'lake';
    const coast = at(state, 3, 3);
    coast.terrain = 'coast';
    const worker = createUnit(state, 0, 'worker', 3, 4);
    bumpRevision(state);
    // The fixture holds Sailing, so the worker embarks onto either water at
    // one price, before the charter.
    expect(tileMoveCost(lake, moveProfile(state, worker))).toBe(RULES.movement.embarkCost);
    expect(tileMoveCost(coast, moveProfile(state, worker))).toBe(RULES.movement.embarkCost);
    // The charter opens the row. It does not change where the worker may go.
    hold(state, 0, 'theFishTraps');
    expect(tileMoveCost(lake, moveProfile(state, worker))).toBe(RULES.movement.embarkCost);
    // The step onto the lake is a shore crossing, priced by the one step price.
    const mover = moveProfile(state, worker);
    const price = stepCost(state.map, at(state, 3, 4), lake, mover, zocField(state, 0));
    expect(price?.cost).toBe(shoreStepCost(mover, at(state, 3, 4), lake));
    expect(findPath(state, worker, lake)).not.toBeNull();
    // Without Sailing neither water is open, and the charter does not open it.
    const owner = playerById(state, 0)!;
    owner.techsResearched = owner.techsResearched.filter((id) => id !== 'sailing');
    bumpRevision(state);
    expect(tileMoveCost(lake, moveProfile(state, worker))).toBeNull();
    expect(tileMoveCost(coast, moveProfile(state, worker))).toBeNull();
    expect(findPath(state, worker, lake)).toBeNull();
  });

  it('walks onto the lake through the reducer, and lays fish traps there', () => {
    const state = bareState();
    town(state, 0, 3, 5, 3);
    const lake = at(state, 4, 5);
    lake.terrain = 'lake';
    // A fish weir needs a sea resource on a hex beside it (the build of 2026-12-18).
    const shoal = at(state, 5, 5);
    shoal.terrain = 'lake';
    hold(state, 0, 'theFishTraps');
    const walker = createUnit(state, 0, 'worker', 3, 4);
    bumpRevision(state);
    const moved = applyCommand(state, {
      type: 'moveUnit',
      playerId: 0,
      unitId: walker.id,
      target: { col: lake.col, row: lake.row },
    });
    expect(moved.ok, moved.ok ? '' : moved.error).toBe(true);
    expect([walker.col, walker.row]).toEqual([lake.col, lake.row]);
    // A second worker already on the lake, with its movement, lays the work.
    const worker = createUnit(state, 0, 'worker', 4, 5);
    bumpRevision(state);
    expect(improvementError(state, worker.id, 'fishTraps')).toBe('A fish weir needs a water hex carrying a resource beside it');
    shoal.resource = 'fish';
    bumpRevision(state);
    expect(improvementError(state, worker.id, 'fishTraps')).toBeNull();
    // The Floating Gardens were retired on 2026-11-27, so the lake takes no
    // garden, though the fixture holds Irrigation.
    expect(improvementError(state, worker.id, 'floatingGardens')).toBe('Floating gardens are no longer built');
    build(state, worker.id, 'fishTraps');
    expect(lake.improvement).toBe('fishTraps');
    expect(improvementDef('fishTraps').deferred).toBeUndefined();
  });
});

describe('the Expansionist batch E4: The Staked Claims', () => {
  it('claims every unowned hex within two hexes of a new town, and leaves another empire’s alone', () => {
    const state = bareState(16, 10);
    const theirs = town(state, 1, 12, 5, 3);
    // A hex of theirs inside the new town's reach.
    state.tileOwner[tileIndex(state.map, 7, 5)] = theirs.id;
    slot(state, 0, 'theStakedClaims');
    const city = foundCityAt(state, 0, at(state, 5, 5));
    for (const tile of mapRange(state.map, tileHex(at(state, 5, 5)), 2)) {
      const owner = tileOwnerCityId(state, tile.col, tile.row);
      if (tile.col === 7 && tile.row === 5) expect(owner).toBe(theirs.id);
      else expect(owner, `${tile.col},${tile.row}`).toBe(city.id);
    }
  });
});

describe('the Expansionist batch E4: the words', () => {
  it('says what each of the ten cards does', () => {
    expect(said('theKeeps').join(' ')).toContain('Build Keep.');
    expect(said('theKeeps').join(' ')).toContain('One in each city');
    expect(said('theKeeps').join(' ')).not.toContain('strength');
    expect(said('thePolders').join(' ')).toContain('Build Polder. +3 food, +2 production');
    expect(said('thePolders').join(' ')).toContain('+1 food per adjacent improved hex');
    expect(said('outposts').join(' ')).toContain('up to 3 hexes beyond your borders');
    expect(said('theFishTraps').join(' ')).toContain('Fish Weir');
    expect(said('theStakedClaims').join(' ')).toContain('every unowned hex within 2 hexes');
    expect(said('commerceOpenMarket').join(' ')).toContain('claim 12 hexes by outposts, cleared camps or buying');
    expect(said('commerceOpenMarket').join(' ')).toContain('Reward: +25% border expansion');
  });
});

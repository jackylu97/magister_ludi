/**
 * The count of a town's works is indexed once for each change of the ground
 * (`townWorkCount`, `src/sim/cities.ts`). These tests compare it with a plain
 * walk of the map after each way that the answer can change.
 */
import { describe, expect, it } from 'vitest';
import { townWorkCount } from '../../src/sim/cities';
import type { ImprovementId } from '../../src/sim/improvementData';
import { raiseImprovement, razeImprovement, tileIndex, type Tile } from '../../src/sim/map';
import { bumpRevision, type GameState } from '../../src/sim/state';
import { recordedGame } from './recordedGameHelpers';

function walked(state: GameState, townId: number, except: Tile, work: ImprovementId): number {
  const skip = tileIndex(state.map, except.col, except.row);
  return state.tileOwner.filter(
    (owner, index) => index !== skip && owner === townId && state.map.tiles[index]?.improvement === work,
  ).length;
}

describe("the count of a town's works", () => {
  it('agrees with a walk of the map for every town and work of a played board', () => {
    const { state } = recordedGame('six-standard', 81);
    let some = 0;
    state.tileOwner.forEach((townId, index) => {
      const tile = state.map.tiles[index]!;
      if (townId === null || tile.improvement === undefined) return;
      const held = townWorkCount(state, townId, tile, tile.improvement);
      expect(held).toBe(walked(state, townId, tile, tile.improvement));
      some += held;
    });
    expect(some).toBeGreaterThan(50);
  });

  it('follows a pillage, a repair, a replacement and a change of owner', () => {
    const { state } = recordedGame('six-standard', 81);
    const at = state.tileOwner.findIndex((owner, index) => owner !== null && state.map.tiles[index]?.improvement === 'farm');
    const tile = state.map.tiles[at]!;
    const town = state.tileOwner[at]!;
    const other = state.cities.find((city) => city.id !== town)!.id;
    // Any other hex, so that the hex under test is counted.
    const except = state.map.tiles[at === 0 ? 1 : 0]!;
    const check = (townId: number, work: ImprovementId): number => {
      const held = townWorkCount(state, townId, except, work);
      expect(held).toBe(walked(state, townId, except, work));
      return held;
    };
    const farms = check(town, 'farm');
    expect(townWorkCount(state, town, tile, 'farm')).toBe(farms - 1);

    // A pillaged work has left the hex, and a repair puts it back.
    razeImprovement(tile);
    tile.damagedImprovement = { id: 'farm' };
    bumpRevision(state);
    expect(check(town, 'farm')).toBe(farms - 1);
    raiseImprovement(tile, 'farm', state.turn);
    bumpRevision(state);
    expect(check(town, 'farm')).toBe(farms);

    razeImprovement(tile);
    raiseImprovement(tile, 'mine', state.turn);
    bumpRevision(state);
    expect(check(town, 'farm')).toBe(farms - 1);
    const mines = check(town, 'mine');

    state.tileOwner[at] = other;
    bumpRevision(state);
    expect(check(town, 'mine')).toBe(mines - 1);
    check(other, 'mine');
  });
});

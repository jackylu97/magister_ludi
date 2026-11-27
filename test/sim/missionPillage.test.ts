/**
 * Who may pillage a mission (the user's ruling of 2026-11-27, `docs/flags.md`:
 * "A civilization at war with you should also be able to pillage the
 * missions"; `docs/plans/age-four-and-tiers-build-2026-11-27.md`, section 4 b).
 *
 * A mission stands on land no empire owns, so the ground's owner, which
 * `pillageError` asks about any other work, is nobody. The mission is asked
 * about the founder of its religion instead (`Tile.missionFaith`,
 * `religionFounder`):
 *
 *   - an empire at war with the founder may pillage it, and a barbarian may;
 *   - the founder's own units may not, and an empire at peace with the
 *     founder may not;
 *   - inside an empire's borders the ground's own rule still applies, and the
 *     ground's owner removes it with a worker.
 *
 * Every board is a blank grassland with three seats and the wild.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { type Command, applyCommand } from '../../src/sim/commands';
import { snapshotState } from '../../src/sim/game';
import { pillageError, removeImprovementAt, removeImprovementError } from '../../src/sim/improvements';
import { seatPeople } from '../../src/sim/leaderData';
import { createMap, getTileAt, tileIndex } from '../../src/sim/map';
import { foundReligion, missionSites } from '../../src/sim/religion';
import type { BeliefId } from '../../src/sim/religionData';
import { type GameState, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

const ROW = 6;
/** The mission's hex, on land no empire owns. */
const HEX = 20;

/** Three seats and the wild; seat 0 founds a religion and raises a mission at `HEX`. */
function world() {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    barbarians: true,
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
      { name: 'Cato', color: '#0a0' },
    ],
  });
  state.map = createMap({ width: 40, height: 14, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(40 * 14).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.wars = [];
  state.nextEntityId = 1;
  foundCityAt(state, 0, getTileAt(state.map, 3, ROW)!);
  foundCityAt(state, 1, getTileAt(state.map, 34, ROW)!);
  const third = foundCityAt(state, 2, getTileAt(state.map, 26, ROW)!);
  playerById(state, 0)!.pantheon.beliefs.push('keeperOfTheHearth' as BeliefId);
  const religion = foundReligion(state, playerById(state, 0)!);
  const apostle = createUnit(state, 0, 'apostle', HEX, ROW);
  expect(applyCommand(state, { type: 'buildMission', playerId: 0, unitId: apostle.id } as Command).ok).toBe(true);
  bumpRevision(state);
  const wild = state.players.find((player) => player.barbarian === true)!;
  return { state, religion, third, wild: wild.id };
}

function war(state: GameState, x: number, y: number): void {
  state.wars.push({ a: Math.min(x, y), b: Math.max(x, y), declaredTurn: state.turn });
  bumpRevision(state);
}

function raider(state: GameState, playerId: number, col = HEX) {
  return createUnit(state, playerId, 'warrior', col, ROW);
}

function pillage(state: GameState, playerId: number, unitId: number) {
  return applyCommand(state, { type: 'pillage', playerId, unitId } as Command);
}

describe('a mission on land no empire owns', () => {
  it('may not be pillaged by an empire at peace with the founder, and the state does not move', () => {
    const { state } = world();
    const unit = raider(state, 1);
    const words = `You are not at war with the ${seatPeople(state, 0)}, whose religion this mission spreads`;
    expect(pillageError(state, unit.id)).toBe(words);
    const before = snapshotState(state);
    const result = pillage(state, 1, unit.id);
    expect(result.ok).toBe(false);
    expect(result.ok ? null : result.error).toBe(words);
    expect(snapshotState(state)).toBe(before);
  });

  it('may not be pillaged by the founder’s own units', () => {
    const { state } = world();
    const unit = raider(state, 0);
    expect(pillageError(state, unit.id)).toBe('This mission spreads your own religion');
  });

  it('may be pillaged by an empire at war with the founder, which razes it and its religion', () => {
    const { state } = world();
    war(state, 0, 1);
    const unit = raider(state, 1);
    expect(pillageError(state, unit.id)).toBeNull();
    expect(pillage(state, 1, unit.id).ok).toBe(true);
    const tile = getTileAt(state.map, HEX, ROW)!;
    expect(tile.improvement).toBeUndefined();
    expect(tile.missionFaith).toBeUndefined();
    expect(missionSites(state)).toEqual([]);
  });

  it('asks about the founder, not about any war: a war with a third empire does not open it', () => {
    const { state } = world();
    war(state, 1, 2);
    expect(pillageError(state, raider(state, 1).id)).toBe(
      `You are not at war with the ${seatPeople(state, 0)}, whose religion this mission spreads`,
    );
  });

  it('may always be pillaged by a barbarian', () => {
    const { state, wild } = world();
    expect(pillageError(state, raider(state, wild).id)).toBeNull();
  });

  it('leaves a road on nobody’s land as it was: anyone may tear it up', () => {
    const { state } = world();
    getTileAt(state.map, HEX + 1, ROW)!.road = 0;
    bumpRevision(state);
    expect(pillageError(state, raider(state, 1, HEX + 1).id)).toBeNull();
  });
});

describe('a mission an empire’s borders have grown over', () => {
  function grown() {
    const made = world();
    // Seat 2's town claims the mission's hex.
    made.state.tileOwner[tileIndex(made.state.map, HEX, ROW)] = made.third.id;
    bumpRevision(made.state);
    return made;
  }

  it('needs a war with the ground’s owner as well as with the founder', () => {
    const { state } = grown();
    war(state, 0, 1);
    const unit = raider(state, 1);
    expect(pillageError(state, unit.id)).toBe(`You are not at war with the ${seatPeople(state, 2)}`);
    war(state, 1, 2);
    expect(pillageError(state, unit.id)).toBeNull();
  });

  it('is refused to the ground’s owner as its own ground, whose worker removes it instead', () => {
    const { state } = grown();
    war(state, 0, 2);
    expect(pillageError(state, raider(state, 2).id)).toBe(`(${HEX}, ${ROW}) is your own ground`);
    const worker = createUnit(state, 2, 'worker', HEX, ROW);
    expect(removeImprovementError(state, worker.id)).toBeNull();
    removeImprovementAt(state, worker, getTileAt(state.map, HEX, ROW)!);
    expect(getTileAt(state.map, HEX, ROW)!.missionFaith).toBeUndefined();
  });

  it('still refuses an empire at war with the ground’s owner but at peace with the founder', () => {
    const { state } = grown();
    war(state, 1, 2);
    expect(pillageError(state, raider(state, 1).id)).toBe(
      `You are not at war with the ${seatPeople(state, 0)}, whose religion this mission spreads`,
    );
  });
});

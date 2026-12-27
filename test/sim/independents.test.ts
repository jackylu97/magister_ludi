/**
 * Independent towns (`docs/plans/independent-towns-2026-12-23.md`): where they
 * stand, what their seat is, envoys and the patron, quests, and war.
 */

import { describe, expect, it } from 'vitest';

import { BUILDING_IDS, buildingDef } from '../../src/sim/buildingData';
import { type Command, applyCommand } from '../../src/sim/commands';
import { INDEPENDENT_IDS, INDEPENDENT_RULES, independentDef } from '../../src/sim/independentData';
import { questStanding, runIndependents } from '../../src/sim/independentTurns';
import {
  endIndependence,
  envoyEffects,
  envoysIn,
  explainEnvoys,
  independentAt,
  openCourt,
  patronages,
  settlePatron,
} from '../../src/sim/independents';
import { ALL_LEADER_IDS, leaderDef } from '../../src/sim/leaderData';
import { getTileAt, tileHex, wrappedDistance } from '../../src/sim/map';
import {
  type City,
  type GameState,
  type IndependentTown,
  bumpRevision,
  cityById,
  isBarbarian,
  isIndependentSeat,
  playerById,
  realPlayers,
} from '../../src/sim/state';
import { declareWarError } from '../../src/sim/diplomacy';
import { atWar } from '../../src/sim/wars';
import { newGame } from './newGameHelpers';

function world(): GameState {
  return newGame({
    seed: 42,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
    barbarians: true,
    independents: true,
  });
}

function firstTown(state: GameState): { town: IndependentTown; city: City } {
  const town = state.independents![0]!;
  return { town, city: cityById(state, town.cityId)! };
}

/** Seat `playerId` has found the town. */
function meet(state: GameState, playerId: number, city: City): void {
  playerById(state, playerId)!.metSeats.push(city.ownerId);
  bumpRevision(state);
}

describe('the towns on the board', () => {
  it('are about 1.6 for each player, apart from each other, with walls and two units', () => {
    const state = world();
    expect(state.independents).toHaveLength(3);
    const cities = state.independents!.map((town) => cityById(state, town.cityId)!);
    const hexes = cities.map((city) => tileHex(getTileAt(state.map, city.col, city.row)!));
    hexes.forEach((a, index) => {
      for (const b of hexes.slice(index + 1)) {
        expect(wrappedDistance(state.map, a, b)).toBeGreaterThanOrEqual(INDEPENDENT_RULES.minDistance);
      }
    });
    for (const city of cities) {
      expect(city.buildings).toContain(INDEPENDENT_RULES.walls);
      expect(state.units.filter((unit) => unit.ownerId === city.ownerId)).toHaveLength(2);
    }
  });

  it('have a seat that is no empire and is not the wild', () => {
    const state = world();
    const { town } = firstTown(state);
    expect(isIndependentSeat(state, town.seat)).toBe(true);
    expect(isBarbarian(state, town.seat)).toBe(false);
    expect(realPlayers(state).map((player) => player.id)).toEqual([0, 1]);
  });

  it('are left out of a game that does not ask for them', () => {
    const state = newGame({ seed: 42, sizeName: 'duel', players: [{ name: 'Ada', color: '#a00' }] });
    expect(state.independents ?? []).toEqual([]);
  });

  it('have a row each, with a name of its own and a bonus', () => {
    const names = INDEPENDENT_IDS.map((id) => independentDef(id).name);
    expect(new Set(names).size).toBe(names.length);
    for (const id of INDEPENDENT_IDS) expect(independentDef(id).effects.length, id).toBeGreaterThan(0);
  });

  it('share no name with a city that a leader founds, or with a wonder', () => {
    const plain = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const taken = new Set([
      ...ALL_LEADER_IDS.flatMap((id) => leaderDef(id).cities.map(plain)),
      ...BUILDING_IDS.map((id) => plain(buildingDef(id).name)),
    ]);
    const towns = INDEPENDENT_IDS.map((id) => independentDef(id).name);
    expect(towns.filter((name) => taken.has(plain(name)))).toEqual([]);
  });
});

describe('envoys and the patron', () => {
  it('count finished quests and a trading post, and pay the capital', () => {
    const state = world();
    const { town, city } = firstTown(state);
    openCourt(town, 0).quests = 2;
    city.posts = [{ by: 0 } as never];
    bumpRevision(state);
    expect(explainEnvoys(state, town, 0)).toEqual([
      { source: 'quests', count: 2 },
      { source: 'post', count: 1 },
    ]);
    const voice = independentDef(town.row).yield;
    expect(envoyEffects(state, 0)[0]!.effect).toMatchObject({
      where: 'capital',
      [voice]: 3 * INDEPENDENT_RULES.envoyYield,
    });
  });

  it('give the town to the first with enough, and a tie changes nothing', () => {
    const state = world();
    const { town } = firstTown(state);
    openCourt(town, 0).quests = INDEPENDENT_RULES.firstPatronEnvoys - 1;
    settlePatron(state, town);
    expect(town.patron).toBeUndefined();
    town.courts[0]!.quests += 1;
    settlePatron(state, town);
    expect(town.patron).toBe(0);
    expect(patronages(state, 0)).toEqual([town]);
    const rival = openCourt(town, 1);
    rival.quests = town.courts[0]!.quests;
    settlePatron(state, town);
    expect(town.patron).toBe(0);
    rival.quests += 1;
    settlePatron(state, town);
    expect(town.patron).toBe(1);
  });
});

describe('quests', () => {
  it('open when the town is met, one at a time, and pay an envoy', () => {
    const state = world();
    const { town, city } = firstTown(state);
    runIndependents(state);
    expect(town.courts).toEqual([]);
    meet(state, 0, city);
    town.courts = [];
    openCourt(town, 0).quest = { kind: 'project', had: 0 };
    const player = playerById(state, 0)!;
    expect(questStanding(state, city, player, { kind: 'project', had: 0 })).toBe('open');
    player.projectsCompleted = 1;
    runIndependents(state);
    const court = town.courts[0]!;
    expect(court.quests).toBe(1);
    expect(court.quest).toBeUndefined();
    expect(court.nextQuestTurn).toBe(state.turn + INDEPENDENT_RULES.questGapTurns);
  });
});

describe('war with a town', () => {
  it('is declared on that town alone, costs the envoys there, and lapses', () => {
    const state = world();
    const { town, city } = firstTown(state);
    const other = state.independents![1]!;
    meet(state, 0, city);
    openCourt(town, 0).quests = 2;
    openCourt(other, 0).quests = 2;
    expect(declareWarError(state, 0, town.seat)).toBeNull();
    const command: Command = { type: 'declareWar', playerId: 0, targetId: town.seat };
    expect(applyCommand(state, command).ok).toBe(true);
    expect(atWar(state, 0, town.seat)).toBe(true);
    expect(atWar(state, 0, other.seat)).toBe(false);
    expect(envoysIn(state, town, 0)).toBe(0);
    expect(envoysIn(state, other, 0)).toBe(2);
    state.turn += INDEPENDENT_RULES.peaceTurns - 1;
    runIndependents(state);
    expect(atWar(state, 0, town.seat)).toBe(true);
    state.turn += 1;
    runIndependents(state);
    expect(atWar(state, 0, town.seat)).toBe(false);
  });

  it('ends the town’s independence when it falls', () => {
    const state = world();
    const { town, city } = firstTown(state);
    endIndependence(state, town.seat);
    expect(independentAt(state, city.id)).toBeUndefined();
    expect(state.units.some((unit) => unit.ownerId === town.seat)).toBe(false);
  });
});

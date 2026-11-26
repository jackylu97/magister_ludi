/**
 * **The leaders' ground and their halls** — batch L3c, `docs/flags.md` (iiii),
 * spec of record `docs/leaders.md`.
 *
 * The six halves L2a could not say, and every one of them is a rule about a
 * *place* rather than about a card: what a farm below a peak pays, what a farm
 * that can drink pays, which hillside will take a farm at all, which grass gives
 * a column its horses back, which valley counts its own marvels and sells them
 * for faith, and which house learns from the people a realm has called.
 *
 * Each claim is stated twice — where the rule fires and where it does **not** —
 * because a rule that fires everywhere is not a card, it is a patch note. So:
 * one peak against two, a lake farm against a dry one, a hillside with the steps
 * cut against the same hillside in the next town, a column on the pastures
 * against a column one hex off them, a valley's own wonders against the realm's,
 * and a house with nobody called against a house with two.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt, refreshCityDerived } from '../../src/sim/cities';
import { type Tile, createMap, getTileAt, tileNeighbors } from '../../src/sim/map';
import { markMountainAdjacency } from '../../src/sim/mapgen';

import { improvementErrorAt } from '../../src/sim/improvements';
import {
  improvementCountsAs,
  improvementDef,
} from '../../src/sim/improvementData';

import { snapshotState } from '../../src/sim/game';
import { applyCommand } from '../../src/sim/commands';
import {
  type City,
  type GameState,
  bumpRevision,
  createUnit,
  playerById,
} from '../../src/sim/state';
import { explainCardCityYields } from '../../src/sim/statecraft';
import { ABILITY_TECH, TECH_IDS, type TechId, techDef } from '../../src/sim/techData';
import { fullMovement } from '../../src/sim/units';
import { computeFreshwater } from '../../src/sim/water';
import { resetVisibility } from '../../src/sim/visibility';
import { cityContext, explainTileYield } from '../../src/sim/yields/hex';
import { type LeaderId, leaderDef } from '../../src/sim/leaderData';
import { newGame } from './newGameHelpers';

// --- the bench --------------------------------------------------------------

/**
 * `improvementHelpers`' blank rectangle with a **figure in the first seat**.
 *
 * Written here rather than widened over there because a leader is the whole
 * subject of this file and none of that file's claims has one: a bench that
 * seated Pachacuti for the chop tests would be a bench whose farms quietly pay
 * more than the table says.
 *
 * Every technology whose gift is a *thing*, and none whose gift is a **rule** —
 * that file's own derivation, and for its reason exactly: what is wanted is
 * "nothing is gated", not "seven rules of the world have been rewritten".
 */
function bench(first?: LeaderId, second?: LeaderId): GameState {
  const state = newGame({
    seed: 7,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00', isHuman: true, ...(first ? { leader: first } : {}) },
      { name: 'Bors', color: '#00a', ...(second ? { leader: second } : {}) },
    ],
  });
  state.map = createMap({ width: 14, height: 12, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  state.units = [];
  state.cities = [];
  state.nextEntityId = 1;
  const ruleNodes = new Set<TechId>(
    TECH_IDS.filter((id) => (techDef(id).effects ?? []).length > 0),
  );
  const ocean = ABILITY_TECH.get('oceanGoing');
  if (ocean !== undefined) ruleNodes.add(ocean);
  for (const player of state.players) {
    player.techsResearched = TECH_IDS.filter((id) => !ruleNodes.has(id));
  }
  computeFreshwater(state.map);
  markMountainAdjacency(state.map);
  bumpRevision(state);
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

/**
 * Re-derives the two baked neighbourhood facts the bench has just moved, and
 * **announces** it the way a command does (`bumpRevision`): the law is memoised
 * against the revision clock, so a bench that reached into the board without
 * saying so would be asking the evaluator about a world that no longer exists.
 */
function reground(state: GameState): void {
  computeFreshwater(state.map);
  markMountainAdjacency(state.map);
  bumpRevision(state);
}

/** What one hex pays a town of this empire's, as the breakdown rule 5 asks for. */
function hexLines(state: GameState, city: City, tile: Tile) {
  return explainTileYield(tile, cityContext(state, city));
}

/**
 * The one line a named **ability** put on a hex, or `undefined`.
 *
 * Asked of the line's own `card` rather than of its printed label, because the
 * label is the Ledger's business and a retitled figure should not break a claim
 * about what the ground pays. Since the second cut (L6a) the id on the line is
 * the *ability's* — a figure has two and they are folded apart — which is the
 * finer name and the one a breakdown should carry.
 */
function lineFrom(
  state: GameState,
  city: City,
  tile: Tile,
  card: string,
): { food: number; gold: number; faith: number } | undefined {
  return hexLines(state, city, tile).find((entry) => entry.card === card);
}

// --- Pachacuti · the farms below the peaks ----------------------------------

describe('Pachacuti’s farms mint a coin for each peak beside them', () => {
  /**
   * A city at (6, 6) with a farm at (6, 5), and as many mountains around that
   * farm as the claim wants. The peaks go down before the marks are re-derived,
   * which is the only order that works: `Tile.mountainsBeside` is baked output
   * and nothing in the game regenerates a tile mid-game.
   */
  function farmUnder(peaks: number): { state: GameState; city: City; farm: Tile } {
    const state = bench('pachacuti');
    const city = foundCityAt(state, 0, at(state, 6, 6));
    const farm = at(state, 6, 5);
    farm.improvement = 'farm';
    const ring = tileNeighbors(state.map, farm).filter(
      (tile) => !(tile.col === city.col && tile.row === city.row),
    );
    for (let i = 0; i < peaks; i++) ring[i]!.terrain = 'mountain';
    reground(state);
    refreshCityDerived(state, city);
    return { state, city, farm };
  }

  it('pays nothing where no mountain stands beside the farm', () => {
    const { state, city, farm } = farmUnder(0);
    expect(farm.mountainsBeside).toBeUndefined();
    expect(lineFrom(state, city, farm, 'goldOfThePeaks')).toBeUndefined();
  });

  it('pays one coin for one peak and two for two — the count is the helping', () => {
    for (const peaks of [1, 2, 3]) {
      const { state, city, farm } = farmUnder(peaks);
      expect(farm.mountainsBeside, `${peaks} peaks`).toBe(peaks);
      const line = lineFrom(state, city, farm, 'goldOfThePeaks');
      expect(line, `${peaks} peaks`).toBeDefined();
      expect(line!.gold, `${peaks} peaks`).toBe(peaks);
      // Gold and never food since the second cut: an Inca town is productive
      // with few citizens, and the coin is what the width is bought with.
      expect(line!.food, `${peaks} peaks`).toBe(0);
    }
  });

  it('is one labelled line and the fold of the list, never a total beside it', () => {
    // Hard rule 5. Three peaks are three coins *in one entry* — a player reads
    // one name and one number, and the breakdown still sums to the total.
    const { state, city, farm } = farmUnder(3);
    const lines = hexLines(state, city, farm);
    const mine = lines.filter((entry) => entry.card === 'goldOfThePeaks');
    expect(mine).toHaveLength(1);
    expect(mine[0]!.card).toBe('goldOfThePeaks');
  });

  it('pays a farm and nothing else standing under the same peaks', () => {
    const { state, city, farm } = farmUnder(2);
    // The same hex with the furrows taken out again is ordinary hillside.
    farm.improvement = undefined;
    refreshCityDerived(state, city);
    expect(lineFrom(state, city, farm, 'goldOfThePeaks')).toBeUndefined();
    // And a pasture under the same peaks is not a farm either.
    farm.improvement = 'pasture';
    refreshCityDerived(state, city);
    expect(lineFrom(state, city, farm, 'goldOfThePeaks')).toBeUndefined();
  });

  it('belongs to the seat that plays the figure, and to no other', () => {
    const state = bench('pachacuti');
    const mine = foundCityAt(state, 0, at(state, 4, 6));
    const theirs = foundCityAt(state, 1, at(state, 10, 6));
    for (const [city, paid] of [
      [mine, true],
      [theirs, false],
    ] as const) {
      const farm = at(state, city.col, city.row - 1);
      farm.improvement = 'farm';
      tileNeighbors(state.map, farm)[0]!.terrain = 'mountain';
      reground(state);
      refreshCityDerived(state, city);
      expect(lineFrom(state, city, farm, 'goldOfThePeaks') !== undefined, city.name).toBe(paid);
    }
  });
});

// --- the Terraces · Pachacuti's own field ------------------------------------

/**
 * **The Terraces, re-cut as a field** (batch L8, `docs/flags.md` (bbbbb); the
 * user, 2026-09-14: *"i was imagining that terraces would be a unique farm, not
 * a building in the city"*).
 *
 * L3c's claims here were about a hall that waived the farm's flat ground inside
 * one town's borders; every one of them is replaced by the claim the row makes
 * now, stated the same way — where the rule fires and where it does not. The
 * hall itself is retired and its waiver is gone, which is the last claim in the
 * block.
 */
describe('the Terraces are a farm of the hills alone', () => {
  function dryHill() {
    const state = bench('pachacuti');
    const city = foundCityAt(state, 0, at(state, 6, 6));
    const hill = at(state, 6, 5);
    hill.hills = true;
    reground(state);
    refreshCityDerived(state, city);
    return { state, city, hill };
  }

  function mountainFoot(first: LeaderId | null = 'pachacuti', hills = true) {
    const state = bench(first ?? undefined);
    const city = foundCityAt(state, 0, at(state, 6, 6));
    const foot = at(state, 6, 5);
    foot.terrain = 'desert';
    foot.hills = hills;
    const ring = tileNeighbors(state.map, foot).filter(
      (tile) => !(tile.col === city.col && tile.row === city.row),
    );
    ring[0]!.terrain = 'mountain';
    reground(state);
    refreshCityDerived(state, city);
    return { state, city, foot };
  }

  it('requires a mountain beside both grassland hills and freshwater desert hills', () => {
    const { state, hill } = dryHill();
    expect(improvementErrorAt(state, 0, hill, 'terraces')).toContain('adjacent mountain');
    hill.terrain = 'desert';
    tileNeighbors(state.map, hill)[0]!.terrain = 'lake';
    reground(state);
    expect(hill.freshwater).toBe(true);
    expect(improvementErrorAt(state, 0, hill, 'terraces')).toContain('adjacent mountain');
  });

  it('is cut into a dry hillside at the foot of a peak, where a farm is refused for its water', () => {
    const { state, foot } = mountainFoot();
    expect(foot.freshwater ?? false).toBe(false);
    expect(foot.mountainsBeside).toBe(1);
    const refusal = improvementErrorAt(state, 0, foot, 'farm');
    expect(refusal).not.toBeNull();
    expect(refusal!.toLowerCase()).toContain('fresh water');
    expect(improvementErrorAt(state, 0, foot, 'terraces')).toBeNull();
  });

  it('requires hills even beside a mountain', () => {
    const { state, foot } = mountainFoot('pachacuti', false);
    const refusal = improvementErrorAt(state, 0, foot, 'terraces');
    expect(refusal).not.toBeNull();
    expect(refusal!.toLowerCase()).toContain('hills');
    const valley = at(state, 6, 7);
    expect(valley.hills).toBe(false);
    expect(improvementErrorAt(state, 0, valley, 'terraces')!.toLowerCase()).toContain('hills');
  });

  it('refuses ocean tiles beside a mountain', () => {
    const { state, foot } = mountainFoot();
    foot.terrain = 'ocean';
    reground(state);
    const refusal = improvementErrorAt(state, 0, foot, 'terraces');
    expect(refusal).not.toBeNull();
    expect(refusal!.toLowerCase()).toContain('ocean');
  });

  it('is nobody else’s to cut, however much they have researched', () => {
    // The figure's gate, and the sentence a rival is refused with: it names the
    // realm that may, because the technology is not what is in the way.
    const { state, foot: hill } = mountainFoot('justinian');
    const refusal = improvementErrorAt(state, 0, hill, 'terraces');
    expect(refusal).not.toBeNull();
    expect(refusal).toBe(`Only ${leaderDef('pachacuti').name}'s realm may build terraces`);
    expect(refusal!).not.toMatch(/[0-9]/);
    // A seat under no figure at all is refused the same way.
    const plain = mountainFoot(null);
    expect(improvementErrorAt(plain.state, 0, plain.foot, 'terraces')).toBe(refusal);
  });

  it('pays two food where a farm pays one, and takes Irrigation’s renewal like a farm', () => {
    const state = bench('pachacuti');
    const city = foundCityAt(state, 0, at(state, 6, 6));
    const field = at(state, 6, 5);
    field.improvement = 'terraces';
    reground(state);
    refreshCityDerived(state, city);
    const terraced = hexLines(state, city, field).filter(
      (entry) => entry.source === improvementDef('terraces').name,
    );
    expect(terraced).toHaveLength(1);
    expect(terraced[0]!.food).toBe(2);
    expect(improvementDef('terraces').yields.food).toBe(
      (improvementDef('farm').yields.food ?? 0) + 1,
    );
    // The renewal is the farm's, row for row — the same technology, the same
    // water condition, the same helping.
    expect(improvementDef('terraces').upgrades).toEqual(improvementDef('farm').upgrades);
  });

  it('counts as a farm wherever the rules read one — the peaks pay it', () => {
    // Pachacuti's own gold of the peaks asks `{test: 'improvement', improvement:
    // 'farm'}`, and so does Akhenaten's fresh water. Neither card learned a
    // second name: the row's `countsAs` is the whole of it.
    const state = bench('pachacuti');
    const city = foundCityAt(state, 0, at(state, 6, 6));
    const field = at(state, 6, 5);
    field.improvement = 'terraces';
    const ring = tileNeighbors(state.map, field).filter(
      (tile) => !(tile.col === city.col && tile.row === city.row),
    );
    ring[0]!.terrain = 'mountain';
    reground(state);
    refreshCityDerived(state, city);
    const line = lineFrom(state, city, field, 'goldOfThePeaks');
    expect(line).toBeDefined();
    expect(line!.gold).toBe(1);
    expect(improvementCountsAs('terraces', 'farm')).toBe(true);
    // And never the other way round: a farm is not a terrace.
    expect(improvementCountsAs('farm', 'terraces')).toBe(false);
  });

  /**
   * **The command, and the log that replays it** (batch L8). The row is new, so
   * the schema note's claim is pinned here: the verb is accepted for the one
   * seat and refused for every other with the state **byte-identical** (hard
   * rule 1), and the same commands over the same config land on the same board.
   */
  it('is cut by the command, refused to a rival byte for byte, and replays', () => {
    /** A bench with a worker of `seat` standing on a dry, bare hill of its own. */
    function withWorker(first: LeaderId | null) {
      const { state, foot: hill } = mountainFoot(first);
      const worker = createUnit(state, 0, 'worker', hill.col, hill.row);
      worker.movesLeft = fullMovement(worker, state);
      bumpRevision(state);
      return { state, hill, worker };
    }

    const cut = { type: 'buildImprovement', playerId: 0, improvement: 'terraces' };

    // The rival: refused, and the refusal changes nothing at all.
    const theirs = withWorker('justinian');
    const before = snapshotState(theirs.state);
    const refused = applyCommand(theirs.state, {
      ...cut,
      unitId: theirs.worker.id,
    } as never);
    expect(refused.ok).toBe(false);
    expect(refused.ok ? null : refused.error).toBe(
      `Only ${leaderDef('pachacuti').name}'s realm may build terraces`,
    );
    expect(snapshotState(theirs.state)).toEqual(before);

    // The figure's own seat: accepted, and the hillside is terraced.
    const mine = withWorker('pachacuti');
    const done = applyCommand(mine.state, { ...cut, unitId: mine.worker.id } as never);
    expect(done.ok).toBe(true);
    expect(mine.hill.improvement).toBe('terraces');

    // And the same bench under the same command lands on the same board.
    const again = withWorker('pachacuti');
    expect(applyCommand(again.state, { ...cut, unitId: again.worker.id } as never).ok).toBe(true);
    expect(snapshotState(again.state)).toEqual(snapshotState(mine.state));
  });
});

// --- the House of Learning · what a realm's great people teach it ------------

describe('the House of Learning learns from the people the realm has called', () => {
  function house(called: number): { state: GameState; city: City } {
    const state = bench('harunAlRashid');
    const city = foundCityAt(state, 0, at(state, 6, 6));
    city.buildings.push('houseOfLearning');
    playerById(state, 0)!.greatPeopleRecruited = called;
    reground(state);
    refreshCityDerived(state, city);
    return { state, city };
  }

  /** What the house puts on this town's science, as the breakdown's own line. */
  function science(state: GameState, city: City): number {
    return explainCardCityYields(state, city)
      .filter((line) => line.card === 'houseOfLearning')
      .reduce((sum, line) => sum + line.science, 0);
  }

  it('teaches nothing in a realm that has called nobody', () => {
    const { state, city } = house(0);
    expect(science(state, city)).toBe(0);
  });

  it('teaches a beaker for every great person called', () => {
    for (const called of [1, 2, 5]) {
      const { state, city } = house(called);
      expect(science(state, city), `${called} called`).toBe(called);
    }
  });

  it('teaches only the towns that hold the house', () => {
    const { state } = house(3);
    const other = foundCityAt(state, 0, at(state, 10, 6));
    reground(state);
    refreshCityDerived(state, other);
    expect(science(state, other)).toBe(0);
  });

  it('goes on teaching after the person is spent — the count is the calling', () => {
    // `Player.greatPeopleRecruited` is written where a person is *picked* and
    // nothing lowers it, which is what "the realm has called" means: the scholar
    // whose academy is already planted is still somebody the house learnt from.
    const { state, city } = house(2);
    expect(science(state, city)).toBe(2);
    state.units = [];
    playerById(state, 0)!.legacies = [];
    reground(state);
    refreshCityDerived(state, city);
    expect(science(state, city)).toBe(2);
  });
});

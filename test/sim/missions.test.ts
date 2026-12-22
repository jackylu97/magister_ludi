/**
 * The religion rulings of 2026-11-27 (`docs/flags.md`, "Playtest notes and
 * rulings of 2026-11-27", part A; `docs/religion-v2.md`, "Missions" and "The
 * tide"):
 *
 *   - an apostle may raise a **mission** on land no empire owns, for
 *     `rules.religion.missionCharges` charges. It presses the apostle's
 *     religion at half a following town's strength on every town within
 *     `missionRange` hexes, as the "Mission" line;
 *   - a **capital** that follows a religion presses it at twice a town's
 *     strength, as the "Capital" line;
 *   - pressure travels **along roads** again, as it did before 2026-11-23.
 *
 * Every board here is a blank grassland, so each town stands where it is put
 * and each distance is the column difference along one row.
 */

import { describe, expect, it } from 'vitest';

import { nextBotCommand } from '../../src/ai/bot';
import { foundCityAt } from '../../src/sim/cities';
import { type Command, applyCommand } from '../../src/sim/commands';
import { snapshotState } from '../../src/sim/game';
import { improvementDef, isApostleWork, isGreatPersonWork } from '../../src/sim/improvementData';
import {
  improvementError,
  improvementErrorAt,
  missionGroundError,
  pillageAt,
  pillageError,
  removeImprovementAt,
  repairGroundError,
} from '../../src/sim/improvements';
import { createMap, getTileAt, raiseImprovement, tileIndex } from '../../src/sim/map';
import {
  CAPITAL_LINE,
  MISSION_LINE,
  ROAD_LINE,
  buildMissionError,
  chargeCostOf,
  explainPressure,
  explainPressureBySource,
  foldPressureBySource,
  foundReligion,
  holySites,
  missionPreview,
  missionSites,
  missionStrength,
  pressureTotals,
  roadJoinedCities,
  spreadReligion,
} from '../../src/sim/religion';
import type { BeliefId } from '../../src/sim/religionData';
import { RULES } from '../../src/sim/rulesData';
import {
  type City,
  type GameState,
  SCHEMA_VERSION,
  bumpRevision,
  createUnit,
  playerById,
} from '../../src/sim/state';
import { EXPLORED, HIDDEN, resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

const R = RULES.religion;
const ROW = 6;

/** A blank grassland board, forty hexes wide, with two seats and nothing on it. */
function bench(): GameState {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 40, height: 14, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(40 * 14).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  return state;
}

function town(state: GameState, playerId: number, col: number, population = 4): City {
  const city = foundCityAt(state, playerId, getTileAt(state.map, col, ROW)!);
  city.population = population;
  bumpRevision(state);
  return city;
}

/** A founded religion for a seat, with one god behind it. */
function faith(state: GameState, playerId: number, god = 'keeperOfTheHearth') {
  playerById(state, playerId)!.pantheon.beliefs.push(god as BeliefId);
  return foundReligion(state, playerById(state, playerId)!);
}

/** Every citizen of the town follows the religion. */
function follows(city: City, religion: { id: number }): void {
  city.followers = { [religion.id]: city.population };
}

function at(state: GameState, col: number, row = ROW) {
  return getTileAt(state.map, col, row)!;
}

/** The lines of one kind, for one religion. */
function linesOf(state: GameState, city: City, source: string, religion = 0) {
  return explainPressure(state, city).filter((line) => line.source === source && line.religion === religion);
}

/** Raises a mission through the command, as a player would. */
function raise(state: GameState, playerId: number, col: number): { unitId: number; ok: boolean } {
  const apostle = createUnit(state, playerId, 'apostle', col, ROW);
  const result = applyCommand(state, { type: 'buildMission', playerId, unitId: apostle.id } as Command);
  return { unitId: apostle.id, ok: result.ok };
}

describe('raising a mission', () => {
  it('stands on land no empire owns and records the religion it presses', () => {
    const state = bench();
    town(state, 0, 3);
    const religion = faith(state, 0);
    state.turn = 9;
    const apostle = createUnit(state, 0, 'apostle', 20, ROW);
    expect(apostle.chargesLeft).toBe(2);
    expect(buildMissionError(state, 0, apostle.id)).toBeNull();
    const result = applyCommand(state, { type: 'buildMission', playerId: 0, unitId: apostle.id } as Command);
    expect(result.ok).toBe(true);
    const tile = at(state, 20);
    expect(tile.improvement).toBe('mission');
    expect(tile.missionFaith).toBe(religion.id);
    expect(tile.improvedOn).toBe(9);
    // One charge, from the data, and the turn goes with the act.
    expect(chargeCostOf(state, 0, 'buildMission')).toBe(R.missionCharges);
    expect(apostle.chargesLeft).toBe(2 - R.missionCharges);
    expect(apostle.movesLeft).toBe(0);
    expect(missionSites(state)).toEqual([{ col: 20, row: ROW, religion: religion.id }]);
  });

  it('refuses owned land, water, a mountain, another improvement and a camp, each in its own words', () => {
    const state = bench();
    const home = town(state, 0, 3);
    faith(state, 0);
    // Owned land: the town's own hex and its borders.
    const inside = createUnit(state, 0, 'apostle', home.col + 1, ROW);
    expect(buildMissionError(state, 0, inside.id)).toBe('Missions stand only on land that no empire owns');
    // The ground's own refusals, asked of hexes no apostle can stand on.
    const water = at(state, 20, 2);
    water.terrain = 'coast';
    expect(missionGroundError(state, water)).toBe('A mission cannot be built on water');
    const peak = at(state, 21, 2);
    peak.terrain = 'mountain';
    expect(missionGroundError(state, peak)).toBe('A mission cannot be built on mountain');
    const farmed = at(state, 22);
    raiseImprovement(farmed, 'farm', 1);
    expect(missionGroundError(state, farmed)).toBe('This tile already has a farm');
    state.camps.push({ col: 23, row: ROW } as never);
    expect(missionGroundError(state, at(state, 23))).toBe('A barbarian camp stands on this tile');
    // A resource does not refuse it.
    const seam = at(state, 24);
    seam.resource = 'wheat';
    expect(missionGroundError(state, seam)).toBeNull();
    // The ground reading every other row is asked through says the same.
    expect(improvementErrorAt(state, 0, at(state, home.col + 1), 'mission')).toBe(
      'Missions stand only on land that no empire owns',
    );
    expect(improvementErrorAt(state, 0, seam, 'mission')).toBeNull();
    // A second mission on the same hex is another improvement.
    expect(raise(state, 0, 25).ok).toBe(true);
    expect(missionGroundError(state, at(state, 25))).toBe('This tile already has a mission');
  });

  it('refuses an empire with no religion, a spent apostle, and leaves the state as it was', () => {
    const state = bench();
    town(state, 0, 3);
    town(state, 1, 30);
    faith(state, 0);
    const stranger = createUnit(state, 1, 'apostle', 20, ROW);
    expect(buildMissionError(state, 1, stranger.id)).toBe('You have founded no religion for a mission to press');
    const before = snapshotState(state);
    const refused = applyCommand(state, { type: 'buildMission', playerId: 1, unitId: stranger.id } as Command);
    expect(refused.ok).toBe(false);
    expect(snapshotState(state)).toBe(before);
    const spent = createUnit(state, 0, 'apostle', 21, ROW);
    spent.chargesLeft = 0;
    expect(buildMissionError(state, 0, spent.id)).toBe('That apostle has nothing left to give');
    // A prophet is no apostle, and a worker never builds one.
    const prophet = createUnit(state, 0, 'prophet', 22, ROW);
    expect(buildMissionError(state, 0, prophet.id)).toBe('A Prophet is no apostle');
    const worker = createUnit(state, 0, 'worker', 4, ROW);
    expect(improvementError(state, worker.id, 'mission')).toBe('A worker cannot build a mission');
  });

  it('is an apostle’s work, not a great person’s, and pays no yields', () => {
    expect(isApostleWork('mission')).toBe(true);
    expect(isGreatPersonWork('mission')).toBe(false);
    const yields = improvementDef('mission').yields;
    expect(Object.values(yields).every((amount) => amount === 0)).toBe(true);
  });
});

describe('what a mission presses', () => {
  it('presses half a following town’s strength, exactly', () => {
    const state = bench();
    town(state, 0, 3);
    const religion = faith(state, 0);
    // Today's figures divide with no remainder, so the floor never bites.
    expect((R.cityStrength * R.missionStrengthPercent) % 100).toBe(0);
    expect(missionStrength(state, religion) * 2).toBe(R.cityStrength);
    expect(raise(state, 0, 20).ok).toBe(true);
    const target = town(state, 1, 30);
    expect(linesOf(state, target, MISSION_LINE)).toEqual([
      { religion: religion.id, source: MISSION_LINE, amount: R.cityStrength / 2 },
    ]);
  });

  it(`reaches ${R.missionRange} hexes and no further`, () => {
    for (const [gap, pressed] of [[R.missionRange, true], [R.missionRange + 1, false]] as const) {
      const state = bench();
      town(state, 0, 3);
      faith(state, 0);
      const target = town(state, 1, 34);
      expect(raise(state, 0, 34 - gap).ok).toBe(true);
      expect(linesOf(state, target, MISSION_LINE).length, `${gap} hexes`).toBe(pressed ? 1 : 0);
    }
  });

  it('sums one part for each mission, each from its own hex and no town', () => {
    const state = bench();
    town(state, 0, 3);
    const religion = faith(state, 0);
    raise(state, 0, 22);
    raise(state, 0, 24);
    const target = town(state, 1, 30);
    const parts = explainPressureBySource(state, target).filter((part) => part.source === MISSION_LINE);
    expect(parts.map((part) => part.from)).toEqual([
      { col: 22, row: ROW },
      { col: 24, row: ROW },
    ]);
    expect(parts.every((part) => part.fromCityId === null)).toBe(true);
    expect(linesOf(state, target, MISSION_LINE)[0]!.amount).toBe(2 * missionStrength(state, religion));
  });

  it('banks what its line says, through the tide', () => {
    const state = bench();
    town(state, 0, 3);
    const religion = faith(state, 0);
    raise(state, 0, 20);
    const target = town(state, 1, 30);
    const before = target.pressureBank?.[religion.id] ?? 0;
    spreadReligion(state);
    expect(target.pressureBank?.[religion.id] ?? 0).toBe(before + missionStrength(state, religion));
  });

  it('previews the towns in reach and the citizens left to win', () => {
    const state = bench();
    town(state, 0, 3);
    const religion = faith(state, 0);
    const near = town(state, 1, 30, 5);
    near.followers = { [religion.id]: 2 };
    const preview = missionPreview(state, 0, { col: 20, row: ROW })!;
    expect(preview.range).toBe(R.missionRange);
    expect(preview.strength).toBe(missionStrength(state, religion));
    expect(preview.cities).toEqual([{ cityId: near.id, population: 5, unconverted: 3 }]);
  });
});

describe('what ends a mission', () => {
  it('is razed by a pillage, with its religion, and no worker repairs it', () => {
    const state = bench();
    town(state, 0, 3);
    town(state, 1, 36);
    faith(state, 0);
    raise(state, 0, 20);
    const target = town(state, 1, 30);
    const tile = at(state, 20);
    // Only an empire at war with the religion's founder may burn it (the
    // ruling of 2026-11-27); `missionPillage.test.ts` asks each case.
    state.wars.push({ a: 0, b: 1, declaredTurn: state.turn });
    const raider = createUnit(state, 1, 'warrior', 20, ROW);
    expect(pillageError(state, raider.id)).toBeNull();
    pillageAt(state, raider, tile);
    expect(tile.improvement).toBeUndefined();
    expect(tile.missionFaith).toBeUndefined();
    expect(tile.damagedImprovement?.id).toBe('mission');
    expect(linesOf(state, target, MISSION_LINE)).toEqual([]);
    // Even on land an empire has since taken, the ruins stay ruins.
    state.tileOwner[tileIndex(state.map, 20, ROW)] = target.id;
    expect(repairGroundError(state, tile)).toBe('A mission cannot be repaired; an apostle can raise a new one');
    // And an apostle can raise a new one over them, on land no empire owns.
    state.tileOwner[tileIndex(state.map, 20, ROW)] = null;
    expect(raise(state, 0, 20).ok).toBe(true);
    expect(tile.damagedImprovement).toBeUndefined();
  });

  it('stays and keeps pressing when an empire’s borders grow over it, until that empire’s worker takes it out', () => {
    const state = bench();
    town(state, 0, 3);
    const religion = faith(state, 0);
    raise(state, 0, 26);
    const target = town(state, 1, 30);
    state.tileOwner[tileIndex(state.map, 26, ROW)] = target.id;
    bumpRevision(state);
    const parts = explainPressureBySource(state, target).filter((part) => part.source === MISSION_LINE);
    expect(parts).toEqual([
      {
        religion: religion.id,
        source: MISSION_LINE,
        amount: missionStrength(state, religion),
        fromCityId: target.id,
        from: { col: 26, row: ROW },
      },
    ]);
    const worker = createUnit(state, 1, 'worker', 26, ROW);
    removeImprovementAt(state, worker, at(state, 26));
    expect(at(state, 26).missionFaith).toBeUndefined();
    expect(linesOf(state, target, MISSION_LINE)).toEqual([]);
  });

  it('leaves no religion behind when another work is raised over it', () => {
    const state = bench();
    town(state, 0, 3);
    faith(state, 0);
    raise(state, 0, 20);
    const tile = at(state, 20);
    raiseImprovement(tile, 'farm', state.turn);
    expect(tile.missionFaith).toBeUndefined();
    expect(missionSites(state)).toEqual([]);
  });
});

describe('a capital presses twice', () => {
  it('prints its own line at twice a town’s strength, in place of a nearby city’s', () => {
    const state = bench();
    const capital = town(state, 0, 3);
    const religion = faith(state, 0);
    follows(capital, religion);
    const other = town(state, 0, 15);
    follows(other, religion);
    // One town six hexes from each: the capital and an ordinary town.
    const target = town(state, 1, 9);
    expect(R.capitalStrengthPercent).toBe(200);
    expect(linesOf(state, target, CAPITAL_LINE)).toEqual([
      { religion: religion.id, source: CAPITAL_LINE, amount: 2 * R.cityStrength },
    ]);
    expect(linesOf(state, target, 'Nearby city')).toEqual([
      { religion: religion.id, source: 'Nearby city', amount: R.cityStrength },
    ]);
  });

  it('counts a rival’s capital that follows, and reaches no further than a town', () => {
    const state = bench();
    town(state, 0, 3);
    const religion = faith(state, 0);
    const rivalSeat = town(state, 1, 20);
    follows(rivalSeat, religion);
    const near = town(state, 0, 20 + R.cityRange);
    const far = town(state, 0, 20 - R.cityRange - 1);
    expect(linesOf(state, near, CAPITAL_LINE)[0]?.amount).toBe(2 * R.cityStrength);
    expect(linesOf(state, far, CAPITAL_LINE)).toEqual([]);
  });
});

describe('pressure along roads, restored', () => {
  /** A following capital at column 3 and a rival town beyond a town's reach of it. */
  function roadWorld() {
    const state = bench();
    const source = town(state, 0, 3);
    const religion = faith(state, 0);
    follows(source, religion);
    const target = town(state, 1, 3 + R.cityRange + 6);
    return { state, source, religion, target };
  }

  function pave(state: GameState, from: number, to: number): void {
    for (let col = from; col <= to; col++) at(state, col).road = 0;
    bumpRevision(state);
  }

  it('presses nothing without a road, and a quarter of a town’s strength at any distance with one', () => {
    const { state, religion, target, source } = roadWorld();
    expect(linesOf(state, target, ROAD_LINE)).toEqual([]);
    pave(state, source.col + 1, target.col - 1);
    expect(R.roadStrengthPercent).toBe(25);
    expect(linesOf(state, target, ROAD_LINE)).toEqual([
      { religion: religion.id, source: ROAD_LINE, amount: (R.cityStrength * R.roadStrengthPercent) / 100 },
    ]);
    const parts = explainPressureBySource(state, target).filter((part) => part.source === ROAD_LINE);
    expect(parts.map((part) => part.fromCityId)).toEqual([source.id]);
  });

  it('is cut by a gap in the road', () => {
    const { state, target, source } = roadWorld();
    pave(state, source.col + 1, target.col - 1);
    delete at(state, source.col + 4).road;
    bumpRevision(state);
    expect(linesOf(state, target, ROAD_LINE)).toEqual([]);
  });

  it('stops at a town whose own hex is unpaved, and goes on through a paved one', () => {
    const { state, target, source } = roadWorld();
    pave(state, source.col + 1, target.col - 1);
    const between = town(state, 1, source.col + 6, 2);
    delete at(state, between.col).road;
    bumpRevision(state);
    expect(roadJoinedCities(state, [target]).map((city) => city.id)).toEqual([between.id]);
    expect(linesOf(state, target, ROAD_LINE)).toEqual([]);
    at(state, between.col).road = 1;
    bumpRevision(state);
    expect(roadJoinedCities(state, [target]).map((city) => city.id)).toEqual([source.id, between.id]);
    expect(linesOf(state, target, ROAD_LINE).length).toBe(1);
  });

  it('lets a reader narrow the fill to the hexes it knows', () => {
    const { state, target, source } = roadWorld();
    pave(state, source.col + 1, target.col - 1);
    const unseen = (tile: { col: number }) => tile.col !== source.col + 3;
    expect(roadJoinedCities(state, [target], unseen)).toEqual([]);
    expect(roadJoinedCities(state, [target]).map((city) => city.id)).toEqual([source.id]);
  });
});

describe('the breakdown with every source at once', () => {
  it('folds, part by part, to what the tide banks', () => {
    // The capital five hexes west of the target, with a temple and a holy site
    // beside it; a following town five hexes east; a far following town joined
    // to both by a road and sending a caravan; and a mission between them.
    const state = bench();
    const capital = town(state, 0, 7);
    const religion = faith(state, 0);
    follows(capital, religion);
    capital.buildings.push('altar');
    at(state, 8).improvement = 'holySite';
    state.tileOwner[tileIndex(state.map, 8, ROW)] = capital.id;
    const target = town(state, 1, 12, 6);
    const near = town(state, 0, 17, 3);
    follows(near, religion);
    const far = town(state, 0, 30, 2);
    follows(far, religion);
    for (let col = 13; col < 30; col++) at(state, col).road = 0;
    const trader = createUnit(state, 0, 'trader', far.col, ROW);
    trader.trade = { from: far.id, to: target.id, outbound: true };
    expect(raise(state, 0, 22).ok).toBe(true);
    bumpRevision(state);

    const sites = holySites(state);
    const missions = missionSites(state);
    for (const city of state.cities) {
      const parts = explainPressureBySource(state, city, sites, missions);
      const totals = pressureTotals(state, city, sites, missions);
      for (const faithOf of state.religions) {
        expect(foldPressureBySource(parts, faithOf.id), city.name).toBe(totals[faithOf.id]);
      }
    }
    const kinds = new Set(explainPressure(state, target).map((line) => line.source));
    for (const kind of ['Holy site', 'Nearby city', CAPITAL_LINE, ROAD_LINE, 'Trade route', MISSION_LINE]) {
      expect(kinds, kind).toContain(kind);
    }
    // And the bank moves by exactly the fold.
    const perConvert = Math.max(1, Math.floor(R.pressurePerConvert));
    const banked = target.pressureBank?.[religion.id] ?? 0;
    const turned = target.followers?.[religion.id] ?? 0;
    const total = pressureTotals(state, target)[religion.id]!;
    spreadReligion(state);
    const nowTurned = (target.followers?.[religion.id] ?? 0) - turned;
    const nowBanked = (target.pressureBank?.[religion.id] ?? 0) - banked;
    expect(nowTurned * perConvert + nowBanked).toBe(total);
  });
});

describe('the one pair of writers of a mission’s religion', () => {
  it('writes and clears `Tile.missionFaith` only in raiseImprovement and razeImprovement', () => {
    // The trap "mutable tile fields are exactly …" (CLAUDE.md) gains one field,
    // bound to `improvement` as `improvedOn` is. Read off the sources.
    const sources = import.meta.glob(['../../src/sim/*.ts', '../../src/sim/*/*.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const sites: string[] = [];
    for (const [path, text] of Object.entries(sources)) {
      const lines = text.split('\n');
      for (const [index, line] of lines.entries()) {
        const code = line.split('//')[0]!;
        if (!/\.missionFaith\s*=[^=]|delete\s+[\w.]+\.missionFaith\b/.test(code)) continue;
        let fn = '(top level)';
        for (let back = index; back >= 0; back--) {
          const match = /^export function (\w+)|^function (\w+)/.exec(lines[back]!);
          if (match) {
            fn = match[1] ?? match[2]!;
            break;
          }
        }
        sites.push(`${path.split('/').pop()}#${fn}`);
      }
    }
    expect(sites.sort()).toEqual(['map.ts#raiseImprovement', 'map.ts#raiseImprovement', 'map.ts#razeImprovement']);
  });

  it('moved the save version', () => {
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(273);
  });
});

describe('the bots', () => {
  /** Every hex seat 0 has seen, so the bot's fog lets it read the board. */
  function exploreAll(state: GameState): void {
    const grid = state.visibility[0]!;
    for (let index = 0; index < grid.length; index++) if (grid[index] === HIDDEN) grid[index] = EXPLORED;
  }

  /** What the bot tells this piece to do, with every other order played first. */
  function orderFor(state: GameState, unitId: number): Command | null {
    for (let step = 0; step < 120; step++) {
      const command = nextBotCommand(state, 0);
      if (command === null || command.type === 'endTurn') return null;
      if ('unitId' in command && command.unitId === unitId) return command;
      if (!applyCommand(state, command).ok) return null;
    }
    return null;
  }

  it('raise a mission where the apostle stands on land no empire owns, near towns to win', () => {
    const state = bench();
    town(state, 0, 3);
    faith(state, 0);
    town(state, 1, 30, 6);
    const apostle = createUnit(state, 0, 'apostle', 20, ROW);
    exploreAll(state);
    bumpRevision(state);
    expect(orderFor(state, apostle.id)?.type).toBe('buildMission');
  });

  it('walk an apostle with no relic to leave to ground where a mission would win citizens', () => {
    const state = bench();
    const home = town(state, 0, 3);
    faith(state, 0);
    town(state, 1, 16, 6);
    const apostle = createUnit(state, 0, 'apostle', home.col, ROW);
    exploreAll(state);
    bumpRevision(state);
    const order = orderFor(state, apostle.id);
    expect(order?.type).toBe('moveUnit');
    const target = (order as { target: { col: number; row: number } }).target;
    expect(missionGroundError(state, getTileAt(state.map, target.col, target.row)!)).toBeNull();
  });

  it('raise none where every town in reach already follows', () => {
    const state = bench();
    const home = town(state, 0, 3);
    const religion = faith(state, 0);
    follows(home, religion);
    const apostle = createUnit(state, 0, 'apostle', 10, ROW);
    exploreAll(state);
    bumpRevision(state);
    expect(orderFor(state, apostle.id)?.type).not.toBe('buildMission');
  });
});

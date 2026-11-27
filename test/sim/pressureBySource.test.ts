/**
 * `explainPressureBySource` (`src/sim/religion.ts`): the tide's pressure on a
 * town, split by the town it comes from. The Faith sheet's Spread tab draws one
 * line from each source town and shows a line's parts on hover.
 *
 * The claim worth testing is that the split changes nothing: for every town and
 * every religion its parts fold to what `explainPressure` folds to, which is
 * what `spreadReligion` banks (`pressureTotals`). The world here has every
 * kind of source at once (a holy site, nearby towns that follow, a trade route,
 * a Temple and a rival's "Resisted" line), so each kind is asked.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { createGame } from '../../src/sim/game';
import { getTileAt, tileIndex } from '../../src/sim/map';
import {
  explainPressure,
  explainPressureBySource,
  foldPressureBySource,
  foundReligion,
  holySites,
  pressureTotals,
  spreadReligion,
} from '../../src/sim/religion';
import type { BeliefId } from '../../src/sim/religionData';
import { RULES } from '../../src/sim/rulesData';
import { type GameState, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { isWaterTerrain } from '../../src/sim/terrainData';

/** Dry land for the whole board, so every town stands where it is put. */
function dryLand(state: GameState): void {
  for (const tile of state.map.tiles) {
    if (!isWaterTerrain(tile.terrain)) continue;
    tile.terrain = 'grassland';
    tile.feature = 'none';
  }
  bumpRevision(state);
}

function town(state: GameState, playerId: number, col: number, row: number) {
  return foundCityAt(state, playerId, getTileAt(state.map, col, row)!);
}

/**
 * Seat 0's faith pressed from its holy city (a site on its hex), from a
 * following town beside it, and along a trade route; seat 1's faith pressed
 * from its own holy city on the same contested town, which seat 0 holds and
 * resists with the Inquisition belief; a Temple in seat 0's holy city.
 */
function tideWorld() {
  const g = createGame({
    seed: 7,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Bors', color: '#3a7fe8' },
    ],
  });
  const state = g.state;
  dryLand(state);
  state.units = [];
  // The holy city stands one hex past a following town's reach of the contested
  // town, so it presses there only through its site.
  const contestedCol = 10;
  const holyCol = contestedCol - RULES.religion.cityRange - 1;
  const holy = town(state, 0, holyCol, 6);
  playerById(state, 0)!.pantheon.beliefs.push('keeperOfTheHearth' as BeliefId);
  const mine = foundReligion(state, playerById(state, 0)!);
  getTileAt(state.map, holyCol, 6)!.improvement = 'holySite';
  state.tileOwner[tileIndex(state.map, holyCol, 6)] = holy.id;
  holy.population = 4;
  holy.followers = { [mine.id]: 4 };
  holy.buildings.push('temple');
  const near = town(state, 0, 8, 7);
  near.population = 3;
  near.followers = { [mine.id]: 3 };
  const contested = town(state, 0, contestedCol, 6);
  contested.population = 7;
  const far = town(state, 0, 18, 9);
  far.population = 2;
  far.followers = { [mine.id]: 2 };
  // A caravan from the far town, which follows seat 0's faith, into the contested one.
  const trader = createUnit(state, 0, 'trader', far.col, far.row);
  trader.trade = { from: far.id, to: contested.id, outbound: true };

  const rival = town(state, 1, 14, 6);
  playerById(state, 1)!.pantheon.beliefs.push('starReaders' as BeliefId);
  const theirs = foundReligion(state, playerById(state, 1)!);
  getTileAt(state.map, 14, 6)!.improvement = 'holySite';
  state.tileOwner[tileIndex(state.map, 14, 6)] = rival.id;
  mine.enhancer = ['inquisition' as BeliefId];
  bumpRevision(state);
  return { g, state, holy, near, contested, far, rival, mine, theirs };
}

describe('the tide split by source town', () => {
  it('folds to what the tide banks, for every town and every religion', () => {
    const { state, contested, holy } = tideWorld();
    const sites = holySites(state);
    let compared = 0;
    for (const city of state.cities) {
      const parts = explainPressureBySource(state, city, sites);
      const totals = pressureTotals(state, city, sites);
      for (const religion of state.religions) {
        expect(foldPressureBySource(parts, religion.id), `${city.name} ${religion.name}`).toBe(
          totals[religion.id],
        );
        compared += 1;
      }
    }
    expect(compared).toBe(state.cities.length * state.religions.length);
    // The world asks every kind of line, so the fold above is not vacuous.
    const sources = new Set(
      [contested, holy].flatMap((city) => explainPressureBySource(state, city, sites).map((part) => part.source)),
    );
    for (const kind of ['Holy site', 'Nearby city', 'Trade route', 'Resisted', 'Temple']) {
      expect(sources, kind).toContain(kind);
    }
  });

  it('adds each kind back up to the line explainPressure prints for it', () => {
    const { state, contested } = tideWorld();
    const lines = explainPressure(state, contested);
    const parts = explainPressureBySource(state, contested);
    for (const line of lines) {
      const sum = parts
        .filter((part) => part.religion === line.religion && part.source === line.source)
        .reduce((total, part) => total + part.amount, 0);
      expect(sum, `${line.source}`).toBe(line.amount);
    }
    // No part of a kind the ledger leaves out.
    for (const part of parts) {
      expect(lines.some((line) => line.religion === part.religion && line.source === part.source), part.source).toBe(
        true,
      );
    }
  });

  it('names the town each part comes from, and none for the town’s own two lines', () => {
    const { state, contested, holy, near, far, rival, mine, theirs } = tideWorld();
    const parts = explainPressureBySource(state, contested);
    const from = (religion: number, source: string): (number | null)[] =>
      parts.filter((part) => part.religion === religion && part.source === source).map((part) => part.fromCityId);
    expect(from(mine.id, 'Holy site')).toEqual([holy.id]);
    // The holy city is beyond the nearby-city range of the contested town; its neighbour is not.
    expect(from(mine.id, 'Nearby city')).toEqual([near.id]);
    expect(from(mine.id, 'Trade route')).toEqual([far.id]);
    expect(from(theirs.id, 'Holy site')).toEqual([rival.id]);
    expect(from(theirs.id, 'Resisted')).toEqual([null]);
    for (const part of parts) {
      if (part.fromCityId === null) expect(part.from).toBeNull();
      else {
        const city = state.cities.find((one) => one.id === part.fromCityId)!;
        if (part.source !== 'Holy site') expect(part.from).toEqual({ col: city.col, row: city.row });
      }
    }
    // Each part is one source's own figure.
    for (const part of parts.filter((one) => one.source === 'Holy site' && one.religion === mine.id)) {
      expect(part.amount).toBe(RULES.religion.siteStrength);
    }
  });

  it('is the figure spreadReligion banks, measured on the bank itself', () => {
    const { state, contested, mine, theirs } = tideWorld();
    const parts = explainPressureBySource(state, contested);
    const perConvert = Math.max(1, Math.floor(RULES.religion.pressurePerConvert));
    const bankBefore = { ...(contested.pressureBank ?? {}) };
    const followersBefore = { ...(contested.followers ?? {}) };
    spreadReligion(state);
    for (const religion of [mine, theirs]) {
      const turned = (contested.followers?.[religion.id] ?? 0) - (followersBefore[religion.id] ?? 0);
      const banked = (contested.pressureBank?.[religion.id] ?? 0) - (bankBefore[religion.id] ?? 0);
      // Nothing capped here: the town has room for every convert the bank pays for.
      expect(turned * perConvert + banked, religion.name).toBe(foldPressureBySource(parts, religion.id));
    }
  });

  it('is pure: asking it twice changes nothing and answers the same', () => {
    const { state, contested } = tideWorld();
    const before = JSON.stringify(state);
    const first = explainPressureBySource(state, contested);
    const again = explainPressureBySource(state, contested);
    expect(again).toEqual(first);
    expect(JSON.stringify(state)).toBe(before);
  });
});

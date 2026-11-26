import { describe, expect, it } from 'vitest';
import { claimTile, foundCityAt } from '../../src/sim/cities';
import { improvementError, improvementGroundError } from '../../src/sim/improvements';
import { raiseImprovement, tileIndex, tileNeighbors } from '../../src/sim/map';
import { type GameState, bumpRevision, capitalCityOf, createUnit } from '../../src/sim/state';
import { applyCommand } from '../../src/sim/commands';
import { findSitesRow, improvementSites, noSitesReason } from '../../src/ui/improvementSites';
import { at, bareState } from '../sim/improvementHelpers';

it('marks only buildable stone circle sites and counts working improvements', () => {
  const state = bareState(14, 10);
  const city = foundCityAt(state, 0, at(state, 4, 4));
  expect(improvementSites(state, 0, 'stoneCircle')).toEqual([]);
  const player = state.players[0]!;
  player.statecraft.orders.push('theMegaliths');
  const site = at(state, 5, 4);
  claimTile(state, city, site);
  const neighbours = tileNeighbors(state.map, site).filter(tile => tile.col !== 4 || tile.row !== 4);
  raiseImprovement(neighbours[0]!, 'pasture', state.turn);
  raiseImprovement(neighbours[1]!, 'camp', state.turn);
  raiseImprovement(neighbours[2]!, 'farm', state.turn);
  bumpRevision(state);
  const sites = improvementSites(state, 0, 'stoneCircle');
  const target = sites.find(cell => cell.col === site.col && cell.row === site.row);
  expect(target?.count).toBe(2);
  expect(target?.detail).toMatch(/Pasture/i);
  expect(target?.detail).toMatch(/Camp/i);
  for (const cell of sites) expect(improvementGroundError(state, 0, at(state, cell.col, cell.row), 'stoneCircle')).toBeNull();
  expect(sites.some(cell => cell.col === 4 && cell.row === 4)).toBe(false);
  delete neighbours[0]!.improvement;
  bumpRevision(state);
  expect(improvementSites(state, 0, 'stoneCircle').find(cell => cell.col === site.col && cell.row === site.row)?.count).toBe(1);
});

it('requires an adjacent mountain and counts each mountain once', () => {
  const state = bareState(14, 10);
  const city = foundCityAt(state, 0, at(state, 4, 4));
  state.players[0]!.statecraft.orders.push('theCliffMonasteries');
  const site = at(state, 5, 4);
  claimTile(state, city, site);
  const locate = () => improvementSites(state, 0, 'cliffMonastery').find(cell => cell.col === site.col && cell.row === site.row);
  bumpRevision(state);
  expect(locate()).toBeUndefined();
  const ring = tileNeighbors(state.map, site).filter(tile => tile.col !== 4 || tile.row !== 4);
  ring[0]!.terrain = 'mountain';
  ring[1]!.terrain = 'mountain';
  site.mountainsBeside = 2;
  bumpRevision(state);
  expect(improvementGroundError(state, 0, site, 'cliffMonastery')).toBeNull();
  expect(locate()).toMatchObject({ count: 2, detail: '2 × mountain' });
});

/**
 * Every hex a town owns but its centre, which the tests below shape one by one.
 * Read from `tileOwner`, the same array the rules read the town's land from.
 */
function landOf(state: GameState, townId: number) {
  return state.map.tiles.filter((tile, index) =>
    state.tileOwner[index] === townId &&
    state.cities.every(city => city.col !== tile.col || city.row !== tile.row));
}

describe('a Stone Circle in the capital (the user, 2026-11-26: "it appears i cant build stone circles in my capital?")', () => {
  /**
   * A capital whose land is all hills but one flat open grassland hex, and a
   * second town that already has its circle. Hills are the commonest refusal
   * around a capital; the second town's circle is there to prove one town's
   * circle does not count against another.
   */
  function capitalWithOneSite() {
    const state = bareState(16, 10);
    const capital = foundCityAt(state, 0, at(state, 4, 4));
    const second = foundCityAt(state, 0, at(state, 11, 4));
    state.players[0]!.statecraft.orders.push('theMegaliths');
    const land = landOf(state, capital.id);
    const site = land[0]!;
    for (const tile of land) tile.hills = tile !== site;
    raiseImprovement(landOf(state, second.id)[0]!, 'stoneCircle', state.turn);
    bumpRevision(state);
    return { state, capital, second, site };
  }

  it('is the first town founded, which is the capital', () => {
    const { state, capital } = capitalWithOneSite();
    expect(capitalCityOf(state, 0)?.id).toBe(capital.id);
  });

  it('accepts its one flat open hex, though another town already has a circle', () => {
    const { state, capital, site } = capitalWithOneSite();
    expect(improvementGroundError(state, 0, site, 'stoneCircle')).toBeNull();
    const inCapital = improvementSites(state, 0, 'stoneCircle')
      .filter(cell => state.tileOwner[tileIndex(state.map, cell.col, cell.row)] === capital.id);
    expect(inCapital.map(({ col, row }) => ({ col, row }))).toEqual([{ col: site.col, row: site.row }]);
    const worker = createUnit(state, 0, 'worker', site.col, site.row);
    expect(improvementError(state, worker.id, 'stoneCircle')).toBeNull();
    const result = applyCommand(state, { type: 'buildImprovement', playerId: 0, unitId: worker.id, improvement: 'stoneCircle' });
    expect(result.ok).toBe(true);
    expect(site.improvement).toBe('stoneCircle');
  });

  it('refuses a hill in the capital with the rules’ own sentence, which the row’s card prints', () => {
    const { state, site } = capitalWithOneSite();
    const hill = landOf(state, state.cities[0]!.id).find(tile => tile !== site)!;
    expect(improvementGroundError(state, 0, hill, 'stoneCircle')).toBe('A stone circle needs flat ground');
    expect(findSitesRow(state, 0, 'stoneCircle', hill).here).toBe('A stone circle needs flat ground');
  });

  it('refuses the capital’s own hex, and says so', () => {
    const { state, capital } = capitalWithOneSite();
    const centre = at(state, capital.col, capital.row);
    expect(findSitesRow(state, 0, 'stoneCircle', centre).here).toMatch(new RegExp(`^${capital.name} stands on`));
  });
});

describe('the "Find … sites" row', () => {
  function twoTowns() {
    const state = bareState(16, 10);
    const near = foundCityAt(state, 0, at(state, 4, 4));
    const far = foundCityAt(state, 0, at(state, 11, 4));
    state.players[0]!.statecraft.orders.push('theMegaliths');
    bumpRevision(state);
    return { state, near, far };
  }

  it('counts every site in its label, and how many are near the worker', () => {
    const { state, near, far } = twoTowns();
    const total = improvementSites(state, 0, 'stoneCircle').length;
    const nearCount = landOf(state, near.id).length;
    expect(nearCount).toBeGreaterThan(0);
    expect(total).toBe(nearCount + landOf(state, far.id).length);
    const row = findSitesRow(state, 0, 'stoneCircle', { col: 4, row: 4 });
    expect(row.label).toBe(`Find Stone Circle sites · ${total}, ${nearCount} near ${near.name}`);
    expect(row.blocked).toBeNull();
    expect(row.sites).toHaveLength(total);
  });

  it('says "near" alone when every site is in the nearest town', () => {
    const { state, near, far } = twoTowns();
    raiseImprovement(landOf(state, far.id)[0]!, 'stoneCircle', state.turn);
    bumpRevision(state);
    const total = improvementSites(state, 0, 'stoneCircle').length;
    expect(findSitesRow(state, 0, 'stoneCircle', { col: 4, row: 4 }).label)
      .toBe(`Find Stone Circle sites · ${total} near ${near.name}`);
  });

  it('lists each town, the nearest to the worker first', () => {
    const { state, near, far } = twoTowns();
    raiseImprovement(landOf(state, far.id)[0]!, 'stoneCircle', state.turn);
    bumpRevision(state);
    const sites = landOf(state, near.id).length;
    expect(findSitesRow(state, 0, 'stoneCircle', { col: 12, row: 4 }).towns).toEqual([
      { name: far.name, sites: 0, words: 'already has one' },
      { name: near.name, sites, words: `${sites} sites` },
    ]);
    for (const tile of landOf(state, near.id)) tile.feature = 'forest';
    bumpRevision(state);
    expect(findSitesRow(state, 0, 'stoneCircle', { col: 4, row: 4 }).towns[0])
      .toEqual({ name: near.name, sites: 0, words: 'no hex fits' });
  });

  it('is greyed with a plain reason when no hex can take one', () => {
    const { state, near, far } = twoTowns();
    for (const town of [near, far]) raiseImprovement(landOf(state, town.id)[0]!, 'stoneCircle', state.turn);
    bumpRevision(state);
    const row = findSitesRow(state, 0, 'stoneCircle', { col: 4, row: 4 });
    expect(row.label).toBe('Find Stone Circle sites · 0');
    expect(row.sites).toEqual([]);
    expect(row.blocked).toBe('No hex in your land can take a Stone Circle now. Each of your towns already has one.');
  });

  it('names no reason when the towns lack sites for different reasons', () => {
    const { state, near, far } = twoTowns();
    raiseImprovement(landOf(state, far.id)[0]!, 'stoneCircle', state.turn);
    for (const tile of landOf(state, near.id)) tile.hills = true;
    bumpRevision(state);
    expect(noSitesReason(state, 0, 'stoneCircle')).toBe('No hex in your land can take a Stone Circle now.');
  });

  it('says so when the seat has no town', () => {
    const state = bareState(16, 10);
    expect(noSitesReason(state, 0, 'stoneCircle')).toBe('No hex in your land can take a Stone Circle now. You have no town yet.');
  });
});

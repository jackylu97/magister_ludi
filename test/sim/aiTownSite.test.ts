/**
 * What a new town is worth on one piece of ground (`explainSiteOutput`,
 * `freeSitesFor` in `bot.ts`; `explainTownAt` in `chain.ts`). The first part of
 * step 5 of `docs/plans/bot-decision-forecasts.md`.
 */
import { describe, expect, it } from 'vitest';
import { explainSiteOutput, explainSiteValue, productionTable, valueContext } from '../../src/ai/bot';
import { expansionChain, explainNextTown, explainTownAt } from '../../src/ai/chain';
import { foldTerms } from '../../src/ai/decision';
import { planTurns } from '../../src/ai/prices';
import { surveyedSite, townJobs } from '../../src/ai/settlerSites';
import { foundCityAt } from '../../src/sim/cities';
import { EXPLORED, HIDDEN } from '../../src/sim/visibility';
import { getTileAt, mapRange, tileHex, tileIndex, wrappedDistance, type Tile } from '../../src/sim/map';
import { type City, type GameState, bumpRevision, citiesOf } from '../../src/sim/state';
import { unitDef } from '../../src/sim/unitData';
import { recordedGame } from './recordedGameHelpers';

const SEAT = 4;

/** The audit's board, with nothing in the seat's queues, so no settler has a site yet. */
function board(): GameState {
  const { state } = recordedGame('six-standard', 21);
  for (const city of citiesOf(state, SEAT)) city.queue = [];
  bumpRevision(state);
  return state;
}
const at = (state: GameState, col: number, row: number): Tile => getTileAt(state.map, col, row)!;

/** The site that a town's settler row is for, and the row's score. */
function settlerSite(state: GameState, city: City): { col: number; row: number; score: number } | null {
  const player = state.players[SEAT]!;
  const ctx = valueContext(state, player);
  const name = unitDef(ctx.expansion!.settler).name;
  const row = productionTable(state, player, city).candidates.find((entry) => entry.label.startsWith(name));
  if (row === undefined) return null;
  const labels = JSON.stringify(row.terms);
  const named = /next town at \((\d+),(\d+)\)/.exec(labels);
  return named === null ? null : { col: Number(named[1]), row: Number(named[2]), score: row.score };
}

describe('the ground a town would work', () => {
  it('starts with the same jobs as founding, and only works claimed tiles', () => {
    const state = board();
    let checked = 0;
    for (const player of state.players.slice(0, 6)) {
      const ctx = valueContext(state, player);
      const tile = ctx.expansion?.site.tile;
      if (!tile) continue;
      checked++;
      const centre = at(state, tile.col, tile.row);
      // Reveal the initial ring to compare assignments on identical information.
      for (const near of mapRange(state.map, tileHex(centre), 1)) {
        state.visibility[player.id]![tileIndex(state.map, near.col, near.row)] = EXPLORED;
      }
      bumpRevision(state);
      const before = JSON.stringify(state);
      const forecast = townJobs(state, player.id, centre, surveyedSite(ctx, centre), planTurns(ctx));
      expect(JSON.stringify(state)).toBe(before);
      const copy = structuredClone(state);
      const city = foundCityAt(copy, player.id, at(copy, centre.col, centre.row));
      expect(forecast.jobs.filter(job => job.from === 0).map(({ tile }) => ({ col: tile.col, row: tile.row })))
        .toEqual(city.workedTiles);
      for (const job of forecast.jobs) expect(forecast.claims.get(job.tile)).toBeLessThanOrEqual(job.from);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('transfers an outpost’s land in the forecast without clearing the real outpost', () => {
    const state = board();
    const player = state.players[SEAT]!;
    const centre = at(state, 53, 21);
    const former = citiesOf(state, SEAT)[0]!;
    centre.improvement = 'outpost';
    for (const near of mapRange(state.map, tileHex(centre), 1)) {
      const index = tileIndex(state.map, near.col, near.row);
      state.visibility[SEAT]![index] = EXPLORED;
      state.tileOwner[index] = former.id;
    }
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const before = JSON.stringify(state);
    const forecast = townJobs(state, SEAT, centre, surveyedSite(ctx, centre), planTurns(ctx));
    expect(JSON.stringify(state)).toBe(before);
    const copy = structuredClone(state);
    const city = foundCityAt(copy, SEAT, at(copy, centre.col, centre.row));
    expect(city.workedTiles.length).toBeGreaterThan(0);
    expect(forecast.jobs.filter(job => job.from === 0).map(({ tile }) => ({ col: tile.col, row: tile.row })))
      .toEqual(city.workedTiles);
    for (const cell of city.workedTiles) expect(forecast.claims.get(at(state, cell.col, cell.row))).toBe(0);
  });

  it('keeps distant food out of the first job until a founding bonus grants the land', () => {
    const state = board();
    const player = state.players[SEAT]!;
    const ctx = valueContext(state, player);
    const centre = at(state, 53, 21);
    for (const near of mapRange(state.map, tileHex(centre), 2)) {
      state.visibility[SEAT]![tileIndex(state.map, near.col, near.row)] = EXPLORED;
    }
    bumpRevision(state);
    const forecast = () => townJobs(state, SEAT, centre, surveyedSite(ctx, centre), planTurns(ctx));
    const outer = surveyedSite(ctx, centre).ring.find(hex => hex.steps === 2 && !hex.held)!;
    const tile = at(state, outer.col, outer.row);
    tile.terrain = 'grassland';
    tile.resource = 'wheat';
    bumpRevision(state);
    const first = forecast();
    expect(first.claims.get(tile) ?? Infinity).toBeGreaterThan(0);
    expect(first.jobs.some(job => job.from === 0 && job.tile === tile)).toBe(false);
    player.statecraft.orders.push('theStakedClaims');
    player.statecraft.slots[0] = { card: 'theStakedClaims', sealedUntil: 0 };
    bumpRevision(state);
    expect(forecast().claims.get(tile)).toBe(0);
  });

  it('ignores an unknown tile, then refreshes when it is explored or claimed on the same turn', () => {
    const state = board();
    const player = state.players[SEAT]!;
    const ctx = valueContext(state, player);
    const centre = at(state, 53, 21);
    const near = surveyedSite(ctx, centre).ring.find(hex => hex.steps === 1 && !hex.held)!;
    const tile = at(state, near.col, near.row);
    state.visibility[SEAT]![near.at] = HIDDEN;
    bumpRevision(state);
    const before = explainSiteOutput(state, ctx, centre);
    tile.hills = true;
    tile.resource = 'gold';
    bumpRevision(state);
    expect(explainSiteOutput(state, ctx, centre)).toEqual(before);
    state.visibility[SEAT]![near.at] = EXPLORED;
    bumpRevision(state);
    const forecast = () => townJobs(state, SEAT, centre, surveyedSite(ctx, centre), planTurns(ctx));
    expect(forecast().claims.get(tile)).toBe(0);
    state.tileOwner[near.at] = citiesOf(state, SEAT)[0]!.id;
    bumpRevision(state);
    expect(forecast().claims.has(tile)).toBe(false);
  });

  it('prices the two audit sites apart, with the walk and the costs the same', () => {
    const state = board();
    const player = state.players[SEAT]!;
    const ctx = valueContext(state, player);
    const priced = ([[48, 20], [53, 21]] as const).map(([col, row]) => {
      const tile = at(state, col, row);
      const output = explainSiteOutput(state, ctx, tile);
      expect(foldTerms(output.terms)).toBe(output.total);
      const chain = expansionChain(
        state,
        player,
        ctx,
        {
          tile: { col, row },
          score: explainSiteValue(state, ctx.realm, ctx, tile).total,
          output,
          distance: 4,
          dangerous: false,
          costs: { authority: 3, happiness: 1 },
        },
        { id: ctx.expansion!.settler, walking: false, coming: 0, ahead: 0 },
      );
      expect(foldTerms(chain.terms)).toBe(chain.worth);
      return { output: output.total, worth: chain.worth };
    });
    // The old 3x ratio included unclaimed resources on the richer site.
    // Both the land forecast and the full chain must still prefer it.
    expect(priced[1]!.output).toBeGreaterThan(priced[0]!.output * 2);
    // Both sites pay the same fixed cost. Only a share of the chain's
    // value depends on the ground, so compare that change directly.
    const gain = priced[1]!.worth - priced[0]!.worth;
    expect(gain).toBeGreaterThan(0);
    expect(gain).toBeLessThan(priced[1]!.output - priced[0]!.output);
  });

  it('swaps the ordinary ground of a town for the ground it is given', () => {
    const state = board();
    const player = state.players[SEAT]!;
    const ctx = valueContext(state, player);
    const ground = ctx.ai.expansion.typicalGround;
    const typical = { total: ground, terms: [{ label: 'ordinary ground', value: ground }] };
    const none = { total: 0, terms: [] };
    const plain = explainNextTown(state, player, ctx).total;
    const ordinary = explainTownAt(state, player, ctx, 0, typical).total;
    expect(explainTownAt(state, player, ctx, 0, undefined).total).toBe(plain);
    // Ordinary ground changes nothing, and bare ground is worth less.
    expect(ordinary).toBeCloseTo(plain, 9);
    expect(explainTownAt(state, player, ctx, 0, none).total).toBeLessThan(plain);
  });
});

describe('the site a town raises a settler for', () => {
  /** A town of the seat whose settler row names a site that is not the nearest one. */
  function reaching(state: GameState): { city: City; site: { col: number; row: number } } {
    const ctx = valueContext(state, state.players[SEAT]!);
    for (const city of citiesOf(state, SEAT)) {
      const site = settlerSite(state, city);
      if (site === null) continue;
      const here = tileHex(at(state, city.col, city.row));
      const far = wrappedDistance(state.map, here, tileHex(at(state, site.col, site.row)));
      const nearest = Math.min(...ctx.sites.map((row) => wrappedDistance(state.map, here, tileHex(row.tile))));
      if (far > nearest) return { city, site };
    }
    throw new Error('no town of this board looks past its nearest site');
  }

  it('looks past a poor hex beside the town to better ground', () => {
    const state = board();
    const { city, site } = reaching(state);
    const ctx = valueContext(state, state.players[SEAT]!);
    const here = tileHex(at(state, city.col, city.row));
    const nearest = [...ctx.sites].sort(
      (a, b) => wrappedDistance(state.map, here, tileHex(a.tile)) - wrappedDistance(state.map, here, tileHex(b.tile)),
    )[0]!;
    expect(explainSiteOutput(state, ctx, at(state, site.col, site.row)).total).toBeGreaterThan(
      explainSiteOutput(state, ctx, nearest.tile).total,
    );
  });

  it('leaves out rich ground that no settler can walk to', () => {
    const state = board();
    const { city, site } = reaching(state);
    for (const tile of mapRange(state.map, tileHex(at(state, site.col, site.row)), 1)) {
      if (tile.col === site.col && tile.row === site.row) continue;
      tile.terrain = 'mountain';
      tile.feature = 'none';
      delete tile.resource;
    }
    bumpRevision(state);
    const now = settlerSite(state, city);
    expect(now === null || now.col !== site.col || now.row !== site.row).toBe(true);
  });

  it('does not send two towns for the same ground', () => {
    const state = board();
    const { city, site } = reaching(state);
    const ctx = valueContext(state, state.players[SEAT]!);
    city.queue = [{ kind: 'unit', id: ctx.expansion!.settler }];
    bumpRevision(state);
    for (const other of citiesOf(state, SEAT)) {
      const next = settlerSite(state, other);
      if (next === null) continue;
      const apart = wrappedDistance(
        state.map,
        tileHex(at(state, site.col, site.row)),
        tileHex(at(state, next.col, next.row)),
      );
      expect(apart).toBeGreaterThan(2);
    }
  });

  it('builds something else when all the ground in reach is poor', () => {
    const state = board();
    const { city } = reaching(state);
    const before = settlerSite(state, city)!.score;
    const player = state.players[SEAT]!;
    for (const site of valueContext(state, player).sites) {
      for (const tile of mapRange(state.map, tileHex(site.tile), 2)) {
        if (state.tileOwner[state.map.tiles.indexOf(tile)] != null || tile.terrain === 'mountain') continue;
        tile.terrain = 'desert';
        tile.hills = false;
        tile.feature = 'none';
        delete tile.resource;
      }
    }
    bumpRevision(state);
    const after = settlerSite(state, city);
    expect(after === null || after.score < before / 2).toBe(true);
    const top = productionTable(state, player, city).ranked[0]!;
    expect(top.item.kind === 'unit' && top.item.id === valueContext(state, player).expansion?.settler).toBe(false);
  });
});

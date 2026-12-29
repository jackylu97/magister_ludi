/**
 * What a new town is worth on one piece of ground (`explainSiteOutput`,
 * `freeSitesFor` in `bot.ts`; `explainTownAt` in `chain.ts`). The first part of
 * step 5 of `docs/plans/bot-decision-forecasts.md`.
 */
import { describe, expect, it } from 'vitest';
import { explainSiteOutput, explainSiteValue, productionTable, valueContext } from '../../src/ai/bot';
import { expansionChain, explainNextTown, explainTownAt } from '../../src/ai/chain';
import { foldTerms } from '../../src/ai/decision';
import { getTileAt, mapRange, tileHex, wrappedDistance, type Tile } from '../../src/sim/map';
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
    expect(priced[1]!.output).toBeGreaterThan(priced[0]!.output * 3);
    expect(priced[1]!.worth).toBeGreaterThan(priced[0]!.worth * 1.5);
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

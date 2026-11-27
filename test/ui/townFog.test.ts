/**
 * The fog rule for towns, across every surface that reads it.
 *
 * The user's ruling of 2026-11-27 (`docs/flags.md`, part F): "players should
 * be able to see the position of new cities and city borders. Lets not fade
 * cities that are out of view, the 'last seen' indicator is confusing and
 * unneeded."
 *
 * The rule is `townKnownTo` (`src/sim/visibility.ts`): a town on a hex the seat
 * has explored is known as it is now, in sight or not, and a town on ground the
 * seat has never explored is unknown. What stays hidden out of sight is the
 * pieces. These cases drive one board through the banners, the tile card, the
 * Caravans chart and the board's piece fingerprint, and then sweep the source
 * for the old "last seen" words and classes.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { hasMetSeat } from '../../src/sim/diplomacy';
import { tileIndex } from '../../src/sim/map';
import { type GameState, createUnit, playerById } from '../../src/sim/state';
import {
  EXPLORED,
  HIDDEN,
  VISIBLE,
  isVisibleTo,
  knownTowns,
  recomputeVisibility,
  townKnownTo,
} from '../../src/sim/visibility';
import { signUnits } from '../../src/render3d/pieces';
import { chartTowns, ownershipAsSeen } from '../../src/ui/caravanChart';
import { visibleCityBanners } from '../../src/ui/cityBanners';
import { cityDisplayName } from '../../src/ui/cityDisplay';
import { describeOccupant, describeOwner } from '../../src/ui/tileReadout';
import { at, bareState } from '../sim/improvementHelpers';

/** Every TypeScript source under `src/ui/` and `src/render3d/`, as text. */
const SOURCES = import.meta.glob('../../src/{ui,render3d}/*.ts', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

/** Every stylesheet the game ships, as text. */
const STYLES = import.meta.glob('../../src/{style.css,ui/*.css}', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

/**
 * A source with its comments taken out, so a sweep reads only code and the
 * words in it. Rough on purpose: a `//` inside a string cuts the rest of that
 * line, which can only hide a match, never invent one.
 */
function codeOf(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

/**
 * Seat 0 with a town at (3, 3); the ground round (16, 3) explored once and out
 * of sight now. Seat 1 founds a town there afterwards, with a warrior in it,
 * and a second town at (24, 3) on ground seat 0 has never explored.
 */
function board(): {
  state: GameState;
  known: ReturnType<typeof foundCityAt>;
  unknown: ReturnType<typeof foundCityAt>;
} {
  const state = bareState(30, 8);
  state.wars = [];
  // The fixture's map swap leaves the new game's first sight on the grid, and
  // perhaps a meeting from it.
  const grid = state.visibility[0]!;
  grid.fill(HIDDEN);
  playerById(state, 0)!.metSeats = [];
  foundCityAt(state, 0, at(state, 3, 3));
  for (let col = 13; col <= 19; col += 1) {
    for (let row = 0; row < 8; row += 1) grid[tileIndex(state.map, col, row)] = EXPLORED;
  }
  const known = foundCityAt(state, 1, at(state, 16, 3));
  const unknown = foundCityAt(state, 1, at(state, 24, 3));
  createUnit(state, 1, 'warrior', known.col, known.row);
  recomputeVisibility(state, 0);
  return { state, known, unknown };
}

describe('a town founded on explored ground out of sight', () => {
  it('is known, though the seat never sighted it', () => {
    const { state, known } = board();
    expect(isVisibleTo(state, 0, known.col, known.row)).toBe(false);
    expect(townKnownTo(state, 0, known)).toBe(true);
    expect(knownTowns(state, 0).map((city) => city.id)).toContain(known.id);
    // The stored memory is untouched: a sighting needs sight.
    expect(state.citySightings[0]!.some((one) => one.cityId === known.id)).toBe(false);
  });

  it('shows on the banners, the tile card and the Caravans chart, as it is now', () => {
    const { state, known } = board();
    known.population = 4;
    const banner = visibleCityBanners(state, 0, null).find((one) => one.cityId === known.id)!;
    expect(banner.name).toBe(cityDisplayName(state, known));
    expect(banner.pop).toBe('4');
    expect(describeOccupant(state, 0, at(state, known.col, known.row))).toContain(known.name);
    const town = chartTowns(state, 0).find((one) => one.id === known.id)!;
    expect(town.ownerId).toBe(1);
    expect(town.population).toBe(4);
  });

  it('shows its borders on every explored hex it owns', () => {
    const { state, known } = board();
    const owned = state.tileOwner
      .map((holder, index) => (holder === known.id ? index : -1))
      .filter((index) => index >= 0);
    expect(owned.length).toBeGreaterThan(1);
    const owners = ownershipAsSeen(state, 0);
    for (const index of owned) {
      expect(owners[index]).toBe(1);
      const tile = state.map.tiles[index]!;
      expect(describeOwner(state, 0, tile)?.name).toBeDefined();
      expect(describeOwner(state, 0, tile)?.you).toBe(false);
    }
  });

  it('keeps its pieces hidden: no garrison row, no health bar, and no change to the board’s pieces', () => {
    const { state, known } = board();
    known.hp = 1;
    const banner = visibleCityBanners(state, 0, null).find((one) => one.cityId === known.id)!;
    expect(banner.garrison).toBeNull();
    expect(banner.health).toBeNull();
    expect(banner.besieged).toBe(false);
    // A second piece walks in out of sight: what the board draws does not move.
    const before = signUnits(state, 0);
    createUnit(state, 1, 'spearman', known.col, known.row);
    expect(signUnits(state, 0)).toBe(before);
  });

  it('does not by itself enter the register of empires met', () => {
    // Meeting is unchanged: the stored register (`metSeats`) is written only by
    // what a seat sees, and `hasMetSeat` already counted an explored hex the
    // other empire owns, before this ruling as after it.
    const { state } = board();
    expect(playerById(state, 0)!.metSeats).not.toContain(1);
    expect(hasMetSeat(state, 0, 1)).toBe(true);
  });
});

describe('a town on ground the seat has never explored', () => {
  it('is unknown on every surface', () => {
    const { state, unknown } = board();
    expect(state.visibility[0]![tileIndex(state.map, unknown.col, unknown.row)]).toBe(HIDDEN);
    expect(townKnownTo(state, 0, unknown)).toBe(false);
    expect(visibleCityBanners(state, 0, null).some((one) => one.cityId === unknown.id)).toBe(false);
    expect(chartTowns(state, 0).some((one) => one.id === unknown.id)).toBe(false);
    expect(describeOccupant(state, 0, at(state, unknown.col, unknown.row))).toBeNull();
    expect(describeOwner(state, 0, at(state, unknown.col, unknown.row))).toBeNull();
    expect(ownershipAsSeen(state, 0)[tileIndex(state.map, unknown.col, unknown.row)]).toBe(-1);
  });
});

describe('a town in sight', () => {
  it('carries the garrison row and the bar the same town leaves out of sight', () => {
    const { state, known } = board();
    known.hp = 1;
    state.visibility[0]![tileIndex(state.map, known.col, known.row)] = VISIBLE;
    const banner = visibleCityBanners(state, 0, null).find((one) => one.cityId === known.id)!;
    expect(banner.garrison).not.toBeNull();
    expect(banner.health).not.toBeNull();
  });
});

describe('no "last seen" is left anywhere', () => {
  it('prints no "last seen" or "remembered" words for a town', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(50);
    for (const [path, source] of Object.entries(SOURCES)) {
      const code = codeOf(source);
      expect(code, path).not.toMatch(/last seen/i);
      expect(code, path).not.toMatch(/['"`]remembered['"`]|·\s*remembered/);
    }
  });

  it('keeps no class that fades or hollows a town out of sight', () => {
    for (const [path, source] of Object.entries({ ...SOURCES, ...STYLES })) {
      const code = codeOf(source);
      for (const name of ['is-stale', 'is-remembered', 'faith-card-stale', 'cc-seal-seen']) {
        expect(code, `${path}: ${name}`).not.toContain(name);
      }
    }
  });

  it('says in the Compendium that towns on explored ground show as they are now', () => {
    const text = SOURCES['../../src/ui/compendiumText.ts']!;
    expect(text).not.toContain('as you last saw them');
    expect(text).toContain('the towns and borders as they are now');
  });
});

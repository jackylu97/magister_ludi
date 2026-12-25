/**
 * **A building of two kinds** (the user, 2026-12-21,
 * `docs/plans/town-buildings-2026-12-21.md` section 3). The Gymnasium is a
 * science building and a military building. The Shrine is a faith building and
 * a science building.
 *
 * A row keeps one `category`, which files it in one place, and may carry an
 * `alsoCategory`. Every "is this a building of kind X" question asks
 * `isBuildingOfCategory` in `src/sim/buildingData.ts`. The last block reads the
 * source and checks that no other module compares a building's `category` with
 * a kind itself.
 */
import { describe, expect, it } from 'vitest';

import {
  BUILDING_IDS,
  buildingCategories,
  buildingDef,
  isBuildingOfCategory,
} from '../../src/sim/buildingData';
import { foundCityAt } from '../../src/sim/cities';
import { getTileAt } from '../../src/sim/map';
import { renownShareReaches } from '../../src/sim/renown';
import { type City, type GameState, bumpRevision } from '../../src/sim/state';
import { cityScopeAdmits } from '../../src/sim/statecraft';
import { createGame } from './newGameHelpers';

function game(): GameState {
  return createGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Bors', color: '#3a7fe8' },
    ],
  }).state;
}

/** A town for seat 0, on the tile its first unit stands on, holding nothing. */
function town(state: GameState): City {
  const unit = state.units.find((u) => u.ownerId === 0)!;
  return foundCityAt(state, 0, getTileAt(state.map, unit.col, unit.row)!);
}

describe('the rows of two kinds', () => {
  it('are the Shrine, the Gymnasium and the House of Measures, each filed under its first kind', () => {
    const twoKinds = BUILDING_IDS.filter((id) => buildingCategories(id).length > 1);
    expect(twoKinds.sort()).toEqual(['gymnasium', 'houseOfMeasures', 'shrine']);
    expect(buildingCategories('houseOfMeasures')).toEqual(['gold', 'science']);
    expect(buildingCategories('shrine')).toEqual(['faith', 'science']);
    expect(buildingCategories('gymnasium')).toEqual(['science', 'military']);
    // The one place each row is filed is still its `category`.
    expect(buildingDef('shrine').category).toBe('faith');
    expect(buildingDef('gymnasium').category).toBe('science');
  });

  it('answers yes for both kinds and no for any other', () => {
    expect(isBuildingOfCategory('shrine', 'faith')).toBe(true);
    expect(isBuildingOfCategory('shrine', 'science')).toBe(true);
    expect(isBuildingOfCategory('shrine', 'gold')).toBe(false);
    expect(isBuildingOfCategory('gymnasium', 'science')).toBe(true);
    expect(isBuildingOfCategory('gymnasium', 'military')).toBe(true);
    expect(isBuildingOfCategory('gymnasium', 'production')).toBe(false);
    // A row of one kind answers for that kind alone.
    expect(isBuildingOfCategory('library', 'science')).toBe(true);
    expect(isBuildingOfCategory('library', 'faith')).toBe(false);
  });

  it('lets a card count a Shrine as a science building and a Gymnasium as a military one', () => {
    const state = game();
    const city = town(state);
    const science = { test: 'buildingsOfCategory', category: 'science', atLeast: 1 } as const;
    const military = { test: 'buildingsOfCategory', category: 'military', atLeast: 1 } as const;
    expect(cityScopeAdmits(state, city, science)).toBe(false);
    city.buildings.push('shrine');
    bumpRevision(state);
    expect(cityScopeAdmits(state, city, science)).toBe(true);
    expect(cityScopeAdmits(state, city, military)).toBe(false);
    city.buildings.push('gymnasium');
    bumpRevision(state);
    expect(cityScopeAdmits(state, city, military)).toBe(true);
    // Two science buildings now: the Shrine and the Gymnasium.
    expect(cityScopeAdmits(state, city, { ...science, atLeast: 2 })).toBe(true);
  });

  it('lets a renown share for science buildings reach the Shrine', () => {
    expect(renownShareReaches('shrine', { category: 'science' })).toBe(true);
    expect(renownShareReaches('gymnasium', { category: 'military' })).toBe(true);
    expect(renownShareReaches('kiln', { category: 'science' })).toBe(false);
  });
});

// --- the source --------------------------------------------------------------

/** Every TypeScript source under `src/`, read as text. */
const SOURCES = import.meta.glob('../../src/**/*.ts', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

/** The one module allowed to read `category` and `alsoCategory` for a kind question. */
const READER = '../../src/sim/buildingData.ts';

/**
 * The comparisons of a building's `category` in one source: a direct
 * `buildingDef(x).category` compared or looked up in a list, and a local name
 * whose nearest earlier declaration is `= buildingDef(...)` compared the same
 * way. A local whose nearest declaration is `unitDef(...)` is a unit, and a
 * local that holds a field of the row (`= buildingDef(id).productionBonus`)
 * is not the row, so both are left alone.
 */
function categoryComparisons(source: string): string[] {
  const found: string[] = [];
  const direct = [
    /buildingDef\([^()]*\)\.category\s*(?:===|!==)/g,
    /(?:===|!==)\s*buildingDef\([^()]*\)\.category\b/g,
    /\.includes\(\s*buildingDef\([^()]*\)\.category\s*\)/g,
    /\.get\(\s*buildingDef\([^()]*\)\.category\s*\)/g,
  ];
  for (const pattern of direct) {
    for (const match of source.matchAll(pattern)) found.push(match[0]);
  }
  const local = [
    /\b(\w+)\.category\s*(?:===|!==)/g,
    /(?:===|!==)\s*(\w+)\.category\b/g,
    /\.includes\(\s*(\w+)\.category\s*\)/g,
  ];
  for (const pattern of local) {
    for (const match of source.matchAll(pattern)) {
      const name = match[1]!;
      const before = source.slice(0, match.index);
      const declared = [...before.matchAll(new RegExp(`(?:const|let)\\s+${name}\\s*=\\s*(\\w+)\\([^()]*\\)\\s*;`, 'g'))];
      const nearest = declared[declared.length - 1];
      if (nearest?.[1] === 'buildingDef') found.push(match[0]);
    }
  }
  return found;
}

describe('one reader for "is this a building of kind X"', () => {
  it('reads the sources it is meant to read', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100);
    expect(SOURCES[READER]).toContain('export function isBuildingOfCategory(');
    // The checker finds a comparison when there is one.
    expect(categoryComparisons('if (buildingDef(id).category === kind) count += 1;')).toHaveLength(1);
    expect(categoryComparisons('const def = buildingDef(id);\nif (def.category !== kind) continue;')).toHaveLength(1);
    expect(categoryComparisons('const def = unitDef(id);\nif (def.category !== kind) continue;')).toHaveLength(0);
    expect(categoryComparisons('const bonus = buildingDef(id).productionBonus;\nif (bonus.category !== kind) continue;')).toHaveLength(0);
  });

  it('has no other module compare a building category with a kind', () => {
    const offenders: string[] = [];
    for (const [path, source] of Object.entries(SOURCES)) {
      if (path === READER) continue;
      for (const hit of categoryComparisons(source)) offenders.push(`${path}: ${hit}`);
    }
    expect(offenders).toEqual([]);
  });

  it('has no other module read the second kind itself', () => {
    const readers = Object.entries(SOURCES)
      .filter(([path, source]) => path !== READER && /\.alsoCategory\b/.test(source))
      .map(([path]) => path);
    expect(readers).toEqual([]);
  });
});

import { useFixtures } from './metersFixtures';
useFixtures();
import { describe, expect, it } from 'vitest';

import { buildingDef } from '../../src/sim/buildingData';
import { applyCommand } from '../../src/sim/commands';
import {
  assignCitizens,
  capitalCityOf,
  cityTile,
  controlledResources,
  explainGrowthPercent,
  foldGrowthFactor,
  foldGrowthPercent,
  foundCityAt,
  growthSurplus,
  isCoastalCity,
} from '../../src/sim/cities';
import {
  cityYieldPercents,
  explainCity,
  foldCity,
} from '../../src/sim/yields/town';
import {
  collectYields,
} from '../../src/sim/yields/empire';
import { type Game, dispatch, replay, saveGame, loadGame, snapshotState } from '../../src/sim/game';
import {
  type GameMap,
  type Tile,
  createMap,
  getTileAt,
  mapRange,
  neighborTiles,
  tileHex,
  tileIndex,
} from '../../src/sim/map';
import {
  type MeterEffect,
  DEFICIT_YIELDS,
  agesAdvanced,
  authorityOf,
  deficitPercent,
  explainAuthority,
  explainFoundingCost,
  explainHappiness,
  foldMeter,
  foundingCostLines,
  growthFactor,
  growthStiflePercent,
  happinessOf,
  meterEffects,
  meterStanding,
  stepPercent,
  tierPercent,
  yieldFactor,
} from '../../src/sim/meters';
import { resourceEffects } from '../../src/sim/resourceData';
import { makeRng } from '../../src/sim/rng';
import { RULES } from '../../src/sim/rulesData';
import {
  type City,
  type GameState,
  createUnit,
  playerById,
  bumpRevision,
} from '../../src/sim/state';
import { resetVisibility } from '../../src/sim/visibility';
import { createGame, newGame } from './newGameHelpers';

/**
 * Wine's signature, read off the table rather than written down here.
 *
 * The vocabulary is data (`resourceData.ts`), so a test that hard-coded "+2"
 * would be asserting the *tuning* rather than the mechanism — and the mechanism
 * is the claim: an `extraHappiness` row pays on top of the flat per-unique
 * figure, on a line of its own.
 */
function wineSignature(): number {
  let total = 0;
  for (const effect of resourceEffects('wine')) {
    if (effect.kind === 'extraHappiness' && effect.per === undefined) total += effect.amount;
  }
  return total;
}

/** Terrain nothing can stand on, for the fixtures that go looking for ground. */
const WATER: string[] = ['ocean', 'coast', 'lake', 'mountain'];

const METERS = RULES.meters;
const HAPPY = METERS.happiness;
const WRIT = METERS.authority;

/**
 * The two empire meters (design ledger, Entries I and XIV), which are the whole
 * of Milestone 10's simulation.
 *
 * Everything here is asserted against `data/rules.json` rather than against the
 * numbers that happen to be in it today — `HAPPY.palace`, not `9` — because the
 * numbers are explicitly a playtest lever and a suite that pinned them would
 * fail the first time a designer turned one. What is pinned is the *shape*: what
 * folds to what, which rung a boundary value stands on, what outranks what, and
 * which of the five yields each effect is allowed to touch.
 */

/** A blank two-player state on a flat grassland rectangle, seeded and quiet. */
function flatState(width = 24, height = 12): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.cities = [];
  state.nextEntityId = 1;
  state.rng = makeRng(12345);
  return state;
}

function at(map: GameMap, col: number, row: number): Tile {
  const tile = getTileAt(map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

/** The line a named source contributes, or `undefined`. */
function lineFor(entries: { source: string; value: number }[], match: string): number | undefined {
  return entries.find((entry) => entry.source.includes(match))?.value;
}

/**
 * Hands a city every tile inside its work radius, so a test can grow it past
 * the six tiles a founding claims and still have somewhere to put the citizens.
 */
function growTerritory(state: GameState, city: City): void {
  for (const tile of mapRange(state.map, tileHex(cityTile(state.map, city)), RULES.cities.workRadius)) {
    state.tileOwner[tileIndex(state.map, tile.col, tile.row)] = city.id;
  }
  assignCitizens(state, city);
}

/** Turns a tile into open sea, so the tile beside it becomes a coastal site. */
function makeSea(state: GameState, col: number, row: number): void {
  at(state.map, col, row).terrain = 'coast';
}

describe('the breakdown is the number', () => {
  it('folds happiness to exactly the sum of its lines', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    foundCityAt(state, 0, at(state.map, 10, 4));
    state.cities[1]!.population = 5;

    const entries = explainHappiness(state, 0);
    expect(happinessOf(state, 0)).toBe(foldMeter(entries));
    expect(foldMeter(entries)).toBe(entries.reduce((sum, entry) => sum + entry.value, 0));

    // Supply and demand are sub-folds of the same list, never a second sum.
    const standing = meterStanding(entries);
    expect(standing.gain - standing.cost).toBeCloseTo(standing.total, 10);
    expect(standing.gain).toBe(HAPPY.palace);
    expect(standing.cost).toBe(1 + 5);
  });

  it('folds authority to exactly the sum of its lines, and reads as used/capacity', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    foundCityAt(state, 0, at(state.map, 10, 4));

    const entries = explainAuthority(state, 0);
    expect(authorityOf(state, 0)).toBe(foldMeter(entries));

    const standing = meterStanding(entries);
    expect(standing.gain).toBe(WRIT.palaceCapacity);
    // The capital is free and the second city is not.
    expect(standing.cost).toBe(WRIT.capital + WRIT.foundedCity);
    expect(standing.total).toBe(standing.gain - standing.cost);
  });

  it('says nothing at all for an empire with no cities', () => {
    const state = flatState();
    expect(explainHappiness(state, 0)).toEqual([]);
    expect(explainAuthority(state, 0)).toEqual([]);
    expect(happinessOf(state, 0)).toBe(0);
    expect(authorityOf(state, 0)).toBe(0);
    // No palace without a capital to put it in.
    expect(capitalCityOf(state, 0)).toBeUndefined();
  });

  it('charges a town for its citizens and for nothing else, at any size', () => {
    // **Crowding is removed** (the user, 2026-09-09, `docs/flags.md` item
    // (kkk): "lets remove crowding unhappiness altogether") — mechanism and
    // all, not turned down to nothing. It had been switched off by data on
    // 2026-09-01 (Entry LVI) and back on by the 9/3 playtest ruling, which is
    // the argument for removing the shape rather than the weight: a curve
    // nobody can see is a curve somebody turns on again. So the pin is that a
    // town of *any* size writes one cost line, worth its citizens.
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    const city = state.cities[0]!;

    for (const population of [1, 10, 11, 15, 20, 30]) {
      city.population = population;
      const list = explainHappiness(state, 0);
      expect(list.some((entry) => entry.source.toLowerCase().includes('crowding'))).toBe(false);
      expect(lineFor(list, 'citizens')).toBe(-HAPPY.demandPerPop * population);
    }
  });
});

/**
 * **What a big town asks for, printed** — the table the 9/3 crowding ruling was
 * tuned against, kept as the record of the *shape* that replaced it.
 *
 * A town's demand is linear in its citizens since 2026-09-09 and there is no
 * second term to eyeball, so what the print is for now is the sentence a player
 * is promised: a metropolis of thirty asks for thirty, and the empire either has
 * it or does not. Read off `explainHappiness`'s own line — the surface a player
 * sees — so a retune of the demand factor or of the line's shape moves the table
 * with it, and never off a second copy of the arithmetic (rule 5).
 */
describe('what a big town costs', () => {
  /** The citizen line of a lone city of this size, as a positive magnitude. */
  function demandAt(population: number): number {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    state.cities[0]!.population = population;
    return -(lineFor(explainHappiness(state, 0), 'citizens') ?? 0);
  }

  it('prints what each size asks for, and it is linear the whole way', () => {
    const rows = [10, 15, 20, 25, 30].map((pop) => ({
      pop,
      demand: Number(demandAt(pop).toFixed(2)),
    }));
    console.log(`demand: ${HAPPY.demandPerPop} a citizen · no crowding term (2026-09-09)`);
    for (const row of rows) {
      console.log(`  pop ${String(row.pop).padStart(2)} → happiness demand ${row.demand}`);
    }
    for (const row of rows) {
      expect(row.demand).toBeCloseTo(HAPPY.demandPerPop * row.pop, 6);
    }
    // The whole of the ruling, said as an arithmetic fact: every step up costs
    // exactly the same, so nothing about a town's size compounds against it.
    expect(demandAt(30) - demandAt(25)).toBeCloseTo(demandAt(25) - demandAt(20), 9);
  });

  it('leaves no line on the ledger that is not the palace or a town’s citizens', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    state.cities[0]!.population = 30;
    const list = explainHappiness(state, 0);
    // A lone town with no luxuries, no cards and no buildings: two lines, and
    // the fold of them is the meter.
    expect(list.map((entry) => entry.source)).toEqual([
      'Palace',
      `${state.cities[0]!.name} · 30 citizens`,
    ]);
    expect(happinessOf(state, 0)).toBe(HAPPY.palace - HAPPY.demandPerPop * 30);
  });

  it('starts the palace at the happiness the 9/3 ruling names', () => {
    // "make palace start with 6 happiness" — the one number in this file
    // pinned literally, because the ruling is the number rather than a shape.
    expect(HAPPY.palace).toBe(6);
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    expect(lineFor(explainHappiness(state, 0), 'Palace')).toBe(6);
  });
});

describe('the ladders', () => {
  it('puts every tier boundary on the rung the design says', () => {
    const [first, second] = [METERS.tiers[0]!.percent, METERS.tiers[1]!.percent];
    expect(tierPercent(0)).toBe(0);
    expect(tierPercent(4)).toBe(0);
    expect(tierPercent(5)).toBe(first);
    expect(tierPercent(9)).toBe(first);
    expect(tierPercent(10)).toBe(second);
    // The ladder holds only the bonus steps since the ruling of 2026-11-25. A
    // deficit is the slope (`deficitPercent`), never a rung.
    expect(tierPercent(-1)).toBe(0);
    expect(tierPercent(-10)).toBe(0);
    expect(tierPercent(-100)).toBe(0);
  });

  it('holds the ladders and the slopes the rulings name', () => {
    // `docs/flags.md`, "Eight simpler rules", item 2 (2026-11-23), and
    // "Deficits of happiness and authority: one slope each" (2026-11-25),
    // pinned literally because the ruling is the number.
    expect(METERS.tiers).toEqual([
      { whenAtOrAbove: 5, percent: 10 },
      { whenAtOrAbove: 10, percent: 20 },
    ]);
    expect(METERS.deficit).toEqual({
      happiness: { percentPerPoint: 2, limitPercent: 75 },
      authority: { percentPerPoint: 4, limitPercent: 75 },
    });
    expect(METERS.growthStifle).toEqual([
      { whenBelow: 0, percent: -75 },
      { whenAtOrBelow: -10, percent: -100 },
    ]);
  });

  it('clamps a tier however high the value goes', () => {
    expect(tierPercent(1000)).toBe(METERS.tierClamp);
  });

  it('takes a share for each point below zero, on each meter, up to the limit', () => {
    for (const meter of ['happiness', 'authority'] as const) {
      const { percentPerPoint, limitPercent } = METERS.deficit[meter];
      // Nothing at or above zero: an empire in balance is balanced.
      expect(deficitPercent(meter, 3)).toBe(0);
      expect(deficitPercent(meter, 0)).toBe(0);
      // The first point already costs the rate, and each point the same again.
      expect(deficitPercent(meter, -1)).toBe(-percentPerPoint);
      expect(deficitPercent(meter, -10)).toBe(-10 * percentPerPoint);
      // A fraction of a point pays that fraction of the rate.
      expect(deficitPercent(meter, -0.5)).toBe(-percentPerPoint / 2);
      // The loss stops at the limit, however deep the meter goes.
      const atLimit = limitPercent / percentPerPoint;
      expect(deficitPercent(meter, -atLimit)).toBe(-limitPercent);
      expect(deficitPercent(meter, -atLimit - 5)).toBe(-limitPercent);
      expect(deficitPercent(meter, -1000)).toBe(-limitPercent);
    }
    // The two slopes the ruling names: authority is the harsher one.
    expect(deficitPercent('happiness', -10)).toBe(-20);
    expect(deficitPercent('authority', -10)).toBe(-40);
    expect(deficitPercent('happiness', -38)).toBe(-75);
    expect(deficitPercent('authority', -19)).toBe(-75);
    expect(deficitPercent('authority', -18)).toBe(-72);
  });

  it('puts every growth-stifle boundary on its own steeper rung', () => {
    // Below 0 and −10, and the first rung is `< 0` rather than `≤ 0`: an empire
    // in exact balance is balanced (design ledger, Entry XIV.D.4). The deep rung
    // stops growth outright (the user's ruling of 2026-11-23).
    const rungs = METERS.growthStifle.map((step) => step.percent);
    expect(rungs).toHaveLength(2);
    expect(growthStiflePercent(1)).toBe(0);
    expect(growthStiflePercent(0)).toBe(0);
    expect(growthStiflePercent(-0.5)).toBe(rungs[0]);
    expect(growthStiflePercent(-1)).toBe(rungs[0]);
    expect(growthStiflePercent(-9.9)).toBe(rungs[0]);
    expect(growthStiflePercent(-10)).toBe(rungs[1]);
    expect(growthStiflePercent(-10)).toBe(-100);
    expect(growthStiflePercent(-99)).toBe(rungs[1]);
  });

  it('takes the deepest rung that applies, whatever order the table is in', () => {
    const shuffled = [...METERS.tiers].reverse();
    for (const value of [-12, -7, -1, 0, 6, 14]) {
      expect(stepPercent(shuffled, value, METERS.tierClamp)).toBe(tierPercent(value));
    }
  });
});

describe('happiness supply', () => {
  /** Plants a worked, improved luxury inside the city's own borders. */
  function plant(state: GameState, city: City, col: number, row: number, resource: 'silk' | 'wine'): void {
    const tile = at(state.map, col, row);
    tile.resource = resource;
    tile.improvement = 'plantation';
    // A seam dug by hand is a writer, and a writer announces (the contract on
    // `GameState.revision`; the slate that reads it is `slate.ts`).
    bumpRevision(state);
    expect(state.tileOwner[row * state.map.width + col]).toBe(city.id);
  }

  it('pays for a luxury once however many seams are dug', () => {
    const state = flatState();
    const city = foundCityAt(state, 0, at(state.map, 4, 4));
    const bare = happinessOf(state, 0);

    plant(state, city, 3, 4, 'silk');
    expect(controlledResources(state, 0, 'luxury')).toEqual(['silk']);
    expect(happinessOf(state, 0)).toBe(bare + HAPPY.perUniqueLuxury);

    // A second seam of the *same* luxury is worth nothing more.
    plant(state, city, 5, 4, 'silk');
    expect(controlledResources(state, 0, 'luxury')).toEqual(['silk']);
    expect(happinessOf(state, 0)).toBe(bare + HAPPY.perUniqueLuxury);
    // "Silk · plantation": the line says *how* the empire holds it, because a
    // seam somebody dug and a town founded on top of one are lost in completely
    // different ways. One line either way — the luxury is still unique.
    expect(
      explainHappiness(state, 0).filter((entry) => entry.source.startsWith('Silk')),
    ).toHaveLength(1);

    // A different one is — and wine's *signature* is extra happiness on top of
    // the flat figure, which is a second line rather than a bigger one. Read off
    // the table, because the whole point of the vocabulary is that the number
    // lives in `resources.json` (see `resourceEffects.ts`).
    plant(state, city, 4, 3, 'wine');
    expect(controlledResources(state, 0, 'luxury')).toEqual(['silk', 'wine']);
    expect(happinessOf(state, 0)).toBe(bare + 2 * HAPPY.perUniqueLuxury + wineSignature());
    expect(explainHappiness(state, 0).filter((e) => e.source.startsWith('Wine'))).toHaveLength(2);
    expect(
      explainHappiness(state, 0).filter((e) => e.source === 'Wine · signature'),
    ).toHaveLength(1);
  });

  it('ignores a luxury nobody has improved, and a rival’s', () => {
    const state = flatState();
    const mine = foundCityAt(state, 0, at(state.map, 4, 4));
    const bare = happinessOf(state, 0);

    // Owned, unimproved: worth gold to whoever works it, worth no happiness.
    at(state.map, 3, 4).resource = 'silk';
    bumpRevision(state);
    expect(happinessOf(state, 0)).toBe(bare);

    // Improved, but inside somebody else's borders.
    const theirs = foundCityAt(state, 1, at(state.map, 12, 4));
    const tile = at(state.map, 11, 4);
    tile.resource = 'wine';
    tile.improvement = 'plantation';
    bumpRevision(state);
    expect(state.tileOwner[4 * state.map.width + 11]).toBe(theirs.id);
    expect(happinessOf(state, 0)).toBe(bare);
    expect(happinessOf(state, 1)).toBe(
      HAPPY.palace + HAPPY.perUniqueLuxury + wineSignature() - mine.population * 0 - 1,
    );
  });
});

describe('authority: what a city costs', () => {
  it('gives the capital a free ride and charges every city after it', () => {
    const state = flatState();
    const capital = foundCityAt(state, 0, at(state.map, 4, 4));
    expect(capitalCityOf(state, 0)?.id).toBe(capital.id);
    expect(authorityOf(state, 0)).toBe(WRIT.palaceCapacity - WRIT.capital);

    foundCityAt(state, 0, at(state.map, 10, 4));
    expect(authorityOf(state, 0)).toBe(WRIT.palaceCapacity - WRIT.capital - WRIT.foundedCity);
  });

  it('charges a coastal city the same as any founded city (batch TT1)', () => {
    // The user, 2026-11-10 (`docs/flags.md` (iiiiiii)): the coastal discount was
    // "confusing and not visible to the player", and it left the rules.
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    makeSea(state, 11, 4);
    const port = foundCityAt(state, 0, at(state.map, 10, 4));
    expect(isCoastalCity(state, port)).toBe(true);

    const entries = explainAuthority(state, 0);
    expect(lineFor(entries, port.name)).toBe(-WRIT.foundedCity);
    expect(entries.some((line) => line.source.includes('coastal'))).toBe(false);
    expect(Object.keys(WRIT)).not.toContain('coastalCity');
  });

  it('charges a captured city more than one you grew', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    const taken = foundCityAt(state, 0, at(state.map, 10, 4));
    taken.captured = true;

    expect(lineFor(explainAuthority(state, 0), 'captured')).toBe(-WRIT.capturedCity);
    expect(WRIT.capturedCity).toBeGreaterThan(WRIT.foundedCity);
  });

  it('prices a seized harbour as a seizure: captured outranks coastal', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    makeSea(state, 11, 4);
    const port = foundCityAt(state, 0, at(state.map, 10, 4));
    expect(isCoastalCity(state, port)).toBe(true);
    port.captured = true;

    const entries = explainAuthority(state, 0);
    expect(lineFor(entries, 'captured')).toBe(-WRIT.capturedCity);
    expect(lineFor(entries, 'coastal')).toBeUndefined();
  });

  it('moves the palace to the oldest city the empire actually founded', () => {
    const state = flatState();
    const first = foundCityAt(state, 0, at(state.map, 4, 4));
    const second = foundCityAt(state, 0, at(state.map, 10, 4));

    // The capital falls; the empire seats its writ in the town it still built.
    first.captured = true;
    first.ownerId = 1;
    expect(capitalCityOf(state, 0)?.id).toBe(second.id);

    // Won back, it is still a seized city — and still not the capital.
    first.ownerId = 0;
    expect(capitalCityOf(state, 0)?.id).toBe(second.id);
    expect(lineFor(explainAuthority(state, 0), 'captured')).toBe(-WRIT.capturedCity);
  });

  it('seats a capital in a purely conquered empire rather than none at all', () => {
    const state = flatState();
    const only = foundCityAt(state, 0, at(state.map, 4, 4));
    only.captured = true;
    expect(capitalCityOf(state, 0)?.id).toBe(only.id);
    // It is the capital *and* it was seized; captured is the dearer line and
    // wins, so a conqueror's first prize is never free.
    expect(lineFor(explainAuthority(state, 0), 'captured')).toBe(-WRIT.capturedCity);
  });

  it('grants capacity per age advance, and nothing for the age you start in', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    expect(agesAdvanced(state, 0)).toBe(0);
    expect(meterStanding(explainAuthority(state, 0)).gain).toBe(WRIT.palaceCapacity);

    // A **Heroes** technology is the second age reached, which is one advance —
    // re-read against the four-age tree of 2026-08-30, which put Mathematics
    // into Æra III.
    state.players[0]!.techsResearched.push('siegecraft');
    bumpRevision(state);
    expect(agesAdvanced(state, 0)).toBe(1);
    const entries = explainAuthority(state, 0);
    expect(lineFor(entries, 'Æra II')).toBe(WRIT.perAge);
    expect(meterStanding(entries).gain).toBe(WRIT.palaceCapacity + WRIT.perAge);
  });

  /**
   * Capacity an empire *built*: an Assembly Hall raises it.
   *
   * **The Monument's writ is cut** (batch D, `docs/balance-turn.md` §4g — Entry
   * LIV: the writ becomes a card decision, and the universal culture row is the
   * one building that was selling it to everybody). So the subject here is a row
   * a player chose, which is what the line was always meant to be about.
   *
   * What is under test is the data-drivenness rather than the number. Nothing in
   * `meters.ts` names any building — the line is grown from whichever buildings
   * declare an `authorityCapacity` — so the assertions are written off
   * `buildingDef` and a second such building would need no code at all.
   */
  it('counts the capacity its buildings supply, one line per type', () => {
    const state = flatState();
    const first = foundCityAt(state, 0, at(state.map, 4, 4));
    const second = foundCityAt(state, 0, at(state.map, 10, 4));
    const monument = buildingDef('courthouse');
    const capacity = monument.authorityCapacity!;
    const bare = meterStanding(explainAuthority(state, 0)).gain;

    // A type nobody has built is not a line: an empty row would be a list of
    // everything the player has not done.
    expect(lineFor(explainAuthority(state, 0), monument.name)).toBeUndefined();

    first.buildings.push('courthouse');
    bumpRevision(state);
    expect(lineFor(explainAuthority(state, 0), monument.name)).toBe(capacity);
    expect(meterStanding(explainAuthority(state, 0)).gain).toBe(bare + capacity);

    // Two of them are one line that counts them, not two lines.
    second.buildings.push('courthouse');
    bumpRevision(state);
    const entries = explainAuthority(state, 0);
    const named = entries.filter((entry) => entry.source.includes(monument.name));
    expect(named).toHaveLength(1);
    expect(named[0]!.source).toBe(`Courthouses ×2`);
    expect(named[0]!.value).toBe(2 * capacity);
    expect(meterStanding(entries).gain).toBe(bare + 2 * capacity);

    // And it is the *owner's* writ it raises: the other seat's is untouched.
    expect(lineFor(explainAuthority(state, 1), monument.name)).toBeUndefined();
  });

  /**
   * The claim the paragraph above makes, cashed by a **second** such building.
   *
   * The Stele of Laws was retuned on 2026-09-03 (the user: "+3 culture +1
   * authority capacity") and the whole of that landing was two numbers on a JSON
   * row — no line in `meters.ts`, no case anywhere. This is the test that says
   * so, because "a second such building would need no code at all" is a promise
   * nobody has to keep until somebody checks.
   */
  it('grows the same line for a second building that declares capacity', () => {
    const state = flatState();
    const city = foundCityAt(state, 0, at(state.map, 4, 4));
    // The Imperial Throne, one of batch D's five uniques: five writ for the
    // whole realm, and the whole of that landing was two fields on a JSON row.
    const stele = buildingDef('imperialThrone');
    const capacity = stele.authorityCapacity!;
    expect(capacity, 'the row declares one').toBeGreaterThan(0);
    const bare = meterStanding(explainAuthority(state, 0)).gain;

    city.buildings.push('imperialThrone');
    bumpRevision(state);
    expect(lineFor(explainAuthority(state, 0), stele.name)).toBe(capacity);
    expect(meterStanding(explainAuthority(state, 0)).gain).toBe(bare + capacity);

    // Two kinds of building are two lines, each counting its own type — which is
    // what makes "Courthouses ×3" a reading of the halls rather than of the
    // whole shelf.
    city.buildings.push('courthouse');
    bumpRevision(state);
    const entries = explainAuthority(state, 0);
    expect(lineFor(entries, stele.name)).toBe(capacity);
    expect(lineFor(entries, buildingDef('courthouse').name)).toBe(
      buildingDef('courthouse').authorityCapacity!,
    );
  });

  it('prices a city that does not exist yet, on the coast or inland alike', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    const before = authorityOf(state, 0);

    const inland = at(state.map, 10, 4);
    expect(authorityOf(state, 0, { site: inland })).toBe(before - WRIT.foundedCity);

    makeSea(state, 11, 8);
    const shore = at(state.map, 10, 8);
    expect(authorityOf(state, 0, { site: shore })).toBe(before - WRIT.foundedCity);

    // And the projection is exactly what founding there actually costs.
    foundCityAt(state, 0, shore);
    expect(authorityOf(state, 0)).toBe(before - WRIT.foundedCity);
  });

  it('gives a player’s very first city the capital’s free ride in the projection', () => {
    const state = flatState();
    // `toBeCloseTo`, because a capital that costs nothing folds to a signed
    // zero and `-0 === 0` is not what `toBe` asks.
    expect(authorityOf(state, 0, { site: at(state.map, 4, 4) })).toBeCloseTo(-WRIT.capital, 10);
  });
});

describe('what the meters do to the economy', () => {
  /**
   * An empire of `cities` cities whose happiness has been pushed to `happiness`
   * by hand, through the one input that is honestly free to move: population.
   */
  function empire(cityCount: number): GameState {
    const state = flatState(36, 12);
    for (let index = 0; index < cityCount; index++) {
      foundCityAt(state, 0, at(state.map, 4 + index * 4, 4));
    }
    return state;
  }

  it('multiplies science and culture when the people are content', () => {
    const state = empire(1);
    const city = state.cities[0]!;
    // Small enough that the palace alone clears the first bonus rung, asked of
    // the rules rather than assumed: the palace is a playtest lever (9 → 6 on
    // 2026-09-03) and a hard-coded population would have quietly stopped
    // testing the bonus the day it moved.
    city.population = Math.max(1, HAPPY.palace - METERS.tiers[0]!.whenAtOrAbove!);
    const happiness = happinessOf(state, 0);
    expect(tierPercent(happiness)).toBeGreaterThan(0);

    const effects = meterEffects(state, 0);
    const bonus = effects.find((effect) => effect.meter === 'happiness' && !effect.growth)!;
    expect(bonus.yields).toEqual(['science', 'culture']);
    // Contentment buys thought, never iron — asked of the happiness lines
    // alone since 2026-09-08 (ruling ddd — the writ). The palace supplies six
    // authority where it supplied four, so this one-town empire also clears the
    // *authority* meter's first bonus rung, and that rung is what now puts a
    // tenth on production. Narrowed rather than deleted, and the writ's own
    // line is asserted below so the move is stated instead of hidden.
    const fromHappiness = effects.filter((effect) => effect.meter === 'happiness');
    expect(yieldFactor(fromHappiness, 'production')).toBe(1);
    expect(yieldFactor(effects, 'production')).toBe(
      1 + tierPercent(authorityOf(state, 0)) / 100,
    );
    expect(yieldFactor(effects, 'science')).toBe(1 + bonus.percent / 100);
  });

  it('slows growth and lowers yields by the slope while the deficit is shallow', () => {
    // The user's ruling of 2026-11-25 (`docs/flags.md`, "Deficits of happiness
    // and authority: one slope each"): every point below zero costs a share of
    // gold, science, culture and faith, so a shallow deficit is no longer a
    // growth problem alone.
    const state = empire(1);
    const city = state.cities[0]!;
    city.population = HAPPY.palace + 4;
    const happiness = happinessOf(state, 0);
    expect(happiness).toBe(-4);

    const effects = meterEffects(state, 0);
    // The palace's six authority leaves a one-town empire on the authority
    // bonus rung, which pays hammers. The claim is what the happiness deficit
    // does, so it is asked of the happiness lines.
    const unhappy = effects.filter((effect) => effect.meter === 'happiness');
    expect(effects.filter((effect) => effect.meter !== 'happiness').map((effect) => effect.yields))
      .toEqual([['production']]);
    expect(unhappy.filter((effect) => effect.growth)).toHaveLength(1);
    const loss = unhappy.find((effect) => !effect.growth)!;
    expect(loss.percent).toBe(-4 * METERS.deficit.happiness.percentPerPoint);
    expect(loss.yields).toEqual([...DEFICIT_YIELDS.happiness]);
    expect(yieldFactor(unhappy, 'production')).toBe(1);
    expect(yieldFactor(unhappy, 'science')).toBeCloseTo(0.92, 10);
    expect(yieldFactor(unhappy, 'gold')).toBeCloseTo(0.92, 10);
    expect(growthFactor(effects)).toBe(1 + METERS.growthStifle[0]!.percent / 100);
    expect(growthFactor(effects)).toBeCloseTo(0.25, 10);

    // One point below zero already costs the rate.
    city.population = HAPPY.palace + 1;
    bumpRevision(state);
    const first = meterEffects(state, 0).find((effect) => effect.meter === 'happiness' && !effect.growth)!;
    expect(first.percent).toBe(-METERS.deficit.happiness.percentPerPoint);

    // And at exactly zero there is no line at all.
    city.population = HAPPY.palace;
    bumpRevision(state);
    expect(meterEffects(state, 0).filter((effect) => effect.meter === 'happiness')).toEqual([]);
  });

  it('stops growth at −10 or below, and the slope keeps going there', () => {
    // The growth half of the 2026-11-23 ruling stands ("Below 10, no growth").
    // The yield half is the slope since 2026-11-25, and at −10 it happens to
    // take what the old step took: ten points at 2% each.
    const state = empire(1);
    const city = state.cities[0]!;
    city.population = HAPPY.palace + 10;
    expect(happinessOf(state, 0)).toBe(-10);

    const effects = meterEffects(state, 0);
    const unhappy = effects.filter((effect) => effect.meter === 'happiness');
    const loss = unhappy.find((effect) => !effect.growth)!;
    expect(loss.percent).toBe(-20);
    expect(loss.yields).toEqual(['gold', 'science', 'culture', 'faith']);
    expect(yieldFactor(unhappy, 'production')).toBe(1);
    expect(yieldFactor(unhappy, 'gold')).toBeCloseTo(0.8, 10);
    expect(yieldFactor(unhappy, 'science')).toBeCloseTo(0.8, 10);
    expect(yieldFactor(unhappy, 'culture')).toBeCloseTo(0.8, 10);
    expect(yieldFactor(unhappy, 'faith')).toBeCloseTo(0.8, 10);
    expect(growthFactor(effects)).toBe(0);

    // Each lowered yield is a labelled line at the empire stage of the town's
    // percent list, and production and food have no happiness line.
    const lines = cityYieldPercents(state, city).filter((line) => line.meter === 'happiness');
    expect(lines.map((line) => line.yield)).toEqual(['gold', 'science', 'culture', 'faith']);
    for (const line of lines) {
      expect(line).toMatchObject({ source: 'Happiness', percent: -20, stage: 'empire' });
    }

    // One point shallower: growth is slowed rather than stopped, and the
    // yields are one point's share less low.
    city.population = HAPPY.palace + 9;
    bumpRevision(state);
    const shallow = meterEffects(state, 0).filter((effect) => effect.meter === 'happiness');
    expect(shallow.find((effect) => !effect.growth)!.percent).toBe(-18);
    expect(growthFactor(shallow)).toBeCloseTo(0.25, 10);

    // Deep enough and the loss stops at the limit.
    city.population = HAPPY.palace + 60;
    bumpRevision(state);
    const deep = meterEffects(state, 0).find((effect) => effect.meter === 'happiness' && !effect.growth)!;
    expect(deep.percent).toBe(-METERS.deficit.happiness.limitPercent);
    expect(yieldFactor([deep], 'science')).toBeCloseTo(0.25, 10);
  });

  it('takes the stifle out of the surplus and never out of the harvest', () => {
    const state = empire(1);
    const city = state.cities[0]!;
    city.population = HAPPY.palace + 1;
    // The town drinks, so the growth channel is the **stifle and nothing else**:
    // since the dry-settle ruling (2026-09-03) a town off fresh water carries a
    // second line on the same fold (`explainGrowthPercent`), and the subject
    // here is what the meter does to a surplus.
    cityTile(state.map, city).freshwater = true;
    growTerritory(state, city);
    collectYields(state);
    city.foodBasket = 0;

    const yields = foldCity(state, city);
    const raw = yields.food - city.population * RULES.cities.foodPerCitizen;
    expect(raw).toBeGreaterThan(0);

    const factor = growthFactor(meterEffects(state, 0));
    expect(factor).toBeLessThan(1);
    // Exact, with no floor (batch X): the old `Math.floor` here was a no-op
    // while the first rung was a half, and stopped being one at −75%.
    expect(growthSurplus(state, city)).toBeCloseTo(raw * factor, 9);

    // The harvest itself is untouched: a stifled city keeps feeding itself, and
    // what the phase banks is exactly what the evaluator promised.
    const before = city.foodBasket;
    const promised = growthSurplus(state, city);
    collectYields(state);
    expect(foldCity(state, city).food).toBe(yields.food);
    expect(city.foodBasket - before).toBe(promised);
  });

  it('multiplies the growth of a dry town by the stifle as its own step', () => {
    // The user's ruling of 2026-11-23 ("Follow-ups to the eight simpler rules",
    // `docs/flags.md`): the stifle multiplies "(0.7 * 0.75)" rather than adding
    // to the dry-town line. So a dry town in a shallow deficit banks
    // 0.7 × 0.25 of its surplus, where the sum would have left it nothing.
    const state = empire(1);
    const city = state.cities[0]!;
    city.population = HAPPY.palace + 1;
    cityTile(state.map, city).freshwater = false;
    growTerritory(state, city);
    collectYields(state);
    expect(happinessOf(state, 0)).toBeLessThan(0);
    expect(happinessOf(state, 0)).toBeGreaterThan(METERS.growthStifle[1]!.whenAtOrBelow!);

    const lines = explainGrowthPercent(state, city);
    expect(lines).toEqual([
      { source: 'No fresh water', percent: RULES.cities.drySettlePercent },
      { source: 'Happiness', percent: METERS.growthStifle[0]!.percent, ownStep: true },
    ]);
    // The first step holds the dry line alone; the stifle is the second.
    expect(foldGrowthPercent(lines)).toBe(RULES.cities.drySettlePercent);
    const factor =
      (1 + RULES.cities.drySettlePercent / 100) * (1 + METERS.growthStifle[0]!.percent / 100);
    expect(factor).toBeCloseTo(0.7 * 0.25, 10);
    expect(foldGrowthFactor(lines)).toBeCloseTo(factor, 10);

    const raw = foldCity(state, city).food - city.population * RULES.cities.foodPerCitizen;
    expect(raw).toBeGreaterThan(0);
    expect(growthSurplus(state, city)).toBeCloseTo(raw * factor, 9);
  });

  it('never turns a deficit into a deeper one: a stifle cannot starve', () => {
    const state = empire(1);
    const city = state.cities[0]!;
    city.population = HAPPY.palace + 6;
    // Starve it by hand: nothing to work but the centre.
    city.workedTiles = [];
    const raw = foldCity(state, city).food - city.population * RULES.cities.foodPerCitizen;
    expect(raw).toBeLessThan(0);
    expect(growthSurplus(state, city)).toBe(raw);
  });

  it('multiplies production when the writ runs, and everything when it does not', () => {
    const state = empire(1);
    state.players[0]!.techsResearched.push('mathematics', 'currency');
    bumpRevision(state);
    expect(tierPercent(authorityOf(state, 0))).toBeGreaterThan(0);
    const good = meterEffects(state, 0).find((effect) => effect.meter === 'authority')!;
    expect(good.yields).toEqual(['production']);

    // Seven towns: well below zero, so the slope takes its share of every
    // point (the ruling of 2026-11-25).
    const wide = empire(7);
    const authority = authorityOf(wide, 0);
    expect(authority).toBeLessThanOrEqual(-10);
    const bad = meterEffects(wide, 0).find((effect) => effect.meter === 'authority' && effect.yields.length > 0)!;
    expect(bad.percent).toBe(
      -Math.min(METERS.deficit.authority.limitPercent, -authority * METERS.deficit.authority.percentPerPoint),
    );
    // Over-extension is the one thing in this game that taxes the whole economy.
    expect(bad.yields).toEqual(['production', 'science', 'culture']);
    expect(bad.borders).toBe(false);
  });

  it('lowers production, science and culture at the first point of authority below zero', () => {
    // The capital is free and each founded town costs three, so the palace's
    // six cover two of them. A third founded town puts the meter three points
    // under, which the old step at −10 left alone.
    const state = empire(4);
    const authority = authorityOf(state, 0);
    expect(authority).toBe(WRIT.palaceCapacity - 3 * WRIT.foundedCity);
    expect(authority).toBeLessThan(0);
    const percent = authority * METERS.deficit.authority.percentPerPoint;
    const effects = meterEffects(state, 0).filter((effect) => effect.meter === 'authority');
    const loss = effects.find((effect) => effect.yields.length > 0)!;
    expect(loss.percent).toBe(percent);
    expect(loss.yields).toEqual([...DEFICIT_YIELDS.authority]);
    // The freeze is still its own line.
    expect(effects.some((effect) => effect.borders && effect.percent === -100)).toBe(true);
    // Rule 5: one "Authority" line on each lowered yield, at the empire stage,
    // and none on gold, faith or food.
    const lines = cityYieldPercents(state, state.cities[0]!).filter((line) => line.meter === 'authority');
    expect(lines.map((line) => line.yield)).toEqual(['production', 'science', 'culture']);
    for (const line of lines) {
      expect(line).toMatchObject({ source: 'Authority', percent, stage: 'empire' });
    }
  });

  it('sums the two meters per yield and applies the sum once', () => {
    // A hand-built pair, because the point is the arithmetic and not the board:
    // +10% and −10% on the same yield have to read as nothing at all.
    const effects: MeterEffect[] = [
      {
        meter: 'happiness',
        value: 6,
        percent: 10,
        yields: ['science', 'culture'],
        growth: false,
        borders: false,
      },
      {
        meter: 'authority',
        value: -6,
        percent: -10,
        yields: ['production', 'science', 'culture'],
        growth: false,
        borders: false,
      },
    ];
    expect(yieldFactor(effects, 'science')).toBeCloseTo(1, 10);
    expect(yieldFactor(effects, 'culture')).toBeCloseTo(1, 10);
    expect(yieldFactor(effects, 'production')).toBeCloseTo(0.9, 10);
    // The growth stifle is not a yield modifier and never leaks into one.
    expect(growthFactor(effects)).toBe(1);
  });

  it('folds the modifiers into the one evaluator every surface reads', () => {
    // Seven towns, deep enough for the writ's malus at −10.
    const state = empire(7);
    const city = state.cities[0]!;
    const effects = meterEffects(state, 0);
    const factor = yieldFactor(effects, 'production');
    expect(factor).toBeLessThan(1);

    // `foldCity` is the number the panel prints, the pipeline banks and
    // `turnsToBuild` divides by — one multiplication, and since batch X no
    // rounding at all: the meter's own factor applied to the flats, exactly.
    const rate = foldCity(state, city).production;
    const unmodified = state.cities.length;
    expect(unmodified).toBeGreaterThan(0);
    expect(rate).toBe(explainCity(state, city).flats.production * factor);
    expect(rate).toBeGreaterThan(0);

    // Softening the meter softens the rate, through the same function.
    state.players[0]!.techsResearched.push('mathematics', 'currency', 'engineering');
    bumpRevision(state);
    expect(foldCity(state, city).production).toBeGreaterThanOrEqual(rate);
  });
});

describe('a captured city, end to end', () => {
  /**
   * A real war: player 1 plants a city beside player 0's start and player 0
   * storms it, entirely through logged commands. Nothing is hand-edited, so the
   * log is a script that reproduces every byte of the result.
   */
  function conquest(): { game: Game; cityId: number } {
    const game = createGame({
      seed: 4242,
      sizeName: 'duel',
      players: [
        { name: 'A', color: '#a00', isHuman: true },
        { name: 'B', color: '#00a', isHuman: true },
      ],
    });
    const home = game.state.units.find((unit) => unit.ownerId === 0)!;

    // Somewhere legal for a rival city with room for an army around it, found by
    // walking the board rather than assumed: the generator owns where the start
    // is, and a peninsula tip with one land neighbour cannot be besieged.
    const landlocked = (tile: Tile): boolean => !WATER.includes(tile.terrain);
    let site: Tile | null = null;
    for (let dc = -6; dc <= 6 && !site; dc++) {
      for (let dr = -5; dr <= 5 && !site; dr++) {
        const tile = getTileAt(game.state.map, home.col + dc, home.row + dr);
        if (!tile || !landlocked(tile)) continue;
        if (Math.abs(dc) + Math.abs(dr) < 3) continue;
        if (game.state.units.some((u) => u.col === tile.col && u.row === tile.row)) continue;
        const open = neighborTiles(game.state.map, tileHex(tile)).filter(
          (near) => landlocked(near) && !game.state.units.some((u) => u.col === near.col && u.row === near.row),
        );
        if (open.length < 4) continue;
        site = tile;
      }
    }
    expect(site).not.toBeNull();

    expect(
      dispatch(game, {
        type: 'spawnUnit',
        playerId: 1,
        ownerId: 1,
        unitType: 'settler',
        at: { col: site!.col, row: site!.row },
      }).ok,
    ).toBe(true);
    const settler = game.state.units.find(
      (unit) => unit.ownerId === 1 && unit.col === site!.col && unit.row === site!.row,
    )!;
    expect(dispatch(game, { type: 'foundCity', playerId: 1, settlerUnitId: settler.id }).ok).toBe(
      true,
    );
    const city = game.state.cities.find((entry) => entry.col === site!.col)!;
    expect(city.captured).toBe(false);
    // The war is declared by a **logged command**, so the conquest replays from
    // `{config, log}` exactly as it always did (schema 56: a blow between two
    // empires at peace is refused).
    expect(dispatch(game, { type: 'declareWar', playerId: 0, targetId: 1 }).ok).toBe(true);

    // An army, one swordsman per hex that actually touches the city — melee
    // needs adjacency, and stacking allows one soldier per tile.
    const besiegers: number[] = [];
    for (const tile of neighborTiles(game.state.map, tileHex(site!))) {
      if (WATER.includes(tile.terrain)) continue;
      if (game.state.units.some((u) => u.col === tile.col && u.row === tile.row)) continue;
      const spawned = dispatch(game, {
        type: 'spawnUnit',
        playerId: 0,
        ownerId: 0,
        unitType: 'swordsman',
        at: { col: tile.col, row: tile.row },
      });
      if (!spawned.ok) continue;
      besiegers.push(
        game.state.units.find((u) => u.ownerId === 0 && u.col === tile.col && u.row === tile.row)!
          .id,
      );
    }
    expect(besiegers.length).toBeGreaterThan(1);

    for (let turn = 0; turn < 20 && city.ownerId !== 0; turn++) {
      for (const id of besiegers) {
        if (city.ownerId === 0) break;
        dispatch(game, {
          type: 'attack',
          playerId: 0,
          unitId: id,
          target: { col: city.col, row: city.row },
        });
      }
      for (const player of game.state.players) {
        dispatch(game, { type: 'endTurn', playerId: player.id });
      }
    }
    expect(city.ownerId).toBe(0);
    return { game, cityId: city.id };
  }

  it('raises the flag the meter prices, and prices the puppet it starts as', () => {
    const { game, cityId } = conquest();
    const city = game.state.cities.find((entry) => entry.id === cityId)!;
    expect(city.captured).toBe(true);
    // A town taken by force is a **puppet** until it is annexed (schema 56), so
    // the line it adds is the puppet's — the captured price, relieved by
    // `rules.war.puppetAuthorityRelief`.
    expect(city.puppet).toBe(true);
    expect(lineFor(explainAuthority(game.state, 0), 'puppet')).toBe(
      -(WRIT.capturedCity - RULES.war.puppetAuthorityRelief),
    );
    expect(lineFor(explainAuthority(game.state, 0), 'captured')).toBeUndefined();
  });

  it('prices the same town as a conquest once its captor annexes it', () => {
    const { game, cityId } = conquest();
    expect(dispatch(game, { type: 'annexCity', playerId: 0, cityId }).ok).toBe(true);
    const city = game.state.cities.find((entry) => entry.id === cityId)!;
    expect(city.puppet).toBeUndefined();
    expect(lineFor(explainAuthority(game.state, 0), 'captured')).toBe(-WRIT.capturedCity);
    expect(lineFor(explainAuthority(game.state, 0), 'puppet')).toBeUndefined();
  });

  it('relieves a puppet\u2019s citizens and says so on its own line', () => {
    const { game, cityId } = conquest();
    const city = game.state.cities.find((entry) => entry.id === cityId)!;
    const entries = explainHappiness(game.state, 0);
    const relief = lineFor(entries, `${city.name} \u00b7 puppet`);
    expect(relief).toBeDefined();
    // The line is a **gain** — the discount said out loud — and it is exactly
    // the share of what the town's own citizens are being charged.
    const charged = lineFor(entries, `${city.name} \u00b7 ${city.population} citizens`);
    expect(charged).toBeDefined();
    expect(relief!).toBeCloseTo(-charged! * (1 - RULES.war.puppetHappinessPercent / 100), 6);
  });

  it('leaves the conqueror’s settler ladder exactly where it was', () => {
    const { game } = conquest();
    // Taking a city is not building a settler (design ledger, Entry XIV.D.2).
    // Presence is the state, so an empire that has founded nothing carries no
    // `settler` key at all.
    expect(game.state.players[0]!.unitsBuilt.settler).toBeUndefined();
  });

  it('replays a conquest to a byte-identical state, captured flag and all', () => {
    const { game } = conquest();
    expect(game.state.cities.some((city) => city.captured)).toBe(true);
    expect(snapshotState(replay(game.config, game.log))).toBe(snapshotState(game.state));
  });

  it('round-trips a save with a captured city in it', () => {
    const { game } = conquest();
    const reloaded = loadGame(saveGame(game));
    expect(snapshotState(reloaded.state)).toBe(snapshotState(game.state));
    expect(reloaded.state.cities.some((city) => city.captured)).toBe(true);
    // The flag is carried by the state dump, not merely by the log's replay.
    expect(snapshotState(game.state)).toContain('"captured":true');
  });
});

describe('the meters never gate anything', () => {
  it('leaves a rejected command\'s state byte-identical, meters and all', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    const city = state.cities[0]!;
    city.population = HAPPY.palace + 8;
    expect(happinessOf(state, 0)).toBeLessThan(0);
    expect(authorityOf(state, 0)).toBeDefined();

    const before = JSON.stringify(state);
    const unit = createUnit(state, 0, 'settler', 4, 6);
    const after = JSON.stringify(state);
    // A settler exists now; the refusal below must change nothing further.
    expect(after).not.toBe(before);

    // Founding on top of an existing city is refused, deficit or no deficit.
    const result = applyCommand(state, {
      type: 'foundCity',
      playerId: 0,
      settlerUnitId: unit.id,
    });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(state)).toBe(after);
  });
});

/**
 * The founding preview (user ruling, 2026-08-29: "better indicators for the
 * authority/happiness cost of a new city ... mousing over a tile will show the
 * happiness/authority cost of placing a city there").
 *
 * The claim under test is never the tuning — it is that the preview and the
 * meters are **one reading**. So every case here asserts the preview's fold
 * against what `explainAuthority`'s own prospect says, or against the rules
 * table, and the card cases are there because a card is exactly what a second
 * implementation would get wrong: a hand-rolled "+2, and 1 if coastal" in the
 * interface would quote the printed price to an empire that had legislated a
 * different one.
 */
describe('what founding a city here would cost', () => {
  /** A tile beside open sea, so the site reads as a harbour. */
  function coastalSite(state: GameState): Tile {
    makeSea(state, 11, 4);
    return at(state.map, 10, 4);
  }

  it('prices a plain inland site at the founded price and one citizen', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));

    const lines = explainFoundingCost(state, 0, at(state.map, 10, 4));
    expect(foldMeter(foundingCostLines(lines, 'authority'))).toBe(-WRIT.foundedCity);
    // A town is founded at one citizen, and one citizen is the whole of what a
    // town asks for — so the happiness half is a single line.
    expect(foldMeter(foundingCostLines(lines, 'happiness'))).toBe(-HAPPY.demandPerPop);
    expect(foundingCostLines(lines, 'happiness')).toHaveLength(1);
    expect(lines.every((line) => line.part === 'cost')).toBe(true);
  });

  it('reads a harbour at the founded price, with no discount and no surcharge', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    const site = coastalSite(state);

    const authority = foldMeter(foundingCostLines(explainFoundingCost(state, 0, site), 'authority'));
    expect(authority).toBe(-WRIT.foundedCity);
  });

  it('gives the very first city the capital\'s free ride', () => {
    const state = flatState();
    expect(capitalCityOf(state, 0)).toBeUndefined();

    const lines = explainFoundingCost(state, 0, at(state.map, 4, 4));
    expect(foldMeter(foundingCostLines(lines, 'authority'))).toBeCloseTo(-WRIT.capital, 10);
    // Still a line, and still says why — a price of nothing is worth saying.
    expect(foundingCostLines(lines, 'authority')[0]!.source).toContain('capital');
    // The palace the first city hands over is deliberately *not* in the list: it
    // is a fact about founding at all, identical on every hex, and this list is
    // read by comparing hexes.
    expect(lines.some((line) => line.source.includes('Palace'))).toBe(false);
  });

  it('prices the coast as the inland, and the preview says so', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    const inland = foldMeter(
      foundingCostLines(explainFoundingCost(state, 0, at(state.map, 8, 7)), 'authority'),
    );
    const site = coastalSite(state);
    const coast = foldMeter(
      foundingCostLines(explainFoundingCost(state, 0, site), 'authority'),
    );
    // A coastal town cost less to govern until batch TT1, by the base rules
    // (`rules.authority.coastalCity`). The user ruled the discount confusing and
    // invisible (`docs/flags.md` (iiiiiii)), and it left the rules with the
    // `coastalCityCost` card rule that could move it. The pin on a *card* moving a
    // founding price is Rule input 2', below.
    expect(coast).toBe(inland);

    // The happiness half is the citizen, and nothing else.
    // `cityHappinessDemand` — a flat surcharge on governing one more town, and
    // the only card rule that ever put a third line here — was withdrawn in
    // batch B2 (the user, 2026-09-08: *"Don't keep the useless rule"*); the
    // Rule input 1 is the settlers' card now and says nothing about
    // contentment, so the preview it moves is the authority half above.
    playerById(state, 0)!.statecraft.doctrines.push('theApoikia');
    bumpRevision(state);
    const happiness = foundingCostLines(explainFoundingCost(state, 0, site), 'happiness');
    expect(happiness).toHaveLength(1);
    expect(happiness.every((line) => !line.source.includes('cost of governing'))).toBe(true);
  });

  it('prices a hill town by Rule input 2, in the meter and in the preview alike', () => {
    // `hillCityCost`, the Orders pass of 2026-08-29, and the reason `cityCosts`
    // is hoisted out of the meter at all: a preview that priced the ground with
    // a second copy of the reading is a preview that can disagree with the meter
    // it previews.
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    const site = at(state.map, 10, 4);
    site.hills = true;
    const before = foldMeter(foundingCostLines(explainFoundingCost(state, 0, site), 'authority'));

    const sc = playerById(state, 0)!.statecraft;
    sc.orders.push('commerceOpenMarket');
    sc.slots.push({ card: 'commerceOpenMarket', sealedUntil: 0 });
    bumpRevision(state);
    const after = foundingCostLines(explainFoundingCost(state, 0, site), 'authority');
    // A cost is signed negative, so a point cheaper is a point *higher*.
    expect(foldMeter(after)).toBe(before + 1);
    expect(after[0]!.source).toContain('on hills');

    // And the meter's own sweep reads the same rule for a town already standing.
    const town = foundCityAt(state, 0, site)!;
    const line = explainAuthority(state, 0).find((l) => l.source.startsWith(town.name))!;
    expect(line.source).toContain('on hills');
    expect(line.value).toBe(-(WRIT.foundedCity - 1));
  });

  it('is the same line the meter itself would append', () => {
    const state = flatState();
    foundCityAt(state, 0, at(state.map, 4, 4));
    for (const site of [at(state.map, 10, 4), coastalSite(state)]) {
      const preview = foldMeter(foundingCostLines(explainFoundingCost(state, 0, site), 'authority'));
      // `explainAuthority`'s prospect is the settler sheet's projection. One
      // implementation, asked from two ends: the difference the projection makes
      // *is* the preview's authority half.
      expect(authorityOf(state, 0, { site }) - authorityOf(state, 0)).toBe(preview);
    }
  });
});

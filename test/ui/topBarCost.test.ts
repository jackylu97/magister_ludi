import { useFixtures } from '../sim/topBarCostFixtures';
useFixtures();
/**
 * What the HUD strip and its neighbours cost to draw (user, 2026-08-29: "a
 * performance pass over the existing menus … any low hanging fruit or repeat
 * offenses of this issue").
 *
 * The issue is Entry XLVII's, and the shape it had on the star chart and the
 * city panel it had here too: **an empire-wide fold asked once per row**. The
 * top bar redraws on every accepted command, and every redraw summed
 * `readEmpire`, which asked `foldCity` per town, which took `empirePercents` —
 * the two meter ledgers folded over every city and every unit the seat holds —
 * afresh for each of them. A dozen towns was two dozen sweeps of the empire to
 * print six numbers, and it got worse with every city founded, which is exactly
 * the complaint the star chart's pass answered.
 *
 * Three hoists, and this file is the register of them:
 *
 *   1. **`readEmpire` takes the empire's percentages once** and hands them to
 *      every town through `explainCity`, the parameter the simulation already
 *      offers.
 *   2. **`foldEmpireRates`** (`cities.ts`, behind `explainEmpireCardYields`) does the
 *      same for its own sweep — which is the phase that *banks* the turn as well
 *      as the headline that quotes it. Since batch H18 that sweep is also
 *      *skipped* for an empire holding no `rateConversion` card: the reading is
 *      handed in as the taking of it, and only that one arm reads it.
 *   3. **`tradeLedger` asks `explainEmpireGold` once**, where it used to ask
 *      twice: once for the lines and again through `empireGold`, which is
 *      nothing but the fold of them.
 *
 * Every hoist carries the same obligation and it is asserted rather than
 * assumed: the figure handed in is the figure the default would have fetched
 * (hard rule 5 does not bend for a parameter).
 */

import { describe, expect, it, vi } from 'vitest';

import * as cities from '../../src/sim/cities';
import * as town from '../../src/sim/yields/town';
import * as meters from '../../src/sim/meters';
import * as empireGold from '../../src/sim/empireGold';
import { createMap, getTileAt } from '../../src/sim/map';
import { type GameState, bumpRevision } from '../../src/sim/state';
import { resetVisibility } from '../../src/sim/visibility';
import { readEmpire, readEmpireRates } from '../../src/sim/readings';
import { setSlateShadow, slateShadow } from '../../src/sim/slate';
import { tradeLedger } from '../../src/ui/tradeScreen';
import { empireGlance } from '../../src/ui/empireDrawer';
import { bankFigures, routeFigures } from '../../src/ui/topBar';
import { newGame } from '../sim/newGameHelpers';

const UI_SOURCE = import.meta.glob(
  [
    '../../src/ui/topBar.ts',
    '../../src/ui/tradeScreen.ts',
    '../../src/main.ts',
    '../../src/sim/readings.ts',
  ],
  { eager: true, query: '?raw', import: 'default' },
) as Record<string, string>;

function source(name: string): string {
  const entry = Object.entries(UI_SOURCE).find(([path]) => path.endsWith(name));
  if (!entry || typeof entry[1] !== 'string' || entry[1].length === 0) {
    throw new Error(`${name} came back empty`);
  }
  return entry[1];
}

/** The body of one declaration, brace-matched. `techTreeCost.test.ts`'s reader. */
function declaration(name: string, inFile: string): string {
  const text = source(inFile);
  const at = text.indexOf(name);
  expect(at, `no "${name}" in ${inFile}`).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let index = text.indexOf('{', at); index < text.length; index += 1) {
    if (text[index] === '{') depth += 1;
    else if (text[index] === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(at, index + 1);
    }
  }
  throw new Error(`"${name}" is never closed`);
}

/**
 * An empire of `count` towns on blank ground — enough of them that the counting
 * below is about a sweep rather than about one city. `techTreeCost.test.ts`'s
 * fixture, copied because the two passes are measuring the same shape.
 */
function empire(count: number): GameState {
  const width = 30;
  const height = 20;
  const state = newGame({
    seed: 3,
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
  let placed = 0;
  for (let row = 2; row < height - 2 && placed < count; row += 5) {
    for (let col = 2; col < width - 2 && placed < count; col += 5) {
      const tile = getTileAt(state.map, col, row);
      if (!tile) continue;
      cities.foundCityAt(state, 0, tile).population = 6;
      placed += 1;
    }
  }
  expect(state.cities.length).toBe(count);
  return state;
}

/**
 * Counts one sim fold across a run.
 *
 * Restored in a `finally` for `techTreeCost.test.ts`'s reason: this project runs
 * its workers un-isolated (`vite.config.ts`), and a spy left standing would
 * follow the module graph into the next file.
 */
function counting<T>(
  module: object,
  name: never | string,
  run: () => T,
): { result: T; count: number } {
  const spy = vi.spyOn(module as never, name as never);
  // **The shadow check is switched off for the count** (batch M3,
  // `src/sim/slate.ts`): under `setSlateShadow` every *hit* recomputes as well,
  // so a sweep count taken with it on measures the check rather than the hoist.
  // Restored to whatever it was, because the whole suite is run with it on when
  // the reducer changes.
  const shadow = slateShadow();
  setSlateShadow(false);
  try {
    const result = run();
    return { result, count: spy.mock.calls.length };
  } finally {
    setSlateShadow(shadow);
    spy.mockRestore();
  }
}

describe('the empire’s percentages are taken once a render', () => {
  it.each(['rates first', 'headline first'])('shares each completed city total in either order: %s', (order) => {
    const state = empire(12);
    const folded = counting(town, 'foldCity', () => {
      if (order === 'rates first') readEmpireRates(state, 0);
      const headline = readEmpire(state, 0);
      const rates = readEmpireRates(state, 0);
      return { headline, rates };
    });
    expect(folded.count).toBe(12);
    expect(folded.result.rates.foodPerTurn).toBe(folded.result.headline.totals.food);
    for (const { city, total } of folded.result.headline.towns) {
      expect(total).toEqual(town.foldCity(state, city, [], city.queue[0]));
    }
  });

  it('sweeps the meters once for a twelve-town empire, not two dozen times', () => {
    // **One**, and it is `readEmpire`' own hoist. Before that hoist it was one
    // sweep per town — twenty-four — and the strip is redrawn on every accepted
    // command.
    //
    // It was two until batch H18, the second being `foldEmpireRates`' behind
    // `explainEmpireCardYields`. That reading prices every town in the realm and
    // only a `rateConversion` card reads it, so it is now handed in as the
    // *taking* of it and an empire holding no such card never takes it at all —
    // see the test below, which is the same claim from the other side.
    const state = empire(12);
    const swept = counting(meters, 'meterEffects', () => readEmpire(state, 0).totals);
    expect(swept.count).toBe(1);
    expect(swept.count).toBeLessThan(state.cities.length);
  });

  it('takes no sweep of its own for the rate reading of an empire that reads a rate', () => {
    // Rule input 1 converts a turn of faith into gold, so the books have to be
    // opened — and then exactly once, hoisted inside `foldEmpireRates` as before.
    // The figure is unchanged either way: `explainCardEmpireYields` resolves the thunk
    // on the first conversion it meets and once only
    // (`test/sim/statecraft.test.ts` pins that half).
    // Since bot batch BP15 the books are `readEmpireRates`, folded off the town
    // lists and the meters `readEmpire` has just read, so the rate reading takes
    // no sweep of its own: one in all, as for an empire with no such card.
    const state = empire(12);
    state.players[0]!.statecraft.doctrines.push('theApoikia');
    bumpRevision(state);
    const swept = counting(meters, 'meterEffects', () => readEmpire(state, 0).totals);
    expect(swept.count).toBe(1);
    expect(swept.count).toBeLessThan(state.cities.length);
  });

  it('is the same headline the unhoisted fold gives, in every voice', () => {
    // Hard rule 5 across the parameter. `empirePercents` is a pure function of
    // `(state, playerId)`, so the hoisted quote is the very quote each town's
    // default would have built — asserted city by city rather than trusted.
    const state = empire(6);
    const percents = town.empirePercents(state, 0);
    for (const city of state.cities) {
      if (city.ownerId !== 0) continue;
      const hoisted = town.foldCity(
        state,
        city,
        [],
        city.queue[0],
        town.explainCity(state, city, [], percents),
      );
      expect(hoisted).toEqual(town.foldCity(state, city, [], city.queue[0]));
    }
  });

  it('hands the empire’s half down rather than working it out beside it', () => {
    // The hoist moved into the simulation (batch E2) and grew a memo:
    // `readEmpirePercents` is the seat's two meter sweeps taken once per
    // revision, and `readCity` hands it down to `explainCity`'s own parameter
    // exactly as this strip used to by hand. Still the sim's own parameter, and
    // still never a second derivation — one address further in, and now shared
    // with every other surface instead of re-hoisted per reader.
    // `readEmpire` itself is gone (batch E3b, the three verbs): the strip reads
    // `readEmpire(state, playerId).totals` at the two places it used to fold,
    // which is the same hoist one address further in.
    expect(source('topBar.ts')).toContain('readEmpire(state, playerId).totals');
    expect(source('topBar.ts')).not.toContain('function civYields(');
    const reading = declaration('export function readCity(', 'readings.ts');
    expect(reading).toContain('const empire = readEmpirePercents(state, city.ownerId)');
    expect(reading).toContain('explainCity(state, city, [], empire');
    expect(declaration('export function readEmpirePercents(', 'readings.ts')).toContain(
      'empirePercents(state, playerId)',
    );
  });
});

describe('the two meter ledgers are folded once a render', () => {
  it('takes the sweep and both ledgers at the top of the render', () => {
    // The chip, its tier list and an open click-through card are three readings
    // of one ledger. They used to be five sweeps: `meterEffects` twice through
    // `effectsOf`, and `explainHappiness`/`explainAuthority` again for a card
    // that happened to be open.
    const body = declaration('    render(): void {', 'topBar.ts');
    expect(body).toContain('const effects = meterEffects(state, playerId);');
    expect(body).toContain('const happinessLedger = happinessEntries(state, playerId);');
    expect(body).toContain("const authorityStanding = readMeter(state, playerId, 'authority');");
    // And every reader inside the render takes the pass rather than re-asking.
    expect(body).toContain("effectsOf('happiness', effects)");
    expect(body).toContain("effectsOf('authority', effects)");
    expect(body).toContain('renderLedger(happiness.body, happinessLedger, happinessStanding)');
    expect(body).toContain('renderLedger(authority.body, authorityStanding.entries, authorityStanding)');
    // Nothing in the render asks for a second sweep of its own.
    expect(body).not.toContain("effectsOf('happiness')");
    expect(body).not.toContain("effectsOf('authority')");
  });

  it('leaves the hover cards their own default, since they are raised one at a time', () => {
    // The filter is the difference between the two meters, never a second
    // sweep — and a caller with nothing in hand still gets the call it made
    // before the parameter existed.
    const body = declaration('  function effectsOf(', 'topBar.ts');
    expect(body).toContain('all: readonly MeterEffect[] = meterEffects(');
    expect(body).toContain('all.filter((effect) => effect.meter === meter)');
  });
});

describe('the four empire gold lines are asked once', () => {
  it('folds the lines it already has instead of asking for them again', () => {
    // `explainEmpireGold` floods the empire's connected territory and sweeps
    // every hex, unit and building it holds. `empireGold` is its fold, so the
    // old pair was that flood twice to print one ledger.
    const state = empire(12);
    const asked = counting(empireGold, 'explainEmpireGold', () => tradeLedger(state, 0));
    expect(asked.count).toBe(1);
  });

  it('gives the same ledger whether the lines are handed in or fetched', () => {
    // Hard rule 5 across the parameter again: the total is the fold of the lines
    // on the ledger, and handing them in cannot change either.
    const state = empire(6);
    const lines = empireGold.explainEmpireGold(state, 0);
    expect(tradeLedger(state, 0, lines)).toEqual(tradeLedger(state, 0));
    const ledger = tradeLedger(state, 0);
    let fold = 0;
    for (const line of ledger.lines) fold += line.gold;
    expect(ledger.total).toBe(fold);
  });

  it('includes the building and legacy slots in the visible route count', () => {
    const state = empire(2);
    state.cities[0]!.buildings.push('market');
    state.players[0]!.legacies.push({ id: 'ibnMajid', age: 4 });
    bumpRevision(state);
    const ledger = tradeLedger(state, 0);
    expect([ledger.used, ledger.slots]).toEqual([0, 2]);
    expect(empireGlance(state, 0)!.routes).toEqual({
      text: '0/2', words: 'Trade: 0 of 2 routes running', free: true,
    });
  });

  it('shows route capacity on the HUD without reading the trade income lines', () => {
    const state = empire(12);
    // The cold HUD reads the empire's income once for its visible yield totals.
    const cold = counting(empireGold, 'explainEmpireGold', () => empireGlance(state, 0));
    expect(cold.count).toBe(1);
    bumpRevision(state);
    readEmpire(state, 0);
    const warm = counting(empireGold, 'explainEmpireGold', () => empireGlance(state, 0));
    expect(warm.count).toBe(0);
    expect(counting(empireGold, 'explainEmpireGold', () => routeFigures(state, 0)).count).toBe(0);
    // The bar prints renown and beads only, so its render asks for no ledger.
    expect(counting(empireGold, 'explainEmpireGold', () => bankFigures(state, 0)).count).toBe(0);
    const render = declaration('    render(): void {', 'topBar.ts');
    expect(render).toContain('const figures = bankFigures(state, playerId);');
    expect(render).not.toContain('tabFigures(');
    expect(render).not.toContain('routeFigures(');
    expect(render).not.toContain('tradeLedger(');
    // The routes card is gone from the bar.
    expect(source('topBar.ts')).not.toContain('function routesCard(');
    // And the Trade sheet has stopped asking altogether.
    const sheet = source('tradeScreen.ts');
    expect(sheet.split('explainEmpireGold(').length - 1).toBeLessThanOrEqual(2);
  });
});

describe('the tile readout builds one contribution list per hover', () => {
  it('folds the headline out of the very lines it prints under it', () => {
    // The readout is redrawn on every mouse move over the board (`onHover`,
    // Entry XLVII), and it used to ask `tileYieldContributions` twice — once for
    // the figures and once for the itemization — each time building the
    // empire's yield context afresh.
    const body = declaration('function showTileYields(', 'main.ts');
    expect(body).toContain('const contributions = tileYieldContributions(state, playerId, tile);');
    expect(body).toContain('tileYieldNodes(state, playerId, tile, contributions)');
    expect(body).toContain('tileYieldLineNodes(state, playerId, tile, contributions)');
  });
});

describe('the culture chip asks the next draft’s price once', () => {
  it('quotes the price the seat pays, discounts included (Magisterial batch MG5)', () => {
    // The Magisterial triage's reading 12: The Open Door's discount is read in
    // one place (`draftCostFor`), and every screen that prints the next price
    // asks it with the state. The chip asks once a render, as the ledgers
    // above are asked once.
    const body = declaration('culture: (state, playerId) =>', 'topBar.ts');
    expect(body.split('nextDraftCost(').length - 1).toBe(1);
    expect(body).toContain('nextDraftCost(state, player)');
    expect(body).not.toContain('draftCost(player');
  });
});

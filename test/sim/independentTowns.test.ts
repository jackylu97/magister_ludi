/**
 * **Twenty more independent towns, and more towns in each game**
 * (`docs/plans/independent-towns-2026-12-23.md`, section 10).
 *
 * One test for each town's bonus. Each reads the board as the patron, and reads
 * it again when the seat is no longer the patron, so a bonus that does not stop
 * fails here. The counts, the roster and the placement are at the foot.
 */
import { describe, expect, it } from 'vitest';

import { healCities, previewCombat } from '../../src/sim/combat';
import {
  claimTile,
  controlledHoldings,
  foundCityAt,
  hasResource,
  lendableCopies,
  realiseItem,
  refreshCityDerived,
  resourceCopies,
} from '../../src/sim/cities';
import { openDeal, dealsBetween, pruneDeals } from '../../src/sim/deals';
import { dealSideError } from '../../src/sim/diplomacy';
import { IMPROVEMENT_IDS, isUniqueImprovement } from '../../src/sim/improvementData';
import { INDEPENDENT_IDS, type IndependentId, INDEPENDENT_RULES, independentDef } from '../../src/sim/independentData';
import { independentTownCount } from '../../src/sim/independentSeats';
import { raiseImprovement, tileHex, wrappedDistance } from '../../src/sim/map';
import { explainHappiness, foldMeter } from '../../src/sim/meters';
import { experienceAfterCombat, experienceOf, grantExperience, raiseToRank } from '../../src/sim/ranks';
import { RESOURCE_IDS, type ResourceId, resourceDef, resourceIsVisibleTo } from '../../src/sim/resourceData';
import { explainRouteOwnerYieldBetween } from '../../src/sim/routeYields';
import { RULES } from '../../src/sim/rulesData';
import {
  type City,
  type GameConfig,
  type GameState,
  type IndependentTown,
  addBuilding,
  bumpRevision,
  cityById,
  createUnit,
  newGame as buildState,
  playerById,
} from '../../src/sim/state';
import { cityHasFreshwater, describeCard, stripRefs } from '../../src/sim/statecraft';
import type { CardId } from '../../src/sim/statecraftData';
import { settleResearch } from '../../src/sim/tech';
import { TECH_IDS } from '../../src/sim/techData';
import { startRouteAt } from '../../src/sim/trade';
import { fullMovement } from '../../src/sim/units';
import { closeWar, openWar } from '../../src/sim/wars';
import { explainCity, productionModifiers } from '../../src/sim/yields/town';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { explainTileYield, yieldContextFor } from '../../src/sim/yields/hex';
import { at, bareState } from './improvementHelpers';
import { newGame } from './newGameHelpers';

const PLAYERS = ['Ada', 'Bors', 'Cato', 'Dido', 'Emma', 'Finn', 'Gaia', 'Hugo'];

function config(players: number, seed: number): GameConfig {
  return {
    seed,
    sizeName: players > 4 ? 'large' : 'standard',
    players: PLAYERS.slice(0, players).map((name, index) => ({ name, color: `#${index}${index}${index}` })),
    barbarians: true,
    independents: true,
  };
}

const world = (players: number, seed: number): GameState => newGame(config(players, seed));

const hexOf = (state: GameState, city: City) => tileHex(at(state, city.col, city.row));

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

/** Makes `playerId` the patron of a town on the given row, or ends every patronage with `null`. */
function patron(state: GameState, row: IndependentId, playerId: number | null = 0): void {
  const held = { seat: 1, cityId: -1, row, age: 1, courts: [] } as IndependentTown;
  if (playerId !== null) held.patron = playerId;
  state.independents = [held];
  bumpRevision(state);
}

function town(state: GameState, col = 5, row = 5, owner = 0, population = 4): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** What the town's own lines carrying this independent town's name pay. */
function cityPays(state: GameState, city: City, name: string, voice: Voice): number {
  return explainCity(state, city)
    .lines.filter((line) => line.source.includes(name))
    .reduce((sum, line) => sum + line[voice], 0);
}

function empirePays(state: GameState, name: string, voice: Voice): number {
  return explainEmpireLines(state, 0)
    .filter((line) => line.source.includes(name))
    .reduce((sum, line) => sum + line[voice], 0);
}

/** The reading while seat 0 is the patron, then while seat 1 is, then while nobody is. */
function underPatronage<T>(state: GameState, row: IndependentId, read: () => T): [T, T, T] {
  patron(state, row, 0);
  const mine = read();
  patron(state, row, 1);
  const theirs = read();
  patron(state, row, null);
  return [mine, theirs, read()];
}

describe('the bonuses', () => {
  it('Mohenjo-Daro gives every town of the patron fresh water', () => {
    const state = bareState(24, 12);
    const city = town(state);
    expect(underPatronage(state, 'mohenjoDaro', () => cityHasFreshwater(state, city))).toEqual([true, false, false]);
  });

  it('Malacca pays gold and food in a town with a harbour, and nothing in one without', () => {
    const state = bareState(24, 12);
    const city = town(state);
    const pays = () => [cityPays(state, city, 'Malacca', 'gold'), cityPays(state, city, 'Malacca', 'food')];
    expect(underPatronage(state, 'malacca', pays)).toEqual([[0, 0], [0, 0], [0, 0]]);
    addBuilding(state, city, 'harbour');
    bumpRevision(state);
    expect(underPatronage(state, 'malacca', pays)).toEqual([[4, 3], [0, 0], [0, 0]]);
  });

  it('Kyoto adds 20% to production toward wonders, and nothing toward a library', () => {
    const state = bareState(24, 12);
    const city = town(state);
    const toward = (id: 'pyramids' | 'library') => () => {
      const item = { kind: 'building' as const, id };
      return productionModifiers(state, city, item)
        .filter((line) => line.source.includes('Kyoto'))
        .reduce((sum, line) => sum + line.percent, 0);
    };
    expect(underPatronage(state, 'kyoto', toward('pyramids'))).toEqual([20, 0, 0]);
    expect(underPatronage(state, 'kyoto', toward('library'))).toEqual([0, 0, 0]);
  });

  it('Jingdezhen gives one copy of porcelain, its happiness and its culture', () => {
    const state = bareState(24, 12);
    const city = town(state);
    town(state, 15, 5);
    const copies = () => resourceCopies(state, 0, 'porcelain' as ResourceId);
    expect(underPatronage(state, 'jingdezhen', copies)).toEqual([1, 0, 0]);
    const happiness = () => foldMeter(explainHappiness(state, 0));
    const [mine, theirs] = underPatronage(state, 'jingdezhen', happiness);
    expect(mine - theirs).toBe(RULES.meters.happiness.perUniqueLuxury);
    patron(state, 'jingdezhen');
    expect(explainHappiness(state, 0).filter((line) => line.source.includes('Porcelain'))).toHaveLength(1);
    expect(controlledHoldings(state, 0, 'luxury').map((row) => [row.id, row.via])).toEqual([['porcelain', 'patron']]);
    expect(cityPays(state, city, 'Porcelain', 'culture')).toBe(1);
    patron(state, 'jingdezhen', null);
    expect(controlledHoldings(state, 0, 'luxury')).toEqual([]);
    expect(cityPays(state, city, 'Porcelain', 'culture')).toBe(0);
  });

  it('the patron may trade porcelain, and the deal ends with the patronage', () => {
    const porcelain = 'porcelain' as ResourceId;
    const state = bareState(24, 12);
    town(state);
    town(state, 15, 5, 1);
    patron(state, 'jingdezhen');
    expect(lendableCopies(state, 0, porcelain)).toBe(1);
    openDeal(state, 1, 0, 1, { luxuries: [porcelain] }, { goldPerTurn: 1 });
    bumpRevision(state);
    expect([hasResource(state, 0, porcelain), hasResource(state, 1, porcelain)]).toEqual([false, true]);
    // One copy in the world: it goes to the next patron, and the loan is over.
    patron(state, 'jingdezhen', null);
    expect([hasResource(state, 0, porcelain), hasResource(state, 1, porcelain)]).toEqual([false, false]);
    expect(dealsBetween(state, 0, 1)).toEqual([]);
    expect(pruneDeals(state)).toMatchObject([{ a: 0, b: 1, reason: 'expired' }]);
    expect(state.deals).toEqual([]);
  });

  it('Zürich doubles experience from every source, and leaves a granted rank alone', () => {
    const state = bareState(24, 12);
    town(state);
    const unit = createUnit(state, 0, 'warrior', 8, 5);
    const fight = () => experienceAfterCombat(state, unit, 'kill', 1);
    expect(underPatronage(state, 'zurich', fight)).toEqual([2 * RULES.combat.ranks.kill, RULES.combat.ranks.kill, RULES.combat.ranks.kill]);
    patron(state, 'zurich');
    grantExperience(state, unit, 1);
    expect(experienceOf(unit)).toBe(2);
    raiseToRank(state, unit, 'veteran');
    expect(experienceOf(unit)).toBe(RULES.combat.ranks.ladder.veteran.experience);
    // With the patronage gone, one point is one point again.
    patron(state, 'zurich', null);
    grantExperience(state, unit, 1);
    expect(experienceOf(unit)).toBe(RULES.combat.ranks.ladder.veteran.experience + 1);
  });

  it('Bruges pays 2% of the treasury, and nothing on a debt', () => {
    const state = bareState(24, 12);
    town(state);
    const player = playerById(state, 0)!;
    const interest = (gold: number) => () => {
      player.gold = gold;
      bumpRevision(state);
      return empirePays(state, 'Bruges', 'gold');
    };
    expect(underPatronage(state, 'bruges', interest(500))).toEqual([10, 0, 0]);
    expect(underPatronage(state, 'bruges', interest(-500))[0]).toBe(0);
  });

  it('Palmyra gives happiness for each running route', () => {
    const state = bareState(24, 12);
    const [home, away] = [town(state), town(state, 10, 5)];
    const lines = () =>
      foldMeter(explainHappiness(state, 0).filter((line) => line.source.includes('Palmyra')));
    patron(state, 'palmyra');
    const trader = createUnit(state, 0, 'trader', home.col, home.row);
    bumpRevision(state);
    // A caravan that stands idle runs no route.
    expect(lines()).toBe(0);
    startRouteAt(state, trader, home, away, 'land');
    bumpRevision(state);
    expect(underPatronage(state, 'palmyra', lines)).toEqual([1, 0, 0]);
  });

  it('Lalibela gives a new apostle one more charge for good, and an older one none', () => {
    const state = bareState(24, 12);
    const city = town(state);
    const apostle = () => {
      const made = realiseItem(state, city, { kind: 'unit', id: 'apostle', tile: at(state, 5, 5) });
      return state.units.find((unit) => unit.id === made.unitId)!;
    };
    const older = apostle();
    const base = older.chargesLeft!;
    patron(state, 'lalibela');
    const blessed = apostle();
    expect(blessed.chargesLeft).toBe(base + 1);
    expect(older.chargesLeft).toBe(base);
    patron(state, 'lalibela', null);
    expect(blessed.chargesLeft).toBe(base + 1);
    expect(apostle().chargesLeft).toBe(base);
  });

  it('Nalanda gives a free reroll for a completed technology', () => {
    const rerolls = (seat: number | null): number => {
      const state = bareState(24, 12);
      town(state);
      const player = playerById(state, 0)!;
      patron(state, 'nalanda', seat);
      player.techsResearched = [TECH_IDS[0]!];
      player.researching = 'mining' as never;
      player.researchQueue = [];
      player.sciencePool = 5000;
      const before = player.techsResearched.length;
      settleResearch(state, player);
      expect(player.techsResearched.length).toBe(before + 1);
      return player.statecraft.freeRerolls ?? 0;
    };
    expect([rerolls(0), rerolls(1), rerolls(null)]).toEqual([1, 0, 0]);
  });

  it('Ife pays on a worked unique improvement or work, once a hex', () => {
    const state = bareState(24, 12);
    const city = town(state);
    const [work, plain] = [at(state, 5, 4), at(state, 6, 5)];
    for (const tile of [work, plain]) claimTile(state, city, tile);
    raiseImprovement(work, 'academy', state.turn);
    raiseImprovement(plain, 'farm', state.turn);
    city.workedTiles = [work, plain].map(({ col, row }) => ({ col, row }));
    bumpRevision(state);
    const culture = (tile: typeof work) => () =>
      explainTileYield(tile, yieldContextFor(state, 0))
        .filter((line) => line.source.includes('Ife'))
        .reduce((sum, line) => sum + (line.culture ?? 0), 0);
    expect(underPatronage(state, 'ife', culture(work))).toEqual([2, 0, 0]);
    expect(underPatronage(state, 'ife', culture(plain))).toEqual([0, 0, 0]);
    const unique = IMPROVEMENT_IDS.find((id) => isUniqueImprovement(id))!;
    raiseImprovement(work, unique, state.turn);
    bumpRevision(state);
    expect(underPatronage(state, 'ife', culture(work))).toEqual([2, 0, 0]);
  });

  it('Tlaxcala moves military units further in a war with an empire, not in one with a town', () => {
    const state = world(2, 42);
    const entry = state.independents![0]!;
    const start = state.units.find((unit) => unit.ownerId === 0)!;
    const warrior = createUnit(state, 0, 'warrior', start.col, start.row);
    const worker = createUnit(state, 0, 'worker', start.col, start.row);
    entry.row = 'tlaxcala';
    entry.patron = 0;
    for (const other of state.independents!.slice(1)) other.row = 'toledo';
    bumpRevision(state);
    const moves = () => {
      bumpRevision(state);
      return [fullMovement(warrior, state), fullMovement(worker, state)];
    };
    const peace = moves();
    openWar(state, 0, entry.seat);
    expect(moves()).toEqual(peace);
    openWar(state, 0, 1);
    const war = moves();
    expect(war[0]! - peace[0]!).toBe(1);
    expect(war[1]).toBe(peace[1]);
    delete entry.patron;
    expect(moves()).toEqual(peace);
    entry.patron = 0;
    closeWar(state, 0, 1);
    expect(moves()).toEqual(peace);
  });

  it('Valletta heals towns twice as fast and speeds defensive buildings alone', () => {
    const state = bareState(24, 12);
    const city = town(state);
    const healed = () => {
      city.hp = 10;
      healCities(state);
      return city.hp - 10;
    };
    const per = RULES.combat.cityHealPerTurn;
    expect(underPatronage(state, 'valletta', healed)).toEqual([2 * per, per, per]);
    const toward = (id: string) => () =>
      productionModifiers(state, city, { kind: 'building', id: id as never })
        .filter((line) => line.source.includes('Valletta'))
        .reduce((sum, line) => sum + line.percent, 0);
    expect(underPatronage(state, 'valletta', toward('stoneWalls'))).toEqual([100, 0, 0]);
    expect(underPatronage(state, 'valletta', toward('library'))).toEqual([0, 0, 0]);
  });

  it.each([
    ['antwerp', 'market', 'gold', 'colossus'],
    ['bologna', 'library', 'science', 'greatLibrary'],
    ['ferrara', 'monument', 'culture', 'notreDame'],
    ['armagh', 'shrine', 'faith', 'stonehenge'],
    ['novgorod', 'workshop', 'production', 'pyramids'],
  ] as const)('%s pays for each building of its kind, and not for a wonder', (row, building, voice, wonder) => {
    const state = bareState(24, 12);
    const city = town(state);
    const { name } = independentDef(row);
    const pays = () => cityPays(state, city, name, voice);
    patron(state, row);
    expect(pays()).toBe(0);
    addBuilding(state, city, wonder);
    bumpRevision(state);
    expect(pays()).toBe(0);
    addBuilding(state, city, building);
    bumpRevision(state);
    expect(underPatronage(state, row, pays)).toEqual([2, 0, 0]);
  });

  it('Visby pays production on coast, and not on a lake', () => {
    const state = bareState(24, 12);
    const city = town(state);
    const [coast, lake] = [at(state, 5, 4), at(state, 6, 5)];
    coast.terrain = 'coast';
    lake.terrain = 'lake';
    for (const tile of [coast, lake]) claimTile(state, city, tile);
    bumpRevision(state);
    const pays = (tile: typeof coast) => () =>
      explainTileYield(tile, yieldContextFor(state, 0))
        .filter((line) => line.source.includes('Visby'))
        .reduce((sum, line) => sum + (line.production ?? 0), 0);
    expect(underPatronage(state, 'visby', pays(coast))).toEqual([1, 0, 0]);
    expect(underPatronage(state, 'visby', pays(lake))).toEqual([0, 0, 0]);
  });

  it('Kumasi pays a route to any independent town, and no other route', () => {
    const state = bareState(24, 12);
    const [home, own] = [town(state), town(state, 5, 9)];
    const away = town(state, 10, 5, 1);
    const trader = createUnit(state, 0, 'trader', home.col, home.row);
    startRouteAt(state, trader, home, away, 'land');
    const second = createUnit(state, 0, 'trader', home.col, home.row);
    startRouteAt(state, second, home, own, 'land');
    // The patron of Kumasi trades with another independent town.
    const set = (seat: number | null, there: boolean) => {
      patron(state, 'kumasi', seat);
      if (there) state.independents!.push({ seat: 1, cityId: away.id, row: 'toledo', age: 1, courts: [] });
      bumpRevision(state);
    };
    const pays = (unit: typeof trader) => {
      const lines = explainRouteOwnerYieldBetween(state, home, unit === trader ? away : own).filter((line) => line.source.includes('Kumasi'));
      return [lines.reduce((n, l) => n + (l.culture ?? 0), 0), lines.reduce((n, l) => n + (l.gold ?? 0), 0)];
    };
    set(0, true);
    expect(pays(trader)).toEqual([3, 3]);
    expect(pays(second)).toEqual([0, 0]);
    set(1, true);
    expect(pays(trader)).toEqual([0, 0]);
    set(0, false);
    expect(pays(trader)).toEqual([0, 0]);
  });

  it('Hattusa gives a copy of each strategic resource you can see and do not hold', () => {
    const state = bareState(24, 12);
    const city = town(state);
    const player = playerById(state, 0)!;
    player.techsResearched = [];
    bumpRevision(state);
    const strategics = RESOURCE_IDS.filter((id) => resourceDef(id).kind === 'strategic');
    const held = () => strategics.map((id) => resourceCopies(state, 0, id));
    const seen = strategics.map((id) => (resourceIsVisibleTo(id, player.techsResearched) ? 1 : 0));
    expect(seen).toContain(0);
    const none = strategics.map(() => 0);
    expect(underPatronage(state, 'hattusa', held)).toEqual([seen, none, none]);

    player.techsResearched = [...TECH_IDS];
    bumpRevision(state);
    patron(state, 'hattusa');
    expect(held()).toEqual(strategics.map(() => 1));
    expect(controlledHoldings(state, 0, 'strategic').every((row) => row.via === 'patron')).toBe(true);
    // It may not be traded.
    expect(lendableCopies(state, 0, 'iron')).toBe(0);
    town(state, 15, 5, 1);
    patron(state, 'hattusa');
    expect(dealSideError(state, 0, 1, { strategics: [{ id: 'iron', copies: 1 }] }, false)).toContain('patron of a town');
    // It goes when the empire works a deposit of its own.
    const tile = at(state, 5, 4);
    claimTile(state, city, tile);
    tile.resource = 'iron';
    tile.resourceCopies = 2;
    raiseImprovement(tile, 'mine', state.turn);
    bumpRevision(state);
    const [with_, without] = underPatronage(state, 'hattusa', () => resourceCopies(state, 0, 'iron'));
    expect(without).toBeGreaterThan(0);
    expect(with_).toBe(without);
  });

  it('Akkad strengthens a melee unit that attacks a town', () => {
    const state = bareState(24, 12);
    const city = town(state, 8, 5, 1);
    const warrior = createUnit(state, 0, 'warrior', 7, 5);
    const archer = createUnit(state, 0, 'archer', 8, 4);
    const foe = createUnit(state, 1, 'warrior', 6, 5);
    openWar(state, 0, 1);
    bumpRevision(state);
    const line = (unit: typeof warrior, col: number, row: number) => () => {
      const view = previewCombat(state, unit.id, { col, row });
      if (!view.ok) throw new Error(view.error);
      return view.attackerLines
        .filter((entry) => entry.source.includes('Akkad'))
        .reduce((sum, entry) => sum + entry.amount, 0);
    };
    expect(underPatronage(state, 'akkad', line(warrior, city.col, city.row))).toEqual([5, 0, 0]);
    expect(underPatronage(state, 'akkad', line(archer, city.col, city.row))[0]).toBe(0);
    expect(underPatronage(state, 'akkad', line(warrior, foe.col, foe.row))[0]).toBe(0);
  });

  it('Antananarivo pays for each great person gained', () => {
    const state = bareState(24, 12);
    town(state);
    playerById(state, 0)!.greatPeopleRecruited = 3;
    bumpRevision(state);
    expect(underPatronage(state, 'antananarivo', () => empirePays(state, 'Antananarivo', 'culture'))).toEqual([6, 0, 0]);
  });
});

describe('the towns in a game', () => {
  it('are about 1.6 for each empire', () => {
    expect([4, 6, 8].map(independentTownCount)).toEqual([6, 10, 13]);
    for (const [players, towns] of [[4, 6], [6, 10], [8, 13]] as const) {
      const state = world(players, 7);
      const placed = state.independents!;
      expect(placed).toHaveLength(towns);
      expect(new Set(placed.map((entry) => entry.row)).size).toBe(towns);
      const cities = placed.map((entry) => cityById(state, entry.cityId)!);
      cities.forEach((city, index) => {
        for (const other of cities.slice(index + 1)) {
          const apart = wrappedDistance(state.map, hexOf(state, city), hexOf(state, other));
          expect(apart).toBeGreaterThanOrEqual(INDEPENDENT_RULES.minDistance);
        }
      });
    }
  });

  it('are the same for the same seed, and differ between seeds', () => {
    const rows = (seed: number) =>
      buildState(config(4, seed)).independents!.map((entry) => [entry.row, entry.cityId, entry.seat]);
    expect(rows(11)).toEqual(rows(11));
    expect(rows(12)).not.toEqual(rows(11));
  });

  it('never put porcelain on the map', () => {
    expect(world(8, 7).map.tiles.some((tile) => tile.resource === 'porcelain')).toBe(false);
  });

  it('have a sentence for every bonus', () => {
    for (const id of INDEPENDENT_IDS) {
      const words = describeCard(id as unknown as CardId).map((clause) => stripRefs(clause.text));
      expect(words.length, id).toBeGreaterThan(0);
      for (const text of words) expect(text, id).toBeTruthy();
    }
  });
});

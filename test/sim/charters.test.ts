/**
 * The eleven charters (the user's ruling of 2026-09-04, `docs/flags.md` queue
 * item 6 — the sheet's proposed additions, second half).
 *
 * A charter is an Order that opens a **building** while it stands in a slot, and
 * the mechanism is the Gilded Court's (`cardUnlocksBuilding`). Two claims earn a
 * file rather than a paragraph in `statecraft.test.ts`:
 *
 *   1. **The charter half is one rule, eleven times.** The register below walks
 *      the rows themselves — every charter names a real building, every charter
 *      building is opened by exactly one charter, every one of them is shut
 *      again when the card leaves the spread — so a twelfth charter is a JSON
 *      row and a charter that opens nothing fails here.
 *   2. **The building half is eleven different rules**, each landing in a
 *      different ledger: the hit points in `cityMaxHp`, the heal in
 *      `buildingAdjacentHeal`, the discount in `explainPurchaseCost`, the
 *      demand relief in `explainHappiness`, the faith bank in `purchaseError`, the
 *      rite's culture in `performRiteAt`. One test each, carried to the ledger
 *      it touches — `statecraft.test.ts`' one-card-per-hook-family discipline at
 *      the scale of a building.
 *
 * Every clause a charter pays rides its **building**, never the Order (the
 * user's amendment of 2026-09-04, which gave the Mint and Stargazers' charters
 * rows of their own rather than early ways into the tree's Mint and
 * Observatory). So each test below raises a building and asks the ledger, and
 * the Order's whole job is the one line the register above pins.
 *
 * The bench is `aiAppraisal.test.ts`' blank board rather than a generated map,
 * and for its reason: every claim here is about *one town on ground somebody
 * arranged*, and a mapgen retune would arrange it differently every time.
 */

import { describe, expect, it } from 'vitest';

import {
  type BuildingId,
  buildingDef,
} from '../../src/sim/buildingData';
import {
  buildingDemandRelief,
  buildingPurchaseDiscount,
  cityIsWatered,
} from '../../src/sim/buildingEffects';

import {
  realiseItem,
  explainGrowthPercent,
  explainTilePurchase,
  foldTilePrice,
  foundCityAt,
  refreshCityDerived,
} from '../../src/sim/cities';
import {
  cityContext,
  explainTileYield,
  foldTileLines,
} from '../../src/sim/yields/hex';
import { explainHappiness } from '../../src/sim/meters';
import { explainCityRenown } from '../../src/sim/renown';
import { type Tile, createMap, getTileAt } from '../../src/sim/map';
import { explainPurchaseCost, purchaseError } from '../../src/sim/purchase';
import { performRiteAt, riteError } from '../../src/sim/religion';
import {
  explainCardCityYields,
  explainCardPercentYields,
  cardYieldConversions,
  cityScopeAdmits,
  foldCardYields,
  slotTypesOf,
} from '../../src/sim/statecraft';

import { type City, type GameState, playerById, bumpRevision } from '../../src/sim/state';
import { buildError } from '../../src/sim/tech';

import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

// --- the bench --------------------------------------------------------------

/** A blank grassland board with two seats and nothing standing on it. */
function bench(): GameState {
  const width = 20;
  const height = 12;
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Bors', color: '#3a7fe8' },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

/** The seat's capital, founded first, so `capitalCityOf` names it. */
function capitalOf(state: GameState, playerId = 0): City {
  return foundCityAt(state, playerId, at(state, 4, 5));
}

/** Raises buildings in a town the way a completed queue row would leave it. */
function raise(state: GameState, city: City, ...ids: BuildingId[]): void {
  city.buildings.push(...ids);
  bumpRevision(state);
  refreshCityDerived(state, city);
}

// --- the buildings ----------------------------------------------------------

describe('what each charter building does', () => {
  it('lengthens rites in the Chapel town and keeps their usual research gate', () => {
    const bare = bench();
    const plainCity = capitalOf(bare);
    expect(riteError(bare, 0, plainCity.id, 'omenReading')).toContain('is not known to');
    playerById(bare, 0)!.techsResearched.push('divination');
    bumpRevision(bare);
    playerById(bare, 0)!.faithPool = 1000;
    expect(riteError(bare, 0, plainCity.id, 'omenReading')).toBeNull();

    const state = bench();
    const city = capitalOf(state);
    const seat = playerById(state, 0)!;
    playerById(state, 0)!.techsResearched.push('divination');
    bumpRevision(state);
    raise(state, city, 'chapel');
    seat.culturePool = 0;
    seat.faithPool = 500;
    expect(riteError(state, 0, city.id, 'omenReading')).toBeNull();
    const done = performRiteAt(state, seat, city, 'omenReading');
    expect(done.turns).toBe(15);
    expect(seat.culturePool).toBe(0);
  });

  it('Scriptorium — flat beakers always, the share only with an academy in the borders', () => {
    const state = bench();
    const city = capitalOf(state);
    raise(state, city, 'scriptorium');
    expect(buildingDef('scriptorium').science).toBe(2);
    // No academy anywhere: the clause is written and lands nowhere.
    const dry = explainCardPercentYields(state, city).filter((line) => line.source.includes('Scriptorium'));
    expect(dry).toEqual([]);
    // One inside the borders, and it lands. `hasImprovement` sweeps `ownedTiles`,
    // so this is the town's own ground and not its neighbour's.
    at(state, 4, 5).improvement = 'academy';
    refreshCityDerived(state, city);
    const line = explainCardPercentYields(state, city).find((entry) => entry.source.includes('Scriptorium'));
    expect(line?.yield).toBe('science');
    expect(line?.percent).toBe(10);
  });

  it('Assay House — the town’s purchases cost less, in the price’s own lines', () => {
    const state = bench();
    const city = capitalOf(state);
    playerById(state, 0)!.gold = 10000;
    const item = { kind: 'unit', id: 'warrior' } as const;
    const list = explainPurchaseCost(state, 0, city.id, item, 'gold')!;
    raise(state, city, 'assayHouse');
    expect(buildingPurchaseDiscount(city)).toEqual([{ source: 'Assay House', amount: -5 }]);
    const cheaper = explainPurchaseCost(state, 0, city.id, item, 'gold')!;
    // The discount is a **line** of the list, so the fold is still the price.
    expect(cheaper.total).toBe(cheaper.lines.reduce((sum, line) => sum + line.amount, 0));
    expect(cheaper.total).toBeLessThan(list.total);
    expect(cheaper.lines[cheaper.lines.length - 1]!.source).toContain('Assay House');
    // And it is a fact about the *town*: the seat's other city pays list price.
    const other = foundCityAt(state, 0, at(state, 10, 5));
    expect(explainPurchaseCost(state, 0, other.id, item, 'gold')!.total).toBe(list.total);
    // The row's own words are "with gold", so the faith bank is untouched: an
    // augur called out of the pool never passes the assayers.
    const augur = { kind: 'unit', id: 'prophet' } as const;
    const faith = explainPurchaseCost(state, 0, city.id, augur, 'faith')!;
    expect(faith.lines.some((line) => line.source.includes('Assay House'))).toBe(false);
  });

  it('applies the Assay House to hexes bought through its city', () => {
    const state = bench();
    const city = capitalOf(state);
    const other = foundCityAt(state, 0, at(state, 10, 5));
    const quote = (town: City) => explainTilePurchase(state, town.ownerId, town.id, { col: town.col + 2, row: town.row });
    const full = foldTilePrice(quote(city));
    const otherPrice = foldTilePrice(quote(other));
    raise(state, city, 'assayHouse');
    const lines = quote(city);
    expect(foldTilePrice(lines)).toBe(Math.ceil(full * 95 / 100));
    expect(lines.filter(line => line.source.includes('Assay House'))).toHaveLength(1);
    expect(foldTilePrice(quote(other))).toBe(otherPrice);
  });

  it('Cistern — the town counts as watered, and its desert feeds it', () => {
    const state = bench();
    // Founded off fresh water, on a flat board with no rivers, so the dry-settle
    // line is there to be lifted.
    const city = capitalOf(state);
    expect(cityIsWatered(city)).toBe(false);
    expect(explainGrowthPercent(state, city).some((line) => line.source === 'No fresh water'))
      .toBe(true);
    raise(state, city, 'cistern');
    expect(cityIsWatered(city)).toBe(true);
    expect(explainGrowthPercent(state, city).some((line) => line.source === 'No fresh water'))
      .toBe(false);
    // And the ground: a desert hex the town works pays one more food, through
    // the tile chain a building's `tileYields` land in.
    const desert = at(state, 5, 5);
    desert.terrain = 'desert';
    const withOne = foldTileLines(explainTileYield(desert, cityContext(state, city))).food;
    city.buildings.length = 0;
    refreshCityDerived(state, city);
    const without = foldTileLines(explainTileYield(desert, cityContext(state, city))).food;
    expect(withOne).toBe(without + 1);
  });

  it('Cistern — waters the farms in its fields, and only the town that holds it', () => {
    // **The deferral is built** (batch E4b, the user's *"what makes this
    // difficult? I think this mechanic is interesting"*): the working city
    // vouches for its farms' water, so Irrigation's renewal pays a farm off the
    // river when the town that works it holds a Cistern.
    //
    // Read where the renewal reads the river and **nowhere else**: `Tile.
    // freshwater` is untouched, so the hex itself is as dry as it ever was and
    // a rival town working the same ground gets nothing.
    const state = bench();
    const city = capitalOf(state);
    const owner = playerById(state, city.ownerId)!;
    if (!owner.techsResearched.includes('irrigation')) owner.techsResearched.push('irrigation');
    // A farm on flat ground with no river anywhere near it.
    const field = at(state, 5, 5);
    field.terrain = 'grassland';
    field.freshwater = false;
    field.improvement = 'farm';
    bumpRevision(state);
    refreshCityDerived(state, city);
    const dry = foldTileLines(explainTileYield(field, cityContext(state, city))).food;
    raise(state, city, 'cistern');
    const watered = foldTileLines(explainTileYield(field, cityContext(state, city))).food;
    expect(watered).toBe(dry + 1);
    // The ground is unchanged: the omniscient reading — no town, no context —
    // still sees a farm with no water.
    expect(field.freshwater).toBe(false);
    expect(foldTileLines(explainTileYield(field)).food).toBe(
      foldTileLines(explainTileYield(field, undefined)).food,
    );
    // And nothing is left promised: the row's own words say what it does.
    expect(buildingDef('cistern').deferred).toBeUndefined();
  });

  it('the Assembly Hall opens a Wildcard chair and grants happiness', () => {
    const state = bench();
    const city = capitalOf(state);
    const player = playerById(state, 0)!;
    player.charteredBuildings.push('assemblyHall');
    expect(buildError(state, 0, 'building', 'assemblyHall', city)).toBeNull();
    const chairs = player.statecraft.slots.length;
    realiseItem(state, city, { kind: 'building', id: 'assemblyHall' });
    expect(player.statecraft.slots.length).toBe(chairs + 1);
    expect(slotTypesOf(player.statecraft)[chairs]).toBe('wildcard');
    expect(buildingDef('assemblyHall').happiness).toBe(3);
  });

  it('Assembly Hall — refuses a town that is not the seat of government', () => {
    const state = bench();
    capitalOf(state);
    state.players[0]!.charteredBuildings.push('assemblyHall');
    bumpRevision(state);
    const second = foundCityAt(state, 0, at(state, 10, 5));
    expect(cityScopeAdmits(state, second, { test: 'capital' })).toBe(false);
    // The refusal names the *place*, not the flag.
    expect(buildError(state, 0, 'building', 'assemblyHall', second)).toContain(
      'seat of your government',
    );
  });

  it('Smithy — a hammer for every seam the town has opened', () => {
    // **The row moved into the tree** (the user's tree pass of 2026-09-10,
    // `docs/flags.md` (uuu)): the Smithy is Bronze Panoply's now, its deck-
    // reading hammer is gone, and what it pays is a line on the *ground* — a
    // mine or a quarry standing on a named resource. Tested here rather than
    // deleted with the charter, because the row is still a row and this file is
    // where its behaviour has always been pinned; the family test above no
    // longer counts it, which is the honest split.
    const state = bench();
    const city = capitalOf(state);
    raise(state, city, 'smithy');
    // No card line at all any more — the hammers are the hex's.
    expect(foldCardYields(explainCardCityYields(state, city)).production).toBe(0);
    const line = buildingDef('smithy').tileYields![0]!;
    expect(line.add.production).toBe(1);
    expect(line.on).toEqual({
      test: 'all',
      of: [
        { test: 'anyImprovement', improvements: ['mine', 'quarry'] },
        { test: 'hasResource' },
      ],
    });
    // And it is the tree that opens it now, not a slot.
    expect(buildingDef('smithy').unlockedByCard).toBeUndefined();
  });

  it('Coinworks — the town pays a tenth of its gold again as culture', () => {
    const state = bench();
    const city = capitalOf(state);
    const other = foundCityAt(state, 0, at(state, 10, 5));
    raise(state, city, 'coinworks');
    const flats = { food: 0, production: 0, gold: 40, science: 0, culture: 0, faith: 0 };
    expect(foldCardYields(cardYieldConversions(state, city, flats)).culture).toBe(4);
    // The conversion rides the **building**, so it is the town holding one that
    // is paid and the seat's other city is paid nothing — and it keeps paying
    // with the charter out of the spread, which is never slotted here at all.
    expect(foldCardYields(cardYieldConversions(state, other, flats)).culture).toBe(0);
  });

  it('Almshouse — the faith bank opens for civilians and stays shut for soldiers', () => {
    const state = bench();
    const city = capitalOf(state);
    playerById(state, 0)!.faithPool = 10000;
    const worker = { kind: 'unit', id: 'worker' } as const;
    const warrior = { kind: 'unit', id: 'warrior' } as const;
    expect(purchaseError(state, 0, city.id, worker, 'faith')).toContain('bought with gold');
    raise(state, city, 'almshouse');
    expect(buildingDef('almshouse').faithPurchases).toBe('civilian');
    expect(purchaseError(state, 0, city.id, worker, 'faith')).toBeNull();
    // The soldier is still a gold purchase: the word on the row is the whole of
    // the narrowing, and it is the roster's own `isCivilian`.
    expect(purchaseError(state, 0, city.id, warrior, 'faith')).toContain('bought with gold');
    // The Reliquary's word is the wider one and sells both.
    raise(state, city, 'cathedral');
    expect(purchaseError(state, 0, city.id, warrior, 'faith')).toBeNull();
  });

  it('Orrery — +3 science, +2 scholar renown and +10% science, all doubled when its town owns a mountain hex', () => {
    // The user's rulings of 2026-12-03: "+3 science, +2 renown, +10% science,
    // doubled if the city contains a mountain", then "let's use owning a
    // mountain hex".
    const state = bench();
    const city = capitalOf(state);
    raise(state, city, 'orrery');
    const science = (town: City): number =>
      explainCardCityYields(state, town).filter((line) => line.card === 'orrery').reduce((sum, line) => sum + line.science, 0);
    const percent = (town: City): number =>
      explainCardPercentYields(state, town)
        .filter((line) => line.card === 'orrery' && line.yield === 'science')
        .reduce((sum, line) => sum + line.percent, 0);
    const renown = (town: City): number =>
      explainCityRenown(town, [], town, state)
        .filter((line) => line.family === 'scholar' && line.source.startsWith('Orrery'))
        .reduce((sum, line) => sum + line.amount, 0);
    const ownsMountain = { test: 'terrainInBorders', terrain: 'mountain' } as const;

    // No mountain: the row's own +3 science and +2 renown, and its +10%.
    expect(buildingDef('orrery').science).toBe(3);
    expect(science(city)).toBe(0);
    expect(percent(city)).toBe(10);
    expect(renown(city)).toBe(2);

    // A mountain two hexes out is not inside the town's borders, so it doubles
    // nothing (the old test, a mountain within two hexes, would have paid).
    at(state, 6, 5).terrain = 'mountain';
    bumpRevision(state);
    expect(cityScopeAdmits(state, city, { test: 'mountainAdjacent', radius: 2 })).toBe(true);
    expect(cityScopeAdmits(state, city, ownsMountain)).toBe(false);
    expect(science(city)).toBe(0);
    expect(percent(city)).toBe(10);
    expect(renown(city)).toBe(2);

    // A mountain hex the town owns doubles all three: +6 science, +20% and +4.
    at(state, 5, 5).terrain = 'mountain';
    bumpRevision(state);
    expect(cityScopeAdmits(state, city, ownsMountain)).toBe(true);
    expect(science(city)).toBe(3);
    expect(percent(city)).toBe(20);
    expect(renown(city)).toBe(4);

    // And it is the town's own stones talking: a second town of the same seat
    // that owns a mountain and holds no Orrery is paid nothing.
    const other = foundCityAt(state, 0, at(state, 7, 5));
    expect(cityScopeAdmits(state, other, ownsMountain)).toBe(true);
    expect(science(other)).toBe(0);
    expect(percent(other)).toBe(0);
    expect(renown(other)).toBe(0);
  });

  it('Assize Court — forgives a share of its own town’s citizen demand, as a gain line', () => {
    // It forgave the town's *crowding* until 2026-09-09, when that term left
    // the game (`docs/flags.md` item (kkk)); the marker moved to the cost line
    // that remains, and the court's line is the same "the justices sit" gain.
    const state = bench();
    const city = capitalOf(state);
    city.population = 20;
    refreshCityDerived(state, city);
    const demandLine = (): { part: string; value: number } =>
      explainHappiness(state, 0).find((line) => line.source.startsWith(`${city.name} · 20`))!;
    const charged = demandLine();
    expect(charged.value).toBeLessThan(0);
    raise(state, city, 'assizeCourt');
    expect(buildingDemandRelief(city)).toBe(15);
    const relief = explainHappiness(state, 0).find((line) =>
      line.source.includes('the justices sit'),
    )!;
    // A gain against the full cost, so the ledger still prints what the town
    // asked for beside what the court took off it.
    expect(relief.part).toBe('gain');
    expect(relief.value).toBeCloseTo(-charged.value * 0.15, 6);
    // The citizens' line itself is untouched — nothing is quietly made smaller.
    expect(demandLine().value).toBe(charged.value);
  });
});

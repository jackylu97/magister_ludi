import { useFixtures } from '../expansionistLandFixtures';
useFixtures();
/**
 * **The Expansionist land cards** (batch E3 of
 * `docs/plans/expansionist-build-triage.md`). `expansionist.test.ts` checks the
 * rows against the sheet; this file checks what the cards do:
 *
 *   · The Woodland Bands: the open-ground price in the woods. Its defence line
 *     went in batch DS3;
 *   · The Prospectors: the record of who struck a seam (reading 26);
 *   · The Watercourses and Rule input 1: since batch DS3 The Watercourses
 *     pays an irrigated farm and passes no water. Rule input 1 still pass
 *     water along farms, which the Irrigation renewal and a farm's placement
 *     both read (reading 22);
 *   · The Landscape Garden: a tended hex beside a town that holds a wonder
 *     (reading 25);
 *   · The Common Domain: a town's own reach (reading 21);
 *   · The Mountain Terraces: workable mountains (reading 20);
 *   · The Raising of the Land and The Coming of the Water: the lasting marks
 *     (reading 23);
 *   · The Age of Improvement: an amplifier on improved hexes only (reading 24);
 *   · the one writer of each new tile field, and the words of all ten.
 *
 * The Prospectors, The Landscape Garden, The Common Domain and The Manors are
 * retired since batch E7 of `docs/plans/expansionist-themes-triage.md`. A save
 * may still hold one, so their tests stay and seat the rows directly (that
 * triage's reading 7).
 */

import { describe, expect, it } from 'vitest';

import {
  assignableTiles,
  foundCityAt,
  refreshCityDerived,
} from '../../../src/sim/cities';

import { type Tile, raiseImprovement, tileIndex } from '../../../src/sim/map';
import { moveProfile, tileMoveCost } from '../../../src/sim/pathfind';
import {
  type City,
  type GameState,
  bumpRevision,
  createUnit,
  playerById,
} from '../../../src/sim/state';
import {
  cardCombatLines,
  describeCard,
  explainCardCityYields,
  stripRefs,
} from '../../../src/sim/statecraft';
import { type OrderId } from '../../../src/sim/statecraftData';
import { computeFreshwater, neighborInDirection, setRiverEdge } from '../../../src/sim/water';
import { explainTileYield, foldTile, yieldContextFor } from '../../../src/sim/yields/hex';
import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** Takes every card out of this seat's chairs. */
function unseat(state: GameState, playerId: number): void {
  playerById(state, playerId)!.statecraft.slots = [];
  bumpRevision(state);
}

/** One town of the given size for seat 0, with an empty queue. */
function town(state: GameState, col: number, row: number, population: number): City {
  const city = foundCityAt(state, 0, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Hands a hex to a town, as its borders growing there would. */
function own(state: GameState, city: City, tile: Tile): void {
  state.tileOwner[tileIndex(state.map, tile.col, tile.row)] = city.id;
  bumpRevision(state);
}

/** What one source pays on a hex, for seat 0, in one voice. */
function paid(state: GameState, tile: Tile, source: string, voice: 'food' | 'production' | 'culture' | 'science'): number {
  return explainTileYield(tile, yieldContextFor(state, 0))
    .filter((line) => line.source === source)
    .reduce((sum, line) => sum + line[voice], 0);
}

const said = (id: string): string[] => describeCard(id as never).map((clause) => stripRefs(clause.text));

describe('the Expansionist batch E3: The Woodland Bands', () => {
  it('prices a step into forest or jungle at the open-ground cost, civilians included', () => {
    const state = bareState();
    const tile = at(state, 5, 5);
    tile.feature = 'forest';
    const worker = createUnit(state, 0, 'worker', 4, 5);
    bumpRevision(state);
    expect(tileMoveCost(tile, moveProfile(state, worker))).toBe(2);
    slot(state, 0, 'theWoodlandBands');
    expect(tileMoveCost(tile, moveProfile(state, worker))).toBe(1);
    tile.feature = 'jungle';
    tile.hills = true;
    bumpRevision(state);
    const plain = { ...tile, feature: 'none' as const, hills: false };
    expect(tileMoveCost(tile, moveProfile(state, worker))).toBe(tileMoveCost(plain));
  });

  it('pays no strength in the woods (batch DS3 removed the line)', () => {
    const state = bareState();
    slot(state, 0, 'theWoodlandBands');
    const wood = at(state, 5, 5);
    wood.feature = 'forest';
    const soldier = createUnit(state, 0, 'warrior', 5, 5);
    bumpRevision(state);
    const strength = (side: 'attack' | 'defend', tile: Tile): number =>
      cardCombatLines(state, {
        unit: soldier,
        side,
        tile,
        vsBarbarians: false,
        vsCity: false,
        targetHp: 100,
        targetMaxHp: 100,
      }).reduce((sum, line) => sum + line.amount, 0);
    expect(strength('defend', wood)).toBe(0);
    expect(strength('attack', at(state, 6, 5))).toBe(0);
  });
});

/**
 * A river farm, a farm beside it and a farm beside that one, all seat 0's, on
 * a row of dry grassland. The river runs along the river farm's west edge.
 */
function riverFarms(): { state: GameState; city: City; river: Tile; near: Tile; far: Tile } {
  const state = bareState(16, 10);
  const city = town(state, 3, 6, 6);
  const river = at(state, 6, 4);
  const near = neighborInDirection(state.map, river, 0)!;
  const far = neighborInDirection(state.map, near, 0)!;
  setRiverEdge(state.map, river, 3);
  computeFreshwater(state.map);
  for (const tile of [river, near, far]) {
    own(state, city, tile);
    raiseImprovement(tile, 'farm', state.turn);
  }
  bumpRevision(state);
  return { state, city, river, near, far };
}

describe('the Expansionist batch E3: water along the farms', () => {
  it('The Watercourses: an irrigated farm gains +2, and no water is passed on (batch DS3)', () => {
    const { state, river, near, far } = riverFarms();
    expect(river.freshwater).toBe(true);
    expect(near.freshwater).toBe(false);
    expect(paid(state, near, 'Irrigation', 'food')).toBe(0);
    slot(state, 0, 'theWatercourses');
    const source = 'Order · The Watercourses';
    // Only the farm on fresh water is irrigated. The relay rule is gone, so
    // the farm beside it gains nothing and stays dry.
    expect(paid(state, river, source, 'production')).toBe(2);
    expect(paid(state, near, source, 'production')).toBe(0);
    expect(paid(state, far, source, 'production')).toBe(0);
    expect(paid(state, near, 'Irrigation', 'food')).toBe(0);
    // A farm Rule input 1 waters counts as irrigated too, because the
    // card asks the same fresh-water test the Irrigation renewal reads.
    slot(state, 0, 'commerceOpenMarket');
    expect(paid(state, near, 'Irrigation', 'food')).toBe(1);
    expect(paid(state, near, source, 'production')).toBe(2);
    expect(paid(state, far, source, 'production')).toBe(2);
  });
});

describe('the Expansionist batch E3: a town\'s reach and its mountains', () => {

  it('The Mountain Terraces: the mountains in a town\'s borders are worked, and pay', () => {
    const state = bareState();
    const city = town(state, 4, 4, 4);
    const peak = neighborInDirection(state.map, at(state, 4, 4), 0)!;
    peak.terrain = 'mountain';
    bumpRevision(state);
    expect(assignableTiles(state, city)).not.toContain(peak);
    slot(state, 0, 'theMountainTerraces');
    expect(assignableTiles(state, city)).toContain(peak);
    const yieldOf = foldTile(peak, yieldContextFor(state, 0));
    expect(yieldOf.science).toBe(4);
    expect(yieldOf.production).toBe(2);
    // When the card leaves, the mountain is no longer a citizen's seat.
    unseat(state, 0);
    expect(assignableTiles(state, city)).not.toContain(peak);
  });
});

describe('the Expansionist batch E3: The Age of Improvement', () => {
  it('doubles the Orders\' lines on improved hexes, and not on tended ones or in a town\'s ledger', () => {
    const state = bareState();
    const city = town(state, 4, 4, 4);
    const mine = neighborInDirection(state.map, at(state, 4, 4), 0)!;
    mine.hills = true;
    raiseImprovement(mine, 'mine', state.turn);
    const garden = neighborInDirection(state.map, at(state, 4, 4), 3)!;
    raiseImprovement(garden, 'forestGarden', state.turn);
    const field = neighborInDirection(state.map, at(state, 4, 4), 1)!;
    raiseImprovement(field, 'farm', state.turn);
    // The Highlands pays the mine on its hill. It replaced The Rope Stretchers
    // here in batch E7, when that card became a count of a town's improved
    // tiles. The Manors is retired since E7 and is seated directly, as a save
    // may hold it.
    slot(state, 0, 'theHighlands');
    slot(state, 0, 'commerceSaltTithes');
    slot(state, 0, 'travellersLetters');
    const total = (tile: Tile): number => foldTile(tile, yieldContextFor(state, 0)).production;
    const mineBefore = total(mine);
    const gardenBefore = total(garden);
    const ledgerBefore = explainCardCityYields(state, city).reduce((sum, line) => sum + line.production, 0);
    // Each of the three really pays before the amplifier is seated.
    expect(paid(state, mine, 'Order · The Highlands', 'production')).toBe(1);
    expect(paid(state, garden, 'Order · Rule input 2', 'production')).toBe(2);
    expect(ledgerBefore).toBe(1);
    slot(state, 0, 'theAgeOfImprovement');
    // The Highlands' +1 production on the mine, once more.
    expect(total(mine)).toBe(mineBefore + 1);
    // Rule input 2's +2 on a tended work is not doubled.
    expect(total(garden)).toBe(gardenBefore);
    // The Manors count improved hexes for the town, and are not doubled.
    expect(explainCardCityYields(state, city).reduce((sum, line) => sum + line.production, 0)).toBe(
      ledgerBefore,
    );
  });
});

/** The simulation's sources, read as text (the `slateRegister.test.ts` idiom). */
const SIM_SOURCES = import.meta.glob('../../../src/sim/**/*.ts', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

describe('the Expansionist batch E3: the tile field', () => {
  // `Tile.surfacedBy`, the second field of this batch, left with the Survey
  // action on 2026-11-27, so nothing in the simulation may write it.
  it('writes `Tile.marks` only in `markHex`, and `Tile.surfacedBy` nowhere', () => {
    const marks: string[] = [];
    const surfaced: string[] = [];
    for (const [path, text] of Object.entries(SIM_SOURCES)) {
      if (/\.marks\s*(=[^=]|\.(push|splice)\()/.test(text)) marks.push(path.replace('../../../', ''));
      if (/\.surfacedBy\s*=[^=]/.test(text)) surfaced.push(path.replace('../../../', ''));
    }
    expect(marks).toEqual(['src/sim/map.ts']);
    expect(surfaced).toEqual([]);
  });
});

describe('the Expansionist batch E3: the words', () => {
  it('prints all ten cards in plain words', () => {
    expect(said('theWoodlandBands')).toEqual([
      'your units pay only the open-ground cost to enter forests, jungles and hills',
    ]);
    expect(said('theWatercourses')).toEqual(['+2 production on every hex with a Farm beside fresh water']);
    expect(said('theAgeOfImprovement')).toEqual([
      'what your other Orders and your Doctrines, wonders and great people pay on improved hexes is +100% more',
    ]);
    expect(said('commerceOpenMarket')).toEqual([
      'your farms joined to a farm on fresh water by a chain of your farms count as having fresh water',
    ]);
    expect(said('theMountainTerraces')).toEqual([
      'your cities may work the mountains in their borders',
      '+2 production, +4 science on every mountain hex',
    ]);
  });
});


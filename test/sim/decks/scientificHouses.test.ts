import { buildingProductionCost } from '../../../src/sim/cities';
/**
 * **Scientific batch S8, great people and the great houses**
 * (`docs/plans/scientific-build-triage.md`, the S8 section and readings 36 to
 * 38, 47 and 53, and the new readings 88 to 94, which the report lists).
 *
 * What this file checks:
 *
 *   - the eleven rows are dealt, typed and worded as `docs/decks/scientific.md`
 *     writes them, and print in plain words through the describers;
 *   - the new shapes:
 *       - a great person granted by a rider (`WindfallGrantSpec.greatPerson`),
 *         dealt as an offer the way a commission's great person is;
 *       - an any-of filter on the completion rider (`anyOf`), which pays once
 *         for a building in two of the named classes;
 *       - the `scholarLadderStep` rule, read by `renownThreshold`, which takes
 *         the state now;
 *       - a counted lift of the one-to-a-realm limit with a town scope
 *         (`buildsEverywhere` with `empireBuilding`, `max` and `scope`);
 *       - a town scope on `unlocksBuilding`, read by `isUnlocked` and
 *         `buildError` with the town in hand;
 *       - the `academyHexes` commission figure, and `eachTown` with a scope;
 *   - each card on a board, one test per card, each checking both sides of the
 *     line it draws.
 */

import { describe, expect, it } from 'vitest';

import { type BuildingId } from '../../../src/sim/buildingData';
import { foundCityAt, payOccasionRiders, realiseItem, refreshCityDerived } from '../../../src/sim/cities';
import { type Command, applyCommand } from '../../../src/sim/commands';
import { commissionFigure, runCommissions } from '../../../src/sim/commissions';
import { greatPersonDef } from '../../../src/sim/greatPeopleData';
import { type Tile, createMap, getTileAt, raiseImprovement } from '../../../src/sim/map';

import {
  type City,
  type GameState,
  addBuilding,
  bumpRevision,
  playerById,
} from '../../../src/sim/state';
import {
  cardBuildsEverywhere,
  cardLimitLifts,
  commissionFulfilledTurn,
  describeCard,
  stripRefs,
} from '../../../src/sim/statecraft';
import {
  explainCardPercentYields,
  windfallPayout,
} from '../../../src/sim/statecraft/evaluator';
import { type CardType, type OrderId, type OrderRarity, orderDef, orderIsDealt } from '../../../src/sim/statecraftData';
import { buildError, gatingTech } from '../../../src/sim/tech';
import { resetVisibility } from '../../../src/sim/visibility';
import { foldTile, yieldContextFor } from '../../../src/sim/yields/hex';
import { foldEmpireRates } from '../../../src/sim/yields/empire';
import { explainCity, foldCity } from '../../../src/sim/yields/town';
import { newGame } from '../newGameHelpers';
import { keepTheRites } from '../statecraftHelpers';
import { evenMeter } from '../meterHelpers';

// --- the bench -----------------------------------------------------------------

/** A blank grassland board, twenty by twelve, with two seats and nothing on it. */
function bench(): GameState {
  const width = 20;
  const height = 12;
  const state = newGame({
    seed: 31,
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

/** A town for a seat, with an empty queue. The first one a seat founds is its capital. */
function town(state: GameState, playerId: number, col: number, row: number, population = 1): City {
  const city = foundCityAt(state, playerId, at(state, col, row));
  city.queue = [];
  city.population = population;
  bumpRevision(state);
  return city;
}

/** Raises a building in a town, as a finished queue row leaves it, with no riders paid. */
function raise(state: GameState, city: City, id: BuildingId): void {
  addBuilding(state, city, id);
  bumpRevision(state);
  refreshCityDerived(state, city);
}

/** Grants a card and seats it, the way `scientific.test.ts` does. */
function slot(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  if (!orderDef(id).commission) sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

/** Takes a card out of its chair and leaves it in the collection. */
function unseat(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  sc.slots = sc.slots.filter((held) => held?.card !== id);
  bumpRevision(state);
}

/** Teaches a seat the technology that opens a building row. */
function learnFor(state: GameState, playerId: number, building: BuildingId): void {
  const tech = gatingTech('building', building);
  expect(tech, `${building} has a technology`).not.toBeNull();
  const player = playerById(state, playerId)!;
  if (!player.techsResearched.includes(tech!)) player.techsResearched.push(tech!);
  bumpRevision(state);
}

/** The percentage one card puts on one voice in one town. */
function percentOn(state: GameState, city: City, id: OrderId, voice: string): number {
  return explainCardPercentYields(state, city)
    .filter((line) => line.card === id && line.yield === voice)
    .reduce((sum, line) => sum + line.percent, 0);
}

/** The words a card prints, with the keyword marks stripped. */
function said(id: OrderId): string[] {
  return describeCard(id).map((clause) => stripRefs(clause.text));
}

// --- the rows --------------------------------------------------------------------

const S8: readonly { id: OrderId; band: number; rarity: OrderRarity; type: CardType; text: string }[] = [
  {
    id: 'theDedications',
    band: 1,
    rarity: 'uncommon',
    type: 'civic',
    text: "Gaining a science building or an empire building grants culture equal to its production cost.",
  },
  {
    id: 'theInvitations',
    band: 2,
    rarity: 'rare',
    type: 'civic',
    text: "The first time you complete each empire building, gain a great scholar.",
  },
  {
    id: 'theSecondSeat',
    band: 3,
    rarity: 'rare',
    type: 'civic',
    text: "You may build a second copy of all empire buildings, while this is active.",
  },
  {
    id: 'theDoctorate',
    band: 3,
    rarity: 'common',
    type: 'civic',
    text: "Gaining a great scholar grants culture equal to eight turns of your culture.",
  },
  {
    id: 'theRoyalAcademies',
    band: 3,
    rarity: 'rare',
    type: 'civic',
    text: "+5% production and culture for each empire building you hold.",
  },
  {
    id: 'theQueenOfCities',
    // Band 4 since the age IV build of 2026-11-27.
    band: 4,
    rarity: 'rare',
    type: 'economic',
    text: "Towns of at least 15 citizens produce 50% more food and production.",
  },
  {
    id: 'theHumanists',
    band: 3,
    rarity: 'common',
    type: 'civic',
    text: "Towns with a Library gain culture equal to a quarter of their science.",
  },
  {
    id: 'theLynxEyedAcademy',
    band: 3,
    rarity: 'uncommon',
    type: 'wildcard',
    // Batch DS6 reworded it; the goal and the reward did not change.
    text: "Goal: hold three Academies. Reward: a great scholar, and Academies gain +5 science and +5 culture.",
  },
];

describe('the rows', () => {
  it('deals the eleven rows with the sheet’s tier, rarity, type and text', () => {
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Royal Readers. It keeps its tier, rarity, text and effect for saves, so
    // the tests below still read it. It has no type and is not dealt.
    for (const { id, band, rarity, type, text } of S8) {
      const def = orderDef(id);
      expect(orderIsDealt(id), id).toBe(true);
      expect(def.deferred, id).toBeUndefined();
      expect(def.retired, id).toBeUndefined();
      expect(def.decks, id).toEqual(['scientific']);
      expect(def.band, id).toBe(band);
      expect(def.rarity, id).toBe(rarity);
      expect(def.type, id).toBe(type);
      expect(def.text, id).toBe(text);
      expect(def.effects.length > 0 || def.commission !== undefined, id).toBe(true);
    }
  });

  it('prints each card in plain words through the describers', () => {
    expect(said('theDedications')).toEqual([
      "completing a building (a science building or an empire building) grants culture equal to the building’s production cost",
    ]);
    expect(said('theInvitations')).toEqual([
      "completing a building (an empire building, the first time you complete each kind) grants a great scholar to call",
    ]);
    expect(said('theSecondSeat')).toEqual([
      "you may build a second copy of each empire building",
    ]);
    expect(said('theDoctorate')).toEqual([
      "gaining a great scholar grants 8 extra turns of culture",
    ]);
    expect(said('theRoyalAcademies')).toEqual([
      "+5% production and +5% culture per empire building you hold",
    ]);
    expect(said('theQueenOfCities')).toEqual([
      "+50% food and +50% production in every city of 15 or more citizens",
    ]);
    expect(said('theHumanists')).toEqual([
      "25% of the science in every city with a Library is gained again as culture",
    ]);
    expect(said('theLynxEyedAcademy')).toEqual([
      "Commission",
      "Goal: hold 3 Academies inside your borders. Reward: a great scholar to call, and +5 science, +5 culture on every hex with an Academy",
    ]);
  });
});

// --- the great people -------------------------------------------------------------

describe('great people', () => {
  it('The Invitations: an empire building completed deals a great scholar to call', () => {
    const state = bench();
    const city = town(state, 0, 4, 5);
    keepTheRites(state);
    slot(state, 0, 'theInvitations');
    const player = playerById(state, 0)!;
    // An ordinary building is not an empire building.
    realiseItem(state, city, { kind: 'building', id: 'granary' });
    expect(player.greatPersonOffer).toBeUndefined();
    // A great house is, built or bought: both go through the one completion
    // routine (the triage's reading 37).
    realiseItem(state, city, { kind: 'building', id: 'forum' });
    const offer = player.greatPersonOffer;
    expect(offer).toBeDefined();
    expect(offer!.options.length).toBeGreaterThan(0);
    for (const id of offer!.options) expect(greatPersonDef(id).family, id).toBe('scholar');
    // No renown changed hands: the offer was dealt outright.
    expect(player.renownPool).toBe(0);
  });

  it('queues a second scholar and permits both recruits before Epic Poetry', () => {
    const state = bench();
    const city = town(state, 0, 4, 5);
    slot(state, 0, 'theInvitations');
    const player = playerById(state, 0)!;
    realiseItem(state, city, { kind: 'building', id: 'forum' });
    const first = player.greatPersonOffer;
    expect(first?.family).toBe('scholar');
    realiseItem(state, city, { kind: 'building', id: 'granary' });
    expect(player.statecraft.waitingGreatPersonFamilies).toBeUndefined();
    realiseItem(state, city, { kind: 'building', id: 'greatArchive' });
    expect(player.greatPersonOffer).toBe(first);
    expect(player.statecraft.waitingGreatPersonFamilies).toEqual(['scholar']);
    expect(applyCommand(state, { type: 'chooseGreatPerson', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    expect(player.greatPersonOffer?.family).toBe('scholar');
    expect(player.statecraft.waitingGreatPersonFamilies).toBeUndefined();
  });

  it('The Doctorate: a great scholar gained pays eight turns of culture, and a general pays nothing', () => {
    const state = bench();
    const capital = town(state, 0, 4, 5);
    raise(state, capital, 'monument');
    slot(state, 0, 'theDoctorate');
    const rate = foldEmpireRates(state, 0).culturePerTurn;
    expect(rate).toBeGreaterThan(0);
    const paid = (family: 'scholar' | 'general') =>
      windfallPayout(state, 0, 'greatPersonGained', 0, 0, { family })
        .grants.filter((grant) => grant.card === 'theDoctorate' && grant.yield === 'culture')
        .reduce((sum, grant) => sum + grant.amount, 0);
    expect(paid('scholar')).toBeCloseTo(8 * rate, 9);
    expect(paid('general')).toBe(0);
    // Paid into the pool through the one seam the moment pays through. The
    // next draft is put out of reach so the pool is not spent on one.
    const player = playerById(state, 0)!;
    player.statecraft.drafts = 29;
    const before = player.culturePool;
    payOccasionRiders(state, player, 'greatPersonGained', undefined, { family: 'scholar' });
    expect(player.culturePool - before).toBeCloseTo(8 * rate, 9);
  });

  it('The Dedications: a science building or an empire building pays its production cost, and a building in both pays once', () => {
    const state = bench();
    const city = town(state, 0, 4, 5, 6);
    slot(state, 0, 'theDedications');
    const culture = (id: BuildingId) =>
      windfallPayout(state, 0, 'buildingCompletion', 0, 0, { building: id, buildingCost: buildingProductionCost(id, state, 0) })
        .grants.filter((grant) => grant.card === 'theDedications')
        .reduce((sum, grant) => sum + grant.amount, 0);
    expect(culture('granary')).toBe(0);
    expect(culture('library')).toBe(buildingProductionCost('library', state, 0));
    expect(culture('forum')).toBe(buildingProductionCost('forum', state, 0));
    // The Alembic is a science building and an empire building: once (the
    // triage's reading 36). It took Chart the Stars' place in 2026-11-27.
    expect(culture('theAlembic')).toBe(buildingProductionCost('theAlembic', state, 0));
    // On the board, through the one completion routine. The next draft is put
    // out of reach so the pool is not spent on one.
    const player = playerById(state, 0)!;
    player.statecraft.drafts = 29;
    const before = player.culturePool;
    realiseItem(state, city, { kind: 'building', id: 'library' });
    expect(player.culturePool - before).toBe(buildingProductionCost('library', state, 0));
  });
});

// --- the great houses -------------------------------------------------------------

describe('the great houses', () => {
  /** Three towns, the Forum standing in the first, and the technologies for two houses. */
  function houses(): { state: GameState; a: City; b: City; c: City } {
    const state = bench();
    const a = town(state, 0, 4, 3);
    const b = town(state, 0, 12, 3);
    const c = town(state, 0, 8, 9);
    learnFor(state, 0, 'forum');
    learnFor(state, 0, 'heroicEpic');
    raise(state, a, 'forum');
    return { state, a, b, c };
  }

  it('The Second Seat: one extra copy in any other town', () => {
    const { state, a, b } = houses();
    expect(buildError(state, 0, 'building', 'forum', b)).toBe(`Forum already stands in ${a.name}`);
    slot(state, 0, 'theSecondSeat');
    expect(cardBuildsEverywhere(state, 0, 'forum')).toBe(true);
    expect(buildError(state, 0, 'building', 'forum', b)).toBeNull();
    // A caller with no town in hand gets the stricter reading.
    expect(buildError(state, 0, 'building', 'forum')).toBe(`Forum already stands in ${a.name}`);
    // And a town never holds two copies of one row.
    raise(state, b, 'forum');
    expect(buildError(state, 0, 'building', 'forum', b)).toBe(`Forum already stands in ${b.name}`);
    b.buildings = b.buildings.filter((row) => row !== 'forum');
    bumpRevision(state);
    // Unseated, the limit is back.
    unseat(state, 0, 'theSecondSeat');
    expect(buildError(state, 0, 'building', 'forum', b)).toBe(`Forum already stands in ${a.name}`);
  });

  it('The Second Seat: one extra copy of each kind, standing or being built', () => {
    const { state, a, b, c } = houses();
    slot(state, 0, 'theSecondSeat');
    raise(state, b, 'university');
    raise(state, c, 'university');
    raise(state, a, 'heroicEpic');
    b.queue = [{ kind: 'building', id: 'forum' }];
    bumpRevision(state);
    // The second Forum is being built in B, so another house may have its second copy.
    // The Forum may not have a third.
    expect(buildError(state, 0, 'building', 'heroicEpic', c)).toBeNull();
    expect(buildError(state, 0, 'building', 'forum', c)).toMatch(/your Order's one extra copy is already standing or being built/);
    // B re-sending its own queue is fine: it is the row being asked about.
    expect(buildError(state, 0, 'building', 'forum', b)).toBeNull();
    // Once it stands, the copy still counts.
    b.queue = [];
    realiseItem(state, b, { kind: 'building', id: 'forum' });
    expect(b.buildings).toContain('forum');
    expect(buildError(state, 0, 'building', 'heroicEpic', c)).toBeNull();
  });

  it('The Second Seat: accepts second copies of different buildings in the same queue', () => {
    const { state, a, b } = houses();
    slot(state, 0, 'theSecondSeat');
    raise(state, b, 'university');
    raise(state, a, 'heroicEpic');
    const send = (queue: BuildingId[]) =>
      applyCommand(state, {
        type: 'setCityProduction',
        playerId: 0,
        cityId: b.id,
        queue: queue.map((id) => ({ kind: 'building', id })),
      } as Command);
    expect(send(['forum']).ok).toBe(true);
    expect(send(['forum', 'heroicEpic']).ok).toBe(true);
    expect(b.queue).toEqual([{ kind: 'building', id: 'forum' }, { kind: 'building', id: 'heroicEpic' }]);
    expect(send(['forum', 'forum']).ok).toBe(false);
    expect(b.queue).toEqual([{ kind: 'building', id: 'forum' }, { kind: 'building', id: 'heroicEpic' }]);
  });

  it('The Royal Academies: +5% production and culture in every town for each empire building held', () => {
    const state = bench();
    const a = town(state, 0, 4, 5);
    const b = town(state, 0, 12, 5);
    slot(state, 0, 'theRoyalAcademies');
    expect(percentOn(state, a, 'theRoyalAcademies', 'production')).toBe(0);
    raise(state, a, 'granary');
    expect(percentOn(state, a, 'theRoyalAcademies', 'production')).toBe(0);
    raise(state, a, 'forum');
    raise(state, b, 'heroicEpic');
    expect(percentOn(state, a, 'theRoyalAcademies', 'production')).toBe(10);
    expect(percentOn(state, b, 'theRoyalAcademies', 'culture')).toBe(10);
    expect(
      explainCardPercentYields(state, b)
        .filter((line) => line.card === 'theRoyalAcademies')
        .every((line) => line.stage === 'empire'),
    ).toBe(true);
  });


  it('The Second Seat: never reaches the Magnum Opus, and Caravanserai Cities still lifts its yard outright', () => {
    const state = bench();
    town(state, 0, 4, 5);
    slot(state, 0, 'theSecondSeat');
    expect(cardLimitLifts(state, 0, 'forum')).toEqual([
      { card: 'theSecondSeat', max: 1 },
    ]);
    expect(cardLimitLifts(state, 0, 'theMagnumOpus')).toEqual([]);
    expect(cardLimitLifts(state, 0, 'granary')).toEqual([]);
  });
});

// --- great cities -------------------------------------------------------------------

describe('great cities', () => {
  it('The Queen of Cities adds half the food and production at fifteen citizens', () => {
    const state = bench();
    const city = town(state, 0, 4, 5, 15);
    const small = town(state, 0, 12, 5, 14);
    slot(state, 0, 'theQueenOfCities');
    expect(percentOn(state, city, 'theQueenOfCities', 'food')).toBe(50);
    expect(percentOn(state, city, 'theQueenOfCities', 'production')).toBe(50);
    expect(percentOn(state, small, 'theQueenOfCities', 'food')).toBe(0);
    expect(percentOn(state, small, 'theQueenOfCities', 'production')).toBe(0);
  });

  it('The Humanists: a Library town gains culture equal to a quarter of its science, and a town without one nothing', () => {
    const state = bench();
    const city = town(state, 0, 4, 5, 6);
    const plain = town(state, 0, 12, 5, 6);
    raise(state, city, 'library');
    raise(state, city, 'university');
    raise(state, plain, 'monument');
    // Two towns of six stand six points under the palace's happiness, and the
    // slope below zero (the ruling of 2026-11-25) would take its share of the
    // town's science at the empire stage, after the card has read it. The card
    // is the subject, so the meter is even.
    evenMeter(state, 0, 'happiness');
    const science = foldCity(state, city).science;
    expect(science).toBeGreaterThan(0);
    slot(state, 0, 'theHumanists');
    const culture = (where: City) =>
      explainCity(state, where)
        .lines.filter((line) => line.source.includes('The Humanists'))
        .reduce((sum, line) => sum + line.culture, 0);
    expect(culture(city)).toBeCloseTo(science / 4, 9);
    expect(culture(plain)).toBe(0);
  });
});

// --- the commission ---------------------------------------------------------------

describe('The Lynx-Eyed Academy', () => {

  it('three Academies grant a scholar and raise the yield of Academy hexes', () => {
    const state = bench();
    keepTheRites(state);
    town(state, 0, 4, 5);
    town(state, 0, 12, 5);
    slot(state, 0, 'theLynxEyedAcademy');
    const sc = playerById(state, 0)!.statecraft;
    // The third Academy can be in another town.
    for (const [col, row] of [
      [5, 5],
      [3, 5],
    ] as const) {
      raiseImprovement(at(state, col, row), 'academy', state.turn);
    }
    bumpRevision(state);
    expect(runCommissions(state), 'two Academies do not complete the commission').toEqual([]);
    raiseImprovement(at(state, 13, 5), 'academy', state.turn);
    bumpRevision(state);

    const academy = at(state, 5, 5);
    const before = foldTile(academy, yieldContextFor(state, 0));
    const reports = runCommissions(state);
    expect(reports).toHaveLength(1);
    expect(reports[0]!.card).toBe('theLynxEyedAcademy');
    expect(reports[0]!.lines.some((line) => line.includes('great scholar'))).toBe(true);
    const after = foldTile(academy, yieldContextFor(state, 0));
    expect(after.science - before.science).toBe(5);
    expect(after.culture - before.culture).toBe(5);
    const offer = playerById(state, 0)!.greatPersonOffer;
    expect(offer).toBeDefined();
    for (const id of offer!.options) expect(greatPersonDef(id).family, id).toBe('scholar');
    expect(commissionFulfilledTurn(sc, 'theLynxEyedAcademy')).toBe(state.turn);
    expect(sc.slots.some((held) => held?.card === 'theLynxEyedAcademy')).toBe(false);
  });

  it('counts the Academies inside the borders, as The Republic of Letters does', () => {
    const state = bench();
    const city = town(state, 0, 6, 5);
    expect(commissionFigure(state, 0, 'academyHexes')).toBe(0);
    const ring = [at(state, 7, 5), at(state, 5, 5)];
    for (const tile of ring) raiseImprovement(tile, 'academy', state.turn);
    bumpRevision(state);
    expect(commissionFigure(state, 0, 'academyHexes')).toBe(2);
    // A hex outside the borders counts for nothing.
    raiseImprovement(at(state, 15, 10), 'academy', state.turn);
    bumpRevision(state);
    expect(commissionFigure(state, 0, 'academyHexes')).toBe(2);
    expect(city.ownerId).toBe(0);
  });
});

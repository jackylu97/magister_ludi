/**
 * **The Tier IV build, group 2** (`docs/plans/tier-four-build-2026-12-27.md`).
 *
 * These cards pay again what another card, rite, belief or building pays, and
 * each one has a limit on where it does. The tests check the limit as well as
 * the pay: which towns count as the largest, which towns are small, and that no
 * two cards multiply each other.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { scoreEffects } from '../../src/ai/value';
import type { BuildingId } from '../../src/sim/buildingData';
import { claimTile, foundCityAt, holdProject, projectCost, refreshCityDerived } from '../../src/sim/cities';
import { raiseImprovement } from '../../src/sim/map';
import { authorityOf, happinessOf } from '../../src/sim/meters';
import { performRiteAt } from '../../src/sim/religion';
import { explainRouteOwnerYieldBetween } from '../../src/sim/routeYields';
import { type City, type GameState, addBuilding, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { describeCard, explainCardCityYields, stripRefs } from '../../src/sim/statecraft';
import { cardTownSize, cityScopeAdmits, countOf } from '../../src/sim/statecraft/evaluator';
import type { CardPaysEffect, DoctrineId, OrderId } from '../../src/sim/statecraftData';
import { cityContext, explainTileYield } from '../../src/sim/yields/hex';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { foldCity } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

function slot(state: GameState, id: string): void {
  const sc = playerById(state, 0)!.statecraft;
  sc.orders.push(id as OrderId);
  sc.slots.push({ card: id as OrderId, sealedUntil: state.turn });
  bumpRevision(state);
}

function hold(state: GameState, id: string): void {
  playerById(state, 0)!.statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

function fulfil(state: GameState, id: string): void {
  const sc = playerById(state, 0)!.statecraft;
  sc.orders.push(id as OrderId);
  sc.commissionsFulfilled = [...(sc.commissionsFulfilled ?? []), { card: id as OrderId, turn: state.turn }];
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, population = 4, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  resize(state, city, population);
  city.queue = [];
  return city;
}

function resize(state: GameState, city: City, population: number): void {
  city.population = population;
  city.largestSize = Math.max(city.largestSize ?? 0, population);
  refreshCityDerived(state, city);
  bumpRevision(state);
}

function raise(state: GameState, city: City, ...ids: string[]): void {
  for (const id of ids) addBuilding(state, city, id as BuildingId);
  refreshCityDerived(state, city);
  bumpRevision(state);
}

/** What the town's cards pay it in one voice, by every line whose source holds the text. */
function cardPay(state: GameState, city: City, text: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.source.includes(text))
    .reduce((sum, line) => sum + line[voice], 0);
}

function religion(
  state: GameState,
  city: City,
  rows: { follower?: string[]; enhancer?: string[] },
  founder = 0,
): number {
  raiseImprovement(at(state, city.col, city.row), 'holySite' as never, state.turn);
  const id = state.religions.length;
  state.religions.push({
    id, founderId: founder, name: `Faith ${id}`, pantheon: [], follower: rows.follower ?? [], enhancer: rows.enhancer ?? [],
    foundedTurn: state.turn, holySite: { col: city.col, row: city.row },
  } as never);
  city.followers = { [id]: city.population };
  bumpRevision(state);
  return id;
}

const FIVE = [[3, 4], [11, 4], [19, 4], [27, 4], [35, 4]] as const;

describe('the four largest towns', () => {
  it('The Hall of Worthies doubles science buildings there, and a town that overtakes another takes its place', () => {
    const state = bareState(44, 20);
    const towns = FIVE.map(([col, row], i) => town(state, col, row, 10 - i));
    for (const city of towns) raise(state, city, 'library');
    const plain = towns.map((city) => foldCity(state, city).science);
    slot(state, 'theHallOfWorthies');
    const gains = () => towns.map((city) => foldCity(state, city).science);
    const first = gains();
    for (let i = 0; i < 4; i++) expect(first[i], `town ${i}`).toBeGreaterThan(plain[i]!);
    expect(first[4]).toBe(plain[4]);
    // The fifth town grows past the fourth. No turn ends in between.
    resize(state, towns[4]!, 8);
    const after = gains();
    const sc = playerById(state, 0)!.statecraft;
    sc.slots.pop();
    bumpRevision(state);
    const bare = gains();
    expect(after.map((science, i) => science > bare[i]!)).toEqual([true, true, true, false, true]);
  });

  it('counts real citizens, and gives a tie to the older town', () => {
    const state = bareState(44, 20);
    const towns = FIVE.map(([col, row]) => town(state, col, row, 6));
    const among = () => towns.map((city) => cityScopeAdmits(state, city, { test: 'amongLargest', most: 4 }));
    expect(among()).toEqual([true, true, true, true, false]);
    slot(state, 'theLustrum');
    expect(among()).toEqual([true, true, true, true, false]);
  });

  it('The Water Boards doubles public works there and nothing else', () => {
    const state = bareState(44, 20);
    const towns = FIVE.map(([col, row], i) => town(state, col, row, 10 - i));
    for (const city of towns) raise(state, city, 'granary', 'watermill', 'monument');
    const plain = towns.map((city) => foldCity(state, city));
    slot(state, 'smallTheWaterBoards');
    const now = towns.map((city) => foldCity(state, city));
    const sum = (bag: (typeof now)[number]): number => bag.food + bag.production + bag.gold + bag.science;
    expect(sum(now[0]!)).toBeGreaterThan(sum(plain[0]!));
    expect(sum(now[4]!)).toBe(sum(plain[4]!));
    expect(now.map((bag) => bag.culture)).toEqual(plain.map((bag) => bag.culture));
  });

  it('The Arte di Calimala counts gold buildings twice there', () => {
    const state = bareState(44, 20);
    const towns = FIVE.map(([col, row], i) => town(state, col, row, 10 - i));
    raise(state, towns[0]!, 'market');
    raise(state, towns[4]!, 'market');
    const gold: CardPaysEffect = {
      kind: 'pays', where: 'city', basis: 'count', count: 'buildingsOfCategory', category: 'gold', within: 'city', to: 'gold', amount: 1,
    };
    const counts = () => [towns[0]!, towns[4]!].map((city) => countOf(state, 0, 'theArteDiCalimala' as OrderId, gold, city));
    expect(counts()).toEqual([1, 1]);
    slot(state, 'theArteDiCalimala');
    expect(counts()).toEqual([2, 1]);
  });
});

describe('rites', () => {
  const riteScience = (state: GameState, city: City): number =>
    cardPay(state, city, 'Omen Reading', 'science');
  const keepRite = (state: GameState, city: City): void => {
    playerById(state, 0)!.faithPool = 100_000;
    performRiteAt(state, playerById(state, 0)!, city, 'omenReading');
    bumpRevision(state);
  };

  it('The Jubilee Year pays a rite three times at 9 citizens, and once at 10', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 9);
    raise(state, city, 'monument', 'library');
    keepRite(state, city);
    const once = riteScience(state, city);
    expect(once).toBeGreaterThan(0);
    slot(state, 'theJubileeYear');
    expect(riteScience(state, city)).toBe(once * 3);
    resize(state, city, 10);
    expect(riteScience(state, city)).toBe(once);
  });

  it('The Ommegang pays twice while the town celebrates, and does not add to The Jubilee Year', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 9);
    raise(state, city, 'monument', 'library');
    keepRite(state, city);
    const once = riteScience(state, city);
    slot(state, 'theOmmegang');
    expect(riteScience(state, city)).toBe(once);
    holdProject(state, city, 'festival', projectCost(state, 0, 'festival'), 0);
    bumpRevision(state);
    expect(riteScience(state, city)).toBe(once * 2);
    slot(state, 'theJubileeYear');
    expect(riteScience(state, city)).toBe(once * 3);
  });
});

describe('The Society of Arts', () => {
  it('doubles a building a charter unlocks, by name or through its technology, and no other', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 6);
    raise(state, city, 'library');
    const plain = foldCity(state, city).science;
    slot(state, 'theSocietyOfArts');
    expect(foldCity(state, city).science).toBe(plain);
    playerById(state, 0)!.charteredBuildings.push('library');
    bumpRevision(state);
    expect(foldCity(state, city).science).toBeGreaterThan(plain);
  });
});

describe('The Holy See', () => {
  it('pays a god twice, and leaves authority alone', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 6);
    playerById(state, 0)!.pantheon.beliefs.push('sacredFire' as never, 'ancestorWorship' as never);
    bumpRevision(state);
    const authority = authorityOf(state, 0);
    expect(cardPay(state, city, 'Sacred Fire', 'production')).toBe(2);
    hold(state, 'theHolySee');
    expect(cardPay(state, city, 'Sacred Fire', 'production')).toBe(4);
    expect(authorityOf(state, 0)).toBe(authority);
  });

  it('pays a follower belief twice, with The Doctors of the Church three times, and leaves happiness alone', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 9);
    religion(state, city, { follower: ['choirs'] });
    const culture = (): number =>
      explainCardCityYields(state, city).reduce((sum, line) => sum + line.culture, 0);
    expect(culture()).toBe(3);
    hold(state, 'theHolySee');
    expect(culture()).toBe(6);
    slot(state, 'smallTheDoctorsOfTheChurch');
    // Three times and not four: the two rules add up.
    expect(culture()).toBe(9);
  });

  it('leaves the happiness of a belief alone, and pays its culture twice', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 9);
    raise(state, city, 'shrine');
    religion(state, city, { follower: ['theQuietHours'] });
    const happiness = happinessOf(state, 0);
    const culture = cardPay(state, city, 'The Quiet Hours', 'culture');
    expect(culture).toBeGreaterThan(0);
    hold(state, 'theHolySee');
    expect(cardPay(state, city, 'The Quiet Hours', 'culture')).toBe(culture * 2);
    expect(happinessOf(state, 0)).toBe(happiness);
  });

  it('pays the enhancer belief twice, and never a follower belief of another empire’s religion', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 9);
    const theirs = town(state, 18, 5, 9, 1);
    religion(state, theirs, { follower: ['choirs'] }, 1);
    religion(state, city, { enhancer: ['theScriptoria'] });
    city.followers = { 0: 9 };
    bumpRevision(state);
    expect(cardPay(state, city, 'Choirs', 'culture')).toBe(3);
    hold(state, 'theHolySee');
    expect(cardPay(state, city, 'Choirs', 'culture')).toBe(3);
    // The founder's belief pays the empire for each faith building of a town
    // that follows.
    city.followers = { 1: 9 };
    raise(state, city, 'shrine');
    expect(explainEmpireLines(state, 0)
      .filter((line) => line.source.includes('Scriptoria'))
      .reduce((sum, line) => sum + line.science, 0)).toBe(2);
  });
});

describe('The Municipal Charters', () => {
  const FOUR = ['theVillageHeadmen', 'theProvincialAssemblies', 'theSettledFrontier', 'theDecapole'];
  const VOICES: readonly Voice[] = ['production', 'gold', 'science', 'culture'];
  const paid = (state: GameState, city: City): number[] => {
    const lines = explainCardCityYields(state, city);
    return VOICES.map((voice) => lines.reduce((sum, line) => sum + line[voice], 0));
  };

  it('adds half to the four cards for small towns, and stops at the tenth citizen', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 9);
    town(state, 9, 5, 9);
    for (const card of FOUR) slot(state, card);
    const plain = paid(state, city);
    expect(plain[2]).toBe(13);
    expect(plain[3]).toBe(4);
    slot(state, 'theMunicipalCharters');
    expect(paid(state, city)).toEqual(plain.map((amount) => amount * 1.5));
    expect(explainCardCityYields(state, city).some((line) => line.source.includes('The Municipal Charters'))).toBe(true);
    resize(state, city, 10);
    expect(paid(state, city)).toEqual([0, 0, 0, 0]);
  });

  it('adds half to a commission’s reward, and reads the real size under The Lustrum', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 9);
    createUnit(state, 0, 'warrior', city.col, city.row);
    fulfil(state, 'theLastRampart');
    expect(paid(state, city)).toEqual([7, 0, 0, 5]);
    slot(state, 'theMunicipalCharters');
    slot(state, 'theLustrum');
    expect(cardTownSize(state, city)).toBe(18);
    expect(paid(state, city)).toEqual([10.5, 0, 0, 7.5]);
    resize(state, city, 10);
    expect(paid(state, city)).toEqual([7, 0, 0, 5]);
  });

  it('leaves hexes, routes, happiness, authority and beliefs alone', () => {
    const state = bareState(24, 12);
    state.wars = [];
    const city = town(state, 5, 5, 6);
    const abroad = town(state, 16, 5, 6, 1);
    playerById(state, 0)!.pantheon.beliefs.push('sacredFire' as never);
    fulfil(state, 'smallTheWorldsFair');
    slot(state, 'theMaraghaObservatory');
    for (const [col, row] of [[5, 4], [6, 4]] as const) {
      claimTile(state, city, at(state, col, row));
      raiseImprovement(at(state, col, row), 'academy', state.turn);
    }
    hold(state, 'theHolySee');
    const read = () => ({
      hex: explainTileYield(at(state, 5, 4), cityContext(state, city)).reduce((sum, line) => sum + line.science, 0),
      route: explainRouteOwnerYieldBetween(state, city, abroad, 'land').reduce((sum, line) => sum + line.gold, 0),
      town: paid(state, city),
      meters: [happinessOf(state, 0), authorityOf(state, 0)],
    });
    const before = read();
    slot(state, 'theMunicipalCharters');
    expect(read()).toEqual(before);
  });
});

describe('the words and the bots', () => {
  it('gives each card of the group clean words and a finite price', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 6);
    raise(state, city, 'library');
    const ctx = valueContext(state, playerById(state, 0)!);
    for (const id of [
      'theHallOfWorthies', 'theArteDiCalimala', 'theMunicipalCharters', 'theJubileeYear',
      'smallTheWaterBoards', 'theOmmegang', 'theSocietyOfArts', 'theHolySee',
    ] as (OrderId | DoctrineId)[]) {
      const words = describeCard(id).map((clause) => stripRefs(clause.text)).join(' ');
      expect(words, id).not.toMatch(/undefined|NaN|\[\[/);
      expect(words.length, id).toBeGreaterThan(0);
    }
    expect(Number.isFinite(scoreEffects([{ kind: 'metaRule', rule: 'beliefYieldsCountTwice', value: 2 }], ctx))).toBe(true);
  });
});

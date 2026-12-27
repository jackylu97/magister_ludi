/**
 * **The Tier IV build, group 1** (`docs/plans/tier-four-build-2026-12-27.md`).
 *
 * Group 1 is data only: new cards, changed cards and cut cards that use the
 * rules the game already has. This file checks the pool of Tier IV, that the
 * cut cards are not dealt, that a bot can price each card, and what the cards
 * pay whose mix of parts no other test covers.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { scoreCard } from '../../src/ai/council';
import { onDraftWorth } from '../../src/ai/value';
import { BUILDING_IDS, isBuildingOfCategory, isWonder } from '../../src/sim/buildingData';
import { type CombatForecast, previewCombat } from '../../src/sim/combat';
import { claimTile, foundCityAt, holdProject, projectCost, refreshCityDerived } from '../../src/sim/cities';
import { GREAT_PERSON_IDS, type GreatPersonId, greatPersonDef } from '../../src/sim/greatPeopleData';
import { greatPersonActAt } from '../../src/sim/greatPeople';
import type { IndependentId } from '../../src/sim/independentData';
import { raiseImprovement } from '../../src/sim/map';
import { authorityOf, explainAuthority, explainHappiness, happinessOf } from '../../src/sim/meters';
import { openPact } from '../../src/sim/pacts';
import { foundReligion, performRiteAt } from '../../src/sim/religion';
import { explainRouteOwnerYieldBetween } from '../../src/sim/routeYields';
import { type City, type GameState, type Unit, addBuilding, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import {
  cardHappiness,
  cardUnitStat,
  describeCard,
  explainCardCityYields,
  explainCardPercentYields,
  stripRefs,
} from '../../src/sim/statecraft';
import { cardTownSize, windfallPayout } from '../../src/sim/statecraft/evaluator';
import {
  type DoctrineId,
  type OrderId,
  DOCTRINE_IDS,
  ORDER_IDS,
  SMALL_SET_ORDER_IDS,
  doctrineDef,
  orderDef,
  orderIsDealt,
} from '../../src/sim/statecraftData';
import { openWar } from '../../src/sim/wars';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { cityContext, explainTileYield } from '../../src/sim/yields/hex';
import { cityYieldPercents, foldCity } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';
const VOICES: readonly Voice[] = ['food', 'production', 'gold', 'science', 'culture', 'faith'];

function slot(state: GameState, id: string): void {
  const sc = playerById(state, 0)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

function hold(state: GameState, id: string): void {
  playerById(state, 0)!.statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

/** Marks a commission as met, so its lasting reward pays. */
function fulfil(state: GameState, id: string): void {
  const sc = playerById(state, 0)!.statecraft;
  const card = id as OrderId;
  sc.orders.push(card);
  sc.commissionsFulfilled = [...(sc.commissionsFulfilled ?? []), { card, turn: state.turn }];
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, population = 4, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

function raise(state: GameState, city: City, ...ids: Parameters<typeof addBuilding>[2][]): void {
  for (const id of ids) addBuilding(state, city, id);
  refreshCityDerived(state, city);
  bumpRevision(state);
}

function pays(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

function percent(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardPercentYields(state, city)
    .filter((line) => line.card === card && line.yield === voice)
    .reduce((sum, line) => sum + line.percent, 0);
}

/** What a card, by its printed name, adds to the whole empire in one yield. */
function empirePays(state: GameState, name: string, voice: 'gold' | 'science' | 'culture' | 'faith'): number {
  return explainEmpireLines(state, 0)
    .filter((line) => line.source.includes(name))
    .reduce((sum, line) => sum + line[voice], 0);
}

function happinessFrom(state: GameState, card: string): number {
  return cardHappiness(state, 0)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line.amount, 0);
}

/** An independent town on the board where seat 0 has this many envoys. */
function court(state: GameState, col: number, row: number, id: string, envoys: number): void {
  const city = town(state, col, row, 3, 1);
  (state.independents ??= []).push({
    seat: 1,
    cityId: city.id,
    row: id as IndependentId,
    age: 1,
    courts: [{ by: 0, quests: envoys }],
  });
  bumpRevision(state);
}

/** Founds a religion for seat 0 with this town as its holy city. */
function religionAt(state: GameState, city: City): number {
  const player = playerById(state, 0)!;
  player.pantheon.beliefs.push('keeperOfTheHearth' as never);
  const religion = foundReligion(state, player);
  city.followers = { [religion.id]: city.population };
  bumpRevision(state);
  return religion.id;
}

/** The strength this card's lines add to the attacker of this blow. */
function attackLines(state: GameState, attacker: Unit, foe: Unit): CombatForecast['attackerLines'] {
  const plan = previewCombat(state, attacker.id, { col: foe.col, row: foe.row });
  if (!plan.ok) throw new Error(plan.error);
  return plan.attackerLines;
}

const ALL = [...ORDER_IDS, ...SMALL_SET_ORDER_IDS].filter((id) => orderDef(id).small === true && orderIsDealt(id));
const TIER_FOUR = ALL.filter((id) => orderDef(id).band <= 4 && (orderDef(id).lastBand ?? orderDef(id).band) >= 4);

describe('the Tier IV pool', () => {
  /**
   * The table of pools in the build list: common, uncommon and rare.
   */
  const TARGET: Record<string, [number, number, number]> = {
    commerce: [7, 4, 3],
    scientific: [7, 5, 3],
    expansionist: [7, 5, 2],
    dominion: [7, 4, 3],
    devotion: [6, 6, 2],
    magisterial: [6, 4, 2],
    none: [3, 2, 4],
    shared: [0, 6, 0],
  };
  it('holds the cards of the table', () => {
    const pool: Record<string, number[]> = {};
    for (const id of TIER_FOUR) {
      const { decks, rarity } = orderDef(id);
      const shelf = decks.length === 0 ? 'none' : decks.length === 2 ? 'shared' : decks[0]!;
      const row = (pool[shelf] ??= [0, 0, 0]);
      row[['common', 'uncommon', 'rare'].indexOf(rarity)]! += 1;
    }
    expect(pool).toEqual(TARGET);
  });

  it('holds 30 Doctrines: 26, less eight cuts, and twelve new', () => {
    const live = DOCTRINE_IDS.filter((id) => doctrineDef(id).band === 4 && doctrineDef(id).retired !== true);
    expect(live).toHaveLength(30);
    for (const id of ['thePaxOttomana', 'theMandateOfHeaven', 'thePeaceOfWestphalia', 'theImmortalsDoctrine',
      'theHolySee', 'theMarshalsOfTheEmpire', 'theConcertOfEurope', 'theEstatesGeneral', 'theCommendams', 'theHouseOfSalomon']) {
      expect(live, id).toContain(id);
    }
  });

  it('gives each card words, one name, and a finite price for a bot', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 12);
    town(state, 14, 5, 3);
    raise(state, city, 'library');
    const player = playerById(state, 0)!;
    const ctx = valueContext(state, player);
    for (const id of TIER_FOUR) {
      const words = describeCard(id).map((clause) => stripRefs(clause.text)).join(' ');
      expect(words.length, id).toBeGreaterThan(0);
      expect(words, id).not.toMatch(/undefined|NaN|\[\[/);
      expect(Number.isFinite(scoreCard(player, id, ctx)), id).toBe(true);
      expect(Number.isFinite(onDraftWorth(id, ctx)), id).toBe(true);
    }
    expect(new Set(ALL.map((id) => orderDef(id).name)).size).toBe(ALL.length);
  });

  it('deals none of the cut cards, and deals The Nine Jewels to every deck', () => {
    const names = new Set(ALL.map((id) => orderDef(id).name));
    for (const name of [
      'The Deposit Banks', 'The Gold Florin', 'The Age of Improvement', 'The Varangian Guard',
      'The Divine Proportion', 'The Immortals', 'The Second Summons', 'The Charter of Liberties',
      'The Republic of Letters',
    ]) expect(names.has(name), name).toBe(false);
    const jewels = TIER_FOUR.filter((id) => orderDef(id).name === 'The Nine Jewels');
    expect(jewels.map((id) => orderDef(id).decks)).toEqual([[]]);
  });
});

describe('trade and gold', () => {
  it('The Factors pays the empire the science and the capital the food, for each post', () => {
    const state = bareState(24, 12);
    state.wars = [];
    const capital = town(state, 5, 5);
    const second = town(state, 12, 5);
    const abroad = town(state, 19, 5, 4, 1);
    slot(state, 'theFactors');
    state.turn = 60;
    for (const city of [second, abroad]) city.posts = [{ by: 0, since: 1 }];
    bumpRevision(state);
    expect(empirePays(state, 'The Factors', 'science')).toBe(8);
    expect(pays(state, capital, 'theFactors', 'food')).toBe(8);
    expect(pays(state, second, 'theFactors', 'food')).toBe(0);
  });

  it('The Sinews of War adds 1 strength for each whole 1,000 gold, to military units', () => {
    const state = bareState(24, 12);
    town(state, 5, 5);
    openWar(state, 0, 1);
    const soldier = createUnit(state, 0, 'warrior', 10, 5);
    const foe = createUnit(state, 1, 'warrior', 11, 5);
    slot(state, 'theSinewsOfWar');
    const strength = (gold: number): number => {
      playerById(state, 0)!.gold = gold;
      bumpRevision(state);
      return attackLines(state, soldier, foe)
        .filter((line) => line.source.includes('The Sinews of War'))
        .reduce((sum, line) => sum + line.amount, 0);
    };
    expect([999, 1_000, 2_999, 3_000].map(strength)).toEqual([0, 1, 2, 3]);
  });

  it('The World’s Fair pays each route to another empire a flat sum, and a route at home nothing', () => {
    const state = bareState(24, 12);
    state.wars = [];
    const from = town(state, 3, 5);
    const home = town(state, 10, 9);
    const abroad = town(state, 16, 5, 4, 1);
    fulfil(state, 'smallTheWorldsFair');
    const paid = (to: City) =>
      explainRouteOwnerYieldBetween(state, from, to, 'land').filter((line) => line.card === 'smallTheWorldsFair');
    expect(paid(abroad)).toHaveLength(1);
    expect(paid(abroad)[0]).toMatchObject({ gold: 4, science: 4, culture: 4 });
    expect(paid(home)).toEqual([]);
  });
});

describe('scholars and army', () => {
  it('The Endowed Chairs pays a town for each empire building it holds', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    const other = town(state, 14, 5);
    slot(state, 'theEndowedChairs');
    expect(happinessFrom(state, 'theEndowedChairs')).toBe(0);
    raise(state, city, 'heroicEpic', 'greatArchive');
    expect(pays(state, city, 'theEndowedChairs', 'science')).toBe(24);
    expect(happinessFrom(state, 'theEndowedChairs')).toBe(8);
    expect(pays(state, other, 'theEndowedChairs', 'science')).toBe(0);
  });

  it('The Balloon Corps gives every unit sight and movement, a worker too', () => {
    const state = bareState();
    town(state, 5, 5);
    slot(state, 'theBalloonCorps');
    for (const type of ['warrior', 'worker'] as const) {
      const unit = createUnit(state, 0, type, 8, 5);
      expect([cardUnitStat(state, unit, 'sight'), cardUnitStat(state, unit, 'movement')], type).toEqual([2, 1]);
    }
  });

  it('The Maragha Observatory triples an Academy beside another, and not one alone', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    const raiseAt = (col: number, row: number) => {
      claimTile(state, city, at(state, col, row));
      raiseImprovement(at(state, col, row), 'academy', state.turn);
      bumpRevision(state);
    };
    slot(state, 'theMaraghaObservatory');
    raiseAt(5, 4);
    const science = (): number =>
      explainTileYield(at(state, 5, 4), cityContext(state, city)).reduce((sum, line) => sum + line.science, 0);
    const alone = science();
    expect(alone).toBeGreaterThan(0);
    raiseAt(6, 4);
    expect(science()).toBe(alone * 3);
  });

  it('The Trace Italienne takes nothing from a unit outside your borders', () => {
    expect(doctrineDef('theTraceItalienne' as DoctrineId).effects).toEqual([
      { kind: 'cityStat', stat: 'defense', amount: 10 },
      { kind: 'combatLine', amount: 4, side: 'both', when: { test: 'ownTerritory' } },
    ]);
  });
});

describe('towns and citizens', () => {
  it('The Great Theatres pays 1 culture for each citizen, from 12 citizens', () => {
    const state = bareState(24, 12);
    const large = town(state, 5, 5, 12);
    const small = town(state, 14, 5, 11);
    slot(state, 'theGreatTheatres');
    expect(pays(state, large, 'theGreatTheatres', 'culture')).toBe(12);
    expect(pays(state, small, 'theGreatTheatres', 'culture')).toBe(0);
  });

  /**
   * The rule sits inside a condition on the number of towns, and the count of
   * towns is itself a reading that cards change. This checks that the two do not
   * read each other in a loop.
   */
  it('The Lustrum doubles the citizens at six towns, and stops at seven', () => {
    const state = bareState(40, 20);
    const spots = [[3, 4], [10, 4], [17, 4], [24, 4], [31, 4], [3, 14]] as const;
    const towns = spots.map(([col, row]) => town(state, col, row, 7));
    slot(state, 'theLustrum');
    slot(state, 'theGreatTheatres');
    expect(towns.map((city) => cardTownSize(state, city))).toEqual([14, 14, 14, 14, 14, 14]);
    expect(pays(state, towns[0]!, 'theGreatTheatres', 'culture')).toBe(14);
    const seventh = town(state, 10, 14, 7);
    expect([...towns, seventh].map((city) => cardTownSize(state, city))).toEqual([7, 7, 7, 7, 7, 7, 7]);
    expect(pays(state, towns[0]!, 'theGreatTheatres', 'culture')).toBe(0);
  });

  it('The Lustrum keeps its limit of six towns under The Municipal Charters', () => {
    const state = bareState(40, 20);
    const spots = [[3, 4], [10, 4], [17, 4], [24, 4], [31, 4], [3, 14]] as const;
    const first = spots.map(([col, row]) => town(state, col, row, 7))[0]!;
    slot(state, 'theLustrum');
    slot(state, 'theMunicipalCharters');
    expect(cardTownSize(state, first)).toBe(14);
  });

  it('The Glebe Lands takes 15% off what a town demands while it keeps a rite', () => {
    const state = bareState(24, 12);
    const devout = town(state, 5, 5, 8);
    const plain = town(state, 14, 5, 8);
    playerById(state, 0)!.faithPool = 100_000;
    performRiteAt(state, playerById(state, 0)!, devout, 'omenReading');
    bumpRevision(state);
    const before = happinessOf(state, 0);
    // What a town's citizens cost, read off the happiness ledger.
    const demand = (city: City): number =>
      explainHappiness(state, 0)
        .filter((line) => line.part === 'cost' && line.source.startsWith(`${city.name} · `) && line.source.includes('citizens'))
        .reduce((sum, line) => sum - line.value, 0);
    const was = [demand(devout), demand(plain)];
    slot(state, 'theGlebeLands');
    expect(demand(devout)).toBeCloseTo(was[0]! * 0.85, 8);
    expect(demand(plain)).toBe(was[1]);
    expect(happinessOf(state, 0)).toBeGreaterThan(before);
  });

  it('The Palace Quarter adds 40% to the buildings of the capital alone', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    for (const city of [capital, second]) raise(state, city, 'library', 'university');
    const was = [capital, second].map((city) => foldCity(state, city).science);
    slot(state, 'thePalaceQuarter');
    expect(foldCity(state, capital).science).toBeGreaterThan(was[0]!);
    expect(foldCity(state, capital).science).toBeLessThan(was[0]! * 1.4 + 1);
    expect(foldCity(state, second).science).toBe(was[1]);
  });
});

describe('war', () => {
  it('Commission: The Last Rampart pays a garrisoned town alone', () => {
    const state = bareState(24, 12);
    const held = town(state, 5, 5);
    const empty = town(state, 14, 5);
    createUnit(state, 0, 'warrior', held.col, held.row);
    fulfil(state, 'theLastRampart');
    expect([pays(state, held, 'theLastRampart', 'production'), pays(state, held, 'theLastRampart', 'culture')]).toEqual([7, 5]);
    expect(pays(state, empty, 'theLastRampart', 'production')).toBe(0);
  });

  it('The Grand Army pays the capital for each town with a garrison, and once for two units', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    slot(state, 'smallTheGrandArmy');
    createUnit(state, 0, 'warrior', second.col, second.row);
    createUnit(state, 0, 'archer', second.col, second.row);
    createUnit(state, 0, 'warrior', 9, 9);
    bumpRevision(state);
    expect(pays(state, capital, 'smallTheGrandArmy', 'science')).toBe(9);
    createUnit(state, 0, 'warrior', capital.col, capital.row);
    bumpRevision(state);
    expect(pays(state, capital, 'smallTheGrandArmy', 'culture')).toBe(18);
    expect(pays(state, second, 'smallTheGrandArmy', 'culture')).toBe(0);
  });

  it('The Annexed Provinces pays the capital 6% for each captured town, with no limit', () => {
    const state = bareState(40, 20);
    const capital = town(state, 3, 4);
    const taken = [[10, 4], [17, 4], [24, 4], [31, 4], [3, 14], [10, 14]].map(([col, row]) => town(state, col!, row!));
    for (const city of taken) city.captured = true;
    bumpRevision(state);
    slot(state, 'smallTheAnnexedProvinces');
    expect(percent(state, capital, 'smallTheAnnexedProvinces', 'science')).toBe(36);
    expect(percent(state, capital, 'smallTheAnnexedProvinces', 'culture')).toBe(36);
    expect(percent(state, taken[0]!, 'smallTheAnnexedProvinces', 'science')).toBe(0);
  });

  it('The Marshalate gives every unit +4 strength for three turns, and a second act starts them again', () => {
    const state = bareState(24, 12);
    const player = playerById(state, 0)!;
    town(state, 5, 5);
    openWar(state, 0, 1);
    // Far from the general, so the act's own strength does not reach it.
    const soldier = createUnit(state, 0, 'warrior', 18, 5);
    const foe = createUnit(state, 1, 'warrior', 19, 5);
    slot(state, 'smallTheMarshalate');
    const strength = (): number =>
      attackLines(state, soldier, foe)
        .filter((line) => line.source.includes('The Marshalate'))
        .reduce((sum, line) => sum + line.amount, 0);
    const act = (family: 'general' | 'scholar'): void => {
      const person = GREAT_PERSON_IDS.find((id: GreatPersonId) => greatPersonDef(id).family === family)!;
      const unit = createUnit(state, 0, 'greatPerson', 5, 5, person);
      greatPersonActAt(state, player, unit);
      bumpRevision(state);
    };
    act('scholar');
    expect(strength()).toBe(0);
    act('general');
    expect(strength()).toBe(4);
    act('general');
    expect(strength()).toBe(4);
    state.turn += 2;
    bumpRevision(state);
    expect(strength()).toBe(4);
    // An act on the last turn starts the three turns again.
    act('general');
    expect(strength()).toBe(4);
    state.turn += 2;
    bumpRevision(state);
    expect(strength()).toBe(4);
    state.turn += 1;
    bumpRevision(state);
    expect(strength()).toBe(0);
  });

  it('The Scorched Earth grants 100 science and 100 culture for a pillaged hex', () => {
    const state = bareState();
    town(state, 5, 5);
    slot(state, 'theScorchedEarth');
    const grants = windfallPayout(state, 0, 'pillage').grants.filter((row) => row.card === 'theScorchedEarth');
    expect(grants.map((row) => [row.yield, row.amount])).toEqual([['science', 100], ['culture', 100]]);
  });

  it('The Pax Ottomana pays a captured town 50%, and stops with a war', () => {
    const state = bareState(24, 12);
    const home = town(state, 5, 5);
    const taken = town(state, 14, 5);
    taken.captured = true;
    state.wars = [];
    bumpRevision(state);
    hold(state, 'thePaxOttomana');
    const shown = (city: City) => VOICES.map((voice) => percent(state, city, 'thePaxOttomana', voice));
    expect(shown(taken)).toEqual([50, 50, 50, 50, 50, 50]);
    expect(shown(home)).toEqual([0, 0, 0, 0, 0, 0]);
    openWar(state, 0, 1);
    bumpRevision(state);
    expect(shown(taken)).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe('faith', () => {
  it('The Bishops’ Granges pays the empire the gold and the capital the production', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    slot(state, 'theBishopsGranges');
    playerById(state, 0)!.buildingsBoughtWithFaith = 3;
    bumpRevision(state);
    expect(empirePays(state, 'The Bishops', 'gold')).toBe(24);
    expect(pays(state, capital, 'theBishopsGranges', 'production')).toBe(24);
    expect(pays(state, second, 'theBishopsGranges', 'production')).toBe(0);
  });

  it('The Mission Colleges and The Reductions count what is abroad', () => {
    const state = bareState(24, 12);
    const home = town(state, 5, 5);
    const abroad = town(state, 18, 5, 4, 1);
    const faith = religionAt(state, home);
    slot(state, 'theMissionColleges');
    slot(state, 'theReductions');
    const authority = (): number =>
      explainAuthority(state, 0)
        .filter((line) => line.source.includes('The Reductions'))
        .reduce((sum, line) => sum + line.value, 0);
    expect([happinessFrom(state, 'theReductions'), authority()]).toEqual([0, 0]);
    abroad.missions = [{ by: 0, religion: faith, opensTurn: state.turn }];
    abroad.followers = { [faith]: abroad.population };
    bumpRevision(state);
    expect(empirePays(state, 'The Mission Colleges', 'science')).toBe(12);
    expect([happinessFrom(state, 'theReductions'), authority()]).toEqual([3, 1]);
  });

  it('The Prince-Bishops doubles faith buildings in a devout town of 12 citizens alone', () => {
    const state = bareState(24, 12);
    const large = town(state, 5, 5, 12);
    const small = town(state, 14, 5, 11);
    const faith = religionAt(state, large);
    small.followers = { [faith]: small.population };
    for (const city of [large, small]) raise(state, city, 'shrine', 'temple');
    const was = [large, small].map((city) => foldCity(state, city).faith);
    slot(state, 'smallThePrinceBishops');
    expect(foldCity(state, large).faith).toBeGreaterThan(was[0]!);
    expect(foldCity(state, small).faith).toBe(was[1]);
    large.followers = {};
    refreshCityDerived(state, large);
    bumpRevision(state);
    expect(percent(state, large, 'smallThePrinceBishops', 'faith')).toBe(0);
  });

  it('The Mandate of Heaven adds 1% for each spare point of either kind', () => {
    const state = bareState();
    const city = town(state, 5, 5, 1);
    slot(state, 'theYearOfGames');
    hold(state, 'theMandateOfHeaven');
    const spare = Math.max(0, Math.floor(happinessOf(state, 0))) + Math.max(0, Math.floor(authorityOf(state, 0)));
    expect(spare).toBeGreaterThan(0);
    const shown = (voice: Voice): number =>
      cityYieldPercents(state, city)
        .filter((line) => line.yield === voice && line.source.includes('The Mandate of Heaven'))
        .reduce((sum, line) => sum + line.percent, 0);
    expect(shown('science')).toBe(spare);
    expect(shown('culture')).toBe(spare);
    expect(shown('gold')).toBe(0);
  });
});

describe('the court and the council', () => {
  it('The Carnival pays a town that celebrates', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    const other = town(state, 14, 5);
    slot(state, 'theCarnival');
    expect(pays(state, city, 'theCarnival', 'culture')).toBe(0);
    holdProject(state, city, 'festival', projectCost(state, 0, 'festival'), 0);
    bumpRevision(state);
    expect([pays(state, city, 'theCarnival', 'culture'), pays(state, city, 'theCarnival', 'gold')]).toEqual([10, 6]);
    expect(pays(state, other, 'theCarnival', 'culture')).toBe(0);
  });

  it('The Hall of Minutes counts the seated cards, itself included', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    slot(state, 'theHallOfMinutes');
    slot(state, 'theYearOfGames');
    expect(pays(state, capital, 'theHallOfMinutes', 'science')).toBe(12);
    expect(pays(state, capital, 'theHallOfMinutes', 'production')).toBe(12);
  });

  it('The Palace of Audiences pays for an ally, and not for a friend', () => {
    const state = bareState(24, 12);
    state.wars = [];
    const capital = town(state, 5, 5);
    slot(state, 'thePalaceOfAudiences');
    const pact = openPact(state, 0, 1);
    bumpRevision(state);
    expect(pays(state, capital, 'thePalaceOfAudiences', 'culture')).toBe(0);
    pact.alliance = 'trade';
    bumpRevision(state);
    expect(pays(state, capital, 'thePalaceOfAudiences', 'culture')).toBe(20);
    expect(pays(state, capital, 'thePalaceOfAudiences', 'science')).toBe(20);
  });

  it('The Crown of Cities counts a wonder that is also a culture building once', () => {
    const both = BUILDING_IDS.find((id) => isWonder(id) && isBuildingOfCategory(id, 'culture'));
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    raise(state, capital, 'monument', 'pyramids');
    raise(state, second, 'monument', 'stonehenge');
    slot(state, 'theCrownOfCities');
    expect(percent(state, capital, 'theCrownOfCities', 'culture')).toBe(8);
    expect(percent(state, capital, 'theCrownOfCities', 'production')).toBe(8);
    expect(percent(state, second, 'theCrownOfCities', 'culture')).toBe(0);
    expect(both).toBeDefined();
    raise(state, capital, both!);
    expect(percent(state, capital, 'theCrownOfCities', 'culture')).toBe(12);
  });

  it('Commission: The Ideal City pays the marked town 50%, under its new id', () => {
    const state = bareState(24, 12);
    const marked = town(state, 5, 5);
    const other = town(state, 14, 5);
    marked.markedBy = [{ card: 'smallTheIdealCity' as OrderId, owner: 0 }];
    fulfil(state, 'smallTheIdealCity');
    const shown = (city: City) =>
      (['culture', 'science', 'production', 'gold'] as const).map((voice) => percent(state, city, 'smallTheIdealCity', voice));
    expect(shown(marked)).toEqual([50, 50, 50, 0]);
    expect(shown(other)).toEqual([0, 0, 0, 0]);
  });

  it('The Polymath’s Study pays the capital 5% for each deck', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    slot(state, 'smallThePolymathsStudy');
    slot(state, 'theGovernors');
    slot(state, 'theYearOfGames');
    // Magisterial, Dominion, and the cards of no deck as one more.
    expect(percent(state, capital, 'smallThePolymathsStudy', 'science')).toBe(15);
    expect(percent(state, capital, 'smallThePolymathsStudy', 'production')).toBe(15);
    expect(percent(state, second, 'smallThePolymathsStudy', 'science')).toBe(0);
  });

  /** No other row pays a counted percentage of food, so the food is also read off the town's total. */
  it('The Peace of Westphalia adds 2% to every yield of the capital for each envoy, food included', () => {
    const state = bareState(40, 12);
    state.wars = [];
    const capital = town(state, 5, 5, 6);
    const second = town(state, 14, 5, 6);
    court(state, 22, 5, 'kilwa', 15);
    court(state, 30, 5, 'malacca', 10);
    const base = foldCity(state, capital);
    hold(state, 'thePeaceOfWestphalia');
    expect(VOICES.map((voice) => percent(state, capital, 'thePeaceOfWestphalia', voice))).toEqual([50, 50, 50, 50, 50, 50]);
    expect(VOICES.map((voice) => percent(state, second, 'thePeaceOfWestphalia', voice))).toEqual([0, 0, 0, 0, 0, 0]);
    const paid = foldCity(state, capital);
    expect(base.food).toBeGreaterThan(4);
    expect(paid.food).toBeCloseTo(base.food * 1.5, 8);
    expect(paid.production).toBeCloseTo(base.production * 1.5, 8);
  });

  it('The Immortals, as a Doctrine, counts a legacy twice', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    // Virgil's legacy: +2 culture in every town.
    playerById(state, 0)!.legacies.push({ id: 'virgil' as GreatPersonId, age: 2 });
    bumpRevision(state);
    expect(pays(state, city, 'virgil', 'culture')).toBe(2);
    hold(state, 'theImmortalsDoctrine');
    expect(pays(state, city, 'virgil', 'culture')).toBe(4);
  });
});

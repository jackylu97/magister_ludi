/**
 * **The Tier III build, group 2** (`docs/plans/tier-three-build-2026-12-27.md`).
 *
 * Group 2 adds counts, scopes and filters to rules the game already has. Each
 * test plays one card's own text, with the case that must not pay beside the
 * case that must. The Directorate of Arms is tested in
 * `test/sim/decks/scientificDoctrines.test.ts`.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { scoreEffects } from '../../src/ai/value';
import { claimTile, foundCityAt, payOccasionRiders, refreshCityDerived } from '../../src/sim/cities';
import { commissionFigure } from '../../src/sim/commissions';
import { GREAT_PERSON_IDS, greatPersonDef } from '../../src/sim/greatPeopleData';
import { greatPersonActAt, postsOpenedByAct } from '../../src/sim/greatPeople';
import type { IndependentId } from '../../src/sim/independentData';
import { raiseImprovement } from '../../src/sim/map';
import { openPact } from '../../src/sim/pacts';
import { writeEstablishedPost } from '../../src/sim/posts';
import { explainRerollCost, performRiteAt, sayRiteOverRealm, settleKeptRites } from '../../src/sim/religion';
import { RELIGION } from '../../src/sim/religionData';
import { cityHoldsPost, postTermTurns } from '../../src/sim/routes';
import { explainRouteOwnerYieldBetween } from '../../src/sim/routeYields';
import { type City, type GameState, type Unit, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { describeCard, explainCardCityYields, stripRefs } from '../../src/sim/statecraft';
import { drawOrderOffer, orderRarityBase, rarityOdds } from '../../src/sim/statecraft/draft';
import {
  buildingProductionBonusMatches,
  cardUpkeepRebateLines,
  countOf,
  effectsOfKind,
  windfallPayout,
} from '../../src/sim/statecraft/evaluator';
import { type CardId, type DoctrineId, type OrderId, STATECRAFT, doctrineDef, orderDef } from '../../src/sim/statecraftData';
import { runPostEstablishments } from '../../src/sim/trade';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { at, bareState } from './improvementHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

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

function town(state: GameState, col: number, row: number, population = 4, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

function pays(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

function route(state: GameState, from: City, to: City, card: string): Record<Voice, number> {
  const total = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
  for (const line of explainRouteOwnerYieldBetween(state, from, to, 'land')) {
    if (line.card !== card) continue;
    for (const voice of Object.keys(total) as Voice[]) total[voice] += line[voice];
  }
  return total;
}

function merchant(state: GameState, col: number, row: number): Unit {
  const id = GREAT_PERSON_IDS.find((person) => greatPersonDef(person).family === 'merchant')!;
  const unit = createUnit(state, 0, 'greatPerson', col, row, id);
  bumpRevision(state);
  return unit;
}

const words = (id: string): string => describeCard(id as CardId).map((clause) => stripRefs(clause.text)).join('; ');

describe('the counts', () => {
  it('The Damask Looms pays for each copy after the first of each luxury', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    slot(state, 'theDamaskLooms');
    const effect = orderDef('theDamaskLooms' as OrderId).effects[0]!;
    const extra = () => countOf(state, 0, 'theDamaskLooms' as CardId, effect as never);
    const vines = [[5, 4], [4, 5], [6, 5], [5, 6]] as const;
    const seen: number[] = [];
    for (const [col, row] of vines) {
      const tile = at(state, col, row);
      claimTile(state, city, tile);
      tile.resource = 'wine';
      raiseImprovement(tile, 'plantation', state.turn);
      bumpRevision(state);
      seen.push(extra());
    }
    expect(seen).toEqual([0, 1, 2, 3]);
    const paid = explainEmpireLines(state, 0).filter((line) => line.source.includes('The Damask Looms'));
    expect(paid.reduce((sum, line) => sum + line.gold, 0)).toBe(12);
    expect(paid.reduce((sum, line) => sum + line.science, 0)).toBe(6);
    // A second kind with one copy adds nothing.
    const silk = at(state, 4, 4);
    claimTile(state, city, silk);
    silk.resource = 'silk';
    raiseImprovement(silk, 'plantation', state.turn);
    bumpRevision(state);
    expect(extra()).toBe(3);
  });

  it('The Tribute Bearers pays the capital for each independent town you are the patron of', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    slot(state, 'theTributeBearers');
    const court = (row: string, patron: number) =>
      ({ seat: 1, cityId: -1, row: row as IndependentId, age: 1, patron, courts: [] });
    state.independents = [court('kilwa', 0), court('malacca', 1)];
    bumpRevision(state);
    expect(pays(state, capital, 'theTributeBearers', 'science')).toBe(8);
    expect(pays(state, capital, 'theTributeBearers', 'culture')).toBe(8);
    expect(pays(state, second, 'theTributeBearers', 'science')).toBe(0);
    state.independents[1]!.patron = 0;
    bumpRevision(state);
    expect(pays(state, capital, 'theTributeBearers', 'science')).toBe(16);
  });

  it('Commission: The Eagles Abroad counts military units on ground you do not own', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    town(state, 18, 5, 4, 1);
    createUnit(state, 0, 'warrior', city.col, city.row);
    createUnit(state, 0, 'worker', 12, 5);
    createUnit(state, 1, 'warrior', 11, 5);
    bumpRevision(state);
    expect(commissionFigure(state, 0, 'unitsAbroad')).toBe(0);
    createUnit(state, 0, 'warrior', 12, 6);
    createUnit(state, 0, 'archer', 18, 4);
    bumpRevision(state);
    expect(commissionFigure(state, 0, 'unitsAbroad')).toBe(2);
    const spec = orderDef('theEaglesAbroad' as OrderId).commission!;
    expect(spec.goals).toEqual([{ kind: 'reached', figure: 'unitsAbroad', count: 8 }]);
  });
});

describe('the trade routes', () => {
  it('The Paper Road pays a route to an ally, and not to a friend', () => {
    const state = bareState(24, 12);
    state.wars = [];
    const from = town(state, 3, 5);
    const home = town(state, 10, 9);
    const abroad = town(state, 16, 5, 4, 1);
    slot(state, 'thePaperRoad');
    expect(route(state, from, abroad, 'thePaperRoad').science).toBe(0);
    const pact = openPact(state, 0, 1);
    bumpRevision(state);
    expect(route(state, from, abroad, 'thePaperRoad').science).toBe(0);
    pact.alliance = 'trade';
    bumpRevision(state);
    expect(route(state, from, abroad, 'thePaperRoad')).toMatchObject({ science: 6, gold: 4 });
    expect(route(state, from, home, 'thePaperRoad').science).toBe(0);
  });

  it('The Paiza pays a route of 12 hexes, and not one of 11', () => {
    const state = bareState(40, 12);
    const from = town(state, 3, 5);
    const near = town(state, 14, 5, 4, 1);
    const far = town(state, 15, 9, 4, 1);
    slot(state, 'thePaiza');
    expect(route(state, from, near, 'thePaiza')).toMatchObject({ science: 0, gold: 0 });
    expect(route(state, from, far, 'thePaiza')).toMatchObject({ science: 4, gold: 6 });
  });
});

describe('trading posts', () => {
  it('The Silk Caravans pays when a route makes the post, and not for a post from a reward', () => {
    const state = bareState(24, 12);
    const player = playerById(state, 0)!;
    const home = town(state, 5, 5);
    const abroad = town(state, 14, 5, 4, 1);
    state.turn = 60;
    slot(state, 'theSilkCaravans');
    let gold = player.gold;
    writeEstablishedPost(state, abroad, 0);
    expect(player.gold).toBe(gold);
    // The sweep of the turn a route's post ends its term.
    home.posts = [{ by: 0, since: state.turn - postTermTurns() }];
    bumpRevision(state);
    gold = player.gold;
    runPostEstablishments(state);
    expect(player.gold - gold).toBe(150);
    const payout = windfallPayout(state, 0, 'postEstablished', 0, 0, { byRoute: true });
    expect(payout.grants.map((row) => [row.yield, row.amount])).toEqual([['gold', 150], ['culture', 150]]);
    // The next turn pays nothing for the same post.
    state.turn += 1;
    gold = player.gold;
    runPostEstablishments(state);
    expect(player.gold).toBe(gold);
  });

  it('The Levant Company opens a post in every town within ten hexes of the merchant', () => {
    const state = bareState(40, 12);
    const player = playerById(state, 0)!;
    const home = town(state, 5, 5);
    const near = town(state, 15, 5, 4, 1);
    const far = town(state, 27, 5, 4, 1);
    greatPersonActAt(state, player, merchant(state, 10, 5));
    expect(cityHoldsPost(state, near, 0)).toBe(false);
    hold(state, 'theLevantCompany');
    const unit = merchant(state, 10, 5);
    expect(postsOpenedByAct(state, player, unit)).toEqual([home, near]);
    greatPersonActAt(state, player, unit);
    expect([home, near, far].map((city) => cityHoldsPost(state, city, 0))).toEqual([true, true, false]);
    // Another merchant finds nothing left to open.
    expect(postsOpenedByAct(state, player, merchant(state, 10, 5))).toEqual([]);
  });

  it('The Levant Company opens nothing for a great scholar', () => {
    const state = bareState(24, 12);
    const player = playerById(state, 0)!;
    const home = town(state, 5, 5);
    hold(state, 'theLevantCompany');
    const id = GREAT_PERSON_IDS.find((person) => greatPersonDef(person).family === 'scholar')!;
    greatPersonActAt(state, player, createUnit(state, 0, 'greatPerson', 5, 5, id));
    expect(cityHoldsPost(state, home, 0)).toBe(false);
  });
});

describe('upkeep', () => {
  it('The Swiss Contracts frees the units you bought and no others', () => {
    const state = bareState();
    town(state, 5, 5);
    createUnit(state, 0, 'warrior', 4, 5);
    const bought = createUnit(state, 0, 'archer', 5, 4);
    slot(state, 'theSwissContracts');
    const off = () =>
      cardUpkeepRebateLines(state, 0, () => 2)
        .filter((line) => line.card === 'theSwissContracts')
        .reduce((sum, line) => sum + line.gold, 0);
    expect(off()).toBe(0);
    bought.bought = true;
    bumpRevision(state);
    expect(off()).toBe(2);
  });
});

describe('rites', () => {
  function riteBoard(): { state: GameState; city: City } {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 6);
    playerById(state, 0)!.faithPool = 100_000;
    return { state, city };
  }

  it('The Psalter pays five times the population as a rite starts, and not for the ten-turn credit', () => {
    const { state } = riteBoard();
    slot(state, 'smallThePsalter');
    const facts = { townId: state.cities[0]!.id, population: 6 };
    expect(windfallPayout(state, 0, 'rite', 0, 0, facts).grants.map((row) => [row.yield, row.amount])).toEqual([
      ['science', 30],
      ['culture', 30],
    ]);
    expect(windfallPayout(state, 0, 'rite', 0, 0, { ...facts, keptRite: true }).grants).toEqual([]);
  });

  it('The Stational Masses gives a town one citizen as a rite starts, and none for the credit', () => {
    const { state, city } = riteBoard();
    hold(state, 'theStationalMasses');
    performRiteAt(state, playerById(state, 0)!, city, 'omenReading');
    expect(city.population).toBe(7);
    state.turn += RELIGION.rite.keptInterval;
    bumpRevision(state);
    settleKeptRites(state);
    expect(city.population).toBe(7);
    // The same town starts a rite again.
    performRiteAt(state, playerById(state, 0)!, city, 'omenReading', ['omenReading']);
    expect(city.population).toBe(8);
  });

  it('counts an empire-wide rite once in each town, and pays nothing without the Doctrine', () => {
    const { state, city } = riteBoard();
    const second = town(state, 14, 5, 3);
    const player = playerById(state, 0)!;
    sayRiteOverRealm(state, player, 'omenReading');
    expect([city.population, second.population]).toEqual([6, 3]);
    hold(state, 'theStationalMasses');
    sayRiteOverRealm(state, player, 'omenReading');
    expect([city.population, second.population]).toEqual([7, 4]);
  });
});

describe('The École de Mézières', () => {
  it('pays 40 production to each connected town and nothing to the others', () => {
    const state = bareState(40, 12);
    const capital = town(state, 5, 5);
    const linked = town(state, 14, 5);
    const alone = town(state, 26, 5);
    writeEstablishedPost(state, linked, 0);
    slot(state, 'theEcoleDeMezieres');
    const before = [capital, linked, alone].map((city) => city.hammerBasket);
    payOccasionRiders(state, playerById(state, 0)!, 'tech', undefined, { tech: 'currency' });
    expect([capital, linked, alone].map((city, i) => city.hammerBasket - before[i]!)).toEqual([40, 40, 0]);
    expect(words('theEcoleDeMezieres')).toContain('connected');
  });

  it('is worth more to a bot with two connected towns than with one', () => {
    const state = bareState(40, 12);
    town(state, 5, 5);
    const linked = town(state, 14, 5);
    const worth = () =>
      scoreEffects(orderDef('theEcoleDeMezieres' as OrderId).effects, valueContext(state, playerById(state, 0)!));
    const one = worth();
    writeEstablishedPost(state, linked, 0);
    expect(worth()).toBeGreaterThan(one);
  });
});

describe('The Statute of Monopolies', () => {
  it('reaches Symposiums and the buildings your charters unlock', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    const player = playerById(state, 0)!;
    const [project, building] = doctrineDef('theStatuteOfMonopolies' as DoctrineId).effects as Extract<
      ReturnType<typeof doctrineDef>['effects'][number],
      { kind: 'productionBonus' }
    >[];
    expect([project!.percent, building!.percent]).toEqual([100, 100]);
    expect(buildingProductionBonusMatches(state, city, project!, undefined, 'symposium')).toBe(true);
    expect(buildingProductionBonusMatches(state, city, project!, undefined, 'festival')).toBe(false);
    const reaches = (id: 'orrery' | 'library') => buildingProductionBonusMatches(state, city, building!, id);
    // The tree knows the technology, but this seat drafted no charter for it.
    expect(reaches('orrery')).toBe(false);
    player.charteredTechs.push('instrumentMaking');
    expect(reaches('orrery')).toBe(true);
    expect(reaches('library')).toBe(false);
    // A charter may name a building itself.
    player.charteredBuildings.push('library');
    expect(reaches('library')).toBe(true);
  });
});

describe('Officials by Merit', () => {
  it('moves the odds of an Order hand by -15, +5 and +10 points', () => {
    const state = bareState();
    town(state, 5, 5);
    const player = playerById(state, 0)!;
    expect(orderRarityBase(state, player)).toEqual(STATECRAFT.rarityOdds);
    slot(state, 'smallOfficialsByMerit');
    expect(rarityOdds(0, orderRarityBase(state, player))).toEqual({ common: 45, uncommon: 35, rare: 20 });
    // The hand is still three cards, and the old card's ban on rerolls is gone.
    expect(drawOrderOffer(state, player).options).toHaveLength(3);
    expect(effectsOfKind(state, 0, 'rule').some((row) => row.effect.rule === 'noOrderReroll')).toBe(false);
  });

  it('doubles the price of a reroll in faith and in gold, and leaves a free reroll free', () => {
    const state = bareState();
    town(state, 5, 5);
    const player = playerById(state, 0)!;
    const price = (currency: 'faith' | 'gold') => explainRerollCost(state, 0, 'order', currency).total;
    const before = [price('faith'), price('gold')];
    expect(Math.min(...before)).toBeGreaterThan(0);
    slot(state, 'smallOfficialsByMerit');
    expect([price('faith'), price('gold')]).toEqual(before.map((paid) => paid * 2));
    player.statecraft.freeRerolls = 1;
    expect([price('faith'), price('gold')]).toEqual([0, 0]);
  });

  it('leaves the gold price alone for The Revised Edition, which names faith', () => {
    const state = bareState();
    town(state, 5, 5);
    const gold = explainRerollCost(state, 0, 'order', 'gold').total;
    const faith = explainRerollCost(state, 0, 'order', 'faith').total;
    slot(state, 'theRevisedEdition');
    expect(explainRerollCost(state, 0, 'order', 'gold').total).toBe(gold);
    expect(explainRerollCost(state, 0, 'order', 'faith').total).toBeLessThan(faith);
  });
});

describe('the words', () => {
  it('says each new rule in a player’s words', () => {
    expect(words('theDamaskLooms')).toContain('extra copy of a luxury');
    expect(words('theTributeBearers')).toContain('independent city you are the patron of');
    expect(words('thePaperRoad')).toContain('ally');
    expect(words('thePaiza')).toContain('12 hexes');
    expect(words('theSwissContracts')).toContain('units you have bought');
    expect(words('theSilkCaravans')).toContain('one of your trade routes opening a new trading post');
    expect(words('theLevantCompany')).toContain('every city within 10 hexes');
    expect(words('theStatuteOfMonopolies')).toContain('your charters unlock');
    expect(words('theDirectorateOfArms')).toContain('no empire you have met');
    expect(words('smallOfficialsByMerit')).toContain('twice as much');
    expect(words('smallThePsalter')).toContain('not again while the town keeps it');
  });
});

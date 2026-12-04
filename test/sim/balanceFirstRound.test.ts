/**
 * **The first round of balance changes** (the user's rulings of 2026-12-03,
 * `docs/flags.md`, "Balance, first round: the user's comments on the redesign
 * page").
 *
 * Most changed rows have their figure checked in their own deck's test file.
 * This file checks the rows that had no figure test, and it holds the member
 * register for the fields the round added:
 *
 *   - `ranked` on a windfall rider (Veteran Colonies);
 *   - `eachOrderOnce` on a tally row (The Changing Council);
 *   - `within: 'city'` on the `empireYield` count (Money at Work);
 *   - the commission figure `firstThreeAgesResearchComplete` (The Sum of
 *     Knowledge);
 *   - a scope on a building's own renown line. The Orrery wrote it until the
 *     later ruling of 2026-12-03 doubled its percentage alone, and no row
 *     writes it now; the describer keeps the words for it.
 *
 * It also checks the Orrery, and the describers' "doubled" phrase that the
 * same later ruling asked for (`describeDoubled`).
 */

import { describe, expect, it } from 'vitest';

import { BUILDING_IDS, buildingDef } from '../../src/sim/buildingData';
import { commissionCollection, runCommissions } from '../../src/sim/commissions';
import { foundCityAt, ownedTiles } from '../../src/sim/cities';
import { LEADER_IDS, leaderDef } from '../../src/sim/leaderData';
import { raiseImprovement } from '../../src/sim/map';
import { explainAuthority, happinessOf } from '../../src/sim/meters';
import { RITE_IDS, riteDef } from '../../src/sim/religionData';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import {
  cardHappiness,
  describeCard,
  describeEffects,
  explainCardCityYields,
  explainCardPercentYields,
  recordScalingOccasion,
  stripRefs,
  tallyOf,
} from '../../src/sim/statecraft';
import {
  type CardEffect,
  type CardId,
  type OrderId,
  COMMISSION_FIGURES,
  DOCTRINE_IDS,
  GOVERNMENT_IDS,
  ORDER_IDS,
  cardDef,
  orderDef,
} from '../../src/sim/statecraftData';
import { cityContext, explainTileYield } from '../../src/sim/yields/hex';
import { at, bareState } from './improvementHelpers';

/** Puts a card in a chair for seat 0, the way the reading sees it. */
function slot(state: GameState, id: string): void {
  const sc = playerById(state, 0)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** A town of seat 0 with this many citizens. The first one founded is the capital. */
function town(state: GameState, col: number, row: number, population = 4): City {
  const city = foundCityAt(state, 0, at(state, col, row));
  city.population = population;
  bumpRevision(state);
  return city;
}

/** The card the happiness lift is filed under. Any card id would do. */
const LIFT = 'theRoyalHousehold' as CardId;

/**
 * Stands seat 0 at exactly this much spare happiness, by a timed lift on the
 * seat (`meterHelpers.ts`' way of moving a meter without moving a town).
 */
function spareHappiness(state: GameState, spare: number): void {
  const player = playerById(state, 0)!;
  player.timed = (player.timed ?? []).filter((entry) => entry.card !== LIFT);
  bumpRevision(state);
  const amount = spare - happinessOf(state, 0);
  if (amount !== 0) {
    player.timed = [...player.timed, { card: LIFT, effect: { kind: 'happiness', amount }, expiresTurn: state.turn + 1000 }];
    bumpRevision(state);
  }
  expect(happinessOf(state, 0)).toBe(spare);
}

/** What one card pays one town, in one voice. */
function pays(state: GameState, city: City, card: string, voice: 'food' | 'production' | 'science' | 'culture' | 'faith'): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** The percentage one card puts on one town, in one voice. */
function percent(state: GameState, city: City, card: string, voice: string): number {
  return explainCardPercentYields(state, city)
    .filter((line) => line.card === card && line.yield === voice)
    .reduce((sum, line) => sum + line.percent, 0);
}

/** Lights a rite in a town, the way a rite's own stamp leaves `City.timed`. */
function keepRite(state: GameState, city: City): void {
  const rite = RITE_IDS.find((id) => riteDef(id).retired !== true && riteDef(id).effects.length > 0)!;
  city.timed = [...(city.timed ?? []), { card: rite, effect: riteDef(rite).effects[0]!, expiresTurn: state.turn + 10 }];
  bumpRevision(state);
}

describe('the nerfs', () => {
  it('The Kermis pays each town +1 food and +1 production for every three spare happiness', () => {
    const state = bareState(20, 10);
    const capital = town(state, 4, 4);
    const other = town(state, 14, 4);
    slot(state, 'theKermis');
    for (const [spare, helpings] of [[2, 0], [3, 1], [7, 2], [9, 3]] as const) {
      spareHappiness(state, spare);
      for (const city of [capital, other]) {
        expect(pays(state, city, 'theKermis', 'food'), `${spare} spare`).toBe(helpings);
        expect(pays(state, city, 'theKermis', 'production'), `${spare} spare`).toBe(helpings);
      }
    }
  });

  it('The Festival Calendar gives towns keeping a rite +3% culture and faith for every three spare happiness', () => {
    const state = bareState(20, 10);
    const keeping = town(state, 4, 4);
    const quiet = town(state, 14, 4);
    slot(state, 'theFestivalCalendar');
    keepRite(state, keeping);
    for (const [spare, share] of [[2, 0], [3, 3], [8, 6], [9, 9]] as const) {
      spareHappiness(state, spare);
      expect(percent(state, keeping, 'theFestivalCalendar', 'culture'), `${spare} spare`).toBe(share);
      expect(percent(state, keeping, 'theFestivalCalendar', 'faith'), `${spare} spare`).toBe(share);
      expect(percent(state, quiet, 'theFestivalCalendar', 'culture'), `${spare} spare`).toBe(0);
    }
  });

  it('The Twelve Tables pays the capital +1 production and +1 culture for each seated card', () => {
    const state = bareState(20, 10);
    const capital = town(state, 4, 4);
    const other = town(state, 14, 4);
    slot(state, 'magisterialTheTwelveTables');
    expect(pays(state, capital, 'magisterialTheTwelveTables', 'production')).toBe(1);
    expect(pays(state, capital, 'magisterialTheTwelveTables', 'culture')).toBe(1);
    slot(state, 'theCornerstone');
    slot(state, 'thePolemarch');
    expect(pays(state, capital, 'magisterialTheTwelveTables', 'production')).toBe(3);
    expect(pays(state, capital, 'magisterialTheTwelveTables', 'culture')).toBe(3);
    expect(pays(state, other, 'magisterialTheTwelveTables', 'production')).toBe(0);
  });

  it('The Changing Council counts the same Order once, through a bench and a second seating', () => {
    const state = bareState(20, 10);
    town(state, 4, 4);
    const sc = playerById(state, 0)!.statecraft;
    slot(state, 'theChangingCouncil');
    // A moment that names no Order counts nothing for this card.
    recordScalingOccasion(state, 0, 'orderSeated');
    expect(tallyOf(sc, 'theChangingCouncil')).toBe(0);
    recordScalingOccasion(state, 0, 'orderSeated', 1, { order: 'theChangingCouncil' });
    recordScalingOccasion(state, 0, 'orderSeated', 1, { order: 'theAnteroom' });
    recordScalingOccasion(state, 0, 'orderSeated', 1, { order: 'theAnteroom' });
    expect(tallyOf(sc, 'theChangingCouncil')).toBe(2);
    // Benched, the card watches nothing; seated again, the Orders it counted
    // before still count once.
    sc.slots = sc.slots.filter((held) => held?.card !== 'theChangingCouncil');
    recordScalingOccasion(state, 0, 'orderSeated', 1, { order: 'thePrytaneion' });
    slot(state, 'theChangingCouncil');
    recordScalingOccasion(state, 0, 'orderSeated', 1, { order: 'theAnteroom' });
    expect(tallyOf(sc, 'theChangingCouncil')).toBe(2);
    recordScalingOccasion(state, 0, 'orderSeated', 1, { order: 'thePrytaneion' });
    expect(tallyOf(sc, 'theChangingCouncil')).toBe(3);
  });
});

describe('the buffs', () => {
  it('The Threshing Floor pays the capital +1 production, and +1 more for every two citizens', () => {
    const state = bareState(20, 10);
    const capital = town(state, 4, 4, 5);
    const other = town(state, 14, 4, 5);
    slot(state, 'theThreshingFloor');
    expect(pays(state, capital, 'theThreshingFloor', 'production')).toBe(1 + 2);
    expect(pays(state, other, 'theThreshingFloor', 'production')).toBe(0);
    capital.population = 1;
    bumpRevision(state);
    expect(pays(state, capital, 'theThreshingFloor', 'production')).toBe(1);
  });

  it('Common Festivals gives every town +2 happiness', () => {
    const state = bareState(20, 10);
    town(state, 4, 4);
    town(state, 14, 4);
    slot(state, 'commonFestivals');
    const lines = cardHappiness(state, 0).filter((line) => line.card === 'commonFestivals');
    expect(lines.reduce((sum, line) => sum + line.amount, 0)).toBe(4);
  });

  it('Local Clerks gives +3 authority and +2 culture in the capital', () => {
    const state = bareState(20, 10);
    const capital = town(state, 4, 4);
    const other = town(state, 14, 4);
    slot(state, 'localClerks');
    const writ = explainAuthority(state, 0).filter((line) => line.source.includes('Local Clerks'));
    expect(writ.reduce((sum, line) => sum + line.value, 0)).toBe(3);
    expect(pays(state, capital, 'localClerks', 'culture')).toBe(2);
    expect(pays(state, other, 'localClerks', 'culture')).toBe(0);
  });

  it('First Rites gives towns with a Shrine +2 faith and +1 culture', () => {
    const state = bareState(20, 10);
    const shrine = town(state, 4, 4);
    const bare = town(state, 14, 4);
    shrine.buildings.push('shrine');
    slot(state, 'devotionFirstRites');
    expect(pays(state, shrine, 'devotionFirstRites', 'faith')).toBe(2);
    expect(pays(state, shrine, 'devotionFirstRites', 'culture')).toBe(1);
    expect(pays(state, bare, 'devotionFirstRites', 'faith')).toBe(0);
    expect(pays(state, bare, 'devotionFirstRites', 'culture')).toBe(0);
  });

  it('The Dikes: a farm gains science with a Granary or an Aqueduct, and production only with an Aqueduct', () => {
    const state = bareState(20, 10);
    playerById(state, 0)!.leader = 'nezahualcoyotl';
    const city = town(state, 4, 4);
    const farm = ownedTiles(state, city).find((tile) => tile.col !== city.col || tile.row !== city.row)!;
    raiseImprovement(farm, 'farm', state.turn);
    bumpRevision(state);
    const dikes = (): { science: number; production: number } => {
      const lines = explainTileYield(farm, cityContext(state, city)).filter((line) => line.source.includes('The Dikes'));
      return {
        science: lines.reduce((sum, line) => sum + line.science, 0),
        production: lines.reduce((sum, line) => sum + line.production, 0),
      };
    };
    expect(dikes()).toEqual({ science: 0, production: 0 });
    city.buildings.push('granary');
    bumpRevision(state);
    expect(dikes()).toEqual({ science: 1, production: 0 });
    // Both buildings: the science is paid once, and the Aqueduct adds production.
    city.buildings.push('aqueduct');
    bumpRevision(state);
    expect(dikes()).toEqual({ science: 1, production: 1 });
    city.buildings = city.buildings.filter((id) => id !== 'granary');
    bumpRevision(state);
    expect(dikes()).toEqual({ science: 1, production: 1 });
  });

  it('Commission: The Anointing counts eight rites started after it is taken, then pays towns keeping a rite', () => {
    const state = bareState(20, 10);
    const keeping = town(state, 4, 4);
    const quiet = town(state, 14, 4);
    const player = playerById(state, 0)!;
    const card = 'commissionTheAnointing' as OrderId;
    // A rite started before the commission is taken does not count.
    recordScalingOccasion(state, 0, 'riteStarted');
    player.statecraft.orders.push(card);
    bumpRevision(state);
    for (let start = 0; start < 7; start++) recordScalingOccasion(state, 0, 'riteStarted');
    expect(tallyOf(player.statecraft, card)).toBe(7);
    expect(runCommissions(state)).toEqual([]);
    recordScalingOccasion(state, 0, 'riteStarted');
    expect(runCommissions(state).map((report) => report.card)).toEqual([card]);
    expect(commissionCollection(player.statecraft).fulfilled).toContain(card);
    bumpRevision(state);
    // The reward: +15% science and production in a town keeping a rite.
    expect(percent(state, keeping, card, 'science')).toBe(0);
    keepRite(state, keeping);
    expect(percent(state, keeping, card, 'science')).toBe(15);
    expect(percent(state, keeping, card, 'production')).toBe(15);
    expect(percent(state, quiet, card, 'science')).toBe(0);
    expect(percent(state, quiet, card, 'production')).toBe(0);
  });
});

describe('the Orrery and the "doubled" phrase (the later ruling of 2026-12-03)', () => {
  it('gives +3 science, +2 scholar renown and +10% science, and doubles only the percentage in a town that owns a mountain hex', () => {
    const state = bareState(20, 10);
    const city = town(state, 4, 4);
    city.buildings.push('orrery');
    bumpRevision(state);
    const ring = ownedTiles(state, city).find((tile) => tile.col !== city.col || tile.row !== city.row)!;
    const lines = () => explainCardCityYields(state, city).filter((line) => line.card === 'orrery');
    expect(buildingDef('orrery').science).toBe(3);
    expect(buildingDef('orrery').renown).toEqual({ family: 'scholar', perTurn: 2 });
    expect(percent(state, city, 'orrery', 'science')).toBe(10);
    ring.terrain = 'mountain';
    bumpRevision(state);
    expect(percent(state, city, 'orrery', 'science')).toBe(20);
    // No card line pays the town science or renown for the mountain.
    expect(lines()).toEqual([]);
    expect(buildingDef('orrery').effects?.filter((effect) => effect.kind !== 'percentYields')).toEqual([]);
  });

  it('says a line and its double as one clause, with the doubling attached to that clause', () => {
    const said = (id: string): string[] => describeCard(id as CardId).map((clause) => stripRefs(clause.text));
    expect(said('orrery')).toEqual([
      '+10% science in every city with an Orrery, doubled in one with a mountain hex inside its borders',
    ]);
    // The other rows the rule reaches today, each shorter than its two lines were.
    expect(said('theScribes')).toEqual(['+1 science in every city, doubled in your capital']);
    expect(said('thePythagoreanBrotherhood')).toContain('+2 science in every city, doubled in one with a Shrine');
    expect(said('cathedralSchool')).toContain(
      '+2 science per building in this city that supplies faith, doubled while it is keeping a rite',
    );
  });

  it('leaves two lines apart when they are not an exact double', () => {
    const library = { test: 'hasBuilding', building: 'library' } as const;
    const coastal = { test: 'coastal' } as const;
    const words = (effects: CardEffect[]): string[] => describeEffects(effects).map((clause) => stripRefs(clause.text));
    // The same line with one more scope test: one clause.
    expect(words([
      { kind: 'pays', where: 'city', science: 1, scope: library },
      { kind: 'pays', where: 'city', science: 1, scope: { test: 'all', of: [library, coastal] } },
    ])).toEqual(['+1 science in every city with a Library, doubled in a coastal one']);
    // A different figure is not a double.
    expect(words([
      { kind: 'pays', where: 'city', science: 1, scope: library },
      { kind: 'pays', where: 'city', science: 2, scope: { test: 'all', of: [library, coastal] } },
    ])).toHaveLength(2);
    // Two more tests are not one added test.
    expect(words([
      { kind: 'pays', where: 'city', science: 1 },
      { kind: 'pays', where: 'city', science: 1, scope: { test: 'all', of: [library, coastal] } },
    ]).some((text) => text.includes('doubled'))).toBe(false);
    // A scope that replaces the first one rather than adding to it is not a double.
    expect(words([
      { kind: 'pays', where: 'city', science: 1, scope: library },
      { kind: 'pays', where: 'city', science: 1, scope: coastal },
    ]).some((text) => text.includes('doubled'))).toBe(false);
  });
});

describe('the member register of the first balance round', () => {
  /** Every effect of every live card row, nested `then` lists and commission rewards included. */
  function everyEffect(): { id: string; effect: CardEffect }[] {
    const out: { id: string; effect: CardEffect }[] = [];
    const walk = (id: string, effects: readonly CardEffect[] | undefined): void => {
      for (const effect of effects ?? []) {
        out.push({ id, effect });
        const nested = (effect as { then?: CardEffect[] }).then;
        if (nested) walk(id, nested);
      }
    };
    for (const id of [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS]) {
      walk(id, cardDef(id).effects);
    }
    for (const id of ORDER_IDS) {
      for (const reward of orderDef(id).commission?.reward ?? []) walk(id, reward.lasting);
    }
    for (const id of BUILDING_IDS) walk(id, buildingDef(id).effects);
    for (const id of LEADER_IDS) for (const ability of leaderDef(id).abilities) walk(id, ability.effects);
    return out;
  }

  const writers = (match: (effect: CardEffect) => boolean): string[] =>
    [...new Set(everyEffect().filter(({ effect }) => match(effect)).map(({ id }) => id))];

  it('names exactly which rows write the fields this round declared', () => {
    expect(writers((effect) => effect.kind === 'windfallRider' && effect.ranked === true)).toEqual(['veteranColonies']);
    expect(writers((effect) => effect.kind === 'pays' && effect.eachOrderOnce === true)).toEqual(['theChangingCouncil']);
    expect(
      writers((effect) => effect.kind === 'pays' && effect.count === 'empireYield' && effect.within === 'city'),
    ).toEqual(['moneyAtWork']);
    expect(
      writers((effect) => effect.kind === 'renown' && effect.onCountedBuilding === true && effect.scope !== undefined),
    ).toEqual([]);
  });

  it('asks the new commission figure from one row, and the old one from none', () => {
    const asking = (figure: string): string[] =>
      ORDER_IDS.filter((id) =>
        (orderDef(id).commission?.goals ?? []).some((goal) => goal.kind === 'reached' && goal.figure === figure),
      );
    expect(COMMISSION_FIGURES).toContain('firstThreeAgesResearchComplete');
    expect(asking('firstThreeAgesResearchComplete')).toEqual(['theSumOfKnowledge']);
    // The Sum of Knowledge asked this figure before the ruling. It is kept in
    // the union until the orchestrator rules on removing it.
    expect(asking('researchBeforeAlchemyComplete')).toEqual([]);
  });

  it('prints each new field in plain words', () => {
    const said = (id: string): string =>
      describeCard(id as OrderId).map((clause) => stripRefs(clause.text)).join(' | ');
    expect(said('veteranColonies')).toContain('disbanding a military unit with a rank in one of your cities');
    expect(said('theChangingCouncil')).toContain('each time you seat an Order it has not yet counted');
    expect(said('moneyAtWork')).toBe('+1 science in every city per 4 gold that city makes a turn');
  });
});

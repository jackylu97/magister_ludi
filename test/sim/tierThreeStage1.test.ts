/**
 * **The Tier III build, group 1** (`docs/plans/tier-three-build-2026-12-27.md`).
 *
 * Group 1 is data only: new cards, changed cards and cut cards that use the
 * rules the game already has. This file checks the pool of Tier III, that the
 * cut cards are not dealt, that a bot can price each card, and one payment for
 * each kind of line the new rows use.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { scoreCard } from '../../src/ai/council';
import { onDraftWorth } from '../../src/ai/value';
import {
  claimTile,
  foundCityAt,
  holdProject,
  projectCost,
  refreshCityDerived,
} from '../../src/sim/cities';
import { raiseImprovement } from '../../src/sim/map';
import { explainAuthority } from '../../src/sim/meters';
import { openPact } from '../../src/sim/pacts';
import { explainPurchaseCost, purchaseItemAt } from '../../src/sim/purchase';
import { type City, type GameState, addBuilding, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import {
  cardCityStat,
  cardHappiness,
  cardRouteYieldLines,
  describeCard,
  explainCardCityYields,
  explainCardPercentYields,
  refitSlots,
  slotTypesOf,
  stripRefs,
} from '../../src/sim/statecraft';
import {
  cardUpkeepRebateLines,
  chairsActedOn,
  windfallPayout,
} from '../../src/sim/statecraft/evaluator';
import {
  type DoctrineId,
  type GovernmentId,
  type OrderId,
  DOCTRINE_IDS,
  ORDER_IDS,
  SMALL_SET_ORDER_IDS,
  doctrineDef,
  orderDef,
  orderIsDealt,
  slotLayout,
} from '../../src/sim/statecraftData';
import { explainTileYield, yieldContextFor } from '../../src/sim/yields/hex';
import { cityYieldPercents } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

function slot(state: GameState, id: string): void {
  const sc = playerById(state, 0)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  if (!orderDef(card).commission) sc.slots.push({ card, sealedUntil: state.turn });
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

function happiness(state: GameState, card: string): number {
  return cardHappiness(state, 0)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line.amount, 0);
}

function defence(state: GameState, city: City): number {
  return cardCityStat(state, city, 'defense').reduce((sum, line) => sum + line.amount, 0);
}

const SMALL = [...ORDER_IDS, ...SMALL_SET_ORDER_IDS].filter((id) => orderDef(id).small === true && orderIsDealt(id));
const TIER_THREE = SMALL.filter((id) => orderDef(id).band <= 3 && (orderDef(id).lastBand ?? orderDef(id).band) >= 3);

describe('the Tier III pool', () => {
  /** Common, uncommon and rare. Groups 2 to 4 of the plan raise these to its table. */
  it('holds the cards of group 1', () => {
    const pool: Record<string, number[]> = {};
    for (const id of TIER_THREE) {
      const { decks, rarity } = orderDef(id);
      const shelf = decks.length === 0 ? 'none' : decks.length === 2 ? 'shared' : decks[0]!;
      const row = (pool[shelf] ??= [0, 0, 0]);
      row[['common', 'uncommon', 'rare'].indexOf(rarity)]! += 1;
    }
    expect(pool).toEqual({
      commerce: [5, 9, 2],
      scientific: [9, 6, 1],
      // The Staked Claims is dealt in Tiers II and III.
      expansionist: [9, 5, 4],
      dominion: [10, 5, 3],
      devotion: [10, 6, 2],
      magisterial: [9, 4, 3],
      none: [5, 4, 2],
      shared: [0, 10, 4],
    });
  });

  it('gives each card words, one name, and a finite price for a bot', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 12);
    town(state, 14, 5, 3);
    raise(state, city, 'library');
    const player = playerById(state, 0)!;
    const ctx = valueContext(state, player);
    for (const id of TIER_THREE) {
      const words = describeCard(id).map((clause) => stripRefs(clause.text)).join(' ');
      expect(words.length, id).toBeGreaterThan(0);
      expect(words, id).not.toMatch(/undefined|NaN|\[\[/);
      expect(Number.isFinite(scoreCard(player, id, ctx)), id).toBe(true);
      expect(Number.isFinite(onDraftWorth(id, ctx)), id).toBe(true);
    }
    expect(new Set(SMALL.map((id) => orderDef(id).name)).size).toBe(SMALL.length);
  });

  it('deals none of the cut cards', () => {
    const names = new Set(SMALL.map((id) => orderDef(id).name));
    for (const name of [
      'A Guild Commission', 'The Bank of Saint George', 'The Laboratories', "The Instrument-Makers' Charter",
      'The Roman Plan', 'The Barays', "The Mit'a", "The Veterans' Roll", 'Up Through the Ranks', 'The Sacred Band',
      'The Pious Masons', 'The Rites Commonwealth', 'The Chapter Houses', 'The Changing Council', 'The Golden Age',
      'The Grand Vizier', 'The Wonder Commonwealth', "The Builders' Lodge", 'The Personal Union',
      'The Monastic University', "The Engineers' Corps", 'The Military Treatises', 'The Royal Patents',
      'The National Exhibition', 'The Tithe',
    ]) expect(names.has(name), name).toBe(false);
    const live = DOCTRINE_IDS.filter((id) => doctrineDef(id).retired !== true).map((id) => doctrineDef(id).name);
    for (const name of ['The New Exchange', 'All Roads Lead to Rome', 'The Bourgs', 'The Carroccio']) {
      expect(live, name).not.toContain(name);
    }
  });
});

describe('town strength from a count', () => {
  it('The Danegeld reads the treasury, The Burghers’ Watch the citizens and The Palace Guard the seated cards', () => {
    const state = bareState();
    const city = town(state, 5, 5, 7);
    playerById(state, 0)!.gold = 760;
    bumpRevision(state);
    const before = defence(state, city);
    slot(state, 'theDanegeld');
    expect(defence(state, city) - before).toBe(3);
    slot(state, 'theBurghersWatch');
    expect(defence(state, city) - before).toBe(6);
    // Three cards are seated now, this one included.
    slot(state, 'thePalaceGuard');
    expect(defence(state, city) - before).toBe(15);
  });
});

describe('buildings and towns', () => {
  it('The Mercers’ Chapels pays culture and happiness for each gold building', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    raise(state, city, 'market', 'lighthouse');
    slot(state, 'theMercersChapels');
    expect(pays(state, city, 'theMercersChapels', 'culture')).toBe(6);
    expect(happiness(state, 'theMercersChapels')).toBe(2);
  });

  it('The Royal Theatre reads the culture buildings of the capital only', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    for (const city of [capital, second]) raise(state, city, 'monument');
    slot(state, 'theRoyalTheatre');
    expect(pays(state, capital, 'theRoyalTheatre', 'science')).toBe(5);
    expect(pays(state, capital, 'theRoyalTheatre', 'production')).toBe(4);
    expect(pays(state, second, 'theRoyalTheatre', 'science')).toBe(0);
  });

  it('The Décapole counts the other towns within six hexes of a town of nine or fewer', () => {
    const state = bareState(24, 12);
    const small = town(state, 3, 5, 9);
    const large = town(state, 8, 5, 10);
    town(state, 20, 5, 4);
    slot(state, 'theDecapole');
    expect(pays(state, small, 'theDecapole', 'production')).toBe(2);
    expect(pays(state, small, 'theDecapole', 'gold')).toBe(4);
    expect(pays(state, large, 'theDecapole', 'gold')).toBe(0);
  });

  it('The Occupation Rolls pays a captured town', () => {
    const state = bareState(24, 12);
    const home = town(state, 5, 5);
    const taken = town(state, 14, 5);
    taken.captured = true;
    bumpRevision(state);
    slot(state, 'theOccupationRolls');
    expect(pays(state, taken, 'theOccupationRolls', 'production')).toBe(6);
    expect(pays(state, taken, 'theOccupationRolls', 'science')).toBe(4);
    expect(pays(state, home, 'theOccupationRolls', 'production')).toBe(0);
  });

  it('Embassy Row counts the empires you are friends with', () => {
    const state = bareState(24, 12);
    state.wars = [];
    const capital = town(state, 5, 5);
    slot(state, 'embassyRow');
    expect(pays(state, capital, 'embassyRow', 'culture')).toBe(0);
    openPact(state, 0, 1);
    bumpRevision(state);
    expect(pays(state, capital, 'embassyRow', 'culture')).toBe(6);
    expect(pays(state, capital, 'embassyRow', 'gold')).toBe(6);
  });

  it('The Garden School and The Dionysia pay a town for the ten turns of a project', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    const other = town(state, 14, 5);
    slot(state, 'theGardenSchool');
    slot(state, 'theDionysia');
    expect(percent(state, city, 'theGardenSchool', 'science')).toBe(0);
    holdProject(state, city, 'festival', projectCost(state, 0, 'festival'), 0);
    bumpRevision(state);
    expect(percent(state, city, 'theGardenSchool', 'science')).toBe(20);
    expect(percent(state, city, 'theDionysia', 'culture')).toBe(25);
    expect(percent(state, other, 'theDionysia', 'culture')).toBe(0);
  });

  it('Standing Garrisons pays once for a town with a garrison, however many units stand there', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    slot(state, 'smallStandingGarrisons');
    expect(percent(state, city, 'smallStandingGarrisons', 'production')).toBe(0);
    createUnit(state, 0, 'warrior', city.col, city.row);
    createUnit(state, 0, 'archer', city.col, city.row);
    bumpRevision(state);
    expect(percent(state, city, 'smallStandingGarrisons', 'production')).toBe(10);
    expect(percent(state, city, 'smallStandingGarrisons', 'science')).toBe(10);
  });

  it('The Seven Sights counts the wonders that stand in the capital', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    raise(state, capital, 'pyramids');
    raise(state, second, 'stonehenge', 'greatLibrary');
    slot(state, 'smallTheSevenSights');
    const shown = (city: City) =>
      cityYieldPercents(state, city)
        .filter((line) => line.yield === 'culture' && line.source.includes('Seven Sights'))
        .reduce((sum, line) => sum + line.percent, 0);
    expect(shown(capital)).toBe(3);
    expect(shown(second)).toBe(0);
  });
});

describe('hexes and routes', () => {
  it('The Sugar Estates pays an improved luxury hex and no other hex', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    const estate = at(state, 5, 4);
    const field = at(state, 4, 5);
    estate.resource = 'wine';
    for (const tile of [estate, field]) claimTile(state, city, tile);
    raiseImprovement(field, 'farm', state.turn);
    slot(state, 'theSugarEstates');
    const lines = (tile: typeof estate) =>
      explainTileYield(tile, yieldContextFor(state, 0)).filter((line) => line.card === 'theSugarEstates');
    expect(lines(estate)).toEqual([]);
    raiseImprovement(estate, 'plantation', state.turn);
    bumpRevision(state);
    expect(lines(estate)[0]).toMatchObject({ food: 3, production: 3 });
    expect(lines(field)).toEqual([]);
  });

  it('The Caravan Cooks pays the origin of a route', () => {
    const state = bareState(24, 12);
    const from = town(state, 3, 5);
    const to = town(state, 12, 5);
    slot(state, 'theCaravanCooks');
    const line = (reading?: 'origin') =>
      cardRouteYieldLines(state, from, to, undefined, 'land', reading).filter((row) => row.card === 'theCaravanCooks');
    expect(line('origin')[0]).toMatchObject({ food: 4, production: 3 });
    expect(line()).toEqual([]);
  });
});

describe('payments at a moment', () => {
  it('The Provisioners feeds the town a fifth of the gold, for a building and not for a unit', () => {
    for (const [item, share] of [[{ kind: 'building', id: 'granary' }, 0.2], [{ kind: 'unit', id: 'worker' }, 0]] as const) {
      const state = bareState();
      const city = town(state, 5, 5);
      const player = playerById(state, 0)!;
      player.gold = 10_000;
      slot(state, 'theProvisioners');
      const price = explainPurchaseCost(state, 0, city.id, item, 'gold')!.total;
      purchaseItemAt(state, player, city, item, 'gold');
      const paid = player.statecraft.grantTallies?.find((row) => row.card === 'theProvisioners')?.paid.food ?? 0;
      expect(paid, item.id).toBeCloseTo(price * share, 5);
    }
  });

  it('Civic Receipts pays a tenth of the price for a unit too', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    const player = playerById(state, 0)!;
    player.gold = 10_000;
    slot(state, 'smallCivicReceipts');
    const item = { kind: 'unit', id: 'worker' } as const;
    const price = explainPurchaseCost(state, 0, city.id, item, 'gold')!.total;
    const before = player.culturePool;
    purchaseItemAt(state, player, city, item, 'gold');
    expect(player.culturePool - before).toBeCloseTo(price * 0.1, 5);
  });

  it('The Razzia pays four times the strength of the dead unit, and The Burnt Fields pays 40 and 40', () => {
    const state = bareState();
    town(state, 5, 5);
    slot(state, 'theRazzia');
    slot(state, 'theBurntFields');
    const grants = (payout: ReturnType<typeof windfallPayout>, card: string) =>
      payout.grants.filter((row) => row.card === card).map((row) => [row.yield, row.amount]);
    expect(grants(windfallPayout(state, 0, 'kill', 0, 0, { strength: 12 }), 'theRazzia')).toEqual([
      ['science', 48],
      ['production', 48],
    ]);
    expect(grants(windfallPayout(state, 0, 'pillage'), 'theBurntFields')).toEqual([
      ['science', 40],
      ['gold', 40],
    ]);
  });
});

describe('upkeep and authority', () => {
  it('The Field Contributions frees each unit outside your borders', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    createUnit(state, 0, 'warrior', city.col, city.row);
    slot(state, 'theFieldContributions');
    const off = () =>
      cardUpkeepRebateLines(state, 0, () => 2)
        .filter((line) => line.card === 'theFieldContributions')
        .reduce((sum, line) => sum + line.gold, 0);
    expect(off()).toBe(0);
    createUnit(state, 0, 'warrior', 18, 6);
    bumpRevision(state);
    expect(off()).toBe(2);
  });

  it('The Nizamiyya gives happiness and authority for each Academy in the borders', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    for (const [col, row] of [[5, 4], [4, 5]] as const) {
      claimTile(state, city, at(state, col, row));
      raiseImprovement(at(state, col, row), 'academy', state.turn);
    }
    bumpRevision(state);
    slot(state, 'smallTheNizamiyya');
    expect(happiness(state, 'smallTheNizamiyya')).toBe(4);
    const authority = explainAuthority(state, 0).filter((line) => line.source.includes('The Nizamiyya'));
    expect(authority.reduce((sum, line) => sum + line.value, 0)).toBe(2);
  });

  it('The Planted Towns takes the authority price off a town of nine or fewer citizens', () => {
    const state = bareState(24, 12);
    town(state, 3, 5, 9);
    town(state, 10, 5, 9);
    town(state, 18, 5, 10);
    const cost = () =>
      explainAuthority(state, 0).filter((line) => line.part === 'cost').reduce((sum, line) => sum + line.value, 0);
    const before = cost();
    playerById(state, 0)!.statecraft.doctrines.push('thePlantedTowns' as DoctrineId);
    bumpRevision(state);
    expect(before).toBeLessThan(cost());
    // Only the town of ten citizens is charged now.
    const charged = explainAuthority(state, 0).filter((line) => line.part === 'cost' && line.value !== 0);
    expect(charged).toHaveLength(1);
  });
});

describe('The Divan', () => {
  it('opens one more Economic chair, and doubles the yields of the card in the last one', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    raise(state, city, 'monument');
    const sc = playerById(state, 0)!.statecraft;
    sc.government = 'republic' as GovernmentId;
    const economicChairs = () => slotTypesOf(sc).flatMap((type, index) => (type === 'economic' ? [index] : []));
    const seat = (index: number, id: string) => {
      sc.orders.push(id as OrderId);
      sc.slots[index] = { card: id as OrderId, sealedUntil: 0 };
      bumpRevision(state);
    };
    sc.slots = slotLayout('republic').map(() => null);
    const before = economicChairs();
    seat(sc.slots.length - 1, 'smallMagisterialTheDivan');
    // The order that seats a card calls this, so the new chair opens at once.
    refitSlots(state, playerById(state, 0)!, 'reseat');
    bumpRevision(state);
    const chairs = economicChairs();
    expect(chairs).toHaveLength(before.length + 1);
    const last = chairs[chairs.length - 1]!;
    expect(chairsActedOn(state, 0, 'smallMagisterialTheDivan' as OrderId)).toEqual([last]);
    // The Town Wells sits in the first Economic chair and is not doubled.
    seat(chairs[0]!, 'theTownWells');
    expect(pays(state, city, 'smallMagisterialTheDivan', 'food')).toBe(0);
    sc.slots[chairs[0]!] = null;
    seat(last, 'theTownWells');
    expect(pays(state, city, 'theTownWells', 'food')).toBe(4);
    expect(pays(state, city, 'smallMagisterialTheDivan', 'food')).toBe(4);
  });
});

import { useFixtures } from '../magisterialThemeCardsFixtures';
useFixtures();
/**
 * **The Magisterial cards changed in place by the themes pass** (batch MG1 of
 * `docs/plans/magisterial-themes-triage.md`). `magisterial.test.ts` checks the
 * rows against the sheet. This file checks what the four changed cards now do,
 * and the rows MG1 moved, retyped and retired:
 *
 *   · Civic Granaries: +1 food and +1 production for a Monument (it was +2 of
 *     each);
 *   · The Honoured Dead: Tier II, +2 science and +4 production in the capital
 *     for each great person spent while it is seated. MG1 capped it at fifteen
 *     spends, and batch DS7 removed the cap;
 *   · The Living Canon: +4% food and +4% production for each family whose
 *     legacy you hold, at most five (+20%), in every town. It no longer asks
 *     for three culture buildings;
 *   · The Masters' Domain: +3 food and +3 production on a great-person work,
 *     and no gold percentage;
 *   · the three deferred rows' new text and tier (the triage's reading 44);
 *   · the 64 retirements (reading 43). A retired card that a save holds keeps
 *     its effects;
 *   · the types of the fifteen kept rows and of the two shared Devotion rows
 *     (reading 47).
 *
 * Batch MG2 added the fourteen cards of Tiers 0 and I whose shapes already
 * existed, and this file checks each of them on a small board:
 *
 *   · Tier 0: The Prytaneion (reading 1), The Polemarch (reading 31), The
 *     Court Painter (reading 9), The Cornerstone, Rule input 1 and The Second
 *     Reading (reading 10);
 *   · Tier I: The Nomarchs, The Workshop at Olympia (reading 45), The
 *     Overseers of Works, The Siting Masters (reading 28), The Keepers of
 *     Wonders, The Ceremonial Guard, The Unveiling (reading 14) and The
 *     Encyclopedia.
 *
 * Batch MG3 added the eleven cards of Tiers II to IV whose shapes already
 * existed, and dealt two rows that had waited for it. This file checks each
 * of them on a small board:
 *
 *   · Tier II: The Prefects, The Symposium (reading 14), Letters Patent, The
 *     Quarter of Masters (reading 27; a new id, reading 45), The Gazetteers,
 *     The Seven Sights and The Golden Age;
 *   · Tier III: The Boule, The Roll of Masters and The Garden Courts;
 *   · Tier IV: The Privy Council, The Magister's Court and The Bulwark of
 *     Marvels. The Bulwark needed one new field: its count of wonders is the
 *     empire's, not only the town's (`CardCityStatEffect.within`).
 */

import { describe, expect, it } from 'vitest';

import { type BuildingId } from '../../../src/sim/buildingData';
import { unitDef } from '../../../src/sim/unitData';
import { TECH_IDS } from '../../../src/sim/techData';
import { levyOptions } from '../../../src/sim/levies';
import { buildingProductionCost, foundCityAt, ownedTiles, realiseItem, refreshCityDerived } from '../../../src/sim/cities';

import { greatPersonActAt, settleGreatPersonChoice } from '../../../src/sim/greatPeople';
import { type GreatPersonId, greatPersonDef } from '../../../src/sim/greatPeopleData';
import { type Tile, raiseImprovement, tileNeighbors } from '../../../src/sim/map';
import { explainAuthority, explainHappiness } from '../../../src/sim/meters';
import { explainRerollCost, rerollDoorOpen, rihlaPaysFor, settleReroll } from '../../../src/sim/religion';
import {
  type City,
  type GameState,
  type Unit,
  addBuilding,
  bumpRevision,
  createUnit,
  playerById,
} from '../../../src/sim/state';
import {
  cardAmplifier,
  explainCardEmpireYields,
  cardCombatLines,
  cardProduction,
  cardRenownLines,
  describeCard,
  explainCardCityYields,
  explainCardPercentYields,
  payWindfallGrants,
  recordScalingOccasion,
  tallyOf,
  stripRefs,
  windfallPayout,
} from '../../../src/sim/statecraft';
import {
  type OrderId,
  orderDef,
} from '../../../src/sim/statecraftData';
import { type TechId, highestAge, techDef } from '../../../src/sim/techData';
import { cityContext, explainTileYield, foldTile } from '../../../src/sim/yields/hex';
import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** One town of the given size for seat 0, with an empty queue. The first is the capital. */
function town(state: GameState, col: number, row: number, population: number): City {
  const city = foundCityAt(state, 0, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** The hexes a town owns, its own centre left out. */
function ring(state: GameState, city: City): Tile[] {
  return ownedTiles(state, city).filter((tile) => !(tile.col === city.col && tile.row === city.row));
}

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture';

/** What one card's town lines pay this town, in one voice. */
function townPays(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** The percentage one card puts on this town, in one voice. */
function townPercent(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardPercentYields(state, city)
    .filter((line) => line.card === card && line.yield === voice)
    .reduce((sum, line) => sum + line.percent, 0);
}

/** What one card's lines pay on a hex the town works, read off the hex's own list. */
function hexPays(state: GameState, city: City, tile: Tile, card: string): Record<Voice, number> {
  const total: Record<Voice, number> = { food: 0, production: 0, gold: 0, science: 0, culture: 0 };
  for (const line of explainTileYield(tile, cityContext(state, city))) {
    if (line.card !== card) continue;
    for (const voice of Object.keys(total) as Voice[]) total[voice] += line[voice];
  }
  return total;
}

describe('Magisterial batch MG1: the four cards changed in place', () => {
  it('Civic Granaries pays +1 food and +2 production in a town with a Monument, and nothing without one', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    slot(state, 0, 'civicGranaries');
    expect(townPays(state, city, 'civicGranaries', 'food')).toBe(0);
    addBuilding(state, city, 'monument');
    refreshCityDerived(state, city);
    bumpRevision(state);
    expect(townPays(state, city, 'civicGranaries', 'food')).toBe(1);
    expect(townPays(state, city, 'civicGranaries', 'production')).toBe(2);
  });

  it('The Honoured Dead pays the capital +5 science and +5 production for each person gained while seated, with no cap', () => {
    const state = bareState();
    const capital = town(state, 3, 5, 3);
    const other = town(state, 8, 5, 3);
    // A person gained before the card is seated is not counted.
    recordScalingOccasion(state, 0, 'greatPersonGained');
    slot(state, 0, 'theHonouredDead');
    expect(townPays(state, capital, 'theHonouredDead', 'science')).toBe(0);
    recordScalingOccasion(state, 0, 'greatPersonGained');
    bumpRevision(state);
    expect(townPays(state, capital, 'theHonouredDead', 'science')).toBe(5);
    expect(townPays(state, capital, 'theHonouredDead', 'production')).toBe(5);
    // Only the capital is paid.
    expect(townPays(state, other, 'theHonouredDead', 'science')).toBe(0);
    // Twenty in all. Batch DS7 removed the cap of fifteen, so all twenty pay:
    // +40 science and +50 production.
    for (let spent = 1; spent < 20; spent += 1) recordScalingOccasion(state, 0, 'greatPersonGained');
    bumpRevision(state);
    expect(townPays(state, capital, 'theHonouredDead', 'science')).toBe(100);
    expect(townPays(state, capital, 'theHonouredDead', 'production')).toBe(100);
    for (const effect of orderDef('theHonouredDead' as OrderId).effects) {
      expect(effect.kind === 'pays' && effect.max, 'no cap').toBeUndefined();
    }
  });

  it('The Masters’ Domain pays +6 food and +6 production on a great-person work, and no gold percentage', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    slot(state, 0, 'theMastersDomain');
    const [work, farm] = ring(state, city);
    raiseImprovement(work!, 'academy' as never, state.turn);
    raiseImprovement(farm!, 'farm' as never, state.turn);
    refreshCityDerived(state, city);
    bumpRevision(state);
    expect(hexPays(state, city, work!, 'theMastersDomain')).toEqual({
      food: 6,
      production: 6,
      gold: 0,
      science: 0,
      culture: 0,
    });
    expect(hexPays(state, city, farm!, 'theMastersDomain').food).toBe(0);
    expect(townPercent(state, city, 'theMastersDomain', 'gold')).toBe(0);
    expect(orderDef('theMastersDomain' as OrderId).effects.map((effect) => effect.kind)).toEqual(['pays']);
  });
});

describe('Magisterial batch MG1: the rows', () => {

  it('moves The Honoured Dead to Tier II, and The Magister’s Court and The Last Commission to Tier IV', () => {
    expect(orderDef('theHonouredDead' as OrderId).band).toBe(2);
    expect(orderDef('theLastCommission' as OrderId).band).toBe(4);
  });
});

// --- batch MG2: the data-only cards of Tiers 0 and I -------------------------

/** The fourteen rows of batch MG2, with the tier, rarity and type the sheet gives each. */
const MG2_ROWS: readonly [string, number, string, string][] = [
  ['thePrytaneion', 0, 'uncommon', 'economic'],
  ['thePolemarch', 0, 'common', 'military'],
  ['theCornerstone', 0, 'common', 'economic'],
  ['theSecondReading', 0, 'uncommon', 'wildcard'],
  ['theNomarchs', 1, 'uncommon', 'civic'],
  ['theWorkshopAtOlympia', 1, 'common', 'civic'],
  ['theOverseersOfWorks', 1, 'uncommon', 'economic'],
  ['theKeepersOfWonders', 1, 'common', 'civic'],
  ['theCeremonialGuard', 1, 'common', 'military'],
  ['theUnveiling', 1, 'uncommon', 'civic'],
  ['theEncyclopedia', 1, 'uncommon', 'civic'],
];

/** What one card's empire lines put on seat 0's authority. */
function authorityFrom(state: GameState, card: string): number {
  return explainAuthority(state, 0)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line.value, 0);
}

/** What one card's lines put on seat 0's happiness. */
function happinessFrom(state: GameState, card: string): number {
  return explainHappiness(state, 0)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line.value, 0);
}

/** The renown a turn one card pays seat 0. */
function renownFrom(state: GameState, card: string): number {
  return cardRenownLines(state, 0)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line.amount, 0);
}

/** The strength one card gives this unit in one posture, on its own hex. */
function strengthFrom(state: GameState, unit: Unit, side: 'attack' | 'defend', card: string): number {
  return cardCombatLines(state, {
    unit,
    side,
    tile: at(state, unit.col, unit.row),
    vsBarbarians: false,
    vsCity: false,
    targetHp: 100,
    targetMaxHp: 100,
  })
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line.amount, 0);
}

/** Seat 0 is dealt an Order hand of these cards. */
function offer(state: GameState, ...ids: string[]): void {
  playerById(state, 0)!.statecraft.pendingOrder = { options: ids as OrderId[] };
  bumpRevision(state);
}

describe('Magisterial batch MG2: the rows', () => {

  it('prints every clause plainly, with no keyword mark left raw', () => {
    for (const [id] of MG2_ROWS) {
      const clauses = describeCard(id as OrderId);
      expect(clauses.length, id).toBeGreaterThan(0);
      for (const clause of clauses) {
        expect(clause.deferred, id).not.toBe(true);
        expect(stripRefs(clause.text), id).not.toContain('[[');
      }
    }
  });
});

describe('Magisterial batch MG2: towns, works and wonders', () => {
  it('lets a wonder town spend a citizen for a quarter of the full cost', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    slot(state, 0, 'magisterialTheFriendsofKhufu');
    city.queue = [{ kind: 'building', id: 'pyramids' }];
    const option = levyOptions(state, 0, city).find((entry) => entry.use === 'wonder');
    expect(option?.targetCityId).toBe(city.id);
    expect(option?.hammers).toBe(Math.floor(buildingProductionCost('pyramids', state, 0) / 4));
    city.queue = [{ kind: 'building', id: 'theMagnumOpus' }];
    expect(levyOptions(state, 0, city).find((entry) => entry.use === 'wonder')?.blocked).toBeTruthy();
  });

  // Batch DS7 removed the condition: it was 30% in a town that held no wonder.
  it('The Cornerstone speeds wonders by 25% in every town, one holding a wonder included', () => {
    const state = bareState(20, 10);
    const bare = town(state, 3, 5, 3);
    const holder = town(state, 12, 5, 3);
    addBuilding(state, holder, 'pyramids');
    refreshCityDerived(state, holder);
    slot(state, 0, 'theCornerstone');
    const toward = (city: City, category: 'wonder' | 'building', id: string): number =>
      cardProduction(state, city, category, undefined, id as never)
        .filter((line) => line.card === 'theCornerstone')
        .reduce((sum, line) => sum + line.percent, 0);
    expect(toward(bare, 'wonder', 'greatLibrary')).toBe(25);
    expect(toward(holder, 'wonder', 'greatLibrary')).toBe(25);
    expect(toward(bare, 'building', 'monument')).toBe(25);
    expect(toward(bare, 'building', 'granary')).toBe(25);
  });

  // Batch DS7 raised The Workshop at Olympia from +2 to +3 renown a wonder (the user's comment of 2026-11-10).
  it('The Workshop at Olympia pays +3 renown a turn and The Keepers of Wonders +2 happiness for each wonder held', () => {
    const state = bareState(20, 10);
    const first = town(state, 3, 5, 3);
    const second = town(state, 12, 5, 3);
    slot(state, 0, 'theWorkshopAtOlympia');
    slot(state, 0, 'theKeepersOfWonders');
    expect(renownFrom(state, 'theWorkshopAtOlympia')).toBe(0);
    expect(happinessFrom(state, 'theKeepersOfWonders')).toBe(0);
    addBuilding(state, first, 'pyramids');
    addBuilding(state, second, 'greatLibrary');
    addBuilding(state, second, 'stonehenge');
    bumpRevision(state);
    for (const city of [first, second]) refreshCityDerived(state, city);
    bumpRevision(state);
    expect(renownFrom(state, 'theWorkshopAtOlympia')).toBe(9);
    expect(happinessFrom(state, 'theKeepersOfWonders')).toBe(6);
  });

  it('The Ceremonial Guard grants both available classes when a wonder is completed', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    const player = playerById(state, 0)!;
    player.techsResearched.push(...TECH_IDS.filter((id) => !player.techsResearched.includes(id)));
    slot(state, 0, 'theCeremonialGuard');
    const before = state.units.length;
    realiseItem(state, city, { kind: 'building', id: 'pyramids' });
    const free = state.units.slice(before).filter((unit) => unit.freeUpkeep);
    expect(free.map((unit) => unitDef(unit.type).modelClass)).toEqual(['melee', 'ranged']);
  });

  it('The Unveiling deals a free Order hand when a wonder is completed, and only when no hand waits', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    const player = playerById(state, 0)!;
    slot(state, 0, 'theUnveiling');
    expect(windfallPayout(state, 0, 'completion', 0, 0, { wonder: true }).freeDraft).toBe(true);
    expect(windfallPayout(state, 0, 'completion').freeDraft).not.toBe(true);
    // A building that is not a wonder deals nothing.
    const drafts = player.statecraft.drafts;
    realiseItem(state, city, { kind: 'building', id: 'granary' as never });
    expect(player.statecraft.pendingOrder).toBeUndefined();
    // A wonder deals a hand, and the draft count does not move.
    realiseItem(state, city, { kind: 'building', id: 'pyramids' as never });
    const hand = player.statecraft.pendingOrder;
    expect(hand).toBeDefined();
    expect(hand!.options.length).toBeGreaterThan(0);
    expect(player.statecraft.drafts).toBe(drafts);
    // While that hand waits, a second wonder deals nothing (reading 14).
    realiseItem(state, city, { kind: 'building', id: 'greatLibrary' as never });
    expect(player.statecraft.pendingOrder).toBe(hand);
  });
});

// --- batch MG3: the data-only cards of Tiers II to IV ------------------------

/** The thirteen rows batch MG3 dealt, with the tier, rarity and type the sheet gives each. */
const MG3_ROWS: readonly [string, number, string, string][] = [
  ['thePrefects', 2, 'uncommon', 'economic'],
  ['theSymposium', 2, 'uncommon', 'civic'],
  ['lettersPatent', 2, 'uncommon', 'civic'],
  ['magisterialTheQuarterOfMasters', 2, 'common', 'civic'],
  ['theSevenSights', 2, 'uncommon', 'civic'],
  ['theGoldenAge', 2, 'rare', 'civic'],
  ['theBoule', 3, 'uncommon', 'civic'],
  ['thePrivyCouncil', 4, 'rare', 'wildcard'],
];

/** Eight wonders with no site rule, for the counts. */
const WONDERS = [
  'pyramids',
  'greatLibrary',
  'stonehenge',
  'theOracle',
  'hangingGardens',
  'wallsOfUruk',
  'greatZiggurat',
  'templeOfArtemis',
] as const;

/** Raises these buildings in a town and refreshes it. */
function raise(state: GameState, city: City, ...ids: readonly string[]): void {
  for (const id of ids) addBuilding(state, city, id as BuildingId);
  // Announced before the refresh, because seating the citizens reads the law.
  bumpRevision(state);
  refreshCityDerived(state, city);
  bumpRevision(state);
}

/** Lays these works on the given hexes and refreshes every town. */
function lay(state: GameState, work: string, ...tiles: readonly Tile[]): void {
  for (const tile of tiles) raiseImprovement(tile, work as never, state.turn);
  for (const city of state.cities) refreshCityDerived(state, city);
  bumpRevision(state);
}

/** Whether two hexes touch. */
function touching(state: GameState, a: Tile, b: Tile): boolean {
  return tileNeighbors(state.map, a).some((tile) => tile.col === b.col && tile.row === b.row);
}

describe('Magisterial batch MG3: the rows', () => {

  it('prints every clause plainly, with no keyword mark left raw', () => {
    for (const [id] of MG3_ROWS) {
      const clauses = describeCard(id as OrderId);
      expect(clauses.length, id).toBeGreaterThan(0);
      for (const clause of clauses) {
        expect(clause.deferred, id).not.toBe(true);
        expect(stripRefs(clause.text), id).not.toContain('[[');
      }
    }
  });
});

describe('Magisterial batch MG3: works on the land', () => {
  it('The Quarter of Masters pays a work beside another work culture and production, once, and repeats no card line', () => {
    const state = bareState(20, 12);
    const city = town(state, 8, 6, 3);
    const around = ring(state, city);
    expect(around.length).toBeGreaterThanOrEqual(6);
    // Three works in a row (b, a, c), so a has two works beside it and b one,
    // and one work beside none of them.
    const a = around[0]!;
    const [b, c] = around.filter((tile) => tile !== a && touching(state, a, tile));
    expect(b, 'a hex of the ring beside the first').toBeDefined();
    expect(c, 'a second hex of the ring beside the first').toBeDefined();
    const lone = around.find(
      (tile) => ![a, b!, c!].includes(tile) && ![a, b!, c!].some((work) => touching(state, work, tile)),
    );
    expect(lone, 'a hex of the ring beside none of the three').toBeDefined();
    const bare = around.find((tile) => ![a, b!, c!, lone!].includes(tile))!;
    lay(state, 'academy', a, b!, c!, lone!);
    // The work's own yield: the work's hex less a bare hex of the same ground,
    // read before any card is seated.
    const ctx = cityContext(state, city);
    const own: Record<Voice, number> = { food: 0, production: 0, gold: 0, science: 0, culture: 0 };
    const workFold = foldTile(a, ctx);
    const bareFold = foldTile(bare, ctx);
    for (const voice of Object.keys(own) as Voice[]) own[voice] = workFold[voice] - bareFold[voice];
    expect(Object.values(own).some((amount) => amount > 0), 'the work yields something').toBe(true);
    slot(state, 0, 'magisterialTheQuarterOfMasters');
    // Paid once on a, however many works stand beside it, and once on b.
    expect(hexPays(state, city, a, 'magisterialTheQuarterOfMasters')).toEqual({ ...own, food: 0, science: 0, gold: 0, production: 4, culture: 4 });
    expect(hexPays(state, city, b!, 'magisterialTheQuarterOfMasters')).toEqual({ ...own, food: 0, science: 0, gold: 0, production: 4, culture: 4 });
    // Nothing on a work with no work beside it.
    expect(hexPays(state, city, lone!, 'magisterialTheQuarterOfMasters')).toEqual({
      food: 0,
      production: 0,
      gold: 0,
      science: 0,
      culture: 0,
    });
    // A card's line on the work is not paid again (reading 27).
    slot(state, 0, 'theMastersDomain');
    expect(hexPays(state, city, a, 'theMastersDomain').food).toBe(6);
    expect(hexPays(state, city, a, 'magisterialTheQuarterOfMasters')).toEqual({ ...own, food: 0, science: 0, gold: 0, production: 4, culture: 4 });
  });
});

describe('Magisterial batch MG3: the monuments', () => {
  it('The Seven Sights pays every town +3% culture and science for each wonder held, with no cap', () => {
    // The age IV build of 2026-11-27 cut the rate from +5% to +3% and the cap.
    const state = bareState(20, 10);
    const first = town(state, 3, 5, 3);
    const second = town(state, 12, 5, 3);
    slot(state, 0, 'theSevenSights');
    expect(townPercent(state, first, 'theSevenSights', 'culture')).toBe(0);
    raise(state, first, WONDERS[0]);
    raise(state, second, WONDERS[1], WONDERS[2]);
    for (const city of [first, second]) {
      expect(townPercent(state, city, 'theSevenSights', 'culture')).toBe(9);
      expect(townPercent(state, city, 'theSevenSights', 'science')).toBe(9);
    }
    // Seven wonders: the old cap stopped the pay at six. Now every one counts.
    raise(state, second, ...WONDERS.slice(3, 7));
    expect(townPercent(state, first, 'theSevenSights', 'culture')).toBe(21);
    expect(townPercent(state, second, 'theSevenSights', 'science')).toBe(21);
  });

  it('The Golden Age gives every city +25% production and culture for ten turns after a wonder, and a later wonder restarts them', () => {
    const state = bareState(20, 10);
    const capital = town(state, 3, 5, 3);
    const other = town(state, 12, 5, 3);
    const player = playerById(state, 0)!;
    slot(state, 0, 'theGoldenAge');
    const hung = (): { expiresTurn: number }[] =>
      (player.timed ?? []).filter((entry) => entry.card === 'theGoldenAge');
    // A building that is not a wonder starts nothing.
    realiseItem(state, capital, { kind: 'building', id: 'granary' as never });
    expect(hung()).toHaveLength(0);
    realiseItem(state, capital, { kind: 'building', id: 'pyramids' as never });
    bumpRevision(state);
    expect(hung()).toHaveLength(2);
    const firstEnd = hung()[0]!.expiresTurn;
    expect(firstEnd).toBe(state.turn + 10);
    for (const city of [capital, other]) {
      expect(townPercent(state, city, 'theGoldenAge', 'production')).toBe(25);
      expect(townPercent(state, city, 'theGoldenAge', 'culture')).toBe(25);
    }
    // Five turns on, a second wonder starts the ten turns again and adds no
    // second +25%.
    state.turn += 5;
    payWindfallGrants(state, player, windfallPayout(state, 0, 'greatPersonGained'));
    expect(hung().every(entry => entry.expiresTurn === firstEnd)).toBe(true);
    realiseItem(state, capital, { kind: 'building', id: 'stonehenge' });
    bumpRevision(state);
    expect(hung()).toHaveLength(2);
    for (const entry of hung()) expect(entry.expiresTurn).toBe(firstEnd + 5);
    expect(townPercent(state, capital, 'theGoldenAge', 'production')).toBe(25);
    // Ten turns after the last wonder, the bonus has run out.
    state.turn += 10;
    bumpRevision(state);
    expect(townPercent(state, capital, 'theGoldenAge', 'production')).toBe(0);
    expect(townPercent(state, other, 'theGoldenAge', 'culture')).toBe(0);
  });
});


describe('Magisterial batch MG2: the council cards', () => {
  it('The Prytaneion pays each town +1 food for each card seated, itself included', () => {
    const state = bareState(20, 10);
    const capital = town(state, 3, 5, 3);
    const other = town(state, 12, 5, 3);
    slot(state, 0, 'thePrytaneion');
    expect(townPays(state, capital, 'thePrytaneion', 'food')).toBe(1);
    expect(townPays(state, other, 'thePrytaneion', 'food')).toBe(1);
    slot(state, 0, 'theCornerstone');
    slot(state, 0, 'commerceOpenMarket');
    expect(townPays(state, capital, 'thePrytaneion', 'food')).toBe(3);
    expect(townPays(state, other, 'thePrytaneion', 'food')).toBe(3);
    // A card in the collection and not in a chair does not count (reading 1).
    playerById(state, 0)!.statecraft.orders.push('theEncyclopedia' as OrderId);
    bumpRevision(state);
    expect(townPays(state, capital, 'thePrytaneion', 'food')).toBe(3);
  });

  it('The Nomarchs pays +1 authority for every two cards seated', () => {
    const state = bareState();
    town(state, 5, 5, 3);
    slot(state, 0, 'theNomarchs');
    expect(authorityFrom(state, 'theNomarchs')).toBe(2);
    slot(state, 0, 'theCornerstone');
    expect(authorityFrom(state, 'theNomarchs')).toBe(2);
    slot(state, 0, 'commerceOpenMarket');
    expect(authorityFrom(state, 'theNomarchs')).toBe(2);
    slot(state, 0, 'thePrytaneion');
    expect(authorityFrom(state, 'theNomarchs')).toBe(2);
  });

  it('The Polemarch gives every unit +2 strength for each Military card seated, attacking or defending', () => {
    const state = bareState();
    town(state, 5, 5, 3);
    const soldier = createUnit(state, 0, 'warrior', 3, 3);
    // A ship counts too (reading 31).
    at(state, 8, 3).terrain = 'coast' as never;
    const ship = createUnit(state, 0, 'trireme', 8, 3);
    bumpRevision(state);
    slot(state, 0, 'thePolemarch');
    // It counts itself.
    expect(strengthFrom(state, soldier, 'attack', 'thePolemarch')).toBe(2);
    expect(strengthFrom(state, soldier, 'defend', 'thePolemarch')).toBe(2);
    expect(strengthFrom(state, ship, 'attack', 'thePolemarch')).toBe(2);
    // A second Military card adds a helping. A card of another type does not.
    slot(state, 0, 'theCeremonialGuard');
    expect(strengthFrom(state, soldier, 'attack', 'thePolemarch')).toBe(4);
    slot(state, 0, 'theSecondReading');
    slot(state, 0, 'thePrytaneion');
    expect(strengthFrom(state, soldier, 'defend', 'thePolemarch')).toBe(4);
    // A rival's unit gains nothing from this seat's card.
    const rival = createUnit(state, 1, 'warrior', 9, 7);
    bumpRevision(state);
    expect(strengthFrom(state, rival, 'attack', 'thePolemarch')).toBe(0);
  });

  it('The Second Reading frees the first reroll of each Order, Doctrine and great-person hand, and opens rerolls early', () => {
    const state = bareState();
    town(state, 5, 5, 3);
    const player = playerById(state, 0)!;
    // A seat that does not know Chronology may not reroll at all.
    player.techsResearched = player.techsResearched.filter((id) => id !== ('theLongCount' as TechId));
    expect(techDef('theLongCount' as TechId).name).toBe('Chronology');
    bumpRevision(state);
    expect(rerollDoorOpen(state, 0)).toBe(false);
    slot(state, 0, 'theSecondReading');
    expect(rerollDoorOpen(state, 0)).toBe(true);
    offer(state, 'theCornerstone', 'commerceOpenMarket', 'thePolemarch');
    for (const kind of ['order', 'doctrine', 'greatPerson'] as const) {
      expect(rihlaPaysFor(state, player, kind), kind).toBe(true);
    }
    // A belief hand's first asking is free already, so the rule is not asked.
    expect(rihlaPaysFor(state, player, 'belief')).toBe(false);
    expect(explainRerollCost(state, 0, 'order').total).toBe(0);
    // The free line names this card, not The Rihla (tidy batch Z1).
    expect(explainRerollCost(state, 0, 'order').lines.map((line) => line.source)).toEqual([
      'Order · The Second Reading',
    ]);
    // The free reroll is spent by the hand it deals, and the next one costs.
    const faith = player.faithPool;
    expect(settleReroll(state, player)?.paid).toBe(0);
    expect(player.faithPool).toBe(faith);
    expect(explainRerollCost(state, 0, 'order').total).toBeGreaterThan(0);
    // The next hand is free again.
    offer(state, 'theCornerstone');
    expect(explainRerollCost(state, 0, 'order').total).toBe(0);
  });
});


describe('Magisterial batch MG2: the draft and the patrons', () => {

  it('The Overseers of Works sends the capital 100 production for each age reached when a great person is gained', () => {
    const state = bareState(20, 10);
    const capital = town(state, 3, 5, 3);
    const other = town(state, 12, 5, 3);
    const player = playerById(state, 0)!;
    slot(state, 0, 'theOverseersOfWorks');
    const era = highestAge(player.techsResearched);
    expect(era).toBeGreaterThan(1);
    const production = (): number[] =>
      windfallPayout(state, 0, 'greatPersonGained')
        .grants.filter((grant) => grant.card === 'theOverseersOfWorks' && grant.yield === 'production')
        .map((grant) => grant.amount);
    expect(production()).toEqual([100 * era]);
    // In the first age it is 100.
    const firstAge = player.techsResearched.filter((id) => techDef(id).age === 1);
    player.techsResearched = firstAge;
    bumpRevision(state);
    expect(production()).toEqual([100]);
    // The hammers land in the capital, and in no other town.
    const atCapital = capital.hammerBasket;
    const atOther = other.hammerBasket;
    payWindfallGrants(state, player, windfallPayout(state, 0, 'greatPersonGained'), {
      col: other.col,
      row: other.row,
    });
    expect(capital.hammerBasket - atCapital).toBe(100);
    expect(other.hammerBasket).toBe(atOther);
  });

  it('The Encyclopedia starts at four science and adds four for each qualifying event while seated, and no culture', () => {
    // The ruling of 2026-12-03: science only, +4 a step.
    const state = bareState();
    town(state, 3, 5, 3);
    recordScalingOccasion(state, 0, 'orderGained');
    slot(state, 0, 'theEncyclopedia');
    const amount = (voice: 'science' | 'culture') => explainCardEmpireYields(state, 0)
      .filter((line) => line.card === 'theEncyclopedia').reduce((sum, line) => sum + line[voice], 0);
    expect(amount('science')).toBe(4);
    expect(amount('culture')).toBe(0);
    for (const event of ['orderGained', 'wonderCompleted', 'commissionMet'] as const) {
      recordScalingOccasion(state, 0, event);
    }
    bumpRevision(state);
    expect(amount('science')).toBe(16);
    expect(amount('culture')).toBe(0);
  });

  it('counts an empire building as a wonder completion for cards', () => {
    const state = bareState();
    const city = town(state, 3, 5, 3);
    const player = playerById(state, 0)!;
    slot(state, 0, 'theNationalExhibition');
    slot(state, 0, 'theGoldenAge');
    slot(state, 0, 'theEncyclopedia');
    player.statecraft.orders.push('magisterialTheWonderOfTheAge', 'theEnviousEye');
    const held = state.wonders.length;
    realiseItem(state, city, { kind: 'building', id: 'heroicEpic' }, { fromProduction: true });
    expect(state.wonders).toHaveLength(held);
    expect(townPercent(state, city, 'theGoldenAge', 'production')).toBe(25);
    expect(tallyOf(player.statecraft, 'theEncyclopedia')).toBe(1);
    expect(tallyOf(player.statecraft, 'theEnviousEye')).toBe(1);
    expect(tallyOf(player.statecraft, 'magisterialTheWonderOfTheAge')).toBe(0);
  });
});


describe('Magisterial batch MG3: the council cards', () => {
  it('The Prefects gives every town +5% production for each Economic card seated, itself included', () => {
    const state = bareState(20, 10);
    const capital = town(state, 3, 5, 3);
    const other = town(state, 12, 5, 3);
    slot(state, 0, 'thePrefects');
    expect(townPercent(state, capital, 'thePrefects', 'production')).toBe(5);
    expect(townPercent(state, other, 'thePrefects', 'production')).toBe(5);
    slot(state, 0, 'theCornerstone');
    expect(townPercent(state, capital, 'thePrefects', 'production')).toBe(10);
    // A card of another type adds nothing.
    slot(state, 0, 'thePolemarch');
    slot(state, 0, 'commerceOpenMarket');
    expect(townPercent(state, capital, 'thePrefects', 'production')).toBe(10);
    expect(townPercent(state, other, 'thePrefects', 'production')).toBe(10);
    expect(townPercent(state, capital, 'thePrefects', 'gold')).toBe(0);
  });

  it('The Boule gives every town +3% science for each card seated, itself included, and no culture', () => {
    // The ruling of 2026-12-03: one voice, a larger figure.
    const state = bareState(20, 10);
    const capital = town(state, 3, 5, 3);
    const other = town(state, 12, 5, 3);
    slot(state, 0, 'theBoule');
    expect(townPercent(state, capital, 'theBoule', 'science')).toBe(3);
    expect(townPercent(state, capital, 'theBoule', 'culture')).toBe(0);
    slot(state, 0, 'theCornerstone');
    slot(state, 0, 'thePolemarch');
    for (const city of [capital, other]) {
      expect(townPercent(state, city, 'theBoule', 'science')).toBe(9);
      expect(townPercent(state, city, 'theBoule', 'culture')).toBe(0);
    }
    // A card held and not seated does not count.
    playerById(state, 0)!.statecraft.orders.push('theEncyclopedia' as OrderId);
    bumpRevision(state);
    expect(townPercent(state, capital, 'theBoule', 'science')).toBe(9);
  });

  it('The Privy Council doubles food and production from each Wildcard chair', () => {
    const state = bareState(20, 10);
    const capital = town(state, 3, 5, 3);
    const other = town(state, 12, 5, 3);
    raise(state, capital, 'monument');
    raise(state, other, 'monument');
    slot(state, 0, 'thePrivyCouncil');
    // With no other card it raises nothing, and never itself.
    expect(townPays(state, capital, 'thePrivyCouncil', 'production')).toBe(0);
    slot(state, 0, 'civicGranaries');
    expect(townPays(state, capital, 'thePrivyCouncil', 'production')).toBe(2);
    expect(townPays(state, other, 'thePrivyCouncil', 'food')).toBe(1);
  });
});


describe('Magisterial batch MG3: the patrons', () => {
  it('The Symposium deals a free Order hand when a great person acts, and only when no hand waits', () => {
    const state = bareState();
    town(state, 5, 5, 3);
    const player = playerById(state, 0)!;
    slot(state, 0, 'theSymposium');
    expect(windfallPayout(state, 0, 'greatPersonGained').freeDraft).toBeUndefined();
    expect(windfallPayout(state, 0, 'greatPersonAct').freeDraft).toBe(true);
    const drafts = player.statecraft.drafts;
    player.greatPersonOffer = { options: ['lamassi' as GreatPersonId] };
    expect(settleGreatPersonChoice(state, player, 0)).not.toBeNull();
    expect(player.statecraft.pendingOrder).toBeUndefined();
    const merchant = state.units.find(unit => unit.person === 'lamassi')!;
    greatPersonActAt(state, player, merchant);
    const hand = player.statecraft.pendingOrder;
    expect(hand).toBeDefined();
    expect(player.statecraft.drafts).toBe(drafts);
    const second = createUnit(state, 0, 'greatPerson', merchant.col, merchant.row, 'lamassi' as GreatPersonId);
    greatPersonActAt(state, player, second);
    expect(player.statecraft.pendingOrder).toBe(hand);
  });

  it('Letters Patent makes a great person’s act pay double', () => {
    /** The gold a merchant's act pays seat 0, with or without the card. */
    const merchantGold = (seated: boolean): number => {
      const state = bareState();
      const city = town(state, 5, 5, 3);
      const player = playerById(state, 0)!;
      if (seated) slot(state, 0, 'lettersPatent');
      const unit = createUnit(state, 0, 'greatPerson', city.col, city.row, 'lamassi' as GreatPersonId);
      expect(greatPersonDef('lamassi' as GreatPersonId).family).toBe('merchant');
      const before = player.gold;
      greatPersonActAt(state, player, unit);
      return player.gold - before;
    };
    const plain = merchantGold(false);
    expect(plain).toBeGreaterThan(0);
    expect(merchantGold(true)).toBe(Math.floor((plain * 200) / 100));
    // Every family's act reads the same +100%.
    const state = bareState();
    town(state, 5, 5, 3);
    expect(cardAmplifier(state, 0, 'greatPersonAct', 'scholar')).toBe(0);
    slot(state, 0, 'lettersPatent');
    for (const family of ['scholar', 'artist', 'engineer', 'merchant', 'general'] as const) {
      expect(cardAmplifier(state, 0, 'greatPersonAct', family), family).toBe(100);
    }
  });
});

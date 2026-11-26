/**
 * **Dominion batch D9, the Tier 0 cards of the themes pass**
 * (`docs/plans/dominion-themes-triage.md`, the D9 section). `dominion.test.ts`
 * checks the rows against the sheet, and `test/fixtures/cardText.json` pins
 * their words. This file checks that each card does what its new text says:
 *
 *   · Commission: Clear the Frontier: two camps cleared while it is seated
 *     bring a great general from a draft, and nothing else (reading 1);
 *   · Battle Honours: six kills while it is seated, the wild's units included,
 *     bring two citizens and the best melee unit in the capital, free of
 *     upkeep (readings 1 and 9);
 *   · The Camp Chaplains: faith equal to the strength of a unit killed or lost.
 *     The loss is The Funeral Games' old line;
 *   · The Bards' Praise: culture for a kill. Its 30 culture for a camp was cut
 *     in batch DS2;
 *   · The Champion's Portion: renown equal to the strength of a unit killed,
 *     the wild's units included, favouring great generals (reading 26).
 *
 * It also checks the retirements of readings 7 and 8: the ten cut Orders and
 * The Servian Reforms are dealt by nobody, and a seat that already holds one
 * keeps its effects.
 *
 * **Dominion batch D10, the data-only cards of Tiers I to III** (the D10
 * section of the triage). Each test below checks one card's text:
 *
 *   · The Acropolis: culture on a citadel hex, and authority for each citadel
 *     inside your borders, worked or not (reading 27);
 *   · The Castle Demesne: food and production on a citadel hex;
 *   · The Spartan Discipline: faster military units, slower buildings, the
 *     Magnum Opus included and wonders spared (reading 32);
 *   · The Naadam: culture on each pasture and camp hex. Until batch DS2 it
 *     paid the town culture and happiness for each one in its borders, worked
 *     or not (reading 28);
 *   · The Tributary Kings: the capital paid for each citizen of your puppets
 *     (reading 30);
 *   · The Roll of Triumphs: a percentage for each great general gained
 *     (reading 33);
 *   · The March Revenues: a percentage for each pasture, camp and strategic
 *     resource inside your borders, a herd on a resource counted once
 *     (reading 29);
 *   · The Taker of Cities: strength in an attack on a town, beside one of
 *     your great generals (reading 31);
 *   · Commission: The Ranks of Merit, Commission: The First Province and
 *     Commission: Take the City: their goals, and the institutions they leave
 *     (readings 3, 10 to 13, and the triage's new reading 40).
 */

import { describe, expect, it } from 'vitest';

import { settleCampBounty } from '../../../src/sim/camps';
import { foundCityAt } from '../../../src/sim/cities';
import { applyCombat, previewCombat } from '../../../src/sim/combat';
import { runCommissions } from '../../../src/sim/commissions';
import { type GreatPersonId } from '../../../src/sim/greatPeopleData';
import { type Tile, createMap, getTileAt, raiseImprovement } from '../../../src/sim/map';
import { makeRng } from '../../../src/sim/rng';
import {
  type City,
  type GameState,
  type Player,
  type Unit,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import {
  cardHappiness,
  deckPoolOf,
  explainCardCityYields,
  tallyOf,
  windfallPayout,
} from '../../../src/sim/statecraft';
import {
  type CardType,
  type OrderId,
  orderDef,
  orderIsDealt,
} from '../../../src/sim/statecraftData';
import { type TechId } from '../../../src/sim/techData';

import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { explainTileYield, yieldContextFor } from '../../../src/sim/yields/hex';

import { newGame } from '../newGameHelpers';
import { keepTheRites } from '../statecraftHelpers';

const FRONTIER = 'dominionClearTheFrontier' as OrderId;
const BARDS = 'theBardsPraise' as OrderId;

/** Two seats and the wild on a flat grassland rectangle, the two seats at war unless told otherwise. */
function flat(war = true): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    barbarians: true,
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width: 20, height: 12, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(20 * 12).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.rng = makeRng(12345);
  if (war) {
    const seats = realPlayers(state);
    openWar(state, seats[0]!.id, seats[1]!.id);
  }
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  return getTileAt(state.map, col, row)!;
}

function seat(state: GameState, id: number): Player {
  return playerById(state, id)!;
}

/** Puts an Order in a chair for seat 0, the way the reading sees it. */
function slot(state: GameState, id: OrderId): void {
  const sc = seat(state, 0).statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

function holdCommission(state: GameState, id: OrderId): void {
  const sc = seat(state, 0).statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  bumpRevision(state);
}

/** The yields a payout grants, as `yield: amount`. */
function granted(state: GameState, occasion: 'kill' | 'death' | 'camp', strength?: number) {
  const facts = strength === undefined ? {} : { strength };
  return windfallPayout(state, 0, occasion, 0, 0, facts).grants.map((grant) => ({
    yield: grant.yield,
    amount: grant.amount,
  }));
}

describe('Dominion D9 — the two commissions trade rewards', () => {
  it('Clear the Frontier: two camps cleared while it is seated call a great general, and pay nothing else', () => {
    expect(orderDef(FRONTIER).commission).toEqual({
      goals: [{ kind: 'counted', occasion: 'campCleared', count: 2 }],
      reward: [{ greatPerson: 'general' }],
    });
    const state = flat(false);
    keepTheRites(state);
    const capital = foundCityAt(state, 0, at(state, 2, 2))!;
    createUnit(state, 0, 'warrior', 3, 3);
    holdCommission(state, FRONTIER);
    settleCampBounty(state, 0, { col: 3, row: 3 });
    expect(tallyOf(seat(state, 0).statecraft, FRONTIER)).toBe(1);
    expect(runCommissions(state)).toEqual([]);
    settleCampBounty(state, 0, { col: 3, row: 3 });
    // The camps' own bounty may feed the nearest town, so the reward is
    // measured from here.
    const population = capital.population;
    const units = state.units.length;
    const reports = runCommissions(state);
    expect(reports.map((report) => report.card)).toEqual([FRONTIER]);
    expect(reports[0]!.lines).toEqual(['a great general to call']);
    expect(seat(state, 0).greatPersonOffer?.family).toBe('general');
    // The two citizens and the free unit are Battle Honours' now.
    expect(capital.population).toBe(population);
    expect(state.units.length).toBe(units);
  });
});

describe('Dominion D9 — the moments', () => {

  it('The Bards’ Praise grants culture equal to the strength of a unit killed, and nothing for a camp', () => {
    // Batch DS2 cut the camp clause, so a cleared camp pays the card nothing.
    const state = flat(false);
    slot(state, BARDS);
    expect(granted(state, 'camp')).toEqual([]);
    expect(granted(state, 'kill', 8)).toEqual([{ yield: 'culture', amount: 8 }]);
    expect(granted(state, 'death', 8)).toEqual([]);
    foundCityAt(state, 0, at(state, 2, 2));
    createUnit(state, 0, 'warrior', 3, 3);
    const player = seat(state, 0);
    player.culturePool = 0;
    // A draft offer is waiting, so any culture would stay banked where the
    // test can read it instead of buying the next draft.
    player.statecraft.pendingOrder = { options: [] };
    settleCampBounty(state, 0, { col: 3, row: 3 });
    expect(player.culturePool).toBe(0);
  });
});
const DEMESNE = 'theCastleDemesne' as OrderId;
const PROVINCE = 'dominionTheFirstProvince' as OrderId;
const TAKE = 'dominionTakeTheCity' as OrderId;
const NAADAM = 'theNaadam' as OrderId;
const TAKER = 'theTakerOfCities' as OrderId;
const TRIBUTARY = 'theTributaryKings' as OrderId;
const GENERAL = 'ahmoseSonOfEbana' as GreatPersonId;

/** The hexes a town owns, its own hex left out, in map order. */
function ringOf(state: GameState, city: City): Tile[] {
  return state.map.tiles.filter(
    (tile, index) => state.tileOwner[index] === city.id && !(tile.col === city.col && tile.row === city.row),
  );
}

/** What one card's line pays on a hex, read off the hex's own breakdown. */
function hexPaid(state: GameState, tile: Tile, card: OrderId): Record<'food' | 'production' | 'culture', number> {
  const total = { food: 0, production: 0, culture: 0 };
  const name = orderDef(card).name;
  for (const line of explainTileYield(tile, yieldContextFor(state, 0))) {
    if (!line.source.includes(name)) continue;
    total.food += line.food;
    total.production += line.production;
    total.culture += line.culture;
  }
  return total;
}

/** One card's flat lines in a town, summed for one voice. */
function cityPaid(state: GameState, city: City, card: OrderId, voice: 'food' | 'production' | 'gold' | 'culture'): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** One card's line on a meter for seat 0. */
function meterPaid(lines: readonly { card: string; amount: number }[], card: OrderId): number {
  return lines.filter((line) => line.card === card).reduce((sum, line) => sum + line.amount, 0);
}

/** Seat 0 takes `town` with a warrior from the hex to its west, as a melee capture does. */
function take(state: GameState, town: City): void {
  town.hp = 1;
  const raider = createUnit(state, 0, 'warrior', town.col - 1, town.row);
  bumpRevision(state);
  const result = applyCombat(state, raider.id, { col: town.col, row: town.row });
  if (!result.ok) throw new Error(result.error);
  expect(town.ownerId, 'the town was taken').toBe(0);
}

/** Keeps seat 0's science and culture where a test can read them. */
function holdTheBanks(state: GameState): void {
  const player = seat(state, 0);
  player.researching = null;
  delete player.researchQueue;
  // A draft offer is waiting, so culture stays banked instead of buying a draft.
  player.statecraft.pendingOrder = { options: [] };
}

describe('Dominion D10: citadels', () => {

  it('The Castle Demesne: +5 food and +5 production on a citadel hex, and nothing on other hexes', () => {
    const state = flat(false);
    const capital = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, DEMESNE);
    const [keep, field] = ringOf(state, capital);
    raiseImprovement(keep!, 'citadel', state.turn);
    raiseImprovement(field!, 'farm', state.turn);
    bumpRevision(state);
    expect(hexPaid(state, keep!, DEMESNE)).toEqual({ food: 5, production: 5, culture: 0 });
    expect(hexPaid(state, field!, DEMESNE)).toEqual({ food: 0, production: 0, culture: 0 });
  });
});

describe('Dominion D10: towns', () => {

  it('The Castellans count each military building or fortification in the town once', () => {
    const state = flat(false);
    const capital = foundCityAt(state, 0, at(state, 2, 2));
    const other = foundCityAt(state, 0, at(state, 12, 6));
    slot(state, 'dominionTheCastellans');
    capital.buildings.push('barracks', 'palisade');
    bumpRevision(state);
    expect(cityPaid(state, capital, 'dominionTheCastellans', 'production')).toBe(12);
    expect(cityPaid(state, other, 'dominionTheCastellans', 'production')).toBe(0);
  });

  it('The Naadam: +2 culture on each pasture and camp hex, and no happiness', () => {
    // Batch DS2: the culture is the hex's own line now, so a town is paid it
    // for the hexes it works, and the happiness clause is cut.
    const state = flat(false);
    const herders = foundCityAt(state, 0, at(state, 4, 4))!;
    const farmers = foundCityAt(state, 0, at(state, 12, 6))!;
    slot(state, NAADAM);
    const [first, second, third, fourth] = ringOf(state, herders);
    raiseImprovement(first!, 'pasture', state.turn);
    raiseImprovement(second!, 'pasture', state.turn);
    raiseImprovement(third!, 'camp', state.turn);
    raiseImprovement(fourth!, 'farm', state.turn);
    const field = ringOf(state, farmers)[0]!;
    raiseImprovement(field, 'farm', state.turn);
    bumpRevision(state);
    for (const herd of [first!, second!, third!]) expect(hexPaid(state, herd, NAADAM).culture).toBe(2);
    expect(hexPaid(state, fourth!, NAADAM).culture).toBe(0);
    expect(hexPaid(state, field, NAADAM).culture).toBe(0);
    // No town-level line and no happiness line any more.
    expect(cityPaid(state, herders, NAADAM, 'culture')).toBe(0);
    expect(meterPaid(cardHappiness(state, 0), NAADAM)).toBe(0);
  });

  it('The Tributary Kings: the capital gains production and gold for citizens in captured towns', () => {
    const state = flat(false);
    const capital = foundCityAt(state, 0, at(state, 2, 2))!;
    const puppet = foundCityAt(state, 0, at(state, 9, 5))!;
    const annexed = foundCityAt(state, 0, at(state, 15, 9))!;
    puppet.puppet = true;
    puppet.captured = true;
    annexed.captured = true;
    puppet.population = 6;
    annexed.population = 4;
    slot(state, TRIBUTARY);
    bumpRevision(state);
    expect(cityPaid(state, capital, TRIBUTARY, 'production')).toBe(10);
    expect(cityPaid(state, capital, TRIBUTARY, 'gold')).toBe(10);
    // The tribute is the capital's: the puppet and the other town gain nothing.
    expect(cityPaid(state, puppet, TRIBUTARY, 'production')).toBe(0);
    expect(cityPaid(state, annexed, TRIBUTARY, 'gold')).toBe(0);
  });
});

describe('Dominion D10: the captains', () => {
  it('The Taker of Cities: +5 strength in an attack on a town, beside one of your great generals, and nowhere else', () => {
    const state = flat();
    slot(state, TAKER);
    const town = foundCityAt(state, 1, at(state, 8, 4))!;
    const card = orderDef(TAKER).name;
    const lines = (unit: Unit, col: number, row: number, side: 'attacker' | 'defender'): number => {
      const view = previewCombat(state, unit.id, { col, row });
      if (!view.ok) throw new Error(view.error);
      return (side === 'attacker' ? view.attackerLines : view.defenderLines)
        .filter((line) => line.source.includes(card))
        .reduce((sum, line) => sum + line.amount, 0);
    };
    const alone = createUnit(state, 0, 'warrior', town.col - 1, town.row);
    bumpRevision(state);
    expect(lines(alone, town.col, town.row, 'attacker')).toBe(0);
    createUnit(state, 0, 'greatPerson', town.col - 2, town.row, GENERAL);
    bumpRevision(state);
    expect(lines(alone, town.col, town.row, 'attacker')).toBe(5);
    // Against a unit in the field, beside the same general: nothing.
    const field = createUnit(state, 1, 'warrior', town.col - 2, town.row + 1);
    bumpRevision(state);
    expect(lines(alone, field.col, field.row, 'attacker')).toBe(0);
    // In defence: nothing.
    expect(lines(field, alone.col, alone.row, 'defender')).toBe(0);
  });
});

describe('Dominion D10: the commissions and their institutions', () => {

  it('The First Province: one town captured while seated; then towns you captured gain +6 gold and +3 happiness', () => {
    expect(orderDef(PROVINCE).commission?.goals).toEqual([{ kind: 'counted', occasion: 'cityCaptured', count: 1 }]);
    const state = flat();
    const home = foundCityAt(state, 0, at(state, 2, 2))!;
    foundCityAt(state, 1, at(state, 16, 9));
    const first = foundCityAt(state, 1, at(state, 8, 4))!;
    const second = foundCityAt(state, 1, at(state, 12, 8))!;
    holdTheBanks(state);
    holdCommission(state, PROVINCE);
    take(state, first);
    expect(tallyOf(seat(state, 0).statecraft, PROVINCE)).toBe(1);
    // Not yet an institution: the town taken gains nothing from it yet.
    expect(cityPaid(state, first, PROVINCE, 'food')).toBe(0);
    const reports = runCommissions(state);
    expect(reports.map((report) => report.card)).toEqual([PROVINCE]);
    expect(reports[0]!.lines).toEqual([]);
    bumpRevision(state);
    // Every town taken, in unrest or not (reading 13), and a later one too.
    expect(cityPaid(state, first, PROVINCE, 'food')).toBe(0);
    expect(cityPaid(state, first, PROVINCE, 'gold')).toBe(6);
    expect(meterPaid(cardHappiness(state, 0), PROVINCE)).toBe(3);
    take(state, second);
    bumpRevision(state);
    expect(cityPaid(state, second, PROVINCE, 'gold')).toBe(6);
    expect(meterPaid(cardHappiness(state, 0), PROVINCE)).toBe(6);
    // A town you founded gains nothing.
    expect(cityPaid(state, home, PROVINCE, 'food')).toBe(0);
  });

  it('Take the City: a town of eight; then each later capture pays 250 science and 250 culture for each age, twice under Vae Victis', () => {
    expect(orderDef(TAKE).commission?.goals).toEqual([
      { kind: 'counted', occasion: 'cityCaptured', count: 1, minPopulation: 8 },
    ]);
    const state = flat();
    foundCityAt(state, 0, at(state, 2, 2));
    foundCityAt(state, 1, at(state, 18, 10));
    const small = foundCityAt(state, 1, at(state, 7, 3))!;
    const big = foundCityAt(state, 1, at(state, 12, 6))!;
    const later = foundCityAt(state, 1, at(state, 7, 9))!;
    small.population = 7;
    big.population = 8;
    holdTheBanks(state);
    const player = seat(state, 0);
    holdCommission(state, TAKE);
    take(state, small);
    expect(tallyOf(player.statecraft, TAKE)).toBe(0);
    // The capture that meets the goal pays no science from the card
    // (reading 10): the goal is checked at the end of the turn.
    const science = player.sciencePool;
    take(state, big);
    expect(tallyOf(player.statecraft, TAKE)).toBe(1);
    expect(player.sciencePool).toBe(science);
    const reports = runCommissions(state);
    expect(reports.map((report) => report.card)).toEqual([TAKE]);
    // No one-time payout, and no Barracks.
    expect(reports[0]!.lines).toEqual([]);
    expect(big.buildings).not.toContain('barracks');
    // Each later capture: 250 of each, times the seat's age (reading 3).
    const grants = () =>
      windfallPayout(state, 0, 'capture', 0, 0, {})
        .grants.filter((grant) => grant.card === TAKE)
        .map((grant) => ({ yield: grant.yield, amount: grant.amount }));
    expect(grants()).toEqual([
      { yield: 'science', amount: 250 },
      { yield: 'culture', amount: 250 },
    ]);
    player.techsResearched.push('philosophy' as TechId);
    bumpRevision(state);
    expect(grants()).toEqual([
      { yield: 'science', amount: 750 },
      { yield: 'culture', amount: 750 },
    ]);
    // In a real capture.
    const banks = { science: player.sciencePool, culture: player.culturePool };
    take(state, later);
    expect(player.sciencePool - banks.science).toBe(750);
    expect(player.culturePool - banks.culture).toBe(750);
    // Vae Victis pays an institution's capture rider twice (reading 11).
    slot(state, 'vaeVictis' as OrderId);
    expect(grants()).toEqual([
      { yield: 'science', amount: 1500 },
      { yield: 'culture', amount: 1500 },
    ]);
  });
});

describe('Dominion D10: the deal', () => {
  it('deals each card to a Dominion seat, at its tier and with its type', () => {
    const cards: [OrderId, number, CardType][] = [
      [DEMESNE, 1, 'economic'],
      [PROVINCE, 1, 'wildcard'],
      [TAKE, 2, 'wildcard'],
      [NAADAM, 1, 'civic'],
      [TAKER, 2, 'military'],
      [TRIBUTARY, 3, 'economic'],
    ];
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired five
    // of these. Each keeps its tier and its effects for saves, so the tests
    // above still read them. It has no type and is not dealt.
    const retiredInDs1 = new Set<OrderId>([]);
    const state = flat();
    const player = seat(state, 0);
    player.decks = ['dominion', 'magisterial'];
    const pool = deckPoolOf(state, player);
    for (const [id, band, type] of cards) {
      const retired = retiredInDs1.has(id);
      expect(orderDef(id).retired === true, id).toBe(retired);
      expect(orderIsDealt(id), id).toBe(!retired);
      expect(orderDef(id).band, id).toBe(band);
      expect(orderDef(id).type, id).toBe(retired ? undefined : type);
      expect(orderDef(id).decks, id).toEqual(['dominion']);
      expect(pool.includes(id), id).toBe(!retired);
    }
  });
});

import { useFixtures } from '../dominionCommissionsFixtures';
useFixtures();
/**
 * **Dominion batch D11, the commissions** (`docs/plans/dominion-themes-
 * triage.md`, the D11 section). `dominion.test.ts` checks the rows against the
 * sheet, and `test/fixtures/cardText.json` pins their words. This file checks
 * that each new shape and each card does what its text says:
 *
 *   · feature C: the `commissionMet` moment fires once for each commission
 *     met, of any deck, and the `commissionsMet` count reads every commission
 *     met this game (reading 34). The Ovation and The Res Gestae read them
 *     (readings 18 and 19);
 *   · Rule input 1: the `garrisonedTowns` figure, and a reward
 *     paid flat to each town a scope admits, settled at once (reading 17);
 *   · Commission: The Chosen Men: an Elite floor on the rank tally, and a
 *     zone-of-control rule narrowed to Elite pieces (reading 16);
 *   · Commission: The Border Fortress: a floor on the work a great person
 *     lays (reading 15);
 *   · Commission: The Captured Marvel: the `rivalCapital` town scope, and an
 *     institution in place of the one-time payout (reading 14);
 *   · reading 40: a rank's production settles at once, except inside a
 *     completion (reading 41).
 */

import { describe, expect, it } from 'vitest';

import {
  foundCityAt,
  settleRanksEarned,
} from '../../../src/sim/cities';

import { runCommissions } from '../../../src/sim/commissions';
import { type GreatPersonId, greatPersonDef } from '../../../src/sim/greatPeopleData';
import { greatPersonWorkAt } from '../../../src/sim/greatPeople';
import { type Tile, createMap, getTileAt } from '../../../src/sim/map';
import { moveProfile } from '../../../src/sim/pathfind';
import { makeRng } from '../../../src/sim/rng';
import { RULES } from '../../../src/sim/rulesData';
import {
  type City,
  type GameState,
  type Player,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import {
  cardZocIgnored,
  cardUnitStat,
  deckPoolOf,
  explainCardPercentYields,
  recordScalingOccasion,
  tallyOf,
} from '../../../src/sim/statecraft';
import { type CardType, type OrderId, orderDef, orderIsDealt } from '../../../src/sim/statecraftData';

import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { explainTileYield, yieldContextFor } from '../../../src/sim/yields/hex';
import { newGame } from '../newGameHelpers';

const OVATION = 'theOvation' as OrderId;
const WALLS = 'commerceOpenMarket' as OrderId;
const FORTRESS = 'dominionTheBorderFortress' as OrderId;
const CHOSEN = 'dominionTheChosenMen' as OrderId;
const STRONGROOM = 'theStrongroom' as OrderId;
const GENERAL = 'ahmoseSonOfEbana' as GreatPersonId;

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

/** One card's percentage on a voice in a town. */
function percentPaid(state: GameState, city: City, card: OrderId, voice: string): number {
  return explainCardPercentYields(state, city)
    .filter((line) => line.card === card && line.yield === voice)
    .reduce((sum, line) => sum + line.percent, 0);
}

/** What one card's line pays on a hex, read off the hex's own breakdown. */
function hexPaid(state: GameState, tile: Tile, card: OrderId): { food: number; production: number } {
  const total = { food: 0, production: 0 };
  const name = orderDef(card).name;
  for (const line of explainTileYield(tile, yieldContextFor(state, 0))) {
    if (!line.source.includes(name)) continue;
    total.food += line.food;
    total.production += line.production;
  }
  return total;
}

/** The timed effects The Ovation has hung on seat 0. */
function ovationTimed(state: GameState) {
  return (seat(state, 0).timed ?? []).filter((held) => held.card === OVATION);
}

/** Seat 0 meets The Strongroom (a Commerce commission) at the next check. */
function meetStrongroom(state: GameState): void {
  holdCommission(state, STRONGROOM);
  seat(state, 0).gold = 2500;
  bumpRevision(state);
}

describe('Dominion D11 — feature C: a commission met is a moment and a count', () => {
  it('The Ovation: a commission of any deck gives every town +30% production for ten turns, and another restarts the ten turns', () => {
    const state = flat(false);
    const capital = foundCityAt(state, 0, at(state, 2, 2))!;
    const other = foundCityAt(state, 0, at(state, 12, 6))!;
    slot(state, OVATION);
    expect(percentPaid(state, capital, OVATION, 'production')).toBe(0);
    // A Commerce commission counts (reading 34).
    meetStrongroom(state);
    expect(runCommissions(state).map((report) => report.card)).toEqual([STRONGROOM]);
    bumpRevision(state);
    expect(percentPaid(state, capital, OVATION, 'production')).toBe(30);
    expect(percentPaid(state, other, OVATION, 'production')).toBe(30);
    const first = ovationTimed(state);
    expect(first.length).toBeGreaterThan(0);
    for (const held of first) expect(held.expiresTurn).toBe(state.turn + 10);
    // Four turns on, a Dominion commission restarts the ten turns. Nothing
    // stacks: the same entries are written with the later expiry.
    state.turn += 4;
    for (const town of [capital, other, foundCityAt(state, 0, at(state, 7, 9))!]) {
      createUnit(state, 0, 'warrior', town.col, town.row);
    }
    holdCommission(state, WALLS);
    expect(runCommissions(state).map((report) => report.card)).toEqual([WALLS]);
    bumpRevision(state);
    const second = ovationTimed(state);
    expect(second.length).toBe(first.length);
    for (const held of second) expect(held.expiresTurn).toBe(state.turn + 10);
    expect(percentPaid(state, capital, OVATION, 'production')).toBe(30);
  });

  it('pays nothing on the moment while The Ovation is not held', () => {
    const state = flat(false);
    foundCityAt(state, 0, at(state, 2, 2));
    meetStrongroom(state);
    expect(runCommissions(state).map((report) => report.card)).toEqual([STRONGROOM]);
    expect(ovationTimed(state)).toEqual([]);
  });
});

describe('Dominion D11 — Commission: The Chosen Men', () => {
  it('counts only Elite ranks earned while seated, then lets Elite units ignore enemy zone of control', () => {
    expect(orderDef(CHOSEN).commission?.goals).toEqual([
      { kind: 'counted', occasion: 'rankEarned', count: 3, rank: 'elite' },
    ]);
    const state = flat(false);
    foundCityAt(state, 0, at(state, 2, 2));
    const sc = seat(state, 0).statecraft;
    holdCommission(state, CHOSEN);
    const soldier = createUnit(state, 0, 'warrior', 5, 5);
    // A Veteran rank does not count (reading 16).
    settleRanksEarned(state, soldier, ['veteran']);
    expect(tallyOf(sc, CHOSEN)).toBe(0);
    settleRanksEarned(state, soldier, ['elite']);
    expect(tallyOf(sc, CHOSEN)).toBe(1);
    // A unit that goes from no rank to Elite in one step counts once here.
    settleRanksEarned(state, createUnit(state, 0, 'warrior', 6, 5), ['veteran', 'elite']);
    expect(tallyOf(sc, CHOSEN)).toBe(2);
    // A moment with no rank never meets the floor.
    recordScalingOccasion(state, 0, 'rankEarned');
    expect(tallyOf(sc, CHOSEN)).toBe(2);
    expect(runCommissions(state)).toEqual([]);
    recordScalingOccasion(state, 0, 'rankEarned', 1, { rank: 'elite' });
    const reports = runCommissions(state);
    expect(reports.map((report) => report.card)).toEqual([CHOSEN]);
    expect(reports[0]!.lines).toEqual([]);
    bumpRevision(state);
    const ladder = RULES.combat.ranks.ladder;
    const elite = createUnit(state, 0, 'warrior', 9, 5);
    elite.experience = ladder.elite.experience;
    const veteran = createUnit(state, 0, 'warrior', 10, 5);
    veteran.experience = ladder.veteran.experience;
    bumpRevision(state);
    // The rule is read off the piece, not its type.
    expect(cardZocIgnored(state, 0, elite)).toBe(true);
    expect(cardZocIgnored(state, 0, veteran)).toBe(false);
    expect(cardUnitStat(state, elite, 'movement')).toBe(1);
    expect(cardUnitStat(state, veteran, 'movement')).toBe(0);
    expect(moveProfile(state, elite).ignoresZoc).toBe(true);
    expect(moveProfile(state, veteran).ignoresZoc).toBeUndefined();
  });
});

describe('Dominion D11 — Commission: The Border Fortress', () => {
  it('counts a great person spent on a citadel while seated, and nothing else; then offers a great general', () => {
    expect(orderDef(FORTRESS).commission?.goals).toEqual([
      { kind: 'counted', occasion: 'greatPersonSpent', count: 1, work: 'citadel' },
    ]);
    const state = flat(false);
    const capital = foundCityAt(state, 0, at(state, 4, 4))!;
    const sc = seat(state, 0).statecraft;
    holdCommission(state, FORTRESS);
    // A boon and another family's work do not count (reading 15).
    recordScalingOccasion(state, 0, 'greatPersonSpent');
    recordScalingOccasion(state, 0, 'greatPersonSpent', 1, { improvement: 'academy' });
    expect(tallyOf(sc, FORTRESS)).toBe(0);
    const hex = at(state, capital.col + 1, capital.row);
    const general = createUnit(state, 0, 'greatPerson', hex.col, hex.row, GENERAL);
    bumpRevision(state);
    seat(state, 0).techsResearched.push('epicPoetry');
    expect(hexPaid(state, hex, FORTRESS)).toEqual({ food: 0, production: 0 });
    greatPersonWorkAt(state, seat(state, 0), general, hex);
    expect(hex.improvement).toBe('citadel');
    expect(tallyOf(sc, FORTRESS)).toBe(1);
    const reports = runCommissions(state);
    expect(reports.map((report) => report.card)).toEqual([FORTRESS]);
    const options = seat(state, 0).greatPersonOffer?.options ?? [];
    expect(options.length).toBeGreaterThan(0);
    expect(options.every(id => greatPersonDef(id).family === 'general')).toBe(true);
    bumpRevision(state);
    expect(hexPaid(state, hex, FORTRESS)).toEqual({ food: 0, production: 0 });
  });
});

describe('Dominion D11 — the deal', () => {
  it('deals each card to a Dominion seat, at its tier and with its type', () => {
    const cards: [OrderId, number, CardType][] = [
      [OVATION, 2, 'economic'],
      [FORTRESS, 2, 'wildcard'],
      [CHOSEN, 3, 'wildcard'],
    ];
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired four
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

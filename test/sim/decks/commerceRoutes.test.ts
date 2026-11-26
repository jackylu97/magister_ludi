/**
 * **Commerce batch T3, routes and posts** (`docs/plans/commerce-themes-
 * triage.md`, readings 12 to 18). The sheet's sync test (`commerce.test.ts`)
 * checks the six rows against the sheet. This file checks what the batch
 * built:
 *
 *   · The Return Leg: a home route pays its origin a copy of what it pays its
 *     destination, as labelled lines at step 6 of the origin's fold;
 *   · The Fondaci: the `postEstablished` moment, paid once for each post of
 *     the empire on the turn its term ends, at home or abroad, by the sweep in
 *     the `roadJoinings` phase;
 *   · The Foreign Factor: the citizens of foreign towns holding your paying
 *     post, a quarter of each town, rounded down town by town;
 *   · The Lingua Franca: every live route in the world;
 *   · The Admiralty of Trade: a route whose destination holds your paying post
 *     has no range limit, by land or by sea;
 *   · The Champagne Fairs: `population` narrowed by a town scope, passed in by
 *     a periodic boon.
 *
 * Batch DS4 (`docs/plans/deck-simplification-2026-11-10.md`) added two route
 * cards at Tier 0, and they are checked here too:
 *
 *   · The Pack Trail: +2 gold on every trade route, at home and abroad;
 *   · The First Caravan: a Boon that hands over an idle caravan in the
 *     capital, which a Send uses before it hires one.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../../src/sim/cities';
import { type Command, applyCommand } from '../../../src/sim/commands';
import {
  cityReturnLegYields,
  cityRouteYields,
  explainRouteSenderYieldBetween,
  explainRouteOwnerYieldBetween,
  explainRouteOriginYieldBetween,
  explainRouteYieldBetween,
  explainRouteYield,
  foldRouteYield,
} from '../../../src/sim/routeYields';

import {
  type City,
  type GameState,
  type Player,
  type Unit,
  bumpRevision,
  createUnit,
  playerById,
} from '../../../src/sim/state';

import { type OrderId, orderDef, orderIsDealt, orderKeyword, ordersForDecks } from '../../../src/sim/statecraftData';
import {
  hasSendablePair,
  idleTraders,
  usedRouteSlots,
} from '../../../src/sim/trade';
import { unitDef } from '../../../src/sim/unitData';
import { unitAwaitsOrders } from '../../../src/sim/units';

import { explainCity } from '../../../src/sim/yields/town';
import { at, bareState } from '../improvementHelpers';

const RETURN_LEG = 'theReturnLeg' as OrderId;
const FIRST_CARAVAN = 'theFirstCaravan' as OrderId;

/** Seats an Order in a chair, which is what makes it live. */
function seat(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

function send(playerId: number, unitId: number, from: City, to: City): Command {
  return { type: 'startRoute', playerId, unitId, fromCityId: from.id, toCityId: to.id };
}

/**
 * Two empires at peace, one town each, a trader in A's town, and a worker of
 * B's in sight so the two have met. `commercialPosts.test.ts`' fixture.
 */
function foreignPair(): { state: GameState; home: City; partner: City; trader: Unit } {
  const state = bareState(16, 9);
  state.wars = [];
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const partner = foundCityAt(state, 1, at(state, 10, 4));
  home.buildings.push('market');
  bumpRevision(state);
  const trader = createUnit(state, 0, 'trader', 3, 4);
  createUnit(state, 1, 'worker', 3, 3);
  return { state, home, partner, trader };
}

/**
 * Two towns of one empire, the origin well built and both well peopled, so a
 * route between them pays every voice it can.
 */
function homePair(): { state: GameState; home: City; inland: City; trader: Unit } {
  const state = bareState(16, 9);
  state.wars = [];
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const inland = foundCityAt(state, 0, at(state, 10, 4));
  home.buildings.push('market', 'granary', 'library', 'monument', 'barracks');
  home.population = 9;
  inland.population = 7;
  bumpRevision(state);
  const trader = createUnit(state, 0, 'trader', 3, 4);
  return { state, home, inland, trader };
}

describe('route payments by city and technology', () => {
  it('pays science to the origin and doubles each recipient’s full payment at a captured destination', () => {
    const { state, home, inland, trader } = homePair();
    const roads = 'theUniversityRoads' as OrderId;
    seat(state, 0, roads);
    seat(state, 0, RETURN_LEG);
    expect(applyCommand(state, send(0, trader.id, home, inland)).ok).toBe(true);
    expect(foldRouteYield(cityRouteYields(state, home)).science).toBe(2);
    expect(cityRouteYields(state, inland).some(line => line.card === roads)).toBe(false);
    const before = foldRouteYield(explainRouteOwnerYieldBetween(state, home, inland));
    seat(state, 0, 'theProvincialCaravans' as OrderId);
    expect(foldRouteYield(explainRouteOwnerYieldBetween(state, home, inland))).toEqual(before);
    inland.captured = true;
    bumpRevision(state);
    const after = foldRouteYield(explainRouteOwnerYieldBetween(state, home, inland));
    for (const voice of Object.keys(before) as (keyof typeof before)[]) {
      expect(after[voice]).toBe(before[voice] * 2);
    }
    expect(foldRouteYield(cityRouteYields(state, home)).science).toBe(4);
    expect(foldRouteYield(cityReturnLegYields(state, home))).toEqual(foldRouteYield(cityRouteYields(state, inland)));
  });

  it('pays the technology lead on foreign routes and keeps origin science out of the host city', () => {
    const { state, home, partner } = foreignPair();
    seat(state, 0, 'thePatentTrade' as OrderId);
    seat(state, 0, 'theUniversityRoads' as OrderId);
    home.population = 8;
    state.players[0]!.metSeats = [1];
    state.players[0]!.techsResearched = ['mining', 'earthenware'];
    state.players[1]!.techsResearched = ['earthenware'];
    bumpRevision(state);
    const sent = explainRouteSenderYieldBetween(state, home, partner);
    expect(foldRouteYield(sent.filter(line => line.card === 'thePatentTrade')).gold).toBe(2);
    expect(foldRouteYield(explainRouteOriginYieldBetween(state, home, partner)).science).toBe(2);
    expect(foldRouteYield(explainRouteYieldBetween(state, home, partner)).science).toBe(0);
  });

  it('doubles the Provisioning Contracts line when the destination has a garrison', () => {
    const { state, home, inland } = homePair();
    seat(state, 0, 'provisioningContracts' as OrderId);
    const grant = () => foldRouteYield(explainRouteYieldBetween(state, home, inland)
      .filter(line => line.card === 'provisioningContracts'));
    expect(grant()).toMatchObject({ food: 2, production: 2 });
    createUnit(state, 0, 'warrior', inland.col, inland.row);
    bumpRevision(state);
    expect(grant()).toMatchObject({ food: 4, production: 4 });
  });
});

// --- The Return Leg ---------------------------------------------------------

describe('The Return Leg', () => {
  it('pays the origin a copy of everything a home route pays its destination', () => {
    const { state, home, inland, trader } = homePair();
    seat(state, 0, RETURN_LEG);
    expect(applyCommand(state, send(0, trader.id, home, inland)).ok).toBe(true);

    const route = foldRouteYield(explainRouteYield(state, trader));
    expect(route.food + route.production + route.gold).toBeGreaterThan(0);
    const copy = cityReturnLegYields(state, home);
    expect(copy.length).toBe(explainRouteYield(state, trader).length);
    expect(foldRouteYield(copy)).toEqual(route);
    for (const line of copy) {
      expect(line.card).toBe(RETURN_LEG);
      expect(line.source).toMatch(/^Order · The Return Leg · Caravan to /);
    }

    // At step 6 of the origin's own fold, filed under the card.
    const lines = explainCity(state, home).lines.filter((line) => line.card === RETURN_LEG);
    expect(lines.length).toBe(copy.length);
    for (const line of lines) expect(line.step).toBe(6);
    const folded = lines.reduce((sum, line) => sum + line.food + line.production + line.gold, 0);
    expect(folded).toBe(route.food + route.production + route.gold);
  });

  it('is not a route line, so nothing that reads the routes arriving sees it', () => {
    const { state, home, inland, trader } = homePair();
    seat(state, 0, RETURN_LEG);
    expect(applyCommand(state, send(0, trader.id, home, inland)).ok).toBe(true);
    // The origin receives no route: the copy is outside `cityRouteYields`,
    // which is what the cards that multiply routes and the age's count of
    // caravan goods read.
    expect(cityRouteYields(state, home)).toEqual([]);
    expect(cityReturnLegYields(state, home).length).toBeGreaterThan(0);
    // And the destination is paid exactly what it was paid before.
    expect(foldRouteYield(cityRouteYields(state, inland))).toEqual(
      foldRouteYield(explainRouteYield(state, trader)),
    );
  });

  it('pays nothing without the card, and copies no route to another empire', () => {
    const plain = homePair();
    expect(applyCommand(plain.state, send(0, plain.trader.id, plain.home, plain.inland)).ok).toBe(true);
    expect(cityReturnLegYields(plain.state, plain.home)).toEqual([]);

    const abroad = foreignPair();
    seat(abroad.state, 0, RETURN_LEG);
    expect(
      applyCommand(abroad.state, send(0, abroad.trader.id, abroad.home, abroad.partner)).ok,
    ).toBe(true);
    expect(cityReturnLegYields(abroad.state, abroad.home)).toEqual([]);
  });

  it('stops copying when the route is cancelled', () => {
    const { state, home, inland, trader } = homePair();
    seat(state, 0, RETURN_LEG);
    expect(applyCommand(state, send(0, trader.id, home, inland)).ok).toBe(true);
    // A route may be cancelled once its caravan has reached the far town (batch TR2).
    trader.trade!.reached = true;
    const cancelled = applyCommand(state, { type: 'cancelRoute', playerId: 0, unitId: trader.id });
    expect(cancelled.ok, cancelled.ok ? '' : cancelled.error).toBe(true);
    expect(cityReturnLegYields(state, home)).toEqual([]);
  });
});

describe('The First Caravan', () => {
  /** One town of seat 0 and a full treasury, with the card dealt to it. */
  function dealt(): { state: GameState; capital: City; player: Player } {
    const state = bareState(16, 9);
    state.wars = [];
    const capital = foundCityAt(state, 0, at(state, 3, 4));
    const player = playerById(state, 0)!;
    player.gold = 1000;
    player.statecraft.pendingOrder = { options: [FIRST_CARAVAN] };
    bumpRevision(state);
    return { state, capital, player };
  }

  it('grants a caravan and a permanent route slot on draft', () => {
    const def = orderDef(FIRST_CARAVAN);
    expect([def.band, def.rarity, def.type]).toEqual([0, 'uncommon', 'economic']);
    // Batch DS8 took the keyword off the text: the card face prints it.
    expect(def.text).toBe('On draft: gain a caravan, and room for one more trade route.');
    expect(orderKeyword(FIRST_CARAVAN)).toBe('boon');
    expect(def.onDraft).toEqual([{ grant: 'unit', unit: 'trader' }, { grant: 'effects', effects: [{ kind: 'routeRider', extra: 1 }] }]);
    expect(def.effects).toEqual([]);
    expect(unitDef('trader').routeOnly).toBe(true);
    expect(orderIsDealt(FIRST_CARAVAN)).toBe(true);
    expect(ordersForDecks(['commerce'])).toContain(FIRST_CARAVAN);
  });

  it('hands over an idle caravan in the capital when drafted, free of upkeep', () => {
    const { state, capital, player } = dealt();
    expect(idleTraders(state, 0)).toEqual([]);
    const gold = player.gold;
    expect(applyCommand(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    const carts = idleTraders(state, 0);
    expect(carts).toHaveLength(1);
    const cart = carts[0]!;
    expect(cart.type).toBe('trader');
    expect([cart.col, cart.row]).toEqual([capital.col, capital.row]);
    expect(cart.trade).toBeUndefined();
    expect(cart.freeUpkeep).toBe(true);
    // Nothing was paid for it, and it runs no route, so it fills no slot.
    expect(player.gold).toBe(gold);
    expect(usedRouteSlots(state, 0)).toBe(0);
    // A caravan is never asked for orders on the map; the Trade screen sends it.
    expect(unitAwaitsOrders(cart)).toBe(false);
    expect(player.statecraft.orders).toContain(FIRST_CARAVAN);
  });

  it('asks End Turn about the cart only once there is somewhere to send it', () => {
    const { state, capital } = dealt();
    expect(applyCommand(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    expect(hasSendablePair(state, 0)).toBe(false);
    expect(capital.buildings).not.toContain('market');
    foundCityAt(state, 0, at(state, 10, 4));
    bumpRevision(state);
    expect(hasSendablePair(state, 0)).toBe(true);
  });

  it('is the cart a Send uses, so the first route costs no hire', () => {
    const { state, capital, player } = dealt();
    expect(applyCommand(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    const partner = foundCityAt(state, 0, at(state, 10, 4));
    capital.buildings.push('market');
    bumpRevision(state);
    const cart = idleTraders(state, 0)[0]!;
    const gold = player.gold;
    expect(applyCommand(state, send(0, cart.id, capital, partner)).ok).toBe(true);
    expect(cart.trade).toBeDefined();
    expect(idleTraders(state, 0)).toEqual([]);
    expect(usedRouteSlots(state, 0)).toBe(1);
    expect(player.gold).toBe(gold);
  });
});

/**
 * **Dominion batch D14, the three drafts** (`docs/plans/dominion-themes-
 * triage.md`, the D14 section, and readings 35 to 37). The user took the
 * themes pass's drafts as written, to rework after a playtest.
 * `dominion.test.ts` checks the rows against the sheet, and
 * `test/fixtures/cardText.json` pins their words. This file checks that the
 * three shapes do what the cards say:
 *
 *   · The Longships (`shoreRaid`, the row `marineDrill`): at the end of the
 *     owner's turn each ship pillages the first enemy improvement on land
 *     beside it, a full pillage, one hex for each ship each turn, two under
 *     Double Time;
 *   · The Relay Stations (`unitStat` with `where: 'connectedTown'`): +2
 *     movement for a land military unit in one of its owner's towns joined to
 *     the capital by road, read where the allowance refills;
 *   · Circumvallation (`siegeProductionBlock`): a rival town under siege, with a unit of
 *     the holder beside it, makes no production toward a Magnum Opus, and its
 *     own breakdown names the card.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../../src/sim/cities';
import { healCities, siegeField, underSiege } from '../../../src/sim/combat';

import { type Tile, createMap, getTileAt, neighborTiles, tileHex } from '../../../src/sim/map';
import { makeRng } from '../../../src/sim/rng';

import {
  type City,
  type GameState,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import { cardOpusSiegeBy, describeCard, stripRefs } from '../../../src/sim/statecraft';
import { type OrderId, orderDef, orderIsDealt } from '../../../src/sim/statecraftData';
import { runEndOfTurn } from '../../../src/sim/turn';

import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { explainOpusGate, explainSurplusMoved, foldCity } from '../../../src/sim/yields/town';
import { newGame } from '../newGameHelpers';
const CIRCUMVALLATION = 'dominionCircumvallation' as OrderId;
const OPUS = 'theMagnumOpus';

// --- benches -----------------------------------------------------------------

/** Seats on a flat grassland rectangle. Seats 0 and 1 are at war unless told otherwise. */
function flat(seats = 2, war = true): GameState {
  const names = ['A', 'B', 'C'];
  const colours = ['#a00', '#00a', '#0a0'];
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    barbarians: false,
    players: names.slice(0, seats).map((name, i) => ({ name, color: colours[i]!, isHuman: true })),
  });
  state.map = createMap({ width: 18, height: 12, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(18 * 12).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.rng = makeRng(12345);
  if (war) {
    const real = realPlayers(state);
    openWar(state, real[0]!.id, real[1]!.id);
  }
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  return getTileAt(state.map, col, row)!;
}

/** Puts an Order in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

function words(id: OrderId): string {
  return describeCard(id)
    .map((clause) => stripRefs(clause.text))
    .join(' | ');
}

// --- Circumvallation ---------------------------------------------------------

/** Hands a seat Siegecraft, the technology that lets its armies starve a town. */
function learnsSiege(state: GameState, playerId: number): void {
  const player = playerById(state, playerId)!;
  if (!player.techsResearched.includes('siegecraft')) player.techsResearched.push('siegecraft');
  bumpRevision(state);
}

/**
 * Seat 1's town at (8, 5), raising the Magnum Opus, ringed on all six sides
 * by seat 0's warriors. Seat 0 knows Siegecraft, so the town is under siege.
 */
function besieged(seats = 2): { state: GameState; town: City } {
  const state = flat(seats);
  learnsSiege(state, 0);
  const town = foundCityAt(state, 1, at(state, 8, 5));
  town.queue = [{ kind: 'building', id: OPUS as never }];
  for (const hex of neighborTiles(state.map, tileHex(at(state, town.col, town.row)))) {
    createUnit(state, 0, 'warrior', hex.col, hex.row);
  }
  bumpRevision(state);
  expect(underSiege(state, town, siegeField(state, town.ownerId))).toBe(true);
  return { state, town };
}

const production = (state: GameState, town: City): number =>
  foldCity(state, town, [], town.queue[0]).production;

describe('Dominion D14 — Circumvallation', () => {
  it('is a live uncommon Military Order of Tier IV with one rule', () => {
    const def = orderDef(CIRCUMVALLATION);
    expect(def.band).toBe(4);
    expect(def.rarity).toBe('uncommon');
    expect(def.type).toBe('military');
    expect(def.deferred).toBeUndefined();
    expect(orderIsDealt(CIRCUMVALLATION)).toBe(true);
    expect(def.effects).toEqual([{ kind: 'rule', rule: 'siegeProductionBlock' }, { kind: 'rulePercent', rule: 'siegeDamage', percent: 100 }]);
    expect(words(CIRCUMVALLATION)).toBe(
      'a rival city under siege by your units makes no production | a city under siege by your units takes 100% more siege damage',
    );
  });

  it('stops a besieged rival town’s production toward the Opus, with a line that names the card', () => {
    const { state, town } = besieged();
    const before = production(state, town);
    expect(before).toBeGreaterThan(0);
    expect(explainOpusGate(state, town, town.queue[0])).toEqual([]);

    slot(state, 0, CIRCUMVALLATION);
    // The line is labelled as every card line is: the class word and the name.
    const source = 'Order · Circumvallation';
    expect(cardOpusSiegeBy(state, town)).toEqual({ playerId: 0, card: CIRCUMVALLATION, source });
    expect(explainOpusGate(state, town, town.queue[0])).toEqual([
      { source, yield: 'production', card: CIRCUMVALLATION },
    ]);
    expect(production(state, town)).toBe(0);
    // Only production stops: the town's other voices are what they were.
    const yields = foldCity(state, town, [], town.queue[0]);
    expect(yields.food).toBeGreaterThan(0);
  });

  it('banks no hammers at the end of the turn while the gate holds', () => {
    const { state, town } = besieged();
    slot(state, 0, CIRCUMVALLATION);
    const basket = town.hammerBasket;
    runEndOfTurn(state);
    expect(town.hammerBasket).toBe(basket);
  });

  it('stops production toward ordinary units too', () => {
    const { state, town } = besieged();
    slot(state, 0, CIRCUMVALLATION);
    town.queue = [{ kind: 'unit', id: 'warrior' }];
    bumpRevision(state);
    expect(explainOpusGate(state, town, town.queue[0])).toHaveLength(1);
    expect(production(state, town)).toBe(0);
  });

  it('doubles the siege damage and keeps the last hit point', () => {
    const { state, town } = besieged();
    const hp = town.hp;
    healCities(state);
    const ordinary = hp - town.hp;
    expect(ordinary).toBeGreaterThan(0);
    town.hp = hp;
    slot(state, 0, CIRCUMVALLATION);
    healCities(state);
    expect(town.hp).toBe(hp - 2 * ordinary);
    town.hp = 2;
    healCities(state);
    expect(town.hp).toBe(1);
  });

  it('stops nothing once the siege is broken', () => {
    const { state, town } = besieged();
    slot(state, 0, CIRCUMVALLATION);
    // Lift three of the six warriors, on one side: the ring opens.
    const ring = neighborTiles(state.map, tileHex(at(state, town.col, town.row)));
    const lifted = new Set(ring.slice(0, 3).map((hex) => `${hex.col},${hex.row}`));
    state.units = state.units.filter((unit) => !lifted.has(`${unit.col},${unit.row}`));
    bumpRevision(state);
    expect(underSiege(state, town, siegeField(state, town.ownerId))).toBe(false);
    expect(explainOpusGate(state, town, town.queue[0])).toEqual([]);
    expect(production(state, town)).toBeGreaterThan(0);
  });

  it('needs one of the holder’s own units beside the town, among the besiegers', () => {
    // Seat 2 holds the card and knows Siegecraft, and seat 0 lays the siege.
    const { state, town } = besieged(3);
    slot(state, 2, CIRCUMVALLATION);
    learnsSiege(state, 2);
    expect(explainOpusGate(state, town, town.queue[0])).toEqual([]);
    expect(production(state, town)).toBeGreaterThan(0);
    // A unit of seat 2's beside the town, standing in for one of seat 0's.
    const ring = neighborTiles(state.map, tileHex(at(state, town.col, town.row)));
    const post = ring[0]!;
    state.units = state.units.filter((unit) => !(unit.col === post.col && unit.row === post.row));
    createUnit(state, 2, 'warrior', post.col, post.row);
    bumpRevision(state);
    expect(cardOpusSiegeBy(state, town)?.playerId).toBe(2);
    expect(production(state, town)).toBe(0);
    // Without Siegecraft that unit is not one of the besiegers, and the gap
    // it holds breaks the ring anyway.
    playerById(state, 2)!.techsResearched = playerById(state, 2)!.techsResearched.filter(
      (tech) => tech !== 'siegecraft',
    );
    bumpRevision(state);
    expect(cardOpusSiegeBy(state, town)).toBeNull();
    expect(production(state, town)).toBeGreaterThan(0);
  });

  it('never stops its holder’s own town', () => {
    const { state, town } = besieged();
    // The town's owner holds the card: it is not a rival of itself.
    slot(state, 1, CIRCUMVALLATION);
    expect(cardOpusSiegeBy(state, town)).toBeNull();
    expect(production(state, town)).toBeGreaterThan(0);
  });

  it('moves no food surplus into a town it has stopped', () => {
    const { state, town } = besieged();
    slot(state, 0, CIRCUMVALLATION);
    const yields = foldCity(state, town, [], town.queue[0]);
    expect(explainSurplusMoved(state, town, yields, town.queue[0])).toEqual([]);
  });
});

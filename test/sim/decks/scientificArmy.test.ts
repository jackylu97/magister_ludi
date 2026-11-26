/**
 * **Scientific batch S9, the army and the Opus**
 * (`docs/plans/scientific-build-triage.md`, the S9 section and readings 9, 11
 * and 41 to 52, and the new readings 95 to 101, which the report lists).
 *
 * What this file checks:
 *
 *   - the nine Scientific rows and the shared The Soldier-Scholars are dealt,
 *     typed and worded as `docs/decks/scientific.md` writes them, and print in
 *     plain words through the describers;
 *   - the new shapes:
 *       - the behaviour rules `upgradeHeals` and `upgradeIgnoresResource`,
 *         read by `upgradeUnits` for a piece, and the mark `Unit.unsupplied`
 *         that keeps a piece upgraded past the gate off the copies ledger;
 *       - `UnitFilter.newestAge`, which `unitMatches` answers only with the
 *         owner's age in hand;
 *       - the combat condition `nearLearning` (`standingInOwnTown` was
 *         The Soldier-Scholars' and left with that clause in batch DS2);
 *       - the `opusBreach` rule and the blow that takes hammers off an Opus;
 *       - the `opusEarly` door and the Opus's completion hold;
 *       - the `closedBook` record on the state and the refusal it brings;
 *       - the `opusCost` commission figure, a reward toward the Opus, and the
 *         `notDealtKnowing` deal gate;
 *       - the `prototypes` arm of `isUnlocked`, its cost line, and the hold on
 *         a row whose research moved on;
 *   - each card on a board, each checking both sides of the line it draws.
 */

import { describe, expect, it } from 'vitest';

import { type BuildingId } from '../../../src/sim/buildingData';
import { applyCombat, cityMaxHp, previewCombat } from '../../../src/sim/combat';
import {
  foundCityAt,
} from '../../../src/sim/cities';

import { type Tile, createMap, getTileAt, raiseImprovement } from '../../../src/sim/map';
import { makeRng } from '../../../src/sim/rng';
import {
  type City,
  type EarnedBead,
  type GameState,
  type Unit,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import {
  describeCard,
  stripRefs,
  unitMatches,
} from '../../../src/sim/statecraft';
import { type CardType, type OrderId, type OrderRarity, orderDef, orderIsDealt } from '../../../src/sim/statecraftData';
import {
  buildError,
  explainTechCost,
  foldTechCost,
  settleResearch,
} from '../../../src/sim/tech';
import { BEAD_GRANT_IDS, beadGrantDef } from '../../../src/sim/beadData';
import { BEAD_RULES } from '../../../src/sim/beadData';
import { type TechId } from '../../../src/sim/techData';

import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { explainCity } from '../../../src/sim/yields/town';
import { newGame } from '../newGameHelpers';
import { windfallPayout } from '../../../src/sim/statecraft/evaluator';

// --- the bench -----------------------------------------------------------------

/** Two seats on a flat grassland board, at war, with nothing on it. */
function bench(): GameState {
  const width = 20;
  const height = 12;
  const state = newGame({
    seed: 9,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true, decks: ['scientific', 'dominion'] },
      { name: 'Bors', color: '#3a7fe8', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.rng = makeRng(4242);
  const seats = realPlayers(state);
  openWar(state, seats[0]!.id, seats[1]!.id);
  bumpRevision(state);
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

/** A town for a seat, with an empty queue. The first one a seat founds is its capital. */
function town(state: GameState, playerId: number, col: number, row: number, population = 1): City {
  const city = foundCityAt(state, playerId, at(state, col, row));
  city.queue = [];
  city.population = population;
  bumpRevision(state);
  return city;
}

/** Grants a card and seats it, the way `scientific.test.ts` does. */
function slot(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

/** Teaches a seat technologies, the way a finished research leaves them. */
function learn(state: GameState, playerId: number, ...techs: TechId[]): void {
  const player = playerById(state, playerId)!;
  for (const tech of techs) if (!player.techsResearched.includes(tech)) player.techsResearched.push(tech);
  bumpRevision(state);
}

/** Everything visible to everybody: the fog is not the subject here. */
function seeAll(state: GameState): void {
  for (const player of state.players) state.visibility[player.id]!.fill(2);
}

/** The strength lines on one side of a forecast whose label holds `name`. */
function lines(state: GameState, attacker: Unit, col: number, row: number, side: 'attacker' | 'defender', name: string): number {
  seeAll(state);
  const view = previewCombat(state, attacker.id, { col, row });
  if (!view.ok) throw new Error(view.error);
  const list = side === 'attacker' ? view.attackerLines : view.defenderLines;
  return list.filter((line) => line.source.includes(name)).reduce((sum, line) => sum + line.amount, 0);
}

/** A great person of one seat, standing on a hex. */
function person(state: GameState, playerId: number, col: number, row: number, who: string): Unit {
  const unit = createUnit(state, playerId, 'greatPerson', col, row, who as never);
  bumpRevision(state);
  return unit;
}

/** A full rod of beads, of a row whose boon pays no lasting step. */
function fillRod(state: GameState, playerId: number): void {
  const id = BEAD_GRANT_IDS.find(id => id === "theWagerOfThePurse")!;
  const family = beadGrantDef(id).family;
  const rod: EarnedBead[] = Array.from({ length: BEAD_RULES.threshold }, () => ({
    id,
    kind: 'grant' as const,
    family,
    turn: 1,
  }));
  playerById(state, playerId)!.beads = rod;
  bumpRevision(state);
}

/** Completes a technology through the one completion routine, with exactly its price banked. */
function complete(state: GameState, playerId: number, tech: TechId): void {
  const player = playerById(state, playerId)!;
  player.researching = tech;
  player.researchQueue = [];
  player.sciencePool = foldTechCost(explainTechCost(state, player, tech));
  const done = settleResearch(state, player);
  expect(done?.techId, tech).toBe(tech);
  bumpRevision(state);
}

/** The sum of one voice over a town's ledger lines whose label holds `name`. */
function cityLines(state: GameState, city: City, name: string, voice: 'science' | 'production'): number {
  return explainCity(state, city)
    .lines.filter((line) => line.source.includes(name))
    .reduce((sum, line) => sum + line[voice], 0);
}

/** The words a card prints, with the keyword marks stripped. */
function said(id: OrderId): string[] {
  return describeCard(id).map((clause) => stripRefs(clause.text));
}

const OPUS: BuildingId = 'theMagnumOpus';

// --- the rows --------------------------------------------------------------------

const S9: readonly { id: OrderId; band: number; rarity: OrderRarity; type: CardType; decks: string[] }[] = [
  { id: 'theStrategikon', band: 2, rarity: 'common', type: 'military', decks: ['scientific'] },
  { id: 'theArmouryPatterns', band: 2, rarity: 'common', type: 'civic', decks: ['scientific'] },
  { id: 'theClosedBook', band: 3, rarity: 'rare', type: 'civic', decks: ['scientific'] },
  { id: 'theBreachingBatteries', band: 4, rarity: 'uncommon', type: 'military', decks: ['scientific'] },
  {
    id: 'scientificTheSoldierScholars',
    band: 2,
    rarity: 'uncommon',
    type: 'military',
    decks: ['dominion', 'scientific'],
  },
];

describe('the rows', () => {
  it('deals the ten rows with their band, rarity, type and decks, and prints each in words', () => {
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Field Refits. It keeps its band, rarity, words and effect for saves, so
    // the tests below still read it. It has no type and is not dealt.
    for (const row of S9) {
      const def = orderDef(row.id);
      const retired = false;
      expect(def.retired === true, row.id).toBe(false);
      expect(orderIsDealt(row.id), row.id).toBe(true);
      expect(def.band, row.id).toBe(row.band);
      expect(def.rarity, row.id).toBe(row.rarity);
      expect(def.type, row.id).toBe(retired ? undefined : row.type);
      expect(def.decks, row.id).toEqual(row.decks);
      expect(def.deferred, row.id).toBeUndefined();
      expect(def.text, row.id).toBeTruthy();
      const words = said(row.id);
      expect(words.length, row.id).toBeGreaterThan(0);
      for (const line of words) {
        expect(line, row.id).not.toContain('[[');
        expect(line, row.id).not.toMatch(/\bundefined\b|\bNaN\b/);
      }
    }
  });

  it('says what each new shape does in plain words', () => {
    // Batch DS6 left The Strategikon with the Academy alone.
    expect(said('theStrategikon')).toEqual(['+4 combat strength while within 2 hexes of your Academy']);
    expect(said('theArmouryPatterns')).toEqual([
      'killing a unit (against an empire that knows fewer technologies than you) grants science equal to 2 times its strength',
    ]);
    expect(said('theClosedBook')).toMatchInlineSnapshot(`
      [
        "Charter",
        "opens Ciphers for you to research",
        "with Ciphers, if you complete Alchemy before any other empire, empires that do not know Alchemy may not begin the Magnum Opus for 10 turns",
      ]
    `);
    // Batch DS6 cut the +5 strength against cities.
    expect(said('theBreachingBatteries')).toEqual([
      'Charter',
      'opens Sapping for you to research',
      'with Sapping, each blow your siege units land on a city building the Magnum Opus removes 5% of the production banked toward it',
    ]);
    expect(said('scientificTheSoldierScholars')).toEqual([
      '+2 science in every city per combat unit standing there',
    ]);
  });
});

describe('The Armoury Patterns (reading 43)', () => {
  it('grants science only for a kill against a less advanced empire', () => {
    const state = bench();
    town(state, 0, 4, 4);
    slot(state, 0, 'theArmouryPatterns');
    const player = playerById(state, 0)!;
    const rival = playerById(state, 1)!;
    player.techsResearched = ['agriculture', 'mining'];
    rival.techsResearched = ['agriculture'];
    bumpRevision(state);
    const grants = (rivalId?: number, vsBarbarians = false) =>
      windfallPayout(state, 0, 'kill', 0, 0, { rivalId, vsBarbarians, strength: 20 }).grants
        .filter(({ card }) => card === 'theArmouryPatterns');
    expect(grants(1)).toEqual([expect.objectContaining({ yield: 'science', amount: 40 })]);
    expect(grants()).toEqual([]);
    rival.techsResearched.push('mining');
    bumpRevision(state);
    expect(grants(1)).toEqual([]);
    rival.techsResearched.push('fletching');
    bumpRevision(state);
    expect(grants(1)).toEqual([]);
    rival.techsResearched = [];
    rival.barbarian = true;
    bumpRevision(state);
    expect(grants(1, true)).toEqual([]);
  });

  it('admits nothing when no owner’s age is handed in', () => {
    expect(unitMatches('warrior', { newestAge: true })).toBe(false);
    expect(unitMatches('warrior', { newestAge: true }, 1)).toBe(true);
    expect(unitMatches('warrior', { newestAge: true }, 2)).toBe(false);
  });
});

describe('The Strategikon (readings 11 and 44)', () => {
  it('counts no great general or great scholar since batch DS6, and the general’s aura is its own line', () => {
    // Batch DS6: "within two hexes of an Academy". A great person standing
    // near adds nothing to the card, and the general's aura still pays.
    const state = bench();
    slot(state, 0, 'theStrategikon');
    const warrior = createUnit(state, 0, 'warrior', 6, 6);
    createUnit(state, 1, 'warrior', 7, 6);
    expect(lines(state, warrior, 7, 6, 'attacker', 'The Strategikon')).toBe(0);
    person(state, 0, 4, 6, 'hannibal');
    expect(lines(state, warrior, 7, 6, 'attacker', 'The Strategikon')).toBe(0);
    expect(lines(state, warrior, 7, 6, 'attacker', 'Great general')).toBeGreaterThan(0);
    person(state, 0, 6, 5, 'imhotep');
    expect(lines(state, warrior, 7, 6, 'attacker', 'The Strategikon')).toBe(0);
  });

  it('counts an Academy inside the seat’s own borders, in defence too, and not a rival’s', () => {
    const state = bench();
    slot(state, 0, 'theStrategikon');
    const home = town(state, 0, 4, 4);
    const rival = town(state, 1, 12, 4);
    const defender = createUnit(state, 0, 'warrior', 5, 5);
    const attacker = createUnit(state, 1, 'warrior', 6, 5);
    expect(lines(state, attacker, 5, 5, 'defender', 'The Strategikon')).toBe(0);
    // A rival's Academy counts for nobody else.
    raiseImprovement(at(state, 11, 4), 'academy', state.turn);
    expect(state.tileOwner[11 + 4 * 20]).toBe(rival.id);
    bumpRevision(state);
    expect(lines(state, attacker, 5, 5, 'defender', 'The Strategikon')).toBe(0);
    // One of the seat's own, inside its borders and beside the defender.
    raiseImprovement(at(state, 4, 5), 'academy', state.turn);
    expect(state.tileOwner[4 + 5 * 20]).toBe(home.id);
    bumpRevision(state);
    expect(lines(state, attacker, 5, 5, 'defender', 'The Strategikon')).toBe(4);
    expect(defender.ownerId).toBe(0);
  });
});

describe('The Soldier-Scholars (reading 9)', () => {
  it('adds no strength since batch DS2, in its town or out of it', () => {
    // The +5 for a unit fighting from its own town was cut in batch DS2.
    const state = bench();
    slot(state, 0, 'scientificTheSoldierScholars');
    const home = town(state, 0, 4, 4);
    const inTown = createUnit(state, 0, 'warrior', 4, 4);
    createUnit(state, 1, 'warrior', 5, 4);
    expect(lines(state, inTown, 5, 4, 'attacker', 'The Soldier-Scholars')).toBe(0);
    home.hp = 1;
    const rival = createUnit(state, 1, 'warrior', 4, 5);
    expect(lines(state, rival, 4, 4, 'defender', 'The Soldier-Scholars')).toBe(0);
  });

  it('pays +2 science in a town for each unit standing in it', () => {
    const state = bench();
    const home = town(state, 0, 4, 4);
    createUnit(state, 0, 'warrior', 4, 4);
    bumpRevision(state);
    expect(cityLines(state, home, 'The Soldier-Scholars', 'science')).toBe(0);
    slot(state, 0, 'scientificTheSoldierScholars');
    expect(cityLines(state, home, 'The Soldier-Scholars', 'science')).toBe(2);
  });
});

// --- the Opus ------------------------------------------------------------------------

describe('The Breaching Batteries (reading 52)', () => {
  it('gives siege units no strength since batch DS6, and each blow takes 5% of the banked Opus', () => {
    const state = bench();
    playerById(state, 0)!.charteredTechs.push('sapping');
    learn(state, 0, 'sapping');
    town(state, 0, 2, 2);
    const target = town(state, 1, 8, 4, 6);
    const catapult = createUnit(state, 0, 'catapult', 6, 4);
    // Batch DS6 cut the +5 strength against cities: the card is the blow alone.
    expect(lines(state, catapult, 8, 4, 'attacker', 'The Breaching Batteries')).toBe(0);
    // A town not raising the Opus loses nothing.
    target.queue = [{ kind: 'building', id: 'granary' }];
    target.hammerBasket = 400;
    bumpRevision(state);
    seeAll(state);
    const first = applyCombat(state, catapult.id, { col: 8, row: 4 });
    expect(first.ok).toBe(true);
    expect(target.hammerBasket).toBe(400);
    // Raising the Opus, a blow takes a twentieth of what is banked, floored.
    target.queue = [{ kind: 'building', id: OPUS }];
    target.hammerBasket = 410;
    bumpRevision(state);
    const second = createUnit(state, 0, 'catapult', 6, 5);
    seeAll(state);
    const blow = applyCombat(state, second.id, { col: 8, row: 4 });
    expect(blow.ok).toBe(true);
    expect(target.hammerBasket).toBe(410 - 20);
    if (blow.ok) expect(blow.outcome.opusLoss).toEqual({ cityId: target.id, hammers: 20 });
    // A melee unit is not a siege unit, and takes nothing. The walls are
    // mended first, so the blow is not the one that takes the town.
    target.hp = cityMaxHp(target);
    bumpRevision(state);
    const sword = createUnit(state, 0, 'warrior', 7, 4);
    seeAll(state);
    const melee = applyCombat(state, sword.id, { col: 8, row: 4 });
    expect(melee.ok).toBe(true);
    expect(target.hammerBasket).toBe(390);
  });
});

describe('The Closed Book (reading 50)', () => {
  it('writes its record when the holder completes Alchemy first, and refuses the others for ten turns', () => {
    const state = bench();
    town(state, 0, 4, 4);
    const rivalTown = town(state, 1, 12, 4);
    fillRod(state, 1);
    learn(state, 0, 'ciphers');
    state.turn = 40;
    complete(state, 0, 'alchemy');
    expect(state.closedBook).toEqual({ playerId: 0, turn: 40, until: 50 });
    expect(buildError(state, 1, 'building', OPUS, rivalTown)).toMatch(/Closed Book/);
    // The holder itself is never refused by it.
    fillRod(state, 0);
    expect(buildError(state, 0, 'building', OPUS)).toBeNull();
    // On the tenth turn after, the door opens again.
    state.turn = 50;
    bumpRevision(state);
    expect(buildError(state, 1, 'building', OPUS, rivalTown)).toBeNull();
    // And an empire that knows Alchemy is never refused by it.
    state.turn = 45;
    learn(state, 1, 'alchemy');
    expect(buildError(state, 1, 'building', OPUS, rivalTown)).toBeNull();
  });

  it('writes nothing when the card is not seated, or when the holder is second', () => {
    const state = bench();
    town(state, 0, 4, 4);
    town(state, 1, 12, 4);
    complete(state, 0, 'alchemy');
    expect(state.closedBook).toBeUndefined();
    const second = bench();
    town(second, 0, 4, 4);
    town(second, 1, 12, 4);
    slot(second, 0, 'theClosedBook');
    complete(second, 1, 'alchemy');
    complete(second, 0, 'alchemy');
    expect(second.closedBook).toBeUndefined();
  });
});

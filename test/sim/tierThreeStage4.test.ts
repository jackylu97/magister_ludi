/**
 * **The Tier III build, group 4** (`docs/plans/tier-three-build-2026-12-27.md`).
 *
 * Group 4 is war, movement and saved records. Each test plays one card's own
 * text, with a case where the card must do nothing. A forecast is checked
 * against the blow, and each new saved fact and each new random draw is checked
 * against a copy of the state that went through JSON.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { scoreCard } from '../../src/ai/council';
import { attackActions } from '../../src/ai/tactics/position';
import { onDraftWorth } from '../../src/ai/value';
import { addBuilding, bumpRevision, cityById, createUnit, playerById, capitalCityOf } from '../../src/sim/state';
import type { City, GameState, IndependentTown, Unit } from '../../src/sim/state';
import { claimTile, foundCityAt, refreshCityDerived } from '../../src/sim/cities';
import {
  applyCombat,
  type WallShotReport,
  attackRange,
  attackTargetAt,
  cityWallsStrength,
  healCities,
  previewCombat,
  previewCombatRisk,
  runWallGuns,
  siegeField,
  underSiege,
} from '../../src/sim/combat';
import { type CommandResult, applyCommand } from '../../src/sim/commands';
import { commissionProgress, openCommissions, runCommissions } from '../../src/sim/commissions';
import { pillageAt, pillageError } from '../../src/sim/improvements';
import { INDEPENDENT_RULES } from '../../src/sim/independentData';
import { type IndependentNews, runIndependents } from '../../src/sim/independentTurns';
import { envoysIn, independentAt, openCourt, settlePatron } from '../../src/sim/independents';
import { raiseImprovement } from '../../src/sim/map';
import { explainAuthority } from '../../src/sim/meters';
import { findPath, moveProfile, reachableTiles, stepCost, zocField } from '../../src/sim/pathfind';
import { purchaseError, purchaseItemAt } from '../../src/sim/purchase';
import { type RiteId, riteDef } from '../../src/sim/religionData';
import { commissionFulfilledTurn, commissionTimesMet, describeCard, stripRefs, tallyOf } from '../../src/sim/statecraft';
import { recordScalingOccasion } from '../../src/sim/statecraft/draft';
import { type CardId, type DoctrineId, type OrderId, type TallyOccasion, doctrineDef, isCharter, orderDef } from '../../src/sim/statecraftData';
import { settleResearch } from '../../src/sim/tech';
import { TECH_IDS, techDef } from '../../src/sim/techData';
import { unitDef } from '../../src/sim/unitData';
import { recomputeAllVisibility } from '../../src/sim/visibility';
import { closeWar } from '../../src/sim/wars';
import { at, bareState } from './improvementHelpers';
import { newGame } from './newGameHelpers';

function slot(state: GameState, id: string, playerId = 0): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

function hold(state: GameState, id: string, playerId = 0): void {
  playerById(state, playerId)!.statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, owner = 0, population = 4): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Everybody sees the board as it stands now. */
function look(state: GameState): void {
  recomputeAllVisibility(state);
  bumpRevision(state);
}

/** The state after a save and a load. */
function reload(state: GameState): GameState {
  const copy = JSON.parse(JSON.stringify(state)) as GameState;
  bumpRevision(copy);
  return copy;
}

const words = (id: string): string => describeCard(id as CardId).map((clause) => stripRefs(clause.text)).join('; ');

/** The town keeps a rite for its full length. */
function keepRite(state: GameState, city: City): void {
  const rite = 'riteOfTheHarvest' as RiteId;
  const effects = riteDef(rite).effects!;
  city.timed = effects.map((effect) => ({ card: rite as never, effect, expiresTurn: state.turn + 9 }));
  bumpRevision(state);
}

const besieged = (state: GameState, city: City): boolean =>
  underSiege(state, city, siegeField(state, city.ownerId));

function forecast(state: GameState, attacker: Unit, col: number, row: number) {
  const view = previewCombat(state, attacker.id, { col, row });
  if (!view.ok) throw new Error(view.error);
  return view;
}

/** The blow lands inside the range the forecast gave. */
function strikeAsForecast(state: GameState, attacker: Unit, col: number, row: number): number {
  const view = previewCombatRisk(state, attacker.id, { col, row });
  if (!view.ok) throw new Error(view.error);
  const result = applyCombat(state, attacker.id, { col, row });
  if (!result.ok) throw new Error(result.error);
  const dealt = result.outcome.damageToDefender;
  expect(dealt).toBeGreaterThanOrEqual(view.damageToDefenderMin);
  expect(dealt).toBeLessThanOrEqual(view.damageToDefenderMax);
  return dealt;
}

const ORDERS = [
  'theTruceOfGod', 'thePalladium', 'theWallGuns', 'theNaphthaMakersCharter',
  'theBorderMarches', 'theWarAcademies', 'theRecruitingCaptains',
];
const DOCTRINES = ['theVolleyFire', 'theAkinji', 'theProrogation', 'theBureauOfTributaries', 'theAttalidBequest'];

describe('the twelve cards', () => {
  it('have words, and a finite price for a bot', () => {
    const state = bareState();
    town(state, 5, 5);
    const ctx = valueContext(state, playerById(state, 0)!);
    for (const id of [...ORDERS, ...DOCTRINES]) {
      expect(words(id), id).not.toBe('');
      expect(words(id), id).not.toContain('undefined');
      expect(Number.isFinite(scoreCard(playerById(state, 0)!, id as CardId, ctx)), id).toBe(true);
    }
    for (const id of ORDERS) {
      expect(orderDef(id as OrderId).band, id).toBe(3);
      expect(Number.isFinite(onDraftWorth(id as OrderId, ctx)), id).toBe(true);
    }
    expect(DOCTRINES.map((id) => doctrineDef(id as DoctrineId).band)).toEqual([3, 3, 3, 3, 1]);
  });

  it('say what their text says', () => {
    expect(words('theTruceOfGod')).toMatch(/keeps? a rite.*half damage|keeping a rite.*half damage/);
    expect(words('theVolleyFire')).toContain('take twice as much damage when they defend');
    expect(words('thePalladium')).toMatch(/wonder.*cannot be besieged/);
    expect(words('theWallGuns')).toContain('one enemy unit within 2 hexes');
    expect(words('theBorderMarches')).toContain('pay 1 more movement');
    expect(words('theWarAcademies')).toMatch(/on the turn you complete a technology.*healing from pillaging/);
  });
});

describe('The Truce of God', () => {
  function assault(rite: boolean) {
    const state = bareState();
    const city = town(state, 5, 5, 1);
    if (rite) keepRite(state, city);
    const attacker = createUnit(state, 0, 'longswordsman', 6, 5);
    look(state);
    return { state, city, attacker };
  }

  it('halves the damage to a town that keeps a rite, in the forecast and the blow', () => {
    const { state, city, attacker } = assault(true);
    const plain = forecast(state, attacker, 5, 5);
    slot(state, 'theTruceOfGod', 1);
    const half = forecast(state, attacker, 5, 5);
    expect(half.damageToDefender).toBeGreaterThanOrEqual(Math.floor(plain.damageToDefender / 2));
    expect(half.damageToDefender).toBeLessThanOrEqual(Math.ceil(plain.damageToDefender / 2));
    expect(half.damageToAttacker).toBe(plain.damageToAttacker);
    expect(half.damageTakenLines).toEqual([{ source: 'Order · The Truce of God', percent: -50 }]);
    const before = city.hp;
    expect(before - strikeAsForecast(state, attacker, 5, 5)).toBe(city.hp);
  });

  it('does nothing for a town with no rite, or for a unit', () => {
    const { state, attacker } = assault(false);
    const plain = forecast(state, attacker, 5, 5).damageToDefender;
    slot(state, 'theTruceOfGod', 1);
    expect(forecast(state, attacker, 5, 5).damageToDefender).toBe(plain);
    createUnit(state, 1, 'warrior', 7, 5);
    look(state);
    expect(forecast(state, attacker, 7, 5).damageTakenLines).toBeUndefined();
  });

  it('halves the damage of a siege', () => {
    const loss = (card: boolean): number => {
      const { state, city } = assault(true);
      for (const tile of [[4, 5], [6, 5], [5, 4], [5, 6], [4, 4], [4, 6], [6, 4], [6, 6]]) {
        if (!attackTargetAt(state, 1, tile[0]!, tile[1]!)) createUnit(state, 0, 'warrior', tile[0]!, tile[1]!);
      }
      if (card) slot(state, 'theTruceOfGod', 1);
      look(state);
      expect(besieged(state, city)).toBe(true);
      const before = city.hp;
      healCities(state);
      return before - city.hp;
    };
    expect(loss(false)).toBeGreaterThan(1);
    expect(loss(true)).toBe(Math.floor(loss(false) / 2));
  });
});

describe('The Volley Fire', () => {
  it('doubles the damage an archer takes when it defends, and no other damage', () => {
    for (const [type, attacker, factor] of [
      ['archer', 'warrior', 2], ['archer', 'crossbowman', 2], ['spearman', 'warrior', 1],
    ] as const) {
      const make = (card: boolean) => {
        const state = bareState();
        const defender = createUnit(state, 0, type, 7, 5);
        const enemy = createUnit(state, 1, attacker, 8, 5);
        // A strong wall of hills keeps the doubled figure under full health.
        at(state, 7, 5).hills = true;
        if (card) hold(state, 'theVolleyFire');
        look(state);
        return { state, defender, enemy };
      };
      const plain = make(false);
      const doubled = make(true);
      const before = forecast(plain.state, plain.enemy, 7, 5);
      const after = forecast(doubled.state, doubled.enemy, 7, 5);
      const expected = Math.min(before.defenderHp, before.damageToDefender * factor);
      expect(Math.abs(after.damageToDefender - expected), type).toBeLessThanOrEqual(1);
      expect(after.defenderStrength).toBe(before.defenderStrength);
      // Its own attack is what it was.
      const own = forecast(doubled.state, doubled.defender, 8, 5);
      expect(own.damageToAttacker).toBe(forecast(plain.state, plain.defender, 8, 5).damageToAttacker);
      strikeAsForecast(doubled.state, doubled.enemy, 7, 5);
    }
  });
});

describe('The Palladium', () => {
  it('keeps a town with a wonder out of a siege, and no other town', () => {
    for (const wonder of [true, false]) {
      const state = bareState();
      const city = town(state, 5, 5, 1);
      if (wonder) addBuilding(state, city, 'pyramids');
      for (const [col, row] of [[4, 5], [6, 5], [5, 4], [5, 6], [4, 4], [4, 6], [6, 4], [6, 6]] as const) {
        createUnit(state, 0, 'warrior', col, row);
      }
      look(state);
      expect(besieged(state, city)).toBe(true);
      slot(state, 'thePalladium', 1);
      expect(besieged(state, city)).toBe(!wonder);
    }
  });
});

describe('The Palladium at the gate', () => {
  it('heals a beaten-down town with an enemy beside it', () => {
    for (const card of [true, false]) {
      const state = bareState();
      const city = town(state, 5, 5, 1);
      addBuilding(state, city, 'pyramids');
      createUnit(state, 0, 'warrior', 6, 5);
      if (card) slot(state, 'thePalladium', 1);
      look(state);
      city.hp = 1;
      healCities(state);
      expect(city.hp > 1).toBe(card);
    }
  });
});

describe('The Wall Guns', () => {
  function walled(card = true) {
    const state = bareState();
    const city = town(state, 5, 5);
    addBuilding(state, city, 'stoneWalls');
    if (card) slot(state, 'theWallGuns');
    return { state, city };
  }

  it('shoots a random enemy unit within two hexes, once for each town', () => {
    const { state, city } = walled();
    const near = createUnit(state, 1, 'knight', 6, 5);
    const further = createUnit(state, 1, 'knight', 7, 5);
    const far = createUnit(state, 1, 'warrior', 8, 5);
    far.hp = 5;
    const settler = createUnit(state, 1, 'settler', 5, 4);
    look(state);
    const full = near.hp;
    const [f, c] = [far.hp, settler.hp];
    const report = { wallShots: [] as WallShotReport[] };
    for (let shots = 1; shots <= 20; shots++) {
      runWallGuns(state, report);
      expect(report.wallShots).toHaveLength(shots);
      expect(near.hp + further.hp).toBeLessThan(2 * full);
      near.hp = full;
      further.hp = full;
    }
    expect(report.wallShots.every((shot) => shot.cityId === city.id)).toBe(true);
    // Both units in range are shot, and nothing else is.
    expect(new Set(report.wallShots.map((shot) => shot.unitId))).toEqual(new Set([near.id, further.id]));
    expect([far.hp, settler.hp]).toEqual([f, c]);
  });

  it('draws nothing from the random stream without a target, a card, walls or a war', () => {
    const cases: ((s: GameState, c: City) => void)[] = [
      (s) => void (s.units = []),
      (s) => void (playerById(s, 0)!.statecraft.slots = []),
      (_s, c) => void (c.buildings = c.buildings.filter((id) => id !== 'stoneWalls')),
      (s) => closeWar(s, 0, 1),
    ];
    for (const undo of cases) {
      const { state, city } = walled();
      createUnit(state, 1, 'knight', 6, 5);
      look(state);
      undo(state, city);
      bumpRevision(state);
      const before = JSON.stringify([state.rng, state.units]);
      runWallGuns(state);
      expect(JSON.stringify([state.rng, state.units])).toBe(before);
    }
  });

  it('removes a unit it kills, and plays on the same from a save', () => {
    const { state, city } = walled();
    const target = createUnit(state, 1, 'warrior', 6, 5);
    target.hp = 1;
    slot(state, 'songsOfTheFallen');
    look(state);
    const player = playerById(state, 0)!;
    const [kills, culture] = [player.unitsKilled, player.culturePool];
    expect(cityWallsStrength(state, city)).toBeGreaterThan(0);
    const copy = reload(state);
    for (const world of [state, copy]) {
      runWallGuns(world);
      expect(world.units.some((unit) => unit.id === target.id)).toBe(false);
      runWallGuns(world);
    }
    expect(JSON.stringify(copy.units)).toBe(JSON.stringify(state.units));
    expect(copy.rng).toEqual(state.rng);
    // The kill counts and pays (Songs of the Fallen).
    expect(player.unitsKilled).toBe(kills + 1);
    expect(player.culturePool).toBeGreaterThan(culture);
  });
});

describe('The Naphtha-Makers’ Charter', () => {
  function pair(distance: number) {
    const state = bareState();
    const thrower = createUnit(state, 0, 'naffatun', 5, 5);
    const target = createUnit(state, 1, 'knight', 5 + distance, 5);
    look(state);
    return { state, thrower, target };
  }

  it('opens a technology that unlocks the Naffatun, with a Heavy Swordsman’s numbers and no iron', () => {
    expect(isCharter('theNaphthaMakersCharter' as OrderId)).toBe(true);
    expect(orderDef('theNaphthaMakersCharter' as OrderId).charter!.unlocks.tech).toBe('naphtha');
    expect(techDef('naphtha')).toMatchObject({ age: 3, charter: true, unlocks: { units: ['naffatun'] } });
    const { combatStrength, maxHp, movement, sight, modelClass, requiresResource } = unitDef('naffatun');
    const heavy = unitDef('legionary');
    expect([combatStrength, maxHp, movement, sight, modelClass]).toEqual(
      [heavy.combatStrength, heavy.maxHp, heavy.movement, heavy.sight, heavy.modelClass]);
    expect(requiresResource).toBeUndefined();
  });

  it('shoots from two hexes away with no answer, then again five turns later', () => {
    const { state, thrower, target } = pair(2);
    expect(attackRange(state, thrower)).toBe(2);
    const view = forecast(state, thrower, 7, 5);
    expect(view.kind).toBe('ranged');
    expect(view.damageToAttacker).toBe(0);
    strikeAsForecast(state, thrower, 7, 5);
    expect(thrower.lastShotTurn).toBe(state.turn);
    expect([thrower.col, thrower.row]).toEqual([5, 5]);
    const shot = state.turn;
    for (const later of [1, 4, 5]) {
      state.turn = shot + later;
      thrower.hasAttacked = false;
      thrower.movesLeft = 2;
      target.hp = 100;
      bumpRevision(state);
      const again = previewCombat(state, thrower.id, { col: 7, row: 5 });
      expect(again.ok, `turn +${later}`).toBe(later === 5);
      if (!again.ok) expect(again.error).toContain(`turn ${shot + 5}`);
      // The planner of the bots offers no shot it cannot take.
      expect(attackActions(state, thrower, [{ col: 7, row: 5 }])).toHaveLength(later === 5 ? 1 : 0);
    }
  });

  it('fights hand to hand beside its target, and that uses no shot', () => {
    const { state, thrower } = pair(1);
    const view = forecast(state, thrower, 6, 5);
    expect(view.kind).toBe('melee');
    expect(view.damageToAttacker).toBeGreaterThan(0);
    strikeAsForecast(state, thrower, 6, 5);
    expect(thrower.lastShotTurn).toBeUndefined();
  });

  it('gives an ordinary Heavy Swordsman no shot', () => {
    const { state, thrower } = pair(2);
    thrower.type = 'legionary';
    bumpRevision(state);
    expect(attackRange(state, thrower)).toBe(1);
    expect(previewCombat(state, thrower.id, { col: 7, row: 5 }).ok).toBe(false);
  });

  it('remembers the shot in a save', () => {
    const { state, thrower } = pair(2);
    strikeAsForecast(state, thrower, 7, 5);
    const copy = reload(state);
    const twin = copy.units.find((unit) => unit.id === thrower.id)!;
    expect(attackRange(copy, twin)).toBe(1);
    copy.turn += 5;
    bumpRevision(copy);
    expect(attackRange(copy, twin)).toBe(2);
  });
});

describe('The Border Marches', () => {
  it('adds one movement to each step an enemy takes inside the borders', () => {
    const state = bareState(16, 10);
    const home = town(state, 5, 5, 1);
    for (const [col, row] of [[6, 5], [7, 5], [8, 5]] as const) claimTile(state, home, at(state, col, row));
    const enemy = createUnit(state, 0, 'horseman', 10, 5);
    const own = createUnit(state, 1, 'horseman', 10, 6);
    look(state);
    const price = (unit: Unit, from: [number, number], to: [number, number]): number =>
      stepCost(
        state.map, at(state, ...from), at(state, ...to), moveProfile(state, unit), zocField(state, unit.ownerId),
      )!.cost;
    const plain = price(enemy, [9, 5], [8, 5]);
    const outside = price(enemy, [10, 5], [9, 5]);
    const reach = reachableTiles(state, enemy).length;
    slot(state, 'theBorderMarches', 1);
    expect(price(enemy, [9, 5], [8, 5])).toBe(plain + 1);
    expect(price(enemy, [8, 5], [7, 5])).toBe(plain + 1);
    expect(price(enemy, [10, 5], [9, 5])).toBe(outside);
    expect(price(own, [9, 5], [8, 5])).toBe(plain);
    expect(reachableTiles(state, enemy).length).toBeLessThan(reach);
    expect(findPath(state, enemy, at(state, 8, 5))).not.toBeNull();
    closeWar(state, 0, 1);
    bumpRevision(state);
    expect(price(enemy, [9, 5], [8, 5])).toBe(plain);
  });
});

const pillagesOf = (result: CommandResult) => (result.ok ? (result.pillages ?? []) : []);

describe('The Akinji', () => {
  function raid(card: boolean) {
    const state = bareState(16, 10);
    const home = town(state, 12, 5, 1);
    for (const col of [6, 7, 8]) {
      claimTile(state, home, at(state, col, 5));
      raiseImprovement(at(state, col, 5), 'farm', state.turn);
    }
    const rider = createUnit(state, 0, 'horseman', 5, 5);
    rider.hp = 50;
    if (card) hold(state, 'theAkinji');
    look(state);
    return { state, rider };
  }

  it('pillages each enemy hex of the march and keeps the movement', () => {
    const marches = [raid(false), raid(true)].map(({ state, rider }) => {
      const result = applyCommand(state, { type: 'moveUnit', playerId: 0, unitId: rider.id, target: { col: 7, row: 5 } });
      expect(result.ok).toBe(true);
      return { state, rider, result };
    });
    const [plain, akinji] = marches as [(typeof marches)[0], (typeof marches)[0]];
    expect(akinji.rider.col).toBe(7);
    expect(akinji.rider.movesLeft).toBe(plain.rider.movesLeft);
    expect(at(plain.state, 6, 5).improvement).toBe('farm');
    expect(pillagesOf(akinji.result)).toHaveLength(2);
    for (const col of [6, 7]) expect(at(akinji.state, col, 5).improvement).not.toBe('farm');
    expect(at(akinji.state, 8, 5).improvement).toBe('farm');
    expect(akinji.rider.hp).toBeGreaterThan(plain.rider.hp);
  });

  it('leaves its own ground, neutral ground and the ground of an empire at peace', () => {
    const { state, rider } = raid(true);
    closeWar(state, 0, 1);
    bumpRevision(state);
    const result = applyCommand(state, { type: 'moveUnit', playerId: 0, unitId: rider.id, target: { col: 6, row: 5 } });
    expect(pillagesOf(result)).toEqual([]);
    expect(at(state, 6, 5).improvement).toBe('farm');
  });

  it('pillages the hex a melee winner advances onto', () => {
    const { state, rider } = raid(true);
    rider.hp = 100;
    createUnit(state, 1, 'warrior', 6, 5).hp = 1;
    look(state);
    const result = applyCommand(state, { type: 'attack', playerId: 0, unitId: rider.id, target: { col: 6, row: 5 } });
    expect(result.ok).toBe(true);
    expect(rider.col).toBe(6);
    expect(pillagesOf(result)).toHaveLength(1);
    expect(at(state, 6, 5).improvement).not.toBe('farm');
  });
});

describe('The War Academies', () => {
  function pillage(prepare: (state: GameState) => void) {
    const state = bareState(16, 10);
    town(state, 2, 5);
    const home = town(state, 12, 5, 1);
    claimTile(state, home, at(state, 6, 5));
    raiseImprovement(at(state, 6, 5), 'mine', state.turn);
    const raider = createUnit(state, 0, 'horseman', 6, 5);
    raider.hp = 10;
    slot(state, 'theWarAcademies');
    look(state);
    prepare(state);
    bumpRevision(state);
    expect(pillageError(state, raider.id)).toBeNull();
    const before = playerById(state, 0)!.gold;
    pillageAt(state, raider, at(state, 6, 5));
    return { gold: playerById(state, 0)!.gold - before, healed: raider.hp - 10 };
  }

  it('doubles the yields and the healing on the turn of a technology, and on no other turn', () => {
    const plain = pillage(() => {});
    const doubled = pillage((state) => void (playerById(state, 0)!.technologyTurn = state.turn));
    const stale = pillage((state) => void (playerById(state, 0)!.technologyTurn = state.turn - 1));
    expect(plain.healed).toBeGreaterThan(0);
    expect(plain.gold).toBeGreaterThan(0);
    expect(doubled.healed).toBe(plain.healed * 2);
    expect(doubled.gold).toBe(plain.gold * 2);
    expect([stale.gold, stale.healed]).toEqual([plain.gold, plain.healed]);
  });

  it('stamps the turn of a technology, and a technology of the turn’s end counts for the next turn', () => {
    for (const ended of [false, true]) {
      const state = bareState();
      const player = playerById(state, 0)!;
      const tech = TECH_IDS.find((id) => !player.techsResearched.includes(id) &&
        techDef(id).prereqs.every((need) => player.techsResearched.includes(need)))!;
      player.researching = tech;
      player.sciencePool = 99999;
      state.turnEnded = state.turnEnded.map(() => ended);
      bumpRevision(state);
      expect(settleResearch(state, player)).not.toBeNull();
      expect(player.technologyTurn).toBe(state.turn + (ended ? 1 : 0));
      expect(playerById(reload(state), 0)!.technologyTurn).toBe(player.technologyTurn);
    }
  });
});

describe('The Recruiting Captains', () => {
  function market(card: boolean) {
    const state = bareState();
    const city = town(state, 5, 5, 0, 8);
    playerById(state, 0)!.gold = 99999;
    if (card) slot(state, 'theRecruitingCaptains');
    bumpRevision(state);
    const buy = (unit: string): boolean => {
      const item = { kind: 'unit', id: unit } as const;
      if (purchaseError(state, 0, city.id, item, 'gold') !== null) return false;
      purchaseItemAt(state, playerById(state, 0)!, city, item as never, 'gold');
      // The next unit needs a free hex in the town.
      for (const piece of state.units) if (piece.col === 5 && piece.row === 5) piece.col = 9;
      bumpRevision(state);
      return true;
    };
    return { state, city, buy };
  }

  it('lets each town buy a second military unit, and not a third', () => {
    const plain = market(false);
    expect([plain.buy('spearman'), plain.buy('spearman')]).toEqual([true, false]);
    const captains = market(true);
    expect([captains.buy('spearman'), captains.buy('spearman'), captains.buy('spearman')]).toEqual([true, true, false]);
    captains.state.turn += 1;
    bumpRevision(captains.state);
    expect([captains.buy('spearman'), captains.buy('spearman'), captains.buy('spearman')]).toEqual([true, true, false]);
  });

  it('adds nothing for civilians, and remembers the purchase in a save', () => {
    const { state, city, buy } = market(true);
    expect([buy('settler'), buy('settler')]).toEqual([true, false]);
    expect([buy('spearman'), buy('spearman')]).toContain(true);
    while (buy('spearman'));
    const copy = reload(state);
    expect(purchaseError(copy, 0, city.id, { kind: 'unit', id: 'spearman' }, 'gold')).not.toBeNull();
  });
});

describe('The Prorogation', () => {
  const VOWS = 'smallTheFoundingVows' as OrderId; // Start three rites: 250 faith.

  function sworn(card: boolean) {
    const state = bareState();
    town(state, 5, 5);
    playerById(state, 0)!.statecraft.orders.push(VOWS);
    if (card) hold(state, 'theProrogation');
    bumpRevision(state);
    /** Starts this many rites, ends the turn's count, and says the faith it paid. */
    const start = (count: number): number => {
      const before = playerById(state, 0)!.faithPool;
      for (let i = 0; i < count; i++) recordScalingOccasion(state, 0, 'riteStarted' as TallyOccasion, 1);
      runCommissions(state);
      return playerById(state, 0)!.faithPool - before;
    };
    return { state, sc: playerById(state, 0)!.statecraft, start };
  }

  it('brings the commission back with its number doubled, and pays each time', () => {
    const { state, sc, start } = sworn(true);
    expect(start(2)).toBe(0);
    expect(start(1)).toBe(250);
    expect(openCommissions(sc)).toContain(VOWS);
    expect(commissionFulfilledTurn(sc, VOWS)).toBeUndefined();
    expect(tallyOf(sc, VOWS)).toBe(0);
    expect(commissionProgress(state, 0, VOWS)[0]).toMatchObject({ have: 0, need: 6, met: false });
    expect(start(5)).toBe(0);
    expect(start(1)).toBe(250);
    expect(commissionProgress(state, 0, VOWS)[0]).toMatchObject({ need: 12 });
    expect(commissionTimesMet(sc, VOWS)).toBe(2);
    const copy = reload(state);
    expect(commissionProgress(copy, 0, VOWS)).toEqual(commissionProgress(state, 0, VOWS));
  });

  it('leaves a commission closed without the Doctrine', () => {
    const { state, sc, start } = sworn(false);
    expect(start(12)).toBe(250);
    expect(start(12)).toBe(0);
    expect(commissionTimesMet(sc, VOWS)).toBe(1);
    expect(openCommissions(sc)).not.toContain(VOWS);
    expect(commissionFulfilledTurn(sc, VOWS)).toBe(state.turn);
  });

  it('never brings back a bead, or a goal with no number', () => {
    const { state, sc } = sworn(true);
    for (const id of ['theRoyalArt', 'theOldLearning', 'theSumOfKnowledge', 'theGreatCommission'] as OrderId[]) {
      sc.orders.push(id);
      sc.commissionsFulfilled = [...(sc.commissionsFulfilled ?? []), { card: id, turn: 1 }];
      bumpRevision(state);
      expect(openCommissions(sc), id).not.toContain(id);
      expect(commissionFulfilledTurn(sc, id), id).toBe(1);
    }
  });
});

describe('quests for independent towns', () => {
  function world(doctrine?: string) {
    const state = newGame({
      seed: 42,
      sizeName: 'standard',
      players: [
        { name: 'Ada', color: '#a00' }, { name: 'Bors', color: '#00a' },
        { name: 'Cato', color: '#0a0' }, { name: 'Dido', color: '#aa0' },
      ],
      barbarians: true,
      independents: true,
    });
    const home = state.units.find((unit) => unit.ownerId === 0)!;
    const capital = foundCityAt(state, 0, at(state, home.col, home.row));
    const player = playerById(state, 0)!;
    const towns = state.independents!;
    expect(towns.length).toBeGreaterThanOrEqual(4);
    for (const entry of towns) {
      player.metSeats.push(entry.seat);
      // A court with nothing to do, so only the quest under test is judged.
      openCourt(entry, 0).nextQuestTurn = state.turn + 99;
    }
    if (doctrine !== undefined) player.statecraft.doctrines.push(doctrine as DoctrineId);
    bumpRevision(state);
    const quest = (entry: IndependentTown): void => {
      entry.courts.find((court) => court.by === 0)!.quest = { kind: 'project', had: player.projectsCompleted ?? 0 };
      player.projectsCompleted = (player.projectsCompleted ?? 0) + 1;
      bumpRevision(state);
    };
    return { state, player, towns, capital, quest };
  }

  const envoys = (state: GameState): number[] => state.independents!.map((entry) => envoysIn(state, entry, 0));

  it('The Bureau of Tributaries sends an envoy to one other town at random', () => {
    const plain = world();
    plain.quest(plain.towns[0]!);
    runIndependents(plain.state);
    expect(envoys(plain.state).reduce((a, b) => a + b, 0)).toBe(1);

    const { state, player, towns, quest } = world('theBureauOfTributaries');
    quest(towns[0]!);
    const copy = reload(state);
    const news: IndependentNews[] = [];
    runIndependents(state, news);
    const after = envoys(state);
    const other = towns.find((_, index) => index > 0 && after[index] === 1)!;
    expect(news).toEqual([{ playerId: 0, cityId: other.cityId, kind: 'envoy' }]);
    expect(after[0]).toBe(1);
    expect(after.slice(1).reduce((a, b) => a + b, 0)).toBe(1);
    expect(player.questsCompleted).toBe(1);
    runIndependents(copy);
    expect(envoys(copy)).toEqual(after);
    expect(copy.rng).toEqual(state.rng);
  });

  it('The Bureau of Tributaries draws nothing when no other town qualifies', () => {
    const { state, player, towns, quest } = world('theBureauOfTributaries');
    player.metSeats = player.metSeats.filter((seat) => seat === towns[0]!.seat);
    quest(towns[0]!);
    const rng = JSON.stringify(state.rng);
    runIndependents(state);
    expect(envoys(state).reduce((a, b) => a + b, 0)).toBe(1);
    expect(JSON.stringify(state.rng)).toBe(rng);
  });

  it('The Attalid Bequest brings the town of its patron into the empire', () => {
    const { state, player, towns, capital, quest } = world('theAttalidBequest');
    const [first, second] = towns as [IndependentTown, IndependentTown];
    // The patron of the first town, and one envoy of the many the second asks for.
    first.courts.find((court) => court.by === 0)!.quests = INDEPENDENT_RULES.firstPatronEnvoys;
    settlePatron(state, first);
    expect(first.patron).toBe(0);
    const city = cityById(state, first.cityId)!;
    const facts = [city.population, city.buildings.length];
    const elder = { ...capital };
    if (!state.units.some((unit) => unit.ownerId === first.seat)) createUnit(state, first.seat, 'spearman', city.col, city.row);
    const garrison = state.units.filter((unit) => unit.ownerId === first.seat);
    quest(first);
    quest(second);
    // Both quests ask for one more project than the player had.
    const news: IndependentNews[] = [];
    runIndependents(state, news);
    expect(news).toContainEqual({ playerId: 0, cityId: city.id, kind: 'joined' });
    expect(city.ownerId).toBe(0);
    expect(city.captured).toBe(false);
    expect(city.puppet).toBeUndefined();
    expect(city.unrest).toBeUndefined();
    expect([city.population, city.buildings.length]).toEqual(facts);
    expect(independentAt(state, city.id)).toBeUndefined();
    // The town's units join with it, and cost no upkeep.
    expect(garrison.length).toBeGreaterThan(0);
    for (const unit of garrison) expect([unit.ownerId, unit.freeUpkeep, state.units.includes(unit)]).toEqual([0, true, true]);
    expect(player.citiesCaptured).toBe(0);
    // The oldest town in the world is not the capital of the empire it joined.
    expect(capitalCityOf(state, 0)!.id).toBe(elder.id);
    expect(explainAuthority(state, 0).some((line) => line.source.includes('captured'))).toBe(false);
    expect(cityById(state, second.cityId)!.ownerId).toBe(
      INDEPENDENT_RULES.firstPatronEnvoys <= 1 ? 0 : second.seat);
    const copy = reload(state);
    expect(capitalCityOf(copy, 0)!.id).toBe(elder.id);
  });

  it('The Attalid Bequest needs the Doctrine', () => {
    const { state, towns, quest } = world();
    const first = towns[0]!;
    first.courts.find((court) => court.by === 0)!.quests = INDEPENDENT_RULES.firstPatronEnvoys;
    quest(first);
    runIndependents(state);
    expect(first.patron).toBe(0);
    expect(cityById(state, first.cityId)!.ownerId).toBe(first.seat);
  });
});

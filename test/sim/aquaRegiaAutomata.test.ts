/**
 * **The last two age V technologies** (the user's ruling of 2026-11-27,
 * `docs/flags.md`, "age 5 beads yes"; the design is
 * `docs/plans/fifth-age-2026-11-26.md`, section 5).
 *
 * - Aqua Regia opens the Basilisk (a great cannon: range 3, a large flat line
 *   against towns) and the Arquebusier (the strongest gun on foot). It pays a
 *   bead for the first city the seat captures after learning it, and one for
 *   each rival's original capital.
 * - Automata opens Leonardo's Knight (bought with gold only, no upkeep, no
 *   resource) and The Brazen Head (an empire building that pays a bead).
 *
 * Each block checks a row against the rows it sits above, then its gates, then
 * what it pays. The last block checks that the bots can reach all of it.
 */

import { describe, expect, it } from 'vitest';

import { isPatientRow, valueContext } from '../../src/ai/bot';
import { racePays, techChain } from '../../src/ai/chain';
import type { ValueTerm } from '../../src/ai/decision';
import { beadGrantDef } from '../../src/sim/beadData';
import { awardBeadGrant, type BeadAward } from '../../src/sim/beads';
import { buildingDef } from '../../src/sim/buildingData';
import { buildingProductionCost, foundCityAt, realiseItem } from '../../src/sim/cities';
import { attackRange, handOverCity, previewCombat } from '../../src/sim/combat';
import { applyCommand, type Command } from '../../src/sim/commands';
import { snapshotState } from '../../src/sim/game';
import { GREAT_WORK } from '../../src/sim/greatWorkData';
import { createMap, getTileAt, tileHex, wrappedDistance, type Tile } from '../../src/sim/map';
import { explainPurchaseCost, purchaseError } from '../../src/sim/purchase';
import { RULES } from '../../src/sim/rulesData';
import {
  type City,
  type GameState,
  bumpRevision,
  createUnit,
  playerById,
} from '../../src/sim/state';
import { describeBuildingRow, describeTechRules, stripRefs } from '../../src/sim/statecraft';
import { explainCardPercentYields } from '../../src/sim/statecraft/evaluator';
import { availableTechs, buildError, completeCurrentResearch, researchError } from '../../src/sim/tech';
import { TECH_IDS, UNIT_UNLOCK_TECH, BUILDING_UNLOCK_TECH, techColumn, techDef } from '../../src/sim/techData';
import { unlockDataProblems } from '../../src/sim/techUnlocks';
import { UNIT_TYPE_IDS, requiredResourcesOf, unitDef } from '../../src/sim/unitData';
import { explainUnitUpkeep, unitUpkeep, unitUpkeepOf } from '../../src/sim/upkeep';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { openWar } from '../../src/sim/wars';
import { newGame } from './newGameHelpers';

// --- the bench ------------------------------------------------------------------

/**
 * Three seats on a flat board, each with an original capital and a second town.
 * Seat 0 knows Alchemy and holds gold; every pair of seats is at war.
 */
function bench() {
  const state = newGame({
    seed: 23,
    sizeName: 'duel',
    barbarians: false,
    mapgenOverrides: { sizes: { duel: { width: 30, height: 18 } } },
    players: [
      { name: 'Ada', color: '#a00', isHuman: true },
      { name: 'Bors', color: '#00a', isHuman: true },
      { name: 'Cato', color: '#0a0', isHuman: true },
    ],
  });
  state.map = createMap({ width: 30, height: 18, terrain: 'grassland' });
  state.tileOwner = state.map.tiles.map(() => null);
  state.units = [];
  state.cities = [];
  resetVisibility(state);
  const found = (playerId: number, col: number, row: number): City =>
    foundCityAt(state, playerId, getTileAt(state.map, col, row)!);
  const capital = found(0, 4, 4);
  const home = found(0, 4, 12);
  const rivalCapital = found(1, 14, 4);
  const rivalTown = found(1, 14, 12);
  const thirdCapital = found(2, 24, 4);
  const thirdTown = found(2, 24, 12);
  const player = state.players[0]!;
  player.techsResearched.push('alchemy');
  player.gold = 100000;
  openWar(state, 0, 1);
  openWar(state, 0, 2);
  openWar(state, 1, 2);
  bumpRevision(state);
  return { state, player, capital, home, rivalCapital, rivalTown, thirdCapital, thirdTown };
}

function learn(state: GameState, playerId: number, tech: 'aquaRegia' | 'automata'): void {
  playerById(state, playerId)!.techsResearched.push(tech);
  bumpRevision(state);
}

/** The tile beside a town that a raider attacks from: one hex west. */
function beside(state: GameState, city: City): Tile {
  return getTileAt(state.map, city.col - 1, city.row)!;
}

/**
 * Seat `playerId` takes `city` by force with a fresh warrior, through the
 * reducer, and the warrior is then lifted off the board so the town stands
 * empty for the next storm. Returns the beads the command reported.
 */
function storm(state: GameState, playerId: number, city: City): BeadAward[] {
  city.hp = 1;
  const from = beside(state, city);
  const raider = createUnit(state, playerId, 'warrior', from.col, from.row);
  recomputeAllVisibility(state);
  bumpRevision(state);
  const result = applyCommand(state, {
    type: 'attack',
    playerId,
    unitId: raider.id,
    target: { col: city.col, row: city.row },
  });
  expect(result, `seat ${playerId} storms ${city.name}`).toMatchObject({ ok: true });
  expect(city.ownerId).toBe(playerId);
  state.units = state.units.filter((unit) => unit.id !== raider.id);
  bumpRevision(state);
  return (result as { beads?: BeadAward[] }).beads ?? [];
}

function beadsOf(state: GameState, playerId: number, id: string): number {
  return playerById(state, playerId)!.beads.filter((bead) => bead.id === id).length;
}

/** A tile at exactly `distance` hexes from a town, on its row's side. */
function tileAt(state: GameState, city: City, distance: number, skip: readonly Tile[] = []): Tile {
  const centre = getTileAt(state.map, city.col, city.row)!;
  const found = state.map.tiles.find(
    (tile) =>
      !skip.includes(tile) &&
      tile.col < city.col &&
      wrappedDistance(state.map, tileHex(centre), tileHex(tile)) === distance,
  );
  if (!found) throw new Error(`no tile ${distance} hexes from ${city.name}`);
  return found;
}

/** Every term in a nested appraisal, depth first. */
function allTerms(terms: readonly ValueTerm[]): ValueTerm[] {
  return terms.flatMap((term) => [term, ...allTerms(term.parts ?? [])]);
}

const SHELF = TECH_IDS.filter((id) => techDef(id).age === 5);

// --- the shelf ------------------------------------------------------------------

describe('Aqua Regia and Automata on the age V shelf', () => {
  it('need only Alchemy, cost the shelf price and sit in lanes of their own', () => {
    for (const id of ['aquaRegia', 'automata'] as const) {
      const def = techDef(id);
      expect(def.age, id).toBe(5);
      expect(def.cost, id).toBe(4000);
      expect(def.prereqs, id).toEqual(['alchemy']);
      expect(techColumn(id), id).toBe(techColumn('theSecretFire'));
    }
    // Lanes 2 and 5 were free on the shelf's column. Multiplication sits a
    // column further out in lane 3, so no new node may stand in its path.
    const column = techColumn('theSecretFire');
    const lanes = SHELF.filter((id) => techColumn(id) === column).map((id) => techDef(id).row);
    expect(new Set(lanes).size).toBe(lanes.length);
    expect(techDef('aquaRegia').row).toBe(2);
    expect(techDef('automata').row).toBe(5);
  });

  it('opens for research the turn a seat knows Alchemy', () => {
    const { state } = bench();
    expect(availableTechs(state, 0)).toEqual(expect.arrayContaining(['aquaRegia', 'automata']));
    expect(researchError(state, 0, 'aquaRegia')).toBeNull();
    // A seat without Alchemy may plan the road there (`researchError` accepts a
    // path), but neither node is open to it yet.
    expect(availableTechs(state, 1)).not.toContain('aquaRegia');
    expect(availableTechs(state, 1)).not.toContain('automata');
  });

  it('opens the four rows, and each row is opened by exactly one node', () => {
    expect(UNIT_UNLOCK_TECH.get('basilisk')).toBe('aquaRegia');
    expect(UNIT_UNLOCK_TECH.get('arquebusier')).toBe('aquaRegia');
    expect(UNIT_UNLOCK_TECH.get('leonardosKnight')).toBe('automata');
    expect(BUILDING_UNLOCK_TECH.get('theBrazenHead')).toBe('automata');
  });

  it('names two real grant rows, and the capital row repeats', () => {
    expect(unlockDataProblems()).toEqual([]);
    const row = beadGrantDef('beadRivalCapital');
    try {
      row.repeatable = undefined;
      expect(unlockDataProblems()).toContain(
        'tech "aquaRegia" pays "beadRivalCapital" for each rival capital, so that row must be repeatable',
      );
    } finally {
      row.repeatable = true;
    }
    expect(unlockDataProblems()).toEqual([]);
  });

  it('prints the capture beads as two short rule lines', () => {
    expect(describeTechRules('aquaRegia').map((clause) => clause.text)).toEqual([
      'First city you capture +1 bead',
      'Each rival capital you capture +1 bead',
    ]);
    expect(describeTechRules('automata')).toEqual([]);
  });
});

// --- the Basilisk ---------------------------------------------------------------

describe('the Basilisk', () => {
  const live = UNIT_TYPE_IDS.filter((id) => unitDef(id).retired !== true);

  it('is the top of the siege line, above the Trebuchet', () => {
    const def = unitDef('basilisk');
    // The Trebuchet and the leader's Trebuchet (the Hwacha) climb to it, as every
    // leader's row climbs where its base does.
    expect(live.filter((id) => unitDef(id).upgradesTo === 'basilisk').sort()).toEqual(['hwacha', 'trebuchet']);
    expect(live.filter((id) => unitDef(id).upgradesTo === 'arquebusier')).toEqual(['fireLance']);
    expect(def.modelClass).toBe('siege');
    expect(def.size).toBe('engine');
    expect(def.range).toBe(3);
    expect(def.rangedStrength).toBe(60);
    expect(def.combatStrength).toBe(45);
    expect(def.bombard).toBe(true);
    expect(requiredResourcesOf(def)).toEqual([]);
    for (const id of live) {
      if (id === 'basilisk' || unitDef(id).modelClass !== 'siege') continue;
      expect(def.rangedStrength!, id).toBeGreaterThan(unitDef(id).rangedStrength ?? 0);
      expect(def.range!, id).toBeGreaterThan(unitDef(id).range ?? 0);
    }
  });

  it('strikes a town about twice as hard as a Trebuchet does, through a flat line', () => {
    const { state, rivalCapital } = bench();
    learn(state, 0, 'aquaRegia');
    const near = tileAt(state, rivalCapital, 2);
    const nearer = tileAt(state, rivalCapital, 2, [near]);
    const basilisk = createUnit(state, 0, 'basilisk', near.col, near.row);
    const trebuchet = createUnit(state, 0, 'trebuchet', nearer.col, nearer.row);
    recomputeAllVisibility(state);
    bumpRevision(state);
    const town = { col: rivalCapital.col, row: rivalCapital.row };
    const great = previewCombat(state, basilisk.id, town);
    const old = previewCombat(state, trebuchet.id, town);
    if (!great.ok || !old.ok) throw new Error('both guns must be able to fire on the town');
    // The town line is a labelled flat line on the one ledger, never a share.
    expect(great.attackerLines).toEqual(
      expect.arrayContaining([expect.objectContaining({ source: 'Against cities', amount: 25 })]),
    );
    const gap = great.attackerStrength - old.attackerStrength;
    expect(gap).toBe(60 + 25 - (48 + 20));
    // Damage is baseDamage × e^(strengthExponent × the gap), so 17 points is
    // about twice the damage on the same town.
    const ratio = Math.exp(RULES.combat.strengthExponent * gap);
    expect(ratio).toBeGreaterThan(1.9);
    expect(ratio).toBeLessThan(2.1);
    // And the line is its own: against a piece the cannon fights at its
    // printed ranged strength.
    const target = tileAt(state, rivalCapital, 1);
    const guard = createUnit(state, 1, 'warrior', target.col, target.row);
    bumpRevision(state);
    const piece = previewCombat(state, basilisk.id, { col: guard.col, row: guard.row });
    if (!piece.ok) throw new Error(piece.error);
    expect(great.attackerStrength - piece.attackerStrength).toBe(25);
  });

  it('fires three hexes where the Trebuchet fires two, when another piece sees the town', () => {
    const { state, rivalCapital } = bench();
    learn(state, 0, 'aquaRegia');
    const far = tileAt(state, rivalCapital, 3);
    const basilisk = createUnit(state, 0, 'basilisk', far.col, far.row);
    recomputeAllVisibility(state);
    bumpRevision(state);
    expect(attackRange(state, basilisk)).toBe(3);
    const town = { col: rivalCapital.col, row: rivalCapital.row };
    // Its sight is two hexes, as every gun's is, so at three it needs a spotter:
    // an attack names a hex the empire can see (`planCombat`).
    expect(previewCombat(state, basilisk.id, town)).toMatchObject({ ok: false, error: expect.stringMatching(/cannot see/) });
    const near = tileAt(state, rivalCapital, 1);
    createUnit(state, 0, 'scout', near.col, near.row);
    recomputeAllVisibility(state);
    bumpRevision(state);
    expect(previewCombat(state, basilisk.id, town).ok).toBe(true);
    basilisk.type = 'trebuchet';
    bumpRevision(state);
    expect(previewCombat(state, basilisk.id, town).ok).toBe(false);
  });

  it('waits for Aqua Regia, and a Trebuchet on the board becomes one when it lands', () => {
    const { state, player, capital } = bench();
    expect(buildError(state, 0, 'unit', 'basilisk', capital)).not.toBeNull();
    const old = createUnit(state, 0, 'trebuchet', capital.col, capital.row + 1);
    bumpRevision(state);
    player.researching = 'aquaRegia';
    completeCurrentResearch(state, player);
    expect(player.techsResearched).toContain('aquaRegia');
    expect(buildError(state, 0, 'unit', 'basilisk', capital)).toBeNull();
    expect(old.type).toBe('basilisk');
  });
});

// --- the Arquebusier ------------------------------------------------------------

describe('the Arquebusier', () => {
  const live = UNIT_TYPE_IDS.filter((id) => unitDef(id).retired !== true);

  it('is the strongest gun on foot, above the Fire Lance and every ship', () => {
    const def = unitDef('arquebusier');
    expect(unitDef('fireLance').upgradesTo).toBe('arquebusier');
    expect(def.modelClass).toBe('melee');
    expect(def.size).toBe('heavy');
    expect(def.combatStrength).toBe(92);
    expect(requiredResourcesOf(def)).toEqual(['niter']);
    for (const id of live) {
      if (id === 'arquebusier') continue;
      const other = unitDef(id);
      if (other.modelClass === 'melee' || other.category === 'naval') {
        expect(def.combatStrength, id).toBeGreaterThan(other.combatStrength);
      }
    }
  });

  it('waits for Aqua Regia and asks for Niter, as the Fire Lance does', () => {
    const { state, capital } = bench();
    expect(buildError(state, 0, 'unit', 'arquebusier', capital)).not.toBeNull();
    learn(state, 0, 'aquaRegia');
    expect(buildError(state, 0, 'unit', 'arquebusier', capital)).toMatch(/Niter/);
  });
});

// --- Leonardo's Knight ----------------------------------------------------------

describe('Leonardo’s Knight', () => {
  const live = UNIT_TYPE_IDS.filter((id) => unitDef(id).retired !== true);

  it('is the strongest mounted row, bought with gold only, with no resource and no upkeep', () => {
    const def = unitDef('leonardosKnight');
    expect(def.modelClass).toBe('mounted');
    expect(def.combatStrength).toBe(84);
    expect(def.purchase).toEqual({ currency: 'gold', cost: 3000, exclusive: true });
    expect(def.noUpkeep).toBe(true);
    expect(requiredResourcesOf(def)).toEqual([]);
    for (const id of live) {
      if (id === 'leonardosKnight' || unitDef(id).modelClass !== 'mounted') continue;
      expect(def.combatStrength, id).toBeGreaterThan(unitDef(id).combatStrength);
    }
    // Nothing upgrades into a row that is only bought.
    expect(live.filter((id) => unitDef(id).upgradesTo === 'leonardosKnight')).toEqual([]);
    expect(unitUpkeep('leonardosKnight')).toBe(0);
    expect(unitUpkeep('arquebusier')).toBe(5 * RULES.upkeep.goldPerUnitAge);
  });

  it('is never built, and is sold for gold after Automata', () => {
    const { state, capital } = bench();
    const item = { kind: 'unit' as const, id: 'leonardosKnight' as const };
    expect(purchaseError(state, 0, capital.id, item, 'gold')).toMatch(/Automata/);
    learn(state, 0, 'automata');
    expect(buildError(state, 0, 'unit', 'leonardosKnight', capital)).not.toBeNull();
    expect(purchaseError(state, 0, capital.id, item, 'faith')).toMatch(/gold/);
    expect(purchaseError(state, 0, capital.id, item, 'gold')).toBeNull();
    expect(explainPurchaseCost(state, 0, capital.id, item, 'gold')?.total).toBe(3000);
  });

  it('costs nothing to keep once bought, and needs no strategic resource', () => {
    const { state, player, capital } = bench();
    learn(state, 0, 'automata');
    const gold = player.gold;
    const bought = applyCommand(state, {
      type: 'purchaseItem',
      playerId: 0,
      cityId: capital.id,
      item: { kind: 'unit', id: 'leonardosKnight' },
      currency: 'gold',
    } as Command);
    expect(bought).toMatchObject({ ok: true });
    expect(player.gold).toBe(gold - 3000);
    const knight = state.units.find((unit) => unit.type === 'leonardosKnight' && unit.ownerId === 0)!;
    expect(knight).toBeDefined();
    // The empire paid for it, so the free-unit flag is not written.
    expect(knight.freeUpkeep).toBeUndefined();
    expect(unitUpkeepOf(knight)).toBe(0);
    expect(explainUnitUpkeep(state, 0).some((line) => line.unitId === knight.id)).toBe(false);
    // An ordinary piece of the same age is still on the payroll.
    const gun = createUnit(state, 0, 'arquebusier', capital.col, capital.row + 1);
    bumpRevision(state);
    expect(explainUnitUpkeep(state, 0).find((line) => line.unitId === gun.id)?.gold).toBe(unitUpkeep('arquebusier'));
  });
});

// --- The Brazen Head ------------------------------------------------------------

describe('The Brazen Head', () => {
  it('is a large empire building with one effect and a bead on completion', () => {
    const def = buildingDef('theBrazenHead');
    expect(def.size).toBe('large');
    expect(def.empireBuilding).toBe(true);
    expect(def.oncePerEmpire).toBe(true);
    expect(def.purchaseOnly).toBeUndefined();
    expect(def.effects).toEqual([{ kind: 'percentYields', yield: 'science', percent: 25, stage: 'empire' }]);
    expect(def.onComplete).toEqual([{ grant: 'bead', bead: 'beadBrazenHead' }]);
    // The standard's large price at the shelf's column, at the breakeven reading.
    expect(buildingProductionCost('theBrazenHead')).toBe(1532);
    // An empire building's clause is about every city, and says so.
    expect(describeBuildingRow('theBrazenHead').map((clause) => stripRefs(clause.text))).toContain(
      '+25% science in every city',
    );
  });

  it('waits for Automata, pays its bead once, and stands once in an empire', () => {
    const { state, player, capital, home } = bench();
    expect(buildError(state, 0, 'building', 'theBrazenHead', capital)).not.toBeNull();
    learn(state, 0, 'automata');
    expect(buildError(state, 0, 'building', 'theBrazenHead', capital)).toBeNull();
    const first = realiseItem(state, capital, { kind: 'building', id: 'theBrazenHead' });
    expect(first.grants).toEqual([expect.objectContaining({ grant: 'bead', done: true })]);
    expect(beadsOf(state, 0, 'beadBrazenHead')).toBe(1);
    bumpRevision(state);
    // One for each empire: the second town is refused.
    expect(buildError(state, 0, 'building', 'theBrazenHead', home)).not.toBeNull();
    // A second copy, forced past the gate, pays no second bead.
    const second = realiseItem(state, home, { kind: 'building', id: 'theBrazenHead' });
    expect(second.grants).toEqual([expect.objectContaining({ grant: 'bead', done: false })]);
    expect(beadsOf(state, 0, 'beadBrazenHead')).toBe(1);
    expect(player.beads.length).toBe(1);
  });

  it('raises science in every town of the empire, not only its own', () => {
    const { state, capital, home } = bench();
    learn(state, 0, 'automata');
    realiseItem(state, capital, { kind: 'building', id: 'theBrazenHead' });
    bumpRevision(state);
    const line = explainCardPercentYields(state, home).find((row) => row.card === 'theBrazenHead');
    expect(line).toMatchObject({ yield: 'science', percent: 25, stage: 'empire' });
  });
});

// --- the capture beads ------------------------------------------------------------

describe('Aqua Regia’s beads for taking towns', () => {
  it('pays nothing for a capture before the seat learns it', () => {
    const { state, rivalTown } = bench();
    const paid = storm(state, 0, rivalTown);
    expect(paid).toEqual([]);
    expect(playerById(state, 0)!.beads).toEqual([]);
  });

  it('pays the first city captured after learning it, and only the first', () => {
    const { state, rivalTown, thirdTown } = bench();
    learn(state, 0, 'aquaRegia');
    const paid = storm(state, 0, rivalTown);
    expect(paid.map((award) => award.id)).toEqual(['beadAquaRegia']);
    expect(storm(state, 0, thirdTown)).toEqual([]);
    expect(beadsOf(state, 0, 'beadAquaRegia')).toBe(1);
  });

  it('pays one bead for each rival capital, and both beads on one capture', () => {
    const { state, rivalCapital, thirdCapital } = bench();
    learn(state, 0, 'aquaRegia');
    expect(storm(state, 0, rivalCapital).map((award) => award.id)).toEqual(['beadAquaRegia', 'beadRivalCapital']);
    expect(storm(state, 0, thirdCapital).map((award) => award.id)).toEqual(['beadRivalCapital']);
    expect(beadsOf(state, 0, 'beadRivalCapital')).toBe(2);
    // Each claim names the town that paid it.
    const claims = state.beads.claimed.filter((claim) => claim.id === 'beadRivalCapital');
    expect(claims.map((claim) => claim.cityId)).toEqual([rivalCapital.id, thirdCapital.id]);
    expect(state.beads.claimed.find((claim) => claim.id === 'beadAquaRegia')?.cityId).toBeUndefined();
  });

  it('pays a capital once when it is taken, lost and taken again', () => {
    const { state, rivalCapital } = bench();
    learn(state, 0, 'aquaRegia');
    storm(state, 0, rivalCapital);
    storm(state, 1, rivalCapital);
    expect(storm(state, 0, rivalCapital)).toEqual([]);
    expect(beadsOf(state, 0, 'beadRivalCapital')).toBe(1);
  });

  it('pays no capital bead for taking back your own first town', () => {
    const { state, capital } = bench();
    learn(state, 0, 'aquaRegia');
    storm(state, 1, capital);
    expect(storm(state, 0, capital).map((award) => award.id)).toEqual(['beadAquaRegia']);
    expect(beadsOf(state, 0, 'beadRivalCapital')).toBe(0);
  });

  it('pays nothing for a town handed over at a treaty table', () => {
    const { state, rivalCapital } = bench();
    learn(state, 0, 'aquaRegia');
    handOverCity(state, rivalCapital, 0);
    expect(rivalCapital.ownerId).toBe(0);
    expect(playerById(state, 0)!.beads).toEqual([]);
  });

  it('stops at seven beads, as every bead does', () => {
    const { state, player, rivalCapital } = bench();
    learn(state, 0, 'aquaRegia');
    for (let i = 0; i < GREAT_WORK.maximumBeads; i++) awardBeadGrant(state, 0, 'theWagerOfArms');
    expect(player.beads).toHaveLength(7);
    expect(storm(state, 0, rivalCapital)).toEqual([]);
    expect(player.beads).toHaveLength(7);
    expect(state.beads.claimed.some((claim) => claim.id === 'beadAquaRegia' || claim.id === 'beadRivalCapital')).toBe(false);
  });

  it('replays the same beads from the same log', () => {
    const { state, rivalCapital } = bench();
    learn(state, 0, 'aquaRegia');
    rivalCapital.hp = 1;
    const from = beside(state, rivalCapital);
    const raider = createUnit(state, 0, 'warrior', from.col, from.row);
    recomputeAllVisibility(state);
    bumpRevision(state);
    const start = snapshotState(state);
    const command: Command = {
      type: 'attack',
      playerId: 0,
      unitId: raider.id,
      target: { col: rivalCapital.col, row: rivalCapital.row },
    };
    expect(applyCommand(state, command)).toMatchObject({ ok: true });
    const replayed = JSON.parse(start) as GameState;
    expect(applyCommand(replayed, command)).toMatchObject({ ok: true });
    expect(snapshotState(replayed)).toBe(snapshotState(state));
    expect(replayed.beads.claimed.map((claim) => claim.id)).toEqual(['beadAquaRegia', 'beadRivalCapital']);
  });
});

// --- the bots -------------------------------------------------------------------

describe('the bots reach the two technologies', () => {
  it('price Aqua Regia’s capture bead in the research chain', () => {
    const { state, player } = bench();
    player.isHuman = false;
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const chain = techChain(state, player, ctx, 'aquaRegia');
    // The gift itself, before the road's wait is taken off it.
    const terms = allTerms(chain.terms).filter((row) => row.label === 'a glass bead for the next city it captures');
    expect(terms.length).toBeGreaterThan(0);
    expect(terms.some((row) => row.value === ctx.ai.weights.bead)).toBe(true);
    expect(ctx.ai.weights.bead).toBeGreaterThan(0);
  });

  it('treat The Brazen Head as a step of the bead race, worth waiting for', () => {
    expect(racePays({ kind: 'building', id: 'theBrazenHead' })).toBe(true);
    expect(isPatientRow({ kind: 'building', id: 'theBrazenHead' })).toBe(true);
  });

  it('can buy Leonardo’s Knight for a town that stands empty', () => {
    const { state, player, capital } = bench();
    player.isHuman = false;
    learn(state, 0, 'automata');
    const ctx = valueContext(state, player);
    const want = ctx.wants!.gold.find((row) => row.label === `Leonardo's Knight at ${capital.name}`);
    expect(want).toBeDefined();
    expect(want!.buy).toEqual({ cityId: capital.id, item: { kind: 'unit', id: 'leonardosKnight' } });
  });
});

/**
 * The build-sink pass: **a queue is never idle** (design ledger, Entry XXVI).
 *
 * Three things landed together because they are one playtest finding — "the
 * early game runs out of things to build, and units are too cheap against the
 * tech pace" — and this file holds all three:
 *
 *   1. **Projects.** Tithes and Scholarship were queue rows that never left the
 *      queue. Since 2026-12-20 a project completes; what stays here is how the
 *      queue prices and gates a project row.
 *   2. **The roster's prices**, up ~40% in Age I with a mounted premium, and an
 *      age band on the later rosters so a late empire's science pace does not
 *      buy it units that are nearly free.
 *   3. **Two Age I building sinks**, the palisade and the funeral games, each
 *      declaring an effect through the generic vocabulary rather than a case.
 *
 * The measurements at the bottom are the pass's argument and are pinned as
 * bands rather than as memorised numbers, for `statecraftPacing.test.ts`'s
 * reason: a curve that got cheaper is as much a regression as one that got
 * dearer.
 */

import { describe, expect, it } from 'vitest';

import { buildingCityStat, buildingHappiness, foldBuildingCityStat } from '../../src/sim/buildingEffects';
import { BUILDING_IDS, buildingDef, isWonder } from '../../src/sim/buildingData';
import { type Command, applyCommand } from '../../src/sim/commands';
import { previewCombat } from '../../src/sim/combat';
import {
  advanceProduction,
  buildingProductionCost,
  explainBuildingCost,
  explainUnitCost,
  foldUnitCost,
  foundCityAt,
  planProduction,
  projectCost,
  queueItemCost,
  queueItemName,
  settleProductionWindfall,
  turnsToBuild,
  unitProductionCost,
  unitRosterCost,
} from '../../src/sim/cities';
import {
  foldCentre,
  foldCity,
  productionModifiers,
} from '../../src/sim/yields/town';
import { type GameMap, type Tile, createMap, getTileAt } from '../../src/sim/map';
import { explainHappiness, happinessOf } from '../../src/sim/meters';
import { PROJECT_IDS, projectDef } from '../../src/sim/projectData';
import { RULES } from '../../src/sim/rulesData';
import { type City, type GameState, createUnit } from '../../src/sim/state';
import {
  BUILDING_UNLOCK_TECH,
  PROJECT_UNLOCK_TECH,
  UNIT_UNLOCK_TECH,
  techColumn,
} from '../../src/sim/techData';
import { buildError, gatingTech, isUnlocked } from '../../src/sim/tech';
import { techGifts } from '../../src/sim/techUnlocks';
import { UNIT_TYPE_IDS, isCivilian, unitDef } from '../../src/sim/unitData';
import { resetVisibility } from '../../src/sim/visibility';
import { openEveryWar } from './warHelpers';
import { newGame } from './newGameHelpers';

// --- the bench --------------------------------------------------------------

/**
 * The rules module's own text, for the size tables' sync test.
 *
 * Read through Vite's raw import rather than through `node:fs`, which is
 * `barbarians.test.ts`' reason said again: this project has no node typings and
 * one source assertion is not worth a dependency.
 */
const RULES_SOURCE = (
  import.meta.glob('../../src/sim/rulesData.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>
)['../../src/sim/rulesData.ts']!;

function flatState(width = 16, height = 12): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.nextEntityId = 1;
  // Every pair of real seats declares (schema 56): a blow between two empires
  // at peace is refused, and this bench is not about the refusal. See
  // `test/sim/warHelpers.ts`.
  openEveryWar(state);
  return state;
}

function at(map: GameMap, col: number, row: number): Tile {
  const tile = getTileAt(map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

/** A city with every technology in the game, so no gate is in the way. */
function plant(state: GameState, ownerId: number, col: number, row: number): City {
  return foundCityAt(state, ownerId, at(state.map, col, row));
}

/** Hands a seat the four Age I nodes this pass hangs its content off. */
function knowEverything(state: GameState, playerId: number): void {
  const player = state.players[playerId]!;
  for (const tech of ['earthenware', 'calendar', 'letters', 'stonecraft', 'bronzeWorking'] as const) {
    if (!player.techsResearched.includes(tech)) player.techsResearched.push(tech);
  }
}

// --- 1. projects ------------------------------------------------------------

// Since the city projects of 2026-12-20 a project completes and leaves the
// queue. What it pays and when is `test/sim/cityProjects.test.ts`. What stays
// here is how the queue prices and gates a project row.

describe('a project row in the queue', () => {
  it('carries no category bonus: a project is not a ProductionCategory', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    city.buildings.push('barracks');
    // The barracks pays toward units and only toward units. A project is not a
    // category a bonus may name, so the list is empty rather than matched.
    expect(productionModifiers(state, city, { kind: 'unit', id: 'warrior' })).toHaveLength(1);
    expect(productionModifiers(state, city, { kind: 'project', id: 'fair' })).toEqual([]);
    const plain = foldCity(state, city).production;
    expect(foldCity(state, city, [], { kind: 'project', id: 'fair' }).production).toBe(plain);
  });

  it('prices and estimates through the same two evaluators every row uses', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    city.queue = [{ kind: 'project', id: 'fair' }];

    const cost = queueItemCost(state, 0, city.queue[0]!)!;
    expect(cost).toBe(projectCost(state, 0, 'fair'));
    expect(queueItemName(city.queue[0]!)).toBe('The Fair');

    // `turnsToBuild` needs no project clause, and the front row is the one
    // that counts the basket.
    const rate = foldCity(state, city, [], city.queue[0]).production;
    expect(rate).toBeGreaterThan(0);
    city.hammerBasket = 0;
    expect(turnsToBuild(state, city, city.queue[0]!, 0)).toBe(Math.ceil(cost / rate));
    // One hammer short, so the remainder is a whole number and the division
    // has no rounding error in it.
    city.hammerBasket = cost - 1;
    expect(turnsToBuild(state, city, city.queue[0]!, 0)).toBe(Math.ceil(1 / rate));
    // A row behind the front is quoted at full price, project or not.
    expect(turnsToBuild(state, city, city.queue[0]!, 1)).toBe(Math.ceil(cost / rate));
  });

  it('is reached by a windfall exactly as a building is', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    city.queue = [{ kind: 'project', id: 'fair' }];
    // The preview half: what would this grant finish?
    const grant = projectCost(state, 0, 'fair');
    expect(planProduction(state, city, city.hammerBasket + grant)?.kind).toBe('project');
    // And the settlement half: the grant finishes it and it leaves the queue.
    city.hammerBasket = grant;
    expect(settleProductionWindfall(state, city).map((completed) => completed.name)).toEqual(['The Fair']);
    expect(city.queue).toEqual([]);
  });

  it('is settled by the end-of-turn phase', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    city.queue = [{ kind: 'project', id: 'fair' }];
    city.hammerBasket = projectCost(state, 0, 'fair');
    const gold = state.players[0]!.gold;
    advanceProduction(state);
    expect(city.queue).toEqual([]);
    expect(state.players[0]!.gold).toBeGreaterThan(gold);
  });
});

describe('a project is gated, once, by the tree', () => {
  it('names its technology and refuses a queue without it', () => {
    expect(PROJECT_UNLOCK_TECH.get('fair')).toBe('calendar');
    expect(PROJECT_UNLOCK_TECH.get('symposium')).toBe('letters');
    // Every city project is gated by the tree. The Great Work project is the
    // exception: no technology names it.
    for (const id of PROJECT_IDS) {
      if (projectDef(id).greatWork) expect(gatingTech('project', id), id).toBeNull();
      else expect(gatingTech('project', id), id).not.toBeNull();
    }

    const state = flatState();
    const city = plant(state, 0, 5, 5);
    expect(isUnlocked(state, 0, 'project', 'fair')).toBe(false);
    expect(buildError(state, 0, 'project', 'fair')).toBe('The Fair needs Calendar');

    const refused = applyCommand(state, {
      type: 'setCityProduction',
      playerId: 0,
      cityId: city.id,
      queue: [{ kind: 'project', id: 'fair' }],
    } as Command);
    expect(refused.ok).toBe(false);

    state.players[0]!.techsResearched.push('calendar');
    expect(buildError(state, 0, 'project', 'fair')).toBeNull();
    expect(
      applyCommand(state, {
        type: 'setCityProduction',
        playerId: 0,
        cityId: city.id,
        queue: [{ kind: 'project', id: 'fair' }],
      } as Command).ok,
    ).toBe(true);
    expect(city.queue).toEqual([{ kind: 'project', id: 'fair' }]);
  });

  it('refuses the same project twice in one queue, as a building is', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    const refused = applyCommand(state, {
      type: 'setCityProduction',
      playerId: 0,
      cityId: city.id,
      queue: [
        { kind: 'project', id: 'fair' },
        { kind: 'project', id: 'fair' },
      ],
    } as Command);
    expect(refused.ok).toBe(false);
    expect(city.queue).toEqual([]);
    // Two *different* projects are fine, and both are reached in turn.
    expect(
      applyCommand(state, {
        type: 'setCityProduction',
        playerId: 0,
        cityId: city.id,
        queue: [
          { kind: 'project', id: 'fair' },
          { kind: 'project', id: 'symposium' },
        ],
      } as Command).ok,
    ).toBe(true);
  });

  it('rejects an unknown project id without touching the state', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    const before = JSON.stringify(state);
    expect(
      applyCommand(state, {
        type: 'setCityProduction',
        playerId: 0,
        cityId: city.id,
        queue: [{ kind: 'project', id: 'tithes' }],
      } as unknown as Command).ok,
    ).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('shows up on its tech\'s gift list, as its own kind', () => {
    const fair = techGifts('calendar').filter((gift) => gift.kind === 'project');
    expect(fair.map((gift) => gift.id)).toEqual(['fair']);
    expect(fair[0]).toMatchObject({ name: 'The Fair', glyph: '↻' });
    // Two buildings on Letters (the library and the Great Ziggurat), its
    // project, and the right of way two empires need to write into a deal.
    expect(techGifts('letters').map((gift) => gift.kind)).toEqual([
      'building',
      'building',
      'project',
      'ability',
    ]);
  });
});

// --- 2. what a unit costs ---------------------------------------------------

describe('the roster is priced by its size and its column', () => {
  it('prices every unit at its size, carried up the tree by its column', () => {
    const state = flatState();
    // **The standard** (batch P1, 2026-09-07, `docs/production-costs.md`): one
    // base per size, one curve by column, and nothing on the row. The old age
    // band and the printed base it multiplied are both gone — two ladders that
    // moved each other's meaning became one.
    const rate = RULES.production.columnRate;
    expect(rate).toBeGreaterThan(1);
    for (const id of UNIT_TYPE_IDS) {
      const def = unitDef(id);
      // A great person is neither built nor bought, so it is not priced in
      // hammers at all — see `tech.test.ts`'s reading of the same exception.
      if (def.greatWork === true) continue;
      const base = RULES.production.unitSizeHammers[def.size];
      // The column is the unlocking node's, floored at the first (the root's
      // column is nominal and never paid), or the row's own where the tree
      // names nothing — the Æra V hulls that shipped ahead of their node.
      const gate = UNIT_UNLOCK_TECH.get(id);
      const column = gate === undefined ? def.column : Math.max(1, techColumn(gate));
      expect(column, id).toBeDefined();
      // **A soldier costs half again** (the user's ruling of 2026-09-15,
      // `docs/flags.md` (mmmmm)): one floored line over the sized-and-columned
      // figure for every unit that is not a civilian, and nothing for the
      // worker, the settler and the trader.
      const sized = Math.floor(base * rate ** (column! - 1));
      const soldier = isCivilian(def) ? 0 : Math.floor((sized * RULES.production.militaryPercent) / 100);
      expect(unitProductionCost(state, 0, id), id).toBe(sized + soldier);
    }
  });

  it('prices the opening at the base and climbs the tree from there', () => {
    const state = flatState();
    // The opening units share the first column. Only units that can attack pay the surcharge.
    expect(unitProductionCost(state, 0, 'scout')).toBe(18);
    expect(unitProductionCost(state, 0, 'warrior')).toBe(18);
    expect(unitProductionCost(state, 0, 'worker')).toBe(14);
    // Sailing unlocks the Trireme in column one. Fletching unlocks the Archer in column two.
    expect(unitProductionCost(state, 0, 'trireme')).toBe(25);
    expect(unitProductionCost(state, 0, 'archer')).toBe(23);
    expect(unitProductionCost(state, 0, 'spearman')).toBe(32);
    // The mounted premium is the `heavy` size, and where a horse sits in the
    // tree is the rest of it: the chariot is The Wheel's in Æra I, the horseman
    // The Saddle's in Æra III since tree revision 4 (2026-09-02).
    expect(unitProductionCost(state, 0, 'horseman')).toBe(181);
    expect(unitProductionCost(state, 0, 'chariot')).toBe(61);
    expect(unitProductionCost(state, 0, 'chariotArcher')).toBe(61);
    // And the late roster, where the curve does its work: a closing-age piece
    // costs what a closing-age building costs, which is the reading the user
    // marked ("this is ok, lets playtest first").
    expect(unitProductionCost(state, 0, 'phalanx')).toBe(55);
    expect(unitProductionCost(state, 0, 'swordsman')).toBe(55);
    expect(unitProductionCost(state, 0, 'bowman')).toBe(73);
    expect(unitProductionCost(state, 0, 'catapult')).toBe(208);
    expect(unitProductionCost(state, 0, 'pikeman')).toBe(217);
    expect(unitProductionCost(state, 0, 'knight')).toBe(534);
    expect(unitProductionCost(state, 0, 'trebuchet')).toBe(469);
    // A hull that shipped ahead of its node carries its own column and is
    // priced by it, rather than falling to the first one.
    expect(unitProductionCost(state, 0, 'frigate')).toBe(1056);
  });

  it('is the fold of its own labelled lines, escalation included', () => {
    const state = flatState();
    for (const id of UNIT_TYPE_IDS) {
      expect(foldUnitCost(explainUnitCost(state, 0, id)), id).toBe(
        unitProductionCost(state, 0, id),
      );
    }
    // The settler's whole ladder, line by line. **One line at the first
    // column** (batch P1): the curve multiplies by one there, so there is
    // nothing to print about it and the card says so by saying nothing.
    const settler = explainUnitCost(state, 0, 'settler');
    expect(settler.map((line) => line.source)).toEqual(['Settler']);
    expect(settler[0]!.amount).toBe(RULES.production.unitSizeHammers.settler);
    state.players[0]!.unitsBuilt.settler = 3;
    const escalated = explainUnitCost(state, 0, 'settler');
    expect(escalated.map((line) => line.source)).toEqual(['Settler', '3 already built']);
    // The ladder climbs on the sized figure, which is the order the lines are
    // printed in and therefore the order the arithmetic runs in.
    expect(foldUnitCost(escalated)).toBe(
      RULES.production.unitSizeHammers.settler + 3 * unitDef('settler').escalation!,
    );
    // And a later piece says which column made it dear — the label states the
    // column and the multiplier is the line's own value, never the designer's
    // arithmetic.
    expect(explainUnitCost(state, 0, 'knight').map((line) => line.source)).toEqual([
      'Heavy unit',
      'Column 11 ×14.88',
      'Soldier +80%',
    ]);
    expect(explainUnitCost(state, 0, 'knight')[0]!.amount).toBe(
      RULES.production.unitSizeHammers.heavy,
    );
  });

  it('leaves a non-escalating type immovable by the settler ladder', () => {
    const state = flatState();
    for (const id of UNIT_TYPE_IDS) {
      if (unitDef(id).escalation !== undefined) continue;
      const priced = unitProductionCost(state, 0, id);
      state.players[0]!.unitsBuilt.settler = 9;
      expect(unitProductionCost(state, 0, id), id).toBe(priced);
      state.players[0]!.unitsBuilt.settler = 0;
    }
  });
});

// --- 2b. what a building costs ----------------------------------------------

/**
 * **One rule for every hammer price** (the user, 2026-09-06, `docs/flags.md`
 * rulings "late — early production", item y: "my cities had way more production
 * than things cost by age 3 … Age 3 buildings and units should probably be ~2×
 * as expensive").
 *
 * The band above priced the roster and nothing else, which is the asymmetry the
 * ruling named: a late empire paid twice over for its army and the printed base
 * for every building and every wonder it could raise, so hammers stopped meaning
 * anything by Æra III.
 *
 * **One standard for both since batch P1** (`docs/production-costs.md`):
 * `explainBuildingCost` and `explainUnitCost` are now the *same* two lines with
 * different tables behind them — the row's size, then what the tree's column
 * does to it — and the third line is the empire's own, for a `oncePerEmpire`
 * row alone.
 */
describe('a building is priced by its size and its column', () => {
  it('is the fold of its own labelled lines, for every row in the table', () => {
    for (const id of BUILDING_IDS) {
      expect(foldUnitCost(explainBuildingCost(id)), id).toBe(buildingProductionCost(id));
    }
  });

  it('raises the size base by the column of the technology that unlocks it', () => {
    const rate = RULES.production.columnRate;
    for (const id of BUILDING_IDS) {
      const def = buildingDef(id);
      // A `oncePerEmpire` row carries a third line about the realm and is read
      // by its own case below; everything else is the two lines.
      if (def.oncePerEmpire === true) continue;
      const gate = BUILDING_UNLOCK_TECH.get(id) ?? def.worldUnlockTech ?? def.cardTech;
      // A row no technology unlocks carries its own column — a charter's
      // building takes the first column of the age its pool opens in, rather
      // than being priced as Æra I whatever opens it.
      const column = gate === undefined ? def.column : Math.max(1, techColumn(gate));
      expect(column, id).toBeDefined();
      expect(buildingProductionCost(id), id).toBe(
        Math.floor(RULES.production.sizeHammers[def.size] * rate ** (column! - 1)),
      );
    }
  });

  it('carries the bases and the rate the ruling names, and the doc that mirrors them', () => {
    // The sizes are a **table the user tunes**, and the rate is one number
    // beside them ("lets make it 1.31. I'll let you know if we need to tweak
    // it") — so the spec of record is five figures rather than a rule, and a
    // table that mirrors data carries a sync test. Three witnesses in one: the
    // data rows, the docblocks on `ProductionRules` that print the same tables
    // for whoever tunes them, and the ruling's own worked examples.
    expect(RULES.production.sizeHammers).toMatchObject({
      small: 30,
      medium: 40,
      large: 60,
      wonder: 130,
    });
    expect(RULES.production.unitSizeHammers).toMatchObject({
      light: 10,
      line: 14,
      heavy: 20,
      engine: 23,
      settler: 36,
    });
    expect(RULES.production.columnRate).toBe(1.31);
    expect(RULES_SOURCE).toContain('| 30 | 40 | 60 | 130 |');
    expect(RULES_SOURCE).toContain('| 10 | 14 | 20 | 23 | 36 |');
    // Four rows read off the standard, one per size, across the tree.
    expect(buildingProductionCost('granary')).toBe(30);
    expect(buildingProductionCost('market')).toBe(89);
    // The Cathedral moved to Castellany, column 9, on 2026-12-21.
    expect(buildingProductionCost('cathedral')).toBe(520);
    expect(buildingProductionCost('university')).toBe(520);
  });

  it('names the column on its own line, wonders included', () => {
    // **A first-column row is one line**: the curve multiplies by one there, so
    // there is nothing to say about it and the card says nothing.
    expect(explainBuildingCost('granary').map((line) => line.source)).toEqual([
      'Small building',
    ]);
    expect(buildingProductionCost('granary')).toBe(RULES.production.sizeHammers.small);
    // A later row says which column made it dear.
    expect(explainBuildingCost('cathedral').map((line) => line.source)).toEqual([
      'Large building',
      'Column 9 ×8.67',
    ]);
    // A wonder is a building row and takes the same rule: `wonder` is a size
    // here and a production category there, never a pricing exception.
    const wonder = BUILDING_IDS.find((id) => isWonder(id) && BUILDING_UNLOCK_TECH.has(id))!;
    expect(explainBuildingCost(wonder)[0]!.source).toBe('Wonder');
    expect(explainBuildingCost(wonder)[0]!.amount).toBe(RULES.production.sizeHammers.wonder);
    // **The Magnum Opus is a wonder-sized unique**, priced at the column of the
    // technology that opens it for the whole world and then against the realm
    // that will raise it.
    const opus = BUILDING_IDS.find((id) => buildingDef(id).endsTheGame === true)!;
    expect(buildingDef(opus).size).toBe('wonder');
    expect(explainBuildingCost(opus).map((line) => line.source)).toEqual([
      'Wonder',
      'Column 12 ×19.50',
    ]);
    expect(buildingProductionCost(opus)).toBe(2534);
  });

  it('is what the basket is charged and what the queue is quoted', () => {
    // The one evaluator, asked the three ways the game asks it: the queue's
    // quote, the plan the phase settles off, and the basket after it lands.
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    const cost = buildingProductionCost('monument');
    city.queue = [{ kind: 'building', id: 'monument' }];
    expect(queueItemCost(state, 0, city.queue[0]!)).toBe(cost);
    city.hammerBasket = cost - 1;
    expect(planProduction(state, city, city.hammerBasket)).toBeNull();
    city.hammerBasket = cost + 5;
    expect(planProduction(state, city, city.hammerBasket)).toMatchObject({ id: 'monument', cost });
    advanceProduction(state);
    expect(city.buildings).toEqual(['monument']);
    expect(city.hammerBasket).toBe(5);
  });

  it('leaves a project off the size standard: its cost is the age table', () => {
    // A city project costs a figure by its owner's age
    // (`production.projects.hammersByAge`, 2026-12-20), and the Great Work
    // project keeps its printed cost. See `queueItemCost`.
    const state = flatState();
    plant(state, 0, 8, 5);
    for (const id of PROJECT_IDS) {
      const expected = projectDef(id).greatWork ? projectDef(id).cost : projectCost(state, 0, id);
      expect(queueItemCost(state, 0, { kind: 'project', id }), id).toBe(expected);
    }
  });
});

// --- 2c. what a unique costs an empire of its size --------------------------

/**
 * **The once-per-empire rows scale in cost with the realm** (the user,
 * 2026-09-07, `docs/flags.md` item dd: "the once-per-empire buildings scale in
 * COST with the number of cities, not in effect"). One more line in the fold,
 * `√(cities ÷ uniqueCostBreakeven)`, after the column's line and floored with
 * it.
 *
 * The shape of the pin is the ruling's own reading: a unique at one, four and
 * nine cities costs a half, the whole and one and a half of its columned price,
 * and no ordinary row ever carries the line at all.
 */
describe('a unique is priced against the empire it will serve', () => {
  const UNIQUE = BUILDING_IDS.find((id) => buildingDef(id).oncePerEmpire === true)!;

  /** A seat holding exactly `count` cities, far enough apart to found. */
  function empireOf(count: number): GameState {
    const state = flatState(24, 20);
    for (let i = 0; i < count; i++) plant(state, 0, 2 + (i % 5) * 4, 2 + Math.floor(i / 5) * 5);
    expect(state.cities.filter((city) => city.ownerId === 0)).toHaveLength(count);
    return state;
  }

  it('halves it for one city, prints the sized figure at the breakeven, and climbs', () => {
    const breakeven = RULES.production.uniqueCostBreakeven;
    expect(breakeven).toBe(4);
    // The context-less asking IS the breakeven reading, which is what the
    // Compendium prints — so it is also the figure the ratios below are of.
    const sized = buildingProductionCost(UNIQUE);
    expect(sized).toBe(buildingProductionCost(UNIQUE, empireOf(breakeven), 0));
    expect(buildingProductionCost(UNIQUE, empireOf(1), 0)).toBe(Math.floor(sized * 0.5));
    expect(buildingProductionCost(UNIQUE, empireOf(9), 0)).toBe(Math.floor(sized * 1.5));
    // Every unique is a `large` row, which is the size the standard gives them
    // (batch P1) — the empire's line rides on top of that and nothing else.
    expect(buildingDef(UNIQUE).size).toBe('large');
  });

  it('names the empire on its own line, and folds to the price', () => {
    const state = empireOf(9);
    const lines = explainBuildingCost(UNIQUE, state, 0);
    expect(lines.map((line) => line.source)).toEqual([
      'Large building',
      expect.stringContaining('Column '),
      'Empire of 9 cities ×1.50',
    ]);
    expect(foldUnitCost(lines)).toBe(buildingProductionCost(UNIQUE, state, 0));
  });

  it('never touches a row that is not one of a kind', () => {
    const state = empireOf(9);
    for (const id of BUILDING_IDS) {
      if (buildingDef(id).oncePerEmpire === true) continue;
      expect(buildingProductionCost(id, state, 0), id).toBe(buildingProductionCost(id));
      for (const line of explainBuildingCost(id, state, 0)) {
        expect(line.source, id).not.toContain('Empire of');
      }
    }
  });

  it('is the price the queue quotes and the basket is charged', () => {
    // The seam that matters: `queueItemCost` carries the owner through, so a
    // one-city seat is quoted the half price and charged it.
    const state = empireOf(1);
    const city = state.cities[0]!;
    city.queue = [{ kind: 'building', id: UNIQUE }];
    const cost = buildingProductionCost(UNIQUE, state, 0);
    expect(queueItemCost(state, 0, city.queue[0]!)).toBe(cost);
    expect(cost).toBeLessThan(buildingProductionCost(UNIQUE));
  });
});

// --- 3. the two Age I building sinks ---------------------------------------

describe('a building pays a meter through its labelled line', () => {
  it('folds into the happiness ledger as its own line', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    const before = happinessOf(state, 0);

    city.buildings.push('cathedral');
    const supplied = buildingDef('cathedral').happiness!;
    expect(supplied).toBe(3);
    expect(happinessOf(state, 0)).toBe(before + supplied);

    // The line, and the fold identity the meter is built on: the total is the
    // sum of the list and there is no second arithmetic beside it.
    const list = explainHappiness(state, 0);
    const line = list.find((entry) => entry.source === `${city.name} · Cathedral`);
    // The line carries its building as a handle (schema 270), so a reading
    // that asks which source paid it never reads the label.
    expect(line).toEqual({ source: `${city.name} · Cathedral`, part: 'gain', value: 3, building: 'cathedral' });
    expect(buildingHappiness(state, 0)).toEqual([
      { source: `${city.name} · Cathedral`, amount: 3, building: 'cathedral' },
    ]);
  });

  it('pays the empire that holds the town, and stops when it does not', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    city.buildings.push('cathedral');
    expect(buildingHappiness(state, 0)).toHaveLength(1);
    expect(buildingHappiness(state, 1)).toEqual([]);
    city.ownerId = 1;
    expect(buildingHappiness(state, 0)).toEqual([]);
    expect(buildingHappiness(state, 1)).toHaveLength(1);
  });
});

describe('the palisade is a wall the town built', () => {
  it('joins the forecast beside the walls a card would raise', () => {
    const state = flatState();
    knowEverything(state, 0);
    const city = plant(state, 0, 5, 5);
    const attacker = createUnit(state, 1, 'warrior', 5, 6);

    const bare = previewCombat(state, attacker.id, { col: 5, row: 5 });
    if (!bare.ok) throw new Error(bare.error);
    city.buildings.push('palisade');
    const walled = previewCombat(state, attacker.id, { col: 5, row: 5 });
    if (!walled.ok) throw new Error(walled.error);

    const added = buildingDef('palisade').cityStat!.amount;
    // Five since 2026-09-10 (the user, mid-playtest: walls halved back).
    expect(added).toBe(5);
    expect(walled.defenderStrength).toBe(bare.defenderStrength + added);
    // A list, never a number: "+5" beside the walls with no reason is exactly
    // what a breakdown exists to prevent.
    expect(walled.defenderLines).toContainEqual({ source: 'Palisade', amount: added });
    expect(buildingCityStat(city, 'defense')).toEqual([{ source: 'Palisade', amount: added }]);
    expect(foldBuildingCityStat(buildingCityStat(city, 'defense'))).toBe(added);
    // And it says nothing about sight, which is the other half of the shape.
    expect(buildingCityStat(city, 'sight')).toEqual([]);
  });

  it('unlocks the Palisade with Stonecraft and the Monument with Calendar', () => {
    // The Monument moved from Pottery to Calendar on 2026-12-21.
    expect(techGifts('calendar')).toContainEqual(expect.objectContaining({ kind: 'building', id: 'monument' }));
    const gifts = techGifts('stonecraft').filter((gift) => gift.kind === 'building');
    expect(gifts.map((gift) => gift.id)).toEqual([
      'palisade',
      'stonehenge',
      'pyramids',
    ]);
    const games = techGifts('bronzeWorking').filter((gift) => gift.kind === 'building');
    // The Cathedral left this list on 2026-09-07: batch D retired the row,
    // and `techGifts` reads the live lists now — a retired row is not a gift
    // (the row itself stays, and its cost is still pinned below).
    expect(games.map((gift) => gift.id)).toEqual(['barracks', 'schoolOfMieza', 'wallsOfUruk']);
  });

  it('costs what an Age I sink should: a real decision against a settler', () => {
    // Re-pinned batch P1: the row carries a size and the tree carries the rest,
    // so what an Æra I sink costs is a `medium` building one column in.
    expect(buildingDef('palisade').size).toBe('medium');
    // Dearer than the opening settler, which is the point of a sink: it is the
    // thing a town does when expansion is no longer the obvious answer.
    expect(buildingProductionCost('palisade')).toBeGreaterThan(
      unitRosterCost('settler'),
    );
  });
});

// --- 4. the measurements ----------------------------------------------------

describe('what the pass did to the opening', () => {
  it('leaves what ground is worth untouched: this was a price pass', () => {
    // The other half of "the opening did not move": nothing here touched what
    // ground is worth, so a city centre pays exactly what it paid.
    const state = flatState();
    const city = plant(state, 0, 5, 5);
    expect(foldCentre(state, city).production).toBe(RULES.cities.baseCityYields.production);
  });
});

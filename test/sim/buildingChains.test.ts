/**
 * **The buildings cut, with chains** — `docs/history/fewer-things.md` §2, `docs/history/tech-gifts.md`
 * §7 and `docs/balance-turn.md` §4, landed as batch D of the fewer-things pass
 * (2026-09-06, schema 73).
 *
 * The pass' thesis is that the ordinary building list was thirty-eight rows of
 * which most were a flat with a different name, so what is on trial here is not
 * a number: it is that the three markers the cut is built out of are *markers*.
 * Nothing in `src/sim/` compares a building id against a name in any of these
 * claims, and every one of them is written so that a thirteenth cut row, an
 * eleventh chain or a sixth unique would need no line here.
 *
 * The chains were removed on 2026-12-21, so the first block now checks that
 * no building needs another building. Then the founding artefact and the
 * empire buildings.
 */
import { describe, expect, it } from 'vitest';

import { BUILDING_IDS, type BuildingId, buildingDef } from '../../src/sim/buildingData';

import {
  buildingProductionCost,
  foundCityAt,
  realiseItem,
  refreshCityDerived,
} from '../../src/sim/cities';
import {
  foldCity,
} from '../../src/sim/yields/town';
import { applyCommand } from '../../src/sim/commands';
import { snapshotState } from '../../src/sim/game';
import { getTileAt } from '../../src/sim/map';
import { explainRouteYieldBetween } from '../../src/sim/routeYields';
import { RULES } from '../../src/sim/rulesData';
import { explainCityRenown } from '../../src/sim/renown';
import { cardCityRenownShares } from '../../src/sim/statecraft';
import { type City, type GameState, playerById, bumpRevision } from '../../src/sim/state';
import { BUILDING_UNLOCK_TECH, TECH_IDS, techDef } from '../../src/sim/techData';
import { buildError } from '../../src/sim/tech';
import { explainUnitUpkeep, explainUnitUpkeepRebate, unitUpkeepOf } from '../../src/sim/upkeep';
import { createGame } from './newGameHelpers';

function game(seed = 11) {
  return createGame({
    seed,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Bors', color: '#3a7fe8' },
    ],
  });
}

/** A city for a player, on the tile their first unit is standing on. */
function found(state: GameState, playerId: number): City {
  const unit = state.units.find((u) => u.ownerId === playerId)!;
  return foundCityAt(state, playerId, getTileAt(state.map, unit.col, unit.row)!);
}

/** Every technology this empire needs to reach one row, and the row's own. */
function learnUpTo(state: GameState, playerId: number, id: BuildingId): void {
  const player = playerById(state, playerId)!;
  const gate = BUILDING_UNLOCK_TECH.get(id);
  if (gate === undefined) return;
  const wanted = new Set<string>();
  const walk = (tech: string): void => {
    if (wanted.has(tech)) return;
    wanted.add(tech);
    for (const prereq of techDef(tech as never).prereqs) walk(prereq);
  };
  walk(gate);
  for (const tech of TECH_IDS) {
    if (wanted.has(tech) && !player.techsResearched.includes(tech)) {
      player.techsResearched.push(tech);
      bumpRevision(state);
    }
  }
}

const UNIQUES = BUILDING_IDS.filter(
  (id) => buildingDef(id).oncePerEmpire === true && buildingDef(id).endsTheGame !== true,
);

// --- no chains ---------------------------------------------------------------

/**
 * **No building needs another building** (the user, 2026-12-21: *"lets just
 * make every building have no build requirements"*,
 * `docs/plans/town-buildings-2026-12-21.md` section 2). The chains of the
 * fewer-things pass are gone. A condition on the town itself (`requiresSite`,
 * and the Cathedral's religion) is not a chain and stays.
 */
describe('no building needs another building', () => {
  it('has no row that names a parent', () => {
    for (const id of BUILDING_IDS) {
      expect(Object.keys(buildingDef(id)), id).not.toContain('requiresBuilding');
    }
  });

  it('opens each former chain in a town that holds none of the old parents', () => {
    const g = game();
    const city = found(g.state, 0);
    // The rows that used to want a parent: the University its Library, the
    // Castle its Stone Walls, the Festival Court its Monument, the Bank its
    // Market and the Armoury its Barracks.
    for (const id of ['university', 'castle', 'festivalCourt', 'bank', 'armoury'] as const) {
      learnUpTo(g.state, 0, id);
    }
    for (const id of ['university', 'castle', 'festivalCourt', 'bank', 'armoury'] as const) {
      expect(buildError(g.state, 0, 'building', id, city), id).toBeNull();
    }
    expect(city.buildings).not.toContain('library');
    expect(city.buildings).not.toContain('monument');

    // And the queue takes one, so the reducer agrees with the gate.
    const accepted = applyCommand(g.state, {
      type: 'setCityProduction',
      playerId: 0,
      cityId: city.id,
      queue: [{ kind: 'building', id: 'university' }],
    } as never);
    expect(accepted.ok).toBe(true);
  });
});

// --- the founding artefact ---------------------------------------------------

describe('the Town Charter is granted and never built', () => {
  it('is refused by the queue and by the bank in one sentence', () => {
    const g = game();
    const city = found(g.state, 0);
    learnUpTo(g.state, 0, 'townCharter');
    expect(buildingDef('townCharter').grantedOnly).toBe(true);
    expect(buildError(g.state, 0, 'building', 'townCharter', city)).toBe(
      `${buildingDef('townCharter').name} is not built or bought — it is granted`,
    );
    const before = snapshotState(g.state);
    const refused = applyCommand(g.state, {
      type: 'purchaseItem',
      playerId: 0,
      cityId: city.id,
      item: { kind: 'building', id: 'townCharter' },
      currency: 'gold',
    } as never);
    expect(refused.ok).toBe(false);
    expect(snapshotState(g.state)).toEqual(before);
  });

  it('is the founding rider Daughter Cities already carried', () => {
    // The row was never honestly buildable — the node's own `foundingRider` is
    // where a charter comes from, and the marker only stops the queue selling
    // what the law gives. `cardFoundingRider` pushes straight onto the town's
    // list, which is the second path that ignores every gate.
    const tech = techDef('colonialCharters');
    expect(
      tech.effects?.some(
        (effect) => effect.kind === 'foundingRider' && effect.building === 'townCharter',
      ),
    ).toBe(true);
  });
});

// --- empire buildings --------------------------------------------------------

describe('empire buildings on the ordinary research tree', () => {
  // The Alembic joined in the age IV build of 2026-11-27: it took Chart the
  // Stars' place at Chronology and grants no bead.
  const expected = ['caravanserai', 'forum', 'hallOfDeeds', 'heroicEpic', 'highTemple', 'imperialThrone', 'theAlembic'] as const;

  it('prices each of the seven buildings as large, at about half the base price of a wonder', () => {
    const priced = UNIQUES.filter((id) => BUILDING_UNLOCK_TECH.has(id));
    // Charter buildings require a specific deck. National wonders grant a bead.
    const set = priced.filter(
      (id) =>
        techDef(BUILDING_UNLOCK_TECH.get(id)!).age <= 3 &&
        techDef(BUILDING_UNLOCK_TECH.get(id)!).charter !== true &&
        (buildingDef(id).onComplete ?? []).every((grant) => grant.grant !== 'bead'),
    );
    expect([...set].sort()).toEqual(expected);
    expect(BUILDING_UNLOCK_TECH.get('hallOfDeeds')).toBe('agriculture');
    expect(buildingProductionCost('hallOfDeeds')).toBe(RULES.production.sizeHammers.large);
    // **"About half" is now a statement about the two sizes** (batch P1,
    // `docs/production-costs.md`): a unique is a `large` building and a wonder
    // is a `wonder`, so the proportion the ruling names lives in one place —
    // the two bases in `data/rules.json` — and holds at every column of the
    // tree rather than only where an age's wonders happen to sit. Read as a
    // band, as it always was, because the ruling is a proportion.
    const half =
      RULES.production.sizeHammers.large / RULES.production.sizeHammers.wonder;
    expect(half).toBeGreaterThan(0.4);
    expect(half).toBeLessThan(0.6);
    for (const id of set) {
      expect(buildingDef(id).size, id).toBe('large');
      // And the price the fold prints is a real one, at the column the row's own
      // node stands in.
      expect(buildingProductionCost(id), id).toBeGreaterThan(0);
    }
  });

  it('is refused a second time in the realm, and byte-identically', () => {
    const g = game();
    const first = found(g.state, 0);
    expect(buildingProductionCost('hallOfDeeds', g.state, 0)).toBe(30);
    const spot = g.state.map.tiles.find(
      (tile) => tile.terrain === 'grassland' && Math.abs(tile.col - first.col) > 5,
    )!;
    const second = foundCityAt(g.state, 0, spot);
    // The Alembic wants a Library in its town (`requiresSite`).
    second.buildings.push('library');
    bumpRevision(g.state);
    for (const id of expected) {
      learnUpTo(g.state, 0, id);
      expect(buildError(g.state, 0, 'building', id, second), id).toBeNull();
      first.buildings.push(id);
      bumpRevision(g.state);
      expect(buildError(g.state, 0, 'building', id, second), id).toBe(
        `${buildingDef(id).name} already stands in ${first.name}`,
      );
      first.buildings.pop();
    }
  });

  it('pays the Heroic Epic’s share on the town it stands in, and no other', () => {
    const g = game();
    const city = found(g.state, 0);
    const other = foundCityAt(
      g.state,
      0,
      g.state.map.tiles.find(
        (tile) => tile.terrain === 'grassland' && Math.abs(tile.col - city.col) > 5,
      )!,
    );
    for (const town of [city, other]) town.buildings.push('library', 'festivalCourt');
    bumpRevision(g.state);
    const townRenown = (town: City): number =>
      explainCityRenown(town, cardCityRenownShares(g.state, town)).reduce(
        (sum, line) => sum + line.amount,
        0,
      );
    const plain = townRenown(city);
    expect(plain).toBeGreaterThan(0);

    city.buildings.push('heroicEpic');
    bumpRevision(g.state);
    const raised = townRenown(city);
    // The Epic's own trickle joins the town's buildings, and the share is taken
    // over the lot — rule 5: the total is the fold of the list the panel prints.
    expect(raised).toBeGreaterThan(plain);
    expect(townRenown(other)).toBe(plain);
  });

  it('pays the Forum’s two shares in its own town only', () => {
    const g = game();
    const city = found(g.state, 0);
    city.buildings.push('library', 'monument');
    bumpRevision(g.state);
    city.population = 8;
    refreshCityDerived(g.state, city);
    const before = foldCity(g.state, city);
    city.buildings.push('forum');
    bumpRevision(g.state);
    const after = foldCity(g.state, city);
    // Exact since batch X: a tenth on top is a tenth, not a tenth rounded off.
    expect(after.science).toBe((before.science * 110) / 100);
    expect(after.culture).toBe((before.culture * 110) / 100);
  });

  /**
   * **The Throne's placement half** (`docs/history/tech-gifts.md` §7): a piece raised in
   * the town that holds it is a gold a turn cheaper to keep, for the rest of its
   * life.
   *
   * It is stamped, not derived — which is the whole design, and the reason the
   * claim below marches the unit nowhere and razes nothing: the fact the promise
   * is about ("where was this raised") leaves the board the moment the piece
   * does, so nothing could recover it later.
   */
  it('stamps the Throne’s rebate on a piece and prints it as a give-back line', () => {
    const g = game();
    const city = found(g.state, 0);
    const tile = getTileAt(g.state.map, city.col, city.row)!;
    const rebate = buildingDef('imperialThrone').unitUpkeepRebate!;
    expect(rebate).toBeGreaterThan(0);

    // A piece raised before the Throne stands is on full pay and says nothing.
    const plain = realiseItem(g.state, city, { kind: 'unit', id: 'warrior', tile });
    const bare = g.state.units.find((u) => u.id === plain.unitId)!;
    expect(bare.upkeepRebate).toBeUndefined();
    expect(explainUnitUpkeepRebate(g.state, 0)).toEqual([]);

    city.buildings.push('imperialThrone');
    bumpRevision(g.state);
    const born = realiseItem(g.state, city, { kind: 'unit', id: 'warrior', tile });
    const throned = g.state.units.find((u) => u.id === born.unitId)!;
    expect(throned.upkeepRebate).toBe(rebate);

    // **The gross is still gross** — the payroll prints what the army costs and
    // then what the Throne forgives, so the creditors keep picking the dearest
    // piece by what it truly costs (`disbandCandidate`).
    expect(unitUpkeepOf(throned)).toBe(unitUpkeepOf(bare));
    const lines = explainUnitUpkeepRebate(g.state, 0);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.source).toBe(buildingDef('imperialThrone').name);
    expect(lines[0]!.gold).toBe(rebate);
    expect(explainUnitUpkeep(g.state, 0).some((line) => line.unitId === throned.id)).toBe(true);

    // And it is a fact about a moment: razing the Throne leaves the bargain on
    // the piece, exactly as a card's stamp survives the card leaving its chair.
    city.buildings.splice(city.buildings.indexOf('imperialThrone'), 1);
    bumpRevision(g.state);
    expect(throned.upkeepRebate).toBe(rebate);
    expect(explainUnitUpkeepRebate(g.state, 0)[0]!.gold).toBe(rebate);
  });

  it('puts the Caravanserai’s grain on the caravans that set out from it', () => {
    // `routeYield` with an `origin` scope — the hub, not a nationwide subsidy.
    // Asserted through the fold the destination's sheet prints, so the line is
    // in the list the total is made of (rule 5).
    const g = game();
    const from = found(g.state, 0);
    const to = foundCityAt(
      g.state,
      0,
      g.state.map.tiles.find(
        (tile) => tile.terrain === 'grassland' && Math.abs(tile.col - from.col) > 5,
      )!,
    );
    const fold = (a: City, b: City): { food: number; production: number } => {
      const lines = explainRouteYieldBetween(g.state, a, b);
      return {
        food: lines.reduce((sum, line) => sum + line.food, 0),
        production: lines.reduce((sum, line) => sum + line.production, 0),
      };
    };
    const before = fold(from, to);
    from.buildings.push('caravanserai');
    bumpRevision(g.state);
    const after = fold(from, to);
    expect(after.food).toBe(before.food + 1);
    expect(after.production).toBe(before.production + 1);
    // And a caravan that sets out from the *other* town carries nothing extra:
    // the scope is asked of the town the caravan left.
    expect(fold(to, from)).toEqual(before);
  });

  it('presses the High Temple’s faith as far and as hard as a holy site', () => {
    // Read off `rules.religion` rather than off the row's own two numbers, so
    // "as a holy site" stays true through a retune of the tide.
    const effects = buildingDef('highTemple').effects ?? [];
    const pressures = effects.filter((effect) => effect.kind === 'pressure');
    expect(pressures.length).toBeGreaterThan(0);
    expect(pressures[0]).toMatchObject({
      amount: RULES.religion.siteStrength,
      range: RULES.religion.siteRange,
    });
    // The row that presses per citizen reaches as far as the flat row.
    for (const pressure of pressures) {
      expect(pressure).toMatchObject({ range: RULES.religion.siteRange });
    }
  });

  it('gives a free piece no rebate, because it costs nothing to keep', () => {
    const g = game();
    const city = found(g.state, 0);
    const tile = getTileAt(g.state.map, city.col, city.row)!;
    city.buildings.push('imperialThrone');
    bumpRevision(g.state);
    const gift = realiseItem(g.state, city, { kind: 'unit', id: 'warrior', tile }, { free: true });
    const piece = g.state.units.find((u) => u.id === gift.unitId)!;
    expect(piece.freeUpkeep).toBe(true);
    expect(piece.upkeepRebate).toBeUndefined();
    expect(explainUnitUpkeepRebate(g.state, 0)).toEqual([]);
  });
});

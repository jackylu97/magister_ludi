import { useFixtures } from './tradeFixtures';
useFixtures();
import { describe, expect, it } from 'vitest';

import { writeEstablishedPost } from '../../src/sim/posts';
import { connectedCities, connectingCities, postGold, postTermTurns } from '../../src/sim/routes';
import {
  foundCityAt,
  growthThreshold,
  unitProductionCost,
} from '../../src/sim/cities';
import {
  explainCity,
  foldCity,
} from '../../src/sim/yields/town';
import {
  collectYields,
} from '../../src/sim/yields/empire';
import { type Command, applyCommand } from '../../src/sim/commands';
import { applyCombat } from '../../src/sim/combat';
import { arriveOnTile } from '../../src/sim/arrival';
import {
  type Game,
  dispatch,
  saveGame,
  snapshotState,
} from '../../src/sim/game';
import { type Tile, getTileAt, tileNeighbors } from '../../src/sim/map';
import { fullMovement } from '../../src/sim/units';
import { advanceAlongPath } from '../../src/sim/movement';
import {
  findPath,
  findPathToFirst,
  moveProfile,
  pathTurns,
  reachableTiles,
  roadStepCost,
  snapMovement,
  stepCost,
  zocField,
} from '../../src/sim/pathfind';
import {
  explainPurchaseCost,
  explainRoutePrice,
  purchaseError,
  routePrice,
} from '../../src/sim/purchase';
import { RULES } from '../../src/sim/rulesData';
import { TECH_IDS, type TechId, techDef } from '../../src/sim/techData';
import {
  type City,
  type GameConfig,
  type GameState,
  type Unit,
  SCHEMA_VERSION,
  claimWonder,
  createUnit,
  playerById,
  removeUnit,
  unitById,
  bumpRevision,
} from '../../src/sim/state';
import {
  type RouteMode,
  ROUTE_MODES,
  bestRouteMode,
  cityRouteYields,
  explainRouteSenderYield,
  explainRouteSenderYieldBetween,
  explainRouteGates,
  explainRouteSlots,
  explainRouteYield,
  explainRouteYieldBetween,
  explainEmpireGold,
  foldRouteYield,
  hasSendablePair,
  idleTraders,
  roadsBuiltBy,
  cancelRouteError,
  routeArrived,
  routeIsInternational,
  routeReached,
  routeIsLive,
  routeLegPath,
  routeModeFor,
  routeModesAvailable,
  routeProfile,
  routeRange,
  routeSlots,
  routeStartable,
  caravanProbeFor,
  standsIn,
  startRouteError,
  usedRouteSlots,
} from '../../src/sim/trade';
import { hasMetSeat } from '../../src/sim/diplomacy';
import { openWar } from '../../src/sim/wars';
import { resetVisibility } from '../../src/sim/visibility';
import { isWaterTerrain } from '../../src/sim/terrainData';
import { layRoad } from '../../src/sim/roads';
import { pillageAt } from '../../src/sim/improvements';
import { buildError, isUnlocked } from '../../src/sim/tech';
import { runEndOfTurn } from '../../src/sim/turn';
import { isCivilian, trades, unitDef } from '../../src/sim/unitData';
import { at, bareState } from './improvementHelpers';
import { createGame } from './newGameHelpers';
import { evenMeter } from './meterHelpers';

/**
 * Trade: the caravan, the road, the route's yields and the city connection
 * (`docs/trade.md`, the user's rulings of 2026-08-27).
 *
 * Five separable claims are defended here and they are kept apart because they
 * fail for different reasons:
 *
 *   1. **The start is a gate.** Every refusal leaves the state byte-identical,
 *      and the gate the reducer accepts is exactly the one a row would be greyed
 *      from — `startRouteError` for a chosen caravan, `routeStartable` for the
 *      pair of towns on its own, and the two are one implementation.
 *   2. **The shuttle is a phase.** A caravan walks, turns around, lays road, and
 *      drops a route whose pair stopped describing the board — all of it out of
 *      `state`. A route has no term (batch TR2), so nothing is out of a clock.
 *   3. **A road is a price, and four readers agree on it.** `stepCost` is the
 *      one evaluator, so `findPath`, `reachableTiles`, `advanceAlongPath` and
 *      `pathTurns` cannot disagree about a highway any more than they can about
 *      a forest.
 *   4. **Everything a route pays is a fold** (rule 5), derived every turn from
 *      the two cities as they stand — nothing is snapshotted at send time.
 *   5. **A laden caravan is plundered, never captured**, which is the one
 *      exception to `captureUnit` and lives on the *occasion* rather than in it.
 */

// --- fixtures ---------------------------------------------------------------

const TRADE = RULES.trade;

/**
 * A blank world with two cities of player 0 seven hexes apart on row 4, a market
 * in the capital (one route slot) and a trader standing in it.
 *
 * `bareState` gives every seat every technology, so Currency is held and the
 * roster question is never what a test here is about.
 */
function tradeWorld(width = 16): {
  state: GameState;
  home: City;
  partner: City;
  trader: Unit;
} {
  const state = bareState(width, 9);
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const partner = foundCityAt(state, 0, at(state, 10, 4));
  home.buildings.push('market');
  bumpRevision(state);
  const trader = createUnit(state, 0, 'trader', 3, 4);
  return { state, home, partner, trader };
}

function send(
  playerId: number,
  unitId: number,
  fromCityId: number,
  toCityId: number,
  mode?: RouteMode,
): Command {
  // Spread, so a send that names no mode is byte-identical to the command shape
  // this verb had before the 2026-09-03 ruling — which is the shape the absent
  // field's default exists for.
  return {
    type: 'startRoute',
    playerId,
    unitId,
    fromCityId,
    toCityId,
    ...(mode === undefined ? {} : { mode }),
  };
}

/**
 * A sea between two towns: open coast everywhere, two dry city hexes, and —
 * when `corridor` — a strip of grassland joining them along row 4.
 *
 * The two worlds the 2026-09-03 ruling is about, in one fixture. With the
 * corridor **both** ways exist and the choice is real; without it the towns are
 * islands and only the sea will do. The trader starts in the origin's gates, as
 * every fixture here does — where it stands is not part of any gate.
 */
function seaWorld(corridor = true): {
  state: GameState;
  home: City;
  partner: City;
  trader: Unit;
} {
  const state = bareState(16, 9);
  for (const tile of state.map.tiles) tile.terrain = 'coast';
  at(state, 3, 4).terrain = 'grassland';
  at(state, 10, 4).terrain = 'grassland';
  if (corridor) {
    for (let col = 4; col <= 9; col++) at(state, col, 4).terrain = 'grassland';
  }
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const partner = foundCityAt(state, 0, at(state, 10, 4));
  home.buildings.push('market');
  bumpRevision(state);
  const trader = createUnit(state, 0, 'trader', 3, 4);
  return { state, home, partner, trader };
}

/** Every hex wearing a road, in map order. */
function pavedTiles(state: GameState): Tile[] {
  return state.map.tiles.filter((tile) => tile.road !== undefined);
}

/** One whole resolution, exactly as `applyEndTurn` runs it. */
function resolve(state: GameState): void {
  runEndOfTurn(state);
  state.turn += 1;
}

/**
 * Runs resolutions until `done`, or fails after `limit` of them.
 *
 * A caravan's *pace* is not what these tests are about — it changes the moment
 * the road it is laying goes under it, which is the point of the feature — so
 * they wait for the thing that must happen rather than counting turns.
 */
function runUntil(state: GameState, done: () => boolean, limit = 12): void {
  for (let turn = 0; turn < limit && !done(); turn++) resolve(state);
  expect(done()).toBe(true);
}

/** Paves a run of hexes on one row, as a caravan's passage would have. */
function pave(state: GameState, row: number, from: number, to: number, ownerId = 0): Tile[] {
  const paved: Tile[] = [];
  for (let col = from; col <= to; col++) {
    const tile = at(state, col, row);
    tile.road = ownerId;
    paved.push(tile);
  }
  return paved;
}

// --- the roster -------------------------------------------------------------

describe('the trader', () => {
  it('is its own stacking category, a non-combatant, unlocked by Currency', () => {
    const def = unitDef('trader');
    // The user's ruling of 2026-08-28: the caravan has its own slot on a hex.
    // `isCivilian` is untouched by that — it is `!isCombatant`, so combat still
    // reads a trader exactly as it reads a worker. Two questions, two answers.
    expect(def.category).toBe('trader');
    expect(isCivilian(def)).toBe(true);
    expect(def.combatStrength).toBe(0);
    expect(def.movement).toBe(2);
    expect(def.sight).toBe(1);
    expect(trades(def)).toBe(true);
    // The marker is the *flag*, so nothing anywhere compares a type against the
    // string — the `settler`/`augur`/`greatPerson` discipline, one row over.
    expect(trades(unitDef('worker'))).toBe(false);
  });

  /**
   * **Neither built nor bought** (batch R1, the ruling of 2026-09-09). The row
   * carries `routeOnly` and the two doors a thing is acquired through say so in
   * one voice; the price the treasury *does* charge is a route's, and that is
   * `explainRoutePrice`'s test one file over.
   */
  it('is neither built nor bought — it is hired with a route', () => {
    const { state, home } = tradeWorld();
    // Currency is what unlocks it, and `bareState` holds every technology — so
    // the refusal below is the marker's and never the tree's.
    expect(unitDef('trader').routeOnly).toBe(true);
    expect(isUnlocked(state, 0, 'unit', 'trader')).toBe(true);
    expect(buildError(state, 0, 'unit', 'trader', home)).toContain('trade sheet');
    for (const bank of ['gold', 'faith'] as const) {
      expect(purchaseError(state, 0, home.id, { kind: 'unit', id: 'trader' }, bank)).not.toBeNull();
    }
    expect(purchaseError(state, 0, home.id, { kind: 'unit', id: 'trader' }, 'gold')).toContain(
      'trade sheet',
    );
    // The two sentences are the same rule said twice, which is what keeps a
    // greyed row and a refused command from drifting apart.
    expect(buildError(state, 0, 'unit', 'trader', home)).toContain('hired on the trade sheet');
  });

  it('is named by no rule in the simulation — except as a stacking category', () => {
    const modules = import.meta.glob(['../../src/sim/*.ts', '../../src/sim/*/*.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const offenders: string[] = [];
    for (const [path, text] of Object.entries(modules)) {
      // Unit data knows its IDs. The word tables name units in descriptions.
      if (path.endsWith('/unitData.ts')) continue;
      if (path.endsWith('/statecraft/describers.ts')) continue;
      // Prose is not a rule. A docblock that has to explain why the caravan got
      // its own slot has to be able to say the word, and stripping comments is
      // what keeps this test about *code* — otherwise the discipline it guards
      // would be enforced by making the reasons unwritable.
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      if (/['"]trader['"]/.test(code)) offenders.push(path);
    }
    // Exactly one module names it, and what it names is **not a unit type**: the
    // user's ruling of 2026-08-28 gave the caravan its own `UnitCategory`, and a
    // category is data the rules are entitled to read — `improvements.ts`,
    // `barbarians.ts` and `statecraft.ts` all compare against `'military'` the
    // same way. `stacksFreely` is the one reading of the uncapped half, so a
    // second module appearing in this list is a second stacking rule.
    expect(offenders).toEqual(['../../src/sim/units.ts']);
    expect(modules['../../src/sim/units.ts']!).toMatch(
      /export function stacksFreely\(category: UnitCategory\): boolean \{\s*return category === 'trader';/,
    );
  });
});

// --- sending ----------------------------------------------------------------

describe('startRoute', () => {
  it('opens a route, posts both cities and sets the caravan walking', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id))).toEqual({ ok: true });

    expect(trader.trade).toEqual({
      from: home.id,
      to: partner.id,
      // **Two absolute turns and nothing that ticks** (batch D2d): one says when
      // the road stops paying and one says when it opened, so a caravan carries
      // its whole term without any phase counting anything down.
      startedTurn: state.turn,
      outbound: true,
      // The leg the caravan walks (the ruling of 2026-12-16).
      hexes: expect.any(Array),
    });
    // Permanent history at both ends — the range every later caravan is sent on.
    expect(home.tradingPost).toBe(true);
    expect(partner.tradingPost).toBe(true);
    // An order, not a march: the path is set and the pipeline walks it.
    expect(trader.path?.[trader.path.length - 1]).toEqual({ col: 10, row: 4 });
    expect([trader.col, trader.row]).toEqual([3, 4]);
  });

  /**
   * The 2026-08-28 ruling, and the whole of it: *where* the caravan is standing
   * is not a question the gate asks. It appears in the origin's gates and sets
   * out from there.
   */
  it('teleports the caravan to the origin from anywhere on the map', () => {
    const { state, home, partner, trader } = tradeWorld();
    // As far from either town as the board allows, and under a standing order.
    trader.col = 14;
    trader.row = 8;
    trader.path = [{ col: 13, row: 8 }];

    expect(applyCommand(state, send(0, trader.id, home.id, partner.id))).toEqual({ ok: true });

    expect([trader.col, trader.row]).toEqual([home.col, home.row]);
    // The old order is gone and the new one aims at the partner.
    expect(trader.path?.[trader.path.length - 1]).toEqual({ col: partner.col, row: partner.row });
    expect(trader.trade?.from).toBe(home.id);
    expect(trader.trade?.to).toBe(partner.id);
    // The seam ran on an unladen caravan, so no road was worn under it: a
    // caravan's own origin hex is paved by *coming home*, never by setting out.
    expect(at(state, home.col, home.row).road).toBeUndefined();
  });

  it('wakes a sleeping caravan, like any other order', () => {
    const { state, home, partner, trader } = tradeWorld();
    trader.col = 6;
    trader.sleeping = true;
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect(trader.sleeping).toBeUndefined();
  });

  it('refuses every illegal start and leaves the state byte-identical', () => {
    const { state, home, partner, trader } = tradeWorld();
    const worker = createUnit(state, 0, 'worker', 3, 4);
    const theirs = foundCityAt(state, 1, at(state, 3, 8));

    const refusals: { why: string; command: Command; match: RegExp }[] = [
      {
        why: 'not a trader',
        command: send(0, worker.id, home.id, partner.id),
        match: /carries no trade route/,
      },
      {
        why: 'somebody else’s piece',
        command: send(1, trader.id, home.id, partner.id),
        match: /does not belong/,
      },
      {
        why: 'no such unit',
        command: send(0, 9999, home.id, partner.id),
        match: /No unit with id/,
      },
      {
        // `bareState` seats the two empires at war, so the foreign clause's
        // *first* question is the one that answers here — the peace half is
        // `international routes`' own suite below.
        why: 'a foreign partner, at war',
        command: send(0, trader.id, home.id, theirs.id),
        match: /at war with/,
      },
      {
        why: 'a foreign origin',
        command: send(0, trader.id, theirs.id, partner.id),
        match: /belongs to another empire/,
      },
      {
        why: 'no such destination',
        command: send(0, trader.id, home.id, 9999),
        match: /No city with id/,
      },
      {
        why: 'no such origin',
        command: send(0, trader.id, 9999, partner.id),
        match: /No city with id/,
      },
      {
        why: 'one city twice',
        command: send(0, trader.id, home.id, home.id),
        match: /two different cities/,
      },
    ];

    for (const { why, command, match } of refusals) {
      const before = snapshotState(state);
      const result = applyCommand(state, command);
      expect(result.ok, why).toBe(false);
      if (!result.ok) expect(result.error, why).toMatch(match);
      expect(snapshotState(state), why).toBe(before);
    }
  });

  it('does not care that the caravan is standing in a field', () => {
    const { state, home, partner, trader } = tradeWorld();
    trader.col = 5;
    expect(startRouteError(state, 0, trader.id, home.id, partner.id)).toBeNull();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect([trader.col, trader.row]).toEqual([home.col, home.row]);
  });

  it('is not stopped by a civilian standing in the origin’s gates', () => {
    const { state, home, partner, trader } = tradeWorld();
    trader.col = 6;
    // Re-pinned by the user's stacking ruling of 2026-08-28, and it is the
    // clearest reading of it: a settler on the gate used to be a wall the
    // caravan could not appear behind, because both wanted the hex's one
    // civilian slot. A trader has its own slot now, so the send goes through and
    // the two pieces share the tile.
    const settler = createUnit(state, 0, 'settler', home.col, home.row);

    expect(routeStartable(state, 0, home.id, partner.id)).toBeNull();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect([trader.col, trader.row]).toEqual([home.col, home.row]);
    expect([settler.col, settler.row]).toEqual([home.col, home.row]);
  });

  it('lets two caravans share the gates', () => {
    const { state, home, partner, trader } = tradeWorld();
    // `trader` is standing on the origin. It was never a wall to *itself* — the
    // commonest send in the game — and since the ruling it is not a wall to
    // anybody else either: any number of caravans cross on one hex.
    const other = createUnit(state, 0, 'trader', 6, 4);
    partner.buildings.push('market');
    bumpRevision(state);
    const third = foundCityAt(state, 0, at(state, 14, 4));

    expect(startRouteError(state, 0, trader.id, home.id, partner.id)).toBeNull();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect(applyCommand(state, send(0, other.id, home.id, third.id)).ok).toBe(true);
    expect([other.col, other.row]).toEqual([home.col, home.row]);
    expect([trader.col, trader.row]).toEqual([home.col, home.row]);
  });

  it('refuses a second route the same way, and welcomes the return leg', () => {
    const { state, home, partner, trader } = tradeWorld();
    // Three slots, so it is the direction that decides and never the cap.
    partner.buildings.push('market', 'market');
    bumpRevision(state);
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);

    // The same way again: refused, byte-identical.
    const second = createUnit(state, 0, 'trader', 8, 4);
    const before = snapshotState(state);
    const result = applyCommand(state, send(0, second.id, home.id, partner.id));
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/already runs from/),
    });
    expect(snapshotState(state)).toBe(before);

    // The other way is its own route (ruled 2026-09-03): Brightwater→
    // Aldermarch does not preclude Aldermarch→Brightwater.
    expect(applyCommand(state, send(0, second.id, partner.id, home.id)).ok).toBe(true);
  });

  it('refuses a caravan already carrying one', () => {
    const { state, home, partner, trader } = tradeWorld();
    const third = foundCityAt(state, 0, at(state, 3, 0));
    partner.buildings.push('market');
    bumpRevision(state);
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    const before = snapshotState(state);
    const result = applyCommand(state, send(0, trader.id, home.id, third.id));
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/already carrying a route/),
    });
    expect(snapshotState(state)).toBe(before);
  });

  it('refuses at the cap, and says how many routes there are', () => {
    const { state, home, partner, trader } = tradeWorld();
    const third = foundCityAt(state, 0, at(state, 3, 0));
    // The Market's route and Currency's (the ruling of 2026-11-27).
    expect(routeSlots(state, 0)).toBe(2);
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    const second = createUnit(state, 0, 'trader', 5, 4);
    expect(applyCommand(state, send(0, second.id, home.id, third.id)).ok).toBe(true);
    expect(usedRouteSlots(state, 0)).toBe(2);

    const extra = createUnit(state, 0, 'trader', 10, 4);
    const before = snapshotState(state);
    const result = applyCommand(state, send(0, extra.id, partner.id, third.id));
    expect(result).toEqual({ ok: false, error: 'All 2 of your trade routes are running' });
    expect(snapshotState(state)).toBe(before);

    // And with no market and no Currency the sentence is the one that tells a
    // player what to build.
    home.buildings.length = 0;
    const seat = playerById(state, 0)!;
    seat.techsResearched = seat.techsResearched.filter((id) => id !== 'currency');
    bumpRevision(state);
    expect(startRouteError(state, 0, extra.id, partner.id, third.id)).toBe(
      'You have no trade routes — build a market',
    );
  });

  it('refuses a partner further than a caravan can walk, and a trading post extends the reach', () => {
    // Wide enough that the wrap is not the short way round: 28 hexes at two a
    // turn is fourteen, and the allowance is ten.
    const state = bareState(60, 9);
    const home = foundCityAt(state, 0, at(state, 2, 4));
    const far = foundCityAt(state, 0, at(state, 30, 4));
    home.buildings.push('market');
    bumpRevision(state);
    const trader = createUnit(state, 0, 'trader', 2, 4);

    expect(startRouteError(state, 0, trader.id, home.id, far.id)).toMatch(
      /is \d+ turns away; a caravan may be sent 10/,
    );

    // Two trading posts are six more turns of march — the user's ruling that the
    // first route to a town is the expensive one.
    home.tradingPost = true;
    far.tradingPost = true;
    expect(startRouteError(state, 0, trader.id, home.id, far.id)).toBeNull();
  });

  it('measures the range from the origin, whatever the caravan has left', () => {
    const state = bareState(60, 9);
    const home = foundCityAt(state, 0, at(state, 2, 4));
    const far = foundCityAt(state, 0, at(state, 23, 4));
    home.buildings.push('market');
    bumpRevision(state);
    home.tradingPost = true;
    const trader = createUnit(state, 0, 'trader', 2, 4);

    const rested = startRouteError(state, 0, trader.id, home.id, far.id);
    trader.movesLeft = 0;
    expect(startRouteError(state, 0, trader.id, home.id, far.id)).toBe(rested);
    // And from the far side of the map, because the march is measured from the
    // town the caravan is about to appear in.
    trader.col = 40;
    trader.row = 8;
    expect(startRouteError(state, 0, trader.id, home.id, far.id)).toBe(rested);
  });

  it('refuses a partner with no land route', () => {
    const { state, home, partner, trader } = tradeWorld();
    // Two walls of ocean, because the board is a cylinder: one across the short
    // way and one across the way round.
    for (let row = 0; row < state.map.height; row++) {
      at(state, 6, row).terrain = 'ocean';
      at(state, 13, row).terrain = 'ocean';
    }
    expect(startRouteError(state, 0, trader.id, home.id, partner.id)).toMatch(
      /No road a caravan could walk/,
    );
  });

  it('is one gate read twice: routeStartable is startRouteError minus the piece', () => {
    const { state, home, partner, trader } = tradeWorld();
    const third = foundCityAt(state, 0, at(state, 3, 0));
    const pairs: [number, number][] = [
      [home.id, partner.id],
      [partner.id, home.id],
      [home.id, third.id],
      [third.id, partner.id],
      [home.id, home.id],
    ];
    // An idle trader, standing anywhere at all: the two must agree on every pair.
    for (const where of [
      [3, 4],
      [6, 4],
      [10, 4],
    ] as [number, number][]) {
      trader.col = where[0];
      trader.row = where[1];
      for (const [from, to] of pairs) {
        expect(startRouteError(state, 0, trader.id, from, to), `${from}→${to} @${where[0]}`).toBe(
          routeStartable(state, 0, from, to),
        );
      }
    }
  });
});

// --- hiring a route ---------------------------------------------------------

/**
 * **buyRoute** — the coin, the caravan and the route in one command (batch R1;
 * the user's ruling of 2026-09-09, `docs/flags.md` item (iii)).
 *
 * Four separable claims, and they fail for different reasons:
 *
 *   1. the **gate** is `routeStartable`'s, clause for clause — a pair
 *      `startRoute` would refuse is a pair this refuses in the same sentence;
 *   2. plus **the purse**, in `purchaseError`'s own words;
 *   3. an acceptance **charges** the treasury `routePrice` and mints the
 *      caravan carrying the route, in the origin's gates;
 *   4. a refusal leaves the state **byte-identical**, like every other handler.
 */
describe('buyRoute', () => {
  /** A world with a market, no caravan on the board, and a purse. */
  function hireWorld(gold = 10_000): ReturnType<typeof tradeWorld> {
    const world = tradeWorld();
    removeUnit(world.state, world.trader.id);
    playerById(world.state, 0)!.gold = gold;
    bumpRevision(world.state);
    return world;
  }

  function hire(
    playerId: number,
    fromCityId: number,
    toCityId: number,
    mode?: RouteMode,
  ): Command {
    return {
      type: 'buyRoute',
      playerId,
      fromCityId,
      toCityId,
      ...(mode === undefined ? {} : { mode }),
    };
  }

  it('prices a route at the base, plus a step for each route running', () => {
    const { state } = hireWorld();
    const lines = explainRoutePrice(state, 0)!;
    expect(lines).not.toBeNull();
    // Rule 5: the fold of the printed lines *is* the price, and `routePrice`
    // is that fold and nothing beside it.
    expect(lines.reduce((sum, line) => sum + line.amount, 0)).toBe(routePrice(state, 0));
    // The user's 75 gold with nothing running (batch TR2). It no longer follows
    // the Trader row's production cost, whatever that row costs to raise.
    expect(routePrice(state, 0)).toBe(TRADE.routePriceBase);
    expect(routePrice(state, 0)).not.toBe(
      Math.floor(unitProductionCost(state, 0, 'trader') * RULES.production.goldPerHammer),
    );
    // And the same figure the purchase book quotes for the route subject, which
    // is the one gate the screen, the bot and the reducer share.
    const price = explainPurchaseCost(state, 0, 1, { kind: 'route' }, 'gold');
    expect(price?.currency).toBe('gold');
    expect(price?.total).toBe(routePrice(state, 0));
    // It is not for sale in the other bank at any price.
    expect(explainPurchaseCost(state, 0, 1, { kind: 'route' }, 'faith')).toBeNull();
  });

  it('charges the next hire one step more for each route already running', () => {
    const { state, home, partner } = hireWorld();
    // A second market, so the seat has two slots and a second hire is legal.
    partner.buildings.push('market');
    bumpRevision(state);
    const purse = (): number => playerById(state, 0)!.gold;
    const start = purse();
    expect(applyCommand(state, hire(0, home.id, partner.id))).toEqual({ ok: true });
    expect(purse()).toBe(start - TRADE.routePriceBase);
    // One route running now, so the price is the base plus one step, and the
    // ledger says so in a line of its own.
    const next = TRADE.routePriceBase + TRADE.routePricePerRunningRoute;
    expect(routePrice(state, 0)).toBe(next);
    expect(explainRoutePrice(state, 0)![1]).toEqual({
      source: '1 trade route running',
      amount: TRADE.routePricePerRunningRoute,
    });
    expect(applyCommand(state, hire(0, partner.id, home.id))).toEqual({ ok: true });
    expect(purse()).toBe(start - TRADE.routePriceBase - next);
  });

  it('charges the treasury and mints the caravan carrying the route', () => {
    const { state, home, partner } = hireWorld();
    const price = routePrice(state, 0);
    const purse = playerById(state, 0)!.gold;
    const before = state.units.length;

    expect(applyCommand(state, hire(0, home.id, partner.id))).toEqual({ ok: true });

    expect(playerById(state, 0)!.gold).toBe(purse - price);
    expect(state.units.length).toBe(before + 1);
    const caravan = state.units[state.units.length - 1]!;
    expect(trades(unitDef(caravan.type))).toBe(true);
    expect(caravan.ownerId).toBe(0);
    // In the origin's gates, carrying the route, under the order that walks it.
    expect([caravan.col, caravan.row]).toEqual([home.col, home.row]);
    expect(caravan.trade).toEqual({
      from: home.id,
      to: partner.id,
      // The bought caravan's route is `startRouteAt`'s like any other — the
      // start date included (batch D2d).
      startedTurn: state.turn,
      outbound: true,
      // The leg the caravan walks (the ruling of 2026-12-16).
      hexes: expect.any(Array),
    });
    expect(caravan.path?.[caravan.path.length - 1]).toEqual({ col: partner.col, row: partner.row });
    // Both ends carry a post for ever, exactly as `startRoute` leaves them.
    expect(home.tradingPost).toBe(true);
    expect(partner.tradingPost).toBe(true);
    // And the slot is spent: a second hire is refused by the gate's own clause.
    expect(usedRouteSlots(state, 0)).toBe(1);
  });

  it('names the mode, and takes the sea where the sea is what there is', () => {
    const world = seaWorld(false);
    removeUnit(world.state, world.trader.id);
    playerById(world.state, 0)!.gold = 10_000;
    bumpRevision(world.state);
    expect(
      applyCommand(world.state, hire(0, world.home.id, world.partner.id, 'sea')),
    ).toEqual({ ok: true });
    const caravan = world.state.units[world.state.units.length - 1]!;
    expect(caravan.trade?.sea).toBe(true);
  });

  it('refuses without the coin, in the reducer’s own sentence', () => {
    const { state, home, partner } = hireWorld(0);
    const price = routePrice(state, 0);
    const refusal = purchaseError(state, 0, home.id, { kind: 'route' }, 'gold');
    expect(refusal).toBe(`A trade route costs ${price} gold; ${playerById(state, 0)!.name} has 0`);

    const before = snapshotState(state);
    const result = applyCommand(state, hire(0, home.id, partner.id));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe(refusal);
    expect(snapshotState(state)).toBe(before);
  });

  /**
   * The gate is `routeStartable`'s and nothing is re-implemented — so every
   * sentence here is a sentence `startRoute` refuses a *piece* with, minus the
   * three clauses only a piece can answer.
   */
  it('refuses every illegal hire and leaves the state byte-identical', () => {
    const { state, home, partner } = hireWorld();
    const theirs = foundCityAt(state, 1, at(state, 3, 8));

    const refusals: { why: string; command: Command; match: RegExp }[] = [
      {
        why: 'a foreign partner, at war',
        command: hire(0, home.id, theirs.id),
        match: /at war with/,
      },
      {
        why: 'a foreign origin',
        command: hire(0, theirs.id, partner.id),
        match: /belongs to another empire/,
      },
      { why: 'no such destination', command: hire(0, home.id, 9999), match: /No city with id/ },
      { why: 'no such origin', command: hire(0, 9999, partner.id), match: /No city with id/ },
      { why: 'one city twice', command: hire(0, home.id, home.id), match: /two different cities/ },
      {
        why: 'a mode with no path',
        command: hire(0, home.id, partner.id, 'sea'),
        match: /No sea lane/,
      },
    ];

    for (const { why, command, match } of refusals) {
      const before = snapshotState(state);
      const result = applyCommand(state, command);
      expect(result.ok, why).toBe(false);
      if (!result.ok) expect(result.error, why).toMatch(match);
      expect(snapshotState(state), why).toBe(before);
    }
  });

  it('refuses a second route once every slot is running, exactly as startRoute does', () => {
    const { state, home, partner } = hireWorld();
    expect(applyCommand(state, hire(0, home.id, partner.id)).ok).toBe(true);
    const third = foundCityAt(state, 0, at(state, 6, 7));
    bumpRevision(state);
    // The Market's slot and Currency's (the ruling of 2026-11-27): a second
    // hire fills the ledger.
    expect(applyCommand(state, hire(0, home.id, third.id)).ok).toBe(true);
    const gated = routeStartable(state, 0, partner.id, third.id);
    expect(gated).toMatch(/trade routes are running/);
    const before = snapshotState(state);
    const result = applyCommand(state, hire(0, partner.id, third.id));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe(gated);
    expect(snapshotState(state)).toBe(before);
  });

  it('refuses a seat that has ended its turn', () => {
    const { state, home, partner } = hireWorld();
    state.turnEnded[0] = true;
    const before = snapshotState(state);
    const result = applyCommand(state, hire(0, home.id, partner.id));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/ended turn/);
    expect(snapshotState(state)).toBe(before);
  });
});

// --- land or sea ------------------------------------------------------------

/**
 * The user's ruling of 2026-09-03, which began as a bug: *"trade routes
 * shouldn't create roads over water, trade routes should stay entirely either
 * land only routes or water only routes. For the purpose of building roads, we
 * should have an option to go by sea or go by land when available."*
 *
 * Four claims, and they fail for different reasons:
 *
 *   1. a **sea** route lays no road — not on the water, not on its harbours;
 *   2. a **land** route still wears one, and every hex of it is dry;
 *   3. a mode with no path of its own is a **refusal**, byte-identical;
 *   4. an **absent** mode resolves by the stated default — land where a land
 *      path exists, else sea.
 */
/**
 * **The cart whose route ended** — R4 (the user, 2026-09-09: *"this is a major bug:
 * once a trade route completes, there's no way to re-send it"*).
 *
 * A bought cart is kept, not spent: the route ends (since batch TR2 by a cancel,
 * a war, a lost town or a ban, never by a term), the wagon stands where it
 * stopped, and `startRoute` is the verb that puts it back on the road. That verb
 * never went away — what it lacked was a surface — so what is pinned here is
 * that the *rules* take a re-send, and take it on the same terms a hire is
 * taken: the two share one pair gate (`routeStartable`), the wagon teleports to
 * whichever origin the command names, and a foreign partner is a clause of the
 * shared gate rather than of the purse.
 */
describe('a cart whose route has ended', () => {
  /** A hired route, ended — one wagon of this seat's standing with no route on it. */
  function lapsed(): ReturnType<typeof tradeWorld> & { cart: Unit } {
    const world = tradeWorld();
    expect(applyCommand(world.state, send(0, world.trader.id, world.home.id, world.partner.id)).ok)
      .toBe(true);
    // The cancel opens once the caravan has reached its far town (batch TR2).
    world.trader.trade!.reached = true;
    expect(
      applyCommand(world.state, { type: 'cancelRoute', playerId: 0, unitId: world.trader.id }).ok,
    ).toBe(true);
    expect(world.trader.trade).toBeUndefined();
    bumpRevision(world.state);
    return { ...world, cart: world.trader };
  }

  it('is a cart the reading counts and the slot ledger does not', () => {
    const { state, cart } = lapsed();
    expect(idleTraders(state, 0).map((unit) => unit.id)).toEqual([cart.id]);
    // The slot came back with the route; the wagon did not go with it.
    expect(usedRouteSlots(state, 0)).toBe(0);
    expect(hasSendablePair(state, 0)).toBe(true);
  });

  it('goes out again on a new partner, teleporting to the origin the command names', () => {
    const { state, home, partner, cart } = lapsed();
    const third = foundCityAt(state, 0, at(state, 6, 7));
    bumpRevision(state);
    // Sent *from the third town*, which the cart is not standing in — where a
    // caravan stands is asked nowhere at all.
    expect(startRouteError(state, 0, cart.id, third.id, partner.id)).toBeNull();
    const result = applyCommand(state, send(0, cart.id, third.id, partner.id));
    expect(result.ok, result.ok ? '' : result.error).toBe(true);
    expect(cart.trade).toMatchObject({ from: third.id, to: partner.id });
    expect(standsIn(cart, third)).toBe(true);
    // And the old pair is free again, which is the whole of "re-sent": with
    // Currency's slot beside the Market's (2026-11-27) it may start again.
    expect(routeStartable(state, 0, home.id, partner.id)).toBeNull();
  });

  it('goes out again to a **foreign** partner, on the hire’s own terms', () => {
    const { state, home, cart } = lapsed();
    const theirs = foundCityAt(state, 1, at(state, 6, 4));
    // At peace and met — the two clauses `routeStartable` asks about a foreign
    // end, and the two `buyRoute` asks with them.
    state.wars = [];
    createUnit(state, 1, 'worker', 4, 4);
    resetVisibility(state);
    bumpRevision(state);
    expect(hasMetSeat(state, 0, 1)).toBe(true);
    // One gate, two verbs: what the pair says to a hire it says to a re-send.
    expect(routeStartable(state, 0, home.id, theirs.id)).toBeNull();
    expect(startRouteError(state, 0, cart.id, home.id, theirs.id)).toBeNull();
    const result = applyCommand(state, send(0, cart.id, home.id, theirs.id));
    expect(result.ok, result.ok ? '' : result.error).toBe(true);
    expect(cart.trade).toMatchObject({ from: home.id, to: theirs.id });
    expect(routeIsInternational(home, theirs)).toBe(true);
  });

  it('is refused on the shared gate’s own sentence, byte-identical', () => {
    const { state, home, cart } = lapsed();
    const theirs = foundCityAt(state, 1, at(state, 6, 4));
    bumpRevision(state);
    // `bareState` seats the two at war, which is the pair clause, not the piece's.
    const gated = routeStartable(state, 0, home.id, theirs.id);
    expect(gated).toMatch(/at war with/);
    const before = snapshotState(state);
    const result = applyCommand(state, send(0, cart.id, home.id, theirs.id));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe(gated);
    expect(snapshotState(state)).toBe(before);
  });

  it('is nothing to send at all once the partner is running and the slot is spent', () => {
    const { state, home, partner, cart } = lapsed();
    // The Market's slot back on the road, and Currency's (2026-11-27) on the
    // reverse leg: every slot is spent.
    expect(applyCommand(state, send(0, cart.id, home.id, partner.id)).ok).toBe(true);
    const other = createUnit(state, 0, 'trader', partner.col, partner.row);
    expect(applyCommand(state, send(0, other.id, partner.id, home.id)).ok).toBe(true);
    expect(idleTraders(state, 0)).toEqual([]);
    expect(hasSendablePair(state, 0)).toBe(false);
  });
});

describe('land or sea', () => {
  it('offers both ways where both exist, and one where one does', () => {
    const both = seaWorld();
    expect(routeModesAvailable(both.state, 0, both.home.id, both.partner.id)).toEqual([
      'land',
      'sea',
    ]);
    // Islands: the road is gone and only the lane is left.
    const island = seaWorld(false);
    expect(routeModesAvailable(island.state, 0, island.home.id, island.partner.id)).toEqual([
      'sea',
    ]);
    // And a landlocked world is today's single button, unchanged.
    const dry = tradeWorld();
    expect(routeModesAvailable(dry.state, 0, dry.home.id, dry.partner.id)).toEqual(['land']);
    // The order is the resolution order and it is an array, never a set.
    expect(ROUTE_MODES).toEqual(['land', 'sea']);
  });

  it('lays no road anywhere on a sea route — water or harbour, out and home', () => {
    const { state, home, partner, trader } = seaWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id, 'sea'))).toEqual({
      ok: true,
    });
    // Presence is the state: a sea route says so, and a land route says nothing.
    expect(trader.trade?.sea).toBe(true);
    // Entirely a sea route: every hex of the order is water but the harbour it
    // ends on, and the corridor beside it is never trodden.
    const ordered = trader.path ?? [];
    expect(ordered.length).toBeGreaterThan(0);
    for (const [index, cell] of ordered.entries()) {
      const tile = at(state, cell.col, cell.row);
      const last = index === ordered.length - 1;
      expect(isWaterTerrain(tile.terrain), `(${cell.col}, ${cell.row})`).toBe(!last);
    }
    // Out…
    runUntil(state, () => standsIn(trader, partner), 24);
    expect(pavedTiles(state)).toEqual([]);
    // …and home again, which is the leg `marchTraders` paths on its own and the
    // one a mode stored only on the command would have sent overland.
    runUntil(state, () => standsIn(trader, home), 24);
    expect(pavedTiles(state)).toEqual([]);
    // It never set foot on the corridor either: every hex it rested on was
    // water or one of its own two harbours.
    expect(trader.trade?.sea).toBe(true);
  });

  it('still wears a road on a land route, and never one over water', () => {
    const { state, home, partner, trader } = seaWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id, 'land'))).toEqual({
      ok: true,
    });
    expect(trader.trade?.sea).toBeUndefined();
    runUntil(state, () => standsIn(trader, partner), 24);
    const paved = pavedTiles(state);
    expect(paved.length).toBeGreaterThan(0);
    // The corridor and nothing else. A hex off row 4 is water on this board, so
    // this is the bug's own assertion: no road stands on the sea.
    for (const tile of paved) {
      expect(isWaterTerrain(tile.terrain), `(${tile.col}, ${tile.row})`).toBe(false);
      expect(tile.row, `(${tile.col}, ${tile.row})`).toBe(4);
    }
  });

  it('walks around a bay rather than swimming it — the bug, reproduced', () => {
    // The board the report was about: dry country with a channel between the
    // two towns, and one dry way round the bottom of it. A caravan whose empire
    // holds Sailing used to take the short way — embarking, crossing, landing —
    // and `layRoadUnder` paved every hex it rested on, sea included.
    const state = bareState(16, 9);
    for (let row = 0; row <= 6; row++) at(state, 6, row).terrain = 'coast';
    const home = foundCityAt(state, 0, at(state, 3, 4));
    const partner = foundCityAt(state, 0, at(state, 10, 4));
    home.buildings.push('market');
    bumpRevision(state);
    const trader = createUnit(state, 0, 'trader', 3, 4);
    // The empire can embark — that is the whole premise — and there is still no
    // sea route here, because neither town has water at its gates.
    expect(moveProfile(state, trader).embarks).toBe(true);
    expect(routeModesAvailable(state, 0, home.id, partner.id)).toEqual(['land']);

    expect(applyCommand(state, send(0, trader.id, home.id, partner.id))).toEqual({ ok: true });
    // **The order itself is dry**, and that is the assertion the ruling is
    // about: `layRoad` refusing water is the floor under this and not a
    // substitute for it — a route that swam the channel would still be a route
    // with a gap in its road, which is the shape the report actually described.
    const ordered = trader.path ?? [];
    expect(ordered.length).toBeGreaterThan(0);
    for (const cell of ordered) {
      const tile = at(state, cell.col, cell.row);
      expect(isWaterTerrain(tile.terrain), `(${cell.col}, ${cell.row})`).toBe(false);
    }
    runUntil(state, () => standsIn(trader, partner), 24);
    const paved = pavedTiles(state);
    expect(paved.length).toBeGreaterThan(0);
    for (const tile of paved) {
      expect(isWaterTerrain(tile.terrain), `(${tile.col}, ${tile.row})`).toBe(false);
    }
    // And it went round: the channel's own column is untouched above row 7.
    for (let row = 0; row <= 6; row++) expect(at(state, 6, row).road).toBeUndefined();
  });

  it('refuses a mode with no path of its own, and the refusal changes nothing', () => {
    const { state, home, partner, trader } = tradeWorld();
    const before = snapshotState(state);
    const result = applyCommand(state, send(0, trader.id, home.id, partner.id, 'sea'));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/No sea lane a caravan could sail/);
    expect(snapshotState(state)).toBe(before);

    // The mirror, and the sentence a player reads is about the way they asked
    // for rather than about the other one.
    const island = seaWorld(false);
    const overland = send(0, island.trader.id, island.home.id, island.partner.id, 'land');
    const dry = snapshotState(island.state);
    const refused = applyCommand(island.state, overland);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toMatch(/No road a caravan could walk/);
    expect(snapshotState(island.state)).toBe(dry);
    expect(
      startRouteError(island.state, 0, island.trader.id, island.home.id, island.partner.id, 'sea'),
    ).toBeNull();
  });

  it('resolves an absent mode to land where a land path exists, else sea', () => {
    const both = seaWorld();
    expect(routeModeFor(both.state, 0, both.home.id, both.partner.id)).toBe('land');
    expect(applyCommand(both.state, send(0, both.trader.id, both.home.id, both.partner.id))).toEqual(
      { ok: true },
    );
    expect(both.trader.trade?.sea).toBeUndefined();

    const island = seaWorld(false);
    expect(routeModeFor(island.state, 0, island.home.id, island.partner.id)).toBe('sea');
    expect(
      applyCommand(island.state, send(0, island.trader.id, island.home.id, island.partner.id)),
    ).toEqual({ ok: true });
    expect(island.trader.trade?.sea).toBe(true);

    // A named mode is never overruled by the default.
    expect(routeModeFor(both.state, 0, both.home.id, both.partner.id, 'sea')).toBe('sea');
  });

  it('prefers land wherever land is legal — the bot’s reading', () => {
    const both = seaWorld();
    expect(bestRouteMode(both.state, 0, both.trader.id, both.home.id, both.partner.id)).toBe(
      'land',
    );
    const island = seaWorld(false);
    expect(
      bestRouteMode(island.state, 0, island.trader.id, island.home.id, island.partner.id),
    ).toBe('sea');
    // Nothing at all when the pair is refused whichever way it is asked.
    const dry = tradeWorld();
    expect(bestRouteMode(dry.state, 0, dry.trader.id, dry.home.id, 9999)).toBeNull();
  });

  /**
   * **The crossing pays** — `rules.trade.seaYieldPercent` (the user's ruling of
   * 2026-09-09: *"sea routes should pay +50%"*), as a labelled line of the fold
   * rather than a multiplication of the totals.
   */
  it('pays a sea route more than the same pair by land, on a line of its own', () => {
    const { state, home, partner } = seaWorld();
    // Shelves and people, so there is something for the premium to be a share of.
    home.buildings.push('granary', 'library', 'monument', 'workshop', 'barracks');
    home.population = 6;
    partner.population = 6;
    bumpRevision(state);

    const byLand = explainRouteYieldBetween(state, home, partner, 'land');
    const bySea = explainRouteYieldBetween(state, home, partner, 'sea');
    // The land fold is untouched: no line, and byte-identical to the reading a
    // caller that names no mode at all gets.
    expect(byLand).toEqual(explainRouteYieldBetween(state, home, partner));
    expect(byLand.some((line) => /by sea/.test(line.source))).toBe(false);

    const premium = bySea.filter((line) => /by sea/.test(line.source));
    expect(premium).toHaveLength(1);
    expect(premium[0]!.source).toContain(`+${TRADE.seaYieldPercent}%`);
    // Rule 5: the total is the fold of the list, and the premium is the share of
    // everything above it.
    const land = foldRouteYield(byLand);
    const sea = foldRouteYield(bySea);
    for (const voice of ['food', 'production', 'gold', 'science', 'culture'] as const) {
      expect(sea[voice], voice).toBeCloseTo(land[voice] * (1 + TRADE.seaYieldPercent / 100), 6);
    }
    expect(sea.gold).toBeGreaterThan(land.gold);
  });

  it('reads the mode off the caravan’s own route, never a guess', () => {
    const island = seaWorld(false);
    island.home.buildings.push('granary', 'library');
    island.home.population = 6;
    island.partner.population = 6;
    bumpRevision(island.state);
    expect(
      applyCommand(island.state, send(0, island.trader.id, island.home.id, island.partner.id, 'sea'))
        .ok,
    ).toBe(true);
    expect(island.trader.trade?.sea).toBe(true);
    // The caravan's own fold carries the premium; the pair read as land does not.
    expect(explainRouteYield(island.state, island.trader)).toEqual(
      explainRouteYieldBetween(island.state, island.home, island.partner, 'sea'),
    );
    expect(
      explainRouteYield(island.state, island.trader).some((line) => /by sea/.test(line.source)),
    ).toBe(true);
  });

  it('never paves water, whoever asks — the one writer refuses it', () => {
    const { state } = seaWorld();
    // `layRoad` is the only writer of `Tile.road` and the refusal lives there,
    // so no third occasion can lay a highway across the sea by forgetting to
    // check. Off row 4 this board is open coast.
    const sea = at(state, 6, 2);
    expect(isWaterTerrain(sea.terrain)).toBe(true);
    expect(layRoad(sea, 0)).toBe(false);
    expect(sea.road).toBeUndefined();
    const dry = at(state, 6, 4);
    expect(layRoad(dry, 0)).toBe(true);
    expect(dry.road).toBe(0);
  });
});

// --- the shuttle ------------------------------------------------------------

describe('the shuttle', () => {
  it('walks to the partner, lays road on every hex it rests on, and comes home', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);

    runUntil(state, () => trader.col === partner.col && trader.row === partner.row);
    // Every hex it entered is paved, and the road carries the *builder's* seat
    // rather than a flag.
    for (let col = 4; col <= 10; col++) expect(at(state, col, 4).road).toBe(0);
    // The origin's own hex is not: a road is worn by *arriving*, and the caravan
    // set out from that one.
    expect(at(state, 3, 4).road).toBeUndefined();
    expect(trader.trade!.outbound).toBe(true);

    // Turned around at the gates, and home again — over its own road, which is
    // why this leg is faster than the one out.
    runUntil(state, () => trader.col === home.col && trader.row === home.row);
    expect(trader.trade!.outbound).toBe(false);
    expect(at(state, 3, 4).road).toBe(0);
    // The two city centers are road junctions without a maintenance charge.
    expect(roadsBuiltBy(state, 0)).toBe(6);
  });

  it('runs on with no term: out, home and out again, still carrying the route', () => {
    // Batch TR2, the user's ruling of 2026-11-10: *"let's remove the 20 turn
    // term"*. The caravan comes home and sets out again, and the route never
    // runs out.
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    runUntil(state, () => trader.trade?.outbound === false);
    runUntil(state, () => trader.trade?.outbound === true);
    expect(trader.trade).toMatchObject({ from: home.id, to: partner.id, reached: true });
    for (let turn = 0; turn < 30; turn++) resolve(state);
    expect(trader.trade).toBeDefined();
    expect(usedRouteSlots(state, 0)).toBe(1);
    expect(runEndOfTurn(state).routesEnded).toEqual([]);
    // Both towns are trading posts: a post is history and is never cleared.
    expect(home.tradingPost).toBe(true);
    expect(partner.tradingPost).toBe(true);
  });

  it('writes `reached` the turn it turns round at the far town, and not before', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    // A new route carries no key: presence is the state.
    expect('reached' in trader.trade!).toBe(false);
    expect(routeReached(state, trader)).toBe(false);
    runUntil(state, () => standsIn(trader, partner));
    // Standing at the far town, not yet turned round: the march turns it on
    // the next resolution, and the reading already counts the arrival.
    expect(trader.trade!.outbound).toBe(true);
    expect(trader.trade!.reached).toBeUndefined();
    expect(routeReached(state, trader)).toBe(true);
    resolve(state);
    expect(trader.trade!.reached).toBe(true);
    expect(trader.trade!.outbound).toBe(false);
    // Out again later, and still reached: the flag is never cleared.
    runUntil(state, () => trader.trade?.outbound === true);
    expect(trader.trade!.reached).toBe(true);
    expect(routeReached(state, trader)).toBe(true);
  });

  it('ends when the destination stops being one of yours', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    partner.ownerId = 1;
    resolve(state);
    expect(trader.trade).toBeUndefined();
  });

  it('refuses a cancel before the caravan has reached its far town, byte-identical', () => {
    // Batch TR2: *"routes can only be cancelled after they've completed one trip
    // to the destination city"*. The sentence is the one the Trade screen greys
    // its Cancel with.
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    const refusal = cancelRouteError(state, 0, trader.id);
    expect(refusal).toBe(
      `This caravan has not reached ${partner.name} yet. You can cancel the route after it arrives there once.`,
    );
    const before = snapshotState(state);
    const result = applyCommand(state, { type: 'cancelRoute', playerId: 0, unitId: trader.id });
    expect(result).toEqual({ ok: false, error: refusal });
    expect(snapshotState(state)).toBe(before);
    // On its way home it has been there, so the cancel opens.
    trader.trade!.outbound = false;
    expect(cancelRouteError(state, 0, trader.id)).toBeNull();
    // Another seat's caravan is refused for being another seat's.
    expect(cancelRouteError(state, 1, trader.id)).toMatch(/does not belong to player 1/);
  });

  it('is cancelled by a verb of its own once it has arrived, which leaves the march alone', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    trader.trade!.reached = true;
    const path = trader.path;
    expect(path).toBeDefined();

    expect(applyCommand(state, { type: 'cancelRoute', playerId: 0, unitId: trader.id })).toEqual({
      ok: true,
    });
    expect(trader.trade).toBeUndefined();
    expect(trader.path).toEqual(path);
    expect(usedRouteSlots(state, 0)).toBe(0);
    // And a second one has nothing to cancel.
    expect(applyCommand(state, { type: 'cancelRoute', playerId: 0, unitId: trader.id })).toEqual({
      ok: false,
      error: expect.stringMatching(/not carrying a trade route/),
    });
  });
});

// --- route news ---------------------------------------------------------------

describe('route news', () => {
  it('reports nothing for a caravan that simply turns round at home', () => {
    // No route ends by coming home any more (batch TR2), so a homecoming is not
    // news.
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    trader.col = home.col;
    trader.row = home.row;
    trader.trade!.outbound = false;
    delete trader.path;
    const report = runEndOfTurn(state);
    expect(report.routesEnded).toEqual([]);
    expect(trader.trade).toMatchObject({ outbound: true });
  });

  it('travels out through the resolving endTurn command, the way a grant does', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    partner.ownerId = 1;

    expect(applyCommand(state, { type: 'endTurn', playerId: 1 })).toEqual({ ok: true });
    const result = applyCommand(state, { type: 'endTurn', playerId: 0 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.routesEnded).toEqual([
      { unitId: trader.id, ownerId: 0, from: home.id, to: partner.id, ended: 'partnerLost' },
    ]);
  });

  it('never reports a route the player cancelled themselves', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    trader.trade!.reached = true;
    expect(applyCommand(state, { type: 'cancelRoute', playerId: 0, unitId: trader.id })).toEqual({
      ok: true,
    });

    const report = runEndOfTurn(state);
    expect(report.routesEnded).toEqual([]);
  });

  /**
   * An ending the owner's client cannot re-derive says which one it was
   * (`RouteEndReport.ended`, the ruling of 2026-09-17). Since batch TR2 every
   * report carries one, because no route ends by running out.
   */
  it('marks the ending with the reason for it', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    partner.ownerId = 1;
    expect(runEndOfTurn(state).routesEnded).toEqual([
      {
        unitId: trader.id,
        ownerId: 0,
        from: home.id,
        to: partner.id,
        ended: 'partnerLost',
      },
    ]);
  });
});

// --- a route never dies of traffic ------------------------------------------

/**
 * **A route ends in three ways and no others** — pillaged, closed by a war, or
 * an end that stopped being a city (the user's ruling of 2026-09-17, after
 * losing eight routes in one turn: *"trade routes should never die unless
 * they're pillaged, this is incredibly frustrating"*).
 *
 * The ending this file used to pin and no longer may: a caravan that could not
 * find a path on the turn its term ran out was dropped where it stood. A cart
 * cannot be jammed by another cart — traders stack freely, and needing no slot
 * is the whole of that category — but a neighbour's column across the road, a
 * settler in the gateway or ground that changed hands will all do it. A route
 * has no term since batch TR2, so the jam has no window to be fatal in.
 */
describe('a jam never ends a route', () => {
  /**
   * A caravan carrying a live route to a town of its own empire that it cannot
   * path to: two channels of open water cut the cylinder, and a land route does
   * not embark (the mode ruling of 2026-09-03). The partner is still one of
   * this empire's cities, so the route is still a route — it is the *road* that
   * is not there, which is exactly the shape of a jam that outlasts a turn.
   *
   * The route is written on the piece rather than sent through `startRoute`,
   * because the gate would rightly refuse a partner nothing can reach. What is
   * under test is the shuttle's behaviour on a board that changed under a route
   * already running.
   */
  function jammed(): ReturnType<typeof tradeWorld> {
    const state = bareState(16, 9);
    const home = foundCityAt(state, 0, at(state, 3, 4));
    const partner = foundCityAt(state, 0, at(state, 10, 4));
    home.buildings.push('market');
    for (let row = 0; row < 9; row++) {
      at(state, 7, row).terrain = 'ocean';
      at(state, 14, row).terrain = 'ocean';
    }
    bumpRevision(state);
    const trader = createUnit(state, 0, 'trader', 5, 4);
    trader.trade = {
      from: home.id,
      to: partner.id,
      outbound: true,
    };
    return { state, home, partner, trader };
  }

  it('leaves a jammed caravan carrying its route, twenty turns on', () => {
    const { state, trader } = jammed();
    for (let turn = 0; turn < 20; turn++) resolve(state);
    expect(trader.trade).toBeDefined();
    expect([trader.col, trader.row]).toEqual([5, 4]);
    expect(usedRouteSlots(state, 0)).toBe(1);
    expect(runEndOfTurn(state).routesEnded).toEqual([]);
  });

  it('keeps the cancel shut while the jammed caravan has not reached its far town', () => {
    // The rule of batch TR2 read on a jam: the cart has not been there, so its
    // owner may not cancel. The route still pays where it stands, and the
    // ending below still closes it if the partner is lost.
    const { state, trader } = jammed();
    resolve(state);
    expect(cancelRouteError(state, 0, trader.id)).toMatch(/has not reached/);
  });

  /**
   * The fear the deleted clause was written against — a cart waiting for ever
   * on a partner it can never reach — is answered by the ending above it: the
   * route dies the moment the partner stops being one of this empire's towns,
   * whether the caravan is jammed or not.
   */
  it('still ends a jammed route the moment its partner stops being yours', () => {
    const { state, partner, trader } = jammed();
    resolve(state);
    expect(trader.trade).toBeDefined();
    partner.ownerId = 1;
    resolve(state);
    expect(trader.trade).toBeUndefined();
    expect(usedRouteSlots(state, 0)).toBe(0);
  });
});

// --- roads ------------------------------------------------------------------

describe('a road', () => {
  it('prices a step at a third, whatever the ground is', () => {
    const state = bareState(16, 9);
    const warrior = createUnit(state, 0, 'warrior', 2, 4);
    const mover = moveProfile(state, warrior);
    const field = zocField(state, 0);
    pave(state, 4, 2, 9);
    // A wooded hill is a road, not a cheaper hill.
    at(state, 5, 4).feature = 'forest';
    at(state, 5, 4).hills = true;

    expect(stepCost(state.map, at(state, 4, 4), at(state, 5, 4), mover, field)).toEqual({
      cost: roadStepCost,
      zoc: false,
    });
    expect(roadStepCost).toBe(1 / 3);
    // Half a road is no road: stepping off the paving pays the ground.
    expect(stepCost(state.map, at(state, 9, 4), at(state, 10, 4), mover, field)?.cost).toBe(1);
    expect(stepCost(state.map, at(state, 2, 3), at(state, 2, 4), mover, field)?.cost).toBe(1);
  });

  it('is walked by anybody, whoever laid it', () => {
    const state = bareState(16, 9);
    pave(state, 4, 2, 9, 0);
    const mine = createUnit(state, 0, 'warrior', 2, 4);
    const theirs = createUnit(state, 1, 'warrior', 9, 4);
    const field0 = zocField(state, 0);
    const field1 = zocField(state, 1);
    const price = (unit: Unit, field: ReturnType<typeof zocField>): number | undefined =>
      stepCost(state.map, at(state, 3, 4), at(state, 4, 4), moveProfile(state, unit), field)?.cost;
    expect(price(mine, field0)).toBe(roadStepCost);
    expect(price(theirs, field1)).toBe(roadStepCost);
  });

  it('is priced identically by all four readers of stepCost', () => {
    const state = bareState(16, 9);
    pave(state, 4, 2, 12);
    const warrior = createUnit(state, 0, 'warrior', 2, 4);
    const full = warrior.movesLeft;

    // Six hexes a turn on a two-movement column, and the sixth is the last: the
    // seventh step would need a point that is not there.
    const reach = reachableTiles(state, warrior);
    const along = reach.filter((entry) => entry.tile.row === 4 && entry.tile.col > 2);
    expect(along.map((entry) => entry.tile.col)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(along[along.length - 1]!.cost).toBe(full);

    const path = findPath(state, warrior, at(state, 8, 4))!;
    expect(path).toHaveLength(6);
    expect(pathTurns(state, warrior, path)).toBe(1);

    const walk = advanceAlongPath(state, warrior, path);
    expect(walk.steps).toBe(6);
    expect([warrior.col, warrior.row]).toEqual([8, 4]);
    // Exact thirds: six of them are exactly two points, never 1.9999999999.
    expect(warrior.movesLeft).toBe(0);
    expect(snapMovement(1 / 3 + 1 / 3 + 1 / 3)).toBe(1);
  });

  it('pays a flat +3 gold and no coin for the goods at either end under The Golden Roads', () => {
    // Batch E gave The Golden Roads a coin for every luxury at a road's two
    // ends. Batch TT1 cut it (`docs/flags.md` (iiiiiii)), and the goods on a
    // road pay its gold nothing. The age IV build of 2026-11-27 gave every
    // route a flat +3 gold, whatever goods stand at its ends.
    const state = bareState(20, 9);
    const from = foundCityAt(state, 0, at(state, 4, 4));
    const to = foundCityAt(state, 0, at(state, 14, 4));
    at(state, 4, 4).resource = 'wine';
    at(state, 14, 4).resource = 'silk';
    // A bench that pokes the board by hand is a writer and says so — the
    // contract on `GameState.revision` since batch E2.
    bumpRevision(state);
    const gold = (): number =>
      explainRouteYieldBetween(state, from, to).reduce((sum, line) => sum + line.gold, 0);
    const bare = gold();
    playerById(state, 0)!.techsResearched.push('theSilkRoad');
    bumpRevision(state);
    expect(gold()).toBe(bare + 3);
    // The same +3 with no goods at either end.
    at(state, 4, 4).resource = undefined as never;
    at(state, 14, 4).resource = undefined as never;
    bumpRevision(state);
    expect(gold()).toBe(bare + 3);
  });

  it('costs a fifth under Interior Lines’ road rule, and a third before it — the four readers agree', () => {
    // Batch E (`docs/history/tech-gifts.md` §7): the road fraction is an **empire fact**,
    // folded once per sweep into `MoveProfile.roadStep` off
    // `cardRulePercent(…, 'roadStepCost')` and read only where a step is priced.
    // A third is five fifteenths and a fifth is three, which is why
    // `MOVEMENT_DENOMINATOR` is fifteen — both are exact and every running total
    // still compares equal to itself.
    //
    // Machinery carried the rule until batch TT1 cut it (`docs/flags.md`
    // (iiiiiii)). Interior Lines, a Dominion Order, still says the same −40%, so
    // it is hung here on Code of Laws, a node that carries an authored array, for
    // the length of the test (the Imperial Post block below says why in place).
    const state = bareState(16, 9);
    pave(state, 4, 2, 14);
    const warrior = createUnit(state, 0, 'warrior', 2, 4);
    const field = zocField(state, 0);
    const price = (): number =>
      stepCost(state.map, at(state, 4, 4), at(state, 5, 4), moveProfile(state, warrior), field)!
        .cost;

    expect(price()).toBe(1 / 3);
    const authored = techDef('kingship').effects!;
    const held = authored.length;
    authored.push({ kind: 'rulePercent', rule: 'roadStepCost', percent: -40 });
    try {
      playerById(state, 0)!.techsResearched.push('kingship');
      bumpRevision(state);
      expect(price()).toBe(1 / 5);
      expect(snapMovement(1 / 5 + 1 / 5 + 1 / 5 + 1 / 5 + 1 / 5)).toBe(1);

      // **The four readers inherit it.** A two-point column walked six hexes of
      // highway before; it walks ten now, the estimate says one turn, and the walk
      // spends exactly what the highlight promised. Nothing here prices a road: all
      // four go through `stepCost`.
      const along = reachableTiles(state, warrior)
        .filter((entry) => entry.tile.row === 4 && entry.tile.col > 2)
        .map((entry) => entry.tile.col);
      expect(along).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      const path = findPath(state, warrior, at(state, 12, 4))!;
      expect(path).toHaveLength(10);
      expect(pathTurns(state, warrior, path)).toBe(1);
      const walk = advanceAlongPath(state, warrior, path);
      expect(walk.steps).toBe(10);
      expect(warrior.movesLeft).toBe(0);

      // And it is the **mover's empire**, not the paving: a neighbour walking the
      // same hexes still pays a third.
      const stranger = createUnit(state, 1, 'warrior', 2, 5);
      expect(
        stepCost(
          state.map,
          at(state, 4, 4),
          at(state, 5, 4),
          moveProfile(state, stranger),
          zocField(state, 1),
        )!.cost,
      ).toBe(1 / 3);
    } finally {
      authored.splice(held);
      bumpRevision(state);
    }
  });

  it('does not lift a zone of control: the toll rides on top of the paving', () => {
    const state = bareState(16, 9);
    pave(state, 4, 2, 12);
    const mover = createUnit(state, 0, 'warrior', 4, 4);
    const full = mover.movesLeft;
    // An enemy beside two paved hexes: sliding along it is still a slide, and
    // the toll is *added* to the road's third rather than replacing it — a
    // highway through a picket is a cheap step with a price on it.
    // (4, 3) touches both (4, 4) and (5, 4) on an even row.
    createUnit(state, 1, 'warrior', 4, 3);
    const field = zocField(state, 0);
    const price = stepCost(
      state.map,
      at(state, 4, 4),
      at(state, 5, 4),
      moveProfile(state, mover),
      field,
    )!;
    expect(price).toEqual({
      cost: snapMovement(roadStepCost + RULES.movement.zocExtraCost),
      zoc: true,
    });
    advanceAlongPath(state, mover, [{ col: 5, row: 4 }]);
    // And the walk spends exactly that: a two-point column still has most of a
    // point left, where the old lock would have taken all of it.
    expect(mover.movesLeft).toBe(snapMovement(full - price.cost));
    expect(mover.movesLeft).toBeGreaterThan(0);
  });

  it('is torn out by pillage, alone or with the farm', () => {
    const state = bareState(16, 9);
    foundCityAt(state, 1, at(state, 5, 4));
    const tile = at(state, 5, 6);
    tile.road = 0;
    const raider = createUnit(state, 0, 'warrior', 5, 6);
    const raid = applyCommand(state, { type: 'pillage', playerId: 0, unitId: raider.id });
    expect(raid.ok).toBe(true);
    // A bare road is a raid with no improvement in it, and the report says so
    // (`PillageReport`) rather than naming a farm that was never there.
    expect(raid.ok && raid.pillages?.[0]).toMatchObject({ road: true, improvement: undefined });
    expect(tile.road).toBeUndefined();
    expect(roadsBuiltBy(state, 0)).toBe(0);
  });

  it('is written by nothing but an arrival, and by no generated map', () => {
    const state = bareState(16, 9);
    expect(state.map.tiles.some((tile) => tile.road !== undefined)).toBe(false);
    const modules = import.meta.glob(['../../src/sim/*.ts', '../../src/sim/*/*.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const writers: string[] = [];
    for (const [path, text] of Object.entries(modules)) {
      for (const line of text.split('\n')) {
        // An assignment, never a comparison: `=== ` and `!== ` are readers.
        if (!/\.road\s*=(?!=)/.test(line)) continue;
        writers.push(path.slice(path.indexOf('/sim/') + '/sim/'.length));
      }
    }
    // `layRoad` and nothing else — it lives in `roads.ts` now (a leaf, so that
    // the founding verb in `cities.ts` reaches it without crossing a cycle) and
    // it is still the one writer. Pillage *deletes* the key rather than
    // assigning, so it is not a writer here.
    expect(writers).toEqual(['roads.ts']);
  });
});

// --- what a route pays ------------------------------------------------------

describe('a route’s yields', () => {
  it('pays the destination off the origin’s buildings and the two populations', () => {
    const { state, home, partner, trader } = tradeWorld();
    home.population = 12;
    partner.population = 10;
    // 2026-08-27: the origin's buildings set the figure, the destination
    // banks it — "it is best for routes from the capital to later settles,
    // to feed the later settles." `home` already carries `tradeWorld`'s
    // market (a `gold`-category building, so it counts toward production too).
    // Building rates halved by the 2026-09-03 nerf (a yield per TWO
    // buildings); the coin stays a gold per ten people by the same day's
    // follow-up ruling.
    home.buildings.push('granary', 'library', 'workshop');
    bumpRevision(state);
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);

    const lines = explainRouteYield(state, trader);
    expect(lines.map((line) => line.source)).toEqual([
      `Caravan from ${home.name} · 2 buildings`,
      `Caravan from ${home.name} · 2 buildings`,
      `Caravan from ${home.name} · 22 people`,
    ]);
    // granary + library are food/science; the market and the workshop are
    // both production-side categories (gold, production).
    // Six voices: five since a route may end abroad (2026-09-03) and faith
    // since batch C8 (Pilgrim Markets). Every one of them is zero on the lines
    // a domestic route's building rates and coin produce, which is the whole of
    // "a domestic route reads byte-identically".
    expect(foldRouteYield(lines)).toEqual({
      food: 1,
      production: 1,
      gold: 2,
      science: 0,
      culture: 0,
      faith: 0,
    });
  });

  it('agrees with the pure preview helper a caravan-free candidate reads', () => {
    // `explainRouteYield` is now `explainRouteYieldBetween` once it has resolved
    // the pair — one implementation, so a live route and a preview of a route
    // that does not exist yet cannot promise different figures.
    const { state, home, partner, trader } = tradeWorld();
    home.population = 6;
    partner.population = 8;
    home.buildings.push('granary', 'library', 'workshop');
    bumpRevision(state);
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);

    expect(explainRouteYieldBetween(state, home, partner)).toEqual(
      explainRouteYield(state, trader),
    );
  });

  it('is derived, not snapshotted: a library built tomorrow raises it tomorrow', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect(foldRouteYield(explainRouteYield(state, trader)).food).toBe(0);
    // Two, because the nerfed rate is a food per two buildings — the claim
    // (derived, never snapshotted) is unchanged; the second library is just
    // what it now takes to move the figure.
    home.buildings.push('library');
    bumpRevision(state);
    expect(foldRouteYield(explainRouteYield(state, trader)).food).toBe(0);
    home.buildings.push('granary');
    bumpRevision(state);
    expect(foldRouteYield(explainRouteYield(state, trader)).food).toBe(1);
  });

  it('joins the destination city’s own totals', () => {
    const { state, home, partner, trader } = tradeWorld();
    home.buildings.push('granary', 'festivalCourt', 'library', 'workshop', 'barracks');
    bumpRevision(state);
    const before = foldCity(state, partner);
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    const after = foldCity(state, partner);
    expect(after.food).toBeGreaterThan(before.food);
    expect(after.production).toBeGreaterThan(before.production);
  });

  it('stops paying the moment its far town is lost, wherever the caravan is standing', () => {
    const { state, home, trader, partner } = tradeWorld();
    // Two food-side buildings, so the route pays a line under the halved rate.
    home.buildings.push('library', 'granary');
    bumpRevision(state);
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect(explainRouteYield(state, trader)).not.toEqual([]);
    // A route has no term (batch TR2). The far town passing to an empire at war
    // with this one stops it paying before any broom reaches it.
    partner.ownerId = 1;
    expect(explainRouteYield(state, trader)).toEqual([]);
  });

  it('gives every building a category, and a wonder one too', () => {
    const modules = import.meta.glob('../../data/buildings.json', {
      import: 'default',
      eager: true,
    }) as Record<string, { buildings: Record<string, { category?: string }> }>;
    const rows = Object.values(modules)[0]!.buildings;
    const missing = Object.entries(rows)
      .filter(([, row]) => row.category === undefined)
      .map(([id]) => id);
    expect(missing).toEqual([]);
  });
});

// --- route slots ------------------------------------------------------------

describe('route slots', () => {
  it('is the fold of one line per building on the board', () => {
    const { state, home, partner } = tradeWorld();
    partner.buildings.push('market');
    bumpRevision(state);
    expect(explainRouteSlots(state, 0)).toEqual([
      { source: `Market · ${home.name}`, slots: 1 },
      { source: `Market · ${partner.name}`, slots: 1 },
      // Currency's own line (the ruling of 2026-11-27), after the buildings.
      { source: 'Technology · Currency', slots: 1 },
    ]);
    expect(routeSlots(state, 0)).toBe(3);
  });

  it('adds both of Machu Picchu’s routes to the empire', () => {
    const { state, home } = tradeWorld();
    const before = routeSlots(state, 0);
    home.buildings.push('machuPicchu');
    claimWonder(state, 'machuPicchu', home);
    bumpRevision(state);
    const lines = explainRouteSlots(state, 0);
    expect(lines.find((line) => line.source.includes('Machu Picchu'))?.slots).toBe(2);
    expect(routeSlots(state, 0)).toBe(before + 2);
  });
});

// --- the city connection ----------------------------------------------------

describe('the city connection', () => {
  it('pays one line for a connected town and its trading post, and charges the roads', () => {
    const { state, partner } = tradeWorld();
    partner.population = 7;
    pave(state, 4, 3, 10);
    writeEstablishedPost(state, partner, 0);
    bumpRevision(state);

    expect(connectedCities(state, 0)).toEqual([{ city: partner, gold: 3 }]);
    expect(postGold(state, partner, 0)).toBe(2.5);
    expect(roadsBuiltBy(state, 0)).toBe(6);
    // The fixture's capital holds a market, which costs 2 gold a turn. The
    // caravan pays no maintenance (`trades`), so there is no unit line.
    // Every line says which half of the treasury it is (`TradeGoldKind`): the
    // connected towns are an **income** and the maintenance lines are **bills**.
    expect(explainEmpireGold(state, 0)).toEqual([
      { source: 'Connected towns · 1 town', gold: 5.5, kind: 'income' },
      { source: 'Road maintenance · 6 hexes', gold: -1, kind: 'bill' },
      { source: 'Building maintenance · 1 building', gold: -2, kind: 'bill' },
    ]);
  });

  it('pays the same total as the two separate figures, at home and abroad', () => {
    const { state, home, partner } = tradeWorld();
    state.wars = [];
    home.population = 6;
    partner.population = 9;
    const abroad = foundCityAt(state, 1, at(state, 7, 0));
    abroad.population = 8;
    for (const city of [home, partner, abroad]) writeEstablishedPost(state, city, 0);
    bumpRevision(state);
    const per = RULES.trade.connectionPerPop;
    const post = (city: City) =>
      RULES.trade.postGold + (Math.floor(city.population / per) * RULES.trade.postConnectionPercent) / 100;
    const lines = explainEmpireGold(state, 0).filter((line) => line.kind === 'income');
    // The capital pays no connection gold, and its post pays in the same line.
    expect(lines.map((line) => line.source)).toEqual(['Connected towns · 2 towns', 'Trading posts abroad · 1 post']);
    expect(lines[0]!.gold).toBe(Math.floor(partner.population / per) + post(home) + post(partner));
    expect(lines[1]!.gold).toBe(post(abroad));
  });

  it('needs a trading post: a town with a whole road and no post is not connected', () => {
    const { state, home } = tradeWorld();
    // Strip the market so the ledger is about the connection alone; with it the
    // list would still carry the maintenance line, which is `upkeep.test.ts`'s
    // concern rather than this one's.
    home.buildings = [];
    bumpRevision(state);
    expect(connectedCities(state, 0)).toEqual([]);
    expect(explainEmpireGold(state, 0)).toEqual([]);
    pave(state, 4, 3, 10);
    expect(connectedCities(state, 0)).toEqual([]);
  });

  it('stays when the road between the towns is pillaged', () => {
    const { state, partner } = tradeWorld();
    pave(state, 4, 3, 10);
    writeEstablishedPost(state, partner, 0);
    const raider = createUnit(state, 1, 'warrior', 6, 4);
    bumpRevision(state);
    const raid = applyCommand(state, { type: 'pillage', playerId: 1, unitId: raider.id });
    expect(raid.ok, raid.ok ? '' : raid.error).toBe(true);
    expect(at(state, 6, 4).road).toBeUndefined();
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([partner.id]);
  });

  it('is opened by a sea route as by a land route, after the term of the post', () => {
    const { state, home, partner, trader } = seaWorld(false);
    const sent = applyCommand(state, send(0, trader.id, home.id, partner.id, 'sea'));
    expect(sent.ok, sent.ok ? '' : sent.error).toBe(true);
    expect(connectedCities(state, 0)).toEqual([]);
    expect(connectingCities(state, 0).map((city) => city.id)).toEqual([partner.id]);
    state.turn += postTermTurns();
    bumpRevision(state);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([partner.id]);
    expect(connectingCities(state, 0)).toEqual([]);
    expect(state.map.tiles.some((tile) => tile.road !== undefined)).toBe(false);
  });

  it('is noticed on the turn the term ends, though nothing writes to the post', () => {
    const { state, partner } = tradeWorld();
    partner.posts = [{ by: 0, since: state.turn - postTermTurns() + 1 }];
    bumpRevision(state);
    // Read first, so the answer is remembered before the date passes.
    expect(connectedCities(state, 0)).toEqual([]);
    for (const player of state.players) {
      expect(applyCommand(state, { type: 'endTurn', playerId: player.id }).ok).toBe(true);
    }
    expect(partner.posts).toEqual([{ by: 0, since: state.turn - postTermTurns() }]);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([partner.id]);
  });

  it('connects a captured town at once when it already holds your established post', () => {
    const { state } = tradeWorld();
    const theirs = foundCityAt(state, 1, at(state, 7, 0));
    writeEstablishedPost(state, theirs, 0);
    bumpRevision(state);
    expect(connectedCities(state, 0)).toEqual([]);
    theirs.ownerId = 0;
    theirs.captured = true;
    bumpRevision(state);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([theirs.id]);
  });

  it('stays through a blockade, which stops only the gold of the post', () => {
    const { state, partner } = seaWorld();
    partner.population = 8;
    writeEstablishedPost(state, partner, 0);
    bumpRevision(state);
    const line = () => explainEmpireGold(state, 0).find((entry) => entry.source.startsWith('Connected towns'));
    const connection = connectedCities(state, 0)[0]!.gold;
    expect(line()!.gold).toBe(connection + postGold(state, partner, 0));
    createUnit(state, 1, 'warGalley', 11, 4);
    bumpRevision(state);
    expect(postGold(state, partner, 0)).toBe(0);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([partner.id]);
    expect(line()).toMatchObject({ source: 'Connected towns · 1 town', gold: connection });
  });

  it('follows the capital: the new capital leaves the list and the old one needs a post', () => {
    const { state, home, partner } = tradeWorld();
    const third = foundCityAt(state, 0, at(state, 3, 0));
    writeEstablishedPost(state, partner, 0);
    writeEstablishedPost(state, third, 0);
    bumpRevision(state);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([partner.id, third.id]);

    // `capitalCityOf` is the oldest city the empire *founded*: mark the palace
    // captured and the next town is the capital. The capital pays no connection
    // gold, and the old capital holds no trading post.
    home.captured = true;
    bumpRevision(state);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([third.id]);
  });

  it('is banked once per player by the yield phase', () => {
    const { state, partner } = tradeWorld();
    partner.population = 8;
    writeEstablishedPost(state, partner, 0);
    pave(state, 4, 3, 10);
    // Nine citizens stand three points under the palace's happiness, and below
    // zero each point now takes a share of the empire's gold (the ruling of
    // 2026-11-25). The subject is the connection's fold, so the meter is even.
    evenMeter(state, 0, 'happiness');
    const player = state.players[0]!;
    const before = player.gold;
    const expected = explainEmpireGold(state, 0).reduce((sum, line) => sum + line.gold, 0);
    resolve(state);
    // The cities' own gold is in there too, so the assertion is that trade's
    // line moved the treasury by exactly its fold on top of them.
    const cities = state.cities
      .filter((city) => city.ownerId === 0)
      .reduce((sum, city) => sum + foldCity(state, city, [], city.queue[0]).gold, 0);
    expect(player.gold - before).toBe(cities + expected);
  });
});

// --- plunder ----------------------------------------------------------------

describe('plundering a caravan', () => {
  it('destroys it and pays the killer’s nearest city', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    trader.col = 6;

    const theirs = foundCityAt(state, 1, at(state, 6, 7));
    const raider = createUnit(state, 1, 'warrior', 6, 5);
    const player = state.players[1]!;
    const goldBefore = player.gold;
    const foodBefore = theirs.foodBasket;
    const popBefore = theirs.population;
    const hammersBefore = theirs.hammerBasket;

    const result = applyCombat(state, raider.id, { col: 6, row: 4 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.outcome.capturedUnitId).toBeNull();
    expect(result.outcome.killed.map((fallen) => fallen.id)).toEqual([trader.id]);
    expect(unitById(state, trader.id)).toBeUndefined();

    const plunder = result.outcome.plundered!;
    expect(plunder.fromOwnerId).toBe(0);
    expect(plunder.gold).toBe(TRADE.pillageBounty.gold);
    expect(plunder.cityName).toBe(theirs.name);
    expect(player.gold - goldBefore).toBe(TRADE.pillageBounty.gold);
    // The food is asked of the *bucket*, not of the basket: a plundered
    // caravan's provisions go through `settleGrowthWindfall`, and since the
    // growth curve came down on 2026-08-28 ten food is exactly a size-1 town's
    // whole threshold — so the honest reading of "the bounty landed" is the
    // basket's rise plus whatever a citizen cost, which is the register entry
    // this path has always gone through.
    const foodLanded =
      theirs.foodBasket - foodBefore +
      (theirs.population > popBefore ? growthThreshold(popBefore) : 0);
    expect(foodLanded).toBe(TRADE.pillageBounty.food);
    expect(theirs.hammerBasket - hammersBefore).toBe(TRADE.pillageBounty.production);
    // The route died with the piece: nothing to expire, nothing to clean up.
    expect(usedRouteSlots(state, 0)).toBe(0);
  });

  it('captures an unladen trader like any other civilian', () => {
    const { state } = tradeWorld();
    const idle = createUnit(state, 0, 'trader', 6, 4);
    createUnit(state, 1, 'warrior', 6, 5);
    const raider = state.units[state.units.length - 1]!;
    const result = applyCombat(state, raider.id, { col: 6, row: 4 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.outcome.capturedUnitId).toBe(idle.id);
    expect(result.outcome.plundered).toBeNull();
    expect(unitById(state, idle.id)?.ownerId).toBe(1);
  });

  it('is taken by the wild too, which has nowhere to put the goods', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    trader.col = 6;
    state.players[1]!.barbarian = true;
    const raider = createUnit(state, 1, 'warrior', 6, 5);

    const result = applyCombat(state, raider.id, { col: 6, row: 4 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(unitById(state, trader.id)).toBeUndefined();
    const plunder = result.outcome.plundered!;
    expect(plunder.cityName).toBeNull();
    expect(plunder.food).toBe(0);
    expect(plunder.production).toBe(0);
    expect(plunder.warning).toBe('no city to receive the goods');
  });

  /**
   * **The ordinary way a cart is taken**: a caravan is stacking-free and has no
   * defence, so a piece that walks onto its hex plunders it with no blow struck
   * — `arriveOnTile`, not `applyCombat`. Nothing on that path told the owner
   * anything at all until the ruling of 2026-09-17, because the report carried
   * only the raider's spoils.
   */
  it('names the owner and the dead route when a piece walks onto the cart', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    trader.col = 6;

    const theirs = foundCityAt(state, 1, at(state, 6, 7));
    const raider = createUnit(state, 1, 'warrior', 6, 4);
    const goldBefore = state.players[1]!.gold;

    const report = arriveOnTile(state, raider, at(state, 6, 4));
    expect(report.captured).toEqual([]);
    expect(report.plundered).toHaveLength(1);
    const plunder = report.plundered[0]!;
    // Who lost it, and what they lost — the two facts the owner's client cannot
    // look up afterwards, because the cart is off the board and the route was
    // the cart.
    expect(plunder.fromOwnerId).toBe(0);
    expect(plunder.toCityId).toBe(partner.id);
    expect(plunder.at).toEqual({ col: 6, row: 4 });
    // And the goods bank exactly as a blow's do.
    expect(plunder.cityName).toBe(theirs.name);
    expect(state.players[1]!.gold - goldBefore).toBe(TRADE.pillageBounty.gold);
    expect(unitById(state, trader.id)).toBeUndefined();
    expect(usedRouteSlots(state, 0)).toBe(0);
  });

  it('names the loss the same way when the wild walks onto it', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    trader.col = 6;
    state.players[1]!.barbarian = true;
    const raider = createUnit(state, 1, 'warrior', 6, 4);

    const plunder = arriveOnTile(state, raider, at(state, 6, 4)).plundered[0]!;
    // The wild has nowhere to carry the goods and says so — and the *loss* is
    // named all the same, which is the half that is the owner's.
    expect(plunder.cityName).toBeNull();
    expect(plunder.warning).toBe('no city to receive the goods');
    expect(plunder.fromOwnerId).toBe(0);
    expect(plunder.toCityId).toBe(partner.id);
  });

  /**
   * **A report is not a fact about the world.** What the owner needs in order
   * to name their loss is carried out on `TraderPlunder` and written nowhere
   * else, so the two boards a replay produces cannot differ because of it —
   * determinism is sacred, and a field added to say something to a player must
   * not be able to change what the seeds decide.
   */
  it('replays identically, and leaves nothing of the report on the board', () => {
    const plundered = (): GameState => {
      const { state, home, partner, trader } = tradeWorld();
      expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
      trader.col = 6;
      foundCityAt(state, 1, at(state, 6, 7));
      const raider = createUnit(state, 1, 'warrior', 6, 4);
      arriveOnTile(state, raider, at(state, 6, 4));
      return state;
    };
    const once = JSON.stringify(plundered());
    expect(once).toBe(JSON.stringify(plundered()));
    expect(once).not.toContain('toCityId');
  });

  it('never reaches captureUnit, and the exception lives on the occasion', () => {
    const modules = import.meta.glob('../../src/sim/{arrival,combat,state}.ts', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const text = (name: string): string =>
      Object.entries(modules).find(([path]) => path.endsWith(`/${name}.ts`))![1];
    // Both occasions ask `trades` before they hand anything over…
    expect(text('arrival')).toMatch(/trades\(otherDef\)/);
    expect(text('combat')).toMatch(/plundersUnit/);
    // …and the change of hands itself has never heard of routes.
    const capture = text('state');
    const body = capture.slice(capture.indexOf('export function captureUnit('));
    expect(body.slice(0, body.indexOf('\n}'))).not.toMatch(/trade|trades\(/);
  });
});

// --- the attack command's own plunder news ----------------------------------

describe("the attack command's plunder news", () => {
  it('carries the plunder figures on an ordered attack that kills a laden trader', () => {
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    trader.col = 6;

    const theirs = foundCityAt(state, 1, at(state, 6, 7));
    const raider = createUnit(state, 1, 'warrior', 6, 5);

    const result = applyCommand(state, {
      type: 'attack',
      playerId: 1,
      unitId: raider.id,
      target: { col: 6, row: 4 },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.combats).toHaveLength(1);
    const plunder = result.combats![0]!.plundered!;
    expect(plunder.fromOwnerId).toBe(0);
    expect(plunder.gold).toBe(TRADE.pillageBounty.gold);
    expect(plunder.cityName).toBe(theirs.name);
  });

  it('reports no plunder on an ordered attack that kills an ordinary unit', () => {
    const state = bareState(16, 9);
    const attacker = createUnit(state, 0, 'swordsman', 4, 4);
    const doomed = createUnit(state, 1, 'warrior', 5, 4);
    doomed.hp = 3;

    const result = applyCommand(state, {
      type: 'attack',
      playerId: 0,
      unitId: attacker.id,
      target: { col: 5, row: 4 },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(unitById(state, doomed.id)).toBeUndefined();
    expect(result.combats).toBeUndefined();
  });
});


// --- Rule input 1 -----------------------------------------------------

/**
 * The doctrine's road, re-ruled by the user on 2026-08-28: *"add roads if there
 * is a viable path (no limit to road length); the roads are maintenance-free; if
 * no road can be added, the road doesn't appear and the city is not considered
 * connected."*
 *
 * Three claims, and they fail for different reasons, so they are three tests:
 * the survey is a **path** (a strait is fatal, not a gap), what it lays is
 * **free** (`Tile.roadFree`, and `roadsBuiltBy` is its one reader), and the mark
 * is **whoever got there first** (`layRoad` never repaves, in either direction).
 *
 * It lives in this file rather than beside the other Statecraft riders because
 * every one of those claims is about a *road*, and the road — what it costs, who
 * pays for it, and what it connects — is `trade.ts`'s.
 */
describe("Rule input 1", () => {
  /**
   * A cylinder cut into two by two full columns of **coast**.
   *
   * Two walls and not one, because the map wraps east to west: a single line of
   * water leaves the far side of the world as a way round. Coast rather than
   * ocean is the load-bearing choice — `bareState` hands every seat Sailing, so
   * a caravan of this empire *could* embark across it, and the road may not.
   */
  function splitWorld(): GameState {
    const state = bareState(16, 9);
    for (let row = 0; row < 9; row++) {
      at(state, 7, row).terrain = 'coast';
      at(state, 15, row).terrain = 'coast';
    }
    return state;
  }

  /** Player 0 with the doctrine, and a capital at (3, 4). */
  function realm(state: GameState): City {
    const capital = foundCityAt(state, 0, at(state, 3, 4));
    playerById(state, 0)!.statecraft.doctrines.push('theApoikia');
    bumpRevision(state);
    return capital;
  }

  it('lays the whole path when there is one, and marks every hex free', () => {
    const state = bareState(16, 9);
    const capital = realm(state);
    const town = foundCityAt(state, 0, at(state, 10, 4));

    // Seven steps west along row 4, the last of them the capital's own gates.
    // Every hex of the path, not the hexes a straight line happened to cross.
    for (let col = 4; col <= 9; col++) {
      const tile = at(state, col, 4);
      expect(tile.road, `(${col}, 4)`).toBe(0);
      expect(tile.roadFree, `(${col}, 4)`).toBe(true);
    }
    expect(at(state, capital.col, capital.row).roadFree).toBe(true);

    // The road does not connect the town: this row gives no trading post.
    expect(connectedCities(state, 0)).toEqual([]);
    expect(town.posts).toBeUndefined();
  });

  it('lays nothing across a strait, and the town is simply not connected', () => {
    const state = splitWorld();
    realm(state);
    const marooned = foundCityAt(state, 0, at(state, 11, 4));

    expect(state.map.tiles.some((tile) => tile.road !== undefined)).toBe(false);
    expect(connectedCities(state, 0)).toEqual([]);

    // And the refusal is the *road's*, not the map's: a caravan of this empire
    // holds Sailing and would have crossed. `layFoundingRoad` surveys with
    // `embarks: false`, which is the whole of why the strait is fatal.
    const swimmer = createUnit(state, 0, 'trader', marooned.col, marooned.row);
    const goal = at(state, 3, 4);
    expect(findPath(state, swimmer, goal)).not.toBeNull();
    expect(findPath(state, swimmer, goal, { def: unitDef('trader'), embarks: false, naval: false, ocean: false, full: unitDef('trader').movement })).toBeNull();
  });

  it('is free of maintenance, and the ledger charges only the roads that are not', () => {
    const state = bareState(16, 9);
    realm(state);
    foundCityAt(state, 0, at(state, 10, 4));
    // Seven decreed hexes on the board, and not one of them is billed.
    expect(state.map.tiles.filter((tile) => tile.roadFree === true).length).toBe(7);
    expect(roadsBuiltBy(state, 0)).toBe(0);
    expect(explainEmpireGold(state, 0).some((line) => /Road maintenance/.test(line.source))).toBe(
      false,
    );

    // Eight worn hexes somewhere else, and the line counts those and only those.
    pave(state, 7, 0, 7);
    expect(roadsBuiltBy(state, 0)).toBe(8);
    const line = explainEmpireGold(state, 0).find((entry) => /Road maintenance/.test(entry.source));
    expect(line?.source).toBe('Road maintenance · 8 hexes');
    expect(line?.gold).toBe(-Math.floor(8 / TRADE.roadsPerMaintenance));
  });

  it('keeps the free mark when a caravan later walks the same hex', () => {
    const state = bareState(16, 9);
    realm(state);
    foundCityAt(state, 0, at(state, 10, 4));
    const decreed = at(state, 6, 4);

    // `layRoad` refuses to repave, so the second comer writes neither field —
    // which is what makes the mark "whoever got there first" rather than
    // "whoever asked last". Nobody's bill changes.
    expect(layRoad(decreed, 1)).toBe(false);
    expect(decreed.road).toBe(0);
    expect(decreed.roadFree).toBe(true);
    expect(roadsBuiltBy(state, 0)).toBe(0);
    expect(roadsBuiltBy(state, 1)).toBe(0);

    // And the other direction: a worn road a decree draws through stays worn.
    const worn = at(state, 6, 6);
    expect(layRoad(worn, 0)).toBe(true);
    expect(layRoad(worn, 0, true)).toBe(false);
    expect(worn.roadFree).toBeUndefined();
    expect(roadsBuiltBy(state, 0)).toBe(1);
  });

  it('loses the free mark with the road a raider tears up', () => {
    const state = bareState(16, 9);
    realm(state);
    foundCityAt(state, 0, at(state, 10, 4));
    const decreed = at(state, 6, 4);
    const raider = createUnit(state, 1, 'swordsman', 6, 4);

    pillageAt(state, raider, decreed);
    expect(decreed.road).toBeUndefined();
    // Left behind, it would be a maintenance exemption sitting on bare ground
    // for the next caravan to inherit.
    expect(decreed.roadFree).toBeUndefined();
  });
});

// --- determinism ------------------------------------------------------------

describe('trade in the log', () => {
  function config(): GameConfig {
    return {
      seed: 71,
      sizeName: 'duel',
      players: [
        { name: 'A', color: '#a00', isHuman: true },
        { name: 'B', color: '#00a', isHuman: true },
      ],
    };
  }

  it('refuses the command the old build wrote, rather than half-applying it', () => {
    const { state, home, partner, trader } = tradeWorld();
    const before = snapshotState(state);
    const stale = {
      type: 'sendTrader',
      playerId: 0,
      unitId: trader.id,
      cityId: partner.id,
    } as unknown as Command;

    const result = applyCommand(state, stale);
    expect(result.ok).toBe(false);
    expect(snapshotState(state)).toBe(before);
    // And the verb that replaced it is accepted against the same board.
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
  });

  it('replays a game with two routes byte-for-byte', () => {
    // The world these commands are issued against is built directly, because
    // founding a city is not a command a caravan test wants in its log. What
    // has to reproduce is the *log*, applied to the state it was written
    // against — which is exactly what a save's `{config, log}` promises one
    // level up.
    const game: Game = { config: createGame(config()).config, state: bareState(16, 9), log: [] };
    const state = game.state;
    const home = foundCityAt(state, 0, at(state, 3, 4));
    const partner = foundCityAt(state, 0, at(state, 10, 4));
    const north = foundCityAt(state, 0, at(state, 3, 0));
    home.buildings.push('market');
    bumpRevision(state);
    north.buildings.push('market');
    bumpRevision(state);
    // Two caravans and two different pairs. Neither is standing where it sets
    // out from — the teleport is part of what has to replay byte-for-byte.
    const first = createUnit(state, 0, 'trader', 6, 6);
    const second = createUnit(state, 0, 'trader', 7, 2);
    const before = snapshotState(state);

    expect(dispatch(game, send(0, first.id, home.id, partner.id)).ok).toBe(true);
    expect(dispatch(game, send(0, second.id, north.id, partner.id)).ok).toBe(true);
    for (let turn = 0; turn < 6; turn++) {
      dispatch(game, { type: 'endTurn', playerId: 0 });
      dispatch(game, { type: 'endTurn', playerId: 1 });
    }
    const after = snapshotState(game.state);
    // Roads were laid, and both caravans are still carrying their routes.
    expect(roadsBuiltBy(game.state, 0)).toBeGreaterThan(0);
    expect(usedRouteSlots(game.state, 0)).toBe(2);

    const replayed = JSON.parse(before) as GameState;
    for (const command of game.log) {
      const result = applyCommand(replayed, command);
      expect(result.ok, JSON.stringify(command)).toBe(true);
    }
    expect(snapshotState(replayed)).toBe(after);

    // And the ordinary save round-trip still parses with routes in the log.
    expect((JSON.parse(saveGame(game)) as { schemaVersion: number }).schemaVersion).toBe(
      SCHEMA_VERSION,
    );
  });

  it("replays a founding under Rule input 1 byte-for-byte", () => {
    // The doctrine is pushed onto the seat before the snapshot, exactly as the
    // two-route replay above builds its world before its log: what has to
    // reproduce is the *log* applied to the state it was written against.
    const game: Game = { config: createGame(config()).config, state: bareState(16, 9), log: [] };
    const state = game.state;
    foundCityAt(state, 0, at(state, 3, 4));
    playerById(state, 0)!.statecraft.doctrines.push('theApoikia');
    bumpRevision(state);
    const settler = createUnit(state, 0, 'settler', 10, 4);
    const before = snapshotState(state);

    expect(
      dispatch(game, { type: 'foundCity', playerId: 0, settlerUnitId: settler.id }).ok,
    ).toBe(true);
    const after = snapshotState(game.state);
    expect(game.state.map.tiles.filter((tile) => tile.roadFree === true).length).toBe(7);

    const replayed = JSON.parse(before) as GameState;
    for (const command of game.log) {
      expect(applyCommand(replayed, command).ok, JSON.stringify(command)).toBe(true);
    }
    expect(snapshotState(replayed)).toBe(after);
  });
});

// --- The Imperial Post ------------------------------------------------------

/**
 * The tree pass of 2026-08-30's one change to this ledger: a technology that
 * keeps a town's own roads for nothing.
 *
 * It is a clause on the **count** and not on the price, which is what keeps
 * `explainEmpireGold` four lines: the road line prints the number it is charging
 * on, so a count that included hexes nobody is billed for would be a line whose
 * own figure did not explain it — `Tile.roadFree`'s argument, one occasion over.
 */
describe('The Imperial Post', () => {
  /**
   * Puts one node in a seat's hand.
   *
   * Satrapies carried two road rules in turn. The free roads (`freeCityRoads`)
   * left it in the user's tree pass of 2026-09-10 (`docs/flags.md` (uuu) mark
   * 10), as a nerf to wide, and the further coin for a joined town left it in
   * batch TT1 (`docs/flags.md` (iiiiiii)). `freeCityRoads` is now one of the
   * handful of `BehaviorRuleId`s with no live row naming it. The verb that reads
   * it is untouched and is still tested, below, by hanging the clause on a row
   * for the length of the test.
   */
  function learn(state: GameState, playerId: number, id: TechId): void {
    const player = state.players[playerId]!;
    if (!player.techsResearched.includes(id)) player.techsResearched.push(id);
    bumpRevision(state);
  }

  it('keeps the roads near a town, and charges the ones out in the country', () => {
    const { state, home, partner, trader } = tradeWorld();
    applyCommand(state, send(0, trader.id, home.id, partner.id));
    runUntil(state, () => trader.col === partner.col && trader.row === partner.row);
    runUntil(state, () => trader.col === home.col && trader.row === home.row);
    const charged = roadsBuiltBy(state, 0);
    expect(charged).toBeGreaterThan(0);

    // **The clause is hung on a row for the length of the test**, because no
    // live row carries it since the tree pass took it off Satrapies. What is
    // under test is `roadsBuiltBy`'s reading of the rule, and that reading is
    // exactly as live as it ever was — which is the whole reason the rule is
    // kept rather than deleted with the card that used to say it.
    //
    // Hung on Code of Laws, a node that still carries an authored array of
    // rules, and hung **in place** rather than by swapping the array:
    // `anyCardDef` (`statecraft/evaluator.ts`) memoises the row it is first
    // asked for, and with the workers keeping their module graph between files
    // (`vite.config.ts`, `isolate: false`) a swapped-in array would be the one
    // the memo holds for every file after this one — the Compendium's bar test
    // saw Satrapies carrying a clause it does not (2026-09-10). Pushing onto the
    // authored array and splicing it back out leaves every holder of the
    // reference reading the row as written. A node with no array at all would
    // be memoised with an empty one the test could not reach, which is why
    // Satrapies stopped being the host when batch TT1 emptied it.
    const def = techDef('kingship');
    const authored = def.effects!;
    const before = authored.length;
    try {
      authored.push({ kind: 'rule', rule: 'freeCityRoads' });
      learn(state, 0, 'kingship');
      const posted = roadsBuiltBy(state, 0);
      // Both towns are on row 4 and the road runs between them, so the reach of
      // three hexes covers the whole of it: the empire pays nothing.
      expect(posted).toBeLessThan(charged);
      expect(explainEmpireGold(state, 0).some((line) => /Road maintenance/.test(line.source))).toBe(
        false,
      );

      // A hex out of reach of every town is charged exactly as before — the rule
      // is about *where* a road is, never about who researched what.
      const far = at(state, 3, 0);
      far.road = 0;
      expect(roadsBuiltBy(state, 0)).toBe(posted + 1);
    } finally {
      authored.splice(before);
      bumpRevision(state);
    }
  });

  it('no longer keeps a wide empire\u2019s roads for nothing', () => {
    // The nerf itself, read off the data: Satrapies is the only row that ever
    // said `freeCityRoads`, and it does not say it any more.
    for (const id of TECH_IDS) {
      expect(
        (techDef(id).effects ?? []).some(
          (effect) => effect.kind === 'rule' && effect.rule === 'freeCityRoads',
        ),
        id,
      ).toBe(false);
    }
    // And the deferred half went with it: the row promises nothing it cannot pay.
    expect(techDef('theImperialPost').deferred).toBeUndefined();
  });

  it('pays no further coin for a connected city (batch TT1)', () => {
    // Satrapies' coin for each joined town was cut (`docs/flags.md` (iiiiiii)).
    // The connection line itself still pays, and holding the node moves it by
    // nothing.
    const { state, home, partner, trader } = tradeWorld();
    applyCommand(state, send(0, trader.id, home.id, partner.id));
    runUntil(state, () => trader.col === partner.col && trader.row === partner.row);
    runUntil(state, () => trader.col === home.col && trader.row === home.row);
    writeEstablishedPost(state, partner, 0);
    partner.population = 6;
    bumpRevision(state);
    const line = (): number =>
      explainEmpireGold(state, 0).find((entry) => /Connected towns/.test(entry.source))?.gold ?? 0;
    const before = line();
    expect(before).toBeGreaterThan(0);
    learn(state, 0, 'theImperialPost');
    expect(line()).toBe(before);
    expect(techDef('theImperialPost').effects).toBeUndefined();
  });
});

// --- a route that ends abroad -----------------------------------------------

/**
 * The user's ruling of 2026-09-03, and the sixth separable claim this file
 * defends: **a route may end in another empire's town**, and what it pays is a
 * different table paid to two different empires.
 *
 * Four things can be quietly wrong about it and each fails for its own reason:
 *
 *   1. **the gate is two questions** — at peace, and met — and every other
 *      clause of `routeStartable` is asked of a foreign pair unchanged;
 *   2. **the pay is flat** — no building line reaches it, the sender takes the
 *      science, the culture and the coin, the host takes one coin;
 *   3. **the two halves land in two different empires' books**;
 *   4. **war ends it**, by the broom the declaration already swings.
 */
function foreignWorld(met = true): {
  state: GameState;
  home: City;
  partner: City;
  trader: Unit;
} {
  const state = bareState(16, 9);
  // At peace, and with no truce either: `closeWar` would write one, and a truce
  // refuses the declaration the last test in this block has to make. The war
  // register is emptied directly for the same reason `bareState` fills it
  // directly — this file's subject is the caravan, and `war.test.ts` owns the
  // verbs.
  state.wars = [];
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const partner = foundCityAt(state, 1, at(state, 10, 4));
  home.buildings.push('market');
  bumpRevision(state);
  const trader = createUnit(state, 0, 'trader', 3, 4);
  // **Met**, by the one clause that needs no paper: a piece of theirs standing
  // where this seat can see it. A worker rather than a warrior, so nothing
  // about the caravan's march is priced by a picket.
  //
  // The unmet half is the chart wiped instead: `bareState` builds its board
  // after the seats are seated, so every hex reads as explored and the fourth
  // clause of `hasMetSeat` ("their border on your chart") answers yes for a
  // pair that has never laid eyes on each other. Recomputing the fog from cold
  // is the honest way to say "nobody has been anywhere yet".
  if (met) createUnit(state, 1, 'worker', 3, 3);
  else resetVisibility(state);
  return { state, home, partner, trader };
}

describe('international routes', () => {
  it('refuses a partner at war and a partner nobody has met, byte-identically', () => {
    const atWarWorld = foreignWorld();
    openWar(atWarWorld.state, 0, 1);
    expect(hasMetSeat(atWarWorld.state, 0, 1)).toBe(true);
    expect(
      routeStartable(atWarWorld.state, 0, atWarWorld.home.id, atWarWorld.partner.id),
    ).toBe('You are at war with B');

    const unmet = foreignWorld(false);
    expect(hasMetSeat(unmet.state, 0, 1)).toBe(false);
    expect(routeStartable(unmet.state, 0, unmet.home.id, unmet.partner.id)).toBe(
      'You have not met B',
    );

    // Both refusals leave the board exactly as they found it — the gate's own
    // contract, asked through the reducer rather than through the reader.
    for (const world of [atWarWorld, unmet]) {
      const before = snapshotState(world.state);
      const result = applyCommand(
        world.state,
        send(0, world.trader.id, world.home.id, world.partner.id),
      );
      expect(result.ok).toBe(false);
      expect(snapshotState(world.state)).toBe(before);
    }
  });

  it('takes a foreign partner at peace with an empire this seat has met', () => {
    const { state, home, partner, trader } = foreignWorld();
    expect(routeStartable(state, 0, home.id, partner.id)).toBeNull();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect(trader.trade?.to).toBe(partner.id);
    expect(routeIsInternational(home, partner)).toBe(true);
    // **A caravan trades at the gates**: the leg ends on the partner's doorstep,
    // because a foreign city hex is closed to a march and always was.
    const last = trader.path?.[trader.path.length - 1];
    expect(last).toBeDefined();
    expect(last).not.toEqual({ col: partner.col, row: partner.row });
    runUntil(state, () => routeArrived(state, trader, partner), 12);
    // And having arrived, the shuttle turns it round rather than leaving it
    // waiting to be somewhere it may not stand.
    resolve(state);
    expect(trader.trade?.outbound).toBe(false);
  });

  it('pays the sender a flat trade and the host one coin, off no buildings at all', () => {
    const { state, home, partner, trader } = foreignWorld();
    home.population = 12;
    partner.population = 10;
    // Four buildings that would have paid a domestic route two food and two
    // hammers. A foreign library is not yours to harvest: not one of them
    // reaches either fold.
    home.buildings.push('granary', 'library', 'workshop', 'barracks');
    bumpRevision(state);
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);

    const mine = explainRouteSenderYield(state, trader);
    expect(mine.map((entry) => entry.source)).toEqual([
      `Caravan to ${partner.name} · a foreign market`,
      `Caravan to ${partner.name} · 22 people`,
    ]);
    // +1🔬 +1🎭 +2💰 flat, and a further coin per ten people across the two
    // markets — 22 of them, so two.
    expect(foldRouteYield(mine)).toEqual({
      food: 0,
      production: 0,
      gold: 4,
      science: 1,
      culture: 1,
      faith: 0,
    });

    const theirs = explainRouteYield(state, trader);
    expect(theirs.map((entry) => entry.source)).toEqual([
      `Caravan from ${home.name} · a foreign market`,
    ]);
    expect(foldRouteYield(theirs)).toEqual({
      food: 0,
      production: 0,
      gold: 1,
      science: 0,
      culture: 0,
      faith: 0,
    });
    // The preview and the paying caravan are one implementation, abroad as at
    // home.
    expect(explainRouteSenderYieldBetween(state, home, partner)).toEqual(mine);
    expect(explainRouteYieldBetween(state, home, partner)).toEqual(theirs);
    // And a domestic route pays no sender line at all — the fold is empty
    // rather than zeroed, so nothing prints a row that says nothing.
    expect(explainRouteSenderYieldBetween(state, home, home)).toEqual([]);
  });

  it('banks the sender’s half in the sender’s books and the host’s coin in the host’s town', () => {
    // Two identical worlds, one of which sends the caravan: the difference
    // between them after one resolution *is* what the route paid, which is the
    // only way to read a banking claim without re-deriving the whole phase.
    // One resolution, deliberately: the caravan lays at most two hexes of road
    // in it and road maintenance is a coin per four, so the treasuries are
    // otherwise identical.
    const sent = foreignWorld();
    const idle = foreignWorld();
    for (const world of [sent, idle]) {
      world.home.population = 12;
      world.partner.population = 10;
      // Both seats stand under zero happiness at these sizes, and each point
      // below zero now takes a share of what the route pays (the ruling of
      // 2026-11-25). The subject is the route's two halves, so both are even.
      evenMeter(world.state, 0, 'happiness');
      evenMeter(world.state, 1, 'happiness');
    }
    expect(
      applyCommand(sent.state, send(0, sent.trader.id, sent.home.id, sent.partner.id)).ok,
    ).toBe(true);

    const purse = (state: GameState, id: number): { gold: number; science: number; culture: number } => {
      const player = playerById(state, id)!;
      return { gold: player.gold, science: player.sciencePool, culture: player.culturePool };
    };
    resolve(sent.state);
    resolve(idle.state);

    const mine = purse(sent.state, 0);
    const control = purse(idle.state, 0);
    expect(mine.science - control.science).toBe(1);
    expect(mine.culture - control.culture).toBe(1);
    expect(mine.gold - control.gold).toBe(4);
    // The host's coin lands in the host's *town*, so it reaches the host's
    // treasury through that town's own fold and nowhere else.
    expect(cityRouteYields(sent.state, sent.partner).map((entry) => entry.gold)).toEqual([1]);
    expect(purse(sent.state, 1).gold - purse(idle.state, 1).gold).toBe(1);
    expect(purse(sent.state, 1).science - purse(idle.state, 1).science).toBe(0);
  });

  it('ends when the two ends’ empires go to war, by the declaration’s own broom', () => {
    const { state, home, partner, trader } = foreignWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect(routeIsLive(state, trader)).toBe(true);

    const declared = applyCommand(state, { type: 'declareWar', playerId: 0, targetId: 1 });
    expect(declared.ok).toBe(true);
    // The route is gone from the piece — presence is the state — and the slot
    // it held is free again.
    expect(trader.trade).toBeUndefined();
    expect(usedRouteSlots(state, 0)).toBe(0);
    // And the pair is refused now, in the war's own words.
    expect(routeStartable(state, 0, home.id, partner.id)).toBe('You are at war with B');
  });

  it('stops paying the turn war is declared, before any broom reaches it', () => {
    // The broom is the tidying; `routeCities` is the rule. A route whose
    // partner is taken by an empire this one is fighting pays nobody, and no
    // sweep had to run for that to be true.
    const { state, home, partner, trader } = foreignWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    expect(explainRouteSenderYield(state, trader).length).toBeGreaterThan(0);
    openWar(state, 0, 1);
    expect(routeIsLive(state, trader)).toBe(false);
    expect(explainRouteSenderYield(state, trader)).toEqual([]);
    expect(cityRouteYields(state, partner)).toEqual([]);
  });

  it('replays a foreign route byte-for-byte', () => {
    const config: GameConfig = {
      seed: 71,
      sizeName: 'duel',
      players: [
        { name: 'A', color: '#a00', isHuman: true },
        { name: 'B', color: '#00a', isHuman: true },
      ],
    };
    const game: Game = { config: createGame(config).config, state: bareState(16, 9), log: [] };
    const state = game.state;
    state.wars = [];
    const home = foundCityAt(state, 0, at(state, 3, 4));
    const partner = foundCityAt(state, 1, at(state, 10, 4));
    home.buildings.push('market');
    bumpRevision(state);
    const trader = createUnit(state, 0, 'trader', 6, 6);
    createUnit(state, 1, 'worker', 3, 3);
    const before = snapshotState(state);

    expect(dispatch(game, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    for (let turn = 0; turn < 6; turn++) {
      dispatch(game, { type: 'endTurn', playerId: 0 });
      dispatch(game, { type: 'endTurn', playerId: 1 });
    }
    const after = snapshotState(game.state);
    expect(usedRouteSlots(game.state, 0)).toBe(1);

    const replayed = JSON.parse(before) as GameState;
    for (const command of game.log) {
      const result = applyCommand(replayed, command);
      expect(result.ok, JSON.stringify(command)).toBe(true);
    }
    expect(snapshotState(replayed)).toBe(after);
  });
});

// --- the two quiet voices ---------------------------------------------------

/**
 * **Every voice a `RouteYieldLine` carries reaches the books it is banked in.**
 *
 * The line grew `science` and `culture` with the international ruling of
 * 2026-09-03 and `explainCity` went on folding the three voices it was born with
 * until 2026-09-06 — so Rule input 2, a live common Order whose whole text is
 * *"+1 science and +1 culture on every trade route sent from a city with a
 * Market"*, computed its two figures, printed them in the trade panel, and paid
 * nothing at all on a domestic road.
 *
 * It is pinned at three depths on purpose, because the bug lived between them:
 * the **line** carries the voices, the destination's **quote** folds them, and
 * the resolution **banks** them. A test of any one of those alone would have
 * passed on the broken tree.
 */
describe('a route’s science and culture', () => {
  /** Puts an Order in a seat's hand and in a slot. Test scaffolding only. */
  function slotOrder(state: GameState, playerId: number, id: string): void {
    const sc = playerById(state, playerId)!.statecraft;
    if (!sc.orders.includes(id as never)) sc.orders.push(id as never);
    sc.slots.push({ card: id as never, sealedUntil: state.turn });
    bumpRevision(state);
  }

  /** A domestic route from the market town, with Rule input 2 slotted or not. */
  function ledgerWorld(withCard: boolean): {
    state: GameState;
    home: City;
    partner: City;
  } {
    const { state, home, partner, trader } = tradeWorld();
    if (withCard) slotOrder(state, 0, 'commerceOpenMarket');
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    return { state, home, partner };
  }

  it('reaches the destination’s own quote, voice for voice', () => {
    const plain = ledgerWorld(false);
    const carded = ledgerWorld(true);

    // 1. The **line**: the card's own figures, on the caravan, read off the
    //    origin's market exactly as the row says.
    const lines = cityRouteYields(carded.state, carded.partner);
    const paid = foldRouteYield(lines);
    expect(paid.science).toBe(1);
    expect(paid.culture).toBe(1);
    expect(foldRouteYield(cityRouteYields(plain.state, plain.partner)).science).toBe(0);

    // 2. The **quote**: the flats the town is priced on. Exact, because a flat
    //    is a flat — the percentages are a stage later and are the same on both
    //    boards.
    const before = explainCity(plain.state, plain.partner).flats;
    const after = explainCity(carded.state, carded.partner).flats;
    expect(after.science - before.science).toBe(1);
    expect(after.culture - before.culture).toBe(1);
    // And the three older voices are untouched by the change: this is two lines
    // added to a fold, not a fold rewritten.
    for (const key of ['food', 'production', 'gold'] as const) {
      expect(after[key] - before[key], key).toBe(0);
    }
  });

  it('is banked by the resolution, in the destination empire’s pools', () => {
    const plain = ledgerWorld(false);
    const carded = ledgerWorld(true);

    const pools = (state: GameState): { science: number; culture: number } => {
      const player = playerById(state, 0)!;
      return { science: player.sciencePool, culture: player.culturePool };
    };
    const opened = { plain: pools(plain.state), carded: pools(carded.state) };
    collectYields(plain.state);
    collectYields(carded.state);
    const banked = {
      plain: {
        science: pools(plain.state).science - opened.plain.science,
        culture: pools(plain.state).culture - opened.plain.culture,
      },
      carded: {
        science: pools(carded.state).science - opened.carded.science,
        culture: pools(carded.state).culture - opened.carded.culture,
      },
    };
    // Strictly more, rather than exactly one more: a flat rides the town's
    // percentages on its way into the pool (Entry XVII), which is the whole
    // point of folding it into the quote rather than adding it downstream.
    expect(banked.carded.science).toBeGreaterThan(banked.plain.science);
    expect(banked.carded.culture).toBeGreaterThan(banked.plain.culture);
    // And what the pool moved by is what the town was priced at, so the bank and
    // the panel cannot disagree.
    expect(banked.carded.science).toBe(
      foldCity(carded.state, carded.home).science +
        foldCity(carded.state, carded.partner).science,
    );
  });
});

// --- the gate asked once ----------------------------------------------------

/**
 * **One gate, one survey** — the user's ruling of 2026-09-15 (`docs/flags.md`
 * item (fffff): *"Could you do a performance pass on the trade route screen? it
 * seems to be slow again"*).
 *
 * The Trade screen's reading was buying the same answer three times for every
 * ordered pair — the modes, then the refusal's *sentence*, then the land leg
 * again to count the hexes a cart would pave — and two of the three were the
 * identical A*. `explainRouteGates` is the gate handing back what it already
 * measured, and `findPathToFirst` is the six doorsteps of a foreign partner
 * sharing one search's reachability proof instead of flooding the continent
 * apiece.
 *
 * Both are pure speed and **must** therefore be provably the same answer. Three
 * things could be quietly wrong and each fails here for its own reason:
 *
 *   1. a gate line's sentence drifting from `routeStartable`'s own;
 *   2. the survey handed out not being the leg the gate priced its range on;
 *   3. `findPathToFirst` returning a different doorstep — or a different route
 *      to the same one — than the loop it replaced.
 */
describe('the gate is asked once and hands back what it measured', () => {
  it('is `routeStartable` per mode, sentence for sentence', () => {
    for (const world of [tradeWorld(), seaWorld(), seaWorld(false), foreignWorld()]) {
      const { state, home, partner } = world;
      const gates = explainRouteGates(state, 0, home.id, partner.id);
      expect(gates.map((line) => line.mode)).toEqual([...ROUTE_MODES]);
      for (const line of gates) {
        expect(line.refusal).toBe(routeStartable(state, 0, home.id, partner.id, line.mode));
      }
      // And the modes on offer are the fold of it, which is what the interface
      // draws buttons from.
      expect(routeModesAvailable(state, 0, home.id, partner.id)).toEqual(
        gates.filter((line) => line.refusal === null).map((line) => line.mode),
      );
    }
  });

  it('hands out the very leg the range clause was measured on', () => {
    for (const world of [tradeWorld(), seaWorld(), foreignWorld()]) {
      const { state, home, partner } = world;
      const probe = caravanProbeFor(state, 0, home)!;
      for (const line of explainRouteGates(state, 0, home.id, partner.id)) {
        if (line.path === null) {
          expect(line.turns).toBeNull();
          continue;
        }
        // The path is `routeLegPath`'s, hex for hex…
        expect(line.path).toEqual(routeLegPath(state, probe, home, partner, line.mode));
        // …and the turns are `pathTurns` over it on a full purse, which is the
        // figure clause 5 compares against the range.
        const full = fullMovement(probe, state);
        expect(line.turns).toBe(
          pathTurns(state, probe, [...line.path], { left: full, refill: full }),
        );
      }
    }
  });

  it('reports the march of a pair it refused for distance', () => {
    // A row the Unavailable tab prints a distance on: the gate went all the way
    // to clause 5 and the survey it ran is worth keeping, refusal or not.
    const state = bareState(60, 9);
    const home = foundCityAt(state, 0, at(state, 2, 4));
    const far = foundCityAt(state, 0, at(state, 30, 4));
    home.buildings.push('market');
    bumpRevision(state);
    const land = explainRouteGates(state, 0, home.id, far.id).find(
      (line) => line.mode === 'land',
    )!;
    expect(land.refusal).toMatch(/turns away/);
    expect(land.path).not.toBeNull();
    expect(land.turns).toBeGreaterThan(routeRange(state, 0, home, far, 'land'));
  });

  it('a refusal taken before the survey carries no march at all', () => {
    // The slot clause returns before any ground is walked, which is the whole
    // reason this reading stays cheap on a board with every route running.
    const { state, home, partner, trader } = tradeWorld();
    expect(applyCommand(state, send(0, trader.id, home.id, partner.id)).ok).toBe(true);
    // Currency's slot (2026-11-27) is spent on the reverse leg.
    const back = createUnit(state, 0, 'trader', partner.col, partner.row);
    expect(applyCommand(state, send(0, back.id, partner.id, home.id)).ok).toBe(true);
    const second = foundCityAt(state, 0, at(state, 6, 7));
    bumpRevision(state);
    for (const line of explainRouteGates(state, 0, home.id, second.id)) {
      expect(line.refusal).toMatch(/trade routes are running/);
      expect(line.path).toBeNull();
      expect(line.turns).toBeNull();
    }
  });

  it('finds the same doorstep the loop found, and the same route to it', () => {
    // `findPathToFirst` against `findPath` in a loop, on the six doorsteps a
    // foreign partner is aimed at. Reachable: the same hexes in the same order.
    const { state, home, partner } = foreignWorld();
    const probe = caravanProbeFor(state, 0, home)!;
    const profile = routeProfile(state, probe, 'land', home, partner);
    const centre = getTileAt(state.map, partner.col, partner.row)!;
    const goals = tileNeighbors(state.map, centre);
    expect(goals.length).toBeGreaterThan(1);

    const loop = (): ReturnType<typeof findPath> => {
      for (const goal of goals) {
        const path = findPath(state, probe, goal, profile);
        if (path !== null) return path;
      }
      return null;
    };
    expect(findPathToFirst(state, probe, goals, profile)).toEqual(loop());

    // And unreachable: both answer nothing, which is the case the proof is for
    // — one flooded continent instead of six.
    const island = seaWorld(false);
    const far = caravanProbeFor(island.state, 0, island.home)!;
    const dry = routeProfile(island.state, far, 'land', island.home, island.partner);
    const centres = tileNeighbors(
      island.state.map,
      getTileAt(island.state.map, island.partner.col, island.partner.row)!,
    );
    expect(findPathToFirst(island.state, far, centres, dry)).toBeNull();
    for (const goal of centres) expect(findPath(island.state, far, goal, dry)).toBeNull();
  });
});

/**
 * **How far a caravan may be sent, and the two cards that move it** (batch C7).
 *
 * The range was one figure the gate read and no law could touch. Two Commerce
 * rows wanted it, and they wanted opposite things, so they are two shapes:
 *
 *   · Rule input 3 **lengthens** it — `CardRule`'s `seaRouteRange`, a
 *     percentage on the table's own figure, exactly as Venture Routes is a
 *     percentage on the term;
 *   · Rule input 4 **waives** it for a route to one town:
 *     `ActionRuleId`'s `postsWaiveRouteRange`, read as one more condition
 *     beside the clause it lifts, which is the shape three other live rows in
 *     that deck already use for a refusal.
 *
 * Rule input 3 is asked only of a sea route. The Admiralty asked only of
 * a sea route between two posts until Commerce batch T3, which widened it to
 * any route whose destination holds a paying post (the triage's reading 18;
 * `test/sim/decks/commerceRoutes.test.ts` checks a land route). Both leave
 * every other clause of the gate where it was. That second half is the part worth pinning: a waiver that
 * quietly admitted a pair with no lane between them, or one more caravan than
 * the seat had markets for, would be a much larger card than the one printed.
 */
describe('a route’s reach', () => {
  /** Puts an Order in a seat's hand and in a chair. Only a slotted row is law. */
  function slot(state: GameState, playerId: number, id: string): void {
    const sc = playerById(state, playerId)!.statecraft;
    if (!sc.orders.includes(id as never)) sc.orders.push(id as never);
    sc.slots.push({ card: id as never, sealedUntil: state.turn });
    bumpRevision(state);
  }

  it('is the table’s figure by land, and Rule input 3’s by sea', () => {
    const { state, home, partner } = seaWorld(false);
    const plain = TRADE.rangeTurns;
    expect(routeRange(state, 0, home, partner, 'land')).toBe(plain);
    expect(routeRange(state, 0, home, partner, 'sea')).toBe(plain);

    slot(state, 0, 'commerceSaltTithes');
    // The card's own printed words are three turns, and the row is a percentage
    // because that is what the shape takes — the two agree at the figure the
    // rules table holds, which is the bargain Venture Routes already made.
    expect(routeRange(state, 0, home, partner, 'sea')).toBe(plain + 3);
    // Nothing at all by land: the rule names the medium in its own id.
    expect(routeRange(state, 0, home, partner, 'land')).toBe(plain);
    // And a seat without the card is untouched, which is what makes this a law
    // rather than a change to the table.
    expect(routeRange(state, 1, home, partner, 'sea')).toBe(plain);
  });

  it('adds the trading posts’ turns after the share, so the card pays what it prints', () => {
    const { state, home, partner } = seaWorld(false);
    home.tradingPost = true;
    partner.tradingPost = true;
    const posts = TRADE.rangeTurns + TRADE.postRangeTurns * 2;
    expect(routeRange(state, 0, home, partner, 'sea')).toBe(posts);

    slot(state, 0, 'commerceSaltTithes');
    // Exactly three more, not three more *and* a share of the posts' six — the
    // difference between the card's own sentence and a quiet extra.
    expect(routeRange(state, 0, home, partner, 'sea')).toBe(posts + 3);
  });

  /**
   * Two of this seat's towns on opposite shores of one ocean, far enough apart
   * that the gate refuses the lane for distance alone. Everything else about
   * the pair is legal, which is what lets the waiver be tested on its own.
   *
   * The separation is measured across the **wrap**, which is the trap this
   * fixture fell into once: two towns near opposite edges of a narrow board are
   * neighbours the short way round, and the first draft of this world was
   * quietly in range.
   */
  function farSeaWorld(): { state: GameState; home: City; partner: City } {
    const state = bareState(60, 9);
    for (const tile of state.map.tiles) tile.terrain = 'coast';
    at(state, 2, 4).terrain = 'grassland';
    at(state, 32, 4).terrain = 'grassland';
    const home = foundCityAt(state, 0, at(state, 2, 4));
    const partner = foundCityAt(state, 0, at(state, 32, 4));
    home.buildings.push('market');
    bumpRevision(state);
    createUnit(state, 0, 'trader', 2, 4);
    return { state, home, partner };
  }

  it('refuses a lane that is simply too long, card or no card', () => {
    const { state, home, partner } = farSeaWorld();
    expect(routeStartable(state, 0, home.id, partner.id, 'sea')).toMatch(/turns away/);
    // The law alone is not enough: the post at the far end is half the
    // sentence.
    slot(state, 0, 'travellersLetters');
    expect(routeStartable(state, 0, home.id, partner.id, 'sea')).toMatch(/turns away/);
  });

  it('opens it once the destination holds a paying post of this empire’s', () => {
    const { state, home, partner } = farSeaWorld();
    slot(state, 0, 'travellersLetters');
    const ripe = state.turn - RULES.trade.postEstablishTurns;
    partner.posts = [{ by: 0, since: ripe }];
    bumpRevision(state);
    // The origin needs no post (Commerce batch T3).
    expect(routeStartable(state, 0, home.id, partner.id, 'sea')).toBeNull();

    // **The post must be at the far end.** A post at the origin alone does
    // not open the lane.
    partner.posts = [];
    home.posts = [{ by: 0, since: ripe }];
    bumpRevision(state);
    expect(routeStartable(state, 0, home.id, partner.id, 'sea')).toMatch(/turns away/);
  });

  it('waives the distance and nothing else', () => {
    const { state, home, partner } = farSeaWorld();
    slot(state, 0, 'travellersLetters');
    const ripe = state.turn - RULES.trade.postEstablishTurns;
    home.posts = [{ by: 0, since: ripe }];
    partner.posts = [{ by: 0, since: ripe }];
    bumpRevision(state);

    // By land, where this board has no lane at all: still refused, and refused
    // for the ground rather than for the distance.
    expect(routeStartable(state, 0, home.id, partner.id, 'land')).toMatch(/No road/);

    // And the slot table still binds. One market is one route, so the reverse
    // leg is refused for capacity with the waiver held and both posts standing.
    // Currency's route (2026-11-27) is taken away here so that the Market's is
    // the only one.
    const seat = playerById(state, 0)!;
    seat.techsResearched = seat.techsResearched.filter((id) => id !== 'currency');
    bumpRevision(state);
    expect(routeSlots(state, 0)).toBe(1);
    const trader = state.units.find((unit) => unit.ownerId === 0 && trades(unitDef(unit.type)))!;
    expect(
      applyCommand(state, {
        type: 'startRoute',
        playerId: 0,
        unitId: trader.id,
        fromCityId: home.id,
        toCityId: partner.id,
        mode: 'sea',
      }).ok,
    ).toBe(true);
    expect(routeStartable(state, 0, partner.id, home.id, 'sea')).toMatch(
      /trade routes are running/,
    );
  });
});

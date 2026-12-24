/**
 * Auto-explore: the standing order that aims itself (2026-08-30).
 *
 * Six properties, and they are the whole feature:
 *
 *   1. **The command validates like every other order** — a real seat, its own
 *      unit, a soldier or the scout, a value that changes something, the turn
 *      not yet ended — and a refusal leaves the state byte-identical (hard
 *      rule 1).
 *   2. **The target is the nearest revealing hex, ties by tile index** —
 *      `exploreTarget` is pure, deterministic, and bounded
 *      (`rules.explore.searchLimit`).
 *   3. **The march is an ordinary march, and it spends the whole allowance**
 *      ((gggg), 2026-09-10). The aim is a `path` walked by `advanceAlongPath`
 *      through `arriveOnTile` per step — so a ruin on the way is claimed
 *      exactly as any other walk would claim it, and a hex costs exactly what
 *      a player's own order pays for it — and the piece re-aims and walks
 *      again while it has points and somewhere to go.
 *   4. **An order is a recall.** Any other accepted command naming the unit
 *      clears the flag through `applyCommand`'s one seam, `cancelOrder`
 *      included — never a per-handler line.
 *   5. **An empty search ends the order with a report** — the flag survives a
 *      turn with no reachable target only by ending as
 *      `TurnReport.exploreEnded`, ridden out on the resolving `endTurn`.
 *   6. **A ranging piece stops blocking End Turn**, `sleeping`'s reading one
 *      flag over.
 *
 * Plus the two things every state change in this project owes: a log with two
 * auto-exploring seats replays to a byte-identical state, and twenty turns of
 * ranging at two seeds still arrive at the board they always arrived at — the
 * outcome pin a change made for speed has to get past.
 */

import { describe, expect, it } from 'vitest';

import { type Command, applyCommand } from '../../src/sim/commands';
import { dispatch, replay, snapshotState } from '../../src/sim/game';
import {
  autoExploreError,
  exploreSearch,
  exploreTarget,
  marchExplorers,
} from '../../src/sim/explore';
import { advanceAlongPath } from '../../src/sim/movement';
import { createMap, getTileAt, mapRange, tileHex, tileIndex, wrappedDistance } from '../../src/sim/map';
import { RULES } from '../../src/sim/rulesData';
import { type GameState, createUnit, bumpRevision } from '../../src/sim/state';
import { END_OF_TURN_PHASES } from '../../src/sim/turn';
import { isCombatant, isExplorer, unitDef } from '../../src/sim/unitData';
import { unitAwaitsOrders } from '../../src/sim/units';
import {
  EXPLORED,
  isExploredBy,
  recomputeVisibility,
  resetVisibility,
} from '../../src/sim/visibility';
import { firstBlocker } from '../../src/ui/turnBlockers';
import { createGame, newGame } from './newGameHelpers';

/**
 * A blank three-seat state on flat grassland — `sleep.test.ts`' fixture, for
 * the same reason: two empires and the wild, no roster in the way.
 */
function flatState(): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
    barbarians: true,
  });
  state.map = createMap({ width: 24, height: 12, terrain: 'grassland' });
  resetVisibility(state);
  state.units = [];
  state.cities = [];
  state.nextEntityId = 1;
  return state;
}

function clone(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

function explore(unitId: number, on = true, playerId = 0): Command {
  return { type: 'setAutoExplore', playerId, unitId, on };
}

/**
 * One number for a whole board — FNV-1a over `snapshotState`'s print, with the
 * print's own length beside it.
 *
 * A hash rather than the dump for the obvious reason (a state print is a
 * hundred and eighty kilobytes) and one less obvious: a literal nobody can read
 * is a literal nobody is tempted to repair by hand.
 */
function digest(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0') + ':' + text.length;
}

/** Every hex charted for this seat: an exploring search must come up empty. */
function markAllExplored(state: GameState, playerId: number): void {
  state.visibility[playerId]!.fill(EXPLORED);
}

/**
 * Resolves the turn the way the reducer does. Real seats only: the wild's
 * flag is auto-raised each turn (`clearTurnEnded`), so its `endTurn` would be
 * refused — the resolution fires on the last real seat's command, whose
 * result this returns.
 */
function endAllTurns(state: GameState) {
  let last: ReturnType<typeof applyCommand> | undefined;
  for (const player of state.players) {
    if (player.barbarian === true) continue;
    last = applyCommand(state, { type: 'endTurn', playerId: player.id });
    expect(last.ok).toBe(true);
  }
  return last!;
}

describe('the setAutoExplore command', () => {
  it('refuses a worker — a kind, never a name — byte-identically', () => {
    const state = flatState();
    const worker = createUnit(state, 0, 'worker', 5, 5);
    const before = clone(state);
    const result = applyCommand(state, explore(worker.id));
    expect(result.ok).toBe(false);
    expect(state).toEqual(before);
    // The gate is the sheet's gate: one rule, `autoExploreError`.
    expect(autoExploreError(worker)).not.toBeNull();
  });

  it('accepts the scout and the soldier alike', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    const warrior = createUnit(state, 0, 'warrior', 8, 5);
    expect(autoExploreError(scout)).toBeNull();
    expect(autoExploreError(warrior)).toBeNull();
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    expect(applyCommand(state, explore(warrior.id)).ok).toBe(true);
    expect(scout.autoExplore).toBe(true);
    expect(warrior.autoExplore).toBe(true);
  });

  it('refuses somebody else’s unit, a unit that does not exist, and a finished seat', () => {
    const state = flatState();
    const foreign = createUnit(state, 1, 'scout', 5, 5);
    const own = createUnit(state, 0, 'scout', 8, 5);
    const before = clone(state);
    expect(applyCommand(state, explore(foreign.id, true, 0)).ok).toBe(false);
    expect(applyCommand(state, explore(999)).ok).toBe(false);
    expect(state).toEqual(before);

    expect(applyCommand(state, { type: 'endTurn', playerId: 0 }).ok).toBe(true);
    const ended = clone(state);
    expect(applyCommand(state, explore(own.id)).ok).toBe(false);
    expect(state).toEqual(ended);
  });

  it('refuses a value that would change nothing, byte-identically', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    const before = clone(state);
    // Not exploring, told to stop: nothing to log.
    expect(applyCommand(state, explore(scout.id, false)).ok).toBe(false);
    expect(state).toEqual(before);
    // Already exploring, told again: the same refusal from the other side.
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    const ranging = clone(state);
    expect(applyCommand(state, explore(scout.id)).ok).toBe(false);
    expect(state).toEqual(ranging);
  });

  it('drops the path and the sleep, and aims this very turn', () => {
    const state = flatState();
    const warrior = createUnit(state, 0, 'warrior', 5, 5);
    // A standing order and (hand-set — no command can put a soldier to sleep)
    // the sleep flag: setting the ranging order must clear both, the path in
    // the handler and the sleep through `orderedUnitId`'s one seam.
    warrior.sleeping = true;
    expect(applyCommand(state, { type: 'moveUnit', playerId: 0, unitId: warrior.id, target: { col: 15, row: 5 } }).ok).toBe(true);
    expect(warrior.path).toBeDefined();

    expect(applyCommand(state, explore(warrior.id)).ok).toBe(true);
    expect(warrior.sleeping).toBeUndefined();
    expect(warrior.autoExplore).toBe(true);
    // The `startRoute` precedent: the aim is written by the command itself, so
    // `spendLeftoverMovement` walks it on the turn the order was given. The
    // path now ends on the search's own answer, not on the old march.
    const path = warrior.path!;
    expect(path.length).toBeGreaterThan(0);
    expect(path[path.length - 1]).toEqual(exploreTarget(state, warrior));
  });

  it('turns off on demand, leaving the piece where it stands', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    expect(applyCommand(state, explore(scout.id, false)).ok).toBe(true);
    // Presence is the state: the key must not survive as `false`.
    expect('autoExplore' in scout).toBe(false);
  });
});

describe('exploreTarget', () => {
  it.each([['north', 2], ['south', 4]] as const)(
    'chooses the lower-indexed ruin across the seam on the %s edge',
    (edge, examined) => {
      const state = flatState();
      const { width, height } = state.map;
      const row = edge === 'north' ? 0 : height - 1;
      const scout = createUnit(state, 0, 'scout', width - 1, row);
      markAllExplored(state, scout.ownerId);
      getTileAt(state.map, 0, row)!.discovery = 'ruins';
      getTileAt(state.map, width - 2, row)!.discovery = 'ruins';
      // At the south edge the two neighbors in the preceding row come first.
      expect(exploreSearch(state, scout)).toEqual({ target: { col: 0, row }, examined });
    },
  );

  it('aims at the nearest revealing tile, ties broken by tile index', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    // `createUnit` recomputed visibility, so everything the scout sees from
    // here is charted and its own hex reveals nothing. Every neighbour, on
    // flat ground with everything beyond the disc dark, reveals something —
    // so the answer is the lowest-indexed of the six.
    const target = exploreTarget(state, scout);
    expect(target).not.toBeNull();
    const start = getTileAt(state.map, 5, 5)!;
    expect(wrappedDistance(state.map, tileHex(start), tileHex(getTileAt(state.map, target!.col, target!.row)!))).toBe(1);
    const ring = mapRange(state.map, tileHex(start), 1)
      .filter((tile) => !(tile.col === 5 && tile.row === 5))
      .map((tile) => tileIndex(state.map, tile.col, tile.row));
    expect(tileIndex(state.map, target!.col, target!.row)).toBe(Math.min(...ring));
  });

  it('answers null — deterministically — when the world is charted', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    markAllExplored(state, 0);
    expect(exploreTarget(state, scout)).toBeNull();
    expect(exploreTarget(state, scout)).toBeNull();
  });

  it('holds the search bound: a charted map exhausts the limit, never more', () => {
    const state = flatState();
    // A map far larger than the bound, so an unbounded search would show.
    state.map = createMap({ width: 80, height: 40, terrain: 'grassland' });
    resetVisibility(state);
    const scout = createUnit(state, 0, 'scout', 20, 20);
    markAllExplored(state, 0);
    const { target, examined } = exploreSearch(state, scout);
    expect(target).toBeNull();
    expect(examined).toBe(RULES.explore.searchLimit);
    expect(examined).toBeLessThanOrEqual(RULES.explore.searchLimit);
  });
});

describe('a known discovery outranks the frontier', () => {
  it('targets a known, unclaimed ruin over the nearest revealing tile', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    const start = getTileAt(state.map, 5, 5)!;
    // The same ring the plain frontier test reads, sorted by index: the
    // scout's own sight (radius 2) already charted the whole ring, so a ruin
    // sitting on any hex in it is a *known* one. Put it on the far end of the
    // ring (highest index) — same distance as the frontier answer, so this
    // only tells apart "ruins outrank frontier" from "ruins happen to be
    // nearer".
    const ring = mapRange(state.map, tileHex(start), 1)
      .filter((tile) => !(tile.col === 5 && tile.row === 5))
      .sort((a, b) => tileIndex(state.map, a.col, a.row) - tileIndex(state.map, b.col, b.row));
    const ruinTile = ring[ring.length - 1]!;
    expect(isExploredBy(state, 0, ruinTile.col, ruinTile.row)).toBe(true);
    ruinTile.discovery = 'ruins';

    const target = exploreTarget(state, scout);
    expect(target).toEqual({ col: ruinTile.col, row: ruinTile.row });
  });

  it('ignores a ruin the owner has never explored — the fog-honesty pin', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    const start = getTileAt(state.map, 5, 5)!;
    // Well outside the scout's sight radius (2): unexplored, so unknown.
    const hiddenTile = getTileAt(state.map, 15, 5)!;
    expect(isExploredBy(state, 0, hiddenTile.col, hiddenTile.row)).toBe(false);
    hiddenTile.discovery = 'ruins';

    // Same answer as the plain frontier test — the hidden ruin changes nothing.
    const target = exploreTarget(state, scout);
    const ring = mapRange(state.map, tileHex(start), 1)
      .filter((tile) => !(tile.col === 5 && tile.row === 5))
      .map((tile) => tileIndex(state.map, tile.col, tile.row));
    expect(tileIndex(state.map, target!.col, target!.row)).toBe(Math.min(...ring));
  });

  it('goes back to frontier-seeking once the ruin is claimed', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    const start = getTileAt(state.map, 5, 5)!;
    const ring = mapRange(state.map, tileHex(start), 1)
      .filter((tile) => !(tile.col === 5 && tile.row === 5))
      .sort((a, b) => tileIndex(state.map, a.col, a.row) - tileIndex(state.map, b.col, b.row));
    const ruinTile = ring[ring.length - 1]!;
    ruinTile.discovery = 'ruins';
    expect(exploreTarget(state, scout)).toEqual({ col: ruinTile.col, row: ruinTile.row });

    // The claim (`arriveOnTile`, in production) removes the field — presence
    // is the state — and nothing else changes.
    delete ruinTile.discovery;
    const target = exploreTarget(state, scout);
    const minIndex = Math.min(...ring.map((tile) => tileIndex(state.map, tile.col, tile.row)));
    expect(tileIndex(state.map, target!.col, target!.row)).toBe(minIndex);
  });
});

describe('the march', () => {
  it('sits directly before spendLeftoverMovement, marchTraders’ seat', () => {
    const names = END_OF_TURN_PHASES.map((phase) => phase.name);
    expect(names.indexOf('spendLeftoverMovement')).toBe(names.indexOf('marchExplorers') + 1);
  });

  it('walks through arriveOnTile — a ruin on the way is claimed', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    // The aim is a plain standing order; put a ruin on its first hex and let
    // the resolution walk it. The claim is `arriveOnTile`'s, per step — this
    // test never calls it, and since the march spends the whole allowance the
    // ruin is claimed by *riding over* it rather than by stopping on it.
    const path = scout.path!;
    const first = getTileAt(state.map, path[0]!.col, path[0]!.row)!;
    first.discovery = 'ruins';
    endAllTurns(state);
    expect(first.discovery).toBeUndefined();
    expect(state.players[0]!.pendingDiscovery).toBeDefined();
    // Rode on: the scout is not standing where the ruin was.
    expect(scout.col === first.col && scout.row === first.row).toBe(false);
    // Still ranging: the world is not charted yet.
    expect(scout.autoExplore).toBe(true);
  });
});

/**
 * (gggg), the user 2026-09-10: "units set on auto-explore should use all of
 * their movement." Four pins, and they are the whole of the change: the
 * allowance is spent, it is spent at the ordinary price, an exhausted world
 * still stops the piece rather than spinning it, and the report still fires
 * once.
 */
describe('the march spends the whole allowance', () => {
  it('a two-point scout on open ground enters two hexes in one turn', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    const allowance = scout.movesLeft;
    expect(allowance).toBe(2);
    const from = { col: scout.col, row: scout.row };
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    // The aim is the *nearest* revealing hex, which on flat ground is one tile
    // away — the whole reason the old march stopped a point short.
    expect(scout.path!.length).toBe(1);
    endAllTurns(state);
    // Two hexes of open grassland at one point each: the allowance, spent.
    expect(wrappedDistance(state.map, tileHex(getTileAt(state.map, from.col, from.row)!), tileHex(getTileAt(state.map, scout.col, scout.row)!))).toBe(allowance);
  });

  it('costs exactly what the same walk ordered by hand costs — no fifth pricer', () => {
    // The march's route, then the same route walked as ordinary move orders on
    // an identical board. If the ranging piece paid a different price for a hex
    // than a player's own order does, these two purses would part.
    const marched = flatState();
    const ranger = createUnit(marched, 0, 'scout', 5, 5);
    expect(applyCommand(marched, explore(ranger.id)).ok).toBe(true);
    const route: { col: number; row: number }[] = [];
    // The phase itself, so the walk under test is the one the resolution runs.
    marchExplorers(marched, { exploreEnded: [] }, (unit, path) => {
      const result = advanceAlongPath(marched, unit, path);
      for (let step = 0; step < result.steps; step += 1) route.push({ col: unit.col, row: unit.row });
      recomputeVisibility(marched, unit.ownerId);
      return result.steps;
    });
    expect(route.length).toBeGreaterThan(1);

    const ordered = flatState();
    const walker = createUnit(ordered, 0, 'scout', 5, 5);
    for (const cell of route) {
      expect(
        applyCommand(ordered, { type: 'moveUnit', playerId: 0, unitId: walker.id, target: cell }).ok,
      ).toBe(true);
    }
    expect({ col: walker.col, row: walker.row }).toEqual({ col: ranger.col, row: ranger.row });
    expect(walker.movesLeft).toBe(ranger.movesLeft);
  });

  it('stops without error when there is nothing left to see', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    markAllExplored(state, 0);
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    const before = { col: scout.col, row: scout.row, moves: scout.movesLeft };
    endAllTurns(state);
    // It never set out, and the allowance it did not spend is the honest stop.
    expect({ col: scout.col, row: scout.row }).toEqual({ col: before.col, row: before.row });
    expect('autoExplore' in scout).toBe(false);
  });

  it('reports the exhausted world once, however many legs it walked', () => {
    const state = flatState();
    // A pocket of grassland in the sea: the scout charts the whole of it inside
    // one turn's allowance and stands down mid-march, in that turn.
    state.map = createMap({ width: 24, height: 12, terrain: 'ocean' });
    resetVisibility(state);
    for (let col = 4; col <= 7; col += 1) {
      for (let row = 4; row <= 6; row += 1) getTileAt(state.map, col, row)!.terrain = 'grassland';
    }
    const scout = createUnit(state, 0, 'scout', 5, 5);
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    // However many legs and however many turns the charting takes, the world
    // runs out exactly once — the flag is deleted where the report is pushed,
    // and there is one such line.
    const ended: unknown[] = [];
    for (let turn = 0; turn < 12; turn += 1) {
      const result = endAllTurns(state);
      if (result.ok && result.exploreEnded) ended.push(...result.exploreEnded);
    }
    expect(ended).toEqual([{ unitId: scout.id, ownerId: 0 }]);
    expect('autoExplore' in scout).toBe(false);
  });
});

describe('an order is a recall', () => {
  it('clears the flag through the one seam when any other order names the unit', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    expect(scout.autoExplore).toBe(true);
    expect(applyCommand(state, { type: 'moveUnit', playerId: 0, unitId: scout.id, target: { col: 6, row: 5 } }).ok).toBe(true);
    expect('autoExplore' in scout).toBe(false);
  });

  it('is cancelled by cancelOrder, even with no path to drop', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    markAllExplored(state, 0);
    // The aim finds nothing, so the flag stands alone — and `cancelOrder`
    // still accepts it as a standing order (its third subject).
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    expect(scout.path).toBeUndefined();
    expect(applyCommand(state, { type: 'cancelOrder', playerId: 0, unitId: scout.id }).ok).toBe(true);
    expect('autoExplore' in scout).toBe(false);
  });
});

describe('the empty search', () => {
  it('survives the turn only by ending with the report', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    markAllExplored(state, 0);
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    // The command leaves the flag standing even though the aim found nothing:
    // ending it is the phase's business, because the phase can say so.
    expect(scout.autoExplore).toBe(true);
    const result = endAllTurns(state);
    expect(result.ok && result.exploreEnded).toEqual([{ unitId: scout.id, ownerId: 0 }]);
    expect('autoExplore' in scout).toBe(false);
  });
});

describe('a ranging piece and the End Turn blocker', () => {
  it('stops being idle, and stops blocking', () => {
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    expect(unitAwaitsOrders(scout)).toBe(true);
    expect(firstBlocker(state, 0)).toEqual({ kind: 'idleUnit', unitId: scout.id });

    markAllExplored(state, 0);
    expect(applyCommand(state, explore(scout.id)).ok).toBe(true);
    // Even with no path aimed, the flag alone is the standing order.
    expect(scout.path).toBeUndefined();
    expect(unitAwaitsOrders(scout)).toBe(false);
    expect(firstBlocker(state, 0)?.kind).not.toBe('idleUnit');
  });
});

describe('determinism', () => {
  it('replays byte-for-byte across two auto-exploring seats', () => {
    const game = createGame({
      seed: 7,
      sizeName: 'duel',
      players: [
        { name: 'A', color: '#a00', isHuman: true },
        { name: 'B', color: '#00a', isHuman: true },
      ],
      barbarians: true,
    });
    // Each seat's opening scout, through `dispatch` so the order lands in the
    // log a replay walks.
    for (const seat of [0, 1]) {
      const scout = game.state.units.find(
        (unit) => unit.ownerId === seat && unit.type === 'scout',
      );
      expect(scout).toBeDefined();
      expect(dispatch(game, explore(scout!.id, true, seat)).ok).toBe(true);
    }
    for (let turn = 0; turn < 4; turn++) {
      for (const player of game.state.players) {
        dispatch(game, { type: 'endTurn', playerId: player.id });
      }
    }
    expect(game.log.some((command) => command.type === 'setAutoExplore')).toBe(true);
    expect(JSON.stringify(replay(game.config, game.log))).toBe(JSON.stringify(game.state));
  });

  /**
   * **The outcome pin**, and the one the replay above cannot stand in for: a
   * replay proves the same code twice agrees with itself, not that *this* code
   * agrees with yesterday's.
   *
   * The march is the one standing order that re-decides where it is going
   * several times inside a single resolution, so it is the order most exposed
   * to a change made for speed — a search that skips a tile, a fog reading
   * taken one beat early, a candidate judged in a different order — and every
   * one of those moves the piece, which moves a ruin, a camp, a meeting and
   * each seeded roll after them. None of it shows in a unit test about one
   * scout.
   *
   * So: a generated world with every soldier and scout of both seats ranging
   * ahead, twenty resolutions deep, at two seeds, printed with `snapshotState`
   * and reduced to one number. The literals were taken on the head of
   * 2026-09-10 (schema 115). **They are evidence, not a baseline.** If one
   * moves, the change moved the game and it is the change that is wrong (hard
   * rule 2); only a ruling about how the march decides may edit them, and the
   * ruling lands in `docs/flags.md` first.
   *
   * **Re-taken once, batch L3c**, and the reason is written here because the
   * rule above says it must be: `Tile.mountainAdjacent` (a flag) became
   * `Tile.mountainsBeside` (a count), so the *serialised map* is shorter and the
   * number over it is different. Nothing on either board moved — the proof is
   * that the old literals are recovered exactly by rewriting every
   * `"mountainsBeside":<n>` back to `"mountainAdjacent":true` in the very
   * snapshot these were taken from. No piece, no ruin, no camp and no roll
   * changed hands; a derived field of the ground was renamed under them.
   *
   * **Re-taken a second time, 2026-09-11**, and by the same rule: a ruling in
   * `docs/flags.md` first. Item **(tttt)** set six new mapgen defaults — among
   * them `rivers.minLength` 4 → 5, `rivers.minSpringElevation` 0.80 → 0.65,
   * `rivers.pitLakeMinTiles` 5000 → 3500 and `lakes.maxSize` 8 → 15 — so both
   * seeds now generate a **different board**: different rivers, different
   * ponds, different coast, and a start placement (`starts.minDistance` 5 → 10)
   * that seats the two seats further apart. Every scout in this sweep therefore
   * ranges over ground that did not exist when the previous literals were
   * taken, and the digest is a reading of the world these orders ran on, not of
   * the orders. The march itself is untouched by the ruling; what moved is what
   * it was marching across, which is precisely the case this docblock reserves
   * for a re-take.
   *
   * **Re-taken a third time, 2026-09-12 (batch L6a)**, and the reason is again
   * written here because the rule above says it must be: the `leaders` phase
   * retired with the leaders' draft (`docs/flags.md` (xxxx)), and the end-of-turn
   * pipeline therefore bumps `GameState.revision` **once less per resolution** —
   * twenty fewer over twenty turns. The revision is a *memo key* and nothing
   * else: it is what `readings.ts` hangs a remembered reading on, no rule reads
   * it, and it is in the snapshot because everything is.
   *
   * The claim that nothing moved is not an argument, it is a measurement: the
   * two snapshots were taken side by side — this tree's and the head before it,
   * same seed, same twenty resolutions — parsed and walked key by key, and the
   * **whole** of the difference was `.revision` 602 against 622. Same board,
   * same fog, same pieces on the same hexes with the same health, same camps,
   * same ruins, same generator state. The byte length is unchanged too, which
   * is what a three-digit counter changing looks like.
   *
   * **Re-taken a fourth time, 2026-09-14 (batch L8)**: the save schema went to
   * 116 with the Terraces' re-cut as a field, and `schemaVersion` is in the
   * snapshot because everything is. Measured the same way: the print with
   * `"schemaVersion":116` put back to 115 digests to the previous literals
   * exactly, both seeds, same byte length — so the whole of the difference is
   * that one field. Nothing ranged differently.
   *
   * **Re-taken a fifth time, 2026-09-15**, and by the rule above: a ruling in
   * `docs/flags.md` first — item **(ooooo)**, the passing, the swap and the war
   * toll. Two of its three rules reach this sweep directly. A scout of one seat
   * that met a piece of the other used to stop at it and route around it; it
   * files through now, because nobody has declared anything. And a scout that
   * walked alongside a stranger's soldier used to pay `zocExtraCost` for the
   * privilege; it pays the ground now, so the same allowance carries it further
   * in the same turn. **The measurement**: both seeds' snapshots were taken side
   * by side against the head before this batch and walked key by key, and every
   * difference is downstream of where the two seats' explorers *stood* —
   * `units` positions and `movesLeft`, the `visibility` and `explored` grids
   * they lit from there, the ruins those grids claimed, and the generator state
   * the claims drew from. No rule of the ground changed, no schema field moved,
   * and the map generator is untouched: both boards are hex-for-hex the boards
   * they were, walked further into. The prints are a little shorter at both
   * seeds, which is what a fog grid with more of one seat's hexes already lit
   * looks like.
   *
   * Re-taken for schema 117 (S2, the deck's lifetime tally): the print carries
   * `schemaVersion` and a `"yieldTallies":[]` on each of the three seats, which
   * is exactly fifty-four more bytes at both seeds and nothing else — no seat
   * holds a card by this turn, so no tally row is written and no outcome moves.
   *
   * Re-taken for schema 118 (B1, the draft pass): the print's `schemaVersion`
   * digits changed and nothing else — the same byte length at both seeds, and
   * the meter's first two rungs are today's exactly, so no seat's second
   * draft moved inside twenty turns.
   *
   * Re-taken for schema 119 (the decks rework, D1a, branch `decks`): the
   * print's `schemaVersion` digits changed, and every seat carries four new
   * fields (`decks` — all six for these seats under nobody — `charteredTechs`,
   * `charteredBuildings`, `charteredRites`) and `rewardHands` on its deck,
   * which is the whole of the growth (424 bytes at both seeds). No outcome
   * moved: every pre-rework Order row is retired and D1b's rows do not exist
   * yet, so the pool is empty and the one draft a seat could have reached in
   * twenty turns is an exhausted hand that charges nothing and deals nothing.
   *
   * **Not re-taken at D1b, and the reason is the measurement.** D1b filled the
   * six decks with a hundred and forty-three live rows, so the seat pool is no
   * longer empty and a seat that reached a draft would now be dealt a hand —
   * which is exactly why this sweep was expected to move. It did not, at either
   * seed, and the literals above are the same bytes they were: **nobody founds
   * a town here**. The sweep gives every combatant and explorer the ranging
   * order and ends twenty turns; no settler is ever asked to stop, so no city
   * is founded, no culture is gathered, no meter fills and no draft is ever
   * settled. The pool being stocked changes what *would* be dealt and nothing
   * about what is. A future re-cut that founds a town here will move both
   * literals, and it will say so in this docblock.
   *
   * **Re-taken for schema 120 (D2c — occasions).** The world keeps one more
   * register, `GameState.firsts`, and every seat's Statecraft may carry
   * `riderTurns`; the print's `schemaVersion` digits moved with them. Twelve
   * bytes at both seeds, which is `"firsts":[]` and its comma — the ledger is
   * empty, because the reason above still holds: **nobody founds a town here**,
   * so nothing is raised, bought, converted or researched first. No outcome
   * moved, and the byte count is what says so.
   *
   * **Re-taken for schema 121 (D2d — the age stamp).** A town remembers when
   * each of its buildings went up, a hex when its work was raised and a route
   * when it opened — and the byte count is **unchanged at both seeds** (188105
   * and 187719, to the byte), because every one of the three is written only
   * where the thing is placed and nobody here places one: no town is founded, so
   * no stones are raised; no worker is ordered to dig, so no hex is stamped; no
   * caravan is hired, so no road opens. The only thing that moved is the print's
   * `schemaVersion` digits — three characters becoming three characters, which
   * is why the length holds and the hash does not.
   *
   * **Re-taken for batch R3 (the strategic roster).** This one is a real move
   * and not a schema digit. Two new resource rows joined the table and two rows
   * changed kind, which moves the scatter's own weighted draw, and every
   * strategic tile now rolls a quantity off the map rng — so the board these
   * seats range over is a different board at both seeds. Larger by about 850
   * bytes, which is the quantity written onto the strategic tiles a duel map
   * carries. Nobody still founds a town here, so the reasons above are all
   * still the reasons; what changed is the ground.
   *
   * **C6 moved the hash and not the length**, at both seeds, which is the
   * signature of a schema bump and nothing else: 121 became 122, three
   * characters for three. Nobody founds a town in this sweep and no empire opens
   * a trading post, so not one byte of board or behaviour moved — only the
   * version the state records itself under.
   *
   * **C8 did the same**: 122 became 123, and the lengths are unchanged at both
   * seeds again. The batch added a record of which bank paid for a building,
   * and nobody in this sweep founds a town, let alone buys anything to put in
   * one — so the field is absent everywhere and only the version moved.
   *
   * **Batch C (commissions) moved the hash and not the length** as well. It
   * adds one end-of-turn phase, and every phase raises `GameState.revision`
   * once, so after twenty turns the recorded revision is twenty higher with
   * the same number of digits. Nobody here holds a card, so nothing else moved.
   *
   * **The current-band ruling (2026-10-13) moved the hash and not the length**
   * at both seeds: 123 became 124. Nobody here drafts a card, so the rule that
   * deals only the current band changes nothing on this board; only the
   * recorded schema version moved.
   *
   * **Batch WC1 (unrest) moved the hash and not the length** at both seeds:
   * 124 became 125, and the new `unrest` phase raises the revision once more
   * a turn, twenty more over the sweep with the same number of digits. Nobody
   * here takes a town, so nothing else moved.
   *
   * **Batch WC2 (war weariness) moved the hash and not the length** at both
   * seeds: 125 became 126, and that is all. The two empires never go to war
   * and losses to the wild are never recorded, so no seat gains a
   * `warLosses` key. Checked by setting the version back to 125, which gives
   * the old hashes exactly.
   *
   * **Batch WC3 (ranks) moved both hashes, and the length at seed 11 only.**
   * 126 became 127 at both seeds. At seed 11 one of seat 1's scouts lives
   * through a fight with a barbarian and earns one experience, so it gains an
   * `"experience":1` key: fifteen characters, which is the whole growth from
   * 188968 to 188983. One experience is no rank, so nothing fights differently
   * and no later turn moves. At seed 2026 nobody fights, so only the version
   * moved there.
   *
   * **Batch D0 (the Dominion cards that needed no new shape) moved the hash
   * and not the length** at both seeds: 127 became 128, and that is all.
   * Nobody here drafts a card, so the new and changed cards never reach this
   * board. Checked by setting the version back to 127, which gives the old
   * hashes exactly.
   *
   * **Batch C2a (typed chairs) moved the hash and not the length** at both
   * seeds: 128 became 129, and that is all. Nobody here drafts a card or
   * adopts a government, so no chair is ever filled. Checked by setting the
   * version back to 128, which gives D0's hashes exactly.
   *
   * **Dominion batch D1 (ranks: earning them) moved the hash and not the
   * length** at both seeds: 129 became 130, and the new `drill` phase raises
   * the revision once more a turn, twenty more over the sweep with the same
   * number of digits. Nobody here drafts a card and no unit earns a rank (seed
   * 11's scout earns one experience), so no drill fires and no
   * `Player.ranksEarned` key is written. Checked by setting the version back
   * to 129 and taking the phase out, which gives C2a's hashes exactly.
   *
   * **Batch C3 (Doctrines come with a government; the reward hands go) moved
   * the hash and shortened the print by fifty-one bytes** at both seeds: 130
   * became 131, and each of the three seats (the two empires and the wild)
   * lost its empty `"rewardHands":[]` and the comma before it, seventeen
   * characters a seat. Nobody here drafts a card or adopts a government, so no
   * Doctrine offer is ever dealt. Checked by setting the version back to 130
   * and putting the empty field back after `yieldTallies` on every seat, which
   * gives D1's hashes exactly.
   *
   * **Dominion batches D2 and D3 moved the hash and not the length** at both
   * seeds. They were built on a side branch at schemas 131 and 132, and the
   * merge after C3 renumbered them to 132 and 133. So the version here went
   * from 131 to 133, and that is the whole change. Nobody here drafts a card,
   * no unit is an Elite, nobody fights twice and no empire pillages, so the new
   * cards, `Unit.firstAttackTurn` and `Player.hexesPillaged` never reach this
   * board. Checked by setting the version back to 131, which gives C3's hashes
   * exactly.
   *
   * **Expansionist batch E0 moved the hash and not the length** at both
   * seeds: 133 became 134, and that is the whole change. Nobody here drafts a
   * card or founds a town, so the types, the new cards and the retired rows
   * never reach this board. Checked twice: the types alone, at 133, give D3's
   * hashes exactly, and so does every E0 change with the version set back to
   * 133.
   *
   * **Dominion batch D4 moved the hash and not the length** at both seeds. It
   * was built on a side branch at schema 134 and merged after E0, which
   * renumbered it to 135, so the version here went from 134 to 135, and that
   * is all. Nobody here drafts a card, takes a town or kills a unit, so the new
   * cards and `Player.enemiesKilled` never reach this board. Checked by setting
   * the version back to 134, which gives E0's hashes exactly.
   *
   * **Expansionist batch E1 (the levies) moved the hash and not the length**
   * at both seeds. It was built on a side branch at schema 135 and merged after
   * D4, which renumbered it to 136. Two things moved the hash: the version, 135
   * to 136, and the new `levyReturns` phase, which raises the revision once
   * more a turn, twenty more over the sweep with the same number of digits.
   * Nobody here drafts a card or levies a citizen, so the new cards and fields
   * never reach this board. Checked by taking E1's movers out (the deck file as
   * D4 left it, the phase removed, the version at 135), which gives D4's hashes
   * exactly.
   *
   * **Dominion batch D5 moved the hash and not the length** at both seeds. It
   * was built at schema 136 and merged after E1, which renumbered it to 137,
   * so the version here went from 136 to 137, and that is all. Nobody here
   * drafts a card, finishes a technology with a card that raises units, or
   * gains a great person, so the new tally, records and moments never reach
   * this board. Checked by setting the version back to 136 with every D5
   * change in place, which gives E1's hashes exactly.
   *
   * **Dominion batch D6 moved the hash and not the length** at both seeds:
   * 137 became 138, and that is all. Nobody here founds a town, takes one,
   * makes peace or pillages, so the war record, the first-town record and the
   * kept Opus production never reach this board. Checked by setting the
   * version back to 137 with every D6 change in place, which gives D5's hashes
   * exactly.
   *
   * **Expansionist batches E2 and E3 moved the hash and not the length** at
   * both seeds. They were built at schemas 137 and 138, without D5 and D6, and
   * were merged after D6, which renumbered them to 139 and 140. Two things
   * moved the hash: the version, 138 to 140, and E2's new `roadJoinings` phase,
   * which raises the revision once more a turn. Nobody here founds a town or
   * drafts a card, so the new town fields and the new cards never reach this
   * board. Checked by taking E2's and E3's movers out (the deck file as D6 left
   * it, the phase removed, the version at 138 and the town record not
   * written), which gives D6's hashes exactly.
   *
   * **Expansionist batch E4 moved the hash and not the length** at both seeds.
   * Two things moved it: the version, 140 to 141, and the two new phases,
   * `encroachment` and `migration`, which raise the revision twice more a turn.
   * Nobody here drafts a card, so the new cards, rows and moves never reach
   * this board. Checked by taking E4's movers out (the deck file, the
   * improvement table and `data/ai.json` as E3 left them, the two phases
   * removed and the version at 140), which gives E3's hashes exactly.
   *
   * **Dominion batch D7 moved the hash and not the length** at both seeds. It
   * was built at schema 139 and merged after E4, which renumbered it to 142,
   * so the version went from 141 to 142, and that is all. Nobody here holds a
   * card, so the moved surplus, the harvest, the faster camps and the disband
   * moment never reach this board, and the harvest runs inside the drill
   * phase, so every resolution raises the revision as many times as before.
   * Checked by setting the version back to 141 with every D7 change in place,
   * which gives E4's hashes exactly.
   *
   * **Expansionist batch E5 and the lake fix (L1) moved the hash and not the
   * length** at both seeds. They were built at schemas 142 and 143, without
   * D7, and were merged after D7, which renumbered them to 143 and 144, so the
   * version went from 142 to 144, and that is all. Nobody here drafts a card
   * or founds a town, so E5's cards never reach this board. A lake is now
   * water an embarked piece may enter, but no piece stands on one in these
   * twenty turns (counted at the end of every turn). Checked twice with the
   * version at 142: once with E5's and L1's movers in, and once with them out
   * (the two deck files and the lake row as D7 left them). Both give D7's
   * hashes exactly.
   *
   * **Dominion batch D8 moved the hash and not the length** at both seeds, by
   * the version alone. It was built at schema 143 and merged after E5 and the
   * lake fix, which renumbered it to 145, so the version went from 144 to 145.
   * Nobody here adopts a government, so the new Doctrines are never offered,
   * and the record of attacks is written only for an empire whose law counts
   * them. Checked twice with the version at 144: once with every D8 change in
   * place, and once with the Dominion deck file as the lake fix left it. Both
   * give the lake fix's hashes exactly.
   *
   * **Expansionist batch E6 moved the hash and not the length** at both seeds,
   * by the version alone. It was built at schema 145, without D8, and merged
   * after D8, which renumbered it to 146, so the version went from 145 to 146.
   * Nobody here drafts a card, tells a town to stop growing or disbands a
   * unit, so The Breadbasket and Veteran Colonies never reach this board.
   * Checked twice with the version at 145: once with the new deck file and
   * once with the deck file as D8 left it. Both give D8's hashes exactly.
   *
   * **The movement fixes (`docs/flags.md` (xxxxxx), schema 147) moved both
   * hashes, and the lengths by one character at seed 11 and twenty-one at seed
   * 2026.** The version went from 146 to 147, and the walk now goes round a hex
   * it has to rest on and may not (part 3). Three walks in this sweep do that:
   * at seed 11 a barbarian warrior on turn 20; at seed 2026 seat 0's scout on
   * turn 6 and a barbarian warrior on turn 20. The other two parts change
   * nothing here: nobody here can take to the water, and no bot plays. Checked
   * by taking all three parts out and printing the version as 146, which gives
   * E6's hashes exactly.
   *
   * **The take (`docs/flags.md` (aaaaaaa), schema 148) moved the hash and not
   * the length** at both seeds: 147 became 148, and that is all. Nobody here
   * pins a citizen, and the automatic assignment never takes a hex. Checked by
   * printing the version as 147 with the take in place, which gives the
   * movement fixes' hashes exactly.
   *
   * **The rung fix (`docs/flags.md` (ccccccc), schema 149) moved the hash and
   * not the length** at both seeds: 148 became 149, and that is all. Nobody
   * here drafts, so the new rungs never reach this board. Checked twice with
   * the version printed as 148: once with the fix in place, and once with the
   * ladder as the take left it. Both give the take's hashes exactly.
   *
   * **Tier IV at 26 (`docs/flags.md` (ddddddd), schema 150) moved the hash
   * and not the length** at both seeds: 149 became 150, and that is all.
   * Nobody here drafts. Checked twice with the version printed as 149: once
   * with Tier IV at 26, and once with the ladder and the governments as the
   * rung fix left them. Both give the rung fix's hashes exactly.
   *
   * **The draft rung alone (`docs/flags.md` (eeeeeee), schema 151) moved the
   * hash and not the length** at both seeds: 150 became 151, and that is all.
   * Nobody here drafts, so the removed age gate never reaches this board.
   * Checked with the change in place and the version printed as 150, which
   * gives Tier IV at 26's hashes exactly.
   *
   * **The charter technologies (Scientific batch S0, schema 152) moved the
   * hash and not the length** at both seeds: 151 became 152, and that is all.
   * Nobody here drafts a charter, so no charter technology is ever researched
   * on this board. Checked with the change in place and the version printed
   * as 151, which gives the draft rung's hashes exactly.
   *
   * **The line traits (Scientific batch S1, schema 153) moved the hash and not
   * the length** at both seeds: 152 became 153, and that is all. Nobody here
   * drafts, so no trait is ever known on this board, and no ship blockades by
   * a card. Checked with the change in place and the version printed as 152,
   * which gives the charter technologies' hashes exactly.
   *
   * **The Scientific types and retirements (batch S1b, schema 154) moved the
   * hash and not the length** at both seeds: 153 became 154, and that is all.
   * Nobody here drafts, so no card is dealt or seated on this board. Checked
   * with the change in place and the version printed as 153, which gives the
   * line traits' hashes exactly.
   *
   * **Dominion batch D9 moved the hash and not the length** at both seeds, by
   * the version alone. It was built at schema 153, without S1 and S1b, and
   * merged after them, which renumbered it to 155, so the version went from
   * 154 to 155. Nobody here drafts, so the retired and changed Dominion cards
   * never reach this board. Checked with the merge in place and the version
   * printed as 154, which gives the Scientific types' hashes exactly.
   *
   * **Scientific batches S2 and S3 (schema 156) moved the hash and not the
   * length** at both seeds: 155 became 156, and that is all. Nobody here
   * drafts, so no new card is seated and no price carries a card line on this
   * board. Checked with the change in place and the version printed as 155,
   * which gives Dominion batch D9's hashes exactly.
   *
   * **Dominion batch D10 moved the hash and not the length** at both seeds, by
   * the version alone. It was built at schema 154, without S1, S1b, S2 and S3,
   * and merged after them, which renumbered it to 157, so the version went
   * from 156 to 157. Nobody here drafts, so the new and changed Dominion cards
   * never reach this board. Checked with the merge in place and the version
   * printed as 156, which gives the hashes of Scientific batches S2 and S3
   * exactly.
   *
   * **Scientific batch S4 (the building charters, schema 158) moved the hash
   * and not the length** at both seeds: 157 became 158, and that is all.
   * Nobody here drafts, so no charter technology is researched and no new
   * building or Physic Garden is raised on this board. Checked with the change
   * in place and the version printed as 157, which gives Dominion batch D10's
   * hashes exactly.
   *
   * **Dominion batches D11 and D12 moved the hash and not the length** at both
   * seeds, by the version alone. They were built at schemas 155 and 156,
   * without S2, S3 and S4, and merged together after them as 159, so the
   * version went from 158 to 159. Nobody here drafts or meets a commission,
   * and the sight gate on the resource tests changes no line any seat here is
   * paid. Checked with the merge in place and the version printed as 158,
   * which gives the hashes of Scientific batch S4 exactly.
   *
   * **Scientific batch S5 (the learned land, schema 160) moved the hash and
   * not the length** at both seeds: 159 became 160, and that is all. Nobody
   * here drafts, so no Qanat, Niter Beds or new card reaches this board, and
   * The Assay is seated by nobody. Checked with the change in place and the
   * version printed as 159, which gives the hashes of Dominion batches D11 and
   * D12 exactly.
   *
   * **Dominion batches D13, D14 and D15 moved the hash and not the length** at
   * both seeds, by the version alone. They were built at schemas 160 and 161,
   * without S5, and merged together after it as 161, so the version went from
   * 160 to 161. Nobody here drafts, so no seat holds a card, no town seats a
   * soldier on a hex, no ship raids and no town's Opus is stopped. Checked
   * with the merge in place and the version printed as 160, which gives the
   * hashes of Scientific batch S5 exactly.
   *
   * **Scientific batch S6 (the research record, schema 162) moved the hash
   * and not the length** at both seeds: 161 became 162, and that is all.
   * Nobody here drafts, so no seat holds a card that counts a technology.
   * Checked with the change in place and the version printed as 161, which
   * gives the hashes of Dominion batches D13, D14 and D15 exactly.
   *
   * **Scientific batch S7 (the data-only cards of Tiers 0 to II, schema 163)
   * moved the hash and not the length** at both seeds: 162 became 163, and
   * that is all. Nobody here drafts, so no seat holds a card. Checked with the
   * change in place and the version printed as 162, which gives the hashes of
   * Scientific batch S6 exactly.
   *
   * **Scientific batch S8 (great people and the great houses, schema 164)
   * moved the hash and not the length** at both seeds: 163 became 164, and
   * that is all. Nobody here drafts, so no seat holds a card. Checked with the
   * change in place and the version printed as 163, which gives the hashes of
   * Scientific batch S7 exactly.
   *
   * **Expansionist batches E7 and E8 moved the hash and not the length** at
   * both seeds, by the version alone. They were built at schemas 163 and 164,
   * without S7 and S8, and merged together after them as 165, so the version
   * went from 164 to 165. Nobody here drafts, so no seat holds a retired,
   * reworked or new Expansionist card. Checked with the merge in place and the
   * version printed as 164, which gives the hashes of Scientific batch S8
   * exactly.
   *
   * **Scientific batch S9 (the army and the Opus, schema 166) moved the hash
   * and not the length** at both seeds: 165 became 166, and that is all.
   * Nobody here drafts, so no seat holds a card. Checked with the change in
   * place and the version printed as 165, which gives the hashes of
   * Expansionist batches E7 and E8 exactly.
   *
   * **Expansionist batches E9 and E10 moved the hash and not the length** at
   * both seeds, by the version alone. They were built at schemas 165 and 166,
   * without S9, and merged together after it as 167, so the version went from
   * 166 to 167. Nobody here drafts, so no seat burns, marls or holds one of
   * the new or changed cards. Checked with the merge in place and the version
   * printed as 166, which gives the hashes of Scientific batch S9 exactly.
   *
   * **Expansionist batches E11 and E12 moved the hash and not the length** at
   * both seeds, by the version alone. They were built at schemas 167 and 168,
   * without S11, S12 and S13, and merged together after them as 168, so the
   * version went from 167 to 168. Nobody here drafts, so no seat holds The
   * Aediles, The Public Good, The Topping Out or The Cura Aquarum, and with no
   * such card a town holds what it built. Checked with the merge in place and
   * the version printed as 167, which gives the hashes of Expansionist
   * batches E9 and E10 exactly.
   *
   * **Commerce batch T1 (the Commerce sheet of record, schema 169) moved the
   * hash and not the length** at both seeds: 168 became 169, and that is all.
   * Nobody here drafts, so no seat holds a retired, moved, retyped or changed
   * Commerce card. Checked with the change in place and the version printed
   * as 168, which gives the hashes of the bot levy merge exactly.
   *
   * **Commerce batch T2 (the new data-only cards, schema 170) moved the hash
   * and not the length** at both seeds: 169 became 170, and that is all.
   * Nobody here drafts, so no seat holds one of the eight new Commerce cards
   * or Merchant Scholars. Checked with the change in place and the version
   * printed as 169, which gives the hashes of Commerce batch T1 exactly.
   *
   * **Commerce batch T7 (the pair cards, schema 171) moved the hash and not
   * the length** at both seeds: 170 became 171, and that is all. Nobody here
   * drafts, so no card enters a collection, nobody holds The Art Dealers, and
   * nobody holds The Standing Army in its new file. Checked with the change in
   * place and the version printed as 170, which gives the hashes of Commerce
   * batch T2 exactly.
   *
   * **Commerce batch T3 (routes and posts, schema 172) moved the hash and not
   * the length** at both seeds: 171 became 172, and that is all. The post
   * sweep runs inside the `roadJoinings` phase, so the phase list keeps its
   * length and the revision moves as before; nobody here runs a route, so no
   * post is established, and nobody holds a T3 card. Checked with the change
   * in place and the version printed as 171, which gives the hashes of
   * Commerce batch T7 exactly.
   *
   * **Commerce batch T4 (the trade commissions, schema 173) moved the hash
   * and not the length** at both seeds: 172 became 173, and that is all.
   * Nobody here drafts or runs a route, so nobody holds Commission: The Great
   * Fair or The World's Fair and no post is written. Checked with the change
   * in place and the version printed as 172, which gives the hashes of
   * Commerce batch T3 exactly.
   *
   * **Commerce batch T5 (goods and deals, schema 174) moved the hash and not
   * the length** at both seeds: 173 became 174, and that is all. Nobody here
   * drafts, signs a deal or buys a hex, so nobody holds a T5 card and no
   * rider asks the bought hex anything. Checked with the change in place and
   * the version printed as 173, which gives the hashes of Commerce batch T4
   * exactly.
   *
   * **Commerce batch T6 (the purse and the hoard, schema 175) moved the hash
   * and not the length** at both seeds: 174 became 175, and that is all. The
   * treasury moment is raised inside the `collectYields` phase, so the phase
   * list keeps its length; nobody here drafts, so no seated card watches it,
   * nobody buys on credit, and no unit is born with a waiver. Checked with
   * the change in place and the version printed as 174, which gives the
   * hashes of Commerce batch T5 exactly.
   *
   * **Devotion batch DV1 (the Devotion sheet of record, schema 176) moved the
   * hash and not the length** at both seeds: 175 became 176, and that is all.
   * Nobody here drafts, so no seat holds a retired, moved, retyped or changed
   * Devotion card. Checked with the change in place and the version printed
   * as 175, which gives the hashes of Commerce batch T6 exactly.
   *
   * **Magisterial batch MG1 (the sheet of record, schema 177) moved the hash
   * and not the length** at both seeds: 176 became 177, and that is all. The
   * batch changes only card rows: types, retirements and four cards in place.
   * Nobody here drafts, so no seat holds a Magisterial card. MG1 ran beside
   * DV1 and merged after it. Checked on the merged tree with the version
   * printed as 175, which gives the hashes of Commerce batch T6 exactly, and
   * as 176, which gives the hashes of DV1 exactly.
   *
   * **Devotion batch DV2 (the new data-only cards, schema 178) moved the hash
   * and not the length** at both seeds: 177 became 178, and that is all. The
   * batch adds card rows, a charter technology and two `unlockedByCard`
   * markers. Nobody here drafts, so no seat holds a new card or researches
   * Scholasticism. Checked with the change in place and the version printed
   * as 177, which gives the hashes of Magisterial batch MG1 exactly.
   *
   * **Magisterial batch MG2 (the data-only cards of Tiers 0 and I, schema
   * 179) moved the hash and not the length** at both seeds: 178 became 179,
   * and that is all. The batch adds fourteen card rows and changes the words
   * of two describer sentences. Nobody here drafts, so no seat holds a new
   * card. Checked with the change in place and the version printed as 178,
   * which gives the hashes of Devotion batch DV2 exactly.
   *
   * **Devotion batch DV3 (the engine's shapes, schema 180) moved the hash and
   * the length** at both seeds, by 45 bytes each. Two things moved them: the
   * version, 179 to 180, and the new `Player.faithSpent` field, which every
   * seat carries from turn one at nought. That is `"faithSpent":0,` three
   * times, for the two seats and the wild. Nobody here founds a town, so no
   * faith is ever banked or spent, and the field stays at nought on every
   * seat. Checked with the change in place, the version printed as 179 and
   * the three fields taken out of the print, which gives the hashes of
   * Magisterial batch MG2 exactly. With the version printed as 179 and the
   * fields left in, the hashes differ and the length is 45 bytes longer, which
   * is the field and nothing else.
   *
   * **Magisterial batch MG3 (the data-only cards of Tiers II to IV, schema
   * 181) moved the hash and not the length** at both seeds: 180 became 181,
   * and that is all. The batch adds eleven card rows, deals two deferred rows,
   * and adds one optional field to a counted city stat, which no row on this
   * board carries. Nobody here drafts, so no seat holds a new card. Checked
   * with the change in place and the version printed as 180, which gives the
   * hashes of Devotion batch DV3 exactly.
   *
   * **Devotion batch DV4 (rites are seasons, schema 182) moved the hash and
   * not the length** at both seeds: 181 became 182, and that is all. The
   * batch changes when the rite tally and the rite occasion are raised, adds
   * a second line to step 14 of a town's yields, a rite row and three card
   * rows. Nobody here founds a town, so no rite is said, no town folds a
   * yield, and no seat holds a new card. Checked with the change in place and
   * the version printed as 181, which gives the hashes of Magisterial batch
   * MG3 exactly.
   *
   * **Magisterial batch MG4 (the collection and the wonder commissions,
   * schema 183) moved the hash and not the length** at both seeds: 182 became
   * 183, and that is all. The batch adds two counts, a commission figure, two
   * tally occasions, five card rows and a new text for Travelling Players.
   * Nobody here drafts, so no seat holds a card that watches a wonder, and
   * nobody founds a town, so no production goes into a wonder. Checked with
   * the change in place and the version printed as 182, which gives the
   * hashes of Devotion batch DV4 exactly.
   *
   * **Devotion batch DV5 (the faith's reach, schema 184) moved the hash and
   * not the length** at both seeds: 183 became 184, and that is all. The
   * batch adds a lump to the founding moment, a sight rule, a goal field and
   * three card rows. Nobody here founds a town or drafts, so no lump is
   * pressed and no seat holds the sight rule. Checked with the change in
   * place and the version printed as 183, which gives the hashes of
   * Magisterial batch MG4 exactly.
   *
   * **Magisterial batch MG5 (the draft's price, schema 185) moved the hash
   * and not the length** at both seeds: 184 became 185, and that is all. The
   * batch stores the culture a bought Order hand cost on the offer, carries
   * it on the two draft moments, adds a discount rule and three card rows.
   * Nobody here founds a town, so no culture is gathered, no meter fills and
   * no hand is dealt with a price. Checked with the change in place and the
   * version printed as 184, which gives the hashes of Devotion batch DV5
   * exactly.
   *
   * **Devotion batch DV6 (a conversion as a moment, schema 186) moved the
   * hash and not the length** at both seeds: 185 became 186, and that is
   * all. The batch adds a windfall moment for a foreign town that turns, a
   * queue that pays it when each pressing ends, a turn stamp on a town that
   * turned (`City.convertedOn`) and two card rows. Nobody here founds a
   * religion, so no town turns, no stamp is written and no moment is paid.
   * Checked with the change in place and the version printed as 185, which
   * gives the hashes of Magisterial batch MG5 exactly.
   *
   * **Magisterial batch MG6 (the hand, schema 187) moved the hash and not the
   * length** at both seeds: 186 became 187, and that is all. The batch adds a
   * rule that refuses an Order reroll, a count on an offer rider, a great
   * person an Order may hand over when it is drafted, and three card rows.
   * Nobody here drafts or rerolls, so no hand is widened or refused and no
   * great person is handed over. Checked with the change in place and the
   * version printed as 186, which gives the hashes of Devotion batch DV6
   * exactly.
   *
   * **Devotion batch DV7 (the holy sites, the Opus and the authority
   * capstone, schema 188) moved the hash and not the length** at both seeds:
   * 187 became 188, and that is all. The batch makes the price of an act of
   * the clergy a question asked of the empire, lets an apostle raise a holy
   * site under a card, adds a second question to the gate on the Opus, and
   * adds three card rows and deals a fourth. Nobody here founds a religion,
   * buys a prophet or drafts, so no price is asked, no site is raised and no
   * town builds the Opus. Checked with the change in place and the version
   * printed as 187, which gives the hashes of Magisterial batch MG6 exactly.
   *
   * **Magisterial batch MG7 (the council's moments, schema 189) moved the
   * hash and not the length** at both seeds: 188 became 189, and that is all.
   * The batch makes an adoption a moment the cards pay on, adds a count of
   * the Doctrines held, a commission figure for a council in order and a
   * commission reward that opens a Doctrine offer, moves a building's
   * Doctrine grant onto the helper that reward uses, and adds three card
   * rows. Nobody here adopts a government, drafts or completes a wonder, so
   * no moment is paid and no Doctrine offer opens. Checked with the change in
   * place and the version printed as 188, which gives the hashes of Devotion
   * batch DV7 exactly.
   *
   * **Devotion batch DV8 (the two largest rule-breakers, schema 190) moved
   * the hash and not the length** at both seeds: 189 became 190, and that is
   * all. The batch adds a rule that turns an enemy soldier killed on ground
   * that follows the killer's religion, with a turn stamp on the seat
   * (`PlayerStatecraft.sidesTurned`), a rule that gives a town two places
   * for rites, and two card rows. Nobody here founds a religion, drafts or
   * says a rite, so no soldier turns, no stamp is written and no town keeps a
   * rite. No seat here holds either rule, so every kill on this board still
   * kills. Checked with the change in
   * place and the version printed as 189, which gives the hashes of
   * Magisterial batch MG7 exactly.
   *
   * **Magisterial batch MG8 (great people spent, schema 191) moved the hash
   * and not the length** at both seeds: 190 became 191, and that is all. The
   * batch makes spending a great person a moment the cards pay on, adds a
   * rider filter for a town raising the Magnum Opus, a rule that reads each
   * legacy twice, a commission figure for the families of the works in the
   * borders, and four card rows. Nobody here calls or spends a great person
   * or drafts, so the moment pays no rider and no legacy is read. Checked
   * with the change in place and the version printed as 190, which gives the
   * hashes of Devotion batch DV8 exactly.
   *
   * **Magisterial batch MG9 (works on the land, and the wonder towns, schema
   * 192) moved the hash and not the length** at both seeds: 191 became 192,
   * and that is all. The batch carries the hex on the work-laid moment, adds
   * a grant that claims the unowned hexes beside it, a combat condition for a
   * unit standing on a great-person work, a commission figure for one town
   * with wonders and worked works, a rule that moves a lost wonder's hammers
   * on, and four card rows. Nobody here lays a work, drafts or builds a
   * wonder, so no hex is claimed, no line is asked and no refund is paid.
   * Checked with the change in place and the version printed as 191, which
   * gives the hashes of Magisterial batch MG8 exactly.
   *
   * **Magisterial batch MG10 (the light capstones, schema 193) moved the
   * hash and not the length** at both seeds: 192 became 193, and that is
   * all. The batch adds a rider filter for a hand that cost culture, keeps a
   * hex line's multipliers on an amplifier's share of it, and adds three
   * card rows. Nobody here drafts or holds a card, so no rider is asked and
   * no hex line is raised. Checked with the change in place and the version
   * printed as 192, which gives the hashes of Magisterial batch MG9 exactly.
   *
   * **Magisterial batch MG11 (Magnificence, schema 194) moved the hash and
   * not the length** at both seeds: 193 became 194, and that is all. The
   * batch makes culture a third bank of the purchase verb, adds a rule that
   * lets culture buy the wonder at the front of a queue, and adds one card
   * row. Nobody here buys anything, drafts or builds a wonder, so no culture
   * is spent. Checked with the change in place and the version printed as
   * 193, which gives the hashes of Magisterial batch MG10 exactly.
   *
   * **Magisterial batch MG12 (The Mixed Constitution, schema 195) moved the
   * hash and not the length** at both seeds: 194 became 195, and that is all.
   * The batch adds a rule that lets every card of its holder fit every chair,
   * makes every reader of a seat's chairs ask the fit the seat's council
   * grants, re-seats the council when that card leaves, and adds one card row.
   * Nobody here drafts or seats a card, so every fit is the plain one and no
   * council is re-seated. Checked with the change in place and the version
   * printed as 194, which gives the hashes of Magisterial batch MG11 exactly.
   *
   * **Magisterial batch MG13 (The Universal Genius, schema 196) moved the
   * hash and not the length** at both seeds: 195 became 196, and that is all.
   * The batch adds a rule that lets a great person act and stay on the board
   * to lay their work, an optional unit field that marks a person that has
   * acted (`Unit.acted`), and one card row. Nobody here calls a great person
   * or drafts, so no person acts and no unit carries the field. Checked with
   * the change in place and the version printed as 195, which gives the
   * hashes of Magisterial batch MG12 exactly.
   *
   * **Magisterial batch MG14 (the boons, schema 197) moved the hash and not
   * the length** at both seeds: 196 became 197, and that is all. The batch
   * adds two arms to what drafting an Order hands over (yields counted at
   * the draft, and a random card from a deck the seat does not hold), a tile
   * test on a grant's count, one tail that settles every card entering the
   * collection, and two card rows. Nobody here drafts, so no grant is paid
   * and no card is drawn. Checked with the change in place and the version
   * printed as 196, which gives the hashes of Magisterial batch MG13 exactly.
   *
   * **Magisterial batch MG15 (arrangements on the hex grid, schema 198)
   * moved the hash and not the length** at both seeds: 197 became 198, and
   * that is all. The batch adds a tile test for a work on a straight line of
   * works, a commission figure for the works and tended hexes beside one
   * work, a reward that claims the unowned land around that work through
   * The Landmark Bounds' routine (which now takes a radius), and two card
   * rows. Nobody here lays a work, drafts or holds a commission, so no line
   * is found and no hex is claimed. Checked with the change in place and the
   * version printed as 197, which gives the hashes of Magisterial batch MG14
   * exactly.
   *
   * **Magisterial batch MG16 (The Pull of the Masters, schema 199) moved the
   * hash and not the length** at both seeds: 198 became 199, and that is
   * all. The batch adds an action rule that lets each great-person work take
   * one rival hex beside it at the end of the borders phase, a writer that
   * moves a rival's hex, and one card row. Nobody here drafts, so no seat
   * holds the rule and the sweep moves nothing. Checked with the change in
   * place and the version printed as 198, which gives the hashes of
   * Magisterial batch MG15 exactly.
   *
   * **Batch R2a (two religion rules, schema 200) moved the hash and not the
   * length** at both seeds: 199 became 200, and that is all. The batch prices
   * a rite by the rites the empire has started, adds an optional count of
   * them on the player (`Player.ritesStarted`), and lets two empires hold the
   * same pantheon god. Nobody here learns Divination or banks any faith, so
   * no rite is said, no count is written and no god is dealt. Checked with the
   * change in place and the version printed as 199, which gives the hashes of
   * Magisterial batch MG16 exactly.
   *
   * **Batch R2b (a building's package, schema 201) moved the hash and not the
   * length** at both seeds: 200 became 201, and that is all. The batch takes
   * each building share over the building's package (its row and every line a
   * card or a luxury puts on it), lets a building's category say which voice
   * it supplies, and adds the `buildingsSupplying` count. Nobody here drafts,
   * holds a card that takes a building share or holds a luxury of the third
   * age, so no share is taken and no fold moves. Checked with the change in
   * place and the version printed as 200, which gives the hashes of batch R2a
   * exactly.
   *
   * **Batch R2c (the Devotion review's cards, schema 202) moved the hash and
   * not the length** at both seeds: 201 became 202, and that is all. The
   * batch retires three Devotion cards, moves four to Tier I, adds three,
   * and makes Scholasticism open the new Cathedral School in place of the
   * early Cathedral and Apostle. Nobody here drafts, so no seat holds a card
   * or researches Scholasticism. Checked with the change in place and the
   * version printed as 201, which gives the hashes of batch R2b exactly.
   *
   * **Batch BR1 (barbarian camps, schema 203) moved the hash and the length**
   * at both seeds, and the rule that moved them is the starting band. This
   * game has the wild in it, and its first camps appear on turn 6. A new camp
   * now raises one or two units at once, and the band's size is one more roll
   * on `state.rng`, so every roll after the first camp moves too. Measured
   * three ways at schema 202:
   *
   *   · every new rule switched off (no band, one warden a camp, the old
   *     muster and the old raid): the hashes of batch R2c exactly;
   *   · the new roles, muster and raid on, the band off: the hashes of batch
   *     R2c exactly. Inside twenty turns no camp has a raider yet, and the
   *     second guard patrols where the old second unit wandered, with the
   *     same roll;
   *   · the band on as well: `941c6158:190677` and `877adbd1:190843`.
   *
   * Then 202 became 203, which moved the hashes and not the lengths. The
   * prints are longer because the board holds more barbarian units.
   *
   * **Batch R2d ("supplies" means one thing, schema 204) moved the hash and
   * not the length** at both seeds: 203 became 204, and that is all. The
   * batch puts a building's own counted lines in its package, makes the
   * `pays` selector of a building share and al-Khwārizmī's faith purchase ask
   * `buildingSupplies`, and moves the four rows that counted
   * `scienceBuildings` onto `buildingsSupplying`. Nobody here drafts, calls a
   * great person or holds a card that takes a building share, so no share is
   * taken and no count is asked. Checked with the change in place and the
   * version printed as 203, which gives the hashes of batch BR1 exactly.
   *
   * **Batch R3 (the Scientific review's cards, schema 205) moved the hash and
   * not the length** at both seeds: 204 became 205, and that is all. The batch
   * moves three Scientific cards to Tier I, retires The Prize Essay, adds
   * three Tier 0 cards and the `knowsUniqueTech` condition, and puts a line
   * counted by public works in each public work's package. Nobody here
   * drafts or holds a card, so no pool is dealt and no condition or package is
   * asked. Checked with the change in place and the version printed as 204,
   * which gives the hashes of batch R2d exactly.
   *
   * **Batch DT1 (Dominion's Doctrines, schema 206) moved the hash and not the
   * length** at both seeds: 205 became 206, and that is all. Nobody here founds
   * a town, drafts or holds a Doctrine, so neither new stamp is written. Checked
   * with the change in place and the version printed as 205, which gives the
   * hashes of batch R3 exactly.
   *
   * **Batch DT2 (Expansionist's first Doctrines, schema 207) moved the hash and
   * not the length** at both seeds: 206 became 207, and that is all. Nobody here
   * adopts a government, so no offer opens. Checked with the change in place and
   * the version printed as 206, which gives the hashes of batch DT1 exactly.
   *
   * **Batch DT3 (Commerce's and Scientific's first Doctrines, schema 208) moved
   * the hash and not the length** at both seeds: 207 became 208, and that is all.
   * Nobody here adopts a government or hires a caravan. Checked with the change in
   * place and the version printed as 207, which gives the hashes of batch DT2
   * exactly.
   *
   * **Batch DT4 (Magisterial's and Devotion's first Doctrines, schema 209) moved the
   * hash and not the length** at both seeds: 208 became 209, and that is all. Nobody
   * here adopts a government. Checked with the change in place and the version
   * printed as 208, which gives the hashes of batch DT3 exactly.
   *
   * **Batch DT5 (the gates on the Doctrine offer, schema 210) moved the hash and not
   * the length** at both seeds: 209 became 210, and that is all. Nobody here adopts a
   * government. Checked with the change in place and the version printed as 209,
   * which gives the hashes of batch DT4 exactly.
   *
   * **Batch DT6 (small narrowings, schema 211) moved the hash and not the length** at
   * both seeds: 210 became 211, and that is all. Nobody here adopts a government.
   * Checked with the change in place and the version printed as 210, which gives the
   * hashes of batch DT5 exactly.
   *
   * **Batch DT7 (refusals, schema 212) moved the hash and not the length** at both
   * seeds: 211 became 212, and that is all. Nobody here adopts a government. Checked
   * with the change in place and the version printed as 211, which gives the hashes
   * of batch DT6 exactly.
   *
   * **Batch DT8 (price lines, schema 213) moved the hash and not the length** at both
   * seeds: 212 became 213, and that is all. Nobody here adopts a government. Checked
   * with the change in place and the version printed as 212, which gives the hashes
   * of batch DT7 exactly.
   *
   * **Batch DT9 (chairs and second readings, schema 214) moved the hash and not the
   * length** at both seeds: 213 became 214, and that is all. Nobody here adopts a
   * government. Checked with the change in place and the version printed as 213,
   * which gives the hashes of batch DT8 exactly.
   *
   * **Batch DT10 (the Order hand, schema 215) moved the hash and not the length** at
   * both seeds: 214 became 215, and that is all. Nobody here adopts a government.
   * Checked with the change in place and the version printed as 214, which gives the
   * hashes of batch DT9 exactly.
   *
   * **Batch DT11 (Scutage, schema 216) moved the hash and not the length** at both
   * seeds: 215 became 216, and that is all. Nobody here adopts a government. Checked
   * with the change in place and the version printed as 215, which gives the hashes
   * of batch DT10 exactly.
   *
   * **Batch DT12 (the land, schema 217) moved the hash and not the length** at both
   * seeds: 216 became 217, and that is all. Nobody here adopts a government. Checked
   * with the change in place and the version printed as 216, which gives the hashes
   * of batch DT11 exactly.
   *
   * **Batch DT13 (town counts on a hex and the census, schema 218) moved the hash and
   * not the length** at both seeds: 217 became 218, and that is all. Nobody here adopts
   * a government. Checked with the change in place and the version printed as 217,
   * which gives the hashes of batch DT12 exactly.
   *
   * **Batch DT14 (a permanent strength, schema 219) moved the hash and not the length**
   * at both seeds: 218 became 219, and that is all. Nobody here adopts a government.
   * Checked with the change in place and the version printed as 218, which gives the
   * hashes of batch DT13 exactly.
   *
   * **Batch DT15 (the religion's limits, schema 220) moved the hash and not the length**
   * at both seeds: 219 became 220, and that is all. Nobody here adopts a government.
   * Checked with the change in place and the version printed as 219, which gives the
   * hashes of batch DT14 exactly.
   *
   * **Batch DT16 (great people, schema 221) moved the hash and not the length** at both
   * seeds: 220 became 221, and that is all. Nobody here lays a work. Checked with the
   * change in place and the version printed as 220, which gives the hashes of batch
   * DT15 exactly.
   *
   * **Batch DT17 (The Two Capitals, schema 222) moved the hash and not the length** at
   * both seeds: 221 became 222, and that is all. Nobody here holds the Doctrine. Checked
   * with the change in place and the version printed as 221, which gives the hashes of
   * batch DT16 exactly.
   *
   * **Batch DT19 (Human Sacrifice, schema 224) moved the hash and not the length** at
   * both seeds: 223 became 224, and that is all. Nobody here levies. Checked with the
   * change in place and the version printed as 223, which gives the hashes of batch
   * DT18 exactly.
   *
   * **Batch DT19c (the build made to match the text, schema 225) moved the hash and not
   * the length** at both seeds: 224 became 225, and that is all. Nobody here holds the
   * rows. Checked with the change in place and the version printed as 224, which gives
   * the hashes of batch DT19 exactly.
   *
   * **Batch DT20 (The King's Roads under The Contented City, schema 226) moved the hash
   * and not the length** at both seeds: 225 became 226, and that is all. Nobody here
   * holds the Doctrine. Checked with the change in place and the version still at 225,
   * which gave the hashes of batch DT19c exactly.
   *
   * Bot batch BP7 (the Forbidden City's chair, schema 243) moved the hash and not the
   * length at both seeds: 242 became 243, and that is all. Nobody here finishes a
   * wonder. Checked with the change in place and the version printed as 242, which
   * gives the hashes before the batch exactly.
   *
   * Bot batch BP13c (a borrowed luxury cannot be lent on, schema 244) moved the hash
   * and not the length at both seeds: 243 became 244, and that is all. Nobody here
   * signs a deal. Checked with the change in place and the version printed as 243,
   * which gives the hashes before the batch exactly.
   *
   * The faster world clock (schema 245) moved the hash and not the length at both
   * seeds: 244 became 245, and that is all. No seat here researches anything, so
   * no countdown starts and `ageClose` stays absent for all twenty turns. Checked
   * with the change in place and the version printed as 244, which gives the
   * hashes before the batch exactly.
   *
   * Version 246 changes the generic Order pool. These seats make no draft picks.
   * Version 247 records pillage damage. These seats have no improvements.
   * Version 248 updates the Orders and wonders. These opening snapshots include the new version.
   * At version 249 the larger Great Person roster changes the first census taker's name at both seeds.
   * At versions 250 through 254 only the save version changed in these two games.
   * The schema version and that name are the only changed fields in the two snapshots.
   */
  // Schema 256 changes the available Orders and technologies in these games.
  // Schema 257 changes where citizens work. These seats found no town, so only
  // the save version changed: with 257 printed as 256 the two hashes were
  // 92694eec and 925b8ae6 again.
  // Version 258 changes first-age rules. Neither seat has a city in these games.
  // Version 259 adds optional difficulty. Both of these games use tier zero.
  // Version 260 moves the Camp unlock. Neither seat builds improvements here.
  // Printing version 259 restores both previous hashes exactly.
  // Version 261 changes home healing and city road movement. These games have
  // no cities. Printing version 260 restores both previous hashes exactly.
  // Version 262 weakens the wild (the user's rulings of 2026-11-22): a camp
  // starts with one unit, trains at each muster with a chance of 50%, attacks
  // only within eight hexes, and camps are founded every three turns. These
  // games hold camps, so both hashes changed. The earlier pair was
  // '4900e09e:190684' and '1060a0b4:190844'.
  // Version 276 adds `GameState.chronicle`: the new `chronicle` phase adds one
  // row each turn and raises the revision once more. No move changed. With the
  // list deleted and the revision lowered by 20, both games print the previous
  // pair again: '84523a1b:188588' and '57775e65:188110'. The Survey removal
  // (version 275) changed neither game.
  // Version 278 changes the list of census kinds. The seed-11 game's first
  // census now measures cities where it measured drafts, with the same leader.
  // Nothing else in the state differs. Its earlier hash was 'd79949b9:191033'.
  // The seed-2026 game draws the same kind under both lists.
  // Version 282 adds the `duePayments` phase and the recorded route leg. The
  // earlier hashes were '7a43cad2:191033' and '51c6b85f:190555'.
  // Version 288 adds the seat's tier and its count of hands bought in it. Nothing
  // else differs: with those 23 bytes a seat removed, both games print the
  // earlier pair, 'ec7dd120:191033' and '86e94d89:190555'.
  // Version 292 removes `orderSkips` from each seat and adds the two empty lists
  // of pacts. With both undone, the games print the earlier pair:
  // '66aca612:191102' and 'b121ef19:190624'.
  const RANGED_BOARDS: Record<number, string> = {
    11: '15d55ee8:191087',
    2026: 'cfe0db99:190609',
  };

  for (const seed of [11, 2026]) {
    it(`ranges twenty turns at seed ${seed} to the board it always ranged to`, () => {
      const game = createGame({
        seed,
        sizeName: 'duel',
        players: [
          { name: 'A', color: '#a00', isHuman: true },
          { name: 'B', color: '#00a', isHuman: true },
        ],
        barbarians: true,
      });
      for (const unit of [...game.state.units]) {
        if (unit.ownerId > 1) continue;
        const def = unitDef(unit.type);
        if (!isCombatant(def) && !isExplorer(def)) continue;
        dispatch(game, explore(unit.id, true, unit.ownerId));
      }
      for (let turn = 0; turn < 20; turn++) {
        for (const player of game.state.players) {
          dispatch(game, { type: 'endTurn', playerId: player.id });
        }
      }
      // The order really was given: a pin over a game where nothing ranged
      // would be green for the wrong reason.
      expect(game.log.some((command) => command.type === 'setAutoExplore')).toBe(true);
      // Cleanup removes 591 bytes of unused state from each position,
      // including 369 bytes for six unused counters on each of three seats.
      // Replay must still reproduce every remaining byte before the new pin is checked.
      expect(snapshotState(replay(game.config, game.log))).toBe(snapshotState(game.state));
      // Keep the version normalization so later schema-only changes remain separate.
      const snapshot = snapshotState(game.state).replace(/"schemaVersion":\d+/, '"schemaVersion":266');
      expect(digest(snapshot)).toBe(RANGED_BOARDS[seed]);
    });
  }
});

describe('the gated layers and the explorer', () => {
  it('never targets a barrow its owner has no word for, and targets it once the word arrives', () => {
    // The map's second layer: a site the claim would refuse is a site the walk
    // must not promise (the stuck-scout bug of 2026-09-02) — the same kind gate
    // the claim and the marker read.
    const state = flatState();
    const scout = createUnit(state, 0, 'scout', 5, 5);
    const start = getTileAt(state.map, 5, 5)!;
    const frontier = exploreTarget(state, scout);
    const ring = mapRange(state.map, tileHex(start), 1)
      .filter((tile) => !(tile.col === 5 && tile.row === 5))
      .sort((a, b) => tileIndex(state.map, a.col, a.row) - tileIndex(state.map, b.col, b.row));
    const barrow = ring[ring.length - 1]!;
    barrow.discovery = 'antiquity' as never;
    expect(exploreTarget(state, scout)).toEqual(frontier);
    state.players[0]!.techsResearched.push('prospecting' as never);
    bumpRevision(state);
    expect(exploreTarget(state, scout)).toEqual({ col: barrow.col, row: barrow.row });
  });
});

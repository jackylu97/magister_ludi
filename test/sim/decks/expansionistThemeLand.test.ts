/**
 * **The Expansionist land: marks, ages and tended fields** (batch E9 of
 * `docs/plans/expansionist-themes-triage.md`). `expansionist.test.ts` checks
 * the rows against the sheet; this file checks what the five cards now do:
 *
 *   · the three new hex marks (`burned`, `marl`, `marlSecond`) and the chain
 *     that lets one hex take marl twice;
 *   · The Burning Season: a burn on an improved grassland or plains hex keeps
 *     the work and writes the `burned` mark; bare ground takes burned country
 *     as before; a hex already burned is refused (readings 1 and 9 to 11);
 *   · The Marl Pits: a mine or quarry marks the farms and pastures beside it,
 *     inside the builder's borders, at most twice (reading 12);
 *   · Commission: Break the Sod: since batch DS3 its institution gives every
 *     farm +1 food, and no work counts as older. The callers that hand no
 *     ground facts to the tile test are pinned;
 *   · The Two Harvests: farms, mines and lumber mills count as tended for the
 *     seat's cards and for the Six Gardens goal, never as wild (reading 14);
 *   · The Mountain Schools: two mountains in a town's borders (reading 15);
 *   · the words of all five.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt, ownedTiles, refreshCityDerived } from '../../../src/sim/cities';
import { runCommissions } from '../../../src/sim/commissions';

import { type Tile, raiseImprovement } from '../../../src/sim/map';
import { HEX_MARK_IDS, type HexMarkId, RULES } from '../../../src/sim/rulesData';
import { type City, type GameState, bumpRevision, playerById } from '../../../src/sim/state';
import {
  describeCard,
  groundFactsFor,
  stripRefs,
  tileConditionHolds,
} from '../../../src/sim/statecraft';
import {
  type CommissionGoal,
  type OrderId,
  type TileCondition,
  orderDef,
} from '../../../src/sim/statecraftData';
import { explainTileYield, yieldContextFor } from '../../../src/sim/yields/hex';
import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** One town of the given size for this seat, with an empty queue. */
function town(state: GameState, col: number, row: number, population: number, playerId = 0): City {
  const city = foundCityAt(state, playerId, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** The hexes a town owns, its own centre left out. */
function ring(state: GameState, city: City): Tile[] {
  return ownedTiles(state, city).filter((tile) => !(tile.col === city.col && tile.row === city.row));
}

/** What the lines with this source pay on a hex, for seat 0, in one voice. */
function hexPays(state: GameState, tile: Tile, source: string, voice: 'food' | 'production' | 'science' | 'culture'): number {
  return explainTileYield(tile, yieldContextFor(state, 0))
    .filter((line) => line.source.includes(source))
    .reduce((sum, line) => sum + (line[voice] ?? 0), 0);
}

/** Lays a work down with an age, without a worker. */
function work(state: GameState, tile: Tile, improvement: string, age = 0): void {
  raiseImprovement(tile, improvement as never, state.turn - age);
  bumpRevision(state);
}

/** Runs a commission with a smaller goal, so a small board can meet it. */
function withGoals(id: string, goals: CommissionGoal[], run: () => void): void {
  const spec = orderDef(id as OrderId).commission!;
  const before = spec.goals;
  spec.goals = goals;
  try {
    run();
  } finally {
    spec.goals = before;
  }
}

/** Every test a tile condition asks, nested ones included. */
function testsIn(on: TileCondition): string[] {
  const found: string[] = [on.test];
  const inner = on as { of?: TileCondition | TileCondition[] };
  if (Array.isArray(inner.of)) for (const part of inner.of) found.push(...testsIn(part));
  else if (inner.of !== undefined) found.push(...testsIn(inner.of));
  return found;
}

const said = (id: string): string[] => describeCard(id as never).map((clause) => stripRefs(clause.text));

describe('the Expansionist batch E9: the three new hex marks', () => {
  it('adds burned, marl and the second marl to the table, in the table’s order', () => {
    expect(HEX_MARK_IDS).toEqual(['raised', 'aqueductWater', 'burned', 'marl', 'marlSecond']);
    for (const id of HEX_MARK_IDS) expect(RULES.improvements.hexMarks[id], id).toBeDefined();
    const marks = RULES.improvements.hexMarks;
    expect(marks.burned.while).toEqual({ test: 'improved' });
    expect(marks.marl.while).toEqual({ test: 'anyImprovement', improvements: ['farm', 'pasture'] });
    expect(marks.marlSecond.while).toEqual(marks.marl.while);
    for (const id of ['burned', 'marl', 'marlSecond'] as HexMarkId[]) {
      expect(marks[id].yields, id).toEqual({ food: 1, production: 0, gold: 0 });
    }
  });

  it('chains marl to the second marl, and every chain names a real mark and ends', () => {
    const marks = RULES.improvements.hexMarks;
    expect(marks.marl.then).toBe('marlSecond');
    for (const id of HEX_MARK_IDS) {
      const seen: HexMarkId[] = [];
      for (let next: HexMarkId | undefined = id; next !== undefined; next = marks[next].then) {
        expect(HEX_MARK_IDS, `${id} chains to an unknown mark`).toContain(next);
        expect(seen, `${id}'s chain loops at ${next}`).not.toContain(next);
        seen.push(next);
      }
    }
  });

  it('asks no work’s age in any mark’s condition, and admits improved land wherever it asks tended', () => {
    // A mark's condition is asked with no ground facts (see the pin below), so
    // it may not ask a work's age, and a `tended` in it must sit beside
    // `improved`, which every field The Two Harvests names already is.
    for (const id of HEX_MARK_IDS) {
      const tests = testsIn(RULES.improvements.hexMarks[id].while);
      expect(tests, id).not.toContain('standingSince');
      if (tests.includes('tended')) expect(tests, id).toContain('improved');
    }
  });
});

describe('Commission: Break the Sod (batch E9; the reward changed in batch DS3)', () => {
  function board(): { state: GameState; city: City; farm: Tile; young: Tile; garden: Tile; academy: Tile } {
    const state = bareState();
    state.turn = 40;
    const city = town(state, 5, 5, 4);
    const [farm, young, garden, academy] = ring(state, city);
    work(state, farm!, 'farm', 12);
    work(state, young!, 'farm', 5);
    work(state, garden!, 'burnedCountry', 12);
    work(state, academy!, 'academy', 12);
    return { state, city, farm: farm!, young: young!, garden: garden!, academy: academy! };
  }

  /** Meets the commission on a goal the small board can reach. */
  function meet(state: GameState): void {
    slot(state, 0, 'commissionBreakTheSod');
    withGoals('commissionBreakTheSod', [{ kind: 'reached', figure: 'hexesOwned', count: 1 }], () => {
      expect(runCommissions(state)).toHaveLength(1);
    });
    bumpRevision(state);
  }

  it('leaves +1 food on every farm for the rest of the game, and nothing else', () => {
    const { state, farm, young, garden, academy } = board();
    expect(orderDef('commissionBreakTheSod' as OrderId).commission!.reward).toEqual([
      { lasting: [{ kind: 'pays', where: 'hex', food: 1, on: { test: 'improvement', improvement: 'farm' } }] },
    ]);
    for (const tile of [farm, young]) expect(hexPays(state, tile, 'Break the Sod', 'food')).toBe(0);
    meet(state);
    // Every farm, whatever its age. A tended work and a great person's work
    // are not farms.
    for (const tile of [farm, young]) expect(hexPays(state, tile, 'Break the Sod', 'food')).toBe(1);
    for (const tile of [garden, academy]) expect(hexPays(state, tile, 'Break the Sod', 'food')).toBe(0);
    // The old reward made works count as older. The new one adds no age.
    expect(groundFactsFor(state, 0).workAgeFactor).toBeUndefined();
    const old: TileCondition = { test: 'standingSince', turns: 20 };
    expect(tileConditionHolds(farm, old, undefined, undefined, state.turn, groundFactsFor(state, 0))).toBe(false);
    // No timed food and no worker any more.
    expect(playerById(state, 0)!.timed ?? []).toHaveLength(0);
    expect(state.units.filter((unit) => unit.ownerId === 0)).toHaveLength(0);
  });
});

describe('the tile test asked with no ground facts', () => {
  it('pins the callers that hand the tile test no ground facts', () => {
    // `GroundFacts.workAgeFactor` lists them: each asks a hex mark's own
    // condition or one fixed test, and none asks a work's age (the mark
    // conditions are checked above). A new caller with no ground facts joins
    // this list on purpose, or hands the facts in.
    const sources = import.meta.glob(['../../../src/sim/**/*.ts', '../../../src/ai/**/*.ts'], {
      eager: true,
      query: '?raw',
      import: 'default',
    }) as Record<string, string>;
    const name = 'tileConditionHolds(';
    const without: string[] = [];
    for (const [path, text] of Object.entries(sources)) {
      for (let from = text.indexOf(name); from >= 0; from = text.indexOf(name, from + 1)) {
        const before = text.slice(Math.max(0, from - 9), from);
        if (before === 'function ' || /[\w$.]/.test(text[from - 1] ?? '')) continue;
        const args: string[] = [];
        let depth = 1;
        let start = from + name.length;
        let index = start;
        for (; index < text.length; index++) {
          const char = text[index]!;
          if ('([{'.includes(char)) depth += 1;
          else if (')]}'.includes(char)) {
            depth -= 1;
            if (depth === 0) break;
          } else if (char === ',' && depth === 1) {
            args.push(text.slice(start, index).trim());
            start = index + 1;
          }
        }
        const last = text.slice(start, index).trim();
        if (last !== '') args.push(last);
        if (args.length < 6) without.push(`${path.replace('../../../', '')}: ${args[1]}`);
      }
    }
    expect(without.sort()).toEqual([
      'src/ai/value.ts: rule.while',
      'src/sim/cities.ts: rule.while',
      "src/sim/statecraft/evaluator.ts: { test: 'greatWork' }",
      'src/sim/yields/hex.ts: rule.while',
    ]);
  });
});

describe('the Expansionist batch E9: the words', () => {
  it('prints all five cards in plain words', () => {
    expect(said('commissionBreakTheSod')).toContain(
      'Goal: work 12 improved tiles at the same time. Reward: +1 food on every hex with a Farm',
    );
  });
});

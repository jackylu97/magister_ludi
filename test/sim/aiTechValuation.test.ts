/**
 * The bots' technology valuation (`techGoalTable`, `src/ai/bot.ts`; the chain in
 * `src/ai/chain.ts`) and the user's ruling of 2026-11-26 in `docs/flags.md`,
 * "The bots' technology valuation, and the suggestions that read it".
 *
 * The board: seed 11, a duel, two seats. Seat 0 founds its capital where its
 * settler stands, which is inland. The resources in the town's reach are
 * cleared, and each test plants its own on the town's hexes.
 *
 * The claims:
 *   1. A technology is worth the improvements it lets a Worker build on the
 *      seat's land, priced by the improvement plan (`openedGroundFor`,
 *      `src/ai/plan.ts`). Only hexes inside the borders count, and the first
 *      copy of a luxury is paid once.
 *   2. A building counts only in a town whose site admits it and that could
 *      stand its parent; a ship only for an empire with a coastal town; a piece
 *      that needs a resource only for an empire with that resource on its land.
 *   3. The real ranking (`readSeatRanking`) puts Husbandry's three Camps above
 *      Calendar's one Plantation, and keeps Sailing out of the rows the
 *      suggestions show for an inland empire. Since the city projects of
 *      2026-12-20, Calendar also opens The Fair, and its gold puts Calendar
 *      just above Husbandry on this board. The user's ruling of 2026-11-26
 *      allows a ranking the player does not expect, as long as the valuation
 *      is not wrong, so the test pins the reason.
 */

import { describe, expect, it } from 'vitest';

import SUGGESTION_DATA from '../../data/suggestions.json';
import { readSeatRanking } from '../../src/ai/advisor';
import { withAiTuning } from '../../src/ai/aiConfig';
import { botSitting, techGoalTable, valueContext } from '../../src/ai/bot';
import { techChain } from '../../src/ai/chain';
import type { BotCandidate, ValueTerm } from '../../src/ai/decision';
import { buildingDef } from '../../src/sim/buildingData';
import { foundCityAt } from '../../src/sim/cities';
import { type Tile, getTileAt, mapRange, offsetToAxial, tileIndex } from '../../src/sim/map';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { cityScopeAdmits } from '../../src/sim/statecraft';
import { techDef } from '../../src/sim/techData';
import { unitDef } from '../../src/sim/unitData';
import { VISIBLE } from '../../src/sim/visibility';
import { createGame } from './newGameHelpers';

const CONFIG = {
  seed: 11,
  sizeName: 'duel',
  barbarians: true,
  players: [
    { name: 'Ada', color: '#d4502e', isHuman: true },
    { name: 'Bors', color: '#3a7fe8' },
  ],
};

/** Seat 0's inland capital on the first turn, its reach cleared of resources and its own pieces sent home. */
function town(): { state: GameState; city: City } {
  const { state } = createGame(CONFIG);
  const settler = state.units.find((u) => u.ownerId === 0 && unitDef(u.type).foundsCity)!;
  const city = foundCityAt(state, 0, getTileAt(state.map, settler.col, settler.row)!);
  state.units = state.units.filter((u) => u.ownerId !== 0);
  for (const tile of mapRange(state.map, offsetToAxial(city.col, city.row), 3)) delete tile.resource;
  for (const tile of land(state, city)) delete tile.resource;
  bumpRevision(state);
  return { state, city };
}

/** The town's own hexes, the centre left out, land only. */
function land(state: GameState, city: City): Tile[] {
  return state.map.tiles.filter(
    (tile) =>
      state.tileOwner[tileIndex(state.map, tile.col, tile.row)] === city.id &&
      !(tile.col === city.col && tile.row === city.row) &&
      !['ocean', 'coast', 'lake', 'mountain'].includes(tile.terrain),
  );
}

/** Puts a resource on a hex with nothing built there, and lets the seat see it. */
function plantOn(state: GameState, tile: Tile, resource: string): Tile {
  tile.resource = resource as Tile['resource'];
  delete tile.improvement;
  state.visibility[0]![tileIndex(state.map, tile.col, tile.row)] = VISIBLE;
  bumpRevision(state);
  return tile;
}

/** The user's board: one Olives hex and three Camp resources in the capital's land. */
function campsAndOlives(): { state: GameState; city: City } {
  const made = town();
  const hexes = land(made.state, made.city);
  (['olives', 'deer', 'furs', 'ivory'] as const).forEach((resource, at) => plantOn(made.state, hexes[at]!, resource));
  return made;
}

/** The beeline's row for one technology, read fresh. */
function row(state: GameState, tech: string): BotCandidate {
  const table = techGoalTable(state, playerById(state, 0)!, botSitting(0));
  const name = techDef(tech as never).name;
  const found = table.candidates.find((candidate) => candidate.label === name);
  expect(found, `${name} is weighed`).toBeDefined();
  return found!;
}

/** Every term under a row, at any depth. */
function allTerms(terms: readonly ValueTerm[] | undefined): ValueTerm[] {
  const out: ValueTerm[] = [];
  for (const term of terms ?? []) {
    out.push(term);
    out.push(...allTerms(term.parts));
  }
  return out;
}

/** The term that prices the improvements a technology opens, or `undefined`. */
function groundTerm(candidate: BotCandidate, tech: string): ValueTerm | undefined {
  const name = techDef(tech as never).name;
  return allTerms(candidate.terms).find((term) => term.label.startsWith(`what ${name} lets a Worker build on`));
}

describe('a technology is worth the improvements it lets a Worker build', () => {
  it('prices the Plantation and the Camps on the seat’s own land through the improvement plan', () => {
    const { state } = campsAndOlives();
    const calendar = groundTerm(row(state, 'calendar'), 'calendar');
    const husbandry = groundTerm(row(state, 'husbandry'), 'husbandry');
    expect(calendar?.label).toBe("what Calendar lets a Worker build on 1 hex of this empire's land");
    expect(husbandry?.label).toBe("what Husbandry lets a Worker build on 3 hexes of this empire's land");
    expect(calendar!.value).toBeGreaterThan(0);
    expect(husbandry!.value).toBeGreaterThan(calendar!.value);
    // The plan's own figures: the luxury the Plantation opens is the plan's seam line.
    const lines = allTerms([calendar!]).map((term) => term.label);
    expect(lines.some((label) => label.includes('a luxury this empire owns no copy of'))).toBe(true);
  });

  it('pays the first copy of a luxury once, however many hexes hold it', () => {
    const { state, city } = town();
    const hexes = land(state, city);
    plantOn(state, hexes[0]!, 'olives');
    plantOn(state, hexes[1]!, 'olives');
    const ground = groundTerm(row(state, 'calendar'), 'calendar')!;
    expect(ground.label).toBe("what Calendar lets a Worker build on 2 hexes of this empire's land");
    const firsts = allTerms([ground]).filter((term) => term.label.includes('a luxury this empire owns no copy of'));
    expect(firsts).toHaveLength(1);
  });

  it('counts only hexes inside the borders, as the plan does', () => {
    const { state, city } = town();
    const outside = mapRange(state.map, offsetToAxial(city.col, city.row), 3).find(
      (tile) =>
        state.tileOwner[tileIndex(state.map, tile.col, tile.row)] === null &&
        !['ocean', 'coast', 'lake', 'mountain'].includes(tile.terrain),
    )!;
    plantOn(state, outside, 'olives');
    expect(groundTerm(row(state, 'calendar'), 'calendar')).toBeUndefined();
  });

  it('shuts the term off at a weight of nought', () => {
    const { state } = campsAndOlives();
    withAiTuning({ research: { groundWeight: 0 } }, () => {
      expect(groundTerm(row(state, 'husbandry'), 'husbandry')).toBeUndefined();
    });
    expect(groundTerm(row(state, 'husbandry'), 'husbandry')).toBeDefined();
  });
});

describe('an unlock counts only where the empire could use it', () => {
  it('gives an inland empire no Lighthouse and no Trireme for Sailing', () => {
    const { state, city } = town();
    expect(cityScopeAdmits(state, city, buildingDef('lighthouse').requiresSite!)).toBe(false);
    const labels = allTerms(row(state, 'sailing').terms).map((term) => term.label);
    expect(labels.some((label) => label.includes(buildingDef('lighthouse').name))).toBe(false);
    expect(labels.some((label) => label.includes(buildingDef('greatLighthouse').name))).toBe(false);
    const trireme = allTerms(row(state, 'sailing').terms).find((term) => term.label.startsWith(unitDef('trireme').name));
    expect(trireme).toEqual({ label: `${unitDef('trireme').name}: no town of this empire is on the coast`, value: 0 });
  });

  it('owes a building no parent: the Festival Court with no Monument standing', () => {
    // No building needs another building since 2026-12-21, so Epic Poetry's
    // Festival Court is owed in a town that holds no Monument.
    const name = buildingDef('festivalCourt').name;
    const step = (state: GameState): boolean =>
      allTerms(row(state, 'epicPoetry').terms).some((term) => term.label.startsWith(`${name} — in`));
    const { state, city } = town();
    expect(city.buildings).not.toContain('monument');
    expect(step(state)).toBe(true);
  });

  it('owes a Cathedral only in a town that follows a religion', () => {
    // A Cathedral may be built only in a town that follows a religion
    // (`BuildingDef.requiresReligion`, the user's ruling of 2026-12-21).
    // Castellany is too deep for the goal table on turn one, so this reads
    // the chain to the node directly.
    const cathedralStep = (state: GameState): boolean => {
      const player = playerById(state, 0)!;
      return techChain(state, player, valueContext(state, player), 'feudalism').steps.some(
        (step) => step.kind === 'building' && step.id === 'cathedral',
      );
    };
    const { state, city } = town();
    expect(buildingDef('cathedral').requiresReligion).toBe(true);
    expect(cathedralStep(state)).toBe(false);
    city.followers = { 0: city.population };
    bumpRevision(state);
    expect(cathedralStep(state)).toBe(true);
  });

  it('prices a piece that needs a resource only when the empire has one on its land', () => {
    const { state, city } = town();
    const chariot = unitDef('chariot').name;
    const line = (board: GameState): ValueTerm =>
      allTerms(row(board, 'theWheel').terms).find((term) => term.label.startsWith(chariot))!;
    expect(line(state)).toEqual({ label: `${chariot}: it needs Horses or Camels, and this empire has none on its land`, value: 0 });
    plantOn(state, land(state, city)[0]!, 'horses');
    // The piece is priced again. The Wheel lands past the horizon on this
    // board, so it is the undiscounted worth that shows it.
    const priced = line(state);
    expect(priced.label).toBe(chariot);
    expect(priced.parts?.[0]?.value ?? 0).toBeGreaterThan(0);
  });
});

describe('the real ranking', () => {
  it('ranks Husbandry above Calendar except for The Fair, and Sailing out of the rows the suggestions show', () => {
    const { state, city } = campsAndOlives();
    expect(cityScopeAdmits(state, city, { test: 'coastal' })).toBe(false);
    const techs = readSeatRanking(state, 0, 'test').techs.map((entry) => entry.tech);
    expect(techs.indexOf('husbandry')).toBeGreaterThanOrEqual(0);
    expect(techs.indexOf('calendar')).toBeGreaterThanOrEqual(0);
    // The project Calendar opens is the whole of Calendar's lead: without it,
    // the Camps outrank the Plantation.
    const calendar = row(state, 'calendar');
    const fair = allTerms(calendar.terms).find((term) => term.label === 'The Fair, the project it opens');
    expect(fair, 'Calendar prices The Fair').toBeDefined();
    expect(fair!.value).toBeGreaterThan(0);
    expect(calendar.score - fair!.value).toBeLessThan(row(state, 'husbandry').score);
    // The Fair waits for a town to raise it, as a building's copy does.
    expect(fair!.parts!.some((term) => term.op === 'mul' && term.label.includes('the towns to raise it'))).toBe(true);
    expect(techs.slice(0, SUGGESTION_DATA.showRule.techTop)).not.toContain('sailing');
  });
});

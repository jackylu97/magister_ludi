/**
 * What a technology does to the army that stands (`src/ai/upgradePlan.ts`), and
 * the order that the beeline finishes technologies in (`firstOnTheWay`, `bot.ts`).
 * Step 2 of `docs/plans/bot-decision-forecasts.md`.
 */
import { describe, expect, it } from 'vitest';
import { botSitting, researchCommand, techGoalTable, valueContext } from '../../src/ai/bot';
import { techChain } from '../../src/ai/chain';
import { armyAfter, touchesArmy, upgradeTerm } from '../../src/ai/upgradePlan';
import type { BotCandidate } from '../../src/ai/decision';
import { foundCityAt } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { bumpRevision, createUnit, type GameState } from '../../src/sim/state';
import {
  chooseResearchFor, completeCurrentResearch, explainTechCost, foldTechCost, grantCapturedTechnology,
  previewUpgrades, researchExpansion, researchPlan,
} from '../../src/sim/tech';
import type { TechId } from '../../src/sim/techData';
import { at, bareState } from './improvementHelpers';
import { recordedGame } from './recordedGameHelpers';

const PANOPLY = 'bronzePanoply' as TechId;
const SEAT = 0;

/** Fix the army and supply so later changes to the recorded trades cannot change either. */
function board(copies = 9): GameState {
  const state = bareState(18, 10);
  const player = state.players[SEAT]!;
  player.techsResearched = ['agriculture'];
  player.techsResearched.push(...researchExpansion(state, SEAT, PANOPLY).slice(0, -1));
  const tile = at(state, 7, 5);
  if (copies > 0) {
    tile.resource = 'obsidian';
    tile.resourceCopies = copies;
  }
  foundCityAt(state, SEAT, tile);
  for (let col = 1; col <= 12; col++) createUnit(state, SEAT, 'warrior', col, 4);
  player.sciencePool = foldTechCost(explainTechCost(state, player, PANOPLY)) - 1;
  bumpRevision(state);
  return state;
}

/** Keep the developed empire and put Philosophy one science point from completion. */
function researchBoard() {
  const { state } = recordedGame('driver-standard', 61);
  const player = state.players[4]!;
  chooseResearchFor(state, player.id, 'philosophy', 'replace');
  player.sciencePool = foldTechCost(explainTechCost(state, player, 'philosophy')) - 1;
  bumpRevision(state);
  return { state, player };
}

function armyOf(state: GameState): Map<number, string> {
  return new Map(state.units.filter((unit) => unit.ownerId === SEAT).map((unit) => [unit.id, unit.type]));
}

/** The pieces whose type changed between two boards, with the new type. */
function changed(before: Map<number, string>, after: Map<number, string>): [number, string][] {
  return [...after].filter(([id, type]) => before.has(id) && before.get(id) !== type);
}

const listed = (state: GameState): [number, string][] =>
  previewUpgrades(state, SEAT, [PANOPLY]).upgrades.map((row) => [row.unitId, row.to]);

describe('the preview of an army’s upgrades', () => {
  it('names the nine pieces that the captured technology upgrades, and leaves the board alone', () => {
    const state = board();
    const before = armyOf(state);
    expect([...before.values()].filter((type) => type === 'warrior')).toHaveLength(12);
    const print = JSON.stringify(state);
    const preview = listed(state);
    expect(preview).toHaveLength(9);
    expect(JSON.stringify(state)).toBe(print);
    grantCapturedTechnology(state, state.players[SEAT]!, PANOPLY);
    expect(preview).toEqual(changed(before, armyOf(state)));
  });

  it('agrees with a technology that is finished by research', () => {
    const state = board();
    const player = state.players[SEAT]!;
    const before = armyOf(state);
    const preview = listed(state);
    player.researching = PANOPLY;
    player.researchQueue = [];
    completeCurrentResearch(state, player);
    expect(player.techsResearched).toContain(PANOPLY);
    expect(changed(before, armyOf(state))).toEqual(preview);
  });

  it('stops where the obsidian stops', () => {
    for (const [copies, wanted] of [[50, 12], [1, 1], [0, 0]] as const) {
      const state = board(copies);
      const preview = listed(state);
      expect(preview).toHaveLength(wanted);
      const before = armyOf(state);
      grantCapturedTechnology(state, state.players[SEAT]!, PANOPLY);
      expect(changed(before, armyOf(state))).toEqual(preview);
    }
  });

  it('carries the army along a road, so a later technology finds the pieces the first one made', () => {
    const state = board();
    const first = previewUpgrades(state, SEAT, [PANOPLY]);
    expect(previewUpgrades(first.board, SEAT, []).upgrades).toEqual([]);
    const ctx = valueContext(state, state.players[SEAT]!);
    expect(touchesArmy(ctx, PANOPLY)).toBe(true);
    expect(armyAfter(ctx, [], PANOPLY)!.upgrades).toEqual(first.upgrades);
  });
});

describe('the research score', () => {
  const chainOf = (state: GameState) =>
    techChain(state, state.players[SEAT]!, valueContext(state, state.players[SEAT]!), PANOPLY);

  it('counts the upgraded soldiers, and no new soldier when the upgrades take every copy', () => {
    const state = board();
    const ctx = valueContext(state, state.players[SEAT]!);
    const term = upgradeTerm(ctx, armyAfter(ctx, [], PANOPLY)!)!;
    expect(term.parts![0]!.value).toBe(9 * (35 - 20) * ctx.ai.weights.military);
    const labels = chainOf(state).gifts.terms.map((row) => row.label);
    expect(labels).toContain('9 soldiers upgraded at once');
    expect(labels).toContain('Swordsman: the upgrades take every copy of its resource');
  });

  it('counts one new soldier, not one for each type, when no old soldier stands', () => {
    const state = board();
    state.units = state.units.filter((unit) => unit.ownerId !== SEAT || unit.type !== 'warrior');
    bumpRevision(state);
    const terms = chainOf(state).gifts.terms;
    expect(terms.some((row) => row.label.includes('upgraded at once'))).toBe(false);
    const soldiers = terms.filter((row) => /^(Spear Guard|Swordsman)/.test(row.label));
    expect(soldiers).toHaveLength(2);
    expect(soldiers.filter((row) => row.value > 0)).toHaveLength(1);
  });
});

describe('the order of technologies', () => {
  const placed = (row: BotCandidate): boolean => row.terms.some((term) => term.label.startsWith('(before '));

  it('finishes a technology that is nearly done before it starts a long road', () => {
    const { state, player } = researchBoard();
    expect(player.researching).toBe('philosophy');
    const table = techGoalTable(state, player);
    expect(table.goal).toBe('philosophy');
    expect(table.candidates.filter((row) => row.chosen)).toHaveLength(1);
    // No row is charged for science that the simulation keeps.
    expect(table.candidates.every((row) => row.terms.every((term) => !term.label.includes('left standing')))).toBe(true);
  });

  it('leaves a technology under way when a better one is as near', () => {
    const { state, player } = researchBoard();
    // Without the banked science, Philosophy loses its timing advantage.
    player.sciencePool = 0;
    bumpRevision(state);
    const table = techGoalTable(state, player);
    expect(table.goal).not.toBe('philosophy');
    expect(placed(table.candidates.find((row) => row.chosen)!)).toBe(true);
  });
});

describe('the plan holds the short road and the goal behind it', () => {
  it('sends the short road, then queues the goal, then sends nothing', () => {
    const { state, player } = researchBoard();
    const sitting = botSitting(player.id);
    const table = techGoalTable(state, player, sitting);
    expect(table.aim).not.toBe(table.goal);
    const sent: string[] = [];
    for (;;) {
      const decision = researchCommand(state, player.id, sitting);
      if (decision === null) break;
      expect(applyCommand(state, decision.command).ok).toBe(true);
      sent.push((decision.command as { techId: string }).techId);
      expect(sent.length).toBeLessThan(4);
    }
    const plan = researchPlan(player);
    expect(plan[0]).toBe('philosophy');
    expect(plan[plan.length - 1]).toBe(table.aim);
    // Both are live chains, the short road first, and the goal's waits for it.
    const chains = valueContext(state, player).chains;
    const first = chains.find((row) => row.goal === table.goal);
    const aim = chains.find((row) => row.goal === table.aim)!;
    expect(aim.researchDelay).toBeGreaterThan(first?.researchDelay ?? 0);
  });
});

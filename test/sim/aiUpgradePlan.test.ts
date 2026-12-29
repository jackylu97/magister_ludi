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
import { applyCommand } from '../../src/sim/commands';
import { bumpRevision, type GameState } from '../../src/sim/state';
import { completeCurrentResearch, grantCapturedTechnology, previewUpgrades, researchPlan } from '../../src/sim/tech';
import type { TechId } from '../../src/sim/techData';
import { recordedGame } from './recordedGameHelpers';

const PANOPLY = 'bronzePanoply' as TechId;
const SEAT = 4;

/** The audit's board: twelve Warriors, and obsidian for nine of them. */
function board(): GameState {
  return recordedGame('driver-standard', 51).state;
}

/** Gives every obsidian and copper hex this many copies, or takes them away at nought. A Swordsman needs one. */
function ore(state: GameState, copies: number): void {
  for (const tile of state.map.tiles) {
    if (tile.resource !== 'obsidian' && tile.resource !== 'copper') continue;
    if (copies > 0) tile.resourceCopies = copies;
    else {
      delete tile.resource;
      delete tile.resourceCopies;
    }
  }
  bumpRevision(state);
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
      const state = board();
      ore(state, copies);
      const preview = listed(state);
      if (copies === 1) expect(preview.length).toBeLessThan(9);
      else expect(preview).toHaveLength(wanted);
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
    const { state } = recordedGame('driver-standard', 61);
    const player = state.players[SEAT]!;
    expect(player.researching).toBe('philosophy');
    const table = techGoalTable(state, player);
    expect(table.goal).toBe('philosophy');
    expect(table.candidates.filter((row) => row.chosen)).toHaveLength(1);
    // No row is charged for science that the simulation keeps.
    expect(table.candidates.every((row) => row.terms.every((term) => !term.label.includes('left standing')))).toBe(true);
  });

  it('leaves a technology under way when a better one is as near', () => {
    const { state } = recordedGame('driver-standard', 61);
    const player = state.players[SEAT]!;
    // The science spent on Rhetoric stays there, but Rhetoric now gives nothing sooner:
    // the seat aims at it with nothing banked.
    player.sciencePool = 0;
    bumpRevision(state);
    const table = techGoalTable(state, player);
    expect(table.goal).not.toBe('philosophy');
    expect(placed(table.candidates.find((row) => row.chosen)!)).toBe(true);
  });
});

describe('the plan holds the short road and the goal behind it', () => {
  it('sends the short road, then queues the goal, then sends nothing', () => {
    const { state } = recordedGame('driver-standard', 61);
    const player = state.players[SEAT]!;
    const sitting = botSitting(SEAT);
    const table = techGoalTable(state, player, sitting);
    expect(table.aim).not.toBe(table.goal);
    const sent: string[] = [];
    for (;;) {
      const decision = researchCommand(state, SEAT, sitting);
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

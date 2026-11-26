/** Compare spectator and regular execution on the same saved early and late positions. */
import { describe, expect, it } from 'vitest';
import { nextBotDecision } from '../../src/ai/bot';
import { type BotCandidate, type ValueTerm, foldTerms } from '../../src/ai/decision';
import { driveBots } from '../../src/ai/driver';
import { type BotStep, createBotStepper } from '../../src/ai/stepper';
import { dispatch, snapshotState } from '../../src/sim/game';
import { recordedGame } from './recordedGameHelpers';
import type { RecordedGameId } from './recordedGameSpecs';

function partFailures(terms: readonly ValueTerm[], where: string): string[] {
  const failures: string[] = [];
  for (const term of terms) {
    if (term.parts === undefined) continue;
    const folded = foldTerms(term.parts);
    if (folded !== term.value) failures.push(`${where}: ${term.label}: parts ${folded}, value ${term.value}`);
    failures.push(...partFailures(term.parts, `${where}/${term.label}`));
  }
  return failures;
}
function foldFailures(candidates: readonly BotCandidate[], where: string): string[] {
  const failures: string[] = [];
  for (const candidate of candidates) {
    if (foldTerms(candidate.terms) !== candidate.score) failures.push(`${where}: ${candidate.label}: terms differ from score`);
    failures.push(...partFailures(candidate.terms, `${where}/${candidate.label}`));
  }
  return failures;
}

const scenarios: { id: RecordedGameId; turn: number }[] = [
  ...[1, 21, 41, 61, 81, 97].map((turn) => ({ id: 'decision-standard' as const, turn })),
  ...[41, 81].map((turn) => ({ id: 'six-duel' as const, turn })),
];
const results = new Map<string, BotStep[]>();

function compareScenario(id: RecordedGameId, turn: number): BotStep[] {
  const key = `${id}/${turn}`;
  const previous = results.get(key);
  if (previous) return previous;
  const driven = recordedGame(id, turn);
  const walked = recordedGame(id, turn);
  const rebuilt = recordedGame(id, turn);
  const start = walked.log.length;
  const warnings: string[] = [];
  const options = { warn: (message: string) => warnings.push(message) };
  const stepper = createBotStepper(walked, options);
  const steps: BotStep[] = [];
  for (let i = 0; i < 2 && driven.state.winnerId === null; i++) {
    const before = driven.state.turn;
    driveBots(driven, options);
    steps.push(...stepper.playTurn());
    expect(driven.state.turn).toBe(before + 1);
  }
  expect(warnings).toEqual([]);
  expect(walked.log.slice(start)).toEqual(driven.log.slice(start));
  expect(snapshotState(walked.state)).toBe(snapshotState(driven.state));
  for (const command of walked.log.slice(start)) expect(dispatch(rebuilt, command).ok).toBe(true);
  expect(snapshotState(rebuilt.state)).toBe(snapshotState(walked.state));
  expect(steps.length).toBeGreaterThan(0);
  expect(steps.flatMap((step) => foldFailures(step.decision.candidates, `${step.turn}/${step.decision.kind}`))).toEqual([]);
  for (const step of steps) expect(step.decision.summary.length).toBeGreaterThan(0);
  const once = nextBotDecision(rebuilt.state, 0);
  expect(JSON.stringify(nextBotDecision(rebuilt.state, 0))).toBe(JSON.stringify(once));
  results.set(key, steps);
  return steps;
}

describe('spectator and regular bots on recorded positions', () => {
  for (const { id, turn } of scenarios) {
    it(`${id} at turn ${turn}: identical commands, state, replay and score breakdowns`, () => {
      compareScenario(id, turn);
    }, 120_000);
  }
  it('exercises the normal decision kinds across the positions', () => {
    const allSteps = scenarios.flatMap(({ id, turn }) => compareScenario(id, turn));
    const kinds = new Set(allSteps.map((step) => step.decision.kind));
    for (const kind of ['build', 'draft', 'endTurn', 'focus', 'purchase', 'research', 'unitOrder']) {
      expect(kinds, kind).toContain(kind);
    }
    expect(allSteps.length).toBeGreaterThan(300);
  }, 300_000);
});

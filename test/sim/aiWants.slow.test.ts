/**
 * The want-book claims that need a played game, moved here from
 * `aiWants.test.ts` because a bot game of forty to sixty turns is slow by kind.
 * Each claim keeps a fast check on an arranged or briefly played board in the
 * core file.
 *
 * Three of these tests used to play the same duel for themselves (forty,
 * fifty-six and sixty turns of `createGame(CONFIG)` under the bot stepper).
 * The stepper is a pure function of the game, so the duel is now played once,
 * for sixty turns, and every step is recorded; each test reads the turns it
 * used to play. Two tests need a different game and still play their own: the
 * focus arm's regression board is another seed, and the research count is
 * now counted from the same stepper run.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { BotDecision } from '../../src/ai/bot';
import { foldTerms } from '../../src/ai/decision';
import { createBotStepper } from '../../src/ai/stepper';
import { CONFIG, partFoldFailures } from './aiWantsHelpers';
import { createGame } from './newGameHelpers';
import { recordedGame } from './recordedGameHelpers';
import { stockStandardDecks } from './statecraftHelpers';

/**
 * The decks are stocked for the file, as in `aiWants.test.ts`: every
 * pre-rework Order row is retired, so a draft has nothing to deal unless the
 * bench un-retires rows. The restore runs after the last test because the
 * module graph outlives the file.
 */
let restoreShelf: () => void = () => {};
beforeAll(() => {
  restoreShelf = stockStandardDecks();
});
afterAll(() => restoreShelf());

/** One step the stepper took, the stepper call it came from, and the rules' answer. */
interface PlayedStep {
  decision: BotDecision;
  /** Which `playTurn` call produced it, counting from 0. */
  sitting: number;
  /** The game turn the step was taken on. */
  turn: number;
  ok: boolean;
}

/** How many turns the shared duel is played: the longest any test here reads. */
const DUEL_TURNS = 60;

let played: PlayedStep[] | null = null;

/** The standard duel, played `DUEL_TURNS` turns by the bot stepper, once. */
function playedDuel(): PlayedStep[] {
  if (played !== null) return played;
  const game = createGame(CONFIG);
  const stepper = createBotStepper(game, { warn: () => {} });
  const record: PlayedStep[] = [];
  for (let sitting = 0; sitting < DUEL_TURNS; sitting++) {
    for (const step of stepper.playTurn()) {
      record.push({ decision: step.decision, sitting, turn: step.turn, ok: step.result.ok });
    }
  }
  played = record;
  return record;
}

describe('the focus arm, over a played duel', () => {
  /**
   * **The arm, on a board nobody arranged.** A bench of identical hills cannot
   * exercise this: the two sheets pick the same hexes when every hex is the
   * same, so the difference the arm exists to price is nought by construction.
   * The standard duel is where the two sheets actually disagree, and the arm is
   * reached there in both directions inside `FOCUS_TURNS`.
   */
  function focusSteps(): PlayedStep[] {
    return playedDuel().filter((step) => step.sitting < FOCUS_TURNS && step.decision.kind === 'focus');
  }

  // Re-aimed 2026-09-05 (the levy's own count, `isFieldSoldier`, and the focus
  // arm's idempotence pass): seat 0 leans its capital on the hammers at t29 and
  // its two other towns at t33 and t39, the first town is put back at t53, and
  // seat 1's town is told the balanced ordering at t44. The window is what the
  // two directions need on this board, not a number with an opinion — it was 40
  // while the arm's story ran from t32 to t35.
  const FOCUS_TURNS = 56;

  /** Every focus order on one played board must be a town's first that turn. */
  function expectOneOrderPerTownPerTurn(steps: readonly { decision: BotDecision; turn: number }[]): void {
    const last = new Map<number, { focus?: string; avoidGrowth?: boolean }>();
    const perTurn = new Set<string>();
    for (const step of steps) {
      const command = step.decision.command;
      if (command.type !== 'setCitizenFocus') throw new Error('Expected a citizen focus command');
      const previous = last.get(command.cityId);
      // A command can change growth without changing the chosen yield focus.
      const changed = (command.focus !== undefined && command.focus !== previous?.focus) ||
        (command.avoidGrowth !== undefined && command.avoidGrowth !== previous?.avoidGrowth);
      expect(changed, `turn ${step.turn}, city ${command.cityId}: repeated citizen settings`).toBe(true);
      last.set(command.cityId, {
        ...previous,
        ...(command.focus === undefined ? {} : { focus: command.focus }),
        ...(command.avoidGrowth === undefined ? {} : { avoidGrowth: command.avoidGrowth }),
      });
      const key = `${step.turn}:${command.cityId}`;
      expect(perTurn.has(key)).toBe(false);
      perTurn.add(key);
    }
  }

  it('points a town at the hammers and takes it back, and the rules accept both', () => {
    // Measured on this board (2026-09-05): seat 0 leans its capital on the
    // hammers at t29 while an engine is waiting on them and puts a town back at
    // t53 when the engine is standing — which is the whole of the arm's
    // sentence, in both directions, on a board nobody arranged.
    // Since bot batch BP13b the lean may be any of the three sheets
    // (`growth.allFocusSheets`), so the claim is a lean and a way back.
    const steps = focusSteps();
    expect(steps.length).toBeGreaterThan(0);
    const words = steps.map((step) => (step.decision.command as { focus?: string }).focus);
    expect(words.some((word) => word !== 'default')).toBe(true);
    expect(words).toContain('default');
    // A command this bot proposes is a command the rules take — the discipline
    // every arm keeps, and the reason `driver.ts` treats a refusal as a bug.
    for (const step of steps) expect(step.ok).toBe(true);
  });

  it('does not repeat citizen settings or issue two focus commands to a city in one turn', () => {
    // Idempotence by construction — the research plan's lesson, and what keeps
    // the driver's loop finite. It stands on three things, and all three are
    // `focusCommand`'s docblock:
    //
    //   · the appraisal is a function of the ground and of the sitting's frozen
    //     readings, never of the focus it is about — the two live readings go
    //     through `foodUnder`, which shifts the town's quote to the sheet in
    //     question rather than patching a staged total by a raw tile difference;
    //   · the seats it fills are `chooseCitizens`' own cap rather than the
    //     length of an assignment the arm's own command is about to refresh;
    //   · and the sitting will not ask a town twice, so a board that genuinely
    //     moves mid-turn (a card slotted, a hex bought) is re-read next turn
    //     rather than re-ordered this one.
    expectOneOrderPerTownPerTurn(focusSteps());
  });

  it('holds its word on the board that used to burn a seat\'s whole command budget', () => {
    // Keep the developed regression position under the same stocked card table.
    // New decisions still exercise focus changes through the original final turn.
    const game = recordedGame('focus-regression', 31);
    const stepper = createBotStepper(game, { warn: () => {} });
    const steps: { decision: BotDecision; turn: number; ok: boolean }[] = [];
    while (game.state.turn < 53 && game.state.winnerId === null) {
      for (const step of stepper.playTurn()) {
        if (step.decision.kind === 'focus') {
          steps.push({ decision: step.decision, turn: step.turn, ok: step.result.ok });
        }
      }
    }
    expect(steps.length).toBeGreaterThan(0);
    expectOneOrderPerTownPerTurn(steps);
    for (const step of steps) expect(step.ok).toBe(true);
  });

  it('prints the available focus choices and folds every candidate from its own terms', () => {
    let fullTables = 0;
    for (const { decision, ok } of focusSteps()) {
      const { command, candidates, summary } = decision;
      expect(ok).toBe(true);
      expect(command.type).toBe('setCitizenFocus');
      if (command.type !== 'setCitizenFocus') throw new Error('Expected a focus order');
      const labels = candidates.map(candidate => candidate.label);
      const chosen = candidates.filter(candidate => candidate.chosen);
      const nonFood = command.focus === 'production' ? 'work the hammers' : 'work the coin';
      if (command.avoidGrowth !== undefined) {
        const action = command.avoidGrowth ? 'stop growing' : 'grow again';
        expect(labels[0]).toMatch(new RegExp(`: ${action}$`));
        if (command.focus !== undefined) expect(['production', 'gold']).toContain(command.focus);
        expect(labels.slice(1)).toEqual(command.focus === undefined ? [] : [nonFood]);
        expect(chosen).toEqual(candidates);
      } else if (summary.includes('no spare happiness')) {
        expect(['production', 'gold']).toContain(command.focus);
        expect(labels).toEqual([nonFood]);
        expect(chosen).toEqual(candidates);
      } else {
        fullTables++;
        expect(labels).toEqual(['work the hammers', 'work the harvest', 'work the coin', 'the balanced ordering']);
        expect(chosen).toHaveLength(1);
        expect(candidates[0]!.terms[0]!.label).toContain('what the people would make');
      }
      for (const candidate of candidates) {
        expect(foldTerms(candidate.terms)).toBe(candidate.score);
        expect(partFoldFailures(candidate.terms, candidate.label)).toEqual([]);
      }
      expect(summary.length).toBeGreaterThan(0);
    }
    expect(fullTables).toBeGreaterThan(0);
  });

  it('charges the growth it delays the keep of the citizen it delays (batch X5b)', () => {
    // The arithmetic is pinned on an arranged bench in `aiAppraisal.test.ts`;
    // what this asks is that the line is *there* on a board the bot actually
    // played — a charge that only appears on an arranged bench is a charge no
    // game ever pays. Every growth term found carries the ground and the keep,
    // and the citizen's worth is the fold of the two.
    const steps = focusSteps();
    const growths = steps
      .flatMap((step) => step.decision.candidates)
      .flatMap((candidate) => candidate.terms)
      .filter((term) => term.label.includes('the next citizen arrives in'));
    expect(growths.length).toBeGreaterThan(0);
    for (const growth of growths) {
      const printed = JSON.stringify(growth);
      expect(printed).toContain('the ground it would work');
      expect(printed).toContain('the happiness one more citizen demands');
      const worth = growth.parts!.find((part) => part.label.includes('what the next citizen is worth'))!;
      const keep = worth.parts!.find((part) => part.label.includes('happiness'))!;
      expect(keep.value).toBeLessThan(0);
      expect(foldTerms(worth.parts!)).toBe(worth.value);
      expect(foldTerms(growth.parts!)).toBe(growth.value);
    }
  });
});

describe('the draft plan, over a played duel', () => {
  it('answers every hand with its best card, a Reform or a reroll', () => {
    let drafts = 0;
    for (const step of playedDuel()) {
      if (step.decision.kind !== 'draft' || step.decision.command.type !== 'chooseOrder') continue;
      drafts += 1;
      expect(step.ok).toBe(true);
      const chosen = step.decision.candidates.find((candidate) => candidate.chosen)!;
      for (const other of step.decision.candidates) expect(chosen.score).toBeGreaterThanOrEqual(other.score);
    }
    expect(drafts).toBeGreaterThan(0);
  });
});

describe('the chain in the book, over a played duel', () => {
  it('limits research plan replacements and appends at most one further goal per seat per turn', () => {
    // The bot can add its long-term goal without changing the current plan.
    const appended = new Set<string>();
    let replacements = 0;
    for (const step of playedDuel()) {
      const command = step.decision.command;
      if (step.sitting >= 40 || command.type !== 'chooseResearch') continue;
      expect(step.ok).toBe(true);
      if (command.queue === 'append') {
        const key = `${step.turn}/${command.playerId}`;
        expect(appended.has(key), key).toBe(false);
        appended.add(key);
      } else {
        replacements++;
      }
    }
    expect(replacements).toBeGreaterThan(0);
    expect(replacements).toBeLessThanOrEqual(19);
  });
});

/**
 * **The fold audit over batch 6's own terms.**
 *
 * `aiPersona.test.ts` pins that every candidate's score is the fold of its
 * terms; this is the other half of `decision.ts`' contract for the arithmetic
 * this batch added — every *nested* part folds to the term above it — and it is
 * asked only of the candidates that actually carry a new term, so a pass that
 * quietly stopped emitting them would fail the count rather than the fold.
 */
describe('batch 6’s terms', () => {
  it('fold to their own values wherever they are printed', () => {
    const marks = [
      'buy the engines', // the hammer premium
      'the culture price', // culture's shadow price, in a printed yield
      'what the people would make on the other hexes', // the focus arm
    ];
    const seen = new Set<string>();
    const failures: string[] = [];
    // Forty rather than thirty since batch 8: on the retuned sheet the focus arm
    // (and with it the hammer premium's positive face) is first reached at t32.
    for (const step of playedDuel().filter((played) => played.sitting < 40)) {
      for (const candidate of step.decision.candidates) {
        if (candidate.rejected !== undefined) continue;
        const printed = JSON.stringify(candidate.terms);
        for (const mark of marks) if (printed.includes(mark)) seen.add(mark);
        if (foldTerms(candidate.terms) !== candidate.score) {
          failures.push(`${step.decision.kind}/${candidate.label}: score is not its fold`);
        }
        failures.push(...partFoldFailures(candidate.terms, `${step.decision.kind}/${candidate.label}`));
      }
    }
    expect(failures).toEqual([]);
    // Every term this batch added is actually printed somewhere in forty turns
    // of a duel — the claim that keeps the audit above from being vacuous. The
    // hammer premium's *negative* face is not on the list and deliberately: a
    // duel's first thirty turns never run out of engines to raise, so the charge
    // for hammers nobody is waiting on is pinned directly instead (see 'folds as
    // a difference from the table').
    expect([...seen].sort()).toEqual([...marks].sort());
  });
});

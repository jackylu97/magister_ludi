import { describe, expect, it } from 'vitest';
import { aiConfigFor } from '../../src/ai/aiConfig';
import { allianceWorth } from '../../src/ai/pacts';
import { forecastTide } from '../../src/sim/religion';
import { RULES } from '../../src/sim/rulesData';
import { bumpRevision, playerById } from '../../src/sim/state';
import { explainTechCost, foldTechCost, researchPlan } from '../../src/sim/tech';
import { recordedGame } from './recordedGameHelpers';

describe('income within the forecast', () => {
  it('counts only majorities during the open part of a mission', () => {
    const { state } = recordedGame('six-duel', 81);
    const town = { ...state.cities[0]!, population: 1, followers: { 0: 1 }, pressureBank: {} };
    const before = JSON.stringify(town);
    const amount = RULES.religion.pressurePerConvert;
    const run = (from: number) => forecastTide(town, 0, 5, [0, 0], [{ religion: 1, from, amount }], null, 2);
    expect(run(2)).toMatchObject({ turnsHeld: 1, turnsHeldAfterWait: 0 });
    expect(run(4)).toMatchObject({ turnsHeld: 3, turnsHeldAfterWait: 1 });
    expect(run(6)).toMatchObject({ turnsHeld: 5, turnsHeldAfterWait: 3 });
    const converted = forecastTide({ ...town, followers: {} }, 0, 5, [0], [{ religion: 0, from: 4, amount }], null, 2);
    expect(converted).toMatchObject({ turnsHeld: 2, turnsHeldAfterWait: 2 });
    forecastTide(town, 0, 5, [0, amount], [], 1, 2);
    expect(JSON.stringify(town)).toBe(before);
  });

  it('prices a learning alliance by the research the partner helps finish', () => {
    const { state } = recordedGame('six-standard', 81);
    const player = playerById(state, 1)!;
    const ai = aiConfigFor(player.persona, player.id);
    const helpful = playerById(state, 2)!;
    const other = playerById(state, 5)!;
    const worth = (id: number) => allianceWorth(state, player, playerById(state, id)!, 'learning', ai);
    const [head, next] = researchPlan(player);
    expect(head).toBe('silkRoad');
    const cost = (id: number | null) => foldTechCost(explainTechCost(state, player, head!, id));
    expect(cost(helpful.id)).toBeLessThan(cost(null));
    expect(cost(other.id)).toBe(cost(null));
    expect(worth(helpful.id)).toBeGreaterThan(0);
    expect(worth(other.id)).toBe(0);
    other.techsResearched.push(next!);
    bumpRevision(state);
    expect(worth(other.id)).toBeGreaterThan(0);
    player.researchQueue = [];
    bumpRevision(state);
    expect(worth(other.id)).toBe(0);
  });
});

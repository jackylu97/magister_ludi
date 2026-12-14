/**
 * The base pay of a trading post, and the two small readers beside it.
 *
 * An established post pays its empire `rules.trade.postGold` gold a turn plus
 * `postConnectionPercent` of what a city connection to a town of that size
 * pays. The user's ruling of 2026-12-07, built on 2026-12-14. Every post pays,
 * in a town of your own or abroad, and a war with the host stops the pay.
 */
import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { explainEmpireGold } from '../../src/sim/empireGold';
import { postGold, postTermTurns, postTurnsLeft } from '../../src/sim/routes';
import { RULES } from '../../src/sim/rulesData';
import { bumpRevision } from '../../src/sim/state';
import { eligibleFor } from '../../src/sim/statecraft';
import { smallSetFromAge } from '../../src/sim/statecraftData';
import { techDef } from '../../src/sim/techData';
import { at, bareState } from './improvementHelpers';

function world() {
  const state = bareState(30, 9);
  state.wars = [];
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const abroad = foundCityAt(state, 1, at(state, 12, 4));
  abroad.population = 12;
  home.population = 5;
  bumpRevision(state);
  return { state, home, abroad };
}

/** What a post in a town of this size should pay, from the rules alone. */
function expected(population: number): number {
  const connection = Math.floor(population / RULES.trade.connectionPerPop);
  return RULES.trade.postGold + (connection * RULES.trade.postConnectionPercent) / 100;
}

describe('the gold a trading post pays', () => {
  it('pays nothing until the post is established, and counts the turns left', () => {
    const { state, abroad } = world();
    expect(postTurnsLeft(state, abroad, 0)).toBeUndefined();
    abroad.posts = [{ by: 0, since: state.turn - postTermTurns() + 3 }];
    expect(postGold(state, abroad, 0)).toBe(0);
    expect(postTurnsLeft(state, abroad, 0)).toBe(3);
    expect(explainEmpireGold(state, 0).some((line) => line.source.startsWith('Trading posts'))).toBe(false);
  });

  it('pays the flat gold plus a share of the connection gold once established', () => {
    const { state, home, abroad } = world();
    abroad.posts = [{ by: 0, since: state.turn - postTermTurns() }];
    home.posts = [{ by: 0, since: state.turn - postTermTurns() }];
    expect(postTurnsLeft(state, abroad, 0)).toBe(0);
    expect(postGold(state, abroad, 0)).toBe(expected(12));
    // A post in a town of your own pays by the same rule.
    expect(postGold(state, home, 0)).toBe(expected(5));
    // The other empire holds no post there, so it is paid nothing.
    expect(postGold(state, abroad, 1)).toBe(0);

    const line = explainEmpireGold(state, 0).find((one) => one.source.startsWith('Trading posts'));
    expect(line?.source).toBe('Trading posts · 2 posts');
    expect(line?.gold).toBe(expected(12) + expected(5));
    expect(line?.kind).toBe('income');
  });

  it('stops while the empire is at war with the host, and the post stays', () => {
    const { state, abroad } = world();
    abroad.posts = [{ by: 0, since: state.turn - postTermTurns() }];
    state.wars = [{ a: 0, b: 1 }] as never;
    bumpRevision(state);
    expect(postGold(state, abroad, 0)).toBe(0);
    expect(postTurnsLeft(state, abroad, 0)).toBe(0);
  });
});

describe('the small set holds its percentage cards back until age 3', () => {
  it('deals a listed tier 2 card only once the seat has a technology of that age', () => {
    const state = bareState();
    state.smallDecks = true;
    const player = state.players[0]!;
    player.decks = ['devotion', 'magisterial'];
    // Tier 2 opens at ten drafts.
    player.statecraft.drafts = 10;
    // The bare state knows most of the tree. Keep only the first age.
    const known = player.techsResearched;
    player.techsResearched = known.filter((id) => techDef(id).age === 1);
    expect(smallSetFromAge('theSettledFaith')).toBe(3);
    expect(eligibleFor(state, player)).not.toContain('theSettledFaith');
    // A tier 2 card with no gate is dealt at once.
    expect(eligibleFor(state, player)).toContain('missionHouses');

    player.techsResearched = known.filter((id) => techDef(id).age <= 3);
    expect(eligibleFor(state, player)).toContain('theSettledFaith');
  });
});

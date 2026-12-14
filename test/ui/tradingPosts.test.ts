/**
 * What the Caravans screen and the notices say about trading posts: the state
 * of a post, the sentence under a running route and under a route on offer,
 * the "New posts" list, the Posts tab's rows, the chart mark and the toast.
 */
import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { postTermTurns } from '../../src/sim/routes';
import { RULES } from '../../src/sim/rulesData';
import { type City, type GameState, bumpRevision, createUnit } from '../../src/sim/state';
import { tileIndex } from '../../src/sim/map';
import { VISIBLE } from '../../src/sim/visibility';
import { chartTowns } from '../../src/ui/caravanChart';
import { createPostWatcher, postEstablishedText } from '../../src/ui/notifications';
import { postReading } from '../../src/ui/tradeLines';
import {
  ROUTE_KINDS,
  candidatePostWords,
  chartScene,
  postGoldAtSize,
  postRows,
  routeCandidates,
  runningPostWords,
  tradeContext,
} from '../../src/ui/tradeScreen';
import { at, bareState } from '../sim/improvementHelpers';

function world(): { state: GameState; home: City; near: City; abroad: City } {
  const state = bareState(80, 12);
  state.wars = [];
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const near = foundCityAt(state, 0, at(state, 9, 4));
  const abroad = foundCityAt(state, 1, at(state, 15, 4));
  home.buildings.push('market', 'market');
  abroad.population = 12;
  state.players[0]!.gold = 5000;
  state.visibility[0]![tileIndex(state.map, abroad.col, abroad.row)] = VISIBLE;
  // Met: a piece of theirs in sight.
  createUnit(state, 1, 'worker', 4, 5);
  bumpRevision(state);
  return { state, home, near, abroad };
}

const established = (state: GameState): number => state.turn - postTermTurns();

describe('the state of a trading post', () => {
  it('reads none, to come, established and paused', () => {
    const { state, abroad } = world();
    expect(postReading(state, abroad, 0)).toBeNull();

    abroad.posts = [{ by: 0, since: established(state) + 4 }];
    expect(postReading(state, abroad, 0)).toMatchObject({ status: 'growing', turnsLeft: 4, gold: 0 });

    abroad.posts = [{ by: 0, since: established(state) }];
    expect(postReading(state, abroad, 0)).toMatchObject({ status: 'established', gold: postGoldAtSize(abroad) });
    expect(postGoldAtSize(abroad)).toBe(RULES.trade.postGold + (6 * RULES.trade.postConnectionPercent) / 100);

    state.wars = [{ a: 0, b: 1 }] as never;
    bumpRevision(state);
    const paused = postReading(state, abroad, 0);
    expect(paused?.status).toBe('paused');
    expect(paused?.pausedBy).toContain('at war with');
    expect(paused?.gold).toBe(0);
  });
});

describe('the sentence about posts under a route', () => {
  it('says a running route may be moved once both posts are established', () => {
    const { state, home, abroad } = world();
    home.posts = [{ by: 0, since: established(state) }];
    abroad.posts = [{ by: 0, since: established(state) }];
    expect(runningPostWords(state, 0, home, abroad, () => true)).toBe(
      `Posts established in ${home.name} and ${abroad.name}. You can move this caravan and keep both.`,
    );
  });

  it('counts the turns and warns of the loss only when this is the last route to the town', () => {
    const { state, home, abroad } = world();
    home.posts = [{ by: 0, since: established(state) + 6 }];
    abroad.posts = [{ by: 0, since: established(state) + 6 }];
    expect(runningPostWords(state, 0, home, abroad, () => true)).toBe(
      `Posts in ${home.name} and ${abroad.name} in 6 turns. If you cancel now, you lose both.`,
    );
    // Another route still reaches both towns, so a cancel loses nothing.
    expect(runningPostWords(state, 0, home, abroad, () => false)).toBe(
      `Posts in ${home.name} and ${abroad.name} in 6 turns.`,
    );
    home.posts = [{ by: 0, since: established(state) }];
    expect(runningPostWords(state, 0, home, abroad, () => true)).toBe(
      `Post established in ${home.name}. Post in ${abroad.name} in 6 turns. If you cancel now, you lose it.`,
    );
  });

  it('tells a route on offer which posts it would open', () => {
    const { state, home, abroad } = world();
    const term = `${RULES.trade.postEstablishTurns} turns`;
    expect(candidatePostWords(state, 0, home, abroad)).toBe(
      `Opens posts in ${home.name} and ${abroad.name}, established in ${term}.`,
    );
    home.posts = [{ by: 0, since: established(state) }];
    expect(candidatePostWords(state, 0, home, abroad)).toBe(`Opens a post in ${abroad.name}, established in ${term}.`);
    abroad.posts = [{ by: 0, since: established(state) }];
    expect(candidatePostWords(state, 0, home, abroad)).toBeNull();
  });
});

describe('the New posts list', () => {
  it('is the sixth kind, and lists only routes to a town with no post of the seat', () => {
    const { state, home, near, abroad } = world();
    expect(ROUTE_KINDS.map((kind) => kind.id)).toEqual(['richest', 'feeds', 'paves', 'learning', 'partners', 'posts']);
    const before = routeCandidates(tradeContext(state, 0), 'posts', home.id);
    expect(before.map((entry) => entry.row.to.id).sort()).toEqual([near.id, abroad.id].sort());
    // The larger town's post pays more, so it leads.
    expect(before[0]!.row.to.id).toBe(abroad.id);
    expect(before[0]!.fact).toContain('a post here pays');

    abroad.posts = [{ by: 0, since: established(state) + 2 }];
    bumpRevision(state);
    const after = routeCandidates(tradeContext(state, 0), 'posts', home.id);
    expect(after.map((entry) => entry.row.to.id)).toEqual([near.id]);
  });
});

describe('the Posts tab and the chart mark', () => {
  it('lists every town with a post: established first, then the soonest to come', () => {
    const { state, home, near, abroad } = world();
    near.posts = [{ by: 0, since: established(state) + 7 }];
    home.posts = [{ by: 0, since: established(state) + 2 }];
    abroad.posts = [{ by: 0, since: established(state) }, { by: 1, since: established(state) }];
    const rows = postRows(state, 0);
    expect(rows.map((row) => row.city.id)).toEqual([abroad.id, home.id, near.id]);
    expect(rows[0]!.mine).toBe(false);
    expect(rows[0]!.goldTitle).toContain('Trading post +1 gold');
    expect(rows[1]!.goldTitle).toBeNull();
  });

  it('marks a town on the chart with its post, and says so in its name', () => {
    const { state, abroad } = world();
    abroad.posts = [{ by: 0, since: established(state) + 3 }];
    bumpRevision(state);
    const ctx = tradeContext(state, 0);
    const scene = chartScene(ctx, { origin: null, chosen: null, lit: null }, chartTowns(state, 0), [], 'posts');
    const town = scene.towns.get(abroad.id);
    expect(town?.post).toEqual({ status: 'growing', turnsLeft: 3 });
    expect(town?.say).toContain('your trading post in 3 turns');
    expect(town?.named).toBe(true);
    expect(scene.posts).toBe(true);
    expect(scene.subject).toBe('running');
  });
});

describe('the notice of an established post', () => {
  it('speaks once for a post that became established, and never for the baseline', () => {
    const { state, home, abroad } = world();
    const watcher = createPostWatcher();
    home.posts = [{ by: 0, since: established(state) }];
    abroad.posts = [{ by: 0, since: established(state) + 1 }];
    watcher.baseline(state, 0);
    expect(watcher.poll(state, 0)).toEqual([]);

    state.turn += 1;
    const news = watcher.poll(state, 0);
    expect(news).toEqual([{ cityId: abroad.id, town: abroad.name, gold: postGoldAtSize(abroad) }]);
    expect(watcher.poll(state, 0)).toEqual([]);
    expect(postEstablishedText(news[0]!.town, news[0]!.gold)).toBe(
      `Your trading post in ${abroad.name} is established. It pays +${postGoldAtSize(abroad)} gold a turn. You can move its caravan and keep the post.`,
    );
  });
});

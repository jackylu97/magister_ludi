/**
 * The bots' rankings, read for the suggestions (`src/ai/advisor.ts`).
 *
 * The claims:
 *   1. A reading leaves the state byte-identical. The suggestions run it for a
 *      human seat, and the bots' decisions must not move because of it.
 *   2. It hands back ids and scores in the tables' own order: the beeline's
 *      goal first, each town's rows best first, the purchases by worth per
 *      coin. No label leaves this module.
 *   3. The technology names the beeline's rows carry are unique, so a row
 *      maps back to exactly one id.
 */

import { describe, expect, it } from 'vitest';

import { rankTechs, readSeatRanking } from '../../src/ai/advisor';
import { bestTechGoal } from '../../src/ai/bot';
import { citiesOf, playerById } from '../../src/sim/state';
import { ALL_TECH_IDS, techDef } from '../../src/sim/techData';
import { recordedGame } from './recordedGameHelpers';

describe('the bots’ rankings for a seat', () => {
  it('leaves the state byte-identical', () => {
    const { state } = recordedGame('cache-duel', 28);
    for (const seat of [0, 1]) {
      const before = JSON.stringify(state);
      readSeatRanking(state, seat, 'key');
      expect(JSON.stringify(state)).toBe(before);
    }
  });

  it('puts the beeline’s goal first and ranks every town and purchase best first', () => {
    const { state } = recordedGame('cache-duel', 28);
    const player = playerById(state, 0)!;
    const ranking = readSeatRanking(state, 0, 'key');
    expect(ranking).toMatchObject({ key: 'key', turn: state.turn, seat: 0 });
    expect(ranking.techs[0]?.tech).toBe(bestTechGoal(state, player));
    const rest = ranking.techs.slice(1).map((row) => row.score);
    expect(rest).toEqual([...rest].sort((a, b) => b - a));
    for (const row of ranking.techs) expect(player.techsResearched).not.toContain(row.tech);
    expect(ranking.towns.map((town) => town.cityId)).toEqual(citiesOf(state, 0).map((city) => city.id));
    for (const town of ranking.towns) {
      const scores = town.builds.map((row) => row.score);
      expect(scores).toEqual([...scores].sort((a, b) => b - a));
    }
    const perCoin = ranking.buys.map((row) => row.perCoin);
    expect(perCoin).toEqual([...perCoin].sort((a, b) => b - a));
    // Ids and numbers only: no row carries the bots' words.
    expect(JSON.stringify(ranking)).not.toMatch(/"label"|"terms"/);
  });

  it('maps the beeline’s rows back to ids, leaving out what the table refused', () => {
    expect(new Set(ALL_TECH_IDS.map((id) => techDef(id).name)).size).toBe(ALL_TECH_IDS.length);
    const rows = [
      { label: techDef('mining').name, score: 3 },
      { label: techDef('sailing').name, score: 9 },
      { label: techDef('calendar').name, score: 0, rejected: 'too far' },
      { label: techDef('earthenware').name, score: 5 },
    ];
    expect(rankTechs('mining', rows).map((row) => row.tech)).toEqual(['mining', 'sailing', 'earthenware']);
    expect(rankTechs(null, rows).map((row) => row.tech)).toEqual(['sailing', 'earthenware', 'mining']);
  });

  it('is the same reading twice', () => {
    const { state } = recordedGame('cache-duel', 28);
    expect(readSeatRanking(state, 0, 'key')).toEqual(readSeatRanking(state, 0, 'key'));
  });
});

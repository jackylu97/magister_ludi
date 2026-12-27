import { describe, expect, it } from 'vitest';
import { addGreatWorkPoints, breakProjection } from '../../src/sim/greatWork';
import { GREAT_WORK } from '../../src/sim/greatWorkData';
import { tileIndex } from '../../src/sim/map';
import { HIDDEN, VISIBLE } from '../../src/sim/visibility';
import { headText, victoryHead, wonByOpus } from '../../src/ui/victoryScreen';
import { accepted, fixture, ready } from '../sim/greatWorkHelpers';
import { createWorkRace, workEntry, workHeadlines } from '../../src/ui/workRace';

describe('news of the Great Work', () => {
  it('reports the threshold before a boon is taken, only to the other player, once', () => {
    const { state, capital } = fixture();
    state.players[1].metSeats = [0];
    const read = createWorkRace(state);
    addGreatWorkPoints(state, 0, GREAT_WORK.stagePoints - 1);
    expect(read(state, 1)).toEqual([]);
    accepted(state, { type: 'buyGreatWorkPoints', playerId: 0, cityId: capital.id, currency: 'gold', points: 1 });
    expect(read(state, 0)).toEqual([]);
    const first = read(state, 1);
    expect(first).toMatchObject([{ stage: 1, headline: 'Ada completed Blackening' }]);
    expect(workEntry(87, first[0])).toMatchObject({ turn: 87, news: 'Ada', action: { kind: 'openWorkRace' } });
    accepted(state, { type: 'chooseGreatWorkBoon', playerId: 0, element: 'fire' });
    expect(read(state, 1)).toEqual([]);
  });

  it('keeps progress in the Chronicle and leads with Projection when the same rival does both', () => {
    const { state, capital } = fixture();
    state.players[1].metSeats = [0];
    const read = createWorkRace(state);
    ready(state);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    state.visibility[1][tileIndex(state.map, capital.col, capital.row)] = VISIBLE;
    const events = read(state, 1);
    expect(events).toHaveLength(2);
    expect(events[0].headline).toContain('stages 1–3');
    const deadline = state.turn + GREAT_WORK.projectionTurns;
    expect(events[1].detail).toContain(`${capital.name} before turn ${deadline}`);
    expect(workHeadlines(state, events)).toEqual([events[1]]);
    expect(read(state, 1)).toEqual([]);
    expect(createWorkRace(state)(state, 1)).toEqual([]);
    breakProjection(state, capital.id, null, false);
    expect(workHeadlines(state, events)).toEqual([]);
    state.turn++;
    expect(read(state, 1)).toEqual([]);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    expect(read(state, 1)).toMatchObject([{ deadline: deadline + 1 }]);
  });

  it('keeps unmet leaders and unseen cities out of both notices and their log entries', () => {
    const { state, capital } = fixture();
    ready(state);
    const hidden = createWorkRace(state);
    const unmet = createWorkRace(state);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    state.players[1].metSeats = [];
    const index = tileIndex(state.map, capital.col, capital.row);
    state.visibility[1][index] = VISIBLE;
    const entry = workEntry(1, unmet(state, 1)[0]);
    expect(entry.text).not.toContain('Ada');
    expect(entry.text).not.toContain(capital.name);
    state.players[1].metSeats.push(0);
    state.visibility[1][index] = HIDDEN;
    const seen = workEntry(1, hidden(state, 1)[0]);
    expect(seen.text).toContain('Ada began Projection');
    expect(seen.text).not.toContain(capital.name);
  });

  it('distinguishes holding a city through Projection from conquest during a countdown', () => {
    const { state, capital } = fixture();
    ready(state, 0, 0);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    state.winnerId = 0;
    expect(wonByOpus(state)).toBe(false);
    state.turn += GREAT_WORK.projectionTurns;
    expect(wonByOpus(state)).toBe(true);
    expect(headText(victoryHead(state, 0))).toContain(`held ${capital.name} through Projection`);
    state.players[1].metSeats = [];
    const loss = headText(victoryHead(state, 1));
    expect(loss).toContain('completed the Great Work');
    expect(loss).not.toContain(capital.name);
  });

  it('skips ended games and obsolete countdowns', () => {
    const { state, capital } = fixture();
    ready(state);
    const read = createWorkRace(state);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    breakProjection(state, capital.id, null, false);
    expect(read(state, 1)).toEqual([]);
    state.winnerId = 0;
    addGreatWorkPoints(state, 1, GREAT_WORK.stagePoints);
    expect(read(state, 0)).toEqual([]);
  });
});

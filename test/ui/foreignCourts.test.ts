import { describe, expect, it } from 'vitest';
import { newGame } from '../sim/newGameHelpers';
import { courtOf, openCourt, settlePatron } from '../../src/sim/independents';
import { openPact } from '../../src/sim/pacts';
import { setNotice } from '../../src/sim/pactVerbs';
import { openWar } from '../../src/sim/wars';
import { bumpRevision } from '../../src/sim/state';
import { courtRelations } from '../../src/ui/courtRelations';
import { knownCourts, relation, townRecords } from '../../src/ui/foreignCourts';

function world() {
  return newGame({
    seed: 42,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
    barbarians: true,
    independents: true,
  });
}

describe('Relations', () => {
  it('shows only met civilizations and keeps town seats off the chart', () => {
    const state = world();
    state.players[0]!.metSeats.push(state.independents![0]!.seat);
    expect(knownCourts(0, courtRelations(state, 0))).toEqual([0]);
    state.players[0]!.metSeats.push(1);
    expect(knownCourts(0, courtRelations(state, 0))).toEqual([0, 1]);
    state.players[1]!.eliminated = true;
    expect(knownCourts(0, courtRelations(state, 0))).toEqual([0]);
  });

  it('keeps private proposals out of the chart, and shows both sides of a signed treaty', () => {
    const state = world();
    state.pactProposals.push({ by: 1, to: 0, ask: 'friendship', untilTurn: 10 });
    expect(relation(state, courtRelations(state, 0), 0, 1).kind).toBe('peace');
    state.pactProposals = [];
    const pact = openPact(state, 0, 1);
    expect(relation(state, courtRelations(state, 0), 1, 0).kind).toBe('friends');
    pact.alliance = 'learning';
    expect(relation(state, courtRelations(state, 0), 1, 0)).toEqual(relation(state, courtRelations(state, 0), 0, 1));
    expect(relation(state, courtRelations(state, 0), 0, 1).name).toBe('Learning alliance');
    setNotice(state, 1, 0, true);
    expect(relation(state, courtRelations(state, 0), 0, 1).detail).toBe('Ends after turn ' + pact.untilTurn);
  });

  it('distinguishes war and a timed truce from ordinary peace', () => {
    const state = world();
    state.truces.push({ a: 0, b: 1, untilTurn: state.turn + 1 });
    expect(relation(state, courtRelations(state, 0), 1, 0)).toMatchObject({ kind: 'truce', detail: '1 turn left' });
    state.truces = [];
    openWar(state, 0, 1);
    expect(relation(state, courtRelations(state, 0), 1, 0).kind).toBe('war');
  });
});

describe('Independent towns', () => {
  it('keeps an unmet patron anonymous and shows only the local quest and visible envoys', () => {
    const state = world();
    const town = state.independents![0]!;
    const ours = courtOf(town, 0) ?? openCourt(town, 0);
    ours.quest = { kind: 'route' };
    ours.quests = 1;
    const other = courtOf(town, 1) ?? openCourt(town, 1);
    other.quests = 3;
    other.quest = { kind: 'wonder', had: 0 };
    settlePatron(state, town);
    expect(townRecords(state, 0)).toHaveLength(0);
    state.players[0]!.metSeats.push(town.seat);
    bumpRevision(state);
    const record = townRecords(state, 0)[0]!;
    expect(record).toMatchObject({
      active: true,
      envoys: 1,
      patronName: 'Unknown court',
      job: 'Send a trade route to the town',
    });
    expect(record.standings.map((s) => s.playerId)).toEqual([0]);
    state.players[0]!.metSeats.push(1);
    bumpRevision(state);
    expect(townRecords(state, 0)[0]!.race).toContain('3 more envoys');
  });

  it('shows a cooldown without counting a quest, then pauses the town during war', () => {
    const state = world();
    const town = state.independents![0]!;
    state.players[0]!.metSeats.push(town.seat);
    const ours = courtOf(town, 0) ?? openCourt(town, 0);
    ours.nextQuestTurn = state.turn + 1;
    bumpRevision(state);
    expect(townRecords(state, 0)[0]).toMatchObject({ active: false, job: 'Next quest in 1 turn' });
    openWar(state, 0, town.seat);
    ours.attackedTurn = state.turn;
    bumpRevision(state);
    expect(townRecords(state, 0)[0]).toMatchObject({ war: true, active: false, envoys: 0 });
  });
});

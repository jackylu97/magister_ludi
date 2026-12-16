import { driveBots } from '../../src/ai/driver';
import { type Game, dispatch, snapshotState } from '../../src/sim/game';
import { describe, expect, it } from 'vitest';
import { fixture, ready, accepted } from './greatWorkHelpers';
import { AI } from '../../src/ai/aiConfig';
import { greatWorkChoice, greatWorkFunding, greatWorkResearch, greatWorkSpending, projectionWar, projectionDefence } from '../../src/ai/greatWork';
import { campaignTarget } from '../../src/ai/campaign';
import { foldTerms } from '../../src/ai/decision';
import { nextBotDecision } from '../../src/ai/bot';
import { createUnit, bumpRevision } from '../../src/sim/state';
import { settleProjections, greatWorkProgress } from '../../src/sim/greatWork';
import { GREAT_WORK } from '../../src/sim/greatWorkData';

describe('Great Work bot planning', () => {
  it('leaves the normal policy alone before the fifth age', () => {
    const { state, player } = fixture(false);
    expect(greatWorkChoice(state, player, AI)).toBeNull();
    expect(greatWorkFunding(state, player, AI)).toBeNull();
    expect(greatWorkSpending(state, player, AI)).toBeNull();
    expect(greatWorkResearch(state, player, AI)).toBeNull();
  });

  it('buys the remaining points, chooses three boons and starts a legal Projection', () => {
    const { state, player } = fixture();
    ready(state);
    player.work = { points: 0, boons: [] };
    const purchase = greatWorkSpending(state, player, AI)!;
    expect(purchase.command.type).toBe('buyGreatWorkPoints');
    accepted(state, purchase.command);
    for (let n = 0; n < 3; n++) {
      const decision = greatWorkChoice(state, player, AI)!;
      expect(decision.command.type).toBe('chooseGreatWorkBoon');
      for (const candidate of decision.candidates) expect(foldTerms(candidate.terms)).toBe(candidate.score);
      accepted(state, decision.command);
    }
    const begin = nextBotDecision(state, 0)!;
    expect(begin.command.type).toBe('beginProjection');
    accepted(state, begin.command);
    const end = player.work!.projection!.endsTurn;
    settleProjections(state, end - 1);
    expect(state.winnerId).toBeNull();
    settleProjections(state, end);
    expect(state.winnerId).toBe(0);
  });

  it('finishes Projection through the normal bot driver and replays its commands', () => {
    const initial = fixture();
    ready(initial.state);
    initial.player.work = { points: 0, boons: [] };
    initial.player.isHuman = false;
    const start = snapshotState(initial.state);
    const game: Game = { state: initial.state, log: [], config: {
      seed: 15, sizeName: 'duel', players: [{ name: 'Ada', color: '#a00' }, { name: 'Bors', color: '#00a', isHuman: true }],
    } };
    for (let n = 0; n < GREAT_WORK.projectionTurns + 2 && game.state.winnerId === null; n++) {
      const reports = driveBots(game, { warn: message => { throw new Error(message); } });
      expect(reports.every(report => report.ended && report.refused === 0)).toBe(true);
      if (game.state.winnerId === null) expect(dispatch(game, { type: 'endTurn', playerId: 1 }).ok).toBe(true);
    }
    expect(game.state.winnerId).toBe(0);
    expect(game.log.some(command => command.type === 'beginProjection')).toBe(true);
    const replayed = JSON.parse(start);
    for (const command of game.log) accepted(replayed, command);
    expect(snapshotState(replayed)).toBe(snapshotState(game.state));
  });

  it('keeps research for missing beads and repeats Multiplication after completing it', () => {
    const { state, player } = fixture();
    player.techsResearched.push('multiplication');
    player.researchRepeats = { multiplication: 1 };
    const decision = greatWorkResearch(state, player, AI)!;
    expect(decision.command).toMatchObject({ type: 'chooseResearch', techId: 'multiplication' });
    accepted(state, decision.command);
    expect(greatWorkResearch(state, player, AI)).toBeNull();
    const funding = greatWorkFunding(state, player, AI)!;
    expect(funding.command).not.toMatchObject({ queue: [{ workYield: 'science' }] });
  });

  it('funds each city once and resumes its old queue when the stages finish', () => {
    const { state, player, capital } = fixture();
    capital.queue = [{ kind: 'unit', id: 'warrior' }];
    for (let n = 0; n < 2; n++) accepted(state, greatWorkFunding(state, player, AI)!.command);
    expect(greatWorkFunding(state, player, AI)).toBeNull();
    expect(capital.queue[1]).toMatchObject({ id: 'warrior' });
    ready(state);
    const resume = greatWorkFunding(state, player, AI)!;
    accepted(state, resume.command);
    expect(capital.queue[0]).toMatchObject({ id: 'warrior' });
  });

  it('breaks a rival Projection by capture through the normal bot driver', () => {
    const { state, player, rival } = fixture();
    ready(state, 1);
    accepted(state, { type: 'beginProjection', playerId: 1, cityId: rival.id });
    player.isHuman = false;
    player.gold = 0;
    player.faithPool = 0;
    player.metSeats = [1];
    rival.hp = 0;
    createUnit(state, 0, 'knight', rival.col - 1, rival.row);
    bumpRevision(state);
    const game: Game = { state, log: [], config: {
      seed: 15, sizeName: 'duel', players: [{ name: 'Ada', color: '#a00' }, { name: 'Bors', color: '#00a', isHuman: true }],
    } };
    driveBots(game, { warn: message => { throw new Error(message); } });
    expect(rival.ownerId).toBe(0);
    expect(state.players[1]!.work!.projection).toBeUndefined();
    expect(state.greatWorkEvents).toContainEqual(expect.objectContaining({ kind: 'projectionBroken', captorId: 0 }));
    expect(player.beads.some(bead => bead.id === 'brokenProjection')).toBe(true);
  });

  it('targets a rival Projection and gathers defenders around its own Projection', () => {
    const { state, player, rival, capital } = fixture();
    ready(state, 1);
    accepted(state, { type: 'beginProjection', playerId: 1, cityId: rival.id });
    const declaration = projectionWar(state, player, AI)!;
    accepted(state, declaration.command);
    expect(campaignTarget(state, player, state.players[1]!)?.city.id).toBe(rival.id);
    delete state.players[1]!.work!.projection;
    ready(state);
    accepted(state, { type: 'beginProjection', playerId: 0, cityId: capital.id });
    const guard = createUnit(state, 0, 'warrior', 9, 4);
    bumpRevision(state);
    expect(projectionDefence(state, player, guard, AI)).toBeTruthy();
    guard.col = capital.col;
    guard.row = capital.row;
    expect(projectionDefence(state, player, guard, AI)).toBe('hold');
    expect(greatWorkProgress(state, 0).points).toBe(GREAT_WORK.stagePoints * GREAT_WORK.stages.length);
  });
});

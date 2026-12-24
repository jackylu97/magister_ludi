/**
 * Friendship and alliances (`docs/plans/alliances-2026-12-23.md`): the verbs,
 * the end of a term, what each alliance does, and how a bot answers.
 */

import { describe, expect, it } from 'vitest';

import { answerPact } from '../../src/ai/pacts';
import { foundCityAt } from '../../src/sim/cities';
import { type Command, applyCommand } from '../../src/sim/commands';
import { bordersOpenTo } from '../../src/sim/deals';
import { declareWarError } from '../../src/sim/diplomacy';
import { beginProjection } from '../../src/sim/greatWork';
import { createMap, getTileAt } from '../../src/sim/map';
import { missionWage } from '../../src/sim/missions';
import { type AllianceType, allyBy, openPact, pactBetween, settlePacts } from '../../src/sim/pacts';
import { proposePactError } from '../../src/sim/pactVerbs';
import { RULES } from '../../src/sim/rulesData';
import { type GameState, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { explainTechCost, foldTechCost } from '../../src/sim/tech';
import { isVisibleTo, recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { atWar } from '../../src/sim/wars';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { newGame } from './newGameHelpers';

const P = RULES.pacts;
const ROW = 6;

/** Three empires with a town each on one row of grassland. All have met. */
function bench(): GameState {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
      { name: 'Cleo', color: '#0a0' },
    ],
  });
  state.map = createMap({ width: 48, height: 14, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(48 * 14).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  for (const [seat, col] of [[0, 4], [1, 20], [2, 36]] as const) {
    foundCityAt(state, seat, getTileAt(state.map, col, ROW)!);
  }
  for (const player of state.players) player.metSeats = [0, 1, 2].filter((id) => id !== player.id);
  for (const grid of state.visibility) grid.fill(1 as never);
  recomputeAllVisibility(state);
  bumpRevision(state);
  return state;
}

const send = (state: GameState, command: Command) => applyCommand(state, command);

function befriend(state: GameState, a: number, b: number, alliance?: AllianceType): void {
  const pact = openPact(state, a, b);
  if (alliance !== undefined) pact.alliance = alliance;
  bumpRevision(state);
}

describe('the verbs', () => {
  it('make a friendship from a question and an answer', () => {
    const state = bench();
    expect(proposePactError(state, 0, 1, 'friendship')).toBeNull();
    expect(send(state, { type: 'proposePact', playerId: 0, targetId: 1, ask: 'friendship' }).ok).toBe(true);
    expect(pactBetween(state, 0, 1)).toBeUndefined();
    const answer = send(state, { type: 'answerPact', playerId: 1, targetId: 0, accept: true });
    expect(answer.ok && answer.pactAgreed).toEqual({ a: 0, b: 1, ask: 'friendship' });
    expect(pactBetween(state, 0, 1)).toMatchObject({ sinceTurn: state.turn, untilTurn: state.turn + P.friendshipTurns });
    expect(state.pactProposals).toEqual([]);
  });

  it('agree at once when both sides ask for the same thing', () => {
    const state = bench();
    send(state, { type: 'proposePact', playerId: 0, targetId: 1, ask: 'friendship' });
    send(state, { type: 'proposePact', playerId: 1, targetId: 0, ask: 'friendship' });
    expect(pactBetween(state, 0, 1)).toBeDefined();
  });

  it('let an empire agree with one that it has not met itself', () => {
    const state = bench();
    playerById(state, 1)!.metSeats = [];
    state.visibility[1]!.fill(0 as never);
    state.citySightings[1] = [];
    expect(proposePactError(state, 1, 0, 'friendship')).toContain('have not met');
    send(state, { type: 'proposePact', playerId: 0, targetId: 1, ask: 'friendship' });
    expect(send(state, { type: 'answerPact', playerId: 1, targetId: 0, accept: true }).ok).toBe(true);
    expect(pactBetween(state, 0, 1)).toBeDefined();
  });

  it('refuse, and leave no pact', () => {
    const state = bench();
    send(state, { type: 'proposePact', playerId: 0, targetId: 1, ask: 'friendship' });
    send(state, { type: 'answerPact', playerId: 1, targetId: 0, accept: false });
    expect(state.pacts).toEqual([]);
    expect(state.pactProposals).toEqual([]);
    expect(send(state, { type: 'answerPact', playerId: 1, targetId: 0, accept: true }).ok).toBe(false);
  });

  it('allow an alliance after some turns as friends, and one of each type', () => {
    const state = bench();
    expect(proposePactError(state, 0, 1, 'trade')).toContain('needs a friendship');
    befriend(state, 0, 1);
    expect(proposePactError(state, 0, 1, 'trade')).toContain('You must be friends for');
    state.turn += P.turnsBeforeAlliance;
    expect(proposePactError(state, 0, 1, 'trade')).toBeNull();
    befriend(state, 0, 2, 'trade');
    expect(proposePactError(state, 0, 1, 'trade')).toContain('You already hold this alliance');
    expect(proposePactError(state, 0, 1, 'culture')).toBeNull();
    send(state, { type: 'proposePact', playerId: 0, targetId: 1, ask: 'culture' });
    send(state, { type: 'answerPact', playerId: 1, targetId: 0, accept: true });
    expect([allyBy(state, 0, 'culture'), allyBy(state, 0, 'trade')]).toEqual([1, 2]);
  });
});

describe('a term', () => {
  it('renews by itself, and ends when one side has given notice', () => {
    const state = bench();
    befriend(state, 0, 1);
    const first = pactBetween(state, 0, 1)!.untilTurn;
    state.turn = first;
    expect(settlePacts(state)).toEqual([]);
    expect(pactBetween(state, 0, 1)!.untilTurn).toBe(first + P.friendshipTurns);
    expect(send(state, { type: 'noticePact', playerId: 1, targetId: 0, notice: true }).ok).toBe(true);
    expect(settlePacts(state)).toEqual([]);
    state.turn = first + P.friendshipTurns;
    expect(settlePacts(state)).toEqual([{ a: 0, b: 1 }]);
    expect(state.pacts).toEqual([]);
  });

  it('keeps one side’s notice when the other takes its own back', () => {
    const state = bench();
    befriend(state, 0, 1);
    for (const [playerId, targetId] of [[0, 1], [1, 0]] as const) {
      send(state, { type: 'noticePact', playerId, targetId, notice: true });
    }
    send(state, { type: 'noticePact', playerId: 0, targetId: 1, notice: false });
    expect(pactBetween(state, 0, 1)!.notice).toEqual([1]);
    send(state, { type: 'noticePact', playerId: 1, targetId: 0, notice: false });
    expect(pactBetween(state, 0, 1)!.notice).toBeUndefined();
  });

  it('forbids war and opens borders while it runs', () => {
    const state = bench();
    expect(declareWarError(state, 0, 1)).toBeNull();
    expect(bordersOpenTo(state, 1, 0)).toBe(false);
    befriend(state, 0, 1);
    expect(declareWarError(state, 0, 1)).toContain('Give notice first');
    expect(bordersOpenTo(state, 1, 0)).toBe(true);
  });

  it('ends for an empire that begins the Projection', () => {
    const state = bench();
    befriend(state, 0, 1);
    befriend(state, 1, 2);
    beginProjection(state, playerById(state, 0)!, state.cities[0]!.id);
    expect(state.pacts.map((pact) => [pact.a, pact.b])).toEqual([[1, 2]]);
  });
});

describe('the alliances', () => {
  it('culture pays for each great person’s work the ally has, as its own line', () => {
    const state = bench();
    befriend(state, 0, 1, 'culture');
    getTileAt(state.map, 21, ROW)!.improvement = 'academy';
    bumpRevision(state);
    const line = explainEmpireLines(state, 0).find((one) => one.origin === 'alliance');
    expect(line?.culture).toBe(P.culturePerWork);
    expect(explainEmpireLines(state, 1).some((one) => one.origin === 'alliance')).toBe(false);
  });

  it('learning lowers the science still to pay for a technology the ally knows', () => {
    const state = bench();
    const player = playerById(state, 0)!;
    const plain = foldTechCost(explainTechCost(state, player, 'bronzeWorking'));
    befriend(state, 0, 1, 'learning');
    expect(foldTechCost(explainTechCost(state, player, 'bronzeWorking'))).toBe(plain);
    playerById(state, 1)!.techsResearched.push('bronzeWorking');
    bumpRevision(state);
    const lines = explainTechCost(state, player, 'bronzeWorking');
    const line = lines.find((one) => one.source.startsWith('Learning alliance'))!;
    const before = lines.reduce((sum, one) => (one === line ? sum : sum + one.amount), 0);
    expect(before + line.amount).toBe(Math.ceil((before * 100) / (100 + P.learningSciencePercent)));
    expect(line.amount).toBeLessThan(0);
  });

  it('faith multiplies what a mission in the ally’s town pays', () => {
    const state = bench();
    const plain = missionWage(state, 0, state.cities[1]!);
    befriend(state, 0, 1, 'faith');
    const allied = missionWage(state, 0, state.cities[1]!);
    expect(allied.faith).toBe(plain.faith * P.faithMissionMultiple);
    expect(allied.culture).toBe(plain.culture * P.faithMissionMultiple);
    expect(missionWage(state, 0, state.cities[2]!)).toEqual(plain);
  });

  it('defence brings the ally into a war it did not start', () => {
    const state = bench();
    befriend(state, 0, 1, 'defence');
    const result = send(state, { type: 'declareWar', playerId: 2, targetId: 1 });
    expect(result.ok && result.warDeclared?.joinedId).toBe(0);
    expect(atWar(state, 0, 2)).toBe(true);
  });

  it('defence leaves the ally out when it is the attacker’s friend, or when its own ally attacks', () => {
    const guarded = bench();
    befriend(guarded, 0, 1, 'defence');
    befriend(guarded, 0, 2);
    send(guarded, { type: 'declareWar', playerId: 2, targetId: 1 });
    expect(atWar(guarded, 1, 2)).toBe(true);
    expect(atWar(guarded, 0, 2)).toBe(false);
    const attacking = bench();
    befriend(attacking, 0, 1, 'defence');
    send(attacking, { type: 'declareWar', playerId: 1, targetId: 2 });
    expect(atWar(attacking, 0, 2)).toBe(false);
  });

  it('defence shares what the ally’s own units see', () => {
    const state = bench();
    createUnit(state, 1, 'warrior', 28, 10);
    recomputeAllVisibility(state);
    expect(isVisibleTo(state, 0, 28, 10)).toBe(false);
    befriend(state, 0, 1, 'defence');
    recomputeAllVisibility(state);
    expect(isVisibleTo(state, 0, 28, 10)).toBe(true);
    expect(isVisibleTo(state, 2, 28, 10)).toBe(false);
  });
});

describe('a bot’s answer', () => {
  const ask = (state: GameState) => {
    state.pactProposals.push({ by: 0, to: 1, ask: 'friendship', untilTurn: state.turn + P.offerTurns });
    const { command } = answerPact(state, playerById(state, 1)!, state.pactProposals[0]!);
    return command.type === 'answerPact' && command.accept;
  };

  it('agrees while it wants no war, and refuses an empire that is making its Projection', () => {
    const state = bench();
    expect(ask(state)).toBe(true);
    const late = bench();
    beginProjection(late, playerById(late, 0)!, late.cities[0]!.id);
    expect(ask(late)).toBe(false);
  });
});

/** Compare worker and page execution without replanning the saved opening. */
import { describe, expect, it } from 'vitest';
import { copyDealMemory } from '../../src/ai/dealMemory';
import { proposeDealError } from '../../src/sim/diplomacy';
import { drawGreatPersonOffer } from '../../src/sim/greatPeople';
import { dispatch, snapshotState } from '../../src/sim/game';
import { bumpRevision, hasEndedTurn, realPlayers } from '../../src/sim/state';
import { recordedGame } from '../sim/recordedGameHelpers';
import { askAudience, driveWithBotsThinking, continueWithBotsThinking, type PlayedTwice } from './botWorkerHelpers';

const PATIENCE = 180_000;

const pairs = new Map<number, { page: PlayedTwice; worker: PlayedTwice; prefix: number; kinds: Set<string> }>();
function pairAt(turn: number) {
  const held = pairs.get(turn);
  if (held) return held;
  const initial = recordedGame('worker-standard', turn);
  const prefix = initial.log.length;
  const page = continueWithBotsThinking(initial, 4, 'page');
  const worker = continueWithBotsThinking(recordedGame('worker-standard', turn), 4, 'worker');
  const pair = { page, worker, prefix, kinds: new Set(page.game.log.slice(prefix).map((command) => command.type)) };
  pairs.set(turn, pair);
  return pair;
}

describe('recorded positions continued through the bot worker', () => {
  for (const turn of [1, 41]) {
    it(`matches new commands and per-turn states from turn ${turn}`, () => {
      const { page, worker, prefix } = pairAt(turn);
      expect(worker.outcomes.every((outcome) => outcome === 'applied')).toBe(true);
      expect(worker.game.log.slice(prefix)).toEqual(page.game.log.slice(prefix));
      expect(worker.digests).toEqual(page.digests);
      expect([worker.audiences, worker.answered]).toEqual([page.audiences, page.answered]);
      expect(page.game.log.length).toBeGreaterThan(prefix);
    }, PATIENCE);
  }
  it(
    'gives the same decisions and state as the page from a mature position',
    () => {
      const { page, worker, prefix } = pairAt(57);

      expect(worker.outcomes.every((outcome) => outcome === 'applied')).toBe(true);
      expect(worker.digests).toEqual(page.digests);
      expect(JSON.stringify(worker.game.log)).toBe(JSON.stringify(page.game.log));
      expect([worker.audiences, worker.answered]).toEqual([page.audiences, page.answered]);

      expect(page.game.log.length).toBeGreaterThan(prefix);

      const give = {};
      const take = { goldPerTurn: 10 };
      const state = page.game.state;
      const recipient = realPlayers(state).find(seat =>
        seat.id !== 0 && !seat.isHuman && !hasEndedTurn(state, seat.id) &&
        proposeDealError(state, 0, seat.id, give, take) === null);
      if (!recipient) throw new Error('The tribute demand needs an available bot at peace');
      for (const [game, thinker] of [[page.game, 'page'], [worker.game, 'worker']] as const) {
        expect(dispatch(game, { type: 'proposeDeal', playerId: 0, targetId: recipient.id, give, take }).ok).toBe(true);
        const proposal = game.state.dealProposals.find(row => row.by === 0 && row.to === recipient.id)!;
        const answer = askAudience(game, thinker, recipient.id, proposal.id);
        expect(answer?.command).toEqual({ type: 'declineDeal', playerId: recipient.id, dealId: proposal.id });
        expect(copyDealMemory(game.state)).toContainEqual(expect.objectContaining({
          by: 0, to: recipient.id, turn: game.state.turn,
        }));
      }
      for (const [game, thinker] of [[page.game, 'page'], [worker.game, 'worker']] as const) {
        const seat = game.state.players[recipient.id]!;
        // Draw from the played world's remaining roster. The choice is the worker's job.
        seat.greatPersonOffer = drawGreatPersonOffer(game.state, seat);
        expect(seat.greatPersonOffer.options.length).toBeGreaterThan(0);
        bumpRevision(game.state);
        const before = game.log.length;
        const recruits = seat.greatPeopleRecruited;
        const outcome = driveWithBotsThinking(game, thinker);
        if (thinker === 'worker') expect(outcome).toBe('applied');
        expect(game.log.slice(before)).toContainEqual(expect.objectContaining({
          type: 'chooseGreatPerson', playerId: seat.id,
        }));
        expect(seat.greatPeopleRecruited).toBeGreaterThan(recruits);
      }
      expect(worker.game.log).toEqual(page.game.log);
      expect(copyDealMemory(worker.game.state)).toEqual(copyDealMemory(page.game.state));
      expect(snapshotState(worker.game.state)).toBe(snapshotState(page.game.state));
    },
    PATIENCE,
  );
  it('covers founding, combat and accepted diplomacy in newly executed commands', () => {
    const kinds = new Set([1, 41, 57].flatMap((turn) => [...pairAt(turn).kinds]));
    for (const kind of ['foundCity', 'attack', 'proposeDeal', 'acceptDeal']) expect(kinds, kind).toContain(kind);
  }, PATIENCE);
});

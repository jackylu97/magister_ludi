/**
 * The bots' ranking for the suggestions, read in a web worker and kept on the
 * page (`suggestionRanker.worker.ts`, `src/ai/advisor.ts`).
 *
 * When it asks
 * ------------
 * `want(state, seat)` is called on every refresh of the page (`updatePanel` in
 * `main.ts`). It computes the seat's ranking key (`rankingKey`): the turn, the
 * research, the treasury, the towns and their queues. Only a new key sends a
 * request, so the worker runs once at the start of a turn and once after a
 * command that changes the answer (research chosen, a build queued or bought).
 * A move or a hover never sends one. While a request is out, a newer key waits
 * and is sent when the answer comes back; keys in between are skipped.
 *
 * What it answers
 * ---------------
 * `current(state, seat)` is the last ranking that came back, while it is about
 * this seat and this turn (`rankingFor`). After a command, the ranking from
 * earlier in the same turn stays in use until the fresh one arrives. At the
 * start of a turn there is none for about a second, and the suggestions use
 * their fixed order (`suggestions.ts`).
 *
 * Without a jump
 * --------------
 * An answer that arrives is kept and nothing is repainted for it. The star
 * chart and the city panel read it at their next repaint, which the player
 * causes (a command, opening a screen, switching towns), so a badge never
 * moves and the chart is never laid out again under the pointer. The worker
 * runs at the start of the turn, so the first screen opened usually has the
 * ranking already.
 *
 * A browser with no workers, or a worker that fails, gives no ranking, and the
 * suggestions keep their fixed order.
 */

import type { SeatRanking } from '../ai/advisor';
import type { GameState } from '../sim/state';
import { readBotTuning } from './botTuning';
import { rankingFor, rankingKey } from './suggestions';
import type { RankReply, RankRequest } from './suggestionRanker.worker';

export interface SuggestionRanker {
  /** Asks for a fresh ranking if the seat's key has moved. Cheap when it has not. */
  want(state: GameState, seat: number): void;
  /** The ranking to use now, or `null` for the fixed order. */
  current(state: GameState, seat: number): SeatRanking | null;
  /** How long the last reading took in the worker, in milliseconds, or `null`. */
  lastMs(): number | null;
  dispose(): void;
}

export function createSuggestionRanker(
  open: () => Worker = () => new Worker(new URL('./suggestionRanker.worker.ts', import.meta.url), { type: 'module' }),
): SuggestionRanker {
  let worker: Worker | undefined;
  let broken = false;
  let disposed = false;
  let held: SeatRanking | null = null;
  let ms: number | null = null;
  /** The request out at the worker, if any. */
  let active: { id: number; key: string } | null = null;
  /** The newest key asked for while a request was out. */
  let waiting: { state: GameState; seat: number; key: string } | null = null;
  let nextId = 0;

  function stop(): void {
    broken = true;
    active = null;
    waiting = null;
    if (worker !== undefined) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      worker = undefined;
    }
  }

  function send(state: GameState, seat: number, key: string): void {
    try {
      if (worker === undefined) {
        worker = open();
        worker.onerror = stop;
        worker.onmessage = ({ data }: MessageEvent<RankReply>) => {
          if (active === null || data.id !== active.id) return;
          active = null;
          if (data.ranking !== null) {
            held = data.ranking;
            ms = data.ms;
          }
          // The state is one object that the game changes in place, so the
          // waiting key is read again from it now rather than reused.
          const next = waiting;
          waiting = null;
          if (next === null) return;
          const key = rankingKey(next.state, next.seat);
          if (key !== held?.key) send(next.state, next.seat, key);
        };
      }
      const request: RankRequest = { id: ++nextId, playerId: seat, key, state, tuning: readBotTuning(state) };
      active = { id: request.id, key };
      worker.postMessage(request);
    } catch {
      stop();
    }
  }

  return {
    want(state, seat) {
      if (disposed || broken) return;
      const key = rankingKey(state, seat);
      if (held?.key === key || active?.key === key) return;
      if (active !== null) {
        waiting = { state, seat, key };
        return;
      }
      send(state, seat, key);
    },
    current(state, seat) {
      return rankingFor(held, state, seat);
    },
    lastMs() {
      return ms;
    },
    dispose() {
      disposed = true;
      stop();
      held = null;
    },
  };
}

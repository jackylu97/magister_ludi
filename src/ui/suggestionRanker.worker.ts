/**
 * The worker that reads the bots' ranking for the suggestions
 * (`src/ai/advisor.ts`), so the main thread never runs the bots' tables.
 *
 * The page sends a copy of the state and the bots' tuning sheet with each
 * request (a request is rare: once a turn, and after a command that changes
 * the answer), and the worker answers with the ranking and how long it took.
 * The same shape as the worker advice (`workerAdvice.worker.ts`).
 */
import { type SeatRanking, readSeatRanking } from '../ai/advisor';
import type { GameState } from '../sim/state';
import { type BotTuning, installBotTuning } from './botTuning';

export interface RankRequest {
  id: number;
  playerId: number;
  key: string;
  state: GameState;
  tuning: BotTuning;
}

export interface RankReply {
  id: number;
  ranking: SeatRanking | null;
  /** How long the reading took in the worker, in milliseconds. */
  ms: number;
}

/** One answer, with the page's tuning installed for the length of the reading. */
export function answerRankRequest(request: RankRequest, now: () => number = () => performance.now()): RankReply {
  const restore = installBotTuning(request.tuning);
  const started = now();
  try {
    const ranking = readSeatRanking(request.state, request.playerId, request.key);
    return { id: request.id, ranking, ms: now() - started };
  } finally {
    restore();
  }
}

if (typeof self !== 'undefined' && typeof document === 'undefined' && typeof self.postMessage === 'function') {
  self.onmessage = ({ data }: MessageEvent<RankRequest>) => {
    try {
      self.postMessage(answerRankRequest(data));
    } catch {
      self.postMessage({ id: data.id, ranking: null, ms: 0 } satisfies RankReply);
    }
  };
}

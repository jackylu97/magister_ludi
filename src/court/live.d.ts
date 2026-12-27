import type { Command, CommandResult } from '../sim/commands';
import type { GameState, GameConfig } from '../sim/state';
export interface CourtGame {
  state(): GameState;
  seat(): number;
  send(command: Command): CommandResult;
  signal: AbortSignal;
  doctrine(): void;
  recruit(purchase?: Extract<Command, { type: 'purchaseGreatPersonOffer' }>['buys'], currency?: 'faith'): void;
  history(): void;
  scores(): void;
  abacus(): void;
  pressure(id: number | null): void;
}
export declare const createChart: typeof import('../ui/caravanChart').createCaravanChart;
export function mountCourt(options: {
  game(): CourtGame | undefined;
  storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  guidance: {
    mode(): import('../ui/guideModel').GuideMode;
    setMode(value: import('../ui/guideModel').GuideMode): void;
  };
  start(): void;
  next(): void;
  back(): void;
  load(): void;
  book(entry?: string): void;
  begin(options: GameConfig): void;
}): Promise<{ openWorkRace(): void }>;

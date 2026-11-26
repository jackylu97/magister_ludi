/** The current milestone offer, shared by the wager screen and standings. */
import { type GameState, realPlayers } from '../sim/state';
import { type BeadFamily } from '../sim/beadData';
import { MILESTONE_RULES, type WagerMark } from '../sim/wagerMilestoneData';
import { milestoneOffer, pickMilestoneError } from '../sim/wagerMilestones';
import { seatName } from '../sim/leaderData';
import { BEAD_FAMILY_MARK } from './beadsScreen';
import { element } from './dom';
import { eraWord, figure } from './figures';
import { createModalShell } from './modalShell';

export function wagerTrackFraction(at: number, bar: number): number {
  return bar > 0 ? Math.max(0, Math.min(1, at / bar)) : 0;
}
export function wagerFigure(value: number, bar: number): string {
  return Number.isInteger(bar) ? figure(Math.floor(value)) : (Math.round(value * 10) / 10).toFixed(1);
}
export interface WagerBoard {
  index: number;
  face: { id: string; name: string; eyebrow: string; family: BeadFamily; note: string; bar: number; staked: boolean; clauses: string | null };
  rows: { playerId: number; name: string; at: number; met: boolean }[];
}

/** Show public progress without exposing another seat's chosen milestone. */
export function wagerBoards(state: GameState, playerId: number): WagerBoard[] {
  const offer = milestoneOffer(state, playerId);
  if (!offer) return [];
  return offer.options.map((option, index) => {
    const family = MILESTONE_RULES.families[option.metric] as BeadFamily;
    const mark = offer.pick?.metric === option.metric ? offer.pick.mark : 1;
    const bar = option.marks[mark];
    return {
      index,
      face: { id: option.metric, name: option.name, eyebrow: BEAD_FAMILY_MARK[family].word,
        family, note: option.description, bar, clauses: null, staked: offer.pick?.metric === option.metric },
      rows: realPlayers(state).map((player) => {
        const reading = milestoneOffer(state, player.id)?.options.find((row) => row.metric === option.metric);
        return { playerId: player.id, name: seatName(state, player.id), at: reading?.now ?? 0, met: (reading?.now ?? 0) >= bar };
      }).sort((a, b) => b.at - a.at),
    };
  });
}

export interface WagerSheet {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  refresh(): void;
  dispose(): void;
}
interface WagerSheetOptions {
  overlay: HTMLElement;
  body: HTMLElement;
  closeButton: HTMLElement;
  getState: () => GameState;
  getPlayerId: () => number;
  stake: (index: number, mark: WagerMark, age: number) => boolean;
  onOpen?: () => void;
}
export function createWagerSheet(options: WagerSheetOptions): WagerSheet {
  const { overlay, body, closeButton, getState, getPlayerId } = options;
  function render(): void {
    const state = getState();
    const playerId = getPlayerId();
    const offer = milestoneOffer(state, playerId);
    body.replaceChildren();
    if (!offer) {
      body.append(element('p', 'wager-empty', 'No wager is available.'));
      return;
    }
    body.append(element('h3', 'wager-headline', `${eraWord(offer.age)} milestones`));
    body.append(element('p', 'wager-lead-text', offer.age === 1
      ? 'Reach each score milestone to earn a bead.'
      : 'Choose a goal and a milestone. Higher milestones award more beads.'));
    const grid = element('div', 'wager-grid');
    offer.options.forEach((option, index) => {
      const card = element('article', 'wager-card');
      const family = MILESTONE_RULES.families[option.metric] as BeadFamily;
      card.style.setProperty('--wager-ink', `var(${BEAD_FAMILY_MARK[family].ink})`);
      card.append(element('h4', 'wager-name', option.name));
      card.append(element('p', 'wager-note', option.description));
      card.append(element('p', 'wager-bar', `Current: ${figure(option.now)}`));
      for (const mark of [0, 1, 2] as const) {
        const button = element('button', 'wager-stake') as HTMLButtonElement;
        button.type = 'button';
        const chosen = offer.pick?.metric === option.metric && offer.pick.mark === mark;
        const reached = (offer.age === 1 || chosen) && offer.reached.some((entry) => entry.mark === mark);
        const beads = offer.age === 1 ? 1 : mark + 1;
        button.textContent = `${figure(option.marks[mark])} · ${figure(beads)} ${beads === 1 ? 'bead' : 'beads'}${reached ? ' · Reached' : chosen ? ' · Chosen' : ''}`;
        const refusal = pickMilestoneError(state, playerId, index, mark, offer.age);
        button.disabled = refusal !== null;
        if (refusal !== null) button.title = refusal;
        button.addEventListener('click', () => {
          if (!options.stake(index, mark, offer.age)) return;
          render();
          shell.close();
        });
        card.append(button);
      }
      grid.append(card);
    });
    body.append(grid);
  }
  const shell = createModalShell({ overlay, body, closeButton, onOpen: options.onOpen, draw: render });
  return { get isOpen() { return shell.isOpen; }, open: shell.open, close: shell.close,
    toggle: shell.toggle, refresh: shell.refresh, dispose: shell.dispose };
}

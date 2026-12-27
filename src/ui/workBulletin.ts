import { type GameState } from '../sim/state';
import { GREAT_WORK } from '../sim/greatWorkData';
import { element } from './dom';
import { leaderPortraitFace, leaderPortraitUrl } from './leaderPortraits';
import { createWorkRace, workEntry, workHeadlines, type WorkNotice } from './workRace';
import type { NotificationEntry } from './notifications';
import './workBulletin.css';

interface Options {
  host: HTMLElement;
  state(): GameState;
  seat(): number;
  blocked(): boolean;
  record(seat: number, entry: NotificationEntry): void;
  review(): void;
  onProjection(): void;
}

function row(state: GameState, viewer: number, notice: WorkNotice): HTMLElement {
  const { owner, deadline, headline, detail, stage } = notice;
  const item = element('div', 'work-bulletin-row');
  const leader = state.players[viewer].metSeats.includes(owner) && state.players[owner].leader;
  const portrait = element('img');
  portrait.alt = '';
  portrait.src = (leader && leaderPortraitUrl(leader)) || '/art/splash/beliefs/templeSpires.jpg';
  if (leader) {
    const face = leaderPortraitFace(leader);
    portrait.style.objectPosition = `${face.x * 100}% ${face.y * 100}%`;
  }
  const copy = element('div');
  const label = element('div', 'work-bulletin-kicker', 'The Great Work');
  if (deadline !== undefined) {
    item.classList.add('is-urgent');
    const left = deadline - state.turn;
    label.append(element('b', '', `${left} ${left === 1 ? 'turn' : 'turns'} to victory`));
  } else {
    const steps = element('span', 'work-bulletin-stages');
    steps.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < GREAT_WORK.stages.length; ++i) steps.append(element('i', i < stage ? 'earned' : ''));
    label.append(steps);
  }
  copy.append(label, element('h3', '', headline), element('p', '', detail));
  item.append(portrait, copy);
  return item;
}

/** One dispatch per handover, on the board. Never take focus from a decision. */
export function createWorkBulletin(o: Options) {
  const { host } = o;
  let read = createWorkRace(o.state());
  let timer = 0;
  let pending: WorkNotice[] = [];
  let viewer = -1;
  function clear() {
    window.clearTimeout(timer);
    pending = [];
    host.hidden = true;
    host.replaceChildren();
  }
  function expire() {
    if (host.matches(':hover, :focus-within') || document.hidden || o.blocked()) {
      timer = window.setTimeout(expire, 1000);
    } else clear();
  }
  function handover() {
    clear();
    const state = o.state();
    viewer = o.seat();
    const all = read(state, viewer);
    if (!all.length) return;
    for (const event of all) o.record(viewer, workEntry(state.turn, event));
    pending = workHeadlines(state, all);
    // Turn announcements and earned sheets mount in this same handover.
    timer = window.setTimeout(show, 0);
  }
  function show() {
    const state = o.state();
    if (viewer !== o.seat() || !pending.length || state.winnerId !== null) return clear();
    if (o.blocked() || document.hidden || document.querySelector('#turn-splash .turn-splash, .payout-card')) {
      timer = window.setTimeout(show, 250);
      return;
    }
    const urgent = pending.some(n => n.deadline !== undefined);
    const list = element('div', 'work-bulletin-list');
    list.setAttribute('role', urgent ? 'alert' : 'status');
    const close = element('button', 'work-bulletin-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Dismiss Great Work news');
    close.onclick = clear;
    const review = element('button', 'work-bulletin-review', 'All courts →');
    review.type = 'button';
    review.onclick = () => { clear(); o.review(); };
    host.hidden = false;
    host.append(list, close, review);
    for (const notice of pending) list.append(row(state, viewer, notice));
    if (urgent) o.onProjection();
    else timer = window.setTimeout(expire, 12000);
  }
  function checkCountdowns() {
    if (!pending.length) return;
    const state = o.state();
    const current = workHeadlines(state, pending);
    if (state.winnerId !== null || !current.length) return clear();
    if (current.length === pending.length) return;
    clear();
    pending = current;
    show();
  }
  return {
    handover, clear, checkCountdowns,
    get pending() { return pending.length > 0; },
    reset() { clear(); read = createWorkRace(o.state()); },
  };
}

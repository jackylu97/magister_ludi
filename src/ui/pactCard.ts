/**
 * The card for a friendship and its alliance with one court
 * (`docs/plans/alliances-2026-12-23.md`, section 5). It opens from the button
 * under the other leader in Foreign courts, and from a proposal by the turn
 * button.
 *
 * `pactView` is pure and holds every word and figure. `createPactCard` draws it
 * on the confirm card's frame, as `townSheet.ts` does.
 */

import { yieldElement } from './yieldMark';
import { allianceGain } from '../sim/alliancePay';
import { seatName, seatPeople } from '../sim/leaderData';
import { faithAllianceMultiple, missionPay, missionsOf } from '../sim/missions';
import {
  ALLIANCE_NAME,
  ALLIANCE_TYPES,
  type AllianceType,
  type PactAsk,
  allyBy,
  pactBetween,
  pactProposal,
} from '../sim/pacts';
import { proposePactError } from '../sim/pactVerbs';
import { RULES } from '../sim/rulesData';
import { type GameState, playerById } from '../sim/state';
import { element } from './dom';
import { YIELD_GLYPH } from './figures';

/** "a friendship", "a trade alliance", "an alliance …": what was asked for, in a sentence. */
export function pactAskWords(ask: PactAsk): string {
  return ask === 'friendship' ? 'a friendship' : `a ${ALLIANCE_NAME[ask]}`;
}

/** "Friends", "Trade alliance", with the last turn once notice is given. `null` with no pact. */
export function pactStatus(state: GameState, seat: number, otherId: number): string | null {
  const pact = pactBetween(state, seat, otherId);
  if (!pact) return null;
  const name = pact.alliance === undefined ? 'Friends' : capital(ALLIANCE_NAME[pact.alliance]);
  return pact.notice === undefined ? name : `${name}, ends after turn ${pact.untilTurn}`;
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export interface AllianceRow {
  type: AllianceType;
  name: string;
  /** What it does, in one line. */
  rule: string;
  /** What each side would gain today. */
  today: string;
  /** The two have this alliance now. */
  held: boolean;
  /** Why it cannot be asked for, or `null`. */
  blocked: string | null;
}

export interface PactView {
  title: string;
  /** Where the two stand, in one or two sentences. */
  standing: string;
  /** What they have asked for, if they wait for an answer. */
  theirs: PactAsk | null;
  /** What this seat has asked for, if they have not answered. */
  ours: PactAsk | null;
  friends: boolean;
  /** Why a friendship cannot be asked for, or `null`. */
  friendBlocked: string | null;
  /** This seat has given notice. */
  noticeGiven: boolean;
  alliances: AllianceRow[];
}

export function pactView(state: GameState, seat: number, otherId: number): PactView {
  const people = seatPeople(state, otherId);
  const pact = pactBetween(state, seat, otherId);
  let standing =
    `Friends cannot declare war on each other, and their borders are open. ` +
    `A friendship runs for ${RULES.pacts.friendshipTurns} turns and then renews by itself.`;
  if (pact) {
    const by = pact.notice?.includes(seat) ? 'You have' : `The ${people} have`;
    standing =
      pact.notice === undefined
        ? `You have been friends since turn ${pact.sinceTurn}. This term ends on turn ${pact.untilTurn}, and then it renews.`
        : `${by} given notice. The friendship ends after turn ${pact.untilTurn}.`;
  }
  return {
    title: `You and the ${people}`,
    standing,
    theirs: pactProposal(state, otherId, seat)?.ask ?? null,
    ours: pactProposal(state, seat, otherId)?.ask ?? null,
    friends: pact !== undefined,
    friendBlocked: proposePactError(state, seat, otherId, 'friendship'),
    noticeGiven: pact?.notice?.includes(seat) === true,
    alliances: ALLIANCE_TYPES.map((type) => ({
      type,
      name: capital(ALLIANCE_NAME[type]),
      rule: allianceRule(type),
      today: gainToday(state, seat, otherId, type),
      held: pact?.alliance === type,
      blocked: proposePactError(state, seat, otherId, type),
    })),
  };
}

function allianceRule(type: AllianceType): string {
  const rules = RULES.pacts;
  switch (type) {
    case 'trade':
      return `Each trade route between you pays both of you +${rules.tradeGoldPerRoute}${YIELD_GLYPH.gold}.`;
    case 'learning':
      return `+${rules.learningSciencePercent}% science toward technologies that your ally knows.`;
    case 'culture':
      return `+${rules.culturePerWork}${YIELD_GLYPH.culture} for each great person's work your ally has.`;
    case 'faith':
      return `Your missions in your ally's towns pay ${rules.faithMissionMultiple} times as much.`;
    case 'defence':
      return 'If your ally is attacked, you are at war with the attacker. You see what your ally sees.';
  }
}

/** "Today: +8 for you, +8 for them", from the same readings the pay is made of. */
function gainToday(state: GameState, seat: number, otherId: number, type: AllianceType): string {
  const both = (mine: string, theirs: string): string => `Today: ${mine} for you, ${theirs} for them.`;
  switch (type) {
    case 'trade':
    case 'culture': {
      const show = (by: number, to: number): string => {
        const gain = allianceGain(state, by, to, type);
        return type === 'trade' ? `+${gain.gold}${YIELD_GLYPH.gold}` : `+${gain.culture}${YIELD_GLYPH.culture}`;
      };
      return both(show(seat, otherId), show(otherId, seat));
    }
    case 'learning': {
      const known = (by: number, to: number): number => {
        const mine = playerById(state, by)?.techsResearched ?? [];
        return (playerById(state, to)?.techsResearched ?? []).filter((tech) => !mine.includes(tech)).length;
      };
      const count = (n: number): string => `${n} ${n === 1 ? 'technology' : 'technologies'}`;
      return both(count(known(seat, otherId)), count(known(otherId, seat)));
    }
    case 'faith': {
      const paid = (by: number, to: number): string => {
        const total = { faith: 0, culture: 0 };
        const now = allyBy(state, by, 'faith') === to ? faithAllianceMultiple(state, by) : 1;
        for (const { city, mission } of missionsOf(state, by)) {
          if (city.ownerId !== to) continue;
          const pay = missionPay(state, city, mission);
          total.faith += pay.faith / now;
          total.culture += pay.culture / now;
        }
        const more = faithAllianceMultiple(state, by) - 1;
        return `+${total.faith * more}${YIELD_GLYPH.faith} +${total.culture * more}${YIELD_GLYPH.culture}`;
      };
      return both(paid(seat, otherId), paid(otherId, seat));
    }
    case 'defence':
      return 'Your ally stays out if you start the war, or if the attacker is their friend.';
  }
}

interface PactCardOptions {
  container: HTMLElement;
  getState: () => GameState;
  getPlayerId: () => number;
  /**
   * Asks for a pact. Returns the other leader's answer when a bot gave one at
   * once, or `null` when the question waits for a person.
   */
  propose: (targetId: number, ask: PactAsk) => string | null;
  answer: (targetId: number, accept: boolean) => void;
  notice: (targetId: number, notice: boolean) => void;
}

export type PactActions = Pick<PactCardOptions, 'propose' | 'answer' | 'notice'>;

export interface PactCard {
  open(targetId: number): void;
  close(): void;
  readonly isOpen: boolean;
}

export function createPactCard(options: PactCardOptions): PactCard {
  const { container } = options;
  let restoreFocus: HTMLElement | null = null;
  let target: number | null = null;
  /** What the other leader last said, on this opening. */
  let said: string | null = null;

  function close(): void {
    if (container.hidden) return;
    container.hidden = true;
    container.replaceChildren();
    target = null;
    said = null;
    const back = restoreFocus;
    restoreFocus = null;
    back?.focus({ preventScroll: true });
  }

  function press(label: string, kind: string, run: () => void, blocked: string | null = null): HTMLButtonElement {
    const node = element('button', `btn ${kind}`, label);
    node.type = 'button';
    node.disabled = blocked !== null;
    if (blocked !== null) node.title = blocked;
    node.addEventListener('click', () => {
      run();
      draw();
    });
    return node;
  }

  function draw(): void {
    if (target === null) return;
    const otherId = target;
    const state = options.getState();
    const view = pactView(state, options.getPlayerId(), otherId);
    const ask = (what: PactAsk) => (): void => {
      said = options.propose(otherId, what);
    };
    const card = element('div', 'confirm-card town-card');
    card.append(element('h2', 'confirm-title', view.title), element('p', 'town-part-line num', view.standing));
    if (said !== null) card.append(element('p', 'pact-said', `${seatName(state, otherId)}: “${said}”`));
    if (view.theirs !== null) {
      const block = element('section', 'town-part');
      block.append(element('p', 'town-part-line', `They ask for ${pactAskWords(view.theirs)}.`));
      const row = element('div', 'confirm-foot');
      row.append(
        press('Refuse', 'btn-quiet', () => options.answer(otherId, false)),
        press('Agree', 'btn-primary', () => options.answer(otherId, true)),
      );
      block.append(row);
      card.append(block);
    }
    if (view.ours !== null) {
      card.append(element('p', 'town-part-line', `You have asked for ${pactAskWords(view.ours)}. They have not answered.`));
    }
    const list = element('section', 'town-part');
    list.append(element('h3', 'town-part-head', 'Alliances · one with each friend, one of each type'));
    // One reason for every row is printed once, above them.
    const open = view.alliances.filter((row) => !row.held);
    const shared = open.every((row) => row.blocked === open[0]?.blocked) ? (open[0]?.blocked ?? null) : null;
    if (shared !== null) list.append(element('p', 'town-part-line num', `${shared}.`));
    if (view.alliances.some((row) => row.held)) {
      list.append(element('p', 'town-part-line', 'A new alliance replaces the one you have.'));
    }
    for (const row of view.alliances) {
      const line = element('div', `pact-row${row.held ? ' is-held' : ''}`);
      const words = element('div', 'pact-row-words');
      words.append(
        element('b', '', row.name),
        yieldElement('span', 'num', row.rule),
        yieldElement('span', 'pact-row-today num', row.today),
      );
      if (row.blocked !== null && shared === null && !row.held) {
        words.append(element('span', 'pact-row-today num', `${row.blocked}.`));
      }
      line.append(words);
      if (row.held) line.append(element('span', 'pact-row-held', 'In force'));
      else if (row.blocked === null) line.append(press('Ask', 'btn-quiet', ask(row.type)));
      list.append(line);
    }
    card.append(list);
    const foot = element('div', 'confirm-foot');
    if (view.friends) {
      foot.append(
        view.noticeGiven
          ? press('Take back notice', 'btn-quiet', () => options.notice(otherId, false))
          : press('Give notice', 'btn-quiet', () => options.notice(otherId, true)),
      );
    } else {
      foot.append(press('Ask for friendship', 'btn-primary', ask('friendship'), view.friendBlocked));
    }
    const done = element('button', 'btn btn-quiet pact-close', 'Close');
    done.type = 'button';
    done.addEventListener('click', close);
    foot.append(done);
    card.append(foot);
    if (!view.friends && view.friendBlocked !== null) {
      card.append(element('p', 'pact-row-today', `${view.friendBlocked}.`));
    }
    const scroll = container.firstElementChild?.scrollTop ?? 0;
    container.replaceChildren(card);
    card.scrollTop = scroll;
    done.focus({ preventScroll: true });
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (container.hidden || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }
  window.addEventListener('keydown', onKeyDown, true);
  container.addEventListener('mousedown', (event) => {
    if (event.target === container) close();
  });

  return {
    open(targetId): void {
      const active = document.activeElement as HTMLElement | null;
      if (container.hidden) restoreFocus = active !== null && active !== document.body ? active : null;
      target = targetId;
      said = null;
      container.hidden = false;
      draw();
    },
    close,
    get isOpen(): boolean {
      return !container.hidden;
    },
  };
}

/**
 * **Step two of a new game: your leader** (R3 of the mock-ups; `docs/flags.md`,
 * "New game and the leader sheet: the second pass is approved", 2026-12-02).
 *
 * Three columns:
 * - at the left, a named list: each leader's pennant and full name on one line,
 *   and Random last;
 * - in the middle, the arched portrait with the pennant at its foot;
 * - at the right, the facts in one column: the name, the people, the two decks,
 *   the two abilities, and the unique unit and building with what they do and a
 *   link to each one's Compendium page.
 *
 * **Random** is where the step opens. It deals a leader by the seed
 * (`dealtLeader`), so the same seed deals the same leader, and the step shows
 * who that is before Begin is pressed. A press on a name takes that leader and
 * keeps it until another press, a restart included. "No leader" is not a choice
 * (the user, 2026-12-02: "no leader goes"); a config with no leader still works.
 *
 * **The keyboard**: the arrow keys move in the list, Home and End go to its
 * ends, and Enter begins the game.
 *
 * The parts the leader plate in play shares (the arch, the pennant, the decks,
 * an ability and a unique) are `leaderCards.ts`. Nothing here names a leader:
 * the list walks `leaderFaces()`.
 */

import type { LeaderId } from '../sim/leaderData';
import { element } from './dom';
import {
  STEP_CLAUSE_BUDGET,
  abilityNode,
  deckRowNode,
  leaderArchNode,
  leaderPennantNode,
  leaderUniqueCard,
  uniqueNode,
} from './leaderCards';
import { LEADER_STEP_WORDS, type LeaderFace, dealtLeader, leaderFaces } from './leaderSelect';

export interface LeaderStep {
  /** The chosen leader's id: the dealt one while Random is chosen. What `currentConfig` reads. */
  readonly chosen: LeaderId;
  /** Builds the list and the leader. Called on every showing of the landing. */
  render(): void;
  /** Redraws the leader: the seed changed, so Random may deal somebody else. */
  refresh(): void;
  /** Puts the keyboard on the chosen line of the list. */
  focus(): void;
}

interface LeaderStepOptions {
  /** The list's element, built on every `render`. */
  list: HTMLElement;
  /** The leader's element: the portrait and the facts. Redrawn on every pick. */
  detail: HTMLElement;
  /** The seed on the world step, read when Random deals. */
  seed: () => number;
  /** Raised on every pick, so Begin can say who it begins as. */
  onPick?: (chosen: LeaderId) => void;
  /** Enter in the list: begin the game. */
  onBegin?: () => void;
}

/**
 * The step, built once at module scope and drawn again on every showing of the
 * landing. It holds the one choice on this screen: Random, or a leader by name.
 */
export function createLeaderStep(options: LeaderStepOptions): LeaderStep {
  const { list, detail } = options;
  /** The leader taken by name, or `null` while Random is chosen. */
  let picked: LeaderId | null = null;
  let faces: LeaderFace[] = [];
  let rows: HTMLButtonElement[] = [];

  function chosen(): LeaderId {
    return picked ?? dealtLeader(options.seed());
  }

  /** Which line of the list is chosen: a leader's, or Random's (the last). */
  function chosenRow(): number {
    return picked === null ? faces.length : faces.findIndex((face) => face.id === picked);
  }

  function markRows(): void {
    const at = chosenRow();
    rows.forEach((row, index) => {
      const on = index === at;
      row.setAttribute('aria-checked', String(on));
      row.classList.toggle('is-chosen', on);
      row.tabIndex = on ? 0 : -1;
    });
  }

  /** The leader's portrait and facts. */
  function drawDetail(): void {
    const id = chosen();
    const face = faces.find((each) => each.id === id)!;
    detail.replaceChildren();

    const frame = element('div', 'ng-frame');
    frame.append(leaderArchNode(face, { color: face.colors.primary, secondary: face.colors.secondary }));
    const pennant = leaderPennantNode(face.colors, face.id);
    pennant.classList.add('ng-frame-pennant');
    frame.append(pennant);

    const facts = element('div', 'ng-facts lc-dark');
    facts.append(element('h2', 'ng-big-name', face.name));
    facts.append(
      element(
        'p',
        'ng-people',
        picked === null ? `${face.people} · ${LEADER_STEP_WORDS.randomLine}` : face.people,
      ),
    );
    facts.append(deckRowNode(face));
    const abilities = element('div', 'ng-facts-block');
    for (const ability of face.abilities) abilities.append(abilityNode(ability));
    const uniques = element('div', 'ng-facts-block');
    for (const row of face.uniques) {
      uniques.append(uniqueNode(leaderUniqueCard(row, STEP_CLAUSE_BUDGET), { opensInEyebrow: true, moreLink: true }));
    }
    facts.append(abilities, uniques);
    detail.append(frame, facts);
  }

  function take(index: number): void {
    picked = index >= faces.length ? null : faces[index]!.id;
    markRows();
    drawDetail();
    options.onPick?.(chosen());
  }

  /** One line of the list: the pennant, or Random's dashed one, and the full name. */
  function rowNode(mark: HTMLElement, name: string, index: number): HTMLButtonElement {
    const row = element('button', 'ng-leader-row');
    row.type = 'button';
    row.setAttribute('role', 'radio');
    row.append(mark, element('span', 'ng-leader-name', name));
    row.addEventListener('click', () => take(index));
    return row;
  }

  function render(): void {
    faces = leaderFaces();
    list.replaceChildren();
    rows = faces.map((face, index) => rowNode(leaderPennantNode(face.colors, face.id), face.name, index));
    const random = element('span', 'ng-random-mark', '?');
    random.setAttribute('aria-hidden', 'true');
    rows.push(rowNode(random, LEADER_STEP_WORDS.random, faces.length));
    list.append(...rows);
    markRows();
    drawDetail();
    options.onPick?.(chosen());
  }

  list.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      options.onBegin?.();
      return;
    }
    const at = chosenRow();
    let next: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = Math.min(rows.length - 1, at + 1);
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = Math.max(0, at - 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = rows.length - 1;
    if (next === null) return;
    event.preventDefault();
    take(next);
    rows[next]?.focus();
    rows[next]?.scrollIntoView({ block: 'nearest' });
  });

  return {
    get chosen(): LeaderId {
      return chosen();
    },
    render,
    refresh: () => {
      if (faces.length === 0) return;
      drawDetail();
      options.onPick?.(chosen());
    },
    focus: () => rows[chosenRow()]?.focus({ preventScroll: true }),
  };
}

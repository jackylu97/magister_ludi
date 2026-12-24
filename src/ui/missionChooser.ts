/**
 * The list of towns a preacher can open a mission in
 * (`docs/plans/missions-2026-12-23.md`).
 *
 * The player presses "Open a mission" on an apostle or a prophet, and this card
 * lists the towns the empire has found. A row says who holds the town, how many
 * of its citizens already follow, what the mission would pay, and how many
 * turns pass before it opens. A press sends the preacher, which walks there by
 * itself. A town that cannot take a mission stands at the foot of the list,
 * greyed, with the reducer's own sentence.
 *
 * `missionChoices` is pure and holds every figure. `createMissionChooser` draws
 * it, on the confirm card's frame: one card over the board, closed by Escape,
 * by Cancel or by a press outside it.
 */

import { yieldElement } from './yieldMark';
import { getTileAt, tileHex, wrappedDistance } from '../sim/map';
import { missionOpenTurns, missionWage } from '../sim/missions';
import { missionRoute, missionTownError } from '../sim/missionErrands';
import { pathTurns } from '../sim/pathfind';
import { type GameState, followerCount, foundedReligion, unitById } from '../sim/state';
import { unitDef } from '../sim/unitData';
import { isExploredBy } from '../sim/visibility';
import { seatName } from '../sim/leaderData';
import { element } from './dom';
import { YIELD_GLYPH } from './figures';

/** One town on the list. */
export interface MissionChoice {
  cityId: number;
  name: string;
  /** Who holds it, in the player's words. */
  owner: string;
  ours: boolean;
  following: number;
  population: number;
  /** What the mission pays each turn while the town follows. */
  faith: number;
  culture: number;
  /** Turns until the mission opens: the walk and then the opening. `null` when it cannot. */
  turns: number | null;
  /** Why the town cannot take a mission, or `null`. */
  blocked: string | null;
}

/** Every town this empire has found, the ones it can send to first, and the soonest of those first. */
export function missionChoices(state: GameState, playerId: number, unitId: number): MissionChoice[] {
  const unit = unitById(state, unitId);
  const religion = foundedReligion(state, playerId);
  const from = unit === undefined ? undefined : getTileAt(state.map, unit.col, unit.row);
  if (unit === undefined || religion === undefined || from === undefined) return [];
  const eye = tileHex(from);
  const opens = missionOpenTurns(state, playerId);
  const rows: { choice: MissionChoice; distance: number }[] = [];
  for (const city of state.cities) {
    const tile = getTileAt(state.map, city.col, city.row);
    if (tile === undefined || !isExploredBy(state, playerId, city.col, city.row)) continue;
    let blocked = missionTownError(state, playerId, city, unitId);
    let turns: number | null = null;
    if (blocked === null) {
      const route = missionRoute(state, unit, city);
      if (route === null) blocked = `There is no way from here to ${city.name}`;
      else turns = opens + (route.length === 0 ? 0 : pathTurns(state, unit, route));
    }
    const wage = missionWage(state, playerId, city);
    rows.push({
      choice: {
        cityId: city.id,
        name: city.name,
        owner: city.ownerId === playerId ? 'yours' : seatName(state, city.ownerId),
        ours: city.ownerId === playerId,
        following: followerCount(city, religion.id),
        population: city.population,
        faith: wage.faith,
        culture: wage.culture,
        turns,
        blocked,
      },
      distance: wrappedDistance(state.map, eye, tileHex(tile)),
    });
  }
  return rows
    .sort(
      (a, b) =>
        Number(a.choice.blocked !== null) - Number(b.choice.blocked !== null) ||
        (a.choice.turns ?? 0) - (b.choice.turns ?? 0) ||
        a.distance - b.distance ||
        a.choice.cityId - b.choice.cityId,
    )
    .map((row) => row.choice);
}

/** What a mission in this town pays, in words: "pays +3 🕯 +1 ♪ a turn while it follows". */
export function missionPayWords(choice: Pick<MissionChoice, 'ours' | 'faith' | 'culture'>): string {
  if (choice.ours) return 'spreads your religion here';
  const parts: string[] = [];
  if (choice.faith > 0) parts.push(`+${choice.faith}${YIELD_GLYPH.faith}`);
  if (choice.culture > 0) parts.push(`+${choice.culture}${YIELD_GLYPH.culture}`);
  return `${parts.join(' ')} a turn while it follows`;
}

export interface MissionChooser {
  /** Raises the list for this preacher. `onChoose` runs once, with the town's id. */
  open(state: GameState, playerId: number, unitId: number, onChoose: (cityId: number) => void): void;
  close(): void;
  readonly isOpen: boolean;
  dispose(): void;
}

export function createMissionChooser(container: HTMLElement): MissionChooser {
  let restoreFocus: HTMLElement | null = null;

  function close(): void {
    if (container.hidden) return;
    container.hidden = true;
    container.replaceChildren();
    const back = restoreFocus;
    restoreFocus = null;
    back?.focus({ preventScroll: true });
  }

  function row(choice: MissionChoice, onChoose: (cityId: number) => void): HTMLElement {
    const button = element('button', 'mission-row');
    button.type = 'button';
    button.disabled = choice.blocked !== null;
    const head = element('span', 'mission-row-head');
    head.append(element('span', 'mission-row-name', choice.name), element('span', 'mission-row-owner', choice.owner));
    if (choice.turns !== null) {
      head.append(element('span', 'mission-row-turns num', `opens in ${choice.turns} turns`));
    }
    button.append(head);
    const following = `${choice.following} of ${choice.population} citizens follow`;
    button.append(
      yieldElement('span', 'mission-row-line num', choice.blocked ?? `${following} · ${missionPayWords(choice)}`),
    );
    button.addEventListener('click', () => {
      close();
      onChoose(choice.cityId);
    });
    return button;
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (container.hidden || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }
  window.addEventListener('keydown', onKeyDown, true);

  function onPress(event: MouseEvent): void {
    if (event.target === container) close();
  }
  container.addEventListener('mousedown', onPress);

  return {
    open(state, playerId, unitId, onChoose): void {
      const unit = unitById(state, unitId);
      if (unit === undefined) return;
      const active = document.activeElement as HTMLElement | null;
      if (container.hidden) restoreFocus = active !== null && active !== document.body ? active : null;
      const card = element('div', 'confirm-card mission-card');
      card.append(element('h2', 'confirm-title', 'Open a mission'));
      card.append(
        element(
          'p',
          'confirm-body',
          `Choose a town. The ${unitDef(unit.type).name} walks there by itself, and the mission presses your religion on that town for good.`,
        ),
      );
      const list = element('div', 'mission-list');
      const choices = missionChoices(state, playerId, unitId);
      for (const choice of choices) list.append(row(choice, onChoose));
      if (choices.length === 0) list.append(element('p', 'confirm-body', 'You have found no town yet.'));
      card.append(list);
      const foot = element('div', 'confirm-foot');
      const cancel = element('button', 'btn btn-quiet confirm-cancel', 'Cancel');
      cancel.type = 'button';
      cancel.addEventListener('click', close);
      foot.append(cancel);
      card.append(foot);
      container.replaceChildren(card);
      container.hidden = false;
      (list.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? cancel).focus({ preventScroll: true });
    },
    close,
    get isOpen(): boolean {
      return !container.hidden;
    },
    dispose(): void {
      window.removeEventListener('keydown', onKeyDown, true);
      container.removeEventListener('mousedown', onPress);
      close();
    },
  };
}

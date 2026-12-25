/**
 * The sheet of one independent town (`docs/plans/independent-towns-2026-12-23.md`,
 * section 7): what the patron gains, how many envoys each player has there, the
 * town's quest for this seat, and the way to war.
 *
 * A press on the town's banner opens it, and so does its row in Foreign courts.
 * `townView` is pure and holds every word. `createTownSheet` draws it, on the
 * confirm card's frame, as `missionChooser.ts` does.
 */

import { yieldElement } from './yieldMark';
import { buildingDef } from '../sim/buildingData';
import { declareWarError, hasMetSeat } from '../sim/diplomacy';
import { INDEPENDENT_RULES, independentDef } from '../sim/independentData';
import {
  type EnvoySource,
  courtOf,
  envoysIn,
  explainEnvoys,
  independentAt,
  independentTown,
  townPeaceTurn,
} from '../sim/independents';
import { seatPeople } from '../sim/leaderData';
import { resourceDef } from '../sim/resourceData';
import { type GameState, type IndependentTown, type TownQuest, cityById, realPlayers } from '../sim/state';
import { describeCard, stripRefs } from '../sim/statecraft';
import { techDef } from '../sim/techData';
import type { ConfirmRequest } from './confirmCard';
import { courtSeal } from './diplomacyScreen';
import { element } from './dom';
import { YIELD_GLYPH } from './figures';

/** What a quest asks for, as an instruction to the player. */
export function questWords(quest: TownQuest): string {
  switch (quest.kind) {
    case 'camp':
      return 'Clear the barbarian camp near the town';
    case 'route':
      return 'Send a trade route to the town';
    case 'tech':
      return `Learn ${techDef(quest.tech).name}`;
    case 'building':
      return `Complete a ${buildingDef(quest.building).name} in any of your towns`;
    case 'wonder':
      return 'Complete a wonder';
    case 'project':
      return 'Complete a city project';
    case 'greatPerson':
      return 'Gain a great person';
    case 'luxury':
      return `Improve ${resourceDef(quest.resource).name}, or hold it another way`;
  }
}

const SOURCE_WORDS: Record<EnvoySource, (count: number) => string> = {
  quests: (count) => `${count} from ${count === 1 ? 'a quest' : 'quests'}`,
  post: (count) => `${count} from your trading post`,
  religion: (count) => `${count} from your religion`,
  first: (count) => `${count} more because your first envoy counts as two`,
};

/** Every way to an envoy, for a player who has none here yet. */
export const ENVOY_WAYS = 'Finish its quest, hold a trading post there, or bring the town to your religion.';

export interface TownView {
  seat: number;
  cityId: number;
  name: string;
  /** The seat of the patron, or `null`. */
  patron: number | null;
  patronLine: string;
  /** What the patron gains, one line for each effect. */
  bonus: string[];
  /** What each envoy pays: "+1 ⚙ a turn to your capital". */
  envoyPay: string;
  /** This seat's envoys and where they come from. */
  envoys: number;
  envoyLine: string;
  /** Every player with an envoy here, most first. */
  standings: { playerId: number; people: string; envoys: number }[];
  /** The quest on show, or the turns to the next one, or why there is none. */
  quest: string;
  /** The turn the war ends if nobody strikes, or `null` at peace. */
  peaceTurn: number | null;
  /** Why war cannot be declared, or `null` when it can. */
  warError: string | null;
}

/** Everything the sheet says about one town, as this player sees it. */
export function townView(state: GameState, playerId: number, town: IndependentTown): TownView | null {
  const city = cityById(state, town.cityId);
  if (!city) return null;
  const def = independentDef(town.row);
  const court = courtOf(town, playerId);
  const lines = explainEnvoys(state, town, playerId);
  const peaceTurn = townPeaceTurn(state, town, playerId);
  const patron = town.patron ?? null;
  const next = court?.nextQuestTurn;
  const wait = next === undefined ? 0 : Math.max(1, next - state.turn);
  let quest = 'It has no quest for you now.';
  if (peaceTurn !== null) quest = 'It gives you no quest while you are at war.';
  else if (court?.quest !== undefined) quest = `${questWords(court.quest)}.`;
  else if (next !== undefined) quest = `Its next quest comes in ${wait} ${wait === 1 ? 'turn' : 'turns'}.`;
  return {
    seat: town.seat,
    cityId: town.cityId,
    name: city.name,
    patron,
    patronLine:
      patron === null
        ? `No patron. The first needs ${INDEPENDENT_RULES.firstPatronEnvoys} envoys.`
        : patron === playerId
          ? 'You are its patron.'
          : `Its patron is the ${seatPeople(state, patron)}.`,
    bonus: describeCard(town.row).map((clause) => {
      const text = stripRefs(clause.text);
      return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
    }),
    envoyPay: `+${INDEPENDENT_RULES.envoyYield}${YIELD_GLYPH[def.yield]} a turn to your capital`,
    envoys: lines.reduce((sum, line) => sum + line.count, 0),
    envoyLine: lines.length === 0 ? ENVOY_WAYS : lines.map((line) => SOURCE_WORDS[line.source](line.count)).join(' · '),
    standings: realPlayers(state)
      .filter((player) => player.id === playerId || hasMetSeat(state, playerId, player.id))
      .map((player) => ({
        playerId: player.id,
        people: player.id === playerId ? 'You' : `The ${seatPeople(state, player.id)}`,
        envoys: envoysIn(state, town, player.id),
      }))
      .filter((row) => row.envoys > 0)
      .sort((a, b) => b.envoys - a.envoys || a.playerId - b.playerId),
    quest,
    peaceTurn,
    warError: declareWarError(state, playerId, town.seat),
  };
}

/** Every independent town this player has met, in the order they were placed. */
export function metTowns(state: GameState, playerId: number): TownView[] {
  return (state.independents ?? [])
    .filter((town) => hasMetSeat(state, playerId, town.seat))
    .map((town) => townView(state, playerId, town))
    .filter((view): view is TownView => view !== null);
}

/** The question before a war on one town. */
export function declareTownConfirm(name: string): ConfirmRequest {
  return {
    title: `Declare war on ${name}?`,
    body: `This war is with ${name} alone. Your envoys there leave for good, and it gives you no more quests until there is peace.`,
    confirmLabel: 'Declare war',
    cancelLabel: 'Cancel',
    tone: 'war',
  };
}

interface TownSheetOptions {
  container: HTMLElement;
  getState: () => GameState;
  getPlayerId: () => number;
  /** Raises the confirm card for a war on this town. */
  declareWar: (seat: number, name: string) => void;
  /** Brings the town into view on the board. */
  showTown: (col: number, row: number) => void;
}

export interface TownSheet {
  open(cityId: number): void;
  close(): void;
  refresh(): void;
  readonly isOpen: boolean;
}

export function createTownSheet(options: TownSheetOptions): TownSheet {
  const { container } = options;
  let restoreFocus: HTMLElement | null = null;
  let openCityId: number | null = null;

  function close(): void {
    if (container.hidden) return;
    container.hidden = true;
    container.replaceChildren();
    openCityId = null;
    const back = restoreFocus;
    restoreFocus = null;
    back?.focus({ preventScroll: true });
  }

  function section(title: string, ...lines: (HTMLElement | string)[]): HTMLElement {
    const block = element('section', 'town-part');
    block.append(element('h3', 'town-part-head', title));
    for (const line of lines) block.append(typeof line === 'string' ? yieldElement('p', 'town-part-line num', line) : line);
    return block;
  }

  function draw(): boolean {
    const state = options.getState();
    const town = openCityId === null ? undefined : independentAt(state, openCityId);
    const view = town && townView(state, options.getPlayerId(), town);
    if (!view) return false;
    const card = element('div', 'confirm-card town-card');
    card.append(element('h2', 'confirm-title', view.name));
    const patron = element('p', 'town-patron');
    if (view.patron !== null) patron.append(courtSeal(state, view.patron, 'small'));
    patron.append(element('span', '', view.patronLine));
    card.append(patron);
    if (view.peaceTurn !== null) {
      card.append(
        element(
          'p',
          'town-war num',
          `You are at war. If you do not attack, the town makes peace on turn ${view.peaceTurn}.`,
        ),
      );
    }
    card.append(section('Its quest for you', view.quest));
    card.append(section('The patron gains', ...view.bonus));
    card.append(section(`Your envoys: ${view.envoys}`, view.envoyLine, `Each envoy pays ${view.envoyPay}.`));
    if (view.standings.length > 0) {
      const list = element('ul', 'town-standings');
      for (const row of view.standings) {
        const item = element('li', 'town-standing');
        item.append(courtSeal(state, row.playerId, 'small'), element('span', '', row.people));
        item.append(element('b', 'num', String(row.envoys)));
        list.append(item);
      }
      card.append(section('Envoys here', list));
    }
    const foot = element('div', 'confirm-foot');
    const city = cityById(state, view.cityId)!;
    const show = element('button', 'btn btn-quiet', 'Show on the map');
    show.type = 'button';
    show.addEventListener('click', () => {
      close();
      options.showTown(city.col, city.row);
    });
    foot.append(show);
    if (view.peaceTurn === null) {
      const war = element('button', 'btn btn-quiet', 'Declare war');
      war.type = 'button';
      war.disabled = view.warError !== null;
      if (view.warError !== null) war.title = view.warError;
      war.addEventListener('click', () => {
        close();
        options.declareWar(view.seat, view.name);
      });
      foot.append(war);
    }
    const done = element('button', 'btn btn-primary town-close', 'Close');
    done.type = 'button';
    done.addEventListener('click', close);
    foot.append(done);
    card.append(foot);
    container.replaceChildren(card);
    return true;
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
    open(cityId): void {
      const active = document.activeElement as HTMLElement | null;
      if (container.hidden) restoreFocus = active !== null && active !== document.body ? active : null;
      openCityId = cityId;
      if (!draw()) {
        openCityId = null;
        return;
      }
      container.hidden = false;
      container.setAttribute('aria-label', `The town of ${cityById(options.getState(), cityId)?.name ?? ''}`);
      container.querySelector<HTMLButtonElement>('.town-close')?.focus({ preventScroll: true });
    },
    close,
    refresh(): void {
      if (!container.hidden && !draw()) close();
    },
    get isOpen(): boolean {
      return !container.hidden;
    },
  };
}

// --- the turn's news -----------------------------------------------------------

/** One change in this seat's standing with a town. */
export interface TownNews {
  text: string;
  cityId: number;
  cell: { col: number; row: number };
}

export interface TownWatcher {
  poll(state: GameState, seatId: number): TownNews[];
  baseline(state: GameState, seatId: number): void;
  reset(): void;
}

/**
 * What changed with the towns since the seat was last asked: an envoy gained or
 * lost, a patronage gained or lost, and a town that made peace. Read off the
 * state, because all of it happens while a turn resolves.
 */
export function createTownWatcher(): TownWatcher {
  interface Standing {
    envoys: number;
    patron: boolean;
    war: boolean;
  }
  const toldBySeat = new Map<number, Map<number, Standing>>();

  function read(state: GameState, seatId: number): Map<number, Standing> {
    return new Map(
      (state.independents ?? []).map((town) => [
        town.seat,
        {
          envoys: envoysIn(state, town, seatId),
          patron: town.patron === seatId,
          war: townPeaceTurn(state, town, seatId) !== null,
        },
      ]),
    );
  }

  return {
    poll(state, seatId): TownNews[] {
      const told = toldBySeat.get(seatId);
      const now = read(state, seatId);
      toldBySeat.set(seatId, now);
      if (told === undefined) return [];
      const news: TownNews[] = [];
      for (const [seat, standing] of now) {
        const was = told.get(seat);
        const town = independentTown(state, seat);
        const city = town && cityById(state, town.cityId);
        if (was === undefined || town === undefined || city === undefined) continue;
        const say = (text: string): void => {
          news.push({ text, cityId: city.id, cell: { col: city.col, row: city.row } });
        };
        const { envoys } = standing;
        const held = `You have ${envoys} there.`;
        if (envoys > was.envoys) say(`${city.name} receives your envoy. ${held}`);
        // A declaration of war ends every envoy, and the player has just confirmed it.
        else if (envoys < was.envoys && !standing.war) say(`You lost an envoy in ${city.name}. ${held}`);
        if (standing.patron && !was.patron) {
          const bonus = describeCard(town.row).map((clause) => stripRefs(clause.text)).join('; ');
          say(`You are the patron of ${city.name}: ${bonus}.`);
        } else if (!standing.patron && was.patron && !standing.war) say(`You are no longer the patron of ${city.name}.`);
        if (was.war && !standing.war) say(`${city.name} has made peace with you.`);
      }
      return news;
    },
    baseline(state, seatId): void {
      toldBySeat.set(seatId, read(state, seatId));
    },
    reset(): void {
      toldBySeat.clear();
    },
  };
}

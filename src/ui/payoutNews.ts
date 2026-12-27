/**
 * **The payout show, fed by the game** (`payoutShow.ts` draws, this decides
 * what to draw).
 *
 * The rules write each one-time payout of a card on the seat's own list
 * (`PlayerStatecraft.payouts`, `cardPayouts.ts`), with a number that only
 * grows. This module remembers the last number it has shown for each seat and
 * plays what is new, at two moments (the user's ruling of 2026-12-16):
 *
 *   - **after the player's own order**, at once: the card appears where the
 *     order happened;
 *   - **at the start of the player's turn**, all together: what the turn's
 *     resolution paid, the three largest as cards and the rest as one line.
 *
 * At turn start the camera follows the first card with a location. During
 * the turn it moves only for a completed build or a new citizen. Other
 * payouts still fly toward their own destinations.
 *
 * **Scalers.** A card with the Scaler keyword gains each time its moment
 * happens while it is seated. This module also remembers each such card's
 * figure, and when the figure has changed it shows a small plate with the old
 * figure and the new one (`PayoutShow.tick`). A Scaler that gains in steps
 * ("for every 3 improvements") shows the plate only when a step is reached,
 * because its figure changes only then. Cards that read a count of the empire
 * are not Scalers and show nothing (the user's ruling of 2026-12-17).
 *
 * A card the game cannot draw as an Order face (a belief, a wonder) is counted
 * in the "more" line and gets no card of its own.
 */

import { buildingDef } from '../sim/buildingData';
import type { CardNews, CardPayout } from '../sim/cardPayouts';
import type { CityYieldKey } from '../sim/resourceData';
import { CITY_YIELD_KEYS } from '../sim/resourceData';
import { type City, type GameState, cityById, playerById } from '../sim/state';
import { type CardId, type OrderId, cardDef, isDoctrineId, isGovernmentId, isOrderId } from '../sim/statecraftData';
import { type PayoutEvent, type PayoutPlace, type PayoutPoint, type PayoutShow, type ScalerTick, createPayoutShow } from './payoutShow';
import { pluralUnitName } from '../sim/tech';
import { listWords } from './faithReading';
import type { CellRef } from './mapView';
import { scalerGainedFace } from './scalerValue';

export interface PayoutNewsOptions {
  onScalerGain?(tick: ScalerTick): void;
  state(): GameState;
  /** The seat this screen plays. */
  seat(): number;
  /** Where a hex is on the screen now. The point may be off the screen. */
  project(col: number, row: number): PayoutPoint | null;
  /** Where a town's banner hangs now. */
  projectTown(col: number, row: number): PayoutPoint | null;
  /** Moves the camera to a hex. */
  panTo(col: number, row: number): void;
  /** Says one line to this seat: a toast and a line of the chronicle. */
  tell(text: string, at?: CellRef): void;
}

/**
 * One line for one gift of a card that is not a yield (`CardNews`): "The Inward
 * Roads: Library built in 5 towns." Up to three towns are named.
 */
export function cardNewsText(state: GameState, news: CardNews): string {
  const by = cardDef(news.card as CardId).name;
  const { gift } = news;
  if (gift.kind === 'card') return `${by}: you gain the Order ${cardDef(gift.order).name}.`;
  const towns = gift.townIds.map((id) => cityById(state, id)?.name).filter((name) => name !== undefined);
  const where = towns.length > 3 ? `${towns.length} towns` : listWords(towns);
  if (gift.kind === 'building') return `${by}: ${buildingDef(gift.building).name} built in ${where}.`;
  const units = gift.units.map(({ type, count }) => `${count} ${pluralUnitName(type, count)}`);
  return `${by}: you gain ${listWords(units)} in ${where}.`;
}

export interface PayoutNews {
  /** Counts every payout so far as shown. Called when a game is opened. */
  reset(): void;
  /** The player gave an order: plays what it paid. */
  afterOrder(): void;
  /** Queue the cards after the turn announcement and return the camera target now. */
  afterHandOver(delay: number): CellRef | undefined;
  dispose(): void;
}

/** How many payouts are shown as cards at once. The rest are one line. */
const CARDS_AT_ONCE = 3;
/** How long the camera is given before the cards appear. */
const PAN_WAIT = 420;

/** How many Scaler plates are shown at once. */
const TICKS_AT_ONCE = 4;

/** Payouts of one card in one yield into one place, added up. */
interface PayoutGroup {
  card: string;
  voice: CityYieldKey;
  amount: number;
  /** The first payout of the group: its hex is where the card stands. */
  first: CardPayout;
  /** The payout that finished something, when one did. */
  finisher: CardPayout | null;
}

function groupsOf(records: readonly CardPayout[]): PayoutGroup[] {
  const groups: PayoutGroup[] = [];
  for (const record of records) {
    let group = groups.find((entry) => entry.card === record.card && entry.voice === record.yield && entry.first.townId === record.townId);
    if (group === undefined) {
      group = { card: record.card, voice: record.yield, amount: 0, first: record, finisher: null };
      groups.push(group);
    }
    group.amount += record.amount;
    if (record.finished !== undefined && group.finisher === null) group.finisher = record;
  }
  // A figure on a card is a whole number, and a group that rounds to nothing is not shown.
  for (const group of groups) group.amount = Math.round(group.amount);
  return groups.filter((group) => group.amount !== 0);
}

/** A card the Order face can draw. */
function drawable(card: string): card is PayoutEvent['card'] {
  return isOrderId(card) || isDoctrineId(card) || isGovernmentId(card);
}

function payoutSubject(state: GameState, group: PayoutGroup, timing: 'turn' | 'order'): CellRef | undefined {
  const { col, row, townId } = group.first;
  const town = townId === undefined ? undefined : cityById(state, townId);
  const finish = group.finisher?.finished?.kind;
  if (town && (finish === 'build' || finish === 'citizen')) return { col: town.col, row: town.row };
  if (timing === 'order') return;
  // A grant can come from a hex outside the town that receives it.
  if (col !== undefined && row !== undefined) return { col, row };
  return town && { col: town.col, row: town.row };
}

export function createPayoutNews(options: PayoutNewsOptions): PayoutNews {
  const show: PayoutShow = createPayoutShow();
  const shown = new Map<number, number>();
  let waiting = 0;
  let ticking = 0;
  /** Each seat's Scalers and the figure each one showed when last looked at. */
  const figures = new Map<number, Map<OrderId, string>>();

  /**
   * The Scalers of this seat whose figure has changed since the last look, and
   * the figures are then counted as seen. A seat seen for the first time, and a
   * card seen for the first time, have nothing to show.
   */
  function takeTicks(): ScalerTick[] {
    const seat = options.seat();
    const state = options.state();
    const before = figures.get(seat);
    const now = new Map<OrderId, string>();
    const ticks: ScalerTick[] = [];
    for (const id of playerById(state, seat)?.statecraft.orders ?? []) {
      const figure = scalerGainedFace(state, seat, id);
      if (figure === null) continue;
      now.set(id, figure);
      const was = before?.get(id);
      if (was !== undefined && was !== figure) ticks.push({ name: cardDef(id).name, from: was, to: figure });
    }
    figures.set(seat, now);
    return ticks.slice(0, TICKS_AT_ONCE);
  }

  function playTicks(delay: number): void {
    const ticks = takeTicks();
    if (ticks.length === 0) return;
    options.onScalerGain?.(ticks[0]);
    window.clearTimeout(ticking);
    if (delay > 0) ticking = window.setTimeout(() => show.tick(ticks, middle()), delay);
    else show.tick(ticks, middle());
  }

  const bank = (key: CityYieldKey): HTMLElement | null => document.querySelector<HTMLElement>(`#civ-yields .civ-yield.is-${key}`);
  const middle = (): PayoutPoint => ({ x: window.innerWidth * 0.5, y: window.innerHeight * 0.6 });

  /** The build mark on a town's banner while the banner is drawn, and the town's point on the map when it is not. */
  function townPlace(town: City): PayoutPlace {
    return () => {
      for (const banner of document.querySelectorAll<HTMLElement>('#banners .city-banner')) {
        if (banner.querySelector('.city-banner-name')?.textContent?.trim() !== town.name) continue;
        const box = (banner.querySelector<HTMLElement>('.city-banner-production') ?? banner).getBoundingClientRect();
        if (box.width > 0) return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      }
      return options.projectTown(town.col, town.row);
    };
  }

  /** The payouts of this seat that have not been shown, and the list is then counted as shown. */
  function take(): CardPayout[] {
    const seat = options.seat();
    const sc = playerById(options.state(), seat)?.statecraft;
    const last = sc?.payoutSeq ?? 0;
    // A seat seen for the first time has nothing to catch up on.
    const from = shown.get(seat) ?? last;
    shown.set(seat, last);
    // The gifts that are not yields are said at once, one line each. A summary
    // of the turn needs no card and no camera move.
    for (const news of sc?.cardNews ?? []) {
      if (news.seq <= from) continue;
      const town = news.gift.kind === 'card' ? undefined : cityById(options.state(), news.gift.townIds[0]!);
      options.tell(cardNewsText(options.state(), news), town && { col: town.col, row: town.row });
    }
    return (sc?.payouts ?? []).filter((record) => record.seq > from);
  }

  function eventOf(group: PayoutGroup, alone: boolean): PayoutEvent {
    const state = options.state();
    const name = cardDef(group.card as CardId).name;
    const town = group.first.townId === undefined ? null : (cityById(state, group.first.townId) ?? null);
    const at = group.first.col === undefined || group.first.row === undefined ? null : options.project(group.first.col, group.first.row);
    const event: PayoutEvent = {
      card: group.card as PayoutEvent['card'],
      voice: group.voice,
      amount: group.amount,
      origin: (alone ? at : null) ?? middle(),
      target: town !== null ? townPlace(town) : bank(group.voice),
    };
    const finished = group.finisher?.finished;
    if (finished?.kind === 'build' && town !== null) {
      event.result = { anchor: townPlace(town), eyebrow: 'Finished', title: finished.name, by: name, detail: town.name };
    } else if (finished?.kind === 'citizen' && town !== null) {
      event.result = { anchor: townPlace(town), eyebrow: 'Grew', title: town.name, by: name, detail: 'a new citizen' };
    } else if (finished?.kind === 'tech') {
      const anchor = document.getElementById('hud-research');
      if (anchor) event.result = { anchor, eyebrow: 'Learnt', title: finished.name, by: name };
    } else if (finished?.kind === 'draft') {
      const anchor = document.getElementById('drawer-culture');
      if (anchor) event.result = { anchor, eyebrow: 'Opened', title: 'A new draft', by: name };
    }
    return event;
  }

  /** "and 2 more cards paid +31 gold and +12 culture", or nothing. */
  function moreLine(rest: readonly PayoutGroup[]): string | undefined {
    if (rest.length === 0) return undefined;
    const sums = new Map<CityYieldKey, number>();
    for (const group of rest) sums.set(group.voice, (sums.get(group.voice) ?? 0) + group.amount);
    const parts = CITY_YIELD_KEYS.filter((key) => (sums.get(key) ?? 0) !== 0).map((key) => `+${String(sums.get(key))} ${key}`);
    const cards = new Set(rest.map((group) => group.card)).size;
    return `and ${String(cards)} more ${cards === 1 ? 'card' : 'cards'} paid ${parts.join(', ')}`;
  }

  function play(records: readonly CardPayout[], timing: 'turn' | 'order', delay: number): CellRef | undefined {
    const groups = groupsOf(records);
    // Keep the display order for the camera too. Cards in the summary have no picture.
    groups.sort((a, b) => b.amount - a.amount);
    const cards = groups.filter((group) => drawable(group.card)).slice(0, CARDS_AT_ONCE);
    if (cards.length === 0) return;
    const rest = groups.filter((group) => !cards.includes(group));
    const alone = cards.length === 1 && timing === 'order';
    const state = options.state();
    const turn = state.turn;
    const seat = options.seat();
    window.clearTimeout(waiting);
    const run = (): void => {
      if (options.seat() !== seat || options.state().turn !== turn) return;
      const more = moreLine(rest);
      show.play(
        cards.map((group) => eventOf(group, alone)),
        { ...(timing === 'turn' ? { heading: 'Since your last turn' } : {}), ...(more === undefined ? {} : { more }) },
      );
    };
    const focus = cards.map((group) => payoutSubject(state, group, timing)).find((cell) => cell !== undefined);
    if (timing === 'turn') {
      // Controls already schedules one camera move after the marches. A second
      // timer here would move away from the unit the player started using.
      waiting = window.setTimeout(run, delay);
      return focus;
    }
    if (focus) {
      waiting = window.setTimeout(() => {
        options.panTo(focus.col, focus.row);
        waiting = window.setTimeout(run, PAN_WAIT);
      }, 0);
    } else {
      run();
    }
    return undefined;
  }

  return {
    reset: () => {
      window.clearTimeout(waiting);
      window.clearTimeout(ticking);
      show.clear();
      shown.clear();
      figures.clear();
      take();
      takeTicks();
    },
    afterOrder: () => {
      play(take(), 'order', 0);
      playTicks(0);
    },
    afterHandOver: (delay) => {
      const focus = play(take(), 'turn', delay);
      playTicks(delay);
      return focus;
    },
    dispose: () => {
      window.clearTimeout(waiting);
      window.clearTimeout(ticking);
      show.dispose();
    },
  };
}

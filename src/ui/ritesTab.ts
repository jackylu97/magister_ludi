/**
 * The Faith sheet's Rites tab: the rites the empire knows on a rail at the
 * foot, the towns as tokens above it, and the altar of the great rite among
 * them.
 *
 * The spec is the approved mock-up of 2026-11-25
 * (`~/code/webciv-review/screen-flair/rites-standings-final.html`, option R1)
 * with the user's comments of 2026-11-26 in `docs/flags.md` ("Rites tab and
 * Standings: the user's comments on the final mock-ups"):
 *
 *   - the rail shows only the rites the empire knows;
 *   - with four towns or more the towns stand in a ring in founding order and
 *     never move, with the altar in the middle; with three or fewer they stand
 *     in a line with the altar above them;
 *   - the tab has no special state when it is opened from a town.
 *
 * What a player does
 * ------------------
 *   - Hold a rite: drag its tablet, press it, or press its key (1 to 9). Each
 *     free town then shows one figure, what that rite would give there
 *     (`explainRitePreview`, ranked by `riteVoicesByGain`), and the three best
 *     wear a gilt ring. A town that keeps a rite shows its seal, a ring that
 *     burns down, and the turns left.
 *   - Drop the rite on a town, or press the town: one `performRite` command at
 *     once, with no confirm step. The seal stamps, the faith in the head
 *     counts down, and the price shows over the town.
 *   - "Light the best N" starts the held rite in the N best free towns: N
 *     ordinary commands in rank order, stopped at the first refusal.
 *   - Drop the rite on the altar, or press it: the great rite (`greatRite`),
 *     which starts the rite in every town. A closed altar says why in the
 *     rule's own words.
 *
 * The price is on the altar's ribbon, the plate in the middle of the field
 * (the user, 2026-11-27, `docs/flags.md` part D: the head was "not a good
 * place to put the cost of a rite"). While a rite is in hand, held or under
 * the pointer on the rail, the plate's left wing shows the price of one rite,
 * large in the faith ink, and what the bank lacks for it. While a held rite is
 * over the open altar, the wings show the great rite instead: its price the
 * same way, how many kept rites it replaces, and the total gain
 * (`plateHand`). The head keeps the faith held and what comes in a turn.
 *
 * How it is split
 * ---------------
 * Three layers, so the parts that can be quietly wrong are tested without a
 * document (the suite has none, `vite.config.ts`):
 *
 *   1. the conversation, `RitesView`: the rite held, the count on the "Light
 *      the best" stepper, and the news of the last thing done. Plain data,
 *      changed only by the pure functions below it;
 *   2. the model, `ritesTabModel`: everything the tab shows, read from the
 *      game state and the conversation. Pure;
 *   3. the drawing, `drawRitesTab`: elements built from the model. It decides
 *      nothing; a press calls one of the handlers the sheet hands in. The drag
 *      is `createRiteDrag`, which the sheet makes once, because the tab is
 *      drawn again while a drag is in progress.
 *
 * The geometry of the ring and the line is `ringPlan` and `linePlan`, pure
 * functions of the field's size, so a test can check that the towns do not
 * overlap from 4 to 24 towns at 1280 by 720.
 *
 * Every figure and refusal is the simulation's: the price is `riteCostFor`,
 * the gate `riteGate`, the preview `explainRitePreview`, the ranking voice
 * `riteVoicesByGain`, the turns `riteTurnsFor` and `cityRiteTurnsLeft`, and
 * the great rite `foldGreatRiteCost`, `greatRiteGate`, `greatRiteUnavailable`
 * and `ritesDisplacedBy`. The page sends every command; the tab never changes
 * the state itself.
 */

import {
  type CardImpactLine,
  type CardImpactSheet,
  explainRitePreview,
  foldCardImpact,
  foldCardOccasions,
  riteVoicesByGain,
} from '../sim/cardImpact';
import { religionLinesOfCity } from '../sim/ledgerFold';
import { readEmpire } from '../sim/readings';
import {
  availableRites,
  cityRite,
  cityRiteTurnsLeft,
  cityRiteCoversRealm,
  cityRites,
  explainGreatRiteCost,
  foldGreatRiteCost,
  greatRiteGate,
  greatRiteUnavailable,
  keptRiteSchedule,
  riteCostFor,
  riteGate,
  ritePlacesFor,
  riteTurnsFor,
  ritesDisplacedBy,
} from '../sim/religion';
import { LIVE_RITE_IDS, type RiteId, riteDef } from '../sim/religionData';
import { CITY_YIELD_KEYS, type CityYieldKey } from '../sim/resourceData';
import { type City, type GameState, hasEndedTurn, playerById } from '../sim/state';
import { isHolyCityOf } from '../sim/statecraft';
import { orderFaceMarkUri } from '../art/orderFaceMarks';
import { cityDisplayName } from './cityDisplay';
import { element } from './dom';
import type { bindObjectHover } from './objectHover';
import { YIELD_NAME, netFigure, signedFigure } from './figures';
import { setDescriptorText } from './keywords';
import { type PriceLook, priceLook } from './priceCell';
import { RITE_ALTAR, riteEmblem, riteRailOrder } from './riteEmblems';
import { riteSays } from './riteWords';
import { yieldMarkNode } from './yieldMark';
import './plateRibbon.css';
import './ritesTab.css';

// --- the words ------------------------------------------------------------------

/**
 * One part of a sentence on the tab. A figure is its own part, so the drawing
 * sets it in tabular mono in its yield's ink, and a rite's clauses are their
 * own part, so the drawing writes them through `setDescriptorText` and a
 * keyword mark becomes a link rather than brackets.
 */
export type SayPart =
  | { kind: 'text'; text: string }
  | { kind: 'num'; text: string; voice: CityYieldKey | null }
  | { kind: 'clauses'; text: string };

/** The one sentence the tab has in view for an object. */
export interface SayLine {
  /** The name it leads with, in the card face, or `null`. It carries its own stop. */
  lead: string | null;
  parts: SayPart[];
  /** True for something the player lacks or a refusal, said in the wanting voice. */
  wanting: boolean;
}

function words(text: string): SayPart {
  return { kind: 'text', text };
}

function figure(text: string, voice: CityYieldKey | null = null): SayPart {
  return { kind: 'num', text, voice };
}

function clauses(text: string): SayPart {
  return { kind: 'clauses', text };
}

function line(lead: string | null, parts: SayPart[], wanting = false): SayLine {
  return { lead, parts, wanting };
}

/** "turn" or "turns". */
function turnsWord(count: number): string {
  return count === 1 ? 'turn' : 'turns';
}

/** "town" or "towns". */
function townsWord(count: number): string {
  return count === 1 ? 'town' : 'towns';
}

/** The sentences the tab says that are not about one town or one rite. */
export const RITES_WORDS = {
  rest: 'Drag a rite onto a town, or press a rite and then a town.',
  noTowns: 'You have no towns yet.',
  noRites: 'You know no rite yet.',
  greatRite: 'The great rite',
  /** The caption beside the price of one rite on the altar's plate. */
  oneTown: 'for one town',
  aTurn: 'a turn',
  bestLabel: (count: number): string => `Light the best ${count}`,
  paused: (turn: number): string => `You have ended turn ${turn}. Rites can start again next turn.`,
} as const;

// --- the conversation ---------------------------------------------------------

/** How many towns "Light the best" starts with, as the mock-up does. */
export const DEFAULT_BEST_COUNT = 3;

/** What the last thing done on the tab did, said once and shown once. */
export interface RitesNews {
  /** The turn it happened on. News from an earlier turn is over. */
  turn: number;
  say: SayLine;
  /** The towns whose seal was just stamped. */
  stamped: readonly number[];
  /** The faith it took from the bank, or `null` for a refusal. */
  spent: number | null;
  /** The bank before it, so the head counts down from there. */
  bankFrom: number | null;
  /** What refused, so it shakes: a town's id, the altar or the "Light the best" control. */
  refused: number | 'altar' | 'best' | null;
  /** True for the great rite: its price shows over the altar rather than over each town. */
  realm: boolean;
  /** True for the one paint after it: the stamp, the count and the price move once. */
  fresh: boolean;
}

/**
 * The Rites tab's conversation: the rite held, the stepper's count, and the
 * news of the last thing done.
 *
 * It is a fact about the person at the keyboard rather than about the game, so
 * the sheet keeps it and nothing saves it, the same bargain as the city
 * screen's add-list tab (`cityPanel.ts`). A fresh one is made each time the
 * sheet opens.
 */
export interface RitesView {
  /** The rite held over the towns, or `null`. */
  held: RiteId | null;
  /** The count on the "Light the best" stepper. The model keeps it inside what the bank pays for. */
  bestCount: number;
  news: RitesNews | null;
}

/** The conversation as the sheet opens: nothing held, nothing done. */
export function freshRitesView(): RitesView {
  return { held: null, bestCount: DEFAULT_BEST_COUNT, news: null };
}

/**
 * A press on a rite's tablet, or its key: the rite is held, or let go when it
 * is the one held. The stepper starts again at three and the last news goes.
 */
export function holdRite(view: RitesView, rite: RiteId): RitesView {
  return { held: view.held === rite ? null : rite, bestCount: DEFAULT_BEST_COUNT, news: null };
}

/** The held rite goes back to the rail. */
export function letGoRite(view: RitesView): RitesView {
  return { ...view, held: null, news: null };
}

/**
 * Escape on the Rites tab. It lets go of a held rite first, and only then lets
 * the sheet close. Returns the new conversation, or `null` when there is
 * nothing to let go and the key belongs to the sheet.
 */
export function escapeRites(view: RitesView): RitesView | null {
  if (view.held !== null) return letGoRite(view);
  return null;
}

/**
 * One step of the stepper, from the count it shows: the conversation may ask
 * for more than the bank pays for, and the control shows `max` then.
 */
export function stepBestCount(view: RitesView, delta: number, max: number): RitesView {
  const top = Math.max(1, max);
  const next = Math.max(1, Math.min(top, Math.min(view.bestCount, top) + delta));
  return { ...view, bestCount: next, news: null };
}

/** Records what was just done. */
export function noteNews(view: RitesView, news: Omit<RitesNews, 'fresh'>): RitesView {
  return { ...view, news: { ...news, fresh: true } };
}

/** After the paint that showed it, the news stays in words but moves no more. */
export function settleNews(view: RitesView): RitesView {
  if (view.news === null || !view.news.fresh) return view;
  return { ...view, news: { ...view.news, fresh: false } };
}

/** The news of rites just started in these towns. */
export function startedNews(
  state: GameState,
  seat: number,
  rite: RiteId,
  cityIds: readonly number[],
  bankFrom: number,
  bankTo: number,
): Omit<RitesNews, 'fresh'> {
  const name = riteDef(rite).name;
  const spent = Math.max(0, bankFrom - bankTo);
  let say: SayLine;
  if (cityIds.length === 1) {
    const city = state.cities.find((one) => one.id === cityIds[0]);
    // What the town was stamped with, read off the board: the same figure its token shows.
    const turns = city === undefined ? (riteTurnsFor(state, seat, rite) ?? 0) : cityRiteTurnsLeft(state, city, rite);
    say = line(city === undefined ? null : cityDisplayName(state, city), [
      words(` keeps ${name} for `),
      figure(String(turns)),
      words(` ${turnsWord(turns)}.`),
    ]);
  } else {
    say = line(null, [words(`${name} is kept in `), figure(String(cityIds.length)), words(` more ${townsWord(cityIds.length)}.`)]);
  }
  return { turn: state.turn, say, stamped: [...cityIds], spent, bankFrom, refused: null, realm: false };
}

/**
 * "Light the best N": one start for each town, in the order given (the
 * model's rank order), stopped at the first town whose start is not taken.
 * Returns the towns started. `start` sends one ordinary command and says
 * whether the town now keeps the rite.
 */
export function lightBest(cityIds: readonly number[], start: (cityId: number) => boolean): number[] {
  const started: number[] = [];
  for (const cityId of cityIds) {
    if (!start(cityId)) break;
    started.push(cityId);
  }
  return started;
}

/** The news of the great rite, which every town now keeps. */
export function greatRiteNews(
  state: GameState,
  seat: number,
  rite: RiteId,
  cityIds: readonly number[],
  bankFrom: number,
  bankTo: number,
): Omit<RitesNews, 'fresh'> {
  // Every town takes the capital's duration (`sayRiteOverRealm`): read it off the first town stamped.
  const first = state.cities.find((one) => one.id === cityIds[0]);
  const turns = first === undefined ? (riteTurnsFor(state, seat, rite) ?? 0) : cityRiteTurnsLeft(state, first, rite);
  return {
    turn: state.turn,
    say: line(null, [words(`Every town keeps ${riteDef(rite).name} for `), figure(String(turns)), words(` ${turnsWord(turns)}.`)]),
    stamped: [...cityIds],
    spent: Math.max(0, bankFrom - bankTo),
    bankFrom,
    refused: null,
    realm: true,
  };
}

/** A refusal, in the rule's own words. */
export function refusedNews(state: GameState, refusal: string, refused: RitesNews['refused']): Omit<RitesNews, 'fresh'> {
  const text = /[.!?]$/.test(refusal) ? refusal : `${refusal}.`;
  return { turn: state.turn, say: line(null, [words(text)], true), stamped: [], spent: null, bankFrom: null, refused, realm: false };
}

// --- the readings the tab pays for --------------------------------------------

/**
 * The two readings that cost a ghost of the whole empire each.
 *
 * `explainRitePreview` reads the whole realm with one town wearing the rite and
 * diffs it, which is what lets it count pay that lands outside the town. That
 * costs about 25ms on a nine-town empire at turn 130 (measured on the audit's
 * seed 4242 game), so the sheet keeps the answers for as long as the board is
 * unchanged (`createRiteReadingCache`) and asks only what it shows: the held
 * rite in every town while it is held.
 */
export interface RitesReadings {
  /** `explainRitePreview` for one town and one rite. */
  preview(cityId: number, rite: RiteId): readonly CardImpactLine[];
  /** The voice a rite's tablet wears its mark in, or `null` for a rite that adds no yield. */
  voice(rite: RiteId): CityYieldKey | null;
}

/** The largest voice in a set of figures that is above zero, ties in the six voices' order. */
function largestVoice(figures: Readonly<Record<CityYieldKey, number>>): CityYieldKey | null {
  let best: CityYieldKey | null = null;
  for (const key of CITY_YIELD_KEYS) {
    if (figures[key] <= 0) continue;
    if (best === null || figures[key] > figures[best]) best = key;
  }
  return best;
}

/**
 * What a kept rite pays in one town now: the rite's line in the town's Religion
 * slice of the Ledger (`religionLinesOfCity`).
 *
 * The Bonuses tab's rite card lists the same lines town by town, so a town shows
 * one figure on both tabs (batch UX10). The Ledger's figure is the rite's flat
 * lines plus its share of what the town's percentages add, in whole numbers, so
 * a rite that pays by percentage shows what it adds rather than nothing.
 */
export function ritePaysNow(state: GameState, city: City, rite: RiteId): Record<CityYieldKey, number> {
  const pays = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
  const found = religionLinesOfCity(state, city).find((one) => one.card === rite);
  if (found !== undefined) for (const key of CITY_YIELD_KEYS) pays[key] = found.paid[key];
  return pays;
}

/** How many towns a tablet's voice probes with a preview before it gives up. */
const VOICE_PROBES = 2;

/**
 * The voice a rite's tablet is marked with.
 *
 *   1. If a town of this seat keeps the rite, the voice it pays most in there
 *      (`ritePaysNow`). This is cheap: the town's reading is already taken.
 *   2. Otherwise the rite is previewed in up to two towns, free towns first,
 *      and the voice it adds most to a turn (`riteVoicesByGain`) is the mark.
 *      A rite that adds nothing a turn but gives something once is marked by
 *      what it gives.
 *   3. `null` when neither finds a yield: Blessing of Arms, for one.
 */
export function riteChipVoice(
  state: GameState,
  seat: number,
  rite: RiteId,
  preview: (cityId: number, rite: RiteId) => readonly CardImpactLine[],
): CityYieldKey | null {
  const towns = state.cities.filter((city) => city.ownerId === seat);
  const kept = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
  for (const city of towns) {
    if (!cityRites(state, city).includes(rite)) continue;
    const pays = ritePaysNow(state, city, rite);
    for (const key of CITY_YIELD_KEYS) kept[key] += pays[key];
  }
  const fromKept = largestVoice(kept);
  if (fromKept !== null) return fromKept;
  const order = [
    ...towns.filter((city) => cityRite(state, city) === null),
    ...towns.filter((city) => cityRite(state, city) !== null),
  ];
  for (const city of order.slice(0, VOICE_PROBES)) {
    const lines = preview(city.id, rite);
    const gain = riteVoicesByGain([lines])[0];
    if (gain !== undefined) return gain;
    const once = largestVoice(foldCardOccasions(lines));
    if (once !== null) return once;
  }
  return null;
}

/**
 * The readings for one board, kept while it is unchanged: the same state
 * object, the same revision and the same seat. A start moves the revision, so
 * the previews are read again after every start: the next town's figure may
 * depend on the one before (a card that pays the capital for every town keeping
 * a rite, a happiness tier crossed).
 *
 * A tablet's voice is kept for the whole game once found (a rite's kind of
 * yield does not change). A `null` is kept for the rest of the turn, so a rite
 * that found nothing in the towns it probed (Blessing of Arms finds nothing
 * anywhere) costs its two previews once a turn rather than after every start.
 */
export function createRiteReadingCache(): {
  readings(state: GameState, seat: number, sheet?: CardImpactSheet): RitesReadings;
} {
  let board: { state: GameState; revision: number; seat: number } | null = null;
  const previews = new Map<string, readonly CardImpactLine[]>();
  /** Per game: each `seat:rite` voice found, and the turn a probe last found none. */
  const voices = new WeakMap<GameState, Map<string, CityYieldKey>>();
  const noVoice = new WeakMap<GameState, Map<string, number>>();
  return {
    readings(state, seat, sheet) {
      if (board === null || board.state !== state || board.revision !== state.revision || board.seat !== seat) {
        board = { state, revision: state.revision, seat };
        previews.clear();
      }
      const preview = (cityId: number, rite: RiteId): readonly CardImpactLine[] => {
        const key = `${cityId}:${rite}`;
        let held = previews.get(key);
        if (held === undefined) {
          held = explainRitePreview(state, seat, cityId, rite, sheet);
          previews.set(key, held);
        }
        return held;
      };
      let found = voices.get(state);
      if (found === undefined) {
        found = new Map();
        voices.set(state, found);
      }
      let none = noVoice.get(state);
      if (none === undefined) {
        none = new Map();
        noVoice.set(state, none);
      }
      const known = found;
      const missing = none;
      return {
        preview,
        voice(rite) {
          const key = `${seat}:${rite}`;
          const held = known.get(key);
          if (held !== undefined) return held;
          if (missing.get(key) === state.turn) return null;
          const voice = riteChipVoice(state, seat, rite, preview);
          if (voice === null) missing.set(key, state.turn);
          else known.set(key, voice);
          return voice;
        },
      };
    },
  };
}

// --- the model ----------------------------------------------------------------

/** One voice and how much of it. */
export interface VoiceFigure {
  voice: CityYieldKey;
  amount: number;
}

/** One rite's tablet on the rail. Only rites the empire knows have one. */
export interface RiteTablet {
  rite: RiteId;
  name: string;
  /** The key that holds it, 1 to 9, or `null` past the ninth. */
  key: number | null;
  held: boolean;
  /** How many of this seat's towns keep it now. */
  keptIn: number;
  /** The voice its foot mark is drawn in, or `null` for a rite that adds no yield. */
  voice: CityYieldKey | null;
  /** The rite's name and clauses, the sentence for hover and focus. */
  say: SayLine;
}

/** One rite a town keeps. */
export interface KeptSeal {
  rite: RiteId;
  name: string;
  turnsLeft: number;
  /** The turns the burning ring is drawn against, never less than what is left. */
  turnsTotal: number;
}

/** One town on the ring or the line. */
export interface TownToken {
  cityId: number;
  name: string;
  /** The holy city of a religion this seat holds. */
  holy: boolean;
  /** The rites it keeps, oldest first. */
  kept: KeptSeal[];
  /** True while it has a place for a rite: none kept, or one under The Double Feast. */
  free: boolean;
  /** An explicit manual drop only. Never part of the automatic best-town list. */
  replace?: readonly RiteId[];
  /** While holding a rite, the change from applying it. */
  figure: VoiceFigure | null;
  /** The prospective rite adds no yield here, so the seal stands for it. */
  noYield: boolean;
  /** One of the three best free towns for the held rite. */
  best: boolean;
  /** Its place in the ranking for the held rite, from 1, or `null`. */
  rank: number | null;
  /** While a rite is held: the gate's look for it here. */
  look: PriceLook | null;
  /** The sentence for hover and focus. */
  say: SayLine;
  /** Its accessible name. */
  label: string;
}

/** "Light the best N". */
export interface BestPlan {
  rite: RiteId;
  /** The towns it would start the rite in, in rank order: the first `count` eligible free towns. */
  cityIds: number[];
  count: number;
  /** The most the stepper can reach: what the bank pays for, at least one. */
  max: number;
  /** The price of the `count` towns. */
  total: number;
  /** False when the bank cannot pay for one, or the turn has ended. */
  enabled: boolean;
  say: SayLine;
}

/** The great rite's altar. */
export interface AltarModel {
  price: number;
  /** Why the great rite is closed whatever the rite (`greatRiteUnavailable`), or `null`. */
  closed: string | null;
  /** While a rite is held and the altar is open: what the drop would do. */
  held: {
    rite: RiteId;
    name: string;
    /** How many kept rites it would take off (`ritesDisplacedBy`). */
    replaces: number;
    /** The total gain of its main voice over every town, or `null` for a rite that adds no yield. */
    gain: VoiceFigure | null;
    towns: number;
    look: PriceLook;
  } | null;
  say: SayLine;
  label: string;
}

/** How the towns stand: a ring from four towns, a line under it (the user, 2026-11-26). */
export type RitesLayout = 'ring' | 'line';

/** The fewest towns that stand in a ring. */
export const RING_FROM = 4;

/** Everything the Rites tab shows. Pure, and the whole of what a test can pin. */
export interface RitesTabModel {
  seat: number;
  turn: number;
  bank: number;
  perTurn: number;
  /** The price of a rite now (`riteCostFor`): flat for the age. */
  cost: number;
  /**
   * The faith the bank lacks for one rite at `cost`, or `null` when it holds
   * enough. The comparison is the one in `riteGate`'s bank clause. The altar's
   * plate prints it under the price while a rite is in hand.
   */
  costShortfall: number | null;
  /** How many rites a town of this seat may keep at once (`ritePlacesFor`). */
  places: number;
  /** "You have ended turn 131 …" while the seat's turn is over. */
  paused: string | null;
  held: { rite: RiteId; name: string } | null;
  rail: RiteTablet[];
  layout: RitesLayout;
  towns: TownToken[];
  best: BestPlan | null;
  altar: AltarModel;
  /** The sentence in view when the pointer is on nothing. */
  say: SayLine;
  /** The news, for the one paint after an action that moves. */
  news: RitesNews | null;
  /** The tab's own count: "6 kept · 8 free". */
  count: string;
}

/**
 * The Rites tab's own count, printed on the tab itself: "6 kept · 8 free". Cheap,
 * so the sheet prints it on every tab without reading the rest of the model.
 * A town is free while it has a place for a rite, so under The Double Feast a
 * town keeping one rite counts as free (Devotion batch DV8).
 */
export function ritesCount(state: GameState, seat: number): string {
  const places = ritePlacesFor(state, seat);
  let kept = 0;
  let free = 0;
  for (const city of state.cities) {
    if (city.ownerId !== seat) continue;
    if (cityRites(state, city).length < places) free += 1;
    else kept += 1;
  }
  return `${kept} kept · ${free} free`;
}

/** The figure of one voice in a preview, a turn, or once if it gives nothing a turn. */
function previewFigure(lines: readonly CardImpactLine[], voice: CityYieldKey | null): VoiceFigure | null {
  if (voice !== null) return { voice, amount: foldCardImpact(lines)[voice] };
  const once = largestVoice(foldCardOccasions(lines));
  return once === null ? null : { voice: once, amount: foldCardOccasions(lines)[once] };
}

/** "Omen Reading for 3 more turns", for a town's sentence. */
function keptWords(seal: KeptSeal): string {
  return `${seal.name} for ${seal.turnsLeft} more ${turnsWord(seal.turnsLeft)}`;
}

/** A kept town's sentence: what its rite pays here and for how long. */
function keptSay(state: GameState, city: City, name: string, seals: readonly KeptSeal[], free: boolean): SayLine {
  if (seals.length === 1 && !free) {
    const seal = seals[0]!;
    const pays = ritePaysNow(state, city, seal.rite);
    const voice = largestVoice(pays);
    if (voice !== null) {
      return line(name, [
        words(` keeps ${seal.name}: `),
        figure(signedFigure(pays[voice]), voice),
        words(` ${YIELD_NAME[voice]} a turn for `),
        figure(String(seal.turnsLeft)),
        words(` more ${turnsWord(seal.turnsLeft)}.`),
      ]);
    }
    return line(name, [words(` keeps ${seal.name} for `), figure(String(seal.turnsLeft)), words(` more ${turnsWord(seal.turnsLeft)}.`)]);
  }
  const list = seals.map(keptWords).join(' and ');
  return line(name, [words(` keeps ${list}${free ? ', and has room for one more.' : '.'}`)]);
}

/**
 * Everything the Rites tab shows, for one seat and one conversation.
 *
 * The towns are in founding order (`state.cities` order, which is the order
 * every phase walks), and they keep that order: the ring never moves. While a
 * rite is held the free towns are ranked by its main voice
 * (`riteVoicesByGain`, the ruled ranking), ties in founding order; a rite that
 * adds the same in every free town ranks nothing, so no town wears the gilt
 * ring.
 */
export function ritesTabModel(
  state: GameState,
  seat: number,
  view: RitesView,
  readings: RitesReadings,
  allowReplacement = false,
): RitesTabModel {
  const player = playerById(state, seat);
  const bank = player?.faithPool ?? 0;
  const perTurn = readEmpire(state, seat).totals.faith;
  const cost = riteCostFor(state, seat);
  const paused = hasEndedTurn(state, seat) ? RITES_WORDS.paused(state.turn) : null;
  const known = new Set<RiteId>(availableRites(state, seat));
  const towns = state.cities.filter((city) => city.ownerId === seat);
  const places = ritePlacesFor(state, seat);
  const keeping = new Map<number, RiteId[]>();
  for (const city of towns) keeping.set(city.id, cityRites(state, city));
  const isFree = (city: City): boolean => (keeping.get(city.id)?.length ?? 0) < places;
  const held = view.held !== null && known.has(view.held) && LIVE_RITE_IDS.includes(view.held) ? view.held : null;

  // The rail: the rites this empire knows, and no other (the user, 2026-11-26:
  // "lets just hide every unavailable rite").
  const shown = LIVE_RITE_IDS.filter((rite) => known.has(rite)).sort((a, b) => riteRailOrder(a) - riteRailOrder(b));
  const rail: RiteTablet[] = shown.map((rite, index) => {
    let keptIn = 0;
    for (const list of keeping.values()) if (list.includes(rite)) keptIn += 1;
    const name = riteDef(rite).name;
    return {
      rite,
      name,
      key: index < 9 ? index + 1 : null,
      held: rite === held,
      keptIn,
      voice: readings.voice(rite),
      say: line(`${name}.`, [clauses(` ${riteSays(state, seat, rite)}`)]),
    };
  });

  // While a rite is held: what it would give each town, and the ranking.
  const previews = new Map<number, readonly CardImpactLine[]>();
  const freeTowns = towns.filter(isFree);
  let main: CityYieldKey | null = null;
  let ranked: City[] = freeTowns;
  let ranks = false;
  if (held !== null) {
    for (const city of freeTowns) previews.set(city.id, readings.preview(city.id, held));
    main = riteVoicesByGain([...previews.values()])[0] ?? null;
    if (main !== null) {
      const voice = main;
      const gain = (city: City): number => foldCardImpact(previews.get(city.id)!)[voice];
      // `Array.prototype.sort` is stable, so equal gains keep founding order.
      ranked = [...freeTowns].sort((a, b) => gain(b) - gain(a));
      const gains = freeTowns.map(gain);
      ranks = freeTowns.length > 0 && Math.max(...gains) - Math.min(...gains) > 1e-9;
    }
  }
  const rankOf = new Map<number, number>(ranks ? ranked.map((city, index) => [city.id, index + 1]) : []);
  const bestIds = new Set<number>(ranks && ranked.length > 1 ? ranked.slice(0, 3).map((city) => city.id) : []);
  const looks = new Map<number, PriceLook>();
  if (held !== null) {
    for (const city of freeTowns) {
      const gate = riteGate(state, seat, city.id, held);
      looks.set(city.id, priceLook({ bank: 'faith', price: riteCostFor(state, seat, city), refusal: gate.refusal, shortfall: gate.shortfall }));
    }
  }

  // The towns, in founding order.
  const heldName = held === null ? '' : riteDef(held).name;
  const tokens: TownToken[] = towns.map((city) => {
    const name = cityDisplayName(state, city);
    const holy = isHolyCityOf(state, city, seat);
    const kept: KeptSeal[] = (keeping.get(city.id) ?? []).map((rite) => {
      const left = cityRiteTurnsLeft(state, city, rite);
      const schedule = keptRiteSchedule(state, city, rite);
      return { rite, name: riteDef(rite).name, turnsLeft: left, turnsTotal: Math.max(left, schedule?.duration ?? left, 1) };
    });
    const free = isFree(city);
    const replace = allowReplacement && held !== null && !free && !kept.some((seal) => seal.rite === held)
      ? ritesDisplacedBy(state, city, held) : undefined;
    const gate = replace && held ? riteGate(state, seat, city.id, held, replace) : null;
    const look = gate === null ? looks.get(city.id) ?? null
      : priceLook({ bank: 'faith', price: riteCostFor(state, seat, city), ...gate });
    const lines = replace && held && look?.look === 'buy' ? readings.preview(city.id, held) : previews.get(city.id);
    let action = '';
    let found: VoiceFigure | null = null;
    let say: SayLine;
    if (held !== null && lines !== undefined) {
      found = previewFigure(lines, main ?? (replace ? riteVoicesByGain([lines])[0] ?? null : null));
    }
    if (held !== null && (free || replace) && look?.look === 'none') {
      say = line(`${name}.`, [words(` ${look.refusal}.`)], true);
    } else if (allowReplacement && held !== null && paused === null && look?.look === 'short') {
      say = line(`${name}.`, [words(` Need ${netFigure(look.need)} more faith.`)], true);
    } else if (held !== null && lines !== undefined) {
      const turns = riteTurnsFor(state, seat, held, city) ?? 0;
      if (allowReplacement && paused === null && look?.look === 'buy') {
        const destination = cityRiteCoversRealm(state, seat, city) ? 'all towns' : name;
        const previous = replace?.map(id => riteDef(id).name).join(' and ');
        action = previous ? `Replace ${previous} with ${heldName} in ${destination}` : `Apply ${heldName} to ${destination}`;
        const lead = `${action} · ${netFigure(look.price)} faith`;
        const detail = previous ? ' · No refund' : turns ? ` · ${turns} ${turnsWord(turns)}` : '';
        say = line(lead, [words(detail)]);
      } else if (found !== null && found.amount !== 0) {
        say = line(`${name}.`, [
          words(` ${heldName} gives `),
          figure(signedFigure(found.amount), found.voice),
          words(` ${YIELD_NAME[found.voice]} here for `),
          figure(String(turns)),
          words(` ${turnsWord(turns)}.`),
        ]);
      } else {
        say = line(`${name}.`, [clauses(` ${riteSays(state, seat, held, city)}`)]);
      }
    } else if (kept.length > 0) {
      say = keptSay(state, city, name, kept, free);
    } else {
      say = line(name, [words(' keeps no rite.')]);
    }
    const parts = [name];
    if (action) parts.push(action);
    if (holy) parts.push('the holy city');
    if (kept.length > 0) parts.push(kept.map((seal) => `keeps ${seal.name}, ${seal.turnsLeft} ${turnsWord(seal.turnsLeft)} left`).join(', '));
    else parts.push('keeps no rite');
    if (found !== null && found.amount !== 0) parts.push(`${heldName} would give ${signedFigure(found.amount)} ${YIELD_NAME[found.voice]}`);
    return {
      cityId: city.id,
      name,
      holy,
      kept,
      free,
      replace,
      figure: found !== null && found.amount !== 0 ? found : null,
      noYield: held !== null && (free || !!replace) && (found === null || found.amount === 0),
      best: bestIds.has(city.id),
      rank: rankOf.get(city.id) ?? null,
      look,
      say,
      label: parts.join(', '),
    };
  });

  // "Light the best N": the free towns the gate would take but for the bank,
  // in rank order, as many as the bank pays for.
  let best: BestPlan | null = null;
  if (held !== null) {
    const eligible = ranked.filter((city) => {
      const look = looks.get(city.id);
      return look !== undefined && look.look !== 'none';
    });
    let can = 0;
    let spend = 0;
    for (const city of eligible) {
      const price = riteCostFor(state, seat, city);
      if (spend + price > bank) break;
      spend += price;
      can += 1;
    }
    if (eligible.length > 0) {
      const max = Math.max(1, can);
      const count = Math.max(1, Math.min(view.bestCount, max));
      const chosen = eligible.slice(0, count);
      const total = chosen.reduce((sum, city) => sum + riteCostFor(state, seat, city), 0);
      best = {
        rite: held,
        cityIds: chosen.map((city) => city.id),
        count,
        max,
        total,
        enabled: can >= 1 && paused === null,
        say: line(null, [
          words(`Starts ${heldName} in the ${count === 1 ? 'best free town' : `${count} best free towns`} for `),
          figure(netFigure(total), 'faith'),
          words(' faith.'),
        ]),
      };
    }
  }

  // The altar of the great rite.
  const price = foldGreatRiteCost(explainGreatRiteCost(state, seat));
  const closed = greatRiteUnavailable(state, seat);
  let altarHeld: AltarModel['held'] = null;
  let altarSay: SayLine;
  if (closed !== null) {
    altarSay = line(`${RITES_WORDS.greatRite}.`, [words(` ${closed}.`)], true);
  } else if (held === null) {
    altarSay = line(`${RITES_WORDS.greatRite}.`, [
      words(' Drop a rite here to start it in every town for '),
      figure(netFigure(price), 'faith'),
      words(' faith.'),
    ]);
  } else {
    // Every town's preview, the free ones already read for the figures.
    const all = towns.map((city) => readings.preview(city.id, held));
    const voice = main ?? riteVoicesByGain(all)[0] ?? null;
    let sum = 0;
    if (voice !== null) for (const lines of all) sum += foldCardImpact(lines)[voice];
    const replaces = towns.reduce((count, city) => count + ritesDisplacedBy(state, city, held).length, 0);
    const gate = greatRiteGate(state, seat, held);
    const look = priceLook({ bank: 'faith', price, refusal: gate.refusal, shortfall: gate.shortfall });
    altarHeld = {
      rite: held,
      name: heldName,
      replaces,
      gain: voice === null ? null : { voice, amount: sum },
      towns: towns.length,
      look,
    };
    altarSay =
      gate.refusal !== null
        ? line(null, [words(/[.!?]$/.test(gate.refusal) ? gate.refusal : `${gate.refusal}.`)], true)
        : line(`${RITES_WORDS.greatRite}.`, [
            words(` Drop ${heldName} here to start it in every town for `),
            figure(netFigure(price), 'faith'),
            words(' faith.'),
          ]);
  }
  const altar: AltarModel = {
    price,
    closed,
    held: altarHeld,
    say: altarSay,
    label: closed !== null ? `The great rite: ${closed}` : `The great rite: every town, ${price} faith`,
  };

  // The sentence in view when the pointer rests on nothing.
  const news = view.news !== null && view.news.turn === state.turn ? view.news : null;
  let say: SayLine;
  if (news !== null) say = news.say;
  else if (paused !== null) say = line(null, [words(paused)], true);
  else if (held !== null) say = rail.find((tablet) => tablet.rite === held)!.say;
  else if (towns.length === 0) say = line(null, [words(RITES_WORDS.noTowns)]);
  else if (rail.length === 0) say = line(null, [words(RITES_WORDS.noRites)]);
  else if (allowReplacement && closed === null) say = line(null, [words('Choose a rite, then a town or the bowl for all towns.')]);
  else say = line(null, [words(RITES_WORDS.rest)]);

  return {
    seat,
    turn: state.turn,
    bank,
    perTurn,
    cost,
    costShortfall: bank < cost ? Math.max(1, Math.ceil(cost - bank)) : null,
    places,
    paused,
    held: held === null ? null : { rite: held, name: heldName },
    rail,
    layout: towns.length >= RING_FROM ? 'ring' : 'line',
    towns: tokens,
    best,
    altar,
    say,
    news,
    count: ritesCount(state, seat),
  };
}

// --- the geometry ---------------------------------------------------------------

/** A point in the field, in pixels from its top left. */
export interface FieldPoint {
  x: number;
  y: number;
}

/** Where the altar stands: its centre and its size. */
export interface AltarBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The sizes of a town's token, in pixels. */
export interface TokenSize {
  /** The disc's width and height. */
  disc: number;
  /** The widest a name may be before it is cut. */
  name: number;
  /** The token's height: the disc and the name under it. */
  height: number;
}

/** The ring or the line, ready to lay out. */
export interface FieldPlan {
  points: FieldPoint[];
  /** The widest each town's name may be, in the order of `points`: the room between it and its neighbours. */
  names: number[];
  altar: AltarBox;
  token: TokenSize;
  /** The ring's ellipse, for its drawn line. `null` for the line. */
  orbit: { cx: number; cy: number; rx: number; ry: number } | null;
}

/** The full token: the mock-up's 62 px disc. */
const DISC_FULL = 62;
/** The token of a crowded ring. */
const DISC_SMALL = 48;
/** The height of a name under its disc, in units: its gap and one line. */
const NAME_HEIGHT = 22;
/** The widest a name may be, in units: the mock-up's token. */
const NAME_WIDEST = 112;
/** Below this width for a name, in units, the ring takes the smaller token. */
const NAME_NARROWEST = 76;
/** The room kept between two tokens, in units. */
const TOKEN_GAP = 6;
/** The altar's height in units: the painting's arch and its outline. */
const ALTAR_HEIGHT = 184;
/** The painting's half width in units, from the centre to the ribbon's side. */
const ALTAR_PICTURE_HALF = 86;

/**
 * Equal steps along an ellipse, from the top, clockwise. A step is a length of
 * the line, not an angle: equal angles crowd the towns at the narrow ends.
 */
function ellipseSteps(count: number, cx: number, cy: number, rx: number, ry: number): FieldPoint[] {
  const samples = 1440;
  const at: FieldPoint[] = [];
  const length: number[] = [0];
  for (let index = 0; index <= samples; index += 1) {
    const angle = -Math.PI / 2 + (index / samples) * Math.PI * 2;
    const point = { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) };
    if (index > 0) {
      const last = at[index - 1]!;
      length.push(length[index - 1]! + Math.hypot(point.x - last.x, point.y - last.y));
    }
    at.push(point);
  }
  const total = length[samples]!;
  const points: FieldPoint[] = [];
  let cursor = 0;
  for (let index = 0; index < count; index += 1) {
    const want = (total * index) / count;
    while (length[cursor]! < want) cursor += 1;
    points.push(at[cursor]!);
  }
  return points;
}

/**
 * **The ring** for `count` towns in a field `width` by `height` pixels, with
 * `unit` pixels to the mock-up's unit (1, or 1.25 from 1600 px wide).
 *
 * The mock-up's ellipse: centred, `76u` in from the sides and `60u` in from
 * the top and the foot, so a token's disc and name fit inside the field. The
 * towns stand at equal lengths along it. The tokens are as large as the ring
 * lets them be (`fitToken`): the full token, or a smaller one with names cut
 * to the room between towns, so up to 24 towns fit at 1280 by 720 without
 * touching. The altar's ribbon reaches to `196u` short of the ring's sides.
 */
export function ringPlan(count: number, width: number, height: number, unit: number): FieldPlan {
  const cx = width / 2;
  const cy = height / 2 - 4 * unit;
  const rx = Math.max(120 * unit, width / 2 - 76 * unit);
  const ry = Math.max(70 * unit, height / 2 - 60 * unit);
  const points = ellipseSteps(count, cx, cy, rx, ry);
  const altarHeight = Math.min(ALTAR_HEIGHT * unit, ry * 2 - 40 * unit);
  const { token, names } = fitTokens(points, unit);
  return {
    points,
    names,
    altar: { x: cx, y: cy, width: Math.max(ALTAR_PICTURE_HALF * 2 * unit, (rx - 196 * unit) * 2), height: altarHeight },
    token,
    orbit: { cx, cy, rx, ry },
  };
}

/**
 * The largest token the ring's towns can wear without touching, and the room
 * for each town's name. A token is its disc over its name, as wide as the name
 * may be. Two towns closer up and down than a token's height must be at least
 * a name's width apart across, so each town's name may be as wide as the
 * nearest such neighbour is far, less a gap. The full token is tried first and
 * the smaller one when some name would be cut too short; a name wider than its
 * room is cut with an ellipsis by the stylesheet.
 */
function fitTokens(points: readonly FieldPoint[], unit: number): { token: TokenSize; names: number[] } {
  let fitted = { token: { disc: DISC_FULL * unit, name: NAME_WIDEST * unit, height: (DISC_FULL + NAME_HEIGHT) * unit }, names: points.map(() => NAME_WIDEST * unit) };
  for (const disc of [DISC_FULL, DISC_SMALL]) {
    const tall = (disc + NAME_HEIGHT) * unit;
    const names = points.map(() => NAME_WIDEST * unit);
    for (let index = 0; index < points.length; index += 1) {
      // A town's two next neighbours each way are the only ones near enough to touch it.
      for (const step of [1, 2]) {
        if (points.length <= step) continue;
        const other = (index + step) % points.length;
        const a = points[index]!;
        const b = points[other]!;
        if (Math.abs(a.y - b.y) >= tall + TOKEN_GAP * unit) continue;
        const room = Math.max(disc * unit, Math.abs(a.x - b.x) - TOKEN_GAP * unit);
        names[index] = Math.min(names[index]!, room);
        names[other] = Math.min(names[other]!, room);
      }
    }
    fitted = { token: { disc: disc * unit, name: Math.max(...names, disc * unit), height: tall }, names };
    if (Math.min(...names) >= NAME_NARROWEST * unit) break;
  }
  return fitted;
}

/**
 * **The line** for three towns or fewer (the user, 2026-11-26: "maybe we have
 * the cities in a line with the great rite positioned over the cities"): the
 * altar in the upper part of the field, and the towns spread evenly under it.
 */
export function linePlan(count: number, width: number, height: number, unit: number): FieldPlan {
  const disc = DISC_FULL * unit;
  const token: TokenSize = { disc, name: 140 * unit, height: disc + NAME_HEIGHT * unit };
  const altarHeight = Math.min(ALTAR_HEIGHT * unit, height * 0.5);
  // The altar, a gap and the line of towns, as one group in the middle of the field.
  const gap = 56 * unit;
  const top = Math.max(8 * unit, (height - (altarHeight + gap + token.height)) / 2);
  const altarY = top + altarHeight / 2;
  const townY = top + altarHeight + gap + disc / 2;
  const step = Math.min(260 * unit, (width - 200 * unit) / Math.max(1, count));
  const points: FieldPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    points.push({ x: width / 2 + (index - (count - 1) / 2) * step, y: townY });
  }
  return {
    points,
    names: points.map(() => token.name),
    altar: { x: width / 2, y: altarY, width: Math.min(760 * unit, width - 220 * unit), height: altarHeight },
    token,
    orbit: null,
  };
}

// --- the drawing ----------------------------------------------------------------

/** What the drawing calls. The sheet owns every one of them; the drawing decides nothing. */
export interface RitesTabHandlers {
  hover?: typeof bindObjectHover;
  /** A press on a tablet: hold that rite, or let it go if it is held. */
  hold(rite: RiteId): void;
  /** A press on the empty field while a rite is held: let it go. */
  letGo(): void;
  /** A press on a town while a rite is held: start it there. */
  startIn(cityId: number): void;
  /** "Light the best N". */
  startBest(): void;
  /** One step of the stepper. */
  stepBest(delta: number): void;
  /** A press on the altar while a rite is held: the great rite. */
  greatRite(): void;
}

/** The drawn tab, and what the sheet asks of it while it stands. */
export interface RitesTabDrawing {
  /** Rites shown as displaced at paint time, checked again when sent. */
  replacements: ReadonlyMap<number, readonly RiteId[]>;
  element: HTMLElement;
  /** Lays the towns and the altar out for the field's size now. */
  place(): void;
  /** Shows the sentence of the object under a dragged rite, or the rest sentence for `null`. */
  sayFor(target: Element | null): void;
  /** Stops the observer and anything still moving. */
  dispose(): void;
}

/** The drawn mark of a rite's seal, as a masked element. */
function sealMark(rite: RiteId): HTMLElement {
  const mark = element('i', 'rt-mark');
  mark.setAttribute('aria-hidden', 'true');
  mark.style.setProperty('--rt-mark', `url("${riteEmblem(rite).seal()}")`);
  return mark;
}

/** A rite's wax seal, in its ink. */
export function riteWax(rite: RiteId, extra = ''): HTMLElement {
  const wax = element('span', extra === '' ? 'rt-wax' : `rt-wax ${extra}`);
  wax.style.setProperty('--c', riteEmblem(rite).ink);
  wax.append(sealMark(rite));
  return wax;
}

/** A figure in its yield's ink, with its mark. */
function figureElement(found: VoiceFigure, className = 'rt-fig'): HTMLElement {
  const span = element('span', className);
  span.dataset.voice = found.voice;
  span.append(element('b', '', signedFigure(found.amount)), yieldMarkNode(found.voice));
  return span;
}

/** A price in faith's ink, with its mark. */
function faithElement(amount: number, className = 'rt-fig'): HTMLElement {
  const span = element('span', className);
  span.dataset.voice = 'faith';
  span.append(element('b', '', netFigure(amount)), yieldMarkNode('faith'));
  return span;
}

/** Writes a sentence: the lead in the card face, the figures in mono and the clauses through the describer. */
export function writeSay(into: HTMLElement, say: SayLine, linked = true): void {
  into.replaceChildren();
  into.classList.toggle('wanting', say.wanting);
  if (say.lead !== null) into.append(element('b', 'rt-say-lead', say.lead));
  for (const part of say.parts) {
    if (part.kind === 'text') {
      into.append(document.createTextNode(part.text));
    } else if (part.kind === 'num') {
      const num = element('span', 'rt-n', part.text);
      if (part.voice !== null) num.dataset.voice = part.voice;
      into.append(num);
    } else {
      const span = element('span', 'rt-say-clauses');
      if (linked) setDescriptorText(span, part.text);
      else setDescriptorText(span, part.text, { linked: false });
      into.append(span);
    }
  }
}

/**
 * One tablet on the rail: the belief tablet's form, with the rite's picture.
 * Its accessible name carries the price, which the eye reads on the plate.
 */
function drawTablet(tablet: RiteTablet, cost: number, handlers: RitesTabHandlers): HTMLElement {
  const emblem = riteEmblem(tablet.rite);
  const button = element('button', tablet.held ? 'rt-tablet is-held' : 'rt-tablet');
  button.type = 'button';
  button.dataset.key = `rite:${tablet.rite}`;
  button.dataset.rite = tablet.rite;
  button.dataset.say = `rite:${tablet.rite}`;
  button.style.setProperty('--k', emblem.ink);
  button.setAttribute('aria-pressed', tablet.held ? 'true' : 'false');
  const kept = tablet.keptIn > 0 ? `, kept in ${tablet.keptIn} ${townsWord(tablet.keptIn)}` : '';
  button.setAttribute('aria-label', `${tablet.name}, ${cost} faith for one town${kept}`);
  if (tablet.key !== null) button.setAttribute('aria-keyshortcuts', String(tablet.key));
  const picture = element('span', 'rt-window');
  picture.setAttribute('aria-hidden', 'true');
  if (emblem.picture !== null) {
    picture.dataset.picture = 'painted';
    picture.style.backgroundImage = `url("${emblem.picture}")`;
  } else {
    picture.dataset.picture = 'mark';
    picture.append(sealMark(tablet.rite));
  }
  button.append(picture, element('span', 'rt-tablet-name', tablet.name));
  const foot = element('span', 'rt-tablet-foot');
  foot.append(element('span', 'rt-tablet-kept', tablet.keptIn > 0 ? `kept in ${tablet.keptIn}` : ''));
  const pays = element('span', 'rt-tablet-pays');
  pays.setAttribute('aria-hidden', 'true');
  if (tablet.voice !== null) pays.append(yieldMarkNode(tablet.voice));
  else pays.append(sealMark(tablet.rite));
  foot.append(pays);
  button.append(foot);
  if (tablet.key !== null) {
    const key = element('span', 'rt-key', String(tablet.key));
    key.setAttribute('aria-hidden', 'true');
    button.append(key);
  }
  button.addEventListener('click', () => handlers.hold(tablet.rite));
  return button;
}

/** The ring of a kept rite that burns down, and the turns left. */
function drawKept(disc: HTMLElement, seal: KeptSeal, fresh: boolean): void {
  const burn = element('span', 'rt-burn');
  burn.setAttribute('aria-hidden', 'true');
  burn.style.setProperty('--burn', String(Math.min(1, seal.turnsLeft / seal.turnsTotal)));
  disc.append(burn, riteWax(seal.rite, fresh ? 'is-stamped' : ''));
  const left = element('b', 'rt-left', String(seal.turnsLeft));
  left.setAttribute('aria-hidden', 'true');
  disc.append(left);
}

/** One town's token. */
function drawTown(town: TownToken, model: RitesTabModel, handlers: RitesTabHandlers): HTMLElement {
  const news = model.news;
  const stamped = news !== null && news.fresh && news.stamped.includes(town.cityId);
  const classes = ['rt-town', town.free ? 'is-free' : 'is-kept'];
  if (town.holy) classes.push('is-holy');
  if (town.best) classes.push('is-best');
  if (stamped) classes.push('is-stamped');
  if (news !== null && news.fresh && news.refused === town.cityId) classes.push('is-refused');
  const button = element('button', classes.join(' '));
  button.type = 'button';
  button.dataset.key = `town:${town.cityId}`;
  button.dataset.city = String(town.cityId);
  button.dataset.drop = 'town';
  button.dataset.say = `town:${town.cityId}`;
  button.setAttribute('aria-label', town.label);
  const disc = element('span', 'rt-disc');
  if (model.held && !model.paused && town.look?.look === 'buy') {
    button.dataset.riteAction = town.replace ? 'replace' : 'apply';
    button.dataset.ritePrice = netFigure(town.look.price);
  }
  const showFigure = model.held !== null && (town.free || button.dataset.riteAction === 'replace');
  if (showFigure && town.figure !== null) {
    disc.append(figureElement(town.figure));
  } else if (showFigure && town.noYield) {
    disc.append(riteWax(model.held!.rite, 'is-ghost'));
  } else if (town.kept.length > 0) {
    drawKept(disc, town.kept[0]!, stamped);
  } else {
    disc.append(element('span', 'rt-empty'));
  }
  // A second rite under The Double Feast, or a kept rite under a figure: a small seal at the disc's shoulder.
  const shoulder = showFigure ? town.kept[0] : town.kept[1];
  if (shoulder !== undefined) {
    const small = riteWax(shoulder.rite, 'is-small');
    small.setAttribute('aria-hidden', 'true');
    disc.append(small);
  }
  button.append(disc);
  // The holy city wears gilt; the ✶ in a name is the capital's, as everywhere (`cityDisplayName`).
  button.append(element('span', 'rt-name', town.name));
  if (stamped && news !== null && !news.realm && news.spent !== null && news.stamped.length > 0) {
    button.append(spentElement(news.spent / news.stamped.length));
  }
  button.addEventListener('click', () => {
    if (model.held !== null) handlers.startIn(town.cityId);
  });
  return button;
}

/** The price just paid, rising over what was stamped. */
function spentElement(amount: number): HTMLElement {
  const spent = element('span', 'rt-spent');
  spent.setAttribute('aria-hidden', 'true');
  spent.append(element('b', '', `−${netFigure(amount)}`), yieldMarkNode('faith'));
  return spent;
}

/**
 * What the altar's plate shows:
 *
 *   - `rest`: nothing in hand, so the sun and the moon;
 *   - `rite`: a rite is held, or the pointer or the keyboard is on a rite's
 *     tablet. The left wing shows the price of one rite (a rite's price is
 *     the same for every rite, `riteCostFor`), and what the bank lacks for it;
 *   - `great`: a held rite is over the open altar, so the great rite is in
 *     hand. Its price shows the same way, with how many kept rites it replaces
 *     and the total gain.
 */
export type PlateHand = 'rest' | 'rite' | 'great';

/**
 * The plate's face for the object under the pointer or the keyboard: `say` is
 * that object's `data-say` key, or `null` for none. A dragged rite over the
 * altar names the altar too (the sheet hands its target to `sayFor`).
 */
export function plateHand(model: RitesTabModel, say: string | null): PlateHand {
  if (model.held !== null) return say === 'altar' && model.altar.held !== null ? 'great' : 'rite';
  return say !== null && say.startsWith('rite:') ? 'rite' : 'rest';
}

/** A price on the plate: the figure large in the faith ink, and beside it its caption or what the bank lacks. */
function platePrice(price: number, caption: string, shortfall: number | null): HTMLElement {
  const cost = element('span', 'rt-al-cost');
  cost.append(faithElement(price, 'rt-fig is-lit'));
  if (shortfall !== null) cost.append(element('small', 'rt-al-small wanting', `need ${netFigure(shortfall)} faith`));
  else cost.append(element('small', 'rt-al-small', caption));
  return cost;
}

/** The drawn altar, and the call that fills its plate for what is in hand. */
interface AltarDrawing {
  element: HTMLElement;
  paint(hand: PlateHand): void;
}

/** The altar of the great rite: the painting over a short ribbon, the plate, with a price or the gain at its sides. */
function drawAltar(model: RitesTabModel, handlers: RitesTabHandlers): AltarDrawing {
  const altar = model.altar;
  const news = model.news;
  const classes = ['rt-altar'];
  if (altar.closed !== null) classes.push('is-shut');
  if (altar.held !== null) classes.push('is-ready');
  if (news !== null && news.fresh && news.refused === 'altar') classes.push('is-refused');
  const button = element('button', classes.join(' '));
  button.type = 'button';
  button.dataset.key = 'altar';
  if (altar.held) button.dataset.offer = altar.held.look.look;
  button.dataset.say = 'altar';
  if (altar.closed === null) button.dataset.drop = 'altar';
  button.setAttribute('aria-label', altar.label);
  const ribbon = element('span', 'plate-ribbon rt-ribbon');
  ribbon.setAttribute('aria-hidden', 'true');
  ribbon.append(element('span', 'plate-ribbon-edge is-top'), element('span', 'plate-ribbon-edge is-foot'));
  const left = element('span', 'rt-al-side is-left');
  const right = element('span', 'rt-al-side is-right');
  const paint = (hand: PlateHand): void => {
    button.dataset.hand = hand;
    const heldRite = altar.held;
    if (hand === 'great' && heldRite !== null) {
      const look = heldRite.look;
      const replaces =
        heldRite.replaces > 0 ? `replaces ${heldRite.replaces} ${heldRite.replaces === 1 ? 'rite' : 'rites'}` : 'replaces none';
      left.replaceChildren(platePrice(altar.price, replaces, look.look === 'short' ? look.need : null));
      const gain = element('span', 'rt-al-col');
      if (heldRite.gain !== null) gain.append(figureElement(heldRite.gain, 'rt-fig is-lit'));
      else gain.append(riteWax(heldRite.rite, 'is-small'));
      gain.append(element('small', 'rt-al-small', `in ${heldRite.towns} ${townsWord(heldRite.towns)}`));
      right.replaceChildren(gain);
    } else if (hand === 'rite') {
      left.replaceChildren(platePrice(model.cost, RITES_WORDS.oneTown, model.costShortfall));
      right.replaceChildren(element('span', 'rt-big-mark is-moon'));
    } else {
      left.replaceChildren(element('span', 'rt-big-mark is-sun'));
      right.replaceChildren(element('span', 'rt-big-mark is-moon'));
    }
  };
  paint(plateHand(model, null));
  ribbon.append(left, right);
  const picture = element('span', 'rt-al-pic');
  picture.setAttribute('aria-hidden', 'true');
  if (RITE_ALTAR.picture !== null) picture.style.backgroundImage = `url("${RITE_ALTAR.picture}")`;
  const caption = element('span', 'rt-al-words', RITES_WORDS.greatRite);
  const small = element('small', altar.closed === null ? 'rt-al-price' : 'rt-al-price wanting');
  if (altar.closed !== null) small.textContent = altar.closed;
  else small.append(faithElement(altar.price, 'rt-fig is-lit'));
  caption.append(small);
  picture.append(caption);
  if (news !== null && news.fresh && news.realm && news.spent !== null) picture.append(spentElement(news.spent));
  button.append(ribbon, picture);
  button.addEventListener('click', () => {
    if (model.held !== null && altar.closed === null) handlers.greatRite();
  });
  return { element: button, paint };
}

/** "Light the best N": a stepper round one control that shows the total price. */
function drawBest(best: BestPlan, model: RitesTabModel, handlers: RitesTabHandlers): HTMLElement {
  const news = model.news;
  const box = element('span', news !== null && news.fresh && news.refused === 'best' ? 'rt-best is-refused' : 'rt-best');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Light the best towns');
  const fewer = element('button', 'rt-step', '−');
  fewer.type = 'button';
  fewer.dataset.key = 'step:-1';
  fewer.setAttribute('aria-label', 'One town fewer');
  fewer.disabled = best.count <= 1;
  fewer.addEventListener('click', () => handlers.stepBest(-1));
  const main = element('button', 'rt-light');
  main.type = 'button';
  main.dataset.key = 'best';
  main.dataset.say = 'best';
  main.disabled = !best.enabled;
  main.setAttribute('aria-keyshortcuts', 'B');
  main.setAttribute(
    'aria-label',
    `${RITES_WORDS.bestLabel(best.count)}: ${model.held?.name ?? ''} for ${best.total} faith`,
  );
  main.append(element('span', 'rt-light-words', RITES_WORDS.bestLabel(best.count)), faithElement(best.total, 'rt-fig'));
  const key = element('span', 'rt-key is-inline', 'B');
  key.setAttribute('aria-hidden', 'true');
  main.append(key);
  main.addEventListener('click', () => handlers.startBest());
  const more = element('button', 'rt-step', '+');
  more.type = 'button';
  more.dataset.key = 'step:1';
  more.setAttribute('aria-label', 'One town more');
  more.disabled = best.count >= best.max;
  more.addEventListener('click', () => handlers.stepBest(1));
  box.append(fewer, main, more);
  return box;
}

/**
 * The head's bank for the Rites tab: the faith held and what comes in a turn.
 * The price of a rite is on the altar's plate (`plateHand`), not here.
 */
export function ritesBankElement(model: RitesTabModel): HTMLElement {
  const bank = element('div', 'rt-bank');
  const held = element('span', 'rt-fig is-lit rt-bank-faith');
  held.dataset.voice = 'faith';
  const count = element('b', '', netFigure(model.bank));
  held.append(count, yieldMarkNode('faith'));
  held.setAttribute('aria-label', `${netFigure(model.bank)} faith`);
  bank.append(held);
  const rate = element('span', 'rt-bank-rate', `${signedFigure(model.perTurn)} ${RITES_WORDS.aTurn}`);
  bank.append(rate);
  const news = model.news;
  if (news !== null && news.fresh && news.bankFrom !== null && news.bankFrom !== model.bank) {
    countDown(count, news.bankFrom, model.bank);
  }
  return bank;
}

/** The `data-say` key of the object a piece of news is about. */
export function newsKey(news: Omit<RitesNews, 'fresh'>): string | null {
  if (typeof news.refused === 'number') return `town:${news.refused}`;
  if (news.refused !== null) return news.refused;
  if (news.realm) return 'altar';
  if (news.stamped.length === 1) return `town:${news.stamped[0]}`;
  return news.stamped.length > 1 ? 'best' : null;
}

/** True when the page may animate: a document with motion allowed. */
function mayMove(): boolean {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return false;
  return !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
}

/** The faith figure counts from the bank before to the bank now, in 420 ms. */
function countDown(into: HTMLElement, from: number, to: number): void {
  if (!mayMove()) return;
  const start = performance.now();
  const step = (now: number): void => {
    if (!into.isConnected && now - start > 50) return;
    const k = Math.min(1, Math.max(0, (now - start) / 420));
    into.textContent = netFigure(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
    if (k < 1) window.requestAnimationFrame(step);
  };
  into.textContent = netFigure(from);
  window.requestAnimationFrame(step);
}

/** The step an arrow key takes: on to the next town (or tablet) in founding order, round the ring, or back. */
function arrowStep(key: string): number {
  if (key === 'ArrowRight' || key === 'ArrowDown') return 1;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return -1;
  return 0;
}

/**
 * The Rites tab, drawn from its model. Every control carries a `data-key`,
 * which is what the sheet reads to give the keyboard back after a repaint, and
 * every object with a sentence a `data-say`.
 */
export function drawRitesTab(model: RitesTabModel, handlers: RitesTabHandlers): RitesTabDrawing {
  const tab = element('section', `rt-tab is-${model.layout}${model.held !== null ? ' is-holding' : ''}`);
  tab.setAttribute('aria-label', 'Rites');
  tab.style.setProperty('--plate-star', `url("${orderFaceMarkUri('star')}")`);
  tab.style.setProperty('--plate-sun', `url("${orderFaceMarkUri('sun')}")`);
  tab.style.setProperty('--plate-moon', `url("${orderFaceMarkUri('moon')}")`);

  // Only passive descriptions float. A held rite, transaction, refusal or
  // destination preview keeps its place beside the action and its price.
  const sayings = new Map<string, SayLine>();
  function describe(node: HTMLElement, kind: string, name: string, line: SayLine): void {
    if (!handlers.hover) sayings.set(node.dataset.say!, line);
    else if (line !== model.say && !(model.news?.fresh && node.dataset.say === newsKey(model.news))) {
      handlers.hover(node, kind, name, (body) => writeSay(body, { ...line, lead: null }, false));
    }
  }

  // The field: the towns and the altar.
  const field = element('div', 'rt-field');
  const orbit = element('span', 'rt-orbit');
  orbit.setAttribute('aria-hidden', 'true');
  if (model.layout === 'ring') field.append(orbit);
  const plate = drawAltar(model, handlers);
  const altar = plate.element;
  field.append(altar);
  const towns = element('div', 'rt-towns');
  towns.setAttribute('role', 'group');
  towns.setAttribute('aria-label', 'Your towns');
  const tokens = model.towns.map((town) => {
    const node = drawTown(town, model, handlers);
    if (model.held) sayings.set(node.dataset.say!, town.say);
    else describe(node, town.holy ? 'Holy city' : 'Town', town.name, town.say);
    return node;
  });
  towns.append(...tokens);
  field.append(towns);
  tab.append(field);

  // The line under the field: one sentence, and "Light the best".
  const cap = element('div', 'rt-cap');
  const say = element('p', 'rt-say');
  say.setAttribute('aria-live', 'polite');
  writeSay(say, model.say);
  cap.append(say);
  if (model.best !== null) cap.append(drawBest(model.best, model, handlers));
  tab.append(cap);

  // The rail.
  const rail = element('div', 'rt-rail');
  rail.setAttribute('role', 'group');
  rail.setAttribute('aria-label', 'Rites you know');
  rail.dataset.ritePrice = netFigure(model.cost);
  const band = element('span', 'plate-ribbon rt-rail-ribbon');
  band.setAttribute('aria-hidden', 'true');
  band.append(element('span', 'plate-ribbon-edge is-top'), element('span', 'plate-ribbon-edge is-foot'));
  rail.append(band);
  for (const tablet of model.rail) {
    const node = drawTablet(tablet, model.cost, handlers);
    describe(node, 'Rite', tablet.name, tablet.say);
    rail.append(node);
  }
  tab.append(rail);

  // The plate still follows the object, even if its description floats.
  sayings.set('altar', model.altar.say);
  if (model.best !== null) sayings.set('best', model.best.say);
  let showing: string | null = null;
  const sayFor = (target: Element | null): void => {
    const key = target?.closest<HTMLElement>('[data-say]')?.dataset.say ?? null;
    if (key === showing) return;
    showing = key;
    writeSay(say, (key === null ? undefined : sayings.get(key)) ?? model.say);
    plate.paint(plateHand(model, key));
  };
  // A refusal or a start stays in view until the pointer moves to another object.
  const holdNews = model.news !== null && model.news.fresh;
  let quiet = holdNews;
  tab.addEventListener('mouseover', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    // The line itself may hold a keyword link: writing it again would pull the link from under the pointer.
    if (target?.closest('.rt-say') != null) return;
    const key = target?.closest<HTMLElement>('[data-say]')?.dataset.say ?? null;
    if (quiet && key === showing) return;
    quiet = false;
    sayFor(target);
  });
  tab.addEventListener('mouseout', (event) => {
    const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
    if (quiet || next?.closest('.rt-say') != null) return;
    if (next !== null && tab.contains(next)) return;
    sayFor(null);
  });
  tab.addEventListener('focusin', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('.rt-say') != null) return;
    const key = target?.closest<HTMLElement>('[data-say]')?.dataset.say ?? null;
    if (quiet && key === showing) return;
    quiet = false;
    sayFor(target);
  });
  // The news is about the object the player just pressed, so it holds the line
  // while the pointer stays on that object, and gives way when another is named.
  if (holdNews) {
    showing = newsKey(model.news!);
    plate.paint(plateHand(model, showing));
  }

  // A press on the bare field lets a held rite go, as in the mock-up.
  field.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (model.held === null || target === null) return;
    if (target.closest('button') !== null) return;
    handlers.letGo();
  });

  // The arrow keys walk the towns in founding order, round the ring, and walk the rail.
  tab.addEventListener('keydown', (event) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target === null) return;
    const step = arrowStep(event.key);
    if (step === 0) return;
    const group = target.closest('.rt-town') !== null ? tokens : target.closest('.rt-tablet') !== null ? [...rail.querySelectorAll<HTMLElement>('.rt-tablet')] : null;
    if (group === null || group.length === 0) return;
    const at = group.findIndex((one) => one === target.closest('.rt-town, .rt-tablet'));
    const next = group[(at + step + group.length) % group.length];
    if (next === undefined) return;
    event.preventDefault();
    next.focus();
  });

  // The geometry: laid out for the field's size now, and again when it changes.
  const place = (): void => {
    const width = field.clientWidth;
    const height = field.clientHeight;
    if (width <= 0 || height <= 0) return;
    const unit = parseFloat(getComputedStyle(tab).getPropertyValue('--u')) || 1;
    const plan = model.layout === 'ring' ? ringPlan(tokens.length, width, height, unit) : linePlan(tokens.length, width, height, unit);
    tab.style.setProperty('--rt-disc', `${plan.token.disc}px`);
    tab.classList.toggle('is-crowded', plan.token.disc < DISC_FULL * unit);
    tokens.forEach((token, index) => {
      const point = plan.points[index];
      if (point === undefined) return;
      token.style.left = `${point.x.toFixed(1)}px`;
      token.style.top = `${point.y.toFixed(1)}px`;
      token.style.setProperty('--rt-name-w', `${(plan.names[index] ?? plan.token.name).toFixed(1)}px`);
    });
    altar.style.left = `${(plan.altar.x - plan.altar.width / 2).toFixed(1)}px`;
    altar.style.top = `${(plan.altar.y - plan.altar.height / 2).toFixed(1)}px`;
    altar.style.width = `${plan.altar.width.toFixed(1)}px`;
    altar.style.height = `${plan.altar.height.toFixed(1)}px`;
    if (plan.orbit !== null) {
      orbit.style.left = `${(plan.orbit.cx - plan.orbit.rx).toFixed(1)}px`;
      orbit.style.top = `${(plan.orbit.cy - plan.orbit.ry).toFixed(1)}px`;
      orbit.style.width = `${(plan.orbit.rx * 2).toFixed(1)}px`;
      orbit.style.height = `${(plan.orbit.ry * 2).toFixed(1)}px`;
    }
  };
  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => place());
    observer.observe(field);
  }

  return {
    element: tab,
    replacements: new Map(model.towns.flatMap(t => t.replace ? [[t.cityId, t.replace] as const] : [])),
    place,
    sayFor: (target) => {
      quiet = false;
      sayFor(target);
    },
    dispose: () => {
      observer?.disconnect();
      observer = null;
    },
  };
}

// --- the drag -----------------------------------------------------------------

/** How far the pointer must move, in pixels, before a press on a tablet is a drag. The Council's figure. */
export const RITE_DRAG_THRESHOLD = 6;

/** Where a dragged rite would land: a town, the altar, or nowhere. */
export type RiteDropTarget = { kind: 'town'; cityId: number; element: HTMLElement } | { kind: 'altar'; element: HTMLElement } | null;

/** What the drag calls. The sheet owns every one of them. */
export interface RiteDragHandlers {
  /** The drag has begun: hold this rite (the tab is drawn again). */
  pickUp(rite: RiteId): void;
  /** The pointer is over this target now. */
  over(target: RiteDropTarget): void;
  /** Let go over this target, or over nothing. */
  drop(rite: RiteId, target: RiteDropTarget): void;
  /** The browser took the pointer away, or Escape: nothing happens. */
  cancel(): void;
}

/** The target under a point, asked of the page: a touch keeps sending its events to where it began. */
function dropTargetAt(root: HTMLElement, x: number, y: number): RiteDropTarget {
  const hit = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(x, y) : null;
  const target = hit?.closest<HTMLElement>('[data-drop]') ?? null;
  if (target === null || !root.contains(target)) return null;
  if (target.dataset.drop === 'altar') return { kind: 'altar', element: target };
  const cityId = Number(target.dataset.city);
  return Number.isFinite(cityId) ? { kind: 'town', cityId, element: target } : null;
}

/**
 * **The drag of a rite from the rail**, beside press then press.
 *
 * A press on a tablet waits for the pointer to move `RITE_DRAG_THRESHOLD`
 * pixels; until then it is a click, and the tablet's own click handler holds
 * the rite. Once it moves, the rite is held (`pickUp`), a wax seal follows the
 * pointer, and the release drops it on the town or the altar under it. The
 * click the browser sends after the release belongs to the drag and is
 * swallowed.
 *
 * It is written here rather than shared with the Council's
 * (`statecraftScreen.ts`): that one is bound to its own chairs, hand and
 * seals, and lifting it out would touch every one of them. This is the same
 * method in the small: the window hears the pointer, so a tab drawn again
 * under the drag does not end it.
 *
 * Made once by the sheet, and unbound by `dispose`.
 */
export function createRiteDrag(
  root: HTMLElement,
  layer: HTMLElement,
  handlers: RiteDragHandlers,
): { dispose(): void; cancel(): void; readonly dragging: boolean } {
  let press: { pointerId: number; x: number; y: number; rite: RiteId } | null = null;
  let dragging = false;
  let ghost: HTMLElement | null = null;
  let over: HTMLElement | null = null;
  let swallowClick = false;

  function clearOver(): void {
    over?.classList.remove('is-over');
    over = null;
    root.querySelector('.rt-tab')?.classList.remove('is-over-altar');
  }

  function end(): void {
    press = null;
    dragging = false;
    ghost?.remove();
    ghost = null;
    clearOver();
    root.querySelector('.rt-tab')?.classList.remove('is-dragging');
  }

  function swallowNextClick(): void {
    swallowClick = true;
    setTimeout(() => {
      swallowClick = false;
    }, 0);
  }

  function onDown(event: PointerEvent): void {
    swallowClick = false;
    if (event.button !== 0) return;
    // Duck-typed rather than `instanceof Element`, so the drag runs in the suite's stand-in document.
    const target = event.target as Element | null;
    const tablet = typeof target?.closest === 'function' ? target.closest<HTMLElement>('.rt-tablet') : null;
    if (tablet === null || tablet.dataset.rite === undefined || !root.contains(tablet)) return;
    // A touch sends every event to where it began until it is let go; let it
    // go, so a town under the finger hears the finger.
    if (tablet.hasPointerCapture?.(event.pointerId)) tablet.releasePointerCapture(event.pointerId);
    press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, rite: tablet.dataset.rite as RiteId };
  }

  function onMove(event: PointerEvent): void {
    if (press === null || event.pointerId !== press.pointerId) return;
    if (!dragging) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < RITE_DRAG_THRESHOLD) return;
      dragging = true;
      handlers.pickUp(press.rite);
      ghost = riteWax(press.rite, 'rt-ghost');
      ghost.setAttribute('aria-hidden', 'true');
      layer.append(ghost);
      root.querySelector('.rt-tab')?.classList.add('is-dragging');
    }
    // No text is selected and nothing scrolls while a rite is carried.
    event.preventDefault();
    if (ghost !== null) ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%) rotate(-8deg)`;
    const target = dropTargetAt(root, event.clientX, event.clientY);
    const element = target?.element ?? null;
    if (element !== over) {
      clearOver();
      over = element;
      over?.classList.add('is-over');
      if (target?.kind === 'altar') root.querySelector('.rt-tab')?.classList.add('is-over-altar');
      handlers.over(target);
    }
  }

  function onUp(event: PointerEvent): void {
    if (press === null || event.pointerId !== press.pointerId) return;
    const rite = press.rite;
    const wasDragging = dragging;
    const cancelled = event.type === 'pointercancel';
    const target = cancelled || !wasDragging ? null : dropTargetAt(root, event.clientX, event.clientY);
    end();
    // A press that never moved is a click, and the tablet's click handler does the rest.
    if (!wasDragging) return;
    swallowNextClick();
    if (cancelled) handlers.cancel();
    else handlers.drop(rite, target);
  }

  function onClick(event: MouseEvent): void {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  root.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  root.addEventListener('click', onClick, true);

  return {
    get dragging(): boolean {
      return dragging;
    },
    cancel(): void {
      if (press === null && !dragging) return;
      const was = dragging;
      end();
      if (was) {
        swallowNextClick();
        handlers.cancel();
      }
    },
    dispose(): void {
      end();
      root.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      root.removeEventListener('click', onClick, true);
    },
  };
}

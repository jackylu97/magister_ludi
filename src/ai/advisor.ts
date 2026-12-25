/**
 * The bots' rankings, read for any seat, a human seat included.
 *
 * The suggestions on the technology chart and in a town's build list
 * (`src/ui/suggestions.ts`) use the bots' own valuation to order the
 * suggestions and to decide whether one shows at all (the user, 2026-11-26,
 * `docs/flags.md`, "build the bot rankings in now"). This module is the one
 * door from the interface into that valuation. It returns three ranked lists
 * of ids and scores:
 *
 * - `techs`: every technology the beeline weighed (`techGoalTable` in
 *   `bot.ts`), best first, with the table's own goal at the head;
 * - `towns`: for each town of the seat, every row the town's production table
 *   ranked (`productionTable`), best first;
 * - `buys`: every gold purchase the seat's want book could make this turn
 *   (`ctx.wants.gold`), best worth per coin first.
 *
 * Why it can run for a human seat
 * -------------------------------
 * The two tables and the want book read the state and write nothing to it. The
 * bots' decision (`nextBotDecision`) writes the muster memory, so this module
 * never calls it. A test (`test/sim/aiAdvisor.test.ts`) checks that a reading
 * leaves the state byte-identical.
 *
 * One shared sitting
 * ------------------
 * Every table is asked with the same `BotSitting`, so the seat's value context
 * is built once and shared. Without it each town builds its own context, and a
 * large empire took about forty seconds instead of about one.
 *
 * What it does not do
 * -------------------
 * - It changes nothing the bots decide. `bot.ts` only exports the two tables;
 *   no computation in them moved.
 * - It hands back no labels. The tables' terms are the bots' own words, and
 *   the interface never prints them: the reason for a suggestion is always
 *   built from facts the seat can see.
 * - It is not fog-honest. The bots read the whole board. So a ranking may only
 *   promote or drop a suggestion; it never supplies the words.
 *
 * It runs in a web worker (`src/ui/suggestionRanker.worker.ts`), never on the
 * main thread of the game page.
 */

import { botSitting, productionTable, seatContext, techGoalTable } from './bot';
import { worthPerCoin } from './wants';
import type { PurchasableItem } from '../sim/purchase';
import { type GameState, type QueueItem, citiesOf, playerById } from '../sim/state';
import { ALL_TECH_IDS, type TechId, techDef } from '../sim/techData';

/** One technology, as the beeline scored it. */
export interface RankedTech {
  tech: TechId;
  score: number;
}

/** One row a town could start, as its production table scored it. */
export interface RankedItem {
  item: QueueItem;
  score: number;
}

/** One gold purchase the want book could make this turn, by worth per coin. */
export interface RankedBuy {
  cityId: number;
  item: PurchasableItem;
  perCoin: number;
}

/** Everything the suggestions read from the bots, for one seat at one moment. */
export interface SeatRanking {
  /** The key the reading was asked for (`rankingKey` in `src/ui/suggestions.ts`). */
  key: string;
  turn: number;
  seat: number;
  /** Best first. The table's goal is always first, then the rest by score. */
  techs: RankedTech[];
  /** One entry for each town of the seat, in `state.cities` order. */
  towns: { cityId: number; builds: RankedItem[] }[];
  /** Best worth per coin first. Only rows the purse can pay today. */
  buys: RankedBuy[];
}

/**
 * The technology ids by display name. The beeline's rows carry the name only
 * (`BotCandidate.label`), and the names are unique in the table, which the
 * reader's test checks.
 */
let TECH_BY_NAME: Map<string, TechId> | null = null;

function techByName(name: string): TechId | undefined {
  if (TECH_BY_NAME === null) {
    TECH_BY_NAME = new Map();
    for (const id of ALL_TECH_IDS) TECH_BY_NAME.set(techDef(id).name, id);
  }
  return TECH_BY_NAME.get(name);
}

/**
 * The beeline's table as ids, best first: the goal, then every other node
 * the table scored, by score. A node the table refused (past its horizon) is
 * left out. Ties keep the table's own order, which is the roster's.
 */
export function rankTechs(goal: TechId | null, rows: readonly { label: string; score: number; rejected?: string }[]): RankedTech[] {
  const ranked: RankedTech[] = [];
  for (const row of rows) {
    if (row.rejected !== undefined) continue;
    const tech = techByName(row.label);
    if (tech === undefined || ranked.some((entry) => entry.tech === tech)) continue;
    ranked.push({ tech, score: row.score });
  }
  const ordered = ranked
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.score - a.entry.score || a.index - b.index)
    .map(({ entry }) => entry);
  if (goal === null) return ordered;
  const head = ordered.findIndex((entry) => entry.tech === goal);
  if (head <= 0) return ordered;
  const [first] = ordered.splice(head, 1);
  return [first!, ...ordered];
}

/**
 * **The seat's rankings**, read once with one shared sitting.
 *
 * Pure: a function of the state and the seat. It reads the bots' tuning sheet
 * in force (`aiTuning`), which the worker installs from the page before it
 * asks (`installBotTuning`), exactly as the worker advice does.
 */
export function readSeatRanking(state: GameState, playerId: number, key: string): SeatRanking {
  const empty: SeatRanking = { key, turn: state.turn, seat: playerId, techs: [], towns: [], buys: [] };
  const player = playerById(state, playerId);
  if (player === undefined || player.eliminated) return empty;
  const sitting = botSitting(playerId);
  const table = techGoalTable(state, player, sitting);
  const techs = rankTechs(table.goal, table.candidates);
  const towns: SeatRanking['towns'] = [];
  for (const city of citiesOf(state, playerId)) {
    const builds = productionTable(state, player, city, sitting).ranked.map((row) => ({
      item: { ...row.item } as QueueItem,
      score: row.score,
    }));
    towns.push({ cityId: city.id, builds });
  }
  const wants = seatContext(state, player, sitting).wants.gold;
  const buys = wants
    .map((want, index) => ({ want, index }))
    .filter(({ want }) => want.buy !== undefined && !want.outOfReach && want.holding === undefined)
    .sort((a, b) => worthPerCoin(b.want) - worthPerCoin(a.want) || a.index - b.index)
    .flatMap(({ want }) => {
      const { cityId, item } = want.buy!;
      // A city project a card sells (The Choregia) is not on the advice sheet.
      return item.kind === 'project' ? [] : [{ cityId, item: { ...item }, perCoin: worthPerCoin(want) }];
    });
  return { key, turn: state.turn, seat: playerId, techs, towns, buys };
}

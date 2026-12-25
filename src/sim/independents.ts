/**
 * **The independent towns** (`docs/plans/independent-towns-2026-12-23.md`):
 * envoys, patronage, quests, and what a war with one town does.
 *
 * An envoy is a tie between a player and one town. There is no influence meter
 * and nothing to buy. A player holds one envoy for each finished quest, one
 * while a trading post of theirs stands in the town, and one while the town
 * follows their religion. `explainEnvoys` counts them fresh each time.
 *
 * The one stored fact about standing is `IndependentTown.patron`. Two players
 * can hold the same number of envoys, and then the present patron stays, so the
 * counts alone cannot say who the patron is. `settlePatron` is its one writer.
 *
 * This file reads the towns and writes a player's standing in them. The quests
 * and the end-of-turn work are in `independentTurns.ts`, because they need the
 * technologies, the routes and the cities, and the evaluator imports this file.
 */

import { type EnvoyYield, INDEPENDENT_RULES, independentDef } from './independentData';
import { bumpEconomy } from './slate';
import {
  type GameState,
  type IndependentCourt,
  type IndependentTown,
  cityById,
  cityReligion,
  playerById,
  realPlayers,
} from './state';
import { type LiveCardEffect, cardBehaviorRule, religionFounder } from './statecraft/evaluator';
import type { CardEffect } from './statecraftData';
import { warBetween } from './wars';

// --- readers ----------------------------------------------------------------

/** The town this seat stands for, or `undefined` for a player, the wild, or a town that has fallen. */
export function independentTown(state: GameState, seat: number): IndependentTown | undefined {
  return state.independents?.find((town) => town.seat === seat);
}

/** The independent town standing in this city, if it is still independent. */
export function independentAt(state: GameState, cityId: number): IndependentTown | undefined {
  return state.independents?.find((town) => town.cityId === cityId);
}

export function courtOf(town: IndependentTown, playerId: number): IndependentCourt | undefined {
  return town.courts.find((court) => court.by === playerId);
}

export type EnvoySource = 'quests' | 'post' | 'religion' | 'first';

export interface EnvoyLine {
  source: EnvoySource;
  count: number;
}

/**
 * This player's envoys in one town, one line for each source. Empty while the
 * two are at war: a declaration ends every envoy there.
 *
 * Under The Proxenoi the first envoy counts as two, as a line of its own
 * (`first`). `twice` is that card's answer. The evaluator passes it in, because
 * it reads the envoys while it builds the list the card is in; every other
 * caller leaves it out.
 */
export function explainEnvoys(
  state: GameState,
  town: IndependentTown,
  playerId: number,
  twice?: boolean,
): EnvoyLine[] {
  const city = cityById(state, town.cityId);
  if (!city || warBetween(state, playerId, town.seat) !== undefined) return [];
  const lines: EnvoyLine[] = [];
  const quests = courtOf(town, playerId)?.quests ?? 0;
  if (quests > 0) lines.push({ source: 'quests', count: quests });
  if (city.posts?.some((post) => post.by === playerId)) lines.push({ source: 'post', count: 1 });
  const faith = cityReligion(city);
  const religion = faith === null ? undefined : state.religions.find((one) => one.id === faith);
  if (religion && religionFounder(state, religion) === playerId) lines.push({ source: 'religion', count: 1 });
  if (lines.length > 0 && (twice ?? cardBehaviorRule(state, playerId, 'firstEnvoyCountsTwice'))) {
    lines.push({ source: 'first', count: 1 });
  }
  return lines;
}

/** The fold of `explainEnvoys`. */
export function envoysIn(state: GameState, town: IndependentTown, playerId: number, twice?: boolean): number {
  let total = 0;
  for (const line of explainEnvoys(state, town, playerId, twice)) total += line.count;
  return total;
}

/** The towns this player is patron of, in the order the towns were placed. */
export function patronages(state: GameState, playerId: number): IndependentTown[] {
  return (state.independents ?? []).filter((town) => town.patron === playerId);
}

/**
 * What this player's envoys pay: one line for each town, paid to the capital.
 * `liveEffects` reads it, and pushes the bonus of each patronage beside it.
 */
export function envoyEffects(state: GameState, playerId: number, twice = false): LiveCardEffect[] {
  const out: LiveCardEffect[] = [];
  for (const town of state.independents ?? []) {
    const envoys = envoysIn(state, town, playerId, twice);
    if (envoys === 0) continue;
    const def = independentDef(town.row);
    out.push({
      source: `Envoys · ${def.name}`,
      card: town.row,
      effect: envoyPay(def.yield, envoys * INDEPENDENT_RULES.envoyYield),
    });
  }
  return out;
}

function envoyPay(voice: EnvoyYield, amount: number): CardEffect {
  return { kind: 'pays', where: 'capital', [voice]: amount };
}

// --- war --------------------------------------------------------------------

/**
 * A player has declared war on this town: their finished quests are forgotten,
 * the quest on show is withdrawn, and the ten turns to peace begin.
 */
export function spurnTown(state: GameState, playerId: number, seat: number): void {
  const town = independentTown(state, seat);
  if (!town) return;
  const court = courtOf(town, playerId) ?? openCourt(town, playerId);
  court.quests = 0;
  delete court.quest;
  delete court.nextQuestTurn;
  court.attackedTurn = state.turn;
  settlePatron(state, town);
}

/** A blow was struck at this town or its units, so the ten turns begin again. */
export function noteTownAttacked(state: GameState, attackerId: number, seat: number): void {
  const town = independentTown(state, seat);
  const court = town && courtOf(town, attackerId);
  if (court) court.attackedTurn = state.turn;
}

/**
 * The town has fallen. Its record goes, so every player's envoys and the
 * patronage go with it, and what is left of its garrison scatters. The posts
 * and the missions are on the city and stay there.
 */
export function endIndependence(state: GameState, seat: number): void {
  const town = independentTown(state, seat);
  if (!town) return;
  state.independents = state.independents!.filter((one) => one !== town);
  state.units = state.units.filter((unit) => unit.ownerId !== seat);
  state.wars = state.wars.filter((war) => war.a !== seat && war.b !== seat);
  const player = playerById(state, seat);
  if (player) player.eliminated = true;
  bumpEconomy(state);
}

/** The turn this town makes peace with this player if nobody strikes it again. `null` at peace. */
export function townPeaceTurn(state: GameState, town: IndependentTown, playerId: number): number | null {
  const war = warBetween(state, playerId, town.seat);
  if (!war) return null;
  return Math.max(war.declaredTurn, courtOf(town, playerId)?.attackedTurn ?? 0) + INDEPENDENT_RULES.peaceTurns;
}

// --- the writers of a court and of the patron ---------------------------------

/** Opens this town's record of a player. Kept in seat order. */
export function openCourt(town: IndependentTown, playerId: number): IndependentCourt {
  const court: IndependentCourt = { by: playerId, quests: 0 };
  town.courts.push(court);
  town.courts.sort((a, b) => a.by - b.by);
  return court;
}

/**
 * Names the patron. A player with more envoys than anyone else takes it, and
 * needs two to do so. On a tie the present patron stays. A patron with no
 * envoys left is patron no longer.
 */
export function settlePatron(state: GameState, town: IndependentTown): void {
  let best: number | undefined;
  let most = 0;
  let tied = false;
  for (const player of realPlayers(state)) {
    if (player.eliminated) continue;
    const held = envoysIn(state, town, player.id);
    if (held > most) {
      most = held;
      best = player.id;
      tied = false;
    } else if (held === most && held > 0) tied = true;
  }
  const present = town.patron;
  const kept = present === undefined ? 0 : envoysIn(state, town, present);
  let next = present;
  if (kept < most || most === 0) next = !tied && most >= INDEPENDENT_RULES.firstPatronEnvoys ? best : undefined;
  if (next === present) return;
  if (next === undefined) delete town.patron;
  else town.patron = next;
  // A new patron's count of turns to its next unit starts afresh.
  delete town.nextLevyTurn;
  bumpEconomy(state);
}

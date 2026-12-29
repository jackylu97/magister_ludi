/**
 * **What one more envoy is worth to a bot** (`docs/plans/independent-towns-2026-12-23.md`,
 * section 8). A route or a mission to an independent town brings an envoy there,
 * so both arms add this term to what the errand pays.
 */

import { INDEPENDENT_RULES, independentDef } from '../sim/independentData';
import { type EnvoySource, courtOf, envoysIn, explainEnvoys, independentAt } from '../sim/independents';
import { type City, type GameState, type IndependentTown, realPlayers } from '../sim/state';
import { cardBehaviorRule } from '../sim/statecraft/evaluator';
import { atWar } from '../sim/wars';
import { type Appraisal, type ValueTerm, appraise, nest, round } from './decision';
import { explainYields, planTurns } from './prices';
import { type ValueContext, explainBeyondStamp, explainBooksGain } from './value';

/**
 * The envoys this errand would add in the town, and whether they would make the
 * seat its patron. `null` when the town is no independent town, the seat is at
 * war with it, or the seat already holds this kind of envoy.
 */
export function envoyOutcome(
  state: GameState,
  playerId: number,
  city: City,
  source: Exclude<EnvoySource, 'quests' | 'first'>,
): { town: IndependentTown; gain: number; patron: boolean } | null {
  const town = independentAt(state, city.id);
  if (!town || atWar(state, playerId, town.seat)) return null;
  const lines = explainEnvoys(state, town, playerId);
  let gain = lines.some((line) => line.source === source) ? 0 : 1;
  if (source === 'post' && courtOf(town, playerId)?.quest?.kind === 'route') gain += 1;
  if (gain === 0) return null;
  // The Proxenoi: the first envoy here counts as two.
  if (lines.length === 0 && cardBehaviorRule(state, playerId, 'firstEnvoyCountsTwice')) gain += 1;
  const after = envoysIn(state, town, playerId) + gain;
  const patron =
    town.patron !== playerId &&
    after >= INDEPENDENT_RULES.firstPatronEnvoys &&
    realPlayers(state).every((other) => other.id === playerId || envoysIn(state, town, other.id) < after);
  return { town, gain, patron };
}

/** The board on which this seat is, or is not, the patron of the town. Nobody's envoys change. */
function withPatron(state: GameState, town: IndependentTown, patron: number | undefined): GameState {
  const independents = (state.independents ?? []).map((one) => {
    if (one.cityId !== town.cityId) return one;
    const { patron: _present, ...rest } = one;
    return patron === undefined ? rest : { ...rest, patron };
  });
  return { ...state, independents };
}

/**
 * **What this town's bonus would add to the seat**, a turn: the empire's books
 * as its patron, less the books when it is not. A bonus that the books cannot
 * show, and a later pay such as the Harbours a bot plans, are read as a card's
 * are (`explainBeyondStamp`). The envoys' own yield is not in it, because it is
 * paid with or without the patronage.
 */
export function explainPatronBonus(ctx: ValueContext, town: IndependentTown): Appraisal {
  let read = BONUSES.get(ctx);
  if (read === undefined) {
    read = new Map();
    BONUSES.set(ctx, read);
  }
  let bonus = read.get(town.cityId);
  if (bonus === undefined) {
    const { state, playerId } = ctx;
    const present = town.patron === playerId;
    const books = explainBooksGain(
      ctx,
      `patron:${town.cityId}`,
      () => (present ? withPatron(state, town, undefined) : state),
      () => (present ? state : withPatron(state, town, playerId)),
    );
    const unseen = explainBeyondStamp(independentDef(town.row).effects, ctx);
    bonus = appraise([...books.terms, ...unseen.terms]);
    read.set(town.cityId, bonus);
  }
  return bonus;
}

/** Each bonus already read, by the context that weighed it and the town's id. */
const BONUSES = new WeakMap<ValueContext, Map<number, Appraisal>>();

/**
 * **How many turns the seat is likely to stay the patron** with this many
 * envoys. Each rival is taken to send envoys at the pace it has sent them so
 * far, and it must pass the patron, because a tie changes nothing. A rival with
 * no envoy in the town is not in the race.
 */
export function patronTurns(state: GameState, town: IndependentTown, playerId: number, envoys: number): number {
  let turns = Infinity;
  for (const rival of realPlayers(state)) {
    if (rival.id === playerId || rival.eliminated) continue;
    const theirs = envoysIn(state, town, rival.id);
    if (theirs === 0) continue;
    turns = Math.min(turns, ((envoys - theirs + 1) * Math.max(1, state.turn)) / theirs);
  }
  return turns;
}

/** A new patronage as a term: the bonus, for the part of the plan the seat is likely to hold it. */
function patronTerm(state: GameState, ctx: ValueContext, town: IndependentTown, gain: number): ValueTerm {
  const { name } = independentDef(town.row);
  const plan = Math.max(1, planTurns(ctx));
  const held = Math.min(plan, patronTurns(state, town, ctx.playerId, envoysIn(state, town, ctx.playerId) + gain));
  const terms: ValueTerm[] = [nest(`what ${name} gives its patron`, explainPatronBonus(ctx, town))];
  if (held < plan) {
    terms.push({ label: `× ${round(held / plan)}: a rival may take the town in ${Math.round(held)} turns`, value: held / plan, op: 'mul' });
  }
  return nest(`the envoys would make this seat the patron of ${name}`, appraise(terms));
}

/** What an errand's envoys pay, and the patronage they win, or `null` when it brings none. */
export function envoyTerm(
  state: GameState,
  ctx: ValueContext,
  city: City,
  source: 'post' | 'religion' = 'post',
): ValueTerm | null {
  const outcome = envoyOutcome(state, ctx.playerId, city, source);
  if (outcome === null) return null;
  const { town, gain, patron } = outcome;
  const { name, yield: voice } = independentDef(town.row);
  const envoys = nest(
    `${gain} more ${gain === 1 ? 'envoy' : 'envoys'} in ${name}`,
    explainYields({ [voice]: gain * INDEPENDENT_RULES.envoyYield }, ctx),
  );
  if (!patron) return envoys;
  return nest(`envoys in ${name}`, appraise([envoys, patronTerm(state, ctx, town, gain)]));
}

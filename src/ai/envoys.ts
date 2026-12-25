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
import { type ValueTerm, appraise, nest } from './decision';
import { explainYields } from './prices';
import type { ValueContext } from './value';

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

/** `envoyOutcome` for a route, as a term of what the route is worth. */
export function envoyTerm(state: GameState, ctx: ValueContext, city: City): ValueTerm | null {
  const outcome = envoyOutcome(state, ctx.playerId, city, 'post');
  if (outcome === null) return null;
  const { town, gain, patron } = outcome;
  const { name, yield: voice } = independentDef(town.row);
  const envoys = nest(
    `${gain} more ${gain === 1 ? 'envoy' : 'envoys'} in ${name}`,
    explainYields({ [voice]: gain * INDEPENDENT_RULES.envoyYield }, ctx),
  );
  if (!patron) return envoys;
  const bonus = ctx.ai.independents.patron;
  return nest(
    `the envoys would make this seat the patron of ${name}`,
    appraise([envoys, { label: `the bonus of ${name}`, value: bonus }]),
  );
}

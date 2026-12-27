/**
 * What an alliance pays each turn (`docs/plans/alliances-2026-12-23.md`,
 * section 2), one labelled line for each. The other alliances change a figure
 * where it is made: learning in `explainTechCost`, faith in `missionWage`, and
 * defence in `declareWarAt` and `sightSources`.
 */

import { seatPeople } from './leaderData';
import { type AllianceType, allyBy } from './pacts';
import { RULES } from './rulesData';
import type { GameState } from './state';
import { alliancePayTimes, countTilesInBorders } from './statecraft/evaluator';
import { routesBetween } from './trade';

export interface AlliancePayLine {
  source: string;
  gold: number;
  culture: number;
}

/**
 * What this alliance would pay `playerId` each turn with `otherId` as the
 * partner, twice over under The Grand Alliance. Each side's own cards decide
 * what that side is paid.
 */
export function allianceGain(
  state: GameState,
  playerId: number,
  otherId: number,
  type: AllianceType,
): { gold: number; culture: number; count: number } {
  const rules = RULES.pacts;
  const times = alliancePayTimes(state, playerId);
  if (type === 'trade') {
    const count = routesBetween(state, playerId, otherId).length;
    return { gold: count * rules.tradeGoldPerRoute * times, culture: 0, count };
  }
  if (type === 'culture') {
    const count = countTilesInBorders(state, otherId, { test: 'greatWork' });
    return { gold: 0, culture: count * rules.culturePerWork * times, count };
  }
  return { gold: 0, culture: 0, count: 0 };
}

export function explainAlliancePay(state: GameState, playerId: number): AlliancePayLine[] {
  const lines: AlliancePayLine[] = [];
  for (const type of ['trade', 'culture'] as const) {
    const ally = allyBy(state, playerId, type);
    if (ally === undefined) continue;
    const { gold, culture, count } = allianceGain(state, playerId, ally, type);
    if (count === 0) continue;
    const what =
      type === 'trade' ? `${count} ${count === 1 ? 'route' : 'routes'}` : `${count} great ${count === 1 ? 'work' : 'works'}`;
    const word = type === 'trade' ? 'Trade' : 'Culture';
    lines.push({ source: `${word} alliance with the ${seatPeople(state, ally)} · ${what}`, gold, culture });
  }
  return lines;
}

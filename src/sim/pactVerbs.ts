/**
 * The verbs of friendship and alliances (`docs/plans/alliances-2026-12-23.md`),
 * and the one gate of each. The screen greys a button with the sentence the
 * reducer would refuse it with. The register and its readings are in `pacts.ts`.
 */

import { refreshCityDerived } from './cities';
import { hasMetSeat } from './diplomacy';
import { seatPeople } from './leaderData';
import {
  type PactAsk,
  allianceTurn,
  allyBy,
  dropPactProposals,
  openPact,
  pactBetween,
  pactProposal,
} from './pacts';
import { RULES } from './rulesData';
import { bumpEconomy } from './slate';
import { type GameState, playerById } from './state';
import { recomputeVisibilityFor } from './visibility';
import { atWar } from './wars';

const turns = (count: number): string => (count === 1 ? 'one more turn' : `${count} more turns`);

/**
 * Why these two cannot agree on this now, or `null`. The same for both sides,
 * so it is asked when the pact is proposed and again when it is answered.
 */
function pactError(state: GameState, playerId: number, otherId: number, ask: PactAsk): string | null {
  const player = playerById(state, playerId);
  const other = playerById(state, otherId);
  if (!player || !other) return 'There is no such empire';
  if (playerId === otherId) return 'You cannot make a pact with yourself';
  if (player.barbarian === true || other.barbarian === true) return 'Only an empire can make a pact';
  const them = seatPeople(state, otherId);
  if (other.eliminated) return `The ${them} are gone`;
  if (!hasMetSeat(state, playerId, otherId)) return `You have not met the ${them}`;
  if (atWar(state, playerId, otherId)) return `You are at war with the ${them}`;
  const pact = pactBetween(state, playerId, otherId);
  if (ask === 'friendship') {
    if (pact) return `You are already friends with the ${them}`;
    if (player.work?.projection) return 'An empire that is making its Projection has no friends';
    if (other.work?.projection) return `The ${them} are making their Projection, and have no friends`;
    return null;
  }
  if (!pact) return `An alliance needs a friendship with the ${them} first`;
  if (pact.notice !== undefined) return 'This friendship is ending';
  const wait = allianceTurn(pact) - state.turn;
  if (wait > 0) return `You must be friends for ${turns(wait)}`;
  if (pact.alliance === ask) return `You already have this alliance with the ${them}`;
  const mine = allyBy(state, playerId, ask);
  if (mine !== undefined) return `You already hold this alliance with the ${seatPeople(state, mine)}`;
  if (allyBy(state, otherId, ask) !== undefined) return `The ${them} already hold this alliance with another empire`;
  return null;
}

export function proposePactError(state: GameState, playerId: number, otherId: number, ask: PactAsk): string | null {
  const refusal = pactError(state, playerId, otherId, ask);
  if (refusal !== null) return refusal;
  if (pactProposal(state, playerId, otherId)?.ask === ask) return 'You have asked for this already';
  return null;
}

/**
 * Asks. A new question replaces the one this seat already had there. When the
 * other side has asked for the same thing, the two agree at once.
 */
export function proposePactAt(state: GameState, playerId: number, otherId: number, ask: PactAsk): boolean {
  if (pactProposal(state, otherId, playerId)?.ask === ask) {
    agree(state, playerId, otherId, ask);
    return true;
  }
  state.pactProposals = state.pactProposals.filter((row) => row.by !== playerId || row.to !== otherId);
  state.pactProposals.push({ by: playerId, to: otherId, ask, untilTurn: state.turn + RULES.pacts.offerTurns });
  return false;
}

export function answerPactError(state: GameState, playerId: number, byId: number, accept: boolean): string | null {
  const row = pactProposal(state, byId, playerId);
  if (!row) return 'There is no such proposal';
  return accept ? pactError(state, playerId, byId, row.ask) : null;
}

export function answerPactAt(state: GameState, playerId: number, byId: number, accept: boolean): void {
  const { ask } = pactProposal(state, byId, playerId)!;
  if (accept) agree(state, byId, playerId, ask);
  else state.pactProposals = state.pactProposals.filter((row) => row.by !== byId || row.to !== playerId);
}

/** Writes what was agreed, and re-reads the towns and the sight of both empires. */
function agree(state: GameState, x: number, y: number, ask: PactAsk): void {
  const pact = pactBetween(state, x, y) ?? openPact(state, x, y);
  if (ask !== 'friendship') pact.alliance = ask;
  // The Concert of Europe puts an ally's patron bonuses on the list of live
  // effects, so the kept list is stale from this line on.
  bumpEconomy(state);
  dropPactProposals(state, x, y);
  recomputeVisibilityFor(state, [x, y]);
  for (const city of state.cities) if (city.ownerId === x || city.ownerId === y) refreshCityDerived(state, city);
}

export function noticeError(state: GameState, playerId: number, otherId: number, notice: boolean): string | null {
  const pact = pactBetween(state, playerId, otherId);
  if (!pact) return `You are not friends with the ${seatPeople(state, otherId)}`;
  const given = pact.notice?.includes(playerId) === true;
  if (notice && given) return 'You have given notice already';
  if (!notice && !given) return 'You have not given notice';
  return null;
}

/** Gives notice, or takes it back. The friendship ends at the end of its term while either side's notice stands. */
export function setNotice(state: GameState, playerId: number, otherId: number, notice: boolean): void {
  const pact = pactBetween(state, playerId, otherId)!;
  const rest = (pact.notice ?? []).filter((id) => id !== playerId);
  if (notice) rest.push(playerId);
  if (rest.length === 0) delete pact.notice;
  else pact.notice = rest.sort((a, b) => a - b);
}

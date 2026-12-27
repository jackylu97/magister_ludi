/**
 * **How a bot keeps friends** (`docs/plans/alliances-2026-12-23.md`, section 4).
 *
 * Three rules, all on one figure, `warLean`: how close this seat stands to
 * declaring war on the other.
 *
 *   · it agrees to a friendship when it is far from that war and the other is
 *     not far ahead on the Great Work;
 *   · it agrees to an alliance of a type that pays it something;
 *   · it gives notice when it starts to want the war, so the other is warned.
 *
 * It asks for the same things it would agree to, and it asks another bot only
 * when that bot would say yes.
 */

import { allianceGain } from '../sim/alliancePay';
import { greatWorkOpen, greatWorkProgress } from '../sim/greatWork';
import { seatName, seatPeople } from '../sim/leaderData';
import { faithAllianceMultiple, missionPay, missionsOf } from '../sim/missions';
import {
  ALLIANCE_NAME,
  ALLIANCE_TYPES,
  type AllianceType,
  type PactAsk,
  type PactProposal,
  pactBetween,
  pactProposal,
  pactsOf,
  partnerOf,
} from '../sim/pacts';
import { answerPactError, noticeError, proposePactError } from '../sim/pactVerbs';
import { readEmpireRates } from '../sim/readings';
import { RULES } from '../sim/rulesData';
import { alliancePayTimes } from '../sim/statecraft/evaluator';
import { type GameState, type Player, playerById } from '../sim/state';
import { type AiConfig, aiConfigFor } from './aiConfig';
import type { BotDecision } from './decision';
import { hasWarInReach, warLean } from './diplomacy';

/** What an alliance would bring this seat, in yield a turn. Nought is a type it has no use for. */
function allianceWorth(state: GameState, player: Player, other: Player, type: AllianceType, ai: AiConfig): number {
  switch (type) {
    case 'trade':
    case 'culture': {
      const gain = allianceGain(state, player.id, other.id, type);
      return gain.gold + gain.culture;
    }
    case 'learning': {
      const teaches = other.techsResearched.some((tech) => !player.techsResearched.includes(tech));
      return teaches ? ((readEmpireRates(state, player.id).sciencePerTurn ?? 0) * RULES.pacts.learningSciencePercent * alliancePayTimes(state, player.id)) / 100 : 0;
    }
    case 'faith': {
      let paid = 0;
      for (const { city, mission } of missionsOf(state, player.id)) {
        if (city.ownerId !== other.id) continue;
        const pay = missionPay(state, city, mission);
        paid += pay.faith + pay.culture;
      }
      return paid * (faithAllianceMultiple(state, player.id) - 1);
    }
    case 'defence':
      return ai.pacts.defenceWorth;
  }
}

/** Is the other so far ahead on the Great Work that a friendship would hand it the game? */
function leadsTheWork(state: GameState, player: Player, other: Player, ai: AiConfig): boolean {
  if (other.work?.projection) return true;
  if (!greatWorkOpen(state)) return false;
  return greatWorkProgress(state, other.id).stages - greatWorkProgress(state, player.id).stages >= ai.pacts.workLead;
}

/** Why this seat would refuse, in the leader's words, or `null` when it agrees. */
export function pactRefusal(state: GameState, player: Player, other: Player, ask: PactAsk): string | null {
  const ai = aiConfigFor(player.persona, player.id);
  if (leadsTheWork(state, player, other, ai)) return 'You are too close to the Great Work. I will not tie my hands.';
  if (warLean(state, player, other) >= ai.pacts.friendLean) return 'I do not trust you enough for that.';
  if (ask !== 'friendship' && allianceWorth(state, player, other, ask, ai) <= 0) {
    return 'That alliance would bring us nothing.';
  }
  return null;
}

/** This seat's answer to one proposal. */
export function answerPact(state: GameState, player: Player, row: PactProposal): BotDecision {
  const other = playerById(state, row.by)!;
  const refusal = answerPactError(state, player.id, row.by, true) ?? pactRefusal(state, player, other, row.ask);
  const what = row.ask === 'friendship' ? 'friendship' : ALLIANCE_NAME[row.ask];
  return {
    kind: 'deal',
    command: { type: 'answerPact', playerId: player.id, targetId: row.by, accept: refusal === null },
    subject: seatName(state, row.by),
    summary: refusal ?? `Agrees to a ${what} with the ${seatPeople(state, row.by)}.`,
    candidates: [],
  };
}

/** The next thing this seat wants to say about its friendships, or `null`. */
export function pactDecision(state: GameState, player: Player, rivals: readonly Player[]): BotDecision | null {
  const asked = state.pactProposals.find((row) => row.to === player.id);
  if (asked) return answerPact(state, player, asked);
  const ai = aiConfigFor(player.persona, player.id);

  for (const pact of pactsOf(state, player.id)) {
    const other = playerById(state, partnerOf(pact, player.id))!;
    if (noticeError(state, player.id, other.id, true) !== null) continue;
    const wantsWar = warLean(state, player, other) >= ai.pacts.noticeLean && hasWarInReach(state, player, other, ai);
    if (!wantsWar && !leadsTheWork(state, player, other, ai)) continue;
    return {
      kind: 'deal',
      command: { type: 'noticePact', playerId: player.id, targetId: other.id, notice: true },
      subject: seatName(state, other.id),
      summary: `Gives the ${seatPeople(state, other.id)} notice that their friendship will end.`,
      candidates: [],
    };
  }

  const every = Math.max(1, ai.pacts.askEveryTurns);
  for (const other of rivals) {
    if ((state.turn + player.id + other.id) % every !== 0 || pactProposal(state, player.id, other.id)) continue;
    const asks: PactAsk[] =
      pactBetween(state, player.id, other.id) === undefined
        ? ['friendship']
        : ALLIANCE_TYPES.map((type) => ({ type, worth: allianceWorth(state, player, other, type, ai) }))
            .filter((row) => row.worth > 0)
            .sort((a, b) => b.worth - a.worth)
            .map((row) => row.type);
    // A pair that has an alliance keeps it. Changing it every few turns would
    // only fill the other side's table.
    if (pactBetween(state, player.id, other.id)?.alliance !== undefined) continue;
    for (const ask of asks) {
      if (proposePactError(state, player.id, other.id, ask) !== null) continue;
      if (pactRefusal(state, player, other, ask) !== null) continue;
      if (!other.isHuman && pactRefusal(state, other, player, ask) !== null) continue;
      const what = ask === 'friendship' ? 'friendship' : `a ${ALLIANCE_NAME[ask]}`;
      return {
        kind: 'deal',
        command: { type: 'proposePact', playerId: player.id, targetId: other.id, ask },
        subject: seatName(state, other.id),
        summary: `Offers ${what} to the ${seatPeople(state, other.id)}.`,
        candidates: [],
      };
    }
  }
  return null;
}

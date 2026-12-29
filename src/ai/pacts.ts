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
  areFriends,
  pactBetween,
  pactProposal,
  pactsOf,
  partnerOf,
} from '../sim/pacts';
import { answerPactError, noticeError, proposePactError } from '../sim/pactVerbs';
import { readEmpireRates } from '../sim/readings';
import { RULES } from '../sim/rulesData';
import { explainTechCost, foldTechCost, researchPlan } from '../sim/tech';
import { declareWarError } from '../sim/diplomacy';
import { type GameState, type Player, bankedTowardTech, playerById, realPlayers } from '../sim/state';
import { highestAge } from '../sim/techData';
import { atWar } from '../sim/wars';
import { type AiConfig, aiConfigFor } from './aiConfig';
import type { BotDecision } from './decision';
import { canMarchOn, declarationLean, hasWarInReach, marchingStrength, warLean } from './diplomacy';
import { type Voice, turnsLeft, yieldWeight } from './prices';

/**
 * **What an alliance would bring this seat**, in points a turn. Yields are
 * weighed by the seat's own sheet for its age (`yieldWeight`), so gold, culture,
 * science and faith compare as they do in its other decisions. The sheet, and
 * not the live prices, because each side also asks what the other would answer.
 */
export function allianceWorth(state: GameState, player: Player, other: Player, type: AllianceType, ai: AiConfig): number {
  const age = highestAge(player.techsResearched);
  const points = (voice: Voice, amount: number): number => amount * yieldWeight(ai, voice, age);
  switch (type) {
    case 'trade':
    case 'culture': {
      const gain = allianceGain(state, player.id, other.id, type);
      return points('gold', gain.gold) + points('culture', gain.culture);
    }
    case 'learning': {
      // Pacts renew unless someone gives notice. Count one term and only the
      // research the seat can finish while it has the discount.
      const pact = pactBetween(state, player.id, other.id);
      const term = pact?.notice === undefined ? RULES.pacts.friendshipTurns : pact.untilTurn - state.turn;
      const turns = Math.min(term, turnsLeft(ai, state.turn));
      if (turns <= 0) return 0;
      const rate = readEmpireRates(state, player.id).sciencePerTurn ?? 0;
      let budget = rate * turns;
      let saved = 0;
      for (const tech of researchPlan(player)) {
        const cost = foldTechCost(explainTechCost(state, player, tech, null));
        const price = other.techsResearched.includes(tech)
          ? foldTechCost(explainTechCost(state, player, tech, other.id))
          : cost;
        budget += bankedTowardTech(player, tech) - price;
        if (budget < 0) break;
        saved += cost - price;
      }
      return points('science', saved / turns);
    }
    case 'faith': {
      let worth = 0;
      for (const { city, mission } of missionsOf(state, player.id)) {
        if (city.ownerId !== other.id) continue;
        const pay = missionPay(state, city, mission);
        worth += points('faith', pay.faith) + points('culture', pay.culture);
      }
      return worth * (faithAllianceMultiple(state, player.id) - 1);
    }
    case 'defence':
      return defenceWorth(state, player, other, ai);
  }
}

/**
 * **What a defence alliance is worth**: the help it is likely to bring, less the
 * wars it is likely to bring.
 *
 * The ally joins only a war that a third empire declares. So for each third
 * empire:
 *
 *   - **help**: how near it stands to declaring on this seat, times the ally's
 *     army that could march on it, and no more than it could march itself. An
 *     ally with no way there helps with nothing;
 *   - **cost**: how near it stands to declaring on the ally, times the army this
 *     seat would then face, if that army can reach this seat. A war this seat
 *     wants anyway costs nothing.
 *
 * Strength is weighed as every soldier is (`weights.military`).
 */
function defenceWorth(state: GameState, player: Player, other: Player, ai: AiConfig): number {
  let worth = 0;
  for (const third of realPlayers(state)) {
    if (third.id === player.id || third.id === other.id || third.eliminated) continue;
    const theirs = aiConfigFor(third.persona, third.id);
    const reachesUs = hasWarInReach(state, third, player, theirs);
    if (reachesUs && !atWar(state, third.id, player.id) && !areFriends(state, third.id, other.id)) {
      const danger = declarationLean(state, third, player);
      if (danger > 0 && canMarchOn(state, other, third)) {
        worth += danger * Math.min(marchingStrength(state, other), marchingStrength(state, third));
      }
    }
    // Only a war this seat could declare itself would draw it in.
    if (atWar(state, third.id, other.id) || declareWarError(state, player.id, third.id) !== null) continue;
    if (!hasWarInReach(state, third, other, theirs)) continue;
    const called = declarationLean(state, third, other);
    if (called <= 0 || !reachesUs) continue;
    const unwanted = 1 - Math.min(1, declarationLean(state, player, third));
    worth -= called * unwanted * marchingStrength(state, third);
  }
  return worth * ai.weights.military;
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

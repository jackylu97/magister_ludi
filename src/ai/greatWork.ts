/** Endgame choices share the simulation's prices, contribution lines and refusal checks. */
import { seatName } from '../sim/leaderData';
import { openCommissions } from '../sim/statecraft/draft';
import { orderDef } from '../sim/statecraftData';
import type { AiConfig } from './aiConfig';
import { mustStopProjection } from './diplomacy';
import { acceptableQueue } from './queue';
import { type BotCandidate, type BotDecision, type ValueTerm, foldTerms } from './decision';
import type { Command } from '../sim/commands';
import { type GameState, type Player, type QueueItem, type Unit, capitalCityOf, citiesOf, cityById, realPlayers } from '../sim/state';
import { GREAT_WORK, WORK_BOON_IDS, WORK_BOONS, type WorkYield } from '../sim/greatWorkData';
import { greatWorkOpen, greatWorkProgress, greatWorkYield, greatWorkBoonError, greatWorkPurchaseError, affordableGreatWorkPoints, projectionError, explainGreatWorkContribution, foldGreatWorkContribution } from '../sim/greatWork';
import { bestMeleeFor, draftCompletionHammers } from '../sim/cities';
import { readCity, readEmpireRates } from '../sim/readings';
import { foldCity } from '../sim/yields/town';
import { spendableGold } from '../sim/statecraft/evaluator';
import { explainTechCost, foldTechCost, researchError } from '../sim/tech';
import { techDef, type TechId } from '../sim/techData';
import { isFieldSoldier, unitDef } from '../sim/unitData';
import { getTileAt, mapRange, tileHex, wrappedDistance } from '../sim/map';
import { findPath, canStopOn, moveProfile } from '../sim/pathfind';
import { isVisibleTo } from '../sim/visibility';
import { atWar } from '../sim/wars';
import { declareWarError } from '../sim/diplomacy';
import { technologyOfferError } from '../sim/researchOffers';

interface Choice { label: string; command: Command; terms: ValueTerm[]; focus?: { col: number; row: number } }
function choose(state: GameState, player: Player, kind: BotDecision['kind'], summary: string, choices: Choice[]): BotDecision | null {
  if (choices.length === 0) return null;
  const candidates: BotCandidate[] = choices.map(choice => ({ label: choice.label, terms: choice.terms, score: foldTerms(choice.terms), chosen: false }));
  let best = 0;
  for (let i = 1; i < choices.length; i++) if (candidates[i]!.score > candidates[best]!.score) best = i;
  candidates[best]!.chosen = true;
  return { kind, command: choices[best]!.command, subject: seatName(state, player.id), summary, candidates, focus: choices[best]!.focus };
}

/** These choices are urgent and cheap. They do not calculate city yields. */
export function greatWorkChoice(state: GameState, player: Player, ai: AiConfig): BotDecision | null {
  if (!greatWorkOpen(state)) return null;
  const offer = player.techOffers?.[0];
  if (offer) return choose(state, player, 'research', 'Choose a free technology from the offer.', offer.options.flatMap((id, optionIndex) =>
    technologyOfferError(player, optionIndex) === null ? [{ label: techDef(id).name,
      command: { type: 'chooseTechnologyOffer' as const, playerId: player.id, optionIndex },
      terms: [{ label: 'research cost saved', value: foldTechCost(explainTechCost(state, player, id)) }],
    }] : []));
  const progress = greatWorkProgress(state, player.id);
  if (progress.pendingBoons > 0) {
    if (player.researching === null && progress.beads < ai.greatWork.beadsWanted) {
      const research = greatWorkResearch(state, player, ai);
      if (research) return research;
    }
    const towns = citiesOf(state, player.id);
    const repeatedElementGoal = openCommissions(player.statecraft).some(id => orderDef(id).commission?.goals.some(goal => goal.kind === 'reached' && goal.figure === 'sameElementStages'));
    const choices: Choice[] = [];
    for (const id of WORK_BOON_IDS) {
      const element = WORK_BOONS[id].element;
      if (greatWorkBoonError(state, player.id, element) !== null) continue;
      let amount = 1;
      if (element === 'earth') amount = towns.reduce((sum, city) => sum + draftCompletionHammers(state, city), 0);
      if (element === 'water') amount = player.researching === null ? 0 : Math.max(0, foldTechCost(explainTechCost(state, player, player.researching)) - player.sciencePool);
      if (element === 'wood') amount = towns.length;
      if (element === 'metal') { const type = bestMeleeFor(state, player.id); amount = type === null ? 0 : unitDef(type).combatStrength; }
      if (element === 'fire') amount = realPlayers(state).filter(other => atWar(state, player.id, other.id)).length;
      const terms: ValueTerm[] = [{ label: `${element} reward`, value: amount * ai.greatWork.boons[element] }];
      if (repeatedElementGoal && progress.beads < ai.greatWork.beadsWanted && progress.boons.filter(boon => boon.element === element).length === 1) {
        terms.push({ label: 'repeat an element for the Royal Art goal', value: ai.greatWork.repeatedElementBonus });
      }
      choices.push({ label: element, command: { type: 'chooseGreatWorkBoon', playerId: player.id, element }, terms });
    }
    return choose(state, player, 'draft', 'Choose the boon with the most useful immediate reward.', choices);
  }
  if (progress.stages === GREAT_WORK.stages.length && !progress.projection) {
    return choose(state, player, 'build', 'Begin Projection in the best defended city.', citiesOf(state, player.id).flatMap(city => {
      if (projectionError(state, player.id, city.id) !== null) return [];
      const centre = getTileAt(state.map, city.col, city.row)!;
      const terms: ValueTerm[] = [{ label: 'city population', value: city.population * ai.greatWork.projectionPopulation }];
      for (const unit of state.units) {
        if (!isFieldSoldier(unitDef(unit.type))) continue;
        const friendly = unit.ownerId === player.id;
        if (!friendly && (!atWar(state, player.id, unit.ownerId) || !isVisibleTo(state, player.id, unit.col, unit.row))) continue;
        const tile = getTileAt(state.map, unit.col, unit.row)!;
        const distance = wrappedDistance(state.map, tileHex(centre), tileHex(tile));
        if (distance > ai.greatWork.projectionThreatRadius) continue;
        terms.push({ label: friendly ? 'nearby defender' : 'nearby enemy',
          value: unitDef(unit.type).combatStrength / (1 + distance) * (friendly ? ai.greatWork.projectionFriendlyStrength : -ai.greatWork.projectionEnemyStrength) });
      }
      return [{ label: city.name, command: { type: 'beginProjection' as const, playerId: player.id, cityId: city.id }, terms, focus: city }];
    }));
  }
  return null;
}

/**
 * Keep research available for beads instead of sending all science into the
 * bar. Projection needs no beads, but each bead adds to the points a seat
 * makes, so the bot still wants `greatWork.beadsWanted` of them.
 */
export function greatWorkResearch(state: GameState, player: Player, ai: AiConfig): BotDecision | null {
  if (!greatWorkOpen(state) || player.beads.length >= ai.greatWork.beadsWanted) return null;
  const goal: TechId = player.techsResearched.includes(GREAT_WORK.openingTech) ? 'multiplication' : GREAT_WORK.openingTech;
  if (player.researching === goal || player.researchQueue?.includes(goal) || researchError(state, player.id, goal) !== null) return null;
  return choose(state, player, 'research', 'Research a bead for the Great Work.', [{ label: techDef(goal).name,
    command: { type: 'chooseResearch', playerId: player.id, techId: goal, queue: 'replace' },
    terms: [{ label: 'beads still wanted', value: ai.greatWork.beadsWanted - player.beads.length }],
  }]);
}

export function greatWorkSpending(state: GameState, player: Player, ai: AiConfig): BotDecision | null {
  if (!greatWorkOpen(state)) return null;
  const progress = greatWorkProgress(state, player.id);
  const remaining = progress.totalPoints - progress.points;
  const capital = capitalCityOf(state, player.id);
  if (remaining <= 0 || !capital) return null;
  return choose(state, player, 'purchase', 'Buy Great Work points while keeping the configured reserve.', (['gold', 'faith'] as const).flatMap(currency => {
    const funds = currency === 'gold' ? spendableGold(state, player.id) : player.faithPool;
    const reserve = currency === 'gold' ? Math.max(0, -(readEmpireRates(state, player.id).goldPerTurn ?? 0)) * ai.greatWork.upkeepReserveTurns : 0;
    const points = affordableGreatWorkPoints(state, player.id, currency, Math.max(0, funds - reserve));
    if (greatWorkPurchaseError(state, player.id, capital.id, points, currency) !== null) return [];
    return [{ label: currency, command: { type: 'buyGreatWorkPoints' as const, playerId: player.id, cityId: capital.id, points, currency },
      terms: [{ label: 'points bought', value: points }] }];
  }));
}

/** Run in the economic phase. No contribution search runs inside unit tactics. */
export function greatWorkFunding(state: GameState, player: Player, ai: AiConfig): BotDecision | null {
  if (!greatWorkOpen(state)) return null;
  const progress = greatWorkProgress(state, player.id);
  for (const city of citiesOf(state, player.id)) {
    if (city.puppet === true) continue;
    const front = city.queue[0];
    const current = greatWorkYield(front);
    // Every command below sends the whole queue again, so a row the town can no longer
    // start (a mounted unit after its horses were lost) would refuse the command.
    const ordinary = acceptableQueue(state, player, city, city.queue.filter(item => greatWorkYield(item) === undefined));
    if (progress.stages === GREAT_WORK.stages.length) {
      if (current !== undefined) return choose(state, player, 'build', 'The stages are complete. Resume ordinary production.', [{ label: city.name,
        command: { type: 'setCityProduction', playerId: player.id, cityId: city.id, queue: ordinary }, terms: [{ label: 'completed stages', value: progress.stages }] }]);
      continue;
    }
    const gross = foldCity(state, city, [], null, readCity(state, city));
    const choices: Choice[] = (['production', 'science', 'culture'] as WorkYield[]).map(workYield => {
      const item: QueueItem = { kind: 'project', id: 'greatWork', workYield };
      const terms: ValueTerm[] = [{ label: 'points each turn', value: foldGreatWorkContribution(explainGreatWorkContribution(state, city, gross, item)) }];
      if (workYield !== 'production') terms.push({ label: 'production paused', value: -gross.production * ai.greatWork.productionOpportunityCost });
      if (workYield === 'science' && progress.beads < ai.greatWork.beadsWanted) terms.push({ label: 'science reserved for beads', value: -gross.science * ai.greatWork.missingBeadsScienceCost });
      return { label: workYield, command: { type: 'setCityProduction', playerId: player.id, cityId: city.id, queue: [item, ...ordinary] }, terms };
    });
    const decision = choose(state, player, 'build', `${city.name} sends its most useful yield to the Great Work.`, choices)!;
    const chosen = decision.candidates.find(candidate => candidate.chosen)!;
    if (chosen.score <= 0 || chosen.label === current) continue;
    const running = decision.candidates.find(candidate => candidate.label === current);
    if (running && chosen.score <= running.score * ai.greatWork.switchMargin) continue;
    return decision;
  }
  return null;
}

export function projectionWar(state: GameState, player: Player, ai: AiConfig): BotDecision | null {
  return choose(state, player, 'war', 'A rival is completing Projection. Open a war so the army can stop it.', realPlayers(state).flatMap(enemy => {
    const projection = enemy.work?.projection;
    if (!projection || declareWarError(state, player.id, enemy.id) !== null) return [];
    if (!mustStopProjection(player, enemy)) return [];
    return [{ label: seatName(state, enemy.id), command: { type: 'declareWar' as const, playerId: player.id, targetId: enemy.id },
      terms: [{ label: 'rival Projection', value: ai.greatWork.rivalProjectionPriority / Math.max(1, projection.endsTurn - state.turn) }] }];
  }));
}

/** Return a legal position around our Projection, or hold once already in its defence area. */
export function projectionDefence(state: GameState, player: Player, unit: Unit, ai: AiConfig): { col: number; row: number } | 'hold' | null {
  const projection = player.work?.projection;
  if (!projection || realPlayers(state).some(other => other.id !== player.id && other.work?.projection && other.work.projection.endsTurn <= projection.endsTurn)) return null;
  const city = cityById(state, projection.cityId);
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!city || !here) return null;
  const centre = getTileAt(state.map, city.col, city.row)!;
  const radius = ai.greatWork.defenceRadius;
  if (wrappedDistance(state.map, tileHex(here), tileHex(centre)) <= radius) return 'hold';
  const mover = moveProfile(state, unit);
  const options = mapRange(state.map, tileHex(centre), radius).filter(tile => canStopOn(state, unit, tile, mover));
  options.sort((a, b) => wrappedDistance(state.map, tileHex(here), tileHex(a)) - wrappedDistance(state.map, tileHex(here), tileHex(b)));
  for (const tile of options.slice(0, ai.search.pathProbes)) if (findPath(state, unit, tile) !== null) return { col: tile.col, row: tile.row };
  return null;
}

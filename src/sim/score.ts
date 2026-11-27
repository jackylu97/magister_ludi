import { standingCardCombatLines } from './statecraft/evaluator';
import { rankStrengthLines } from './ranks';
import { isCombatant, unitDef } from './unitData';
import { BUILDING_IDS, buildingDef, type BuildingId } from './buildingData';
import { IN_PLAY_METERS, type InPlayMeter, foldDeckLedger, foldInPlayMeters } from './ledgerFold';
import { CITY_YIELD_KEYS, type CityYieldKey } from './resourceData';
import { RULES } from './rulesData';
import { citiesOf, playerById, wondersHeldBy, type GameState } from './state';
import { highestAge } from './techData';

/**
 * What a "Cards in play" line of the score counts: one of the six yields, or
 * renown, happiness or authority (the ruling of 2026-11-26). The marker on a
 * score line that the Standings group under "Cards in play".
 */
export type ScoreVoice = CityYieldKey | InPlayMeter;

/** True for a voice that is one of the six yields, which have a glyph each. */
export function isYieldVoice(voice: ScoreVoice): voice is CityYieldKey {
  return (CITY_YIELD_KEYS as readonly string[]).includes(voice);
}

/**
 * One line of a score: what it counts, how many, what one is worth, and the
 * product.
 *
 * `label` carries **no figure** — hard rule 7, and the reason the count and the
 * weight are their own fields: the sheet prints them in the ledger's own tabular
 * columns ("Towns held · 7 · ×12 · 84"), where a number belongs, rather than in
 * a sentence, where it does not.
 */
export interface ScoreLine {
  /** What was counted, in a first-time player's words. */
  label: string;
  /** How many of it there are. Zero is a real answer and still prints. */
  count: number;
  /** What one is worth — a figure off `rules.score` and never off this file. */
  weight: number;
  /** `count × weight`, floored. The only arithmetic on a line. */
  value: number;
  /**
   * The voice, on the nine lines the sources in play paid and on nothing else:
   * the six yields, then renown, happiness and authority (schema 270).
   *
   * A **marker**, so the sheet's "Cards in play" group can find those nine
   * without reading their labels — a label is words, and words are the one
   * thing on this list that is allowed to be rewritten. `isYieldVoice` tells
   * the six yields from the three others.
   */
  voice?: ScoreVoice;
}

/**
 * The wonder that ends the game, off its own marker.
 *
 * `undefined` is a table with no closing wonder in it, which is not a state any
 * shipped build is in — and is still answered rather than thrown over, because a
 * score is read on a screen and a screen that throws is worse than a score with
 * one line missing.
 */
export function opusBuildingId(): BuildingId | undefined {
  return BUILDING_IDS.find((id) => buildingDef(id).endsTheGame === true);
}

/** `count × weight`, with the count taken as whole. */
function line(label: string, count: number, weight: number): ScoreLine {
  const whole = Math.floor(count);
  return { label, count: whole, weight, value: Math.floor(whole * weight) };
}

/** The voice's own word, capitalised for the head of a label. */
function voiceLabel(key: string): string {
  return `${key.charAt(0).toUpperCase()}${key.slice(1)} from cards in play`;
}

/** Each military unit contributes the strength it can use in every fight. */
export function standingArmyStrength(state: GameState, playerId: number): number {
  let total = 0;
  for (const line of explainStandingArmy(state, playerId)) total += line.amount;
  return total;
}

/** One part of the army reading: a unit's base strength, a rank, or a card line. */
export interface ArmyStrengthLine {
  part: 'base' | 'rank' | 'card';
  amount: number;
}

/**
 * The army reading as a list, so the wager pages can show its three parts.
 * `standingArmyStrength` is the sum of this list, taken in the list's order,
 * which is the order the reading always added in: each unit's base strength,
 * then its rank, then its card lines.
 */
export function explainStandingArmy(state: GameState, playerId: number): ArmyStrengthLine[] {
  const lines: ArmyStrengthLine[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const def = unitDef(unit.type);
    if (!isCombatant(def)) continue;
    lines.push({ part: 'base', amount: def.combatStrength });
    for (const rank of rankStrengthLines(unit)) lines.push({ part: 'rank', amount: rank.amount });
    for (const line of standingCardCombatLines(state, unit)) lines.push({ part: 'card', amount: line.amount });
  }
  return lines;
}

/** Both counts survive the removal of the unit or camp from the board. */
export function rivalUnitsAndCampsDefeated(state: GameState, playerId: number): number {
  const player = playerById(state, playerId);
  return (player?.unitsKilled ?? 0) + (player?.campsCleared ?? 0);
}

/** Calibration can reprice a saved army and defeat count with the score sheet's rounding. */
export function militaryScoreLines(defeats: number, army: number, weights: { perDefeat: number; perArmyStrength: number }): ScoreLine[] {
  return [
    line('Rival units and camps defeated', defeats, weights.perDefeat),
    line('Army strength', army, weights.perArmyStrength),
  ];
}

/** Score each empire result and each lifetime yield separately so the score
 * sheet can show how every point was earned. Candidate weights let bot
 * calibration use the same calculation as the score sheet. */
export function explainScore(
  state: GameState,
  playerId: number,
  proposedWeights?: { perDefeat: number; perArmyStrength: number },
): ScoreLine[] {
  const setup = state.wagerBook?.setup;
  proposedWeights ??= setup?.mode === 'calibrated' ? setup.calibration.weights : undefined;
  const rules = RULES.score;
  const player = playerById(state, playerId);
  const towns = citiesOf(state, playerId);
  let citizens = 0;
  for (const town of towns) citizens += town.population;

  const opus = opusBuildingId();
  // **The stones, not a claim register.** The Opus is a once-per-empire culture
  // row rather than a `wonder: true` one (`data/buildings.json`), so
  // `claimWonder` never writes it into `GameState.wonders` and there is no
  // history of who raised it to read. So the line follows the stones, which is
  // the rule every other building's pay already follows — and the close itself
  // is unaffected either way: `state.winnerId` is the *builder*, written once
  // by `closeTheGreatWork` and never moved by a conquest afterwards.
  const holdsTheOpus =
    opus !== undefined && towns.some((town) => town.buildings.includes(opus));

  const lines: ScoreLine[] = [
    line('Towns held', towns.length, rules.perTown),
    line('Citizens', citizens, rules.perCitizen),
    line('Technologies', player?.techsResearched.length ?? 0, rules.perTechnology),
    line('Wonders raised or held', wondersHeldBy(state, playerId), rules.perWonder),
    line('Great people called', player?.greatPeopleRecruited ?? 0, rules.perGreatPerson),
    line('Towns taken by force', player?.citiesCaptured ?? 0, rules.perTownTaken),
    line('The age reached', highestAge(player?.techsResearched ?? []), rules.perAge),
    line(
      opus === undefined ? 'The great work' : buildingDef(opus).name,
      holdsTheOpus ? 1 : 0,
      rules.theOpus,
    ),
  ];

  // Calibration can price the two new readings before their weights enter the rules.
  if (proposedWeights) {
    lines.push(...militaryScoreLines(rivalUnitsAndCampsDefeated(state, playerId), standingArmyStrength(state, playerId), proposedWeights));
  }
  const tally = foldDeckLedger([
    ...(player?.statecraft.yieldTallies ?? []),
    ...(player?.statecraft.inPlayYieldTallies ?? []),
  ]);
  for (const key of CITY_YIELD_KEYS) {
    lines.push({
      ...line(voiceLabel(key), tally[key], rules.perDeckYield[key]),
      voice: key,
    });
  }
  // **Renown, happiness and authority from the same sources** (the ruling of
  // 2026-11-26), lifetime sums like the six above: renown a point at a time,
  // happiness and authority a point for each turn it was held
  // (`PlayerStatecraft.inPlayMeterTallies`, written by `recordDeckTally`).
  const meters = foldInPlayMeters(player?.statecraft.inPlayMeterTallies ?? []);
  for (const key of IN_PLAY_METERS) {
    lines.push({
      ...line(voiceLabel(key), meters[key], rules.perInPlayMeter[key]),
      voice: key,
    });
  }
  return lines;
}

/** The one sum of that list, and the only figure the sheet prints at its foot. */
export function foldScore(lines: readonly ScoreLine[]): number {
  let total = 0;
  for (const entry of lines) total += entry.value;
  return total;
}

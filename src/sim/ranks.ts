/**
 * **Unit ranks** (batch WC3, `docs/flags.md` (rrrrrr) part 3).
 *
 * A unit earns experience by fighting, and at fixed amounts of experience it
 * holds a rank: Veteran, then Elite. Each rank is worth a flat amount of combat
 * strength, as one labelled line on the combat ledger (`planCombat`,
 * `combat.ts`) on whichever side the unit fights. A rank does nothing else by
 * itself: no choices, no extra health, no extra movement (the user's ruling).
 * Cards may read it (Dominion batch D2): The Tagmata's strength, The Keshik's
 * movement, The Soldiers' Purse's upkeep, The Fabricae's town scope and The
 * Varangian Guard's second attack all ask `holdsRank` or `ranksHeld` below.
 *
 * The strength is flat rather than a share of the unit's own strength (the
 * user, 2026-10-14). The damage curve reads the difference between two
 * strengths, so a flat edge is worth the same in every age, where a share of
 * base strength would grow with each age's roster.
 *
 * Where each part of the rule lives:
 *
 *   · **the record** is `Unit.experience` (`state.ts`), absent until a unit's
 *     first award. `writeExperience` below is its only writer. Three functions
 *     call it, one for each way a unit gains experience: `awardExperience` for a
 *     fight (called by `applyCombat` alone), `grantExperience` for a card that
 *     hands out experience (a drill at the end of a turn, or the experience a
 *     unit is gained with), and `raiseToRank` for a card that makes a unit a
 *     given rank (The Armed Colony). All of this is pinned by a source test
 *     (`test/sim/ranks.test.ts`).
 *   · **the rank** is read from the experience every time (`rankOf`) and never
 *     stored.
 *   · **the moment a rank is earned** (Dominion batch D1): each of the three
 *     functions returns the ranks the raise reached, lowest first, and every
 *     caller passes that list to `settleRanksEarned` (`cities.ts`). That function
 *     keeps the lifetime record, counts the tally and pays the cards that pay
 *     when a unit earns a rank. This module cannot do it itself, because the
 *     cards live in modules that import this one.
 *   · **the strength line** is `rankStrengthLines`, which `planCombat` reads for
 *     the attacker and for a defending unit, so the forecast and the fight agree.
 *
 * What a fight pays, decided by `experienceAfter`:
 *
 *   · `survive` (1) to each side that lives through it, or `kill` (2) instead
 *     to a side that destroyed the unit it fought. Attacking and defending are
 *     paid alike, and a ranged attacker that takes no counter-blow has still
 *     survived a fight.
 *   · **The barbarian cap.** A fight with the barbarians can raise experience up
 *     to the threshold of `barbarianCap` (Veteran) and no further, and a unit
 *     already at or past it gains nothing from one. So a camp that keeps
 *     respawning cannot be farmed for an Elite army. Fights with empires have no
 *     cap, so a Veteran made on barbarians goes on to Elite against an empire.
 *   · **Barbarian units earn nothing.** The wild has no veterans, so its raiders
 *     and camp guards do not grow stronger the longer they survive.
 *   · A town never earns experience. Which blows count as a fight at all (a
 *     blow at a fighting unit, or at a town whose walls still stand) is decided
 *     where the fight is resolved, in `applyCombat`.
 *
 * What a card pays, since Dominion batch D1:
 *
 *   · a card's experience is not a fight, so the barbarian cap does not apply
 *     to it;
 *   · only an empire's fighting units earn it. A civilian (a settler, a worker,
 *     a great person) and a barbarian unit earn nothing from a card, as they
 *     earn nothing from a fight. Without this rule a card that pays when a unit
 *     earns a rank would pay for a worker standing in a town.
 *
 * Experience stays with the unit. An automatic upgrade changes its type in place
 * (`applyUpgrade`, `tech.ts`), and a change of owner (`captureUnit`, `state.ts`)
 * changes only the owner, so neither touches it.
 *
 * Since Dominion batch D8, **an empire's law may stop its units earning any
 * experience** (The Servian Reforms, the `noExperience` rule). The fight's
 * award and the card's two entry points all ask it first (`lawForbids`), so
 * nothing raises a unit's experience while the law holds. What the unit had
 * already earned is kept.
 *
 * Over the rule book, the unit table, the slate's clock and `state.ts`:
 * `combat.ts`, the renderer and the interface all read it, and it imports none
 * of them. Since D8 it asks the evaluator one question, the `noExperience`
 * rule, through a function-level cycle: nothing is read from the evaluator
 * while the modules load.
 */

import { type RankId, RULES } from './rulesData';
import { bumpEconomy } from './slate';
import { type GameState, isBarbarian } from './state';
import { type UnitTypeId, isCombatant, unitDef } from './unitData';
// Straight from the evaluator rather than through the `statecraft.ts` index, a
// function-level cycle (the evaluator grants experience through this file).
import { cardBehaviorRule, cardRulePercent, foldCardRulePercent } from './statecraft/evaluator';

export type { RankId } from './rulesData';

/** Every figure of the rule. See `RankRules`. */
const RANKS = RULES.combat.ranks;

/**
 * The ranks, lowest first. Appended to, never reordered: the renderer hashes a
 * rank's index into the piece fingerprint, and the art draws one mark per id.
 */
export const RANK_IDS: readonly RankId[] = ['veteran', 'elite'];

/**
 * What each rank is called on every surface: the forecast's strength line, the
 * unit panel, the garrison row's hover and the Compendium.
 */
const RANK_NAMES: Record<RankId, string> = {
  veteran: 'Veteran',
  elite: 'Elite',
};

/** The shape every reading here needs: a piece and whatever it has earned. */
interface ExperiencedUnit {
  experience?: number;
}

/** The shape a card's grant needs: a piece, whose it is, and what it is. */
interface DrilledUnit extends ExperiencedUnit {
  ownerId: number;
  type: UnitTypeId;
}

/** A rank's name, as the player reads it. */
export function rankName(id: RankId): string {
  return RANK_NAMES[id];
}

/** The experience at which a unit holds this rank. */
export function rankThreshold(id: RankId): number {
  return RANKS.ladder[id].experience;
}

/** The flat combat strength this rank adds, in total. */
export function rankStrength(id: RankId): number {
  return RANKS.ladder[id].strength;
}

/** The experience a unit has earned. Nothing for a unit that has never fought. */
export function experienceOf(unit: ExperiencedUnit): number {
  return unit.experience ?? 0;
}

/**
 * The rank this much experience holds: the highest rank whose threshold it
 * reaches, or `null` below the first.
 */
export function rankFor(experience: number): RankId | null {
  let held: RankId | null = null;
  for (const id of RANK_IDS) {
    if (experience >= rankThreshold(id)) held = id;
  }
  return held;
}

/** The rank a unit holds, read from its experience. Never stored. */
export function rankOf(unit: ExperiencedUnit): RankId | null {
  return rankFor(experienceOf(unit));
}

/**
 * Does this unit hold at least this rank? An Elite holds Veteran too, so The
 * Tagmata's "Veteran and Elite units" is `holdsRank(unit, 'veteran')`.
 */
export function holdsRank(unit: ExperiencedUnit, rank: RankId): boolean {
  return experienceOf(unit) >= rankThreshold(rank);
}

/**
 * How many ranks this unit holds, counting up the ladder: none, one for a
 * Veteran, two for an Elite. The Soldiers' Purse takes its coin off once for
 * each (Dominion batch D2).
 */
export function ranksHeld(unit: ExperiencedUnit): number {
  let held = 0;
  for (const id of RANK_IDS) {
    if (holdsRank(unit, id)) held += 1;
  }
  return held;
}

/**
 * The next rank this unit can reach, or `null` when it holds the highest one.
 * The unit panel reads it to show how far the unit is from its next rank.
 */
export function nextRankOf(unit: ExperiencedUnit): RankId | null {
  const experience = experienceOf(unit);
  for (const id of RANK_IDS) {
    if (experience < rankThreshold(id)) return id;
  }
  return null;
}

/**
 * **The strength line a unit's rank adds to a fight**: one line, labelled with
 * the rank's name, or nothing for a unit without a rank.
 *
 * One line rather than one per rank climbed, because the ruling is that each
 * rank is one flat strength line: an Elite unit prints "Elite +6", never
 * "Veteran +3" beside "Elite +3". The shape is `CombatStrengthLine`'s, written
 * out here because `combat.ts` imports this module and not the other way round.
 */
export function rankStrengthLines(unit: ExperiencedUnit): { source: string; amount: number }[] {
  const rank = rankOf(unit);
  if (rank === null) return [];
  const amount = rankStrength(rank);
  if (amount === 0) return [];
  return [{ source: rankName(rank), amount }];
}

/** What a unit did in one fight, as far as experience is concerned. */
type ExperienceEvent = 'survived' | 'kill';

/**
 * **The experience a unit holds after one more fight**: the pure arithmetic of
 * the award, with the barbarian cap applied.
 *
 * `vsWild` is true when the other side of the fight was the barbarians. Such a
 * fight raises experience up to the cap rank's threshold and no further, and
 * leaves a unit already at or past that threshold exactly where it was, so a
 * barbarian fight can never take experience down either.
 *
 * `percent` is what the owner's law adds to the amount (`gainPercent`). It is
 * applied before the cap, so the cap holds under any law.
 */
export function experienceAfter(current: number, event: ExperienceEvent, vsWild: boolean, percent = 0): number {
  const gained = scaledGain(event === 'kill' ? RANKS.kill : RANKS.survive, percent);
  const next = current + gained;
  if (!vsWild) return next;
  const cap = rankThreshold(RANKS.barbarianCap);
  if (current >= cap) return current;
  return Math.min(next, cap);
}

/**
 * The ranks a unit reaches by going from `before` experience to `after`, lowest
 * first. Empty when the change crosses no threshold, and always empty when
 * experience falls (which nothing in the game does).
 */
export function ranksReached(before: number, after: number): RankId[] {
  const reached: RankId[] = [];
  for (const id of RANK_IDS) {
    const threshold = rankThreshold(id);
    if (before < threshold && after >= threshold) reached.push(id);
  }
  return reached;
}

/**
 * **Writes a unit's experience, and returns the ranks the write reached.** The
 * only writer of `Unit.experience`; the three functions below are the only
 * callers.
 *
 * The key is written only when the experience actually rises, so a unit held at
 * the barbarian cap from its very first fight (a cap of nothing) stays without
 * one, and a unit that has never earned any always serialises without one.
 *
 * **The write is announced** (`bumpEconomy`, the slate register) since
 * Dominion batch D2: The Fabricae asks whether a town's garrison holds a rank
 * (`CityScope`'s `garrisonRank`), and a town scope can reach the meters through
 * any card that pays happiness or authority in such towns. What a rank pays is
 * announced where it is paid (`settleRanksEarned`, `cities.ts`).
 */
function writeExperience(state: GameState, unit: ExperiencedUnit, next: number): RankId[] {
  const current = experienceOf(unit);
  if (next <= current) return [];
  unit.experience = next;
  bumpEconomy(state);
  return ranksReached(current, next);
}

/**
 * **Pays one unit its experience for one fight**, and returns the ranks it
 * reached.
 *
 * `opponentOwnerId` is the empire on the other side of the fight: the defending
 * unit's or town's owner for the attacker, the attacker's owner for a defending
 * unit. It decides the barbarian cap. A unit of the barbarians' own earns
 * nothing.
 */
export function awardExperience(
  state: GameState,
  unit: ExperiencedUnit & { ownerId: number },
  event: ExperienceEvent,
  opponentOwnerId: number,
): RankId[] {
  if (isBarbarian(state, unit.ownerId)) return [];
  if (lawForbids(state, unit.ownerId)) return [];
  const next = experienceAfterCombat(state, unit, event, opponentOwnerId);
  return writeExperience(state, unit, next);
}

/** Planning reads the same experience result without writing a rank or paying rewards. */
export function experienceAfterCombat(
  state: GameState, unit: ExperiencedUnit & { ownerId: number }, event: ExperienceEvent, opponentOwnerId: number,
): number {
  const current = experienceOf(unit);
  if (isBarbarian(state, unit.ownerId) || lawForbids(state, unit.ownerId)) return current;
  return experienceAfter(current, event, isBarbarian(state, opponentOwnerId), gainPercent(state, unit.ownerId));
}

/**
 * What this empire's law adds to each amount of experience its units gain, in
 * percent (the `unitExperience` rule: Zürich's patron gains twice as much).
 */
function gainPercent(state: GameState, playerId: number): number {
  return foldCardRulePercent(cardRulePercent(state, playerId, 'unitExperience'));
}

/** One amount of experience under that percentage, rounded down. */
function scaledGain(amount: number, percent: number): number {
  return Math.max(0, Math.floor((amount * (100 + percent)) / 100));
}

/**
 * **Does this empire's law stop its units earning experience?** (Dominion
 * batch D8, The Servian Reforms: "your units never gain experience".) Asked by
 * the fight's award and by `canEarn`, so every way experience is raised is
 * refused while the law holds.
 */
function lawForbids(state: GameState, playerId: number): boolean {
  return cardBehaviorRule(state, playerId, 'noExperience');
}

/**
 * Can this unit hold experience at all? Only an empire's fighting units can.
 * A civilian has no rank to earn, and the barbarians keep no veterans. Nor can
 * a unit whose empire's law forbids it (`lawForbids`, Dominion batch D8).
 */
function canEarn(state: GameState, unit: DrilledUnit): boolean {
  if (isBarbarian(state, unit.ownerId)) return false;
  if (lawForbids(state, unit.ownerId)) return false;
  return isCombatant(unitDef(unit.type));
}

/**
 * **Adds the experience a card hands a unit**, and returns the ranks it reached
 * (Dominion batch D1).
 *
 * Two callers: the drill phase (`drillUnits`, The Drill Grounds, The Regimental
 * Schools and The Tactica), and `realiseItem`, which gives a unit the experience
 * it is gained with (The Training Cadre, The Drill Masters, The Devshirme). A
 * card's grant is not a fight, so the barbarian cap does not apply. A unit that
 * cannot earn experience (`canEarn`) is left alone, and so is an amount below
 * one.
 */
export function grantExperience(state: GameState, unit: DrilledUnit, amount: number): RankId[] {
  if (amount <= 0) return [];
  if (!canEarn(state, unit)) return [];
  const whole = scaledGain(amount, gainPercent(state, unit.ownerId));
  if (whole <= 0) return [];
  return writeExperience(state, unit, experienceOf(unit) + whole);
}

/**
 * **Raises a unit to at least this rank**, and returns the ranks it reached —
 * The Armed Colony's escort, which "becomes a Veteran" (Dominion batch D1).
 *
 * The unit's experience becomes the rank's threshold if it was below it. A unit
 * that already holds the rank or a higher one gains nothing, which is the
 * reading recorded in `docs/plans/dominion-build-triage.md`, item 9.
 */
export function raiseToRank(state: GameState, unit: DrilledUnit, rank: RankId): RankId[] {
  if (!canEarn(state, unit)) return [];
  return writeExperience(state, unit, Math.max(experienceOf(unit), rankThreshold(rank)));
}

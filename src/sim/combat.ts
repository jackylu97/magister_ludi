import { endIndependence, noteTownAttacked } from './independents';
import { removeUnfinishedWork } from './greatWorkLedger';
import { greatWorkYield } from './greatWork';
import { breakProjection, settleCaptureBeads } from './greatWork';
/**
 * The fight: who may attack what, how much it hurts, and what is left standing.
 *
 * Pure logic over `GameState`, exactly like `cities.ts` and `tech.ts`. The
 * `attack` and `fortify` commands validate in `commands.ts` and then call in
 * here; three turn phases are one call each; and the interface's damage forecast
 * is `previewCombat`, which is the *same* function the reducer resolves with.
 * So the rules of a fight live in one file and the reducer stays a reducer.
 *
 * Combat under simultaneous turns
 * -------------------------------
 * There is no combat *phase*. An attack is a command and it resolves the instant
 * it is applied, in log order, exactly like a move — no batching, no timing
 * window, no "declare now, resolve later". Two players attacking each other
 * inside one turn window are ordered by the log, which is the same tie-break
 * every other contention in this game uses (see `commands.ts`), and it is what
 * makes a replay reproduce a war blow for blow.
 *
 * The awkward case falls out for free rather than needing a rule. A unit that
 * died to an earlier command in the same window is simply not in `state.units`
 * any more, so a later command *by* it fails at `unitById` and a later command
 * *against* it finds an empty tile — both refused cleanly, both leaving the
 * state byte-identical, because every handler validates fully before it writes.
 * "What if the target is already dead?" is not a combat question here; it is the
 * ordinary command contract.
 *
 * One evaluator, one answer
 * -------------------------
 * `previewCombat` and `applyCombat` are the same computation (`planCombat`)
 * read twice. The plan holds the *unrolled* damage — the exact real number the
 * formula produces at a roll of 1 — and the two callers differ in one line:
 * the preview reports it at the midpoint and at both ends of the roll band, and
 * the reducer multiplies it by a roll drawn from `state.rng`. A forecast can
 * therefore be wrong about the die and about nothing else. That is Entry VIII's
 * rule applied to violence: a preview computed by a second implementation is a
 * preview that lies.
 *
 * The damage curve
 * ----------------
 *     damage = combat.baseDamage · e ^ (combat.strengthExponent · (strA − strB)) · roll
 *
 * An exponential in the *difference* of two strengths, which is Civ V's model
 * and is chosen for one property: it has no scale. A four-point edge is worth
 * the same multiplier at strength 8 as at strength 30, so the roster can grow
 * into later eras without the early game collapsing into rounding error. `roll`
 * is uniform in `[1 − rollBand, 1 + rollBand]`, drawn from `state.rng`, so the
 * spread is ±20% of an already-decided answer rather than a coin flip.
 *
 * Strength is *effective* strength on both sides:
 *
 *     defender = base · (cards' percentage) + terrain defence + fortify bonus + every flat line
 *     attacker = base · (cards' percentage) + every flat line
 *
 * **Everything on the defender's side is flat strength points** (user,
 * 2026-08-28: "terrain bonuses should be additive, not percentage"), which is
 * Civ VI's form and is ruled so that terrain, the trench, a citadel, a card and
 * a wall are one kind of number on one ledger — a single column a player can add
 * up. A percentage of the defender's own strength made a hill worth twice as
 * much to a longswordsman as to a warrior, which is a hill improved by Iron
 * Working. Terrain defence is summed from terrain, feature and hills (see
 * `terrainData.ts`, which itemises it); the fortify bonus is a flat
 * `fortifyBonus` points from the first turn a unit is fortified.
 *
 * "Every flat line" is a list and not a fixed set: the wild's tax, the empire's
 * law, a citadel under the defender's feet, and — since 2026-08-28 — a **great
 * general standing within a couple of hexes**, which is worth the same points to
 * a charge as to a shield wall and names the general on the card
 * (`generalAuraLines`). Since batch WC3 a unit's **rank** is one more
 * (`rankStrengthLines`, `ranks.ts`).
 *
 * The attacker's side is flat lines too. A melee attack across a river costs
 * the attacker `rules.combat.riverAttackPenaltyPoints` strength points, and a
 * land piece that shoots a ship gains or loses a fixed number of points
 * (`landVsShipPoints`). Both are the user's rulings of 2026-11-21 in
 * `docs/flags.md` ("Attacking across a river is a flat −3" and "The naval
 * rulings").
 *
 * Cards add flat strength lines to the same total as terrain and fortification.
 *
 * A city's strength
 * -----------------
 * A town defends with **the strongest unit its owner could train right now**
 * (user, 2026-08-28: "city's base defensive strength is equal to strongest
 * trainable unit; strategic resource rules apply"), floored at
 * `combat.cityMinStrength` for a seat that can build no soldier at all, plus its
 * walls, its cards and its buildings. `cityBaseStrength` is the helper and
 * `explainCityStrength` is the list it folds; "could train" is asked of
 * `buildError`, so a sword needs its technology *and* improved iron (both of
 * them do, since 2026-09-04) to be standing on the parapet, and the answer
 * moves the turn a mine finishes.
 *
 * It takes **no** terrain bonus — the walls are the terrain, and stacking a hill
 * on top of them made the early game unattackable in play. Its hit points are
 * `cityMaxHp`: `combat.cityBaseHp` plus what its walls add (`BuildingDef.cityHp`).
 *
 * Melee and ranged
 * ----------------
 * One command, two resolutions, and the unit's data decides which: a type with
 * `rangedStrength` shoots, a type without it closes. Melee trades damage — the
 * defender hits back with its own strength, unless it is a civilian — and the
 * survivor advances into a tile it emptied, **taking any civilians still
 * standing on it** (`canAdvanceOnto`, and `arriveOnTile` for the transfer): the
 * ground and the people on it change hands together, which is Civ V's rule and
 * is what makes "kill the escort, take the worker" one act. Ranged is one-way: no
 * counter-damage and no advance.
 *
 * **A city hits back too** (user, 2026-08-28), with the strength it defends at —
 * the garrison on the parapet is a garrison whether it is a real piece or the
 * derived one, and since a town can no longer be taken by a single blow (see
 * *Targeting*) a siege that cost the besieger nothing would be a formality with
 * extra steps. It is still true that a city never *shoots*: there is no city
 * ranged strike, only a return blow against somebody who came to the gate.
 *
 * **A blow on a lone civilian is that same advance with nothing to kill first**
 * (user, 2026-08-28: "when a unit attacks a civilian unit, it should move onto
 * the tile the civilian is on and take control of the unit"). There is no
 * capture-in-place any more and this module performs no change of hands for it:
 * the attack spends the attacker's turn, the attacker *steps onto the hex*, and
 * `arriveOnTile` hands over everything standing there — which is what makes
 * riding down the worker parked on a barbarian camp clear the camp, pay the
 * bounty and take the worker in one command. The two halves of "taking a
 * civilian" are therefore one half: the ground. See `capturesUnit` in
 * `planCombat`, which for that reason asks `canAdvanceOnto` *before* it promises
 * a capture — a civilian on ground the attacker could never stand on is ridden
 * down like anything else, because a capture that could not be walked into would
 * be a capture with nowhere to happen. The example this clause used to be
 * written around, a swordsman and an embarked worker across a coastline, is no
 * longer one of them: since 2026-09-09 a sword may not strike at the water at
 * all (*Across the waterline*), so what is left is a full hex and the town clause.
 *
 * No mutual death
 * ---------------
 * A melee exchange that would empty *both* hit-point bars kills the **defender**
 * and leaves the **attacker on exactly 1**. Civ V's rule, and it is a rule rather
 * than a tuned number, so it lives here and not in `rules.json`: there is nothing
 * to dial. The reasoning is that the blows are only *modelled* as simultaneous —
 * the attacker is the one who chose the fight and landed the killing stroke, and
 * a trade where the aggressor also dies makes every attack on a wounded equal a
 * coin flip nobody would ever call. Mechanically it is the same clamp the
 * defender already gets from `clampDamage`: a floor on the hit points a blow may
 * take away, 1 instead of 0, applied to the counter-attack exactly when the
 * attacker's own blow proved fatal.
 *
 * It changes nothing else. The counter still *lands* — a defender that dies still
 * swings, and a full-strength attacker walks away scarred — and the advance rule
 * then applies as normal, so an attacker clamped to 1 hit point may still step
 * onto the tile it emptied. Attacker-only death is untouched: a counter that
 * outlives its target kills as freely as it ever did.
 *
 * Attacking ends the unit's turn (`movesLeft` to zero, `hasAttacked` set). Civ V
 * is subtler — some units may move after shooting — and v1 deliberately is not:
 * one attack per unit per turn, and the attack is the turn.
 *
 * Targeting
 * ---------
 * A tile is attacked, not a piece, and the tile decides what is hit. On open
 * ground the order is what it always was — an enemy **military unit**, then an
 * enemy **civilian** — so a lone civilian is reachable exactly when nothing is
 * standing over it.
 *
 * **A bow may not aim at one.** A hex holding nothing but somebody else's
 * civilians is ground that is *taken by walking onto it* (user, 2026-09-05), so
 * `planCombat` refuses a ranged blow on it in the ruling's own words and the
 * player marches instead — `takesByWalking` in `pathfind.ts` is the one reading
 * of that hex, and `canTransit` is what makes the march legal. Melee is
 * unchanged, because a melee blow on a lone civilian has *been* that step onto
 * the hex since 2026-08-28. A civilian standing with a soldier is shielded as it
 * always was: the list above hits the soldier, and there is nothing here to
 * refuse.
 *
 * A hex holding a **foreign city** is three attacks in a fixed order (user,
 * 2026-08-28: "when a unit attacks a city, the damage should apply to the city
 * first; only then does the enemy damage the unit inside. Upon killing the unit
 * inside, the unit is able to capture the city"). Which step a given blow *is*
 * falls out of the board and out of nothing else — `cityAttackPhase` is the pure
 * read, and `CombatForecast.cityPhase` is what the card prints:
 *
 *   · **`walls`** — the town still has hit points above the floor, so the **city**
 *     is the target whether or not a garrison stands in the gate. The walls take
 *     the damage, the town defends with `cityBaseStrength` plus its cards and its
 *     buildings, and the attacker takes the return blow.
 *   · **`garrison`** — the walls are down (`cityBeatenDown`) and a foreign
 *     combatant is still standing there. Ordinary unit-against-unit combat: the
 *     soldier's own strength and its own `inCity` lines, and the town has nothing
 *     further to add — it is already beaten. **And a melee blow that kills him
 *     takes the town with him** (user, 2026-09-09: "a melee unit attacking and
 *     killing the unit protecting a city should take the city"). That is the
 *     one beat of the siege the *die* decides rather than the board, so it is
 *     `capturesCityOnKill` on the forecast — a promise conditional on the kill,
 *     which `applyCombat` honours the instant the garrison falls, walking the
 *     winner in through `arriveOnTile` like any other advance. A **ranged** kill
 *     takes no town: it leaves the gate empty and the beat below for somebody
 *     who can walk. The walls still come first wherever walls stand, so this
 *     shortens a siege from three blows to two and never from two to one.
 *   · **`capture`** — the walls are down and nothing that can swing back is left.
 *     A **melee** blow walks in (`capturesCity`), taking every civilian on the hex
 *     with the ground exactly as a blow on a lone civilian does. A ranged shot
 *     still cannot: archers do not take capitals. **Nor can the wild** —
 *     `capturesCity` is false whenever the attacker's owner `isBarbarian`, so a
 *     camp's blow at this beat still lands (the town stays on the floor) but the
 *     town stays the owner's. `cityPhase` reports `'capture'` regardless of who
 *     is swinging; only `capturesCity` knows the attacker.
 *
 * The **floor** is what holds the three apart. No attack of any kind may take a
 * city below `CITY_FLOOR_HP` — the clause that used to be ranged-only — so
 * "beat the walls down" and "walk in" are two acts rather than one lucky roll,
 * and a garrison still on its feet makes the second act *impossible* rather than
 * merely expensive. That is the whole of the ruling: a defended city is a siege
 * in the order a siege actually happens.
 *
 * Across the waterline
 * --------------------
 * Four rules, all of them the user's of 2026-09-09 ("melee units should not be
 * able to attack boats from land … boats should take reduced damage from ranged
 * attacks from land … but should take increased damage from siege … boats
 * should also take reduced damage when attacking embarked units, and embarked
 * units should not be able to attack boats"), and every one of them lands on a
 * seam that was already there.
 *
 *   · **A sword cannot reach a hull.** A land piece that closes — melee,
 *     mounted, the scout — may not attack anything standing on water at all.
 *     `waterlineError` is the sentence and `attackTargetAt` is where it is
 *     asked, so the attackable tint, the forecast card and the reducer refuse
 *     as one. A land **bow** or **siege engine** still shoots at the water
 *     within its range, which is the other half of the ruling and the reason
 *     the clause asks what the piece *does* rather than where it stands.
 *   · **A column afloat cannot fight a hull.** The mirror, and the same
 *     refusal: an embarked piece — a land unit standing on water, which is all
 *     `isEmbarked` means — may not aim at a ship, whether it would close or
 *     shoot. It may still attack a **land** target exactly as it could before
 *     this ruling; a bow in a boat still looses at the shore, and nothing here
 *     changes that.
 *   · **A ship shot at from land** gives the shooter one flat line on its
 *     side, "Against a hull": `rules.naval.landRangedVsShipPoints` (a loss)
 *     for a bow or a horse-bow, `rules.naval.landSiegeVsShipPoints` (a gain)
 *     for a siege engine. Read off `modelClass` and `category`, never off a
 *     name. Points since the user's ruling of 2026-11-21 (`docs/flags.md`,
 *     "The naval rulings"); they were percentages of the shooter's strength.
 *   · **A ship that attacks an embarked unit takes no counter-blow** (the same
 *     ruling; before it, the ship took half). `boardsAtSea` is the question,
 *     and it is one clause of `counters` in `planCombat`, so the fight is
 *     one-way like a ranged shot and the forecast shows no damage to the ship.
 *
 * The at-sea penalty is separate from that last rule. `atSeaPenalty` is a
 * **strength** line on the defender's side (`seaDefenceLines`), so the
 * passenger is easier to kill, and an escort cancels it. The missing counter is
 * a fact about the attacking ship, and the forecast shows it as no damage to
 * the attacker.
 *
 * Siege
 * -----
 * A city every one of whose neighbouring hexes is denied to it — held or
 * overlooked by somebody hostile, and for a water hex actually *stood on* —
 * neither heals nor holds still: it loses `combat.siegeDamagePerTurn` in the
 * heal phase, floored at 1 hit point — **a twentieth of a bare town's health**
 * since the 2026-08-28 halving of `cityBaseHp`, which is what that ruling was
 * for: the chip is the same figure and it is worth twice what it was. A siege
 * never takes a town on its own; somebody still has to attack. Derived every
 * turn and never stored, exactly as a barbarian's role is — see `underSiege`.
 *
 * And it waits for **Siegecraft**: an empire without the technology may march on
 * a town and storm it like anybody else, but its army camped outside the gates
 * starves nobody. The gate is one clause in `siegeField`, where the besieger's
 * seat is already in hand.
 *
 * Ranks
 * -----
 * Since batch WC3 (`docs/flags.md` (rrrrrr) part 3) a unit earns experience for
 * every fight it lives through, and at fixed amounts of it holds a rank: Veteran,
 * then Elite. A rank is one flat strength line on this ledger, on whichever side
 * the unit fights, and nothing else. `ranks.ts` is the whole rule; this file
 * folds the line in `planCombat` and pays the experience at the end of
 * `applyCombat`, step 5b.
 *
 * Deliberately deferred (v1 has none of these, on purpose)
 * -------------------------------------------------------
 *   · **Promotion choices.** A rank is a fixed strength line, not a pick from a
 *     tree: no extra health, no movement, no bonus against one kind of unit
 *     (the user's ruling for WC3).
 *   · **City ranged strikes.** A city defends, is defended, and since the
 *     2026-08-28 ruling swings back at whoever comes to the gate — but it never
 *     *reaches*. There is no bombardment from the walls at a hex the attacker is
 *     standing on two tiles away.
 *   · **Diplomacy and war declaration.** Every player is hostile to every other
 *     from turn one. There is nothing to declare and no peace to break.
 *   · **Boarding.** A hull never *carries* a passenger as cargo: an embarked
 *     piece is a piece standing on a water hex with its own bar and its own
 *     fight, so there is no capacity, no loading, and no hold to sink. What
 *     crossing the waterline costs either side is *Across the waterline* above,
 *     and it is four clauses rather than a transport system.
 *   · **Happiness changing how a fight goes.** Happiness never changes a unit's
 *     strength. A fight records each unit or town one empire loses to another
 *     (`recordWarLoss`, `warLosses.ts`, called here and from `arriveOnTile`),
 *     and only the bots read that record. War weariness was removed on
 *     2026-11-23.
 *   · **Damage scaling with health.** A unit at 10 hit points hits exactly as
 *     hard as one at full, so a fight is a grind rather than an avalanche.
 *
 * Each of them is a rule that would change what an attack *means*, and each is
 * cheap to add on top of one evaluator and impossible to add coherently on top
 * of five.
 */

import { difficultyStrength } from './difficulty';
import { type ArrivalReport, arriveOnTile, isEmptyArrival } from './arrival';
import { blockadedWaterAround, blockades } from './blockade';
import { type BuildingId, BUILDING_IDS, buildingDef, isFortification, isWonder } from './buildingData';
import { type BuildingShelf, buildingCityHp, buildingCityStat } from './buildingEffects';
// Expansionist batch E12: what a town holds, a card's grants included.
import { townBuildings, townShelf } from './statecraft/evaluator';
// The Tier III cards: what a defender's own cards do to the damage it takes, the
// towns a siege cannot reach, and the guns on a town's walls.
import { type CardRuleLine, cardCityRuleAt, cardDamageTakenFactor, cardRangedRule } from './statecraft/evaluator';
import {
  assignCitizens,
  cityAt,
  ownedTiles,
  settleProductionWindfall,
  settleRanksEarned,
  unitProductionCost,
  tileOwnerCityId,
  tileOwnerPlayerId,
} from './cities';
import { blocksLineOfSight, hasLineOfSight } from './los';
import {
  type GameMap,
  type Tile,
  clearFaithBought,
  getTileAt,
  neighborTiles,
  tileHex,
  tileIndex,
  wrappedDistance,
} from './map';
import {
  type Cell,
  isPassable,
  moveProfile,
  snapMovement,
  takesByWalking,
  tileMoveCost,
} from './pathfind';
import { siegeDamageBonus } from './statecraft/evaluator';
import { nextFloat, nextInt, nextRange } from './rng';
import { RULES } from './rulesData';
import {
  type CombatSituation,
  type WindfallOccasionFacts,
  cardActionRule,
  cardBarbarianJoinChance,
  cardBehaviorRule,
  cardCityStat,
  cardCombatLines,
  cardUnitStat,
  heldReligions,
  payWindfallGrants,
  windfallPayout,
  windfallPayoutIsEmpty,
  cardBorderWound,
} from './statecraft/evaluator';
import { recordScalingOccasion, settleCultureWindfall } from './statecraft/draft';
import {
  // Bot batch BP7: a wonder's chair follows the town it stands in.
  buildingOpensChairs,
  refitSlots,
} from './statecraft/council';
// Straight from the evaluator: a rule asked of the whole piece, which may name
// a rank (Dominion batch D2, The Varangian Guard).
import { cardBehaviorRuleFor, cardTraderShielded } from './statecraft/evaluator';
// Dominion batch D8: the general's aura amplified (The Strategoi), and whether
// an empire's law counts its attacks on a target (Weight of Numbers).
import { cardAmplifier, cardAmplifierFlat, lawCountsStrikes } from './statecraft/evaluator';
// Scientific batch S9, The Breaching Batteries: the share of a town's banked
// Opus production one blow removes, and whether the town is raising the Opus.
import { cardOpusBreachPercent, cardRulePercent, foldCardRulePercent } from './statecraft/evaluator';
// Devotion batch DV8, The Turning of Swords: the card that turns a soldier
// killed on the faith's ground, and its once-a-turn stamp.
import { cardTurningSides, stampSidesTurned } from './statecraft/evaluator';
import {
  type City,
  type GameState,
  type Player,
  type QueueItem,
  type Unit,
  breakFortify,
  capitalCityOf,
  captureUnit,
  barbarianPlayer,
  isBarbarian,
  playerById,
  queueItemKey,
  realPlayers,
  removeUnit,
  unitById,
  wakeInTrench,
} from './state';
import { seatPeople } from './leaderData';
import { atWar, recordWarCapture, warBetween, warSpoils } from './wars';
import type { CardId, TallyFacts } from './statecraftData';
// **A function-level edge to `religion.ts`**, the documented kind (CLAUDE.md's
// cycle trap): `pressLump` is the one routine that presses a lump of faith, it
// is called from inside `payBattleRiders` and never at load time, and the
// alternative — a second implementation of what a lump does to a town — is
// exactly what the two-caller pin exists to prevent. `religion.ts` does not
// import this file.
import { pressLump } from './religion';
import { buildError, settleResearchWindfall } from './tech';
import { techsGrant } from './techData';
import { type TraderPlunder, settleTraderPlunder } from './trade';
import { explainTerrainDefense, isWaterTerrain } from './terrainData';
import { isVisibleTo, recomputeVisibilityFor } from './visibility';
import {
  type UnitDef,
  type UnitTypeId,
  UNIT_TYPE_IDS,
  isCivilian,
  isCombatant,
  isNaval,
  isRanged,
  trades,
  unitDef,
  unitHp,
  unitMaxHp,
  unitStampStrength,
} from './unitData';
// The empire's live share of a piece's maximum health, and the strength lines a
// strategic resource puts on a fight. Both are batch R2's.
import { resourceCombatLines, unitHealthBonus } from './resourceEffects';
import { greatPersonDef, isGreatPersonId } from './greatPeopleData';
import { improvementDef } from './improvementData';
import { awardOccasion } from './triumphs';
// A function-level edge: `improvements.ts` reads this file's strike for a pillage,
// and the advance after a win pillages through its one verb.
import { type PillageReport, pillageOnTheMarch } from './improvements';
import { fullMovement, hasStackingRoom, stacksFreely, unitsOnTile } from './units';
import { DIRECTION_COUNT, hasRiverEdge, neighborInDirection } from './water';
import { bumpEconomy } from './slate';
import { endUnrest, startUnrest } from './unrest';
import { recordWarLoss } from './warLosses';
// A leaf over the rule book and `state.ts`, like `warLosses.ts`, so this edge
// cannot make a cycle either.
import { awardExperience, experienceAfterCombat, rankOf, rankStrengthLines } from './ranks';

const COMBAT = RULES.combat;

// --- unit questions ---------------------------------------------------------

/**
 * The three "what kind of piece is this" questions, re-exported from the unit
 * table where they now live.
 *
 * They were written here and they are still *asked* here — every rule in this
 * file turns on one of them — but they read `UnitDef` and nothing else, and
 * `arrival.ts` came to need `isCivilian` to know what a unit takes with a hex.
 * `arrival.ts` cannot import this module (this module imports it), so the three
 * moved down to `unitData.ts`, which every layer may ask. Same rule, same
 * answers, one implementation; see the docblock there.
 */
export { isCivilian, isCombatant, isRanged };

// --- fortifying -------------------------------------------------------------

/** Is this unit dug in? Presence of the flag *is* the state; see `Unit.fortified`. */
export function isFortified(unit: Unit): boolean {
  return unit.fortified !== undefined;
}

/**
 * The **strength points** this unit's entrenchment is worth: a flat
 * `combat.fortifyBonus` for a fortified unit, from the first turn, and nothing
 * for one that is not.
 *
 * Points rather than a fraction since 2026-08-28: a trench and a hill are the
 * same kind of advantage and belong on the same ledger (module docblock). Flat
 * since the user's ruling of 2026-11-23 ("Fortify flat +4"); before it the bonus
 * grew each turn up to a cap.
 */
export function fortifyBonus(unit: Unit): number {
  return isFortified(unit) ? COMBAT.fortifyBonus : 0;
}

/**
 * Shakes a unit out of its trench. Returns whether it was in one.
 *
 * Re-exported rather than defined here, for `isCivilian`'s reason: `captureUnit`
 * needs it and has to sit below `arrival.ts`, so the one line moved down to
 * `state.ts` beside the other facts about a piece's existence. The rule is
 * unchanged and its callers are what they always were — `movement.ts` when a
 * unit's position changes, `applyCombat` when it attacks — plus the third moment
 * a trench stops being yours, which is the unit no longer being yours.
 */
export { breakFortify };

/**
 * Why this unit cannot fortify, or `null` when it can.
 *
 * Split out of the command for the reason every blocker in this codebase is:
 * the unit sheet's Fortify button is enabled by exactly the rule the reducer
 * accepts, so a live button and a rejected command cannot disagree. It asks
 * nothing about the turn or the actor — those belong to the command.
 *
 * A dug-in unit that woke (`Unit.dugIn` is `'awake'`: an enemy came into
 * sight, it was attacked, or it healed) has no orders, so it may fortify
 * again. The command keeps its trench and its bonus, and the unit stops asking
 * for orders. That digs no new trench, so the `noFortify` law does not bar it:
 * a unit that dug in before the law came must still be able to stop asking.
 */
export function fortifyError(unit: Unit, state?: GameState): string | null {
  const def = unitDef(unit.type);
  if (isCivilian(def)) return `A ${def.name} cannot fortify`;
  if (isFortified(unit)) return unit.dugIn === 'awake' ? null : `${def.name} is already fortified`;
  // **Blitz's price**, asked here so the sheet's button and the reducer refuse
  // in one sentence. `state` is optional for the same reason `fullMovement`'s
  // is: a caller with no board in hand is asking about the *piece*, and a law
  // is a fact about the empire around it.
  if (state && cardBehaviorRule(state, unit.ownerId, 'noFortify')) {
    return `${def.name} cannot fortify under your law`;
  }
  return null;
}

/**
 * Why this unit cannot be told to fortify until healed, or `null` when it can.
 *
 * The rule the unit sheet's button and the `fortify` command with
 * `untilHealed: true` both ask, so they cannot disagree. It asks nothing about
 * the turn or the actor; the command asks those.
 *
 *   · Only a unit that can fortify, by `fortifyError`'s own law.
 *   · Only a hurt unit: at full health there is nothing to wait for.
 *   · Not a unit that is already waiting to heal.
 *
 * A unit that is already dug in may take the order. It keeps its trench and its
 * bonus, and from then on it waits to heal; the `noFortify` law does not bar it,
 * for `fortifyError`'s reason. The order does not ask whether the unit heals
 * this turn: a unit that moved this turn, or stands where its law stops
 * healing, still waits (`unitHealRefusal`, `healing.ts`, says why it heals
 * nothing).
 */
export function fortifyUntilHealedError(unit: Unit, state: GameState): string | null {
  const def = unitDef(unit.type);
  if (isCivilian(def)) return `A ${def.name} cannot fortify`;
  if (unit.dugIn === 'untilHealed') return `${def.name} is already fortified until healed`;
  if (!isFortified(unit) && cardBehaviorRule(state, unit.ownerId, 'noFortify')) {
    return `${def.name} cannot fortify under your law`;
  }
  const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
  if (unitHp(unit, unitHealthBonus(state, unit.ownerId)) >= maxHp) {
    return `${def.name} is at full health`;
  }
  return null;
}

// --- geometry ---------------------------------------------------------------

/**
 * Line of sight moved to `los.ts` when fog of war arrived, and the move is the
 * point rather than a tidy-up: the fog system asks the *same* question about the
 * same ridge, and two implementations of "what does a mountain hide" would drift
 * into a board where a player can shoot something they cannot see. Re-exported
 * here because this is where the rule has always been read from — callers that
 * ask combat about combat's own geometry keep asking combat.
 *
 * The rule is unchanged: the straight hex line, endpoints excluded, blocked by
 * land nothing can walk over. A forest does not block, a hill does not block,
 * and standing on a hill buys an *archer* nothing (it buys a lookout a hex of
 * sight — that is a fog rule, and it lives with the fog).
 */
export { blocksLineOfSight, hasLineOfSight };

/**
 * Is there a river along the edge `from` and `to` share?
 *
 * Asked of `from`'s own mask, which is always enough: an edge is flagged on both
 * of the tiles that share it (the mirror invariant in `map.ts`). Returns false
 * for tiles that are not neighbours at all, which is the honest answer — a
 * ranged shot crosses no edge in particular.
 */
function crossesRiver(map: GameMap, from: Tile, to: Tile): boolean {
  for (let direction = 0; direction < DIRECTION_COUNT; direction++) {
    const neighbor = neighborInDirection(map, from, direction);
    if (!neighbor) continue;
    if (neighbor.col === to.col && neighbor.row === to.row) {
      return hasRiverEdge(from, direction);
    }
  }
  return false;
}

// --- targeting --------------------------------------------------------------

/** What an attack on a tile would actually hit. Exactly one of the two is set. */
interface AttackTarget {
  unit: Unit | null;
  city: City | null;
}

/**
 * The hit points a city can never be taken below, by any attack of any kind.
 *
 * A **rule** and not a tunable, which is why it is here and not in `rules.json`:
 * there is nothing to dial. It is the same shape as the no-mutual-death clamp —
 * a floor on what a blow may take away — and since the 2026-08-28 ruling it
 * applies to melee as well as to bombardment, because it is what makes beating
 * the walls down and walking in two separate acts (module docblock, *Targeting*).
 */
const CITY_FLOOR_HP = 1;

/**
 * Are this town's walls down — is it sitting on the floor a besieger cannot push
 * it past?
 *
 * The single predicate all three phases turn on, so "beaten down" is one reading
 * of one field and never `hp <= 1` written out in four places. A city at the
 * floor still holds the hex, still heals when the siege lifts (`healCities` is
 * untouched by any of this), and still cannot be pushed lower by another blow —
 * what it has lost is the ability to keep anybody *out*.
 */
export function cityBeatenDown(city: City): boolean {
  return city.hp <= CITY_FLOOR_HP;
}

/** Which of the three beats an attack on a city hex would be. */
export type CityAttackPhase = 'walls' | 'garrison' | 'capture';

/**
 * What step of the siege an attack on this hex is, or `null` when the hex holds
 * no city of anybody else's.
 *
 * A pure function of the board, asked *before* the blow, which is what makes it
 * safe for the interface to paint and for the forecast to promise: the phase
 * cannot change between the card and the reducer, because nothing but an attack
 * changes it and the attack has not happened yet.
 *
 * The order is the ruling, and each clause is one sentence of it: the walls come
 * first, the garrison is only reachable once they are down, and the town is only
 * takeable once the garrison is gone. Note that the last clause deliberately
 * does **not** ask about civilians — a beaten town with nothing but workers in it
 * is captured and the workers change hands with the ground (`arriveOnTile`),
 * which is the same rule a lone civilian on open ground is taken by.
 */
export function cityAttackPhase(
  state: GameState,
  col: number,
  row: number,
  ownerId: number,
): CityAttackPhase | null {
  const city = cityAt(state, col, row);
  if (!city || city.ownerId === ownerId) return null;
  if (!cityBeatenDown(city)) return 'walls';
  for (const unit of unitsOnTile(state, col, row)) {
    if (unit.ownerId === ownerId) continue;
    if (isCombatant(unitDef(unit.type))) return 'garrison';
  }
  return 'capture';
}

/**
 * What `ownerId` would be fighting if they attacked this cell, or `null` when
 * there is nothing of anybody else's on it.
 *
 * The priority is the targeting rule from the module docblock and it is a *pure
 * read*, so the interface can paint the attackable tiles with the same answer the
 * reducer will act on.
 *
 * A foreign city splits the old "military, then city, then civilian" list in two
 * rather than moving inside it, and that is exactly the 2026-08-28 ruling: an
 * **unbeaten** city outranks everything standing in it, and a **beaten** one
 * ranks below the garrison and above the civilians. So the same list reads
 *
 *     unbeaten city → military unit → beaten city → civilian
 *
 * which is `cityAttackPhase`'s three beats with open ground's two clauses folded
 * back in around them. The garrison clause is kept where it always was, so a hex
 * with no city on it answers precisely as it did before.
 */
export function attackTargetAt(
  state: GameState,
  col: number,
  row: number,
  ownerId: number,
  attacker?: Unit,
): AttackTarget | null {
  const target = boardTargetAt(state, col, row, ownerId);
  if (target === null || attacker === undefined) return target;
  // **The waterline**, asked here so that one refusal serves the tint, the
  // forecast and the reducer (module docblock, *Across the waterline*). The
  // attacker is optional because most readers of this function are asking a
  // question about the *hex* — "is there anything of anybody else's here" —
  // and a caller that has a piece in hand gets the piece's own answer.
  const from = getTileAt(state.map, attacker.col, attacker.row);
  const onto = getTileAt(state.map, col, row);
  const distance = from && onto ? wrappedDistance(state.map, tileHex(from), tileHex(onto)) : 1;
  const kind = attackKind(state, attacker, distance);
  if (waterlineError(state, attacker, target, col, row, kind) !== null) return null;
  // **The screen** (Dominion batch D8, Combined Arms), asked here for the
  // waterline's reason: one refusal for the tint, the forecast and the reducer.
  return screenError(state, target, kind) === null ? target : null;
}

/**
 * Why this piece may not strike this target in melee, or `null` when it may
 * (Dominion batch D8, Combined Arms: "siege units beside one of your melee
 * units cannot be attacked in melee").
 *
 * The target is a siege unit of an empire whose law holds `siegeScreened`,
 * and one of that empire's melee units stands on one of the six hexes beside
 * it. A piece that attacks from range is not in melee and may still shoot.
 * Read of the silhouettes (`modelClass` 'siege' and 'melee'), as the card's
 * own words name them.
 */
function screenError(state: GameState, target: AttackTarget, kind: CombatKind): string | null {
  const defender = target.unit;
  if (defender === null || target.city !== null) return null;
  if (kind === 'ranged') return null;
  const def = unitDef(defender.type);
  if (def.modelClass !== 'siege') return null;
  if (!cardBehaviorRuleFor(state, defender, 'siegeScreened')) return null;
  const seat = getTileAt(state.map, defender.col, defender.row);
  if (!seat) return null;
  for (const next of neighborTiles(state.map, tileHex(seat))) {
    for (const other of state.units) {
      if (other.ownerId !== defender.ownerId) continue;
      if (other.col !== next.col || other.row !== next.row) continue;
      if (unitDef(other.type).modelClass !== 'melee') continue;
      return `${def.name} is screened by a melee unit beside it`;
    }
  }
  return null;
}

/**
 * **What an attack is made on**, as one entity id (Dominion batch D8, Weight of
 * Numbers' "the same target"). A town is the target whatever beat of the
 * assault strikes it, its walls or its garrison, so the town's id comes first
 * (the triage's reading 72). On open ground the target is the piece.
 */
function strikeTargetId(target: AttackTarget): number {
  return target.city?.id ?? target.unit!.id;
}

/**
 * **Writes down one attack** for an empire whose law counts them (Dominion
 * batch D8, Weight of Numbers): the id of the piece or town attacked, on the
 * turn's own list (`Player.strikesThisTurn`). The one writer of the record. A
 * list from an earlier turn is replaced, so nothing counts down.
 *
 * Not announced: only the combat ledger reads the record, and the ledger is
 * computed fresh for each fight, as `hasAttacked` is.
 */
function recordStrike(state: GameState, playerId: number, targetId: number): void {
  const player = playerById(state, playerId);
  if (!player || !lawCountsStrikes(state, playerId)) return;
  player.strikesThisTurn = strikesAfterAttack(state, playerId, targetId);
}

/** Copy the attack count so a projected follow-up sees the same strength bonus. */
export function strikesAfterAttack(state: GameState, playerId: number, targetId: number): Player['strikesThisTurn'] {
  const record = playerById(state, playerId)?.strikesThisTurn;
  if (!lawCountsStrikes(state, playerId)) return record;
  return { turn: state.turn, targets: [...(record?.turn === state.turn ? record.targets : []), targetId] };
}

/** The priority above, with nothing asked about who is swinging. */
function boardTargetAt(
  state: GameState,
  col: number,
  row: number,
  ownerId: number,
): AttackTarget | null {
  const foreign = unitsOnTile(state, col, row).filter(
    (unit) => unit.ownerId !== ownerId && !tradeIsShielded(state, unit),
  );
  const here = cityAt(state, col, row);
  const city = here && here.ownerId !== ownerId ? here : null;

  // The walls, first and regardless of who is sheltering behind them.
  if (city && !cityBeatenDown(city)) return { unit: null, city };

  const military = foreign.find((unit) => isCombatant(unitDef(unit.type)));
  if (military) return { unit: military, city: null };

  // The walls are down and nobody is holding the gate: this blow takes the town.
  if (city) return { unit: null, city };

  const civilian = foreign[0];
  if (civilian) return { unit: civilian, city: null };
  return null;
}

/**
 * **Is this piece afloat?** — a land unit standing on a water hex, and nothing
 * else means anything by "embarked" in this simulation.
 *
 * There is no cargo, no capacity and no hold: a passenger is an ordinary piece
 * with its own bar, on ground it could only reach because its empire holds the
 * ability (`pathfind.ts`). So the question is two readings and both of them are
 * already the register's — `isNaval` for "does it belong out here", the terrain
 * table for "is this water" — and this exists so the four rules of the waterline
 * (module docblock) ask it in one voice rather than writing the pair out four
 * times.
 */
function isEmbarked(def: UnitDef, tile: Tile): boolean {
  return !isNaval(def) && isWaterTerrain(tile.terrain);
}

/**
 * Why this piece may not fight across the waterline, or `null` when it may —
 * the user's ruling of 2026-09-09, both halves of it, in the one place a target
 * is chosen.
 *
 * Two refusals, and the order between them is the rule and not a preference.
 * The **afloat** clause is asked first because it is the more specific true
 * sentence: an embarked warrior aiming at a trireme is refused by both, and the
 * one a player needs to read is the one about the boat they are standing in.
 *
 *   · **A column afloat cannot fight a hull.** Asked of the attacker's own hex
 *     through `isEmbarked`, and of the target's `category`, so it holds for the
 *     bow in the boat as well as for the spear — a passenger has nothing to
 *     fight a ship *with*, whatever its roster row says it could do ashore. It
 *     is deliberately silent about a **land** target: an embarked piece attacks
 *     the shore exactly as it did before this ruling.
 *   · **A sword cannot strike at the water.** A land piece that closes may not
 *     attack a hex of water at all, whoever is on it — asked of the *ground*
 *     rather than of the target, because the refusal is that there is nothing to
 *     stand on and swing from, and it is as true of an embarked worker as of a
 *     galley. `isRanged` is what excuses the bow and the siege engine, which is
 *     the ruling's own other half: they still shoot at the water in range.
 *
 * Asked of `category` and of the terrain table, never of a name or a model
 * class: the second is what the shot at a hull reads (`landVsShipPoints`), and
 * a rule about where a piece may be is `category`'s question by the roster's own
 * docblock.
 */
function waterlineError(
  state: GameState,
  attacker: Unit,
  target: AttackTarget,
  col: number,
  row: number,
  kind: CombatKind,
): string | null {
  const def = unitDef(attacker.type);
  const onto = getTileAt(state.map, col, row);
  if (!onto) return null;
  const from = getTileAt(state.map, attacker.col, attacker.row);
  // Both sentences name the piece **without an article**, the way "Warrior must
  // be adjacent to attack" does one refusal up: a roster row is a proper name
  // and `a`/`an` is a rule about the next letter that no data row should have to
  // know. Same reason `fortifyError` says "Warrior is already fortified".
  if (from && isEmbarked(def, from) && target.unit !== null && isNaval(unitDef(target.unit.type))) {
    return `${def.name} is afloat and cannot fight a ship`;
  }
  if (!isNaval(def) && kind === 'melee' && isWaterTerrain(onto.terrain)) {
    return `${def.name} cannot strike at the water`;
  }
  return null;
}

/**
 * **What a land piece's shot at a hull is worth**, in strength points on the
 * attacker's side: a loss for a bow (`rules.naval.landRangedVsShipPoints`), a
 * gain for a siege engine (`rules.naval.landSiegeVsShipPoints`), and zero for
 * every other piece and every fight that is not one.
 *
 * Flat points since the user's ruling of 2026-11-21 (`docs/flags.md`, "The
 * naval rulings"). Damage reads the difference of two strengths, so a fixed
 * number of points changes damage by the same factor at every strength; a
 * percentage grew with the shooter's strength through the ages. `planCombat`
 * prints it as one flat line, "Against a hull", on the attacker's side.
 *
 * Read off `modelClass` — the **second** deliberate exception to "the model
 * class is art" (`unitData.ts` names `UnitCombatLine.vsModelClass` as the
 * first), and it earns the exception for the same reason that one does: the
 * roster's own word for "this piece looses arrows" is the silhouette, and the
 * alternative is a list of unit names in the combat evaluator. The target is
 * asked of `category`, which is the register for where a piece may be, and the
 * attacker is excused if it is naval — a fight between two hulls is the
 * triangle's business (`rowCombatLines`) and not this.
 */
function landVsShipPoints(def: UnitDef, target: AttackTarget): number {
  if (isNaval(def)) return 0;
  if (target.unit === null || !isNaval(unitDef(target.unit.type))) return 0;
  const { modelClass } = def;
  if (modelClass === 'ranged' || modelClass === 'mountedRanged') {
    return RULES.naval.landRangedVsShipPoints;
  }
  if (modelClass === 'siege') return RULES.naval.landSiegeVsShipPoints;
  return 0;
}

/**
 * **Is this blow a ship attacking an embarked unit?** If it is, the unit does
 * not hit back: the ship takes no counter-blow (the user's ruling of
 * 2026-11-21, `docs/flags.md`, "The naval rulings"). `planCombat` asks it as
 * one clause of `counters`. See the module docblock for how it sits beside the
 * at-sea penalty.
 */
function boardsAtSea(attacker: UnitDef, target: AttackTarget, tile: Tile): boolean {
  if (!isNaval(attacker) || target.unit === null) return false;
  return isEmbarked(unitDef(target.unit.type), tile);
}

/**
 * **Is this piece a laden caravan of an empire whose law protects it?** —
 * Jang Bogo's clause, and The Muda's narrower one (`cardTraderShielded`).
 *
 * Asked of the piece's own `trade` as well as of its type, exactly as the
 * plunder clause in `planCombat` is: an **unladen** trader is an ordinary
 * civilian and is captured like one. A protected cart is not something to
 * attack, so it leaves the target list here rather than surviving a blow that
 * resolves and does nothing — the tint, the forecast card and the reducer then
 * refuse it as one, with the sentence a hex holding nothing gets. See the rule
 * for why the refusal covers the shot as well as the sword, and for the arrival
 * seam that says the same thing in `arriveOnTile`.
 *
 * A **second** clause of the same rule, deliberately not folded into
 * `plundersUnit`: that one asks what the winner takes, and this asks whether
 * there is a fight at all.
 */
function tradeIsShielded(state: GameState, unit: Unit): boolean {
  if (unit.trade === undefined) return false;
  if (!trades(unitDef(unit.type))) return false;
  return cardTraderShielded(state, unit);
}

/**
 * May a melee attacker step onto the hex it just took?
 *
 * `canStopOn` with exactly one clause changed, and the change is the rule: an
 * ordinary march may not end on a tile holding *any* foreign unit, while an
 * attack that has killed the last thing able to swing back may end on a tile
 * still holding the enemy's **civilians**. Taking the ground takes the people
 * standing on it (`arriveOnTile`, which is where the transfer itself happens).
 *
 * Asked **twice**, and the second reading is the 2026-08-28 ruling: it is also
 * what `planCombat` asks before it calls a blow a capture, because a blow on a
 * lone civilian *is* this step (module docblock). Two questions of one function
 * rather than a capture rule with a movement rule bolted beside it — and the
 * answer cannot drift between the forecast and the resolution, since nothing on
 * the hex changes in between when there was nothing there to kill.
 *
 * This is Civ V's rule and it is here for two reasons beyond fidelity. It makes
 * "kill the escort, take the worker" one act rather than two turns of hitting an
 * empty hex — a stack of settler-plus-guard was otherwise a thing you could
 * defeat repeatedly without ever getting anything. And it is what makes a
 * barbarian camp with a stolen laborer parked on it *stormable at all*: under
 * the old clause the prisoner blocked the advance, so the hex that had to be
 * arrived on to clear the camp could not be arrived on. See ledger Entry XX.H.
 *
 * The foreign-combatant clause is kept rather than assumed away. With
 * `stacking.perCategoryPerTile` at 1 no second soldier can be standing there
 * once the defender is dead, but the *rule* is "nothing that can fight is left",
 * not "the cap is one", and a designer raising the cap must not silently gain a
 * unit that walks through armies.
 */
function canAdvanceOnto(state: GameState, attacker: Unit, tile: Tile): boolean {
  if (!canHoldTakenGround(state, attacker, tile)) return false;
  /**
   * **And a town somebody else still holds is not ground you may stand on.**
   *
   * The clause the three-beat siege needed (2026-08-28): a winner that walked
   * into a town it does not own would be occupying a city that is somebody
   * else's — which then blocks its own side's capture, because the hex has no
   * military slot left and nobody may attack the tile they are standing on.
   *
   * Asked here rather than in `applyCombat` so the *forecast* obeys it too, and
   * asked of the board as it stands: by the time the advance runs, a town this
   * blow captured is already the attacker's own and this clause waves it through.
   * That is why the capture rule asks `canHoldTakenGround` instead — it is the
   * one caller for which the foreign town is the thing being taken.
   *
   * Since 2026-09-09 that is **two** captures rather than one, and the reason
   * this clause did not have to change is exactly the sentence above: a melee
   * blow that kills the garrison takes the town *before* the advance runs
   * (`capturesCityOnKill`), so the gate it walks into is its own. What is still
   * refused is what was always meant — a winner with no claim on the town, which
   * today is the wild and a bow that emptied the gate without being able to walk
   * through it.
   */
  const town = cityAt(state, tile.col, tile.row);
  return town === undefined || town.ownerId === attacker.ownerId;
}

/**
 * `canAdvanceOnto` without the town clause: may this piece *physically* stand on
 * the hex it just won — passable ground, a free slot under the stacking cap, and
 * nothing foreign left on it that could swing back?
 *
 * Split out for exactly one caller, `capturesCity`, which is asking about a hex
 * whose foreign town is the thing it is about to take. Every other reading wants
 * the town clause and gets it above.
 *
 * `dyingId` is the second caller's, `capturesCityOnKill`: that one asks about a
 * hex the blow has not landed on yet, so the garrison it is about to kill has to
 * be counted as gone or the answer would refuse every taking the rule exists
 * for. One argument rather than a second predicate, because it is the same
 * question about the same three things — the ground, the cap, and what is left
 * standing — asked of a board one death along.
 */
function canHoldTakenGround(
  state: GameState,
  attacker: Unit,
  tile: Tile,
  dyingId = -1,
): boolean {
  /**
   * **The winner's own passability, not the land's.**
   *
   * This used to ask `isPassable`, which is deliberately "is this dry ground"
   * (see its docblock) and was exactly right while every attacker walked. It is
   * wrong the moment a hull can attack: a trireme that sank another trireme
   * would have been refused the water it was already floating on, and one that
   * beat down a coastal town would have been refused the gate it is entitled to
   * walk into. So the question is asked of the *mover* — `tileMoveCost` with the
   * attacker's own profile — which is the same evaluator the four readers of
   * `stepCost` share, and therefore the same answer a march would have given.
   *
   * It is a strict narrowing for everything on land: a land piece's profile
   * refuses water exactly as `isPassable` did, and refuses a mountain likewise.
   */
  if (tileMoveCost(tile, moveProfile(state, attacker)) === null) return false;
  const { category } = unitDef(attacker.type);
  // The cap counts a piece this blow is about to remove as already gone. One
  // exception is enough for both: an attacker is never standing on the hex it is
  // attacking (`planCombat` refuses its own tile), so `attacker.id` is the
  // defensive reading and `dyingId` displaces nothing when it is given.
  const except = dyingId >= 0 ? dyingId : attacker.id;
  if (!hasStackingRoom(state, tile.col, tile.row, category, except)) return false;
  for (const unit of unitsOnTile(state, tile.col, tile.row)) {
    if (unit.id === dyingId) continue;
    if (unit.ownerId === attacker.ownerId) continue;
    if (isCombatant(unitDef(unit.type))) return false;
  }
  return true;
}

// --- what a town is worth ---------------------------------------------------

type CombatKind = 'melee' | 'ranged';

/**
 * One line of what a city defends with, or of how many hit points it has.
 *
 * `CombatStrengthLine`'s shape, declared once and used for both breakdowns:
 * "Garrison strength · Swordsman 14", "Palisade +5", "Palisade +25". Hard rule 5
 * for a town, and the two folds below are the only sums of one.
 */
interface CityStrengthLine {
  source: string;
  amount: number;
}

/**
 * The strongest unit this empire could put in a city **right now**, or `null`
 * when it could put none there at all.
 *
 * "Could" is `buildError`'s word and nothing else's — the technology, the
 * improved strategic resource, the roster's own "this is bought, not built" and
 * "this is called, not built" — asked without a city, because the question is
 * about the *empire* and not about which town happens to be under attack. So the
 * strategic-resource rule the user asked for comes for free and stays exactly
 * one implementation: an empire that loses its iron to a pillage defends its
 * towns with spearmen again the same turn.
 *
 * `combatStrength` rather than `rangedStrength`, because a city is being stormed
 * and what is on the parapet is whatever would meet a swordsman at the gate.
 * Ties go to roster order, which is the order every other sweep in this game
 * uses.
 */
function strongestTrainable(state: GameState, playerId: number): UnitTypeId | null {
  let best: UnitTypeId | null = null;
  let bestStrength = 0;
  for (const type of UNIT_TYPE_IDS) {
    const def = unitDef(type);
    if (!isCombatant(def) || def.combatStrength <= bestStrength) continue;
    // **The ground, not the ledger** (`BuildGateOptions.ignoreCommitments`,
    // batch R1). The paragraph above is about a pillage taking the iron away;
    // a town's walls are not meant to soften because its empire put that iron
    // into an army somewhere else, which is what the copies model would do here
    // if this asked for a spare copy.
    if (buildError(state, playerId, 'unit', type, undefined, { ignoreCommitments: true }) !== null) {
      continue;
    }
    best = type;
    bestStrength = def.combatStrength;
  }
  return best;
}

/**
 * How a city reached the strength it defends with, in the order a forecast
 * should print it. `cityBaseStrength` is the fold and never a second sum.
 *
 * The garrison line first — the strongest unit the owner could train, floored at
 * `combat.cityMinStrength` — then the citizens (zero today; see the rules
 * field), then everything a card or a building raises. The walls and the card
 * lines are *not* in here: they are already `CombatBonusLine`s on the defender's
 * side and `planCombat` folds them there, so putting them in this list too would
 * count a palisade twice. This is the town's own half.
 */
export function explainCityStrength(state: GameState, city: City): CityStrengthLine[] {
  const lines: CityStrengthLine[] = [];
  const best = strongestTrainable(state, city.ownerId);
  const bestStrength = best === null ? 0 : unitDef(best).combatStrength;
  if (best !== null && bestStrength >= COMBAT.cityMinStrength) {
    lines.push({ source: `Garrison strength · ${unitDef(best).name}`, amount: bestStrength });
  } else {
    // A seat with no military technology at all — the wild, and turn one of a
    // game whose starting techs unlock nothing that fights. It still defends
    // with something, and the floor says with what.
    lines.push({ source: 'Garrison strength', amount: COMBAT.cityMinStrength });
  }
  const difficulty = difficultyStrength(state, city.ownerId);
  if (difficulty) lines.push({ source: 'Difficulty', amount: difficulty });
  const citizens = COMBAT.cityStrengthPerPop * city.population;
  if (citizens !== 0) {
    lines.push({
      source: `${city.population} citizen${city.population === 1 ? '' : 's'}`,
      amount: citizens,
    });
  }
  return lines;
}

/** The fold of a city breakdown. The only sum of one. */
export function foldCityLines(lines: readonly CityStrengthLine[]): number {
  let total = 0;
  for (const line of lines) total += line.amount;
  return total;
}

/** What this city defends with before its walls and its law. The fold. */
export function cityBaseStrength(state: GameState, city: City): number {
  return foldCityLines(explainCityStrength(state, city));
}

/**
 * **What a town defends its walls with**: its own strength, the walls its
 * law raised and the walls it built. These are the same three lists
 * `planCombat` folds into the defender's strength at the `walls` beat, summed
 * here for a blow that is not a fight (The Chevauchée's strike). A test in
 * `test/sim/decks/dominionPillage.test.ts` checks that the two agree.
 */
export function cityWallsStrength(state: GameState, city: City): number {
  let total = cityBaseStrength(state, city);
  for (const line of cardCityStat(state, city, 'defense')) total += line.amount;
  for (const line of buildingCityStat(townShelf(state, city), 'defense')) total += line.amount;
  return total;
}

/** One town a strike reached, and what it took. See `strikeTownsNear`. */
export interface TownStrike {
  cityId: number;
  damage: number;
}

/**
 * **A piece's own strength**: its roster figure, its training stamp and its
 * rank, with nothing about the fight it is in. The figure The Chevauchée's
 * strike reads, and the `strength` a pillage carries (Dominion batch D8, The
 * Plunder Economy).
 */
export function pieceStrength(unit: Unit): number {
  return (
    unitDef(unit.type).combatStrength +
    unitStampStrength(unit) +
    rankStrengthLines(unit).reduce((sum, line) => sum + line.amount, 0)
  );
}

/**
 * **A blow on every enemy town near a hex** — The Chevauchée's, struck when its
 * raider pillages (Dominion batch D3, the triage's reading 4).
 *
 * Every town of an empire the raider's owner is at war with, whose own hex is
 * within `range` of `at` and whose walls still stand, takes one blow through
 * the ordinary damage curve: the raider's own strength (its roster figure, its
 * training and its rank, at `percent`) against the town's walls
 * (`cityWallsStrength`). It is not a fight, so nothing comes back and nothing
 * earns experience. The town never drops below its floor, and the strike
 * never takes it.
 *
 * **One roll from `state.rng` for each town struck**, in `state.cities` order
 * (founding order), which is what makes a replay identical. A town already on
 * its floor is skipped and draws nothing.
 */
export function strikeTownsNear(
  state: GameState,
  raider: Unit,
  at: Cell,
  range: number,
  percent: number,
): TownStrike[] {
  const struck: TownStrike[] = [];
  const centre = getTileAt(state.map, at.col, at.row);
  if (!centre || percent <= 0 || range <= 0) return struck;
  const strength = Math.floor((pieceStrength(raider) * percent) / 100);
  const band = COMBAT.rollBand;
  for (const city of state.cities) {
    if (city.ownerId === raider.ownerId) continue;
    if (!atWar(state, raider.ownerId, city.ownerId)) continue;
    if (cityBeatenDown(city)) continue;
    const there = getTileAt(state.map, city.col, city.row);
    if (!there) continue;
    if (wrappedDistance(state.map, tileHex(centre), tileHex(there)) > range) continue;
    const base =
      curve(strength - cityWallsStrength(state, city)) *
      cardDamageTakenFactor(state, city.ownerId, { city });
    const damage = clampDamage(
      damageAtRoll(base, nextRange(state.rng, 1 - band, 1 + band)),
      city.hp,
      CITY_FLOOR_HP,
    );
    city.hp -= damage;
    struck.push({ cityId: city.id, damage });
  }
  return struck;
}

/**
 * How many hit points this city has at full health, line by line.
 *
 * `combat.cityBaseHp` and then every wall the town has built
 * (`BuildingDef.cityHp`, read through the one place a building's non-yield facts
 * are read). A wonder's stones pay whichever town holds them, so a captured
 * capital keeps the Walls of Uruk's hit points under its new flag with no
 * bookkeeping at all — Entry XXX's rule, unchanged.
 *
 * `shelf` is the town's buildings (Expansionist batch E12). The simulation
 * hands `townShelf`, so walls a card says the town holds count. A caller
 * passing none (the interface, the bot) reads what the town built.
 */
export function explainCityMaxHp(city: City, shelf: BuildingShelf = city, state?: GameState): CityStrengthLine[] {
  const lines: CityStrengthLine[] = [{ source: 'Walls', amount: COMBAT.cityBaseHp }];
  for (const line of buildingCityHp(shelf)) lines.push(line);
  if (state) lines.push(...cardCityStat(state, city, 'hp'));
  return lines;
}

/**
 * A city's maximum hit points. The fold, and **the** answer — every place hit
 * points move asks it rather than `COMBAT.cityBaseHp`, so a town that builds a
 * palisade is deeper the same turn and one that is captured is capped by what it
 * actually holds. `shelf` as in `explainCityMaxHp`.
 */
export function cityMaxHp(city: City, shelf: BuildingShelf = city, state?: GameState): number {
  return foldCityLines(explainCityMaxHp(city, shelf, state));
}

/**
 * Puts a city's hit points back inside `[1, cityMaxHp]`.
 *
 * Called wherever hit points move (`healCities`, `captureCity`) rather than
 * trusted to arithmetic, because the *maximum* can move too: nothing removes a
 * building today, but a future pillage that did would otherwise leave a town
 * standing above a bar that had shrunk under it.
 */
function clampCityHp(state: GameState, city: City, shelf: BuildingShelf): void {
  const max = cityMaxHp(city, shelf, state);
  if (city.hp > max) city.hp = max;
  if (city.hp < 1) city.hp = 1;
}

// --- the evaluator ----------------------------------------------------------

/**
 * One flat strength bonus standing on one side of a fight, with the reason.
 *
 * Rule 5 applied to violence, and the shape the *next* such bonus joins rather
 * than a barbarian special case: a rank or a great general says "so many
 * points, to this side, because of that" and belongs in this list (a rank since
 * batch WC3, `ranks.ts`).
 *
 * Flat points rather than a fraction, and added **after** the multipliers, which
 * is a rules decision and not a rounding one. Terrain and fortification multiply
 * a unit's own strength because they are facts about the ground it is standing on
 * and the trench it dug; fighting the wild is a fact about *who is opposite*, and
 * a percentage of the defender's own strength would have made a longswordsman's
 * advantage over barbarians bigger than a warrior's. It is also why the damage
 * curve makes this scale-free — the curve is exponential in the difference of two
 * strengths, so +2 is worth the same multiplier in every era (see the module
 * docblock, and `BarbarianRules.combatBonus`).
 */
interface CombatBonusLine {
  /** Display label — "vs barbarians". */
  source: string;
  side: 'attacker' | 'defender';
  /** Strength points added. Signed: a river crossing or the water takes points away. */
  amount: number;
}

/**
 * One line of how one side reached the **effective strength** it fights with.
 *
 * Hard rule 5 applied to violence's headline number, which is the one number the
 * card had been printing without its reasons (user, 2026-08-26: "combat info
 * should show attack strength of each unit"). `attackerStrength` and
 * `defenderStrength` are the *fold* of these lists and are never computed beside
 * them — `foldCombatStrength` is the only sum, and `combat.test.ts` asserts the
 * two identities.
 *
 * A percentage is written **in the label and paid in points**: "terrain +25%"
 * carries the 2 strength it was worth on this unit, not the 25. That is the only
 * reading under which the list folds at all, and it is also the more useful one
 * — a player comparing two hexes wants to know what the ground is worth *here*.
 *
 * `CombatBonusLine`'s sibling and deliberately not the same type: a bonus line
 * is a flat point total that has to be added **after** the multipliers and
 * carries a `side`; a strength line is a *presentation* of one side's whole
 * arithmetic, multipliers folded in, and every line in the list is that side's.
 */
interface CombatStrengthLine {
  /** Display label — "Warrior", "terrain +25%", "fortified +20%", "vs barbarians". */
  source: string;
  /** Strength points this line contributes. Signed: a river takes points away. */
  amount: number;
}

/** The fold of a strength breakdown. The only sum of one. */
export function foldCombatStrength(lines: readonly CombatStrengthLine[]): number {
  let total = 0;
  for (const line of lines) total += line.amount;
  return total;
}

// --- a general in the field -------------------------------------------------

/**
 * What a **standing great general** is worth to this piece, as the one labelled
 * line it adds — or nothing (user, 2026-08-28: "units within two hexes gain +3
 * combat strength").
 *
 * A *passive* aura, and that is the whole shape of it: the general's own act
 * (`greatPersonActAt`, the timed strength it hangs on a column for a few turns)
 * spends the piece, while this is what the piece is worth for as long as it is
 * left standing on the board. The two are separate numbers in `rules.greatPeople`
 * for exactly that reason — they are the two halves of the decision a player
 * makes about a general, and a designer sharpening one must be able to leave the
 * other alone.
 *
 * Four rules, and each is a sentence:
 *
 *   · **Soldiers only.** `isCombatant`, which is also why a general never
 *     stiffens *itself*: it is a civilian, it cannot hold a hex, and an aura
 *     that made the aura-bearer harder to kill would be a rule about hiding
 *     rather than about leading.
 *   · **One's own side.** Friendly by owner, the same reading everything else in
 *     this file gives the word.
 *   · **Auras do not stack.** The sweep returns at the *first* general in reach,
 *     so a second one beside the same column is worth nothing — which is what
 *     stops a stack of generals being the strongest army in the game.
 *   · **`state.units` in array order**, never a `Map`, because "the first
 *     general in reach" is an outcome and outcomes are settled by sweep order
 *     (hard rule 2). Two generals equidistant give the same line on every
 *     machine and on every replay.
 *
 * Read on **both sides** by `planCombat`, like every other flat line: a general
 * is worth the same to a charge and to a shield wall.
 */
export function generalAuraLines(state: GameState, unit: Unit): CombatStrengthLine[] {
  // The rule book's figure, and the share an empire's law adds to it (Dominion
  // batch D8, The Strategoi doubles it), taken once and floored. Since
  // Dominion batch D12 a flat step joins the figure before the share (The
  // Marshalate's +1 for each great general gained, at most +5), so with both
  // cards the aura is (3 + 5) × 2 (the triage's reading 22).
  const base = RULES.greatPeople.generalAuraStrength + cardAmplifierFlat(state, unit.ownerId, 'generalAura');
  const amount = Math.floor((base * (100 + cardAmplifier(state, unit.ownerId, 'generalAura'))) / 100);
  if (amount === 0) return [];
  if (!isCombatant(unitDef(unit.type))) return [];
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return [];
  // The Marshals of the Empire's reach is one hex longer.
  const range = RULES.greatPeople.generalAuraRange + cardAmplifierFlat(state, unit.ownerId, 'generalAuraRange');
  const eye = tileHex(here);
  for (const other of state.units) {
    if (other.ownerId !== unit.ownerId) continue;
    if (unitDef(other.type).greatWork !== true) continue;
    const person = other.person;
    if (person === undefined || !isGreatPersonId(person)) continue;
    const def = greatPersonDef(person);
    if (def.family !== 'general') continue;
    const stands = getTileAt(state.map, other.col, other.row);
    if (!stands) continue;
    if (wrappedDistance(state.map, eye, tileHex(stands)) > range) continue;
    return [{ source: `Great general · ${def.name}`, amount }];
  }
  return [];
}

/**
 * What a **standing inquisitor** is worth to this piece, as the one labelled line
 * it adds — or nothing (Entry LVIII, The Holy Office: "+2 combat strength to
 * adjacent units").
 *
 * `generalAuraLines` one agent over, deliberately built as its twin rather than
 * as a variation, so the two auras cannot drift into two theories of what an
 * aura is. It keeps all four of that function's rules:
 *
 *   · **Soldiers only** (`isCombatant`), which is also why an inquisitor never
 *     stiffens itself — it is a civilian, and an aura that made the aura-bearer
 *     harder to kill would be a rule about hiding rather than about leading;
 *   · **one's own side**, friendly by owner;
 *   · **auras do not stack** — the sweep returns at the first inquisitor in
 *     reach, so a second one beside the same column is worth nothing;
 *   · **`state.units` in array order**, never a `Map`, because "the first
 *     inquisitor in reach" is an outcome and outcomes are settled by sweep order.
 *
 * The one rule it does *not* share is the radius: `religion.inquisitorAuraRange`
 * is one hex where a general's is two. An inquisitor is a bodyguard walking with
 * a column, not a commander behind it — and a piece that had to be *adjacent*
 * is a piece that can be killed by getting to it.
 *
 * It reads `UnitDef.purges`, never a type name, and never `religion.ts` — which
 * is what keeps this module out of a cycle with it. Read on **both sides** by
 * `planCombat`, like every other flat line.
 */
export function inquisitorAuraLines(state: GameState, unit: Unit): CombatStrengthLine[] {
  const amount = RULES.religion.inquisitorAuraStrength;
  if (amount === 0) return [];
  if (!isCombatant(unitDef(unit.type))) return [];
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return [];
  const range = RULES.religion.inquisitorAuraRange;
  const eye = tileHex(here);
  for (const other of state.units) {
    if (other.ownerId !== unit.ownerId) continue;
    if (unitDef(other.type).purges !== true) continue;
    const stands = getTileAt(state.map, other.col, other.row);
    if (!stands) continue;
    if (wrappedDistance(state.map, eye, tileHex(stands)) > range) continue;
    return [{ source: unitDef(other.type).name, amount }];
  }
  return [];
}

// --- the naval line ---------------------------------------------------------

/**
 * The strength lines a **roster row** carries into this fight — the Trireme's
 * "+5 against ranged ships", the Fire Ship's "−5 Fragile hull", the Frigate's
 * "+10 Bombardment".
 *
 * `cardCombatLines`' sibling and deliberately the same shape (`buildingCityStat`
 * and `cardCityStat` make the identical pair one system over): a card's line is
 * a fact about the *law* and this is a fact about the *type*, so the two lists
 * concatenate in `planCombat`'s fold with no translation and the forecast card
 * itemises a hull's own advantage exactly as it itemises a doctrine's.
 *
 * Read on **whichever side the row is on**, once per side, which is what makes
 * the triangle symmetric with no second implementation: the Trireme's line pays
 * when it charges a Fire Ship and when a Fire Ship charges it, because both are
 * "a light hull in a fight with a ranged hull".
 *
 * Every clause is a narrowing and absent means "always" — `side`, `vsKind`,
 * `vsCity`, `vsModelClass` — and the city one is asymmetric on purpose: a town
 * has no silhouette, so a `vsModelClass` line never pays against walls (see
 * `UnitCombatLine`).
 */
function rowCombatLines(
  def: UnitDef,
  side: 'attacker' | 'defender',
  kind: CombatKind,
  vsType: UnitTypeId | undefined,
  vsCity: boolean,
): CombatStrengthLine[] {
  const posture = side === 'attacker' ? 'attack' : 'defend';
  const lines: CombatStrengthLine[] = [];
  for (const line of def.combatLines ?? []) {
    if (line.side !== undefined && line.side !== 'both' && line.side !== posture) continue;
    if (line.vsKind !== undefined && line.vsKind !== kind) continue;
    if (line.vsCity !== undefined && line.vsCity !== vsCity) continue;
    if (line.vsModelClass !== undefined) {
      if (vsType === undefined) continue;
      if (unitDef(vsType).modelClass !== line.vsModelClass) continue;
    }
    lines.push({ source: line.label, amount: line.amount });
  }
  return lines;
}

/**
 * What being **on the water** is worth to a piece that does not belong there —
 * the escort's shelter, or the price of having none.
 *
 * Exactly one of two lines, never both, and never anything for a ship (a hull
 * *is* the water; it takes no penalty for being on it) or for a piece standing
 * on dry land.
 *
 *   · **Escort.** A friendly *light* hull sharing the hex means the passenger
 *     defends at the ship's strength: the line is the difference, so the fold
 *     lands exactly on the hull's number before the ground and the trench are
 *     added. It never subtracts — a soldier stronger than the ship escorting it
 *     is simply not helped — because "defends at the hull's strength" is a
 *     floor, and a fast hull that made a legion easier to kill would be a card
 *     nobody would ever play.
 *   · **At sea.** Otherwise, `rules.naval.atSeaPenalty` off. A column caught mid
 *     crossing is a column that cannot form up, and it is the whole reason a
 *     light hull is worth building alongside an invasion.
 *
 * The escort is asked of `hitAndRun`, the light line's own marker: the roster
 * says what a hull is for, and a model class is art. `stacksFreely` pieces are
 * skipped so a caravan sharing the hex is neither an escort nor in the way.
 */
export function seaDefenceLines(
  state: GameState,
  defender: Unit,
  tile: Tile,
): CombatStrengthLine[] {
  const def = unitDef(defender.type);
  // Both halves of "afloat" in one reading — see `isEmbarked`, which the four
  // waterline rules share so that "a land piece on water" is one sentence.
  if (!isEmbarked(def, tile)) return [];
  for (const other of state.units) {
    if (other.id === defender.id) continue;
    if (other.ownerId !== defender.ownerId) continue;
    if (other.col !== tile.col || other.row !== tile.row) continue;
    const hull = unitDef(other.type);
    if (!isNaval(hull) || hull.hitAndRun !== true) continue;
    const lift = hull.combatStrength - def.combatStrength;
    return lift > 0 ? [{ source: `Escort · ${hull.name}`, amount: lift }] : [];
  }
  const penalty = RULES.naval.atSeaPenalty;
  return penalty === 0 ? [] : [{ source: 'At sea', amount: -penalty }];
}

/** Everything a forecast says, and everything the notice line needs. */
export interface CombatForecast {
  kind: CombatKind;
  attackerId: number;
  /** The defending unit's id, or `null` when a city is the target. */
  defenderUnitId: number | null;
  /** The defending city's id, or `null` when a unit is the target. */
  defenderCityId: number | null;
  attackerName: string;
  defenderName: string;
  /**
   * Effective strengths, every modifier already in them — and the **fold** of
   * the two breakdowns below, never a second computation. See
   * `CombatStrengthLine`.
   */
  attackerStrength: number;
  defenderStrength: number;
  /** How each strength above was reached, in the order a card should print it. */
  attackerLines: CombatStrengthLine[];
  defenderLines: CombatStrengthLine[];
  /**
   * The defender's terrain share, in **strength points** — the fold of
   * `explainTerrainDefense`. Always 0 for a city: the walls are the terrain.
   */
  terrainBonus: number;
  /** Its fortification share, in strength points. Always 0 for a city. */
  fortifyBonus: number;
  /**
   * Every flat bonus already counted into the two strengths above, in the order
   * a card should print them. Empty for an ordinary fight between two empires.
   */
  bonuses: CombatBonusLine[];
  /** True when a melee attack would cross a river and pay for it. */
  acrossRiver: boolean;
  /** Damage at the midpoint roll — what the reducer deals on an average die. */
  damageToDefender: number;
  damageToAttacker: number;
  /** The same two numbers at the ends of the roll band. */
  damageToDefenderMin: number;
  damageToDefenderMax: number;
  damageToAttackerMin: number;
  damageToAttackerMax: number;
  attackerHp: number;
  attackerMaxHp: number;
  defenderHp: number;
  defenderMaxHp: number;
  /** Melee on a civilian: it changes hands and nobody is hurt. */
  capturesUnit: boolean;
  /**
   * Melee on a **laden caravan**: it is destroyed and its cargo paid to the
   * attacker's nearest city, rather than changing hands (the trade pass).
   *
   * A forecast flag beside `capturesUnit` rather than a branch inside the
   * resolution, so the *preview* tells the truth too: a player about to ride
   * down a trader is shown a kill and not a capture, and the two cannot disagree
   * because they read the same plan.
   */
  plundersUnit: boolean;
  /**
   * Melee on a beaten city with nobody left holding it: it changes hands —
   * unless the attacker is the wild, which never takes a city (see the
   * `capturesCity` clause in `planCombat`).
   */
  capturesCity: boolean;
  /**
   * **Melee on the garrison of a beaten town: kill him and the town is yours in
   * the same blow** (user, 2026-09-09).
   *
   * `capturesCity`'s conditional twin, and the split is the honest one: that one
   * is a promise the board can keep on its own, this one is a promise about a
   * *roll* — everything but the kill is already decided here, and the kill is
   * the die. A card printing it says "and takes the town if it falls", which is
   * exactly what the player is being asked to gamble on.
   *
   * False for a bow, for the wild, and for a winner that could not stand in the
   * gate it just emptied. See the `capturesCityOnKill` clause in `planCombat`.
   */
  capturesCityOnKill: boolean;
  /**
   * Which beat of the siege this attack is — present **only** when the attacked
   * hex holds a foreign city, absent for every fight on open ground.
   *
   * It is a fact about the *board* rather than about this attacker, so it is
   * `'capture'` for an archer too, and `capturesCity` is what says whether this
   * particular blow may walk in. That split is deliberate: the card wants to say
   * "the walls are down" to the archer as well, and then say that shooting will
   * not finish it.
   */
  cityPhase?: CityAttackPhase;
  /**
   * The defender's own cards that change how much damage it takes (The Truce of
   * God, The Volley Fire), with the percentage of each. The damage figures above
   * already hold them. Absent when no card does.
   */
  damageTakenLines?: { source: string; percent: number }[];
}

export type CombatPreview = ({ ok: true } & CombatForecast) | { ok: false; error: string };

/**
 * The whole computation, before anybody decides what to do with it.
 *
 * The plan carries the *unrolled* damage on each side — the real number the
 * curve produces at a roll of exactly 1 — plus the forecast built from it. That
 * split is the one-evaluator rule made structural: `previewCombat` throws the
 * bases away and reports the forecast, `applyCombat` keeps them and multiplies
 * by the die. Neither of them recomputes anything.
 */
interface CombatPlan {
  forecast: CombatForecast;
  attacker: Unit;
  target: AttackTarget;
  tile: Tile;
  /** Unrolled damage the attacker deals. Already clamped where a rule clamps it. */
  baseToDefender: number;
  /** Unrolled counter-damage. Zero whenever there is no counter-attack. */
  baseToAttacker: number;
  /** Hit points the defender cannot be taken below. 1 for a bombarded city. */
  defenderFloor: number;
  /**
   * True when this blow takes the town's walls to the floor whatever the roll —
   * The Great Bombards (Dominion batch D2, `BehaviorRuleId`'s
   * `breachInOneBlow`). The forecast and `applyCombat` both read it, so the
   * card and the fight agree.
   */
  breaches: boolean;
}

/** The curve. One line, and the only place it is written down. */
function curve(strongerBy: number): number {
  return COMBAT.baseDamage * Math.exp(COMBAT.strengthExponent * strongerBy);
}

/**
 * One unrolled damage figure turned into hit points at a given roll.
 *
 * Floored at 1 whenever there is any damage at all: a fight that connected did
 * *something*, and a rounding rule that let an even match deal zero would make a
 * hopeless attack free. A base of zero — no counter-attack, a captured civilian —
 * stays zero, because that is the absence of a blow rather than a small one.
 */
function damageAtRoll(base: number, roll: number): number {
  if (base <= 0) return 0;
  return Math.max(1, Math.round(base * roll));
}

function clampDamage(value: number, hp: number, floor: number): number {
  return Math.max(0, Math.min(value, hp - floor));
}

/**
 * **A stance the piece is not in** — "suppose it were standing here, and suppose
 * its turn were still ahead of it" (user ruling, 2026-09-15: "the unit overview
 * should show the combat odds regardless of movement/adjacency, players need a
 * way to compare strength without marching their units into combat").
 *
 * A comparison, and never an order: `applyCombat` passes none, so nothing the
 * reducer resolves can be planned from a hex its piece is not on. What it buys
 * is that the *same* evaluator answers both questions — the card a player reads
 * about an enemy three hexes off is built by the function that will resolve the
 * blow when the march finally happens, rather than by a second theory of
 * strength kept in the interface.
 *
 * It moves only *where the piece stands* and *whether its turn is spent*. The
 * ground, the fortification, the walls, the auras, the waterline and the war are
 * all still asked, and still refuse — see `combatForecast` and `standToStrike`
 * in `controls.ts`, which choose the hex and print a refusal as a refusal.
 */
interface CombatStance {
  /** The hex the attacker is imagined to be standing on. */
  from: Cell;
}

/**
 * Builds the plan, or explains why there is no attack to plan.
 *
 * Everything is checked here and nothing is written, which is what lets the
 * command handler be four lines and still honour the validate-fully contract:
 * a refused attack cannot have touched the state, because the only function
 * that looked at it was this one.
 */
function planCombat(
  state: GameState,
  attackerId: number,
  cell: Cell,
  stance?: CombatStance,
): { ok: true; plan: CombatPlan } | { ok: false; error: string } {
  const standing = unitById(state, attackerId);
  if (!standing) return { ok: false, error: `No unit with id ${String(attackerId)}` };

  const def = unitDef(standing.type);
  if (!isCombatant(def)) return { ok: false, error: `A ${def.name} cannot attack` };
  /**
   * The two readiness clauses are the two a *comparison* does not ask: a spent
   * piece is still worth what it is worth, and a player comparing strength has
   * not ordered anything yet. Everything below this line is asked of both.
   */
  if (stance === undefined) {
    if (standing.movesLeft <= 0) {
      return { ok: false, error: `Unit ${standing.id} has no movement left` };
    }
    if (standing.hasAttacked) {
      return { ok: false, error: `Unit ${standing.id} has already attacked this turn` };
    }
  }
  /**
   * The imagined piece: a copy standing somewhere else, so that every line below
   * — the auras that read a position, the ford, the waterline — reads the hex
   * the comparison is about without a second parameter threaded through any of
   * them. The real piece is untouched, and the copy never leaves this function
   * except inside a plan `previewCombat` throws away.
   */
  const attacker =
    stance === undefined ? standing : { ...standing, col: stance.from.col, row: stance.from.row };

  const from = getTileAt(state.map, attacker.col, attacker.row);
  if (!from) return { ok: false, error: `Unit ${attacker.id} is not on the map` };
  // `getTileAt` wraps the column, so an un-wrapped target from the UI resolves
  // to the tile the player actually clicked.
  const tile = getTileAt(state.map, cell.col, cell.row);
  if (!tile) return { ok: false, error: 'That tile is off the map' };
  if (tile.col === from.col && tile.row === from.row) {
    return { ok: false, error: `Unit ${attacker.id} cannot attack its own tile` };
  }

  const target = attackTargetAt(state, tile.col, tile.row, attacker.ownerId);
  if (!target) {
    return { ok: false, error: 'Nothing to attack on this tile' };
  }
  /**
   * **The waterline**, asked of the piece rather than of the hex (module
   * docblock, *Across the waterline*).
   *
   * `attackTargetAt` above is the reading with no attacker in hand, so the
   * sentence itself is asked here — one clause, one evaluator, and the tint
   * (`previewCombat`), the forecast card and the reducer refuse together. It
   * comes immediately after the target for the war clause's reason exactly: the
   * refusal names what is being aimed at, so there has to be something aimed at
   * first, and no strength is folded for a fight that may not happen.
   */
  const distance = wrappedDistance(state.map, tileHex(from), tileHex(tile));
  const kind = attackKind(state, attacker, distance);
  const waterline = waterlineError(state, attacker, target, tile.col, tile.row, kind);
  if (waterline !== null) return { ok: false, error: waterline };
  // **The screen** (Dominion batch D8, Combined Arms), in the same place and
  // for the waterline's reason.
  const screened = screenError(state, target, kind);
  if (screened !== null) return { ok: false, error: screened };

  /**
   * **The one big reversal**: an empire may not strike another empire it is not
   * at war with (`docs/war-diplomacy.md`, section 5).
   *
   * One clause, in the one evaluator every blow is planned by, so the reducer,
   * the forecast card and the attackable-tile tint refuse it as one — exactly
   * the way the fog clause below is a single rule with three readers. It is
   * asked *after* the target is known, because the sentence names the empire
   * and there is no empire to name until something is being aimed at; and it is
   * asked before any strength is folded, because a fight that may not happen
   * has no numbers.
   *
   * `atWar` answers *true* for the wild without reading the register (see
   * `wars.ts`), so a raider still raids and a column still storms a camp: this
   * clause is invisible to every game that has never declared anything.
   */
  const defenderId = target.city ? target.city.ownerId : target.unit!.ownerId;
  if (!atWar(state, attacker.ownerId, defenderId)) {
    // The seat's people, never its palette colour (2026-11-18).
    const them = seatPeople(state, defenderId);
    return { ok: false, error: `You are not at war with the ${them}` };
  }
  // Which beat of the siege this is, read off the same board `attackTargetAt`
  // just read — the two cannot disagree, because the second is written in terms
  // of the first (`cityAttackPhase`). `undefined` on open ground, and that
  // absence is the forecast's own answer to "is there a town here at all".
  const cityPhase = cityAttackPhase(state, tile.col, tile.row, attacker.ownerId) ?? undefined;

  if (kind === 'melee') {
    if (distance !== 1) {
      // A piece that shot a short while ago is told when it may shoot again.
      const shot = def.timedShot;
      if (shot !== undefined && distance <= shot.range) {
        return {
          ok: false,
          error: `${def.name} can attack from ${shot.range} hexes away again on turn ${(attacker.lastShotTurn ?? 0) + shot.everyTurns}`,
        };
      }
      return {
        ok: false,
        error: `${def.name} must be adjacent to attack (${distance} tiles away)`,
      };
    }
  } else {
    // Skirmishers' Creed. Through `cardUnitStat`, which is the single evaluator
    // for the stat — so the reducer, the forecast and the attackable-tile tint
    // all agree about how far an archer reaches.
    const range = attackRange(state, attacker);
    if (distance > range) {
      return {
        ok: false,
        error: `${def.name} has range ${range} and the target is ${distance} tiles away`,
      };
    }
    if (!hasLineOfSight(state.map, from, tile)) {
      return { ok: false, error: `${def.name} has no line of sight to that tile` };
    }
  }

  /**
   * The one place fog of war is a *rule* rather than a mask.
   *
   * Everything else about visibility is presentation — the reducer is omniscient
   * and a unit may be marched into ground nobody has charted (see
   * `visibility.ts`). Shooting is different, because an attack names a tile and
   * the player has to have had a reason to name it: an archer that could loose
   * at a hex its empire cannot see would be a player reading the game's own
   * memory rather than the board.
   *
   * Asked *after* range and line of sight so the sentence a player reads is the
   * most specific true one — "out of range" and "no line of sight" are both
   * sharper answers than "you cannot see there", and a melee unit adjacent to
   * something invisible is a case that cannot arise anyway (a unit lights its own
   * neighbours). It is asked inside `planCombat`, so the attackable-tile tint,
   * the forecast card and the reducer refuse it as one.
   */
  if (!isVisibleTo(state, attacker.ownerId, tile.col, tile.row)) {
    return {
      ok: false,
      error: `${def.name} cannot see that tile`,
    };
  }

  /**
   * **An archer does not shoot a settler; it walks over and takes it** (user,
   * 2026-09-05, `docs/flags.md` note 22: "archers should capture civilian units
   * when right clicking them, right now they ranged attack").
   *
   * A hex holding nothing but somebody else's civilians is taken by *walking
   * onto it* — the one capture seam, `arriveOnTile` — and that has been the
   * melee rule since 2026-08-28. A bow had no way to say it: the only gesture
   * aimed at a hex was a shot, so the piece a player meant to capture died.
   * The gesture that was missing is an ordinary march (`canTransit` now lets a
   * soldier onto that ground), and this is the other half — the rule stated
   * where the **log** can see it, so it holds for the bot, for a replay and for
   * a hand-written command, and not only for the pointer.
   *
   * Refused rather than quietly turned into a move: a command means what it
   * says, and `applyCommand` may not hand back a different verb than the one it
   * was given. The sentence is the ruling in the player's own words, and it
   * names the piece so the answer to "why not" is also the instruction.
   *
   * `takesByWalking` is asked rather than "is the target a civilian" because the
   * refusal has to be true: it is `canStopOn` underneath, so a bow aimed at an
   * embarked worker on the coast — ground no landsman may stand on — still
   * shoots. Since 2026-09-09 the bow is the *only* thing that reaches it: a
   * sword may not strike at the water at all (*Across the waterline*), where it
   * used to ride the worker down under `capturesUnit`'s `canAdvanceOnto` clause.
   * The two rules are still the same idea read from either end — a hex you
   * cannot stand on is not a hex you can take.
   *
   * Asked **last of the gates**, after the fog clause above, and that placement
   * is the rule and not a preference: this sentence names the piece standing on
   * the hex, so asking it of ground the empire cannot see would hand a player
   * the game's own memory — the very thing the fog clause is there to refuse.
   * Range and line of sight come first for the ordinary reason: they are sharper
   * true sentences, and a right-click never reaches this refusal anyway
   * (`controls.ts` sends the march instead).
   *
   * Melee is deliberately untouched. A blow on a lone civilian is already the
   * step onto its hex, the wild's thieves are built on it (`barbarians.ts`), and
   * every save in existence replays through it.
   */
  if (kind === 'ranged' && takesByWalking(state, attacker, tile)) {
    const prey = target.unit!;
    const preyDef = unitDef(prey.type);
    // A laden caravan is the one civilian that is *not* taken: arriving on its
    // hex plunders it (`arrival.ts`). Same rule, honest sentence.
    const fate =
      trades(preyDef) && prey.trade !== undefined
        ? 'plundered by walking onto it'
        : 'taken by walking onto it';
    return { ok: false, error: `A ${preyDef.name} is ${fate}, not shot at` };
  }

  // --- strengths ---------------------------------------------------------

  // Flat strength points now, itemised by the table itself so the forecast can
  // print "Hills +3" beside "Forest +2" — see `explainTerrainDefense`.
  const terrainLines = explainTerrainDefense(tile.terrain, tile.feature, tile.hills);
  let terrainBonus = 0;
  for (const line of terrainLines) terrainBonus += line.amount;
  const acrossRiver = kind === 'melee' && crossesRiver(state.map, from, tile);
  const bonuses: CombatBonusLine[] = [];

  /**
   * **A melee attack across a river** costs the attacker a flat number of
   * strength points, `rules.combat.riverAttackPenaltyPoints` (the user's ruling
   * of 2026-11-21 in `docs/flags.md`). It is one more flat line on the
   * attacker's side, so it does not grow with the unit's own strength. It is
   * pushed first so that the forecast prints it straight after the unit's
   * strength and the cards' percentage, which is where the river line printed
   * before.
   */
  const riverPoints = COMBAT.riverAttackPenaltyPoints;
  if (acrossRiver && riverPoints !== 0) {
    bonuses.push({ source: 'Across a river', side: 'attacker', amount: -riverPoints });
  }
  /**
   * **A land piece's shot at a hull**, one flat line on the attacker's side in
   * the same place (`landVsShipPoints`). A shot is never a melee attack, so it
   * never meets the river line. The label is the one the forecast printed when
   * the rule was a percentage, without the percentage.
   */
  const hullPoints = landVsShipPoints(def, target);
  if (hullPoints !== 0) {
    bonuses.push({ source: 'Against a hull', side: 'attacker', amount: hullPoints });
  }

  /**
   * The wild's tax, from whichever side is paying it.
   *
   * One rule read twice: an empire fighting barbarians is `combatBonus` stronger
   * **attacking or defending**, so the question is only ever "is the other side
   * the wild, and am I not". The barbarian never gets it — against another
   * empire's raider there is nothing to be steadier than.
   */
  const defenderOwnerId = defenderId;
  const attackerDifficulty = difficultyStrength(state, attacker.ownerId);
  if (attackerDifficulty) bonuses.push({ source: 'Difficulty', side: 'attacker', amount: attackerDifficulty });
  // A city's base strength already includes its difficulty line.
  if (target.unit) {
    const defenderDifficulty = difficultyStrength(state, defenderOwnerId);
    if (defenderDifficulty) bonuses.push({ source: 'Difficulty', side: 'defender', amount: defenderDifficulty });
  }
  const wildBonus = RULES.barbarians.combatBonus;
  if (wildBonus !== 0) {
    if (!isBarbarian(state, attacker.ownerId) && isBarbarian(state, defenderOwnerId)) {
      bonuses.push({ source: 'Against barbarians', side: 'attacker', amount: wildBonus });
    } else if (isBarbarian(state, attacker.ownerId) && !isBarbarian(state, defenderOwnerId)) {
      bonuses.push({ source: 'Against barbarians', side: 'defender', amount: wildBonus });
    }
  }
  /**
   * **The strength a piece was trained with**, both sides — Professional
   * Soldiers, the Terracotta Army, and the second reading of a piece's stamp
   * (`unitStampStrength`, `unitData.ts`).
   *
   * A labelled line and never a bigger number beside the roster's name, which is
   * hard rule 5 at the scale of one soldier: a player looking at the forecast
   * has to be able to see that the extra point came from the muster and not from
   * the ground. It is a fact about *the piece* rather than about the empire that
   * holds it today — the law that stamped it may have been unslotted years ago —
   * so it is read off the unit here rather than through `cardCombatLines`, which
   * asks what the cards say now.
   *
   * Labelled "Training" since batch WC3. It used to say "Veteran", which is now
   * the name of the first rank, and a forecast printing "Veteran" twice for two
   * different reasons would leave the player unable to tell them apart.
   */
  const trained = (unit: Unit, side: 'attacker' | 'defender'): void => {
    const amount = unitStampStrength(unit);
    if (amount !== 0) bonuses.push({ source: 'Training', side, amount });
  };
  trained(attacker, 'attacker');
  if (target.unit) trained(target.unit, 'defender');
  /**
   * **The piece's rank**, both sides (batch WC3, `ranks.ts`): one flat line,
   * "Veteran +3" or "Elite +6", from the experience the piece has earned.
   *
   * Beside the training line, because both are facts about the piece itself
   * that travel with it whoever holds it. A town has no rank: at the walls beat
   * the town defends with what it derives, and the garrison's rank counts only
   * once the garrison is the thing being struck.
   */
  const ranked = (unit: Unit, side: 'attacker' | 'defender'): void => {
    for (const line of rankStrengthLines(unit)) {
      bonuses.push({ source: line.source, side, amount: line.amount });
    }
  };
  ranked(attacker, 'attacker');
  if (target.unit) ranked(target.unit, 'defender');
  /**
   * The empire's law, both sides, generalised from the wild's tax above.
   *
   * Every Statecraft strength line is a `CombatBonusLine` with a label — which
   * is the whole reason `combatCardLine` is one hook rather than seven cards'
   * worth of special cases — so it is counted into the strengths *and* itemised
   * on the forecast card. A card that only mattered inside the reducer would be
   * a card the player could not plan around.
   *
   * The situation is the same triple `planCombat` already has, asked once per
   * side. The defender's side is asked of the *defending unit's* owner, so a
   * card is always read for the empire that holds it.
   */
  const situationFor = (unit: Unit, side: 'attacker' | 'defender'): CombatSituation => {
    const opponent = side === 'attacker' ? target.unit : attacker;
    const opponentCity = side === 'attacker' ? target.city : null;
    return {
      unit,
      side: side === 'attacker' ? 'attack' : 'defend',
      tile,
      vsBarbarians:
        side === 'attacker'
          ? isBarbarian(state, defenderOwnerId)
          : !isBarbarian(state, defenderOwnerId) && isBarbarian(state, attacker.ownerId),
      vsCity: target.city !== null,
      targetHp: opponentCity
        ? opponentCity.hp
        : unitHp(opponent!, unitHealthBonus(state, opponent!.ownerId)),
      targetMaxHp: opponentCity
        ? cityMaxHp(opponentCity, townShelf(state, opponentCity), state)
        : unitMaxHp(opponent!, unitHealthBonus(state, opponent!.ownerId)),
      // **The piece on the other side**, whichever side is asking — Lautaro's "+3
      // vs mounted". Absent when the thing opposite is a city, which has no
      // silhouette, so a `vsClass` line simply does not pay against walls.
      vsType: side === 'attacker' ? target.unit?.type : attacker.type,
      // And what it is *worth* — Spartacus' "attacking a stronger unit". The
      // roster's base figure, never this fold: a strength line that read the
      // ledger it is about to join would be a line inside its own sum. Absent
      // against a city for `vsType`'s reason exactly.
      vsStrength:
        side === 'attacker'
          ? target.unit === null
            ? undefined
            : unitDef(target.unit.type).combatStrength
          : unitDef(attacker.type).combatStrength,
      // And **whose** it is — Spartacus' other half, "against a wider empire".
      // Present against a city as well as against a piece, unlike the two fields
      // above: walls have no silhouette and no base strength, but a town has an
      // owner, and the realms are what this one compares.
      vsOwnerId: side === 'attacker' ? defenderOwnerId : attacker.ownerId,
      // Weight of Numbers (Dominion batch D8): what the attacker is striking, by
      // its entity id (`strikeTargetId`). The defender's side names no target.
      ...(side === 'attacker' ? { targetId: strikeTargetId(target) } : {}),
    };
  };
  for (const line of cardCombatLines(state, situationFor(attacker, 'attacker'))) {
    bonuses.push({ source: line.source, side: 'attacker', amount: line.amount });
  }
  if (target.unit) {
    for (const line of cardCombatLines(state, situationFor(target.unit, 'defender'))) {
      bonuses.push({ source: line.source, side: 'defender', amount: line.amount });
    }
  }
  /**
   * The empire's **resources**, both sides — obsidian's point on melee.
   *
   * The cards' clause one table over and read by the same function
   * (`combatLineAmount`), so a strength line means the same thing whichever row
   * declares it. It lands in the same `bonuses` list, is counted into the same
   * two strengths and is itemised on the same forecast card, which is what keeps
   * a player able to see where every point came from.
   */
  for (const line of resourceCombatLines(state, situationFor(attacker, 'attacker'))) {
    bonuses.push({ source: line.source, side: 'attacker', amount: line.amount });
  }
  if (target.unit) {
    for (const line of resourceCombatLines(state, situationFor(target.unit, 'defender'))) {
      bonuses.push({ source: line.source, side: 'defender', amount: line.amount });
    }
  }
  /**
   * **The ground's own works.** A citadel is the one improvement that is worth
   * something to whoever stands on it (`ImprovementDef.defense`), and it joins
   * as one more labelled line on the defender's side rather than as a term in
   * the multiplier — for `CombatBonusLine`'s stated reason: a fact about the
   * *hex* that is not the terrain must not scale with the terrain, and a
   * forecast that said "+8" with no reason beside it is what a breakdown exists
   * to prevent.
   *
   * It pays whoever is defending the hex, not whoever built it. That is the
   * Civ rule and the honest one — a captured citadel is a captured fort.
   */
  if (tile.improvement !== undefined) {
    const fortification = improvementDef(tile.improvement).defense ?? 0;
    if (fortification !== 0) {
      bonuses.push({
        source: improvementDef(tile.improvement).name,
        side: 'defender',
        amount: fortification,
      });
    }
  }
  /**
   * **A general in the field**, on whichever side has one standing near enough.
   *
   * Beside the citadel's line for the citadel's reason: it is a fact about
   * *where the piece is standing* rather than about the ground it is standing
   * on, so it is a flat labelled point total and never a term in a multiplier —
   * and it is named, so a forecast says which general is doing it. See
   * `generalAuraLines`, which is the whole rule.
   *
   * A city gets none: a town is not a unit, it defends with a garrison it
   * derives, and a general standing in the streets is already stiffening
   * whatever soldier is on the parapet with it.
   */
  for (const line of generalAuraLines(state, attacker)) {
    bonuses.push({ source: line.source, side: 'attacker', amount: line.amount });
  }
  if (target.unit) {
    for (const line of generalAuraLines(state, target.unit)) {
      bonuses.push({ source: line.source, side: 'defender', amount: line.amount });
    }
  }
  /**
   * **The inquisitor's aura**, the general's read one agent over and folded in
   * exactly the same way, on both sides, as one flat labelled line. See
   * `inquisitorAuraLines` for the four rules it keeps and the one it does not.
   */
  for (const line of inquisitorAuraLines(state, attacker)) {
    bonuses.push({ source: line.source, side: 'attacker', amount: line.amount });
  }
  if (target.unit) {
    for (const line of inquisitorAuraLines(state, target.unit)) {
      bonuses.push({ source: line.source, side: 'defender', amount: line.amount });
    }
  }
  /**
   * **The naval triangle**, all three of it, and every part is a flat labelled
   * line joining the list every other advantage joins.
   *
   * The roster's own lines first (`rowCombatLines`) — the light hull's edge over
   * a gun deck, the ranged hull's fragility when a melee catches it, the
   * frigate's bombardment — read on whichever side the row is on, so one table
   * answers for an attack and for a defence. Then the water, on the defender
   * only: a piece caught crossing is worth less unless a light hull is standing
   * over it, which is what `seaDefenceLines` is. The line of battle (a bonus for
   * each friendly heavy ship beside a heavy ship) was removed by the user's
   * ruling of 2026-11-23.
   *
   * That is the whole of the triangle in the simulation. There is no naval
   * branch in the damage curve, no second evaluator and no clause anywhere that
   * asks whether a fight is at sea — data rows and two folds, which is
   * the same bargain a luxury's signature and a card's effect make.
   */
  for (const line of rowCombatLines(
    def,
    'attacker',
    kind,
    target.unit?.type,
    target.city !== null,
  )) {
    bonuses.push({ source: line.source, side: 'attacker', amount: line.amount });
  }
  if (target.unit) {
    for (const line of rowCombatLines(
      unitDef(target.unit.type),
      'defender',
      kind,
      attacker.type,
      false,
    )) {
      bonuses.push({ source: line.source, side: 'defender', amount: line.amount });
    }
    for (const line of seaDefenceLines(state, target.unit, tile)) {
      bonuses.push({ source: line.source, side: 'defender', amount: line.amount });
    }
  }

  // A Naffatun shoots with the strength it fights with, so its row names no
  // second figure.
  const attackerStat = kind === 'ranged' ? (def.rangedStrength ?? def.combatStrength) : def.combatStrength;
  const attackerLines: CombatStrengthLine[] = [{ source: def.name, amount: attackerStat }];
  for (const line of bonuses) {
    if (line.side === 'attacker') attackerLines.push({ source: line.source, amount: line.amount });
  }

  const attackerStrength = foldCombatStrength(attackerLines);
  let defenderFortify = 0;
  let defenderName: string;
  let defenderHp: number;
  let defenderMaxHp: number;
  /** The defender's half of the same breakdown. Folds to `defenderStrength`. */
  const defenderLines: CombatStrengthLine[] = [];

  if (target.city) {
    // A city's walls *are* its terrain: no ground bonus on top of them.
    // Militia Levies, Mountain Hold, Frontier Forts. A list rather than a number
    // so the forecast can itemise it (rule 5): a "+11" beside the walls with no
    // reason beside it is exactly what a breakdown exists to prevent.
    const walls = cardCityStat(state, target.city, 'defense');
    for (const line of walls) {
      bonuses.push({ source: line.source, side: 'defender', amount: line.amount });
    }
    // And the walls the town actually *built*, beside the ones its law raised.
    // Two tables, one list: the forecast itemises a palisade exactly as it
    // itemises Frontier Forts, and `bonusFor` folds both without knowing which
    // is which.
    for (const line of buildingCityStat(townShelf(state, target.city), 'defense')) {
      bonuses.push({ source: line.source, side: 'defender', amount: line.amount });
    }
    // **The town's own half**, and it is a fold like everything else: the
    // strongest unit this empire could train, floored, plus the citizens — see
    // `explainCityStrength`, which is the one derivation of it. The walls and
    // the law are already `bonuses` and are folded through `bonusFor` like every
    // other line, so nothing here adds a palisade a second time.
    const own = explainCityStrength(state, target.city);
    for (const line of own) defenderLines.push({ source: line.source, amount: line.amount });
    defenderName = target.city.name;
    defenderHp = target.city.hp;
    defenderMaxHp = cityMaxHp(target.city, townShelf(state, target.city), state);
  } else {
    const defenderUnit = target.unit!;
    const defenderDef = unitDef(defenderUnit.type);
    defenderFortify = fortifyBonus(defenderUnit);
    defenderLines.push({ source: defenderDef.name, amount: defenderDef.combatStrength });
    // The ground, one line per reason it is hard — "Hills +3", "Forest +2" —
    // rather than a summed "terrain" a player cannot check. Cover and height are
    // two different advantages and the table already knows which is which.
    for (const line of terrainLines) {
      defenderLines.push({ source: line.source, amount: line.amount });
    }
    // The trench, separate from the ground, because a player choosing where to
    // attack from needs to know which of the two will still be there next turn.
    if (defenderFortify !== 0) {
      defenderLines.push({ source: 'Fortified', amount: defenderFortify });
    }
    defenderName = defenderDef.name;
    // The **piece's** maximum, stamp, empire and all, so the bar a player reads
    // is the bar the heal cap fills. See `unitMaxHp`. The health is read through
    // `unitHp` for the same reason: an empire that has just lost its last iron
    // has pieces standing above a maximum that shrank under them, and the
    // forecast must show what the fight will actually use.
    defenderMaxHp = unitMaxHp(defenderUnit, unitHealthBonus(state, defenderUnit.ownerId));
    defenderHp = unitHp(defenderUnit, unitHealthBonus(state, defenderUnit.ownerId));
  }

  // The flat lines join **last** on the defender's side, and after the branch so
  // that a city's walls-cards and a unit's cards are appended by one statement:
  // a city pushes its own onto `bonuses` inside the branch above, and this is
  // the only place either kind reaches the breakdown.
  for (const line of bonuses) {
    if (line.side === 'defender') defenderLines.push({ source: line.source, amount: line.amount });
  }

  const defenderStrength = foldCombatStrength(defenderLines);

  // --- damage ------------------------------------------------------------

  // A caravan carrying a route is **plundered rather than taken**: a trade route
  // is a thing between two of somebody else's cities, so there is nothing to
  // inherit and what a soldier gets is the cargo. Asked of the piece's own
  // `trade` as well as of its type, because an unladen trader is an ordinary
  // civilian and is captured like one.
  const plundersUnit =
    kind === 'melee' &&
    target.unit !== null &&
    trades(unitDef(target.unit.type)) &&
    target.unit.trade !== undefined;

  /**
   * **A capture is an advance** (user, 2026-08-28), so it is refused wherever an
   * advance would be.
   *
   * `canAdvanceOnto` is the last clause rather than a separate gate in
   * `applyCombat` because the forecast has to tell the truth: a taking the
   * reducer would then refuse is a card that lied, so the promise is made only
   * where the step is legal, and the blow is shown as the *fight* it will be.
   * (The case it was written around — a warrior and an embarked worker across a
   * coastline — is now refused a hex earlier, at the waterline.) Every other case answers
   * yes trivially — a hex holding only foreign civilians has room for a soldier
   * by construction (the cap is counted across owners, so the civilian slot the
   * prisoner occupies is the same slot it occupies once it is yours) — which is
   * why this reads as a clause and not as a new branch.
   */
  const capturesUnit =
    kind === 'melee' &&
    target.unit !== null &&
    isCivilian(unitDef(target.unit.type)) &&
    COMBAT.captureCivilians &&
    !plundersUnit &&
    canAdvanceOnto(state, attacker, tile);

  /**
   * **Every** attack on a city is softened rather than finishing it — the clause
   * that used to read `kind === 'ranged'`, widened by the 2026-08-28 ruling.
   * Bombardment stopping at the floor was always the rule that kept archers out
   * of the capital-capturing business; the same floor applied to melee is what
   * makes a garrisoned town a siege in three beats instead of one roll.
   */
  const defenderFloor = target.city !== null ? CITY_FLOOR_HP : 0;

  /**
   * A melee blow into a town whose walls are down and whose gate nobody is
   * holding. The `capture` beat, and it is the *board's* answer plus this
   * attacker's three: melee, able to stand where it is about to stand, and not
   * the wild.
   *
   * `canAdvanceOnto` is the last of those clauses for `capturesUnit`'s exact
   * reason — a capture is an advance and must be refused wherever an advance
   * would be, and the forecast has to say so before the player commits. It
   * answers yes in every case that can actually arise (nothing that fights is
   * left on the hex, by the phase's own definition), which is why it reads as a
   * clause rather than as a branch.
   *
   * **The wild never captures a city** (barbarians.ts's own ruling, made true
   * here): `isBarbarian(state, attacker.ownerId)` refuses the beat outright, so
   * a camp's blow at a beaten, undefended town still lands at zero damage — the
   * town is already on the floor — and the town stays the owner's. A nation's
   * warrior at the same beat takes it; only the attacker's seat tells them
   * apart, never the board.
   */
  const capturesCity =
    target.city !== null &&
    kind === 'melee' &&
    cityPhase === 'capture' &&
    !isBarbarian(state, attacker.ownerId) &&
    canHoldTakenGround(state, attacker, tile);

  /**
   * **Kill the man in the gate and the gate is yours** (user, 2026-09-09: "a
   * melee unit attacking and killing the unit protecting a city should take the
   * city").
   *
   * `capturesCity`'s conditional twin: the same three clauses about the attacker
   * — melee, not the wild, able to stand where it is about to stand — asked one
   * beat earlier, at `garrison`, where the town does not change hands unless the
   * die says so. Everything except the kill is settled here, which is what lets
   * the card promise it honestly.
   *
   * **Melee is the whole of "melee or mounted"**: a horseman closes and a horse
   * archer shoots, so `kind` already sorts the ruling's two words from the two
   * it excludes, and nothing here reads a model class.
   *
   * The standing test is `canHoldTakenGround` asked **as if the garrison were
   * already gone** — it is the piece this blow is about to kill, so counting it
   * would refuse every capture this rule exists for. `applyCombat` asks the
   * ordinary reading afterwards, on the board the kill actually left, and the
   * two agree in every case that can arise: nothing else on that hex moved.
   */
  const capturesCityOnKill =
    target.unit !== null &&
    kind === 'melee' &&
    cityPhase === 'garrison' &&
    !isBarbarian(state, attacker.ownerId) &&
    canHoldTakenGround(state, attacker, tile, target.unit.id);

  // No dice on any of the one-sided blows: a civilian taken, a caravan ridden
  // down and a beaten town walked into are all decided by arriving, not by a
  // roll. The city's would clamp to nothing anyway — it is already on the floor
  // — and saying so here is what keeps the whole band at zero on the card.
  //
  // **What the defender's own cards do to the damage** (The Truce of God, The
  // Volley Fire) multiplies the base here, once. The forecast, the blow and the
  // bots' samples all start from this figure, so they cannot disagree.
  const damageLines: CardRuleLine[] = [];
  const damageTaken = cardDamageTakenFactor(
    state,
    defenderOwnerId,
    target.city ? { city: target.city } : { unit: target.unit!.type },
    damageLines,
  );
  const baseToDefender =
    capturesUnit || plundersUnit || capturesCity
      ? 0
      : curve(attackerStrength - defenderStrength) * damageTaken;
  /**
   * The defender hits back only in a melee, and only when there is something
   * there to hit back: a settler does not, and a town whose walls are already
   * down and whose gate is empty does not either — that blow is a march, not a
   * fight.
   *
   * **A city does** (user, 2026-08-28), which is the change: it swings with the
   * strength it defends at, `defenderStrength`, exactly as a unit swings with
   * its own. A besieger now pays for every battering, and the town's counter
   * scales with the garrison the roster would have put on the parapet — see
   * `explainCityStrength`.
   *
   * The city clause reads `cityPhase === 'walls'` rather than `target.city !==
   * null`, and the two used to agree: `target.city` is also set at the
   * `capture` beat, and until the wild was excused from `capturesCity` that beat
   * always meant "this is an arrival, not a fight" for every attacker, so
   * `!capturesCity` alone kept the clause correct. It no longer does — a
   * barbarian reaches `capture` with `capturesCity` false and would swing the
   * town's strength at a raider walking into an *empty* gate, which is not a
   * fight either. `cityPhase === 'walls'` says the one thing that was always
   * meant: the walls counter while they still stand, full stop.
   *
   * **An embarked unit does not hit back at a ship** (the user's ruling of
   * 2026-11-21, `docs/flags.md`, "The naval rulings"; before it, the ship took
   * half the counter-blow). `boardsAtSea` is the last clause. The ship's own
   * blow and both strengths are unchanged. With no counter the fight is one-way
   * like a ranged shot: no die is thrown for the counter, and the forecast shows
   * no damage to the ship in the same way it does for a shot.
   */
  const counters =
    kind === 'melee' &&
    !capturesUnit &&
    !plundersUnit &&
    (cityPhase === 'walls' || (target.city === null && isCombatant(unitDef(target.unit!.type)))) &&
    !boardsAtSea(def, target, tile);
  const baseToAttacker = counters ? curve(defenderStrength - attackerStrength) : 0;

  /**
   * **The walls fall in one blow** — The Great Bombards (Dominion batch D2):
   * at the `walls` beat, a piece the rule is true of (the row narrows it to
   * siege units) takes the town to its floor whatever the roll. Everything
   * else about the beat is unchanged: the town still hits back while its walls
   * stand, and the garrison and the capture are still blows of their own.
   */
  const breaches =
    target.city !== null &&
    cityPhase === 'walls' &&
    cardBehaviorRule(state, attacker.ownerId, 'breachInOneBlow', attacker.type);
  const band = COMBAT.rollBand;
  const dealt = (roll: number): number =>
    breaches
      ? Math.max(0, defenderHp - defenderFloor)
      : clampDamage(damageAtRoll(baseToDefender, roll), defenderHp, defenderFloor);

  /**
   * The no-mutual-death rule as a forecast (see the module docblock, and
   * `previewCombat` for why the preview reads it at the *band* rather than at
   * the midpoint): the moment the attacker's best roll can empty the defender,
   * the counter-attack is previewed as leaving the attacker on at least 1.
   *
   * `dealt` is already clamped to the hit points there are to take, so "the
   * defender's projected remaining can reach zero" is exactly "the top of the
   * band takes all of them".
   *
   * Asked of a *unit* only, mirroring the resolution's own clamp below. A city
   * never dies of damage — it is beaten down and then walked into — so a town
   * whose walls this blow flattens must not quietly promise its besieger a
   * survival the reducer would then refuse.
   */
  const defenderCanDie = target.unit !== null && dealt(1 + band) >= defenderHp - defenderFloor;
  const attackerFloor = defenderCanDie ? 1 : 0;
  // What the attacker actually brings, clamped against its own maximum — see
  // `unitHp`. A column standing above a maximum that shrank under it (the empire
  // lost its last iron) fights on the lower figure, and the forecast has to say
  // so or the bar and the blow disagree.
  const attackerHp = unitHp(attacker, unitHealthBonus(state, attacker.ownerId));
  const taken = (roll: number): number =>
    clampDamage(damageAtRoll(baseToAttacker, roll), attackerHp, attackerFloor);

  const damageToDefender = dealt(1);

  const forecast: CombatForecast = {
    kind,
    attackerId: attacker.id,
    defenderUnitId: target.unit ? target.unit.id : null,
    defenderCityId: target.city ? target.city.id : null,
    attackerName: def.name,
    defenderName,
    attackerStrength,
    defenderStrength,
    attackerLines,
    defenderLines,
    terrainBonus: target.city ? 0 : terrainBonus,
    fortifyBonus: defenderFortify,
    bonuses,
    acrossRiver,
    damageToDefender,
    damageToAttacker: taken(1),
    damageToDefenderMin: dealt(1 - band),
    damageToDefenderMax: dealt(1 + band),
    damageToAttackerMin: taken(1 - band),
    damageToAttackerMax: taken(1 + band),
    attackerHp,
    attackerMaxHp: unitMaxHp(attacker, unitHealthBonus(state, attacker.ownerId)),
    defenderHp,
    defenderMaxHp,
    capturesUnit,
    plundersUnit,
    capturesCity,
    capturesCityOnKill,
    cityPhase,
    // Absent when no card changes the damage, which is almost every fight.
    ...(damageLines.length > 0
      ? { damageTakenLines: damageLines.map(({ source, percent }) => ({ source, percent })) }
      : {}),
  };

  return {
    ok: true,
    plan: {
      forecast,
      attacker,
      target,
      tile,
      baseToDefender,
      baseToAttacker,
      defenderFloor,
      breaches,
    },
  };
}

/** Use the same range for attack discovery and validation, including technology and card effects. */
export function attackRange(state: GameState, unit: Unit): number {
  const def = unitDef(unit.type);
  if (isRanged(def)) return def.range! + cardUnitStat(state, unit, 'range');
  return timedShotReady(state, unit) ? def.timedShot!.range : 1;
}

/**
 * **May this piece attack from a distance this turn?** Only a piece whose row
 * has a `timedShot` ever may (the Naffatun). It is ready until it first shoots,
 * and then again `everyTurns` turns after its last shot. A comparison against an
 * absolute turn, so nothing counts down.
 */
export function timedShotReady(state: GameState, unit: Unit): boolean {
  const shot = unitDef(unit.type).timedShot;
  if (shot === undefined) return false;
  return unit.lastShotTurn === undefined || state.turn >= unit.lastShotTurn + shot.everyTurns;
}

/**
 * **Is a blow over this distance a shot or a melee attack?** A shooter always
 * shoots. A piece with a timed shot fights hand to hand when it is beside its
 * target, and shoots when it is further away and ready. A shot is an ordinary
 * ranged attack: nothing hits back, and it takes no ground.
 */
export function attackKind(state: GameState, unit: Unit, distance: number): CombatKind {
  if (isRanged(unitDef(unit.type))) return 'ranged';
  return distance > 1 && timedShotReady(state, unit) ? 'ranged' : 'melee';
}

/**
 * What would happen if this unit attacked this cell — the interface's forecast,
 * and the reducer's validation, in one function.
 *
 * With a `stance` it answers the *comparison* instead: the same arithmetic with
 * the piece imagined standing somewhere else and its turn still ahead of it.
 * See `CombatStance` — the reducer never passes one.
 *
 * Rolls nothing and touches nothing. The damage figures are the midpoint of the
 * band with `…Min` / `…Max` beside them, so the card can show "34 ± 7" honestly:
 * the reducer will produce a number in exactly that closed interval, because it
 * is the same arithmetic with a die in it.
 *
 * The one place it deliberately rounds *toward* the player
 * ---------------------------------------------------------
 * The no-mutual-death rule (see the module docblock) is conditional on an
 * outcome, and a forecast has no outcome yet — it has a band. So the preview
 * takes the simplest honest presentation available: **whenever the defender's
 * projected remaining hit points can reach zero, the attacker's projected
 * remaining floors at 1**, which it does by clamping all three counter-damage
 * figures to `attackerHp − 1`. `main.ts` prints "hp after" as
 * `attackerHp − damageToAttacker`, so flooring the damage is flooring the bar.
 *
 * That is a real approximation and it is chosen with its direction open: on a
 * roll where the attacker's blow does *not* in fact kill, the counter may take
 * the attacker below what was shown, and it may kill it. What the preview will
 * never do is the opposite — promise the death of an attacker whose own attack
 * is landing the kill, which is the reading a player would act on and the rule
 * would then refuse. A forecast that showed both bars emptying would be
 * describing a state of the world this game does not have.
 */
export function previewCombat(
  state: GameState,
  attackerId: number,
  cell: Cell,
  stance?: CombatStance,
): CombatPreview {
  const planned = planCombat(state, attackerId, cell, stance);
  if (!planned.ok) return { ok: false, error: planned.error };
  return { ok: true, ...planned.plan.forecast };
}

/**
 * Planning needs counter bounds that include a failed finishing attack. The
 * UI deliberately shows survival when the best attack roll can kill. Here,
 * the worst counter protects the attacker only if its weakest blow kills.
 * The midpoint uses both midpoint rolls; it is not an expected-value estimate.
 * Reuse the same plan and roll arithmetic without drawing from the game's RNG.
 */
export function previewCombatRisk(
  state: GameState,
  attackerId: number,
  cell: Cell,
  stance?: CombatStance,
): CombatPreview {
  const planned = planCombat(state, attackerId, cell, stance);
  if (!planned.ok) return { ok: false, error: planned.error };
  const { forecast, baseToAttacker, target } = planned.plan;
  const counter = (roll: number, dealt: number): number => {
    const floor = target.unit !== null && dealt >= forecast.defenderHp ? 1 : 0;
    return clampDamage(damageAtRoll(baseToAttacker, roll), forecast.attackerHp, floor);
  };
  return {
    ok: true,
    ...forecast,
    damageToAttacker: counter(1, forecast.damageToDefender),
    damageToAttackerMin: counter(1 - COMBAT.rollBand, forecast.damageToDefenderMax),
    damageToAttackerMax: counter(1 + COMBAT.rollBand, forecast.damageToDefenderMin),
  };
}

export interface CombatSample extends CombatForecast {
  advances: boolean;
  capturedCityId: number | null;
  attackerHpAfter: number;
  defenderConverted: boolean;
  attackerExperience: number | undefined;
  defenderExperience: number | undefined;
}

/**
 * Project a stated pair of damage rolls without drawing randomness. The bot
 * uses the same damage, survival and advance rules as the resolver. Samples
 * describe scenarios, not probabilities or a prediction of the next roll.
 */
export function previewCombatSample(
  state: GameState,
  attackerId: number,
  cell: Cell,
  sample: 'low' | 'middle' | 'high',
): ({ ok: true } & CombatSample) | { ok: false; error: string } {
  const planned = planCombat(state, attackerId, cell);
  if (!planned.ok) return planned;
  const { forecast, baseToDefender, baseToAttacker, defenderFloor, breaches, target, attacker, tile } = planned.plan;
  const roll = sample === 'low' ? 1 - COMBAT.rollBand : sample === 'high' ? 1 + COMBAT.rollBand : 1;
  const dealt = forecast.capturesUnit || forecast.plundersUnit ? 0 : breaches
    ? Math.max(0, forecast.defenderHp - defenderFloor)
    : clampDamage(damageAtRoll(baseToDefender, roll), forecast.defenderHp, defenderFloor);
  const killed = forecast.plundersUnit || (target.unit !== null && dealt >= forecast.defenderHp);
  const defenderConverted = killed && target.unit !== null && !forecast.plundersUnit && (
    // A chance is not drawn here. It is projected when it is better than even.
    (isBarbarian(state, target.unit.ownerId) && cardBarbarianJoinChance(state, attacker.ownerId) > 50) ||
    turningCardFor(state, attacker, target.unit, tile) !== null
  );
  const heal = killed && !defenderConverted && target.unit !== null
    ? windfallPayout(state, attacker.ownerId, 'kill', 0, 0, {
      actor: attacker.type, fallen: target.unit.type, strength: fallenStrength(target.unit),
      vsBarbarians: isBarbarian(state, target.unit.ownerId),
      rivalId: target.unit.ownerId,
    }).heal : 0;
  // Kill healing is paid before the counter, including its maximum-health cap.
  const standing = Math.min(forecast.attackerMaxHp, forecast.attackerHp + heal);
  const counter = baseToAttacker > 0
    ? clampDamage(damageAtRoll(baseToAttacker, 2 - roll), standing, killed ? 1 : 0)
    : 0;
  const survived = counter < standing;
  const capturedCityId = survived && !defenderConverted && (forecast.capturesCity || (forecast.capturesCityOnKill && killed))
    ? cityAt(state, tile.col, tile.row)?.id ?? null : null;
  const city = cityAt(state, tile.col, tile.row);
  const advances = survived && !defenderConverted && forecast.kind === 'melee' && (killed || forecast.capturesUnit || forecast.capturesCity) &&
    (city === undefined || city.ownerId === attacker.ownerId || capturedCityId !== null) &&
    canHoldTakenGround(state, attacker, tile, killed ? target.unit?.id ?? -1 : -1);
  const fought = !forecast.capturesUnit && !forecast.plundersUnit &&
    (forecast.cityPhase === 'walls' || (target.unit !== null && isCombatant(unitDef(target.unit.type))));
  const defenderOwner = target.unit?.ownerId ?? target.city?.ownerId;
  return { ok: true, ...forecast, damageToDefender: dealt, damageToAttacker: counter, advances, capturedCityId,
    attackerHpAfter: standing - counter, defenderConverted,
    attackerExperience: fought && survived && defenderOwner !== undefined
      ? experienceAfterCombat(state, attacker, killed ? 'kill' : 'survived', defenderOwner) : attacker.experience,
    defenderExperience: fought && target.unit !== null && !killed
      ? experienceAfterCombat(state, target.unit, survived ? 'survived' : 'kill', attacker.ownerId) : target.unit?.experience,
  };
}

/** Captured walls recover using the new owner's maximum health. */
export function capturedCityHealth(state: GameState, city: City): number {
  const maximum = cityMaxHp(city, townShelf(state, city), state);
  return Math.min(maximum, Math.max(1, Math.round(maximum * COMBAT.cityCaptureHpFraction)));
}

/** Only a kill recovery rule changes a defender's action budget after a counterattack. */
export function recoverAfterCounterKill(state: GameState, defender: Unit): void {
  const actsAgain = cardBehaviorRuleFor(state, defender, 'actAfterKill');
  if (actsAgain || cardBehaviorRule(state, defender.ownerId, 'moveAfterKill', defender.type)) {
    defender.movesLeft = fullMovement(defender, state);
  }
  if (actsAgain) defender.hasAttacked = false;
}

/** The action budget after an attack is shared by resolution and planning. */
export function combatContinuation(state: GameState, attacker: Unit, killed: boolean): Pick<Unit, 'movesLeft' | 'hasAttacked' | 'firstAttackTurn'> {
  if (killed && cardBehaviorRuleFor(state, attacker, 'actAfterKill')) {
    return { movesLeft: fullMovement(attacker, state), hasAttacked: false, firstAttackTurn: attacker.firstAttackTurn };
  }
  const firstOfTwo = attacker.firstAttackTurn !== state.turn && cardBehaviorRuleFor(state, attacker, 'secondAttack');
  const keepsMoving = unitDef(attacker.type).hitAndRun === true ||
    cardBehaviorRule(state, attacker.ownerId, 'moveAfterAttack', attacker.type) || firstOfTwo;
  const movesLeft = killed && cardBehaviorRule(state, attacker.ownerId, 'moveAfterKill', attacker.type)
    ? fullMovement(attacker, state)
    : keepsMoving ? Math.max(0, snapMovement(attacker.movesLeft - RULES.naval.hitAndRunCost)) : 0;
  return { movesLeft, hasAttacked: !firstOfTwo, firstAttackTurn: firstOfTwo ? state.turn : attacker.firstAttackTurn };
}

// --- resolution -------------------------------------------------------------

/** What an attack actually did. The notice line and the animations read this. */
export interface CombatOutcome {
  kind: CombatKind;
  attackerId: number;
  attackerName: string;
  defenderName: string;
  /**
   * Who swung and who was swung at, **as the board stood before the blow**.
   *
   * Both are here for one reason: a notice is per *seat*, and the only two
   * questions a seat asks of a fight it did not order are "was that mine?" and
   * "who did it?" (user, 2026-08-26). `defenderOwnerId` is read before anything
   * can change hands, so a captured worker still reports the empire that lost
   * it rather than the one that took it — which is the empire the news is for.
   * `null` only when the target was neither a unit nor a city, which cannot
   * happen today and is typed honestly anyway.
   */
  attackerOwnerId: number;
  defenderOwnerId: number | null;
  /** The tile that was struck. What a notice's pan action aims at. */
  at: { col: number; row: number };
  /** The defending unit's id, or `null` when a city was the target. */
  defenderUnitId: number | null;
  /** The defending city's id, or `null` when a unit was the target. */
  defenderCityId: number | null;
  damageToDefender: number;
  damageToAttacker: number;
  /** Units taken off the board, in removal order: defender first if both died. */
  killed: { id: number; type: Unit['type']; ownerId: number; col: number; row: number }[];
  /** A civilian that changed hands instead of dying, or `null`. */
  capturedUnitId: number | null;
  /**
   * What plundering a laden caravan paid, or `null` — which it is on every blow
   * that was not one (the trade pass).
   *
   * `capturedUnitId`'s opposite number: the piece is in `killed` like anything
   * else that died, and this is the *difference* the board cannot be asked about
   * afterwards — the gold is in the treasury, the grain is in a basket, and
   * re-deriving which town received it would be a second implementation of
   * `nearestOwnedCity`. The same argument `ArrivalReport` makes.
   */
  plundered: TraderPlunder | null;
  /** A city that changed hands, or `null`. */
  capturedCityId: number | null;
  /**
   * Which beat of the siege this blow was, or `null` on open ground — the
   * forecast's `cityPhase`, read **as the board stood before the blow**, for
   * `defenderOwnerId`'s reason: afterwards the walls may be down and the town may
   * be somebody else's, and no one can be asked what step this was.
   */
  cityPhase: CityAttackPhase | null;
  /** True when the melee attacker moved into the tile it emptied. */
  advanced: boolean;
  /**
   * What the attacker found on the tile it advanced into, or `null` when it did
   * not advance or the hex held nothing. A camp stormed and a ruin ridden into
   * are both arrivals; see `arrival.ts`.
   */
  arrival: ArrivalReport | null;
  /** False when the counter-attack killed the attacker. */
  attackerSurvived: boolean;
  /**
   * **What the blow took from a Magnum Opus** (Scientific batch S9, The
   * Breaching Batteries): the town raising it and the hammers removed from
   * its basket. Absent on every other blow, which is almost every blow.
   */
  opusLoss?: { cityId: number; hammers: number };
  /** The enemy hex the winner pillaged as it advanced (The Akinji). Absent otherwise. */
  pillage?: PillageReport;
}

type CombatResult = { ok: true; outcome: CombatOutcome } | { ok: false; error: string };

/**
 * Resolves one attack, all the way: rolls, damage, deaths, capture, advance.
 *
 * Everything is validated by `planCombat` before a single field is written, so a
 * refused attack leaves the state byte-identical exactly as every other command
 * does. After that the writes happen in a fixed order, and the order is the
 * design:
 *
 *   1. the dice, always in the same sequence — the attacker's blow first, then
 *      the counter, and *only* when there is one to roll. Conditional draws are
 *      fine and deliberate: what matters for a replay is that the condition is a
 *      pure function of the state, and it is.
 *   2. both sides take their damage, computed from the board *before* either
 *      blow landed. A melee is simultaneous; a defender that dies still swings.
 *      The one asymmetry is the no-mutual-death clamp: the counter is charged
 *      *after* the defender's fate is known, floored at leaving the attacker on
 *      1 when the attacker's own blow was the fatal one.
 *   3. the dead are removed, defender first.
 *   4. the attacker's turn ends and its trench is abandoned.
 *   5. the advance, last, because it is the only step that needs the tile to be
 *      empty already.
 *   5b. experience, for each side that lived through a fight (batch WC3). After
 *      every write above, because what a side earns depends on who is still
 *      standing.
 */
export function applyCombat(state: GameState, attackerId: number, cell: Cell): CombatResult {
  const planned = planCombat(state, attackerId, cell);
  if (!planned.ok) return { ok: false, error: planned.error };

  const { forecast, attacker, target, tile, baseToDefender, baseToAttacker, defenderFloor, breaches } =
    planned.plan;
  // **This attack is made** (Dominion batch D8, Weight of Numbers): written
  // after the plan, so the attack being made does not count itself.
  recordStrike(state, attacker.ownerId, strikeTargetId(target));
  // The turns to the next shot are counted from this one (the Naffatun).
  if (forecast.kind === 'ranged' && unitDef(attacker.type).timedShot !== undefined) {
    attacker.lastShotTurn = state.turn;
  }
  const band = COMBAT.rollBand;
  // Read before anything can change hands: a captured civilian and a captured
  // city both end this function owned by the attacker, and the empire that just
  // *lost* them is the one whose map most needs redrawing.
  const defenderOwnerBefore = target.unit?.ownerId ?? target.city?.ownerId ?? null;
  // A blow at an independent town, or at its garrison, puts its peace off.
  if (defenderOwnerBefore !== null) noteTownAttacked(state, attacker.ownerId, defenderOwnerBefore);
  /**
   * And the same reading for a town taken at the **garrison** beat, where the
   * thing that changed hands is not the thing that was aimed at (4b below).
   * `defenderOwnerBefore` names the soldier's empire, which is the town's in
   * every case that can arise — but the two are different questions, and the map
   * of the empire that lost a city must be redrawn whether or not it also lost
   * the man.
   */
  let townOwnerBefore: number | null = null;

  const outcome: CombatOutcome = {
    kind: forecast.kind,
    attackerId: attacker.id,
    attackerName: forecast.attackerName,
    defenderName: forecast.defenderName,
    attackerOwnerId: attacker.ownerId,
    defenderOwnerId: defenderOwnerBefore,
    at: { col: tile.col, row: tile.row },
    defenderUnitId: forecast.defenderUnitId,
    defenderCityId: forecast.defenderCityId,
    damageToDefender: 0,
    damageToAttacker: 0,
    killed: [],
    capturedUnitId: null,
    plundered: null,
    capturedCityId: null,
    cityPhase: forecast.cityPhase ?? null,
    advanced: false,
    arrival: null,
    attackerSurvived: true,
  };

  // 1 & 2 — the dice, and the damage they decide.
  let defenderDied = false;
  let captured: WindfallOccasionFacts | undefined;
  if (forecast.plundersUnit) {
    // A laden caravan: destroyed where it stands, its cargo paid to the nearest
    // town the attacker holds. No roll, no counter — see `plundersUnit` on the
    // forecast, which is where the rule is decided, and `settleTraderPlunder`,
    // which is the one place the bounty is composed. The kill and death riders
    // are paid exactly as they are for any other death, because a death is what
    // this is.
    const caravan = target.unit!;
    const fromOwnerId = caravan.ownerId;
    outcome.killed.push(snapshotFallen(caravan));
    removeUnit(state, caravan.id);
    // A destroyed caravan is a unit lost to the attacker's empire (batch WC2).
    recordWarLoss(state, fromOwnerId, attacker.ownerId, 'unit');
    defenderDied = true;
    outcome.plundered = settleTraderPlunder(state, attacker.ownerId, caravan, {
      col: tile.col,
      row: tile.row,
    });
    payBattleRiders(
      state,
      attacker.ownerId,
      'kill',
      tile,
      {
        vsBarbarians: isBarbarian(state, fromOwnerId),
        rivalId: fromOwnerId,
        actor: attacker.type,
        strength: fallenStrength(caravan),
        // The unit killed (Dominion batch D5, Copying the Enemy).
        fallen: caravan.type,
      },
      attacker,
    );
    payBattleRiders(state, fromOwnerId, 'death', tile, {
      actor: caravan.type,
      rank: rankOf(caravan) ?? undefined,
      unitCost: caravan.freeUpkeep ? 0 : unitProductionCost(state, fromOwnerId, caravan.type),
      strength: fallenStrength(caravan),
    });
  } else if (!forecast.capturesUnit) {
    /**
     * Everything below is the *fight*, and a capture is not one.
     *
     * There is deliberately no arm of this branch for `capturesUnit`: taking a
     * civilian strikes no blow, throws no die, hurts nobody and changes no
     * owner *here* — it happens entirely in step 5, as the advance onto the hex,
     * because that is the one place the ground and the people standing on it
     * change hands together (`arriveOnTile`). Written as "not a capture" rather
     * than as an empty branch so there is nothing for a later hand to fill in.
     */
    // The die is drawn even when The Great Bombards decide the blow, so the
    // sequence of rolls a replay draws is the same either way.
    const rolled = damageAtRoll(baseToDefender, nextRange(state.rng, 1 - band, 1 + band));
    const dealt = breaches
      ? Math.max(0, forecast.defenderHp - defenderFloor)
      : clampDamage(rolled, forecast.defenderHp, defenderFloor);
    outcome.damageToDefender = dealt;
    // Rolled here, applied below: the counter's *size* is decided by the board
    // before either blow lands, but how much of it the attacker may actually be
    // charged depends on whether the defender is still standing afterwards.
    // Drawing it in place keeps the die sequence — blow, then counter — exactly
    // what it has always been, which is what a replay reproduces.
    const counter =
      baseToAttacker > 0 ? damageAtRoll(baseToAttacker, nextRange(state.rng, 1 - band, 1 + band)) : 0;

    if (target.city) {
      // Never past the floor — `dealt` is clamped through `defenderFloor`, so a
      // battering that would have flattened the town leaves it sitting on one
      // hit point with its gate open instead.
      target.city.hp -= dealt;
      // **The plan decides, not the die.** Capture is the `capture` beat and
      // nothing else (`capturesCity`), so a town changes hands exactly when the
      // card said it would — there is no roll that could take a garrisoned city
      // and none that could fail to take an empty one.
      if (forecast.capturesCity) {
        // **Read before the town changes hands.** A moment later the stones are
        // the captor's own buildings and nothing can tell them from the ones he
        // raised — which is why The Empire's clause is a *fact about the
        // occasion* (`WindfallOccasionFacts.capturedWonder`) and not something
        // the rider could ask for itself.
        const heldWonder = target.city.buildings.some((id) => isWonder(id));
        // The same "read before the stones change hands" rule, one fact over:
        // `captureCity` charges the sack against the town's people, so the
        // figure Triumphs is paid for is the town as the defender kept it.
        const sackedPopulation = target.city.population;
        // Spolia's figure, read before the capture wipes the queue.
        const opusProgress = opusHammersIn(target.city);
        captureCity(state, target.city, attacker.ownerId);
        outcome.capturedCityId = target.city.id;
        defenderDied = true;
        captured = {
          previousOwner: defenderOwnerBefore ?? undefined,
          capturedWonder: heldWonder,
          opusProgress,
          actor: attacker.type,
          // **The town as it stood a moment before it changed hands** —
          // Triumphs' culture for the people who lived in it. Read beside the
          // wonder for that fact's reason exactly: `captureCity` has already
          // halved the population by the time the riders are composed, so the
          // caller is the only thing that still knows.
          population: sackedPopulation,
        };
      }
    } else {
      const defender = target.unit!;
      // **Through `unitHp`, not off the raw field.** A piece standing above a
      // maximum that shrank under it (its empire lost its last iron) loses the
      // extra points here, at the moment health moves, rather than in a sweep
      // the turn the mine was pillaged. That is the clamp, and it is the same
      // figure `planCombat` forecast a moment ago.
      defender.hp = unitHp(defender, unitHealthBonus(state, defender.ownerId)) - dealt;
      // An attack wakes a dug-in unit, plain or waiting to heal: it stays dug
      // in with its bonus and asks for orders again (`Unit.dugIn`). Every attack
      // wakes it, since each blow is news. A unit that dies or changes hands
      // below loses the mark with the piece or the trench. The wild is never
      // asked for orders, so its pieces are left alone.
      if (!isBarbarian(state, defender.ownerId)) wakeInTrench(defender);
      if (defender.hp <= 0) {
        const fallenOwner = defender.ownerId;
        const fromWild = isBarbarian(state, fallenOwner);
        // **Wolf-Mother's Pact: a barbarian you kill joins you at full
        // health.** The blow lands exactly as it always did — the roll, the
        // damage, the counter — and only the *disposal* changes, which is why
        // this is one clause here rather than a second combat path: the piece
        // goes through `captureUnit`, the one implementation of a change of
        // hands, and is then **made whole** (the user's card pass, 2026-09-03,
        // where the pact was cut back to this one clause and paid for the cut
        // with the health). Its own maximum, `unitMaxHp`, so a stamped raider
        // arrives at the bar the renderer will draw for it rather than at the
        // roster's figure — the same helper every heal in the game is capped
        // by. Written *after* the capture, because `captureUnit` is what makes
        // the piece this empire's and nothing about the health is the wild's
        // any more.
        //
        // A barbarian that joins **counts as a kill** (the user, 2026-12-25):
        // `payRecruitedKill` writes the tally and pays the kill cards, so Blood
        // Brothers does not work against The Captured Arms. It adds no `killed`
        // entry, because the piece is still on the board. `defenderDied`
        // is still true because it means "the hex stopped being defended", which
        // is what the counter's floor and the advance both ask — and the advance
        // then refuses itself on stacking, since the hex now holds a combatant of
        // the attacker's own.
        //
        // **The Turning of Swords** (Devotion batch DV8; the triage's reading
        // 30) is the same clause for an empire's soldier on the faith's
        // ground, once a turn for each card (`turningCardFor`). The disposal
        // is the same capture, but it pays no kill or death riders and writes
        // no kill or loss tallies. The one record it does write is the
        // war's: an empire lost a soldier, so its war losses list it.
        //
        // One clause serves both rules, so `combat.ts` still holds one
        // `captureUnit` call (pinned in `combat.test.ts`).
        const turning = fromWild ? null : turningCardFor(state, attacker, defender, tile);
        if (
          // Blood Brothers' `barbarianKillsConvert`, which may be a chance.
          (fromWild && barbarianJoins(state, attacker.ownerId)) ||
          turning !== null || shipJoinsVictor(state, attacker.ownerId, defender)
        ) {
          // Read before the capture, which may change what the unit is worth.
          const strength = fallenStrength(defender);
          takeDefeatedUnit(state, defender, attacker.ownerId);
          outcome.capturedUnitId = defender.id;
          defenderDied = true;
          if (fromWild) {
            payRecruitedKill(state, attacker.ownerId, fallenOwner, tile, strength, defender.type, attacker);
          }
          if (turning !== null) stampSidesTurned(state, attacker.ownerId, turning);
          if (!fromWild) recordWarLoss(state, fallenOwner, attacker.ownerId, 'unit');
        } else {
          outcome.killed.push(snapshotFallen(defender));
          removeUnit(state, defender.id);
          defenderDied = true;
          // **The exchange, written down** (`docs/wager.md` §3b, The Field of
          // Glory). Two lifetime counts and one rule: a kill counts only against
          // another *empire* — the wild is not a rival, and a card that paid for
          // burning camps would be a different card — while a loss counts
          // whatever took the piece. The capture arm above deliberately writes
          // neither: nothing died.
          tallyFall(state, attacker.ownerId, fallenOwner);
          // And the war's own record of it (batch WC2, `warLosses.ts`), which
          // the bots read. Nothing is written when either side is the wild.
          recordWarLoss(state, fallenOwner, attacker.ownerId, 'unit');
          // Two riders on one death, and they belong to two empires: the killer's
          // `kill` and the fallen's `death`. Both are paid, in that order, because
          // a battle is one event that two laws have something to say about.
          payBattleRiders(
            state,
            attacker.ownerId,
            'kill',
            tile,
            // **Whose blow it was** (`WindfallOccasionFacts.actor`, batch L3b):
            // the Pontic peltast mends on the kills it made, and a moment from
            // now the fight is over and nothing on the board still says who
            // struck. Passed beside the other side's fact, which is the same
            // moment asked from the opposite end.
            {
              vsBarbarians: fromWild,
              rivalId: fallenOwner,
              actor: attacker.type,
              strength: fallenStrength(defender),
              // The unit killed (Dominion batch D5, Copying the Enemy).
              fallen: defender.type,
            },
            attacker,
          );
          payBattleRiders(state, fallenOwner, 'death', tile, {
            actor: defender.type,
            rank: rankOf(defender) ?? undefined,
            unitCost: defender.freeUpkeep ? 0 : unitProductionCost(state, fallenOwner, defender.type),
            strength: fallenStrength(defender),
            // The piece that was attacked: Songs of the Fallen's losing half.
            defending: true,
          });
        }
      }
    }

    // No mutual death (module docblock). The attacker's floor is 1 exactly when
    // its own blow killed the unit that swung back — the same `clampDamage` the
    // defender is charged through, with 1 in place of 0. A defender that lived
    // keeps every point of its counter, so an attacker can still die here.
    const attackerFloor = defenderDied && target.unit !== null ? 1 : 0;
    // The attacker's own clamp, `unitHp`'s reason word for word one side over.
    const standing = unitHp(attacker, unitHealthBonus(state, attacker.ownerId));
    outcome.damageToAttacker = clampDamage(counter, standing, attackerFloor);
    attacker.hp = standing - outcome.damageToAttacker;
    // **The Breaching Batteries** (Scientific batch S9; the triage's reading
    // 52): a blow struck at a town raising the Magnum Opus, on any beat,
    // removes a share of the production banked toward it. After both blows,
    // so a piece that died to the counter has still landed its own.
    const breach = breachOpus(state, attacker, tile);
    if (breach !== null) outcome.opusLoss = breach;
  }

  // 3 & 4 — the attacker's own fate and bookkeeping. A dead attacker needs
  // neither, and must not be left holding a standing order it can never walk.
  const counterOwner = target.city?.ownerId ?? target.unit?.ownerId;
  // A barbarian that dies attacking you may join you too (the user, 2026-12-25):
  // Blood Brothers' text does not say who struck first.
  const attackerWild = isBarbarian(state, attacker.ownerId);
  if (
    attacker.hp <= 0 &&
    counterOwner !== undefined &&
    ((attackerWild && barbarianJoins(state, counterOwner)) || shipJoinsVictor(state, counterOwner, attacker))
  ) {
    const originalOwner = attacker.ownerId;
    const strength = fallenStrength(attacker);
    takeDefeatedUnit(state, attacker, counterOwner);
    if (attackerWild) {
      if (target.unit) recoverAfterCounterKill(state, target.unit);
      payRecruitedKill(state, counterOwner, originalOwner, tile, strength, attacker.type, target.unit ?? undefined);
    }
    recordWarLoss(state, originalOwner, counterOwner, 'unit');
    outcome.attackerSurvived = false;
    outcome.capturedUnitId = attacker.id;
  } else if (attacker.hp <= 0) {
    outcome.killed.push(snapshotFallen(attacker));
    const fallenOwner = attacker.ownerId;
    const defenderOwner = target.city ? target.city.ownerId : target.unit?.ownerId;
    removeUnit(state, attacker.id);
    outcome.attackerSurvived = false;
    // The same ledger read the other way round: the counter-attack's owner made
    // the kill, and a city that broke a charge is nobody's seat, so a hex with
    // no defending empire records the loss alone.
    tallyFall(state, defenderOwner ?? null, fallenOwner);
    // The counter-blow's kill is a war loss too (batch WC2), whether a unit or
    // a city struck it: the attacker's empire lost a unit to the defender's.
    if (defenderOwner !== undefined) recordWarLoss(state, fallenOwner, defenderOwner, 'unit');
    payBattleRiders(state, fallenOwner, 'death', tile, {
      actor: attacker.type,
      rank: rankOf(attacker) ?? undefined,
      unitCost: attacker.freeUpkeep ? 0 : unitProductionCost(state, fallenOwner, attacker.type),
      strength: fallenStrength(attacker),
    });
    // The counter-attack killed somebody, so the defending empire got a kill —
    // which is the only reading under which The Iron Price is a card about
    // *combat* rather than a card about attacking.
    if (defenderOwner !== undefined) {
      if (target.unit) recoverAfterCounterKill(state, target.unit);
      // The **counter-attacker** is who to heal, where one is a piece at all:
      // a city that broke a charge is not a soldier and has no bar this rider
      // can fill.
      payBattleRiders(
        state,
        defenderOwner,
        'kill',
        tile,
        {
          vsBarbarians: isBarbarian(state, fallenOwner),
          rivalId: fallenOwner,
          strength: fallenStrength(attacker),
          // The unit killed by the counter-blow (Dominion batch D5).
          fallen: attacker.type,
          // The **counter-attacker**, where one is a piece at all: a city that
          // broke a charge is not a soldier and has no row a filter could name.
          ...(target.unit ? { actor: target.unit.type } : {}),
        },
        target.unit ?? undefined,
      );
    }
  } else {
    const continuation = combatContinuation(state, attacker, outcome.killed.length > 0);
    attacker.movesLeft = continuation.movesLeft;
    attacker.hasAttacked = continuation.hasAttacked;
    if (continuation.firstAttackTurn === state.turn) attacker.firstAttackTurn = state.turn;
    // **The Marching Camps** (Dominion batch D2): an attack does not break this
    // empire's fortification. A melee winner that advances still breaks it, by
    // moving.
    if (!cardBehaviorRule(state, attacker.ownerId, 'attackKeepsFortification', attacker.type)) {
      breakFortify(attacker);
    }
    // The route the player approved ended in a fight. Resuming it next turn
    // would be the unit deciding to walk into whatever is still standing there.
    delete attacker.path;

    /**
     * **4b — the gate falls with the man in it** (user, 2026-09-09: "a melee
     * unit attacking and killing the unit protecting a city should take the
     * city").
     *
     * The garrison beat's own capture, and everything about it was decided in
     * `planCombat` except the kill: `capturesCityOnKill` is the promise, and
     * `defenderDied` is the die answering it. The town changes hands through
     * `captureCity`, the one path by which a town changes hands, and it is
     * charged the same `capture` riders a walked-in town is — the beat is
     * different, the taking is not.
     *
     * **Placed here, after the counter and inside the attacker-survived
     * branch**, and both halves of that are the rule. A winner that died to the
     * counter-blow takes nothing: the ruling is that the killer *walks in*, and
     * a town cannot be entered by a corpse. And it must land before step 5, so
     * that the gate the advance asks about (`canAdvanceOnto`) is already this
     * empire's — which is how a captured town has always been walked into.
     *
     * `canHoldTakenGround` is asked again on the board the kill actually left.
     * It is the same question `planCombat` asked with the garrison counted as
     * gone, and it agrees in every case that can arise; asking it twice is what
     * keeps "the town changed hands" and "somebody is standing in it" one event
     * rather than two that could come apart.
     */
    if (
      forecast.capturesCityOnKill &&
      defenderDied &&
      // And he *fell*: a garrison that changed sides under Wolf-Mother's Pact is
      // standing in the gate, not lying in it. Unreachable today — nothing of the
      // wild's may stand in a nation's town — and kept rather than assumed away.
      outcome.capturedUnitId === null &&
      canHoldTakenGround(state, attacker, tile)
    ) {
      const town = cityAt(state, tile.col, tile.row);
      if (town && town.ownerId !== attacker.ownerId) {
        // Read before the stones change hands, exactly as the walls beat reads
        // it: a moment later nothing can tell a captured wonder from a built one.
        const heldWonder = town.buildings.some((id) => isWonder(id));
        const sacked = town.population;
        const opusProgress = opusHammersIn(town);
        townOwnerBefore = town.ownerId;
        captureCity(state, town, attacker.ownerId);
        outcome.capturedCityId = town.id;
        captured = {
          previousOwner: townOwnerBefore ?? undefined,
          capturedWonder: heldWonder,
          opusProgress,
          actor: attacker.type,
          // Read before the stones change hands, exactly as the wonder is.
          population: sacked,
        };
      }
    }

    // 5 — the advance. Only melee, only into a tile this attack *took*, and only
    // when the ground is actually takeable — see `canAdvanceOnto`, which is
    // `canStopOn` with the one clause a victory changes.
    //
    // "Took" is two readings of one idea and that is the 2026-08-28 ruling: the
    // hex was emptied by a kill, **or** it never held anything that could swing
    // back and the blow was the step onto it (`capturesUnit`, which already
    // asked `canAdvanceOnto` in `planCombat` and so cannot promise a taking the
    // guard below then refuses).
    const tookGround = defenderDied || forecast.capturesUnit;
    if (forecast.kind === 'melee' && tookGround && canAdvanceOnto(state, attacker, tile)) {
      attacker.col = tile.col;
      attacker.row = tile.row;
      // The garrison moved — see `createUnit` (batch M3, `slate.ts`).
      bumpEconomy(state);
      outcome.advanced = true;
      // The second of the two ways a unit's position changes, and therefore the
      // second caller of the one "it arrived somewhere" rule: storming a camp
      // clears it, and riding into a ruin claims it, whether the last hex was
      // walked or won. See `arrival.ts`.
      //
      // Kept `null` when the hex held nothing, which is almost every advance:
      // an outcome carrying an empty report would make every ordinary attack
      // serialise differently from one taken before sites existed, and the
      // reducer would hand a `CommandResult` an arrivals array to say so.
      const found = arriveOnTile(state, attacker, tile);
      if (!isEmptyArrival(found)) outcome.arrival = found;
      /**
       * The defender itself changed hands on that arrival — name it here too.
       *
       * A *report*, not a second mechanism: the transfer happened one line above
       * in the one place transfers happen, and this reads the receipt for the
       * piece the attack was aimed at. It has to be said on the outcome because
       * `reportRaids` (`controls.ts`) narrates a loss from the victim's side —
       * "your worker was taken", not "was attacked" — and the victim never sees
       * an `ArrivalReport`, which belongs to whoever did the arriving.
       *
       * Bystanders are deliberately not folded in: an escort's settler taken
       * after its guard died is news about the *hex*, and it travels on
       * `arrival.captured` exactly as it always has.
       */
      const takenDefender = found.captured.find((c) => c.id === forecast.defenderUnitId);
      if (takenDefender) outcome.capturedUnitId = takenDefender.id;
      // The hex the winner enters is pillaged as any hex of a march is.
      const burnt = pillageOnTheMarch(state, attacker, tile);
      if (burnt !== null) outcome.pillage = burnt;
    }
  }

  // Let the conqueror enter the city before placing units granted by its capture.
  if (captured !== undefined) payBattleRiders(state, attacker.ownerId, 'capture', tile, captured);

  // Against the Odds: the attacker is still standing, the thing it went at is
  // not, and the forecast said the other side was the stronger. Asked of
  // `forecast` — the *same* two numbers the card showed the player before they
  // committed — rather than of a second arithmetic, which is the whole reason
  // `planCombat` is a plan: what the triumph rewards is beating the odds the
  // player was shown.
  if (
    outcome.attackerSurvived &&
    defenderDied &&
    forecast.defenderStrength > forecast.attackerStrength
  ) {
    awardOccasion(state, attacker.ownerId, 'battleWonAgainstStronger');
  }

  /**
   * **5b — experience** (batch WC3, `docs/flags.md` (rrrrrr) part 3; the rule
   * is `ranks.ts`). Paid once the fight is fully settled, because what each side
   * earns depends on who is still standing.
   *
   * A blow is a **fight** when it was struck at something that fights back or
   * could have: a unit that is not a civilian, or a town whose walls still stand.
   * Taking a civilian, plundering a caravan and walking into a beaten town with
   * nobody in the gate are not fights, so they pay nothing. A ranged blow is a
   * fight like any other: the archer that took no counter-blow still survived it.
   *
   * Each side that lives through a fight earns `survive`, or `kill` in its place
   * when it destroyed the unit it fought. "Destroyed" is the defender's bar
   * reaching nothing, so a barbarian won over under Blood Brothers counts as a
   * kill for the piece that beat it, even though it joins rather than dies.
   * A town never earns experience, and neither does the garrison standing behind
   * walls that took the blow in its place.
   */
  const fought =
    !forecast.capturesUnit &&
    !forecast.plundersUnit &&
    (forecast.cityPhase === 'walls' ||
      (target.unit !== null && isCombatant(unitDef(target.unit.type))));
  // **A rank earned here is a moment the cards pay on** (Dominion batch D1):
  // each award returns the ranks it reached, and `settleRanksEarned` keeps the
  // record and pays the owner's cards, the defender's owner included.
  if (fought && defenderOwnerBefore !== null) {
    const defenderFell = target.unit !== null && defenderDied;
    if (outcome.attackerSurvived) {
      const ranks = awardExperience(
        state,
        attacker,
        defenderFell ? 'kill' : 'survived',
        defenderOwnerBefore,
      );
      settleRanksEarned(state, attacker, ranks);
    }
    if (target.unit !== null && !defenderFell) {
      const ranks = awardExperience(
        state,
        target.unit,
        outcome.attackerSurvived ? 'survived' : 'kill',
        outcome.attackerOwnerId,
      );
      settleRanksEarned(state, target.unit, ranks);
    }
  }

  updateElimination(state);
  // 6 — everybody's map. A fight moves eyes in more ways than a march does: a
  // piece died (its owner sees less), a civilian or a town changed hands (two
  // owners at once), the attacker advanced. `removeUnit` and `createUnit` cover
  // the deaths on their own; the changes of ownership do not go through either,
  // so the seats involved are named here rather than left to the turn phase —
  // the board must not show a captured town still watched by the empire that
  // lost it for the rest of the window.
  recomputeVisibilityFor(state, [
    attacker.ownerId,
    ...(target.unit ? [target.unit.ownerId] : []),
    ...(target.city ? [target.city.ownerId] : []),
    outcome.attackerOwnerId,
    ...(defenderOwnerBefore === null ? [] : [defenderOwnerBefore]),
    ...(townOwnerBefore === null ? [] : [townOwnerBefore]),
  ]);
  return { ok: true, outcome };
}

/** What a piece looked like the instant before it left the board. */
function snapshotFallen(unit: Unit): CombatOutcome['killed'][number] {
  return { id: unit.id, type: unit.type, ownerId: unit.ownerId, col: unit.col, row: unit.row };
}

/**
 * A city changes hands.
 *
 * Its territory follows it for free: `state.tileOwner` holds *city* ids (see the
 * `state.ts` docblock), so every tile this city owned is now the conqueror's
 * without a single write.
 *
 * Three things are cleared and each is the old owner's intent rather than the
 * city's property — the production queue (which may name units the new owner has
 * no technology for), the hammers banked toward it, and the pinned citizens.
 * Buildings, population, food and culture all stay: they are the city, and the
 * city survived. Citizens are re-assigned on the spot for the same reason
 * `setLockedTiles` re-assigns — the panel must not show the old owner's dots.
 *
 * Population loss on capture is deliberately not modelled in v1; there is no
 * data knob for it, and halving a city is a balance decision rather than a
 * mechanic the rest of the system needs.
 *
 * `captured` is raised here and nowhere else, because this is the only path by
 * which a city changes hands. It is what makes the authority meter charge `rules.authority.capturedCity` for
 * a town somebody else grew (design ledger, Entry XIV.D.2), and it is
 * deliberately *not* paired with a bump to `Player.unitsBuilt.settler`: taking a city
 * is not building a settler, so a conqueror's next settler is priced exactly as
 * it was before the walls fell.
 */
/**
 * Pays one empire's riders on a battle occasion — a kill, a death, a capture.
 *
 * The three occasions with **no figure of their own**: nothing about a death is
 * a number until a card says so, which is why the base is zero and only the
 * grants are read. `at` is the contested hex, so "its nearest city" resolves the
 * way a discovery's does — The Widow's Levy raises its ten hammers in the town
 * nearest the field, not in the capital.
 *
 * Culture is settled through the windfall wrapper, because Entry XVIII says a
 * one-time grant settles its bucket the instant it lands and The Iron Price pays
 * culture: a kill that fills the meter deals a draft on the spot.
 *
 * **Beakers are settled the same way**, for the same reason and by the same
 * rule: `settleResearchWindfall` is what every windfall that pays science calls
 * (`tech.ts`), and War Chief's five-a-kill is the first battle rider to pay any.
 * A kill that covers the last of a technology therefore finishes it here, and
 * re-seats every one of that empire's citizens with it — the register's entry 9,
 * which is exactly what a rider paying into a pool the phase would otherwise
 * have spent an hour later owes.
 */
/**
 * How strong the piece that fell was — the fact a battle rider scales by
 * (`OccasionMeasure`'s `strength`, Songs of the Fallen's verse).
 *
 * The roster's **close-quarters** figure plus whatever the piece's own stamp was
 * worth (`unitStampStrength`), which is the reading `planCombat` opens its
 * ledger with and therefore the one a player has already seen: a veteran is
 * worth more than a levy and the card should say so. A bow's reach is a separate
 * row on the roster and is deliberately not in this figure — a card that meant
 * the volley would be a different card, and there is none.
 *
 * Read at the seam and never later, because a moment after the blow the piece is
 * off the board — `WindfallOccasionFacts`' whole reason for existing.
 */
function fallenStrength(unit: Unit): number {
  return Math.max(0, unitDef(unit.type).combatStrength + unitStampStrength(unit));
}

function payBattleRiders(
  state: GameState,
  playerId: number,
  occasion: 'kill' | 'death' | 'capture',
  at: Tile,
  facts: WindfallOccasionFacts = {},
  /**
   * The piece that struck the blow, where one is still standing — The
   * Oath-Bound's fifteen points, bound to the soldier who earned them.
   *
   * Passed rather than derived, for `WindfallOccasionFacts`' reason exactly: by
   * the time the riders are composed the fight is over and the board no longer
   * says who won it. Absent on a `death` (the piece it would have healed is the
   * one that fell) and on a counter-kill whose victim was a city, and a payout
   * with nobody to heal simply banks nothing — the same silence a grant with no
   * city to receive it keeps.
   */
  healed?: Unit,
): void {
  const player = playerById(state, playerId);
  if (!player) return;
  // **The growing cards' two battle occasions**, written down before a single
  // figure is composed — a counter is not a payout and must not be skipped by
  // the early return below, which exists only to spare an empire whose cards
  // grant nothing on this moment.
  //
  // They ride *this* function rather than the two call sites for the reason the
  // riders do: this is where the game already says "somebody's soldier fell, and
  // here is whose". `death` is the only death a chronicler writes down (see
  // `TallyOccasion`'s `unitLost`), and the barbarian kill is the ordinary
  // occasion narrowed by the fact the caller is the only thing that still knows.
  if (occasion === 'kill' && facts.vsBarbarians === true) {
    recordScalingOccasion(state, playerId, 'barbarianKill');
  }
  // **Every kill, not only the wild's** — The War Chronicle beside The
  // Ballad-Weavers. Both counters are written at this one seam and a kill
  // against a camp raises both: two cards watching two different questions
  // about one moment, which is exactly what the pair of members is for
  // (`TallyOccasion`'s `unitKilled`).
  if (occasion === 'kill') recordScalingOccasion(state, playerId, 'unitKilled');
  if (occasion === 'death') recordScalingOccasion(state, playerId, 'unitLost');
  // The unit that struck a killing blow is in hand here, so this is where the
  // payout learns whether it was bought (The Condottieri).
  const told: WindfallOccasionFacts =
    occasion === 'kill' && healed?.bought === true ? { ...facts, actorBought: true } : facts;
  const payout = windfallPayout(state, playerId, occasion, 0, 0, told);
  if (payout.heal > 0 && healed) {
    // Capped at the **piece's** maximum, like every other heal in the game
    // (`unitMaxHp`): a bloodied victory patches a column up, it does not make it
    // new. The pillage's and the rite's line, at the third seam.
    healed.hp = Math.min(
      unitMaxHp(healed, unitHealthBonus(state, healed.ownerId)),
      healed.hp + payout.heal,
    );
  }
  // The evaluator's own emptiness test (Dominion batch D5): a kill can now pay
  // only science toward a technology (Copying the Enemy), and a capture only a
  // free draft (The New Code), which the old list of fields did not see. The
  // Crusade's lump is a payout like the rest of them, so it joins the one
  // early return rather than being paid past it.
  if (windfallPayoutIsEmpty(payout) && payout.pressure.length === 0) return;
  // **The Crusade's lump**, and the one thing this seam hands the payer that the
  // payer cannot import: `pressLump` is the one routine that presses a lump of
  // faith and converts on the spot, it lives in `religion.ts`, and `religion.ts`
  // reads the card evaluator — so the seam travels *down* as a closure from the
  // file that holds both. A **lump and not a tide** (CLAUDE.md's pin, now three
  // callers): the tide is what a holy site radiates every turn from where it
  // stands, and this happened once, in a place, because somebody killed
  // somebody. The faith pressed is this empire's own — the religions it founded
  // (`heldReligions`, the holy city's, so a conquered shrine moves the sentence
  // with it) — and an empire that founded none presses nothing.
  //
  // A majority lump (batch DT14, The Ribats) presses only the first religion. A
  // second lump would take the majority back from the first, and the seat holds both.
  const press = (
    amount: number,
    range: number,
    where: { col: number; row: number },
    majority?: true,
  ): void => {
    const held = heldReligions(state, playerId);
    for (const religion of majority === true ? held.slice(0, 1) : held) {
      pressLump(state, religion, where, range, amount, undefined, majority);
    }
  };
  const touched = payWindfallGrants(
    state,
    player,
    payout,
    { col: at.col, row: at.row },
    undefined,
    press,
  );
  for (const city of touched) settleProductionWindfall(state, city);
  settleCultureWindfall(state, player);
  settleResearchWindfall(state, player);
}

/**
 * A town changes hands — the half that is true however it changed them.
 *
 * Split out of `captureCity` when towns became tradeable (schema 57): a city
 * ceded across a table and a city stormed are the same *handover* and two
 * different occasions, so what they share lives here and what only a conquest
 * does stays below. `cedeCityAt` (`diplomacy.ts`) is the second caller and the
 * only other one there will be — a third way to change a flag calls this, or it
 * is a second implementation of what a city *is* after it changes hands.
 *
 * What the two share, and why each line is here rather than at a call site:
 *
 *   · **the flag, and `captured`.** The mark is about who *grew* the town, not
 *     about how it was taken — it is what makes the authority meter charge
 *     `rules.authority.capturedCity` for somebody else's work (Entry XIV.D.2) —
 *     and a town handed over in a treaty was grown by its old owner exactly as
 *     a stormed one was;
 *   · **the puppet default.** A town that changes hands is a puppet until its
 *     new owner annexes it (the ruling, 9b), and it is written here for the
 *     reason it was written in the capture: a default a caller has to remember
 *     is a default somebody forgets. Ceded towns arrive as puppets *because*
 *     captured ones do — the captor's decision is the same decision either way;
 *   · **`wasCapital`**, the one fact about a seized palace that cannot be
 *     recomputed afterwards (`capitalCityOf` prefers a founded town, so the
 *     instant the flag moves nothing on the board says this was ever a seat of
 *     government). Read before the flag changes, which is why it is read at all;
 *   · **the old owner's intent, cleared**: the queue (which may name units the
 *     new owner has no technology for), the hammers banked toward it, the
 *     pinned citizens, and the focus its people were placed for. Buildings,
 *     population, food and culture stay — they are
 *     the city, and the city survived — and the citizens are re-assigned on the
 *     spot so no panel shows the old owner's dots.
 *
 * What it deliberately does **not** do: the hit points (a treaty batters no
 * walls), the triumph, the bead, the captor's own counters and unrest (batch
 * WC1: only a town taken by force enters it). Those are the conquest, and they
 * stay in `captureCity`. A town ceded while it is in unrest keeps its record as
 * it stands, because nothing here touches it. The same goes for the war loss
 * (batch WC2): a town handed over at a treaty table is not a war loss of its old
 * owner, so `recordWarLoss` is called from `captureCity` only.
 */
export function handOverCity(
  state: GameState,
  city: City,
  ownerId: number,
  /**
   * How the town came: taken by force, ceded in a deal, or joined of its own
   * will (The Attalid Bequest). A town that joins is a full town of its new
   * owner. It is not marked as captured, so it costs ordinary authority, and it
   * is no puppet.
   */
  how: 'stormed' | 'ceded' | 'joined' = 'ceded',
): void {
  const loser = city.ownerId;
  if (loser !== ownerId) breakProjection(state, city.id, ownerId, how === 'stormed');
  const wasCapital = how !== 'joined' && capitalCityOf(state, loser)?.id === city.id;
  city.ownerId = ownerId;
  if (how === 'joined') {
    // The independent towns are older than every capital, so without this mark
    // the town would become the capital of the empire it joins.
    city.joined = true;
    delete city.puppet;
  } else {
    city.captured = true;
    city.puppet = true;
  }
  // **A town changing hands moves both empires' meters** (batch M3,
  // `slate.ts`): the ground it owns, the buildings on it, the citizens it
  // charges, and the three authority words above — captured, puppet, capital —
  // are all read by `explainHappiness` and `explainAuthority`. Announced here,
  // in the one seam a city changes owner.
  bumpEconomy(state);
  if (wasCapital && loser !== ownerId) city.wasCapital = true;
  // Its hexes left the empire that bought them with faith (The Temenos).
  if (loser !== ownerId) for (const tile of ownedTiles(state, city)) clearFaithBought(tile);
  city.queue = [];
  city.hammerBasket = 0;
  // And every bucket parked behind the queue (schema 111). A town's committed
  // hammers are the old owner's plans as surely as the queue itself is, and a
  // conqueror who found a half-built granary waiting under a name he never chose
  // would be inheriting work he did not order.
  delete city.itemProgress;
  city.lockedTiles = [];
  // And the focus pane's two words, which are the same kind of thing the pins
  // are: the old owner's standing instruction about where these people work. A
  // town arrives as a puppet, and a puppet takes no focus at all until it is
  // annexed (`citizenFocusError`), so a kept one would be an arrangement its new
  // owner could see the effect of and not change.
  delete city.focus;
  delete city.avoidGrowth;
  assignCitizens(state, city);
  // **A wonder's chair follows its town** (bot batch BP7, The Forbidden City): the
  // new holder's council gains it and the old holder's council loses it. The loser
  // did not choose to lose the chair, so its council is seated again as an
  // adoption seats it (`refitSlots`' `'reseat'`): a card that fits no free chair
  // returns to the collection with its progress. The gainer's council only grows.
  if (city.buildings.some((id) => isWonder(id) || buildingOpensChairs(id))) {
    const gainer = playerById(state, ownerId);
    if (gainer !== undefined) refitSlots(state, gainer);
    const old = playerById(state, loser);
    if (old !== undefined && loser !== ownerId) refitSlots(state, old, 'reseat');
  }
}

/**
 * **An independent town joins an empire in peace** (The Attalid Bequest). Its
 * record ends first, as for a capture, so every envoy there goes and no patron
 * outlives it. Its citizens, buildings and land stay, and its units join too (the
 * user, 2026-12-27). They cost no upkeep, as every unit that changes sides.
 * Nothing about a conquest happens: no unrest, no damage, no war loss, and no
 * card pays for a capture.
 */
export function annexTown(state: GameState, city: City, ownerId: number): void {
  const seat = city.ownerId;
  // Before the record ends, because `endIndependence` removes the units left.
  for (const unit of state.units) if (unit.ownerId === seat) captureUnit(state, unit, ownerId);
  endIndependence(state, seat);
  handOverCity(state, city, ownerId, 'joined');
  recomputeVisibilityFor(state, [ownerId]);
}

/**
 * The hammers this town has put into the Magnum Opus: the front row's basket
 * when the Opus is at the front, plus any bucket parked behind the queue under
 * its key. Found by the row's marker, never by name. Read by the two capture
 * seams before `handOverCity` wipes both (Spolia).
 */
function opusHammersIn(city: City): number {
  let hammers = 0;
  for (const id of OPUS_IDS) {
    const item: QueueItem = { kind: 'building', id };
    const front = city.queue[0];
    if (front !== undefined && front.kind === 'building' && front.id === id) hammers += city.hammerBasket;
    hammers += city.itemProgress?.[queueItemKey(item)] ?? 0;
  }
  return hammers;
}

/** The rows that end the game when finished: the Magnum Opus, by its marker. */
const OPUS_IDS: readonly BuildingId[] = BUILDING_IDS.filter((id) => buildingDef(id).endsTheGame === true);

/**
 * **The Breaching Batteries' blow** (Scientific batch S9; the triage's reading
 * 52): when the struck hex holds another empire's town raising the Magnum
 * Opus, and the attacker's law gives this piece an `workBreach` share
 * (`cardOpusBreachPercent`, narrowed by the row's `class`), that share of the
 * production banked toward the Opus (`opusHammersIn`) comes off the town's
 * basket, floored. The Opus is the front row while the town raises it, so the
 * basket is where its hammers are. Returns what was taken, or `null`.
 */
function breachOpus(state: GameState, attacker: Unit, tile: Tile): { cityId: number; hammers: number } | null {
  const town = cityAt(state, tile.col, tile.row);
  if (!town || town.ownerId === attacker.ownerId || greatWorkYield(town.queue[0]) === undefined) return null;
  const percent = cardOpusBreachPercent(state, attacker);
  if (percent <= 0) return null;
  const hammers = removeUnfinishedWork(state, town.ownerId, percent);
  if (hammers <= 0) return null;
  return { cityId: town.id, hammers };
}

function captureCity(state: GameState, city: City, ownerId: number): void {
  // Read **before** the flag changes hands, because "was this the seat of their
  // government" is a question about the empire that is losing it — and the
  // handover below is about to move it.
  const loser = city.ownerId;

  // The commissions' capture counts (Take the City, The Grand Campaign, The
  // Captured Marvel), read before the town changes hands for the same reason.
  // Since Dominion batch D6 the mark asks for *another* empire's original
  // capital, so taking your own first town back does not count, and the count
  // carries the town as it stood (the triage's reading 30).
  const wonders = city.buildings.filter((id) => isWonder(id)).length;
  const marked =
    wonders > 0 || (city.originalCapitalOf !== undefined && city.originalCapitalOf !== ownerId);
  const taken: TallyFacts = { cityId: city.id, population: city.population, wonders };
  // The war's own record of the towns each side took (Dominion batch D6), while
  // the war still stands: War Reparations and Commission: A Victor's Peace.
  recordWarCapture(state, ownerId, loser, city.id);
  // A conversion during capture still counts as a foreign conversion.
  if (cardBehaviorRule(state, ownerId, 'convertCapturedTown')) {
    const religion = heldReligions(state, ownerId)[0];
    if (religion) pressLump(state, religion, city, 0, 0, undefined, true);
  }
  // An independent town's record goes before it changes hands, so every
  // player's envoys there end and no patron outlives it.
  endIndependence(state, loser);
  handOverCity(state, city, ownerId, 'stormed');
  // A fraction of the **new** maximum, which is the same maximum as the old one
  // — buildings survive a capture, so the walls a conqueror inherits are the
  // walls the town was defended with. Clamped afterwards anyway, because the
  // fraction is data and a designer may set it above 1.
  const shelf = townShelf(state, city);
  city.hp = capturedCityHealth(state, city);
  clampCityHp(state, city, shelf);
  // The Taken. In the mechanism beside the change of hands, for
  // `awardFoundingTriumphs`' reason: capturing a town is one thing that happens
  // in one place, and an AI that storms a city earns what a player would.
  awardOccasion(state, ownerId, 'cityCaptured');
  // The Bead Race's own counter and its own occasion. `citiesCaptured` is on the
  // player because the board cannot say how a town was acquired once the flag
  // has changed (see the field); **The Fallen Palace** is an occasion the
  // Triumph table has no word for, so it is hooked here beside the change of
  // hands rather than at `awardOccasion`.
  const captor = playerById(state, ownerId);
  if (captor) captor.citiesCaptured += 1;
  // **Aqua Regia's capture beads** (`TechDef.captureBeads`). Here and not in
  // `handOverCity`, for `capturedOn`'s reason below: a town handed over at a
  // treaty table was not taken by force, so it pays no bead.
  settleCaptureBeads(state, city, ownerId);
  // Since Dominion batch D4 a count reads the record (Spear-won Land), and a
  // count can reach the meters, so the write is announced (the slate register).
  bumpEconomy(state);
  // **When** it was taken, beside **whether** (`City.capturedOn`, batch G2). The
  // stamp is written here rather than in `handOverCity` because that seam also
  // carries a town handed over at a treaty table, and The Taken Town asks for a
  // town taken *by force* — a wager that counted a bargained city would be a war
  // card anybody could buy.
  city.capturedOn = state.turn;
  // **Unrest** (batch WC1, `docs/flags.md` (rrrrrr) part 1): a town taken by
  // force makes no production, science or culture until it is pacified. Here
  // and not in `handOverCity`, for `capturedOn`'s reason: a town handed over at
  // a treaty table was not taken by force. A fresh record every time, so a town
  // taken again while still in unrest starts over for its new owner, and a
  // founder who takes its own town back is in unrest too.
  startUnrest(city);
  // **Pax Romana** (Dominion batch D4, the triage's reading 27): a captor
  // whose law pacifies a captured town ends the unrest at the moment of
  // capture, so the pacified moment pays now (The Provincial Census).
  if (cardActionRule(state, ownerId, 'pacifyOnCapture')) endUnrest(state, city);
  // **The war loss** (batch WC2, `warLosses.ts`): a town taken by force is a
  // loss to the empire that held it. Here and not in
  // `handOverCity`, for `capturedOn`'s reason: a town handed over in a peace
  // deal was not taken by force, and is not a loss.
  recordWarLoss(state, loser, ownerId, 'town');
  recordScalingOccasion(state, ownerId, 'cityCaptured', 1, taken);
  if (marked) recordScalingOccasion(state, ownerId, 'wonderOrCapitalCaptured', 1, taken);
}

function takeDefeatedUnit(state: GameState, unit: Unit, victor: number): void {
  captureUnit(state, unit, victor);
  unit.hp = unitMaxHp(unit, unitHealthBonus(state, victor));
}

/**
 * Does the barbarian this empire just killed join it? Blood Brothers' chance,
 * drawn from the seeded roll only when a card gives a chance below certain, so
 * every other game keeps its roll sequence.
 */
function barbarianJoins(state: GameState, victor: number): boolean {
  const chance = cardBarbarianJoinChance(state, victor);
  return chance > 0 && (chance >= 100 || nextFloat(state.rng) * 100 < chance);
}

/**
 * A beaten barbarian that joins is still a kill for the empire that beat it
 * (the user, 2026-12-25). This writes the same tally and pays the same kill
 * cards as a barbarian that dies.
 */
function payRecruitedKill(
  state: GameState,
  victor: number,
  wildId: number,
  at: Tile,
  strength: number,
  fallen: Unit['type'],
  victorUnit?: Unit,
): void {
  tallyFall(state, victor, wildId);
  payBattleRiders(
    state,
    victor,
    'kill',
    at,
    { vsBarbarians: true, rivalId: wildId, strength, fallen, ...(victorUnit ? { actor: victorUnit.type } : {}) },
    victorUnit,
  );
}

/** Draw only when a ship could change sides. Other fights keep their normal roll sequence. */
function shipJoinsVictor(state: GameState, victor: number, fallen: Unit): boolean {
  if (!isNaval(unitDef(fallen.type))) return false;
  const chance = foldCardRulePercent(cardRulePercent(state, victor, 'defeatedShipJoins'));
  return chance > 0 && nextFloat(state.rng) * 100 < chance;
}

/**
 * **The card that turns this fallen soldier to the attacker's side**, or
 * `null` (Devotion batch DV8, The Turning of Swords; the triage's reading 30).
 *
 * This function asks the facts about the fallen piece and its hex:
 *
 *   · it is a land military unit that fights (`category: 'military'` and
 *     `isCombatant`), so never a civilian, a trader or a ship;
 *   · it stands on land, so never an embarked piece;
 *   · no town stands on its hex, so never a town's garrison;
 *   · it belongs to an empire, not the wild, that is at war with the
 *     attacker's.
 *
 * `cardTurningSides` (`statecraft/evaluator.ts`) asks the rest: the
 * attacker's empire holds the rule, its card has not turned a soldier this
 * turn, and a town that follows a religion the attacker is paid by owns the
 * hex. Read after the blow has brought the piece to nothing, before it is
 * removed.
 */
function turningCardFor(state: GameState, attacker: Unit, fallen: Unit, tile: Tile): CardId | null {
  const def = unitDef(fallen.type);
  if (def.category !== 'military' || !isCombatant(def)) return null;
  if (isWaterTerrain(tile.terrain)) return null;
  if (cityAt(state, tile.col, tile.row) !== undefined) return null;
  if (isBarbarian(state, fallen.ownerId)) return null;
  if (!atWar(state, attacker.ownerId, fallen.ownerId)) return null;
  return cardTurningSides(state, attacker.ownerId, tile.col, tile.row);
}

/**
 * **The exchange ledger** — one piece has fallen, so one empire has a kill and
 * one has a loss (`Player.unitsKilled` / `Player.unitsLost`, batch G2).
 *
 * Two counts and two rules, and both of them are what make The Field of Glory a
 * card about *choosing your ground* rather than a body count:
 *
 *   · a **kill is only a rival's**. The wild musters against the median seat all
 *     game long and its raiders are free targets; a wager that paid for them
 *     would be cleared by a garrison and a fog map. So a barbarian's fall raises
 *     nobody's kill count.
 *   · a **loss is any loss**. A column lost to raiders is still a column lost,
 *     and the whole point of the card is that a war of attrition fails it.
 *
 * The wild keeps its own counters like every other seat and reads them nowhere:
 * it has no Abacus and stakes no wager.
 */
function tallyFall(state: GameState, killerId: number | null, fallenId: number): void {
  const fallen = playerById(state, fallenId);
  if (fallen) fallen.unitsLost += 1;
  // Since Dominion batch D4 cards count these records (The Hall of the Slain
  // reads `unitsLost`, The Captured Arms `enemiesKilled`), and a count can
  // reach the meters, so the writes are announced (the slate register).
  bumpEconomy(state);
  if (killerId === null || killerId === fallenId) return;
  const killer = playerById(state, killerId);
  // **Every kill, the wild's raiders included** (the triage's reading 7): The
  // Captured Arms' record. Only an empire keeps it. It is written before the
  // rival-only rule below, which it does not follow.
  if (killer && killer.barbarian !== true) {
    killer.enemiesKilled = (killer.enemiesKilled ?? 0) + 1;
  }
  if (isBarbarian(state, fallenId)) return;
  if (killer) killer.unitsKilled += 1;
}

// --- elimination and victory ------------------------------------------------

/**
 * Has this empire fallen? It has when it holds no city and once held one (the
 * user, 2026-12-25: "once the last city is taken, eliminate the player"). An
 * empire that has never held a city, on turn one for example, is still in the
 * game while it has a unit that may found one.
 */
function hasFallen(state: GameState, player: Player): boolean {
  if (state.cities.some((city) => city.ownerId === player.id)) return false;
  if (player.citiesFounded > 0 || player.citiesCaptured > 0) return true;
  return !state.units.some((unit) => unit.ownerId === player.id);
}

/**
 * The units of a fallen empire join the barbarians where they stand (the user,
 * 2026-12-25). A trader leaves the board, because its route has no home. In a
 * game without barbarians nobody can take the units, so all of them leave.
 */
function scatterUnits(state: GameState, playerId: number): void {
  const wild = barbarianPlayer(state);
  for (const unit of state.units.filter((one) => one.ownerId === playerId)) {
    if (wild === undefined || unit.trade !== undefined || stacksFreely(unitDef(unit.type).category)) {
      removeUnit(state, unit.id);
      continue;
    }
    captureUnit(state, unit, wild.id);
    // The fallen empire's cards may have raised this unit's maximum.
    unit.hp = Math.min(unit.hp, unitMaxHp(unit, unitHealthBonus(state, wild.id)));
  }
}

/**
 * Marks every player who has fallen (`hasFallen`), hands their units to the
 * barbarians, and names the winner when one seat is all that remains.
 *
 * Called where a city or a unit can be lost: after a fight, a razed town, a
 * ceded town, and an End Turn that took an empire's last piece
 * (`applyEndTurn`). Under simultaneous turns the
 * timing is load-bearing: a player whose last unit dies in the middle of a turn
 * window has not ended their turn, so a verdict that waited for the end of the
 * turn would leave the window waiting for a seat with nothing left to do.
 * Raising their `turnEnded` flag here closes the seat immediately, and
 * `clearTurnEnded` raises it again every turn thereafter (see `state.ts`).
 *
 * Victory is the last seat standing, and only in a game that had somebody to
 * stand against: a solo game never declares a winner, because winning by
 * default is not a result.
 */
export function updateElimination(state: GameState): void {
  // **The wild is not in this at all**, on either side of it, and both halves of
  // that matter. It is never *eliminated*: it holds nothing between camps and a
  // sweep that marked it out would be marking out a seat that is about to muster
  // again next resolution. And it is never *counted*: a solo game against
  // barbarians has two seats in `state.players`, so a rule that read the array
  // directly would declare the human victorious the moment the last raider fell —
  // and, worse, would refuse to declare anything in a two-empire game while a
  // single barbarian warrior was still standing somewhere in the fog. Both
  // questions are asked of `realPlayers`, the one register for "who counts".
  const roster = realPlayers(state);
  for (const player of roster) {
    if (player.eliminated) continue;
    if (!hasFallen(state, player)) continue;
    player.eliminated = true;
    state.turnEnded[player.id] = true;
    scatterUnits(state, player.id);
    endWarsByDestruction(state, player.id);
  }

  const alive = roster.filter((player) => !player.eliminated);
  // **One field, two ways to reach it** (Entry VI.3): this and the bead
  // threshold. Neither ever clears a winner the other named — a game that has
  // been won stays won — so this only ever writes a name in, never `null` over
  // one. (It never had a `null` to write that mattered: elimination is monotone,
  // so a roster that has produced one survivor cannot un-produce them.)
  if (state.winnerId === null && roster.length > 1 && alive.length === 1) {
    state.winnerId = alive[0]!.id;
  }
}

/**
 * **A war ends when an empire is destroyed** (Dominion batch D6, Commission: A
 * Victor's Peace: "make peace with an empire, or destroy it"). Every empire at
 * war with the one just destroyed counts the end of that war, with the towns it
 * took from it in that war and still holds (the triage's reading 31: destroyed
 * while you were at war with it, whoever took the last town). Walked in
 * `state.wars` order. The war's row is left as it stands.
 */
function endWarsByDestruction(state: GameState, destroyedId: number): void {
  for (const other of realPlayers(state)) {
    if (other.id === destroyedId || other.eliminated) continue;
    const war = warBetween(state, other.id, destroyedId);
    if (!war) continue;
    recordScalingOccasion(state, other.id, 'warEnded', 1, {
      townsTaken: warSpoils(state, war, other.id).towns,
    });
  }
}

// --- siege ------------------------------------------------------------------

/**
 * What a besieged city lost this turn. `CombatOutcome`'s sibling one scale down.
 *
 * A *difference* rather than a fact about the world, exactly as every other
 * field of `TurnReport` is: by the time the resolution returns the town's hit
 * points have already moved and the board cannot say whether they moved because
 * of a siege or because somebody shot at it. `ownerId` is on the line because a
 * notice is per seat and the seat that needs to hear "Uruk is under siege" is the
 * one that owns Uruk.
 */
export interface SiegeReport {
  cityId: number;
  ownerId: number;
  /** Hit points taken. Never enough to empty the bar — see `underSiege`. */
  damage: number;
}

/**
 * Which hexes are denied to one empire, for the siege question and nothing else.
 *
 * `zocField`'s sibling and deliberately **not** `zocField` itself, for one
 * reason: the movement field has a `rule: 'borders'` clause (the Great Wall),
 * under which every hex a rival *owns* projects control. That is right for a
 * march — the wall slows an army crossing it — and catastrophic for a siege,
 * because a town standing inside a Great Wall empire's borders would be starving
 * with not one soldier in sight. A siege is an army parked outside the gates, so
 * the sources here are armies and towns and nothing else.
 *
 * The other difference is `held`. `zocField.adjacent` marks the *neighbours* of
 * each source and not the source's own hex, which is exactly right for "does
 * this step end my turn" and wrong for "is that hex mine to walk out through":
 * a warrior standing on a hex most certainly denies it. So two grids, one sweep.
 *
 * **Only an empire that knows how to lay a siege lays one** (the Themes Build,
 * Entry LVIII). Attacking a town has always been legal and stays legal from the
 * first turn — war before Siegecraft is a raid, and a raid takes a place by
 * force or not at all. What the technology buys is the *starving*: the chip
 * damage and the refusal to heal. So a source is marked here only when its owner
 * holds the `siege` ability, which is read through `techsGrant` exactly as
 * embarkation is — nothing in this file compares a tech id against a string.
 *
 * That one clause settles the joint siege too, and it is the simplest rule that
 * is honest: **only hexes projected by a tech-holder count toward the surround.**
 * Two empires ringing a town together besiege it only if every hex of the ring
 * is denied by somebody who holds Siegecraft — an ally camped in the road
 * without it is a gap in the line, because that army does not know to close the
 * road. One rule, asked of each hex, with no notion of a coalition anywhere.
 *
 * And the wild never besieges, with no clause of its own: the barbarian seat is
 * seated with an empty `techsResearched` and never researches (`seatBarbarians`
 * in `state.ts`), so it can never hold the ability. A raiding band still burns
 * what it can reach and still storms a town; it just cannot starve one.
 *
 * Hoisted once per **owner** per sweep (`healCities` caches one per seat), which
 * is `zocField`'s own bargain: a field built per city would walk every unit in
 * the world forty times a turn.
 */
export interface SiegeField {
  /** 1 where a hostile combat unit or a hostile city actually stands. */
  held: Uint8Array;
  /** 1 on `held` and on every hex one of those touches. */
  denied: Uint8Array;
}

export function siegeField(state: GameState, ownerId: number): SiegeField {
  const { map } = state;
  const held = new Uint8Array(map.tiles.length);
  const denied = new Uint8Array(map.tiles.length);
  // Arrays, never a `Set` — the sweep order is what makes two runs agree.
  const sources: Tile[] = [];
  const mark = (col: number, row: number): void => {
    const tile = getTileAt(map, col, row);
    if (!tile) return;
    const index = tileIndex(map, tile.col, tile.row);
    if (held[index] === 1) return;
    held[index] = 1;
    sources.push(tile);
  };
  // Who may lay a siege against this empire at all, resolved once for the sweep
  // — `zocField`'s bargain, and the seats are few. A seat absent from this set
  // holds ground for every other purpose in the game and denies nothing here.
  const besiegers = new Set<number>();
  for (const player of state.players) {
    if (player.id === ownerId || player.independent !== undefined) continue;
    if (techsGrant(player.techsResearched, 'siege')) besiegers.add(player.id);
  }
  if (besiegers.size === 0) return { held, denied };
  for (const unit of state.units) {
    if (!besiegers.has(unit.ownerId)) continue;
    const def = unitDef(unit.type);
    if (!isCombatant(def)) continue;
    mark(unit.col, unit.row);
    /**
     * **The blockade**, and it is the one clause in this field that denies a hex
     * nobody is standing on.
     *
     * `underSiege` denies a *water* neighbour only when an enemy is standing on
     * it — an open sea lane is a supply line, and that is the rule which makes a
     * port hard to starve. A heavy hull is what changes it: parked in the mouth
     * of the harbour it holds the lane either side of itself, so one warship
     * closes a small port instead of one per hex of water. Marked as `held` and
     * not merely `denied`, because `held` is precisely the grid `underSiege`
     * asks about the sea.
     *
     * Asked of `blockades` (`blockade.ts`), the roster's own marker or a card's
     * grant of it (the Galleass trait), so nothing here compares a type
     * against a name. The lane is water only, so this can never widen a siege
     * on land.
     */
    if (!blockades(state, unit)) continue;
    const here = getTileAt(map, unit.col, unit.row);
    if (!here) continue;
    for (const lane of blockadedWaterAround(map, here)) mark(lane.col, lane.row);
  }
  for (const city of state.cities) {
    if (!besiegers.has(city.ownerId)) continue;
    mark(city.col, city.row);
  }
  for (const source of sources) {
    denied[tileIndex(map, source.col, source.row)] = 1;
    for (const neighbour of neighborTiles(map, tileHex(source))) {
      denied[tileIndex(map, neighbour.col, neighbour.row)] = 1;
    }
  }
  return { held, denied };
}

/**
 * Is this city cut off — every hex around it denied to whoever holds it?
 *
 * Derived every turn and **never stored**, which is the barbarian role's rule
 * applied to a town: a siege is a fact about where the armies are standing this
 * instant, and a flag on `City` would be a second answer that a save could
 * disagree with.
 *
 * Three kinds of neighbour and each is a different question:
 *
 *   · **Water** is denied only when an enemy is *standing on it*. This is the
 *     rule that makes a coastal city hard to starve and it is the intended one:
 *     an open sea lane is a supply line, so a port with one clear hex of water
 *     is not besieged however many soldiers are drawn up on the landward side.
 *     Nothing can blockade the sea by standing beside it.
 *   · **Impassable land** — a mountain — is denied by nature. Nothing marches
 *     through it in either direction, so it neither relieves the town nor needs
 *     an army parked on it.
 *   · **Everything else** is denied when it is inside the hostile field: an
 *     enemy stands there, or an enemy stands next to it.
 *
 * And one guard: at least one neighbour must be denied *by the field* rather
 * than by geography, so a town ringed by mountains is not permanently besieged
 * by nobody.
 */
export function underSiege(state: GameState, city: City, field: SiegeField): boolean {
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return false;
  let besiegers = 0;
  for (const neighbour of neighborTiles(state.map, tileHex(centre))) {
    const index = tileIndex(state.map, neighbour.col, neighbour.row);
    if (isWaterTerrain(neighbour.terrain)) {
      if (field.held[index] !== 1) return false;
      besiegers += 1;
      continue;
    }
    if (!isPassable(neighbour)) continue;
    if (field.denied[index] !== 1) return false;
    besiegers += 1;
  }
  // **The Palladium**: a town with a wonder cannot be besieged. Asked last, so
  // a town with an open road, which is almost every town, pays nothing for it.
  return besiegers > 0 && !cardCityRuleAt(state, city, 'cannotBeBesieged');
}

/**
 * Is an enemy **standing** on a hex beside this city — held, not merely denied?
 *
 * `underSiege`'s smaller question: a siege asks whether every road out is shut;
 * this asks whether anybody is at the gate at all. Read off the same hoisted
 * field, and it is what keeps a beaten-down town from mending (`healCities`).
 * The wild counts — a camp's raiders at the walls are at the walls.
 */
function enemyAtTheGate(state: GameState, city: City, field: SiegeField): boolean {
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return false;
  for (const neighbour of neighborTiles(state.map, tileHex(centre))) {
    if (field.held[tileIndex(state.map, neighbour.col, neighbour.row)] === 1) return true;
  }
  return false;
}

// --- the guns on the walls ---------------------------------------------------

/** One shot from a town's walls, for the turn report (The Wall Guns). */
export interface WallShotReport {
  cityId: number;
  /** The empire whose town shot. */
  ownerId: number;
  unitId: number;
  unitType: UnitTypeId;
  /** The empire that owns the unit hit. */
  unitOwnerId: number;
  col: number;
  row: number;
  damage: number;
  /** True when the shot killed the unit. */
  killed: boolean;
  /**
   * True for the damage an enemy takes inside the borders (The Pré Carré), which
   * is no shot. `cityId` is then the town that owns the hex.
   */
  border?: true;
}

/**
 * **Each town with walls shoots one enemy unit** (the `wallsShoot` rule, The Wall
 * Guns). It runs at the end of a turn, just before the towns heal.
 *
 * Towns are taken in `state.cities` order, so an earlier town's shot is settled
 * before the next town picks its target. A town picks one at random among the
 * enemy soldiers within the row's range that it can see from its own hex. Every
 * soldier has the same chance (the user, 2026-12-27). Civilians are not shot, because an archer does not shoot them either. A soldier inside a
 * town whose walls stand is behind those walls, so it is not a target.
 *
 * The shot is the ordinary damage curve: the town's strength with its walls
 * (`cityWallsStrength`) against the soldier's defence where it stands. Each shot
 * draws the target and then the roll from `state.rng`, and a town with no target
 * draws nothing. Nothing hits back and nobody earns experience. A kill counts and
 * pays as a kill by a town's counter-blow does (the user, 2026-12-27), and the
 * empire that lost the unit is paid by its own cards for a death.
 */
export function runWallGuns(state: GameState, report?: { wallShots: WallShotReport[] }): void {
  const ranges = new Map<number, number>();
  let anyKilled = false;
  for (const city of state.cities) {
    let range = ranges.get(city.ownerId);
    if (range === undefined) {
      range = cardRangedRule(state, city.ownerId, 'wallsShoot')?.range ?? 0;
      ranges.set(city.ownerId, range);
    }
    if (range <= 0) continue;
    if (!townBuildings(state, city).some((id) => isFortification(id))) continue;
    const target = wallTarget(state, city, range);
    if (target === null) continue;
    const { unit, tile } = target;
    const band = COMBAT.rollBand;
    const base =
      curve(cityWallsStrength(state, city) - foldCombatStrength(wallShotDefence(state, unit, tile, city))) *
      cardDamageTakenFactor(state, unit.ownerId, { unit: unit.type });
    const standing = unitHp(unit, unitHealthBonus(state, unit.ownerId));
    const damage = clampDamage(damageAtRoll(base, nextRange(state.rng, 1 - band, 1 + band)), standing, 0);
    unit.hp = standing - damage;
    const killed = unit.hp <= 0;
    report?.wallShots.push({
      cityId: city.id,
      ownerId: city.ownerId,
      unitId: unit.id,
      unitType: unit.type,
      unitOwnerId: unit.ownerId,
      col: tile.col,
      row: tile.row,
      damage,
      killed,
    });
    if (!killed) {
      if (!isBarbarian(state, unit.ownerId)) wakeInTrench(unit);
      continue;
    }
    killWithoutAttacker(state, unit, tile, city.ownerId);
    anyKilled = true;
  }
  if (anyKilled) updateElimination(state);
}

/**
 * **A unit killed by an empire and by no unit of it**: a shot from a wall (The
 * Wall Guns) or the borders (The Pré Carré). The piece leaves the board, the
 * kill is counted, and both sides' cards are paid. The caller asks
 * `updateElimination` after its last kill.
 */
function killWithoutAttacker(state: GameState, unit: Unit, tile: Tile, killerId: number): void {
  removeUnit(state, unit.id);
  tallyFall(state, killerId, unit.ownerId);
  recordWarLoss(state, unit.ownerId, killerId, 'unit');
  payBattleRiders(state, unit.ownerId, 'death', tile, {
    actor: unit.type,
    rank: rankOf(unit) ?? undefined,
    unitCost: unit.freeUpkeep ? 0 : unitProductionCost(state, unit.ownerId, unit.type),
    strength: fallenStrength(unit),
    defending: true,
  });
  // No `actor`: no unit struck the blow, so a card that names a unit pays nothing.
  payBattleRiders(state, killerId, 'kill', tile, {
    vsBarbarians: isBarbarian(state, unit.ownerId),
    rivalId: unit.ownerId,
    strength: fallenStrength(unit),
    fallen: unit.type,
  });
}

/**
 * **Each enemy unit inside the borders of an empire with the rule takes damage**
 * (`bordersWound`, The Pré Carré). It runs after the walls shoot and before
 * anything heals.
 *
 * An enemy is a barbarian or a unit of an empire at war with the hex's owner.
 * Civilians are included: the card says units. The damage is the row's figure,
 * with no roll and no defence, so it reads no randomness. A kill pays as a kill
 * by a wall does. The list of units is copied first, because a kill or a card it
 * pays can change `state.units`; a unit that is gone by its turn is left out.
 */
export function runBorderWounds(state: GameState, report?: { wallShots: WallShotReport[] }): void {
  const wounds = new Map<number, number>();
  for (const player of realPlayers(state)) {
    const wound = cardBorderWound(state, player.id);
    if (wound !== null) wounds.set(player.id, wound.damage);
  }
  if (wounds.size === 0) return;
  let anyKilled = false;
  for (const unit of [...state.units]) {
    if (!state.units.includes(unit)) continue;
    const holder = tileOwnerPlayerId(state, unit.col, unit.row);
    if (holder === null || holder === unit.ownerId) continue;
    const harm = wounds.get(holder);
    if (harm === undefined || !atWar(state, holder, unit.ownerId)) continue;
    const tile = getTileAt(state.map, unit.col, unit.row);
    if (!tile) continue;
    const standing = unitHp(unit, unitHealthBonus(state, unit.ownerId));
    const damage = Math.min(standing, harm);
    unit.hp = standing - damage;
    const killed = unit.hp <= 0;
    report?.wallShots.push({
      cityId: tileOwnerCityId(state, unit.col, unit.row) ?? -1,
      ownerId: holder,
      unitId: unit.id,
      unitType: unit.type,
      unitOwnerId: unit.ownerId,
      col: unit.col,
      row: unit.row,
      damage,
      killed,
      border: true,
    });
    if (!killed) continue;
    killWithoutAttacker(state, unit, tile, holder);
    anyKilled = true;
  }
  if (anyKilled) updateElimination(state);
}

/** The enemy soldier this town's guns shoot, drawn at random, or `null`. */
function wallTarget(state: GameState, city: City, range: number): { unit: Unit; tile: Tile } | null {
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return null;
  const targets: { unit: Unit; tile: Tile }[] = [];
  for (const unit of state.units) {
    if (unit.ownerId === city.ownerId || isCivilian(unitDef(unit.type))) continue;
    if (!atWar(state, city.ownerId, unit.ownerId)) continue;
    const tile = getTileAt(state.map, unit.col, unit.row);
    if (!tile) continue;
    const distance = wrappedDistance(state.map, tileHex(centre), tileHex(tile));
    if (distance > range) continue;
    if (!hasLineOfSight(state.map, centre, tile) || !isVisibleTo(state, city.ownerId, tile.col, tile.row)) continue;
    const town = cityAt(state, tile.col, tile.row);
    if (town && !cityBeatenDown(town)) continue;
    targets.push({ unit, tile });
  }
  return targets.length === 0 ? null : targets[nextInt(state.rng, 0, targets.length)]!;
}

/**
 * What a unit defends with against a town's guns: every line `planCombat` puts on
 * a defending unit that does not need a unit on the other side.
 */
function wallShotDefence(state: GameState, unit: Unit, tile: Tile, city: City): CombatStrengthLine[] {
  const def = unitDef(unit.type);
  const lines: CombatStrengthLine[] = [{ source: def.name, amount: pieceStrength(unit) }];
  lines.push(...explainTerrainDefense(tile.terrain, tile.feature, tile.hills));
  const fortify = fortifyBonus(unit);
  if (fortify !== 0) lines.push({ source: 'Fortified', amount: fortify });
  const difficulty = difficultyStrength(state, unit.ownerId);
  if (difficulty) lines.push({ source: 'Difficulty', amount: difficulty });
  const works = tile.improvement === undefined ? 0 : (improvementDef(tile.improvement).defense ?? 0);
  if (works !== 0) lines.push({ source: improvementDef(tile.improvement!).name, amount: works });
  const situation: CombatSituation = {
    unit,
    side: 'defend',
    tile,
    vsBarbarians: false,
    vsCity: false,
    targetHp: city.hp,
    targetMaxHp: cityMaxHp(city, townShelf(state, city), state),
    vsOwnerId: city.ownerId,
  };
  for (const line of cardCombatLines(state, situation)) lines.push({ source: line.source, amount: line.amount });
  for (const line of resourceCombatLines(state, situation)) lines.push({ source: line.source, amount: line.amount });
  lines.push(...generalAuraLines(state, unit), ...inquisitorAuraLines(state, unit), ...seaDefenceLines(state, unit, tile));
  return lines;
}

// --- turn phases ------------------------------------------------------------

/**
 * `healCities`: every city recovers `combat.cityHealPerTurn`, up to full —
 * unless it is besieged, in which case it loses ground instead.
 *
 * A city heals unconditionally, unlike a unit — there is no "did it act this
 * turn" question to ask of a town, and a city that could be kept at 1 hit point
 * by one archer indefinitely would make a siege a formality rather than a race.
 * The one condition is the siege, and it is the whole of what a siege *is*: the
 * town neither heals nor holds, and the chip is `combat.siegeDamagePerTurn`
 * floored at 1 hit point, so an army camped outside the walls forever still
 * never takes the place. Somebody has to attack.
 *
 * It lives here rather than in `cities.ts` because hit points are a combat
 * concept: the rules that spend them are in this file, and the rule that
 * restores them belongs beside them.
 *
 * The report is the second parameter every phase takes (`TurnReport`), typed
 * structurally so this module need not import the pipeline it is run by. Cities
 * are walked in `state.cities` order — founding order — and the fields are
 * hoisted one per *seat*, `zocField`'s bargain: a `Map` keyed by owner, read
 * only by lookup, so nothing about an outcome depends on its iteration order.
 */
export function healCities(state: GameState, report?: { sieges: SiegeReport[] }): void {
  const fields = new Map<number, SiegeField>();
  for (const city of state.cities) {
    let field = fields.get(city.ownerId);
    if (!field) {
      field = siegeField(state, city.ownerId);
      fields.set(city.ownerId, field);
    }
    if (underSiege(state, city, field)) {
      const bonus = siegeDamageBonus(state, city);
      // The besieger's bonus first, then what the town's own cards do to the
      // damage it takes (The Truce of God).
      const chip = COMBAT.siegeDamagePerTurn * (1 + bonus / 100) * cardDamageTakenFactor(state, city.ownerId, { city });
      const damage = Math.min(Math.floor(chip), Math.max(0, city.hp - 1));
      if (damage > 0) city.hp -= damage;
      report?.sieges.push({ cityId: city.id, ownerId: city.ownerId, damage });
      continue;
    }
    // **A town at the floor does not heal under the enemy's eyes** (the user,
    // 2026-09-07: "once a city is at 0 hp, it should stop healing every turn —
    // its walls are broken"). A siege needs every hex denied; one column at
    // the gate is not one, and a beaten-down town that mended twenty points a
    // turn beside it made the three beats a treadmill. So the floor holds
    // while any enemy stands adjacent, and mends the turn they withdraw. A
    // town above the floor still heals beside an enemy — its walls stand, and
    // the standing rule (one archer must not be able to hold a town at a
    // point forever) is about that town, not this one.
    // The Palladium's towns heal even then (the user, 2026-12-27).
    if (
      cityBeatenDown(city) &&
      enemyAtTheGate(state, city, field) &&
      !cardCityRuleAt(state, city, 'cannotBeBesieged')
    ) {
      continue;
    }
    const shelf = townShelf(state, city);
    const max = cityMaxHp(city, shelf, state);
    if (city.hp >= max) {
      clampCityHp(state, city, shelf);
      continue;
    }
    // The owner's law on the rate (Valletta's patron: twice as much).
    const rate = Math.max(0, 1 + foldCardRulePercent(cardRulePercent(state, city.ownerId, 'cityHealing', city)) / 100);
    city.hp = Math.min(max, city.hp + Math.floor(COMBAT.cityHealPerTurn * rate));
  }
}

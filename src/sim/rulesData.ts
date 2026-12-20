/**
 * Typed access to `data/rules.json`.
 *
 * The counterpart of `terrainData.ts` for gameplay rules: every balance or
 * "starting value" number lives in the JSON, this file only types it. Modules
 * import `RULES` rather than hard-coding numbers, so a designer can retune the
 * game without touching the simulation code.
 *
 * Milestone 2 adds movement, stacking, healing and start placement; Milestone 3
 * adds the whole `cities` block; Milestone 4 adds `research` — the opening kit
 * of technologies and the auto-upgrade retooling lever. The tree itself is a
 * data file of its own (`data/techs.json`), because it is a graph rather than a
 * table of knobs. Milestone 5 adds `combat`, which is every number the fight is
 * made of; the per-unit half of it (`combatStrength`, `rangedStrength`, `range`)
 * lives in `data/units.json`, and the terrain half (`defenseBonus`) in
 * `data/terrain.json`, because both describe a *thing* rather than the system.
 * Milestone 10 adds `meters`, the whole tuning surface of happiness and
 * authority — supply, demand, and the two percentage ladders they act through.
 */

import rulesJson from '../../data/rules.json';
import type { BuildingSize } from './buildingData';
import type { ProjectId } from './projectData';
import type { SpecialistFamily } from './greatPeopleData';
import type { CityYieldKey, ResourceYieldBag } from './resourceData';
import type { TileCondition } from './statecraftData';
import type { TechId } from './techData';
import type { TileYieldSpec } from './terrainData';
import type { UnitSize, UnitTypeId } from './unitData';

interface GameRules {
  /** Turn number a new game starts on. */
  startingTurn: number;
  /** First id handed out by the entity allocator; ids below it are reserved. */
  firstEntityId: number;
  minPlayers: number;
  maxPlayers: number;
}

interface MovementRules {
  /**
   * Floor applied to every computed step cost, so no terrain combination can
   * ever be free (and therefore no zero-cost cycle can exist for the pathfinder).
   */
  minStepCost: number;
  /**
   * What one step of **embarkable water** costs a mover that may cross it
   * (`MoveProfile.embarks` in `pathfind.ts`).
   *
   * A number of its own rather than `minStepCost` reused, because the two say
   * different things: the floor is a guarantee about the *search* — no edge is
   * free, so a node settles the first time it is popped — while this is the
   * price of a design decision, and the day a coastal crossing should cost a
   * whole turn it is this line that moves. They happen to be equal in v1.
   */
  embarkCost: number;
  /**
   * What one step **along a road** costs, in thirds of a movement point — so
   * `1` is Civ's ⅓ and a two-movement column covers six hexes of highway.
   *
   * Stored as a numerator rather than as `0.3333…` because movement points are
   * exact fractions and a decimal in a data file is a decimal that drifts: three
   * road steps have to come to exactly one point or a unit finishes its turn
   * holding a billionth of a move. `pathfind.ts` is the one place the fraction is
   * formed (`roadStepCost`), and `snapMovement` is what keeps every running
   * total on a whole one.
   *
   * It is the **base**, and since batch E not always the price: an
   * empire may hold a `roadStepCost` percentage that makes a step a fifth
   * instead of a third, folded once per sweep into `MoveProfile.roadStep`. The
   * denominator every total snaps onto is fifteen for that reason, so both
   * fractions stay exact.
   *
   * A road step **replaces** the ground's own price rather than discounting it —
   * a wooded hill on a highway is a road, not a cheaper hill — which is the rule
   * `stepCost` states and the reason the price needs both tiles.
   */
  roadCostThirds: number;
  /**
   * What a step **along an enemy's zone of control** costs *on top of* the
   * ground's own price (`stepCost` in `pathfind.ts`).
   *
   * A whole movement point, and the whole of the 2026-08-28 ruling: a slide
   * from one hex a picket touches to another hex the same picket touches used
   * to complete and then take everything the mover had left. It is a toll now
   * rather than a wall, so a three-point column may still slide and march on
   * with what is left, and a one-point column pays what it has — the ordinary
   * overspend forgiveness, which is the same clause a warrior walking into a
   * forest already relies on.
   *
   * Whole, because movement points are exact thirds and a toll of a third would
   * be a rule a player cannot feel. It is added to the price rather than
   * replacing it, so a road step alongside a picket is still a cheap step with
   * a toll on it.
   */
  zocExtraCost: number;
  /**
   * What **crossing the shore** costs — a step whose two ends are one wet and
   * one dry (`stepCost` in `pathfind.ts`, the Themes Build's ruling).
   *
   * `'all'` is the classic rule and the shipped setting: the step costs the
   * mover's **whole allowance**, so wading out and wading ashore each end the
   * turn's marching. It is expressed as "the mover's full movement" rather than
   * as a large number because the price has to empty a purse of any size — a
   * two-point warrior and a four-point column both stop at the water's edge —
   * and the ordinary overspend forgiveness (`advanceAlongPath`) is what lets a
   * piece with one point left still make the crossing and arrive empty.
   *
   * A **number** is the tuning lever: a flat price in movement points, which is
   * what to reach for the day a shore crossing should be dear rather than
   * final. `cheapestStepCost` folds it in, so even a number below the floor
   * leaves the A* heuristic admissible.
   *
   * It is a fact about the *pair* of hexes, like a road's third, which is why it
   * lives in `stepCost` and not in `tileMoveCost` — and why all four readers of
   * a step's price inherit it by construction. Ships are exempt: a hull entering
   * a coastal city is coming into port, not learning to swim.
   */
  shoreCrossing: 'all' | number;
}

interface ExploreRules {
  /**
   * How many tiles an auto-exploring unit's search may examine before giving
   * up (`exploreSearch` in `explore.ts`).
   *
   * A bound on the *search*, not on the map: the BFS walks outward from the
   * piece and stops the moment it has judged this many candidates, so an idle
   * explorer on a charted continent costs a bounded sweep rather than a
   * full-map Dijkstra per unit per turn. ~400 is a disc of radius eleven —
   * far past anything a piece could march to soon, and cheap enough to ask
   * every resolution.
   */
  searchLimit: number;
}

interface StackingRules {
  /**
   * How many units of each `UnitCategory` may occupy one tile. At 1 this is the
   * Civ V rule: one military *and* one civilian share a tile happily, two
   * soldiers do not.
   */
  perCategoryPerTile: number;
}

/**
 * How far an empire can see. The whole tuning surface of fog of war; the
 * per-unit half of it (`sight`) lives in `data/units.json`, because how far a
 * scout can see is a fact about scouts.
 *
 * See `src/sim/visibility.ts` for the model these two numbers feed.
 */
interface VisibilityRules {
  /** Extra hexes of sight a unit gains for standing on high ground. */
  hillsBonus: number;
  /**
   * How far a city sees from its own centre. Its *owned* tiles are visible
   * regardless — a border is a thing you patrol — so this is only the reach past
   * them, and it is deliberately a unit's worth rather than the claim radius: a
   * town is not a watchtower.
   */
  citySight: number;
}

interface HealingRules {
  /** Hit points restored to a unit that spent none of its movement. */
  perTurnIfRested: number;
  /** Extra rested healing on a tile owned by the unit's owner. */
  ownTerritoryBonus: number;
  /** Further rested healing in an owned city that is not under siege. */
  ownCityBonus: number;
}

/**
 * Every number the fight is made of. See `src/sim/combat.ts` for the algebra;
 * this block is the whole of the tuning surface.
 *
 * The damage curve is Civ V's: one exponential in the *difference* of two
 * strengths, which is what makes strength a ratio-free scale — a 4-point edge is
 * worth the same at strength 8 as at strength 30, so the roster can grow into
 * later eras without the early game becoming a rounding error.
 */
interface CombatRules {
  /** Damage an evenly-matched attack deals at the midpoint roll. */
  baseDamage: number;
  /** Exponent on the strength difference: `e ^ (k · (strA − strB))`. */
  strengthExponent: number;
  /** Half-width of the random band: the roll is uniform in `[1 − b, 1 + b]`. */
  rollBand: number;
  /**
   * **Strength points** a fortified unit gains when it defends. Flat, from the
   * first turn the unit is fortified, and it does not grow (the user's ruling
   * of 2026-11-23: "Fortify flat +4"). Points, as the 2026-08-28 ruling has it:
   * terrain, the trench, a card and a wall are one kind of number on one
   * ledger, so nothing here is a fraction of a unit's own strength.
   */
  fortifyBonus: number;
  /**
   * **Strength points** a melee attacker loses when it attacks across a river,
   * as one flat line on its side of the ledger (`planCombat`). A positive
   * number that is taken away. The user's ruling of 2026-11-21 (`docs/flags.md`,
   * "Attacking across a river is a flat −3") made it points. Before, the key was
   * `riverAttackPenalty`, a fraction of the attacker's own strength.
   */
  riverAttackPenaltyPoints: number;
  /** Reserved for the flanking rule; 0 in v1, and nothing reads it yet. */
  flankingBonus: number;
  /**
   * Hit points a city has **before its buildings**; see `cityMaxHp`.
   *
   * **100 since 2026-08-28** (user ruling), halved from 200. Every other figure
   * that acts on a town's health is expressed against it — the capture fraction
   * is a fraction, the heal and the siege chip are flat — so halving the base
   * doubles what each of those is worth as a share, which is the intent: a
   * siege bites, a wall matters, and an army that has surrounded a town is not
   * spending twenty turns proving it.
   */
  cityBaseHp: number;
  /**
   * The floor under a city's garrison strength — what a town defends with when
   * its empire can build no soldier at all (the warrior's, today).
   *
   * `cityBaseStrength`'s replacement, and the field name records the change:
   * a city's strength is no longer a constant plus its size, it is **the best
   * unit its owner could train right now** (`explainCityStrength`), and this is
   * only the bottom of that.
   */
  cityMinStrength: number;
  /**
   * Defence each population point adds to a city. **0 since 2026-08-28**: the
   * ruling is that a city defends *equal to* its strongest trainable unit, and a
   * per-citizen term on top of that made a big town unattackable by anything its
   * own era could field. The line survives at zero rather than being deleted, so
   * dialling it back is a data decision.
   */
  cityStrengthPerPop: number;
  /** Hit points a city recovers every turn, up to `cityMaxHp`. */
  cityHealPerTurn: number;
  /** Fraction of a city's **maximum** hit points it holds the turn it is captured. */
  cityCaptureHpFraction: number;
  /**
   * Hit points a **besieged** city loses every turn, floored at 1 — see
   * `underSiege`. A siege never takes a town on its own; somebody has to attack.
   *
   * Unchanged at 5 across the 2026-08-28 halving of `cityBaseHp`, and that is
   * the decision rather than an oversight: it was 2.5% of a bare town's health
   * and it is **5%** of one now, so the same encirclement is worth twice what it
   * was. The figure a designer is really setting is that share, and it moves by
   * leaving this line still.
   */
  siegeDamagePerTurn: number;
  /**
   * Civilians attacked in melee change hands instead of dying. False would kill
   * them, which is a different game and a one-line change.
   */
  captureCivilians: boolean;
  /**
   * Unit ranks (batch WC3, `docs/flags.md` (rrrrrr) part 3). Every figure the
   * rule is made of; the rule itself is `src/sim/ranks.ts`.
   */
  ranks: RankRules;
}

/**
 * The ranks a unit can hold, lowest first. The ids are fixed in code because
 * the art draws one mark per rank (`src/art/rankMarks.ts`); the figures for
 * each are in `RankRules.ladder`.
 */
export type RankId = 'veteran' | 'elite';

/**
 * The numbers of unit ranks: how much experience a fight is worth, where each
 * rank starts, what each is worth in a fight, and how far fights with the
 * barbarians can take a unit.
 */
interface RankRules {
  /**
   * Experience for surviving a fight, attacking or defending. A ranged attacker
   * that takes no counter-blow has still survived a fight.
   */
  survive: number;
  /**
   * Experience for a fight in which the unit destroyed the unit it fought. It
   * is paid in place of `survive`, not on top of it.
   */
  kill: number;
  /**
   * The highest rank fights with the barbarians can take a unit to. They can
   * raise its experience up to this rank's threshold and no further, so a camp
   * that keeps respawning cannot be farmed. Fights with empires have no cap.
   */
  barbarianCap: RankId;
  /** Each rank's threshold and strength. */
  ladder: Record<RankId, RankRung>;
}

/** One rank's figures. */
interface RankRung {
  /** The experience at which a unit holds this rank. */
  experience: number;
  /**
   * The flat combat strength the rank adds, in total and not on top of the rank
   * below it: an Elite unit gets this rank's figure and nothing from Veteran.
   */
  strength: number;
}

/**
 * The four numbers the naval line spends. There were seven until the user's
 * ruling of 2026-11-21 removed the ship's share of the counter-blow from an
 * embarked unit (`embarkedCounterPercent`): an embarked unit does not hit back
 * at a ship now, so there is no figure to tune. The ruling of 2026-11-23
 * removed the line of battle and its two numbers (`lineBonusPerHull`,
 * `lineBonusMax`).
 *
 * Every *other* fact about a ship is on its roster row — the strengths, the
 * movement, the range, the labelled lines the triangle is made of — because they
 * describe *a hull* rather than the system, which is the same split `combat`
 * makes with `data/units.json` and the reason a thirteenth ship is a JSON row.
 * What is left here is what the **rules** say about being at sea at all: what an
 * attack costs a hull that keeps going, what a soldier caught on the water
 * loses, and (since the shore pass of 2026-09-09) what it costs to fight
 * across the waterline in either direction.
 */
interface NavalRules {
  /**
   * Movement points a **hit-and-run** attack spends, in place of emptying the
   * purse. See `UnitDef.hitAndRun`, which is the marker; nothing else in the
   * game charges an attacker for the blow, because nothing else survives it with
   * anywhere to go.
   */
  hitAndRunCost: number;
  /**
   * Strength points an **embarked** piece loses defending itself on the water,
   * unless a friendly light hull is sharing its hex. One labelled line, "At
   * sea", in the defender's fold.
   */
  atSeaPenalty: number;
  /**
   * **Strength points** a **land bow** gains when it shoots at a ship. Signed,
   * and negative for the loss it is: one flat line, "Against a hull", on the
   * attacker's side (`landVsShipPoints` in `combat.ts`).
   *
   * Read for a land piece of `modelClass` `ranged` or `mountedRanged` against a
   * target of `category: 'naval'`, and nowhere else. Points since the user's
   * ruling of 2026-11-21 (`docs/flags.md`, "The naval rulings"); before, the key
   * was `landRangedVsShipPercent`, a share of the shooter's own strength.
   */
  landRangedVsShipPoints: number;
  /**
   * **Strength points** a **land siege engine** gains when it shoots at a ship.
   * The same line with the other sign. Read for `modelClass: 'siege'` against
   * `category: 'naval'`. It replaced `landSiegeVsShipPercent` in the same ruling.
   */
  landSiegeVsShipPoints: number;
}

/**
 * The system half of tile improvements. The per-improvement half (yields,
 * constraints, charge cost, tech renewals) lives in `data/improvements.json`,
 * because those describe *an improvement* rather than the system — the same
 * split `combat` makes with `data/units.json`.
 */
interface ImprovementRules {
  /**
   * Gold the pillaging player's treasury gains for tearing one improvement out
   * of somebody else's ground.
   *
   * A flat figure rather than a fraction of what the improvement was worth: the
   * raid is priced by the *act*, and a scale that paid more for a plantation
   * than for a farm would quietly make luxuries the thing armies go for.
   */
  pillageGold: number;
  /**
   * Hit points the raid restores to the unit that struck the works, capped at
   * its type's maximum (2026-08-28, the user's ruling).
   *
   * The *second* half of what a raid pays, and it is here beside the gold rather
   * than on a card because it is what pillaging **is** now: a column burns a
   * farm and patches itself up on what it takes. Every raider gets it — an
   * empire's swordsman, and the wild, which gets nothing else (see `pillageAt`).
   *
   * It composes with the heal *riders* the way the gold composes with the gold
   * riders: this is the base `windfallPayout` is handed, and Scorched Earth's
   * own heal is added to it inside that one function rather than beside it.
   */
  pillageHeal: number;
  /**
   * Fraction a chop's printed base grows by, per technology the chopping
   * empire holds (the user's ruling, 2026-08-28) — `0.05` reads "5% a tech".
   *
   * Composed as `floor(chopYield × (1 + techsResearched.length × chopPerTech))`
   * in `chopBaseFor` (`improvements.ts`), which is *the* chop base every
   * caller reads — the sim's own settlement and the sheet's preview alike —
   * so the number on the button is the number the basket receives. Smaller
   * than a unit's own age band (`unitCostAgeMultiplier`) on purpose: a chop
   * should never become the *better* buy purely for having waited, so
   * clearing early stays the efficient choice even as the ladder climbs.
   */
  chopPerTech: number;
  /**
   * **The lasting marks a hex can carry** (Expansionist batch E3): what each
   * pays and while what stands on the hex. `Tile.marks` holds the ids.
   *
   * A mark is a fact about the ground, not about a card: The Raising of the
   * Land and The Coming of the Water write it, and it goes on paying after the
   * card leaves its chair, to whoever works the hex (the triage's reading 23).
   * It pays only while its `while` condition holds, so a raised hex whose
   * farm is pillaged pays nothing until a work stands there again.
   */
  hexMarks: Record<HexMarkId, HexMarkRule>;
}

/**
 * A lasting mark on a hex. See `ImprovementRules.hexMarks`.
 *
 * Expansionist batch E9 adds three: `burned` (The Burning Season's burn on an
 * improved hex) and `marl` and `marlSecond` (The Marl Pits, the first and the
 * second mark on one farm or pasture).
 */
export type HexMarkId = 'raised' | 'aqueductWater' | 'burned' | 'marl' | 'marlSecond';

/** Every mark id, in the table's order. */
export const HEX_MARK_IDS: readonly HexMarkId[] = ['raised', 'aqueductWater', 'burned', 'marl', 'marlSecond'];

/** What one lasting mark pays, and while what. */
export interface HexMarkRule {
  /** The line's label in a hex's breakdown. */
  name: string;
  /** What the mark adds to the hex. */
  yields: TileYieldSpec;
  /**
   * What must stand on the hex for the mark to pay. The same test chooses the
   * hexes a card marks: a card marks every hex of its town's borders where
   * this holds at that moment.
   */
  while: TileCondition;
  /**
   * **The mark a hex takes instead, when it already carries this one**
   * (Expansionist batch E9, The Marl Pits). A hex is marked once with each
   * id, so a card that may mark one hex twice names a second id here: a hex
   * that carries `marl` and is marked again takes `marlSecond`. The chain is
   * followed by `markOnHex` (`cities.ts`). A hex that carries every mark in
   * the chain takes nothing more, and that is the cap. Absent, the mark is
   * written once and a second marking does nothing.
   */
  then?: HexMarkId;
}

/**
 * What an **international** route pays — the sender's four voices and the
 * host's one (`docs/trade.md`, "International routes").
 *
 * The whole table is flat figures, and that is the ruling rather than a
 * simplification: the domestic route reads the origin's buildings because the
 * goods are the origin's own, and a caravan sent abroad carries *trade* rather
 * than a granary's surplus — so what it is worth is a fact about two empires
 * meeting, not about what either of them has built. The one figure that scales
 * is the coin, and it scales on the same combined population the domestic route
 * counts, because that is how big the two markets are.
 *
 * Both sides are named here because both are paid: the empire that **sent** the
 * caravan takes `science`/`culture`/`gold` plus the population coin, and the
 * empire that **hosts** it takes `hostGold`. A route nobody wanted to host would
 * be a gift with no way to refuse it, which is precisely what the deferral of
 * 2026-08-28 was waiting on diplomacy to fix.
 */
interface InternationalRouteRules {
  /** 🔬 the sender's empire banks per turn, flat. */
  science: number;
  /** 🎭 the sender's empire banks per turn, flat. */
  culture: number;
  /** 💰 the sender's empire banks per turn before the population coin. */
  gold: number;
  /**
   * Combined population of the two ends per further 💰 to the **sender**:
   * `floor((pop(from) + pop(to)) / goldPerCombinedPop)`.
   *
   * Its own knob rather than a reference to `TradeRules.goldPerCombinedPop`,
   * because the two answer different questions — how rich is a route between my
   * own towns, and how rich is a route between two empires — and a designer
   * retuning one must not silently move the other.
   */
  goldPerCombinedPop: number;
  /**
   * 💰 the **destination's** owner banks per turn, as a labelled line in that
   * city's own fold.
   *
   * The whole of what hosting is worth. It is a city line rather than an empire
   * line because a host's coin is paid by the town the caravan actually reaches
   * — the same seam the domestic route's food and hammers land in — and because
   * a player wondering why a rival's caravan is welcome should find the answer
   * on the sheet of the town that welcomes it.
   */
  hostGold: number;
}

/**
 * The system half of trade: how long a route runs, how far a caravan may be
 * sent, what a road costs its builder to keep and what killing a trader is
 * worth (`docs/trade.md`).
 *
 * The per-thing half is in the content tables where it belongs — the trader's
 * own price and speed on its `units.json` row, a building's `routeSlots` on its
 * row — because those describe *a thing* rather than the system. What is here is
 * every number a designer would reach for to answer "are caravans worth it".
 *
 * Nothing here is a probability either. A route has a fixed reach, and what
 * varies is the board: a trading post at each end buys three more turns of
 * march, and roads buy the rest by making the march cheaper. A route has no term
 * (batch TR2, `docs/flags.md` (ggggggg)): it runs until its owner cancels it or
 * something else ends it.
 */
interface TradeRules {
  /**
   * How many turns of unbroken trading presence in a town establish an
   * empire's commercial post there (`postTermTurns`, `routes.ts`).
   *
   * It was the route's own term until batch TR2 removed the term. The post
   * rule did not change, so it keeps the same twenty turns under its own name.
   */
  postEstablishTurns: number;
  /**
   * The flat gold an established post pays its empire each turn
   * (`postGold`, `routes.ts`). The user's ruling of 2026-12-07, built on
   * 2026-12-14.
   */
  postGold: number;
  /**
   * The share of a city connection's gold that the same post pays on top of
   * `postGold`, as a percentage. The connection figure is the host town's
   * (`connectionPerPop`), whether or not a road joins it to anything.
   */
  postConnectionPercent: number;
  /**
   * How far a partner may be, in **turns of the trader's own march**
   * (`pathTurns`) rather than in hexes.
   *
   * Turns rather than hexes so that roads extend a caravan's reach for free and
   * a mountain range shortens it, which is the honest reading of "how far can a
   * caravan walk" — and it is priced by the very function the panel prints
   * beside a standing order, so a route that is offered is a route that arrives.
   */
  rangeTurns: number;
  /**
   * Extra turns of range each **trading post** among the two endpoints is worth
   * (`City.tradingPost` — a city that has ever been an end of a route).
   *
   * The user's ruling, and the whole of what a post is for: the first route to a
   * town is the expensive one, and every route after it reaches further.
   */
  postRangeTurns: number;
  /**
   * Combined population of the two ends per 💰 a route pays:
   * `floor((pop(from) + pop(to)) / goldPerCombinedPop)`. The user's table —
   * the 2026-09-03 nerf halved the building rates and deliberately left this
   * coin at ten (the same day's follow-up ruling).
   */
  goldPerCombinedPop: number;
  /**
   * What a route ending in a **foreign** city pays, and to whom (ruled
   * 2026-09-03, `docs/trade.md`).
   *
   * A block of its own rather than five keys beside the domestic ones, because
   * it is a different table read by a different clause: an international route
   * pays **no building lines at all** — a foreign library is not yours to
   * harvest — so none of the knobs above is consulted for one, and the coin
   * here is deliberately its own number even though it happens to start at the
   * same ten.
   */
  international: InternationalRouteRules;
  /**
   * What a luxury **lent by a foreign post** is worth, as a whole percent of
   * what a seam this empire dug pays — The Capitulations' (Commerce batch T5).
   * The figure was the user's own for The Silk Road's road loans (2026-09-10:
   * *"effects 50% reduced"*, `docs/flags.md` (uuu) mark 6); those loans left
   * the game in batch TT1 and the posts kept the share. Batch DS4
   * (`docs/plans/deck-simplification-2026-11-10.md`) dropped The Capitulations'
   * "half value" clause, so the figure is 100 and a loan pays as one copy does.
   * The Capitulations is the only card that lends, so this one figure is its own.
   *
   * **One number for every figure a luxury pays**, because it is read as the
   * copy count (`copiesFor`, `resourceEffects.ts`) rather than applied fold by
   * fold: the happiness, the yields, the writ, the renown, the hammers, the
   * caravan's coin and the payroll's rebate are all this share of themselves
   * without any of the fourteen folds knowing the rule exists.
   */
  importedLuxuryPercent: number;
  /**
   * Origin buildings of the food-paying categories per 🌾 a route carries:
   * `floor(count / buildingsPerFood)`. The 2026-09-03 nerf's knob — at 1 this
   * is the old rule (a food per building), at 2 the ruled half.
   */
  buildingsPerFood: number;
  /**
   * `buildingsPerFood`'s twin for the hammer-paying categories:
   * `floor(count / buildingsPerProduction)` ⚒ per route.
   */
  buildingsPerProduction: number;
  /**
   * Population per 💰 a **connected** non-capital city pays its empire every
   * turn: `floor(pop / connectionPerPop)`.
   *
   * Civ V's city connection with the capital term dropped — see
   * `connectedCities` (`empireGold.ts`), which is where the flood fill lives.
   */
  connectionPerPop: number;
  /**
   * Road hexes per 💰 of upkeep an empire pays every turn:
   * `floor(roadsBuilt / roadsPerMaintenance)`, charged only for the roads that
   * empire's own caravans laid (`Tile.road` carries the builder's seat).
   *
   * The user's ruling — the first maintenance cost in the game, and deliberately
   * a cheap one: it exists so that sprawling a highway network is a decision
   * rather than a freebie.
   */
  roadsPerMaintenance: number;
  /**
   * How near a town a road has to be for **The Imperial Post** to keep it for
   * nothing (`rule: 'freeCityRoads'`), in hexes.
   *
   * On the trade block rather than on a card, for `roadsPerMaintenance`'s
   * reason: how far a post road reaches is a constant of the world, and the
   * technology only turns it on. Read in one place, `postedHexes`
   * (`empireGold.ts`).
   */
  postRange: number;
  /**
   * The gold a **route** costs to hire before any other route is running (the
   * user's ruling of 2026-11-10, `docs/flags.md` (ggggggg): *"Let's have the
   * hire price start lower (75 gold) but increase the more active trade routes
   * you have (15 gold per)."*).
   *
   * The price no longer follows the Trader row's production cost or the age.
   * Read in one place, `explainRoutePrice` (`purchase.ts`), as the first line of
   * the list the price is the fold of.
   */
  routePriceBase: number;
  /**
   * The gold each **running** route adds to the hire price: a caravan of this
   * seat that carries a route (`usedRouteSlots`). An idle cart is not a running
   * route. A line of `explainRoutePrice` beside `routePriceBase`.
   */
  routePricePerRunningRoute: number;
  /**
   * What a route run **by sea** pays over one run by land, as a percentage
   * (the user's ruling of 2026-09-09: *"sea routes should pay +50%"*).
   *
   * `RouteMode` used to change three things and no figure — the path, the road
   * laid, and the blockade a hull can impose — so a sea lane was strictly worse
   * than a road: it leaves nothing behind and it can be shut by one warship.
   * This is the compensation, and it is a knob rather than a rule because the
   * ruling names a number: at 0 the two modes pay alike again.
   *
   * Read in one place, `explainRouteYieldBetween`'s fold (`routeYields.ts`), as
   * a labelled line of its own so the sheet says where the extra came from —
   * rule 5, and the reason the Ledger, the Trade screen and the bot all see it
   * without being told.
   */
  seaYieldPercent: number;
  /**
   * What killing somebody's laden caravan pays the killer's nearest owned city
   * (`settleTraderPlunder` in `trade.ts`).
   *
   * Three voices rather than one because a caravan carries goods, not coin: the
   * gold is the occasion's own figure that riders scale, and the food and the
   * hammers ride the same scaling so that "+50% on plundered caravans" means the
   * caravan and not a third of it — the camp bounty's rule exactly.
   */
  pillageBounty: {
    gold: number;
    food: number;
    production: number;
  };
}

/**
 * War: the peace that follows one, and what a town taken in one costs its
 * captor (`docs/war-diplomacy.md`, ruled 2026-09-03).
 *
 * Three numbers, and every one of them is a *duration or a share* rather than a
 * threshold — there is nothing here for a bot to clear or a player to reach,
 * because declaring is free in v1 and the only price of a war is the war. The
 * two puppet figures are Civ V's, said in this game's own currencies: a seized
 * town that has not been annexed asks its captor a little less writ and a
 * little less contentment, and it is a *relief* and a *share* rather than two
 * flat costs so that a designer retuning what a captured city costs at all
 * (`meters.authority.capturedCity`) moves both readings at once.
 */
interface WarRules {
  /**
   * Turns of truce a peace deal buys, counted from the turn the peace resolved
   * — an **absolute** expiry once it is written down (`Truce.untilTurn`, the
   * timed-effect rule: nothing counts down).
   *
   * The whole of "you may not re-declare on the empire you just made peace
   * with", and the whole of what a finished war leaves behind: there is no
   * grudge, no memory and no reputation in v1 (the worksheet, section 1).
   */
  truceTurns: number;
  /**
   * Turns a signed bargain runs for, counted from the turn it was signed — an
   * **absolute** expiry once written (`DealState.untilTurn`, the timed-effect
   * rule: nothing counts down).
   *
   * One duration for every kind of term, and that is the design rather than a
   * simplification: a tribute, a lent seam and a right of way all lapse at the
   * same age, so "what have we agreed" is one countdown a player can hold in
   * their head, and a deal is re-struck rather than renegotiated. Twenty turns
   * (the ruling, 9b).
   */
  dealTurns: number;
  /**
   * Turns an offer stays on the table without an answer, counted from the turn
   * it was made. It is written on the offer as an absolute turn
   * (`DealProposal.untilTurn`), and the diplomacy phase takes the offer off at
   * the end of its last turn (`endLapsedProposals`, `deals.ts`).
   *
   * Why offers end: one seat may have only one offer standing with another
   * (`bargainSeatError`), so an offer that a player never answers would stop
   * that seat from offering anything else for the rest of the game. An offer
   * that ends unanswered counts as a refusal (the default in `docs/flags.md`,
   * "Foreign courts and Caravans: the user's comments on the second pass").
   */
  offerTurns: number;
  /**
   * Authority a **puppet** is spared against what a kept conquest costs
   * (`meters.authority.capturedCity`).
   *
   * A relief rather than a price of its own, so that the ladder of returns
   * stays one ladder: a designer who makes conquest dearer makes puppetry
   * dearer in the same breath, and the *difference* between the two — which is
   * the whole of the decision a captor is being offered — stays exactly this
   * number. Floored at nothing where the two meet, like every other authority
   * reading.
   */
  puppetAuthorityRelief: number;
  /**
   * What a puppet's citizens ask for, as a percentage of what the same citizens
   * would ask for in an annexed town.
   *
   * A share rather than a second demand curve, for `puppetAuthorityRelief`'s
   * reason: the curve is `meters.happiness`' and a puppet simply pays less of
   * it. It reaches the meter as a **gain line** ("Uruk · puppet") rather than
   * as a quieter cost line, because hard rule 5 says a player who is charged
   * less is entitled to see the discount.
   */
  puppetHappinessPercent: number;
  /**
   * Unrest in a town taken by force (batch WC1, `docs/flags.md` (rrrrrr) part
   * 1). Every figure the rule is made of; the rule itself is
   * `src/sim/unrest.ts`.
   */
  unrest: UnrestRules;
  /**
   * How many turns the game keeps a war loss (`Player.warLosses`). A loss on
   * turn `t` is kept on turns `t` to `t + lossWindowTurns − 1`. After that the
   * broom deletes it (`pruneWarLosses`, `src/sim/warLosses.ts`).
   *
   * War weariness read this window until the user removed it (2026-11-23,
   * `docs/flags.md`, "Eight simpler rules"). The list stays because the bots
   * read their recent fighting from it (`warOutlook`, `src/ai/bot.ts`).
   */
  lossWindowTurns: number;
}

/**
 * The numbers of unrest: how long a taken town stays in unrest, how often an
 * unguarded town raises a rebel, and which yields it stops.
 *
 * Pacification works like a production basket: it fills by one each turn, and
 * unrest ends when it reaches `turns`. The rate is a labelled list
 * (`explainPacification`): the one line for the turn, and a line for each card
 * that speeds it up.
 */
interface UnrestRules {
  /**
   * How many turns a town taken by force stays in unrest. The same for every
   * town, whatever its size, and nothing but a card shortens it (the user's
   * ruling of 2026-11-23, `docs/flags.md`).
   */
  turns: number;
  /**
   * An unguarded town in unrest raises a rebel on every turn whose count of
   * unguarded turns is a multiple of this. Zero or less raises none. It is 0
   * since 2026-11-23: a rebel rose after three unguarded turns, and no town
   * stays in unrest that long now. The code stays so the figure can bring
   * rebels back.
   */
  rebelEveryTurns: number;
  /**
   * The yields a town in unrest makes none of. Read by the unrest gate, the last
   * step of a town's yields (`explainUnrestGate`, `docs/yields.md` step 13).
   * Every other yield is untouched.
   */
  halts: CityYieldKey[];
}

/**
 * The wild: how often camps appear, where they may stand, what comes out of
 * them, and what clearing one is worth (design ledger, Entry XX).
 *
 * Every number the barbarian system is made of. The *algebra* is
 * `src/sim/barbarians.ts`; the per-unit half of it is `data/units.json` as it is
 * for every other army, because the wild fields the same roster everybody else
 * does — it simply does not have to pay for it.
 *
 * Camps and their bands arrive on **cadences** (`campEveryTurns`,
 * `unitEveryTurns`) with hard caps beside them, so a run of bad luck cannot
 * bury an empire and a run of good luck cannot make the wild a decoration. The
 * system rolls three dice, all on `state.rng`: *which* legal tile a camp lands
 * on, how many units the new camp starts with (`campStartUnitsMin` to
 * `campStartUnitsMax`), and whether a camp trains a unit at its muster
 * (`musterChancePercent`, since 2026-11-22).
 */
interface BarbarianRules {
  /** First turn a camp may appear at all. The opening is meant to be quiet. */
  firstCampTurn: number;
  /**
   * A camp-founding sweep runs every this many turns, from `firstCampTurn`.
   *
   * **The faucet is the pair, not this number** (2026-08-28). What a designer is
   * actually setting is `campsPerSpawn / campEveryTurns` camps per turn, and
   * these two integers are how that fraction is written down — which is why the
   * ruling that asked for "half again as many camps" moved *both*: one every two
   * turns is 0.5, and three every four turns is 0.75. Reaching for the cadence
   * alone cannot express it, because ⌈2 × ⅔⌉ is still 2.
   *
   * Three since 2026-11-22. The user, on learning that three camps appeared
   * every two turns: "oh i didn't realize camp sapwns were so quick", then
   * "let's make it every 3 turns". So the faucet is three camps every three
   * turns, one camp a turn, with `campsPerSpawn` unchanged.
   */
  campEveryTurns: number;
  /**
   * How many camps one sweep may found.
   *
   * The numerator of the faucet above. `foundCamps` rebuilds its candidate list
   * between camps within one sweep, so a sweep that founds several still obeys
   * `minCampDistanceApart` — raising this scatters camps, it does not stack them.
   */
  campsPerSpawn: number;
  /**
   * Hard ceiling on live camps, however long the game runs.
   *
   * The other half of "how much wild is there", and it moves *with* the faucet:
   * a ceiling left where it was turns a faster faucet into nothing but reaching
   * the same board sooner. The board is self-limiting under it either way —
   * `canFoundCampAt` refuses ground anybody can see or owns, so a well-patrolled
   * world never reaches this number.
   */
  maxCamps: number;
  /** How far a new camp must stand from every city, anyone's. */
  minCampDistanceFromCity: number;
  /**
   * How far a new camp must stand from every start position.
   *
   * Distinct from the city rule and not redundant with it: a player who has not
   * founded yet still owns the ground they opened on, and a camp planted on a
   * capital's doorstep before the settler stops walking is a coin flip rather
   * than a difficulty.
   */
  minCampDistanceFromStart: number;
  /** How far a new camp must stand from every camp already standing. */
  minCampDistanceApart: number;
  /**
   * The fewest units a new camp starts with (batch BR1). `foundCamps` raises
   * the band in the same sweep that places the camp, so a camp is never empty
   * when a player first finds it. The first unit stands on the camp and digs in.
   */
  campStartUnitsMin: number;
  /**
   * The most units a new camp starts with. The size is a roll on `state.rng`
   * between the two numbers, both included. When the two numbers are equal
   * there is nothing to roll, and the generator is not asked.
   */
  campStartUnitsMax: number;
  /**
   * A camp musters a unit every this many turns after it was founded.
   *
   * Five since 2026-09-05 (user, turn 92 of the first full playthrough: "once
   * you kill the barb standing on the camp, it respawns very quickly"). At
   * three, a guard cut down was back before the army that cut it down had
   * walked onto the camp, so a camp was a fight you had to win twice in one
   * breath. The camp-founding faucet (`campEveryTurns` / `campsPerSpawn`) is
   * untouched — it is the *refill* that was too quick, not the number of camps.
   */
  unitEveryTurns: number;
  /**
   * The chance, in percent, that a camp trains a unit at its muster (the
   * user's ruling of 2026-11-22: "spawn a new unit with 50% likelihood"). The
   * muster still comes round every `unitEveryTurns` turns. At 50 a camp gains
   * a unit about every ten turns instead of every five.
   *
   * `musterCamps` rolls one die on `state.rng` for each camp that would train
   * a unit, and none for a camp that is full or boxed in. At 100 or more the
   * camp always trains and no die is rolled, which is the rule as it was
   * before the ruling. At 0 or less a camp never trains, and no die is rolled.
   */
  musterChancePercent: number;
  /**
   * How many guards a camp keeps near it: the warden on the camp hex and the
   * guards beside it (batch BR1). `barbarianRoles` gives these jobs each turn.
   * Every other soldier of the wild is a raider. A camp that holds fewer guards
   * than this musters on its cadence. A camp that holds this many musters a
   * raider instead, while the world is under `raidersPerCamp`.
   */
  maxUnitsPerCamp: number;
  /**
   * The world limit on raiders: this many for each camp on the board, counted
   * over every soldier of the wild that is not a guard (thieves and escorts
   * count). While the world holds that many, a camp with all its guards does
   * not muster. Without a limit, a camp that cannot reach any town (on an
   * island, say) would add raiders for ever.
   */
  raidersPerCamp: number;
  /**
   * How far from its camp a soldier may be and still be one of its guards.
   * A guard never goes farther from its camp than this.
   */
  campUnitRadius: number;
  /**
   * How far from its camp a soldier of the wild goes to attack (the user's
   * ruling of 2026-11-22: "Lets give camps a maximum radius of 8 that it will
   * attack"). A raider or a thief chooses a town, an improvement or a unit
   * only if it stands within this many hexes of the raider's own camp, and it
   * walks only inside that circle. The guards' `campUnitRadius` and the
   * warden's camp hex lie inside it. See `campReach` (`barbarians.ts`) for how
   * a unit's camp is found, and for a unit that has no camp.
   */
  campAttackRadius: number;
  /**
   * How far a barbarian unit looks for something to attack on its way. A
   * raider with nothing inside this reach marches on the nearest town of a
   * real player instead, if that town stands within `campAttackRadius` of its
   * camp.
   */
  aggressionRadius: number;
  /**
   * How far a raider will look for an **unguarded civilian to steal**.
   *
   * Its own number rather than a share of `aggressionRadius`, and deliberately
   * the shorter of the two: a band goes out of its way for a worker it can
   * nearly touch, not across a province. Raise it above `aggressionRadius` and
   * the wild becomes a kidnapping engine that walks past armies; drop it to 0
   * and thieving is switched off entirely, leaving v1's raiding behind.
   */
  theftRadius: number;
  /**
   * How far from its cargo a raider still counts as that cargo's escort.
   *
   * One hex looser than the station it actually keeps (adjacent, or the cargo's
   * own hex), because a worker walks two hexes a turn and a guard that fell a
   * step behind must not be *reassigned* — the role is derived fresh every turn
   * from where everybody is standing (see `barbarianRoles`), so the leash is the
   * only thing keeping an escort escorting.
   */
  escortRadius: number;
  /**
   * How far from its camp a guard with nothing to attack patrols (never past
   * `campUnitRadius`). A raider with nothing to attack inside its camp's reach
   * (`campAttackRadius`) drifts this far from its camp.
   */
  wanderRadius: number;
  /** How far from a horses tile a camp counts as horse country. */
  horsesRadius: number;
  /**
   * First turn horse country musters horsemen rather than footmen.
   *
   * The turn gate **is** the horseman's tier check, deliberately: the wild does
   * not research Husbandry, so a date on the calendar stands in for it. Without
   * it a camp beside a herd would be fielding cavalry against warriors on turn
   * ten, which is not difficulty, it is a coin flip about where a camp landed.
   */
  horsemanFromTurn: number;
  /**
   * Flat combat strength every *real* empire adds when it fights the wild,
   * attacking or defending.
   *
   * Flat rather than a percentage because the damage curve is exponential in the
   * *difference* of two strengths (see `combat.ts`): a flat +2 is worth the same
   * multiplier against a warrior as against a longswordsman, which is exactly the
   * property "barbarians are a nuisance, not a scaling threat" wants.
   */
  combatBonus: number;
  /** Gold the clearing empire's treasury gains for taking a camp. */
  campClearGold: number;
  /** Food the clearing empire's nearest owned city banks for taking a camp. */
  campClearFood: number;
  /**
   * How far, in hexes, a cleared camp may be from the town that claims its
   * ground under the `campClaimsGround` rule (The Barbarian Frontier). A camp
   * further from every town of the clearing empire claims nothing.
   */
  frontierClaimTownRange: number;
}

/**
 * What one point of each yield is worth when a citizen picks a tile to work.
 * One weight for each of the six yields that a hex can pay. Every figure is a
 * whole number, so a tile's score is a whole number and two hexes compare the
 * same way on every machine.
 */
export interface CitizenWeights {
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
  faith: number;
}

/**
 * The default citizen sheet, one row for each yield and one entry in each row
 * for each age (index `age − 1`). A shorter row uses its last entry for the
 * later ages. `citizenWeightsAt` (`cities.ts`) reads one age out of it.
 */
export type CitizenWeightsByAge = Record<keyof CitizenWeights, number[]>;

/**
 * What a town's people are being placed *for* — the player's own instruction,
 * and the vocabulary the halted lean speaks too (`citizenLean`, `cities.ts`).
 *
 * `'default'` is the absence of an instruction rather than a fourth sheet: the
 * town is placed by `citizenWeights`, the default sheet at its owner's age, and
 * `City.focus` is simply not written. The other three name a sheet in
 * `citizenFocusWeights` below.
 */
export type CitizenFocus = 'default' | 'food' | 'production' | 'gold';

/** The three focuses that name a sheet. `'default'` names none — see `CitizenFocus`. */
export type CitizenLean = Exclude<CitizenFocus, 'default'>;

/** Every focus a player may ask for, in the order the control offers them. */
export const CITIZEN_FOCUSES: readonly CitizenFocus[] = [
  'default',
  'food',
  'production',
  'gold',
];

/** True for the four words a `setCitizenFocus` command may carry. */
export function isCitizenFocus(value: unknown): value is CitizenFocus {
  return typeof value === 'string' && (CITIZEN_FOCUSES as readonly string[]).includes(value);
}

/**
 * The tile-purchase price: the ring's base times the buyer's age, counted from
 * 1 (the user's ruling of 2026-11-23, `docs/flags.md`, "Eight simpler rules":
 * "30 gold, 60 in the outer ring, multiplied by age").
 *
 * The world's progress, the rounding and the surcharge for each hex bought
 * before were removed by the same ruling. Rule 5 still holds: the price is
 * shown as its lines (`explainTilePurchase` in `cities.ts`), the ring's base
 * and what the age adds, and then any card or building discount.
 */
interface TilePurchaseRules {
  /**
   * Base price by ring, indexed by hex distance from the city centre; anything
   * beyond the last entry pays the last entry. Ring 0 is the centre, which is
   * never for sale, so its entry never gets read — it is in the table to keep
   * the index and the ring the same number.
   */
  ringBase: number[];
}

/**
 * A fraction written as two integers, so a comparison against it is **exact**.
 *
 * `0.3334` and `1/3` are two different numbers and a share cap written in
 * floating point is a cap that lets a ninth specialist into a size-27 city on
 * one machine and not on another. Every reading multiplies out instead —
 * `den × (n + 1) <= num × population` — which is integer arithmetic end to end
 * and is what keeps hard rule 2 true of a rule expressed as a proportion.
 */
interface Fraction {
  num: number;
  den: number;
}

/**
 * Guilds: how a town's own renown turns citizens into specialists (ledger Entry
 * XLVIII).
 *
 * The shape is the design read straight off the page. Each city banks an inflow
 * every turn — what its **buildings** earn in renown for the four specialist
 * families, plus a trickle back from the specialists it already has, plus a
 * weight on its sheer size — into `City.guildBasket`. When the bar covers the
 * threshold, one citizen leaves the fields.
 *
 * The three terms of the inflow are three different statements and that is why
 * they are three numbers rather than one curve:
 *
 *   · **renown** is the engine and the *gate* — a city with no renown building
 *     in any specialist family never forms a guild, whatever the other two
 *     terms say. A trade needs a building to name it;
 *   · **`trickle`** is the loop: a guild is a place apprentices are trained, so
 *     it accelerates the next one. It only ever accelerates — see the gate;
 *   · **`popWeight`** is the crowd (the user's amendment, 2026-08-29). A big
 *     town has more people than good hexes, which is the problem this whole
 *     system exists to answer, so size itself hurries the trades along.
 *
 * The threshold is the **growth curve's own three terms** — `base + linear × n +
 * n ^ exponent` over the specialists a town already holds, 60 · 67 · 75 · 84 ·
 * 93 — and it is that shape on the user's ruling of 2026-08-29 rather than by
 * coincidence: a player who has learnt one escalating basket in this game has
 * learnt all of them, and a guild is a growth curve wearing a different hat. See
 * `guildThreshold` (`specialists.ts`), which mirrors `growthThreshold` term for
 * term.
 *
 * **The cap is what sets the late count, and the base is what sets the first
 * turn.** Two earlier tunings tried to do both with the threshold and could not:
 * a curve steep enough to stop a tall capital going entirely specialist was a
 * curve an ordinary town never climbed at all. Splitting the job is what fixed
 * it — a quarter share pins a size-22 capital at five guilds, a size-12 town at
 * three and a village of six at one, whatever the curve does, and the base is
 * then free to be a *pace* rather than a brake.
 */
interface GuildRules {
  /** What the *first* specialist in a city costs the bar. Sets the first turn. */
  base: number;
  /** The linear term, per specialist already held. `growthLinear`'s twin. */
  linear: number;
  /** The superlinear term's exponent. `growthExponent`'s twin, and equal to it. */
  exponent: number;
  /** Renown a standing specialist puts back into the bar every turn. */
  trickle: number;
  /** Bar filled per point of population every turn, whatever the town holds. */
  popWeight: number;
  /**
   * Bar filled per **idle** citizen every turn — a citizen the town has no hex
   * left to seat (the user's backstop, 2026-08-29).
   *
   * Twenty times `popWeight`, and deliberately so: an idle citizen is the exact
   * problem this whole system exists to answer, standing in the open with
   * nothing to do, and a town in that state should not have to wait out an
   * ordinary curve. See `guildIdleLine` for the other half of the backstop — an
   * idle citizen also converts *past* the share cap, because the cap is about
   * pulling people off the land and an idle citizen is not on any.
   */
  idleWeight: number;
  /**
   * The most of a town's people who may be specialists, as an exact fraction.
   *
   * A **gate on conversion only**: a city that shrinks under its own cap keeps
   * every specialist it has. Nothing in this game dismisses a citizen on the
   * player's behalf, and a famine that turned three guildsmen back into farmers
   * would be the growth system quietly reaching into a system it does not own.
   *
   * At a quarter this is the number that answers "how many guilds does a big
   * city end up with": five in a capital of 22, three in a town of 12, one in a
   * village of six.
   */
  maxShare: Fraction;
  /** What one specialist of each family pays its city every turn. */
  pays: Record<SpecialistFamily, ResourceYieldBag>;
  /** Renown a standing specialist pays **its own family's** feed every turn. */
  renownPerSpecialist: number;
}

/**
 * The levy's two limits (batch L, `levies.ts`). What a levy buys comes from the
 * cards; these say when a town may levy at all.
 */
interface LevyRules {
  /**
   * Turns a town waits between levies. All levies in a town share it, and a
   * card may shorten it for one use (`CardLevyEffect.everyAtWar`).
   */
  everyTurns: number;
  /** The fewest citizens a town must have to give one up. */
  minPopulation: number;
}

interface CityRules {
  /** How far from its centre a city may assign citizens, in hexes. */
  workRadius: number;
  /** A city can use the coast it owns within this distance. */
  coastalReach: number;
  /** How far from its centre a city's borders may ever reach, in hexes. */
  claimRadius: number;
  /**
   * Minimum hex distance between two city centres, anyone's — so the ground
   * *within* `minCitySpacing − 1` hexes of an existing city is refused to a
   * settler (see `foundingErrorAt`).
   *
   * At 4 that exclusion is exactly `workRadius`: no town may be planted inside
   * the ring another town already works, which is the rule this game states in
   * the one sentence a player can hold — "not within three hexes of a city".
   * The two numbers are still independent knobs; they merely agree today.
   */
  minCitySpacing: number;
  /** Food one population point eats every turn. */
  foodPerCitizen: number;
  /**
   * Growth curve. The food a city of population `n` must bank to reach `n + 1`
   * is `growthBase + growthLinear · (n − 1) + (n − 1) ^ growthExponent`,
   * floored — linear early, superlinear later, so a size-2 city grows in a
   * handful of turns and a size-12 one takes an age.
   *
   * **The first citizens cost a third less since 2026-08-28** (user, playtest:
   * "the first few population feel a bit slow considering how fast other things
   * seem to ramp up"), which is 10 · 6 · 1.65 rather than 15 · 8 · 1.65. Both
   * *height* terms come down and the exponent is untouched, for the border
   * curve's reason inverted: the discount is meant to be felt at the bottom and
   * to fade on its own, and the superlinear term is what makes it fade. The
   * schedule is now 10 · 17 · 25 · 34 · 43 · 54 · 65 (was 15 · 24 · 34 · 45 ·
   * 56 · 69 · 82) — a third off the second citizen and a fifth off the eighth.
   */
  growthBase: number;
  growthLinear: number;
  growthExponent: number;
  /**
   * What a town **that cannot drink** banks of its food surplus, as a signed
   * percentage, until an aqueduct is raised in it (user ruling, 2026-09-03:
   * "off-fresh settles grow at −30% speed until an aqueduct is built").
   *
   * A rule of the game and therefore a number here rather than a card: every
   * empire lives under it from turn one, and there is no row to hang it on. It
   * is one more line of `explainGrowthPercent` (`cities.ts`) and folds with the
   * meters' stifle and the Hanging Gardens exactly as they fold with each other
   * — summed once, multiplied once (Entry XIV.D.4's channel).
   *
   * "Cannot drink" is `cityHasFreshwater` and nothing else, so a card that
   * declares the fact lifts the penalty for the same reason a river does; and
   * the aqueduct lifts it off the building's own marker (`BuildingDef.waters`),
   * which is a *town's* water and deliberately not the ground's — an aqueduct
   * feeds people, not fields, so it never satisfies the freshwater predicate a
   * cistern or a `freshwater`-scoped card asks.
   *
   * Signed like `growthStifle`'s rows, so the fold adds it and the panel prints
   * it without anybody negating a number first.
   */
  drySettlePercent: number;
  /**
   * Food basket at or below which the city loses a population point. At −1 that
   * is "any deficit at all starves somebody", which is the Civ V feel; the
   * basket is emptied either way and population never falls below 1.
   */
  starvationShrinksAt: number;
  /**
   * What a city centre is worth before the ground under it is consulted. The
   * centre is worked for free and is never a citizen slot, and a city on a snow
   * tile still feeds itself, so it pays the *larger* of this and the tile's own
   * yield **per voice** — a town on a 3🌾/2🪙 seam keeps the food and the gold
   * and takes the production from here (`explainCentreYield`, `cities.ts`).
   *
   * 2🌾/2⚙ is the ratified opening (user decision, 2026-08-25): the old floor of
   * 3🌾 fed a capital a point of food no ground had earned, which made every
   * flat start the same start and hid the difference between planting on grass
   * and planting on a river. Two is the citizen's own upkeep
   * (`foodPerCitizen`), so a size-1 town on bare ground now feeds itself and
   * grows on what it *works* rather than on a subsidy. The pacing that follows
   * is measured, not assumed — see the opening and age-close tests in
   * `test/sim/tech.test.ts`.
   */
  baseCityYields: TileYieldSpec;
  /** Science each population point produces, before buildings. */
  sciencePerPop: number;
  /** Culture every city produces just by existing, before buildings. */
  baseCulturePerCity: number;
  /**
   * Gold the **palace** pays, in the capital and nowhere else (the user's
   * ruling, 2026-08-28).
   *
   * The palace is not a building — there is no row for it and nothing is ever
   * built — so this joins the other two things it supplies, `meters.palace`
   * (happiness) and `meters.palaceCapacity` (authority), rather than
   * `data/buildings.json`. It is paid as one labelled "Palace" line in the
   * capital's yields (`explainPalaceYield` in `cities.ts`), which is what keeps
   * it inside Entry XVII's staging: a seat of government is a fact about a town
   * and its coin is multiplied like a market's.
   *
   * It follows the capital rather than the city, which `capitalCityOf` already
   * settles: a capital lost and won back does not resume the palace.
   */
  palaceGold: number;
  /**
   * Beakers and song the palace pays beside its coin (the user, 2026-09-08:
   * "lets have the starting palace supply 1 science and 1 culture"). Two more
   * voices on the same one "Palace" line, for `palaceGold`'s reasons exactly:
   * a fact about the seat of government, staged like a library's, following
   * the capital. Every town already makes `baseCulturePerCity` on its own; this
   * is what the *capital* makes on top for being the capital.
   */
  palaceScience: number;
  palaceCulture: number;
  /**
   * Border cost curve. The `t`-th tile a city claims beyond its initial ring
   * costs `borderCostBase + borderCostLinear · (t − 1) ^ borderCostExponent`
   * culture, floored. The initial claim at founding is free and is not counted.
   *
   * Civ 6's own numbers (10 · 6 · 1.3) rather than invented ones, because they
   * are the numbers a decade of play has already sanded down and because the
   * pacing they give here is the pacing the design asked for: a capital with a
   * monument takes its third tile around turn 20 and its fourth around turn 32
   * (`test/cities.test.ts`, "a monument buys three or four tiles by the early
   * game"). Only the *pacing* is Civ 6's; which tile is taken is still this
   * game's best-yield chooser.
   *
   * **Cheap early and steeper after, since 2026-08-28** (user, playtest: "make
   * early tiles easier to get with culture, we can ramp more over time"), which
   * is 6 · 4 · 1.45. The previous pass took a flat tenth off the two height
   * terms and kept the shape; this one deliberately does *not* keep the shape.
   * The height comes down again **and** the exponent goes up, so the discount is
   * spent entirely on the opening tiles and has paid itself back by the eighth:
   * the schedule is 6 · 10 · 16 · 25 · 35 · 47 · 59 · 73 against the old 9 · 14
   * · 22 · 31 · 41 · 52 · 64 · 76. A third off the first tile, a quarter off the
   * second, and level by the last — which is the ramp the note asked for, rather
   * than a discount that grows with the empires already expanding fastest.
   *
   * **A fifth off the height, 2026-09-05** (user, turn 92 of the first full
   * playthrough: "boost border growth by around 25%"): 5 · 3.2 · 1.45. The
   * shape stays — the exponent is the 2026-08-28 ramp — and both height terms
   * scale by 0.8 together, so every rung costs four fifths and the same culture
   * buys a quarter more ground at every point of the game rather than only at
   * the opening. The schedule is 5 · 8 · 13 · 20 · 28 · 37 · 48 · 58.
   */
  borderCostBase: number;
  borderCostLinear: number;
  borderCostExponent: number;
  /** What gold asks for a tile culture has not reached yet. */
  tilePurchase: TilePurchaseRules;
  /** When a town may spend a citizen on a levy. See `LevyRules`. */
  levy: LevyRules;
  /** How a town's people leave the fields for the trades. See `GuildRules`. */
  guilds: GuildRules;
  /**
   * The default sheet: what a town with no focus places its citizens by. It
   * weighs all six yields, and its weights change with the owner's age.
   *
   * The figures are the bots' value of one point of each yield
   * (`weights` in `data/ai.json`) as it stood on 2026-11-22, multiplied by
   * five so that every weight is a whole number. The user's ruling of that
   * day: *"Let's have it use the bot's curve so that food is important early
   * and less important late."* Food is worth the most in the first age and
   * falls each age until it is level with production in the last. Science,
   * culture and faith have a real weight in every age.
   *
   * It is a copy, not a reference to the bots' table. The bots' weights are
   * tuned often, and a rule of the game must not move each time a bot knob
   * does. The border chooser has its own sheet (`expansion.yieldWeights`).
   */
  citizenWeights: CitizenWeightsByAge;
  /**
   * One sheet per **focus** — what a town's citizens are placed by when they are
   * placed for something in particular rather than for the balance.
   *
   * Sheets rather than a modifier, because the edit a designer wants to make here
   * is "what does a town care about while it is chasing hammers", and that is a
   * set of weights, not a multiplier on one of them. There is exactly one table:
   * the settler lean (a town whose growth is halted, `growthIsHalted`) reads the
   * `production` row of it rather than carrying a sheet of its own, so a designer
   * retuning "chasing hammers" retunes it once and both readings move together.
   *
   * The shipped three are one rule read three ways: **the focused yield takes the
   * top weight and the other two keep `citizenWeights`' own order beneath it**
   * (food, then production, then gold). Nothing is ever zeroed, and that is
   * deliberate — the citizens still eat, and a sheet that ignored food would be a
   * sheet that starves a town to finish a settler faster. See `assignCitizens`,
   * which refuses a focused sheet outright when it would put the town into
   * deficit.
   *
   * Science, culture and faith take the smallest weight in each focus sheet
   * (since 2026-11-22). The focused yield still leads, and a hex that pays
   * faith still beats a hex that pays nothing. The focus sheets do not change
   * with the age: they are what the player asked for.
   */
  citizenFocusWeights: Record<CitizenLean, CitizenWeights>;
  /**
   * How a city's borders pick their next tile (`expansionScore`, `cities.ts`).
   *
   * Split from `citizenWeights` deliberately — Ruling 2 (user, 2026-08-29:
   * "coastal cities expanding to useless coastal tiles with no resources")
   * wanted the *border chooser* retuned without moving what a citizen sits on,
   * and a shared sheet could not do both. `yieldWeights` was the same 3/2/1 as
   * the old `citizenWeights`, and it is its own table so the two can diverge
   * without one edit silently touching the other. Since 2026-11-22 they do:
   * the citizens' sheet weighs six yields by age, and this one still weighs
   * food, production and gold only (science, culture and faith at nought).
   */
  expansion: ExpansionRules;
  /**
   * City names, handed out in order per player. A player who founds more cities
   * than there are names falls back to `"<player name> <n>"`.
   */
  cityNames: string[];
}

/**
 * The border chooser's scoring terms, each a labelled addend so
 * `expansionScore` reads as the sum a designer would draw on paper: what the
 * ground yields, plus a resource this empire can actually see, minus a bare
 * stretch of water, minus a penalty for reaching further out.
 */
interface ExpansionRules {
  /** Weights `yieldScore` folds a candidate tile's yield with. */
  yieldWeights: CitizenWeights;
  /**
   * Added when the tile carries a resource this empire's technologies reveal
   * (`resourceIsVisibleTo`) — never an unrevealed one, which would leak the
   * map through the AI's own expansion choices.
   */
  resourceBonus: number;
  /**
   * Subtracted from a water tile that carries no *visible* resource — the
   * "useless coastal tile" the ruling names. A revealed fish or whale still
   * earns `resourceBonus` on top of its yield and is never penalised.
   */
  bareWaterPenalty: number;
  /**
   * Subtracted by ring (hex distance from the city centre), index matching
   * `ringOf`'s reading — the same table shape as `tilePurchase.ringBase`.
   * Anything beyond the last entry pays the last entry. Ring 3 alone carries a
   * penalty today ("slightly more unfavoured"), rings 0–2 untouched.
   */
  ringPenalty: number[];
}

/**
 * The two empire meters (design ledger, Entries I and XIV). Every number the
 * happiness/authority system is made of; the algebra is `src/sim/meters.ts`.
 *
 * Supply and demand are split into their own sub-blocks rather than being one
 * flat list, because a designer retunes one side of a meter at a time: "the
 * palace is too generous" and "cities are too cheap" are different edits.
 */
interface HappinessRules {
  /** Happiness the capital supplies just by being the capital. */
  palace: number;
  /**
   * Happiness each *unique* improved luxury the empire has access to supplies.
   * Unique, so two improved silk seams are one silk (design ledger XIV.D.3).
   */
  perUniqueLuxury: number;
  /**
   * Demand each population point makes, and **the whole of what a town asks
   * for** (the user, 2026-09-09, `docs/flags.md` item (kkk): "lets remove
   * crowding unhappiness altogether"). A city of population `n` demands
   * `demandPerPop · n`, linear and nothing else.
   *
   * The superlinear term this rule used to lead — a surcharge on the citizens
   * above a threshold, Entry I's second commitment and the game's vertical
   * limiter — is **gone, mechanism and all**, rather than turned down to
   * nothing: a curve nobody can see is a curve somebody turns back on, which is
   * exactly what happened to it twice. What limits a tall town now is what the
   * player can see limiting it — the citizens themselves, and the happiness the
   * empire has to feed them with.
   */
  demandPerPop: number;
}

interface AuthorityRules {
  /**
   * Capacity the capital supplies. **Six** since 2026-09-08 (the user: "have
   * the palace give +6 starting authority. That way the player can settle 3
   * coastal or 2 regular cities without needing monuments"). That sum was made
   * when a coastal town cost less. Since batch TT1 every founded town costs
   * `foundedCity`, so the palace covers two founded towns.
   */
  palaceCapacity: number;
  /** Capacity each age *advance* supplies. See `agesAdvanced` in `meters.ts`. */
  perAge: number;
  /** What the capital costs. Free in v1, and a number so it can stop being. */
  capital: number;
  /**
   * What a city the player founded costs, on the coast or inland. A coastal
   * town cost less until batch TT1 (`docs/flags.md` (iiiiiii)). The user said
   * the discount was confusing and the player could not see it.
   */
  foundedCity: number;
  /** What a city taken by force costs. Dearer than a founded one (Entry XIV.D.2). */
  capturedCity: number;
}

/**
 * One rung of a percentage ladder, and the comparison that admits it.
 *
 * Three optional comparators rather than one, because the ladders this game
 * has do not agree on their boundaries: the bonus tiers are inclusive (`≥ +5`)
 * while the growth stifle's first rung is "any deficit at all",
 * which is `< 0` and is *not* `≤ 0` — a happiness of exactly zero is a balanced
 * empire, not a starving one. A rung applies when any comparator it declares is
 * satisfied; `stepPercent` takes the deepest rung that applies.
 */
export interface MeterStep {
  whenAtOrAbove?: number;
  whenAtOrBelow?: number;
  whenBelow?: number;
  /** Signed whole percent this rung is worth. */
  percent: number;
}

/**
 * One meter's deficit slope (the user's ruling of 2026-11-25, `docs/flags.md`,
 * "Deficits of happiness and authority: one slope each").
 */
export interface MeterDeficitRule {
  /** The percent of the lowered yields that each point below zero takes. */
  percentPerPoint: number;
  /** The most the deficit can take, in percent, however deep the meter goes. */
  limitPercent: number;
}

interface MeterRules {
  happiness: HappinessRules;
  authority: AuthorityRules;
  /**
   * The bonus ladder both meters read: `≥ +5 → +10%`, `≥ +10 → +20%`. A
   * deficit has no rung here since the ruling of 2026-11-25; it is `deficit`.
   * *Which* yields each meter moves is a design rule and lives in `meters.ts`;
   * this is only how far.
   */
  tiers: MeterStep[];
  /** Magnitude cap on a bonus tier, however far the table grows. */
  tierClamp: number;
  /**
   * What each point below zero costs, for each meter: happiness 2% of gold,
   * science, culture and faith, authority 4% of production, science and
   * culture, and each loss stops at 75%. Read by `deficitPercent`
   * (`meters.ts`), which also says which yields each meter lowers.
   */
  deficit: Record<'happiness' | 'authority', MeterDeficitRule>;
  /**
   * The growth stifle's own, steeper ladder (design ledger XIV.D.4, user
   * 2026-08-23: "actually impactful"). It deliberately does not share `tiers` —
   * a happiness deficit is meant to stop a wide empire growing rather than to
   * shave a percent off it. Multiplies food *surplus* only, never base food, so
   * the worst rung stalls growth and still cannot starve a citizen.
   */
  growthStifle: MeterStep[];
  /**
   * The border freeze: what authority does to a city's border-culture accrual
   * when the writ is in deficit (design ledger XIV, playable.md item 2 — "borders
   * FREEZE at negative authority").
   *
   * A ladder of its own for `growthStifle`'s reason, and with `growthStifle`'s
   * boundary: `< 0`, so an empire in exact balance still claims ground. One rung
   * today, at −100%, because a freeze is not a slowdown — an empire that has
   * over-reached stops taking land at all, and buying it is barred with it
   * (`bordersFrozen`). It is a table rather than a constant so that a softer
   * first rung ("−50% below zero, frozen below −5") is a data edit.
   */
  borderFreeze: MeterStep[];
}

interface ResearchRules {
  /**
   * Technologies every player begins the game already holding.
   *
   * The opening kit: without it a new city could build nothing at all, because
   * every unit and building in `data/techs.json` is gated by some node. Kept
   * here rather than as a flag in the tree so that "what you start with" is one
   * short list a designer can read, and so that a scenario can hand out a
   * different one without editing the tree.
   */
  startingTechs: TechId[];
  /**
   * Gold one unit pays, once, when it auto-upgrades (Entry V's "retooling"
   * lever). At 0 upgrading is free, which is the v0 setting: the decision is
   * meant to live in army composition and tech timing, not in an upkeep bill.
   * A unit whose owner cannot afford it simply does not upgrade this turn.
   */
  retoolCost: number;
  /** Charter research uses this percentage of the ordinary column price. */
  charterCostPercent: number;
}

/**
 * **The whole of what a thing costs to build** (batch P1, 2026-09-07 — the
 * user: *"we need to scale them back … buildings should be sized small, medium,
 * large, wonder, and we should use one set of scaling notation across the board.
 * Costs should scale this base production cost by column number in the tech
 * tree."* The reference is `docs/production-costs.md`).
 *
 * One base per size, one curve by column, and nothing else:
 *
 *     price = sizeHammers[size] × columnRate ^ (column − 1)
 *
 * floored once, with the once-per-empire line after it. The content tables
 * carry a **size** and never a figure, so the two questions a price used to
 * answer at once are now asked one at a time: what kind of thing is this (the
 * row), and how late in the tree does it stand (the column, off the technology
 * that unlocks it).
 *
 * It replaced two ladders that multiplied each other — a hand-authored base on
 * every row and a four-entry age band over the top of it (`costAgeBand`,
 * retired here). That pairing is why the Cathedral cost what a late wonder cost,
 * why a charter's building was priced as Æra I whatever pool opened it, and why
 * a retune of either ladder moved the other's meaning.
 *
 * A project is deliberately outside all of it (`queueItemCost`, `cities.ts`): a
 * project's cost is the size of one conversion, not the price of a thing.
 */
interface ProductionRules {
  /**
   * **What a building of each size is worth at the first column**, in hammers.
   * The user's own four, ruled 2026-09-07:
   *
   * | small | medium | large | wonder |
   * |---|---|---|---|
   * | 30 | 40 | 60 | 130 |
   *
   * a shrine, a monument, a granary at **small**; a library, a market, a temple
   * at **medium**; a university, a bank, a cathedral — and every once-per-empire
   * row — at **large**; every wonder and the Magnum Opus at **wonder**. The
   * table above is pinned against `data/rules.json` by a sync test, and the
   * row-by-row assignment is `docs/production-costs.md`'s, sync-tested the same
   * way.
   *
   * `free` is 0 and is not a size in the design sense: it prices the rows that
   * are never built and never bought with hammers, and it is a table entry
   * rather than a special case in code for the reason every other number in this
   * file is one.
   *
   * Read in one place — `explainBuildingCost` (`cities.ts`) — as the first line
   * of the fold.
   */
  sizeHammers: Record<BuildingSize, number>;
  /**
   * **What a piece of each size is worth at the first column**, in hammers —
   * `sizeHammers` one table over, for the roster:
   *
   * | light | line | heavy | engine | settler |
   * |---|---|---|---|---|
   * | 10 | 14 | 20 | 23 | 36 |
   *
   * The roster rides the buildings' own curve at the buildings' own rate, ruled
   * 2026-09-07 ("this is ok, lets playtest first, because things felt way too
   * cheap during my playtest") over the alternative of a gentler rate for units:
   * a late army costs what a late building costs. `docs/production-costs.md`
   * keeps the reading that would be retuned if the playtest asks for one.
   *
   * The settler's ladder (`UnitDef.escalation`) climbs on top of the figure this
   * table and the column produce, as its own line of the fold.
   */
  unitSizeHammers: Record<UnitSize, number>;
  /**
   * The surcharge applies to a combat unit's column-adjusted hammer price.
   * Both the Compendium and city purchases use the same roster price.
   */
  militaryPercent: number;
  /**
   * **What one column of the tech tree does to a price** — the whole of the
   * curve, ruled **1.31** on 2026-09-07 ("lets make it 1.31. I'll let you know
   * if we need to tweak it").
   *
   * A price is `base × columnRate ^ (column − 1)`, so the first column is the
   * base itself and the twelfth is nineteen and a half times it. It is the
   * late-game dial: it barely moves the early columns (a Market is 89 at 1.31
   * against 72 at 1.22) and it sets where the last column lands (a column-12
   * wonder 2534 against 1160).
   *
   * The **column** is `techColumn` of the technology that unlocks the row, never
   * a figure on the row — except for a row the tree does not name, which carries
   * its own `column` (`BuildingDef.column`, `UnitDef.column`). The root's column
   * is nominal and never paid, so a row the root unlocks is priced at column one
   * along with everything else the opening kit contains.
   *
   * Applied as its own labelled line inside the cost fold — "Column 8 ×6.62" —
   * and never at the point of sale, so a purchase converts the *folded* price
   * and the build list, the star chart and the Compendium all print the figure
   * the basket is charged.
   */
  columnRate: number;
  /**
   * The empire size a **once-per-empire** building is priced at, in cities. A
   * unique's hammers are multiplied by `√(cities ÷ uniqueCostBreakeven)` after
   * the column's line, so at 4 an empire of one city pays half, three cities
   * 0.87, four the sized figure, nine one and a half, sixteen double.
   *
   * The ruling (2026-09-07, `docs/flags.md` item dd): the capstones pay the
   * whole realm from one set of stones, so a wide empire was buying far more
   * with the same hammers than a tall one. The scaling is on the **cost** and
   * not on the effect — the effect-side table was withdrawn in the same breath,
   * because a building that pays differently in every empire is a building
   * nobody can read off its own card.
   *
   * Read in one place, `explainBuildingCost` (`cities.ts`), as its own labelled
   * line; every surface that prints a price folds that list, so a purchase, a
   * build list and a star chart all quote the same figure. A caller with no
   * empire in hand — the Compendium — is priced at this figure exactly, which
   * is what makes it the breakeven rather than a floor.
   */
  uniqueCostBreakeven: number;
  /**
   * Gold one hammer of an item's **full** production cost costs to buy outright
   * (M9's purchases, ledger Entry XXIX). The whole of the conversion, in one
   * number, applied as its own labelled line by `explainPurchaseCost`
   * (`purchase.ts`) — so the settler ladder and the age band flow into a price
   * tag because they are already lines of the cost being converted.
   *
   * It reads off the **full** cost and never the remainder: a city half way to a
   * settler pays the same coin as one that has banked nothing, and the hammers
   * it had banked are still in the basket afterwards. Charging the remainder
   * would make the best moment to buy anything "one turn before it finishes",
   * which is the moment buying is worth least.
   */
  goldPerHammer: number;
  /**
   * Faith one hammer of a **contribution** costs (design ledger Entry LV).
   *
   * `goldPerHammer`'s sibling one bank over, read by the one function that
   * prices a contribution (`explainContribution`, `purchase.ts`) and by nothing
   * else. There is no faith *purchase* rate — the roster's own bank sells the
   * augur and the prophet at their own prices — so this number does exactly one
   * job: it says what a candle is worth against a coin when a congregation is
   * hurrying its cathedral.
   *
   * **2 against gold's 4** (the user's ruling, `docs/flags.md` item (qqqqqq)
   * 3, 2026-10-12; it was 1). Faith still buys a hammer at half gold's price,
   * because faith is the scarcer bank and a rate equal to gold's would make the
   * faith button the one nobody presses. The earlier 1 against 4 made faith
   * the cheapest way to buy production by a wide margin, which the deck review
   * found too strong once several cards let faith buy buildings. The faith
   * price of a draft reroll is not tied to this number and did not change.
   */
  faithPerHammer: number;
  /**
   * Culture one hammer costs when culture buys a world wonder (Magisterial
   * batch MG11, Magnificence; the triage's reading 36).
   *
   * Read by `hammerRate` (`purchase.ts`), and so by the culture price in
   * `explainPurchaseCost`. Unlike gold and faith, culture pays only for the
   * hammers the wonder still needs, not its full cost: the card's words are
   * "one culture for each hammer it still needs". So this number is 1, and
   * the card's text and its describer words say "one". If it changes, they
   * must change with it (`magisterialMagnificence.test.ts` pins it).
   */
  culturePerHammer: number;
  /**
   * Gold each hammer banked toward a wonder is worth when somebody else
   * finishes it first (the wonders framework, 2026-08-27).
   *
   * **1, and the 1 is the penalty.** `goldPerHammer` above is 2 — what a hammer
   * costs to buy outright — so a lost wonder hands back exactly *half* of what
   * the work would have cost in coin, and losing a race is a real loss rather
   * than a lossless detour through the treasury. A rate of 2 would make queuing
   * a wonder you expect to lose a way of laundering hammers into gold at par;
   * 0 would make it a trap nobody races twice.
   *
   * It is a rate here rather than a constant in code for the reason every other
   * number in this file is: it is a tuning decision about how sharply the game
   * punishes second place, and a designer should be able to try 1.5 without
   * opening TypeScript. Applied in one place — `refundBeatenWonders`
   * (`cities.ts`) — and floored there, because a treasury is whole numbers.
   */
  wonderRefundGoldPerHammer: number;
  /** The numbers every city project shares. See `ProjectRules`. */
  projects: ProjectRules;
}

/**
 * The numbers the five city projects share (the user's rulings of 2026-12-20,
 * `docs/plans/city-projects-2026-12-20.md`). What each project pays is on its
 * own row in `data/buildings.json`; these are the parts that are the same for
 * all of them.
 *
 * The Great Work project is not priced or paid by any of this. It keeps its
 * own row and its own rules (`greatWork.ts`).
 */
interface ProjectRules {
  /**
   * What a project costs, by the owner's research age (`highestAge`): the
   * first entry is age 1. An age past the end of the list pays the last
   * entry. No card or building changes this cost in the first build.
   * Named apart from the rite price (`rite.costByAge`): the guard in
   * `doctrinePriceLines.test.ts` keeps every screen and bot off that name.
   */
  hammersByAge: number[];
  /** Renown a completion pays, as a share of the cost paid. Floored once. */
  renownShare: number;
  /** How many turns a project's effect runs in its town. */
  effectTurns: number;
}

/**
 * Maintenance, and what happens to an empire that cannot pay it (the user's
 * ruling, 2026-08-28). The algebra is `src/sim/upkeep.ts`.
 *
 * Four numbers and they are four different decisions: what an army costs, what
 * an institution costs, how badly a bankrupt empire thinks, and how deep the
 * hole has to be before the creditors take a piece.
 */
interface UpkeepRules {
  /**
   * Gold per turn a combat unit costs, **per age of the technology that unlocks
   * it** — so a warrior is 1, a swordsman 2, a knight 3. A rate rather than a
   * table, because "an old unit is cheap to keep" is the rule and the ages are
   * already written down in `data/techs.json`.
   */
  goldPerUnitAge: number;
  /**
   * The same, for a building that carries `renown` — a barracks 1, a market 2,
   * a university 3. Wonders are exempt (see `buildingUpkeep`), which is a
   * design decision and not a consequence of this number.
   */
  goldPerBuildingAge: number;
  /**
   * What being in debt does to science and culture, in whole percent, as an
   * **empire-stage** line in `cityYieldPercents` (Entry XVII) — so it sums with
   * the meter tiers before one multiplication rather than compounding after
   * them.
   *
   * Signed, and negative: it is written as the percentage it *is* rather than
   * as a magnitude to be subtracted somewhere, which is the same shape every
   * other percentage in this game carries. Gold and food and hammers are
   * deliberately untouched — an empire in arrears must still be able to dig
   * itself out, and taxing the treasury of a negative treasury is a spiral with
   * no floor.
   */
  debtPercent: number;
  /**
   * The treasury below which the creditors take a unit — **one per turn**, the
   * dearest first (`disbandCandidate`).
   *
   * Strictly below, and negative: a treasury may go under water and stay there,
   * which is the whole of the ruling; what it may not do is go under water
   * *arbitrarily far*. One piece per turn rather than "as many as it takes",
   * because disbanding banks no gold — it only lowers next turn's bill — so a
   * loop that ran until the treasury recovered would run until the army was
   * gone.
   */
  disbandBelow: number;
}

/**
 * The renown ladder — the fifth Entry XVIII bucket (`docs/great-people.md`).
 *
 * **The draft ladder's arithmetic, one currency over** (the user, 2026-09-09:
 * "the first great person at 75 renown, and have the costs scale in line with
 * how our culture costs are scaled"): `base + linear·n + n^exponent`, floored,
 * with `n` the number already recruited — `draftCost`'s shape and
 * `faithRungCost`'s, so a player who has learnt how one pool escalates has learnt
 * all three. Escalating by *recruits* rather than by turns is what keeps a wide
 * empire's faster trickle from becoming a faster *rate* of great people: it buys
 * the same names sooner and then pays more for each.
 *
 * **The linear term sets the rate.** The renown an empire banks to reach its
 * Nth person is a sum of prices, so it grows with the square of N, and the
 * linear term sets how fast. It was 225 after batch B4 (`docs/flags.md` item
 * (hhh)), 180 after the user's cut of 2026-09-15, and is 58 since batch GP1
 * (item (mmmmmmm)): the user asked for seven great people at about 2,000 renown
 * in all, where 180 bought four. The prices and the old measurement are in
 * `docs/great-people.md`.
 */
interface RenownRules {
  /** What the first great person costs — the ladder's floor. */
  base: number;
  /** What each one already recruited adds, straight. */
  linear: number;
  /** The power the recruit count is raised to and added on top. */
  exponent: number;
}

/**
 * What a great person's **act** pays, per family.
 *
 * Every figure is an Entry XVIII.5 printed number: it is paid through the seam
 * its bucket already has (`settle…Windfall`), unmodified by city percentages,
 * meter tiers or Entry XVII staging. Two of them are quoted in the money of the
 * era they are paid in (`highestAge`), which is `windfallRider.perAge`'s rule
 * applied to a payout with no card behind it — a hurry that was worth a granary
 * in Æra I should still be worth something in Æra III.
 */
interface GreatPeopleRules {
  /** The engineer's production also grows with research. */
  actPerTech: number;
  /** Multiply the engineer's base production by the empire's age. */
  engineerHammers: number;
  /**
   * **The city project each family's act holds** (section 6 of
   * `docs/plans/city-projects-2026-12-20.md`, the user's ruling of
   * 2026-12-20). The scholar's, artist's and merchant's acts hold theirs in
   * every town the owner holds; the engineer's holds its own in the one town
   * it works in, beside its production. A held project pays its burst and its
   * ten-turn effect, at the owner's current cost by age, and no renown
   * (`holdProject`). The general's act holds nothing. Four flat fields rather
   * than one table, so the doc's figures table prints each one
   * (`greatPeopleDocSync.test.ts`). Read through `actProjectOf`.
   */
  scholarProject: ProjectId;
  artistProject: ProjectId;
  merchantProject: ProjectId;
  engineerProject: ProjectId;
  /** How far a general's act reaches, in hexes. */
  generalRadius: number;
  /** Strength a general's act hangs on every piece in reach. */
  generalCombat: number;
  /** How many turns that strength lasts. */
  generalTurns: number;
  /**
   * How far a great general's **standing aura** reaches, in hexes (user,
   * 2026-08-28).
   *
   * Its own pair of numbers rather than `generalRadius`/`generalCombat` reused,
   * because the act and the aura are two different offers a player weighs
   * against each other: the act is a burst that heals a column and expires, the
   * aura is what the piece is worth for as long as it is left standing. A
   * designer sharpening one must be able to leave the other alone.
   */
  generalAuraRange: number;
  /** Strength every friendly soldier in that reach fights with. */
  generalAuraStrength: number;
  /** How far a citadel claims ground around itself, in hexes. */
  citadelClaimRadius: number;
  /** Gold charged per point of the next recruitment threshold. */
  offerGoldPerRenown: number;
  /** Sacred Patronage charges faith against the same renown threshold. */
  offerFaithPerRenown: number;
  /**
   * What a **draft of great scholars** costs in faith — The Academy's, and the
   * user's ruling of 2026-09-03.
   *
   * Far dearer than either price above, and it buys something else: those two
   * cover the *ladder's* threshold, so the pool is spent and the next
   * recruitment is dearer, while this one deals a narrowed hand and leaves the
   * ladder exactly where it stood. A realm that can raise this much faith is
   * buying its scholars beside its ordinary recruitments rather than instead of
   * them, which is what the figure is priced against.
   */
  scholarDraftFaith: number;
}

/**
 * How many cards each kind of offer deals, before any card widens it.
 *
 * **One block for four drafts**, and it is here rather than three cards deep in
 * `data/statecraft.json`, `data/religion.json` and `data/discoveries.json`
 * because "how big is an offer" turned out to be one question the moment
 * anything could answer it differently — a wonder that adds a card to every
 * Statecraft draft and a great person who adds one to *every* draft are the same
 * sentence about all four. The evaluator that folds those riders in is
 * `explainOfferSize` (`statecraft.ts`); these are the **base** lines it starts
 * from, and nothing else reads them.
 *
 * The keys are `OfferKind`'s members (`statecraft.ts`) so the evaluator can
 * index this by the kind it was asked about rather than switch over four names.
 * A fifth kind — the great people this block was widened for — is a key here and
 * a member there, and no third place.
 */
interface OfferRules {
  /** A Statecraft draft's **new** cards. The upgrade face is one, always. */
  order: number;
  /** The Doctrine triple dealt on adoption. */
  doctrine: number;
  /** The gods a Consecrate deals. */
  belief: number;
  /** The boons a claimed ruin or village deals. */
  discovery: number;
  /**
   * The names a filled renown bucket deals (`docs/great-people.md`).
   *
   * The fifth kind, and the one this block was widened for: it is a key here, a
   * member of `OfferKind` (`statecraft.ts`) and a member of `OfferRiderScope`
   * (`statecraftData.ts`), and there is no third place — every rider that says
   * `'all'` widened it the day it existed without anybody revisiting a card.
   */
  greatPerson: number;
  /**
   * The most cards any one offer may hold, however many riders are live.
   *
   * A cap rather than a balance decision left to the card table: five tarot
   * cards is what the spread lays out at 1280×720 without scrolling
   * (`offerSpread` in `src/ui/offerCard.ts`), and an offer nobody can see all of
   * is a decision made by whichever card happened to be on screen. It is a line
   * of the fold like any other, so a capped offer *says* it was capped.
   */
  max: number;
}

/**
 * Every number the **tide of belief** is made of (`docs/religion-v2.md`).
 *
 * The pressure sources are quoted in *faith a turn*, and one convert costs
 * `pressurePerConvert` of it. So a holy site pressing 6 turns a size-4 town
 * inside five turns at 10 a convert. The user's ruling of 2026-08-27 was "make
 * religion spread more aggressive than in Civ".
 *
 * The sources are the holy site, each city that follows, each following city
 * joined by road, each trade route, and each mission. The ruling of 2026-11-23
 * (`docs/flags.md` "Eight simpler rules") removed the roads and the capital's
 * own pressure. The ruling of 2026-11-27 (`docs/flags.md`, "Playtest notes and
 * rulings of 2026-11-27", part A) restored the roads, made a following capital
 * press at twice a town's strength, and added the apostle's mission.
 *
 * Most of these may be shifted by an enhancer belief through one shape
 * (`pressureRule`) read in one place (`explainPressure`).
 */
interface ReligionRules {
  /** Faith banked in one town that buys one citizen's conversion. */
  pressurePerConvert: number;
  /** How far a holy site reaches, in hexes, and what it presses. */
  siteRange: number;
  siteStrength: number;
  /** How far a following city reaches, and what it presses. */
  cityRange: number;
  cityStrength: number;
  /**
   * What a **capital** that follows a religion presses, as a whole percentage
   * of `cityStrength` after the cards have shifted it. 200 is twice a town's
   * strength (the ruling of 2026-11-27). The capital uses a town's reach
   * (`cityRange`), and its line is labelled "Capital" in place of "Nearby
   * city". Every empire's capital counts, whoever founded the religion.
   */
  capitalStrengthPercent: number;
  /**
   * What a following city **joined to this town by road** presses, at any
   * distance, as a whole percentage of `cityStrength` after the cards have
   * shifted it. 25 is a quarter of a town's strength (the user's ruling of
   * 2026-11-27: "roads press at 1/4th the strength of cities"), so 0.5 at
   * today's `cityStrength` of 2. The belief The Long Road adds 75, so a road
   * presses at a town's full strength. See `roadJoinedCities` (`religion.ts`)
   * for what "joined by road" means.
   *
   * The figure is kept in quarters of a point (`quarterShareOf`, `religion.ts`),
   * not floored to a whole point, so one road still presses something.
   */
  roadStrengthPercent: number;
  /** What a caravan from a following city presses on its destination. */
  routeStrength: number;
  /**
   * An apostle's **mission** (the ruling of 2026-11-27): how far it presses
   * its religion, in hexes, and what it presses as a whole percentage of
   * `cityStrength` after the cards have shifted it. 50 is half a town's
   * strength, which is exactly 1 at today's `cityStrength` of 2. Each
   * mission's figure is floored once, so an odd `cityStrength` would lose the
   * half; a test pins that today's figures divide exactly.
   */
  missionRange: number;
  missionStrengthPercent: number;
  /**
   * What raising a mission costs an apostle, in charges. Read in one place,
   * `chargeCostOf` (`religion.ts`), like the prophet's prices below.
   */
  missionCharges: number;
  /**
   * What a Temple does to the pressure of the faith its town already follows,
   * in whole percent: 200 doubles it. Other religions press a town with a
   * Temple at full strength. The rival half of the rule (`templeForeignPercent`,
   * 75) was removed by the user's ruling of 2026-11-23: "lets remove the
   * temples' 75% to rival strength."
   */
  templeOwnPercent: number;
  /**
   * A prophet's proclamation: how far it reaches, and what it presses **once**.
   *
   * The bomb is a *lump*, not a source (user, 2026-08-28): the whole figure is
   * banked into every town in range at the moment the prophet speaks, the
   * temple's own resistance applied, and the phase's converter is run on the
   * spot. So it is quoted in the same currency as `pressurePerConvert` rather
   * than in faith-a-turn like every source above it — 60 against 10 a convert is
   * six citizens, which is a majority in a town of eleven and half of one in a
   * town of twelve. A temple does not weaken it, but a temple doubles a bomb
   * of the faith its town already follows (`templeOwnPercent`).
   */
  bombRange: number;
  bombLump: number;
  /**
   * An inquisitor's Purge: how far it reaches, and what it strips **once**
   * (design ledger Entry LVIII, The Holy Office).
   *
   * The proclamation's two numbers read backwards, and deliberately quoted in
   * the same currency: a bomb banks `bombLump` *for* one faith on every town in
   * range, a purge takes `purgeLump` *away from* every other faith on every town
   * in range. Same bank (`City.pressureBank`), same convert price
   * (`pressurePerConvert`), opposite sign — which is what lets the two share one
   * converter (`purgePressure` beside `bankPressure`) rather than growing a
   * second theory of what banked faith is worth.
   *
   * The reach is shorter than the bomb's. A proclamation acts on a region from
   * outside it. A purge acts on your own realm, and an inquisitor that reached
   * far from the capital would never have to march. The purge was set at half
   * the bomb's reach; the ruling of 2026-11-26 raised the bomb's reach and left
   * this one unchanged.
   */
  purgeRange: number;
  purgeLump: number;
  /**
   * What a standing inquisitor is worth to a friendly soldier beside it, and how
   * far "beside" reaches.
   *
   * `greatPeople.generalAuraStrength`'s twin one agent over, and two numbers for
   * that pair's reason: the aura and the act are the two halves of the decision a
   * player makes about the piece, and a designer sharpening one must be able to
   * leave the other alone. Radius one, so it is a bodyguard rather than a
   * general.
   */
  inquisitorAuraStrength: number;
  inquisitorAuraRange: number;
  /**
   * The most religions this world will hold, as a **share of the real seats**,
   * rounded up — two integers rather than a fraction so the ceiling is exact
   * arithmetic on whole numbers. Two thirds (user, 2026-08-27).
   */
  maxReligions: { numerator: number; denominator: number };
  /**
   * **What each of a prophet's acts costs it, in charges** (the user, 2026-09-10,
   * `docs/flags.md` (bbbb): *"Proclamations and empire-wide rites each take 1
   * charge. Founding a religion creates a holy site and consumes two charges.
   * Drawing a new belief costs two charges."*).
   *
   * The whole of the prophet's price ladder, and the reason it is five numbers
   * rather than a marker on the verb: the two acts that settle what a faith *is*
   * — founding it on stones, drawing it another belief — take the piece whole,
   * and the two that merely spend its voice take half of it, so a prophet either
   * does one lasting thing or speaks twice. Which is which is a **figure a
   * designer may move**, not a shape the code knows: raise `proclaim` to two and
   * the piece is one act again, with no line of simulation touched.
   *
   * Read in exactly one place (`chargeCostOf`, `religion.ts`), so the reducer's
   * refusal, the sheet's price and the bots' plan are all quoting the same table.
   * The small preachers are absent on purpose — an apostle's and an inquisitor's
   * acts are one charge each by construction, and a table row for each would be
   * a knob nobody may turn without the piece's own charge count moving with it.
   */
  prophetCosts: ProphetChargeCosts;
}

/**
 * The four acts a prophet's charges buy, each with its price. A fifth, the rite
 * said over the realm, left the prophet on 2026-11-26 (the great rite needs no
 * prophet).
 *
 * `foundReligion` and `plantHolySite` are two keys for what is today one verb
 * (planting *is* founding since Entry LVIII) because they are two questions:
 * what a first faith costs, and what a second set of stones would. The act
 * chooses its key by what it is about to do (`plantingCost`), so both rows are
 * live figures rather than one figure and one aspiration.
 */
interface ProphetChargeCosts {
  foundReligion: number;
  plantHolySite: number;
  gainBelief: number;
  proclaim: number;
}

/**
 * **The Wager's calendar** (`docs/wager.md`, "Rules"; batch G1, and the faster
 * turn-over rule of 2026-11-18).
 *
 * The world keeps one age for every empire (`worldClock.ts`). The numbers here
 * are all that clock needs:
 *
 *   - `leadAges` and `shareOfSeats` say when the countdown that closes an age
 *     starts;
 *   - `countdown` and `lastAgeTurns` are lengths. A close is stamped as an
 *     absolute turn when it is decided, and nothing counts down (the
 *     `TimedEffect` rule in `state.ts`).
 */
interface WagerRules {
  /**
   * How many turns an age is given to close once its countdown starts. Ten,
   * the user's own figure (`docs/wager.md` §1).
   *
   * With the two thresholds below it sets the pace: the countdown is what a
   * player is shown on the age card, what a wager's bar is judged at the end
   * of, and what the Horde (§9) will be announced by. A shorter one makes the
   * crossing a surprise; a longer one makes the age that has already ended
   * outstay it.
   */
  countdown: number;
  /**
   * How long the **last** age runs before it closes on its own.
   *
   * The last age has nothing above it for the world to move into, so it cannot
   * be closed by the clock the way every other age is (`docs/wager.md` §1: "the
   * last age closes only by the Opus"). Forty turns after it opened is the
   * backstop, so an age whose Opus nobody ever raises still has an end, and its
   * wager still has a turn to be judged on.
   */
  lastAgeTurns: number;
  /**
   * The first of the two ways the countdown that closes an age starts: one
   * living seat has reached an age this many ages past the age that is
   * closing. Two, from the user's rule of 2026-11-18 ("once any player has
   * reached age 3 ... it should trigger the countdown"). It is never less than
   * one; one would be the old rule, where the first seat moved the world.
   */
  leadAges: number;
  /**
   * The second way: at least this share of the living seats has reached the
   * next age. A fraction of two whole numbers, so the test is
   * `seats × denominator ≥ numerator × living` and no float is compared.
   * One half, from the same rule ("or if half the players have reached age
   * 2"). Half of an odd count rounds up.
   */
  shareOfSeats: { numerator: number; denominator: number };
}

/**
 * **The census's calendar and its purse** (`docs/wager.md` §10/§11, batch C1).
 *
 * Every so often the world is measured on one figure and every seat is ranked
 * on it. The two turn numbers here are the whole of "every so often": the exact
 * gap is drawn uniformly from `state.rng` at each census, so a seed **is** a
 * calendar and no empire can count the turns to the next one.
 *
 * Both are read as *lengths*, never as countdowns — the drawn gap is added to
 * the turn the census was taken on and stamped as one absolute
 * `GameState.census.nextTurn`, and nothing anywhere decrements anything. The
 * `TimedEffect` discipline, three systems over.
 */
interface CensusRules {
  /** The shortest gap between two censuses, in turns. Thirteen (the user, §11). */
  min: number;
  /** The longest gap, in turns. Seventeen (the user, §11). Inclusive. */
  max: number;
  /**
   * What leading the world's ranking is worth, in renown — the census's own
   * statement of a figure that is actually **banked off the Triumph row**
   * (`data/triumphs.json`'s `censusLeader`, whose `pays` is what
   * `settleRenownWindfall` moves).
   *
   * Two places for one number, on purpose and held together by a validator
   * rather than by discipline: a Triumph's pay lives on the Triumph table
   * because that is where every other Triumph's pay lives, and the census's own
   * rules block is where a balance pass looks for what a census is worth.
   * `censusProblems` (`census.ts`) fails the build the day the two disagree.
   *
   * It is the figure for each age of the world (the user's ruling of
   * 2026-11-27: "5 renown * world age"). The row's `perWorldAge` marker does
   * the multiplication, so five in age I and twenty-five in age V.
   */
  renown: number;
  /**
   * The first world age each kind of census may be drawn in, keyed by the
   * kind's id (`CensusStat`). A kind that is not named here may be drawn from
   * the first age. The user's ruling of 2026-11-27: "followers should only
   * arrive in age 3", because nobody has a religion to count before then.
   * `censusProblems` fails the build on a key that is not a kind, or an age
   * the tree does not have.
   */
  fromAge: Record<string, number>;
}

/**
 * **What a hex is worth as a place to put a town** — the one table, read by the
 * settler's marker and by the bot alike (`src/sim/sites.ts`).
 *
 * `ringRadius` and `yieldWeights` lived in `data/ai.json` until the reading was
 * shared, and moving them here is the whole point of the move: a second weight
 * table beside this one is the fault the settle audit named, and two of them
 * would put the marker on one hex and the settler on another.
 */
interface SiteRules {
  /**
   * How far a *young* town's appraisal reaches, in hexes.
   *
   * Deliberately less than `cities.workRadius`: a town works out to three
   * eventually, but not on the turn it is founded and not for a long while
   * after — its borders have to grow there and a citizen has to be born to
   * stand on it. Two is what the bot's settle table already used.
   */
  ringRadius: number;
  /**
   * How many of the ring's hexes the appraisal counts — the centre it works for
   * nothing, plus the hands a young town can plausibly put on the ground.
   *
   * A ring of nineteen counted whole would rank a site by fields its first ten
   * citizens will never touch.
   */
  workedHexes: number;
  /** How far from a town or a settler of its own a seat looks for sites. */
  searchRadius: number;
  /** What each voice of a hex's yield is worth to a site. */
  yieldWeights: ResourceYieldBag;
  /** A river, a lake or an oasis. */
  freshWater: number;
  /** Each luxury the ring would reach, once per kind. */
  luxury: number;
  /** Each strategic seam, likewise. */
  strategic: number;
  /** A hex that could put a harbour on the sea. */
  coast: number;
  /** Each hill in the ring — the ground a town works for stone. */
  hills: number;
  /** Maximum number of hills that add a site bonus. Their normal yields still count. */
  hillBonusLimit: number;
  /** Steps at which a known barbarian camp starts to reduce a site score. */
  campRiskRadius: number;
  campRiskPerStep: number;
  /** Closer than this to a town of our own and the site is crowded. */
  comfortableSpacing: number;
  /** What each hex of that crowding costs the site. */
  crowding: number;
  /** The counted hexes' food at or above which the words say "strong food". */
  strongFood: number;
  /** Their production, likewise. */
  strongProduction: number;
  /**
   * Below this the site is not worth recommending at all. A marker on the least
   * bad hex of a bad continent is worse than no marker.
   */
  scoreFloor: number;
}

/**
 * **What a game is worth, line by line** — the weights `explainScore`
 * (`src/sim/score.ts`) multiplies its counts by, and the whole of the score's
 * judgement (`docs/flags.md` item (uuuuu)).
 *
 * They are here for the reason every tuned figure in this file is: a score is
 * balance, not algorithm, and a player who thinks towns are worth too much
 * should be able to argue with a row of JSON rather than with a function. The
 * leaf holds the *counting* — how many towns, how many citizens, what the deck
 * banked — and never a figure of its own.
 *
 * Two of them are not "per something" and say so in their names. `theOpus` is
 * the one line that is a **game**, not a quantity: it lands once, on the empire
 * that raised the Magnum Opus, and it is large enough that the winner is at the
 * head of the standings on the sheet that announces the win — a victory screen
 * whose table put the loser first would be a strange document. `perAge` is
 * multiplied by the era the empire has reached rather than by a count of
 * anything, so an empire deep in a late age is credited with having got there
 * even where its towns were taken off it.
 *
 * `perDeckYield` is the deck's half — what the statecraft class of the Ledger
 * has banked **over the whole game**, a weight a voice (`docs/flags.md`
 * (uuuuu): "each voice weighted"; (bbbbbb): the lifetime tally). Labour and the
 * two that compound — science and culture — are worth twice a loaf, which is
 * the same ordering `sites.yieldWeights` already uses one table over and for
 * the same reason: a voice that buys the future is worth more than a voice that
 * is spent the turn it arrives.
 *
 * **The unit is lifetime, and the figures are a fiftieth of V1's** (batch S2).
 * V1 read the deck's pay on the turn the score was asked, at one and two a
 * unit; S2 reads `PlayerStatecraft.yieldTallies`, the same slice added up since
 * each card first paid, and a sum over a hundred and sixty turns is a different
 * magnitude from one turn's. Measured on two four-seat standard games played
 * to turn 160 by the bots: the lifetime figure ran between twenty-six and
 * eighty-six times the closing turn's, median about fifty-five, and at V1's
 * weights the six statecraft lines would have been nine tenths of every score.
 * V1's own share was a fifth on average across the eight seats (0.09–0.33);
 * dividing V1's weights by fifty puts the lifetime lines at the same fifth
 * (0.14–0.28, mean 0.205), which is the ratio the sheet was tuned for. A line
 * is still `floor(count × weight)`, so a card's first fifty food is worth one
 * point and nothing rounds up.
 */
interface ScoreRules {
  /** Each town the empire holds when the score is asked. */
  perTown: number;
  /** Each citizen standing in those towns. */
  perCitizen: number;
  /** Each technology on the tree. */
  perTechnology: number;
  /** Each wonder whose stones the empire holds. */
  perWonder: number;
  /** Each great person ever recruited. */
  perGreatPerson: number;
  /** Each town taken from somebody else by force. */
  perTownTaken: number;
  /** Multiplied by the era reached, rather than by a count. */
  perAge: number;
  /** The Magnum Opus, once, to the empire that raised it. */
  theOpus: number;
  /** What one of each voice is worth where the deck is what paid it. */
  perDeckYield: Record<CityYieldKey, number>;
  /**
   * What the renown, happiness and authority that sources in play gave are
   * worth (the ruling of 2026-11-26, `docs/flags.md`, "The score"). Renown is
   * counted a point at a time, happiness and authority a point for each turn it
   * was held. The figures are the orchestrator's provisional ones (0.04, 0.2,
   * 0.2) and wait for a measurement in bot games
   * (`docs/plans/beta-checklist-2026-11-21.md`).
   */
  perInPlayMeter: Record<'renown' | 'happiness' | 'authority', number>;
}

/**
 * The handful of figures the **board** reads rather than the simulation.
 *
 * Kept small on purpose: a number that changes an outcome is a rule and belongs
 * in a block above. What lands here decides how much of an answer the player is
 * shown, never what the answer is.
 */
interface UiRules {
  /** How many recommended sites the settler lens marks at once. */
  recommendedSites: number;
  workerAdviceRadius: number;
  workerAdviceCount: number;
}

interface RulesConfig {
  game: GameRules;
  movement: MovementRules;
  explore: ExploreRules;
  stacking: StackingRules;
  visibility: VisibilityRules;
  healing: HealingRules;
  combat: CombatRules;
  naval: NavalRules;
  improvements: ImprovementRules;
  trade: TradeRules;
  war: WarRules;
  barbarians: BarbarianRules;
  cities: CityRules;
  meters: MeterRules;
  research: ResearchRules;
  religion: ReligionRules;
  offers: OfferRules;
  renown: RenownRules;
  greatPeople: GreatPeopleRules;
  production: ProductionRules;
  upkeep: UpkeepRules;
  wager: WagerRules;
  census: CensusRules;
  sites: SiteRules;
  score: ScoreRules;
  ui: UiRules;
  /** Unit types every player receives at their start position, in order. */
  startingUnits: UnitTypeId[];
}

export const RULES: RulesConfig = rulesJson as RulesConfig;

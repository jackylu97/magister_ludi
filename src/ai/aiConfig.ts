/**
 * Every tuned number the bot has, in one place, read off `data/ai.json`.
 *
 * The project's oldest rule (`CLAUDE.md`): code holds algorithms, data holds
 * constants. A settler cap, a search radius, a build order and — since tier 1 —
 * a whole **value vector** are all opinions about balance, and an opinion about
 * balance in a `const` is an opinion nobody can retune without a rebuild.
 *
 * It is a module of its own rather than the top of `bot.ts` for one reason:
 * `value.ts` (the appraisal) and `bot.ts` (the policy) both read it, and a
 * config that lived in either would make the other import a module it has no
 * business depending on. This file imports nothing but the JSON at runtime — the
 * one other import is a **type**, erased at build, so the module is still the
 * leaf both of them stand on, which is `roads.ts`' bargain one system over.
 *
 * `bot.ts` re-exports `AI`, so every existing reader keeps its import site.
 *
 * **Personas** (ruled 2026-09-03) sit at the bottom of the file: `data/ai.json`
 * carries a `personas` sheet of *sparse deep-overrides* of everything above, and
 * `aiConfigFor(persona)` merges one and memoises it. A seat names its persona in
 * the game's config (`PlayerSpec.persona`), every reader takes the merged view
 * through `ValueContext.ai` or `aiFor`, and nothing anywhere swaps a global —
 * two seats appraise in the same turn, and whichever asked last must not be able
 * to change what the other decided.
 *
 * **The tuning seam** (`setAiTuning` / `withAiTuning`, at the foot of the file) is
 * the one thing that may change what the *base* sheet says, and it exists for the
 * arena page (`arena.html`): a sheet of edited knobs, folded under every persona,
 * constant for a run and never written into a save. Untuned it is identity — see
 * its docblock for why that is not the swap the paragraph above forbids. Since
 * batch 7 a sheet may also name **one seat** (`{playerId}`), which is how the grid
 * search sits a candidate down opposite the default in one game; that is a table
 * keyed by seat rather than a variable that changes between two seats' readings,
 * so the promise above holds unchanged.
 */

import aiJson from '../../data/ai.json';

import type { CardFlagRuleId, MetaRuleId, TallyOccasion } from '../sim/statecraftData';

/**
 * The four trades a land soldier can be, for the **unit mix** (`military.mix`).
 *
 * The ruling's own four words — melee, ranged, mounted, siege — and they are a
 * bot's reading rather than a rule: the simulation's `UnitCategory` answers
 * *where a piece may stand and what it stacks with*, which is a different
 * question and deliberately a coarser one. The mapping from a roster row to one
 * of these lives in `bot.ts` (`mixRoleOf`), beside the appraisal that uses it.
 *
 * Declared here rather than there because this is the file the *numbers* live
 * in, and a `Record` keyed by a type nobody can see is a sheet nobody can check.
 */
export type MixRole = 'melee' | 'ranged' | 'mounted' | 'siege';

export interface TacticalRoleWeights {
  damage: number;
  loss: number;
  exposure: number;
  progress: number;
}

/** The rules `score.ruleShare` may name. */
export type RuleShareId = CardFlagRuleId | MetaRuleId;

export interface AiConfig {
  /** Friendships and alliances (`src/ai/pacts.ts`). A lean is `warLean`, from 0 to 1. */
  pacts: {
    /** The seat agrees to a pact while it leans less than this toward a war with the other. */
    friendLean: number;
    /** It gives notice at this lean. */
    noticeLean: number;
    /** It asks each other empire once in this many turns. */
    askEveryTurns: number;
    /** What a defence alliance is worth, in yield a turn. */
    defenceWorth: number;
    /** It has no friend who is this many stages ahead on the Great Work. */
    workLead: number;
  };
  /** What the independent towns are worth to a bot, and how it weighs a war on one. */
  independents: {
    /** What a town's bonus is worth to the seat that would become its patron. */
    patron: number;
    /** The town's own strength counts this many times beside its two units. */
    townStrength: number;
    /** How near a piece must stand for the war to be fought before the town makes peace. */
    townReach: number;
  };
  greatWork: {
    upkeepReserveTurns: number;
    /** The bot keeps research and science for beads while it holds fewer than this. Projection itself needs none. */
    beadsWanted: number;
    missingBeadsScienceCost: number;
    productionOpportunityCost: number;
    switchMargin: number;
    projectionPopulation: number;
    projectionFriendlyStrength: number;
    projectionEnemyStrength: number;
    projectionThreatRadius: number;
    defenceRadius: number;
    rivalProjectionPriority: number;
    boons: Record<'earth' | 'water' | 'air' | 'metal' | 'fire' | 'wood', number>;
    repeatedElementBonus: number;
  };
  tactics: {
    /** Zero keeps the control policy available for paired comparisons. */
    enabled: number;
    /** One uses per-unit scoring; zero keeps the group-search control. */
    perUnit: number;
    finalists: number;
    attacks: number;
    support: number;
    /** Future enemy attacks are possible, while immediate counters are certain. */
    threatConfidence: number;
    radius: number;
    /** Friendly movement search radius. Zero keeps the full reachable area. */
    moveRadius: number;
    /** Legal origins checked per enemy target. Zero uses the original search. */
    replyOrigins: number;
    units: number;
    enemies: number;
    choices: number;
    beam: number;
    depth: number;
    replies: number;
    projections: number;
    risk: number;
    healing: number;
    civilian: number;
    city: number;
    camp: number;
    progress: number;
    /**
     * The three readings of a soldier whose army is pushing on a town
     * (`TacticalOptions.siege`). Away from a siege none of them is read.
     *
     *   · `siegeWall`: what a hit point off that town's walls or its garrison is
     *     worth. One is the price anywhere else. A blow is a share of taking the
     *     town, and scored alone it never looks worth the damage it costs.
     *   · `siegeProgress`: what a hex nearer to that town is worth.
     *   · `siegeCaution`: the share of the damage expected before the next action
     *     that still counts. An army that charges it whole stops short of the walls.
     */
    siegeWall: number;
    siegeProgress: number;
    siegeCaution: number;
    roles: Record<MixRole, TacticalRoleWeights>;
  };
  driver: {
    /** Hard ceiling on commands one seat may emit in one turn. A guard, not a rule. */
    commandsPerSeat: number;
    /** How many times the driver re-runs the bot after a refused `endTurn`. */
    endTurnAttempts: number;
    /** How many `chooseGreatPerson` redraws the driver will ride out. */
    greatPersonRedraws: number;
    /**
     * How many times one seat will **re-aim its beeline** in one turn.
     *
     * `researchCommand` is idempotent by construction — it sends nothing when
     * the plan already is the goal's expansion — and that argument holds for one
     * goal at a time and not for two. `techGoalTable` defends the incumbent by
     * `priorities.switchMargin`, which *multiplies*: an incumbent whose chain
     * has turned negative is made worse by holding the plan and is displaced at
     * once (the table's own docblock says so). Two negative chains near enough
     * in worth therefore displace each other for ever, and the seat spends its
     * whole command budget swapping one plan for the other. Measured on the
     * standard board: three hundred and ninety-two `chooseResearch` commands in
     * a single turn, and seventy per cent of a hundred-turn game's thinking.
     *
     * The bound is a *turn's* worth of re-aiming, which is also the honest
     * reading of what a beeline is: a plan is a turn-scale decision, and a seat
     * that has already changed its mind once this turn has said what it wants.
     * The research **blocker** — a seat with no plan at all — is answered by the
     * same arm through a different door and is never capped, so a seat can
     * always end its turn. A bound on compute, which is the audit's one honest
     * kind of cap (`search.pathProbes`, `expansion.siteSearchRadius`).
     */
    reaimsPerTurn: number;
    /**
     * How many times **one piece already under orders** is asked again in one
     * turn — `reaimsPerTurn`'s sibling, one march over (batch X7).
     *
     * Since the standing-orders ruling (schema 98, `docs/flags.md` (bbb)) a
     * column marches at the *end* of a turn and opens its owner's next turn
     * standing where it stopped, holding a full allowance and still carrying
     * what is left of its route. The simulation offers exactly that piece for
     * fresh orders — `unitOfferedForOrders`, the **wide** predicate — and this
     * bot only ever heard the **narrow** one through `firstBlocker`, so a
     * settler or a spade on a six-hex walk was never asked a second question:
     * it walked to the end of a stale path while a rival founded on its site.
     *
     * The re-ask is not free — a settler's arm scores every legal hex in its
     * search radius, a spade's builds the whole improvement plan — so what is
     * bounded here is the **ask**, not the order that may come of it: a piece
     * asked once this turn is not asked again, whether the answer was a fresh
     * march or silence. That is what keeps the command count from growing with
     * the length of an empire's column, and it is the same honest kind of cap
     * as `search.pathProbes` — a bound on effort, never on what may be decided.
     *
     * **Nought shuts the arm**, which is what makes it an arena A/B rather than
     * a rule: a sheet with `reaskPerTurn: 0` plays exactly the bot that shipped
     * before this batch.
     */
    reaskPerTurn: number;
    /**
     * Whether the bot points its towns' citizens at all (bot batch BP10,
     * `focusRoll.ts`). A switch, as a number so the arena panel can show it.
     *
     *   - **1** (the default): the bot chooses a town's citizen focus when the
     *     town starts a build, and keeps it until that build is finished or
     *     leaves the head of the queue. The user, 2026-11-15: *"the bot should
     *     simply just complete what it's working on without swapping focus in
     *     cities"*.
     *   - **0**: the bot sends no focus order, and every town keeps the
     *     balanced ordering. The user's plainer reading, kept so the two can be
     *     measured side by side.
     *   - **2** (bot batch BP11): the bot may change a town's focus at any time,
     *     but only when the new focus beats the one the town has by more than
     *     `focusMargin`, and never on a tie. The user, 2026-11-15: *"maybe
     *     having the bots change focus isn't a bad thing?"*.
     *
     * It replaces BP9's `focusHoldTurns`, a hold of five turns after an order.
     */
    focusOrders: number;
    /**
     * **The margin a new focus must win by** under `focusOrders` 2 (bot batch
     * BP11), in the focus table's own unit: points a turn of the bot's value
     * scale, the score of "work the hammers" against the balanced ordering at
     * nought (`focusTable`, `bot.ts`).
     *
     * A town on the balanced ordering leans on the hammers when the lean scores
     * more than this; a town that leans goes back when the lean scores less
     * than minus this, or when one of the table's two gates refuses the lean
     * (nothing the empire raises waits on hammers, or the town would not feed
     * itself). BP9 found that the score moves from turn to turn with the price
     * of the gold and science the lean gives up, so the margin is set above
     * that movement (the plan file's section "BP11" has the measurement).
     */
    focusMargin: number;
  };
  search: {
    /**
     * How many ranked destinations a decision will pay for a route to before it
     * settles for standing still.
     *
     * A* over a full map is the most expensive question this bot asks, and the
     * shape that makes it expensive is *unreachable* ground: a high-scoring city
     * site across a strait is refused by the pathfinder only after a complete
     * search, and a bot that walked its whole candidate list would pay for one
     * of those per candidate, every turn, forever. Four is enough that the
     * ordinary case — the best site, and it is walkable — is never missed, and
     * bounded enough that a coastline cannot make a turn quadratic.
     *
     * It is a *cap on effort*, not a rule, which is why it lives here: raising
     * it makes the bot slower and very slightly better, and that is exactly the
     * kind of dial a data file is for.
     */
    pathProbes: number;
    /**
     * How many pairs of towns the trade reading will pay the route gate for
     * before it settles for the best it has found (batch 8).
     *
     * `pathProbes`' sibling and the same kind of number: `routeStartable` runs
     * A* between two towns, and an empire of six towns on a board of twelve has
     * sixty-six ordered pairs. What a route *pays* is cheap — two folds of
     * `routeYields.ts` and no path at all — so the sweep prices every pair and
     * asks the gate **in pay order**, richest first. The answer is therefore the
     * exact best legal pair whenever one of the richest few is legal, and this
     * is the bound on what "few" costs.
     */
    routeGateProbes: number;
  };
  /**
   * **The priority system's own dials** — the want book and the shadow prices
   * (`wants.ts`, `docs/bot-priorities.md`).
   *
   * This block replaces the four `spending` thresholds it was written over
   * (`goldSpendAbove`, `goldReserve`, `faithSpendAbove`, `faithReserve`) and the
   * two religious ones beside them. The audit's finding 2 was that those knobs
   * *were* the behaviour — "spend above 150" is a policy wearing a constant, and
   * nothing anywhere priced *is this purchase worth more than holding the coin*.
   * The book answers that question instead, and these four numbers are what it
   * is answered against.
   */
  priorities: {
    /**
     * **H** — how far ahead a plan is worth making. A chain that starts paying
     * in `delay` turns is worth `(H − delay)/H` of what it would be worth
     * paying today, so a want a whole horizon away is worth nothing and a want
     * in hand is worth all of itself.
     *
     * H is not a setting any more. It is the turns the game has left
     * (`score.gameTurns` less the turn now; `planTurns`, `prices.ts`), and this
     * setting is the least it can be, so a game that runs past the expected end
     * still plans a little way ahead.
     */
    horizonFloor: number;
    /** How many turns of each town's building a "build X faster" card is priced on (`buildPlan.ts`). */
    buildPlanTurns: number;
    /** The most of the unqueued hammers that plan gives to soldiers and settlers. */
    buildPlanUnitShare: number;
    /**
     * What a city project counts for in that plan's ranking, against a building. The
     * plan's quick price of a building leaves out what it adds to the rest of its
     * town. Set by comparing the plan with what bots then built.
     */
    buildPlanProjectShare: number;
    /**
     * **The switching margin** — how much better a challenger chain must be
     * than the incumbent before the empire changes its mind (1.1 = ten per
     * cent).
     *
     * Read by `techGoalTable` (batch 3): the goal the seat is already aiming at
     * — the last node of `researchPlan`, derived and never stored — carries a
     * printed `× switchMargin` term, so the ordinary argmax over the table keeps
     * the plan unless a challenger beats it by that much. It is what stops a
     * beeline changing its mind every turn on a board that moved a hair, and it
     * is the whole of "greedy with a margin" (principle 1 of the spec).
     */
    switchMargin: number;
    /**
     * The band a shadow price may move in, as multiples of what the weight
     * table says the voice is worth (`priceBandLow × prior` … `priceBandHigh ×
     * prior`).
     *
     * The band is the damping. A price computed straight off the book would
     * swing with whatever happened to be for sale this turn, and every arm in
     * the bot reads it; these two say *the designer's table is still the
     * anchor, and the board may argue with it by a factor of three*. See
     * `shadowPrices`.
     */
    priceBandLow: number;
    priceBandHigh: number;
    /**
     * **How many horizons out the bead race is still worth arguing about**
     * (batch 5 of `docs/bot-priorities.md`).
     *
     * The win condition is the one chain whose delay is routinely longer than a
     * plan: a rod twenty beads short, the road to the closing technology and a
     * twelve-hundred-hammer raising are not forty turns of work, and a chain the
     * horizon zeroed outright would never take the book over at all. So the race
     * is *live* — its candidates carry its share — while its whole delay is
     * inside this many horizons, and its worth is discounted by the ordinary
     * `(H − delay)/H` throughout, so being live is permission to argue rather
     * than a bonus.
     *
     * Once the great work is **open** this stops applying: the race then runs
     * against the nearest rival's clock instead, which is `beadChain`'s stated
     * reading of what an open race is.
     */
    raceLiveHorizons: number;
  };
  expansion: {
    /**
     * How far a settler looks for ground, **as a bound on compute**: the
     * expansion chain probes for the nearest legal site inside it, and the
     * settler's own march ranks every legal hex inside it. The audit's one
     * honest use for a cap.
     */
    siteSearchRadius: number;
    /**
     * **The honest tall lever, per age.** Each town already held multiplies what
     * the next one is worth: a settler is `weights.city × falloff^towns`, so a
     * wide empire at 1 never tires of expanding, a balanced one at 0.9 slows,
     * and a tall one at 0.6 stops wanting a fourth town long before the cap
     * would stop it. Before this the settler was a flat 88 for every empire on
     * every board, and "tall" could only be spelled as a cap — which is a
     * *feasibility* sentence, not a preference (see `buildCandidates`).
     *
     * **A row indexed by `TechAge`, since E1a** (`docs/plans/bot-evolution.md`
     * §2.2; the scalar `cityValueFalloff` it replaces was one figure for the
     * whole game). "When expansion stops and development starts" is a curve
     * over the game, and a tuner cannot learn a curve the sheet has no row for:
     * an Æra I empire that should still be planting and an Æra III one that
     * should be building were reading the same number. The band is read the way
     * every weight row is (`yieldWeight`'s idiom — a shorter row reuses its last
     * entry), and the file's four equal entries reproduce the scalar exactly.
     */
    cityValueFalloffByAge: number[];
    /**
     * The part of `weights.city` that a town's ground makes, on ordinary ground. A
     * town priced at a known hex swaps it for what that hex's ground would make
     * (`explainTownAt`, `chain.ts`). Set to the middle of the ground that bots
     * settled in 24 measured games. Half of all the legal sites near a seat make
     * less than about 80.
     */
    typicalGround: number;
    /** How many free sites a town compares, by route, before it raises a settler. */
    sitesPriced: number;
    /**
     * How many turns each turn of walking counts as while a seat has no town. At 3,
     * 48 measured capitals were founded on turn 1.7 on average, and at 1 on turn 2.9.
     */
    firstTownHaste: number;
    /**
     * How many of a town's frontier hexes are put to the purchase rule each
     * sitting — `siteSearchRadius`' sentence about compute, said about ground
     * already owned (batch X6).
     *
     * The arm quotes every frontier hex a citizen would move to or a seam sits
     * on, ranks them by **worth per coin** — the book's own ordering — and asks
     * `tilePurchaseError` about the best this many. The rule's writ clause reads
     * the empire's whole happiness (`meterEffects` → `controlledHoldings`), so
     * the count is a price in walks of the map per town per sitting, and the
     * hexes it drops are the ones the spend arm ranked last.
     *
     * Raise it and a town considers more of its own frontier at the cost of
     * those walks; drop it to one and a town asks about the single best bargain
     * on its border and nothing else.
     */
    hexOffersPriced: number;
    /**
     * **How long a settler waits in its town for a soldier to walk with it**
     * (bot batch BP11, `docs/flags.md` (ooooooo), the bullet "BP11"; the user:
     * *"the ai should try to escort its settler with military units"*).
     *
     * The wild takes a civilian that has no soldier on its own hex, so a
     * settler leaves its town with one when it can. A settler ready to leave
     * waits while a free soldier of the seat can reach a hex beside the town
     * within this many turns, then steps out onto that soldier's hex and the
     * two walk together. With no soldier that near, the settler leaves alone
     * when nothing hostile the seat can see stands near its road, and waits in
     * the town when something does. Nought means no settler waits for an
     * escort; it still walks with a soldier that already stands beside the
     * town. See `escortPlan` (`bot.ts`).
     */
    escortWaitTurns: number;
    /**
     * **How far off a soldier may be when a settler already asleep in its town
     * calls for one** (bot batch BP12), in turns of the soldier's walk to the
     * hex beside the town. A settler sleeps in its town when its own arm finds
     * no site it can take alone or no safe road, or while its escort is on the
     * way. Before BP12 it waited only for a soldier within `escortWaitTurns`,
     * and on BP12's trace settlers slept in their towns for a dozen turns on
     * average while their seat had soldiers to spare further off. A settler
     * just raised still waits only `escortWaitTurns`. Read as at least
     * `escortWaitTurns`. See `escortPlan` (`bot.ts`).
     */
    escortCallTurns: number;
    /**
     * **How near the next stretch of a settler's road a hostile piece must
     * stand to keep a settler with no escort from setting out** (bot batch
     * BP11). The stretch is the hexes it walks in its next turn, and only what
     * the seat can see counts (`roadAhead`, `bot.ts`). A raider moves two hexes
     * and strikes the hex beside it, so two is the reach of one turn; a raider
     * further off is read again as the settler walks, by the danger reading at
     * `war.escortRadius`. At four, the first runs kept settlers in their towns
     * and early expansion fell on two seeds of three.
     */
    roadDangerRadius: number;
  };
  /**
   * What a settler is looking for.
   *
   * **`ringRadius` and `yieldWeights` are gone from this sheet** and are
   * `rules.sites` now (`docs/flags.md` item (ttttt), 2026-09-15). The board
   * marks the sites it recommends to the *player*, and the marker and the
   * settler read one appraisal or the marker is a lie — so the ring walk and the
   * weighing of a hex moved down into `src/sim/sites.ts` with the two figures
   * they are made of. `ringFalloff` and `coastBonus` retired before them, and
   * the whole of what is left here is what the **bot** adds on top: what a kind
   * nobody holds is worth to *this* empire, and what water is worth beyond the
   * yields the ring already prints.
   */
  site: {
    /**
     * What a river or a lake beside the town square is worth beyond the yields
     * the ring already prints — the farms it waters and the thirst it answers,
     * neither of which a hex reading says.
     *
     * `coastBonus` stood beside it and is **retired** (batch X1e, 2026-09-09).
     * It was a flat prior for "a coast is probably useful later", and the site
     * now reads that later directly: every ring hex is priced at the best
     * improvement a technology inside the horizon would let a town lay on it, so
     * a coast is worth the fishing boats a town would actually put on it and a
     * coast with nothing in the water is worth the water. A guess and a reading
     * of the same thing would have been the coast counted twice.
     */
    freshWaterBonus: number;
    /**
     * A luxury **kind** this empire holds none of, standing in the site's rings.
     * Read off the resource row's `kind` and never off a name, and asked of the
     * kind rather than the tile: a second silk is worth what its yields are
     * worth, and the *first* silk is worth a happiness signature nothing else
     * on the board can pay.
     */
    newLuxuryBonus: number;
    /**
     * The same sentence for a strategic kind — the *first* copy of it, which is
     * the whole of what that kind's empire-wide bonus asks for. Copper pays its
     * coin in every town on one copy exactly as it does on eight, so this is
     * paid once and the copies below are paid separately.
     */
    newStrategicBonus: number;
    /**
     * **What one copy of a strategic resource is worth** — batch R5.
     *
     * A copy is one unit this empire may field and keep alive, so a seam that
     * rolled eight copies arms roughly eight pieces and one that rolled three
     * arms three. Paid whether or not the empire already holds the kind, which
     * is what separates it from `newStrategicBonus` above: the bonus is a
     * signature and stops at one, the copies are army and go on counting.
     *
     * Small next to the bonus on purpose, and the figure is measured rather than
     * reasoned. Swept over six duel boards to turn 40, both seats, counting the
     * copies each empire ended up holding and how many of them its army had
     * actually taken up:
     *
     *     0     31 towns, 35 copies held,  4 committed   (the boolean this replaced)
     *     0.5   25 towns, 42 copies held,  4 committed
     *     1     28 towns, 43 copies held, 10 committed
     *     2     26 towns, 64 copies held,  0 committed
     *
     * One is the only setting that turns seams into an army — two and a half
     * times as many resource-gated pieces in the field as the boolean managed.
     * Two is worse than useless: the settler walks past good ground toward the
     * eighth horse herd on the map, the empire ends up sitting on sixty-four
     * copies, and it builds nothing that needs one. The cost at one is about a
     * tenth of a town over six seeds, which is inside what six seeds can read.
     */
    strategicCopyValue: number;
    /**
     * **How many spare copies halve the worth of another one** (batch R5).
     *
     * The copies line above is multiplied by `taper / (taper + spare)`, where
     * `spare` is what this empire could still commit of that kind
     * (`ValueContext.spare`). So an empire that can field no more horsemen pays
     * the full copy value for a horse seam, one with this many spare pays half,
     * and one swimming in them pays almost nothing.
     *
     * This is the dial that states *how much* more the first copy is worth than
     * the ninth. Nought reads as "only kinds I have run out of" and turns the
     * copies line into a scarcity switch; a very large figure turns the taper
     * off and values every copy the same.
     */
    strategicSpareTaper: number;
  };
  /**
   * What a worker is for, and how far ahead the **improvement plan** looks.
   *
   * `improvements` is still the roster of what a spade may lay; what changed
   * with the plan (`plan.ts`) is that it is no longer a *preference order* — the
   * plan scores every legal pairing of a workable hex and a row in this list
   * through the simulation's own `improvementYieldDelta`, and the order of the
   * list decides nothing but a tie.
   */
  workers: {
    searchRadius: number;
    improvements: string[];
    /**
     * How many rows of the improvement plan a spade puts to the rules before it
     * gives up on a turn (`workerCommand`'s shortlist, with `search.pathProbes`).
     *
     * A bound on compute, and only that. It used to be the width of a town's
     * craving as well; since 2026-09-09 that is bounded by the worker's own
     * charges and by the horizon (`explainWorkerCraving`), and `planFalloff` —
     * each further entry worth a fraction of the one before it — is **retired**
     * with the decay it expressed. A worker lays what its charges buy; a decay
     * over rank was standing in for that count.
     */
    planTopN: number;
    /**
     * Hexes from a town a bare bank counts as a walk away, in the chain's
     * renewal step (`renewalSteps`, `chain.ts`). Since batch BP8 the worker's
     * craving is bounded by `waitingTurns` instead.
     */
    planRadius: number;
    /**
     * **How far ahead a new worker's craving looks**, in turns (batch BP8;
     * `docs/flags.md` (ooooooo) P6, the page's *"the yield of the hexes it would
     * improve in the next 20 turns"*). A hex a spade raised in this town would
     * reach, walking and digging one hex at a time, later than this is not one
     * it lays (`explainWorkerCraving`, `plan.ts`).
     */
    waitingTurns: number;
    /** How much a hex of walking discounts an entry: `value / (1 + d × this)`. */
    walkDiscount: number;
    /**
     * What **one point** of a work's flat defender line is worth per turn — the
     * citadel's eight, and whatever a second work with a `defense` on its row
     * carries (`ImprovementDef.defense`, read off the marker rather than a name).
     *
     * Modest on purpose, and a good deal under `weights.military`: a citadel
     * priced at what eight points of a soldier's strength are worth would beat
     * every farm on the board, and a general's citadel is a *hex* that defends
     * itself rather than an army. A number nobody can derive, written down where
     * a tuner can reach it.
     */
    workDefenseValue: number;
    /**
     * **How many turns ahead a hostile's march counts as a danger to a worker**
     * (bot batch BP13, `workerThreat`). A visible hostile that could walk onto
     * a worker's hex within this many turns, by its own route and its full
     * allowance, sends the nearest free soldier that can arrive first to stand
     * on the worker's hex. A worker such a hostile could take in its next move
     * with no soldier coming steps back to a soldier or a town. 0 turns the
     * guards off.
     */
    guardTurns: number;
  };
  /**
   * What a citizen is worth beyond the ground it works — the compounding half.
   *
   * The user's ruling (2026-09-03): *"a citizen should be valued as a science
   * yield too … alongside a premium (citizens compound over time), so cities
   * with fewer than some X citizens weight citizens more heavily. Maybe start
   * with a value of 9."* The 9 is read here as the **threshold** and the premium
   * is a knob of its own, so the other reading is one edit away.
   */
  growth: {
    /**
     * Towns below this population pay the premium — **per age** since E1a
     * (`docs/plans/bot-evolution.md` §2.2), a row indexed by `TechAge` read with
     * `yieldWeight`'s band idiom. What "small" means moves with the game: a
     * six-citizen town is a grown one in the first age and a hamlet in the
     * third, and one threshold for both is the development side of the
     * expansion curve with no curve in it. Four equal entries are the old scalar.
     */
    smallCityPop: number[];
    /** What that premium is worth, in the one currency. */
    smallCityPremium: number;
    /**
     * **Whether the focus arm compares all four citizen sheets** (bot batch BP13b;
     * the user, 2026-11-16: *"ok i see, lets use that approach"*). A switch, as a
     * number so the arena panel shows it and the tuner may try both.
     *
     *   - **1** (the default): the arm prices the balanced, food, production and
     *     gold sheets in the bot's own currency and picks the best
     *     (`sheetTable`, `bot.ts`), with the game's starvation guard as it is.
     *   - **0**: the arm compares the balanced sheet with the production sheet
     *     only, as it did before BP13b (`focusTable`).
     *
     * Here rather than beside `driver.focusOrders` because the `driver` block is
     * frozen for the tuner (`aiBounds.test.ts`), and a town's sheet decides how
     * its citizens grow, which is this block's subject.
     */
    allFocusSheets: number;
  };
  /**
   * **The camp hunt** (bot pass 3, batch BP8; `docs/flags.md` (ooooooo) P5:
   * *"camps ranked by what they cost the seat and what clearing pays, with a
   * force sized to the camp"*). The hunt itself is `campMarch` (`bot.ts`), the
   * price of a camp is `explainCamp` (`value.ts`), and the force is `campForce`
   * (`bot.ts`). `military.campHuntRadius` still says which camps are this seat's
   * business: a camp that far from one of its towns.
   */
  camps: {
    /**
     * **How much stronger the force must be than the camp's guard**: the
     * guard's strength (the wild's pieces beside the camp, at most the camp's
     * own guard count) times this. Above one because the warden is dug in on
     * the camp and the wild fights at a bonus; the margin stands for both
     * rather than restating the combat ledger.
     */
    forceMargin: number;
    /**
     * **The exchange a piece of a full force takes against the camp's guard**,
     * on the `aggression` scale: once the force beside a camp is as strong as
     * the camp wants, a blow on the warden or a guard beside the camp needs to
     * deal only `1 − this` of what it takes, because the next piece finishes
     * what this one starts. It rides the siege appetite's door in
     * `favourableBlow`, so the rule that a melee piece does not walk into a
     * dug-in piece on ground that pays it still holds.
     */
    assaultAppetite: number;
    /** **How far a piece walks to join a camp's force**, in hexes from the piece. */
    marchReach: number;
    /**
     * **What one raid costs the seat**, as a share of the hammers of the best
     * melee piece it could raise: the piece a raider kills, or the piece the
     * seat trains to meet it. The camp's price reads it once a raider cadence.
     */
    raidLoss: number;
    /**
     * **What a camp beside the expansion chain's site costs**, as a share of
     * the next town's worth, spread over the horizon. A settler does not walk to
     * a site with the wild beside it and nothing of ours with it.
     */
    siteShare: number;
  };
  military: {
    campHuntRadius: number;
    garrisonPerCity: number;
    /**
     * **Soldiers a town in unrest is owed** (batch WC1, `docs/flags.md`
     * (rrrrrr) part 1: *"bots keep a garrison in a captured town until it is
     * pacified"*). A town in unrest wants the larger of this and
     * `garrisonPerCity`; every other town wants `garrisonPerCity` alone. A
     * soldier in a town in unrest settles it faster, and an empty one raises
     * rebels, so this is a floor the ordinary garrison cannot be tuned under.
     * The piece holding one also strikes nothing in close quarters, since a
     * kill would carry it out of the gate (`soldierCommand`).
     */
    unrestGarrison: number;
    armyPerCity: number;
    /** Scale routine garrisons and distant camp demand by age; keep one defender per city.
     * Local emergencies and active war forces keep their full demand.
     */
    routineArmyShareByAge: number[];
    /**
     * **The warmonger's one capability.** Zero is the peaceful bot this file
     * shipped with: it hunts the wild, garrisons its towns and never once
     * targets another nation. Above zero a soldier will hunt a rival's pieces
     * and push at their cities with the campaign (`campaignPlan`), and the
     * exchange it will accept loosens with the number — at 1 any blow that
     * deals more than nothing, at 0.5 only a blow that deals half again what it
     * takes. See `soldierCommand`.
     */
    aggression: number;
    // `huntRadius` stood here until E1a and is **retired** (the `weights.die`
    // precedent, `docs/plans/bot-evolution.md` §1.2): the hunt it named was
    // replaced by the campaign plan in §13.3 and by `campHuntRadius` for the
    // wild, and the knob was read by nothing at all while shipping as a live
    // box on the arena panel — a dial that moved nothing.
    /**
     * **The appetite for the wild** — the exchange loosening a blow on a
     * barbarian piece or camp reads (E1a, `docs/plans/bot-evolution.md` §2.7;
     * the literal `favourableBlow(holdsWild, 0)` the audit found at
     * `bot.ts:6557`). Nought is the old rule exactly: a blow on the wild must
     * deal more than it takes, whatever the seat's temperament toward nations.
     * The same scale as `aggression`, so a sheet can say *bold against the wild,
     * careful against a neighbour* — or the reverse — in two numbers.
     */
    wildAggression: number;
    /**
     * **The levy's hard ceiling**, as a multiple of what the levy wants (E1a,
     * §2.7; the literal `held >= 2 × wanted → null` at `bot.ts:5101`). The
     * craving below the cap is a term and this is the one refusal left over it:
     * a board that talked an empire into forty spears would be a regression
     * nobody could see coming, so twice the levy stands where the old gate
     * stood. Two reproduces today's play.
     */
    levyCapMultiple: number;
    /**
     * **How hard a standing levy charges the next soldier** — the slope of
     * `−worth × (held ÷ wanted)` in the queue, the purse and the faith book
     * (E1a, §2.7; the three slope-1 literals at `bot.ts:851`, `:5136` and
     * `wants.ts:1347`). One reproduces today's play: at the levy a soldier is
     * charged its whole worth back. Under one an empire keeps raising past its
     * levy; over one it stops short of it. One knob for the three readers so
     * the town, the bank and the purse cannot disagree about what a full levy
     * costs the next piece.
     */
    levySurplusSlope: number;
    /**
     * **The opening's scouts, and the glut that followed them** (the user's
     * notes, `docs/flags.md`: *"ai needs to prioritize early scouts"*; the
     * ruling of 2026-09-04 after the t75 diagnostics found twelve to forty
     * rangers a seat: *"sharply deprioritize having more than 3 scouts at a
     * time, and deprioritize as turns go on"*).
     *
     * Five knobs rather than a rule, because how many rangers an empire wants
     * and for how long are balance opinions:
     *
     *   · `scoutBonus` is paid on top of what the piece is worth as a soldier
     *     while the game is younger than `scoutEarlyTurns` and the empire holds
     *     fewer than `scoutCap` rangers — the opening's appetite for eyes;
     *   · `scoutCap` is now **the number this empire keeps at a time**, not
     *     just the bonus' gate: holding that many, the next one is charged
     *     `scoutGlutPenalty`, which is steep enough to drive the candidate
     *     below every ordinary row rather than merely behind them. It is a
     *     charge and not a `null` because a bot that silently drops a candidate
     *     cannot be read on the spectate page — the collapse is a printed term;
     *   · `scoutDecayPerTurn` fades the **whole** explorer value with the turn
     *     count (`÷ 1 + turn × this`), so even the first three stop competing
     *     as the map lights up. A rate rather than a cut-off for the reason
     *     everything else here is: a cliff at turn forty is a cliff a tuner
     *     cannot soften.
     *
     * The **first** scout is not decided here at all — it is the opening book
     * (`openingScout`), which is a hard-coded ruling rather than a weight.
     */
    scoutCap: number;
    scoutEarlyTurns: number;
    scoutBonus: number;
    /** Charged against a further ranger once `scoutCap` are already ranging. */
    scoutGlutPenalty: number;
    /** How fast an explorer's whole value fades with `state.turn`. */
    scoutDecayPerTurn: number;
    /**
     * **The army this empire wants to be made of, by posture** — the shares of
     * the four soldiers' trades, read by the build arm's mix term (ruled
     * 2026-09-04: *"it should also prioritize a mix of units (unless it has
     * clear bonuses for a certain type)"*).
     *
     * **Two mixes since E1a** (the user, 2026-09-15, `docs/flags.md` (zzzzz)
     * (iv): *"archers are better on defense, catapults only useful on the
     * offense"*). `mixDefend` is the army a seat keeps while no campaign is
     * planned; `mixCampaign` the one it raises while a war is planned or open
     * on the offensive — the posture is read off the board by `campaignPosture`
     * (the same enemy sweep `campaignPlan` walks, remembered nowhere), never
     * stored. Siege belongs to the campaign mix only and the bow is weighted to
     * the defend mix, which is the ruling said as two rows: a seat at peace
     * that raised a catapult was raising a piece with nothing to do.
     *
     * Proportions rather than counts, so the same sheet describes a two-piece
     * levy and a twenty-piece army; they are not required to sum to one and
     * nothing normalises them, because what the term actually compares is
     * *this share against that share* and a designer who writes four numbers
     * summing to 1.2 has simply made every trade a little hungrier.
     *
     * The parenthesis in the ruling — *unless it has clear bonuses for a
     * certain type* — is why this is a **term and not a gate**: a persona's
     * `weights.military`, an escalation ladder already climbed and the piece's
     * own strength all fold beside it, so an empire whose one good row is a
     * bowman still builds bowmen. See `explainMixCraving`.
     */
    mixDefend: Record<MixRole, number>;
    mixCampaign: Record<MixRole, number>;
    /**
     * What a full share of the mix is worth, in the one currency — the term is
     * `mixBonus × (target − share)`, so a trade the army has none of is paid
     * its whole target and a trade that is the *entire* army is charged the
     * rest. Symmetric on purpose: "crave what is missing" and "stop building
     * the ninth spearman" are one sentence read from two ends.
     */
    mixBonus: number;
    /**
     * `mixBonus` for a trade the campaign mix is short of, on campaign or for a seat
     * with `aggression`. Only a shortage reads it: a larger charge on a surplus would
     * stop a seat with only infantry from training a defender.
     */
    mixCampaignBonus: number;
    /**
     * **Rest below this fraction of a piece's hit points** (ruled 2026-09-04:
     * *"try to heal units that are weak"*). A soldier under it, standing on
     * ground this empire owns, digs in and mends rather than swinging or
     * marching — unless the blow in front of it would kill or capture, which
     * is the one exception the ruling names. See `restAndHeal`.
     */
    healBelowHealth: number;
    /**
     * What a melee piece's exchange is charged when **a bowman of ours can hit
     * the same target and has not shot yet** (ruled 2026-09-04: *"prioritize
     * ranged attacks for melee attacks"*).
     *
     * A printed charge rather than a silent skip, for `scoutGlutPenalty`'s
     * reason: a reader of the spectate feed has to be able to see that the
     * spearman held, and why. The blow is refused outright for this turn — the
     * charge is what the candidate table shows — unless it kills or captures.
     */
    rangedDeferral: number;
    /**
     * Required damage per counter-damage when a melee unit screens a healthy
     * ranged unit against barbarians. Zero disables this extra caution.
     * Predicted kills and assembled camp assaults keep their normal policy.
     */
    screenHoldExchange: number;
    /** Extra combat score for a guaranteed city capture when another target is available. */
    cityCaptureValue: number;
    /** Extra attack score for a midpoint unit kill or a certain capture. */
    targetRemovalValue: number;
    /** Score deducted when the counter forecast can kill the attacking unit. */
    counterLossCost: number;
    /**
     * **The least a blow in the field must deal for every point it takes**
     * (ruled 2026-09-15, `docs/flags.md` (nnnnn): *"we should really tune its
     * propensity to throw units into mine"*).
     *
     * `military.aggression` loosens the exchange a piece will accept, and with
     * nothing under it a warmonger's appetite of 0.6 bought a blow that dealt
     * four and took ten. This is the floor that appetite may not loosen past: at
     * 1 the seat's temperament can no longer buy a losing trade in the open
     * field, which is the ruling's *"strike only when the forecast is
     * favourable"*. Under 1 it is a seat that will trade down to break a line;
     * over 1 it is one that wants a bargain before it swings.
     *
     * It is a floor rather than a replacement so the appetite still means
     * something *above* the floor — and so a persona that should trade down can
     * say so in one number instead of in a second code path. The walls are not
     * the field: a push at a town reads `war.siegeExchange` instead, and the
     * clause below is what keeps that from becoming a licence.
     */
    strikeFloor: number;
    /**
     * **The least a melee blow must deal per point taken against a town, or
     * against a dug-in piece on ground that pays it** (the same ruling: *"a
     * fortified piece on a hill or in a town is not attacked by melee at a
     * loss — ranged and siege first, or wait"*).
     *
     * The siege appetite exists because a stack *should* lose hit points to a
     * wall; what it must not do is buy the one blow nobody should make — a
     * swordsman walking at a fortified spearman on a hill. Ranged and siege
     * pieces take no counter-blow, so they clear this by construction and go
     * first; a melee piece waits for them. A blow that kills, captures or takes
     * the town is decisive and is never held back by it.
     *
     * **Over one**, and deliberately: an even trade against a wall is not even.
     * The town mends every turn and the piece mends only if it stops fighting,
     * so a blow that deals exactly what it takes is a piece spent for nothing.
     *
     * At 0 the clause is off and the bot plays exactly as it did before the
     * ruling, which is what makes it an arena A/B rather than a rule.
     */
    hardTargetMargin: number;
    /**
     * **The strike floor while the force is at the walls** — `strikeFloor`'s
     * sibling for the push (E1a, `docs/plans/bot-evolution.md` §2.7; the literal
     * `floor = besieging ? 0 : strikeFloor` at `bot.ts:6818`). Nought is the old
     * rule: under siege the appetite `war.siegeExchange` names is the whole
     * bar, and a stack may trade down as far as that appetite says. Above
     * nought a seat keeps some floor under its blows even at the walls.
     */
    siegeStrikeFloor: number;
    /**
     * **A hurt piece in the field walks home rather than pressing** — the share
     * of its own hit points below which it withdraws (the same ruling).
     *
     * `healBelowHealth` is the *resting* threshold and answers a piece already
     * standing on ground this empire owns; this one is the deeper cut the old
     * arm deliberately left open ("a piece hurt deep in a rival's fields does
     * not retreat — it goes on fighting"), and it is the half the user watched
     * being thrown away one piece at a time. Lower than the rest threshold on
     * purpose: a piece pulls out of a fight later than it declines to start one.
     */
    withdrawBelowHealth: number;
    /**
     * **A wounded veteran stays out of a fight it is likely to lose** (batch
     * WC3, `docs/flags.md` (rrrrrr) part 3): the share of its own hit points
     * below which a piece holding a rank refuses a blow that is not decisive
     * when the counter-blow's worst roll could kill it, or when the blow deals
     * no more than it takes. The seat's appetite and the siege appetite do not
     * loosen it. An unranked piece is not affected, and nought turns the clause
     * off. See `woundedVeteranHolds` in `bot.ts`.
     */
    veteranCautionBelow: number;
    /**
     * Hexes a bowman looks for a sighted hostile in before it starts caring
     * where it stands. Small: this is a *skirmish* rule, not a doctrine.
     */
    screenRadius: number;
    /** What one friendly melee piece screening a hex is worth to a bowman. */
    screenBonus: number;
    /** What one hex of distance from the nearest sighted hostile is worth. */
    screenExposure: number;
  };
  /**
   * **What a seat will go to war over, and what it will sign to stop.**
   *
   * Everything the diplomatic policy reads (`src/ai/diplomacy.ts`), and every
   * figure here is a *tuning* opinion rather than a rule: the rules are
   * `declareWarError`, `proposePeaceError`, `answerDealError` and
   * `dealSideError`, and the bot never proposes anything one of them refuses.
   */
  war: {
    /**
     * The army ratio a **warlike** seat needs before it declares — its own
     * strength over the target's, loosened by its appetite for a fight. 1.4
     * says: a warmonger wants half again the army it is looking at.
     */
    declareThreshold: number;
    /**
     * The same bar for a seat with **no appetite** (`military.aggression` 0),
     * which is every persona but one. High on purpose: a peaceful empire
     * declares only at an advantage nobody could mistake for a fair fight, and
     * `tall` and `zealot` set it out of reach entirely (the ruling: they never
     * declare in v1).
     */
    declareThresholdPeaceful: number;
    /** A target town has to stand this near one of this seat's pieces. */
    reachRadius: number;
    /**
     * **What the bar is multiplied by while a war is already on** (ruled
     * 2026-09-15, `docs/flags.md` (nnnnn): *"no second war while one runs unless
     * the advantage is overwhelming"*).
     *
     * An empire fighting somebody has its army pointed at somebody, and the
     * ratio cannot see that: the same soldiers that cleared the bar against the
     * first neighbour clear it again against the second, and the seat ends the
     * decade at war with everybody and winning nowhere. So the second war is
     * asked for a different advantage rather than the same one, and it is a
     * multiple rather than a bar of its own so a persona that raises its
     * threshold raises both together.
     *
     * The wild is not a war for this purpose — `atWarWithAnybody` counts real
     * empires, which is `realPlayers`' register.
     */
    secondWarMultiple: number;
    /**
     * **How many wars make a target a dogpile** (the same ruling: *"a target
     * already at war with two or more seats is not a cheaper target, it is the
     * same target"*).
     *
     * A neighbour being fought by two empires has half the army it raised, and
     * the ratio reads the difference as an invitation. At this many wars or more
     * the target's strength is read as what it **raised** rather than as what is
     * still standing — the same lifetime proxy the warscore's losses line uses,
     * and for the same reason: the board carries no register of what an empire
     * had before somebody started knocking it down.
     */
    dogpileSeats: number;
    /**
     * **The odds the expedition must have against the town it is marching on**
     * (the same ruling's cost term).
     *
     * The ratio is an army against an army and says nothing about the *walls*:
     * a seat with twice the neighbour's soldiers and no way through a palisade
     * declares a war it cannot finish. So the force that would actually walk —
     * the strength spare of this empire's own garrisons — is weighed against the
     * target town's own strength, dragged by the length of the road it would
     * walk (`roadDragPerStep`), and the war is refused under this figure. At 1
     * the force must be worth the walls; under 1 it may gamble.
     */
    expeditionOdds: number;
    /**
     * **What one step of road costs the expedition**, as a share of its strength
     * (the same cost term).
     *
     * A town four steps away and a town twenty steps away are not the same war,
     * and the only thing this bot knows about the difference is the length of
     * the road its own probe walked (`campaignRoad`). A fraction a step rather
     * than a cut-off, so a long march is dearer by degrees and a tuner can make
     * distance matter more without inventing a second radius.
     */
    roadDragPerStep: number;
    /**
     * **The force a declaration needs** (`docs/war-diplomacy.md` §13.1): combat
     * pieces *beyond* the garrisons every town of this empire is owed, at least
     * one of which shoots or lays siege.
     *
     * The ratio alone could not say the sentence this knob says. One warrior
     * against five reads as a ratio of five, so a peaceful empire declared on an
     * unarmed neighbour it had no army to reach — the user's own finding
     * (2026-09-07: *"they're just being annoying. Not sending army to attack
     * me"*). A strike force is what makes the bar a question about an
     * **expedition** rather than about a scoreboard.
     *
     * It is read twice and means the same thing both times: it is the bar the
     * declaration clears, and it is the number of pieces that must stand at the
     * muster before the force pushes (§13.3). The war economy reads it a third
     * time, as the army a seat at war wants over and above its garrisons — one
     * figure rather than a `campaignArmy` of its own, deliberately, so that
     * *what it takes to start a war*, *what it takes to press one* and *what the
     * levy builds for one* cannot be tuned into disagreeing with each other.
     */
    strikeForce: number;
    /**
     * An army storms a town when the damage it can do in this many turns covers the
     * walls and the garrison. Until then it gathers at the muster.
     */
    assaultTurns: number;
    /**
     * How many turns a seat with an appetite for war holds out for the price of a town
     * before it signs a peace, while it is the stronger side. Zero signs at once.
     */
    pressTurns: number;
    /**
     * The share of an army a war must have cost before its losses can end the war
     * (`WarStanding.bleeding`). A lost town counts at once.
     */
    bleedShare: number;
    /**
     * **How many pieces that shoot or lay siege the strike force needs** (E1a,
     * `docs/plans/bot-evolution.md` §2.6; the literal `force.siege !== null` at
     * `diplomacy.ts:1399`). One reproduces today's play — a single bow or engine
     * among the spare pieces satisfied the declaration. A seat that wants a
     * proper train before it marches says so here, and a seat at nought
     * declares with spears alone.
     */
    siegePiecesWanted: number;
    /**
     * **Hexes from the target town inside which the siege appetite applies**
     * (E1a, §2.7; the literal `within: 1` at `bot.ts:6591`). A blow on the town
     * or on a defender within this many hexes of it clears `siegeExchange`
     * rather than the seat's own temperament. One is the old rule.
     */
    siegeWithin: number;
    /**
     * **What a target is worth, folded into the declaration** (E1a, §2.6): a
     * candidate's score × `(1 + this × the target town's site worth ÷
     * weights.city)`, the site worth being the settler's own reading of the
     * ground (`explainSite`, `src/sim/sites.ts`) — so a rich neighbour is a
     * dearer target than a poor one at the same army ratio. Nought is today's
     * ratio-only order: whom we can beat and reach, never what the war would
     * gain.
     */
    targetValueWeight: number;
    /** Reduce a declaration's value per turn of the target city's fixed unrest period. */
    unrestDrag: number;
    /**
     * Raze an undefended captured city only when its remaining unrest reaches
     * this threshold. The default exceeds the fixed unrest period and keeps
     * captured cities. Zero disables this policy.
     */
    razeUnrestTurns: number;
    /** How far, in hexes, a soldier may stand and still be "coming to hold it". */
    razeReach: number;
    /**
     * **What share of a puppet's yields annexing it is worth.** A puppet makes
     * the same yields as any other town, but it chooses its own builds and the
     * seat can buy nothing in it. This is the seat's estimate of what its own
     * choices add. It is weighed against the authority and happiness that the
     * annexed town asks for (`annexDecision`). Zero never annexes, unless a card
     * makes it pay.
     */
    annexShare: number;
    /**
     * Offer white peace after this many captures from this opponent while the
     * exchange is favorable. Only captures inside the current war and retained
     * loss-history window count. Zero disables this stopping rule.
     */
    goalTowns: number;
    /**
     * **The margin by which "ahead" is ahead** (E1a, §2.6; the literal
     * `ahead: theirs > ours` at `diplomacy.ts:425`): `theirs > ours × this`. A
     * seat that has cost its enemy only a hair more than it has paid declines
     * peace at one; above one it wants a clearer lead before it calls the
     * exchange its own. One reproduces today's play.
     */
    aheadMargin: number;
    /**
     * **The share of the treasury a sue may offer as tribute** (E1a, §2.6; the
     * literal `min(gold, …)` at `diplomacy.ts:775`). One is today: a suing seat
     * will empty its purse if the score says it owes that much. Under one it
     * keeps the rest back, which is the same sentence `solvency` says about a
     * purchase.
     */
    tributeShare: number;
    /**
     * How many steps **short of the target town** the muster stands.
     *
     * Short of the walls rather than at them: a piece that walks straight at a
     * town arrives alone and parks beside it, which is what the old
     * nearest-thing march did. See `musterHex`.
     */
    musterDistance: number;
    /** How near the muster a piece has to stand to count as gathered at it. */
    musterRadius: number;
    /**
     * **The appetite of a force that is pushing** — the exchange a blow on the
     * target town, or on a defender beside it, has to clear while the strike
     * force is at the walls (§13.3).
     *
     * A seat's ordinary appetite (`military.aggression`, zero for every persona
     * but one) asks a blow to deal more than it takes, which no piece hitting a
     * town's walls has ever managed: a siege is a thing an army *loses* hit
     * points to on purpose. So the push reads this instead, and it reads it only
     * against the target and its neighbours — everywhere else on the map the
     * seat's own temperament still decides. At 0.7 a blow has to deal more than
     * three tenths of what it takes, which is a stack that keeps hitting a wall
     * and withdraws when it is being slaughtered.
     */
    siegeExchange: number;
    /**
     * What "a hostile is about" means to a civilian: how near a hostile piece
     * must stand to a settler or a worker, to a site, or to a hex of a
     * settler's road, to count as danger.
     *
     * Until bot batch BP11 it was also how near a soldier had to be to count as
     * a civilian's escort. The wild takes any civilian with no soldier on its
     * own hex (`isUnguarded`, `barbarians.ts`), so a soldier three hexes off was
     * no cover, and the settlers the wild took nearly all stood alone with a
     * raider beside them (the plan file's section "BP11"). Cover is now a
     * soldier of ours on the civilian's own hex (`coverOn`, `bot.ts`).
     */
    escortRadius: number;
    /** Warscore below which this seat starts putting peace on the table. */
    sueFloor: number;
    /**
     * Warscore at or below which it will **sign** a fair paper. Above it the
     * seat is winning enough to press on and declines. A warmonger's is high —
     * it keeps fighting while it is ahead; a tall seat's is out of reach, which
     * is to say it takes any fair peace it is offered.
     */
    acceptCeiling: number;
    /** Warscore below which a suing seat offers **tribute** rather than a white peace. */
    tributeFloor: number;
    /**
     * Recent losses to this opponent divided by its losses to us, with unit
     * and town weights. The bot proposes peace above this ratio if its army
     * advantage is also insufficient. It may accept an offered peace on either
     * condition. `warLedger.ts` limits records to this war and the retained
     * loss-history window, so other wars and barbarian losses cannot change it.
     */
    peaceExchange: number;
    /** Coin a point of warscore is worth, both as tribute offered and as tribute accepted. */
    goldPerScorePoint: number;
    /** What one soldier raised and no longer standing is worth in the warscore. */
    unitLossWeight: number;
    /** What one town taken by force is worth in the warscore. */
    cityWeight: number;
    /** What one point of standing army strength is worth in the warscore. */
    strengthWeight: number;
    /** Reference price used by luxuryDuplicateShare to price a spare copy. */
    luxuryGoldBaseline: number;
    /** Expected income from a spare luxury when valuing resource-lending Orders. */
    luxuryGptBaseline: number;
    /** Share of the full deal income valued as gold now. */
    dealIncomeShare: number;
    /** Minimum price of a spare luxury, relative to its baseline. */
    luxuryDuplicateShare: number;
    /** Gold value of one point of happiness from a resource. */
    happinessGoldValue: number;
    /** Happiness balance at which the resource premium halves. */
    luxuryComfort: number;
    /** Minimum gold value of one spare strategic copy. */
    strategicReserveGold: number;
    /** Spare copies at which recruit value halves; also the proposed bundle size. */
    strategicReserveCopies: number;
    /** Share of a usable recruit cost attributed to its resource copy. */
    strategicUnitShare: number;
    /** Base gold price of a permanent city. */
    cityBaseGold: number;
    /** Gold value per existing citizen in a traded city. */
    cityCitizenGold: number;
    /** Extra city value for each age after the first. */
    cityAgePremium: number;
    /** Share of existing building investment included in a city price. */
    cityBuildingShare: number;
    /**
     * What a **right of way** is worth, in coin, whichever way it runs
     * (§12's ruling, 2026-09-07).
     *
     * It was priced at nought until the audience landed, which was honest while
     * nothing could ask for one — but a counter has to be able to *sell* passage
     * and to *buy* it, and a term worth nothing is a term a counter can neither
     * put on the table nor take off it. One figure for both directions, because
     * what an army may walk through is the same fact read from two sides.
     */
    openBordersPrice: number;
    /**
     * How much **over even** a counter-offer asks — a tenth (§12's ruling).
     *
     * The bot answers a paper at the bar its own reading sets (`explainPaper`,
     * and the warscore's owed figure in a peace), so a counter written exactly
     * to that bar is a paper it merely tolerates: one coin of drift in either
     * empire's books between the counter and the signing turns it down. The
     * markup is the margin that makes a counter a paper the bot will actually
     * sign, and it is one number in both directions — the bot asks a tenth more
     * for what it gives, and offers a tenth less for what it takes.
     */
    counterMarkup: number;
    /**
     * **How long a paper the rival sent back stays sent back** (batch X4, the
     * ruling of 2026-09-08 — its own recommendation was twenty).
     *
     * The memory lives on the harness rather than in the state
     * (`src/ai/dealMemory.ts`), keyed on the paper's own JSON and on a
     * fingerprint of what the rival holds that the paper asks after — so the
     * ordinary way a refusal is forgotten is that **the board that priced it
     * moved**: a rival who strikes a second vein of the seam we asked for is a
     * rival worth asking again, that turn, whatever this number says.
     *
     * This is the other way, and it is a *lapse* rather than a countdown: an
     * absolute turn is stamped on the refusal and the reading compares it
     * against `state.turn`, the discipline `TimedEffect` keeps one system over.
     * It exists because a rival's reasons live in more than its holdings — a war
     * ended, a wonder raised, a happiness crisis passed — and none of that is in
     * a fingerprint of a paper. Small numbers put the loop back (the seat writes
     * the same two papers every few turns); large ones make a seat that asked
     * once at turn 20 silent for the rest of the age.
     */
    refusalMemoryTurns: number;
    /**
     * **How many turns a bot waits before it offers a player the same deal
     * again** (the user's ruling of 2026-11-27, `docs/flags.md`, "Playtest
     * notes and rulings of 2026-11-27", part J).
     *
     * "The same deal" is the same giver, the same receiver and the same kinds
     * of goods each way: the same resource ids, whatever the copies and the
     * gold (`readRefusedDealCooldown`, `dealMemory.ts`). A deal that lapses
     * unanswered counts as refused. It applies only when the receiver is a
     * human seat, and it does not look at the receiver's holdings, so a bot
     * also stops sending the sweetened copy of a refused deal. Between bots,
     * `refusalMemoryTurns` alone still decides. The turn of the refusal is
     * absolute and compared against `state.turn`; nothing counts down.
     */
    refusedDealCooldownTurns: number;
  };
  /**
   * **The value vector**: what one per-turn point of each voice is worth, per
   * age, and what everything that is not a yield is worth beside it.
   *
   * The whole of tier 1's premise (design ledger Entry LIII's ladder). A fixed
   * priority list cannot trade a library against a swordsman; a vector can,
   * because both are appraised in the same currency. It is deliberately **flat**
   * — six arrays of four and a page of scalars, no nesting, no conditionals —
   * because the next rung on the ladder is self-play parameter tuning, and a
   * tuner rewrites a flat file.
   *
   * The six arrays are indexed by `TechAge − 1`. The defaults are the user's
   * ruling of 2026-09-04 — *"prioritize food, then science/culture, then
   * production/gold; food importance should decrease as time goes on"* — read
   * straight off as a table: **food leads and falls** (7→4) because a young
   * town's whole future is its next citizen and a grown one's is not;
   * **science rises and stays** and **culture is level**, both of them above
   * **production and gold**, which are flat and modest; gold still ticks up
   * once with the age, which is Entry LIX's first finding (late upkeep is what
   * bankrupted both seats in the arena) surviving at a smaller size; faith
   * opens the early door and quietens after.
   *
   * The previous sheet had production level with science and culture at two,
   * and the arena's seats built hammers and let the tree and the drafts go by.
   */
  weights: {
    food: number[];
    production: number[];
    gold: number[];
    science: number[];
    culture: number[];
    faith: number[];
    /** One glass bead. The endgame's currency (Entry LVIII). */
    bead: number;
    /** Finishing the Magnum Opus — the curtain, over and above its bead. */
    victory: number;
    // `die` stood here until batch H2 and is **retired**: the great-person dice
    // are gone from the game and the knob was read by nothing at all, while
    // shipping as a live box on the arena panel — a dial that moved nothing.
    /**
     * Holding one more technology, over and above what it unlocks — **per age**
     * since E1a (`docs/plans/bot-evolution.md` §2.3; the scalar `tech` it
     * replaces was one figure for the whole tree). The chain has no other age
     * term at all — a node is its gifts discounted by its road — so this row is
     * where a sheet says whether breadth is worth more early than late. Indexed
     * by `TechAge` with `yieldWeight`'s band idiom; four equal entries are the
     * old scalar. Also the worth of a free-technology grant (`explainBuildingRow`).
     */
    techByAge: number[];
    /**
     * One more town, **before** `expansion.cityValueFalloff` is applied for the
     * towns this empire already holds.
     */
    city: number;
    /** One point of combat strength. */
    military: number;
    /**
     * **One point of a piece's *edge* that is not strength** — a movement point,
     * a hex of sight, a worker's charge, a hex of reach, a town screened by a
     * border toll.
     *
     * Its own knob since batch U9 (`docs/flags.md` (ttt)), and the split is the
     * whole reason it exists. Every reading of this shape used to borrow
     * `military`, which was fine while a strength point and a movement point
     * happened to be worth the same; the strength ladder then re-cut every
     * figure in `data/units.json` upward and `military` came down to meet it, at
     * which point a movement point would have quietly lost half its worth for no
     * reason anybody decided. A strength point and a movement point are two
     * different things and now say so.
     */
    unitEdge: number;
    /** One point of happiness. */
    happiness: number;
    /** One point of authority (capacity or supply). */
    authority: number;
    /** One point of renown. */
    renown: number;
    /** A worker, flat — the improvements it will lay, priced as one number. */
    worker: number;
    // `trader` was here, and batch 8 retired it: a caravan is worth the pay of
    // the best route no caravan of this empire is running (`explainCaravan`,
    // `routes.ts`), which is the thing it will actually do. A flat number
    // multiplied by the gold pressure could not tell an empire whose towns are
    // all joined from one with a rich pair waiting.
    /**
     * How much dearer a coin gets when the books are bleeding, at full strain.
     *
     * **The collapse lever.** `goldPressure` runs from 1 (healthy) to this
     * (in arrears), and multiplies both the value of a gold *gain* and the cost
     * of an ongoing gold *bill* — one number, so the two halves can never
     * disagree about how bad the debt is.
     */
    debtAversion: number;
  };
  /**
   * When an empire is solvent, when it is strained, and when it starts letting
   * pieces go — design ledger Entry LIX, finding 1.
   *
   * The arena found both seats at −125💰 a turn and −1,642 in the treasury by
   * t160, with the creditors' sweep unable to right it. The scoring above is the
   * *soft* half of the answer (a maintained building simply stops winning); what
   * survives here is the **arrears** half — the disband floor, the grace and the
   * wage cover — which is about a treasury that has already run out rather than
   * about a comparison.
   *
   * `stopMaintainedBelow` — the hard income floor that struck every upkeep-bearing
   * row out of the build arm and out of the book — is **retired** (batch 7). It was
   * written before the book existed, when nothing anywhere priced a bill; now every
   * candidate and every want carries `explainUpkeepCost` at **gold's shadow price**,
   * so a bleeding empire charges a library's wage four times over and the comparison
   * refuses it without a threshold saying so. A floor over the top of that is the
   * audit's finding 2 twice — a policy wearing a constant, ahead of arithmetic that
   * already says the same thing.
   */
  solvency: {
    /** Net gold per turn at or above which the empire is healthy: pressure 1. */
    healthyIncome: number;
    /** How far below `healthyIncome` the strain ramps to full aversion. */
    strainSpan: number;
    /** Treasury below which the empire is in arrears and starts disbanding. */
    arrearsTreasury: number;
    /**
     * Turns of the present deficit the treasury must be able to pay before it
     * falls under `arrearsTreasury`. An empire whose treasury will not last
     * that long lets a redundant piece go, as it does in arrears. 0 is the
     * old rule: disband only once the treasury is already under the bar.
     *
     * Why it exists (2026-10-26): the price of gold steers what the bot builds
     * next, but it cannot cut a bill the empire already pays. A Dominion seat
     * lost a luxury deal, was dealt a malice and saw its archers upgrade in
     * four turns, and then ran at −26 to −40 gold a turn for nine turns with a
     * treasury of 85 to 344 coins, because nothing acted until the treasury was
     * under 40. See `disbandCommand`.
     */
    runwayTurns: number;
    /** Turns of the standing maintenance bill kept back as reserve. */
    reserveTurnsOfUpkeep: number;
    /** Soldiers the empire never goes below, however deep the arrears. */
    minArmy: number;
    /** Net gold per turn below which a redundant piece may be let go. */
    disbandBelowIncome: number;
    /**
     * **The opening grace.** A fresh empire has one town, no market and no
     * caravan, so its net gold reads as a deficit long before it means anything
     * — the pressure pinned at full aversion by turn six of every game, which
     * made the first twenty turns of every seat a bookkeeper's. While the
     * treasury is at or above this figure *and* the game is younger than
     * `graceTurns` *and* the books are not actually falling (net ≥ 0), the
     * pressure is 1. See `goldPressure`.
     */
    graceTreasury: number;
    /** Turns of a game the grace applies for. Absolute, never a countdown. */
    graceTurns: number;
    /**
     * **Gold a turn the soldier forecast keeps spare** (batch BP1, P2). The build
     * arm trains a soldier only while the seat's income and treasury can pay its
     * wage without the disband arm letting a piece go (`armySupport`). The
     * forecast takes this many coins a turn off the income first, so a soldier
     * that would leave the books exactly on the disband line is not trained.
     */
    supportMargin: number;
    /**
     * **Turns a newly raised unit is kept** (batch BP1, P2). The disband arm does
     * not let go of a unit raised within this many turns, unless the net is
     * below nought and the treasury would run out within `recruitRunwayTurns`.
     * This stops a seat from training a soldier one turn and disbanding it the
     * next. How old a unit is comes from the muster roll (`musterRoll.ts`).
     */
    keepRecruitsTurns: number;
    /**
     * **The exception to `keepRecruitsTurns`**: a seat whose net is below nought
     * and whose treasury would reach nought within this many turns may let a new
     * unit go after all, because the creditors would take one anyway.
     */
    recruitRunwayTurns: number;
  };
  /** The nominal stand-ins an appraisal uses where a row states a rate. */
  score: {
    /**
     * **The nominal helping** — what one thing this bot cannot read is worth.
     *
     * Two jobs since batch 7, because they were one number wearing two names.
     * It is what a `CardEffect` shape nobody has taught the bot prices at (never
     * zero: an unreadable card must still beat a blank one), and — times
     * `nominalCount`, which is exactly the arithmetic `offerRider` already did
     * with the pair — it is **the per-turn yield a percentage is assumed to be a
     * percentage of**. `score.nominalYield` is retired into it at that reading,
     * and its six was `unknownEffect × nominalCount` to the point, so the merge
     * moved no number: what it moved is the count of knobs a tuner has to keep
     * consistent from two to one.
     */
    unknownEffect: number;
    /**
     * A stand-in for what the route reading does not yet count — the road's
     * march value, trading-post range, the destination's growth — multiplied
     * onto a caravan's priced worth (`explainCaravan`). 1 is "the honest price
     * as read"; the grid search sweeps it (2026-09-05), and a value that wants
     * to sit far from 1 is evidence the missing terms are real and should be
     * written, not that the multiplier should stay.
     */
    caravanScale: number;
    /** How many things a `pays` count — or an unread rate — is assumed to count. */
    nominalCount: number;
    // `nominalTiles` stood here until E1a and is **retired** (the `weights.die`
    // precedent): batch X2 replaced the flat three hexes it named with a sweep
    // of the hexes the empire actually works (`workedHexesAdmitting`,
    // `scopeReach.ts`), and the knob was read by nothing after that while shipping
    // as a live box on the arena panel.
    // `synergyBonus` stood here until bot batch BP6 and is **retired**: it was a
    // flat 14 points for each held card of an offered card's deck, with no cap
    // and with a seated card counted twice. The audit found that it decided 42%
    // of Order picks (`docs/audit/bot-pass-3-card-values.md`, fault 1). The
    // user ruled it out (`docs/flags.md` (ooooooo) B1). `deck` below replaces it.
    /**
     * **How a draft reads the decks a seat already holds** (bot batch BP6,
     * `docs/flags.md` (ooooooo) B1). The user asked: *"why is this bonus even
     * needed? in theory, the greedy approach should be a good decision maker on
     * its own already right?"* So an offered card is priced by what it pays,
     * and the decks add only two small terms (`deckTerms`, `council.ts`). Only a
     * draft reads them: the chair arms and a new government's chairs price a
     * card by what it pays and nothing else.
     */
    deck: {
      /**
       * **The tie-break**: points for an offered card whose deck the seat holds,
       * times the share of its held cards (Orders and Doctrines) that share a
       * deck with it. So of two cards that pay the same, the one of the deck
       * the seat holds more of wins, and no card gains more than this.
       */
      tieBreak: number;
      /**
       * **The cautious version, off by default.** Above nought, an offered card
       * gains this share of its own price for each held card of its decks, up
       * to `shareCap`, in place of the tie-break and the Doctrine progress. A
       * card worth nothing stays worth nothing. The audit's first fix; kept so
       * that the two versions can be measured side by side.
       */
      sharePerCard: number;
      /** The most the cautious version adds, as a share of the card's own price. */
      shareCap: number;
    };
    /**
     * **The turn the bot expects a game to end on** (bot pass 3, batch BP7;
     * `docs/flags.md` (ooooooo) B10). The game sets no last turn, so the bot
     * keeps this one figure for it.
     *
     * Every plan reads the turns the game has left from it: how far ahead a
     * chain is worth making, how much a wait costs, how long an income is
     * counted, and how many turns a Boon's one payment is spread over
     * (`planTurns`, `prices.ts`).
     */
    gameTurns: number;
    /**
     * **The span the forecasts below are written over.** `tallyForecast`,
     * `commission.metOverHorizon`, `commerce.postsOverHorizon`,
     * `devotion.sitesOverHorizon` and the `countForecast` tables each say "this
     * many in 60 turns". The plan's own length changes every turn, so the span
     * has a setting of its own.
     */
    forecastTurns: number;
    /** Soldiers a completion grant of one unit is worth. */
    combatScale: number;
    /**
     * **Wonder patience.** The amortiser (`÷ turnsToBuild`) buries a row that
     * cannot be finished this decade: a 109-point wonder over 32 turns loses to
     * an 80-point worker over 6, so the endgame rows never started. A row that
     * is one-of-a-kind, or that carries a bead or the curtain, is amortised over
     * `min(turnsToBuild, this)` instead — the empire is *patient* about the
     * things there is only one of. Ordinary rows are untouched.
     */
    patienceTurns: number;
    /** Queue useful buildings against this many turns of income plus saved production. Zero keeps the queue floor only. */
    queueLookaheadTurns: number;
    /**
     * What a **one-time lump** is worth against a per-turn point of the same
     * voice. A great person's act pays once; a farm pays forever. Dividing the
     * lump by this is the exchange rate between the two, and it is the only
     * thing that lets "act now" and "plant the work" sit in one scored table.
     */
    lumpTurns: number;
    /**
     * **How many turns back the bot reads a seat's recent pace** (bot batch BP4,
     * `docs/flags.md` (ooooooo) B2). A rider is priced at the rate its moment
     * comes round, and a pace over the whole game reads low late, when the
     * empire is bigger than its average. So the bot also reads the last this
     * many turns: the buildings stamped in that span (`City.buildingTurns`),
     * and the war losses the game keeps (`Player.warLosses`). The war records
     * are kept only for the loss window (`rules.war.lossWindowTurns`), so that
     * reading never looks further back than the window does.
     */
    recentTurns: number;
    /**
     * **How often a seat at war kills and takes towns** (bot batch BP4,
     * `docs/flags.md` (ooooooo) B2, with the user's addition: *"the bonuses
     * towards killing should probably factor in the bot's inclination to go to
     * war"*). A kill or a capture rider is priced at a rate read from the seat's
     * war plans and its recent fighting (`occasionRate`, `value.ts`). These
     * knobs set what the board cannot say: how a seat's army turns into kills
     * at war, how much a lean toward war is worth while the seat is at peace,
     * and how many kills it takes to take a town. Measured on the six-seat
     * game with two decks a seat, seeds 999 and 42, turns 30 to 140.
     */
    warPace: {
      /**
       * **Rival pieces a seat kills a turn at war, for each soldier spare of
       * its garrisons** (`strikeForce`). The floor of the kill pace at war: a
       * war just begun has no kills in the window yet. Measured: 0.49 a turn
       * read against 0.45 real over 25 seat-turns at war.
       */
      killsPerSoldier: number;
      /**
       * **The share of its lean toward a war that a seat at peace is read as
       * being at war.** The lean (`declarationLean`, `diplomacy.ts`) is 1 when
       * the army ratio clears the seat's bar, but a war still needs a town in
       * reach, a strike force and a road, so most leaning seats stay at peace.
       * Measured: at a quarter of the lean, a seat at peace is read at about
       * the rival kills it really makes.
       */
      leanShare: number;
      /**
       * **Towns a seat takes for each rival piece it kills.** A capture's pace
       * is read off the kill pace at war, because a town falls to the same army
       * that kills. Measured: one town for 45 rival kills by the warmonger of
       * seed 999, and few towns taken by any bot (the competitiveness audit: 11
       * towns in 77 wars).
       */
      townsPerKill: number;
    };
    /**
     * **What a growing card is assumed still to watch happen**, per occasion —
     * the potential half of a `tally` count (`CountKind`'s `tally`).
     *
     * A growing card's *realized* value is its own counter, which is a fact and
     * is read off the empire's books. Its potential is the rest of the game, and
     * that cannot be read off anything: a card drafted on turn 10 will watch
     * hundreds of barbarians fall and a card drafted on turn 400 will not. So it
     * is stated here, per `TallyOccasion`, and it is the estimate itself: no
     * delay discount rides on a forecast, because "occasions still expected over
     * the horizon" already carries its own doubt (batch 2 of
     * `docs/bot-priorities.md` — the flat λ that used to multiply it was
     * discounting the same uncertainty twice).
     *
     * **Per occasion and never one blind number**, because the occasions are not
     * commensurable: a wonder finished anywhere in the world is a rare event and
     * gold out of the treasury is thousands of coins. The unit is *whatever the
     * counter stores* — `goldSpent` accumulates the raw coin (the card's own
     * `per` divides it), so its forecast is raw gold and not a count of
     * purchases.
     *
     * An occasion **absent from this table forecasts nothing** and says so in
     * the fold ("no forecast"), which is the honest failure: a growing card
     * nobody has priced is visibly unpriced rather than quietly guessed at.
     */
    tallyForecast: Partial<Record<TallyOccasion, number>>;
    /**
     * **What a rule with no exact price is worth, as a share of what the empire
     * makes a turn** (`ruleShareWorth`, `value.ts`; 2026-12-27). `0.01` is one
     * part in a hundred of the seat's yields, at its own prices.
     *
     * The shares of the rules the books can show were measured in thirty bot
     * games: what the card paid 15 to 45 turns after it was offered. The rest are
     * estimates. A rule that gives the seat a power this bot never uses (paying
     * gold to finish a technology, say) has a share of nought and keeps the
     * stand-in `score.unknownEffect`, which is the floor for every rule. A rule
     * the table does not name reads `other`.
     */
    ruleShare: Partial<Record<RuleShareId, number>> & { other: number };
    /**
     * **The part of a town's unimproved hexes that get built on and worked in time
     * to pay a hex card** (`improvedHexesAhead`, `scopeReach.ts`). It stands for the
     * wait for workers and technologies.
     */
    hexAheadShare: number;
    /**
     * **What a commission is worth to a seat** (Dominion batch D16).
     *
     * A commission row has no effects of its own. It pays its reward once its
     * goal is met, so the bot prices the reward and discounts it by a forecast of
     * the turns the goal takes (`explainCommission`, `value.ts`). The forecast
     * reads the seat's own record of each occasion: kills, ranks, captures,
     * camps, pillage. These knobs set the cautious default the forecast starts
     * from, for a seat whose record is short or missing.
     */
    commission: {
      /**
       * **How many turns of record the cautious default counts as.** The rate of
       * an occasion is `(record + default × priorTurns) ÷ (turns played +
       * priorTurns)`. A young seat leans on the default and an old seat on its
       * own record. Nought trusts the record alone.
       */
      priorTurns: number;
      /**
       * **The share of `score.tallyForecast` the cautious default assumes.** That
       * table says how many occasions a growing card expects over the horizon. A
       * goal is forecast more slowly, because a late commission pays nothing for
       * the wait. An occasion the table does not name has no default, and only
       * the seat's record forecasts it.
       */
      priorShare: number;
      /**
       * **The share of an occasion's moments that pass a goal's floor**: a town
       * of at least eight citizens, an Elite rank, a great person spent on a
       * citadel, a war that took two towns. It is also the share of the seat's
       * captures that took a town with a world wonder or another empire's first
       * town, because the board keeps no record of those.
       */
      floorShare: number;
      /**
       * **Commissions a seat with no record is assumed to meet over the
       * horizon.** The cautious default of the rate at which this seat meets
       * commissions. The Ovation's moment (`commissionMet`) and The Res Gestae's
       * count (`commissionsMet`) both read this rate, because both ask how often
       * a commission is met.
       */
      metOverHorizon: number;
      /**
       * **The part of the horizon in which a seat is expected to reach a goal**
       * that its own record cannot forecast: a figure that is still near nothing,
       * or a building its towns could raise now. See `reachedGoalFloor`.
       */
      goalShare: number;
    };
    /**
     * **Stand-in prices for the Dominion shapes of batches D11 to D15**
     * (Dominion batch D16). One knob for each shape. Each arm in `value.ts`
     * reads what it can off the board (the seat's generals, warships, towns,
     * rivals) and uses its knob for the one thing the board cannot say.
     */
    dominion: {
      /**
       * **Harry the Border's raiders** (`pillageRewards`): the share of this
       * seat's raids made by the units an amplifier's `class` names. The bot does
       * not plan which unit raids, so this is the stand-in.
       */
      pillageRewards: number;
      /**
       * **The Marshalate's flat step on the aura** (`generalAura` with an
       * `amount`): the share of the army one great general's aura reaches. A
       * step of strength on those units is priced as that share of a strength
       * line on every unit.
       */
      auraStep: number;
      /**
       * **Rally to the Standard** (`rallyToGeneral`): what a military unit gained
       * is worth for appearing beside a great general instead of in its town, as
       * a share of one piece (`weights.military × score.combatScale`).
       */
      rallyToGeneral: number;
      /**
       * **The Limitanei** (`garrisonWorks`): the hex a soldier lets a town work,
       * as a share of the seat's mean worked hex. A town takes its best hexes
       * first, so the extra hex is worth less than the mean.
       */
      garrisonWorks: number;
      /**
       * **The zone-of-control rule narrowed to a rank** (Commission: The Chosen
       * Men): the share of the rule's stand-in (`score.unknownEffect`) that a
       * rule for Elite units only keeps.
       */
      zocRank: number;
      /**
       * **The Upstarts** (`vsMoreTechs`): the share of this seat's fights fought
       * against an empire rather than the wild. The line is then scaled by the
       * share of the empires met that know more technologies.
       */
      vsMoreTechs: number;
      /**
       * **The Longships** (`shoreRaid`): the share of this seat's warships that
       * find an enemy work on the shore beside them in a turn of war.
       */
      shoreRaid: number;
      /**
       * **The Relay Stations** (`where: 'connectedTown'` on a movement line): the
       * share of the army that starts its turn in a town. The line is then
       * scaled by the share of this seat's towns that are connected, the
       * capital included.
       */
      connectedTown: number;
      /**
       * **Circumvallation** (`siegeProductionBlock`): points for each met rival raising the
       * Magnum Opus, whose work the rule could stop.
       */
      siegeProductionBlock: number;
    };
    /**
     * **Stand-in prices for the Scientific shapes of batches S0 to S9**
     * (Scientific batch S13). One knob for each shape that the board cannot
     * price by itself. Each arm in `value.ts` reads what it can off the board
     * (the seat's charters, its units, its rivals, its towns) and uses its knob
     * only for the part the board cannot say. The shapes that the board prices
     * fully (the cheaper research of The Commonplace Book, The Patent Office
     * and The Translation Movement, The Royal Readers' ladder, The Age of
     * Reason) have no knob here.
     */
    scientific: {
      /**
       * **A trait reaches one line of units** (the traits of batch S1): the
       * least share of this seat's combat units that a line is assumed to make
       * up. The seat's real share is used when it is larger, so a seat that
       * already fields the line pays the trait's full worth on it.
       */
      traitLine: number;
      /**
       * **Works of a charter's new row that each town is assumed to lay**
       * (the Qanat). A row that may stand once in each town (the Physic
       * Garden) counts one a town, whatever this says.
       */
      worksPerTown: number;
      /**
       * **Points a turn for each such work whose gift is not a yield**: the
       * Qanat's water for the farms beside it.
       */
      workGift: number;
      /**
       * **The share of fights within reach of an Academy** (The Strategikon's
       * `nearLearning` line).
       */
      nearLearning: number;
      /**
       * **The share of this seat's fights fought against an empire rather than
       * the wild** (The Edge of the Sword's `vsFewerTechs` line). The line is
       * then scaled by the share of the empires met that know fewer
       * technologies.
       */
      vsFewerTechs: number;
      /**
       * **The share of the wonders this seat raises while no empire it has met
       * knows the technology that opens them** (The Great Designs'
       * `aheadOfMet` bonus).
       */
      aheadOfMet: number;
      /**
       * **What moving after an attack is worth, in points of strength**: the
       * Repeating Crossbow trait and The Swift Riders (`moveAfterAttack`).
       */
      moveAfterAttack: number;
      /**
       * **What a hull that blockades is worth, in points of strength**: the
       * Galleass trait (`blockades`).
       */
      blockades: number;
      /**
       * **The Field Refits** (`upgradeHeals`): points of strength a turn for
       * each combat unit of this seat that has an upgrade ahead of it.
       */
      upgradeHeals: number;
      /**
       * **The Model Army** (`upgradeIgnoresResource`): points of strength a
       * turn for each combat unit of this seat that has an upgrade ahead of
       * it.
       */
      upgradeIgnoresResource: number;
      /**
       * **The Nassau Reforms** (`upgradeStrength`): what one point of strength
       * added at an upgrade is worth, for each combat unit of this seat with an
       * upgrade ahead of it, as a share of a strength line across the army. A
       * tenth reads one more climb for each unit of an army of ten.
       */
      upgradeStrength: number;
      /**
       * **The Breaching Batteries** (`workBreach`): points for each met rival
       * raising the Magnum Opus, whose banked work the blows could take away.
       */
      workBreach: number;
      /**
       * **The Closed Book** (`closedBook`): the share of the bead race's worth
       * that shutting the other empires out of the Magnum Opus adds, while no
       * empire knows the technology that opens it.
       */
      closedBook: number;
      /**
       * **The Prototype Works** (`prototypes`): points for each building or
       * unit that the technology being researched opens.
       */
      prototypes: number;
      /**
       * **The Studium Generale** (`worksCountAs`): points a turn for each great
       * person's work that stands beside the named work and so counts as one
       * for this seat's cards.
       */
      worksCountAs: number;
      /**
       * **The School of Mines** (`depositWorkCopies`): points a turn for each
       * extra copy of a strategic resource.
       */
      strategicCopy: number;
      /**
       * **More of a Scientific count expected over the horizon**: the
       * potential half of a card that counts it, as `tallyForecast` is for a
       * tally. `chartersDrafted` is smoothed with the seat's own record (the
       * charters it holds); the lead, the gap and the guildsmen have no record
       * of growth, so the figure stands alone. Technologies known and charter
       * technologies known read the `techCompleted` and
       * `charterTechCompleted` forecasts and need no row here.
       */
      countForecast: {
        chartersDrafted: number;
        techLead: number;
        techGap: number;
        guildsmen: number;
      };
    };
    /**
     * **Stand-in prices for the Expansionist shapes of batches E9 to E12**
     * (Expansionist batch E13). Each arm in `value.ts` reads what it can off
     * the board (the seat's works, its live hex lines, its towns, its guild
     * bars) and uses its knob only for the part the board cannot say.
     *
     * Some new shapes have no knob, because the board prices them fully or a
     * bot never meets them:
     *
     *   · `atLeast` on the town scope `terrainInBorders` (The Mountain
     *     Schools) is read by `townsAdmitting`, which asks the simulation;
     *   · the `publicWorks` count (The Public Good) takes its promise from the
     *     public works the towns could raise, as a count of buildings does;
     *   · the `publicWorkCompleted` tally (The Aediles) reads its forecast
     *     from `score.tallyForecast`, as every tally does;
     *   · the `citizens` grant (Veteran Colonies) is priced at the food a
     *     citizen costs, at the rate this bot retires a soldier in a town
     *     (`score.citizenLevy`, since the bot levy batch);
     *   · a combat line for levied units (Watch and Ward) is priced on the
     *     share of the army that levies raise (`score.citizenLevy`, since the
     *     bot levy batch);
     *   · the `burned` mark is written only by burned country, which is not
     *     in `workers.improvements`, so a bot never lays it. Where a mark
     *     stands, the hex fold pays it like any other line.
     */
    expansionist: {
      /**
       * **The Marl Pits** (`markBeside`): of the six hexes around a new mine
       * or quarry, how many lie inside this seat's borders. The share of
       * those hexes that would take the mark is read off the board.
       */
      markBesideRing: number;
      /**
       * **The Georgics** (`workAge`): points a turn for each turn the factor
       * adds to a work inside this seat's borders. This is the price of the
       * cards that read a work's age that the seat may hold later. The age
       * lines the seat holds now are read off the board.
       */
      workAge: number;
      /**
       * **The Wildwood Compact** (`tendedWorksFree`): the hammers one charge saved
       * is worth, about a third of a worker. The rate at which charges are saved is
       * read off the board.
       */
      tendedCharge: number;
      /**
       * **The Two Harvests** (`fieldsTended`): points a turn for each work of
       * the named rows inside this seat's borders. This is the price of the
       * cards that pay on tended land that the seat may hold later. The
       * tended-land lines the seat holds now are read off the board.
       */
      fieldsTended: number;
      /**
       * **The Burghers** (`guildInflow`): what one more point a turn into a
       * town's guild bar is worth, in points. A guildsman costs a bar of
       * about seventy points and moves a citizen off a hex into a trade.
       */
      guildPoint: number;
      /**
       * **The Cura Aquarum** (`holdsBuilding`): the share of this seat's other
       * towns that the rule's scope does not admit today (towns not yet
       * connected) that are expected to be admitted over
       * the horizon.
       */
      heldLater: number;
    };
    /**
     * **Stand-in prices for the Commerce shapes of batches T3 to T7**
     * (Commerce batch T9). Each arm in `value.ts` reads what it can off the
     * board (the seat's routes, its trading posts, its deals, its treasury,
     * its towns) and uses a knob here only for the part the board cannot say.
     *
     * Some new shapes have no knob, because the board prices them fully:
     *
     *   · The Return Leg (`homeRoutesPayOrigin`) is what the seat's home
     *     routes pay their destinations, read off the route fold;
     *   · The Commenda and The Capitulations are read by the card's stamp
     *     (`explainCardStamp`), the seat's books with the card and without it,
     *     as The Casa da Índia is;
     *   · The Art Dealers' moment (`cardDrafted`) comes at the seat's pace of
     *     drafting: its culture a turn over the price of its next draft;
     *   · Land Speculation's rider pays a share of what the seat's hex wants
     *     cost, on the share of them its tile test admits;
     *   · Letters of Credit is the saving the credit cuts from the best want
     *     the purse cannot reach yet;
     *   · The Strongbox's tally (since batch R1, a purchase with gold) is read
     *     off the purse, as the purchase moment is: the gold a turn brings in
     *     against the cheapest thing the seat wants, over the horizon;
     *   · The Merchant Guilds' route rider counts the merchants through the
     *     simulation's own count, with its `per` and `max`.
     */
    commerce: {
      /**
       * **Trading posts a seat with no record is assumed to establish over the
       * horizon**: the cautious default behind the rate of the
       * `postEstablished` moment (The Fondaci). The posts the seat's routes
       * have opened and not yet established are read off the board and added
       * to it, and the seat's own record of established posts takes over as
       * the game goes on.
       */
      postsOverHorizon: number;
      /**
       * **The Admiralty of Trade** (`postsWaiveRouteRange`): the share of a
       * route's pay that one town holding this seat's paying post is worth,
       * because the rule frees routes to it from the range limit. The route is
       * the best one the seat could run (`RouteOutlook`). Whether a pair is out
       * of range is the route gate's question, which this appraisal cannot ask
       * of every pair.
       */
      postRangeWaiver: number;
      /**
       * **The Sea Ban and The Inward Roads** (`noForeignRoutes`): the share of the
       * pay of the best route the seat could send next that the ban costs, when
       * that route ends abroad. A home route would take the slot and pay
       * something, so this stays under one. Routes abroad that the seat runs now
       * are read off the board.
       */
      foreignRouteOption: number;
      /**
       * **The Flying Money** (`buysOnlyInScope`): how much of the gold a shut town
       * would have spent is lost. The share of towns shut is read off the board.
       * The coin moves to a town that may still buy, so this stays well under one.
       */
      shutTownBuys: number;
      /**
       * **The Grand Canal** (`routesCarrySurplus`): what one food moved along a home
       * route is worth, as a share of one food made. The realm makes no more food,
       * because the origin loses what the destination gains. This share is what it is
       * worth to have the food in the larger town, and it is a loss when moved to a
       * smaller one. How much moves is read off the board.
       */
      surplusCarried: number;
      /**
       * **The World's Fair** (`postsInPartnerCapitals`): points a turn for each
       * post the reward writes. This stands in for the post cards the seat may
       * hold later. What the seat's live post lines gain from the new posts is
       * read off the board and added to it.
       */
      postWorth: number;
      /**
       * **The share of this seat's new military units it buys rather than
       * builds.** A stamp that reaches only bought units (`CardUnitStampEffect.
       * bought`) reaches this share of them, and Mercenary Contracts' upkeep
       * waiver is paid on this share of the units the seat gains. The bot keeps
       * no record of which units it bought, so this is the stand-in.
       */
      boughtUnitShare: number;
      /**
       * **More of a Commerce count expected over the horizon**: the potential
       * half of a card that counts it, as `score.scientific.countForecast` is.
       * Each figure is a ceiling on what the board says could still come: the
       * spare copies the seat could lend (`copiesLent`), the met empires at
       * peace it holds no deal with (`dealPartners`). The posts the seat's
       * routes will establish are read off the board and never counted as less
       * than `postCitizens`. The world's routes have no board reading, so
       * `worldTradeRoutes` stands alone.
       */
      countForecast: {
        copiesLent: number;
        dealPartners: number;
        postCitizens: number;
        worldTradeRoutes: number;
      };
    };
    /**
     * **Prices for the Devotion shapes of batches DV3 to DV8** (Devotion batch
     * DV9). Each arm in `value.ts` reads what it can off the board (the seat's
     * faith income, its rites, its religion, its towns and the towns that
     * follow it) and uses a knob here only for the part the board cannot say.
     *
     * Some new shapes have no knob, because the board and the older knobs
     * price them fully:
     *
     *   · the `rite` moment and the `riteStarted` tally read the seasons the
     *     seat's towns keep now, with `score.tallyForecast.riteStarted` as the
     *     floor;
     *   · the conversion moment (`townConverted`) reads the seat's record of
     *     towns abroad its faith has turned, smoothed toward
     *     `score.tallyForecast.foreignCityConverted`;
     *   · a lump pressed at a conversion (Pentecost) reads the towns within its
     *     range that do not follow the seat's religion yet;
     *   · The Double Feast reads the rites the seat's towns keep now and the
     *     blessing of the next rite they could add;
     *   · The Turning of Swords reads the seat's record of kills and the share
     *     of its enemies' towns that follow its religion;
     *   · the Sabbath reads the production of the town that would keep it.
     */
    devotion: {
      /**
       * **The Seven Councils** (`pantheonSlots` with a `pool`): the share of the
       * best belief left in that house that one slot is worth. The rest is the
       * prophet the seat must still buy, and the rungs it must fill first.
       */
      beliefSlotShare: number;
      /**
       * **Canossa** (`faithfulPeace`): how many points of strength one met rival
       * that may not declare war on this seat is worth, at the military weight and
       * the threat. The rivals are read off the board, and a seat with none gains
       * nothing. The card's share of their science and culture is priced apart.
       */
      faithfulPeace: number;
      /**
       * **The Book of Life** (`faithSpent`): the share of the faith this seat
       * makes over the horizon that it expects to spend. The faith a turn is
       * read off the seat's books, so this is only the part it banks.
       */
      faithSpentShare: number;
      /**
       * **The Rising Nave** (`frontRowTenths`): the share of a town's turns
       * whose front row is a wonder, a Cathedral or the Magnum Opus. A town
       * raising one now is read off the board; this prices the towns that are
       * not.
       */
      frontRowShare: number;
      /**
       * **The Offering Chests** (`purchaseRider` with `currency: 'faith'`): the
       * share of the faith this seat makes that it spends on the units the
       * discount reaches. The bot keeps no record of what it buys with faith,
       * so this is the stand-in.
       */
      faithUnitShare: number;
      /**
       * **The Confessors** (`followersShareSight`): points a turn for each town
       * of another empire that follows this seat's religion and so shares its
       * sight. What a hex seen is worth has no reading in this currency. The
       * Merchant Newsletters and The Resident Ambassadors read it too, for each
       * foreign town they show (`sharedSightWorth`).
       */
      followerSight: number;
      /**
       * **The Parishes** (a founding presses the founder's religion on the new
       * town): how many turns sooner a town founded devout follows the seat's
       * religion than a town the tide must turn. What a devout town is worth a
       * turn is read off the board.
       */
      parishTurns: number;
      /**
       * **The Anchorites and The Abbeys** (`chargePrice`,
       * `apostlesPlantHolySites`): further holy sites a seat plants over the
       * horizon, at most. The towns that hold no holy site yet are read off the
       * board, and the seat plants no more sites than that.
       */
      sitesOverHorizon: number;
      /**
       * **The Interdict** (`workInterdict`): points for each met rival raising
       * the Magnum Opus in a town that follows this seat's religion, whose
       * work the rule stops. Circumvallation's `score.dominion.siegeProductionBlock`,
       * one rule over.
       */
      workInterdict: number;
    };
    /**
     * **Prices for the Magisterial shapes of batches MG4 to MG16** (Magisterial
     * batch MG17). Each arm in `value.ts` reads what it can off the board (the
     * seat's culture and its drafting pace, the government ladder, its great
     * people and their works, its wonders and the towns raising them) and uses
     * a knob here only for the part the board cannot say.
     *
     * Most new shapes have no knob, because the board and the older knobs
     * price them fully:
     *
     *   · the counts of Orders held, of decks and of Doctrines held grow at the
     *     seat's drafting pace (its culture over the price of each hand) and at
     *     the government ladder's pace;
     *   · a government adopted, a great person spent and the hand's price are
     *     read off the ladder, the seat's renown pace and the price of its
     *     next hand;
     *   · a free hand, a wider hand, The Open Door and a foreign card are
     *     priced at the culture a hand costs, at culture's price;
     *   · The Immortals reads the legacies the seat holds, The Mixed
     *     Constitution the cards it holds, The Universal Genius the acts its
     *     people would add, and The Custodians the units standing on works;
     *   · a Doctrine offer reads the Doctrines the seat could be offered;
     *   · `score.tallyForecast.wonderCompleted` is the cautious default for a
     *     wonder this seat completes.
     */
    magisterial: {
      /**
       * **The towns not raising a wonder now** (`wonderProduction`, The Envious
       * Eye): the share of a town's turns whose front row is a world wonder or
       * the Magnum Opus. A town raising one now is read off the board.
       */
      wonderFrontShare: number;
      /**
       * **The Envious Eye** (`wonderHammersMoveOn`): the share of the
       * production this seat puts into wonders that a rival's completion takes
       * from it. The board does not say what a rival is raising.
       */
      lostRaceShare: number;
      /**
       * **A hex a card claims** (The Landmark Bounds, Commission: The Paradise
       * Garden, The Pull of the Masters): the share of the claimed hex's own
       * yield the seat collects. A town works only part of its land, so a new
       * hex pays only part of the time.
       */
      claimedHexShare: number;
      /**
       * **The Opus not yet begun** (The Last Commission's `whileRaisingOpus`,
       * The Bulwark of Marvels): the share of the horizon this seat raises the
       * Magnum Opus in a town, when it may raise it but no town does yet. A
       * town raising it now counts in full.
       */
      workFundingShare: number;
      /**
       * **Commission: The Paradise Garden's pace**: the share of this seat's
       * new great-person works that it lays beside one of its works. The bot
       * does not choose a work's hex for its neighbours.
       */
      workBesideShare: number;
      /** What the second card of an Order hand is worth, as a share of the hand (The Estates General). */
      secondPickShare: number;
    };
    /**
     * **The citizen levy** (the bot levy batch, the user's answer of
     * 2026-10-23 to question 2 of `docs/plans/expansionist-themes-triage.md`).
     * A levy is the `levyCitizen` command: a town spends a citizen on what a
     * seated card lets it buy. It is not the standing army that
     * `military.levyCapMultiple` and `levyReading` call the levy.
     *
     * Whether one levy is worth taking is read off the board and the sheet's
     * other weights (`explainCitizenLevy`, `value.ts`), with no knob. These
     * two say how often the bot expects to levy and to retire a soldier, for
     * the prices of the levy cards.
     */
    citizenLevy: {
      /**
       * **How often a town levies, before the seat has a record.** Of the
       * chances a town has to levy (one in each waiting period,
       * `rules.cities.levy.everyTurns`), the share this seat expects to take
       * while it holds a card that grants a levy. The seat's own record of
       * citizens levied takes over as the game goes on (`smoothedRate`).
       */
      priorShare: number;
      /**
       * **How many levied soldiers come home.** The share of the soldiers a
       * levy raises that this seat expects to retire in one of its towns
       * once the need that raised them has passed. It prices the citizen
       * Veteran Colonies gives for a retired soldier.
       */
      retireShare: number;
    };
  };
  /** What "an enemy is near my towns" means, and what it is worth. */
  threat: {
    /** Hexes from one of this empire's towns that counts as near. */
    radius: number;
    /** Added to a soldier's value per threat, in the one currency. */
    militaryBonus: number;
    /** Added to a soldier's value when its town stands ungarrisoned. */
    garrisonValue: number;
    /** Extra soldiers wanted per threat, over the standing army cap. */
    extraArmyPerThreat: number;
    /** How much a threat multiplies a unit unlock when picking a research goal. */
    techMilitaryFactor: number;
    /**
     * **What the seat has actually SIGHTED, as an appetite for soldiers**
     * (ruled 2026-09-04: *"there should also be some prioritization around
     * units based on the number of sighted camps/barbarian units"*).
     *
     * `extraArmyPerThreat` above is the *adjacency* reading — an enemy column
     * standing next to a town, which is an emergency. These two are the wider
     * one: the wild's camps this seat has charted and the hostile pieces it can
     * see right now, anywhere on its map. They add to the wanted army rather
     * than replacing anything, because "a raider is at my gate" and "there are
     * four camps in my hills" are two different sentences and an empire that
     * only answered the first would be an empire that never raises a levy until
     * it is too late.
     *
     * Both are *fractions of a soldier* on purpose: two camps is one more
     * warrior, and a knob a tuner can move without the appetite jumping by a
     * whole piece. `sightedArmyCap` is the ceiling on the pair together — a
     * scout that lit up half a continent must not talk this empire into
     * twenty soldiers.
     *
     * The reading itself is seat-scoped and is the whole point: see
     * `sightedThreat` in `bot.ts`.
     */
    armyPerSightedCamp: number;
    armyPerSightedHostile: number;
    sightedArmyCap: number;
    /**
     * **How much a peaceful neighbour's soldier counts in the threat count**
     * (batch BP1, `docs/flags.md` (ooooooo) P1). The wild's pieces and the pieces
     * of an empire at war with this seat count as one each. A piece of an empire
     * at peace counts as this share times that empire's lean toward a war on
     * this seat (`declarationLean`, `diplomacy.ts`), which runs from 0 to 1.
     * Nought makes a peaceful army count for nothing, which is what the levy's
     * own reading (`sightedThreat`) has always done.
     */
    peaceShare: number;
    /**
     * **Hexes from a town at which a hostile piece puts the town under attack**
     * (batch BP1, P2). A town under attack, or a war with another empire, lifts
     * the limit on how many soldiers the seat trains past what its gold can pay
     * for (`armySupport`). It is narrower than `radius` on purpose: the wild's
     * pieces wander inside four hexes of some town most turns, and a limit that
     * any passing raider lifted would not be a limit.
     */
    underAttackRadius: number;
  };
  /** The beeline: how far ahead a goal may sit, and what its gifts are worth. */
  research: {
    /** Nodes a goal's prerequisite closure may hold before it is too far. */
    goalHorizon: number;
    /** What one unlocked ability (embarkation) is worth. */
    abilityValue: number;
    /**
     * **How many turns of renown income the great-person gate is priced on**
     * (bot pass 3, batch BP2; `docs/flags.md` (ooooooo) P3).
     *
     * The ability that lets renown call great people (`ancestorRites`) is
     * worth the great people the seat would call in this many turns once it
     * holds it: its banked renown plus this many turns of its renown income,
     * walked up the price ladder (`renownThreshold`). Each person is priced as
     * the bot's offer arm prices a name, its act and its legacy, averaged over
     * the next offer's bag (`expectedGreatPersonWorth`, `value.ts`).
     * `abilityValue` stays the floor, so a seat with no great person in reach
     * values the gate as it always did (`greatPersonGateTerm`, `chain.ts`).
     * Nought counts only the renown banked now.
     */
    greatPersonTurns: number;
    /**
     * **A held charter's technology is researched within this many turns** (bot
     * pass 3, batch BP7; `docs/flags.md` (ooooooo) B10). A seat that holds a
     * charter and has not learnt its technology takes it as its research goal
     * as soon as the road to it can be learnt in this many turns at its science
     * rate (`charterDeadline`, `bot.ts`). A fixed behaviour rather than a price:
     * the audit found 12 of 16 held charter technologies never researched, and
     * a card drafted and never used is the worse result.
     */
    charterTurns: number;
    /**
     * How many short roads the beeline compares with its best goal, to see whether
     * one of them should come first (`firstOnTheWay`, `bot.ts`). The technology
     * under way is compared as well. Nought compares nothing.
     */
    orderChecks: number;
    /**
     * **What crossing into the next age is worth, read off the seat's own
     * luxuries** (the user, 2026-09-15, `docs/flags.md` (zzzzz) (i): *"valuing
     * entering age 3 with the value of all the luxury resources they have"*).
     *
     * Not a flat figure. Every luxury row carries a second tier that switches on
     * at an age (`ResourceEffect.fromAge`, `docs/luxuries.md` — silver and
     * gold's `perCopy` Æra III among them), and an empire holding six such seams
     * is handed six signatures the turn its first Æra III node lands, where an
     * empire holding none is handed nothing. So the first node of a road that
     * lifts this seat's `highestAge` carries the priced worth of every held
     * luxury effect gated on the age it enters (`ageEntryTerm`, `chain.ts`),
     * **scaled by this row** — nought is today's play, one is the tiers at
     * their face value — and a seat with no such luxury wants the crossing
     * only for the flat per-node worth every technology carries (`techByAge`).
     */
    ageEntryValue: number;
    /**
     * **The Opus door's own worth while the race is shut** (E1a,
     * `docs/plans/bot-evolution.md` §2.3). The node that opens the great work for
     * the world earns nothing in the chain for being the door — it is worth
     * its unlocks and its bead like any other — so a seat with a full rod and
     * no door has no term pulling it toward the one node that matters. This is
     * that term, printed on the door node (`gatingTech` of the Opus row) while
     * nobody in the world holds it (`opusOpen`); once the race is open the bead
     * chain's own clock takes over. Nought is today's play.
     */
    doorValue: number;
    /**
     * **What the improvements a node opens are worth, as a share of the
     * improvement plan's own figures** (the user's ruling of 2026-11-26,
     * `docs/flags.md`, "The bots' technology valuation").
     *
     * A node that lets a Worker build a new improvement (a Plantation, a Camp,
     * a Mine) is worth what those improvements would add to the hexes of this
     * empire's land, each priced as the worker's plan prices it and discounted
     * at the turn the node lands and a Worker could build it (`openedGroundFor`,
     * `plan.ts`; `groundSteps`, `chain.ts`). One is the plan's figures as they
     * stand. **Nought shuts it off**, which makes it an arena A/B.
     */
    groundWeight: number;
    /**
     * **`projectValue` is retired** (batch X12). A flat ten a conversion stood
     * in for a reading the bot already had: `explainProjectRow` is what the
     * build arm scores a project by, and since that fold prices the payout as
     * the **lump** it is, the node's gift is that fold at the node's own landing
     * (`readNodeGifts`, `chain.ts`). One reading of a project's row, and no
     * number in the sheet for a thing the data file already prices.
     */
  };
  /**
   * The early-game appetite for gods — design addendum 5.
   *
   * It used to be two lowered faith thresholds; it is now **one worth**, and the
   * faith book does the rest. A seat with no pantheon prices the first god at
   * `prophetTechValue` and a seat with no religion prices the first prophet
   * there too, so both ride to the top of the book on their own arithmetic
   * rather than on a threshold that had been lowered for them. See
   * `faithPlan` (`wants.ts`).
   */
  religion: {
    /**
     * What the node that unlocks the prophet is worth to a seat that holds a god
     * and no religion — the **beeline's** half of the appetite.
     *
     * Without it the arena's story was exact and absurd: both seats consecrated
     * a pantheon by t60, then banked faith for eighty turns (one reached 820)
     * because the prophet's gate is a technology the goal scorer never wanted,
     * and no empire in the world founded a faith. It is large on purpose — it
     * has to outrank a whole age's worth of ordinary nodes for the few turns it
     * applies — and it switches itself off the moment a religion exists, which
     * is what `ValueContext.faithAppetite` is.
     *
     * **It is now the faith book's price for the thing itself as well** (batch
     * 1): the first god and the first prophet are both worth this to a seat
     * that lacks them, which is what makes faith dear in exactly the window the
     * beeline is already leaning toward the node. One number for one appetite,
     * rather than a worth here and two thresholds elsewhere.
     *
     * **It is the founding's *floor* since batch H12**, not its whole price: the
     * faith book now reads what founding a religion would actually pay this
     * empire (`explainFounding` — the stones, the rungs, the trickle) and the
     * appetite stands under that reading rather than in place of it. What the
     * knob still *is*, exactly, is the design addendum: how badly a seat with a
     * god and no faith wants the door open at all.
     */
    prophetTechValue: number;
    /**
     * **What share of the foreign towns inside a holy site's reach this bot
     * expects actually to follow it** — the tide, as one number (batch H12).
     *
     * The founder's trickle pays per *following* foreign city, and nothing on a
     * board with no religion on it can say how many of the neighbours a faith
     * founded today would end up converting: the tide is a race between two
     * empires' sites, their temples halve what reaches them, and a town that
     * follows this year may not next. What the bot *can* count is the reach —
     * the foreign towns inside `rules.religion.siteRange` of one of its own,
     * through its own fog — and this is the share of that count the trickle is
     * priced on.
     *
     * At a half it says *some of your neighbours, not all of them*, which is
     * what two hundred turns of the arena look like. Zero withdraws the trickle
     * from the prophet's price entirely (the stones and the rungs still stand);
     * one is an empire that expects to convert the world.
     */
    tideShare: number;
    /**
     * **What one more citizen of this seat's religion is worth**, in points a
     * turn (the user, 2026-12-28: *"the bot should also have some intrinsic value
     * for spreading its religion"*). It prices a mission and a purge
     * (`missions.ts`), on top of what the mission pays. At zero the bot opens a
     * mission only for its pay.
     */
    spreadValue: number;
  };
  /** When the bot Reforms: once it has bought this many Order hands in its tier. */
  reform: {
    cardsPerTier: number;
  };
  /** The age estimate and observed-growth weight used for milestone choices. */
  wager: {
    ageTurns: number;
    driftWeight: number;
  };
  /**
   * **The floors the bot will not push its meters under** (the user,
   * 2026-09-15, `docs/flags.md` (zzzzz) (iii): *"making sure it respects the
   * boundaries for happiness and authority"*).
   *
   * Today both meters are prices only — `weights.happiness` and
   * `weights.authority`, ridden up the band as the meter runs short — and a
   * price is an argument a large enough payoff always wins. These are not
   * prices: a next town whose founding cost would leave the meter under the
   * floor is **refused** in the expansion chain (`nextTownChain`), and a blow
   * that would take a town whose writ would sink the meter under the floor is
   * refused in the field (`favourableBlow`). Read in points of the meter, as
   * the meter panel prints them.
   *
   * **`-999` is "no floor"**, the `war.declareThresholdPeaceful` sentinel one
   * block over: a floor has to sit somewhere on the meter's own scale, and no
   * meter in this game reads that low, so the shipped sheet refuses nothing and
   * plays exactly as it did — which is what makes each an arena A/B rather than
   * a rule. Nought is a real floor (never go under), not a switch.
   */
  meters: {
    happinessFloor: number;
    authorityFloor: number;
  };
  /**
   * **What a town nobody controls decides for itself** (batch PP1,
   * `docs/flags.md` (qqq)) — one number, and it is the price of changing a
   * puppet's mind.
   *
   * A puppet's *taste* is `puppetProfile`, a persona-shaped override folded over
   * whichever persona the seat plays. This block is the other half and it is not
   * a taste at all: it is how much better a building has to look than the
   * conversion a puppet is already running before the empire spends a turn's
   * hammers turning the town around. So it is a knob of its own rather than a
   * fifth weight — a weight says what a voice is worth, and this says when a
   * decision already taken stops being the decision.
   */
  puppet: {
    /**
     * **The puppet's switching margin**, as a *fraction* of the conversion's own
     * score — 0.1 is "a tenth better, or the tithe keeps running".
     *
     * `priorities.switchMargin` is the empire-scale version of the same idea and
     * it *multiplies* (1.1); this one adds, and the difference is deliberate. The
     * incumbent here can be worth a **negative** number of turns — a conversion
     * in a bleeding empire often is — and a multiplication makes a negative
     * incumbent *easier* to displace, which is the right reading for a beeline
     * (a plan that has turned sour should be dropped) and the wrong one for a
     * town that is quietly minting coin. The margin is taken off the incumbent's
     * **magnitude**, so it always makes the standing decision harder to unseat,
     * whichever side of zero it sits on.
     *
     * **Nought shuts the margin off**, which makes it an arena A/B rather than a
     * rule: a sheet with `switchMargin: 0` re-decides on the bare argmax.
     */
    switchMargin: number;
    /**
     * **What the hammers already spent are worth to a re-decision** (batch S2,
     * schema 111, `docs/flags.md` (www)) — a share added to `switchMargin`, in
     * proportion to how far through the front row the town already is.
     *
     * Since progress is kept with the thing it was spent on, a switch parks the
     * basket rather than burning it; what it really costs is that the town stops
     * working on something it is part of the way through. So the defence rises
     * with the progress: a whole row of it is worth this much extra margin, none
     * of it is worth nothing.
     *
     * Read by both halves of one question — the puppet's own re-decision and the
     * driver's project-idle pass — so a town nobody controls and a town whose
     * queue has stalled on a conversion cannot disagree about what a half-paid
     * row is worth. **Nought shuts it off**, which makes it an arena A/B rather
     * than a rule.
     */
    strandWeight: number;
  };
}

// --- personas ---------------------------------------------------------------

/**
 * A **sparse deep-override of the whole configuration**: every key optional, at
 * every depth, and an array or a scalar replaces rather than merges.
 *
 * Sparse is the whole point. A persona that had to restate the config would be
 * five copies of one file drifting apart the first time a knob was retuned; this
 * way `tall` says *a steep falloff, city weight eighty, hold the citizens dear*
 * and inherits every other opinion the balanced seat has, including the ones
 * added after it was written.
 *
 * An **array replaces wholesale** because the arrays here are the age-banded
 * weight rows, and half a row is not a weight table. A scalar replaces for the
 * obvious reason. Only a plain object merges.
 */
export type PersonaOverride = DeepPartial<AiConfig>;

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

/** The JSON as it is on disk: the balanced config, plus the two override sheets. */
interface AiData extends AiConfig {
  personas: Record<string, PersonaOverride>;
  puppetProfile: PersonaOverride;
}

const DATA = aiJson as unknown as AiData;

const { personas: PERSONAS, puppetProfile: PUPPET, ...BASE } = DATA;

/**
 * The balanced configuration — what a seat with no persona plays, and the base
 * every persona is a sparse override of.
 *
 * It is `BASE` rather than the raw import so that the `personas` sheet is not
 * hanging off the object every appraisal reads: a config is a page of numbers,
 * and a page of numbers carrying four other pages of numbers is a shape
 * somebody would eventually read the wrong one out of.
 *
 * `bot.ts` re-exports it, so every existing reader keeps its import site.
 */
export const AI: AiConfig = BASE as AiConfig;

/**
 * The sheet the arena page is currently trying, and `AI` with it folded in.
 *
 * `TUNED` is `AI` **by identity** while nothing is installed, which is what makes
 * the untuned path byte-identical to the one that existed before the seam: every
 * `aiConfigFor` below returns the very object it used to. See `setAiTuning`.
 */
let TUNING: PersonaOverride | null = null;
let TUNED: AiConfig = AI;

/**
 * **The sheets one seat each is trying** (batch 7), and the merged base each of
 * them reads — `TUNED` with that seat's sheet folded over it.
 *
 * Empty in every game the product plays; the grid search fills it with one entry
 * so that a candidate and the default can sit at one table. A seat with no entry
 * reads `TUNED` **by identity**, which is what keeps the untuned path the path
 * that existed before this map did.
 */
const SEATS = new Map<number, { sheet: PersonaOverride; afterPersona: boolean }>();
const SEAT_BASES = new Map<number, AiConfig>();

/** The base one seat's persona is merged over: the page's sheet, plus the seat's. */
function seatBase(playerId?: number): AiConfig {
  if (playerId === undefined || SEATS.size === 0) return TUNED;
  const sheet = SEATS.get(playerId);
  if (sheet === undefined) return TUNED;
  const held = SEAT_BASES.get(playerId);
  if (held !== undefined) return held;
  const merged = deepMerge(TUNED, sheet.sheet);
  SEAT_BASES.set(playerId, merged);
  return merged;
}

/** The seat half of a memo key. Empty unless this seat has a sheet of its own. */
function seatKey(playerId?: number): string {
  if (playerId === undefined || !SEATS.has(playerId)) return '';
  return String(playerId);
}

function clearMemos(): void {
  SEAT_BASES.clear();
  MERGED.clear();
  PUPPETS.clear();
}

/** What a seat with nothing said about it plays as. */
export const DEFAULT_PERSONA = 'balanced';

/**
 * Every persona the sheet declares, in file order — which is data order and
 * therefore the order a dropdown lists them in on every machine.
 */
export const PERSONA_IDS: readonly string[] = Object.keys(PERSONAS);

function isPersonaId(value: unknown): value is string {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PERSONAS, value);
}

/** A persona's name as a dropdown prints it. The id, capitalised — no second table. */
export function personaLabel(id: string): string {
  return id.length === 0 ? id : id[0]!.toUpperCase() + id.slice(1);
}

/**
 * `base` with `override` folded into it — a fresh object, nothing mutated.
 *
 * Plain objects merge key by key; arrays and scalars replace. The result keeps
 * **the base's key order**, with any key the override invents appended, which is
 * what makes a merged config's own iteration order (`weights`' bags are walked
 * rather than indexed) a fact about the data file rather than about which
 * persona is playing.
 */
function deepMerge<T>(base: T, override: unknown): T {
  if (override === undefined) return base;
  if (!isPlainObject(base) || !isPlainObject(override)) return override as T;
  const merged: Record<string, unknown> = { ...base };
  for (const key of Object.keys(override)) {
    merged[key] = deepMerge((base as Record<string, unknown>)[key], override[key]);
  }
  return merged as T;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The configuration one seat appraises with — **memoised**, because two seats
 * with two personas ask for theirs on every candidate of every decision.
 *
 * The cache is a pure function's table, not state: `aiConfigFor('tall')` is the
 * same object every time in a process and the same *numbers* in every process,
 * so nothing about a replay turns on whether it was warm. An unknown persona
 * falls back to balanced rather than throwing — a save from a build that knew a
 * persona this one does not must still replay, and a persona drives the bot
 * rather than the reducer, so the fallback costs a replay nothing.
 *
 * The key is `seat|persona`, where the seat half is empty for every reader that
 * names no seat and for every seat with no sheet of its own — so a game nobody
 * has tuned per seat has exactly the keys it had before the per-seat seam
 * existed, and the whole table is still one pure function's.
 */
const MERGED = new Map<string, AiConfig>();

/**
 * @param persona the seat's persona, from `PlayerSpec.persona`.
 * @param playerId the seat asking, when the caller knows it. It is only ever
 *   consulted for a **per-seat tuning sheet** (`setAiTuning(sheet, {playerId})`,
 *   the grid search's door); a seat nobody has tuned answers exactly as it does
 *   without the argument, by identity.
 */
export function aiConfigFor(persona?: string, playerId?: number): AiConfig {
  const base = seatBase(playerId);
  if (persona === undefined || persona === DEFAULT_PERSONA || !isPersonaId(persona)) return base;
  const key = `${seatKey(playerId)}|${persona}`;
  const held = MERGED.get(key);
  if (held !== undefined) return held;
  const seat = playerId === undefined ? undefined : SEATS.get(playerId);
  const merged = seat?.afterPersona
    ? deepMerge(deepMerge(TUNED, PERSONAS[persona]), seat.sheet)
    : deepMerge(base, PERSONAS[persona]);
  MERGED.set(key, merged);
  return merged;
}

/**
 * **The puppet's sheet**: this seat's own configuration with the puppet profile
 * folded over the top of it (ruled 2026-09-03, `docs/flags.md`).
 *
 * A puppet builds what the seat's own appraisal picks — that is the ruling — so
 * it is emphatically *not* a sixth persona: a warmonger's puppet is still a
 * warmonger's town, and the profile only leans it toward coin. It is a
 * persona-shaped override applied on top of the seat's persona for that one
 * city's `chooseProduction`, which is exactly the shape `PersonaOverride`
 * already is, so there is one merge in this file and not two.
 *
 * What the profile cannot say is *never a wonder, never a settler, never a
 * unit*: those are feasibility rather than preference (`buildCandidates`' own
 * distinction), read off the rows' markers in the policy. A weight can only ever
 * make something less attractive, and "an uncontrollable town does not raise
 * armies" is not a matter of degree.
 *
 * Memoised on the persona's key like every other merged sheet, with the empty
 * string standing for the balanced seat — a pure function's table, not state.
 */
const PUPPETS = new Map<string, AiConfig>();

export function aiConfigForPuppet(persona?: string, playerId?: number): AiConfig {
  const key = `${seatKey(playerId)}|${persona !== undefined && isPersonaId(persona) ? persona : ''}`;
  const held = PUPPETS.get(key);
  if (held !== undefined) return held;
  const merged = deepMerge(aiConfigFor(persona, playerId), PUPPET);
  PUPPETS.set(key, merged);
  return merged;
}

// --- the tuning seam ---------------------------------------------------------

/**
 * **What the arena page is trying instead of `data/ai.json`** — one sheet, folded
 * under every persona, installed for the length of a run and never serialised.
 *
 * Why a module-level install rather than a parameter on `driveBots`
 * ----------------------------------------------------------------
 * The configuration is not read by the driver. It is read by the *appraisal*, at
 * the bottom of a call graph five modules deep (`aiFor` in `bot.ts`,
 * `ValueContext.ai` in `value.ts`, the plan, the diplomacy), and every one of
 * those readers takes it through `aiConfigFor` here. Threading an override from
 * `driveBots` would mean adding a parameter to every scoring function in
 * `src/ai/` for the benefit of one dev page — the seam has to be where the
 * *reading* is, and the reading is this file's two functions.
 *
 * Why swapping this global is safe, when the file's own docblock says nothing
 * anywhere swaps one
 * ------------------------------------------------------------------------
 * That rule is about **per-seat** configuration: two seats appraise inside one
 * turn, and whichever asked last must not be able to change what the other
 * decided. This is the opposite shape and keeps that promise intact — it is a
 * page-level dial that is *constant for a whole run*, applied identically to
 * every seat, and folded **under** the personas, so the per-seat differences are
 * still the persona sheets and still resolve independently. The arena runs each
 * game in its own Web Worker, which is its own module instance, so two runs with
 * two sheets never share this variable at all.
 *
 * Three properties keep it out of the game's way:
 *
 *   · **Untuned is identity.** With nothing installed `TUNED` *is* `AI`, so
 *     `aiConfigFor(undefined) === AI` exactly as before (pinned by
 *     `test/sim/aiPersona.test.ts`), and a run without a sheet replays
 *     byte-for-byte.
 *   · **It never reaches a save.** A save is `{config, log}`; a sheet is neither.
 *     A tuned bot emits different commands, and *those* are in the log — so the
 *     game a tuned run produced still replays from its own log on a build that
 *     never heard of the sheet, exactly as a persona does.
 *   · **The memo tables are the same pure function's table.** Both are cleared
 *     when the sheet changes, so `aiConfigFor('tall')` is never a stale merge.
 *
 * **Per seat, since batch 7** (`{ playerId }`)
 * --------------------------------------------
 * The grid search (`scripts/gridSearch.ts`) asks a question the page-level dial
 * cannot: *is this sheet better than the file?* — which needs one seat playing
 * the candidate and another playing the default **in the same game**, mirrored
 * across two games so the map cannot be the answer. So a sheet may name a seat,
 * and then it is folded for that seat only, over the global sheet and **under**
 * the persona, in that order: the file, what the page is trying, what this seat
 * is trying, what this seat's persona says.
 *
 * That is emphatically not the swap the file's docblock forbids. The forbidden
 * shape is one variable that *changes* between two seats' readings inside a turn;
 * this is a **table keyed by seat**, installed before the run and constant
 * through it, so every seat's answer is a function of the seat and of nothing
 * else. It is a persona nobody had to name in the roster, and it inherits every
 * property the global sheet has: never serialised, never in a save, and identity
 * for every seat nobody tuned.
 */
export function setAiTuning(sheet: PersonaOverride | null, options: TuningScope = {}): void {
  const live = sheet !== null && Object.keys(sheet).length > 0 ? sheet : null;
  if (options.playerId === undefined) {
    TUNING = live;
    TUNED = live === null ? AI : deepMerge(BASE as AiConfig, live);
  } else if (live === null) {
    SEATS.delete(options.playerId);
  } else {
    SEATS.set(options.playerId, { sheet: live, afterPersona: options.afterPersona === true });
  }
  clearMemos();
}

/** Which seat a sheet is for. Absent is the page-level dial every seat reads. */
interface TuningScope {
  playerId?: number;
  /** A named Arena opponent can try a value its persona normally sets. */
  afterPersona?: boolean;
}

/**
 * The installed sheet, or `null` — which is what "the data file, untouched" is.
 * With a `playerId`, that seat's own sheet rather than the page's.
 */
export function aiTuning(options: TuningScope = {}): PersonaOverride | null {
  if (options.playerId === undefined) return TUNING;
  return SEATS.get(options.playerId)?.sheet ?? null;
}

/**
 * `run` with `sheet` installed, and the previous sheet back afterwards whatever
 * happens — the scoped form, and the one an in-process caller should reach for.
 *
 * `setAiTuning` on its own is for a worker that owns its whole module instance
 * and exits when the game is over. Anything sharing a process with the rest of
 * the product (a test, a headless bench, a page that also renders a live game)
 * uses this instead, so a thrown exception cannot leave a dial turned.
 */
export function withAiTuning<T>(
  sheet: PersonaOverride | null,
  run: () => T,
  options: TuningScope = {},
): T {
  const held = aiTuning(options);
  const afterPersona = options.playerId === undefined ? undefined : SEATS.get(options.playerId)?.afterPersona;
  setAiTuning(sheet, options);
  try {
    return run();
  } finally {
    setAiTuning(held, { playerId: options.playerId, afterPersona });
  }
}

/**
 * **Every per-seat sheet off at once** — what a harness calls between two games
 * so that a seat tuned in one cannot be tuned in the next. The page-level dial is
 * untouched, because it is the *run's* and the seats are the *game's*.
 */
export function clearSeatTuning(): void {
  if (SEATS.size === 0) return;
  SEATS.clear();
  clearMemos();
}

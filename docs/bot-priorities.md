# The priority system — the bot's spec of record

The architecture every decision arm of `src/ai/` reads. The bot figures out
what things are *worth* first, and every arm folds those terms into the
explainers it already had. Long-term goals are **chains** priced over time;
currencies and constraints carry **shadow prices**; plan-keeping is greedy with
a switching margin, so commitment is emergent from sunk-cost exclusion and never
stored.

Code: `src/ai/wants.ts` (the want book and the prices) · `src/ai/value.ts` (the
appraisal) · `src/ai/aiConfig.ts` (the sheet and the personas) · `src/ai/bot.ts`
(the arms) · `src/ai/council.ts` (the arms that answer an offer, seat a card or
weigh a charter). Every knob is a leaf of `data/ai.json` and therefore appears on
`arena.html` with no page edit. The batch-by-batch measurement narrative — every
arena A/B, seed sweep and before/after profile — is
`docs/history/bot-priorities-log.md`.

## Arena tuning

The user approved the current combat policy for playtesting on 2026-11-23.
The default is `tactics.enabled: 1` and `tactics.perUnit: 1`. Each unit ranks
nearby positions and forecasts a small set of attacks. Enemy reach is reused
while its dependencies stay unchanged. The original policy remains available
through `tactics.enabled: 0`; `perUnit: 0` selects the older group planner.
The [release record](audit/bot-play-release-2026-11-23.md) lists the checks
and remaining work. Useful sacrifices are allowed; survival alone does not
decide which action is best.

The user set this rule on 2026-11-21. If a bot makes a choice about how much it values an outcome, expose that preference in `data/ai.json`. Give numeric settings a range in `data/ai.bounds.json`. The Arena builds its controls from these files. Keep command legality and the list of effects a bot understands independent of those preferences.

- `weights.science` sets the base price of science in each of the four ages. The current values are 5, 6, 6 and 6.
- `military.armyPerCity` sets how many combat units the bot aims to have per city. The base is 2. The warmonger persona sets it to 4. `weights.military` controls how much the bot values military production against other uses of a city.
- When testing a preference, use the same map, starting seat and opponents for both builds. Record the official score, research count and column, culture drafts, each yield rate and city captures. Keep separate seeds for checking the result after choosing a setting.
- If a study changes the rules for human towns, test it separately from the bot settings.

## The turn's bot step: plans on a frozen board

Since bot batch BP16, stage C1 (`docs/flags.md`, "Bots after BP16 stage B",
item 3), the bot seats do not take their turns one after another on the live
board. The game, arena, and spectator use `runBotTurn` in `src/ai/driver.ts`.
The game and arena prepare all seat plans before the first dispatch. The
spectator prepares a seat when its turn comes and pauses after each dispatch.
It shows the original scores and the command sent to the real board.

1. **Freeze.** At the start of the bot step the board is copied once
   (`freezeBoard`). The muster roll's mark for the turn is written on the real
   state at that moment.
2. **Plan.** Each bot seat runs its whole sitting (the order below) on its own
   copy of the frozen board, applying its own commands to its copy as it goes.
   The result is the seat's **plan**: its accepted commands, in order, without
   the End Turn. No seat sees what another seat does this turn, as hard rule 3
   says turns are simultaneous.
3. **Apply.** The plans are put to the real game in seat order
   (`realPlayers`), one command at a time through `dispatch`. A seat that an
   earlier seat knocked out is skipped. A command a seat's copy handed a new id
   (a town founded, a unit bought) gets the real state's id, and the seat's
   later commands are rewritten to name it.
4. **Cut.** A plan stops at the first command that the real board refuses (a
   hex now taken, a target gone, a paper withdrawn), or that would not mean
   what it meant on the copy: a new id with no mapping, a different count of
   new ids, a choice from an offer that is not the offer the copy held, or a
   great person another seat called first. The seat then finishes its turn with
   a live sitting on the real board. It resumes with the remaining command budget
   in `resumedSitting`. It keeps the orders already given, the pieces and towns
   already checked, and the research changes already used. It reopens spending
   once because it reads new purchase priorities from the live board. All other
   phases keep their previous status.
5. **Memories.** The seat's focus choices return to the real state through
   `mergeSeatMemory`. War losses come from the saved state and need no bot memory.
6. **End Turn.** A plan that ran to its end sends the seat's End Turn and asks
   nothing more.

What changes in play: a seat answers a paper another bot sent this turn on its
next turn, and acts on a war declared on it this turn on its next turn, unless
its plan was cut. A paper a person sends is on the frozen board, so it is
answered in the same turn. Stage C2 makes the plans in parallel workers; the
plans, and so the log, are the same.

Measured on five seeds to turn 100 (`docs/plans/performance-pass-2026-11-06.md`,
"Stage C"): 4.8% of plans are cut (55 by a refusal and 87 by a different offer
in 3,000 seat-turns), 5.4% of planned commands are dropped and about as many
are sent by the live sittings, and no yield is worse clear of chance. Towns
fell 10% on four seeds of five, not clear of chance.

## The order of a sitting

A **sitting** is one bot seat's turn: a run of decisions, one command each,
until the seat has nothing more it wants and the driver sends its End Turn.
Since stage C1 a sitting runs on the seat's copy of the frozen board (the
section above), and on the live board only after a cut.
Since bot batch BP16 (stage B; `docs/flags.md`, the bullet "The bot's turn in
phases") a sitting runs in this order (`phasedDecision`, `bot.ts`;
`sittingPhases.ts`):

A **phase** is a group of arms asked at every decision until it has nothing
more to do; then it is closed for the sitting.

1. **The first two phases**, before the board:
   - **Diplomacy**: papers put to the seat, peace, a raze, a declaration, a
     swap. It is first of the board's business, so a war declared now is a war
     this turn's soldiers act on.
   - **Spending**: arrears first (a seat under water stops a wage before it
     buys), then the gold, faith and culture banks and the contributions.
2. **The loop**, asked at every decision, because one piece's move changes the
   next piece's best move: the turn's first blocker (an offer on the empire, an
   idle piece, an idle cart, a town with an empty queue, with a sleeping worker
   asked before a town chooses its build, an empty research plan), then a
   sleeping worker, the escorts, the guards, a sleeping settler, the campaign's
   dug-in pieces, the hunt's, and the marches asked again. Each of these asks a
   piece at most once a turn, except the campaign's stay answer.
3. **The last three phases**, once the loop has nothing:
   - **Research**: a seat with no plan chooses one, and the beeline is re-aimed
     (at most `driver.reaimsPerTurn` times).
   - **The council**: an offer on the empire (a discovery, an Order or
     Doctrine draft, a belief, a great person), the wager, the census, a banked
     charter, a levy, an Order into an empty chair, a better arrangement.
   - **Housekeeping**: a trade route ended for a better one, a surplus soldier
     retired, a town idling on a conversion, and each town's focus. The focus waits while a town of the
     seat has no build, because a focus is chosen for a build.
   After a last phase answers, the next decision asks the loop again first: a
   card seated or a town pointed can change what a piece would do.
4. **The end.** When the loop and every open phase have nothing, the sitting
   ends. The closed phases are not asked again.

**Why three phases come after the loop.** The first shape built asked all five
phases before the loop, in the order research, diplomacy, council, spending,
housekeeping. On the five stored seeds to turn 100 it lowered production by 26%
and the improvements laid by 8%, both on every seed. Asking research and the
council after the loop, where the order before the phases asked them, brought
both back to stage A's level (the section "BP16" of
`docs/plans/performance-pass-2026-11-06.md`, stage B, part 3).

Part of that loss was a fault, not the order: the memos on the sitting's
context keep the value their first reader took, so the arm that asks first sets
the prices later arms read (bot batch BP16b-fix). With every memo read afresh
after each command, all five phases before the loop still lowered production
by 16% on four seeds of five against this order, and the improvements by 6%,
neither clear of chance on five seeds. So the order stays: research and the
council choose after the loop has moved the board (the section "BP16b-fix" of
the same plan).

**The memos on a sitting's context can be stale** (bot batch BP16b-fix, found
and measured, not shipped). A memo keeps the value its first reader took for
the whole sitting, though the board moves: about 0.9% of kept reads differed
from a fresh reading (3,585 of 405,448, seeds 42 and 999 to turn 100). Making
every memo exact (each kept for one stamp of the economy clock) gave the same
games as fresh readings, and cost 5% to 8% of a late turn; it is kept as a
speed trade for now.

**The events.** A closed phase opens again only when one of these has happened
since the seat's last decision. Each is a difference in the seat's own board
between two decisions, so it is raised by the seat's own accepted command.

| Event | What changed | Opens again |
|---|---|---|
| `purse` | the seat's gold, faith or culture | spending |
| `copies` | the luxury copies the seat holds | diplomacy |

The last three phases need no event: they are asked after the loop, so what the
loop changes (a town's build, an Order drafted) is on the board before they
first read it. A blocker (an offer, an empty queue, an empty research plan) is
answered by the loop whatever the phases say, so a seat cannot end its turn
owing one.

**What waits a turn.** At the end of each sitting a check mode
(`setSittingEndCheck`) asks the old full pass on a copy of the sitting. Over
the five stored seeds to turn 100 (3,000 sittings) it would still have sent 3
orders, which now wait for the seat's next sitting: 2 declarations of war
(after the seat bought soldiers or moved them in the sitting) and 1 disband.

A caller with no sitting (a test asking one question, a puppet's pick) is asked
every arm in the old order (`theOldPass`).

## Principles

1. **Greedy with a margin.** Each template keeps its best chain; a challenger
   displaces the incumbent only by beating it by `priorities.switchMargin`
   (1.10). Sunk costs are excluded, so a half-executed chain's remaining worth
   rises as it is paid — incumbency is arithmetic, not memory. Plans flip on
   genuinely large events (a draft, a war, an age) and on nothing else, by
   construction.
2. **A portfolio, not a plan.** The empire runs several chains at once (tech +
   expansion + faith…). They compete only at shared bottlenecks, and the shadow
   prices are the arbitration layer.
3. **No stored goal state.** Everything derives from `GameState` per turn — the
   research queue, the standing buildings and the half-paid chains ARE the
   memory. Determinism holds trivially; replays are unaffected.
4. **Short-term stays local.** Unit tactics (heal, screen, ranged-first), tile
   workings and route picks keep their arm-local scoring; they feel the system
   only through prices.
5. **Everything prints.** Every chain, price and term lands in the candidates'
   folds — `spectate.html` and the arena show the book, and the fold IS the
   computation (`foldTerms(terms) === score`, strict equality, pinned).

## The formula

```
worth(chain) = payoff_rate × max(0, H − delay) + lump_payoffs − Σ_c invest_c × price_c
```

- `H` = the turns the game has left (`planTurns`): `score.gameTurns` (120) less the
  turn now, and never under `priorities.horizonFloor` (10).
- `delay` = turns until the chain starts paying: beakers ÷ science rate + build
  turns + walk turns + wait-for-meter turns, per template.
- `invest_c` = remaining spend in currency `c` (hammers, gold, faith, beakers)
  priced at that currency's **current** shadow price — so an expensive chain is
  cheap to an empire whose hammers are idle and dear to one whose hammers are
  contested.
- Fractions and estimates throughout: an appraisal is an estimate, not a payout.

## Shadow prices

```
price(c) = clamp( max over wants of marginal_worth_per_unit(c),
                  weights[c] × bandLow, weights[c] × bandHigh )
```

- Computed per seat per turn from the want book. The age-banded `weights` table
  is the **prior and the band anchor**, never the live value.
- `priorities.priceBandLow` 0.5 · `priorities.priceBandHigh` 3.0 — damping
  against oscillation; a price is a dial the board turns within a band the
  designer set.
- Priced: the currencies (gold, faith) and the constraints (authority,
  happiness, hammers-per-town), all in the same shape.
- A live founder chain over a thin faith rate ⇒ faith's price rides its ceiling;
  an empire with nothing left to buy ⇒ the floor. Both pinned as tests.
- The citizen focus tables price hammers, gained or given up, at the price the
  empire would have with every town on the balanced sheet
  (`balancedHammerPrice`, `gainedHammerTerm`, `bot.ts`). The live price depends
  on the sheet a town stands on, so a table read that way moved a town back
  and forth between two sheets (found 2026-12-20 by `aiEndCheckLoops.test.ts`).
- The tree waits for a city project's hammers: a node's project is discounted
  over the node's landing and the middling town's turns to raise it
  (`NodeGifts.raised`, `chain.ts`), as a building's copy is. Before
  2026-12-20 it was paid on the turn the node landed.

## The templates

- **The purchasing plan** (gold): a ranked want book — purchasable rows (through
  the simulation's own `explainPurchaseCost`/`purchaseError`), other chains'
  steps (gold's bridge role: buying a university compresses the tech chain's
  delay), and the standing wage reserve (`reserveTurnsOfUpkeep`). **Saving is a
  row**: "hold toward want W, k turns out", at W's worth discounted by k.
- **The faith plan**: pantheon → founder → beliefs → rites → the Almshouse's
  civilians; delay off the faith rate.
- **The tech chain**: goal node + realisation steps (buildings worth building ×
  towns that would build them, units worth fielding, riders worth working),
  hammers in the price, delay through the whole chain.
  - The improvements a node lets a Worker build count too: each hex of the
    empire's own land, priced by the improvement plan (`openedGroundFor` in
    `plan.ts`, `groundSteps` in `chain.ts`), at the turn the node lands and a
    Worker could walk out and build it. `research.groundWeight` scales it;
    nought shuts it off. A charter node keeps the draft's reading of its works.
  - An unlock counts only where the empire could use it: a building in a town
    whose site admits it (and, for a Cathedral, a town that follows a
    religion; no building needs another building since 2026-12-21), a ship for an
    empire with a town on the coast, a piece that needs a resource for an
    empire with that resource on its land (the user's ruling of 2026-11-26,
    `docs/flags.md`).
- **The expansion chain**: site + settler + escort + authority-wait in the delay.
- **The army plan**: threat-response valued at `threat × weights.military`,
  wage-priced at gold's shadow price.
- **The win conditions**: the wager's bars and the Opus as chains with large
  terminal values and honest delays — they take the book over late because the
  numbers say so, not because a rule fires.
- **The draft is not a template.** A card advancing any live chain folds that
  chain's term; culture's currency is the cadence itself.

## The integration surface

(a) currencies and meters are priced at shadow prices wherever `weights.gold` /
`weights.faith` would have been read (`valueContext` builds the row once);
(b) a candidate that IS a step of a live chain folds
`chain.worth / chain.stepsRemaining` as a labelled term;
(c) spend arms carry saving as a candidate and hold no thresholds of their own.

## Knobs

`data/ai.json`'s `priorities` block, typed in `aiConfig.ts`:
`horizonFloor 10 · buildPlanTurns 10 · buildPlanUnitShare 0.25 ·
buildPlanProjectShare 0.4 · switchMargin 1.1 · priceBandLow 0.5 · priceBandHigh 3.0`.
The old threshold knobs the system replaced (gold/faith spend floors and
reserves, the settler gates, the site-score minimum) are gone; the audit's
inventory of them is `docs/history/bot-audit.md`.

**The E1a rows** (`docs/plans/bot-evolution.md` §2.8 items 1–3 and the user's
rows in `docs/flags.md` (zzzzz); every default reproduces the play before them
— the six-seat 120-turn digests are byte-identical — so each is an arena A/B
until the tuner's first run):

- **Age rows**, read with `ageBand` (a short row reuses its last entry):
  `expansion.cityValueFalloffByAge` (was the scalar `cityValueFalloff`; the
  personas' scalars written four times), `growth.smallCityPop`,
  `weights.techByAge` (was `weights.tech`).
- **The war's why**: `war.targetValueWeight` (the target town's `explainSite`
  reading against `weights.city`, folded into the declaration),
  `war.goalTowns` (recent captures from this opponent at which a winning seat offers a white
  peace), `war.aheadMargin`, `war.siegePiecesWanted`, `war.tributeShare`,
  `war.siegeWithin`.
- **The levy's shape**: `military.levyCapMultiple`, `military.levySurplusSlope`
  (one slope for the queue, the purse and the faith book),
  `military.wildAggression`, `military.siegeStrikeFloor`.
- **Two mixes by posture**: `military.mixDefend` / `military.mixCampaign`
  replace `military.mix`; the posture is `campaignPosture` (`bot.ts`) — at war
  with a real empire the warscore does not say the seat is losing to, with a
  town of theirs to march on — read off the board, never stored.
- **The tree by age**: `research.ageEntryValue` scales the priced worth of the
  seat's *held* luxuries' `fromAge` tiers on the first node of a road that lifts
  its age (`ageEntryTerm`, `chain.ts`); `research.doorValue` pays the Opus door
  node while the race is shut.
- **The wager's shape**: `wager.familyLean` (a multiplier per bead family on
  the stake score and the lean's worth), `wager.commitMargin` (under it the
  stake is the least-malice card).
- **The meter floors** (`meters.happinessFloor` / `authorityFloor`, `-999` =
  no floor): a founding that would sink a meter under the floor is **refused**
  in the expansion chain (`ExpansionChain.refused`), never priced.
- **The deficit's price** (the ruling of 2026-11-25, `docs/flags.md`,
  "Deficits of happiness and authority: one slope each"). No new knob: the
  price is read off `rules.meters.deficit` and the empire's own books.
  - The expansion chain charges a town the yields that the authority it puts
    below zero would take every turn (`explainDeficitLoss`, `prices.ts`),
    discounted for the walk like the town itself. This replaces the old
    charge of the meter price for each point short.
  - A settler raised in a town is priced after the authority of every settler
    the seat already has standing, marching or queued (`settler.ahead` in
    `expansionChain`, `foundersOwnedAndQueued` in `bot.ts`).
  - Past the 75% limit the next point takes nothing more, so a change is
    charged its share of the whole loss at the depth it reaches
    (`deficitShare`). Inside the limit that is the rule's own slope.
  - A settler founds only where the town's worth beats what the deficits of
    both meters would take (`foundingHoldBack`, `chain.ts`). Otherwise it
    waits in a town of its own. The game has no order to join a town.
  - Below zero, the price of a point of either meter is at least what the
    rule takes for it (`meterPrice`, `wants.ts`). So a building that adds
    authority, and a citizen's demand for happiness, are priced at the loss.
    Authority stays inside the band. Happiness has no ceiling, and its point
    is read after the citizens due this turn (`happinessRoom`, `citizen.ts`).
- **No spare happiness** (the ruling of 2026-11-25, `docs/flags.md`, "After the
  three-state bot comparison"). No new knob. The room is the meter less what
  the citizens due at the end of this turn demand (`happinessRoom`). While the
  room holds less than one more citizen, `happinessHoldCommand` (`bot.ts`)
  points the towns, through `setCitizenFocus`, and the focus arm waits:
  - a town due to grow, while the room is below nought, avoids growth when its
    next citizen brings less than the loss of one more point below zero, the
    least valuable citizen first;
  - every town on the balanced or the food sheet moves to the production or
    the gold sheet, whichever scores higher (`nonFoodSheet`);
  - when the room holds one more citizen, held towns may grow again, the most
    valuable citizen first, until the room is used up.
  - No town starves: avoiding growth never trims food below what the citizens
    eat, and the simulation refuses a sheet that leaves a town short.
  - A luxury in a deal is also priced at the loss its points below zero cause
    over the deal (`deficitLossAtTable`, `tradeResourcePrices`), on top of the
    comfort reading every point keeps (`war.happinessGoldValue`).
- **Retired** (the `weights.die` precedent — a live arena box that moved
  nothing): `military.huntRadius`, `score.nominalTiles`.

**The threat count and the soldiers a seat can pay for** (bot pass 3, batch
BP1; `docs/flags.md` (ooooooo) P1 and P2; the audit is
`docs/audit/bot-pass-3-competitiveness.md` §3.1 and §3.2):

- **Who counts in the threat** (`threatLevel`, `threatWeights`, `bot.ts`). A
  piece of the wild, or of an empire at war with the seat, counts as one. A
  peaceful neighbour's piece counts as `threat.peaceShare` (0.25) times that
  neighbour's lean toward a war on the seat. The lean is `declarationLean`
  (`diplomacy.ts`): the first clause of the neighbour's own declaration, its
  marching strength against the seat's army times its appetite, over its bar,
  from 0 to 1. The disband arm's threatened-town test reads the same weights.
- **A floor of one defender a town.** `garrisonOwed` is at least one, and the
  levy is at least one soldier a town. An empty town always trains its
  defender.
- **The soldier forecast** (`armySupport.ts`). `soldiersCarried` is the disband
  arm's own test (`wouldDisband`) solved for the number of soldiers: how many
  more at a given wage the net, the treasury, the soldiers already queued and
  `solvency.supportMargin` (1 gold a turn) can pay for. The build arm refuses a
  soldier past it (`unpaidSoldier`) unless the town is empty. Under a real
  threat (a war with an empire, or a hostile piece within
  `threat.underAttackRadius` (2) of a town) the line moves: the seat may train
  past the disband line, but not past the point where its treasury would reach
  nought within `solvency.recruitRunwayTurns`, where the disband arm lets even a
  new unit go. A bought soldier past the line is worth nothing in the gold book.
- **Gold is dearer while the levy waits on the income** (`armyWageRow`,
  `wants.ts`). When the levy wants more soldiers than the gold pays for, the
  gold book holds a row (`holding: 'army'`) toward the next soldier's wage,
  worth that soldier's levy craving, priced at the wage over `score.lumpTurns`.
  It moves gold's shadow price through the one mechanism, `priceOf`.
- **A new unit is kept.** The disband arm does not let go of a unit raised in
  the last `solvency.keepRecruitsTurns` (10) turns unless the net is under
  nought and the treasury would reach nought within
  `solvency.recruitRunwayTurns` (3). How old a unit is comes from the muster
  roll (`musterRoll.ts`), a harness memory beside the state: one mark a turn of
  the next entity id. Under a real threat the disband arm lets no piece go at
  all until the treasury would reach nought within that same window, the line
  the build arm trains to then; without it, seats at war trained a soldier a
  turn and shed an old one a turn.
- **The books are read once a turn.** A sitting reads its net gold and its
  payroll once (`seatBooks`, `BotSitting.books`); every later reading in the
  turn moves the net by what the payroll has done since (`netNow`). The disband
  arm used to price every town before every decision.

**Units raised, cards that never sit, and the great-person gate** (bot pass 3,
batch BP2; `docs/flags.md` (ooooooo) B9, B5 and P3; the audits are
`docs/audit/bot-pass-3-card-values.md` faults 5 and 9 and
`docs/audit/bot-pass-3-competitiveness.md` fault 3):

- **The record of units raised** (B9). `Player.unitsGained` (schema 242) counts
  each unit `realiseItem` brings into being, by type: trained, bought, granted
  or levied. It is the moment the `unitGained` tally counts. Every bot reading
  of a unit pace reads it through `unitsGainedMatching` (`value.ts`): the
  `unitCompletion` and `completion` riders, the `unitTrained`, `unitGained` and
  `militaryGained` counts, the rally, the timed stamp and the levied share. The
  warscore's losses (`soldiersLost`) and the dogpile's raised strength
  (`raisedStrength`, both `diplomacy.ts`) read it too. These used to read
  `Player.unitsBuilt`, which counts only the settler and the worker because it
  sets their price, so every military pace read close to nought. No price
  reads `unitsGained`, and `unitsBuilt` is unchanged. The `unitTrained` count
  reads a little high: the tally leaves out bought units and conscripts, and
  the board keeps no count of either.
- **Only cards that can sit are named for a chair** (B5). A Boon, a charter
  and a fulfilled commission never take a chair. The reducer refuses them with
  `neverSeatedError` (`statecraft/council.ts`), the card half of
  `slotOrderError`. The bot asks the same function (`seatableOrders`,
  `council.ts`): the re-seat arm's bench, the scarcity count of the slot and
  re-seat arms, and `adoptionTable`'s fill of a new government's chairs all
  leave such cards out. `isSeatable` (`value.ts`) asks it too.
- **The great-person gate is priced by what it releases** (P3). Every
  technology ability is worth the flat `research.abilityValue` (20), except the
  one that lets renown call great people (`ancestorRites`, found by its
  ability id). That one is worth the great people the seat's banked renown and
  `research.greatPersonTurns` (30) turns of its renown income would call,
  walked up the sim's price ladder (`renownThreshold`), times the bot's price
  for a great person. That price is the offer arm's (`explainGreatPerson`,
  `bot.ts`: the act or the work, plus the legacy), averaged over the names the
  next offer can deal at the draw's own odds (`greatPersonBag`), with the act
  in place of the work, which only `bot.ts` can read
  (`expectedGreatPersonWorth`, `value.ts`). The flat value is the floor
  (`greatPersonGateTerm`, `chain.ts`). A card that grants a great person still
  prices it at the renown it costs, which is far lower; that is not changed
  here.

**Riders at full value, and rates from the seat's war plans** (bot pass 3,
batch BP4; `docs/flags.md` (ooooooo) B2; the audit is
`docs/audit/bot-pass-3-card-values.md` fault 2):

- **A rider is its moment's rate times one firing at full value**
  (`scoreWindfallRider`, `value.ts`). A rider that fires r times a turn and pays
  L each time pays r × L a turn, so no lump exchange is taken. Before, the grant
  also went through `explainLump` (÷ `score.lumpTurns`), and every rider read a
  twentieth of its pay. `windfallGrantWorth` returns a firing in two parts:
  `once`, what it pays in full, and `flat`, the stand-ins for what the bot does
  not price, which keep their figure. A grant that lasts (a mark, a hex
  claimed, a town turned) is a reading a turn, so its `once` is that reading
  times `score.lumpTurns`. The founding rider (`scoreFoundingRider`), its
  mirror The Planted Towns (`settlerCitizenCost`), a raid's plunder
  (`pillagePlunderWorth`) and a hex bought (`hexRiderWorth`) read the same way.
  A single firing set beside a rate (the pass in a draft, `passRiderTerms`; a
  hex bought, `hexPurchaseRiderTerm`) still takes the lump exchange.
- **The war moments read the seat's war plans and its fighting**
  (`ValueContext.warOutlook`, built by `warOutlook` in `bot.ts`, once a
  context). The plans: at war with an empire, or the seat's largest lean toward
  a war (`declarationLean`, its own sheet), and the soldiers spare of its
  garrisons (`strikeForce`). The fighting: the war-loss list the game keeps for
  weariness (`Player.warLosses`), read over the last `score.recentTurns` (20)
  turns and never past the rule's window.
  - The intent is 1 at war, and at peace the lean times
    `score.warPace.leanShare` (0.25).
  - A kill is the wild at the seat's own record (`Player.enemiesKilled` less
    `unitsKilled` over the turns played, never below the table's
    `barbarianKill` over the horizon), plus the intent times the kill pace at
    war: the rival pieces killed in the window a turn, never below
    `score.warPace.killsPerSoldier` (0.02) for each spare soldier.
  - A capture, and the unrest and razing that follow one, is the intent times
    the towns taken in the window a turn, never below the kill pace at war
    times `score.warPace.townsPerKill` (0.02).
  - A declaration and a peace are the intent over the horizon.
  - A death is the seat's own record of losses, or its losses to rivals in the
    window when higher.
  - A raid is the seat's own record of hexes pillaged. This bot gives no
    pillage order, so a raid rider reads nothing for a seat that has not raided.
  - None of them reads `ValueContext.threat`, which is danger at the seat's
    towns and not its own fighting.
- **The narrowings on a rider's moment** (`riderOccasionRate`, `capRate`).
  `vsBarbarians` reads the wild's half of the kill rate. `class` reads the share
  of the seat's combat pieces the filter admits for a kill, a raid or a death,
  and the units gained that match it for a unit finished. `oncePerTurn` and
  `oncePerTurns` cap the rate at one firing in that many turns.
- **A building finished reads the recent window too** (`buildingPace`, and
  `finishedRowRate` for a rider that names rows): the larger of the pace over
  the whole game and the pace over the last `score.recentTurns` turns, read off
  each town's age stamps (`City.buildingTurns`). A stamp on the founding turn
  (a gift of the founding) and a stamp from before the town was last taken do
  not count.

**Rites in their own town, and beliefs in the towns their faith can expect to
hold** (bot pass 3, batch BP5; `docs/flags.md` (ooooooo) B6 and B7; the audit is
`docs/audit/bot-pass-3-card-values.md` faults 6 and 7):

- **A rite is priced in the town it is said over** (B6). The rite plan hands its
  town to the walk (`explainEffects`' `town`). A hex line reads the worked hexes
  of that town only (`workedHexesAdmitting`, `groundOfHexLine`). With no town
  named, a context priced for one town (`townScoped`, `wants.ts`) reads its share
  of the realm's hexes, which is the mean town. The levy's rite multiplies that
  by the towns, and the great rite reads each town in turn. Before, a hex rite read
  every town's hexes, so Rite of the Harvest read about ten times its pay in a
  realm of twelve towns.
- **A share of the food surplus reads the surplus** (B6, `growthShareWorth`,
  `value.ts`). The `growthSurplus` rule changes a town's surplus, so each town is
  the growth channel read with the share and without it (`channelSurplus`, which
  takes one extra percentage for this and keeps the channel's floor of nought).
  A town the scope does not admit, or a town with no surplus, adds nothing. A
  rite reads its own town and a card reads the realm's towns. Before, the rule
  read the empire's food a turn, which counts every town's harvest: the Rite of
  Fasting read as the loss of the whole empire's food, and the five Doctrines
  with a growth rule read high. The growth rows of the Aqueduct and the Hanging
  Gardens now read the realm's surplus, but still over the realm and not over
  their own town, which is the older over-read that `explainWrittenEffects`
  names.
- **The towns a faith can expect to hold** (B7, `faithTowns`). At a first pick
  (the seat has founded no religion yet, or its religion holds no follower
  belief yet) they are every town the seat holds. At a later pick they are the
  towns that follow the religion now and the towns that follow no religion. A
  town that a rival's religion holds is left out. The user's addition to B7 asked
  for this: a first pick has no followers, so a price of the following towns
  alone would be nought.
- **A follower belief at a choice** (`explainBeliefChoice`). The walk of its
  lines as they read in a town that follows (`asFollowing`: the faith part of
  each scope comes off, and a count of the town's followers reads its
  citizens), over every town, times the share of the towns the faith can expect
  to hold. The founding's two hands (`foundingRungs`), the next rung
  (`explainNextRung`) and the room of The Seven Councils (`beliefSlotWorth`) are
  priced this way.
- **At a decision** (the belief offer and its free redeal), a follower or
  enhancer belief of the religion the seat founded is stamped, as the B8 ruling
  asks. The sim's stamp puts it on the religion's shelf, so a follower belief is
  paid in the towns that follow now and nowhere else, which is the narrowing the
  audit asked for. What the stamp cannot see is added (`explainBeliefBeyond`): a
  line the books show, at its walk in the expected towns less its walk in the
  following towns with no promise; any other line, at its walk in the expected
  towns.
- **An enhancer belief at a choice** is read on a context of its own
  (`ValueContext.faithChoice`, `faithChoiceContext`). There, a count of the towns
  that follow the religion also counts the expected towns that do not follow
  yet, as a promise (`followingCountAhead`, read on a board where those towns
  follow). The buildings that such a count promises are the ones the expected
  towns could raise (`potentialTownsFor`), not every town's: The Scriptoria read
  every town's faith buildings.
- No new knob.

**No deck bonus, and commissions priced as investments** (bot pass 3, batch
BP6; `docs/flags.md` (ooooooo) B1 and B12; the audit is
`docs/audit/bot-pass-3-card-values.md` fault 1, and B12 is on the proposal page
the item links):

- **The deck bonus is gone** (B1). It added `score.synergyBonus` (14) points for
  each held card of an offered card's deck, with a seated card counted twice and
  no cap, and decided 42% of Order picks. The user: *"why is this bonus even
  needed? in theory, the greedy approach should be a good decision maker on its
  own already right?"* The knob is retired.
- **A card's own price** (`explainCard`, `council.ts`) has no deck term. The
  chair arms (`slotPairTerms`) and a new government's chair fill
  (`adoptionTable`) read it, through `seatPrice`.
- **A pick** (`explainDraftCard`) is the card's own price plus the deck terms
  (`deckTerms`). The Order, Doctrine and belief offers read it, and so do the
  two estimates of a hand to come: the pass (`skipCandidate`) and the culture
  price (the `cardWorth` closure in `bot.ts`). A common card and a card already
  held get no deck term. The terms:
  - **the tie-break**: `score.deck.tieBreak` (2) times the share of the seat's
    held cards (Orders and Doctrines) that share a deck with the card. Of two
    cards that pay the same, the one of the deck the seat holds more of wins,
    and no price moves by more than the knob;
  - **the progress toward the Doctrines still to come**
    (`explainDoctrineProgress`, `value.ts`): for each adoption the seat reaches
    over the horizon (`adoptionsAhead`) and each Doctrine of its decks that the
    adoption could offer (`doctrineBagFor`), the helpings the card adds to a
    `pays` line that counts the seat's Orders (`slottedOrdersOfSlot`,
    `slottedOrders`, `ordersHeld`, `decksHeld`), times what one helping pays,
    times one chance in the bag's size, times the wait at the seat's drafting
    pace. No Doctrine needs cards of one deck to be offered (the offer deals one
    from each of the seat's two decks, whatever it holds), and no card counts
    the cards of a deck, so today only The Magnaura's count of seated Civic
    Orders reads here.
- **The cautious version** is one knob away: with `score.deck.sharePerCard` above
  nought, a pick gains that share of the card's own price for each held card of
  its decks, at most `score.deck.shareCap` (0.5), in place of the tie-break and
  the progress. A card worth nothing or less gains nothing. It is off by default;
  it is there so the two versions can be measured side by side.
- **A commission's chair price** (B12, `explainCommissionChair`, `value.ts`). A
  commission pays nothing while it sits and its reward once, so a chair reads it
  as an investment, the reward against the turns of the chair it takes. The
  reward is read in full: a one-time reward at its lump times
  `score.lumpTurns`, and a lasting one at its rate for each turn of the horizon
  after the goal (`rewardTerms` marks each term as one or the other). Then:
  - **met** (and the reward can land): the whole reward for one turn of the
    chair, because it pays at the end of the turn and leaves;
  - **a counted part still to come**: a counted part grows only while the card
    sits, so the reward times the discount of the forecast turns
    (`commissionForecast`), over those turns;
  - **only reached parts still to come**: nothing, because a reached figure grows
    without a chair. The card is seated on the turn its goal is met: the re-seat
    arm looks on any turn when a held commission's goal is met
    (`metCommissionWaits`), not only on its own turn of the seal.
  Before, a chair priced a commission as a draft does, and in the audit's games
  only 2 of 26 commissions not met were ever seen in a chair.
- **The pull of a step** (B12, `commissionPullTerm`, `value.ts`). While a seat
  holds an open commission, an action that moves its goal carries one step's
  share of the commission's price (`explainCommission`: the reward at the delay
  of its forecast), the share being the part of what is still to come that the
  step brings, at most all of it. It is touch point (b) said for a commission:
  `chainTerm`'s share of a chain. A counted part counts a step only while its
  card sits; a reached part counts it whether the card sits or not; a goal with
  a floor is cut to `score.commission.floorShare`. A goal the seat will not meet
  inside the horizon has a price of nought, so its steps read nothing: the pull
  keeps a seat on a goal it can reach and does not start one it cannot. The arms
  that ask it:
  - the production table: a world wonder is one wonder completed, and a wonder
    or the Opus its cost in hammers put into a wonder (`buildingPullTerm`);
  - the beeline: the technologies on a road, and the charter technologies among
    them (`researchPullTerm`);
  - the rite plan: a rite started;
  - the gold book: a building bought with gold;
  - the hex planner: one more hex owned (scaled by the claim share, because the
    borders would claim an owed hex anyway) and one hex claimed (not scaled,
    because the borders claiming a hex count nothing toward it).
- **Not priced yet**: the cost of the work a goal needs that the seat would not do
  anyway (the forecast reads the seat's own pace, so a goal it does not work
  toward reads far away and near nothing), and the steps no arm above asks: a
  town taken, a war ended, a town converted, a rank earned, a great person's
  work, the luxuries, the routes, the treasury, the worked hexes and the council
  in order. A camp cleared is the camp hunt's since batch BP8 (`explainCamp`).

**The smaller readings, the wonder rewards and the Forbidden City's chair** (bot
pass 3, batch BP7; `docs/flags.md` (ooooooo) B10 and P9, both "as proposed on the
page" the item links; the audits are `docs/audit/bot-pass-3-card-values.md` fault
10 and `docs/audit/bot-pass-3-competitiveness.md` Part 4 row 10, which the page
calls P9):

- **A charter that opens no technology** (B10, `explainCharterOpening`,
  `value.ts`) is priced through the reading that exists for what it opens. Before,
  the seven live ones read nought.
  - A building (The Planters' Charter): the shelf it opens, in the towns that
    would raise it (`scoreUnlockedBuilding`).
  - A unit (Numidian Cavalry, The Chartered Company): the `unlocksUnit` reading.
  - A rite (The Fast, The Sabbath Laws): one town's blessing (`explainRite` on a
    one-town context) times the seat's towns, at nought or more.
  - A tended work (The Fish Traps, The Wild Orchards): nought, because the bot's
    roster (`workers.improvements`) lays no tended work.
  - A row the seat has opened already is worth nought, and a retired charter that
    names a row the tables no longer hold opens nothing.
- **A Boon** (B10, `onDraftWorth`):
  - a unit is the hammers it would cost the seat (`unitProductionCost`), as a lump,
    in place of a twentieth of a soldier's worth (`draftedUnitWorth`);
  - a trader is the best route a new caravan could run today
    (`RouteOutlook.open`), as a rate, while a route slot is free; nought with no
    slot free;
  - the lump was spread over the turns the game has left. Since 2026-12-28 it is
    worth what it buys (see "Plan length, gifts and planned builds"). The Cabinet of Curiosities' card is held, so it is a
    rate and is not spread.
- **The Grain Census** (B10): its tally (`sizeRecord`) is forecast at the seat's
  pace of growth over the horizon, never below `score.tallyForecast.sizeRecord`
  (10, new). Before, the table had no forecast and the promise read nought.
- **A charter technology in the research choice** (B10, `readNodeGifts`,
  `chain.ts`) is read as the draft reads the charter: one flat gift,
  `explainCharterKnowledge`, which the road discounts like any other. Before, the
  road read its buildings town by town and its units as the levy does, so the two
  arms disagreed about one technology.
- **A held charter's technology is researched in time** (B10, `charterDeadline`,
  `bot.ts`). This is the proposal's one fixed behaviour. The game keeps no record
  of the turn a charter was drafted, so the deadline reads the road: once an
  opened charter technology's road can be learnt in `research.charterTurns` (15,
  new) turns at the seat's science rate, it is the research goal over the table's
  best. The nearest goes first. Nought turns the rule off.
- **Three completion grants** (P9, `completionGrantTerm`, `value.ts`), which fell
  to `score.unknownEffect` before:
  - Stonehenge's free god: the faith the next rung costs (`nextFaithRungCost`),
    as a lump; nought while the pantheon's bag is empty;
  - the Theatre of Dionysus' Doctrine offer: the bot's price for a Doctrine offer
    (`doctrineOfferWorth`), the reading a commission's Doctrine offer takes, as a
    rate;
  - the Theatre's free Festival Court: the hammers it would cost
    (`buildingProductionCost`), as a lump; nought in a town that holds one.
- The Great Sphinx’s free rerolls are worth what a new hand adds to the best card
  of a later one, and never more than the faith they save (`freeRerollWorth`). A great person on completion is worth the renown needed for the next offer.
- **One more Wildcard chair** (P9 and the user's addition, `extraChairsWorth`,
  `value.ts`). The Forbidden City opens one for whoever holds its town (a rule of
  the game since this batch, `docs/wonders.md`). A chair takes the best card the
  seat holds and cannot seat now, priced as the slot arm prices it (the walk, or a
  commission's chair price); once the bench runs out, the card it expects to
  draft (`expectedBestOrder`), discounted for the drafts needed to fill the free
  chairs and this one at its drafting pace. Every `slotRider` that opens chairs
  reads it (The King's Friends, The Council of Ten, The Arthashastra, the
  Forbidden City) and so does a commission's `wildcardChairs` reward. A chair
  closed (Scutage) keeps the old stand-in. The slot arm fills the new chair as it
  fills any empty chair.

**The camp hunt, the worker's price, the wake arms and the next route** (bot
pass 3, batch BP8; `docs/flags.md` (ooooooo) P5, P6 and the P8 check; the audit
is `docs/audit/bot-pass-3-competitiveness.md` §3.4, §3.5, §3.7 and Part 4 rows 5,
6 and 8):

- **What a camp is worth** (P5, `explainCamp`, `value.ts`), a turn, in five lines:
  - the bounty (`campClearGold`, `campClearFood`), scaled by the seat's live riders
    that scale a camp's payout, through the lump exchange;
  - what the seat's live riders on the `camp` moment pay for one firing
    (`windfallGrantWorth`, through `firingPerTurn`);
  - a step toward an open commission that counts camps cleared
    (`commissionPullTerm`, the pull BP6 left for this batch);
  - the raiders it sends at this seat: the nearest real town must belong to
    this seat and fall within `campAttackRadius`. The expected raid rate is
    `musterChancePercent / 100 / campCadence`. Each raid costs `camps.raidLoss`
    of the best buildable melee unit's production price. Other camps add no
    raid cost, but can still pay a bounty or block a settlement site;
  - the site it closes to a settler: when the expansion chain's site is inside the
    camp's guard ring (`campUnitRadius`), `camps.siteShare` (0.25) of the next
    town's worth over the horizon.
- **Which camp** (`campMarch`, `bot.ts`): a camp within
  `military.campHuntRadius` of one of the seat's towns, and within
  `camps.marchReach` (12) of the piece, ranked by its worth times the discount of
  the walk. Before, the hunt ranked camps by their distance to a town alone.
- **A force sized to the camp** (`campForce`). The guard is the wild's combat
  pieces within two hexes of the camp, the strongest of them up to
  `maxUnitsPerCamp`, each at the wild's combat bonus; the camp wants
  `camps.forceMargin` (1.5) times it. Strength is a piece's larger strength times
  its health against its own maximum, the empire's figure included. A piece joins a camp only while the seat's force bound to it (within
  two hexes, or on a march that ends beside it) is short, and only when the seat's
  spare field soldiers within reach can make it whole. A piece at the door holds
  there while the force can still be made whole.
- **The assault** (`campAssault`). When the force beside a camp is whole, a blow on
  the warden or a guard beside it takes `camps.assaultAppetite` (0.5) through the
  siege appetite's door in `favourableBlow`: the next piece finishes what this one
  starts. The rule that a melee piece does not strike a dug-in piece on ground that
  pays it still holds.
- **The hunt wakes its pieces** (`wakeTheHunt`, housekeeping). A dug-in or sleeping
  field soldier that holds no town, while every town is held, is asked the
  soldier's questions again once a turn (`BotSitting.called`) when it is within
  reach of a camp whose force is short and can be made whole, or beside a camp
  whose force is whole. Only a march or a blow is sent. The camps are read once a
  sitting (`BotSitting.hunt`, `huntCamps`). Before, a soldier that dug in once was
  never asked again outside a war.
- **The worker's price** (P6, `explainWorkerCraving`, `plan.ts`). The ground is the
  empire's: an entry counts on a hex a citizen of any of the seat's towns works or
  will work next (`empireSeats`). The remaining charges of every spade of the seat,
  and the charges of a spade queued in another of its towns, come off the front of
  the empire's list, best first (`spokenFor`). The spade walks out of the asking
  town, and a hex it would reach later than `workers.waitingTurns` (20) turns is not
  one it lays. Before, only the asking town's hexes counted, within
  `workers.planRadius`, and each spade on the board was charged to the town nearest
  it. `workers.planRadius` is still read by the chain's renewal step. Since bot
  batch BP13b each spade walks the list by its own clock instead (below).
- Workers price repairs alongside new improvements. A repair counts as free when the bot allocates its workers’ charges.
- **A sleeping worker is asked again** (P6, `wakeIdleWorker`, housekeeping): once a
  turn (`BotSitting.roused`), and the answer is sent unless it is another sleep. A
  worker that slept when its ground was finished used to sleep on while the towns
  grew onto new hexes.
- **The next route after a hire** (the P8 check, `nextRouteOffer`, `bot.ts`). The
  want book holds one route row, the best pair at sit-down, so a seat with free
  slots and the gold for them hired one route a turn. When the seat's running
  routes (`usedRouteSlots`) differ from the count the book was read at
  (`BotSitting.ctxRoutes`), the route outlook is asked again (`routeOutlook`) and
  its best pair is offered beside the book, at the book's prices and against its
  bar, once for each count of running routes (`BotSitting.routeOffer`). The
  sitting's context is still read once a turn, so a town founded during the turn
  has no rows in the book until the next turn. Reading the context again after
  every purchase, or after every founding and route hired, was measured and
  dropped: the first made the bot buy less in a turn and the towns make less, and
  the second spent about a third of a late turn on seed 42 reading contexts.
- **New knobs**: `camps.forceMargin`, `camps.assaultAppetite`, `camps.marchReach`,
  `camps.raidLoss`, `camps.siteShare` (a new block of `data/ai.json`) and
  `workers.waitingTurns`, each with a row in `data/ai.bounds.json`.

**The end check's faults** (bot batch BP9; `docs/flags.md` (ooooooo), the bullet
"BP9"; the measurements are the section "BP9" of
`docs/plans/performance-pass-2026-11-06.md`):

- **The empire's gold counted once a reading** (fault 1, a speed fix). Money at
  Work and Bills of Exchange pay in every town by the empire's gold a turn
  (`count: 'empireYield'`), and each town's count folded the whole empire. A
  reader at rest now asks inside `readingAtRest` (`statecraft/evaluator.ts`): the
  four readings of `readings.ts` and every bot decision (`nextBotDecision`). There
  the count reads its fold from the slate, on the economy clock, keyed by seat and
  by the four recursion cuts (`restingCutRates`). Outside the scope, in a handler
  or a phase, the count folds fresh as before. The figures do not change.
- **The campaign's asks made cheaper** (fault 2, a speed fix). A dug-in piece
  whose answer is to stay is still asked again at the next decision: in the
  pinned duel, 137 such answers became a march or a blow later in the same turn,
  so a remembered stay would change play. Instead the march's goals and the
  muster's goals are searched as one list each (`findPathToFirst`, the search's
  own proof), so an unreachable target costs one failed search and not four. The
  answers are the same.
- **The prophet's step** (fault 3). `holySiteStep` steps a piece only to a hex
  where it could raise a site on its next order: the reducer's gate asked of a
  positional copy of the piece on that hex (`plantErrorOn`), and for a founded
  faith a town there that holds no site (`townWantingSiteAt`). A prophet with
  nothing to raise stands down and sleeps. Before, it walked between two hexes,
  each the first legal neighbour of the other. The apostle's walk to a town that
  would keep its relic had the same fault: it asked only for the cathedral, so
  an apostle with a charge left walked between two towns that each kept a relic.
  It now asks `placeRelicError` of a positional copy too (`relicErrorOn`).
- **The focus hold** (fault 4, the user's guard). The focus arm prices its two
  placements at the seat's live prices. The comparison does not read the
  town's own focus, but the price of gold and science moves from turn to turn
  with what the seat could buy, and where the lean wins or loses by a few points
  the answer flipped turn after turn. BP9's guard was a hold of five turns after
  an order. Bot batch BP10 replaced it with one choice a build (below).
- **The settler's price** (fault 5, the user's guard). BP9 priced a settler row
  at nothing while a settler of the seat slept for want of a site, and when no
  legal site was in reach of any town. Bot batch BP10 replaced the first guard
  with the site claims (below). The second stands. A sleeping settler is asked
  again once a turn (`BotSitting.roused`), not at every decision.

**Settlers for free sites, one focus a build, and the prophet's price** (bot
batch BP10; `docs/flags.md` (ooooooo), the bullet "BP10"; the measurements are
the section "BP10" of `docs/plans/performance-pass-2026-11-06.md`):

- **Which site each settler is for** (`settlerSites.ts`). A claim is a site a
  settler of the seat is for, read off the live board in this order:
  - a settler marching to a legal site claims the end of its march; of two
    marches that end within the spacing rule of each other, the first in unit
    order keeps the claim;
  - an awake settler with no claim claims the free site nearest to it within
    `expansion.siteSearchRadius`, else the nearest anywhere among the seat's
    sites; a sleeping settler in the field claims nothing (since BP11 a
    settler asleep in one of the seat's towns claims like an awake one, because
    it may be waiting for its escort);
  - a settler in a town's queue claims the free site nearest to that town within
    the radius.

  A site is free when it is legal now and at least `minCitySpacing` hexes from
  every claim. The seat's sites are the legal hexes within the radius of its
  towns, read once for the context (`ValueContext.sites`) and asked again for
  their legality where used.
- **A settler only for a free site** (`settlerTerms`, `bot.ts`). The queue's
  settler row and the faith purchase read the same terms: the free site nearest
  to the town, after every claim. With one, the settler is the next town there,
  priced as the expansion chain prices a town, with the walk from this town and
  a falloff that counts every settler already for a site as a town held
  (`explainNextTown`'s `coming`). Without one it is worth nothing. A law that
  forbids founding (The Soldiers' Share) makes it worth nothing too. The spend
  arm asks the claims again before it buys a settler (`settlerSiteRefusal`).
  The row no longer reads the chain's steps, so it no longer takes the escort's
  share (BP9's open fault).
- **A settler keeps its site** (`settlerCommand`). A settler marching to a site
  it claims keeps that march when asked again, unless something hostile now
  stands near the site and nothing walks with it. On legal ground on the way it
  founds where it stands when the rest of the walk does not beat the ground
  under it by `priorities.switchMargin`. A settler choosing a site skips every
  hex within the spacing rule of another settler's march. A settler with no site
  it can take within its radius walks to the nearest free site among the seat's
  sites (`marchToFreeSite`, at most `search.pathProbes` routes asked), and
  sleeps only when there is none.
- **BP9's guard is gone** (`settlerWaits`). A settler that sleeps for want of a
  site claims nothing, and a town builds a settler only for a free site, so the
  guard has nothing left to stop.
- **One focus a build** (`focusCommand`, `focusRoll.ts`). The user,
  2026-11-15: *"the bot should simply just complete what it's working on
  without swapping focus in cities"*. The arm chooses a town's citizen focus
  when the town starts a build and keeps it until that build is finished or
  leaves the head of the queue. The roll keeps, for each town, the focus chosen,
  the head of the queue it was chosen for and the hammers in that head's basket.
  The same head with a basket that has not fallen is the same build. A project
  never finishes, so its focus is kept while it heads the queue. A town whose
  focus another hand changed is chosen for again. With `driver.focusOrders` at
  nought the bot sends no focus order at all.
- **The great rite** (the ruling of 2026-11-26; `greatRitePlan`, `wants.ts`).
  A seat that holds a holy city has one faith row for each rite it could start
  in every town, at the great rite's own price (`foldGreatRiteCost`). Its worth
  is `explainGreatRite` (`value.ts`): each town's blessing (`explainRite` for
  that town), less the share of its blessing that each rite it takes off had
  left. A rite only the bank refuses stays as a row to save toward. The spend
  arm fires it as `greatRite` after `greatRiteError` agrees. Under The Rites
  Commonwealth no row is offered, because the capital's own rite reaches every
  town for one rite's price. `faithElsewhere` counts it among the rites.
- **The prophet's price** (`prophetTerms`, `wants.ts`). A prophet is priced by
  the acts its arm takes, and nothing else:
  - no rite over every town: that is the great rite since 2026-11-26, which
    needs no prophet, so a prophet is never bought for it;
  - a further holy site is priced only in a town that holds no site and has a
    hex of its own beside its centre that takes one (`siteRaisableFrom`),
    because a bought prophet stands on that centre and raises a site only one
    step off it;
  - a further rung is priced only when the reducer would let a prophet take it
    now (`deepenRefusal`: `gainBeliefError` asked of a copy of the board with
    one prophet added), so an enhancer before Theology is not priced.
- **War weariness from lost units is on the books** (`rulePercentInBooks`,
  `value.ts`). The rule that scales the weariness a lost unit adds (The Funeral
  Oration, The Glorious Dead) is read by the stamp: while the seat has losses in
  the weariness window, the stamp's contentment moves by it. Before, it was read
  as a rule the stamp cannot see, and the bot priced a stand-in beside the stamp
  that counted a share of the same relief again. The slow stamp check found the
  position in BP10's games. The town-loss rule stays a stand-in, because no
  recorded position holds a lost town to check it against.
- **Knobs**: `driver.focusOrders` (1, new; frozen with the rest of `driver.*`)
  replaces `driver.focusHoldTurns`.

**Escorts for settlers, and a focus that changes by a margin** (bot batch BP11;
`docs/flags.md` (ooooooo), the bullet "BP11"; the measurements are the section
"BP11" of `docs/plans/performance-pass-2026-11-06.md`):

- **A settler's cover is a soldier on its own hex** (`coverOn`, `bot.ts`). The
  wild takes a civilian with no soldier on its hex (`isUnguarded`,
  `barbarians.ts`). Before BP11 the bot counted any soldier of its own within
  `war.escortRadius` (4) hexes, outside a town, as cover (`escortWithin`). The
  settler's danger reading (`civilianDanger`) now asks for a soldier on the
  hex, or the soldier the escort plan walks to its hex this turn. **A worker
  keeps the old reading** (`civilianCover`): measured with the new one, workers
  ran home far more often and started a fifth to two fifths fewer improvements
  to turn 100, and the wild took as many of them.
- **The escort plan** (`escortPlan`, read once for each revision of the board in
  a sitting, `BotSitting.escorts`). Nothing is stored. The settlers are taken in
  unit order, and each takes at most one soldier:
  - **hold**: a settler in the field keeps the soldier on its hex;
  - **chase**: a settler alone in the field takes the nearest free soldier that
    reaches its hex this turn (or within `expansion.escortWaitTurns` turns when
    the settler does not march);
  - **meet**: a settler in one of the seat's towns, with a site to go to, takes
    a free soldier on a hex beside the town and nearer the site, else one
    already marching to such a hex, else the nearest with a route to one within
    `expansion.escortWaitTurns` turns.

  A free soldier (`freeEscort`) is a field soldier of the seat on land, as fast
  as a settler, healthy (not asked for a chase), not needed in its town
  (`isRedundant`) and not at a camp's door. A chase or a meet needs every town
  of the seat held first (`townsAreHeld`).
- **The soldier's side** (`escortDuty`, early in `soldierCommand`, after the two
  heal arms and before every blow and march): a soldier in a job holds where its
  job wants it (it sleeps on the settler's hex or on the hex beside the town)
  or marches there. The old arm (`escortMarch`) sent the nearest soldier after a
  lone settler from any distance; a soldier as fast as the settler never caught
  one that walked on, so it is gone.
- **The pair walks** (`walkWithSettlers`, first in housekeeping). When the
  settler marches, its soldier walks after it in the same turn, before the wild
  moves. A settler on a stored route walks at the end of the turn, after the
  wild, and its soldier catches up early in the next turn. A settler with a
  soldier on its hex sets out only when the soldier can reach the hex the
  settler stops on this turn (`paceOf`), and otherwise waits a turn so the two
  set out on full movement. When the soldier cannot follow even on full
  movement (a rival's ground it may not enter), the settler goes. A settler
  with an escort takes the best site that both have a route to (`marchToSite`).
- **The departure** (`leaveTown`). A settler in its own town whose answer is a
  march out steps onto the hex of its escort when the escort waits beside the
  town, and waits in the town (asleep) while the escort is on its way. With no
  free soldier within `expansion.escortWaitTurns` turns it leaves alone when
  nothing hostile the seat can see stands within `expansion.roadDangerRadius`
  of the next stretch of its road (`roadAhead`: the hexes it walks in its next
  turn), and waits in the town when something does. A settler asleep in one of
  its seat's towns claims a site like an awake one (`siteClaims`).
- **The road, alone** (`setOut`, `marchToSite`). A settler alone in the field
  does not take a site whose next stretch of road a visible hostile stands near;
  with no site left it goes back to the nearest town and waits. A settler that
  keeps its march stops keeping it when something hostile stands near the next
  stretch of its stored route.
- **The escort is the first garrison**: a settler about to found waits for the
  soldier that reaches its hex this turn, so the new town has a defender.
- **The expansion chain's escort step** is unchanged. It reads
  `escortAvailable`, which now asks whether a settler has a soldier on its hex
  or a free soldier exists, so a seat with no soldier to spare still prices one
  when the next site is dangerous. The bot builds or buys no soldier for an
  escort beyond that.
- **The focus by a margin** (`driver.focusOrders` 2, `marginFocusCommand`). The
  bot may change a town's focus at any time, through the same table as the
  other setting, but only when the new focus wins by more than
  `driver.focusMargin` points a turn (the lean's score against the balanced
  ordering at nought), or when one of the table's two gates refuses a lean the
  town has. A tie never changes a focus. The default setting is the one the
  measurement of BP11 found best (the plan file's section "BP11").
- **Knobs**: `expansion.escortWaitTurns` (2) and `expansion.roadDangerRadius`
  (2), each with a row in `data/ai.bounds.json`; `driver.focusMargin` (10,
  frozen with the rest of `driver.*`).

**The settlers that waited** (bot batch BP12; `docs/flags.md` (ooooooo), the
bullet "BP12"; the trace and the measurements are the section "BP12" of
`docs/plans/performance-pass-2026-11-06.md`):

- **The cause.** Late in the game a quarter of all settler-turns were settlers
  asleep in their own towns with nowhere to go. In most of them every free site
  within the search radius had a hostile within `war.escortRadius`, so the
  settler, weighing the sites as a settler alone, struck them all. The seats
  had soldiers to spare (a dozen or more each), but none came: the escort plan
  took only a soldier within `expansion.escortWaitTurns` turns, one town short
  of its garrison anywhere stopped every escort, and a soldier waiting beside
  the town did not count. Meanwhile towns near the waiting settler went on
  raising settlers for the free sites the price could see.
- **The escort beside the town counts** (`settlerCommand`). A settler in its
  own town whose escort stands on the meeting hex (`meet`, nought turns) weighs
  the sites as a settler with a soldier, so it can set out for a site with a
  hostile near it, and it steps out onto the soldier's hex (`leaveTown`).
- **A settler that already sleeps in its town calls from further off**
  (`readEscortPlan`). A just-raised settler still takes only a soldier within
  `expansion.escortWaitTurns` turns and otherwise leaves alone on a safe road.
  A settler asleep in its town takes a soldier within
  `expansion.escortCallTurns` turns. It waits for that soldier only while it
  cannot leave alone: each turn it asks again, and leaves alone when a site
  and its road are safe.
- **A town short of its garrison keeps its nearest soldiers**
  (`garrisonReserve`). For each town short of its garrison, its nearest free
  soldiers, as many as it is short, are held back for it (they are the ones
  the garrison arm sends, `undefendedCity`). The other free soldiers may still
  walk with a settler. Before BP12 one short town stopped the whole plan.
- **A settler that cannot move is no reason to raise another**
  (`settlerWaitingNear`, read by `settlerTerms` and `settlerSiteRefusal`). A
  town prices a settler at nothing while a settler of the seat sleeps in a
  town within `expansion.siteSearchRadius` hexes of it with no soldier coming
  for it in the escort plan. A settler whose escort is on the way holds nothing
  back. The price of every other row is unchanged.
- **The plan's cost.** With the town gate gone the plan is read in full at
  every revision of the board, so four changes keep it cheaper and give the
  same answers: each soldier is read once (`freeEscort`, then its health); a
  soldier with no movement left is not asked for a route to a settler that
  must be reached this turn; the reserve is read only when a town is short;
  and a waiting settler's route to its site is asked last, only when a soldier
  could come for it. The plan is still about 5% of a late turn on seed 42 (the
  plan file's section "BP12").
- **Two readings for the measurement**, which send nothing: `settlerReading`
  (a settler's own answer, asked as if it were awake) and `escortReading` (the
  seat's spare soldiers and whether its towns are held).
- **Knob**: `expansion.escortCallTurns` (6), with a row in
  `data/ai.bounds.json`.

**Deals the receiver signs, a cheaper escort plan, and guards for workers**
(bot batch BP13; `docs/flags.md` (ooooooo), the bullet "BP13"; the
measurements are the section "BP13" of `docs/plans/performance-pass-2026-11-06.md`):

- **Both seats must accept a proposed swap.** The writer checks resource value
  and last-copy protection for itself and the receiver. Human recipients use
  the same checks. Spare luxuries can exchange one for one. Strategic bundles
  keep one free copy and use the configurable reserve size. See
  `docs/audit/bot-trade-and-tiles-2026-11-23.md` for the current prices.
- **The papers already standing count.** A copy offered in a paper still on
  the table is promised, so the seat does not offer its second copy of a kind
  in another paper; it does not ask for a kind it has already asked for; and
  it leaves a receiver alone when another seat's paper already asks it for the
  same kind or offers it the same kind (`standingRefusal`).
- The refusal memory (`dealMemory.ts`) governs repeat offers to either type
  of player. A refused plain offer needs an added payment before one retry.
- **A player who refused a deal is not asked again for a while** (the user's
  ruling of 2026-11-27, `docs/flags.md`, "Playtest notes and rulings of
  2026-11-27", part J). When the receiver is a human seat, a bot does not
  offer a deal of the same goods each way for `war.refusedDealCooldownTurns`
  turns (20) after the player refused it or let it lapse. The same giver, the
  same receiver and the same resource ids each way make the same deal; the
  copies and the gold do not count, so the sweetened copy is not sent either.
  The reading is `readRefusedDealCooldown`, over the same records as the
  memory above, so nothing joins the save. A bot receiver keeps the memory
  above alone.
- **The escort plan's cost** (`routeMemo.ts`). The plan is read at each
  revision of the board while the seat holds a settler. Its route searches are
  kept for the sitting and given back only while every input of the search is
  the same: the searcher and its movement profile; every hex's owner, road and
  feature, every town, every piece of another seat, the wars and the deals that
  open a border; who stands on the goal; and the seat's own pieces on a shore
  hex inside the ellipse the search can have read. A plan whose inputs have not
  moved is kept too (`escortPlanInputs`), and the settlers' claims and the
  threat to each town are kept while their own inputs stand (`EscortKeep`).
  The plan decides exactly what it did: the digest pins held with this change
  alone. It is about a third cheaper (about 4% of a late turn to about 3%).
- **Soldiers guard a threatened worker** (`guardPlan`; the user, 2026-11-16:
  *"the bots should have logic to move soldiers to protect workers if they
  sense a hostile unit"*). Read once a sitting. A worker standing in the fields
  of an empire the seat is at war with is the war's case and walks home as
  before (`inWarFields`); the guards leave it alone. A threat is a combatant of the
  wild, or of an empire the seat is at war with, that the seat can see and
  that could walk onto a worker's hex within `workers.guardTurns` turns by its
  own route and full allowance (`hostileReach`). For each threatened worker,
  soonest threat first: a soldier of ours already on its hex holds there;
  else the nearest free soldier that arrives no later than the hostile walks
  onto the hex; else one walks onto the hex between. A free soldier
  (`freeGuard`) is a field soldier, healthy, not a town's last defender and
  not in a threatened town (`isRedundant`), not at a camp's door, not a
  settler's escort, and at home: inside the seat's borders and not marching
  out of them. The guard's clause in `soldierCommand` comes right after the
  escort's, before every blow and march; `guardWorkers` (housekeeping) sends a
  guard that is asleep or dug in, and lets a soldier asleep on an
  unthreatened worker's hex go back to its own arms.
- **The worker keeps working.** A worker whose guard is coming is covered: it
  works on, and stays on its hex this turn rather than walk off while a hostile
  could take it. One that a hostile could take in its next move with no guard
  coming steps back to a soldier or a town it can reach this turn
  (`stepBack`), or runs for a town (`civilianFlight`), and goes back to work
  when the danger has passed.
- **Knob**: `workers.guardTurns` (2; nought turns the guards off), with a row
  in `data/ai.bounds.json`.

**The worker fixes from the bare-hex report, and four citizen sheets** (bot
batch BP13b; `docs/flags.md` (ooooooo), the bullet "BP13b"; the report is
`docs/plans/bare-worked-hexes-2026-11-16.md` and the measurements are the
section "BP13b" of `docs/plans/performance-pass-2026-11-06.md`):

- **The worker's choice shares the city's rule** (`rankPlanFor`,
  `citizenWouldWork`, `plan.ts`). For each entry the worker asks the owning
  town's own citizen scorer (`yieldScore` over the hex's yield with the
  improvement on it, on the sheet the town carries) whether a citizen would
  work the hex. A hex the town does not work counts when, improved, it outranks
  the weakest hex the town works; a hex it works counts when the improvement
  keeps or raises its score, or when it still outranks the best hex the town
  leaves idle. Such an entry counts in full, worked today or not. Any other
  entry counts only the part that needs no citizen (`PlanEntry.seatless`: the
  seam it opens), and an entry with no such part is not on the list. The first
  line of each row says which reading counted it. There is no share knob.
- **What it reads.** The entry's improved yield and its town come with the
  plan, which is remembered on the economy clock. The town's worked hexes,
  scored on its sheet, are remembered while the clock and the town's focus
  stand still (`townSheetOf`). A citizen that moves moves the clock, so the
  reading is current at every ask. It does not see a seat a town has grown into
  and not yet filled (one turn), and it reads `City.focus`, not the production
  lean a town takes while a settler halts its growth.
- **A luxury's opening is priced** (`seamOpeningTerms`). The first copy of a
  luxury the empire cannot draw on today is worth `site.newLuxuryBonus`, through
  the same door the site and hex arms use. Access needs no citizen, so an
  unworked plantation keeps that much and does not fall below a worked farm by
  accident.
- **A march is a claim** (`spadeClaims`). A spade's march end is taken for the
  other spades of its seat, as the hex a spade stands on already was; the plan
  keeps the claimants by id (`ImprovementPlan.claims`), so a worker asked again
  keeps its own target. Both are written again on every ask.
- **The price counts the charges that will land** (`explainWorkerCraving`,
  `spokenFor`). Each spade on the board takes its march end first, with its own
  charges, however late it lands; a spade with no march takes the hex it stands
  on only when that hex is seated. Then each walks the seated list by the new
  spade's own rule (`walkTheList`): best first, at its stride, one dig a turn,
  inside `workers.waitingTurns`. A spade queued in another town walks from that
  town from the turn its queue would finish it (`turnsToBuild`). What no spade
  reaches in time is left for the new one. The board's spades are walked once
  a plan; the queues on every ask.
- **The focus arm compares all four sheets** (`sheetTable`, `bot.ts`). The
  balanced, food, production and gold placements are each priced against the
  balanced one in the bot's currency: the yields, the hammer premium gained
  (`hammerTerm`) or given up (`lostHammerTerm`), and the growth brought forward
  or put off (`growthTerm`). The production sheet must still be the chains'
  idea, and no sheet may starve the town. The best sheet above nought wins; a
  tie keeps the balanced ordering. The answer does not depend on the sheet the
  town stands on. Under `driver.focusOrders` 2 a town moves to the best sheet
  when it leads the town's own sheet by more than the margin, or when a gate
  refuses the town's sheet.
- **Knob**: `growth.allFocusSheets` (1; nought is the two-sheet table that
  shipped before BP13b), with a row in `data/ai.bounds.json`. It is in
  `growth` rather than `driver` because `driver.*` is frozen for the tuner.

**A worker that steps back holds, sleeping workers first, and no lending of a
borrowed copy** (bot batch BP13c; `docs/flags.md`, the bullets "BP13c" and "A
borrowed luxury cannot be lent on"; the measurements are the section "BP13c and
the lending rule" of `docs/plans/performance-pass-2026-11-06.md`):

- **A worker that steps back stays there for the turn** (`BotSitting.steppedBack`,
  `holdAfterStepBack`). When the guard clause of `workerCommand` sends a worker
  back (`stepBack`, or `civilianFlight` from the same clause), the sitting
  remembers it. A later ask in the same sitting (the idle-unit blocker when the
  worker reaches its town with movement left, `wakeIdleWorker`,
  `reaskTheMarch`) gets the worker's ordinary answer with any march replaced by
  a sleep. A build or a survey on its own hex is kept. The next sitting asks it
  afresh. Before BP13c the worker in its town read no threat there and walked
  back out to work.
- **A sleeping worker is asked before a town chooses its build.**
  `wakeIdleWorker` runs before an empty queue's blocker is answered
  (`decideNext`) and at the top of `housekeeping`, ahead of the town on a
  conversion (`projectIdleCommand`). Before BP13c it ran in `housekeeping`
  only, after every empty queue was filled.
- **The price of a new worker counts a sleeping worker.** It did before BP13c
  too, and a test now pins it: `spokenFor` walks every spade of the seat,
  asleep or awake, with its charges. The gold book has no worker row (its only
  unit rows are soldiers for an empty town, `garrisonWorth`). The faith book
  leaves out any civilian row the seat already owns one of (`ownsAny`), so it
  offers no worker while one sleeps. A worker levy is wanted only while a town
  queues a worker (`levyPieceWant`), so it follows the queue's price.
- **A bot never lends a borrowed copy.** The rule is the simulation's
  (`lendableCopies`, `dealSideError`). The swap arm counts a kind as spare only
  when one copy of it is the seat's own and not yet promised, the counter
  offers only such a copy, and the two Commerce forecasts that count copies the
  seat could lend (`luxuryLoansLost`, the `copiesLent` count) read the same
  figure. The receiver's last-copy clause (`asksOurLastCopy`) still counts the
  copies a seat uses, loans included.

**Readings kept for one decision** (bot batch BP14, the decision-speed pass;
`docs/flags.md`, the bullet "Queued after BP13: faster bot decisions"; the
measurements are the section "BP14" of `docs/plans/performance-pass-2026-11-06.md`).
No decision changes: the digest pins and the stored games of seeds 42 and 999
hold.

- **A decision writes nothing, so it keeps what it reads twice.**
  `nextBotDecision` opens two scopes for the length of one decision:
  - `withFieldsHeld` (`pathfind.ts`): each board's search fields
    (`transitField`, `zocField`) are swept once for each seat and kept until the
    decision ends. Before BP14 six searches in seven swept a board already
    swept in the same decision.
  - `inDecision` (`decisionMemo.ts`): a card price (`explainCardEffects`) and an
    effects price (`explainEffects`) asked again on the same context, with the
    same card, reading, effects list and town, is the price already taken.
- **The guards.** Five context memos hold a stand-in value while they are first
  read, so a reading that asks for them again does not recurse: `faithPrice`,
  `malicePrice`, `chairReading`, `handRuleWorth` and `widerFitWorth`. Each reads
  inside `withGuard`, and a price is kept under the guards open when it was taken
  and handed back only under the same guards. So a price taken under a stand-in
  is never handed to an ask outside it, and the other way round.
- **A great person's act holds a city project** (2026-12-20). `explainActFor`
  prices the project's burst and its ten-turn effect in every town the act
  holds it in (`explainHeldProject`), and reads no empire rates.
- **The purchasing plan asks the gate first** (`reachOf`, `wants.ts`), and
  prices only a row the gate does not strike for good. The answers are the same.
- **What it does not do.** Nothing is kept past one decision, nothing is stored
  beside the state, and nothing changes a sentence the feed prints. The memos
  have no knob.

**Readings kept for a sitting, and the worker that stays home** (bot batch BP15;
`docs/flags.md`, the bullet "BP15: more bot speed, with caching, and the worker
that stays home"; the measurements are the section "BP15" of
`docs/plans/performance-pass-2026-11-06.md`).

- **The empire's lines read the remembered books** (no decision changes). A
  `pays` rate row (the Bourse, two beliefs, a leader) reads the empire's books.
  `readEmpire` now hands `explainEmpireLines` the books as `readEmpireRates`
  folds them off the town lists it has just read, where the lines folded every
  town again. A caller inside a write (`collectYields`) still folds fresh.
- **The beeline's table is kept for the sitting while the research stands
  still** (`BotSitting.beeline`, `techGoalTable`). The key is the techs known,
  the plan, the pool and the cards held. The re-aim arm asks on almost every
  decision, and the table priced every node each time. A later ask in the same
  sitting reads the towns as they stood at the first ask.
- **The card stamps are kept for the sitting** (`ValueContext.sitting`,
  `stampReadingOf`). A seated card, a purchase or a build order moved the
  economy clock, and every card was stamped again at the next council decision.
  A card stamped before the seat seated another card is priced on the books as
  they were then, until the next sitting. A kept stamp whose chair another card
  has taken since is read again. What the treasury can pay is never read off a
  stamp.
- **The chair reading is read once a sitting** (`chairReading`): on the first
  context that asks, and taken by every other context of the sitting.
- **A worker does not walk into danger** (`threatenedTarget`, `workerChoice`;
  the user, 2026-11-17: *"worker should stay home yes"*). A plan row whose hex a
  hostile could reach within `workers.guardTurns` turns, by the guard arm's own
  reading (`workerThreat`), is refused unless a soldier of the seat stands on
  the hex or a guard of the plan (`hold` or `march`) reaches it no later than
  the hostile. The worker takes the best safe row, works its own hex or sleeps,
  and `wakeIdleWorker` asks it again next turn. A worker marching to a hex that
  is now threatened, with no safe row, is told to stop (`cancelOrder`), which
  releases its march claim (`spadeClaims`). The threat to each hex is read once
  a sitting (`BotSitting.hexThreats`); the guard on it is read live. No knob:
  `workers.guardTurns` at nought turns this off with the guards.

**The audit's safe items: the heal arm, diplomacy once a sitting, and the spend
arm's empty answer** (bot batch BP16, stage A; `docs/flags.md`, the bullet
"BP16: the audit's safe items, then parallel bots"; the findings are T2, T3 and
T4 of `docs/plans/bot-simplification-audit-2026-11-17.md`, and the measurements
are the section "BP16" of `docs/plans/performance-pass-2026-11-06.md`).

- **A hurt piece already dug in on its own ground rests** (`restAndHeal`,
  `soldierCommand`). The heal arm answers `'resting'` for it, and the soldier
  arm sends it nothing, so the hunt (`wakeTheHunt`) and the campaign
  (`wakeTheCampaign`) no longer call it out. Before BP16 the arm said nothing
  for such a piece, because `fortifyError` refuses "already fortified"; the
  piece was called out to a camp or a muster and the fall-back walked it home
  again. A piece that is not yet dug in still digs in, as before.
- **Diplomacy is asked until it has nothing to say, once a sitting**
  (since stage B the diplomacy phase, `BotSitting.closed`). Every paper on the table when the
  seat sits down is answered in that sitting, because the other seats send
  papers only in their own sittings and the asks go on while each answers.
  What waits one turn is an answer whose reasons the seat's own later commands
  change in the same sitting: a declaration after it buys soldiers, a peace
  suit after a battle, a raze of a town it took this sitting, a swap for a copy
  it gained this sitting. The audience (`answerAudience`) is unchanged.
- **Receiver checks avoid another full planning context.** They use the same
  resource prices as the receiver. They omit positive rewards from counted
  cards, which makes the check conservative. The receiver includes those
  rewards when it answers the proposal.
- **The spend arm keeps "nothing to buy" for the sitting**
  (`BotSitting.spendQuiet`, `bankSpend`). A bank that answers nothing before
  any live gate is asked keeps that answer while the purse in that bank, the
  gold reserve and the running routes stand, and while the sitting's record of
  the next route after a hire is the same record. The book and its bar are
  fixed for the sitting. A "nothing" reached after a gate struck a row is not
  kept. The decision memo's shadow switch (`setDecisionMemoShadow`) reads every
  kept answer again and throws when the two differ. The answers are the same.
- **The want book prices a purchase once** (`reachOf`). The simulation's gate
  (`purchaseGate`, `purchase.ts`) now hands back the price it compared against
  the bank, and the book reads it there; only a unit with a piece of the seat
  in the town's hex, refused before the bank, is priced again. The answers are
  the same.

### Cards that wait for the board (2026-12-27)

Many cards read something a seat does not have when the card is offered. They
used to be priced at nothing. Five forecasts replace those prices.

- **A rule with no exact price is a share of what the empire makes**
  (`ruleShareWorth`, `score.ruleShare`). It used to be two points on every board
  (`score.unknownEffect`), which stays as the floor. A rule the table does not
  name reads `ruleShare.other`. A rule that changes this turn's books is worth
  its share less what the card already pays, so the two are never added.
- **A grant scaled by a measure reads a forecast of the measure**
  (`occasionMeasureForecast`). "15 science for each citizen" used to read as 15
  science. `test/sim/aiCardForecasts.test.ts` fails if a live card uses a measure
  with no forecast.
- **A count that starts at nothing reads its own pace** (`recordCountAhead`):
  quests, envoys, captured towns, gods, trading posts and the wonders of one
  town. A seat that does none of them still reads nothing.
- **A hex card counts improvements still to be built** (`improvedHexesAhead`,
  `score.hexAheadShare`), and a card on one kind of great-person work counts the
  works to come (`worksAheadWorth`). A scope on a town's size asks the size the
  town will reach halfway to the horizon (`townAhead`). A scope on captured towns
  adds the towns the seat's war plans expect (`capturesAhead`).
- **A commission has a least pace** (`reachedGoalFloor`, `buildingGoalRate`): the
  seat is expected to meet a goal in `score.commission.goalShare` of the horizon.
  A goal on captured towns reads the seat's war plans instead.

- **What a new town starts with** (`scoreFoundingRider`, 2026-12-28): extra hexes
  are worth the culture its borders do not have to make for them, a free unit the
  hammers it costs, and a copied public work what the building pays.

### How a seat fights its war (2026-12-28)

- **One empty town takes one soldier** (`garrisonRoll`, `bot.ts`). A town short of
  its garrison gets the nearest free soldiers, as many as it is short of. The
  others stay on the campaign.
- **An army storms a town when it can take it soon** (`canStorm`, `campaign.ts`).
  The soldiers near the town must do enough damage in `war.assaultTurns` turns to
  break the walls and the garrison. Until then they gather at the muster.
- **A soldier in a storm works for the town** (`tacticalUnitChoice` passes the town
  to the planner). A hit point off the walls or the garrison is worth
  `tactics.siegeWall`, a hex nearer to the town `tactics.siegeProgress`, and only
  `tactics.siegeCaution` of the damage it expects next still counts.
- **A soldier on an enemy improvement pillages it** (`raidCommand`), if it has
  movement left for its own work or is hurt by at least what the pillage heals.
- **The levy counts each trade** (`tradeStanding`). A seat at war, or one with
  `military.aggression`, compares its archers and siege engines with their own
  share of the levy, so old warriors no longer fill the whole army.
- **Reach is measured from the seat's towns** (`nearestTownInReach`), not from any
  soldier, because the campaign marches from the towns.
- **A seat holds a war it is winning.** It refuses peace when it can storm the town
  in front of it. A seat with `military.aggression` also refuses, for the first
  `war.pressTurns` turns, a paper worth less than the town it marches on. Losses
  end a war only when they reach `war.bleedShare` of the army, or a town.
- **A rival's Projection comes first** (`mustStopProjection`, `diplomacy.ts`). A
  seat signs and offers no peace with an enemy whose Projection would win before
  its own. If its army can cover the distance in the turns left, the campaign turns
  to that town and does not wait at the muster.

### Faith, ruins, puppets and forests (2026-12-28)

- **Faith is spent as gold is.** One buyer (`bankSpend`, `bot.ts`) takes the row
  with the most worth for each coin from either list. A unit that gold also sells
  is priced by the gold list's own reading (`soldierWorth`), so faith no longer
  buys a scout because it costs faith. A row that is worth nothing is not bought
  from any bank.
- **Spreading the religion has a value of its own**, `religion.spreadValue`: points
  a turn for each citizen won. `missions.ts` holds the one price of a mission. It
  compares the town with the mission and without it (step 7, the section
  "Patronage, conversion, routes and alliances").
- **A preacher is bought for the towns that are left.** The missions that preachers
  in hand can still open are taken first (`missionsInHand`), so the seat stops
  buying when every town has one. The preacher then picks its town by the same
  price (`missionChoice`).
- **An inquisitor is bought for the citizens it would turn** (`purgeProspects`), goes
  to the town of ours that holds the most of them, and purges
  (`inquisitorCommand`).
- **A sleeping preacher or inquisitor is asked again each turn**
  (`wakeIdleWorker`), as a sleeping worker is.
- **A ruin's boons are priced** (`discoveryDecision`, `council.ts`) as gifts paid
  once, and the best is taken. A unit is worth what the build list says one more is
  worth (`unitRoleValue`). Gold is worth the hammers it buys, because the live
  price of a coin is the price of one purchase.
- **A worker that faith buys** is priced by the build list too (`workerWorth`).
- **A puppet is annexed when it pays** (`annexDecision`, `diplomacy.ts`):
  `war.annexShare` of what the town makes, against the authority and happiness it
  would ask for and any change in what the empire makes. A town in unrest waits.
- **A worker clears a forest or jungle** (`rankChops`, `plan.ts`) for one of two
  reasons: the timber alone, or a better work on the cleared ground. The second
  counts the timber, the change in the hex and that work, less what the best other
  job would pay for the second charge. A lumber camp the hex could have had counts
  against both, because trees do not grow back: in full if a citizen would work it,
  and at `score.hexAheadShare` if none would yet.

## The best card of an unseen hand (2026-12-28)

Step 3 of `docs/plans/bot-decision-forecasts.md`. The code is `src/ai/handOdds.ts`.

- **A hand is worth its best card, on average**, because the player takes the best
  one. Before, a Doctrine, belief or great person reroll was priced at the average
  card of the pool, so the bot refused free rerolls that were worth taking.
- **The odds are the dealer's own, and exact.** No card is dealt twice. An Order
  hand reads `expectedHandBags`, a Doctrine hand reads `doctrineDeal`, a great
  person hand reads `greatPersonBag`, and a belief hand reads its pool. Each reads
  the width of a rerolled hand when the question is a reroll. Nothing rolls and
  nothing samples. `test/sim/handOdds.test.ts` compares the odds with the dealers.
- **The bot rerolls** (`rerollDecision`) when the average best of a new hand, less
  what the reroll costs, beats the best card on the table. Only a Doctrine offer
  may be passed, so only there does a bad hand count as nothing.
- **A free reroll from the stock is not free**: a later hand cannot use it. It
  costs what it would add to that hand, and never more than the faith price when
  the seat can pay it (`freeRerollWorth`).
- **The pool of an Order reroll is stamped**, as the cards on the table are. The
  cheaper walked price was 10% to 55% low on the boards measured (turns 41 to 81).
  The stamps take about a quarter of a second for a draft and are kept.
- **The Second Reading** ("the first reroll of each hand of Orders, Doctrines or
  great people costs nothing") is priced by what the reroll adds to an Order hand
  (`rerollOffersWorth`). It had a flat stand-in.
- Not changed: the next rung of the faith ladder is still priced by the best god in
  the pool, and wider Order hands (`offerRiderWorth`) still use `widerHandShare`.

## Research: the army that stands, and the order of technologies (2026-12-28)

Step 2 of `docs/plans/bot-decision-forecasts.md`.

- **A technology is worth the soldiers it upgrades** (`src/ai/upgradePlan.ts`).
  Each upgraded soldier counts for the strength it gains, at `weights.military`.
  While enemies stand near a town, each of them is also met by one better soldier.
- **The list of upgrades is the simulation's** (`previewUpgrades`, `sim/tech.ts`).
  It runs the sweep itself on a board with its own copy of the seat's pieces, so a
  scarce resource stops the preview at the piece where it stops play. In the test
  board, 12 Warriors stand and 9 become Swordsmen. The army is carried along a road
  of several technologies.
- **One place in a queue trains one soldier.** A node that opens two soldier types
  counts the better one. A type whose resource the upgrades used up counts for
  nothing.
- **The order of technologies is compared whole** (`firstOnTheWay`, `bot.ts`). The
  table still names the best goal inside `research.goalHorizon`. The bot then asks
  whether a shorter road should come first: that road and then the goal, against the
  goal and then that road. It asks again of each answer. The technology under way is
  always compared, and `research.orderChecks` others are. This replaced
  `research.strandWeight`, which charged a switch as if the science already spent
  were partly lost. The simulation keeps it.
- **The research plan holds both roads**: the short road and then the goal
  (`researchCommand` sends two orders). `TechGoalTable.goal` is what comes next and
  `TechGoalTable.aim` is the goal behind it. Both are live chains. This matters
  because the price of science reads how much research the plan has ahead
  (`sciencePrice`). A first version kept only the short road. Towns then built half
  as many Tablet Houses, and science at turn 80 fell by a quarter.
- Not read: whether an upgraded soldier can walk to a fight, and what more
  buildings and citizens will do to the science rate on a long road.

## New towns: the ground decides (2026-12-28)

The first part of step 5 of `docs/plans/bot-decision-forecasts.md`.

- **A new town is priced by its ground** (`explainSiteOutput`, `bot.ts`). The
  reading follows the town's citizens as they are born, gives each the best hex
  left, takes off the food it eats, and adds the improvement that a technology in
  reach would let a Worker build. The figure is points a turn, averaged over the
  horizon, with the weights that price a building.
- **The ground replaces a part of the old flat worth** (`explainTownAt`,
  `chain.ts`). `weights.city` is a town on ordinary ground, and
  `expansion.typicalGround` is the ground's part of it, so a town on ordinary
  ground is worth what it was before. The whole falls off with the number of towns.
- **A town compares several free sites** before it raises a Settler
  (`freeSitesFor`): the `expansion.sitesPriced` that pay most after the walk, and the
  nearest one. Each needs a route from the town, and the walk is the route's own
  turns. A site with an enemy near it is left out while no soldier can go along.
- **Two towns do not raise Settlers for one site.** A queued Settler claims the site
  its town would choose (`siteClaims`).
- **A Settler on the map uses the same reading**, to choose its site
  (`explainSettlement`) and to decide whether to found (`foundingHoldBack`). The
  first Settler of a seat still ranks ground by the settle table, because each turn
  it walks holds back the whole empire.
- A town with no fresh water grows slower in the forecast, as in the game.
- **Only land that the new town would get counts** (`heldBy`, `src/sim/sites.ts`). A hex
  inside a border counts for nothing, because founding does not take it. A free hex
  past the first ring counts for nothing when an older town of ours is as near, because
  its borders get there first. The next free hex takes the place. The player's Settler
  lens reads the same figures, and its hover text says when other land is taken. This
  replaced the flat charge for a site near one of our towns
  (`sites.comfortableSpacing`, `sites.crowding`).
- **A site is not credited with a hex moved from an older town.** No bot plans such a
  move. The borders are an estimate by distance, not a simulation of each claim.
- **A Worker's best few jobs are scored by the real walk** (`timedWalk`, `plan.ts`): the
  route's own turns, with the movement left on arrival, and one more turn when none is
  left. The full list still uses the straight-line estimate. Forest clearing and the
  advice on the player's board use the same reading.
- **A hex that the town's next citizen would work counts from that citizen's birth**
  (`nextCitizenTurns`). It counted for nothing before.
- **A town that changes in the middle of a build asks about its focus again**
  (`focusRoll.ts`): when it grows, gains or loses a hex, or finishes a building. The
  new focus must win by `driver.focusMargin`.
- **A town in a treaty is priced for the seat that reads it** (`tradeCityValue`,
  `tradeValue.ts`): what that seat's empire makes with the town and without it, its
  meters, the turns left in the game, and the better of a puppet and an annexed town.
  It replaced 400 gold, 100 for each citizen and the cost of every building. The price
  leaves out the town's growth and the danger it stands in. The share for annexing
  (`war.annexShare`) is still a setting.

## Plan length, gifts and planned builds (2026-12-28)

Step 4 of `docs/plans/bot-decision-forecasts.md`. The rulings are in `docs/flags.md`,
"How bots price gifts, bonuses and cards".

- **The plan counts down** (`planTurns`, `prices.ts`): 120 less the turn now, floor
  10. It was 60 turns all game. Forecasts that the settings write as "this many in 60
  turns" keep that span (`score.forecastTurns`).
- **The first town is in a hurry.** A plan of 119 turns makes a turn of waiting cheap,
  so the first Settlers walked a turn longer for better ground. A seat with no town
  now counts each turn of the walk `expansion.firstTownHaste` (3) times.
- **A gift is worth what it buys** (`explainLump`, `gifts.ts`). Gold, faith and
  culture go down the seat's own shopping list twice, with the gift and without it.
  The gift is worth the turns by which each purchase comes sooner. Science is worth
  the turns it takes off the research plan. A price is a gift with the sign turned
  round.
- **Food and production gifts** still use the table price over `incomeTurns`:
  `score.lumpTurns` (20), or half of what the plan has left if that is shorter.
- **A "build X faster" bonus is worth the hammers it reaches** (`bonusHammers`,
  `value.ts`; `buildPlan.ts`). The plan covers the next ten turns of each town: its
  queue, then the soldiers and the settler the seat is short of, then buildings and
  wonders in order of worth for a hammer, until a city project pays more. The towns
  are planned with the bonus and without it. Hammers that only the bonus brings in
  count for half, because the row they replace paid nearly as well. Before, every such
  bonus acted on a flat 6 hammers in every town.
- **One test decides what a bonus reaches**, for play and for the price
  (`productionBonusReaches`, `statecraft/evaluator.ts`).
- **Coins held back stop only a purchase that would use them** (`readBankSpend`,
  `bot.ts`). Before, the best hold row stopped every purchase worth less for a coin.
  A seat with 2,700 gold that held 6 for its wages bought nothing. The culture held
  for the next draft still stops every other use of culture.
- **Two purchases that no town makes are in the book** (`personWants` and
  `researchWant`, `wants.ts`): a great person's offer, and the rest of the technology
  under way. An offer is worth the best name it is expected to deal, less the renown
  already banked, which the choice spends, and less what it adds to later calls. The
  cards that open them (Merchant Princes, The Longitude Prize) are still priced at
  their `score.ruleShare`, which a later step removes.
- Not planned, and still forecast on their own: the Magnum Opus, a bonus toward one
  project, and a wonder that no town has queued. A bonus on a building that the plan
  is ranking takes the flat reading, because the plan is not finished at that moment.

## Whole councils: swaps, governments and Reforms (2026-12-29)

Step 6 of `docs/plans/bot-decision-forecasts.md`.

- **A swap is compared as a whole council** (`reslotDecision`, `councilWith`,
  `explainCouncilChange`). A quick reading picks the best few swaps. The bot then
  reads the empire's books with each council, on a copy, and swaps only if the
  whole empire gains. The preview follows the rules when a card that widened the
  fit leaves. A sealed chair takes no part.
- **The best council is an assignment** (`seatBest`, `councilPlan.ts`): the cards of
  most total worth that the chairs can hold together.
- **A new card is charged only for the card it pushes out** (`displacedBy`,
  `pickPricer`). It was charged for the weakest seated card before, even when the
  new card could not take that chair.
- **A new government is compared with the present one** (`adoptionTable`,
  `adoptionDecision`): its own rules, the cards its chairs can hold, and its
  Doctrine hand. If no choice gains, the bot keeps the offer for later.
- **A Reform is a plan, not a count of hands** (`reformPlan`). The bot compares a
  Reform now, a Reform after one to five more hands, and no Reform, each to the end
  of the plan horizon. A plan pays for every hand and tier from the culture income,
  which grows by `reform.incomeGrowth` a turn. After an upgrade the bot compares
  staying in the next tier with advancing every `reform.cardsPerTier` hands. A
  seat with no culture income still uses the hand count.
- The plan averages six deterministic sequences of hands. Each sequence credits
  the Order it takes, keeps it for later councils and removes it from every draw.
  The first choice uses the real draft decision and includes the costs and rewards
  of a reroll. Tier V keeps the government and the Tier IV hand count. Its first
  Order opens the Great Work if the age is still closed.
- A preview uses the seal length after the outgoing card leaves. It records the
  incoming Order in a copy of the tallies, including first-time seating rewards.
- **Uncertain:** later hands are priced on today's board, and the plan does not read
  the research age that a tier needs.

In 14 paired games to turn 110, bots with this change held about twice as many Orders
(37 against 18). Their total yields were 15% higher at turn 80 and 38% higher at turn
100. Gold income at turn 80 was 22% lower.

## Patronage, conversion, routes and alliances (2026-12-29)

Step 7 of `docs/plans/bot-decision-forecasts.md`. Four fixed settings are gone:
`independents.patron`, `religion.tideShare`, `pacts.defenceWorth`, and the
`score.ruleShare` credit of The Excommunications ("While an empire is at war with you,
its towns that follow your religion make half as much production").

- **A patronage is worth what the town's bonus adds** (`explainPatronBonus`,
  `envoys.ts`): the empire's books as the patron, less the books when it is not, and
  the Harbours or other things the seat is expected to build. It counts only for the
  turns the seat is likely to keep the town (`patronTurns`), from the pace at which
  each rival has sent envoys. The seat that is patron already gets nothing twice. The
  envoys' own yield is a separate line.
- **A conversion is a forecast** (`forecastTide`, `religion.ts`). It runs the game's own
  converter on a copy of the town, with the pressure on it now, the missions already
  placed, and its growth. A mission is worth the difference it makes
  (`explainMission`, `missions.ts`): the citizens won, the extra turns with a majority,
  and what the mission pays on turns when it is open and the town follows.
  A town that would convert anyway
  earns only the turns gained. In a town of the seat's own, it is worth what the
  beliefs would pay there.
- A learning alliance saves science only on technologies the partner knows.
  The bot uses the engine's price with and without that partner. It counts the
  current research and queue up to one term, or less if notice ends the pact.
- **A new religion counts the towns it would hold** (`foundingReach`), by the same
  forecast, from the best of the seat's towns for a holy site.
- **One worth for a route** (`explainRouteWorth`, `routes.ts`): its yields, the posts and
  connections it would open, and the envoy. The gold list, the idle caravan and the
  route swap all ask it. Before, the caravan's own choice read the yields alone.
- **A running route may be ended for a better one** (`routeSwap`), when every slot is in
  use. Both routes are priced on a copy with the route ended, so a post that was not
  established yet counts as a loss. The bot keeps the route if the better one does not
  win by `priorities.switchMargin`, if a town would go short of food, or if an enemy
  it can see stands near the new road. A new route must arrive once before it can be
  cancelled, so a bot cannot switch back and forth.
- **Alliances are priced in the same points as everything else** (`allianceWorth`,
  `pacts.ts`). A defence alliance is worth the part of the ally's army that could reach a
  rival likely to attack, less the wars the ally would bring (`defenceWorth`).
- **Uncertain:** the forecast holds the other towns still, so it does not see a neighbour
  that converts first and then presses too. A bonus that counts luxuries counts one
  that a deal lends for as long as the plan, even if the deal ends sooner.

## Personas and tuning

A **persona** (`data/ai.json`) is a sparse override of the same sheet, merged
once per seat by `aiConfigFor` — a zealot is a higher `weights.faith`, never a
second code path, and a typo'd key fails the build. The **arena**
(`arena.html`) generates its panel by walking the sheet, so a new knob appears
there with no page edit; edits become a sparse override folded *under* each
seat's persona (`setAiTuning`/`withAiTuning`, identity when untuned). A tuning
sheet never reaches a save — a tuned bot emits different commands, and those are
what the log holds.

**The bot is not a balance instrument** (the user's standing ruling): a human
plays several times the bot's tier-1 yields. Playtest is the judge; the arena is
for regressions and floors.


## Defensive firing and army tuning

- The simulation wakes fortified units when an enemy first enters their sight.
  It keeps their defensive bonus. Bots skip those alerts in the ordinary order
  queue so a unit that keeps healing cannot hide other units or empty queues.
- Before ordinary unit orders, `fortifiedRangedAttack` checks fortified ranged
  units for legal attacks. A city archer can shoot a barbarian without a nearby
  camp or a war against another nation. The existing healing policy and combat
  forecast still apply. Attacking stays on the same tile but uses the normal
  attack command, which ends fortification.
- `military.routineArmyShareByAge` scales the routine soldiers-per-city target
  and extra demand from scouted camps and hostiles. The minimum stays one
  defender per city. Nearby threats and active war forces keep their existing
  demand. The default is one in every age, so recruitment is unchanged.
- `military.screenHoldExchange` sets the damage required per counter-damage
  before melee leaves a defensive line against barbarians. It applies only
  when a healthy friendly ranged unit stands behind it and can hit the target
  from its current tile. The preview ignores whether that ranged unit has
  already fired, but keeps range, sight and combat rules. Predicted kills and
  assembled camp assaults keep their existing policy. A held attack also
  prevents a later march from leaving the position. Zero disables this
  experimental policy and is the default.
- Both settings appear in the generated Arena controls. No game rule changes.

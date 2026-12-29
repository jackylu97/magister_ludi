# Bot decisions and shared forecasts

Implementation plan for Claude. The audit used the main checkout on `decks` at `5dcbdb36`. All tasks below are open proposals. The examples describe that revision. Use the latest rules when implementing. If a fixture has changed, preserve the situation in a small test.

**Goal.** When a bot chooses an action, measure what the player can do sooner, gain or avoid losing because of that action. Use the same engine rules and the same forecast for Orders, technology, purchases, production and advice. Keep a cheap first comparison for large lists of options.

Start with [the current bot spec](../bot-priorities.md), [the game rules](../README.md) and [the decisions of record](../flags.md). Update the bot spec as each change lands. Keep gameplay rules, card data, difficulty bonuses, leader balance and save format fixed during these comparisons. The proposed search sizes and time windows below are starting points for testing.

## Delivery order

Each row is a separate change that can be tested and reverted. Complete the first working example before building a general framework for the rest.

| Step | Deliverable | Depends on | First check |
| --- | --- | --- | --- |
| [0](#step-0) | Reproduce the audit and record a baseline | Current build | Same starting state and settings on both sides |
| [1](#step-1) | Shared facts, time horizon and safe reuse | 0 | Cached and fresh readings agree |
| [2](#step-2) | Research and automatic unit upgrades | 1 | Nine upgrades in the Bronze Panoply example |
| [3](#step-3) | Expected value of a real replacement hand | 1 | Free reroll of the Thales hand |
| [4](#step-4) | Town queues, spending, gifts and purchase commands | 1–3 | One gift changes one purchase date |
| [5](#step-5) | Settlement, Worker travel and the value of a town | 1, 4 | Better land changes the decision to train a Settler |
| [6](#step-6) | Real council swaps, government adoption and reform | 3, 4 | A displaced card loses its effects in the preview |
| [7](#step-7) | Patronage, religion, trade and alliances | 1, 4, 5 | Malacca responds to actual Harbours |
| [8](#step-8) | Army needs, campaign targets, naval choices and healing | 2, 4, 5 | Upgrades change recruitment needs |
| [9](#step-9) | Wagers, Great Work funding and Projection | 2–5, 8 | Compare finish turns with and without more research |
| [10](#step-10) | Remove remaining flat card values and verify the full system | All relevant forecasts | Every live effect has an explanation and an action path where needed |

Steps 2 and 3 can proceed independently after step 1. The first part of step 5 can use today's production estimates. During steps 4–9, migrate the cards that use each forecast. Step 10 checks for omissions. Do not hold all card work until the end.

**Suggested first review.** Show the upgrade list, the reroll comparison and the two settlement sites from the audit. Include the ordinary bot's choice, the new choice and the time each calculation took. This gives us three different checks on the design before we change more decisions.

<a id="step-0"></a>
## 0. Preserve a useful comparison

Use [recordedGame](../../test/sim/recordedGameHelpers.ts) and the turn lists in [recordedGameSpecs](../../test/sim/recordedGameSpecs.ts). Load a fresh state for each test. Specify player IDs as stored in the game, starting at zero. Keep a small synthetic case for each rule so a later fixture update cannot erase the test.

The audit used `six-standard`, `six-duel`, `decision-standard`, `driver-standard` and `worker-standard`. They supplied 29 board snapshots and 142 active bot observations. Repeated turns share players and towns. These counts demonstrate possible errors. They cannot establish a change in win rate.

| Fixture | Turn | Player ID | Observation to reproduce |
| --- | ---: | ---: | --- |
| `driver-standard` | 51 | 4 | Completing Bronze Panoply upgraded 9 of 12 Warriors to Swordsmen, from 20 to 35 strength. |
| `driver-standard` | 61 | 4 | Switching away from 188 invested science cost Castellany 1,181 score points. The engine preserves that science. |
| `driver-standard` | 51 | 0 | Thales of Miletus scored 224. A single draw averaged 212. The best of three averaged 280.2. The reroll was free. |
| `worker-standard` | 57 | 2 | River Mother scored 32. A free Belief reroll was worth 50.2. |
| `six-standard` | 21 | 4 | Sites (48, 20) and (53, 21) scored 15.0 and 107.2. Each gave the expansion calculation 184.11 with other costs held equal. |
| `decision-standard` | 97 | 0 | Reform took precedence over scoring four offered Orders. |
| `six-standard` | 119 | 4 | Cinderhold could contribute 140.8 points from production, 364 from science or 48 from culture. The bot chose production. |

For each decision save the fixture, turn, player, candidate IDs, legality, terms, winner, command and active tuning. Retain the baseline revision and one command to reproduce the run. Use local diagnostics outside the save. Log the first different decision before comparing later turns. A changed command can change all subsequent deals and battles.

Keep two types of checks separate.

- **Identical behaviour.** For caching, profiling and extraction of shared functions, require the same command sequence, resulting state, random state and scores. Compare cached results against a fresh calculation on the same input.
- **Changed policy.** For each intentional change, show why the first decision changed. Test the rules and relative ordering on small examples. Keep deterministic replay tests. Review any changed reference results before updating them.

<a id="step-1"></a>
## 1. Share facts and forecasts without rebuilding every turn

### Keep the existing decision loop

Start in [bot.ts](../../src/ai/bot.ts) at `botSitting`, `seatContext` and `nextBotDecision`. Keep [the phase order](../../src/ai/sittingPhases.ts) and the [frozen board checks](../../src/ai/frozenBoard.ts). Diplomacy and spending run early. Research, the council and housekeeping run after the main loop. The early phases need to see what later choices will probably cost. Provide that information through the shared plan.

Attach forecasts to the existing planning session for one player. Keep them out of `GameState`. Use small pure functions that accept only the facts they need. The engine owns eligibility, costs, movement, yields, upgrades, draw probabilities and command effects. The bot owns time estimates, uncertainty, priorities and selection.

| Layer | Concrete inputs and outputs | Existing home |
| --- | --- | --- |
| Current facts | Town rates, production progress, research, treasury, active effects, resources, unit roles and visible threats | [readings.ts](../../src/sim/readings.ts), [townFolds.ts](../../src/ai/townFolds.ts), `ValueContext` in [value.ts](../../src/ai/value.ts) |
| Plans if the candidate is skipped | Expected build and purchase dates, committed funds, assignments, research path, likely fights and time left | [wants.ts](../../src/ai/wants.ts), [chain.ts](../../src/ai/chain.ts), [plan.ts](../../src/ai/plan.ts) |
| Candidate effects | Changed balances, units, dates, towns, available actions and costs relative to that plan | Engine previews plus a short forecast in `src/ai` |
| Decision | Legal command, current alternative, named gains and losses, score and any reason to wait | [decision.ts](../../src/ai/decision.ts), [advisor.ts](../../src/ai/advisor.ts) |

A useful first interface is a list of changed events. Each event records the turn offset, affected town or unit ID, the old result, the new result and which readings it depends on. For a score, keep the existing `Appraisal` and `ValueTerm` structures. Never use a display label to identify a resource, card or action.

### How to calculate a difference

1. Freeze the current priorities for this comparison. Build the best feasible plan from existing queues, savings and cheap rankings. Always include waiting or keeping the current choice when legal.
2. For each shortlisted candidate, change its direct inputs and repeat only the affected parts of the plan. Advance to events such as a completed building, growth, the end of a deal or the arrival of a Worker. Skip turns on which rates and options stay the same.
3. Compare the two plans over the same window. Value one-time gains when they arrive. Value changes in income only over the turns they apply. Subtract purchases, upkeep and displaced benefits once. Use the same units on both sides.
4. If the effect changes a priority, allow one further update to the affected choices. Example: a technology upgrades the garrison, so a town can cancel a proposed recruit and bring forward a Granary. Count only the Granary benefit that comes from finishing it sooner. Stop after that update. Recompute after the chosen command actually succeeds.
5. Return the terms that produced the decision. Preserve `foldTerms(terms) === score`, stable iteration and existing tie order. Keep an estimate label when the result depends on another player.

Use the current [delay and price functions](../../src/ai/prices.ts) as the starting point. Cap the useful life of an effect by its duration, the planning horizon and a credible game end. A hard deadline such as Projection is different from a guess about when an opponent might win. Keep the existing horizon when evidence is weak. Use [the world clock](../../src/sim/worldClock.ts) for age deadlines only. Age V can open early.

Do the comparison in total value over the window. At a caller that expects a rate, convert the **whole difference** once to the caller's score units. Put tests around that conversion. Do not discount a benefit twice by shortening its earning window and applying the same delay factor again. Avoid recursion by passing the existing ranked list into a preview. A purchase preview must never rebuild the full list of purchases that called it.

### Reuse rules and performance

Use [slate.ts](../../src/sim/slate.ts), [decisionMemo.ts](../../src/ai/decisionMemo.ts) and the current town comparisons. Start with reuse inside one decision. Extend to the full sitting only after fresh and cached answers match. Isolate all hypothetical boards, recursion guards, players and tuning overrides. A turn number alone is insufficient.

| Change | Refresh | Reuse if dependencies still match |
| --- | --- | --- |
| Ordinary movement away from a town | Local reach, threats, occupied tiles and affected paths | Town output, research costs and hand probabilities |
| Garrison arrives, a unit is lost or a resource becomes available | Relevant card conditions, supply, upkeep, affected towns, upgrade list and empire totals | Unrelated town facts |
| Growth, a building completes or a Worker changes a tile | Affected town, useful tiles, queue dates and empire effects that depend on counts or ranks | Unaffected town calculations and draw odds |
| Card swap, reform, deal expiry, conversion or change of owner | Changed effects, eligibility, thresholds, affected towns and dependent plans | Only facts proven independent of the change |
| Purchase or reward | Spendable balances, next affordable actions and the actual result of the command | Unchanged geometry and card pool probabilities |

Treat an unknown dependency as a reason to refresh. A population change can affect the four largest towns. A single lost luxury can affect every town. Reopening a decision phase and invalidating a cached fact are separate operations. Add a phase event only when a test shows a missed action. Keep the existing end checks against repeated changes of mind.

**First two speed improvements.** Keep them in independent commits so a change of policy cannot hide a cache error.

- In [the card evaluator](../../src/sim/statecraft/evaluator.ts), investigate `readingAtRest` and the calls to [`happinessOf`](../../src/sim/meters.ts). Use one guarded reading per board, player and valid revision. Keep values taken while excluding an effect separate from the full calculation. In two turn-119 trials, temporary reuse reduced full turn time from 8.20 to 6.66 seconds and from 8.65 to 6.29 seconds. Both retained all 260 commands. Reproduce this on other boards before enabling wider reuse.
- [`townWorkCount`](../../src/sim/cities.ts) scanned 22.6 million tile positions on the turn-81 profile. Count placed improvements once by town and type. Subtract the excluded tile only if its owner and type match. Preserve the current distinction between a placed work for a construction limit and a working improvement for yields. Test pillage, repair, replacement and a change of owner.

In [driver.ts](../../src/ai/driver.ts), count why a plan stops during application. Reuse valid economic readings when planning resumes. Preserve checks for command legality, offers, combat outcomes, IDs and random results. Defer any attempt to skip or reorder later commands until measurements justify it.

**Checks.** Use `setSlateShadow` and `setDecisionMemoShadow` to compare fresh results. Test a move that leaves income unchanged, a garrison bonus that changes it, an effect that crosses a happiness threshold and a rejected command. Verify that previews leave state, random draws and the command log unchanged. Keep advice in the existing worker. Filter the input facts and the reasons shown to a human by what that player can see. Test two boards differing only in hidden enemy information.

<a id="step-2"></a>
## 2. Research should value what changes on completion

**Start here.** Inspect `techGoalTable` in [bot.ts](../../src/ai/bot.ts), `techChain`, `unitTerm` and `unitRefusal` in [chain.ts](../../src/ai/chain.ts), `researchPathForecast` in [value.ts](../../src/ai/value.ts) and `upgradeUnits` in [tech.ts](../../src/sim/tech.ts).

1. Extract the engine's ordered upgrade calculation so a preview and execution share it. For each existing unit, return the ID, old and new type, health change, supply change and gold cost. Follow `state.units` order. Reserve scarce resources as each upgrade occurs. Respect exceptions to the supply gate, skipped generations and the retool cost even when the current cost is zero.
2. In tests, complete one technology on a copy through `grantCapturedTechnology` for the audit case. Also test ordinary completion and a purchased completion. Compare the preview with the engine by unit ID. Do not clone the entire map per technology during normal play.
3. Split the research score into immediate improvement of existing troops and future training opportunities. Compare the old and new soldier in the same role. Include health, supply and whether it can reach a likely fight. For new units, count feasible training or purchase slots. A choice of three types for one slot can only produce one unit. Check for changes to city defence separately.
4. For a path with multiple technologies, carry the upgraded roster and remaining resources forward. Share common path prefixes. Use forecast growth, buildings, bonuses ending and saved science to update completion dates for the best paths. Retain the current time estimate for distant options. Test multiple technologies finished by one overflow.
5. Compare finishing the present technology first with switching now and returning later. Use `researchExpansion`, the stored progress on each node and the date of each useful unlock. Replace `research.strandWeight` for paths with a full comparison. Keep a switching margin and existing mandatory deadlines. A near-finished prerequisite should often win. A technology that immediately saves a town can justify a switch.
6. Inventory the abilities currently receiving `research.abilityValue`. For each, find the first legal action or changed outcome it enables. Embarkation gains value if it opens a useful crossing. A route or recruitment ability gains value when the player can use it. Preserve the special Great Person gate and rite logic. Remove blanket credit where a measured plan already includes the benefit.

**Acceptance.** Across the audited 264 currently available technology choices with unit unlocks, 41 upgraded existing units and 33 upgraded more than one. Recheck that distribution with the engine. Test identical armies with abundant supply, scarce supply and no supply. The preview must give nine upgrades in the first example. Checking each Warrior independently gave twelve. Test the same unlock with no existing Warriors. The training option can still have value.

On 39 research tables with progress, dropping the extra switching penalty alone changed the highest score three times. Use these as comparisons, not as required winners. Add cases to `aiTechValuation.test.ts` and `aiBeelineTable.test.ts`. Check `aiGreatPersonGate.test.ts` and `aiThreatUpkeep.test.ts`.

<a id="step-3"></a>
## 3. Price the best legal choice in a hand

Use [the draft rules](../../src/sim/statecraft/draft.ts), [Great Person offers](../../src/sim/greatPeople.ts) and [Belief offers](../../src/sim/religion.ts). Connect `greatPersonDecision`, `beliefDecision`, `doctrineDecision`, `orderDecision` and `rerollDecision` in [bot.ts](../../src/ai/bot.ts) and [council.ts](../../src/ai/council.ts).

**Decision rule.** Keep the best available option unless the expected best choice after a redraw, plus actual reroll rewards, less the value of the payment, is higher. Include passing only for an offer that permits it. Use the existing payment gates. If spending a free reroll today removes another opportunity, price that opportunity under the actual rule.

- Obtain the options, weights, number of draws, exclusions and position constraints from the same sources as the dealer. Preserve Great Person families, rarity-first Order draws, Doctrine deck positions and fallback pools, Belief restrictions and reroll-specific hand widths.
- Score each distinct option once for the current player and board. Store draw probabilities separately from option scores. Use the best feasible seating result for Orders once step 6 is ready. A card that pays on draft can be useful even when it cannot sit.
- For a small pool, enumerate legal draws without replacement. At each step use the remaining weights. Multiply probabilities along a branch, take the best available score at the end, then sum across branches. This is also the reference calculation for tests.
- For a uniform pool of `n` distinct choices sorted from lowest to highest score and a draw of `k`, the probability that rank `i` is best is `C(i−1, k−1) / C(n, k)`, with ranks starting at one. Cap `k` at the pool size. Handle empty offers separately. Use this fast calculation only when all subsets are equally likely.
- For larger weighted or restricted pools, reuse shared probability calculations or a bounded deterministic approximation. Compare it with exact small cases, especially decisions close to the price of a reroll. Never sample future game draws. Remove `widerHandShare` on callers that already evaluate the actual width.
- Reuse the calculation for `draftPlan`, `expectedBestOrder`, `expectedGreatPersonWorth`, paid offers, free hands, increased rarity and The Second Reading. Price the first free reroll only if a player would benefit from using it. Avoid recursive forecasts of another copy of the same reward.

**Acceptance.** With three equally likely choices and two draws, the best individual card appears with probability 2/3. Check a one-card hand, a forced pass, equal scores, one remaining card, a restricted Doctrine position and a free reroll. Keeping the original item scores and costs changed four of eight legal Great Person or Belief decisions. Besides the two free examples, Su Song in `six-standard` turn 123 player 3 scored 1,088.4 against 1,268.3 after paying 50 faith. Ibn Sīnā in `six-duel` turn 97 player 5 scored 740.4 against 1,003.9 after paying 80 faith. Confirm these before changing the value of faith.

<a id="step-4"></a>
## 4. Tie gifts, construction and spending to the same plan

Use `productionTable`, [queue validation](../../src/ai/queue.ts), `wantBook`, `savingRows` and `shadowPrices` in [wants.ts](../../src/ai/wants.ts), [army upkeep](../../src/ai/armySupport.ts) and `explainLump` in [prices.ts](../../src/ai/prices.ts).

### Town production and growth

Project about ten turns for each relevant town, capped by the useful time left. Start with the actual queue, progress and remaining cost. When the queue runs out, fill it from a cheap existing ranking. Respect prerequisites, unique buildings, resource use, defence needs and competing wonder projects. After an item completes, update only the yields and options it changes. A town finishing a building must reconsider its next job.

For a production bonus, compare the two schedules. Read the real rate for each eligible item, including other modifiers and rounding. Count earlier output and freed turns. Do not also award all the saved production if its next use already appears in the schedule. Include partial progress near the end only when it has a credible later use.

**Examples.** The Guild of Builders should gain value with real building projects in productive towns. The Spear Makers should gain value with planned military training or purchases. Use the engine's actual purchase cost. A 40% increase in purchasing power need not mean a 40% reduction in price. The Gilded Scaffold needs a legal, useful wonder the player can afford in time.

### One-time gifts and recurring income

- For gold, faith and culture, make two copies of the small spending schedule. Apply the gift to one. Respect upkeep, other reserves, pending choices, currency substitutions, prerequisites and shared purchase limits. Use culture for legal drafts and upgrades under the actual meter rules.
- For production, science and food, advance the affected build, research or growth threshold. Carry valid overflow. Include the value of the next citizen's best available job, the new costs to the town and changes to later dates.
- For a free unit or building, measure actual ownership from delivery. Include maintenance, supply, legal placement, duplication, any freed queue slot and whether the item replaces something already planned.
- Remove the general division by `score.lumpTurns` for these forecasts. Audit every caller of `explainLump` and `lumpOfPoints`, including costs and rerolls. A separate tunable duration can estimate future gold income, capped by time left. Convert each competing option to the same scale before comparing it.
- Give a partial gift credit for bringing a useful purchase closer. Example: if a Worker costs 100, the player has 80 spendable gold and earns 10 per turn, a gift of 20 advances it two turns. If the player would buy it immediately anyway, apply the extra funds to the next priority. Never give both the full Worker value and the value of the same 20 gold.

### Let the bot use the actions that it prices

Extend `Want` with typed action data for the following commands from [commands.ts](../../src/sim/commands.ts). Preserve the existing differences between an unaffordable future purchase, money being saved and a command legal now. Recheck eligibility at execution. A successful purchase can open a mandatory choice or change the research queue.

| Action | Planner and execution |
| --- | --- |
| `purchaseGreatPersonOffer` | Use `greatPersonPurchaseError` and the actual quote for `gold`, `faith` or `scholarDraft`. Respect recruitment requirements, offer already open, family and allowed payment. Compare the expected offer with waiting for natural recruitment. Include any effect on the next recruitment cost. Use `chooseGreatPerson` when the real offer arrives. Covers Merchant Princes and Sacred Patronage. |
| `buyResearch` | Use `researchPurchaseError` and `explainResearchPurchase` for the current aim and legal currency. The Longitude Prize can finish research. Compare the turns gained, upgraded army and earlier queue items with the alternative purchase. If a different aim is required, first choose it legally and then refresh the quote. |

**Acceptance.** Each action needs one position where the bot issues a successful command and another where it saves instead. Cover a locked purchase, different currencies drawing on the same funds, an expiring discount, a duplicate free grant, a town building only units and a queue that changes halfway through the window. The original snapshots had no eligible purchase for either new command. Use constructed fixtures here. Verify `aiWants.test.ts`, `aiProductionQueue.test.ts`, `aiPrices.test.ts` and `aiDeficitPrice.test.ts`.

<a id="step-5"></a>
## 5. Value the town before committing a Settler

Start with `settlerTerms`, `siteProbe`, `explainSiteValue` and `settlerReading` in [bot.ts](../../src/ai/bot.ts). Follow [site claims](../../src/ai/settlerSites.ts) into `expansionChain` and `foundingHoldBack` in [chain.ts](../../src/ai/chain.ts). The detailed site score currently appears in the expansion explanation with a weight of zero. The later movement choice uses it.

1. Use the existing site score to shortlist two or three promising free sites and keep a nearby alternative. Check claims, reach, safety, legal founding, escorts and water crossings. Include the option to produce something else. A nearby poor site should not hide a better reachable site.
2. Forecast training or buying, waiting for an escort, travel and founding. Project the first worked tiles, next citizens, improvements and benefits triggered by founding. Use the same meter losses as the engine, including changes to existing towns. Account for travel by a Worker rather than assuming an improved tile on arrival.
3. Replace the generic part of the new-town payoff with the expected useful output of that site. Retain effects that apply once per new town. Avoid adding the raw site score to a second estimate of the same tiles. Compare against the best alternative use of the producing town or treasury.
4. Share the result across training, buying, escorting and deciding whether to found. For a Settler already on the map, exclude the price already paid. Refresh a destination when another player claims it or the route becomes unsafe. Prevent two proposed Settlers from claiming the same ground, escort, luxury or Worker.
5. In [plan.ts](../../src/ai/plan.ts), retain cheap travel estimates for the full improvement list. For the finalists use `memoPath` and `memoTurns` from [routeMemo.ts](../../src/ai/routeMemo.ts). Include Worker training, movement left on arrival, charges, repair, clearing, work duration and existing assignments. Count a tile's output from the first turn a citizen could work it. Preserve separate benefits such as connecting a resource.
6. Recheck citizen focus when growth, a new tile, a changed building or a changed effect materially changes the best assignment. Keep the margin and neutral comparison used to prevent focus changes from causing a loop.

**Check the isolated case.** On `six-standard` turn 21 player 4, pass both audit sites separately to the expansion calculation with distance four, three authority, one happiness, the same safety and no other Settlers committed. For this diagnostic use `walking: false`, `coming: 0` and `ahead: 0`. Check that better output raises the score. Then test actual routing, an unreachable rich site, an expiring luxury and a position where all sites lose to a building. Keep tests for expansion after an early loss. Avoid fixing overexpansion with a universal town cap.

**Use the same comparison after capture.** In [tradeValue.ts](../../src/ai/tradeValue.ts) and [diplomacy.ts](../../src/ai/diplomacy.ts), the current price starts at 400 gold plus 100 per citizen before age and building adjustments. Annexation assumes control is worth 20% of puppet output. Evaluate the town from each prospective owner's position. Compare a puppet, direct control, trade and razing where legal. Include unrest, authority, happiness, resources, exposure and what control lets the town build sooner. Reuse the existing acceptance rules for the other player. A valuable building that has no current use should not automatically command its full construction cost.

<a id="step-6"></a>
## 6. Compare legal councils and the cost of reform

[The AI council](../../src/ai/council.ts) has separate decisions for filling chairs, replacing cards, adopting a government, choosing an Order and reforming. Share a final comparison across them, `draftPlan` in [wants.ts](../../src/ai/wants.ts) and the next-hand forecast.

**Real swaps.** [The engine's impact preview](../../src/sim/cardImpact.ts) can grant a temporary extra chair to isolate one card's effect. That is useful for inspecting a card. It overstates a swap that must remove a supporting card. The current `replacementCost` also selects the weakest seated card even when the new Order cannot use its chair.

- Keep the current quick ranking. For the best two or three changes, ask [the council rules](../../src/sim/statecraft/council.ts) which seats are legal. Use `slotOrderError`, `unslotOrderError`, `chairFitWithout` and `councilRefit` where applicable. Apply the legal sequence on an isolated preview. Respect locks, special layouts, counted chairs, forced reseating and any remaining seal time.
- Compare the actual before and after empires. Include lost bonuses, changes in thresholds, remaining actions and triggers that really fire. Pay a draft grant once. A card that cannot sit now can have a future use after a lock expires.
- When evaluating a government, preview the actual layout and refit the current cards before valuing extra chairs. Include the cost of losing the old arrangement. Always compare keeping the current council.
- For example, replacing a happiness Order can lower the science and culture paid by The Mandate of Heaven. Include that loss when valuing the new card. The Arte di Calimala only helps when eligible gold buildings affect other active cards in the right towns.

**Reform.** In the audit, 15 of 16 pending hands allowed reform. Three reached `reformDecision` before scoring any current option. Compare reforming immediately, taking the best available Order then upgrading later, and a legal redraw. Preserve forced choices such as a second pick. If the pool is exhausted, follow the engine's rule.

Use `reformError`, `draftCostAfterReform` and the actual upgrade timing in [draft.ts](../../src/sim/statecraft/draft.ts). Account for any price already paid, the pending hand the command discards, future culture income, time to afford the next offer, chairs, government effects, age restrictions and the remaining game. Four previous picks can remain a fallback when the forecast has little evidence. In the interface this action is called Upgrade.

**Acceptance.** Test a weak card in an incompatible chair, a locked seat, a card that changes which cards fit, a hand worth keeping beyond four picks and a weak hand worth sacrificing earlier. Compare each preview to a real legal sequence on a copied state. Cover `aiSeatable.test.ts`, `aiCommissionChair.test.ts`, `aiCardStamp.test.ts` and `aiEndCheckLoops.test.ts`.

<a id="step-7"></a>
## 7. Patronage, religious influence, routes and alliances

### Independent towns and religion

[envoys.ts](../../src/ai/envoys.ts) and [missions.ts](../../src/ai/missions.ts) add a fixed patron bonus of 12. Keep `envoyOutcome` for whether the action gains patronage. Share one estimate of the actual [independent town effects](../../data/independents.json) across missions, routes and other sources of envoys.

- Compare income and legal actions with and without patronage. Price only the difference in the length of time the player is likely to hold it. Do not pay for patronage again if the player already has it. Keep the ordinary envoy yield separate.
- Test Malacca with zero and four Harbours. Four give 16 gold and 12 food per turn before modifiers. Kilwa should respond to different luxuries, including a deal about to expire. Check whether a planned Harbour makes a later benefit credible.
- Use `explainPressure` in [religion.ts](../../src/sim/religion.ts). Calculate current pressure once per affected town. For each mission, compare the expected conversion date with and without its pressure and charges. Include competing pressure, population changes and other missionaries already committed. Stop after the relevant majority change or the forecast window.
- Replace the default 50% credit for a town that does not yet follow. Credit the citizens actually reached and benefits earned while the majority holds. A town about to convert on its own may justify only one earlier turn. Apply this to domestic missions too. The Excommunications needs both a war and enemy towns likely to follow the faith.

### Routes and alliances

[Route planning](../../src/ai/routes.ts) values new routes. Add an explicit choice to retain or replace an existing one. In the audit, 63 of 142 player observations had at least one route whose first trip was complete. That is a count of legal cancellations. Profitability still needs a comparison.

1. Recheck when a new destination opens, a treaty changes, a route becomes eligible for cancellation or a town's needs change. Use `cancelRouteError` from [trade.ts](../../src/sim/trade.ts).
2. Compare the current route with the best feasible alternative **after** previewing `endRoute`. Check post closures, origin and destination output, slot availability, trade partners, food, distance, danger and any restart costs. A post lost on cancellation can invalidate the proposed route.
3. Only issue `cancelRoute` if a legal restart gives enough improvement to cover switching. Revalidate `startRoute` after cancellation. If the board has changed, replan the idle trader. Prevent repeated cancellations and attempts to reuse a busy trader.
4. In [pacts.ts](../../src/ai/pacts.ts), price trade, culture, learning and faith through the existing yield priorities over the expected duration. Replace the fixed six points for defence with expected help on a reachable front. Consider the risk of joining an unwanted war. Retain legality and the partner's acceptance test.

**Acceptance.** Cover first trip incomplete, a better partner, an almost mature post, a route needed to feed a town and a route vulnerable to plunder. For alliances, compare the same partner on an accessible frontier and across an impassable sea. Verify that no new path evaluates hidden player information for human advice.

<a id="step-8"></a>
## 8. Recruit for a purpose and choose a reachable target

Keep [the local tactics planner](../../src/ai/tactics/unitPlanner.ts). This work concerns which troops to train, where to send them and when to take a strategic action. Avoid running a full tactical search to price every card.

**Army coverage.** Start with `levyReading`, `garrisonOwed` and `strikeForce` in [campaign.ts](../../src/ai/campaign.ts), plus `explainMixCraving` in [bot.ts](../../src/ai/bot.ts). Keep the current defence minimum, upkeep checks and persona preferences. The current routine target starts from a per-town count. Use that as a fallback when threat information is sparse.

1. List threatened towns, known camps, escorts and current campaign objectives. For each, estimate the turn of contact and the roles needed. Include melee that can hold or capture, ranged fire, fast response and siege.
2. Assign existing troops, credible upgrades and units now training to those needs in stable order. Exclude defenders who cannot arrive in time. Avoid assigning a soldier to two simultaneous fights. A fortified front line supported by archers can cover a camp with fewer units.
3. Ask what loss an extra recruit prevents or how much sooner it permits a capture. Compare its training time, travel, upkeep, supply and displaced town production with infrastructure. Reconsider the opening Scout rule in `productionTable` when the empire already has adequate exploration, is boxed in or needs immediate defence.
4. Use those same likely contacts for combat-related effects. For The Pré Carré count likely enemy turns inside the borders, excluding troops likely to leave or die first. For uncertain future wars, show a range or reduced confidence. Avoid awarding a large bonus for a nominal war with no reachable opponent.

**War and peace.** Keep immediate attention on an enemy Projection. For ordinary wars, `campaignTarget` currently ranks by distance with a garrison tie-break. Shortlist a few towns, then use `campaignRoad`, legal approach tiles, projected field strength, walls, garrison, likely reinforcements and the need for a melee capture. Estimate arrival, turns to capture, expected losses and the town value from step 5. Use the same result in `explainDeclaration`, march orders, reinforcement and `explainPeaceScore`. Preserve explicit war and peace rules. A loss that secures an early capture can be worthwhile. Compare it with the cost of delay.

**Naval units.** Technology can earn credit for a ship that the production code always rejects. First stop giving full future training credit to an action the bot cannot take. Keep the other benefits of the technology. Then implement a small complete case for a coastal threat. Verify launch, connected water, a reachable objective, a legal firing or interception position and an order the ship can execute. Check the current unit movement and tactical filters. Connect recruitment and faith purchase to that role only when it works. Expand later to useful coastal attacks. Keep inland towns and isolated water out of the demand estimate.

**Apostles.** Add `healAdjacent` to the Apostle's legal alternatives. Ask `healAdjacentError` and `healAdjacentPreview` in [religion.ts](../../src/sim/religion.ts). Credit actual health restored, especially a prevented death or a defender able to hold. Compare the charge with spreading, leaving a relic and waiting. Respect use of the final charge. The eight legal heals found in the saved positions restored zero health. Construct a useful healing position and keep a zero-benefit case.

**Acceptance.** Test a rear army separated by a river, a missing siege unit in a large army, an accessible weak town beyond a closer fortified one, a town the army cannot hold, a viable coastal defence and a coast with no target. Compare defenders lost, turns to contact, unsuccessful marches, captures and accidental loss of home towns. Keep `aiWarConduct.test.ts`, `aiLevy.test.ts`, `aiTactics.test.ts` and `aiGarrison.test.ts` in the check.

<a id="step-9"></a>
## 9. Use the likely finish turn for wagers and the Great Work

### Wagers

[The current wager forecast](../../src/ai/wager.ts) projects the last age's pace. Use the actual reading and remaining age time first. Distinguish accrued totals from counts at the deadline. For science and culture, add expected rates between scheduled completions. For purchases and buildings, count events the plan can pay for or complete. Carry forward only the parts of past growth that the schedule does not already include.

For a close choice, compare a conservative case with the scheduled case. Estimate the chance of passing each mark and add the expected beads. If the bot would need a poor purchase to reach the next mark, include its cost. Preserve the existing fallback when the previous age or timing data is missing. Test early Age V closing a wager, a known income loss and a late surge after a building opens. Leave wager marks and the immediate Age V rule unchanged.

### Great Work funding and spending

Use [the bot's Great Work decisions](../../src/ai/greatWork.ts), `beadChain` in [chain.ts](../../src/ai/chain.ts) and [the engine's contribution and purchase calculations](../../src/sim/greatWork.ts). Read the current stage thresholds, bead effects and Projection duration from [the data](../../data/greatWork.json).

**Why change this.** The bot wants seven beads. Each bead adds 5% to points. There is no minimum for Projection. While below seven, the bot subtracts twice the town's science from its science option. Of 109 eligible town observations, 45 had science as the highest gross contribution. The penalty gave science a negative score in all 45. In Cinderhold, the difference between science and production was 223.2 points each turn. Whether that gain is worthwhile depends on what the research would finish.

1. Estimate each town's legal contribution through `explainGreatWorkContribution`. Include ordinary production as a fourth option. When science or culture funds the work, ordinary production stops. Account for the chosen yield being consumed once. Keep a valid ordinary queue for the return to normal production.
2. Build a small set of empire plans. Compare the fastest immediate contribution, retaining enough research for a useful technology or bead, finishing imminent high-value buildings and protecting a threatened town. Start from the best local rates and change one town at a time. Avoid evaluating every combination of towns.
3. For each plan, advance to the next stage, purchase, research completion, change of rate or projected finish. Apply the bead bonus only from the time it arrives. Use the engine's upgrade and payout rules. Do not assume Alchemy itself awards a bead. Test whether Multiplication pays back its extra delay before completion.
4. Compare no purchase, enough points to save a turn or reach a stage, and the maximum affordable purchase after required reserves. Use the engine's actual quote for each currency. Keep funds for a necessary defence or a better alternative. Honour the capital requirement. Recheck the plan when a boon or purchase changes the situation.
5. Choose the earliest finish the empire can reasonably defend. Prefer a cheaper plan when finish and risk are tied. Keep a margin to prevent repeatedly changing a town's funding. Give the next command to the current phased driver, then update the affected plan after success.

### Stage rewards and Projection

Replace fixed reward scores in the boon choice. For Earth, count what finishing the actual queues advances. For Water, price the current technology completing now. For Air, price the Doctrine offer and useful free rerolls. For Metal, check the five melee units against actual roles and arrival. For Fire, estimate fights during the bonus. For Wood, assign the new citizens to productive work and account for costs. Preserve any real commission benefit from repeating an element.

Use observable opponent progress when estimating rival finish dates. The existing estimate can substitute our own rate for a rival's. If the public history is insufficient, show uncertainty. Do not introduce a private history that replay, a worker or a resumed plan cannot reproduce.

For each legal Projection town, estimate time for visible threats and friendly relief to arrive. Include walls, garrisons, approach routes and whether an enemy can finish a capture within the seven turns. Keep the existing response to a rival's active Projection. Separate the chance of breaking it from the score for winning the rest of the war.

**Acceptance.** Test a bead due next turn that saves time, a bead arriving after the work would finish, science winning below seven beads, an ordinary defender winning over all funding options, a purchase too small to affect any deadline, and a smaller town safer than the capital. Verify turn rounding, overflow, stage choices and resumed queues in `greatWorkBot.test.ts`. Report how often the new plans actually change funding and the winning turn.

<a id="step-10"></a>
## 10. Finish effect coverage and compare results

### Keep one calculation for each kind of effect

Use [the effect evaluator](../../src/sim/statecraft/evaluator.ts), [the impact preview](../../src/sim/cardImpact.ts), [AI valuation](../../src/ai/value.ts) and [the tuning sheet](../../data/ai.json). Recount the live effects on the implementation branch. The earlier discussion mentioned 55 cards and 44 prices. Those counts can change as the card pools change.

- Build an inventory from the active small and full pools. Include Orders, Doctrines, Beliefs, commissions, Great People and wonder grants where they call the same code. For each effect record the rule, current scorer, forecast, executable command if any and test case. Check effects inside mixed cards individually. A direct yield can hide an unsupported second effect.
- Classify each component as measured by the engine, forecast by the bot, explicitly irrelevant in this position, or unsupported. Distinguish a valid zero from a missing estimate. Report cards that can be drafted but whose action the bot cannot take.
- Reuse the six original readings for builds, spending, empire changes, fights, religion and hands. Use the four extensions for research, town development, military coverage and victory timing. For a special case such as The Scouts' Reports, estimate new actionable information, such as camps the bot can plausibly reach. Avoid valuing every camp as a guaranteed reward or inspecting hidden locations to decide whether to reveal them.
- Remove obsolete per-rule shares from `score.ruleShare` and code as the replacement passes its tests. Retain `score.unknownEffect` as a diagnostic fallback for future content. Fail a core coverage test if any live effect relies on that fallback, the generic `other` share or an unhandled action. Keep explicit treatment for effects that are truly cosmetic or already accounted for elsewhere.
- Keep tunable preferences such as acceptable risk, time windows, search limits and switching margins in [ai.json](../../data/ai.json) and [aiConfig.ts](../../src/ai/aiConfig.ts). Check per-player overrides, personas and the generated arena controls. Remove unused parameters. Delay a wider tuning run until the effect and command coverage checks pass.

### What to run and report

Use narrow tests for each change. Put small fixtures and rule checks in core, long paired games and multi-turn replay sweeps in the slow tier. Keep shared helpers in ordinary modules. These examples use existing files and scripts from the repository root.

```sh
npx vitest run test/sim/aiDecisionMemo.test.ts test/sim/aiSittingMemos.test.ts test/sim/aiAdvisor.test.ts
npx vitest run test/sim/aiTechValuation.test.ts test/sim/aiBeelineTable.test.ts test/sim/aiBeliefChoice.test.ts
npx vitest run test/sim/aiWants.test.ts test/sim/aiSeatable.test.ts test/sim/greatWorkBot.test.ts
npx vite-node scripts/profile-bot-continuation.ts six-standard 81 1 /tmp/bot-forecast-81 1 profile
npx vite-node scripts/profile-bot-continuation.ts six-standard 119 1 /tmp/bot-forecast-119 1 profile
```

Use distinct output prefixes for each revision and trial. The [profile script](../../scripts/profile-bot-continuation.ts) includes every bot, command application and turn resolution. Report these separately from planning time and browser latency. Use an unprofiled timer for the final comparison. Run one CPU-heavy job at a time.

1. **Correctness.** Check legality, deterministic replay, spectator output, advisor visibility, ordinary and worker planning, continued play after an interrupted plan, and absence of repeated command loops. Check the first differing choice for every policy change. Retain existing coverage for feasibility, illegal actions, upkeep and desperation.
2. **Speed.** Use the same machine and fixtures on turns 21, 61, 81 and 119. Warm both builds. Alternate run order. Record median time, sample count, expensive functions, candidates evaluated, failed previews, cache reuse and replans. Report the 95th percentile over a sufficient sample of seat turns. Show raw times for small samples. Investigate repeated regressions before increasing search limits.
3. **Decision quality.** Start with a small matched group of maps. Hold rules, difficulty, personas, decks and leader assignments constant across each pair. Then rotate seats and cover every leader. Include coastal and inland starts, peace and early wars. Keep a separate group of maps for confirmation. Compare results at fixed turns and at game end. Track survival so a win before a checkpoint cannot count as a zero.
4. **Gameplay results.** Report science and culture progress, Alchemy timing, total and deck-specific yields, towns founded and lost, Dominion captures, army losses, score, Great Work stages, Projection success and wins. Separate players that lost towns from players that grew slowly in peace. Include weak and strong starts. Flag unsupported actions before proposing balance changes. Keep tuning and card balance unchanged during each comparison.
5. **Project checks.** After each settled batch run `npm run typecheck`, `npm run test` and `npm run build`. Run `npm run test:card-audit` for the final effect migration. Add a separate check for unsupported rules and commands alongside the existing matrix. Run `npm run test:all` before a main-branch push. Review reference changes before regenerating any recorded results.

For the handoff after each step, list the changed files, one decision that improved, one case where the bot correctly declined, measured cost, remaining uncertainty and the commit to revert. Record an inconclusive result plainly. Keep a change that improves the tested behaviour only when its cost and side effects are understood.

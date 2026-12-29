# The Standing Flags

### Wonder landmarks on city tiles, 2026-11-21

A city with one or more completed wonders shows one landmark. Use the current owner's age. Ages I and II use the Sun Gate. Age III uses the Lantern Tower. Age IV uses the Meridian Dial. The landmark uses a city plot beside the square.

### Pillaging and repair, 2026-11-19

Pillaging an improvement leaves a damaged work on the tile. Until a worker repairs it, all game rules treat the tile as having no improvement. This includes yields, resource access and the improved-tile counts on Orders. A worker can repair the original work without spending a charge. The player must be able to see the damage and order the repair. Dedicated 3D models for damaged works are deferred.

Every OPEN ruling, deferred half and live thread — **nothing here is done**. The
log of rulings already made and built moved to `docs/history/flags-log.md` on
2026-09-11, item letters kept, so a citation like "(pppp)" or "(eeee)" resolves
there. A ruled-and-built item leaves this page the day it lands; its story lives
in the log, in `docs/history/design-history.md` and in git.

Three sections: **A** is the questions only the user can answer, **B** is rows
that ship deferred-with-prose, **C** is open threads and playtest questions. The
user edits this page directly — user marginalia are rulings.

**Landed on `main` 2026-09-14** (the user: *"commit all of our leader related
changes and push"*): the whole held stack of 2026-09-10 → 09-12 — S2 · F2 · M1 ·
L2 · X14 · P3 · P4 · L3 · L4 · L5 · H7 · F3 · M2 · the mapgen defaults · D1 ·
L6 — at **schema 115**, gate green (core 209/6307, slow 38/147). `docs/great-
people.md` is the user's own version. The log of what each batch built is
`docs/history/flags-log.md`.

## A. Awaiting your ruling

**(ooooooo) Bot pass 3: the fixes the user approved on 2026-11-12, and the ones held.**
The two audits are `docs/audit/bot-pass-3-card-values.md` (faults B1 to B10) and `docs/audit/bot-pass-3-competitiveness.md` (faults P1 to P10). The proposal page is https://claude.ai/artifact/HHjupvTGRpJt5acTJiynyJ; B11 and B12 were added on it. The user commented on each item and wrote *"determinations that have been approved can be delegated"*. Each fix below is the audit's own "Fix" text plus the user's additions. After each batch the orchestrator reports the bots' turn-100 figures and the time per turn.
- **Approved** (the user's word on each is *"great"* unless quoted):
  - **P1** The threat count reads only empires at war and barbarians at full weight; a peaceful neighbour's soldiers count at a small share scaled by that neighbour's intent; each town keeps a floor of one defender.
  - **P2** No build-then-disband loop: the build choice reads upkeep as the disband choice does, a unit trained in the last 10 turns is not disbanded unless gold is below zero and falling, and the empire's gold is read once a turn. The user adds: *"the bot should plan ahead about how many soldiers its able to support, and put greater weight on gold when it's needed for soldiers. there should be mechanisms in place for dynamically updating yield values based on game factors right?"* So: the bot forecasts how many soldiers its income can pay for and does not train past that, and the worth of gold rises when upkeep needs it (the want book in `src/ai/wants.ts` already moves the worth of a coin; extend that mechanism, do not add a second one).
  - **P3** (the user, 2026-11-12: *"P3 approved. you're good to make those changes."*) The Epic Poetry ability is valued by the great people the seat's banked renown and renown income would call in the next 30 turns, times the bot's price for a great person, in place of the flat ability value. The renown weight itself (B11) stays held.
  - **P5** Camps ranked by what they cost the seat and what clearing pays, with a force sized to the camp.
  - **P6** A worker priced by the improvements waiting; each cause of idle workers fixed.
  - **P7** Measured again after P1; the settler's price looked at only if towns at turn 50 are still under 4.
  - **P8** The bot side only: check that the bot buys when a purchase beats waiting. No rule change.
  - **P9** The three unread wonder rewards priced through existing readings. The user adds: *"please make sure to implement the forbidden palace's additional wildcard slot"*. The Forbidden City's row carries `deferred: ["one more Order slot"]`; it becomes a real effect: its holder has one more Wildcard chair. This is a rule change in the sim, and the bot must read it.
  - **B1** The deck bonus is removed, with a tie-break of about 2 points and an explicit price for progress toward a Doctrine that needs many cards of one deck (the user: *"why is this bonus even needed? in theory, the greedy approach should be a good decision maker on its own already right?"*). The orchestrator also measures the cautious version (+5% of the card's own price for each held card, to +50%) and shows both.
  - **B2** Riders priced at full value times the rate, with the seat's own recent rates. The user: *"seems ok to me. the bonuses towards killing should probably factor in the bot's inclination to go to war"*. So a kill or capture rate comes from the seat's own war plans and recent fighting, not from one fixed figure for every seat.
  - **B3, B4, B5, B6** as the audit proposes.
  - **B7** Follower beliefs priced in the towns that follow. The user adds: *"make sure that bot's price the potential across all cities when making a selction (the first religious pick will always be zero because there are no followers)"*. So at the moment of choosing a belief, the price reads the towns the seat can expect to hold in its religion (all its own towns for a first pick), not only the towns that follow now.
  - **B8** The three unread conditions. The user asks: *"shouldn't this be able to be calculated ad-hoc with the sim's engine? If not, these kinds of calculations should be able to be calculated offline."* Ruling taken from that: **where the sim can stamp a card on a copy of the seat's state (`explainCardImpact`), the bot takes that figure as the card's pay now**, and keeps its own readings only for what a stamp cannot see (rates of future moments, growth, one-time lumps, cards that cannot be seated). This is the general fix for B3, B4 and B8 together. A slow-tier check compares the bot's price with the stamp over recorded positions, so a new card shape that the bot misreads fails a test.
  - **B9, B10, B12** as proposed on the page.
- **Held:**
  - **P4** wonders (*"defer for later, once we tune the bot parameters"*). **P10** the endgame (*"defer"*). **B11** the renown weight (*"hold off, we'll do a parameter pass later"*).
- **Slow bot turns first, 2026-11-13** (the user: *"fix the slow bot turns please"*). Before BP3, one batch (BPS) measures a six-seat bot game's late turns on this branch, finds what makes them slow, and fixes it. It is a speed fix only: the bots decide the same, and no rule changes. The method, the earlier numbers and the pins are in `docs/plans/performance-pass-2026-11-06.md`; the batch adds its own measurements and findings to that file.
- **More bot orders, looked at last, 2026-11-13.** BPS found that most of the late slowdown is play: on seed 999 the bots give 138 commands a turn against 80 before BP1, and hold 61 towns against 44. The user: *"the bot taking more orders might make sense, lets just continue with the build and examine at the end"*. So BP3 to BP8 go on as planned, and after BP8 one check measures the commands a turn and the seconds a turn again and reports them.
- **BP6's findings, 2026-11-14** (commit `86646802`; tables in `docs/plans/performance-pass-2026-11-06.md`):
  - No Doctrine needs cards of one deck, so B1's "Doctrine progress" prices the one case that exists: a Doctrine still to come that counts the seat's Orders (today The Magnaura only). The default is the ruled version (`score.deck.tieBreak` 2). The cautious version is `score.deck.sharePerCard` 0.05, off by default. `score.synergyBonus` is retired.
  - Open for the user: which version to keep (six seeds at turn 100, ruled against cautious: production −6% against +3%, gold −7% against +19%, science +11% against +6%, culture −14% against −12%).
  - Open for the user: seven commissions that the bot's forecast puts at the 60-turn horizon for every seat at every snapshot: A Guild Commission, A Victor's Peace, Hold the Capitals, Take the City, The Grand Campaign, The Lynx-Eyed Academy, The Wide Country. This is a forecast, not proof that no bot can meet them.
  - Not done in BP6: the cost of the work in a commission's draft price; a bench charge for a card that will not sit; pulls for steps no arm prices yet (a camp cleared, a town taken, a war won, a town converted, and others listed in the plan file).
- **BP7's findings, 2026-11-14** (commit `ac469aab`; tables in `docs/plans/performance-pass-2026-11-06.md`):
  - The Forbidden City's chair is built as a `slotRider` on the row (schema 243). The chair follows the town: completion, capture and raze fit the slots again. An empire that loses it re-seats as an adoption does.
  - Open for the user: the game now has two rules for a chair that closes. Scutage returns the card in the closed chair to the collection. The Forbidden City moves it to a free chair that fits, and returns it only if none does. They could agree.
  - Open: four seeds at turn 150 show science −22% and gold −28%. Split runs (B10 only, P9 only, no deadline) do not point at one part, and the untouched tree with a small knob change moved science −7%. A run over many more seeds is needed; it joins the check after BP8.
  - Not done: lost wonder races rose (the race term is P4, held); `docs/codex.md` is stale and was not regenerated; the chair's price by the walk differs from the stamp by up to a third.
- **BP8's findings, 2026-11-14** (tables in `docs/plans/performance-pass-2026-11-06.md`). Bot pass 3's eight batches are all committed.
  - Open: an empty town beside the wild often buys no defender (32 cases in six games to turn 100; in 24 the bot's own gold book held the coin, with a Granary as the best row). Not traced.
  - Open: a town founded in the turn has no rows in the gold book until the next turn. Reading the book again at each founding fixed it and cost a third of a late turn, so it was dropped.
  - Open: the wild takes any civilian with no soldier on its own hex, but the bot counts a soldier within 4 hexes as cover. Units lost to the wild rose 8%.
  - Open: 21% of worked hexes with a legal improvement are still bare at turn 100 (the page's aim was under 10%), and three quarters of worker-turns are marches (`workers.walkDiscount`, for the parameter pass).
  - For the user: the richest seat holds 8,749 gold at turn 150. What late gold should buy is a rule question.
- **BP9: the faults the end check found, ruled 2026-11-14.** The end check is the section "End check of bot pass 3, 2026-11-14" in `docs/plans/performance-pass-2026-11-06.md`; its list "Faults to fix next" numbers them. The user, on faults 1 to 3: *"yes go for it."* On faults 4 and 5: *"4 and 5 feel like genuine bugs, this should be patched out. I think it's fine to just prevent the bots from doing that, unless there's a more elegant solution."*
  - Fault 1: Money at Work and Bills of Exchange fold the whole empire once for each town (`countOf` calls `foldEmpireRates`). Fix the cost; the figures a card pays must not change.
  - Fault 2: `wakeTheCampaign` asks dug-in pieces again at every decision when their answer is "stay". Fix the cost.
  - Fault 3: a prophet walks between two hexes without end (`holySiteStep`). Find the cause and fix it.
  - Fault 4: a town switches its focus every turn (`focusCommand`). Find why the two readings disagree and fix that if the fix is simple. If it is not, a plain guard is allowed: the bot does not undo its own focus order within a few turns.
  - Fault 5: settlers with nowhere to go are woken and put back to sleep every turn, and the bot still builds settlers late. Find the cause first. A plain guard is allowed: the bot does not wake a settler that has no site, and does not build a settler when one already waits with no site.
  - Fault 6 (refused deals) is not ruled and stays out of BP9.
  - No game rule changes. These are bot and cost fixes.
- **BP10: the user's second ruling on the focus and the settlers, 2026-11-15**, after BP9 (commit `7acedb9d`; its report is the section "BP9" of the plan file). The user: *"the bot should simply just complete what it's working on without swapping focus in cities (disallow switching entirely). for the settler: aren't we having the bot look at it's available settle locations to determine whether to make a settler? How is it not sending those to settle if it already chose a spot"*.
  - Focus. The order in question is the citizen focus (`setCitizenFocus`: which yield a town's citizens favour), not the town's build. The reading taken: the bot chooses a town's focus when the town starts a build and does not change it until that build is finished. BP9's 5-turn hold (`driver.focusHoldTurns`) goes. The batch also measures the plainer reading, in which the bot sends no focus order at all, so the user can choose with figures.
  - Settlers. The bot does read the sites: the worth of a settler is a share of "the next town", one site for the whole empire (`ctx.expansion`, `expansionTerm` in `src/ai/wants.ts`). BP9 found that several towns can start a settler in the same turn, and that late settlers stand awake with no town founded (11.2 a turn at turns 141 to 150 on four seeds). Nobody has traced where those settlers are going. The batch traces it first, then makes the rule the user expects: the bot builds or buys a settler only for a site that no other settler of the seat (standing, marching or in a queue) is already for, and a settler that exists goes to its site.
  - Also in the batch, from BP9's proposals: the bot's want for a prophet it cannot use (a plain bug). The proposal to disband a settler with no site waits for the trace.
- **BP11: escorts for settlers, and the focus question, ruled 2026-11-15**, after BP10 (commit `3f94f1d9`; its report is the section "BP10" of the plan file). The user, on BP10's settler fix and its open problem (the wild took 38 settlers on the road at turns 100 to 130, against 9 before): *"yes, thats a good fix, go for it. the ai should try to escort its settler with military units. Also, why does the no focus orders make the outcomes so much worse? what would be a good fix otherwise, maybe having the bots change focus isn't a bad thing? I'm also wondering if we just need to rebalance the bot's parameters before making a determination"*.
  - Escorts. The bot tries to give each settler a soldier that travels with it, on the settler's own hex where the stacking rules allow, because the wild takes any civilian with no soldier on its own hex. "Try" is the user's word: a settler with no soldier available still goes when its road is safe. The bot also reads the danger along a settler's road, not only at its end.
  - Focus. The batch first finds out why sending no focus order costs production and science (BP10 measured it and did not explain it). It then adds a third setting of `driver.focusOrders`: the bot may change a town's focus at any time, but only when the new focus beats the present one by a clear margin (a knob), and never on a tie. The batch measures the three settings. The user decides which stays after the parameter pass ("rebalance the bot's parameters before making a determination"), so the batch sets the default to the setting that measures best and says so.
- **BP12: the late pile of settlers, approved 2026-11-15**, after BP11 (commit `3b042ec8`; its report is the section "BP11" of the plan file). BP11 left one open problem: at turns 121 to 130 the seats hold 22 to 31 settlers (seeds 999, 42, 7), against 4 to 11 before, and nobody traced why. The orchestrator asked "shall I have an agent trace it next?" and the user answered: *"yes to #1"*.
  - Trace first: for each settler alive late, what it was built for, what it is doing each turn (waiting for an escort, waiting for a safe road, marching, asleep), and how long. Then fix the cause in the bot. A settler that waits must not be a reason to build another, and a seat must not hold more settlers than it has free sites and can move.
  - No game rule changes. Early expansion must hold (towns at turns 50 and 100), and the wild must not take more settlers again.
- **BP13: refused deals, the escort plan's cost, and soldiers that guard workers; and a look at bare worked hexes. Ruled 2026-11-16.** The orchestrator listed the bot faults still open after BP12. The user: *"Let's fix the refused deal and escort plan points. dispatch an agent to investigate the bare worked hexes. the bots should have logic to move soldiers to protect workers if they sense a hostile unit."*
  - Refused deals (fault 6 of the end check): the bots propose about 3 deals a turn and one in seven is accepted, about 6 commands a turn for half a deal. Find why the proposer offers what the other bot refuses, and fix it so a bot proposes a deal only when its own reading says the other side will take it, or does not propose.
  - The escort plan's cost: about 5% of a late turn after BP12. Bring it down without changing what the plan decides.
  - New behaviour: when a bot sees a hostile unit that can reach one of its workers, it moves a soldier to protect that worker. BP11 found that making workers wait for a soldier on their own hex cost 20% to 40% of improvements, so the worker keeps working and the soldier comes to it.
  - Bare worked hexes: 21% of worked hexes with a legal improvement are still bare at turn 100 (BP8). A separate agent investigates why and reports; it changes no code.
- **An unowned hex always reads as outside the border. Ruled 2026-11-17.** The user, on a hill with four owned neighbours that the gold line enclosed: *"this should not be expected behavior, why would a hill tile outside your territory read as inside your territory, and why is there this 'afterimage' border laid over it? hexes that are unowned should always read as outside your borders."* The outline rule of 2026-11-14 took in an unowned hex with four or more owned neighbours (`visualTest.borders.fillNeighbours`, `fillPasses`) and marked it with a faint gap line. `fillPasses` is now 0, so the strong line never encloses an unowned hex at the edge of the territory. Holes too: the user, asked about a hole closed on every side by one empire's land: *"holes should get the full border, lets go with A."* `holeMax` is now 0. This replaces the outline rule of 2026-11-14 in the game's data; the code for it stays, unused.
- **A borrowed luxury cannot be lent on. Ruled 2026-11-17.** The user: *"yes, no trading lent luxuries."* Today `proposeDeal` accepts a luxury that the giver holds only on loan, because `dealSideError` asks `availableCopies`, which counts copies lent in; the giver keeps its access and the receiver gains it, so one copy serves three empires or more (found in batch SS4; `netCopies` floors the giver's own copies at zero before it adds the copies lent in). The rule: an empire can lend only copies that it owns. A borrowed copy can be used and not lent. The deal table then offers no such row. It is built after BP13 lands, because the bots' deals can change and the digest pins may move.
- **The Faith mark's dot means a prophet is affordable. Ruled 2026-11-17, built in batch SS2b.** The user: *"I think we should use this dot for when a prophet is available and no more dot after all religion beliefs have been chosen"*, and *"enough faith to buy a prophet is the right interpretation"*. This replaces the older note (ssssss) 4.7 for this mark: no dot for a god that waits for a name, a dot while `purchaseError` accepts a prophet in one of the seat's towns, and no dot once every belief of the seat's religion is chosen. The corner panel and top bar are option A revised (`docs/plans/ui-critique-2026-10-16.md`): each screen has one door.
- **Rendering speed, third pass. Ruled 2026-11-17.** The user: *"yes, small changes are ok! make sure to record before/after. panning > load time of new game > end turn pause"*. It starts when the second pass has landed.
  - Order of importance: the frame rate while the player pans, then the load time of a new game, then the pause at a turn end.
  - Small changes to the picture are allowed (for example a water mirror that leaves out small props). Each one comes with a before and after picture for the user, and each is one setting to revert.
  - A change that keeps the picture identical needs no approval. A change that alters it is shown first.
  - **The two mirror choices are both taken. Ruled 2026-11-17.** The user, after the before and after pictures: *"i'm fine with both A and B for reflections."* So `visualTest.coast.open.mirror.whileMoving` is false (no reflections while the camera moves; they return after `settleMs`) and `visualTest.coast.open.mirror.works` is false (farms, mines, herds and fishing boats do not reflect). Each is one setting to revert.
- **Rendering speed, second pass. Ruled 2026-11-17.** The user: *"Motion stopping after a few seconds is fine"* and *"you can delegate a subagent to continue with the performance improvements"*. The first pass is `docs/plans/render-performance-2026-11-16.md`.
  - Motion (smoke, birds, water, sails) stops after a few seconds with no input, by the setting `visualTest.motionRestSeconds`. It is an option in the menu, off by default, as the question to the user put it.
  - The road plan and the border plan stop re-planning the whole map on a change.
  - The works and towns material stops switching programs in a frame.
  - The terrain build's fixed 120 second limit goes: the load shows progress and does not send the player back to the title screen.
  - The pixel ratio and the edge smoothing stay as they are.
- **Queued after BP13: faster bot decisions, then the arena and the evolutionary tuner; and a rendering speed pass now. Ruled 2026-11-16.** The user: *"ok, whats the best way to do hyperparameter tuning for the bots? could you update the bot arena, i'd like to look into that evolutionary algorithm again. But maybe before that, lets wait for the bot pass to finish and see if we can make the decisionmaking much more efficient. Now that the visual update has concluded, could you look into the rendering pipeline and graphics and see if there are any speedups available? Lets make it run as efficiently as possible, also verify that the cloud shading is fully removed from the game."*
- **The bot's turn in phases, and a fourth rendering speed pass. Ruled 2026-11-17.** The user: *"additionally, could we try to improve the graphics performance further? lets take this phased approach, how long will it take to build?"*
  - **The phase shape is built right after BP16 and before the three items below.** Today a seat's loop restarts from the top of about 19 checks after every command, so each check is asked at every decision (the audit: disband asked 4,901 times for 0 answers, diplomacy 4,564 for 44, spend 4,901 for 337). In phases: research, diplomacy, the council, spending and housekeeping are each asked once a sitting, in order; then a loop runs over units and towns; a check is asked again only when a named event that it depends on has happened. Play changes slightly, so five seeds are checked.
  - **Rendering speed, fourth pass.** Same rules as the third: panning first, then load time, then the turn end; a change that keeps the picture identical needs no approval; a change that alters it comes with before and after pictures and one setting to revert.
- **Bot performance work, 2026-11-19.** The user approved continuing through the bot queue without an approval between stages. Start C2 after C1, then take BP17, BP18 and BP19 in order. Verify each stage against the measurements and play checks below before landing it.
- **After BP16: three more bot speed items. Ruled 2026-11-17.** The user, on the list offered after BP15: *"ok lets do 1-3."* They follow BP16, one batch each, in this order.
  - **BP17, the bots think during the player's turn.** Turns are simultaneous. With BP16's parallel driver, the bot seats plan in the background on the turn-start state while the human plays. At End Turn, a seat whose plan the human's commands did not touch is applied at once; the others plan again. Play stays identical to planning after End Turn.
  - **BP18, think about slow things less often.** The bot's picture of what it wants (`valueContext`: the want book, the chains, the trade reading) and the research goal table are rebuilt when something they depend on changes, or every few turns, and not every turn. This changes play, so it is checked on five seeds, with care: BP15 took out a close relative because it made the research goal worse.
  - **BP19, price fewer cards.** The council prices a shortlist of cards and not every card (audit finding T6). The audit's pricing bias is decided with it.
- **BP16: the audit's safe items, then parallel bots. Ruled 2026-11-17.** The user, on the order proposed after BP15: *"lets gp for 1 and 2."* (1 is parallel bots by the safe design; 2 is the audit's safe items.)
  - Stage A, from `docs/plans/bot-simplification-audit-2026-11-17.md`: the heal arm's bug for a hurt piece that is already fortified (T4); diplomacy asked once a sitting (T2); the spend arm keeps its "nothing to buy" answer for the sitting and prices a purchase once (T3). Play may change; the pins are cut once and five seeds are checked.
  - Stage B, parallel bots by the design in the BP15 section of the plan file, option (c): each seat plans in its own worker on the turn-start state; a conservative check decides whether an earlier seat touched anything the seat read; if so, that seat plans again serially. Play and the pins stay identical.
  - Not in this batch: the research goal table asked only when its inputs change (T1), the council changes and the pricing bias (T6), the knob cleanup (T5), the dead code.
- **After BP15: bots that decide in parallel, and a simplification audit of the bot's logic. Ruled 2026-11-17.** The user: *"ok that sounds good. parallel bots sounds good too. Before we look at tuner game specific changes, what other things could we do to improve bot performance? Could you do a pass looking through the logic, and seeing if any of it could be simplified?"*
  - Bots that decide in parallel worker threads are approved. BP15 reports a design for it (what changes in how seats see each other's moves in a turn, and how determinism holds); it is built as the next batch, BP16.
  - A read-only audit of `src/ai/` reports what could be simplified: arms that overlap or never fire, knobs that change nothing, readings computed and not used, and logic whose cost is high for what it decides. It writes `docs/plans/bot-simplification-audit-2026-11-17.md`. Nothing is removed until the user picks from it.
  - The tuner's own changes (a cheaper mode, early stops, shared snapshots) wait until after these.
- **BP15: more bot speed, with caching, and the worker that stays home. Ruled 2026-11-17.** The user, on the BP14 report: *"#4 worker should stay home yes. #1 bot speedup yes. Any more bot speed up approaches we could take? I'm happing to lean into approaches that take advantage of caching"*.
  - The five savings that BP14 found and left because each changes play slightly are taken (one picture of what the bot wants for each turn, the research goal table from data it already has, the wildcard chair priced once a turn, card figures kept for the turn after a seating, no work in the last decision that only ends the turn).
  - More caches are wanted: readings kept across decisions and across turns, each with its inputs stated, and refreshed only for what changed.
  - A worker stays in its town while a hostile unit can reach the hex it would work. It does not walk back out into the danger it fled (BP13c found 26 of 98 step-backs were such repeats).
  - The batch is checked on five seeds against the stored baseline, as BP14 was.
- **BP13c: after the worker fixes. Ruled 2026-11-17.** The user, on the BP13b report: *"step back fix is good. four sheet switch is good. is the sleeped worker every awoken? If not the fix should be to wake villagers before deciding to build new ones"*.
  - A worker that steps back from a threat stays there for the turn. It is not ordered out again in the same turn.
  - `growth.allFocusSheets` stays on.
  - Sleeping workers: `wakeIdleWorker` (`src/ai/bot.ts`) asks each sleeping worker once a turn what it would do awake. To verify and fix if false: the ask runs before any town decides to build a new worker, and the worker's price counts the charges of a sleeping worker, so a seat with an idle worker does not build another.
- **BP13b: the three worker fixes from the bare-hex report. Ruled 2026-11-16.** The user: *"the worker should target the highest value hexes, which is what it should be doing now no? a march should count as a claim, and a worker's payoff should count the charges that will actually land."* The report is `docs/plans/bare-worked-hexes-2026-11-16.md`. It runs after BP13 lands and before the decision-speed pass.
  - **The choice shares the city's rule.** Ruled 2026-11-16, in place of a share knob. The user: *"shouldn't the logic be shared in deciding which hex to work vs which hex to improve, basically the most valuable unimproved hex should be worked over a less valuable unimproved hex, no?"*, then *"ok i see, that should be the ruling."* Today `rankPlanFor` (`src/ai/plan.ts`) prices the gain of an improvement in the bot's currency (with the hammer premium) and does not ask whether a citizen works the hex. The city (`assignCitizens`) picks hexes by the citizen sheet the town carries (`RULES.cities.citizenWeights`, or its focus sheet). So a mine on a hill that the city will not work beats a farm on a hex that it works. The rule: for each candidate, the worker asks the city's own scorer whether a citizen will work the hex with the improvement on it (the improved hex against the town's weakest worked hex, on the town's sheet). If yes, the hex counts in full, whether a citizen is on it today or not. If no, only the part that needs no citizen counts (a resource it opens). There is no `workers.unseatedShare` knob.
  - **The bot compares all four citizen sheets.** Ruled 2026-11-16. The user: *"ok i see, lets use that approach."* Today the bot's focus arm (`src/ai/bot.ts`) compares the balanced sheet with the production sheet only. It will compare all four sheets a town can carry (balanced, food, production, gold) in the bot's own currency and pick the best, with the game's starvation guard as it is. The worker's test above reads the sheet the town carries. No game rule or weight changes. A switch in `data/ai.json` turns the wider comparison off, and the batch reports both readings on the shared baseline.
  - **A march is a claim.** A worker's march end counts as taken, so a second worker of the seat picks another hex.
  - **The price counts the charges that will land.** `explainWorkerCraving` counts each worker's charges by when they can arrive inside `workers.waitingTurns`, and not all at once on the best hex.
  - Not ruled, left as they are: the citizens' weights in the plan, a worker row in the gold book, and the bare-hex measure.
  - Order for the bots: BP13 finishes; then a pass that makes the bot's decisions much cheaper (BP14, with no change to what it decides where that is possible); then the arena is updated and the evolutionary tuner (`scripts/evolve.ts`, `data/ai.bounds.json`, `docs/plans/bot-evolution.md`) is taken up again.
  - Rendering, now: an audit of the painted board's drawing cost with fixes, in its own worktree. The picture must not change, except that the cloud shadows (switch 7, off by default since 2026-11-14: "lets get rid of the cloud shadows") are checked to be gone from what is drawn and are removed from the code.
- **Batches, one agent at a time in the main tree:** BP1 = P1 + P2 · BP2 = B9 + B5 + P3 · BP3 = the stamp-first pricing (B8's ruling, with B3 and B4) and the slow-tier check · BP4 = B2 · BP5 = B6 + B7 · BP6 = B1 + B12 · BP7 = B10 + P9 (with the Forbidden City's chair) · BP8 = P5 + P6 + P8's check.

**(nnnnnnn) A visual pass on the painted board, with low drawing cost: RULED 2026-11-12; a test version is in flight (batch V1).**
The user: *"i want to explore ways of making the game more visually appealing, without increasing the rendering costs too significantly."* The assistant looked at 20 screenshots of a turn-80 game (`scratchpad/shots2/`) and proposed ten ideas. The user approved the first six and asked: *"Could you make a test version for me to visually inspect"*.
1. **Sea with depth and motion** (*"yes, this is worth working on, we also need to distinguish ocean and coast tiles"*). Water is darker away from land, the hard pale ring at the coast becomes a soft foam line, and slow glints move on it. **Coast and ocean must read as two different kinds of hex at a glance**, because the rules treat them differently (embarking, Open Ocean).
2. **Thinner rivers with banks** (*"this would be great"*). About half the width, a light bank line, slightly rounded corners. A river must still read clearly as a river on a hex edge.
3. **One border, at the edge** (*"great"*). The strong line only where an empire's land ends, and a faint inner tint. Worked and locked hex marks are a different layer and stay.
4. **Ground detail on flat terrain** (*"great"*). Dune ridges on desert, grass tufts on plains, drift lines on snow, painted once when the board builds.
5. **A cleaner fog** (*"great"*). Remembered ground takes a cool, pale paper tint with a light hatch, in place of the brown wash.
6. **Quieter pins** (*"great"*). Resource pins shrink when zoomed out, the pin fades on a hex the empire has already improved, and unit badges stay strongest.
- **Cost rule:** no full-screen pass, no new per-frame rebuild, no new draw call per hex. Each change is a shader, a colour, a line width or something painted once.
- **Test version:** each of the six is an option the player can switch on and off, so the two looks can be compared in the same view. Defaults are decided after the user has looked.
- **Added 2026-11-12** (the user: *"let's try 8 and 9 and a few options for 10, add those as well. 7 will be a large effort, so keep that on the backburner for now"*). Each is one more switch in the test version:
7. (Number 8 on the list) **Drifting cloud shadows.** One slow scrolling pattern multiplied into the ground colour. No extra pass and no extra geometry.
8. (Number 9) **Small idle motion.** Flags that wave, ships that bob, smoke from cities, moved in the vertex shader by one time value. No new draw call per piece and no per-frame rebuild; the unit fingerprint and instancing rules stay.
9. (Number 10) **Light by age, as a choice of options.** A selector with a few settings to compare, for example: fixed light as today; a warmer default; the light follows the player's age (morning, day, golden, dusk across the four ages); the light moves slowly through the day as turns pass. The assistant's readings; the user picks after looking.
- **Parked:** unit silhouettes (number 7 on the list). The user called it a large effort.
- **The user's verdict on the test version, 2026-11-12:** *"the ground details look bad and so does the cleaner fog. Is there a way to make the rivers feel more organic? Same with roads. The other changes feel pretty good, lets defer the changing lighting with age though"*.
  - **Dropped:** switch 4 (ground detail) and switch 5 (the cleaner fog). Their code leaves the test version; the fog and the flat ground stay as they were.
  - **Kept:** 1 (sea, coast against ocean), 2 (thinner rivers), 3 (one border), 6 (quieter pins), 7 (cloud shadows), 8 (idle motion).
  - **Deferred:** 9 (light by age). The selector leaves the test version; the fixed light stays.
  - **New, to try in the test version (the assistant's readings of "more organic"):**
    - **Rivers** drawn as one smooth, slightly wandering ribbon along their hex edges: corners rounded into curves, a small sideways wander hashed from the tile coordinates, a width that grows downstream, a tapered source, joins that merge smoothly, and a mouth that opens into the coast. A river is still a rule on a hex edge, so the ribbon stays close enough to its edge that a player can tell which two hexes it divides.
    - **Roads** drawn as curved paths: a smooth curve through the hexes a road links, with a small hashed wander so that no two stretches look the same, junctions that merge as forks, and a road that meets a river at a right angle with a small bridge mark. A road must still read as joined or not joined at a glance.
    - Both are built once and rebuilt only when a road is laid, as today. Same cost rule as the rest of the pass.
  - **Grounding and coloured light, to try** (the user, 2026-11-12: *"ok lets try #1 and 2 and go from there"*). Two more switches in the test version:
    - **Grounding:** soft shade where things meet the ground, baked into the board's colours once when it is built: under tree clumps, at the foot of mountains, in the folds of hills, round city walls and improvements. Each unit piece gets a soft dark patch under it. No pass and no per-frame work.
    - **Coloured light:** shadows are tinted cool (blue-violet) and the lit side stays warm, and units and mountains get a thin rim light on the side away from the sun. A change to the shading only.
  - **Borders, to compare** (the user: *"i'm not sure how i feel about the land borders following the contour of the hills, the border lines feel a bit strange/misshapen"*): three options beside switch 3: `drape` (as today), `ruled` (straight ink lines from hex corner to hex corner that ignore the relief) and `wash` (a thin ruled line with a band of the empire's colour fading inward).
  - **A test scene** (the user, 2026-11-12: *"for the sake of testing, could we create a test scene that we use to render changes? We don't need to wire it/measure the full game until we finish iteration on these improvements."*). One small hand-made world, drawn by the real renderer with no game running, that holds every case the visual work needs. Visual changes are built and judged there first. Wiring a change into the full game, and measuring its cost in a full game, waits until the user has finished iterating on the look.
    - It grows from the flair gallery's existing painted world (`src/flairGallery/worldFixture.ts`), shown full-window, with named camera views, the light selector and the visual switches. It is fixed and deterministic, so two screenshots from one view differ only by the switch.
    - Contents: every terrain and feature; coast beside ocean; a lake; a river with a source, a join and a mouth; hills and mountains with a border crossing them; roads with a junction and a river crossing; three cities of different sizes with one walled; each improvement and several resources; units of each class, one ship; visible, remembered and unexplored ground side by side; two empires that share a border.
  - **The north star, 2026-11-12:** Islanders and Dorfromantik (see `docs/art-pass.md`). The user asked the assistant to do the visual work directly, not through a subagent, and rejected in turn: the brushed coast edge, a two-tone noise edge, the new border styles (the old border is back; switch 3 is off by default), flat ribbon roads, and a realistic sea. The sea in the test scene is now two flat matte tones with a soft wandering edge, a pale shore and a few slow drawn ripples. Roads are a worn track of five bands. Neither is ruled yet.
  - **Coast into ocean** (the user, 2026-11-12: *"the coast looks good, but it should really transition more nicely into ocean, maybe we can do a similar kind of brushstroke technique like how the land terrain transitions?"*). The step from coast to ocean uses the same painted, brushed edge that the land uses where two terrains meet: an irregular stroke that crosses the hex line, in place of a clean hex-shaped step. The two kinds of water must still read as different hexes at a glance (the user's earlier ruling), so the stroke softens the line and does not blur the two colours into one.
  - **Towns and works in the test scene, 2026-11-12** (the user: *"lets let the city fill its hex, let's also get rid of the flag in the middle of the city. Proceed with the houses, mines, quarries and farms. You can dispatch these in a fable subagent."*). All of it is in the test scene only, behind `visualTest.northStar`:
    - A town fills its hex: the wall, the ground patch, the houses and the monuments grow until the town reaches close to the hex edge. The garrison's place in the middle stays clear.
    - The pole and flag that stand in the middle of a town are not drawn. The town's banner over the board and the border still show the owner.
    - Houses, mines, quarries and farms get new models in the style of the round trees and the monuments: simple, full shapes, matte colour, few details, readable at play zoom. A Fable agent builds them; the assistant judges the pictures.
  - **Terrain against the reference games, 2026-11-12** (the user, after the assistant's comparison with screenshots of Islanders and Dorfromantik: *"ok, lets try and make these changes"*). Test scene only, each with its own number or switch under `visualTest`:
    - A deeper, more saturated land palette (`visualTest.land: "deep"`; `"soft"` gives the earlier one back).
    - Trees on open land stand in small groves with empty meadow between them, and forests are denser and darker.
    - Hills are two or three flat terraces with a darker side face, in place of low mounds with many lit facets.
    - Mountains take a warm slate colour that belongs to the palette.
    - The hex line is fainter.
    - Not yet: land with a thick side face everywhere, and a clearer difference between desert and unexplored paper.
  - **Shading, 2026-11-12** (the assistant proposed five rendering items; the user: *"ok lets go for that"*). Test scene only:
    - A height gradient on trees, rocks and buildings: darker at the foot, lighter at the top.
    - Coloured shadows: a shadow leans blue or purple and keeps its saturation.
    - A stronger contact shade where things meet the ground (switch 9's numbers).
    - Two new switches for the user to judge: a final colour grade (contrast, warm highlights, slight haze), and a blur at the top and bottom of the screen for a miniature look.
    - Bevelled model edges are modelling work and are not in this step.
  - **Rendering, second step, 2026-11-12** (the assistant listed seven items; the user: *"ok lets do 1,2,3 and 4. units should come next but will require input from me. #6 after that"*). In the test scene: (1) edge smoothing on the painted board's render targets; (2) sharper shadows from a shadow map fitted to the view; (3) bevelled edges on the new models; (4) more life: trees that sway, a few birds, a moving part on a work. Then units, which need the user's input first. Then land with a side face. The soft edge of the known world (item 5) was not chosen.
  - **Rivers and roads, 2026-11-12** (the user: *"the rivers and roads surely need work too"*, then *"yes do detailing on the river and roads, i think the rivers need better modeling, like in our reference games. Roads should also have some 3d representation"*). In the test scene: a river is modelled, not painted: a channel with banks that have height and a water surface set below the ground, as in Dorfromantik. A road has a 3D form: a bed with an edge that stands up from the ground, and small things along it. A road through terraced hills gets a cut or a ramp.
  - **Second look at rivers and roads, and yields on the board, 2026-11-12** (the user: *"let me zoom in more closely. can't we give the road a geometry and place it along the hill? the river coloring is quite bad, i think thats the biggest thing that needs changing. #1 is great, maybe there's something we can do with effects, like lighting or light particles?"*).
    - The test scene lets the camera come closer.
    - A road is its own geometry with its own smooth height, laid along a hill as a ramp with sides that reach the ground. It is not draped over each step.
    - The river's colours change: no pale stripe down the middle, a deeper water tone that belongs with the sea, and a quieter bank.
    - **Yields on the board: approved in principle** (option 1 of the assistant's three: a hex's scenery gets fuller as its yield rises, by its strongest yield), with effects such as light or light particles on rich hexes. Not built yet. The picture reads the yield the player's own empire sees, and is built again only when a hex's yield changes.
  - **Yields on the board: build approved, 2026-11-12** (the user: *"i think we need to smooth the geometry of the roads, or at least smooth the rendering of the sides of the road. Could we try to make the river colors more similar to dorfromantik? and yes, please work on the improvements!"*). The assistant's proposal, which the user approved: three steps of richness by a hex's strongest yield; scenery from step 1 (food: sheaves and crops; production: timber and stone; gold: a stall and gilding; later science, culture and faith with a small monument each), and a light or particle effect on step 3 hexes. First build in the test scene with food, production and gold. It shows on every hex the player's empire can see, reads the yield as that empire sees it, takes its steps from `data/view3d.json`, and is built again only when a hex's yield changes. Also: a road's sides are smoothed, and the river takes Dorfromantik's pale, soft water colour.
  - **Detail on roads and rivers, and examples of rich hexes, 2026-11-12** (the user: *"ok the roads are still pretty ugly, i think the road and river both need more detail, look at how the reference games handle this. please add some tiles with examples of all first/second/third step tiles. they look promising."*). From Dorfromantik's screenshots: its water is a patchwork of two close tones with a thin pale shore, reeds, lily pads and stones; its tracks carry strong repeated detail across their length (sleepers and rails on a dark bed). So: the river gets water patches, lily pads, reeds and bank stones; the road gets paving slabs and kerb stones. The test scene gets a `yields` view with one example of each kind of rich hex at each step.
  - **Third look at roads and rivers, 2026-11-12** (the user: *"kerb stones feel awkward, make the road a bit thinner and windier? river give it a layer of sandy beach, make it non-uniformly windy and vary in width. look at our reference games outside of dorformantik for ideas"*). From Kingdoms and Castles: water with a pale sand beach beside it, and roads as plain pale dirt paths with no edging. So: no kerb stones, a thinner road that winds more; a river with sand on both banks that is wide in places and thin in others, a width that swells and narrows, and winding that is strong in some stretches and slight in others.
  - **Two river directions to compare, 2026-11-12** (the user, of checkpoint 15's river: *"they look very awkward. lets talk through what would actually make them look better"*; then, of the assistant's choices A (the river is a cut channel that follows the hex edges) and B (the free curve made a real stream: two different banks, sand bars inside bends, darker water, a lusher strip beside it): *"ok lets try that.i think i prefer B but i'm open to seeing A. a sixth is fine, but maybe smaller is better"*). Both are built in the test scene on the same river, so the user can switch between them: B with switch 4 on, A with switch 4 off. The river is a sixth of a hex wide or a little less. Moving rivers into hexes (choice C) is not done: it changes the rules.
  - **The free stream is chosen, 2026-11-12** (the user, of the two rivers: *"B is much better, and i agree with your assessment, let's work on your suggestions for B"*). The river is the free stream (switch 4). Built on it: smaller sand bars with green on the old ones, a stream that joins a river a little way downstream through an opening in the river's bank, a spring pool where a river starts on open land, and more bends on long runs. The edge channel (choice A) stays behind switch 4 for comparison and is not developed further.
  - **A true cut for the free stream, 2026-11-13** (the user: *"ok do the true cut and then fic small issues"*). The ground is cut along the stream's own curve: the water lies below the land, and the banks slope down to it. Each hex near a river carries the river's line (`tile.riverCarve`, set when the board is built); the ground's height reads it, and the hex's mesh gets vertices along the channel and where the channel crosses the hex's outline, so two hexes meet with no gap. Then the small faults: the sand tail at a junction, a second source on grass in the scene, and larger reeds and stones.
  - **The river as scenery, 2026-11-13** (the user: *"it still doesnt feel right, maybe not natural or not aesthetic. the rivers should feel dynamic and something to look at, scenery like an oasis that holds up on its own. the junction has blocky colors now take another look."*, then *"look at short hike the game for inspo maybe"*). The river is a place to look at, not a line: trees and bushes keep to its banks; pale glints travel downstream on the water; and, from A Short Hike, the water is a deep saturated blue with a turquoise band at its edge and a thin, broken white foam line at the waterline. At a junction the inner bands of a joining stream narrow smoothly to nothing, and the river's own bands run through unbroken, so no band ends in a block.
  - **Foam, varied trees and width, 2026-11-13** (the user: *"yeah lets add white foam, vary the trees, we'll do a pass on the coast after. can you make the river wider and narrower in areas too"*). The river has pools and narrows; rocks stand in the stream with white water round them, and the narrows show white streaks; riverside trees stand in bunches of mixed size with open bank between, and keep off a bridge. **Next: a pass on the coast.**
  - **The coast, redone, 2026-11-13** (the user: *"ok lets redo the coast and ocean/coast transition"*). After A Short Hike, as the river was: from the land outward the sea is a band of pale sand, a thin white foam line that laps in and out, a crisp band of turquoise shallows, then the coast's blue and the ocean's deeper blue. Coast and ocean meet in a crisp step with a drawn pale line on the coast side, not a soft blend, and the step still wanders so it follows no hex line. Coast and ocean hexes must still read apart at a glance (the user's earlier ruling). `visualTest.sea.style` picks this look (`"bands"`) or the earlier soft one (`"soft"`).
  - **A free coastline, 2026-11-13** (the user, on the offer to give the coast its own smooth line: *"lets work on the coastline yeah"*). The shore no longer follows the hex outline. One smooth line runs through the middle of each shore edge, so a corner of land that points into the sea is rounded off and a corner of sea that points into the land is filled, by the same small amount. The land slopes down to that line as a sand beach and goes under the water, with no vertical side face; the sand, the foam line and the shallows follow the line. A river mouth pulls the line in to a cove that meets the river. The centre of every land hex stays dry and the centre of every water hex stays wet, so a piece always stands on the right side of the line. As built (checkpoint 25), the line is also relaxed, which takes out the rhythm of the hex corners; on a shore that runs north to south it can lie up to half a hex from the true edge. `visualTest.coast.relax` lowers that. `visualTest.coast.free` turns the free coast on, and the sea switch carries it; with either off the hex shore of the entry above returns. **Open:** an empire's border still follows the hex outline, so on a shore it runs over the sand and the water; and the cost on a full map is not measured (about a tenth more triangles in the test scene).
  - **The sea's bands, smooth, and the river's end, 2026-11-13** (the user: *"ok lets find a way to merge the coast with the rivers end. Also, i think the changes in color are a bit jagged, could we take a look at how the ocean is being colored and how we're creating those segments of color? it looks unnatural to me"*). Cause of the jagged bands: the sea's paint read two numbers stored at each corner of the water's large triangles (the distance to the shore, and the count of hexes from land), and the graphics card joined them in straight lines, so each band's edge was a chain of straight pieces with a kink at each triangle. Ruling: the sea reads its distances from one picture of the whole map (a distance field), made from smooth lines: the free waterline, and a second smooth line between coast hexes and ocean hexes. Each band's edge is then a smooth curve. Coast and ocean hexes still read apart. At a river mouth the sea takes the river's colour in a tongue that reaches out from the river's end, and the foam line and the sand do not cross the mouth.
  - **The open sea after A Short Hike, 2026-11-13** (the user, of the smooth bands: *"yeah its too tidy but its better. could you take a look at our reference games and see how they do it?"*, then, of the plan below: *"great lets do the short hike approach"*). What the references do: A Short Hike draws one thin uneven band of turquoise and foam at the shore and no band further out, fills the open water with large loose outlined shapes in close blues that follow nothing, and rings each rock in the water with foam; Islanders draws one thin band and a soft glow; Dorfromantik has no open sea. Ruling: (1) one band at the shore, uneven in width; (2) no drawn line at the step from coast to ocean and no second step, and the two blues meet on a loose edge, so coast and ocean hexes still differ by colour; (3) the open water carries loose contour shapes in close blues with thin lighter outlines, drifting slowly; (4) a few rocks stand off the coast, each with a foam ring.
  - **Calm water under the sun, 2026-11-13** (the user, after the contour shapes: *"yeah the pattern needs some work, lets go with a different scheme"*; then *"is there any way to fake realism for the water? what if it had basic sun reflections and water reflections. maybe that combined with #3, with the noise pattern removed?"*; then, of a first try with sparkles: *"this isn't what i was thinking at all, more like the specular highlights from specifically the sun on calm water"*, with three Midjourney pictures; then *"could you do some more iterations on this until it looks aesthetic"*). This replaces point (3) of the entry above. The open water has no pattern of its own: it is a calm, deeper blue that mirrors the sky, with soft cloud shapes in it, and the sun shows as a road of short level strokes of light on a faint warm glow. The band at the shore, the loose edge between coast and ocean, and the rocks stay. Built as pattern 5 (`visualTest.coast.open.pattern`; the scene page's `sea=1..5` shows the others). **Open:** true reflections of land, boats and buildings, which the user's pictures show, are not built; the user's verdict on this version.
  - **Softer, lower hills, 2026-11-13** (the user: *"lets take a look at hills again, i think they're a bit too chunky and unnatural in contrast to our other changes now, lets smooth them out slightly, make them not as tall"*). The terraced hill of 2026-11-12 (a flat top on steep dark sides, with a second step) gives way to a low rounded mound: a rounder outline, a profile that rises in a few gentle facets to a small top, about half the height, and sides only a little darker than the top. `visualTest.hills.smooth` turns it on; with it off the terraces return.
  - **Hills, further, and the brush strokes between terrains return, 2026-11-13** (the user, of the rounded mounds: *"ok thats too round, could you make them feel a bit more realistic? and blend into the terrain a bit more"*; then: *"definitely an improvement, i think they need to inherit the ground's texture, could we make them a tad even more organic looking, and a little less round? also, lets bring back the brushstroke transitions between terrain types, its looking much closer now"*). A hill is uneven and lopsided, shades off into the ground by slope, and carries the ground's own brush strokes across it. The clean tiles of 2026-11-12, where a hex took only its own terrain's strokes, are withdrawn: strokes cross from one terrain into the next again (`visualTest.tiles.clean: false`). The fine groove at each hex edge stays.
  - **Rocky hills with green on top, 2026-11-13** (the user, after several rounds of soft mounds, with four Midjourney pictures: *"take a look at these renderings from midjourney, maybe they need to be more rocky, with occasional cliffs and dropoffs, foliage lies on top of them in a layer rather than being coated in green color"*; before that: *"could we make the mounds generally larger and a bit more bumpy"*, *"larger base, they don't need to be taller"*, and *"the triangles make them look crumpled"*). A hill is a mass of rock with the ground's green lying on its top and on its gentle side. Where its side is steep it is bare rock in a few large clean facets: a cliff or a drop-off, on one side or two and not all round. The gentle side runs down into the ground in the ground's own strokes. The base is broad and the height is as before. `visualTest.hills.soft.cliffs` holds the rock's settings.
  - **Painted ground, uneven cliffs, and mountains in the hills' language, 2026-11-13** (the user, of the terrain edges: *"i think the terrain blending seems worse for whatever reason that what it used to be ... I'd rather it blend a little more, and have the texture feel a bit more painterly"*; then: *"could we revert the hex groove so that between terrains there's not a rigid cutoff, the half tones look great, is there any way we could make the strokes look more painted instead of vector art. The hills look better for sure, i think i agree with your follow ups too. Could you also do a pass to make the mountains more mountain-like, and we can try to improve the visual language across hills/mountains? take a look at my reference for inspiration on how organic forms should look"*). (1) Strokes from another terrain are mixed half way toward the hex's own ground (kept: "the half tones look great"). (2) The fine groove at each hex edge is withdrawn, so no line cuts the strokes between terrains. (3) The strokes are to read as paint and not as flat vector shapes. (4) A cliff rises and falls along its length and breaks into ledges. (5) Mountains are to be more like mountains, and hills and mountains are to share one visual language: rock in large facets, warm in the sun and cool in the shade, with green or snow lying on the level parts, as in the user's Midjourney pictures.
  - **The ground as it was, and new mountain models, 2026-11-13** (the user, after the painted-ground build: *"could we have the ground just look the way it used to before our changes?"*, and of the proposal for new mountain models: *"let's work on new mountain models, yes"*). Points (1) and (3) of the entry above are withdrawn: no half tones, no extra strokes, no strokes laid across terrain edges, no brush streaks, and the paper's tooth at its first strength. The ground is painted as the approved study paints it; the hex groove stays off and strokes cross between terrains. Each withdrawn piece keeps its code behind a number set to nothing (`visualTest.paint`, `visualTest.paper`). The ground's colours are still the deeper set of 2026-11-12 (`visualTest.land: "deep"`); `"study"` gives the first colours. New mountain models: rounded, faceted crags with level shelves where green or snow can lie, in the rock of the hills' cliffs, after the user's Midjourney pictures. A Fable agent builds them in the visual worktree, as the user allowed for modelling.
  - **The study's ground, with more of its own strokes across terrain edges, 2026-11-13** (the user, after edge strokes and half tones were tried again: *"now it looks too jumbled, what i'm looking for is a patchwork transition"*; *"lets get rid of the halftones too ... could you double check what we had before our changes and just do a bit more of that? I swear it looked way better before we started with these graphics changes"*; *"ideally we keep the relative size of the old strokes and just extend more of them across hex transition boundaries"*). Found: the ground painter of 8 November and today's are the same code with the new numbers at nothing; what changed the ground's look was the deeper colours of 2026-11-12 and the colour grade, which make every edge harder. Ruling: the ground takes the study's colours (`visualTest.land: "study"`) and strokes at their own size; no half tones; and more of the study's own brush groups are laid along the edges between terrains only (`visualTest.paint.layers`). The study's dark crease along a hex edge is at half strength (`paint.crease`).
  - **Later rulings of 2026-11-13, in the user's words** (each is built in the visual worktree; checkpoints 49 to 54).
  - **Rulings of 2026-11-14, in the user's words** (checkpoints 55 to 60, and work in flight).
    - Sizes: *"The farm houses/windmills look way too large compared to cities and monuments."* Barn, windmill, haystack and quarry are smaller.
    - Town floor: *"could you also make the city floor texture more city-like? lets have it similar to the mine, where it somewhat transitions into the surrounding tile as well"*; then *"it looks great!"*.
    - Blur: *"could we tone down the blur slightly, like 40%"*.
    - Animals: *"the horses seem a bit too simple now"*, and *"give the animals some movement so that's its in line with our other subtle movements"*.
    - Mountains: *"they look like they just lean more now ... We need some small ledges in the mountains"*, and the range *"needs a bit more diversity in terms of silhouette"*.
    - Clouds and pins: *"lets get rid of the cloud shadows, make it so that the resource icons show in front of foliage"*, and *"also remove the quieter resource pins"*. Switches 6 and 7 are off by default.
    - Borders: *"do a pass on the borders (they look weird when overlapping with hills) and i liked the glow on the border facing inwards towards owned territory"*. This reverses the ruling of 2026-11-12 that returned the old border: switch 3 is on again, in the draped style with its glow, and the line runs level over hills.
    - Great people's improvements: *"please make them more monumental and larger in stature, they should look and feel important"*. A modelling agent is building new models for the six.
    - Bots: *"you can proceed with all the bot changes"*: BP5 to BP8 go on without a stop for approval at each.
    - Colours: *"could we add more distinction in the desert tile colors, i still like the color grade. lets make the colors just a tad softer"*, then *"the orange color in the desert are a bit too strong, i think we could do with less contrast in the desert and grassland colors (split the difference for desert between the new and old color)"*. The colour grade stays, a little softer; `visualTest.paint.desert` and `.grassland` hold the stroke tones.
    - Clouds: *"the drifting cloud cover is raising the contrast too much, could we have the drifting cloud cover be smaller and move so that we can tell its a moving cloud?"*
    - Resource pins: the user agreed to a taller shield for strategic resources (then *"slightly wider and slightly shorter"*), marks set back from their rims, and *"please make sure to make the resource icons render in front of any foliage/map elements"*. The glyphs themselves are not yet redrawn.
    - Unit badges: *"they should have both leader colors"*; *"its not fuzzy and maybe more un-aliased, i can see individual pixels. also, some of the banner strokes are thick while others are thin"*. Found: rim and disc shared one draw order, so the disc's paper covered the rim on some pieces only. The rim is now drawn just before its disc, and a second ring carries the seat's trim.
    - Water: *"could we get rid of the soft white patches in the water, and do a similar painted texture on the water ... and we can handl the ocean/coast transition the same way we do transitions for other terrains"*; then *"have the scale of the textures be similar to the land, and get rid of our old coast/ocean boundary, using a darker pallette for the ocean tiles and a lighter one for coast"*. The user was not sure of this one and asked to see it. Also *"the rocks near the edge of the coast also could use a reflection"*.
    - Roads: *"let's have the base of the road ramp be much skinnier (the ones that go over hills), lets have the incline be almost 90 degrees on that ramp"* (`organicRoads.sideRun`).
    - Great works, second pass (after checkpoint 61): *"i prefer the old design for the landmark and citadel, could we use those original designs, but do a stylization pass/dress up those concepts?"* and *"The style and modelling for the new great work models are great, but could you make them greater complexity/epic. you can feel free to add more buildings for the academy/manufactory/customs house, the customs house feels boring and needs a conceptual makeover. their height should still be scale-wise similar to the other improvements, lets compensate for height by designing larger structures and not just scaling it to be larger"*. So: the landmark and the citadel go back to the concepts they had before checkpoint 61, dressed in the new style; the academy, manufactory and customs house become groups of buildings; the customs house gets a new concept; no work is taller than the scale of the other improvements allows, and size comes from a wider, richer structure.
    - Borders: *"please take a look and fix the borders in purple's land where an enclosed open tile renders poorly"*.
    - After checkpoint 63: *"yeah much better, could you add a ring of stones around the landmark so that its visually as big as the others?"*
    - Next subjects (2026-11-14): *"could you create a page for how you'd redesign the units? lets do a single melee piece for now, you can choose. Do an audit on the resource glyphs, which ones need to be changed? animal motion and mountains are good for now. Could you make it more obvious on the north and south that that's where the map ends, not sure how that should be conveyed visually"*. So: a proposal page for the units with one melee piece worked through (the orchestrator picks it); an audit of the resource glyphs, with no redraw until the user reads it; the animals' motion and the mountains are accepted for now; the north and south ends of the map get a visual mark, with the form for the orchestrator to propose and build in the test scene.
    - The unit piece, first look (2026-11-15): *"i like the direction of the new models a lot. I think they come off as amateur-ish or too cartoonish in terms of the art style, but they look impressive already."* and, with a reference picture (`images/14.png` of the session: a faceted hoplite in one clay colour on a round base, among plain turned pawns): *"you don't need to do exactly like this, but i think it reads better if it looks somewhat like a board game piece, and leans more elegant/simple instead of cartoony"*. So the swordsman is modelled again as a board game piece: taller and slimmer, a small head with no face, a long tunic that makes one solid form down to the base, large flat facets, few colours, and one or two large attributes (shield, sword, crest). The cartoon version stays in the build script so the two can be compared.
    - The unit piece, second look (2026-11-15), on the column piece of checkpoint 66: *"ok its not bad. another iteration, the angles should be sharper in its silhouette, make broad sweeping strokes in its form instead of faceted/detailed. Treat it like an avant garde piece of art, maybe art deco? I'm imagining something slightly more chess piece looking, with sharp angles and more exagerated form/pose."* So the next version has few long planes with sharp edges, not many small facets; a more stylised, chess-like form; and a stronger pose.
    - The unit piece, third look (2026-11-15), on the art deco piece of checkpoint 67, with a reference picture (`images/15.png` of the session: a smooth robed figure like a turned chess piece, in one colour, with a sword that stands beside it on a wide round base of two steps): *"its a little too angular, could you try another pass with sweeping curves folded into the design? like a chess piece almost. not exactly like this but something in this direction"*. So the next version is a turned form with curved lines: a round body with a long curved profile, a cloak with a curved hem, and no sharp spikes.
    - More references for the unit piece (2026-11-15, `images/16.png` to `18.png` of the session): *"some more references"*. Three soldier statues in one clay colour on a thick plain drum: a long robe or tunic, a cloak that falls down the back, a real helmet with a crest, a round shield with a boss, and an upright spear. They are figures, not abstract pieces, with soft low facets.
    - The unit piece, fourth look (2026-11-15), on the statue piece of checkpoint 68: *"please look at the proportions and figure weighting of my reference, imagine you're a master of gestural form, i want some visual intrigue and forms that feel a bit long and skinny than natural. do you see what i mean in the references?"* What the references share: figures 8 to 9 heads tall with a small head; the weight high, in the shoulders and cloak, with a taper to narrow feet; a thin upright weapon that rises above the helmet; one round mass on one side and one thin line on the other; a skinny figure on a broad drum.
    - The unit piece, fifth look (2026-11-15), on the long figure of checkpoint 69: *"the pose feels awkward and the silhouette unnatural. have it jst be upright"*. So the bend of the body goes and the figure stands straight. The sword held up beside the head, which looked as if it floated, becomes a long sword that stands on its point with the hand on the pommel.
    - The unit piece, sixth look and a change of direction (2026-11-15). On the upright long figure of checkpoint 70: *"ok the new model doesn't look very good. what do you think is achievable?"* The orchestrator answered that a figure like the references needs a sculpted mesh, and that abstract game pieces are what its method makes well. The user: *"lets do the abstract game pieces. it can look like a more elegant/inspired version of what we currently have (the chess pieces) that feel less stocky, what do you think? We should also find a slightly better design so that the unit type is more obvious from looking at it, more differentiation in the template so that it reads better? could you do 3 different variations with different weights/forms"*. So: three families of abstract pieces, each with a different weight and form, each shown for several unit classes so the user can judge how well the class reads. The figure pieces stay in the build script and are not developed further.
    - Two more references for the abstract pieces (2026-11-15). `images/19.png` of the session, a small plain figure with a tall sword on a tall drum that stands on a wide disc: *"maybe something like this, but with even simpler shapes?"* `images/20.png`, tall dark carved pieces, each one tapered block with slanted shoulders and a small block for a head: *"or maybe something like this as a template"*. The first becomes the "monument" family and the second the "monolith" family, beside the "turned" and "cut-out" families.
    - The abstract families are rejected (2026-11-15), on the four families of checkpoint 71: *"i'm sorry i dont like any of these. Could we just make small modifications to the existing pieces so that they're easier to read as units?"* So today's pieces stay. The work is small changes to them so that the class reads from the piece. The figure pieces and the four families stay in the worktree's build script, unused.
    - The bolder tools are accepted, with five more changes (2026-11-15), on the trial of checkpoint 72: *"that reads better! could we make the helmets read better as military units, and the little nose on the figures can be removed. the unit models should be the same size across the board, the tools shouldn't 'count' towards its height. Could we also increase the decoration on each piece as they become more advanced? It would also be nice if the secondary color elements were a little bit more prominent"*. So: (1) military pieces get helmets that read as helmets; (2) the nose goes; (3) every piece's body is the same size, and a tall tool does not make the piece smaller; (4) a piece of a later age carries more decoration; (5) the seat's second colour takes more of the piece.
    - The second round is accepted (2026-11-15), on checkpoint 73: *"yeah these are great, make sure the new helmets use the same player character and aren't grey in game. do a readability pass next on the remaining pieces in the same way."* Read as: the helmets take the player's colour, not grey steel ("character" read as "colour"). Then the same pass goes over the pieces not yet changed: mounted pieces, machines, ships, wagons, the settler, great people, elephants and the faith pieces. The same pass means: bolder tools, no nose, a height that does not count the tool, more decoration with a later age, and the seat's second colour on more of the piece.
    - The pass on the other pieces is accepted (2026-11-15), on checkpoint 75: *"these look great. Lets go and adjust the lance and staff heights so they fit the bounds of the piece a bit better, these adjustments dont need to be very large. The other points are largely fine i think. Could you come up with a few more alternate designs for the scout and the settler? Also, lets just have the helmets be the same color, they don't need to be darker."* So: lances and staffs get a little shorter so they rise less into the badge; the helmets take the seat's first colour as the body has it, not a darker tone; and the scout and the settler each get a few alternate designs for the user to choose from. The other weak points of checkpoint 75 stay as they are.
    - The pieces are final, and the visual work joins the game (2026-11-15), on checkpoint 76: *"lets go with the spyglass scout, with a slightly larger satchel. Settler lets just stay with A, could you make a better icon for it? I think we're ready to begin finalizing these changes, lets fold in the units and visual updates with the maingame, i'd like to playtest"*. So: the scout is design C (the spyglass) with a larger satchel; the settler stays as it is and gets a better badge icon; and the visual test worktree, with the unit pieces, is merged into `decks` and moved to the play server. It is one merge commit, so one revert takes it out.
    - Helmets after the first playtest (2026-11-16): *"ok after playtesting a bit, could we have the helmets be white again, with the primary color of the player as an accent color? Let's have each helmet have an accent color so every unit has a splash of color on the helmet."* So a helmet is ivory, as the caps were, and every helmet carries one bold part in the seat's first colour (the brow band). This replaces the helmet in the body's colour with a second-colour band.
    - The archers' helmet (2026-11-16): *"the hats look generally good, except the archer line looks like a regular hat instead of a helmet. Could we do something more similar to the melee line for their helmets? they don't need to look all that different."* So the wide brim goes. The bow line wears the melee dome, with a small round knob on top as its one difference.
    - The settler icon again (2026-11-16): *"the new settler icon is also a bit confusing, could you just have it be a large flag instead of what we have now, i think its too busy"*. So the house leaves the icon. It is one large flag on a pole.
    - Improvements by age (2026-11-16, from the playtest): *"another thing: i notice that the model for a city is different throughout the ages, we should have alternate art for some of the improvements too, the windmills feel out of place with the huts representing the city."* So an improvement's model follows the age of its owner, as a town's does. In the first age a farm has no windmill. Which improvements get steps, and how many, is for the orchestrator to propose with pictures; the windmill farm is the first case. **Built 2026-11-16, for the user to judge.** The table is `NORTH_STAR_WORK_AGES` in `src/terrainStudy/northStarAssets.js`, one entry for each of the four ages. Farm: a small store on legs, a drying rack and sheaves; then a low straw barn; then the tiled barn; then the barn or the windmill. Mine: a propped hole with baskets; then a shaft with a windlass; then today's pithead. Quarry: a low face with a block on rollers; then two poles that lift a block; then today's crane. Pasture: an open straw shed; from the third age a small tiled stable. Lumber camp: a log on trestles under a straw shed; from the third age today's saw shed. A plantation's store follows the farm's. The step is the age of the owner of the hex, and a work on a hex that nobody owns takes the first step. `visualTest.works.byAge: false` in `data/view3d.json` gives back the one look of before. Open for the user: a work changes with its owner's age (as a town does), it does not keep the look of the age it was built in.
    - Improvements by age, the user's review (2026-11-16), on the worktree build `f7984b6c` (page https://claude.ai/artifact/ByMedrQkHYxtXxYTpamv2K): *"age 3 and age 4 can just have the same assets, lets go back to having a mix of houses and windmills for the farms for variety. Could we axe the tile yield-based structures, i think they feel out of place. Let's express this gameplay idea exclusively with particles. Could you experiment with a few particle/rendering systems for this? I'm imagining a combination of lighting and particles, you can use games like genshin impact for inspiration for particle system design. The town center building feels out of place in age 1/2, lets have towns contain just huts in age 1, small buildings in age 2, but could we have slightly more intricate buildings for age 3/4? Also double check that the smoke stack is coming out of a central building in game, i think the test map doesn't line up exactly with real in-game assets"*. So: (1) ages 3 and 4 share their models, and their farms are a mix of barns and windmills, as before; (2) the structures that mark a rich hex (the sheaves, log piles and stalls of `paintedRichness.ts`) go, and a hex's yield is shown only by particles and light, with a few systems built for the user to compare; (3) a town has no hall in ages 1 and 2: huts only in age 1, small buildings in age 2, and more intricate buildings in ages 3 and 4; (4) check in a real game, not the test scene, that a town's smoke rises from a central building.
    - Towns approved, and the yield light's form (2026-11-16), on the worktree build `d3ee033a`: *"i think a combination of A and B would be cool. Let's make B much more subtle (get rid of some of the hard edges) and make A more matte (like before) than the shiny motes currently. Let's say: tier 1 - small motes, few motes tier 2 - small/med motes, some ground light tier 3 - med/large motes, full ground light. Could you visualize what that would look like on some of the improvements and great people works? The aging towns look great, lets move forward with that, defer the monuments and sphere for later."* So: (1) the towns by age are approved and join `decks`, with the works by age; the armillary sphere and the wonder monuments in early ages are deferred; (2) the yield light is one system, motes with ground light, by the hex's step: step 1 is a few small motes and no ground light, step 2 small to medium motes and some ground light, step 3 medium to large motes and the full ground light; the motes are matte, not shiny, and the ground light is much softer than system B, with no hard edge; (3) pictures of it on improvements and on great people's works come before it is final.
    - The yield light's rule (2026-11-16): *"what are the cutoffs for motes right now? We should add motes based on total yields on a tile, and the mote colors should depend on which yields are represented, proportionally. culture/science on tiles should count as 1.5x and gold yields on tiles should count at 0.75x. a tile should have at least 4 combined yields to get motes, 7 for medium, and 10+ for the highest tier"*. This replaces the per-yield steps of the first build (food 3/4/5; production and gold 2/3/4; science, culture and faith 1/2/3; the two strongest yields shown). The rule now: a hex's score is the sum of its yields, with culture and science counted 1.5 times, gold 0.75 times, and food, production and faith once. A score of 4 or more gives step 1, 7 or more step 2, 10 or more step 3. Below 4 the hex shows nothing. The motes' colours are those of the hex's yields, in proportion to each yield's part of the score.
    - The yield light is accepted as built (2026-11-16), on system D (`61055e84`). The orchestrator reported that by land and improvement alone almost every work is at step 1, which is hard to see at play zoom, and offered a stronger step 1 or lower thresholds. The user: *"it's fine, keep it as built. There are plenty of bonuses in game that will push these over the edge."* So the thresholds (4, 7, 10) and step 1's three small motes stay.
    - The map's end rails (2026-11-16, from the playtest): *"the map boundaries are too flat, the concept is promising (wooden borders) but could we add texture and some detail/nuance to sell the look and have it feel less amateur-ish? The shading/rendering also feels very flat"*. So the wooden rail at the north and south ends stays as the idea. It gets a shaped profile, wood texture, small details and better shading (`src/render3d/mapEnds.ts`, `visualTest.mapEnds`).
    - The moulded rails, the user's review (2026-11-16), on the merge `2f62fece`: *"these look great, the southern edge looks perfect, my only gripe is that the northern edge feels strange due to the weird perspective. It should really look like it's a table/board being viewed from the same angle as the camera. Maybe it can be slightly raised from the terrain to give it dimensionality."* So the south rail is approved. The north rail must read as the far edge of a board seen from the camera's angle: the player should see its top and its near face in the right order and proportion, and it may stand a little above the ground.
    - The north rail is accepted (2026-11-16), on the merge `247d4166`: *"its looking a lot better, lets go with A. the weak points are fine lets keep it as is."* So the wall follows the hex points (`north.wall: "cut"`), and the rail stays as built: the cool shade tone on the wall, the drawn shade and the miniature blur are accepted.
    - The south rail gets the same raise (2026-11-16). The orchestrator reported that only the north is raised, and recommended leaving the south low because a raised south rail covers part of the bottom row. The user: *"for the sake of completion, lets apply the same transformation to the south end. It shoudl partly cover the bottom row form being raised. lets make sure the two sides are symmetrical"*. So both ends use the same raised profile, mirrored. That the south rail then covers part of the bottom row is accepted.
    - The south rail's thickness (2026-11-16): *"the south rail should have some thickness, could we add in an additional shaded section that shows the thickness of the entire south rail, to give the board a feeling of dimensionality?"* So below the south rail the player sees a further shaded face: the side of the board itself, as the edge of a thick table or tray, under the rail's own outer face. The orchestrator first told the agent not to cover more of the map. The user: *"the map can be covered, that's fine."* So the form may cover more of the bottom row if that gives the board more depth.
    - The rails are accepted (2026-11-16), on the merge `f53d2a76`: *"yeah these look great, as built is fine. Could we make the under rail face slightly darker than the rail itself?"* So the depth of 0.8, the dark band at the south and the hidden border line on the bottom row stay. One change: the board's side under the rail is a little darker (`side.color` `#5f4532` to `#4a3324`).
    - The shore's bands (2026-11-16, from the playtest): *"could we make the light blue even more shallow? It looks kind of awkward for lakes. the light border on the light shaded coastal region also don't have to be super thick, or we could remove the middle lines to reduce the heaviness of that section. Let's make the white section near the coast thicker, the off-coast outline less thick, get rid of the middle lines, and make the light blue section entirely thinner overall, does that make sense?"* So, in `visualTest.sea.bands`: the white foam at the shore is wider; the pale line at the outer edge of the shallows is thinner and fainter; the second faint line inside the shallows (the last wave's trail) goes; and the light blue shallows are a narrower band.
    - The shore's bands, second note (2026-11-16): *"lets make the thick white coast lines unbroken, but vary in depth (they should represent the white foam from the waves), could we add some slight motion to the light blue section that we made thinner. It's looking a lot better already"*. So the foam line has no gaps and its width varies along the shore, like foam left by waves; and the shallows' outer edge moves a little.
    - The mountains' foot rocks (2026-11-16, from the playtest): *"the mountain model, some of the models have rocks at the base that feel too evenly distributed, pointed outward radially that feel unnatural. Lets make the rocks near the base more asymmetrical and more natural looking."* So the rocks at a mountain's foot are placed unevenly, in clusters with gaps, with varied size and turn, and they do not all point away from the peak.
    - Mountains: *"could use some more dramatic forms"*, they *"look a bit bare"*, and *"more dramatic in shape like the reference ... This isn't hugely important but could add a lot"*. Three passes by the modelling agent; `NORTH_STAR_CRAGS` returns the old models.
  - **Farms and the mine, 2026-11-12** (the user: *"could you add an alternate farm tile with a spinning windmill? And could you vary the colors on farms so that some are predomenantly green while some are yellow/orange/red"*, and of the new mine: *"it sticks up like a mound. I like the old depiction better, but you're welcome to stylize it differently"*). Some farms have a windmill with turning sails in place of the barn (`visualTest.works.windmillShare`). A farm takes one colour set, so one is mostly green and another gold, orange or red (`works.fieldSets`). The mine is drawn the old way (`works.newMine: false`).

**(mmmmmmm) Great people: cheaper to earn, odds on the Renown tab, and legacy changes: RULED 2026-11-12; batch GP1 queued.**
The user, 2026-11-11: *"i think we need to slightly nerf some of the great people, and also make them slightly easier to earn. The renown tab should show the current percentage odds somewhere of what great people are going to be available to draft. let's make great people generally 25% faster to earn (with the same starting cost) and then start an artifact with some proposed changes (they should feel roughly similar in power for their situational use case, generally powerful great people should be nerfed)."* The proposal page is https://claude.ai/artifact/4HePmSDpo2ahSPhV4uM8qY. On 2026-11-12 the user commented on it and wrote *"ok i made comments on the great people doc, please schedule those changes for subagents"*. Reading taken: a row with no comment is approved as proposed.
- **Renown prices.** The user's comment replaces the 25% ruling: *"on second thought, lets increase by 80% total, instead of 4 great people at 2000 renown lets make it 7"*. So `rules.renown.linear` goes from 180 to **58**; `base` 75 and `exponent` 2.65 stay. The first eight prices become 75, 134, 197, 267, 346, 436, 538, 654 (they are 75, 256, 441, 633, 834, 1046, 1270, 1508). Seven people cost 1,993 renown in all.
- **The Renown tab.** It shows, for the next offer, the chance in percent that a name comes from each family, from the draw's own weights, and which age's names are in the bag (the user: *"this is great"*). The renown breakdown is collapsed to one line for each city (*"we can collapse the full renown breakdown per city (i.e. tenochtitlan: +13)"*). Reading taken: a city's line can be opened to show its sources, and sources that belong to no city (Triumphs, cards, luxuries) keep their own lines.
- **Legacy changes** (the "now" text is in `docs/great-people.md`):

| Person | Legacy becomes | Source |
|---|---|---|
| Aristotle | your buildings that supply science pay +25% | proposal |
| Hemiunu | +25% production toward wonders; the drawback stays | proposal |
| Zhang Heng | +1 gold for each of your buildings that supplies science | the user: *"let's revise: +1 gold on every building that supplies science"* |
| Eratosthenes | no change (+1 science per 80 hexes revealed) | the user: *"this is too strong, keep at 80"* |
| Zhang Qian | no change (+2 gold per 80 hexes revealed) | the user: *"keep at 80"* |
| Crassus | all units and buildings cost 20% less to buy; the drawback stays | proposal |
| Spartacus | +5 combat strength against an empire with more cities than you | proposal |
| Roger Bacon | completing a technology grants +15% food and +15% production in every city for 3 turns | proposal |
| Maimonides | +1 happiness per 2 buildings in your cities that supply science | proposal |
| Āryabhaṭa | +1 faith in every city per building there that supplies science | proposal |
| Murasaki Shikibu | +4 culture per melee unit in the field | proposal |
| al-Jazarī | your buildings that supply production pay +40%, counted after every other bonus | proposal |
| Mimar Sinan | +2 production, +2 culture in every city with a Temple (the two build bonuses go) | proposal |
| Subutai | mounted units: +1 movement and +2 combat strength (a flat figure, no percentage) | the user: *"+2 combat strenght instead of percentage"* |
| Tomoe Gozen | +3 combat strength for mounted units and +3 for ranged units (flat, no percentage) | the user: *"revise: +3 combat strength for both (instead of a percentage)"* |
| El Cid | +6 combat strength in a city you captured | proposal |
| Paracelsus | +15% science in every city; the drawback stays | proposal |
| Copernicus | +4 science in every city | proposal |
| Leonardo | +20% production toward wonders; a great person's act pays +50% | proposal |
| Taqī al-Dīn | +20% science in your capital (the mountain line goes) | proposal |
| Vaucanson | newly created workers gain +2 charges | proposal |
| Jakob Fugger | +20% gold in every city; the authority drawback stays; all units and buildings cost 10% less to buy | proposal |
| Willem Beukelszoon | the works on every Fishing Boat hex pay +100% (the ground doubling goes) | proposal |
| Gracia Mendes Nasi | +3 authority capacity; +1 happiness and +5 gold per spare authority | proposal |
| Lautaro | +5 combat strength against mounted units | proposal |
| Sin-lēqi-unninni | +50% production toward Amphitheaters | proposal |

- Acts and works do not change. If a row needs an effect shape the game does not have, the agent holds that row back and reports it.

**(lllllll) The worker's menu and the improvement preview: RULED 2026-11-11; batch W1 built.**
The user: *"workers action menu should not show improvements that haven't been unlocked (i.e. charter improvements). also, please have the tooltip show the proper yields, i think the preview yields for an improvement dont factor religious beliefs or orders"*. And on the tech hover card's "may" headings above abilities (for example "Workers and settlers may"), to the recommendation to remove them: *"yeah i agree"*.
- **The worker's menu** lists an improvement only if the empire has unlocked it. An improvement whose technology the empire does not know is not listed at all, whether that technology is a charter technology (Qanat, Physic Garden) or an ordinary one. Reading taken: this covers every locked improvement, not only charter ones. An improvement that is unlocked but cannot be built on this hex prints as it does today.
- **The improvement preview** (the tooltip on a menu row) shows the yields the hex will really have for this empire once the improvement stands: beliefs, Orders, technologies' renewals and every other source the hex's own breakdown counts. The figure comes from the sim's own fold (`explainTileYield` with the owner's context, rule 5), never from a second sum in the UI.
- **The tech hover card** drops the "… may" headings above abilities. The ability lines name their own subject since batch TT3.

**(kkkkkkk) Shorter lines on the tech tree: RULED 2026-11-11; batch TT3 built.**
The user: *"lets do a readability pass on the tech tree. i.e. 'workers +1 charge' instead of 'newly created workers gain 1 charge'. the rite unlock should also be shorter and more readable. the change to improvement upgrades is great, lets have the whole tech tree read the same way"*.
- **The model** is the improvement line that batch TT1 made: the thing first, then the figure ("Farm +1 food on fresh water"). Every line a technology prints for a rule, an ability or a line trait reads that way: subject first, figure second, no "gain", "may", "now" or "newly created", no full stop.
- **Where:** the node's face, the hover card, and the Compendium's technology page. All three print the same words.
- **The lines** (the assistant's wording; the user, 2026-11-11: *"ok these are great"*, with two changes marked in the table):

| Technology | Now | Becomes |
|---|---|---|
| The Wheel, State Workforce | newly created workers gain +1 charge | Workers +1 charge |
| Code of Laws | +3 authority capacity | Authority capacity +3 |
| The Golden Roads, Printing | +1 trade route | Trade routes +1 |
| Daughter Cities | new cities are founded with a Town Charter | New cities start with a Town Charter |
| Herbals | +2 happiness per hex with a Physic Garden in your borders | Physic Garden +2 happiness |
| Surveying | (prints only its own name) | Aqueduct, as an ordinary building unlock with its price, and no rule line (the user, 2026-11-11: *"surveying should just read aqueduct as the unlock"*). The Qanat stays as its improvement unlock |
| Blessing of Arms | A town may keep this rite: +10 defence. | Rite: town +10 defence |
| Consecration of the Bounds | A town may keep this rite: luxury hexes gain +1 culture, and the town's borders grow 30% faster. | Rite: luxury hexes +1 culture, borders grow 30% faster |
| Rite of the Harvest | A town may keep this rite: hexes that give food give +1 more. | Rite: food hexes +1 food |
| Omen Reading | A town may keep this rite: +1 science for each building in the town. | Rite: +1 science per building |
| Rite of Plenty | A town may keep this rite: hexes with a resource give +1 gold. | Rite: resource hexes +1 gold |
| Embark | Cross coastal water and lakes. | Civilians and scouts cross coast and lakes (scouts embark too) |
| Sea Legs | Soldiers may cross coastal water and lakes. | Soldiers cross coast and lakes |
| Open Ocean | Ships and embarked units may cross deep ocean. | Ships and embarked units cross deep ocean |
| Siege | Surrounded enemy cities cannot heal and lose health each turn. | Siege (the keyword alone, a link to its Compendium entry, which holds the rule). The user, 2026-11-11: *"just have it be a keyword 'siege' that's unlocked, that links to a compendium entry"* |
| Ancestor Rites | Renown now earns great-person offers. | Renown earns great people |
| The Long Count | You may spend faith to redraw an Order draft. | Spend faith to redraw an Order draft |
| Open Borders | Open-borders treaties; both empires must know Writing. | Open-borders treaties (the user, 2026-11-11: *"Open borders can just read 'open-borders treaties'"*) |

- **Readings taken:**
  - "Workers +1 charge" still means only workers trained after the technology. The short line follows the user's own example.
  - If Embark does not mean civilians only, the agent keeps the true subject and reports it.
  - A rule sentence that an Order also prints (the worker charge, the trade route) changes on the Order too only if the same describer words build both and the Order then reads well; otherwise the technology gets its own short words. The agent reports which.
  - Line traits (Hoplite, Onager and the others) follow the same form if their lines do not already.
  - The two rites that cards teach (Votive Offering, Restoring of the Host) are not on the tree and do not change.

**(jjjjjjj) Rulings of 2026-11-11 on the held cards, the tier-26 rule, two technologies, rites and beliefs: RULED; batches DS9, R1, TT2, RT1 and B1 are queued.**
The user answered a numbered list of open items. Each ruling below quotes the answer.
- **Batch R1, cards and the moments they need:**
  - The Terraces of Moray: *"add the rule"*. A levy becomes a moment that cards can read, carrying the production it paid. The card reads "A levy also grants science equal to half its production." A levy that pays no production (one that raises a unit or a settler) grants no science.
  - Letters of Credit: *"card also lifts the 25% loss"*. With the card seated, a treasury between 0 and −150 costs no science or culture, as well as disbanding no units. Its text is "Your treasury may fall to −150 with no penalty."
  - The Strongbox: *"add the new moment"*. One moment fires for each purchase made with gold, of any kind. The card reads "Gains +1 science and +1 culture each time you buy something with gold, up to +15."
  - The Votive Lamp: *"drop it"*. It is not added.
  - The Pilgrim Staff: *"add that moment"*. One moment fires each time faith is spent, carrying the amount. The card (Devotion, Tier I, Civic) reads "Spending faith grants culture equal to a fourth of it."
  - The Apprentices: *"wonders should not count"*. Finishing a wonder or the Magnum Opus grants nothing.
  - The Scholars' Roads: *"don't lose trade routes, just plain 'your routes gain +50% science and culture'"*.
  - Market Gardens: *"move it (roads aren't available that early in the game). new shared card: +1 gold on luxury resources"*. Market Gardens moves to Tier II. A new shared card for Expansionist and Commerce at Tier 0, Economic, common, reads "Luxury resources gain +1 gold." Its name is a placeholder: The Country Fair.
  - The tier-26 governments: *"add all three"*. The 30% rise also covers happiness, authority and renown that a seated card of the type gives.
  - A banned route that ends when its far town changes hands: *"accepted"*.
- **Batch TT2, technologies:**
  - Divine Right: *"remove it and link castellany"*. The technology leaves the tree, its bonus goes with it, and Castellany takes Divine Right's parent (Guildhalls) as its parent.
  - The Civil Service: *"yup, go with the suggestion"*. The Courthouse moves from Iron Working to The Civil Service. The holding bonus (great-person works +1 food and +1 production) is then cut, as item (iiiiiii) first ruled.
  - The second worker charge: *"move it to the wheel"*. It moves from Bronze Panoply to The Wheel.
- **Batch RT1, rites:** *"lets instead have a blocking 'renew rites' message in the 'end turn' button that opens the rites menu when clicked; happens when a rite expires. disappears after closing the faith menu (player doesn't have to renew)."* No rite renews by itself.
- **Batch B1, beliefs:** *"belief page is ready"*. The spec of record is `docs/plans/belief-update-2026-11-10.md`. The Dar-e Mehr takes the proposed +25% faith (*"your change"*).
- **Batch DS9** is unchanged from item (hhhhhhh): the Chiefdom's three chairs become Wildcard chairs (a reading the user saw and did not change), a charter technology costs the ordinary price, and The Second Reading is dealt in Tier 0 and Tier I.
- **CLAUDE.md:** *"update claude.md, no need to keep a log of the change, just update it."* Done for the road step sentence.
- **The play server:** *"please move changes as they come in ot the playtest server"*. After each committed batch, the play clone (`~/code/webciv-play`, port 5199) moves to the new head.
- **Still open:** early game pacing (item iiiiiii).

**(iiiiiii) Less authority and happiness from the tech tree, and fewer passive bonuses on technologies: RULED 2026-11-10; batch TT1 is queued. Early pacing is OPEN.**
The user: *"there's too much authority and happiness in the game as it stands. I also think there are too many 'random' bonuses that aren't impactful in the tech tree ... unlocking something feels obvious, but the passive bonuses are so easy to miss ... i think we can cut most of them (make sure to keep irrigation, thats a big one)."* After the review page (https://claude.ai/artifact/RsNxBxQTx3kgdQfZNECNDd) and nine comments: *"no determinations yet on the early game pacing, but everything else is approved"*.
- **Authority, ruled:**
  - A coastal town costs 3, the same as any founded town. The user: *"this is confusing and not visible to the player"*. The coastal rule leaves the data and the code, with any card rule that only changed it.
  - The Civil Service no longer gives +5 authority.
  - The Assize Court, The Examination Court and The Post Station no longer give +1 authority. Each keeps its other effects.
  - Gracia Mendes Nasi gives +5 authority, not +8.
  - **Kept, by the user's comments:** the Monument's +1 (*"the only early game source of authority"*), the Courthouse's +2 in a captured town, and every wonder's authority (*"i'm not worried about wonders"*). Also kept: the Palace, the +2 for each age, the Imperial Throne, the Assembly Hall, Code of Laws' +3, Tyranny's +5 and the Mosque's +1.
- **Happiness, ruled:**
  - Satrapies no longer gives +1 happiness in each joined town.
  - The Civil Service no longer makes the rewards arrive 5 points sooner.
  - The Silk Road no longer lends a luxury for each foreign route.
  - The Public Bath gives +1 in each joined town, not +2.
  - **Kept:** the rewards for spare happiness, both steps. The user: *"rewarding excess happiness is important"*.
  - **Kept:** each different luxury gives 4 happiness. The user: *"keep luxuries at 4, that's important for early pacing"*.
- **Orders:** no Order is cut or changed by this item. The user: *"lets not cut from the orders for now. i'm concerned with only the tech tree"*. This also keeps the generic card Local Clerks.
- **Passive bonuses on technologies, ruled.** Cut:
  - Siegecraft: +1 town defence for every 4 citizens.
  - Epic Poetry: culture when a unit falls.
  - Chronology: the renown every 15 turns; seeing the next age a turn early; +1 culture on plantations.
  - State Workforce: the 25% discount on buying workers.
  - The Saddle: science and culture for pillaging.
  - Daughter Cities: the settler discount; +1 food and +1 production on domestic routes.
  - Satrapies: +1 gold for each joined town (and the happiness above).
  - The Civil Service: +1 food and +1 production on great-person works (and the two lines above).
  - Guildhalls: wonders 10% faster; +2 culture for each wonder.
  - Horology: the science every 10 turns.
  - The Silk Road: +3 gold on foreign routes (and the luxury loan above).
  - Geomancy: the extra +1 production and +1 faith on a mine with a resource.
  - The Golden Roads: +1 gold for each luxury at a route's ends.
  - Machinery: the cheaper road step.
  - Castellany: +10 strength when defending against ranged units.
  - Steel: +1 movement for melee units.
- **Kept:** Irrigation (farms beside fresh water +1 food), Currency (plantations +1 gold), The Saddle (pastures +1 production), Geomancy (mines +1 production), Code of Laws (+3 authority), State Workforce (workers +1 charge), The Golden Roads (+1 trade route), Daughter Cities (a founded town starts with a Town Charter), Iron Working (warriors become swordsmen when the seat gains iron).
- **Moved:** Movable Type's +10% science and production leaves the technology and goes onto the Printing House, for the town that holds it.
- **New:** a second "workers gain +1 charge" in Age 2. The user: *"let's add an additional 'workers gain +1 charge' somewhere in age 2"*. Reading: it goes on Bronze Panoply, which unlocks the Smithy and has no passive bonus today.
- **Kept bonuses are printed as the technology's headline**, in the place an unlock is printed.
- **Readings taken without a ruling (the user may change them):**
  - Divine Right keeps its one bonus (a captured town costs 1 less authority) for now. The technology unlocks nothing else, so it needs a new unlock or leaves the tree, and the user has not said which.
  - The Quiet Hours belief is not touched here. The belief pass is a separate proposal.
  - The Civil Service keeps one bonus for now: great-person works gain +1 food and +1 production. The user cut its authority and its happiness line by name. Its only unlock, the Examination Hall, was retired earlier, so with all three bonuses cut the technology gives nothing, and the tree's rule that every technology gives something fails. Like Divine Right, it needs a new unlock or leaves the tree, and the user has not said which. The line "The Civil Service: +1 food and +1 production on great-person works" in the Cut list above waits for that ruling.
- **Open:** early game pacing (section 4 of the page). The user has ideas of their own and has made no determination.

**(hhhhhhh) Simpler Orders and twelve reworked governments: RULED 2026-11-10; batches DS1 to DS9 and G1 in flight.**
The user: *"the cards require too much reading at the moment, and some of the tier 0 cards feel a bit too fancy for me currently."* After the review page, 24 comments and the governments table: *"Please ensure that an opus agent is runnign to implement work that's been finalized (the deck simplification and governments rework)"*.
- **The spec of record** is `docs/plans/deck-simplification-2026-11-10.md`: the rules of the pass, the four keywords (Commission, Charter, Scaler, Boon), the governments table, and one table per deck of every cut, move, reword, simplify, change and new row.
- **Readings taken without a ruling (the user may change them):**
  - the Chiefdom's three chairs become Wildcard chairs. RULED 2026-11-11: the user saw that this went against the 2026-10-16 ruling (one Military, one Economic, one Wildcard) and kept the three Wildcard chairs (*"ok, this is fine"*);
  - the War Chief's kill reward is a flat 10 science and 10 culture;
  - The Curia keeps its name;
  - "change to +5" on The General Staff is +5 production, with the +2 renown kept;
  - a charter technology costs the ordinary price.
- **Not in this item:** the Doctrines do not change. The belief pass is a separate proposal (https://claude.ai/artifact/E57VMp4NWRhJrEYDi9C57V) and is not ruled.

**(ggggggg) Fewer trade route rules: RULED 2026-11-10. Batch TR1 is built (commit 7541245f); batch TR2 is queued.**
The user: *"We need to drastically cut down on our rules for trade routes. Each market/lighthouse should only give 1 trade route. The caravanserai can give 3 trade route capacity."* Then, on the open points: *"lighthouse gains 1 trade route, none from the harbor. other four buildings give 1 and remove the growth by citizens in all buildings entirely. let's remove the 20 turn term; routes can only be cancelled after they've completed one trip to the destination city. the pay formula is intended to increase throughout the game, it's good for now. sea premium is good, because the sea player has worse tiles from being next to coast. Let's have the hire price start lower (75 gold) but increase the more active trade routes you have (15 gold per)."*
- **Built, batch TR1:**
  - A Market gives 1 trade route, a Lighthouse gives 1 and the Caravanserai gives 3.
  - The Harbour gives none. The Colossus, the Tambo, the Longjiang Dockyard and the Funduq give 1 each.
  - No building's route capacity grows with its town. The field `routeSlotsPerPopulation` is gone.
- **Ruled, batch TR2:**
  - **A route has no term.** It runs until its owner cancels it, or until something else ends it as today (a war between the two ends, a plunder, a lost town). `rules.trade.routeTurns` goes, and so do renewal, auto-resend and every prompt or bot rule that exists only because a route lapses.
  - **A route may be cancelled only after its caravan has reached the destination town once.** Before that, the cancel is refused with a plain sentence.
  - **The hire price is 75 gold, plus 15 gold for each trade route the seat has running.** These are two knobs in `rules.trade`. The price no longer follows the Trader row's production cost or the age. A card that changes the hire price (The Turnpike Trusts) applies after.
- **Stays as it is (the user's words above):** the pay formula, and the sea premium of 50%.
- **Not ruled, so not changed:** the host's gold line on a foreign route, and road maintenance on roads a seat's traders laid.
- **Readings taken without a ruling, for batch TR2 (the user may change them):**
  - A cancelled route leaves its cart standing idle, as a lapsed route did, and a Send still uses an idle cart before it hires a new one.
  - An idle cart does not count as a running route for the price.
  - The Sea Ban and The Inward Roads let a route that is already abroad run on when they are adopted. With no term this would last for ever, so adopting either one now ends the seat's routes abroad at once and leaves the carts idle.
- **Known after TR1:** the slow test `aiBot.slow.test.ts` ("opens both banks rather than hoarding them") fails for one seat, which now holds more gold than the test allows. The two bot digests moved, as expected. Both wait for TR2, which changes what a bot spends on routes.

**(fffffff) Each deck is a way to play, not a yield: RULED 2026-10-20; every deck BUILT on `decks` by 2026-10-26, on `main` since 2026-11-01.**
The user, after reading the six builds passes: *"each deck feels a bit one note, and needs diverse bonuses that aren't so squarely on theme with their central purpose/yield."*
- **The rulings** are in `docs/decks/deck-design.md`, "Direction, 2026-10-20":
  - the user's picture of each deck, verbatim;
  - a few themes per deck, with varied bonuses inside each theme;
  - the table of what each deck is paid for, when it is strongest and what it gives up;
  - wonders leave Expansionist, and Magisterial owns the government system;
  - Scientific also plays around empire buildings, split with Expansionist;
  - Expansionist does not necessarily draft slower;
  - victory conditions wait until the decks are fun to play;
  - the Scientific sketch, and the user's call to be bold and use the mechanics the game has.
- **What it changes:** the builds passes of 2026-10-17 for Commerce, Devotion, Scientific and Magisterial (`docs/plans/*-builds.md`) are redone with this direction before any of their cards are built, Scientific first. The card-design skill now designs a deck from a few themes with four roles, in place of one loop per build.
- **Open:** that file's "Open questions", item 3.
- **The Scientific pass** (`docs/plans/scientific-themes.md`, its sections 10 and 11): the user's rulings of 2026-10-20 are Tier 0 away from Civic, town size may stay, all 68 cards stay for the user to cut, and yes to features A and B. Then, on the pass's other questions 1, 2 and 5 to 9 (the themes and engine as written, fifteen charters that each open a technology, the fifth-age rows, the four rule-breakers, leaving civic life, the Schoolmen's Charter shared with Devotion, and the 21 cuts with the ten old live rows retired): *"yup, yes to all."*
- **The charter UX prototype** (2026-10-21, the user's comments on it): the charter shelf shows drafted charter technologies only, and appears only after the first charter is drafted; military charters no longer open units early, but give a better version of a unit (+7 strength, or a special ability) at the same production cost. Verbatim in `docs/plans/scientific-themes.md` section 12. Still open there: whether a charter technology counts toward an empire's age.
- **The better versions** (2026-10-21): a small strength bonus (+1 at Tier 0, +2 at Tier II) plus an interesting ability for every version, and the ability stays with the unit's line when it upgrades. Verbatim in section 13 of the pass.
- **The review page comments** (2026-10-21, 18 rows), then *"let's implement."* Cut: the Hermetic and Experimenters' charters, The Palace Archive, The Fellowships. Three charters open a new building in place of early access (the Glassmakers', Librarians' and Printers'). The Assay is shared with Expansionist and The Companions with Dominion. New text for The Royal Estates, The Great Designs, The Edge of the Sword, The Companions and The Strategikon. Verbatim, with the readings to confirm and the three proposed buildings, in section 14 of the pass.
- **The build plan's questions** (2026-10-21): a charter technology does not count toward an empire's age; new figures for the Specularium and the Mouseion; The Soldier-Scholars' +5 in attack and defence; type the cards early; type the shared cards too; the placeholder placement and the readings stand. Verbatim in section 15 of the pass. The build is under way (`docs/plans/scientific-build-triage.md`).
- **The Dominion pass** (`docs/plans/dominion-themes.md`, 2026-10-21): the user commented on 11 rows, then *"lets begin working on it."* Seven commissions now leave an institution, two Tier 0 commissions swap goals, and The Bards' Praise, The Gathering Host and The Soldier-Farmers change. Verbatim, with readings to confirm, in section 11 of that pass.
- **The Dominion build plan** (`docs/plans/dominion-themes-triage.md`, D9 to D16): the user took every recommendation (*"recommendations seem fine"*): build the three drafts in D14, The Limitanei with ships counting, a read-only list of institutions under the council, The Res Gestae at +4% up to +28%, Rally to the Standard for military units only, and the readings as written. D9 is under way in the worktree `~/code/webciv-dom`.
- **The Expansionist pass** (`docs/plans/expansionist-themes.md`, 2026-10-21): the user commented on 10 rows, then *"fold those into the expansionist doc, queue up the changes."* Three more cuts (The Beating of the Bounds, The Garden Frontier, The Builders' Levy), and new text for Plenty, The Burning Season, The Land Hunger, The Mountain Schools, The Mother City, The Measure of the Land and Veteran Colonies. Verbatim, with readings, in section 11 of that pass. Its two questions answered: *"let's cut common domain. cut one of veteran colonies and home for harvest."* The Common Domain is cut; Home for the Harvest is cut and Veteran Colonies stays (the orchestrator's choice: it is built and covers any military unit).
- **The Commerce pass's answers** (2026-10-23, section 13 of `docs/plans/commerce-themes.md`): yes to sections 10 and 12, except that Safe Conduct is cut, The Commenda counts a lent luxury as half a copy, and Commerce's commissions are a mix of institutions and one-time rewards. Five review-page comments: Market Day pays the capital +1 gold per citizen, The Emporia pays on improved luxury hexes, The Agora becomes +3 gold in each city with a Granary, Private Patronage pays +40% gold, and Bought Swords is removed. Next: the Commerce triage.
- **The Commerce build plan** (`docs/plans/commerce-themes-triage.md`, T1 to T9): the user took every recommendation (*"approved, lets begin implementation. for 1-7, go with the recommendations."*): two institutions (The Great Fair, Corner the Market), The Grain Banks, The Standing Army shared with Commerce, The Art Dealers built now, The Casa da Índia on flat yields only, The Commenda's half copy, and readings 1 to 42.
- **The Expansionist Doctrines** (2026-10-23, the user's 22 comments on the review page, folded into `docs/plans/expansionist-builds.md` and the sheet): 8 cut, 14 revised (most lose their drawback), 24 remain. Eight readings and two questions (The Builder Kings and the wonder split; The Cathedral Lodges' wonder clause) are at the end of that section.
- **The Expansionist build plan's answers** (2026-10-23): keep both of Veteran Colonies' loops, and teach the bots to levy in a bot-track batch. The readings are approved, except reading 25: every unit that retires gives a citizen, a unit raised for free included (*"the player shouldn't have to keep track of which ones were free"*).
- **The review comments on built cards** (2026-10-23 and 2026-10-25, batch R1, `docs/plans/review-revisions-2026-10-25.md`): Dominion's The King's Levy (gains a melee unit when drafted; Tier I), The Standing Army (Tier I), The Drill Grounds (every 3 turns) and The Campaign Annals (+3 science a rank); The Cattle Raid, The Defiant Kingdom and Copying the Enemy retired; Scientific's The Almanac (a cost bug, then +2 production) and The Secret Arts (counts charter technologies); The Art Dealers (+3 gold for each seated card); Devotion's The Fast (science and culture) and The Rites Commonwealth (no drawback).
- **The Devotion and Magisterial passes' answers** (2026-10-25, section 12 of each themes doc): *"please fold those in and begin implementing devotion and magisterial"*. The build takes every recommendation of section 10 and section 11 as a reading. Magisterial: The Prytaneion pays for each seated card, The Markstones and Gifts at Court are cut, and a Tier 0 commission to complete a wonder is added. Built by `docs/plans/devotion-themes-triage.md` (DV1 to DV9) and `docs/plans/magisterial-themes-triage.md` (MG1 to MG17). Their Doctrines are proposed in `docs/plans/devotion-doctrines.md` and `docs/plans/magisterial-doctrines.md`.
- **The Scientific Doctrines** (2026-10-23, three comments, `docs/plans/scientific-doctrines.md`): The Pythagorean Brotherhood's surcharge is 10%, The Workshops of Syracuse gives +5 strength, and The Peripatetic School is rewritten (Academies +2 science and +2 production; +30% renown from science buildings and wonders).
- **Where it stands (2026-10-28):**
  - Every card of the six decks is built on `decks` (commit `48381b6a`, schema 199). Each deck has a build plan with "Built" notes: `docs/plans/scientific-build-triage.md`, `dominion-themes-triage.md`, `expansionist-themes-triage.md`, `commerce-themes-triage.md`, `devotion-themes-triage.md` and `magisterial-themes-triage.md`. The six sheets in `docs/decks/` are the specs of record.
  - The game deals 615 Orders: 533 in the six decks, 69 shared by two decks and 13 that belong to no deck. Dominion's 15 Doctrines are live. The Doctrines of the other five decks are proposed in `docs/plans/<deck>-doctrines.md` (Expansionist's in its sheet, `docs/decks/expansionist.md`) and are not built.
  - The tidy batches Z1 and Z2 and the bots' runway rule followed (`docs/plans/tidy-2026-10-26.md`). The push gate passed on `48381b6a`: the type check, the build and `npm run test:all` (470 files, 10,262 tests).
  - The play server runs this build on `deck-themes`, pushed to GitHub on 2026-10-28.
- **Where it stands (2026-11-01):**
  - After the build, the user's review comments became batches Z3, R2a to R2d, BR1 and R3 (`docs/plans/tidy-2026-10-26.md`, `devotion-review-2026-10-28.md`, `barbarians-2026-10-28.md`, `scientific-review-2026-10-28.md`). Schema 205. The game deals 617 Orders.
  - The push gate first failed: the bots ran out of stack on turn 118 of the six-seat standard game, pricing a held Commission: The Golden Bull. Commit `fb7c6234` fixes it and re-records the two six-seat digests. The push gate then passed: the type check, the build and `npm run test:all` (474 files, 10,346 tests).
  - The user said yes to the deploy: `main` and `deck-themes` are both at this build, and the play server runs it.
  - **Next:** the user's playtest.
- **The Doctrine review (2026-11-05):** the user read every Doctrine on the review page, left 41 comments and said to implement. `docs/plans/doctrine-review-2026-11-05.md` is the spec, with the user's three answers on The Arthashastra, Human Sacrifice and The Turnpike Trusts. After it, 98 Doctrines stand: Dominion's 13 are live, and the other five decks' 85 get built by `docs/plans/doctrines-build-triage.md`.
  - **The build is done on `decks` (2026-11-06, schema 226).** All 98 Doctrines are dealt, and each sheet row has a live data row. `docs/plans/doctrines-build-triage.md` holds the batches DT1 to DT20, the readings check and the follow-ups. Nothing since `2a73a7e5` is pushed. The push gate and the re-recorded `aiDigest` digests come before any push.
  - **Next:** the user's playtest decides what changes. The user keeps playtest notes on the review page, where every Order has a row. Deck size (Dominion 129 cards, Expansionist 113, against a target of 45 to 55) waits for the playtest.

**(ddddddd) Draft pacing after the rung fix: Tier IV BUILT 2026-10-17 (schema 150); choices 1 and 2 still open.**
The rung fix (item (ccccccc), built 2026-10-17, schema 149, now in the log)
opens the Order tiers at 4, 10, 18 and 29 drafts. Measured in bot games, Tier
II now comes about three turns after research age 3, against 44 turns before.
The measurements and options are in `docs/plans/draft-pacing-2026-10-17.md`.
Three choices remain:
1. **Halve the drafts between tiers on top of the fix?** Recommended: no. The
   research age now decides when Tiers II and III open, so halving would move
   them by a turn or two at most.
2. **A gentler draft cost curve?** Recommended: keep today's. A curve of
   `n^1.8` gives about 40% more cards by turn 200, and the user finds the cards
   strong already.
3. **Tier IV:** it needs 29 drafts, and only 9 of 30 bot seats got there in 200
   turns. To bring it close to research age 4, lower its rung and move the
   tier-29 governments with it, for example to 22 drafts. Or keep it late.
   **RULED:** *"lets move tier IV to tier 26. please make this change so i can
   playtest"*. Tier IV's rung is 26 drafts, and the tier-29 governments (The
   Estates, The Sultanate, The Curia) and their Doctrine offers move to 26 with
   it. Choices 1 and 2 are not changed for this playtest. **Built** 2026-10-17
   (schema 150, commit `11911985`).

**(bbbbbbb) The hex take's readings: awaiting your confirmation.**
The take (item (aaaaaaa)) landed on 2026-10-17 (schema 148), built with these
readings. Each one stands until the user changes it:
1. A town may not take a hex with an "at most one per city" work, such as a
   Keep, if it already owns one. Two takes in one pin list cannot bring a town
   two either.
2. The town that loses the hex drops its pin there, and places its citizens
   again at once.
3. Only the player's pin moves a hex between towns. The automatic assignment,
   and so the bots, never take one.
4. **Puppet towns,** which the ruling did not mention: today the game lets the
   player pin a puppet's citizens. So a town may take a hex from its empire's
   puppet, and a puppet may take one.

**(zzzzzz) Two movement questions from the fix for item (xxxxxx): awaiting your ruling.**
The fix landed on 2026-10-17 (schema 147); item (xxxxxx) is now in the log.
1. **Detours stay on land.** The build added a rule: a march over dry land
   goes round a blocker over dry land too. Without it, units went round one
   hex by sea, and the two landings cost two whole turns. Recommended: keep it.
2. **Settlers at sea, an older bot problem.** A settler at sea turns back when
   a land raider comes near, and sets out again when the raider leaves. One
   settler went back and forth for 79 turns in a test game. A land raider
   cannot strike a unit on water, so turning back gains nothing. Recommended:
   a civilian on water ignores land raiders, and flees only from a threat that
   can reach it. This changes the bot's settler policy (`civilianFlight`),
   not a game rule.

**(yyyyyy) The Floating Gardens' future: awaiting your ruling.**
The user, 2026-10-16: *"Floating gardens are a unique building for the aztec
civ, right? We had an earlier iteration of floating garden that has since been
deprecated."*
- **Today** it is an improvement that any civ may build after Irrigation. Since
  the lake fix (item (wwwwww), built 2026-10-17, now in the log) it may also
  stand on a lake, for a seat with Sailing.
- **Where it came from:** the old Raised Fields split on 2026-09-03 (Entry
  LXIII) into the mountain-side Terraces and the Floating Gardens. The Texcoco
  leader's unique building is The Tetzcotzinco.
- **The options:** keep it for every civ (recommended), make it the Texcoco
  leader's own improvement, or retire it.

**(vvvvvv) Doctrines, governments and typed chairs — RULED, 2026-10-15 and 2026-10-16.**
The proposal is `docs/plans/doctrines-governments-chairs.md`, which records
the rulings in full. In short:
- **Typed chairs are option B** (*"I think B makes sense."*): every card is
  Military, Economic or Civic, and governments mix the three with Wildcard
  chairs (the name the card faces use for the old Open chairs).
- **Doctrines come with the government** (*"doctrines offered with the
  government, as before. Show a combination of the two deck's doctrines."*):
  adopting a government offers Doctrines of that government's tier, drawn
  from both of the seat's decks.
- **The Dominion Doctrines are the ones on the sheet** (*"#2 answered with the
  doc."*): `docs/decks/dominion.md` lists thirteen, four at Tier I and three at
  each of Tiers II to IV, and none at Tier 0.
- **Governments are as before** (*"governments are like they were before, just
  with an extra civics category"*): their chair mixes come back with Civic as a
  third type, and their signature abilities stay. The three tier-18
  abilities that count Orders by chair type work again once chairs are typed.
- **2026-10-16, the user's second pass** (quoted in full in the plan doc):
  - a new government brings only its Doctrine offer, and the rare reward
    hands are removed (*"new governments should stop giving rare reward
    hands, just the doctrine selection"*);
  - Doctrine pairs that cancel each other's drawbacks are intended (*"#3 is
    intentional"*);
  - The Marian Reforms: towns build military units at half speed;
  - Double Time is rare and dealt in Tiers II and III (one optional field on
    the row); The Serried Ranks is rare; Combined Arms gets a new second
    clause (proposed on the sheet);
  - three endless host Doctrines are proposed, every government has a
    four-type chair mix, and every Dominion card has a type (all in the plan
    doc, section 4, and on the sheet);
  - the user's answers on the sheet: The Call to the Spear and The Muster of
    the Fields become one card shared with Expansionist; a unit that starts as
    a Veteran counts as earning a rank; The Steppe Confederacy lifts the border
    freeze; The Strategoi doubles only the generals' strength aura.
- **2026-10-16, the user's third pass** (quoted in full in the plan doc):
  - the Chiefdom keeps its old mix of one Military, one Economic and one
    Wildcard chair (*"lets revert chiefdom yeah"*);
  - Double Time doubles only what Orders do at the end of a turn or every few
    turns (*"the smaller reading, it should only affect orders"*);
  - a Wildcard card fits only a Wildcard chair (*"#2 yes"*);
  - the fifth government tier was meant for a fifth age and is left
    unimplemented (*"tier 5 was meant for an age 5 that hasn't been
    implemented, just leave the last tier as unimplemented"*): the tier-38
    governments get no chair mix, and the build retires them. Card Tier IV
    still opens at draft 38. Read from the same answer and confirmed: Doctrine
    tiers I to IV come with the governments of tiers 4, 10, 18 and 29, one
    each, as Doctrine pools did before the decks rework;
  - Divine Mandate counts Civic Orders (*"lets have it count civic orders"*);
  - Interior Lines' roads take Machinery's rule at Machinery's size (40%), and
    the merged levy keeps the five-citizen floor.
- Still open: the new Combined Arms clause and
  endless host Doctrines; how the Doctrine offer mixes the two decks; and the
  other five decks' Doctrines and types. Card faces: the user chose A2 and
  asked for changes, now on the canvas as A3
  (https://claude.ai/artifact/B6Nyi6ZKCjHtXcSZTNrDoB; source in
  `docs/plans/mockups/card-faces/`).

**(uuuuuu) Dominion's four builds, and Tier IV at draft 38 — RULED, 2026-10-15.**
The user answered the questions in `docs/plans/dominion-builds.md`, where the
rulings are written out with their words. In short:
- **Tier IV opens at draft 38**, not 45 (*"lets have drafts feel more
  impactful. Let's move it down to 38 drafts. we can tune culture costs
  later."*). The governments and doctrines offered at that rung, and the
  reward hand it banks, move with it. This applies to every deck.
- Drilling may reach Elite: *"access to elite units should be a perk of
  choosing dominion."*
- The three shape families (ranks and experience, pacification, "this game"
  counts) are to be built; the rule-breaking capstones stay, and the deck wants
  more of them; The Legions' Labour is un-deferred and levied units count
  toward it; the cards no build uses are reworked, not cut.
- Next: every card goes onto `docs/decks/dominion.md` as a compact list by
  tier, the user revises it, and the cards are built after that pass. The two
  duplicates (ruling 7 there) wait for that pass.
- The "this game" counts need new counters on the player, which is a save
  format change. It can land together with (tttttt).

**(ssssss) The interface rework's open rulings — RULED, 2026-10-15** (the user:
*"Could we begin the UX overhaul that we started planning? That should go on in
parallel while i'm a blocker on deck changes"*). The batches are in
`docs/plans/hud-ux-decisions.md`, "Build plan". UX1, UX2, UX4, UX5 and UX8a
need none of the rulings below and go first. Each line carries the
orchestrator's proposal.

**The user's answers, 2026-10-15:** points 1, 2 and 3 as proposed (Supply moves
off the board; Q, L, comma and period are bound; town stepping includes
puppets). Point 4 as proposed except 4.3, verbatim: *"accept all, except only
show religious beliefs in the bonus screen; orders should appear on the
statecraft screen, showing them in both places could be confusing."* So the
Bonuses tab shows the religion's own sources (gods, follower and enhancer
beliefs, the holy city's founder share, rites running) and no Order cards.
*Default inside that ruling:* the tab's headline faith figure still sums to the
top bar's, with everything the cards pay as one slice that names Statecraft as
the place to see them, so the figure never disagrees with the bar.

1. **Supply off the board (UX3).** The always-visible resources card goes. Its
   counts move to the drawer's Supply section and to the head of every town's
   build list, and the banner's red dot lights while a resource has no spare
   copy. This reverses the rule in `src/ui/holdingsRail.ts` that the counts be
   readable without a click. *Proposed: yes, as the E2 spec draws it.*
2. **Keys (UX3, UX6).** Q opens the empire drawer and pins it; L opens the
   Leader sheet; `,` and `.` step to the previous and next town on the city
   screen. None of the four is bound today. *Proposed: yes.*
3. **Town stepping and puppets (UX6).** *Proposed: step through every town you
   hold, in founding order, puppets included, because a puppet's screen is
   where it is annexed or razed.*
4. **The faith screen (UX8b to UX11),** from `docs/plans/faith-screen-f1.md`,
   "Rulings still open":
   1. The Bonuses tab deals its cards every time it opens; a figure counts up
      only if it changed since you last looked. *Proposed.*
   2. God and belief cards show the Ledger's figure, which sums to the Ledger,
      not today's stamp (what removing the card would cost). *Proposed: the
      Ledger's.*
   3. The Bonuses tab shows every seated card that pays faith, not only
      Devotion's. *Proposed.* **Overruled: no Order cards on the Bonuses tab;
      Orders are shown on the Statecraft screen.**
   4. The prophet's rite appears on the Rites tab. *Proposed.*
   5. Rows for rival faiths pressing your towns follow the faith lens's fog
      rule: towns you remember count, not only towns in sight. *Proposed.*
   6. Towns keeping a rite are listed soonest free first. *Proposed.*
   7. The drawer's Religion dot lights only when a decision is owed (a belief
      to choose), not whenever a rite is affordable, which would be true on most
      turns. The sheet is called **Faith**, since it holds rites, bonuses and the
      religion. *Proposed.*

**(tttttt) A purchase can strand set-aside hammers — fix held for the next
save-format change, 2026-10-15.** Found by the UX5 agent and confirmed in code.
When a town moves a building off the front of its queue, the hammers it had
banked are set aside under that building's name (`city.itemProgress`,
`parkHammers` in `src/sim/state.ts`). If the player then buys that building
outright while it is not at the front, `purchaseItemAt` removes the queue row
but leaves those hammers set aside, and since the building now stands, nothing
can ever spend them. The stated rule is that buying never spends banked hammers
and nothing is lost. *Proposed fix:* a bought item's set-aside hammers join the
basket and go to whatever the town builds next; check the other ways a queued
building can come to stand (a card or wonder granting it, capture) for the same
leak. Fixing it changes outcomes, so it needs a new save format, which would
stop the current playtest save from loading. *Default:* it lands with the next
deck batch that changes the save format anyway. Say if you want it sooner.

**(rrrrrr) Three costs of war: unrest, war weariness, ranks — RULED, 2026-10-14**
(the user, after the warmonger research in `docs/plans/warmonger-research.md`:
*"we're missing certain mechanics for war that make the warmonger playstyle feel
more strategic, namely war weariness, unit promotions, unrest"*). The design was
proposed in chat and the user ruled on its four open questions: *"puppets should
not skip unrest, weariness comes from losses only (the difference between your
losses and their losses), lets have ranks just give more combat strength for
now, order sounds good"*. Lines marked *default* are the orchestrator's choices
inside that design: the user may overrule any of them. Every number lives in
`data/rules.json`.

Why these three: each prices a different part of a war. Weariness prices losses,
unrest prices taking towns, ranks price losing units. Today a war costs nothing
to declare, nothing to keep fighting, and a captured town works for its captor
the turn it falls; the user's playtest found authority stops binding by turn 50.

Built in this order, each as its own batch, gated and deployed for playtesting
before the next starts.

1. **Unrest (batch WC1) — BUILT 2026-10-14, schema 125.** As built:
   `docs/war-diplomacy.md` §5c and `src/sim/unrest.ts`.
   - **Choices made in the build, for the user to check in play:**
     - The gate is step 13 of `docs/yields.md`, after both stages, so nothing
       can bring a stopped voice back.
     - One-time grants still land in a town in unrest: chopped hammers, card
       windfalls, purchases, and a card that turns production into gold.
     - A town ceded at a treaty table keeps its unrest record as it stands.
     - A town in unrest raises no empty-queue blocker.
     - Bots keep a soldier in a town in unrest and do not attack out of it with
       that soldier. They raze their own town in unrest when no soldier is
       within four hexes and six or more turns of unrest remain.
   - **Bot games:** no town changed hands by turn 120 in the duel digest game
     (checked), and the standard game's print kept its length, so the bots' own
     play is unchanged in both. Unrest shows up in the user's conquests and in
     longer bot wars.
   - A town taken by force enters unrest, **whether it is kept as a puppet or
     annexed** (the user). Annexing a puppet neither restarts nor ends its
     unrest. Razing leaves nothing to pacify.
   - *Default:* a town retaken by the empire that founded it enters unrest too,
     for `City.captured`'s reason: a war of reconquest is still a war.
   - *Default:* a town taken again while still in unrest starts a fresh unrest
     for its new owner.
   - **While in unrest** the town makes no production, science or culture, and
     its borders do not grow. Food, gold and faith are unaffected.
   - **Pacification fills each turn,** the way production fills toward a
     building. When it reaches the target, unrest ends. *Defaults:* the target
     is 2 × the town's population on the turn it was taken. The rate per turn is
     1, plus 1 while one of its owner's military units stands in the town, plus
     1 while one of its owner's great generals stands in or beside it, plus 1
     once it has a Courthouse. The rate is a labelled list (rule 5), and the town
     panel shows the bar, the reasons and the turns left.
   - **Rebels.** A town in unrest with no military unit of its owner in it
     raises a rebel. *Default:* one every 3 such turns: a barbarian unit of the
     kind a camp would raise that turn, placed on a free hex beside the town. A
     rebel is an ordinary barbarian from then on.
   - **Bots** keep a garrison in a captured town until it is pacified, and count
     unrest when deciding whether to take or raze a town.
   - **Interface:** the town panel's unrest section and an unrest mark on the
     town's banner (a new `CityLook` field).
   - Not in this batch: cards that read unrest.
2. **War weariness (batch WC2) — BUILT 2026-10-14, schema 126.** As built:
   `docs/war-diplomacy.md` §6a and `src/sim/weariness.ts`.
   - **Choices made in the build, for the user to check in play:**
     - Each enemy you are weary of is its own cost line in the happiness list,
       labelled with that people's name.
     - The foreign courts table shows the weariness against each empire, even
       at peace, because peace does not erase losses.
     - The Compendium has a "War weariness" entry.
     - Bots read weariness only when deciding on peace: a weary bot sues
       sooner, signs worse terms and pays more. The enemy's weariness never
       counts, and the reading that decides whether a bot keeps campaigning
       ignores weariness.
   - **A regression found and fixed in the build:** the first version put
     weariness into that campaigning reading too. A losing bot then stopped
     marching one turn early, and the war in the slow-tier war loop never
     reached a peace.
   - **Bot games:** on the standard digest board, weariness cost the warmonger
     its happiness bonus for a turn, and halved one rival's growth for two
     turns. That was the only change.
   - **Not built:** weariness in the decision to declare war, a turn message,
     and a mark on the empire roster.
   - **From losses only** (the user). Weariness against one enemy is **your
     losses to it minus its losses to you**, never below zero, so a war you are
     winning costs nothing.
   - **A town counts as 8 units** (the user, 2026-10-14: *"losing a town counts
     as losing 8 units, losing a single unit shouldn't be very punishing"*).
   - *Defaults:*
     - A loss is a unit of yours that empire destroys or captures, military or
       civilian, or a town of yours it takes by force.
     - Losses count over the last 20 turns. Peace does not erase them; they age
       out.
     - Barbarians never count, on either side.
     - A town handed over in a peace deal is not a loss.
   - Total weariness is the sum over enemies, and it is a line in the happiness
     list, one line per enemy. *Default:* 1 happiness per point. An unhappy
     empire stops growing and is not otherwise weakened, so weariness never
     touches combat.
   - Stored as losses stamped with their turn and read through the window:
     compared, never counted down, the way Triumphs are recorded.
   - **Bots** weigh weariness when offering and answering peace.
3. **Ranks (batch WC3) — BUILT 2026-10-14, schema 127.** As built:
   `docs/war-diplomacy.md` §6b and `src/sim/ranks.ts`.
   - **Choices made in the build, for the user to check in play:**
     - **Kills:** a kill earns 2 experience in all, not 1 for surviving plus
       2. Veteran takes two kills and Elite five.
     - **What counts as a fight:** a blow at a soldier, or at a town whose walls
       still stand. Taking a civilian, plundering a caravan or walking into an
       empty town earns nothing, and towns never earn.
     - **Barbarians** take a unit to Veteran and no further. Barbarian units
       earn no experience themselves.
     - **The forecast's old card line is renamed.** The strength stamp from
       cards (Professional Soldiers, the Terracotta Army) used to print
       "Veteran"; it now prints "Training", so "Veteran" means only the rank.
       The Terracotta Army's note is reworded to match.
     - **Where the rank shows:** one chevron (Veteran) or two (Elite) on the
       unit's badge, the same chip on a town banner's garrison row, and the
       rank and experience in the unit panel.
     - **Bots** keep a ranked unit below three quarters health out of a blow
       it could die to, or one that deals no more than it takes.
   - **Bot games:** both digest games changed, because units now earn ranks
     in them.
   - **Not built:** a message when a unit ranks up, cards that read ranks, and
     ranks in the bots' strength estimate when deciding on war.
   - **Ranks give more combat strength and nothing else for now** (the user):
     no choices, no extra health, no movement.
   - *Defaults:*
     - Experience from combat: +1 for each combat a unit survives, +2 for a
       kill, attacking or defending.
     - Veteran at 4 experience, Elite at 10.
     - Veteran +3 strength, Elite +6 in total: the size of a general's aura and
       of full fortification.
   - **Each rank is one flat strength line on the combat ledger** (the user,
     2026-10-14: *"our combat is based on flat bonuses, so the combat from ranks
     should be flat right?"*). The damage curve reads the difference between
     two strengths, so a flat edge is worth the same in every age (`combat.ts`:
     *"it has no scale"*). A share of base strength would grow stronger each
     age.
   - Experience stays with a unit through its automatic upgrades.
   - Fighting barbarians can take a unit to Veteran and no further, so camps
     that respawn cannot be farmed.
   - **Interface:** a rank badge on the piece (it joins `signUnits` and the
     flair gallery), rank and experience in the unit panel, the rank line in the
     combat forecast.
   - **Bots** keep damaged veterans out of fights they are likely to lose.

**(qqqqqq) The deck balance review's rule questions — RULED, 2026-10-12** (the
user, answering `docs/decks/review/summary.md` items 1–15, and in chat). The
reasoning behind each question is in that file and the four lens reports
beside it.

1. **Stacked purchase discounts.** Discount cards stop discounting the price.
   The user: *"modify bonuses to +25% of the yield instead of a discount on
   the total cost."* Read as: each card that took a percentage off a purchase
   price instead raises the yield that pays for purchases by 25% (gold for the
   gold cards, faith for the faith ones), so stacking adds income and can never
   make a purchase free. Confirmed by the user, 2026-10-12. The scope and
   any downside of each card stay as they are.
2. **A discount or bonus names its currency** and applies to that currency
   only.
3. **Faith buys production at 2 faith per hammer** (gold stays at 4). Reroll
   prices in faith are unchanged. The gold price of a reroll keeps the same
   premium over faith's worth: `redraw.goldMultiple` is **3** (the user,
   2026-10-12: *"multiplier to 3 is what i meant"*; one faith is now worth two
   gold, so 3 is 1.5 times break-even, as 6 was before). The reward hand the
   new fifth rung banks at draft 45 stays until after playtesting.
4. **No cap on card bonuses toward the Magnum Opus.** *"This seems like a fun
   way to play the game."*
5. **Adopting a government no longer unseats every card.** A card's progress
   (a commission's count, a counter) stays with the card through unseating
   and adoption; only events while it is seated count.
6. **Commissions are not races.** A commission belongs to the seat that drafted
   it, is visible only to that seat, and asks nothing about other empires
   finishing first.
7. **Only a citizen gained by filling the food basket counts as growth.**
   Levies, migration, retired units, faith and founding add citizens that do
   not.
8. **Every card that enters your collection counts as drafted**, however it
   arrived: it fires its on-draft boon, and a charter grants its technology.
9. **All drafted cards stay in the player's collection**, unseated, and count
   as held. That includes charters and commissions. The interface must show
   that a charter is active while unseated; what that looks like is deferred.
10. **A charter technology costs its column's price × 1.5**, one figure in
    `data/rules.json`.
11. **A charter's benefit is the technology.** Researching it grants what the
    technology unlocks, guaranteed. **No card depends on a charter
    technology:** the "Needs <technology>" gates on the Scientific sheet are
    removed, and those cards are ordinary cards in the pool (the user,
    2026-10-12: *"we should remove the dependencies"*).
12. *Open — the user asked what chairs mean for the draft meter; answered in
    chat 2026-10-12.*
13. **One draft pool per seat.** A hand is drawn from one pool: the common
    cards plus every card of the seat's two decks, including every shared card
    that names either deck (a Commerce and Devotion seat can draw Commerce and
    Magisterial shared cards). This replaces the current one-card-per-deck
    hand with a common or shared third card.
14. **Every pair of decks keeps a shared card at Tier I or earlier.** Garden
    Cities, Illuminated Treatises and Hydraulic Schools stay; the pairs that
    lack one get one.
15. **Counts and maturity show in the interface.** A card that counts
    something shows its count; a tile or building crossing a card's age
    threshold is announced.

Also ruled in chat the same day: **uncapped late-game engines are wanted.**
*"I think the game is more fun with uncapped orders, these are the late game
engines and orders that allow players to 'break the game' which plays into
the power fantasy of the game."* Items 16 and 17 (caps on The Money Lenders
and The Strongroom) are therefore declined.

**(pppppp) Four Commerce cards that lift a rule — RULED, C3, 2026-09-19** (the
user, 2026-09-19, answering four questions). Each of these was cheap to build
and expensive to decide; the decisions are below, with what each rule was
protecting so a later reader knows it was weighed rather than missed.

1. **A Court of Merchants — fall back to the normal draw.** When the merchant
   roster is spent, the offer is drawn the ordinary weighted way. The card is a
   strong nudge, never a lock, so the reason the draw is weighted rather than
   restricted — *a spent roster banks rather than blocks* — survives intact.
2. **The Gilded Scaffold — build it as written.** Gold buys world wonders and
   every city loses 15% production while it is held. This lifts *a wonder is
   never for sale*, which existed so that one-per-world was not decided by who
   was richest the turn it unlocked. The lift has a precedent in the same
   clause: the Valley of Kings already waives it for faith in one town
   (`BuildingDef.faithBuysWonders`). Build the gold lift the same way — an
   action rule read at the one refusal in `purchaseError`, not a second path.
3. **The Brokers' Redraw — gold at a premium.** Gold may pay for a redraw, but
   it costs more than the faith ladder would, so faith stays the efficient
   route and the card is a convenience rather than a replacement. This keeps
   faith worth holding for an empire that keeps no religion, which is what
   faith-only was protecting. The premium is a number for `data/statecraft.json`,
   never a constant in code.
4. **Civic Receipts — pay on the purchase of any building.** The user's words:
   *"rework: pay on purchase of any building."* **Read as: every building
   purchase pays, with no first-time restriction and no ordinary-building
   restriction** — not "the first purchase of any building". The offered option
   was the narrower one and it was declined in favour of a rework, and "on
   purchase of any building" says what it says. This is a real buff: a standing
   10% culture rebate on every building bought, uncapped. It also takes the card
   off the ledger of firsts entirely, which removes the withholding case C1
   shipped deliberately. **If the narrower reading was meant, it is a one-word
   correction and the card should carry `first` again.**

**Venture Routes** is built in the same batch and needed no ruling: a route's
term is `expiresTurn = state.turn + TRADE.routeTurns`, a constant, so a
percentage on it is the shape `settlerCost`, `unitUpkeep` and `roadStepCost`
already are.

**(oooooo) Niter cannot be mined, and one rule is written in three places —
RULED, R6, 2026-09-18** (the user, 2026-09-18: *"ok yeah, put in the niter fix
and the deduplications"*). Two jobs, both cleanup after the five strategic
resource batches; `docs/strategic-resources-proposal.md` §9 is the list.

**The niter fix.** Niter's row is `hills: false` on plains, desert and tundra.
`mine` is the only improvement that lists it and carries `requiresHills: true`,
so a flat niter seam cannot be worked at all — only a city standing on it or a
great person's academy opens it. This was survivable while the gate was a
boolean and is not now that copies are spent.

**The ruling: add `hillsIf: ["ownResource"]` to the mine's row.** The mechanism
already exists and was built for the mirror image of this problem — the farm
carries that waiver because *"wheat on a hill wants a farm and can take nothing
else, so refusing the farm makes it unimprovable"* (the user, 2026-08-27).
Niter on flat ground wants a mine and can take nothing else. Same ruling, other
direction. It is a JSON edit the schema already validates, the waiver is gated
on the resource being revealed so it cannot leak the map through a button, and
**no other mine-opened resource is flat today** — copper, obsidian, iron, gems,
marble, silver, gold and lapis are all `hills: true` — so the blast radius is
niter alone. Rejected: putting `hills: true` on niter, which would move where it
spawns, shrink its footprint and make it compete with iron and copper for hill
tiles, all to avoid a one-word data edit.

**The deduplications.** Three readings restate a rule that lives somewhere else,
each because a batch was fenced out of the module that owns it:
`tileCopies` (private to `cities.ts`) is restated by `tileCopyCount`
(`src/ui/resourceCopies.ts`) and `tileSeamCopies` (`src/ai/value.ts`), and
`openedResource`'s clauses are restated by `improvementOpensSeam` in `src/ai/`.
Export the originals, delete the copies. Also: the HUD register comment in
`index.html` does not list the holdings rail, because that file was outside R4's
fence.

**(nnnnnn) A dealt card's face — RULED, U1, 2026-09-17** (the user, 2026-09-17:
*"could you take a look at the UI for the new cards? Lets have the icons
reflect what kind of card they are, also, i notice the deck type is mentioned
on the card design twice. Please consolidate the design so that the icons are
informative, deck type is on the card just once, add the rarity to the card
somewhere."*). Three faults on one face, all of them D1c's stated leftovers.

1. **The emblem says nothing.** All 399 new rows carry `line: 'none'`, so
   `cardFace` gives every one of them the same neutral lozenge — three cards in
   a hand are three identical plates. The fifteen `CardLine` threads are dead
   for rows written after the rework (`docs/plans/decks-shape-audit.md`'s foot:
   *"`line` is dead for the new rows… the deck is the thread now"*), and the
   emblem should be the **deck's** mark.
2. **The deck is named twice**, in the eyebrow (`orderPayoff` → "Dominion
   order") and again on the chip under the title (`orderBadges`). D1c kept both
   deliberately — the eyebrow is the accessible reading order, the chip is the
   visual badge — but on screen it is the same word twice.
3. **Rarity is nowhere on the card**, though it is the field the draw is
   weighted by and the one thing that tells a player whether a card they passed
   on is likely to come round again.

**The ruling**: the deck is named **once in words** and shown **once as a
mark**. The eyebrow keeps the words (it is the reading order, and it is where a
cross-type names both of its decks); the emblem takes the deck's own drawing
and the deck's own ink; the chip the deck word vacates is spent on **rarity**,
which the card has never carried. A charter keeps its own chip — a charter is a
kind, not a deck, and the fact that it takes no chair is the one thing a player
cannot work out from the clauses. The rarity marks are the doc's own and the
sync test's: ● common · ◆ uncommon · ○ rare
(`docs/orders-and-doctrines.md` §Rarity).

**(rrrrr) The Khopesh upgrades into the Legionary — BUILT** (the user,
2026-09-15: *"khopesh should upgrade into legionary"*). `upgradesTo` on the
row: it went straight to the Longswordsman, skipping the rung every other
sword climbs; the roster doc is re-printed.

**(hhhhhh) A mountain's hitbox swallows its neighbours — BUILT, R5, 2026-09-16** (measured: the centre of every neighbour already picked right; the *faces* did not — a mountain took a tenth of a neighbour's face on average and a third at worst on a generated map, and in the browser three hundred and fifty-eight of seven hundred and eighty-five probe points along a neighbour's face named the mountain. The cause was not only the peak: the range's props — summits, saddles, shoulders and talus — are labelled with the mountain's cell and a shoulder stands most of the way to a hill neighbour's centre, and the tile pick raycast every registered mesh including them. Now the pick refuses every prop flagged pick-only at registration, so it reads the near ground alone; every face is its own at both zooms, zero of seven hundred and eighty-five probes and two hundred and ninety-four real clicks name the wrong hex, a unit behind a peak stays pickable where its body shows, and no pixel changed; pins in `test/render/tilePickGround.test.ts`; the rule in `docs/README.md`) (the
user, 2026-09-16: *"i think the mountains hitbox is too big so clicking
adjacent tiles often incorrectly selects the mountain instead"*). **Measure
first**: in the painted renderer at play zoom and at overview, for a mountain
hex and each of its six neighbours, put the cursor at the neighbour's screen
centre and record which hex the pick returns; do the same for a hill and a
flat hex as controls; print the table. The expected cause: the pick resolves
against the first mesh a ray hits, and a mountain's peak stands tall enough
that a ray aimed at the ground of the hex *behind* it (in screen space, the
far side under the ortho tilt) strikes the peak first. **The rule**: the hex
under the cursor is the hex whose *ground* the cursor points at — the pick
resolves on the ground plane (or the hex grid's own inverse at the tile's
base height), never on dressing geometry; a peak, a tree, a city model or a
unit piece may be what the eye sees, but the ground decides the hex. Units
and cities keep their own pick (a piece is a target) — the fix is to the
*tile* pick only, and a unit standing behind a peak must still be pickable.
Pins: the six-neighbour table returns the neighbour every time at both zooms
(a headless test against the pick function with the fixture board); the
before/after screenshot pair is pixel-identical (no drawing changes).
`docs/painted-renderer.md` or the renderer's reference notes the rule.

**(gggggg) The Compendium names the technology that opens a thing — BUILT, C1, LANDED 2026-09-16** (one opening line on every building, wonder, unit, improvement and rite — a hundred and twenty-one name a technology, seventeen a card, twenty-six a leader, two say "from the start", the Bastion among them with no gate at all, a data oddity to look at; the reverse reading is `gatingTech`, the cost column's own; the mirror against every tech's unlocks is pinned both ways)
(the user, 2026-09-16: *"please revise the compendium to include which
technology unlocks a given building/unit/wonder etc"*). Every Compendium
entry for a thing the tree opens — a building, a wonder, a unit, an
improvement, a great person's work if a tech gates it, a rite or ability if
`techsGrant` names it — carries a line naming its unlocking technology as a
keyword ref (`[[tech:id|Name]]`, so it links), read from the tree's own
`unlocks` (the one reverse reading `cities.ts` already makes for the cost
column — reuse it, never a second table); a thing no tech opens says who
does open it (a card's `unlocksBuilding`, `unlockedByCard`, a leader's
unique row, "available from the start"), and a wonder's world-gate line
(`worldUnlockTech`) stays as it is beside the new one. The tech entry's own
list of what it unlocks is the mirror and already exists — the two must
agree, pinned. Plain words (rule 7), the entry's existing voice.

**(ffffff) A ship is a garrison — RULED, holds by construction; pinned with D1**
(the user, 2026-09-15: *"ships should count as a garrison regardless. Coastal
cities have the benefit of double dipping the garrison bonuses, without any
special modifiers."*). The sim already says so: `'naval'` is its own stacking
category, so a hull and a land piece share a coastal city hex under the
ordinary caps (`unitData.ts`'s category docblock: "on a coastal city hex a
ship garrisons"); `garrisonOf` (`statecraft/evaluator.ts`) takes every
combatant of the owner standing on the hex, and a hull is a combatant because
its row carries a strength; the `garrisoned` predicate is boolean (admits
once), the `garrison` count kind counts pieces — so a soldier and a ship are
**two**. Consequences, not code: (1) **garrison bonuses in the deck rework use
the count basis** (per garrison piece), never the boolean, so a coastal town
pays twice and an inland town once, with no naval clause on any card — the
stacking cap is the only ceiling, and it is two; (2) no card grants "a ship
counts as a garrison" (the orchestrator's Fleet Anchorage is struck from the
worksheet); (3) the city's garrison beat already defends with the best piece
present. D1 carries the pin: a hull alone on a coastal city is a garrison, a
hull and a soldier count two, and an inland town with a soldier counts one.

**(eeeeee) Two military buildings for the middle ages — BUILT, M2, LANDED 2026-09-15** (`warHall` at Bronze Panoply, medium, +2 production, units mustered there +10 max hp; `armoury` at Mathematics — the retired Machinery-era row re-opened under the M2 spec — medium, +4 production, +25% toward ranged and siege; both chain on the Barracks; the Courthouse at Iron Working, its price 520 → 231 hammers; **one seam fixed**: a buildable row's `unitStamp` was declared and never applied, since the stamp reader walked only the empire's one-of-a-kind effects — it now reads the birth town's effects first; no city prop draws per ordinary building, so no pixel changed; the six-seat digest moved because the bots value the richer techs differently, re-cut with the reason) (the user,
2026-09-15: *"Let's have the age 2 building be: +2 production, units trained in
this city gain +10 health. Age 3: +25% production towards ranged and siege, +4
production."*). The ordinary military row today is Barracks and Stable in age
one, walls, then Shipyard in three and Castle in four — nothing for a Dominion
card to condition on before age three but a Barracks or a garrison. **Age
two: the War Hall**, a NEW row (the user, 2026-09-15: *"lets create a
separate building, the smithy already serves as the production building for
age 2"* … *"lets just call it a war hall"* — the Smithy is untouched):
`warHall` at `bronzePanoply` (age 2, the armour technology, beside the smithy
in its unlocks), category `military`, +2 production, a `unitStamp` with
`hp: 10` scoped `hasBuilding: warHall` (the Terracotta Army's shape;
`unitDef(...).maxHp + stamp.hp` is already the reading), renown to the
general as the Barracks pays, size medium per the cost standard, a plain
`note` (soldiers raised here march in bronze).
**Age three: the Armoury**, a new row at `mathematics` (the catapult's and
the composite bowman's tech): `size` medium-or-large per the cost standard
(the agent proposes from `docs/production-costs.md`'s table, never a figure),
+4 production, `productionBonus` +25% toward units whose model class is
ranged or siege (the Barracks' shape with `modelClasses: ['ranged','siege']`
— confirm `siege` is a model class; if siege is a category, the selector
takes both forms), category `military`, renown to the general as the Barracks
does, requires a Barracks if buildings carry prerequisites (else not). **The
Courthouse moves to age three** (the user, 2026-09-15: *"lets move courthouse
to age three"*): out of `theQadisCourt`'s unlocks (age 4) and into
`ironWorking`'s (the legionary's tech) — an unlocks edit, not a lane change;
its column and so its price follow the tech (printed before/after in M2's
report); its effect joins no other building (the user: *"i dont see a need
to add its effect to a different building"*). Pins: a unit produced in a War
Hall town has ten more max hp than
the roster's and keeps it marching; a unit built elsewhere does not; the
Courthouse is buildable in a captured town once Iron Working is held and
refused before; the
Armoury's percent lands only on ranged and siege rows; both rows in the
buildings reference doc with the sync test green; the Compendium prints both
from the rows; a v117 log replays (no schema change — a new row and a new
stamp on an old row are data).

**(mmmmmm) Screens that dispatch around the register — BUILT, M1, 2026-09-17**
(the sweep found **thirteen** sites where the ruling named four — the reroll,
the ruin/village pick, the Order pick and its pass, the charter, the Doctrine,
the belief, the tarot, the Reliquary's call at the ladder, the reward sheet's
whole command class, the religion sheet's faith purchase, the wager stake and
the census dismissal. All thirteen now leave through **one** `send` in
`main.ts`: `dispatch` → `controls.reportCommand` → `reportSharedNews`, and
`controls.repaint()` on acceptance. `reportCommand` rather than `commit`, for
that docblock's own reason — the funnel's list would re-run the sighting poll
and a dozen other readings for one command, and two of the things on it raise a
modal, from inside the callback of a modal already raising the next one.
**`refresh`'s contract is obeyed, not widened**: it still means "the game object
was replaced" and it still seats the client; what moved is the calling. Its
mid-game twin is `GameControls.repaint()` — the lens, the board, the overlays,
one pass over the HUD, and no opinion about the chair — which is the repaint
`sendStatecraft` had always ended on, factored out. The seven diplomacy-rail
verbs were the same abuse one step milder (they reported correctly through
`controls`, but repainted with `refresh(localPlayerId())`, emptying the skip set
and dropping the selection on a press of Declare War); they repaint now.
`main.ts` holds exactly one `dispatch` and two `refresh` calls, both at a game
replacement. The register is `test/ui/dispatchRegister.test.ts`)
(2026-09-17). A handful of surfaces in `src/main.ts` call `dispatch(game, …)`
directly and then `controls.refresh()`, reaching **neither** `commit` nor
`reportCommand`: the religion screen's faith purchase, the offer reroll, the
wager stake, the census dismissal and others. A command issued there produces
no shared news at all — if one of them ever won the game, razed a town or
plundered a cart, the player would be told nothing. They were silent before
V2 as well, so this is a standing hole rather than a regression, but V2's
once-guard now makes such a silence **permanent** rather than deferred to the
next reported command. The fix is to route those sites through
`controls.reportCommand`, a `main.ts` pass. Related and worth doing in the
same breath: those same mid-game `controls.refresh()` calls abuse a contract
that says "call after replacing the game object", and silently reset the seat
to zero — a separate latent bug V2 found and did not touch.

**(llllll) A game can be won and never announced — BUILT, V2, 2026-09-17**
(the check moved into `reportSharedNews`, both bolted-on checks deleted,
`wonBefore` gone from the file; the once-guard is a client fact re-baselined
on `refresh`, so a loaded already-won save announces nothing; the hand-over
still raises the sheet last, behind the turn card, via a third holder beside
Triumphs and beads, and the register and the beat can never both fire.
**Eleven roads into `realiseItem` could finish the Opus and ten were silent** —
a contribution, a purchase, a rite's riders, a chop, a claimed ruin, an
engineer, a trade route, a bead's boon, battle spoils, a ceded town — and the
user's own most likely road, the city panel's Contribute button, is among
them. The Opus is deliberately not marked a wonder, so the "never for sale"
refusal never covered it and a purchase is a real road in.)

**(llllll, original ruling) A game can be won and never announced — RULED, V2** (the user,
2026-09-17, playtesting: *"i didn't get a victory screen after completing the
magnum opus. I had >7 beads, maybe that was the reason"*).

**Not the beads.** Beads gate the *door* — the threshold lives in `buildError`
— and never the close; holding more than the threshold is simply holding more.
`data/buildings.json`'s `theMagnumOpus` carries `endsTheGame: true`, and
`realiseItem` (`src/sim/cities.ts`) calls `closeTheGreatWork` off that marker
"in the one routine that means *the city now has the thing*, so an Opus
hammered out, hurried by contributions or bought outright all close the age by
this line". **The sim is right: `state.winnerId` was almost certainly set.**

**The interface is wrong.** `onVictory` fires from exactly **two** places in
`src/ui/controls.ts`: the **attack** handler (line ~5111) and the **end-turn
press** (~7566 and ~7577). Both guard on `wonBefore === null`, captured before
their own dispatch, so each fires once. Any *other* command that sets
`winnerId` announces nothing — and then the next End Turn sees a game already
won, `wonBefore !== null`, and stays silent **for ever**. The Opus can be
finished by a path that is neither an attack nor an end turn — a rite's hammers
(CLAUDE.md names this seam: "a rite's hammers completing a wonder carry no
toast (known gap)"), a contribution, a purchase — and every one of those wins
the game in silence. A rival winning inside its own command is the same hole
seen from the other side.

**The fix**: the victory check belongs in **one** place that every accepted
command passes, not bolted onto two of them. T2 has just built exactly that
seam — `reportSharedNews`, the register of news that is *about me whoever
caused it*, reached from both `commit` (this seat's orders) and
`reportCommand` (a rival's). A win is the loudest member that register will
ever have. The "fire once" guard moves with it and becomes a fact about the
client, not about a command: **the game was announced, or it was not.** Delete
the two bolted-on checks; do not leave a third.

**Pins**: the Opus finished by production announces once; finished by a rite's
hammers announces once; finished by a contribution or a purchase announces
once; a rival finishing it announces to every seat; last-empire-standing still
announces; the sheet is raised exactly once however many commands follow; a
game already won before the client attached announces nothing new.

**(kkkkkk) A trader is a marker on the ground, not a piece in the way — RULED, T3**
(the user, 2026-09-17: *"there can be as many traders on a single tile as
needed, they don't count towards tile unit limits. If a unit is standing on
top of a trader, hide the trader from view. Units can step on other player's
traders regardless of war status (players at peace can just have overlap).
Think of the trader unit as just a placeholder position for pillaging, but
otherwise does not interact with units."*)

**Half of clause one is already true and that is the useful finding.**
`stacksFreely('trader')` (`src/sim/units.ts`) already answers before the sweep
— "a caravan always fits, anywhere it could stand at all, whoever else is
standing there" — and `hasEscortRoom` skips traders as well. So a player's own
caravans have never blocked each other for stacking. **The jam was somewhere
else**: `canStopOn` (`src/sim/pathfind.ts`) refuses any hex flagged
`PEACEFUL_UNIT`, which is set for *every* foreign piece whose owner you are not
at war with — a rival's caravan included. An international route's goal is the
partner's doorstep, so one peaceful foreign piece parked there is enough to
deny the path, and before this ruling a lapsed route then died of it.

**What changes:**
1. **A trader never blocks anybody.** A foreign trader must not raise
   `PEACEFUL_UNIT` (or must not make `canStopOn` refuse), at war or at peace,
   for a mover of any kind. Traders keep stacking freely; nothing about the
   caps changes, because they were already exempt.
2. **A trader exerts and suffers nothing else**: no zone of control, no escort
   slot, no blocking, no stacking count. It is a marker saying *a route passes
   here and may be pillaged here*, and that is its whole interaction.
3. **A unit standing on a trader hides it** (`src/render3d/`), so a hex shows
   the piece that matters. The trader returns when the hex is its own again.
4. **The war check in `arrival.ts` becomes load-bearing and must be added.**
   Today that file's plunder and capture branches ask only "somebody else's,
   civilian, laden" — the war requirement is held *entirely* by `canStopOn`
   refusing a peaceful hex. Clause 1 removes that guard for traders, so
   **without a war check a peaceful neighbour's scout walking over your caravan
   would plunder it**. The check goes where the taking happens, and its
   docblock says why it may not live in the caller any more.

**Pins**: a soldier may stop on a foreign trader's hex at peace and the
caravan is untouched; the same at war plunders it; six caravans and a soldier
share a hex; a trader may stop on a hex holding foreign pieces; a trader
exerts no zone of control; a rival's caravan never denies a path; the renderer
hides a trader under a piece and shows it again when the piece leaves.

**(jjjjjj) A route that ends by somebody else's hand tells nobody — RULED, T2**
(the user, 2026-09-17, playtesting: *"i'm not getting notifications that my
routes are being pillaged, yet they keep disappearing"*, then: *"i dont know
if i see barbarians where i'm sending my routes though, could you check the
logic for traders when they complete a route? or if there's something else
ending the routes"* — the second question found the bigger half).

**The whole of it: a route ends in the command of whoever ended it, and the
owner only ever hears about their own commands.** `reportRoutes`
(`src/ui/controls.ts`) is seat-filtered and correct, and it has **exactly one
call site** — inside `commit`, which runs for the local player's own orders.
A rival's orders go to `reportCommand` instead, which deliberately does not
run `commit`'s funnel (its docblock: firing a seat's after-effects for a
rival's order "would narrate another empire's turn"). That reasoning holds
for a sighting poll; it does not hold for `routesEnded` and `reportRaids`,
which are **already filtered to the local player's own losses** and speak
only when the local player is the one hurt. So three silences, one cause:

1. **A rival declares war** → `cancelRoutesBetween` (`diplomacy.ts`) kills
   every route between the two empires → `routesEnded` rides the *rival's*
   command → the owner is never told. The war popup itself does fire
   (`warDeclared` is handled in `onCommand`), so the player sees the war and
   not the three routes that died with it. **This is the likely case the user
   is hitting** — they report no barbarians, and bots dogpiling them with war
   is a standing complaint.
2. **A rival razes a city** a route ran to → `cancelRoutesAt` → same silence.
3. **A piece walks onto the caravan** → the arrival plunder, below.

**THE RULE, ruled 2026-09-17 and overriding every mechanism below** (the user,
after eight routes died in one turn: *"trade routes should never die unless
they're pillaged, this is incredibly frustrating"*). **A route ends in exactly
three ways and no others: it is pillaged; war ends it; or an endpoint stops
being a city (razed, captured, lost).** Everything else that ends a route
today is a bug and comes out:

- **The jam-drop comes out entirely.** `marchOneTrader`'s "a route that has
  already lapsed ends here rather than at home" is deleted. A caravan that
  cannot path **waits**, however long it takes. The docblock's fear — a cart
  waiting for ever on a partner it can never reach, holding a slot — is
  already answered by `routeTarget` returning `null` when an endpoint stops
  being one of this empire's cities, which is the legitimate ending above. A
  jam is not a wall and must never be fatal.
- **Auto-renew means the route never expires.** Renewal is rewritten to fire
  wherever the caravan is, not only on reaching home, so an auto-renewing
  route can never be in the lapsed state at all. (Equivalently: an
  auto-renewing route has no expiry. Implement whichever reads cleaner and
  keeps `usedRouteSlots` honest.)
- **Without auto-renew**, a route still ends when its term runs out and the
  caravan is home — that is the player's own choice and stays.
- Every one of the three legitimate endings **announces to the owner**, per
  the reporting fixes above, and the words say what happened: pillaged, ended
  by war, or its town lost. No ending is ever printed as a homecoming.

**Three more, found by the user's third question** (*"i have 15 trade routes
active, all set to renew, would having a large number of routes cause any
issues?"*) — and these are probably the ones they are actually hitting:

4. **The ending does not read as an ending.** `routeEndSentence`
   (`src/ui/tradeLines.ts`) prints *"The caravan from Uruk has come home"* for
   `renewed: false` — the sentence for a route that has **ended**. It reads as
   good news about an arrival. A player has no way to connect it to a route
   disappearing. Reword so a route ending says it ended.
5. **A lapsed route dies of traffic, and auto-renew does not save it.**
   `marchOneTrader` (`src/sim/turn.ts`) rewrites `expiresTurn` **only when the
   caravan reaches home**. A term that runs out while the cart is on the road
   leaves the route live but lapsed; then the jam clause — "a route that has
   already lapsed ends here rather than at home" — drops it on any turn it
   cannot path, **whatever `autoResend` says**. Caravans are stacking-free, and
   the docblock names the commonest jam as another civilian in the gateway, so
   **a player's own caravans are the traffic**: the more routes, the likelier
   one is stuck on the turn its term lapses. And it reports `noteEnd(false)` →
   *"has come home"*, which is a **lie**: the cart died stranded in the field.
   Fix: either let a lapsed auto-renew route renew where it stands, or say
   truthfully that the caravan was lost on the road — the user's call, and the
   sentence must stop claiming a homecoming either way.
6. **Renewal noise drowns the news.** Every renewal announces *"sets out
   again"*; fifteen routes on twenty-turn terms is about a notice a turn, and
   the log caps at a hundred. Real losses are pushed out by one's own caravans
   reporting in. Consider not announcing an uneventful renewal at all.

**The arrival plunder**, the originally-filed half: there are two ways to lose
a caravan and only one reports to the victim. A *blow*
that plunders rides `CombatOutcome.plundered`, and `reportRaids`
(`src/ui/controls.ts`) filters it by `defenderOwnerId === localPlayerId` and
announces `plunderLossSentence` — that path is right. A piece that simply
**walks onto** the cart takes it through `arrival.ts` instead: the caravan is
`removeUnit`'d, `ArrivalReport.plundered` records the *raider's* spoils, and
the only surface reading it (`controls.ts`, the arrival block) prints
`plunderSpoilsSentence` — the **plunderer's** sentence. Nothing tells the
owner, and the vanished route is never pushed to `routesEnded`, so
`reportRoutes` cannot catch it either. A caravan is a stacking-free piece
with no defence, so walking onto it is the *ordinary* way to take one: this
is the common case, not the corner. **The fix**: the victim is told on the
arrival path exactly as the combat path tells them. `TraderPlunder` carries
what the owner's client needs to name the loss (the destination cannot be
re-derived — the cart is off the board — so it is carried at settle time, as
the combat path solves it with a pre-dispatch snapshot); the arrival block
gains a victim-side announcement beside the raider-side one, seat-filtered;
`plunderLossSentence` is the one sentence for both paths. **The second fix, and the larger one**: a rival's command must run the
reporters that are already seat-filtered to the local player's own losses —
`reportRoutes` and `reportRaids` at least. `reportCommand` is the seam;
widening `commit`'s funnel wholesale is the wrong answer and would narrate a
rival's turn, which is what its docblock is guarding. Name the register of
which reporters are "about me" and which are "about my seat's doings", and
say it in a docblock so the next reporter added lands on the right side.

**Pins**: a rival declaring war on you announces the routes it killed, once
each, to their owner and to nobody else; a rival razing a city likewise; a
piece walking onto a foreign caravan announces to the owner and to the
raider, each their own sentence, and neither hears the other's; a barbarian
doing it says so too; a rival's command still narrates none of that empire's
own doings to the player; the combat path is unchanged; a replayed log is
byte-identical.

**(iiiiii) The decks rework builds on branch `decks` — D1a and D1b BUILT 2026-09-17; D2 ordered by the shape audit**
(the branch is playable: **399 order rows, 143 live**, every deferred card in the
data and the Compendium saying in plain words what it would do; both core tiers
green, typecheck and build clean. `docs/plans/decks-shape-audit.md` is the fold
of the seven deferral lists and carries the build order, ruled by the user
2026-09-17: *"lets try and get broad coverage, but leave any new mechanics that
are only needed for 1-2 cards"* — three cards or it is not built, so the
founding-trait record is cut and stays deferred. Order: **D2a** predicates ·
**D2b** counts and reach · **D2c** occasions · **D2d** the age stamp · **D2e**
the bilateral grant · **D2f** the systems. Also ruled: a once-per-empire
building is an **empire building** (the class had no player-facing name;
`oncePerEmpire` the identifier is untouched). **One finding to chase**: with the
live pool, bots stop making peace — `test/sim/aiWar.slow.test.ts` reaches a
declaration, one offer and no truce, where the same seed with an empty pool
truces and closes. Proved to be the cards, not the bot's synergy re-aim. A
balance question for the playtest, not a broken test.)

**(iiiiii, original ruling) The decks rework builds on branch `decks` — RULED, D1** (the user,
2026-09-17: *"i think at this point, we just need to playtest these. Let's
keep the old cards (dont delete them yet), but lets create a new branch for
these systems"*). The plan of record is `docs/plans/decks-rework.md`; the
design of record is `docs/six-decks-first-cut.md` (its structure, leader
pools, offer rules, reward hands and reading conventions are the rules; its
deck tables, cross-type table and generic pool are the cards). Three batches
on the branch, never on `main` until the playtest says so: **D1a** the
structure (decks on rows and leaders, the seat pool, bands gated on
government tier AND research age, universal chairs 3/4/6/9 with the sixteen
governments kept as chair counts, the rarity-first draw and its cadence,
rare-only reward hands at drafts 4/18/29, charters granted on the pick, the
old rows `retired: true` and never deleted, a schema bump that retires
saves); **D1b** the cards, one agent a deck, every row either live on an
existing shape or `deferred` in plain words — the deferred lists are the
shape audit; **D1c** the surfaces; **D2** the shapes in waves, the age stamp
first. Held out of D1: the government forms, new strategics, bot tuning,
mid-game pool expansion. (dddddd) below is superseded by this ruling.

**(dddddd) Separate decks per leader attribute — SUPERSEDED by (iiiiii)** (the user, 2026-09-15: *"i'm considering reworking the card pool such that we have separate 'decks' for different leader attributes, so each leader has two attributes and has access to two decks throughout the game … I think this gives more flexibility around designing cards and keeping them organized, and somewhat solves the problem of not rolling cards that are useful to you"*; pool expansion as play goes on deliberately deferred until this is tried). The assessment of record: the orders' `line` tag is the attribute in embryo (forge 36 · caravan 29 · procession 20 · green 17 · star 17 · court 17 · hunt 5 · charter 5 · wayfarers 3 · ploughshare 3 · tide 2 · highlands 1 · none 21, live rows), advisory today, read by no draw. **Three design points to settle before an agent flies** (the orchestrator's recommendation first, each): (1) **a common deck exists** — the `none` rows and the plain generalities belong to every seat; a seat's pool = common + its two attribute decks; ▢ or attributes only. (2) **One attribute fixed by the leader, the second chosen by the player at the first draft**, after the start is seen (a tide leader inland must not carry a dead deck for a game; the choice is turn one's decision; a third attribute at an age entry is the deferred expansion's natural shape); ▢ or both fixed on the leader row. (3) **The M/E/W spread is guaranteed**: an empty (attribute, tier, slot) cell falls back to the common deck, and a sync test pins that no attribute has an empty slot across the five tiers. Migration: consolidate the tail lines into ~eight attributes; `none` → common; a leader row carries its attribute(s); `poolOfGovernment` reads the seat's decks; held cards keep their ids (schema bump; offers already drawn are kept). Bot: its persona lean derives from its attributes; the pool reading E1a skipped (`score.poolSynergy`) returns as "cards left in my decks". Compendium: a per-deck view is a grouping of rows it already generates. **Nothing built until the user marks this up.**

**(aaaaaa) The draft pass — BUILT, B1, LANDED 2026-09-16 (the reroll reset on adoption; the meter at 12 + 5n + n^2.2; schema 118; the six-seat digest and the benchmark fixtures re-taken for the earlier drafts); parts (1) and (2) DROPPED** (2026-09-15, the user: *"ok lets drop it, just implement the things that would be relevant for a possible post-deck rework future"* — follow a line is redundant under (dddddd); 2026-09-16, the user: *"remove hold on pass, that doesn't seem like a useful mechanic. the reroll mechanic sounds good. flatter draft meter is great, we dont need to verify with a measurement, we can just use that calculated number, and i can play test to see how it feels"* — B1 builds (3) the reroll reset on adoption and (4) the meter at **costLinear 5, costExponent 2.65 → 2.2**, the pair three of four measured runs chose (26.5 drafts by turn 160 against today's 17.5, the first three drafts at turns 8 / 15 / 25 against 8 / 15 / 26), landed without the fourth run; no `followedLine`, no `heldOrder`, no draft-sheet control; the schema bump 118 stays for the reroll counter's changed rule) (the user, 2026-09-15: *"the
specificity of our cards, and how it's difficult to find the card you're
looking for with our long spans of time between drafts, and how expensive
re-rolls are"*; the diagnosis of record: 101 of the deck's ~250 effects are
flat `pays` lines, drafts are three cards off a meter whose exponent puts
late drafts decades apart, and the faith reroll compounds for life — so a
specific card is a lottery ticket and the rational pick supplements the
plan already running). Four changes to the *draw*, none to a card's text
(the card-by-card rewrite is a later pass, read against the tally, S2):
(1) **Follow a line.** `PlayerStatecraft.followedLine: OrderLine | null`
(schema 118 — S2 takes 117), written by one command `followLine {playerId,
line}` (null = follow nothing = today). While a line is followed, each
sub-bag of the M/E/W spread multiplies the weight of that line's cards by
`statecraft.lineFollowWeight` (data, ~4) — the spread holds, the line is
pulled. Changing the line **zeroes the banked skip pity** (`orderSkips`),
the one cost; a change with a hand open re-deals nothing. `explainOfferSize`
untouched. (2) **Hold on pass.** `skipOrderOffer` takes an optional
`hold: index`; the held card's id lands in `PlayerStatecraft.heldOrder`
and, at the next draft, replaces the drawn card of its own slot (spread
holds); pity still banked; a pick or a second pass without a hold clears
it. (3) **The reroll resets.** `rerollsTaken` is zeroed when a government
is adopted (the event's writer, `adoptGovernment`; an event write, no
countdown) — a fresh government arrives with a cheap reroll.
`religion.reroll` numbers unchanged. (4) **A flatter meter, measured.**
The agent measures drafts taken by turn 100 and turn 160 in a headless
six-seat game at today's `meter` (costBase 12, linear 5, exponent 2.65)
and proposes the exponent/linear pair that yields ~1.5× the drafts by
turn 160 with the early cadence kept; lands it in `data/statecraft.json`
with the measurement in the changelog, the number the user's to re-rule.
Card flats are NOT cut in this batch — the deck gets stronger by the extra
drafts, deliberately, and S2's tally is how the rewrite reads it. The bot
follows no line and holds nothing in B1 (its line choice is a row for a
later E batch, `statecraft.lineLean`, off the same pool reading as
`score.poolSynergy`). UI: the draft sheet gains the follow control (the
lines named in the describers' words, never an id) and a hold on each
card of a passed hand; the Compendium's statecraft entry states the three
rules in plain words; screenshots before/after for the user's eye.
Pins: the weighted draw with a line followed (seeded, counted over many
draws), the hold replacing its own slot, the pity zeroed on a change, the
reroll zeroed on adoption, a replayed log byte-identical.

**(bbbbbb) S2 — the lifetime tally — BUILT, 2026-09-15** (`PlayerStatecraft.yieldTallies`, one row per card per voice, written by `recordDeckTally` at the head of the yield phase from the Ledger's own per-card split, schema 117; the Ledger's third band prints per card with the fold under a rule; the score's six statecraft lines read the lifetime sum at `perDeckYield` ÷ 50 — measured over two turn-160 bot games so the lines keep V1's fifth of the score; a benched card keeps what it paid; the reading is what the Ledger printed for the turn, not what the banks credited after the phase's citizen re-seat — the one stated gap) ((yyyyy)(1) as
written: `PlayerStatecraft.tallies` per voice, one add a turn in
`collectYields` from `ledgerFold`'s statecraft class, schema 117, the
Ledger's third band prints per card, V1's six statecraft score lines read
the tally instead of the current turn). The user, 2026-09-15: *"lets get
working on each of these things"*.

**(cccccc) V1 and L1 land as reviewed** — the user's *"ok, lets get working
on each of these things"* (2026-09-15) taken as the verdict on both sheets;
wonders keep the cobalt L1 chose (gilt if the user says so later).

**(zzzzz) The bot's skill and an evolutionary tuner — RULED; E0 WRITTEN, its eight rulings TAKEN AS RECOMMENDED (the user, 2026-09-15: *"ok, lets get working on each of these things"*); E1a BUILT 2026-09-15 (twenty-odd rows at today's defaults, `data/ai.json`; the two dead dials retired; three six-seat digests byte-identical — the one move found and fixed was a floor on the tribute share against a fractional treasury; the meter floors demonstrated: a floor of fifty cuts a duel's eighteen towns at turn sixty to six; the ruled two-mix *shapes* and the persona family leans are deliberately NOT on the sheet, since they move the digest — they are the tuner's first edits when it runs; `docs/bot-priorities.md` carries the rows), E1b BUILT 2026-09-15 (`npm run evolve` → `scripts/evolve.ts` + `evolveGenome.ts`; `data/ai.bounds.json` 133 rows over 151 numeric leaves, 18 frozen by omission, sync-tested in `test/sim/aiBounds.test.ts`; `test/sim/aiDigest.slow.test.ts` pins the six-seat digest at two literals off `aiDigestHelpers.ts`, which the script's sentinel reads too; a quick generation ran end to end with the sentinel held across workers; a full generation is ~7 CPU-hours, ~50 minutes on eight workers; "How to run" in the plan; the winner is written back by hand only, and `test/sim/aiRows.test.ts`'s equal-mixes pin is re-cut with the first champion); the tuner's first RUN HELD until (dddddd) settles** (the user, 2026-09-15: *"let's hold off on tuning the bot until we settle the rework"* — E1a's rows land at today's defaults with the digests unmoved, E1b's harness lands unrun; E1a's row (ii) `score.poolSynergy` is skipped, to return after the decks)
(`docs/plans/bot-evolution.md` is the plan of record; its "What the user
must rule on" list is ruled **1–8 as recommended**, no ▢ taken.) **E1a —
the first batch of rows** (§2.8 items 1–3, every row marked NUMBER, at
today's defaults, the two dead dials retired, the personas restated as
numbers on the new rows) **plus four the user named** (2026-09-15: *"valuing
entering age 3 with the value of all the luxury resources they have,
valuing cards with the potential cards it could receive in the future,
making sure it respects the boundaries for happiness and authority, the
overall value of soldiers and army composition (archers are better on
defense, catapults only useful on the offense)"*): (i) `research.ageEntryValue`
is not flat — its reader sums the worth of the seat's *own* luxury rows
whose effects carry `fromAge` = the age being entered (silver/gold's
`perCopy` Æra III and any `fromAge` effect), scaled by the row, so a seat
holding no such luxury wants the crossing only for the flat part; (ii)
`score.poolSynergy` — a card option's worth gains a term for the cards
*still drawable* on its line from `poolOfGovernment` (forward), beside
today's `synergyBonus` (backward, held cards); (iii) `meters.happinessFloor`
/ `meters.authorityFloor` — a next town, a puppet, or an act the bot can
see would push the meter below the floor is **refused** in the chain, not
priced (today both are prices only, `weights.happiness/authority`); (iv)
`military.mix` becomes **two mixes by posture** — `mixDefend` (no campaign
planned) and `mixCampaign` (a war planned or open on the offensive), the
posture read from the war ledger/campaign plan; siege belongs to the
campaign mix only; ranged weighted to the defend mix. Every new row: a
docblock on its reader, the arena walks it with no page edit (an array is
a wholesale replace), `aiPersona.test.ts`'s pins hold or are re-cut with a
measurement, and the six-seat 120-turn digest is re-taken with the reason
(a default that reproduces today's play moves no digest — a moved digest
is a finding, printed). **E1b — the harness**: `scripts/evolve.ts` per
§3 (vite-node, `runArenaGame`, the child pool, (μ+λ) 6+12, tournament-3,
block crossover with personas whole, fitness = `foldScore` at duel 120 /
standard 100 + Opus earliness, promotion on two thirds of games, ledger
CSV + markdown + `champion.json`, write-back by hand only); the bounds
sheet `data/ai.bounds.json` sync-tested against the sheet's leaves (an
unrowed leaf frozen; `driver.*`, `search.*`, `puppetProfile`, `solvency.*`,
sentinels frozen by omission); `test/sim/aiDigest.slow.test.ts` pinning the
six-seat digest at two literals. E1b needs V1's `src/sim/score.ts` — V1
lands first.
(the user, 2026-09-15: *"I also want to make the game a lot harder, so the
skill required to beat the game can feel more pressing. Maybe we can start
by optimizing the ai, could you start a script to begin an evolutionary
improvement algorithm to improve the bot performance? And before we kick
it off, should we think more about what tunable parameters we should add
to the bot to give it more skill expression"*). **E0 is a plan document,
not code**: `docs/plans/bot-evolution.md`. (1) An audit of the bot's
decision surface — every knob in `data/ai.json` (the arena walks it), what
decision each moves, and which decisions have *no* knob at all; (2) the
strategy-level knobs that are missing and the behaviour each needs before
it can be a number — which victory shape a seat plays for and when it
commits, when expansion stops and development starts, how a technology is
valued by age, when a seat pivots to faith or to wonders, how a neighbour's
threat is read, how a war is opened and ended — each as a proposed row
with its reader; (3) the harness: a population of `data/ai.json` variants
played headless through the arena's own engine (`src/arenaPage/`, its
workers), each candidate against the current champions across several
seeds and both map sizes, fitness = V1's `foldScore` at a fixed turn plus
the Opus turn (objective, never the bot's own appraisal), selection and
mutation on the numeric rows with the persona structure kept, a
generation's cost estimated from A1's timings, results as a ledger the
user can read, and the winner written back to the sheet only by hand; (4)
the difficulty lever kept separate from the bot's skill (a handicap
sheet, later). The user marks the document up; E1 builds the harness.

**(yyyyy) Two rows V1 and L1 turned up — RULED, follow-ups.** (1) **A
lifetime tally for the deck.** Nothing in the sim records what a card has
paid since it was drafted: the Ledger's third band says so, and the score's
six statecraft lines read what the deck pays *on the turn the score is
asked*, so an empire that compounded for two hundred turns and one that
drafted the same cards last turn score alike there (V1's sacrifice). The
seam V1 names: `PlayerStatecraft.tallies` already counts a slotted card's
occasions — a per-voice lifetime figure written in `collectYields` from
`ledgerFold`'s statecraft class, one add a turn, is a schema bump (117) and
one sentence in the changelog; then the Ledger's third band prints per
card and the score reads the tally. Batch S2 when the user wants it. (2)
**The loading sheet hides a failed replay.** A save whose log the current
rules refuse (the committed 41-town fixture after the movement rulings)
leaves the sheet at "turn 4 of 121" for ever instead of the refusal's own
sentence: the worker's rejection must reach the sheet as a line and the
landing as the shelf's refusal, and the sheet must come down. A bug, R4;
pin: a log with a refused command shows the sentence and no sheet remains.
**R4 BUILT** (2026-09-15): at HEAD the hang did not reproduce — the sheet
came down within a second, which was the same bug quieter: the sentence
went to the landing's foot and the console alone. Now the sheet *turns
into* the refusal (the ruling's alternative) and stands until Back or
Escape; the paper carries the plain sentence and, in the small mono voice,
the reducer's own line with the command index; the shelf row and Continue
are marked "would not open" for the page's life (never persisted — a
future build may open it). Pins in `test/ui/loadingSheet.test.ts` and
`gameLoader.test.ts` (worker and fallback paths agree character for
character).

**(xxxxx) Founding a town lags — BUILT, R3, 2026-09-15** (measured: the founding is one drawn frame and one required static shadow bake, and the camera never moved the target or zoom; the *second* hitch was the camera's pitch ease re-facing every billboarded layer a third of a second after the click — now a turned pitch is one more staleness reason the founding's own sweep answers, `DioramaCamera.facing` = the pitch being settled on; the settle re-faces nothing; board pixels 0.000% before/after; the bake's depth draws stay the parked audit task #19; `benchWorkloads=foundTown` is the workload on the bench; pins in `test/render/paintedFounding.test.ts`; billboards now snap at the *start* of a pitch turn rather than its end — the one thing a player could notice) (the user, 2026-09-15: *"the
game tends to lag a bit when founding a new city - i think it has to do
with the new camera angle, could you take a look"*). **Measure first**: the
frame after a `foundCity` command on a developed board (the 41-town fixture
and a fresh game at turn ~30), attributed with P1's probe (`benchmarkTerrain`'s
attribution, the shadow ledger `paintedLook.shadowStats`, the layer
fingerprints): the static sun's rebake (a founding suppresses the hex's
decor and clears the ground — `suppressTile` → `invalidateShadows` — so the
8192² bake runs: how many draws, how many ms, and is it one bake or more
across the easing's frames), the city layer's first cut for the new town,
the terrace/relief cut if the hex is a hill, the ground layer (territory,
roads) rebuild for the new ring, the lens and fog, the banner, and **the
camera**: Astra's lower angle and easing (`camera3d.ts`, the design
history's 2026-09-15 entries) — does a founding move the camera, and does
each eased frame re-fit the shadows (`fitShadows` on `setDaylight`/camera)
or re-render the counter map (`counterCoverage` drift)? Then take the
dearest row in the render's discipline: a bake that runs once, not per
eased frame; the counter map's gate reading the eased camera as one move;
the founding's rebuilds coalesced to one frame; anything the camera does
that the old angle did not, made the same cost. Fidelity: the P-series pair
0.000%; a founding shot before/after identical once settled; the
attribution table before/after and a Sacrifices paragraph.

**(wwwww) The movement range ink's seams — BUILT, R2** (2026-09-15: the corners coincided to 1.8e-15; the seam was *height* — a ray at exactly a hex vertex falls through the seam between the terrain's own triangles and read the paper 0.08 below the plateau, 1.8× the ink's width, at the hub of every round join, and the two strips broke at different corners. Now the boundary edges are traced into closed rings, the ground is read once per centreline station as the highest of a five-point rosette, and each ring is extruded with bounded mitre joins — both strips from the same stations. **Sacrifices kept**: a mitred corner runs ~15 % wider than the edge and reads sharp rather than round; a turn sharper than 60° is bevelled; the ribbon is level across its width, so a ~0.0006 cross-slope tilt is gone; a crevasse a hundredth of a hex wide is bridged; a station the ground cannot answer takes the line between its neighbours rather than its tile's height.) Originally: (the user,
2026-09-15: *"the seams in the range indicator for movement is off, could
you take a look?"*). Astra's frontier ink (`src/render3d/movementBoundary.ts`,
drawn by `overlays.ts` as two on-top strips, backing and ink) reads as
separate strokes: at the corners where two edges meet the segments do not
join cleanly, and some strokes sit off the hex edge they trace. Measure
before fixing — shoot the ink with a soldier selected (the harness
`scratchpad/pw/rangeshot.mjs` does it: the End Turn blocker selects the
settler, Skip Turn, the blocker again selects the scout) and crop the
corners at 2×; then find the cause among: the corner positions computed
per cell not coinciding across the two cells that share a corner (float
drift, or the cylinder's wrap — `cellCenter` of a col-0 cell against its
col-(width−1) neighbour); the painted hex top being inset or rounded
against `VIEW3D.board.hexRadius` so the ink's corners fall off the drawn
plateau edge; the height samples at the strip's inner and outer offsets
disagreeing with the round join's centre so the join sits above or below
the strip; the two strips (backing, ink) being built with different
widths from the same samples so the backing shows through at joins; or the
overlay's `onTop` depth against the terrain relief P3/Astra's terrace and
relief cuts changed. Fix so the frontier is **one continuous line** that
follows the hex edges of the reachable set — joined corners, no gaps, no
offset — with the same two strips and the same knobs (`OVERLAY.range*`
in the sheet). Pins: every corner of the frontier is shared by exactly the
edges that meet there (a geometry test on a small reachable set: the
segment endpoints coincide within 1e-6 across cells, including across the
wrap seam), and the strip's samples at a corner equal the join's. Fidelity:
the pixel pair at play/overview unchanged with nothing selected;
before/after 2× crops of three corners for the user.

**(uuuuu) The victory screen for the Magnum Opus, and the score — BUILT, V1, LANDED 2026-09-15** (`src/sim/score.ts` `explainScore`/`foldScore`, weights in `rules.score`; `src/ui/victoryScreen.ts` on `modalShell`; standings in the dock; the six statecraft lines read the current turn until S2's tally lands)
(the user, 2026-09-15: *"we need to draft a victory screen for completing the
magnum opus, and give the player a score based on their empire results and
the yields from their deck."*). Today `closeTheGreatWork` sets `winnerId`
and `victoryModal.ts` prints an eyebrow, a headline, a bead figure and a
line. Rule: **a score is a rule-5 list** — `explainScore(state, playerId)`
in the sim (a leaf beside `ledgerFold.ts`), labelled lines a player can
check, `foldScore` its one figure, the weights in `data/rules.json`'s
`score` block, never in code: the empire's results — towns held, citizens,
technologies, wonders, beads kept, great people recruited, towns taken by
force, the age reached, and the Opus itself for its builder — and **what
the deck produced**, the Ledger's lifetime tally per voice (`ledgerFold`'s
own reading of the statecraft class over the game, the one the sheet's
third section prints), each voice weighted. The screen: a full parchment
sheet on `modalShell` (the H5 rule) that replaces the modal when the Opus
closes — the winner's figure and people at the head, the Opus named,
then **the score as its list** in the specimen's tabular columns with the
fold at the foot, a second column for every other seat's score so the
table reads as standings, and a line of what the deck paid in each voice
over the game; a `Continue playing` and a `Back to the title`. The same
sheet is reachable after the game from the dock (the standings are true
whether or not the Opus is done — `explainScore` reads any turn). A bot's
win shows the same sheet with the winner named. Pins: the list and the
fold on a fixture, the weights read from the sheet, the sheet's rows equal
the reading's lines, both journeys from the sheet, the modal replaced.
**A visual-review checkpoint for the user** — screenshot before landing.

**(vvvvv) The Ledger's colours, its name for the deck, and two more charts
— BUILT, L1, LANDED 2026-09-15** (palette `--ldg-*` in `src/style.css`, `src/ui/ledgerInk.ts`; wonders wear cobalt; the third band waits on S2) (the user, 2026-09-15: *"let's add more colors to the ledger,
'your deck' should read as statecraft, and the other colors should be
glanceable. Let's also add great people and religion to the ledger charts
at the bottom."*). `LEDGER_CLASS_NAME.deck` reads **statecraft** (the user
overrules rule 7's earlier reading: the word is on the dock already). Each
Ledger class — the land, buildings, statecraft, religion, great people,
trade, wonders, other — gets **its own ink** from one palette (a `ledger`
block in `data/view3d.json`'s UI colours or the specimen's palette file,
whichever holds the sheet's inks today), used everywhere the class appears:
the stamp column, the class chips of the second section, the third
section's rows, and the charts — a legend once at the foot. Inks chosen
against the parchment for glanceability: distinct hue per class at the
specimen's saturation, the land earthy, buildings stone, statecraft the
Order ink, religion the faith ink, great people renown's gold, trade the
route's teal, wonders the wonder stamp's colour, other the rule grey —
read the specimen (`docs/design-specimen.html`) and reuse its named inks
where one exists. The charts at the bottom: today one sparkline per voice
with the deck's share shaded; now **the deck, great people and religion
each shaded in their own ink** under the total, stacked from the axis, so
a glance says which of the three carried the voice — `LedgerSample` gains
`people` and `religion` per voice beside `deck` (the recorder in `main.ts`
samples them from `ledgerFold` like the deck), the legend names the three.
Pins: the class names, the palette has one ink per class and every class
is drawn with its own, the sample carries the three series, a chart with
all three stacks them in order. Pixel pair unchanged at play/overview
(the sheet is closed); a screenshot of the Ledger for the user's eye.

**(ttttt) A recommended site in the settler lens — BUILT, S1** (2026-09-15: `explainSite`/`foldSite` in the new leaf `sites.ts`, `rankSites` the sweep on charted foundable ground above `rules.sites.scoreFloor`, `readSites` the memo on the revision; the bot's site appraisal re-based on the same reading with `siteWorth` and the ring's weights moved from `data/ai.json` to `rules.sites` — both 120-turn digests byte-identical; a pennant atlas family (`settleMarks.ts`) drawn in the lens layer's settler branch on the top `ui.recommendedSites`, knobs on the sheet, a slider in the gallery; the card's Recommended row in plain words. **Sacrifices kept**: the arena lost two per-persona knobs (ring, weights) — one table for everyone; a radius-8 site sweep per revision while a settler is selected, the dearest reading in `readings.ts`; the marker's fold and the bot's total differ by what the bot adds for time, so the board may mark a hex the bot ranks second; `scoreFloor` 70 is a judgement nobody has playtested; the atlas grew a row.) Originally: (the user,
2026-09-15: *"could we implement a map icon for recommended city settlement
locations, like in civ? hovering over it should give some indicator (we
recommend you build a city here - access to X luxuries, the yields are
good, etc). It should only appear in the settler lens."*). The bot already
appraises sites (`src/ai/`'s expansion rows: `expansion.siteSearchRadius`,
the site's yields, luxuries, fresh water, the falloff from the capital) —
**one reading, shared**: `explainSite(state, playerId, tile)` returns a
labelled list (rule 5's shape — the luxuries it would reach, the fresh
water, the worked yields of its ring, the coast, the distance from the
nearest own town, the hills), `foldSite` its one figure, and `readSites`
the memo in `readings.ts` — the bot's own site appraisal re-based on it so
the icon and the bot agree about what a good site is (the bot's decisions
may move; digests re-taken, said so). The lens: with a settler selected
(the settler lens is what shows when a settler is selected today — the
founding preview), the top few sites in the seat's charted ground within
reach (a knob, `ui.recommendedSites` ≈ 3, and a floor on the figure) draw
a marker in the tile atlas (path data, the atlas discipline; a new mark
joins the flair gallery in the same pass) on the hex, visible only in that
lens and only where `foundingErrorAt` is null. Hovering the marker prints
the list in plain words — "A good site: three luxuries in reach (Silk,
Wine, Gems), fresh water, strong food" — through the sticky info card;
clicking it does nothing a click on the hex would not. Fog: a site is
recommended only on charted hexes and never on ones the seat cannot see
the yields of (rule 5's ctx). Pins: the reading's list, the fold, the memo
on the revision, the lens shows the marker only with a settler selected,
the words print, no marker on an unfoundable hex; the P-series pixel pair
unchanged at turn one with nothing selected. The bot's arena averages
before/after in the report if its appraisal was re-based.

**(sssss) Combat odds at a distance — BUILT, U1** (2026-09-15: `combatForecast` asks the real hex first and, refused, a comparison — `standToStrike` picks the hex the piece could stand on beside the target, a sword the strongest stance, a bow the nearest in range, and `planCombat` prices from a copy standing there under a `CombatStance`, every clause but the two readiness ones still asked; the reducer passes no stance. The card wears a dashed hairline and says "Out of reach — a comparison"; six pins. **Sacrifices kept**: the comparison assumes a hex the piece may never reach and says not how far; the hex is the interface's choice; a hover costs up to six previews for a sword and nineteen for a bow; a spent piece shows odds instead of its refusal.) Originally: (the user,
2026-09-15: *"the unit overview should show the combat odds regardless of
movement/adjacency, players need a way to compare strength without
marching their units into combat."*). Today the forecast — both sides'
strength and the damage each would take, `planCombat`'s own reading — shows
only when a selected piece hovers an enemy it could strike this turn
(adjacent, or in range, with movement). Rule: with a piece selected, hovering
**any** enemy piece or town in sight shows the same forecast as if the two
were adjacent on the target's own hex — the ground the target stands on,
its fortification, the general's aura, the waterline's refusals printed as
refusals, with a plain line saying it is a comparison and not an order
("out of reach — a comparison"); the right-click still refuses what
`attackError` refuses. One reading (`forecastAt` or its existing name in
`src/ui/controls.ts`), the card's tint says which. Pins in `test/ui/`: a
forecast for an enemy three hexes off equals the forecast the same pair
would get adjacent, less nothing; the order is still refused; the line
prints. Built as `combatForecast` widened (`CombatReading`) over a
`CombatStance` on `previewCombat` — the hex is chosen by `standToStrike`
beside it: the strongest standable hex for a sword, the nearest hex in range
for a bow, and "nowhere to stand beside it" where there is none. The fog is
the one refusal a comparison does not get past. `docs/units.md` carries it.

**(qqqqq) The culture and great-person ladders climb a fifth slower — BUILT**
(the user, 2026-09-15: *"tune down the scaling of the culture tiers and the
great people tiers by ~20% (the initial values are fine, but they get
expensive too quickly)"*). Both ladders are `base + linear·n + n^exponent`
with the same shape; the bases stay (culture 12, renown 75) and the two
growth terms move: culture `costLinear` 6 → 5 and `costExponent` 2.8 → 2.65
(the fifth draft −18 %, the tenth −28 %); renown `linear` 225 → 180 and
`exponent` 2.8 → 2.65 (the third person −18 %, the sixth −19 %). The README
and `docs/great-people.md` follow; the one literal pin re-taken.

**(ppppp) A seat is named by its figure — BUILT, N1** (2026-09-15: `seatName`/`seatPeople` in `leaderData.ts`, `LeaderDef.people` on every row and in the doc's table ("people", not "civ"), every print site through the one reading and a source sweep pinning it; the setup swatches and a leaderless save's shelf label keep the ink's name by design. **Two follow-up rows**: the sim's own refusals about your own empire — `purchase.ts`, `religion.ts`, `tech.ts`, `greatPeople.ts`, `discoveries.ts`, `statecraft/draft.ts` — still say "Crimson has 40 gold", matched literally by two mirrors in `wants.ts`; and the diplomacy feed's possessives read "the Inca' paper" — a people word wants a different sentence shape.) Originally: (the user, 2026-09-15:
*"players should be identified by their leader choice - let's retire the
color naming scheme unless the user has selected no leader"*). Today a seat
is "Crimson" or "Teal" — its ink's name, from `src/ui/gameSetup.ts`'s
`SEATS` — on the top bar, the banners, the diplomacy sheet, the capture
and war sentences, the turn card, the spectator feed and the Abacus, and
the figure is a second line beside it. Rule: **a seat that has a figure is
called by the figure** — "Pachacuti", "Modu Chanyu", "Joan of Arc" — and
its empire by the figure's people where a sentence wants a nation ("the
Inca", `LeaderDef`'s civilisation word; the doc's "The thirteen" table
carries it); a seat with **no figure keeps the ink's name** as today, so
the scheme is retired, not deleted. One reading (`seatName(state, id)` /
`seatPeople` beside it, in the sim's `leaderData.ts` or a leaf the UI and
the AI's feed both import), every surface through it — nothing prints
`player.name` for a figured seat, pinned by a source sweep like
`test/ui/seatRoster.test.ts`'s. `Player.name` stays what the config wrote
(a save's own words; the ink's name is still what the setup screen shows
in the colour swatch). Bot seats draw their figure at setup as they do
today, so every bot is named. Two figures on one board are refused at setup
already (one figure a seat), so names are unique. Docs: the README's UI
paragraph; the changelog says no state moved.

**(ooooo) Passing, swapping, and no toll from a friend — BUILT, M1** (2026-09-15: `TransitField` classifies a piece as a foreign town, a hostile soldier, a hostile civilian or a peaceful piece, once for the hoisted sweep and the fallback walk; `canTransit` refuses only the hostile soldier, `canStopOn` refuses resting on a peaceful piece; `zocField` counts only seats at war — pieces, towns and the Great Wall's borders; `planSwap` is the one reading of a swap, asked by the highlight and the reducer, and `swapPlaces` walks the mover then the sitter through `advanceAlongPath`, both arrivals through `arriveOnTile`; a `moveUnit` onto the friend's hex is the whole order, schema 116, the changelog saying a stored march now walks under the new rules; the info card prints "Swap with Spearman", the swap hex wearing the ordinary move tint until a tint of its own exists (U1's row). The bots take different roads: both 120-turn digests and the ranged-board pins re-taken with the measured reason. **Sacrifices kept**: a neighbour's column no longer corks a pass and its picket costs nothing until a declaration — the Great Wall buys nothing at peace; a swap spends both pieces' turns, breaks both trenches and drops the sitter's standing order, with the card's line the whole warning; a swap is never a standing order; `reachableTiles` may run one A* per own-soldier hex in the highlight; `walkFitsThisTurn` is a fifth reader of `stepCost`. **For W1**: the bots inherit the pass and the free picket through `canTransit`/`canStopOn` but cannot see the swap — `wants.ts`'s step-the-garrison-aside search is the case it would solve.) Originally: (the
user, 2026-09-15: *"units should be able to 'move past' units that are
blocking them if they have enough movement (i.e. the unit has enough
movement to get to a tile as if the unit blocking wasn't there), this
should apply only on civs you're not at war with. Units should not exert
ZOC if you're not at war with them. Moving a military unit onto another
should 'swap' the two unit's positions if they both have enough movement
to reach the swapped destination tile."*). Three rules, one batch, all in
`stepCost`'s discipline (the four readers — `findPath`, `reachableTiles`,
`advanceAlongPath`, `pathTurns` — price alike, or a highlight lies):
1. **A friend's piece is not a wall.** A hex holding a piece of a seat this
   empire is **not at war with** (own pieces included) may be *passed
   through* on the way to a further hex — `canTransit` admits it, `canStopOn`
   still refuses it — exactly as a road through a town is walked, so a
   column two deep in a pass no longer blocks the road. A hostile piece
   blocks as it always did. The path's cost is the ground's; the pass costs
   nothing extra. A move that would *end* on a friend's hex is refused as
   before — unless rule 3 applies.
2. **Zone of control is a war toll.** `zocField` counts only pieces of seats
   this empire is at war with (the wild included); a neighbour at peace
   exerts none. `zocExtraCost` and the highlight read the same field.
3. **The swap.** A military piece ordered onto a hex holding one of **its
   own seat's** military pieces (never a civilian, never another seat's)
   swaps the two: the mover walks its path and the sitter walks the reverse,
   and the order is accepted only if **both** have the movement to make
   their whole walk this turn (each priced through `stepCost`, the sitter's
   from its own hex to the mover's origin along the reverse of the path).
   One command (`moveUnit` with the friendly hex as its target, or a
   `swapUnits` command if the reducer's shape needs it — the validate-fully
   rule holds: refused, the state is byte-identical), both arrivals through
   `arriveOnTile`, both pieces' movement spent, both wake. The highlight
   shows the swap hex as reachable in its own tint and the info card says
   "swap with Warrior". The bot may use it or ignore it; the bot's decisions
   must stay deterministic and the 120-turn digests are re-taken if they
   move (a bot that now passes a friend takes a different road — that is
   allowed, and said in the changelog). Schema: a v116 log replays unless
   it contains a move the old rule refused (none can), so the schema stays
   116 unless a new command is added — then 117, with the changelog's
   sentence. Pins: pass-through at peace, wall at war, no ZOC at peace, the
   swap accepted with both fed and refused with either short, civilians
   never swapped, another seat never swapped, the highlight and the
   reducer agreeing hex for hex (`reachableTiles` = the set of accepted
   moves).

**(nnnnn) The bots' wars — BUILT** (the user, 2026-09-15:
*"the ai is probably too agressive in going to war, how is it valuing the
decision to war right now?"* and, in a game where every bot but one had
declared on them: *"they are just sending massive hordes of army lmao.
their ai is honestly not great right now either, so i feel like i'm playing
a wave defense game. We should really tune it's propensity to throw units
into mine and how aggressively it decides to declare war."*). Two halves,
one batch, **measure first** on the user's shape — a six-seat standard
game with seat 0 held passive (defending, never declaring) for a hundred
turns at three seeds — and report before changing anything: how many
seats declared on seat 0 and on what turn, the army ratio each declared
at, and the exchange each war produced (bot pieces lost against seat 0's
pieces lost, and against seat 0's towns taken). **The declaration**
(`src/ai/diplomacy.ts`, the five clauses): the ratio counts **fielded**
strength — pieces spare of the garrisons every town is owed, the strike
force's own reading — not the whole roster; a term for what the war would
cost, the nearest target town's own strength (`cityBaseStrength` plus its
walls and hill) and the road's length, against the force that would walk
it; **no second war while one runs** unless the advantage is overwhelming
(a second bar, in the sheet); and a dogpile check — a target already at
war with two or more seats is not a cheaper target, it is the same target,
so the appetite does not read their other wars as weakness. The persona
bars in `data/ai.json` are then retuned so that, on the measured shape,
at most one or two seats declare on a passive seat 0 by turn 100 and none
before its army is real. **The conduct** (`src/ai/bot.ts`'s attack and
campaign rows, `src/ai/campaign.ts`): a bot strikes only when the forecast
is favourable — the damage it would deal against the damage it would take,
through `planCombat`'s own forecast, with a knob for the margin; a hurt
piece falls back and heals rather than presses; a column masses to its
strike force before it walks in rather than arriving one piece a turn; and
a fortified piece on a hill or in a town is not attacked by melee at a
loss — ranged and siege go first or it waits. Every clause is a printed
term on the spectator feed, every number a sheet knob (the arena walks the
sheet). **Fidelity is the arena**: the bot must still win its own games —
`arena.html`'s five-game average per seat before and after, and the
determinism digest unchanged where no decision is meant to change (the
opening, the builds). Report the measured shape before/after and a
Sacrifices paragraph. Waits for A1 (the AI performance pass) to land, since
both are in `src/ai/`. **Addendum, the peace** (the user, 2026-09-15: *"the
ai should have some idea of how many units it's lost to you vs how many
it's killed, and factor that into it's decision for peace."*): a bot keeps
the **exchange** of each war it is in — pieces it has lost to that enemy
against pieces it has killed of theirs, since the war began, plus towns
taken each way (`explainWarScore` already folds losses and towns, but as
career totals; the per-war, since-declaration reading is what a peace
decision needs, and `Player.triumphs`/the combat reports are where the
counts already come from) — and **sues for peace** when the exchange has
run against it past a knob (`war.peaceExchange`, the ratio of its losses
to its kills that makes it ask) and its army advantage no longer clears
the declaration bar, and **accepts** a peace offered when the exchange is
against it or its advantage is gone; it declines peace while it is winning
the exchange. Printed terms on the spectator feed; the persona bars keep
their say (a warmonger asks later). Pinned: a war with a bad exchange
proposes peace; a war with a good one declines it.

**Built**, and the whole of it —
measurement, clauses, knobs and what was sacrificed — is
`docs/war-diplomacy.md` §14. The one thing the measurement changed about the
ruling: **the persona bars are untouched**, because on the measured shape no
peaceful persona ever cleared its bar in three games and every declaration in
the three came from the warmonger, four of them in a single turn — so what
was declaring too much was one seat opening four wars at once, which is
`war.secondWarMultiple`'s, not a bar's. **The addendum's peace** is built with
it: the per-war exchange is `src/ai/warLedger.ts` — the simulation's own
`unitsKilled`/`unitsLost` windowed from the declaration by a `WeakMap` on the
live state, the refusal memory's own bargain, so no schema moves — read by
`explainStanding` and spent in three printed clauses (sue on
`war.peaceExchange` **and** a lost advantage, take an offered peace when either
is true, send the envoy home while the exchange runs its way). If the exchange
is ever wanted as a fact of the world, the field to propose is a pair of
counters on `WarState`, which is `src/sim/`'s to add.

**(mmmmm) Soldiers cost half again; hills are worth two — BUILT** (the
user, 2026-09-15: *"military units need to be ~50% more expensive"* and
*"hills should only give +2 combat strength"*). `rules.production
.militaryPercent` (50) is one line over the sized-and-columned figure,
`Soldier +50%`, pushed in `unitRosterLines` for every unit that is not a
civilian — so the worker beside the warrior and the trader beside the
catapult pay nothing more, and the Compendium's empire-free reading and the
city's fold agree; the settler's ladder and the empire's lines compose on
top as before. `docs/production-costs.md`'s unit rows and `docs/units.md`'s
roster are re-printed. Hills' `defenseBonus` is 2 (was 6) in
`data/terrain.json`; the combat pins re-taken with the arithmetic.

**(lllll) An empire rite pays every chapel — BUILT** (the user, 2026-09-15:
*"are chapels correctly getting the +5 culture from an empire-wide rite by
the prophet?"* — they were not). `empireRiteAt` stamped the rite on every
town and paid none; a chapel's `ritePays` was read only by the city rite.
Now each town the empire rite lands on pays its chapel through the same
`payRiteBuildings` seam and `settleCultureWindfall`, once per town, and the
report carries `chapelCulture` summed. Pinned in `test/sim/religion.test.ts`.

**(kkkkk) Joan's Voices reach four hexes — BUILT** (the user, 2026-09-15:
*"lets update joan of arc, unit kills should convert cities within 4
tiles"*; on the question of whether the lump grows too: *"Range 4, same
lump"*). The kill's press keeps its fifteen pressure — one citizen turns
per town per kill, a temple holding its share — and lands on every town
within **four** hexes of the field instead of two: `data/leaders.json`
`pressure.range`, the doc's row follows. No new shape.

**(jjjjj) The AI turn feels slow — BUILT, A1** (2026-09-15: one End Turn is 90 % the bots' decisions, 10 % resolution, and a bot's command reaches no repaint — at the same seed and turns the press costs *less* under the painted default than under `?art=toon3d`, so the renderer is not the cause. `TransitField` sweeps a byte a hex once per search in place of two linear walks per edge; `resourceCopies` reads off the slate. The press 2.08 → 1.76 s on the 41-town fixture, turns 101–120 of a six-seat game 2.6 → 1.5 s a turn, the 120-turn digests identical at two seeds. **Sacrifices kept**: a per-search byte-per-tile allocation (~1.3 MB of short-lived garbage a press, dearer than the walks on an empty board); a `TransitField` must never outlive the search that swept it; a new writer that changes what an empire holds must announce on the economy clock or `resourceCopies` goes stale — the hand-writing tests were taught to announce. **Still standing**: the appraisal asks `explainCity` per candidate rather than reading `readCity` once, ~14 % of the press.) Originally: (the user, 2026-09-15:
*"could you do a performance pass on the ai - its starting to feel slow, i
wonder if anything changed due to the new renderer"*). **Measure first**,
on the 41-town fixture (`docs/plans/benchmarks/fixtures/standard-t120-s1`)
and on a fresh six-seat game driven ~80 turns: the wall time of one End
Turn as the player experiences it, attributed to (a) the bots' decisions
(`src/ai/` — per seat, per phase: wants, appraisal, the per-unit plan, and
the pathfinding inside them, `findPath`/`reachableTiles`/`pathTurns` call
counts and ms), (b) the turn resolution phases (`src/sim/turn.ts`), and
(c) the UI and renderer work the bots' commands trigger on the main thread
— every accepted bot command calls `onChanged` → `updatePanel` (a DOM
repaint) and marks the renderer dirty (`syncStateLayers` on the next
frame) — under the painted look **and** under `?art=toon3d`, so the
renderer question is answered by a paired number, not a guess. Then take
the dearest rows in the sim's discipline: the pathfinder hoists T1 named
(`hasForeignUnit` and `cityAt` are linear walks of 273 units and 41 towns
per edge inside `canTransit`, in every A* in the game — hoist per search,
`zocField`'s bargain, lifetime one search); the bots' own memos keyed on
the revision; and the UI repaint coalesced to once per bot seat or once per
turn rather than once per command, if (c) is a real share. **Fidelity is
determinism**: a 120-turn six-seat bot game replays to the same snapshot
digest before and after (the bots must decide identically — a hoist may
change nothing but time), plus the P-series pixel pair. Report the
attribution table before/after and a Sacrifices paragraph.

**(iiiii) Four rulings from the Modu Chanyu playtest — BUILT** (the user,
2026-09-15: *"marco polo needs a nerf: make it every 5 tiles instead.
terraced hillsides needs a nerf, should read: +2 food on farms on hills.
Let's buff taizon, +3 combat strength on melee instead of the combat bonus
before, keep the additional movement the same. we can also make the new
lighting/renderer the default, set to the day lighting."*). Marco Polo's
legacy pays +1 gold per **5** hexes of route (was 2) — `data/greatPeople.json`
`per`, the doc's row follows. Terraced Hillsides pays +2 food on a **farm on
a hill** (was every hill hex): the hex clause is `all` of the `improvement:
farm` test (so a terrace counts) and `hills` — `data/statecraft.json`, the
doc's row follows. Taizong's Mandate: melee **+3** combat strength (was +1),
+1 movement unchanged — `data/leaders.json`, `docs/leaders.md`'s row follows.
**The painted look is the default renderer, opening at day** — `artMode()` in
`src/main.ts` returns `painted` unless `?art=toon3d` (or `sprites`/`flat`),
and the daylight preset reads `?light=` else `day`; the harness scripts that
name `?art=painted&light=golden` are unaffected, and every fidelity pair in
the P-series was taken under golden, so a future pair should say which.

**(hhhhh) The save format stays {config, log} — PARKED** (the user,
2026-09-15, on the replay cost of loading: *"Lets keep the current save
format for now."*). The hybrid — config, log and a snapshot of the final
state, snapshot-first load with the replay verified off the critical path
and the shelf in IndexedDB — is written up in the session of 2026-09-15
and costs a day when wanted; replay is roughly half of a developed load's
wait after P7 moved it off the main thread.

**(ggggg) Only an original capital is unrazeable — BUILT** (the user,
2026-09-15: *"the game should allow razing cities that aren't original
capitals, not allowing capitals in general basically prevents razing if
you're capturing cities in a specific order."*). The orchestrator's default
of 2026-09-03 — capitals are never razeable — was read through
`City.wasCapital`, written whenever the loser's *current* capital fell, and
since `capitalCityOf` re-seats the moment a palace is taken, a warlord
taking an empire's towns in order found every one of them a capital on the
day it fell. Now `City.originalCapital` is written once at founding on an
empire's first town and never cleared, razing refuses that and the razer's
own current seat, and nothing else; `wasCapital` stays for the
`capitalCaptured` bead, which still pays on a re-seated capital. No new
command; a v116 log replays byte for byte (a raze the old rule refused was
never in a log). Pinned in `test/sim/war.test.ts`: two rival towns fall in
order, the first cannot burn and the second can.

**(fffff) The trade route screen is slow again — BUILT, T1** (2026-09-15: open 553 → 182 ms, repaint 1,399 → 497 ms on the 41-town fixture; 74 rows identical, pixels identical. The memo already hit and the DOM was 1.5 ms of it — 90 % was `findPath`, asked three times a pair; now one gate a pair (`explainRouteGates`) and a foreign no-path answers its remaining doorsteps by lookup (`findPathToFirst`). **Follow-up row, M-series**: `hasForeignUnit` and `cityAt` are linear walks inside `canTransit` in every A* in the game — hoisting them per search is `zocField`'s bargain and would speed every bot turn and move highlight.) Originally: (the user,
2026-09-15, turn 99 as Modu Chanyu: *"Could you do a performance pass on
the trade route screen? it seems to be slow again"*). Measure first on a
developed fixture (`docs/plans/benchmarks/fixtures/standard-t120-s1`, 41
towns, or the user's own turn-99 shape: many towns, several traders, the
screen opened from the dock and refreshed per command): where the time
goes when the screen opens and when it repaints — `readRoutes`'s memo
(`src/sim/readings.ts`), the per-pair `explainRouteYieldBetween` /
`explainRouteSenderYieldBetween` folds (`routeYields.ts`), route reach
(pathfinding per origin × destination), `explainRouteSlots`, and the DOM
build in `src/ui/tradeScreen.ts`/`tradeLines.ts`. Then take the dearest
rows: nothing recomputed that the revision did not move (the E3 memo
discipline — a `readX` keyed on the revision in `readings.ts` alone), pair
folds asked once per pair per revision, reach computed once per origin,
the DOM patched rather than rebuilt where the list is unchanged. **Fidelity
here is the screen's content**: every route row's figures, order and words
identical before and after on the fixture (a serialised-DOM or per-row
figure comparison), plus the P-series' pixel pair at play/overview
(0.000%). Report open time and per-command repaint time before/after,
and a Sacrifices paragraph.

**(ccccc) Two Terraces rulings from the Pachacuti playtest** (the user,
2026-09-14: *"farms are colliding with the city border, we should have them
sit under. Also, let's have terrace farms only be able to be built on
hills."*). **Terraces on hills only — BUILT** (schema unchanged: the row
gains `requiresHills: true` with no waiver; the `mountainFoot` seam stays and
forgives only the *water*, so a dry hillside at a peak's foot takes one and
the flat valley floor beneath the same peak takes a farm's rules; pinned in
`test/sim/leaderGround.test.ts`, `docs/leaders.md` follows). **Farms sit
under the border ink — BUILDING, R1**: under the painted look a field's
furrows and patch draw *over* the territory ribbon where a farmed hex meets
the empire's edge; the ink is the map's top layer on the ground and the
fields belong beneath it, so the works layer's field patches render under
the ground layer's territory ink (draw order / depth offset, whichever the
two layers already use — the user sees no farm stroke crossing a border).
Fidelity gate as the P-series: before/after shots at play and overview
differ **only** along farmed border edges, every region explained; a
farmed-border close-up pair for the user's eye.

**(eeeee) A loading sheet for Continue — BUILDING, with P7** (the user,
2026-09-14: *"we need a 'loading game...' modal that shows progress for
continuing a previous save, right now this only exists for starting a new
game."*). Today a new game shows the terrain worker's progress (the
`terrainBuildProgress` sheet from `beginGame`) and a loaded save shows only
the pressed button's label while the log replays. **P7 moved the replay
into a worker** (audit #22) — so the load journey has two staged workers in
a row and both can report. Rule: one loading sheet for both journeys,
shown from the press until the board is on screen, with the stages named in
a first-time player's words and a progress bar that moves — for a save:
*Opening the save · Replaying the game (turn N of M) · Painting the world ·
Placing the pieces*; for a new world the first two are absent. The replay
worker posts progress as it walks the log (per turn, not per command);
the terrain worker's existing progress feeds the third stage; the fourth is
`setGameState` and the first frame. The sheet is a `modalShell` sheet by
the H5 rule, wears `.statecraft-overlay`, and stays up until
`first-board-frame` (P1's mark) so "playable" is never a blank board. No
Cancel yet (P7's sacrifice #3 stands; ▢ the user). Fidelity: the settled
frame is untouched — a pixel-identical play/overview pair.

**(ddddd) The shadowed fog lands — LANDED 2026-09-15** (the user, on the review pair: *"great - it looks much better. Please proceed."*) (the user, 2026-09-14: *"please
also queue up the shadowed fog implementation, i'll let you sequence before
or after the fog performance pass"*). Sequenced **after P5** (the shadows
batch in flight), because the study's second pass on branch `fog-study` is
built on a snapshot from before P2 and P5 and touches the same sun and
shadow-map code — reconciling once, against the tree with both landed, is
one merge instead of two. The ruling is (zzzz) below: reconcile the
uncommitted second pass with main, delete the drawn and bleed treatments,
`treatment` stops being a knob, fix the paper's sun tint, take audit #2
(a fog texel change rebuilds five layers) with it, and `docs/plans/
painted-fog-study.md` becomes the record. A visual-review checkpoint for
the user before it lands — it is the look of half the map.
**F1 built it** (2026-09-15): remembered ground keeps its pigment and its
geometry and sits in shadow; uncharted ground is the chart table, a lit
paper plane at the ground datum that takes the relief's cast shadows and
rules its own hexes, and takes the sun's shadow but **not its colour** (the
peach page is fixed by folding the light to one luminance before it touches
the page); the reveal eases over `revealMs` off an absolute stamp. Audit
finding 2's fog half is held by test: a remembered ⇄ visible change is a
light-texture write — no batch visibility, no geometry, no rebake — and
only a hex crossing out of the dark costs one bake, as it did before.
The drawn and bleed treatments, the old painted wash and the `treatment`
knob are deleted; `data/view3d.json`'s `painted.fog` group is the whole of
what is left, registered by `paintedKnobs`. Fidelity: the omniscient board
is pixel-identical (0.000% of the frame); watched ground is identical
beyond a quarter-hex of a sight frontier (0.000%), and inside that band
0.19% of watched pixels at play and 0.64% after a march — the soft light
edge the ruling asks for. Fogged ground differs by design: 1.4% of the play
frame, 12.4% after a march. Review images: `.claude/scratch/f1/`.


**(aaaaa) The painted renderer's performance pass — RULED, P-series** (the
user, 2026-09-14: *"i've had astra also document what it thinks are the
biggest performance improvements, could you read over the doc (now in main)
and delegate subagents to handle each? Please verify they don't change the
existing visual fidelity and note any sacrifices that have to be made to
functionality before folding them in."*). The spec is
`docs/plans/painted-performance-audit.md` — the original findings 1–16 as
reconciled against the integrated renderer (`70ff850`) in its "Integration
reconciliation" section, plus the additional tasks 17–24 and the revised
delegation order there. **Two waves, each batch on its own fence off the
reconciled main** (Astra's `70ff850` merged with L7 and the generals' data):
**wave 1** — P1 the measurement harness (#24 GPU/CPU attribution and stress
fixtures, #23 startup stage markers; evidence only, no runtime change); P2
the local fixes (#17 the shadow toggle without a terrain rebuild, corrected
#1 the counter-shadow gate including resting units, #11 the walker layer set
once, #16 the painted knobs into `data/view3d.json`); P3 the developed-map
caches (#5 city recipes keyed on the city's look with the local surface
sampler, #6 the ground layer's incremental batches); P4 startup assets (#20
GLB processing moved to a build script with a manifest, #8 parallel asset
loads, #9 the grain textures as one channel — pixel identity required);
**wave 2**, after wave 1 lands and P1's numbers exist — P5 the shadows (#3
one-period fit and #19 exploration's global bake split from colour LOD); P6
overview LOD (#18, one distant prop family; **a visual-review checkpoint
for the user**, since it changes what the far view draws); P7 startup
caching or replay-in-a-worker (#21/#22, whichever P1's stage markers say).
**The fidelity gate, every batch**: before/after screenshots of the same
seeded game at play and overview through the headless harness
(`scratchpad/pw/gameshot.mjs`, `?art=painted&light=golden`, same camera),
pixel-diffed (`pixdiff.mjs`, threshold 0.08) — **≤ 0.5% differing pixels**
or the batch explains every differing region; the agent's own before/after
measurement on one named workload; and a **"sacrifices"** paragraph in its
report naming any behaviour that changed (a stale shadow case, a picking
edge, a dropped bump map) — the orchestrator folds nothing in without it,
and anything visual waits for the user's eye. Every batch: typecheck,
`test/render` + its own pins green; the orchestrator's full gate at landing.
**Landed — P4** (2026-09-14): the three grains ship as their red channel and
upload one-channel, the nine vegetation GLBs bake at build time into one
bundle (`scripts/terrain-study/build_asset_bundle.mjs`; the GLB path stays
as the fallback), and the grain, vegetation and settlement requests run
together. Asset phase 345 → 116 ms cold on localhost; board pixels
identical at play and overview. **Sacrifices kept**: an edited GLB or grain
needs its build script re-run — a forgotten one fails core
(`test/render/paintedAssetSync.test.ts`), and the authored RGB grains now
live in `scripts/terrain-study/grain-source/`, not `public/`; the
terrain-study page still uploads the grains four-channel (renders the same,
keeps none of the VRAM saving) — a three-line follow-up in
`src/terrainStudy/main.js`. **Landed — P2** (2026-09-14): the shadow toggle writes the flag over the
painted board (6.7 s → 0.1 s warm; the first toggle of a session still
pays shader compilation), the counter shadow map renders only on a seam
(a walker in flight, a piece appearing or moving, a faller, the sun
turning, the view drifting past the lesser of `counterCoverage` and the
window's real spare margin — lossless at every aspect ratio), walkers take
their layer once, and every painted literal reads `data/view3d.json`'s
`painted` block. Pixels identical at play, overview and every toggle stop.
**Sacrifices kept**: hovering a unit does not re-render the counter map
(the hover shell casts nothing); a future caster on layer 2 that bypasses
`rebuildUnits` must call `invalidateDynamicShadows` (a source register
test says which seams do); the stats line's board-build figure no longer
includes the toggle. **Follow-up row**: roads, borders and site props
keep their build-time shadow flags across a shadow toggle (pre-existing;
visible only when a game starts with shadows off and turns them on).
**Landed — P3** (2026-09-14): the city layer keeps each town's cut
(keyed on every `CityLook` fact but the two banner-only ones) and the
ground layer keeps each region's merged buffer; per fog move on a 41-town
standard fixture, 80 ms → under 1 ms; every instance matrix and vertex
identical, pixels identical. **Sacrifices kept**: resident memory for the
kept cuts (small beside the board); a town's heights read its own hex's
triangles, so a thing overhanging a city hex no longer lifts its floor
(judged correct — the works and sites already read this way); the
remembered wash is a vertex attribute on the one ground material, so each
region is one draw; a caller that mutated a plan object in place would
render stale ink (nothing does; the docblock says so).
**Landed — P1** (2026-09-14): the evidence harness — a GPU timer probe,
per-frame attribution (preparation vs submission), five reducer-driven
workloads, eight startup marks in `main.ts`, three bot-played fixtures
(`docs/plans/benchmarks/fixtures/`), `scripts/terrain-study/check-painted.mjs`.
The record is `docs/plans/painted-performance-evidence.md`. **What it
found**, for the waves in flight and after: replay of a developed save
blocks the main thread ~20 s before the renderer is asked for anything
(P7's #22); "playable" precedes the first drawn frame by ~22 s in one
long task on the software rasteriser — shader compilation, upload and the
first static bake — on a new world too (~14 s), and **nobody's task yet**;
the static sun's 8192² target is 512 MiB, 2.4× the board's geometry (P5's
#3); a unit step on a 41-town map cost 53–184 ms of `setGameState` layer
rebuilds before P3 landed (P3 measured its five layers at 80 → 1 ms on the
same fixture; the remainder is the units and fog layers, unmeasured since);
and a real scout march charted twenty cells with zero static rebakes while
an end-turn refresh baked once — the opposite of #19's source reading, so
P5 measures before it acts. Nothing visual changed (evidence only).
**Landed — P5** (2026-09-14): the static bake's near geometry is raised
around the sun's depth submission alone (`PaintedBoard.setBakeDetail`,
inside `separatePaintedShadows`' try/finally), so an overview reveal keeps
its far colour LOD — the bake frame's colour half is now exactly the quiet
frame's (1204 → 840 draws on a fully charted board); a per-pass ledger
(`paintedLook.shadowStats`) says what the depth pass costs on its own.
Four pairs at 0.000%. **#3 not taken, with numbers**: the depth pass is
three-quarters of a reveal frame (2716 draws ≈ 905 × three wrap copies),
and a canonical-period fit is a real 3× cut, but it needs the shadow lookup
wrapped in every receiving material's shader with a sheared UV offset and a
per-copy depth offset — surgery on the approved look with seam risk and no
visual checkpoint; incremental baking is only half-correct (suppression
removes casters); 8192 → 4096 is a fidelity call, not a cost one (the pass
is draw-bound). Queued as **P11** in wave 3 with a user eye on seam shadows.
**Sacrifices kept**: `updateDetail` takes only `pixels` now (a caller that
wants near geometry for a bake calls `setBakeDetail`, and must pair it with
`false`); the one-frame detail pop on a reveal is gone by design; the hook
is bound to one board and rebinds in `rebuildBoard` alone. Two rows for
later: the first frame with a walking piece spends ~1.7 s compiling the
walker's depth program (P8's list), and the bake count climbs across
restarts in one tab (something does not reset with the board — P9).
**Landed — R1** (2026-09-14, (ccccc)): the ground ink takes a polygon
offset one rank deeper than every other ground decal, so the border ribbon
and roads draw over a farm's furrows; town and great-person ground pigment
go under the ink too (same class, same step), a farmed frontier hex loses
a thin strip of crop beneath the ribbon, and a plinth base directly under
a ribbon could in theory lose its bottom row of pixels (not reproduced).
**Landed — P7** (2026-09-14, and (eeeee) with it): replay dominated
(3.9 s of blocked main thread on a developed save against 6 ms to hand the
result across a worker), so `newGame` and the log walk run in
`src/ui/game.worker.ts` through `src/ui/gameLoader.ts`; the main thread
blocks ~7 ms on a load instead of seconds; the state is byte-identical to
the synchronous path (pinned both in-process and through the real
`postMessage` seam) and refusals match character for character. The
**loading sheet** (`src/ui/loadingSheet.ts`) covers both journeys from the
press until a frame has been presented: Opening the save · Replaying the
game (turn N of M, reported per turn by a `ReplayWatcher` on the one
walk) · Painting the world (the terrain worker's progress) · Placing the
pieces; a new world shows the last two. #21 (terrain caching) **not
taken, with numbers**: the 6–12 s rebuild is already off-thread and costs
the main thread 34–157 ms, so a cache buys wall time, not responsiveness,
and needs an IndexedDB round-trip measurement first — queued in wave 3 as
part of P8's startup work. **Sacrifices kept**: a load's wall clock is
+145–730 ms for the worker crossing; one idle worker holding the sim
module graph lives for the page (spun up on the landing so a load never
fills a cold one); no Cancel and no replay timeout (a hung worker hangs
the load where before it hung the tab); a broken save shows the busy
label before its sentence; the shelf takes one load at a time; the sheet
cannot be dismissed and is never disposed (pinned out of the register on
purpose); "of M" reads the shelf label, display-only; on the synchronous
fallback the bar does not move; the last stage is a proxy (terrain 100%
to two frames past `hideLanding`), not `setGameState` itself; the saves
panel's route shows the sheet in two halves around "Abandon the game in
progress?". P1's `first-board-frame` mark is the one that survived (it
fires inside `boot`, earlier than the sheet's own seam).
**Landed — P6** (2026-09-14, the user's eye: *"yeah this is fine, lets
send it"*): the attribution said groves were a third of a fully revealed
overview's triangles (980k of 3.0M) and escarpments a fifth of that, so
the groves are the one distant family — each grove and cypress sculpt
gets a map-scale stand-in by vertex clustering on its own box
(`farSculpt`, `vegetation.js`; 643 → ~20 triangles, same footprint,
height, tint, pose and instancing), derived at load rather than bundled so
`paintedAssetSync` keeps its meaning; families ride `VEGETATION_SPECIES`
and the sheet's `painted.lod.distantCells`. Far view −29% submitted
triangles at unchanged draws; near view, picking, the static bake,
instance counts and placement untouched (pinned). **Sacrifices kept**: far
forests read slightly denser and greener (solid crowns, 1.2% of the
overview's pixels, all canopy); a pop at the existing 25/29-px LOD band
(79 px worst case); ~20 KB more board geometry and 6–28 ms of clustering
once per session; a new sculpt must declare its `family` or it silently
gets no stand-in; `benchmarkTerrain` gained a parked-overview scenario
first in its results. **Follow-up row**: an unnamed scene layer is the
second-largest far-view contributor (410k triangles over 27,855
instances) — name and attribute it (P10).
**Landed — P10** (2026-09-15): measured first — P1's 53–184 ms a unit
step is gone with P3's caches (the five town layers fire only on their
own fingerprints; a step is 14–77 ms, the dearest row the units layer,
P2/P5's seam, untouched); the board sheds `paintedReservationDistance`
(four million zeroes, the material states the zero) and the merged land's
`uv` (derived from position through three's BUMPMAP_UV macro) —
213.3 → 182.7 MiB of arrays, byte-identical pixels; `signPaintedWorks`
folds integers (−38 %); a fog flip's region rebuild is pinned by count;
the unnamed far layer was two — the unit pieces (58 % of an omniscient
overview's triangles; at the player's own view a fifth of that) and the
fog chart (25k paper instances in four draws) — and every scene layer is
named now (`SCENE_LAYER_NAMES`, a source register). The benchmark
fixtures were regenerated at schema 116. **Not taken, with numbers**:
`turfWeight` (13.3 MiB, needs the fog texture's alpha — F1's file),
the uniformly-zero suppress batches (0.6 MiB), the works layer's wash as
an instanced attribute, the lens (2–3 ms a step). **For the user**: the
unit pieces are the far view's biggest row; cutting them means a
map-scale stand-in per unit family or dropping the outline hull and
x-ray ghost beyond the LOD band (the ghost is what makes a piece behind a
peak findable) — an art call. **Sacrifices kept**: the board depends on
three's `defaultAttributeValues` path and on the BUMPMAP_UV macro's name
(pinned); a second uv-reading map on the merged land would read (0,0)
silently; the works guard asks resource visibility once a row (an empire
fact today; a per-hex reveal rule must undo it).
**Landed — P9** (2026-09-15): a unit pick tests each instance's own
sphere before the triangle cast and walks the scene minus lights and unit
visuals (a body pick 6.9 → 4.8 ms, p95 halved; the same 28 picked and 11
blocked, id for id); `mergedDetails` stops receiving shadows (0 pixels at
both zooms) while the **water keeps receiving** — turning it off moved
634 pixels, a headland's shadow across a river, so the audit's cheapest
row is declined by measurement; the settlement kit ships as
`settlements-1.bundle` through P4's contract (28 requests → 1, 60 → 12
ms, +84 KB gzipped, `--check` in core); the shadow toggle writes its flag
over the works, sites, cities, roads and territory batches P3 retains
instead of forcing rebuilds (the setting leaves their batch keys; toggled
off now darkens the props and ribbons that used to keep casting — 45 px);
the study page uploads the grains one-channel. Six pairs at 0.000%.
**The climbing bake count is not a leak**: `shadowBakes` is a running
total the look keeps across restarts; games two and three bake less than
the first. **Sacrifices kept**: a future detail material not flush with
the ground would not receive a shadow (pinned per family); the lens and
the marginalia still occlude a pick (a picking change, not taken);
picking holds ~16 B a slot of sphere cache; a cold settlement fallback is
one round trip slower; `paintedCities` takes the toggle twice (both
reuses); a sixth retained layer must join `setShadows`' list by hand.
**Landed — P8** (2026-09-15): measured first, and the premise was wrong —
the first-frame task was not shader compilation but **texture uploads**
(the badge and tile-icon atlases and the three grains, each followed by a
GPU round trip: 89 % of it), with the "first link" the frame's first
synchronising call draining the queue. So the atlases are handed to
`renderer.initTexture` inside the terrain worker's window and the prepared
board's programs are linked with `compileAsync` before it enters the scene
(the board, not the scene: 34 programs against the scene's 49). Geometry
upload (16 ms) and the first bake (0 ms of main thread) declined with
numbers. First-frame task 6.6 s → 0.36 s on a new world, 13.7 s → 0.7 s
on a developed save; pixels identical. **Sacrifices kept**: seven extra
programs link per session (the board's hidden LOD/fog variants); the
atlases upload whether or not the first frame draws them; `terrain-ready`
now means built *and* uploaded; and — the one to know — **the first frame
no longer synchronises with the GPU, so on the software rasteriser the
rasterisation backlog is paid by the next task** (a developed save
freezes ~19 s *after* the board appears where it froze ~13 s inside the
first frame before; a fraction of that on real hardware; the board is on
screen throughout). P11 is the row that shrinks that backlog.
**Landed — P11, ON since 2026-09-15** (the user, on the shadow-edge crops: *"i actually like the crisper shadows, lets proceed with that."*): the one-period shadow fit
(`src/render3d/paintedShadowWrap.js`) — the static sun bakes one world
period plus a `periodMargin` instead of three wrap copies, and every
receiving material's shadow lookup subtracts the period's displacement in
shadow space (sideways *and* along the light's depth axis — the shadow
matrix's first column × period), installed by a sweep from inside the
bake rather than a list (eighteen receivers on a charted board, the fog's
chart table and one frozen-toon marker material among them, which a list
would have missed). With the knob on: 2716 → 1186 draws and 8.67 → 3.83 M
triangles on the static pass, ~2.2× on its time, and the three wrap copies
go from 0.013–0.064 % apart to **identical**. **Why off**: the map stays
8192² over a third of the width, so cast-shadow edges read ~2× crisper and
less stippled everywhere — 0.07–0.48 % of pixels, all edges, at every
preset — a look change on approved art. **▢ the user**: the before/after
crops are `.claude/scratch/p11/review/shadow-edge-{golden,dusk}-…-3x.png`
in P11's worktree; flipping `painted.shadows.periodFit` to `true` in
`data/view3d.json` is the entire change. Off is the old renderer to the
digit (0.000 % at play, overview and both seam views). **Sacrifices if
on**: a seam band of `periodMargin` (3 world units; a much lower sun or a
much taller caster would want it raised); one shader recompile for a
receiver that first appears after the first bake; two derived chunks
added to three's shared `ShaderChunk` table; slot 0 must stay the static
sun (the same assumption `painterly.js` makes).
**Wave 3 — QUEUED** (the user, 2026-09-14: *"add p8 to the queue along
with the others"*), after wave 2 lands, in this order: **P8 the first
frame** — the ~14 s (new world) to ~22 s (developed save) between
"playable" and the first drawn frame, one unbroken main-thread task of
shader compilation, first geometry upload and the first static bake;
compile the painted programs ahead with the parallel-compile extension
while the terrain worker runs, upload batches as they arrive, bake before
the landing comes down (or once coarse, then refined); "playable" means
the board is on screen; real-hardware numbers from the user's machine first
(the benchmark button writes the marks). **P9 the small rows** — #12
picking's occluder root (the unit groups, not the scene), #15 water and
decor no longer `receiveShadow`, #20's second half (the settlement kit
through P4's bundle contract), P2's follow-up (roads, borders and site
props take the toggle's flag), the terrain-study page's one-channel grains.
**P10 the developed-map remainder** — #10 per-tile constants out of the
per-vertex attributes (213 MiB of arrays), #7's residual (a fog change
touches only the affected regions of the works layer), and P1's open
reading (what the units and fog layers cost per step now that P3 took the
other five to under a millisecond — measure first). Same fidelity gate,
same sacrifices paragraph, core tests only.


**(zzzz) Fog of war under the painted look — RULED: shadowed** (the user,
2026-09-14, after the four-way study at `terrain-study.html?review=fog`:
*"i actually like the look of shadowed the most. i'll let you know when the
repo is free to add that in."*). Remembered cells keep their full pigment and
geometry and sit in shadow — the sun term scaled by `paintedFog.shadowedSun`
(0.35) with a slight cool shift (`shadowedCool` 0.22, `shadowedShade` 0.88) —
the fill unchanged; uncharted cells stay the chart table (the paper plane at
ground datum receiving the lit relief's shadows, ruled hexes, the sea wash);
the light edge soft over `sunFalloff` (0.5 hex) with the ink edge hard; the
reveal eases the sun up over `revealMs` (300). **Waits for the repo**: the
study lives on branch `fog-study` (worktree `.claude/worktrees/fog-study`,
served on :5241), built on a snapshot of the other agent's uncommitted
renderer redesign; it lands only once that redesign is committed and the
two are reconciled — the drawn and bleed treatments are deleted at landing
(the drawn's hatching and the bleed's block are fenced so they lift out
clean; the toggle and knobs go with them), `treatment` stops being a knob,
and `docs/plans/painted-fog-study.md` becomes the record. Two things to
carry: the **paper takes the sun's shadow but not its colour** (under golden
hour it read peach — the user saw it), and the audit's finding that any fog
texel change today forces a full shadow rebake and five layer rebuilds
(`docs/plans/painted-performance-audit.md`, finding 2) is the first thing to
fix beside it, or the soft edge and the reveal will stutter every march.


**(yyyy) The new-game flow in three screens — RULED, L7** (the user,
2026-09-14: *"the three screen flow is great, please fold those in too"*;
the spec is the artifact "Magister Ludi — New Game Flow", its first three
tabs, redrawn in `mockups/new-game-flow.html` when L7 lands). Today the
landing is one leaf: the poster masthead, the map card and the seat card,
with Continue and Load in the map card's foot. **L7 builds** three screens,
all screen states of the one page as the landing is today (nothing routes):
**(1) the title** — the poster masthead at full size, once, and under it two
cards on its edges: the menu (Continue with the newest save named on the
button and hidden when there is none · New game · Load a game · Multiplayer
greyed with "coming after the playable core" · a rule · Compendium ·
Settings) and the recent-worlds shelf (named saves and the autosave, newest
first, each row naming the figure, the seed, the turn and when — a row loads
it; the shelf reads `savesPanel.ts`'s own list); keyboard: Enter continues,
N new, L load, ? the book. **(2) new game, step one** — the mode as a
segmented switch at the top (Single player · Hot-seat · Online greyed),
then the map card exactly as built (seed + Random, size, the seats stepper,
the opponent row at two seats, the tutorial check; the hot-seat checkbox
becomes the switch) — the rows the mockup shows and the game does not have
(rivals · pace · the wild · difficulty) are **not built**, no greyed
placeholders — a summary strip in mono under the card ("standard · 6 seats
· seed 1"), Back to the title, and **Choose your civ →**. The masthead does
not repeat here; a small mono breadcrumb ("new game · step one of two")
stands in. **(3) choose your civ, step two** — the roster as the four-line
faces `leaderSelect.ts` already builds, No leader first and default,
**Random** last (dealt by the seed through `hash3`, the cast's own hash),
and beside the roster a detail card for the chosen figure: a portrait plate
slot in the figure's two inks (`artPlate`-style, the painting arrives
later), the name and identity line (▢ `family`/identity is still not a
field; print the two inks' names and nothing invented), the two abilities
through the describers, the unit and building each with the age that opens
it, the colour chips, the first cities, and **Begin as X** (Begin for no
leader). Back returns to step one with its values kept. `currentConfig`
reads the same controls it reads today; the config is byte-identical for
the same choices. Every existing pin on the landing (`leaderScreens`,
`gameSetup`, `screenLifecycle`, `seatRoster`, the tutorial) is reworked,
never dropped; new pins: the three screens are one `#landing` with a
`data-step`, Continue hides without a save and names the newest with one,
the shelf lists saves newest first and loads on click, the keys, the
segmented switch writes `hotSeat`, Random deals by the seed and the same
seed deals the same figure, Back keeps the seed, Begin's label follows the
pick, and a raw `[[` nowhere. `docs/README.md`'s surfaces section follows.
**L7 built** (2026-09-14; on the gate, landing with the great-people data
fix): `src/ui/landingFlow.ts` (the step walk, the breadcrumb table, the
summary strip, one guarded document key handler with two refusals — a text
control keeps every key, a button only Enter/Space); `savesPanel.ts` gained
`recentWorlds` and `relativeWhen`; the title's menu and shelf, the world's
switch and summary, the civ's roster with Random dealt by `hash3` and the
detail card; every control id kept and `currentConfig` unchanged; the book
opened from the title lifted above the landing (z 60); a pre-existing bug
found — `hidden` on a landing row was a no-op under the card's `display`
rules (the Opponent row had shown at every count) — fixed with a `[hidden]`
rule and a cascade pin. Verified on screen through the headless harness
(`scratchpad/pw/flow.mjs`). Twenty-one pins in `test/ui/landingFlow.test.ts`.


One paragraph a question, in the words the state of the tree makes them now.
The letter is the item the question came out of; the item's full history is in
`docs/history/flags-log.md`.

### Balance figures the user has not yet set

- **(nnn) · (hhh) The wager's bars, and the bead threshold.** Every bar in
  `docs/wager.md`'s deck is a bench figure, not the user's. Two — The Academies
  and The Contented Realm — were already cut well below the bench by ruling; the
  other twenty-two stand as measured. `rules.threshold` is **7**, two-thirds of a
  two-seat bench reading, and is likewise awaiting the user's own figure. The
  doc's table is sync-tested, so data and doc move together.
- **(ttt) The strength ladder's leftovers.** Three things the U9 pass left for a
  ruling: the `armyStrength` wager bars (375 · 1200 · 2500) that rode the ladder
  ×2.5; **the naval triangle now kills in one blow** — a light hull on a gun deck
  is a 10-point gap plus the two ±10 naval lines, which is a kill, and the lines
  at ×1.5 instead of ×2 is the lever if that is too sharp; and a **cost
  inversion** — the Legionary (40 strength, 54⚙, column 6) is stronger *and*
  cheaper than the Horseman (38, 101⚙, column 7), a column artefact.
- **(ppp) The waterline's three percentages.** `landRangedVsShipPercent`,
  `landSiegeVsShipPercent` and `embarkedCounterPercent` are first cuts. Beside
  them: the taking of a town is a melee kill on the **garrison** beat, and
  whether the user meant the **walls** beat too is unanswered.
- **(kkk) The Assize Court's relief.** Crowding is gone and a town's demand is
  linear in its citizens; the Court forgives a share of that demand. Fifteen per
  cent of the whole citizen line is deliberately more than fifteen per cent of a
  surcharge was — the figure is the user's to retune.
- **(hhh) The renown ladder, and the one-city pace.** The ladder is
  `floor(75 + 225n + n^2.8)`; whether halving the arrivals was enough or the step
  goes again is the user's call. Beside it: a one-city empire reaches the Opus
  around turn 4800 on the harness, and whether that is the pacing wanted has
  never been answered.
- **(qqq) · (xxx) The baseline the balance pass reads.** The tech ladder and the
  happiness figures were fitted while the retired deeds were still injecting
  yields; the wagers now carry that weight alone, and a wager pays beads, not
  yields. Any balance pass starts from the new baseline, not the fitted one.

### The map and the starts

- **(rrrr) · (tttt) Spacing, and a crowded roster.** Starts are
  `spacingFactor` 0.55 × √land, clamped to a floor of 10 and a ceiling of 20.
  The floor is ruled for **six** seats; what a **twelve**-seat standard game
  should do — relax the floor with a report, or refuse the count in the stepper —
  is open. `spacingFactor` itself is the lever if the user wants standard at 16
  rather than 20.
- **(tttt) Duel's river quota fell to half.** `rivers.minLength` 4 → 5 alone
  did it (isolated per knob): on 386 land tiles many traces reach the sea in
  four edges, and duel is under `pitLakeMinTiles` so it has no basin to flood.
  Standard, large, huge and giant fill their quotas. If duel should stay
  riverine the knob is a per-size `minLength` or letting duel pool.
- **(cccc) The luxury guarantee's fallthrough.** A leader's base luxury guarantee
  was tightened to hand-or-nothing, its whole-table fallthrough removed. If a
  seed sweep shows that starves a start, the fallthrough comes back.

### Leaders

- **(dddd) · (jjjj) The rows `data/leaders.json` does not carry.** There is no
  `family` or `spectrum` field, so the new-game screen's family line and spectrum
  bar print nothing and the mockup's two lines are absent. A data decision.
- **(xxxx) The leaders' second cut — RULED, L6** (the user, 2026-09-11: *"lets
  implement these. Fold it into the existing UI and axe the leader draft
  mechanic. I'm not sure what to do with the leader menu, we still need to
  give players a way to see what their civ does."*). The spec is
  `docs/leaders.md` "The second cut — fixed identity": a figure is **two
  abilities, a unique unit, a unique building** plus colours, cities, start
  bias and charge; **thirteen figures** (the six built, remapped; Joan of Arc,
  Mansa Musa, Zheng He, Nezahualcoyotl, Hypatia, Hildegard of Bingen, Ibn
  Battuta new). **L6a — the sim and the data**: `LeaderDef` reshaped
  (`abilities: CardEffect[][2]`, `unit`, `building`, the rest as today);
  the abilities are the seat's held effects from `newGame` (the bonus's
  seam, widened to two); a unique's row is `unlockedByLeader` and opens for
  the figure's seat **through the tech gate every row has** — no age
  machinery; `Player.leaderPicks`/`leaderOffer`, `chooseLeaderCard`, the
  `leaderDraft` blocker, the `leaders` phase, `leaderCardHome`/the deck
  types and `src/ai/leader.ts` **retire** (the v113 changelog rewritten to
  the second cut; schema stays 115 — nothing landed); seven new unit rows
  and seven new building rows (sizes, columns, silhouettes/model classes,
  Compendium clauses through the describers) and the six benched rows kept
  with `unlockedByLeader` and no figure (a bench); the seven new figures'
  **colours, cities and start biases drafted into the doc's three tables by
  the agent** (the doc is the spec; the user retunes; sync-tested); the
  first-cut deck tables and their sync test removed with the deck. New
  shapes, **build if small, else defer-and-annotate**: Joan's soldiers
  bought with faith in one building (`BuildingDef.faithBuysMilitary`, read
  in `purchase.ts` beside `faithBuysWonders`); the Treasure Ship's second
  passenger (the escort clause, per row); the Scriptorium's doubled belief
  effects in its city (a city-scoped amplifier on follower/founder lines);
  the Canoness's production lump on proclamation (a rider on the proclaim
  occasion — add the occasion if absent); Ibn Battuta's **re-roll** (a new
  command `rerollOffer {playerId, kind}` redrawing an Order, doctrine,
  government or great-person offer once from the seat's own pool, never a
  belief; a `Player` stamp per offer so it is once per draft; bots ignore
  it for now); the caravan's `+3 gold on its routes` and `cannot be
  plundered` scoped to one trader row (route rider and rule by `class`).
  **L6b — the screens**, on L6a: the landing face shows the four lines
  (abilities through the describers, the unit and building named with the
  tech that opens each); the draft sheet and its door go; **the leader
  sheet stays as "your civ"** — the four lines with what each ability pays
  this turn from the ledger's own lines, the uniques with their opening
  tech and a Compendium ref, the cities in order, the pair of inks; the
  Compendium's leader shelf lists the same; the spectator names the figure;
  the mockup redrawn to four lines. Pins: every figure's abilities are live
  from turn one; a unique opens for its figure's seat at its tech and for
  no other seat; the draft command is refused as unknown; a config naming
  a figure replays; the doc tables ↔ data; the re-roll redraws once and is
  refused twice; the caravan pays and is not plundered.
  **L6a built** (2026-09-12, held `cb40685`): `LeaderDef {abilities[2],
  unit, building, colors, cities, startBias}`; a unique opens through two
  questions — the seat's sheet names the row AND its column is reached
  (`columnReached`, since no node names these rows); everything of the
  first cut retired, `src/sim/leaders.ts` and `src/ai/leader.ts` deleted,
  the v113 paragraph rewritten, schema stays 115 and a figure config
  replays byte for byte. Three sheet keys renamed for id collisions with
  great people (`zhengHeOfMing`, `hypatiaOfAlexandria`,
  `ibnBattutaOfTangier`; names unchanged) — ▢ the user may prefer to
  promote those three out of the great-people roster instead. New:
  `UnitDef.effects` — a row's own rules ride the row and fold into its
  figure's law (this also rescued seven first-cut unit rules the deck's
  deletion would have destroyed). **Built shapes**: soldiers bought with
  faith (`faithPurchases: 'military'`, a third word on the seam); the
  Rihla's re-roll folded into the EXISTING `rerollOffer` command (an
  `ActionRuleId rerollOffers` waives the first asking per hand, never a
  belief, never a government); the caravan's +3 gold and unplunderability
  scoped to its row, and `caravanTypeFor` so his seat fields Rihla
  caravans; the Tetzcotzinco's whole-yield percent; the Museion's per-
  great-person science; the Funduq's lifted site. **Deferred on the row**:
  the Treasure Ship's second passenger, the Scriptorium's doubled beliefs,
  the Canoness's production lump (no `proclaim` occasion), Zheng He's
  first-contact lump, the Dockyard's +1 movement for ships built there;
  the Sankore's rate is a 25% share with a note. The seven figures'
  colours, cities and biases are in `docs/leaders.md`'s tables (the
  user's to retune); two new wants `coastalWithin`, `lakeWithin`. The
  tree did not typecheck at that head on purpose — six UI files read the
  retired types. **L6b built** (2026-09-12): the landing face is four lines
  (two rules through the describers, the unit and the building each named
  with what opens it — today every unique prints the age of its own
  column, since no node names one); `leaderDraftSheet.ts`, its overlay,
  CSS, wiring, the blocker arm and the `TurnBlocker` member are gone
  (the bot's dead `leaderDraft` arm with them); **the leader sheet is
  "Your Civ"** — both rules with the ledger's own lines under each, both
  uniques with `isUnlocked`'s answer and a Compendium ref ("Not yet — it
  comes with Æra IV"), the cities in order with the founded ones inked,
  the pair of inks; a plain seat gets one sentence; the dock's fifth door
  lost its waiting dot; the mockup redrawn to two tabs. Twenty-five pins.
  Whole tree typechecks; `test/ui` 77 files green. The full gate then
  failed two slow sweeps for one cause: both seated *every* figure — six
  became thirteen — and thirteen seats cannot hold a floor of ten. **Re-
  aimed at the product's six-seat cast**: `castFor(seed)` in
  `test/mapgen/leaderCriteria.ts` — Akhenaten every board (the (uuuu)
  reading is his), the other five a window rotated through the twelve so
  each sits ten of twenty-four boards; rates are shares of seatings.
  Floor held (min 14, median 16, none let down). **Shares worth the
  user's eye**: Mansa Musa's arid start 30% (40% unbiased — dry country
  is the ground a standard board grows least and refuses most, and a
  one-want figure is served late on the ladder), Zheng He's coast 50%
  (unmoved by the bias, same reason), Hildegard's river 70%; every other
  criterion 90–100%. `refitSlots` has no callers now (the draft was its
  only one) — docblock says so, kept whole. `docs/mapgen.md`'s rates
  table follows the new shares.
- **(qqqq) Whose movement the row means.** A leader row reading "military units
  regain all movement" is implemented as `isCombatant`; mounted-only would be a
  rule change.

### Religion and great people

- **(qqqq) The Great Ziggurat's dead rider.** Its `purchaseRider` targets
  `consecrates: true`, which today is the **retired** augur alone — a −25% on
  nothing. Aim it at prophets, or take it off the row.
- **(lll) Names, tiers and one reading.** Two renamed great people and several
  new rows carry proposed names and tiers that are the user's to change. Three
  members of the vocabulary (`sightedCities`, `bankedGold`, `strongerTarget`) are
  now read by no row at all.
- **(lll) The trader that cannot be plundered.** `tradersUnplunderable` is read as
  the **plunder** seam — a blow on a laden cart neither plunders nor harms it. If
  "cannot be pillaged" meant something wider, say so.

### Statecraft, cards and the Compendium

- **(dddd) Two shapes the vocabulary lacks.** A **scoped authority-cost** line
  ("cities of kind X cost one fewer authority", three cards want it) and a
  **per-puppet count**. Both are deferred-and-annotated today; building either is
  a design decision.
- **(lll) · (dddd) What the Compendium shows of retired and boon-only rows.** It
  lists retired great people and the forty-seven retired Orders while hiding
  retired buildings — one ruling covers all three. Separately, a pure-boon
  leader card's Compendium entry prints its effects only, where the draft sheet
  composes the lump.
- **(www) The queue floor's edge.** A command that would shorten a works list
  below The Vizier's Hall's floor is refused, because a strict floor deadlocks an
  emptied town — the shape of that refusal is flagged rather than ruled.

### Trade

- **(iii) A route needs a slot, not a Trader.** Currency (the Market) therefore
  gates trade in practice. Whether a technology should open routes in its own
  right is the user's call.
- **(uuu) A sea empire's route count.** With the Harbour and the Shipyard
  slot-less and slots coming from the Market and the Caravanserai by size, a wide
  and thin sea empire runs very few routes — the sea build's identity is thinner
  than it reads.
- **(iii) The idle-trader prompt can offer nothing.** A seat whose only partners
  are out of range or unseen is prompted and finds the sheet empty. The prompt is
  passable; the departure is deliberate (the cheap half of the gate) rather than
  paid for with a pathfind per press.

### The tree, and rows left mid-air

- **(uuu) The Toolmakers' Charter.** It retired when the Smithy moved into Bronze
  Panoply. Re-aim it or leave it retired.
- **(uuu) The Forge's name.** Steel's Forge keeps its name; the Foundry rename
  was only ever to free the word, and the user may still want it.
- **(uuu) The Lighthouse's gold.** It kept its base two gold **beside** the new
  two food; whether the mark meant *instead* is unanswered.
- **(vvv) The Saddle's parents, and the armoured horse's node.** The Saddle sits
  in Æra II with recommended prereqs (Husbandry + Bronzeworking); the armoured
  mounted row and the War Elephant sit at a recommended Iron Working. The lanes
  are the user's chart, so both placements want confirming.

### The bot

- **(sss) The opening build.** `openingScout`'s third clause has always declined,
  so the "scout first" ruling was never actually in force. `military.scoutCap` is
  3 and the seat now stops at its dial. Whether a first build should be
  hard-coded at all is the user's.
- **(www) The two strand weights.** `research.strandWeight` and
  `puppet.strandWeight` are both 0.35 — what a switch is charged for the progress
  it strands. An arena sweep of the pair is owed.
- **(xxx) What the orders pass actually moved.** The Merchant Scholars / Martial
  Law swap and the four "keep" rows are the likely movers in the t100 readings;
  only a playtest reads it.

### Presentation and small debts

- **(rrr) The two families.** `docs/playstyles.md` is open and every ▢ in it is
  the user's, during their balance pass. Nothing in it flies until marked.
- The Compendium does not walk `data/wagers.json`, and the census has no
  Compendium shelf. Two small passes.
- **(nnn) Plainer wager names** are proposed in `docs/wager.md`'s Notes column
  (Bread and Iron → *Full Fields and a Standing Army*, The Six Voices → *The
  Whole Yield*, …); the names in the data are unchanged. Beside them, The
  Patronage's note says "counted from the age's deal" where the other flow rows
  say "added up over the age" — the same thing, worded differently.
- **(nnnn) `lobby.ts`'s `MAX_SEATS`** is still the rules' figure rather than the
  stepper's. They agree at twelve today.
- **(zzz) · (yyy) Replay safety of the U9 figures.** Schema 109 already says a
  v108 log does not replay; whether the exact strength figures want a bump of
  their own is the user's (the recommendation is no — U9 has not been played).

## B. Deferred halves on the rows (regenerated from data)

Each waits on the named thing; the prose on the row is player-plain and is
the source. Regenerate with the scratchpad dump after any data pass. Your
ruling 2026-09-04 stands: every deferral stays; anything relying on a
removed system was re-cut with the levelling axe.

**Orders** — Triumphs (renown grant: a windfall's grants can't reach the
renown ladder) · Sanctuary (sacking doesn't exist; retired) · The Escorted
Roads (route safety is placeless) · The Dry Docks (heal-in-port is a hex
rule) · The Wolf-Standard (a camp's bounty has one destination) · The Far
Charts' second half (route reach off sightings is a `trade.ts` rule) · The
Tide-Reckoning (route mode unreadable) · the late-pool strikes (King's
Road's roads, Siege Train's adjacency, Patrons'/Guild Compact's/
Manufactories' family renown, Court Astronomers' wonder bounty, The
Consistory's rite duration, Forced March's penalty, Admiralty's embarked
defence, The Salon's renown price, The Silk Exchange's imported luxuries,
The Inquisition's temple-less penalty, The Magister's Court's second charge).

**Doctrines** — The Founders' Road (amphitheatre swap) · Mountain Hold
(radius 2) · The Burning Way (chopped-hex memory) · Religious Mandate (war,
conversion immunity, bead bonus — parked tier 0) · The Academy (faith-bought
scholar drafts) · The Sea Charter's founded-with-Harbour half · The
Renaissance Court's stronger-legacies half · Absolutism's longer-seal half ·
Blitz (retired to proposed — no stock half) · The Philosopher's Stone's
Distillery half · The Closed Realm (both — parked tier 0) · The
Horse-Tribes' flat-ground and stable halves.

**Governments** — The Curia (+3🕯 per Cathedral).

**Techs** — Epic Poetry (verse sized by the fallen piece) · Kingship (the
King List needs founding turns) · Paper Money (the Bourse spends gold) ·
Empire-Building (capital-mirror hammers) · Colonial Charters
(distance-priced authority) · Castellany (anti-ranged defence line) ·
Fortification (walls that mend).

**Resources** — Ivory (war elephants; hammers toward a category) · Lapis
(renown ruling).

**Wonders/buildings** — Terracotta Army (born strength) · Statue of Zeus
(+15% vs cities) · Notre-Dame (Cathedral culture) · Forbidden City (an
Order slot) · Alhambra (born fortify bonus) · Water Clock (the chime
cadence) · Shipyard (ship-only discount) · Printing House (routes paying
the destination) · Observatory's mountain sight clause · Bank
(routes-ending-here count) · The Cistern's fields half (a building waters
its town, not its hexes) · **The Magnum Opus (the culture pillar)**.

**Great people** — Sin-lēqi-unninni (Hall of Deeds is gone) · Leonardo
(project halving) · Mimar Sinan (cathedral discount) · Yi Sun-sin (naval
strength) · Dinocrates (a wonder-occasion legacy).

**Beliefs** — Holy Order (faith-bought fighting order) · Theocratic Mandate
(claims on followers) · The Promised Land (faith at a founding is a third
way to press).

**Numbers to tune (v55)** — Stele of Laws (50⚙, worse per hammer than the
Monument) · Stone Walls (55⚙) · Workshop (net −1 late vs the old renewal
path) · Floating Gardens (+1🌾+1💰; the lake half waits on lakes being
standable — a movement ruling; pit lakes now exist on big maps).

## C. Open threads

### The tedium thread (2026-09-06, the user's overriding impression of the first playthrough)

"Many of the mechanics felt tedious — so many buildings with similar effects;
I never wanted to invest in my chapel because I was so far ahead and didn't
want to waste time paying for augurs and using them in my cities. I couldn't
notice where the surveyable mines were in my territory." Three threads, no
rulings yet:

- **Buildings**: too many rows that are a flat with a different name. The
  balance turn's building trim is the wrong tool for this — the fix is
  *fewer* buildings, each a shape (a per-citizen line, a percentage, a
  district-like condition), with the flats folded into cards. Proposal owed:
  a cut list per age, with what each surviving building is *for*.
- **Augurs and rites**: a unit bought with faith, walked to a town, told to
  perform a timed rite — value per click too low, and worthless when ahead.
  Candidate shapes: rites become a city verb paid in faith (no unit; the
  Chapel is the door), or the augur folds into the prophet and rites into
  consecrations/beliefs (passive faith). The Chapel then has to be *for*
  something the leader still wants.
- **Veins**: the surveyable hills are invisible — nothing marks a hex that
  `prospect` would answer. Candidate: the lens (or the worker's reachable
  highlight) marks prospectable hills once the tech is held; or a survey is
  automatic when a worker rests on the hex. Small, and a UI ruling.
- **Bigger, rarer choices; cards that combo** (2026-09-06, the user): "I
  ended up with generically strong orders across the board, it didn't feel
  like the cards had synergy with each other… the faith-oriented build
  didn't make me really change how I played… I almost feel like we need to
  include a proportion of cards that don't really do much on their own, but
  combo nicely with other cards." Direction, not yet numbers: the deck gets
  **engines** (weak alone, read other cards by tag) and **payoffs** (scale
  with what is slotted beside them) beside a smaller share of standalone
  flats; a path (faith, war, trade, growth) has to be a different *engine*
  for the primary yields, not a side dish. `docs/history/fewer-things.md` — DRAFTED,
  awaiting your markup: the choice-size ladder, 38 → 19 buildings per age
  with a clause each, the augur options (recommends A split by act: rites a
  city verb, the augur a rare consecrator), the engine/payoff/standalone
  shares (25/30/45 — standalones are the fuel), one required new shape
  (`slottedOrdersOfLine` — the twelve `CardLine`s already on every row,
  switched on as a readable tag), and the finding that supersedes
  `cards-pass-2.md` §E.3: the draft cadence is NOT the problem (20 drafts by
  t92 on your own culture curve) — fewer, bigger drafts (`costExponent`
  2.25 → 2.8 with chairs down a quarter) is the coupled proposal. Largest
  bot debt: the draft plan prices cards alone, so it can never draft an
  engine — a marginal reading `V(deck ∪ card) − V(deck)` is the fix.
  **Rulings from the markup (2026-09-06)** — `docs/history/fewer-things.md` §7:
  the engine shapes are the user's five (amplifier by voice over card yields;
  building-yield percent by category; a "yields X" tile test; a periodic
  occasion with its own period-shortener; the slot-position reader — **slots
  are ordered as drawn, the topmost economic slot is the first**); lines stay
  drawn marks with three readable (War, Faith, Trade); **an unconfirmed card
  in a slot shows no yields — Confirm locks it and the aggregate fires**
  (the count-up is the scoring moment); **faith replaces the Magister's
  dice** — the dice go entirely, a faith reroll of a draft costs by age and
  by rerolls so far, printed as the rising price it is; the prophet's
  empire-wide rite is one of the five city rites cast everywhere; the
  apostle and a relic (faith per turn, once per cathedral) are faith's
  "magisterial supplement" ideas, open; buildings keep prerequisite chains.
  **Third pass (2026-09-06)** — every open item answered, folded into
  `docs/history/fewer-things.md` (§6 is the record): all twelve lines readable;
  cadence 2.8 and chairs down a quarter incl. Gov IV/V; ten chains; the
  Chapel pays culture on a rite (no gate — the tree is the only gate); the Cathedral keeps its roll; Court Augurs
  renamed to pay every city with an active rite; grants ignore chains; the
  faith ladder shaped like the augur's old prices; reroll from 35 faith at
  a slight exponent, prophets free; the apostle's third act is the relic;
  the base beaker halves and science moves into orders (the next playtest
  calibrates); three projects (production → gold / science / culture);
  veins marked, with hidden unique minerals. **Still open: the rites' faith
  price and per-city seal** (a default is proposed there).
  `docs/history/tech-gifts.md` — MARKED UP and folded (2026-09-06): **unique
  buildings, once per empire, as each age's anchor** (Heroic Epic · Imperial
  Throne · High Temple · Forum · the Caravanserai returned as the route hub;
  priced at half a wonder of the age; effects city-scoped bar the Throne's
  authority); the nodes' own gifts as the user wrote them (Movable Type's
  connected-city percents, Machinery's roads at a fifth, The Silk Road's
  endpoint luxuries, Horology's two periodic figures — "bursts are strong");
  the apostle at Theology; eight small shapes beside fewer-things' ten.
  `docs/history/orders-pass-3.md` — MARKED UP (2026-09-06), folded in its §9: the
  grammar is **put yields on a thing, then multiply the thing** (routes,
  Markets, the capital, great works, faith buildings — multipliers late,
  rare, applied last); **line readers withdrawn** for Orders (slot-flavour
  counts stay — CONFIRMED; `CardLine` is a drawn mark only); amplifiers stack additively; early pools
  lean standalone; periodic conversions (science↔faith↔culture, gold→science)
  as bursts; the cheer rows kept and the clamp left as is until the next playtest; the shrine engine tallies faith rerolls;
  four Gov V "just win now" bead Orders. All four questions in §9 answered. And
  `docs/deprecated/veins.md` — **SHELVED on your word (2026-09-06)**: the layer was
  unreachable for most of a game (its gate an Æra IV node) and a survey is
  the small frequent click this pass removes. `veins.share` is 0 (the last
  mapgen pass — every seed's ground stays bit-identical); the verb stays
  greyed by the tree; Geomancy keeps its mine line. In the drawer: the rare
  minerals as tech-revealed surface luxuries, no verb, when wanted.

- **Statecraft-close bug** — your deterministic recipe (discovery → culture
  boon → mid-turn draft → slot → dead ×) awaits confirmation on current
  main plus the console/elementsFromPoint probe.
- **Bot honesty — RULED into context**: the bot is not a balance baseline
  until significantly improved; playtests are the source of truth. The
  arena (`arena.html`) and the grid search (`scripts/gridSearch.ts`) are the
  instruments; the OFAT baseline needs re-running after the playthrough's
  tunings, on real seeds.
- **Bot debts, written down in docblocks** — a luxury's signature, the
  citadel's ring and hypothetical percents unpriced; a camp on
  charted-but-left ground over-counted; a wounded piece deep in enemy
  fields does not retreat; purchases don't read the unit mix; warscore
  wants a loss register (schema); the route reading under-reads a caravan
  (`score.caravanScale` 3 is the stand-in — the road's march and the
  destination's growth are the missing terms); naval is a hard null; the
  war economy's baselines sit outside the currency; the bot's culture plan
  prices drafts but a pass never conditions on the hand it just saw.
- **The opening build order, yours** (was `docs/flags.md`, folded here
  2026-09-07 by batch H4 — two lines are a flag, not a doc): *"ai needs to
  prioritize early scouts"* and *"my general build order is scout settler
  settler worker, that might not be optimal but first build being a scout
  should be hard-coded."* Unbuilt: nothing in `src/ai/` hard-codes a first
  build.
- **Late-game cost** — batch 9 in flight (above); if your game's End Turn
  drags past ~t100 on standard, say so and it jumps the queue.
- **Pamphlet shots: 3 outstanding** — move-attack, worker-improve,
  diplomacy-with-a-met-rival need a riper save; captions meanwhile.
- **Closed by your marginalia, for the record**: mid-peace expulsion (not
  now) · barbarian red rim (keep) · 4.5× declare (tune in playtest) ·
  project-headed towns (Civ V behaviour, confirmed) · authority roominess
  (defer to playtest) · camera easing (not needed; pan lock shipped) ·
  the seal lengthening (vetoed — slot-in/out is skill expression).
- **Playtest questions live** — the seven-line log: turn of each draft, the
  first pass and why, when slots first feel contested, the turn the wild
  stops mattering, when each age turns, beads per age, any stamp that
  surprised you.

## After rendering pass four: banners, trees, and a fifth look (2026-11-18)

Rulings by the user, 2026-11-18.

- **Town banners get their own layers.** The user: "ok great, lets make the
  banner change." Add `will-change: transform` to `.city-banner` in
  `src/style.css`. The fourth pass measured 18 ms of graphics time a frame
  for the banner repaint at the farthest zoom, and 0.4 ms with the line.
  Condition: a picture check at three zooms. If the banner text looks softer,
  drop the line and report.
- **Simpler trees sooner is deferred.** The user: "The trees look way too
  simplified, lets defer for now." `painted.lod.nearPixels/farPixels` stay at
  25/29.
- **A fifth look for more speed.** The user: "any other graphics headroom
  available? maybe we can check the rendering pipeline or any of the
  animations". This is a survey: read the pipeline and the animations, measure,
  and propose. Build only changes that keep the picture pixel for pixel. Every
  picture-changing idea comes back as a proposal with before and after
  pictures. The report goes in `docs/plans/render-performance-2026-11-16.md`
  as "Fifth pass".

## BP16 stage B as landed: the order differs from the ruling (2026-11-18)

- The ruled order put research, diplomacy, the council, spending and
  housekeeping before the units. With that order, production at turn 100 fell
  26% on five seeds.
- The landed order is: diplomacy and spending, then the unit and town loop,
  then research, the council and housekeeping. `docs/bot-priorities.md`, "The
  order of a sitting", is the reference.
- The gain is about 1% of a turn. The user has been told and has not yet
  confirmed the order.
- Open: the likely cause of the 26% drop is that some context memos keep the
  value their first reader leaves, so the order of the arms changes prices.
  Not proven. A fix waits for the user's answer, and so does stage C.

## Rendering: baked ground paint and a scroll cache (2026-11-18)

Rulings by the user, 2026-11-18. Both are built after the fifth pass reports
its measurements (the small-triangle test and the scroll cache estimate).

- **Bake the ground's paint into a texture.** The user: "for #1 we should
  definitely be baking the texture laid over the mesh." Today the paint is
  vertex colours (`vertexColors: true` in `paintedBoard.js`), so a coarser mesh
  loses paint. Bake the paint once, then let the ground mesh get coarser at far
  zooms with the same colours.
- **Scroll cache.** The camera has a fixed angle and no perspective, so the
  static ground only slides during a pan. Draw it once into a picture larger
  than the screen and move that picture.
  - Trees: "trees freeze while the camera moves sounds good to me." Trees go in
    the cache; sway stops during a pan and starts again at rest.
  - Water: "same approach for water is cool by me."
  - Fog, borders, improvements and towns change on events; each change draws
    the cache again.
  - Zoom: scale the cached picture while the zoom moves, then draw it sharp at
    rest (proposed to the user, not yet confirmed).
- **The check of frames that need no drawing** (the user: "do the #7 check") is
  question 2 of the fifth pass.

## Bots after BP16 stage B (2026-11-18)

The user, 2026-11-18: "you're good to go with your recommendation for the bots
optimization." The recommendation was:

1. The landed order of a sitting stands.
2. **BP16b-fix: find and fix the order fault.** Some context memos seem to keep
   the value their first reader leaves, so the order of the arms changes prices
   (production fell 26% in one order). Prove the cause, then make each memo
   give the same value whoever reads first. Pins may be cut once.
3. **Then stage C: parallel bots from a frozen copy of the board.** Each bot
   decides from the board as it stood at the start of the turn's bot step, in
   its own worker. Results change once. This replaces the earlier "pins
   identical" condition, which stage B showed is not reachable.

## Age turn-over: a missing plate, the abacus motion, and a faster clock (2026-11-18)

The user, 2026-11-18, from a game on the play server at about turn 70: "no, i
didnt see it during the world's age turns over. I also dont see a new abacus
animation (it uses the 2d abacus animation, when ideally it should be the 3D
one)."

- **Fault: the age plate did not show** when the world's age turned over.
  Find the cause before any fix.
- **The age turn-over's abacus motion must use the 3D abacus**, not the 2D one.
- **The clock turns over sooner.** The user: "The age rollover should probably
  be more aggressive too, once any player has reached age 3, or if half the
  players have reached age 2, it should trigger the countdown for age
  roll-over." Reading taken (to confirm with the user): the countdown that
  closes age N starts when any living seat has reached age N+2, or when at
  least half of the living seats have reached age N+1. This replaces the
  floored mean in `worldAge` (`src/sim/worldClock.ts`). The countdown length
  (`rules.wager.countdown`) stays. Built after the bot order fault batch lands,
  because both cut the digest pins.
- **A styling pass for the 3D abacus** is scheduled (the user: "Could you also
  schedule a styling pass for the 3d abacus?"). Design options first, with
  pictures.

## Rendering focus: the ground paint texture (2026-11-18)

The user: "Let's defer the zoom and scroll cache for now, and focus on the
ground paint texture, i have a feeling that should speed things up
considerably." The scroll cache and its zoom handling are deferred. The baked
ground paint, with a coarser ground mesh at far zooms, is the next rendering
build. It starts when the fifth pass reports.

## Age turn-over: landed fix and three follow-ups (2026-11-18)

- Landed (`c3341ac8`): every age that opens is reported, so the age plate and
  the wager sheet show at the first turn-over. The bead award sheet shows the
  3D abacus (`BEAD_SHEET_FRAME_3D` in `src/ui/beadModal.ts` is the switch).
- Three follow-ups, proposed to the user and taken as the recommended reading:
  1. A tutorial note must not open on top of the age plate. It waits until the
     plate (and any sheet in the same queue) has closed.
  2. The top bar's age card must not show the new age before the plate has
     announced it. Interface only; `currentWorldAge` in the sim stays.
  3. The bead sheet's line and the Abacus screen say "of 7 beads" while the 3D
     frame draws 13 beads a rod. Make the frame and the words agree.
- Open with the user: up to five pages can show in one hand-over (Triumph
  sheet, bead sheets, age plate, wager sheet, census). Not changed yet.

## After rendering pass five (2026-11-18)

Pass five landed (`a97cd1a0`): banner layers, and no board frames under the
orders screen, the Abacus or the landing page. Its proposals, and the user's
answer, 2026-11-18: "2 3 4 are great, 5 is fine too."

- **Ruled, to build as one small batch:**
  - 2: no board motion under the star chart;
  - 3: the red "decision waiting" dot and the research bar's nudge animate by
    transform and opacity, not `box-shadow`, with the same look;
  - 4: layers for the Buy Tiles price tags and the faith plates, with the
    banner picture check repeated;
  - 5: no board motion under the parchment sheets.
- **Open:** 1, a canvas at pixel ratio 1 while the camera moves (28% to 35% off
  a pan frame, softer while moving). The user has not answered.
- **The ground paint texture** is the next large rendering build. Pass five
  found the cause of the land's cost: the painter cuts every brush patch into
  the mesh (about 1,750 triangles a land hex against about 320 for the hex and
  its hills). Estimate: 7 to 12 ms off a 43 ms frame at the middle zoom. It
  starts with a plan and a small test that measures the real gain.
- The scroll cache stays deferred. WebGL2 cannot copy MSAA samples the way it
  needs.

## BP16b-fix: the order fault, found and not shipped (2026-11-18)

- **Proven.** In two games to turn 100, 3,585 of 405,448 kept memo reads
  (0.9%) differed from a fresh reading, in 30 of 52 memos.
- **It explains only part of the 26%.** With every memo fresh, all five phases
  before the loop still lose production. The landed order of a sitting stands.
- **The exact fix costs 5% to 8% of a late turn** and shows no play change
  clear of chance on five seeds. A smaller fix (2 of 30 memos) costs up to 1.8%
  on one seed and also shows no clear change.
- **Decision (orchestrator, under the user's "you're good to go with your
  recommendation for the bots optimization"): ship neither.** The stale reads
  are a speed trade, now on the record. The patches and the games are in
  `/Users/jacky/code/webciv-baselines/bp16fix/`. The report is in
  `docs/plans/performance-pass-2026-11-06.md`, "BP16b-fix: the order fault".
- Next for the bots: the world clock rule (a small rule batch), then stage C,
  parallel bots from a frozen copy of the board.

## The world clock rule: built, gated, held (2026-11-18)

- Built on branch `worktree-agent-a38585a4eb6b84ad7` at `7847f279`. Gate:
  typecheck, 515 test files (11,959 tests), build and both digests pass.
- **Held, not landed.** It raises the schema to 245, so the user's current game
  would stop loading. It lands when the user says so.
- Measured on five seeds: age II opens about 9 turns sooner and age III about
  26 turns sooner. Age II wagers are kept less often (10 of 30, was 17 of 30);
  that goes to the wager rework. `ai.wager.ageTurns` (32) was measured under
  the old clock and may now be too long.
- Stage C (parallel bots) waits for it, because both cut the digest pins.

## The user's answers, 2026-11-18 (afternoon)

"1 land now 2. yes 3. what colors are they now? 4. could we support both? 5. no
need for now"

1. **The world clock rule lands now.** Landed; schema 245; older saves are
   refused.
2. **Fix the card figures that disagree, with stage 2.** One reading feeds a
   card's pay plate, its chip and the totals, for yields and for the two
   meters. Details in `docs/plans/ui-critique-2026-10-16.md`.
3. Meter colours: the user asked what they are now. Ink, as built, until the
   user says otherwise.
4. **The Council screen supports both** real drag and drop and click then
   click.
5. **No lower resolution while the camera moves**, for now.

## Generic Orders: a candidate set of changes (2026-11-18)

The user: "can you start a fable subagent for suggesting a candidate set of
changes for the generic orders? they're weak at the moment and we havent
givenmuch thought ot them. Aim for cards that would be generally useful for
themes across all decks, please reference the card design skill we drafted."

- A proposal only: candidate changes to the generic Orders (the cards every
  seat can be dealt, whatever its two decks). Nothing is built until the user
  picks.
- The method is the `card-design` skill (`.claude/skills/card-design/`).
- The proposal goes in `docs/plans/generic-orders-proposal-2026-11-18.md`.

## Ground paint texture: build stages 1 and 2 (2026-11-18)

The test measured 13% to 17.5% off a panning frame at the middle and farthest
zoom, no firm gain at the closest, where the picture also goes soft
(`docs/plans/ground-paint-texture-2026-11-18.md`; pictures at
https://claude.ai/artifact/A3qHr7HXdTzcoi8WggmCKV). The user, 2026-11-18, on
the pictures: "icant tell the difference between the before/after so you're
good to proceed."

- **Build stages 1 and 2 of the plan**: the plain, textured land at the middle
  and farthest zoom, in place of the far mesh; today's cut land stays at the
  closest zoom. Behind a switch.
- The test path is on branch `worktree-agent-a61bfcdb3b66ab6f8` (`99744c63`).
- Stage 3 (a coarser plain land) and stage 4 wait for the result.

## The frame of the game: a cabal of magisters from the whole world (2026-11-19)

The user, while reviewing the wonder proposals:

> "lets go with wonders that are not solely european, i want a diverse set
> from other cultures"

> "lets assume the game is set in a fantasy world where all the magisters
> from around the world are playing this game, in some kind of mystical
> cabal"

- The players are magisters from every part of the world, joined in a
  mystical cabal. The frame is fantasy, not Renaissance Europe.
- A wonder, leader, card or name may come from any culture's own tradition of
  hidden knowledge. It does not need to be something Renaissance Europe knew.
- This is a frame for new content (the wonder proposals first, then the design
  pass on leaders and deck polish). It does not order a rewrite of existing
  text.
- Player-facing words stay plain (hard rule 7). The frame changes subjects and
  names, not the register.

## Ground paint texture: use the texture at every zoom (2026-11-19)

The user, after stages 1 and 2 landed: "lets not do the old cut models at
all, lets just use the texture at all zoom levels."

- The plain textured land is drawn at every zoom. The cut land (brush patches
  cut into the mesh) is no longer drawn.
- This is rendering work, so it belongs to Astra under the split of
  2026-11-18 (`docs/plans/astra-handoff-2026-11-18.md`).
- What the build must settle, from the stage 1 and 2 report
  (`docs/plans/ground-paint-texture-2026-11-18.md`, Part 3):
  - **Sharpness up close.** At 32 texels a unit the patch edges match the cut
    land at 100 pixels a hex, are a little soft at 130 and plainly soft at
    160. The closest zoom is about 249 pixels a hex. A sharp closest zoom
    needs a denser texture near the camera, or the user's yes to a softer
    look. Doubling the density over the whole map costs four times the
    memory (about 228 MiB on the standard map) and is over the GPU's texture
    limit on the Giant map, so a whole-map answer does not work there.
  - **What still reads the cut land.** The pointer's pick, unit heights and
    the sun's shadow bake read the cut land today. The report says the plain
    land has the same surface, so they can move to it.
  - **The wait for the bake.** Today the cut land is drawn until the bake ends
    (about 1.5 s on the standard map, 9 s on the Giant map). Without it, the
    board needs something to show in that time.
  - **The switch back** (`painted.groundTexture.enabled: false`) should stay
    until the user has played with the new look.
- Expected gain at the closest zoom, from the measured table: about 8 to 9% of
  a panning frame, plus the memory and load time of the cut land.

## Religion names: short names that sound like a religion (2026-11-19)

The user, on the faith screen mock-up: "could we do a naming pass, lets make
these religion names way shorter. They can be proper nouns that just sound
arcane/cool, or reference obscure religions from history". Then, on the first
list of candidates (`docs/plans/religion-names-2026-11-19.md`): "i like the
direction for the religion names a lot, but i'd prefer if they sounded like
the name of a religion, not a specific god."

- A religion's name is short: one or two words.
- It reads as the name of a religion, a sect, a school or a mystery, not as
  the name of one god or of a place.
- It may be a real, obscure and extinct tradition from any culture, or an
  invented name that sounds like one. No living faith.
- **This replaces part of the ruling of 2026-08-27** ("keep religions fluid /
  not tied to historical world religions", with the code's "never a fixed
  roster"). A fixed list of names is now allowed. The names are still not the
  world religions that people practise.
- Nothing is built until the user has chosen the names.

## Leaders: a more mainstream roster, one for each pair of decks (2026-11-19)

The user, while planning leader portraits: "i might change the people to be
honest. Looking at the current version of the game, i think i want to go with
slightly more mainstream picks, and find leaders who fit thematically some of
the playstyles in the decks." Then, on a list of suggestions by deck pair: "ok,
please do a fable design pass for all the suggestions, i can choose among
them".

- The roster of thirteen leaders is under review. Portraits wait until it is
  settled.
- The direction: leaders that most players know, each a fit for the two decks
  they play. A proposal on the table is one leader for each of the fifteen
  pairs of decks.
- The candidates, by pair (the user chooses among them; nothing is ruled):
  - Dominion + Expansionist: Alexander the Great (today Mithridates VI)
  - Dominion + Commerce: Genghis Khan (no leader today)
  - Dominion + Devotion: Saladin, or Joan of Arc kept (today Modu Chanyu and Joan of Arc)
  - Dominion + Scientific: Mehmed the Conqueror (no leader today)
  - Dominion + Magisterial: Qin Shi Huang, or Augustus (today Emperor Taizong)
  - Expansionist + Commerce: Pachacuti (stays)
  - Expansionist + Devotion: Isabella of Castile (no leader today)
  - Expansionist + Scientific: Nezahualcoyotl (stays)
  - Expansionist + Magisterial: Cyrus the Great (no leader today)
  - Commerce + Devotion: Mansa Musa (stays)
  - Commerce + Scientific: Cleopatra (no leader today)
  - Commerce + Magisterial: Lorenzo de' Medici, or Hatshepsut (today Zheng He)
  - Devotion + Scientific: Harun al-Rashid (today Al-Ma'mun)
  - Devotion + Magisterial: Justinian, or Ashoka (today Akhenaten and Hildegard of Bingen)
  - Scientific + Magisterial: Sejong the Great (today Hypatia)
- A design pass writes each candidate's abilities and pieces for the user to
  mark up. Nothing is built until the user picks.

## A purchased unit appears beside a full city (ruled 2026-11-20, not built)

The user, on the city screen's red line "A Horse Archer already stands in
Aldermarch — move it first": "this red text is unclear. lets change the
behavior - purchased units appear beside the city, but units cannot be
purchased when a city is under siege if a unit is on the city. this should
read 'city cannot purchase without free tiles'".

- Today a city cannot buy a unit while a unit of the same stacking class
  stands on its hex.
- **New rule:** if the city's hex is free for the unit, the unit appears
  there, as today. If it is not, the unit appears on a free hex beside the
  city. The reading for "free" is the rule `canStopOn` already gives, and the
  hex is chosen by a fixed order, never by chance (determinism).
- **Refused only when there is no free hex:** the city's hex is taken and no
  hex beside it is free. A city under siege with a unit on it is the usual
  case. My reading of "under siege": a hex beside the city that an enemy
  holds, or that an enemy's zone covers while the city is besieged
  (`siegeField`), is not free. The builder confirms this reading against the
  code and says so.
- **The sentence:** "This city cannot purchase without free tiles."
- It goes through `purchaseError` and `realiseItem` (`purchase.ts`), so the
  list, the forecast and the reducer agree. The unit arrives through
  `arriveOnTile`. Whether a produced unit (not bought) follows the same rule
  is not ruled; it stays as it is.
- Owner: Astra (a rule in `src/sim`).

## A coastal city owns a coast hex within two hexes (ruled 2026-11-20)

**Ruled:** the user confirmed the narrow form on 2026-11-20 ("confirm all the commerce 5 points"). On 48 starts it raises coastal capitals from 17 to 26. The text below is the proposal as first written.

The user, in the Commerce pass (on dealing sea cards only to seats with a
coast, which the user rejected): "a coastal city should be defined as a city
with access to the coast i.e. controls a coastal tile. that way, you can
settle two tiles from the coast and still build a lighthouse, get coastal
bonuses, settle more flexibily, what do you think?"

- Lighthouse, Harbour, ships and coastal city effects require that this city owns a coast hex at distance one or two. A lake, the open ocean and another city’s territory do not qualify. A change of ownership updates the reading immediately.
- A ship uses the city centre if ships can enter it and there is room. Otherwise it launches on the nearest legal coast hex the city owns. Ties use map index order. A siege prevents an off-centre launch.
- Sea movement, attacks and trade routes still need a physical route and the usual range. Inland city centres do not become ship passages.

## A lumber mill gives +2 production (built)

From the Expansionist pass, change 65. The user had said of forests: "it
feels like it's just better to chop them currently". The pass found that a
chop pays 28 to 46 production in the first two ages and the cleared hex then
farms for as much as a lumber mill yields, so a chop costs nothing later. The
proposal: a lumber mill gives +2 production (from +1). The user: "great". It
is a base rule in the improvement data, for every deck. Owner: Astra.

## Terrace farms require a hill beside a mountain (built)

The user confirmed on 2026-11-20: "i mean only a hill beside a mountain."
The worker checks for both hills and an adjacent mountain on every allowed
terrain. Fresh water alone does not qualify a hill.

## The Open Market discounts Great People (ruled 2026-11-20)

The user confirmed “Discount Great People too”. Calculate the base gold price from the next Great Person’s renown cost at 10 gold per point. Apply The Open Market’s 20% discount using the same price for the offer and the payment. The faith offer keeps its existing price. [Commerce build list](plans/commerce-design-pass-2026-11-20.md#4-ready-for-the-build)

## Merchant Princes waits for recruitment (ruled 2026-11-20)

The user chose “Wait for recruitment to unlock”. Until a player can recruit Great People, Merchant Princes cannot take gold or open an offer. Use the ordinary recruitment ability, which Epic Poetry or a card can grant. The Reliquary shows the reason and the purchase command checks it before spending gold.

## Base science, culture and unit prices (implemented in save version 251)

The user: "I think base science and culture is a bit too strong, i think i
want to nerf the passive science from population, and the base science and
culture buildings that scale off population. Also, i think units are still a
bit too cheap". Then, on the figures proposed: "university should be 6 flat,
but otherwise i agree. leave the tree slow for now. 80% surcharge sounds
good. I think workers and settlers probably need to become more expensive
too."

| Thing | Today | Ruled |
|---|---|---|
| Science for each citizen (`rules.cities.sciencePerPop`) | 0.5 | 0.25 |
| Library | +2 science, +0.5 for each citizen | +3 science, flat |
| University | +0.75 science for each citizen | +6 science, flat |
| Amphitheater | +2 culture, +1 for every 2 citizens | +4 culture, flat |
| A soldier's surcharge (`rules.production.militaryPercent`) | 50 | 80 |

- **Technology prices do not change.** The tree runs slower on purpose
  ("leave the tree slow for now"), so that science is earned from cards,
  great people, wonders and buildings.
- Why: a city of 10 citizens with both buildings made 19.5 science, 17.5 of
  it from the citizen count. Food was the best science yield.
- Rows of a leader or a card that pay science for each citizen (for example
  The Mithridatium) are not in this ruling. List them in the build report.
- Cards and great people that read these buildings ("your Libraries pay
  double") now read the flat figures. Check their arithmetic.
- **Measure before and after** with the bots, on enough seeds to read it
  (science a turn and the turn each age is reached, at turns 50, 100 and
  150; units a seat; the turn of the first settler and the first war).
- Owner: Astra (data rows and two rules).

### Workers and settlers (implemented in save version 251)

The user: "I think workers and settlers probably need to become more
expensive too." They are civilians, so the soldier's surcharge does not
reach them. Today a worker costs 10 and each one built adds 2; a settler
costs 28 and each one built adds 7. Proposed first figures:

| Unit | Today (first, second, third, fourth) | Proposed |
|---|---|---|
| Worker | 10, 12, 14, 16 | base 14 (the `line` size), +4 each: 14, 18, 22, 26 |
| Settler | 28, 35, 42, 49 | base 36, +9 each: 36, 45, 54, 63 |

The user: "ok lets do that for now, i'll see if we need a further pass." So
the proposed figures are ruled as a first step. The worker moves to the
`line` size with a ladder of 4; the settler's base is 36 with a ladder of 9.

## A purchase discount is "gold buys more" (ruled 2026-11-20)

The user, in the Commerce pass: "instead of doing subtractive effects, to do
additive ones aka your gold is 20% more effective instead of the cost is 20%
less", then "25% more is good, every gold discount should take this form.
devotion can take this too."

- Every card, Doctrine, belief or building that makes a **purchase** cheaper
  states it as buying power: "Your gold buys 25% more" (or faith, for a faith
  purchase). The price is the full price divided by (1 + the sum of the
  bonuses that apply), rounded up once.
- Bonuses add to each other inside the sum. The price can never reach zero,
  and no cap is needed: bonuses that sum to 90% give 47% off.
- **Convert every live purchase discount** to this form. A row that reads
  "20% less" becomes "buys 25% more", which is the same price for a seat that
  holds only that row. List each converted row in the build report.
- This is for purchases with gold and with faith. A discount on the
  production cost of a thing (a cheaper settler to build) does not change.
- The price chip shows the final price. `explainPurchaseCost` keeps its
  ordered lines, with one line for the buying power.
- Owner: Astra (`purchase.ts`, the describers and the data rows). The Claude
  session then shows the full price struck through beside the final one.
- Save version 254 implements the purchase rule. The [Commerce sheet](decks/commerce.md#buying-power) lists all fifteen sources and what each can buy.

## Attacking across a river is a flat −3 (ruled 2026-11-21)

The user: "attacking over a river should be a flat penalty, not a percentage,
lets update it to -3. check if there are any % combat strength modifiers left
in the game". Until now a melee attack across a river multiplied the
attacker's base strength by 0.8 (`rules.combat.riverAttackPenalty` 0.2). It
becomes one labelled flat line of −3 on the attacker's side, like every other
line on the ledger. This follows the user's earlier rulings: "terrain bonuses
should be additive, not percentage" (2026-08-28) and no percentages of combat
strength on cards (2026-11-19).

### The percentages of combat strength that remain (2026-11-21)

| Where | What | State |
|---|---|---|
| The Volley Fire (Scientific Doctrine) | melee units −10% combat strength | Save version 254 implements change 59 from the Scientific pass. An archer can attack twice and loses four strength when defending against a melee attack. |
| `rules.naval.landRangedVsShipPercent` | a land bow shoots a ship at −50% | **Ruled 2026-11-21: a flat −6.** |
| `rules.naval.landSiegeVsShipPercent` | a land siege engine shoots a ship at +50% | **Ruled 2026-11-21: a flat +6.** |

Not percentages of strength, so not in the list: the damage roll's band of
±20%; a hull that boards an embarked column takes half of the counter-blow
(`embarkedCounterPercent`, a share of damage); the Opus breach rule (a share
of banked production). No unit row and no other card carries a percentage of
strength. The Volley Fire now contributes a flat defender line through the ordinary combat forecast.

### The naval rulings (2026-11-21)

The user: "land bow against a ship: -6. Land siege against a ship +6. Ships
attacking embarked units should take no damage."

- A land bow that shoots a ship: one flat line of −6 on the attacker's side.
- A land siege engine that shoots a ship: one flat line of +6.
- A ship that attacks an embarked unit takes no damage from the counter-blow
  (`rules.naval.embarkedCounterPercent` 50 becomes no counter at all).
- Why flat is right here, in the user's words: "Isn't damage calculation
  based on the difference of combat strengths, so -6 would be the same
  regardless of absolute strength?" It is. Damage is
  `baseDamage · e^(0.04 · (attacker − defender))`, so 6 points change damage
  by the same factor (about 0.79 or 1.27) at every strength. The old
  percentages were the rule that changed with the ages: −50% was 6 points at
  strength 12 and 20 points at strength 40.
- After these and The Volley Fire, no percentage of combat strength is left
  in the game.

### The Chevauchée (a note for whoever revives it, 2026-11-21)

The Chevauchée (Dominion, `retired: true`) strikes towns near a pillaged hex
with 50% of the raider's strength (`strikeTownsNear` in `src/sim/combat.ts`).
It is in no pool, so the percentage reaches no game, and the code is left
alone. If the card returns, give it a flat form: the raider's strength less
6. The user: "sounds good".

## Three rulings from the Compendium review (2026-11-21)

The user's comments on the Compendium pass's page:

- **Strategic resources may be traded** (on Iron's entry): "we should probably
  allow players to trade strategics." A deal can lend a free copy of a strategic resource. The borrower can use it after researching its reveal technology. Units already in play keep fighting when the loan ends. The bot can offer spare copies. Claude owns the controls for composing offers.
- **Fish Traps require the Expansionist charter.** The user clarified on
  2026-11-21: "not everyone should be able to build fish traps, keep it gated
  by the order." This supersedes the earlier Compendium comment. Keep the
  closed Expansionist design: The Gathering Grounds opens Fish Traps and
  orchards. Both count as unique improvements.
- **Wonders on city tiles** keep their three shared monuments. The user
  confirmed this on 2026-11-21.
- **Fortify until healed** (on the combat page): "could we add a 'fortify
  until healed option' and in the grey fortified button on the unit panel, it
  currently says +3 fortify, could we add a short line that says +X HP for how
  much it will heal that turn?" The Claude session builds this (a unit order
  and the unit panel).
  - Built (schema 253), not yet play-tested. The order is `fortify` with
    `untilHealed: true`, key `U`. The unit waits in its trench without asking
    for orders, and wakes at full health, with an enemy in sight, or when
    attacked. A woken unit keeps its trench and bonus and asks for orders
    again. The reference is `docs/units.md`, "Fortify until healed".

## Rulings before the beta (2026-11-21, evening, in chat)

The user: "Single player for now yeah. … fish traps should not be a normal
improvement, should be gated by expansionist card. I'm 50/50 on the coastal
city rule, what do you think? i think astra made models for the new
improvements, not including the devotion and scientific ones. For wonders:
how about if a city has a wonder, it gains a wonder model, but doesn't gain
one for each one it has. 118 to 150 turns sounds reasonable. age 5 will come
after the beta. plain fortify should wake if an enemy is in sight. use the
current game pieces. Could we add cathedral rework to the beta checklist".

- **The beta is single-player** against bots.
- **Fish traps stay behind an Expansionist card.** This REVERSES the ruling
  of earlier the same day ("fish traps should just be a normal improvement").
  The Expansionist plan's form stands: a card opens them, and they are a
  unique improvement. Owner: Astra, only if the earlier ruling was already
  built.
- **A city that holds a wonder shows one wonder model,** and only one,
  however many wonders it holds. Owner: Astra (rendering).
- **The unit pieces:** the game keeps the pieces it has. The unit kit in
  `art/unit-kit-trial/` is shelved.
- **Game length:** 118 to 150 turns is right. **Age 5 comes after the beta.**
- **Plain Fortify wakes for an enemy in sight,** as "Fortify until healed"
  does. Owner: the Claude session.
  - Built (schema 255), not yet play-tested. A fortified unit asks for orders
    again when an enemy soldier comes into its own sight or attacks it, and
    keeps its trench and bonus. One alert per threat: Fortify again quiets it,
    and it stays quiet until its sight is clear and an enemy next enters it.
    Sleep keeps its older rule. The bots set awake pieces aside, so their play
    does not change. The reference is `docs/units.md`, "A dug-in unit wakes".
- **The coastal city rule:** the user is undecided ("50/50"). See the beta
  checklist, `docs/plans/beta-checklist-2026-11-21.md`.
- **A "cathedral rework"** joins the beta checklist. Its content is not
  recorded anywhere yet: the Claude session has asked the user what it holds.

Two corrections to the list above, found the same evening in Astra's update
of the handoff: the coastal city rule is already BUILT (save version 254:
buildings and bonuses use the city's owned coast, and ship production and
purchases share one launch rule), and the fish trap gate was already
confirmed to Astra by the user. The wonder model ruling above is newer than
the handoff's row 12 ("three shared models on the city tile") and refines it:
one model for a city that holds any wonder.

## City sites should prefer fresh water and the coast (ruled 2026-11-22, not built)

The user: "the city suggestions don't seem very good, it should prioritize
settling fresh water or coastal. Do the bots not care about fresh water/coastal
settles? Fresh water increases growth in the city right?" Then: "add it to the
handoff doc, astra should be keeping an eye on it."

- A city with no fresh water grows 30% slower (`rules.cities.drySettlePercent`
  −30, the line "No fresh water" in `explainGrowthPercent`), until an Aqueduct
  or the like waters it.
- The site score (`rules.sites`, read by `appraiseSite` in `src/sim/sites.ts`)
  gives fresh water 6 points and the coast 4, against 14 for each luxury, 10
  for each strategic resource and 2 for each hill. So a dry site with two
  luxuries beats a river site with one.
- The bots choose where to found with the same score (`explainSite` in
  `src/ai/bot.ts` and `chain.ts`), so the settler's advice and the bots share
  the fault, and one fix serves both.
- **Starting figures proposed by the Claude session:** fresh water 24, coast
  12. Fresh water then beats a luxury and a half; the coast sits just under a
  luxury. The coast was priced before the Lighthouse, the Harbour, the fifteen
  sea cards of Commerce and the rule that a city is coastal from two hexes
  inland.
- These two weights change where every bot founds, so they belong at the
  start of a bot tuning run or among the knobs it tunes.
- Later, not now: the coast could count for more when the seat's own decks
  use the sea.
- Owner: Astra.

## Towns count all six yields when they place citizens (built 2026-11-22, save version 257)

The user: "#2 we should fix, delegate a subagent. Let's have it use the bot's
curve so that food is important early and less important late." Built by the
Claude session at the user's word, and merged on the user's word ("you can
merge it now, astra is just getting started").

- `rules.cities.citizenWeights` holds a weight for each of the six yields at
  each age. It is a COPY of the bots' `weights` in `data/ai.json` as they
  stood on 2026-11-22, times five: food 49 / 42 / 35 / 28, production 28,
  gold 15 / 15 / 20 / 20, science 25 / 30 / 30 / 30, culture 25, faith
  15 / 20 / 15 / 10. Tuning the bots does not move it.
- The three focus sheets keep 4 / 2 / 1 for their own yield first, with
  science, culture and faith at 1 each.
- A new guard, `feedTown`, swaps a town's cheapest hex for one with more food
  if the default placement leaves it short. It never moves a pinned hex.
- **To watch in play:** in the last age food is level with production, so a
  town on the default sheet can stop growing (in the worked example a town of
  eight ended at no food surplus).
- **For Astra:** `src/ai/bot.ts`, `plan.ts` and `wants.ts` were edited so
  that they read the new sheet; some bot test benches were reworked; the
  state digests and the slow replay pins need a new recording. The border
  chooser still weighs three yields. No bot game was run.
- Left for a UI decision: focus buttons for faith, science and culture.

## The first age and the difficulty ladder (ruled 2026-11-22, not built)

The user's comments on the options page are recorded in
`docs/plans/wagers-and-first-age-options-2026-11-22.md`, "The user's rulings".
- **The first age, seven changes, ready to build:** the Hall of Deeds becomes
  +4 culture, +2 authority and culture for your fallen units; the Granary
  unlocks with Agriculture; Calendar and Fletching swap places; the Monument
  unlocks with Pottery; the Shrine gives +2 faith and unlocks with Husbandry;
  Sailing moves to the first column behind Agriculture alone; the Lumber Mill
  unlocks with Bronze Working.
- **A difficulty ladder of fifteen tiers.** The user confirmed that all tiers
  add together. Tier eight raises the culture price of a draft and the renown
  price of a Great Person. Tier fourteen raises technology costs for humans.
  The proposed rarity odds for tier five are still a tuning value.
- **The wagers:** a direction only. Do not build.
Owner: Astra, after its bot tuning run has a stable baseline; both change the
bots' world.

## The wager, simplified (ruled 2026-11-22, not built)

Spec: `docs/plans/wager-spec-2026-11-22.md`. In short: in age I every seat has
one bar, its score, and each of three marks that it passes pays a bead; in
ages II to IV a seat picks one of three wagers (two dealt, and its score) and
one of three marks worth 1, 2 or 3 beads, and is paid on the turn that it
reaches the mark, or not at all; 7 beads open the door. The score loses its
bead line, counts every card on the In play screen, and gains two lines:
rival units and camps defeated, and army strength. The marks come from bot
games. Owner: Astra for the rules and bots, the Claude session for the
screens.

## Camps unlock with Husbandry (2026-11-21)

The user asked: "could you make camps unlock at animal husbandry instead of fletching".
Move the Camp's required technology from Fletching to Husbandry. Keep its
resource requirements, yields and worker charge cost. Include this with the
first-age changes in the next play build. The changed unlock requires a new
save version.

## Units heal faster at home and in a city (ruled 2026-11-22, built in version 261)

The user: "units should heal more quickly when in friendly territory, and
should heal even more quickly in a city. Lets say +20 in friendly territory
and +30 in a city. Units should not gain the city bonus if the city is under
siege."

- Today a rested unit heals 10 a turn (`rules.healing.perTurnIfRested`),
  plus its cards' lines, in `explainUnitHeal` (`healing.ts`). Where it stands
  does not matter.
- **The figures are totals** (the user, 2026-11-22: "totals for healing"): a
  rested unit heals **10 outside its owner's land, 20 on a hex that its owner
  owns, and 30 in its owner's city.** So the new labelled lines in that list
  are +10 for its own land, and +10 more in its own city.
- The city line does not apply while the city is under siege (`underSiege`,
  derived). A unit in a besieged city heals 20.
- Unchanged: a unit heals only if it rested, `noHealAbroad`, the cards' and
  the Keeps' lines, and the cap at full health. The figures go in
  `rules.healing`.
- The unit sheet's "+X HP" reads the same list, so it needs no change. The
  bots should know that home ground heals faster when they choose where to
  rest.
- Owner: Astra.

## A city hex counts as a road for movement (ruled 2026-11-22, built in version 261)

The user: "right now cities don't count as having roads, so walking from a
city to a road costs full movement. ideally, moving from the city tile and
following the road should gain the road bonus, visually they're connected
too".

- Today a step is a road step only if both hexes are paved (`Tile.road`), and
  a city's hex carries no road. So the step out of a city onto a road, and
  the step into a city from a road, cost the full price.
- New rule: **a city's hex counts as paved for `stepCost`,** for every seat
  that may use roads there, as a real road on that hex would. A step between
  a city and a paved neighbour is a road step. A step between two adjacent
  cities is one too.
- Make it one derived reading (the hex is paved if it has a road or holds a
  city), asked in the two places that read a road step today (`stepCost` and
  `cheapestStepCostFor`). Do not write `Tile.road` on a city's hex: the field
  has one writer (`layRoad`), it names a builder, and road maintenance counts
  it.
- Check what else reads "paved" and decide each on purpose: road maintenance
  (a city's hex should cost nothing), city connections, trade routes, and the
  path preview and reachable highlight, which must show the cheaper step.
- The bots' pathing reads `stepCost`, so they gain it too.
- Owner: Astra.

## A barbarian camp starts with one unit (ruled 2026-11-22, not built)

The user: "ok with all the changes, i think we need to slightly tone down the
barbarians, lets have them start with 1 unit instead of 2."

- Today a new camp starts with one or two units, rolled
  (`rules.barbarians.campStartUnitsMin` 1, `campStartUnitsMax` 2).
- New: **`campStartUnitsMax` 1,** so every new camp starts with one unit.
- Read as the starting count only. A camp still trains a unit every five
  turns up to `maxUnitsPerCamp` 2, and sends `raidersPerCamp` 2. Say if the
  user wants those lower too.
- Difficulty tier 3 keeps its own figure: the camps of its wave start with
  two units (`data/difficulty.json`, `campWave.unitsPerCamp` 2), as the user
  wrote for that tier.
- The roll changes every seeded game, so the recorded replays need a new
  recording. Owner: Astra.

## Barbarians: a slower muster and a reach of eight hexes (ruled 2026-11-22)

The user: "What would be a good nerf for barbs, i think they're too strong
currently", then: "how about this: start with 1 unit, on the fifth turn and
after, spawn a new unit with 50% likelihood. Lets give camps a maximum radius
of 8 that it will attack." The user gave this build to the Claude session
("you can implement this one, astra is working on bot logic").

- **A camp starts with one unit.** Built, save version 262.
- **The muster is a coin.** A camp's muster comes round every
  `unitEveryTurns` (5) turns, as today. At each one, the camp trains a unit
  with a chance of `musterChancePercent` (50), rolled on `state.rng`. So a
  camp gains a unit about every ten turns. Read this way because the user's
  aim is a weaker wild; a roll on every single turn after the fifth would
  make more units than today.
- **A camp attacks only within `campAttackRadius` (8) hexes of itself.** Its
  raiders choose towns, improvements and units to attack only inside that
  distance, measured from their own camp. A raider with nothing in reach
  stays near its camp. A unit whose camp is gone keeps the radius around the
  hex where the camp stood, or goes back to the older rule: the build decides
  and says which.
- Unchanged: the cap of two guards a camp, two raiders a camp across the
  world, the +2 strength, and difficulty tier 3's wave.

**Added the same day:** the user, on learning that three camps appear every
two turns from turn 6: "oh i didn't realize camp sapwns were so quick. Let's
do 3 camps every 5 turns." So `campEveryTurns` goes from 2 to 5.
`campsPerSpawn` 3, `firstCampTurn` 6 and `maxCamps` 24 do not change.

**Corrected a moment later:** the user: "oh shoot, let's make it every 3
turns." So `campEveryTurns` is **3**, not 5: three camps every three turns.

## A spent unit's badge is faint (ruled and built 2026-11-23)

The user: "can we fade the icons of units that have completed their turns/no
moves left?"

- The badge of the local seat's own unit is drawn faint when the unit has
  nothing left to do this turn. The test is `unitAwaitsOrders` turned round
  (`badgeIsSpent` in `src/render3d/pieces.ts`): no movement left, or a
  standing order (a march in progress, fortified, asleep, exploring, a trade
  route). So the solid badges are the units that End Turn stops for.
- The disc, the rim and the trim ring fade together, to
  `badges.spentOpacity` (0.45) in `data/view3d.json`. The hit bar, the charge
  number and the rank mark stay solid. The unit's figure does not change.
- A unit in a town has its badge on the city banner. That roundel fades the
  same way.
- Another seat's units and the barbarians never fade.
- One bit joined the unit fingerprint (`signUnits`), so the layer redraws when
  a unit fortifies or sleeps without moving.

## A queue completes as much as it can pay for in one turn (ruled 2026-11-23)

The user: "what are the overflow rules? If a city has enough production to
complete multiple things in the queue, it should complete all of them in a
single turn. We should not drop any overflow, same goes with technologies, it
should clear multiple things in the queue if able."

The rule before this ruling: a city completes at most one queue row a turn and
an empire at most one technology a turn. The remainder is kept in the basket
or the pool and pays toward the next row. Nothing is dropped, but a large
remainder waits a turn for each row.

The new rule:

- **Production.** When a city's basket covers the front row, the row
  completes, the remainder moves to the next row, and the city tries again.
  It stops at the first row that the basket cannot pay for, or that holds for
  another reason (population too low, a missing resource, nowhere for the
  unit to stand), or at a project, or at an empty queue. This applies at the
  end of the turn and when a windfall of production lands during a turn.
- **Research.** When the pool covers the current technology, it completes,
  the next technology in the research queue becomes the aim, and the empire
  tries again. It stops when the pool cannot pay, or when the queue is empty.
  With an empty queue the pool is kept, as today.
- **Each completion is reported.** The turn report, the grants and the
  wonder news carry every row that completed, not only the first.
- **The Common Purse (the remainder is doubled) doubles once in each
  settlement, on the first completion.** My reading, not the user's words.
  Doubling at every completion in the chain grows the basket without limit
  and empties any queue each turn. The user can rule otherwise.
- **Do not put this on the play server until the user says so.** The user:
  "Don't move this to the playtest server, i want to finish my game".

## Unrest lasts three turns in every town (ruled 2026-11-23)

The user, after the table of the old rule (two points for each citizen, so a
town of twelve took 24 turns with no help): "let's just keep it way easier.
Could you make it 3 turns everywhere. I'm realizing the game has so many
mechanics, i'd love to simplify wherever we can."

- **A town taken by force is in unrest for three turns.** The figure is
  `rules.war.unrest.turns` (3). The town's size does not change it.
- **Nothing shortens it but a card.** A garrison, a great general and the
  Courthouse no longer change the length. Their three rates leave the rules,
  and the Courthouse loses its `easesUnrest` marker. It keeps its gold and
  its authority.
- **The cards stay.** The two Dominion cards that pacify a town at once work
  as before. The Satraps ("Garrisoned towns in unrest pacify twice as fast")
  still doubles the speed, so its town takes two turns. That card is weak
  now, and its text is the user's to change in a card pass.
- **Rebels are switched off** (`rebelEveryTurns` 0). My reading: a rebel rose
  after three turns without a garrison, and no town is in unrest that long
  now. The code for rebels stays, so the number can bring them back.
- What unrest does to a town does not change: no production, science or
  culture, and the borders do not grow.
- Do not put this on the play server until the user's game is over.

## Eight simpler rules (ruled 2026-11-23)

The user, after a list of rules that could be simpler: "ok let's remove war
weariness. Unhappiness should be very penalizing - let's simplify to two
tiers. Below zero: -75% growth. Below 10, no growth, 20% reduction in yields.
Puppets are fine. Let's simplify buying a hex, 30 gold, 60 in the outer ring,
multiplied by age. trade routes are fine as is. Religious pressure: holy
site, each city that follows, trade routes. Temples raise pressure in cities.
Naval combot: -15 for embarked units. -6 for land bow +6 for land siege. In
debt: -20% yields, units disband below -10. Fortify flat +4. One bought unit
each turn."

Puppets and trade routes do not change. The eight changes:

1. **War weariness is removed.** A lost unit or town costs no happiness.
   `rules.war.weariness`, `src/sim/weariness.ts`, the happiness line, the line
   on the foreign courts screen and the lesson text all go. The two card
   rules `unitLossWeariness` and `townLossWeariness` go. The Glorious Dead
   keeps its production for a lost unit and loses its first sentence. The
   Funeral Oration is already retired, and its row stays for saves. The bot's
   two peace weights (`war.wearinessWeight`, `war.unhappyWearinessWeight`)
   have nothing to read and go too.
2. **Unhappiness has two steps.**
   - Below 0: towns grow 75% slower.
   - At −10 or below: towns do not grow, and yields are 20% lower.
   - My readings, not the user's words. "Below 10" means −10, and the step
     starts at −10 itself, as the old table did. The bonus for a happy
     empire stays (+10% at 5, +20% at 10). The old −10% step at −5 and the
     growth step at −20 go. If authority reads the same yield table
     (`meters.tiers`), authority follows it.
   - The user, later the same day: "borders are unaffected by happiness
     (authority does that currently)". So `meters.borderFreeze` is
     authority's rule and does not change.
3. **A hex costs 30 gold, or 60 in the outer ring, times the buyer's age.**
   The age counts from 1. `progressFactor`, `perPriorPurchase` and `roundTo`
   leave the rules. A card that changes the price still applies after.
4. **Religious pressure has three sources:** the holy site, each city that
   follows the religion, and each trade route. Pressure along roads and the
   capital's own pressure go (`roadStrength`, `capitalStrength`,
   `capitalRange`, and the card rules of the same names). The Long Road
   keeps its trade route half: "Your religion presses 2 harder along trade
   routes." A temple doubles the founder's own pressure in its town
   (`templeOwnPercent` 200). The user, later the same day: "lets remove the
   temples' 75% to rival strength." So `templeForeignPercent` goes, a rival
   presses a town with a temple at full strength, and the belief Inquisition
   has no effect and is retired until the user gives it a new one.
5. **Naval combat.** An embarked land unit fights at −15 (was −20). A land
   bow against a ship stays at −6 and land siege against a ship at +6. The
   line bonus for adjacent ships goes. My reading: hit and run (a light ship
   attacks for one movement point and keeps the rest) is a unit ability and
   not a penalty, and it stays.
6. **Debt.** Yields are 20% lower in debt (was 25%). Units still disband
   below −10 gold.
7. **Fortify is a flat +4** from the first turn. It does not grow.
   `fortifyBonusPerTurn` and `fortifyMax` become one number.
8. **A city buys one unit each turn.** The three classes (military for gold,
   civilian for gold, faith) become one stamp. Buildings stay uncounted.

Also ruled in the same message, not yet designed: "trading strategic
resources should give a quantity of resource, you almost never want just a
single copy of a strategic resource."

## Strategic resources are traded in a quantity (ruled 2026-11-23)

The user: "trading strategic resources should give a quantity of resource,
you almost never want just a single copy of a strategic resource." On the
proposal below: "Your strategic resource changes look good."

- **A strategic row in an offer carries a number of copies**, from 1 to the
  free copies of the side that gives. A luxury row stays at one copy.
- **The foreign courts screen** puts a stepper on a strategic chip. The
  user: "let's have max(4,available copies) as the starting number". My
  reading: a new row starts at 4 copies, or at all the free copies if the
  side has fewer than 4 (the smaller of the two, because a row cannot hold
  more copies than the side has).
- **The bot prices each copy** (see the next section).

## How a bot values and writes a trade (ruled 2026-11-23)

The user, after the table of the bot's prices (gold at face value, 24 coin
for a coin a turn, 120 for a resource it lacks and 0 for a second copy, 60
for open borders, 145 to 273 for a town): "How long is a gold per turn trade?
there should be some premium to getting gold up front instead of over time.
bot's should value resources based on their current happiness and the value
of the resource, less for duplicate copies. A 1:1 trade of duplicates should
generally always be accepted. A town should probably be worth way more gold,
we probably need to adjust the formula for how that's calculated. Also, a
bot should not try to trade things that it would not accept itself, trading
a duplicate for the player's last copy or trading a single strategic for a
luxury is tedious to decline."

- **Gold now is worth more than gold over time.** A deal lasts 20 turns
  (`rules.war.dealTurns`). Today the bot prices one coin a turn at 24 coin,
  which is more than the 20 it pays. The price must be below 20. My starting
  figure: 15.
- **A resource is priced by what it does for this seat now.** A luxury is
  worth more to an unhappy empire and less to a happy one. A strategic copy
  is worth what the seat can build with it. A duplicate is worth less than a
  first copy, and more than nothing.
- **A swap of one duplicate for one duplicate is accepted** in general.
- **A town is worth much more gold.** The price needs a new formula that
  reads the town (its citizens, its buildings, the age), in place of one
  weight for every town.
- **A bot does not write an offer that it would refuse if the seats were
  exchanged.** Two named cases: a duplicate for the other side's last copy,
  and one strategic copy for a luxury.
- This is bot work, so it is Astra's. The handoff has the note.

## Follow-ups to the eight simpler rules (ruled 2026-11-23)

The user, after the build report: "Let's give it the ability: rival
religions press your towns at 70% strength. +1 authority for every two of
your cities that follow your religion. I'm kind of liking this
authority-based religious play. unhappiness should lower all yields except
production and food (growth already penalized). please hand off #5 for
astra. is 30 the right value for the bots, i think it should probably value
it based on the yields the tile provides, now that i think about it. Please
delegate the strategic copies pass. Dry towns, i'm not sure, it should
probably be a multiplication (0.7 * 0.75) even though that breaks the
convention of the game, maybe this is the one instance where its fine."

- **Inquisition comes back with a new effect.** Text: "Rival religions
  press your towns at 70% strength. +1 authority for every two of your
  cities that follow your religion." It does not need a temple. Two effects
  on one belief is the user's choice here.
- **Unhappiness at −10 or below lowers gold, science, culture and faith by
  20%.** Production and food are not lowered. (The first build lowered
  production, science and culture.) The authority penalty does not change.
- **The growth penalty for unhappiness multiplies.** It applies after every
  other growth percentage, as its own step, and does not add to them. My
  reading of "0.7 * 0.75": a dry town (30% slower) with happiness below 0
  (75% slower) grows at 0.7 × 0.25 = 17.5% of the normal speed. The user
  allowed this one break of the rule that percentages in one stage add.
- **The bot values a hex by the yields the hex gives**, not by a flat 30.
  Astra's work, in the handoff.
- **The strategic copies build is delegated** (see "Strategic resources are
  traded in a quantity").

## Deck direction review: the user's comments (2026-11-23)

The user commented on the review page. Every comment is recorded in the user's
own words in `docs/plans/deck-direction-review-2026-11-23.md`, section "The
user's comments, 2026-11-23". That section is the specification for the build.
It holds:

- twenty settled points (The Mausoleum doubles a work's own yields only, the
  nerfs to six Magisterial cards, the tier moves, Pax Romana, The Armoury
  Patterns, and discounts on great people rewritten as more renown);
- three new cards in the user's words (unseated Orders pay the capital culture,
  a card that gains on each reroll, a card that gains on each swap);
- six open points that wait for the user;
- four reviews the user asked for (Dominion, Commerce, Devotion, Scientific).

No card data has changed.

## Synergy pass across deck pairs, and Qin Shi Huang (2026-11-25)

The user, 2026-11-25, on Qin Shi Huang: "qin shi huang seems very strong in every playtest i've done, why is that?" and then "lets try it. i'm wondering if the two decks are also too strong with each other."

- Open: measure Qin Shi Huang in bot games before any number changes. Separate the leader's two abilities and unique unit from the Dominion and Magisterial pair.
- Proposed and not ruled: The Registered Households from +1 production per three citizens to per four; the Qin Crossbowman priced as a Bowman-size unit.

The user, 2026-11-25, on synergy: "i'd like to do a synergy pass. I'd like to modify the set of orders to have more synergy with each other. Could you go through each combination of decks and look at the synergies across both decks. Suggest some areas where we can have interactions between the two decks, and also provide some suggestions of themes that could unify the abilities where there are synergies missing."

- Open: a review of all 15 deck pairs. Output in `docs/plans/synergy-pass-2026-11-25-{a,b,c}.md`. Nothing is built until the user rules on it.

### The Twelve Tables (ruled 2026-11-25)

Bot games (41 six-seat games, scratch results only) showed that The Twelve Tables, not Qin Shi Huang's abilities, drives the lead: seats with it seated at turn 60 reached 5.2 times the median production at turn 75, and holders won 16 of 18 games decided by turn 100. The proposed changes to Qin Shi Huang are dropped.

Options offered: 1. production only; 2. count seated Orders only; 3. move it to Tier II. The user, 2026-11-25: "let's do #2."

- Today: "Your capital gains +2 production and +2 culture for each Order you hold, seated or not."
- Ruled: the capital gains +2 production and +2 culture for each Order in a chair.

### Authority deficit (ruled 2026-11-25)

Bot games showed a seat at −13 authority with 23 towns. Today a deficit from −1 to −9 only stops border growth and hex purchases, and −10 or lower takes 20% of production, science and culture. The bot's floor is −999 (`data/ai.json` `meters.authorityFloor`) and it does not count settlers already built.

The user, 2026-11-25: "authority should be quite punishing, and the bot behavior should be updated to reflect this. < 0 authority: borders stop growing, production and science and culture -20% empire wide. < -10 authority: same effect, -50%. Could you compare this with the current rules for happiness?"

- Ruled: below 0 authority, borders stop growing and production, science and culture fall 20% in the whole empire. Below −10, the same at 50%.
- Ruled: the bots must respect this. Bot work is Astra's (handoff).

### Deficits of happiness and authority: one slope each (ruled 2026-11-25, replaces the steps above)

The user asked for a second opinion ("i'm not sure about my changes"), then: "i'd like happiness and authority to have similar severity for going negative ... I think it makes sense for authority to be generally harsher, as you have more control over taking cities / settling new ones". The proposal below was offered, and the user ruled: "ok, i'm down for this. make sure the bots price it appropriately".

| | Happiness | Authority |
|---|---|---|
| Each point below zero | −2% | −4% |
| Yields that fall, in the whole empire | gold, science, culture, faith | production, science, culture |
| Also, at any deficit | towns grow 75% slower (as before) | borders stop growing, no hex purchases (as before) |
| Also, at −10 or lower | towns stop growing (as before) | nothing more |
| The loss stops at | 75% | 75% |
| Bonuses at +5 and +10 | as before | as before |

- This replaces the −20% step at −10 on both meters (the happiness step was ruled on 2026-11-23) and the two-step authority ruling above.
- The bots must price it: count the authority of settlers already built, do not found a town at any deficit only because the floor is −999, and value a town against the loss it causes.

### After the three-state bot comparison (2026-11-25)

The user, 2026-11-25: "I think the working court could use a nerf, probably could just be +20% instead of 30%. How does the bot value happiness, the cities should de-prioritize food when there isn't spare happiness right? Could we look at the happiness cards that exist, and see if any of them need a buff? I think purchasing is a good theme, in that the other decks could get utility cards that aren't necessarily a main thread. I think spending citizens can also be more widely available. What about charters/comissions? Science should have the most charters and dominion should have the most commissions, but i think each deck could have a few more (some of the exsiting cards could be made weaker and turned into charters/commission bonuses) and that solves a problem in the late game where you have a committed direction and new cards don't help your empire."

- Ruled: The Working Court (Magisterial: towns with a Monument gain production equal to 30% of their culture) pays 20%.
- Ruled: a bot's towns should stop favouring food when the empire has no spare happiness. Check how the bot values happiness and fix it.
- Open, design review `docs/plans/synergy-pass-2026-11-25-d.md`: the live happiness cards, which need a buff, and cards that read spare happiness (the user, same day: "i think happiness is a missing theme, similar to how we added more authority related interactions").
- Open, design review `docs/plans/synergy-pass-2026-11-25-e.md`: purchases as utility cards outside Commerce and Devotion (not a main thread there), and spending citizens made more widely available.
- Open, design review `docs/plans/synergy-pass-2026-11-25-f.md`: more charters and commissions in every deck, Scientific with the most charters and Dominion with the most commissions; some weak existing cards become weaker and gain a charter or commission. Purpose: late in the game a committed player still finds new cards that help.

### Rerolls: a price per kind of hand that resets each draft (ruled 2026-11-25)

The user, 2026-11-25: "i think devotion/magisterial should have some shared card around rerolls, and i think faith is currently missing support for the reroll theme, which has become more important i think. We have wonders that add re-rolls, and faith is an important currency to reroll drafts for players that aren't playing for a religion. Could we have the cost for faith rerolls vary depending on the tier of the roll (orders, doctrines, great people, etc) and have the cost reset with each draft (a reroll costs more for each reroll within the draft, new drafts reset the cost)."

Built for save version 269. Each new hand starts with a base faith price of
25 for Orders, 100 for Doctrines and 50 for great people. Each paid reroll of
that hand doubles the next price. The age multipliers stay 1, 1, 1.6 and 2.2.
Beliefs retain their own ladder and free first reroll. Free rerolls do not
advance the paid count. The gold quote is three times the faith quote.

Part H is ruled and implemented in `90c9c3d3`. The Apocrypha commission
widens rerolled hands after six rerolls. The Casting of Lots grants 25 renown
on every successful reroll. Gold rerolls do not grow The Votive Accounts.

### Qin Shi Huang: measure again after the synergy changes (2026-11-25)

After the bots learned to hold growth at zero happiness (commit eefaf138), Qin Shi Huang ran away again in two of three bot games (22.8 and 10.2 times the median rival's production at turn 90). The user, 2026-11-25: "ok, i think qin shi huang might just be strong because he makes more cities than everyone else, lets run it again after we make all these new synergy changes".

- Held: no further change to Qin Shi Huang or to his decks until the synergy changes are built.
- Then: run the same six bot games again, with a breakdown of what pays the leading seat at turns 75 and 90, and one version where his bot uses a persona other than "wide", to separate the leader from the bot's style.

### Synergy pass: third round of rulings and the handoff (2026-11-25)

The user settled the conflicts and open questions of the synergy pass in chat. The words and the table T1 to T12 are in `docs/plans/synergy-pass-2026-11-25.md`, "Third round". In short: second-round readings stand for The Engineers' Yards and The Citadel Works; both free-reroll sources stay; a Doctrine reroll costs 100; routes pay double to captured cities; a promotion is a rank; commissions need no chair and show as quests; charters and commissions show apart from the hand; The Ovation returns; The Learned Leisure stays cut; Astra builds; a design pass writes the six cards that lack text.

### Synergy build status (2026-11-25)

The confirmed rows, listed defaults and H/U follow-up in
`docs/plans/synergy-changes-for-astra-2026-11-25.md` are implemented on `decks`.
Commissions track from draft and need no chair. The follow-up was committed in
`90c9c3d3` before testing, as requested. The final integration includes
Claude's Statecraft tabs from `003f0eeb`.

Typecheck, core and slow checks, and the production build passed after the
two bot baselines were updated. Both fresh games reproduced the measured
states and replayed exactly. The final core run passed 13,220 tests; 172 slow
checks are also covered. The latest V and W rulings are included: gold
rerolls do not grow The Votive Accounts, and The Host Restored heals in any
owned town.

`docs/audit/synergy-implementation-2026-11-25.md` records the implementation.
`docs/plans/synergy-build-2026-11-25.md` records validation and the UI exports.
The playtest release uses save version 269 and needs a fresh game.

### Part H of the synergy pass and the quest list (ruled 2026-11-25)

The user ruled on the six cards of `docs/plans/synergy-pass-2026-11-25-h.md` and stopped the design of a new quest list: "the current commission list is fine, lets stop that design question." The words and rows H1 to H7 are in that file and in `docs/plans/synergy-pass-2026-11-25.md`, "Fourth round". The Model Army is cut. The separate display of charters and commissions in the statecraft screen is still open as a mock-up.

### Statecraft screen: charters and commissions in tabs (ruled 2026-11-25)

Mock-ups: https://claude.ai/artifact/4wgFzN8hmuFQUGxhfMqpqc (source `~/code/webciv-review/quest-mock/quest-list-mockups.html`). Three options were shown: A, tabs over the hand; B, a rail at the right of the council; C, a drawer at the right edge. The user, 2026-11-25: "ok, lets do A."

- Ruled: the band over the hand has three tabs, Orders, Commissions and Charters. The Orders tab is the fan as today. The other two show slips, not cards. A newly drafted commission or charter lands in its tab, which carries a dot until opened; the slip has a red edge and the word "New". A met commission is marked "met" with its reward kept. A charter's slip says what it opens and whether that is researched, or how many towns have built it.
- The whole-hand layer takes the same split.
- Built by the Claude session after Astra's change that frees commissions from chairs is committed.

- Built 2026-11-25 by the Claude session: the three tabs (Orders, Commissions, Charters) on the Statecraft screen and its whole-hand layer. Open: the hint beside the tabs is cut short at 1280 wide; a charter that opens a unit or a rite shows a thin state.

### In-play screen, and text size on large displays (2026-11-25)

The user, 2026-11-25: "could you take screenshots of the latest changes to the statecraft screen? Also, do comissions and charters appear on the 'in-play' screen? if not, we should have it in there too. One more thing, the text seems to appear too small on my friends 16\" macbook pro. Could we size up the font for screens with that resolution and higher?"

- Ruled: the in-play screen shows the commissions and charters an empire holds. If it does not today, add them.
- Ruled: text is larger on a display the size of a 16-inch MacBook Pro (1728 by 1117 CSS pixels at its default setting) and on larger ones. Smaller windows keep today's size.

### Screen flair: the audit is accepted; Faith and Standings first (2026-11-25)

Audit and first mock-ups: https://claude.ai/artifact/Tvp3vjaVS6hjpqc7P9osxu (source `~/code/webciv-review/screen-flair/screen-flair-audit.html`). The user, 2026-11-25: "I agree with the audit. Let's tackle these one-by-one. lets do the faith and standings sheets first. Feedback on the new UX in the artifact: the faith sheet feels busy, and i wish it were a bit simpler. It also only shows one type of rite, when the player has many rites they can eventually unlock. Maybe we can use some kind of UX that shows all the rites and have some kind of operation that applies that rite to a city, like dragging or something? Or maybe a representation of the city in the middle of the screen with arrows to cycle between cities, and floating graphics that show the available rites and their effects? Lets get creative with this and aim to have something more graphic/minimal. The standings page: I think the headline scores are most important, and their calculations can be hidden from the players, maybe there's some kind of creative expanding we can do, but lets focus on the headline scores and hide the calculation complexity behind some graphical interface."

- Ruled: the audit's direction stands (the dark table, one painting per screen sized by its job, objects where the player acts, a table where the player compares). The user can make new paintings.
- Ruled: build the screens one at a time. The Faith sheet and the Standings are first.
- Open: a second round of mock-ups for both, more graphic and minimal. Faith: all rites in view, and one clear act that applies a rite to a town. Standings: the headline scores first, the calculation behind an expanding graphic.

### Remove retired content and obsolete tests (ruled 2026-11-25)

The user requested a code cleanup and a major test-speed audit. On save
compatibility, the user chose: "Remove retired content; require a fresh game".

- Remove retired content completely, including code and tests used only by it.
- Increase the save version. Compatibility with old saves is not required.
- Keep tests of current mechanics; replace obsolete fixtures where needed.
- Record test coverage and necessity by functional area.
- The working audit is `docs/audit/retired-content-and-tests-2026-11-25.md`.

### Type scale from typescale.com, and the crowded council (ruled 2026-11-25)

Measured on 2026-11-25 (`~/code/webciv-review/statecraft-shots/report-1728.json`): at 1728 by 1117 three quarters of the city panel's text is 11 px or less, nothing grows with the window, and the technology chart shrinks to a middle size of 9.4 px at 1280 by 720. At 1280 by 720 a council of 15 chairs overflows and pushes the hand below the window (`councilLayout` falls to its `cramped` branch).

The user, 2026-11-25: "could you use the sizes in typescale.com for the various type size changes, see if the 1280x720 screens also follow this pattern. lets add the shorter card size, but also add scrolling when even that doesn't fit"

- Today's tokens (`src/style.css`): 11, 12, 13, 14, 16, 20, 32, 44 and 120 px. They are not one modular scale: the small sizes step by 1 px.
- The orchestrator's choice of scale, until the user rules otherwise: typescale.com's Major Second (ratio 1.125) at a base of 16 px: 11.24, 12.64, 14.22, 16, 18, 20.25, 22.78, 25.63, 28.83, 32.44, 36.49, 41.05, 46.18. Five of today's sizes sit within half a pixel of a step (11, 14, 16, 20, 32). The label (12) and the interface size (13) merge at 12.64. The display size moves from 44 to 46.18. The plate size (120) is a painting's caption and stays outside the scale.
- Large windows (1600 px wide and above): the same scale at a base of 18 px, so every role moves one step up (12.64, 14.22, 16, 18, 20.25, 22.78, ...). That is 12.5% larger.
- A floor: no text under the smallest step, at any window size. The technology chart does not shrink under it.
- Ruled: the Statecraft screen gets a shorter chair card for a crowded council, and the chairs scroll in their own room when even that does not fit. The band and the hand stay at the foot of the window.

### Faith sheet and Standings: the second round of mock-ups is ruled (2026-11-25)

Mock-ups: https://claude.ai/artifact/9bYL2ksqzKgXCc1U22H7FD (source `~/code/webciv-review/screen-flair/faith-standings-mockups.html`). The user, 2026-11-25: "ok i like A, but we need a way of making 'the whole realm' action feel seamless. Right now, it costs one charge on a prophet? is there a way to make this less tedious than buying a prophet, lets rethink how prophets and whole realm rites should work to make this UX feel seamless. Lets also make sure to make the design fit with the arcane style, the current mockup is pretty lo-fi. I like the recommendation, lets combine A and B for the standings. Show the plaques as the main screen, once a plaque is clicked, show B's bars with the clicked plaque highlighted and larger than the others. Let's also condense cards in play to a single value, its too granular currently."

- Ruled, Rites tab: concept A (the rites on a rail, the towns in a ring, drag a rite onto a town or press the rite and then the town), with the recommended additions (the turns left as a shape, one move that starts several rites, an entry from the city panel).
- Open, a rules question: how the rite over the whole realm works. Today it costs one charge of a prophet (`rules.religion.prophetCosts.empireRite`). The user wants it to feel seamless and less tedious than buying a prophet.
- Ruled: the screen is drawn in the game's arcane look at full finish, not as a lo-fi mock-up.
- Ruled, Standings: the six plaques are the main screen. A press on a plaque shows the bars of concept B, with the pressed empire highlighted and larger than the others. The six rows for what the cards paid become one value.

### In play: charters show their bonus only, and the screen needs a simpler reading (2026-11-25)

Mock-ups for commissions and charters on In play: https://claude.ai/artifact/Dw8T2cTRQdB6YuUkgYvHEF (source `~/code/webciv-review/inplay-mock/in-play-mockups.html`). The user, 2026-11-25: "charters should just show the bonus that their technology or buildings produce, no need to show how many cities have built a building, thats too specialized. Could we do a pass on the in-play screen, the yields on every card feel overwhelming, and the huge number of columns and cards are difficult to parse. I'm not sure how to fix this problem, any ideas? At the very least, the yields formatting needs some kind of clean up."

- Ruled: a charter shows what its technology or buildings pay, and not how many towns have built the building. (The Statecraft slip's "towns with it N / M" line should follow.)
- Open: a pass on the whole In play screen. The yields on every object are too much, and the columns and objects are hard to read. At the least the yield formatting is cleaned up. No layout for commissions and charters is chosen yet; it is decided with this pass.

### Caravans and Foreign courts: a pass, and rulings on deals (2026-11-25)

The user, 2026-11-25: "ok, lets do a similar pass for the caravans/foreign courts screen. One more change for the foreign courts screen, if there's an active deal proposed by the bot, it should show by default when opening their portrait. The player can only propose a new deal after responding to the current deal. Accept/deny should be the two most obvious buttons on this screen. That way, the button to see deals on the main trade screen only needs to show the list of accepted deals. Each type of tradeable good should be clearly demarcated by a heading (luxuries, strategic resources, gold, etc). Also, the players attention is on the deals side of the screen and not on the leader banner, so my playtester didn't understand that a deal was accepted, because it showed on the left side of a screen."

- Open: mock-ups for both screens in the direction of the screen audit (the dark table, objects where the player acts, one painting sized by the screen's job), at full finish.
- Ruled, Foreign courts: when a leader has an active deal on offer to the player, that deal shows first when the player opens that leader.
- Ruled: the player may propose a new deal to a leader only after answering that leader's offer.
- Ruled: Accept and Deny are the two most prominent controls on the screen while an offer is open.
- Ruled: the deals button on the main trade screen lists accepted deals only.
- Ruled: each kind of tradeable good sits under its own heading (luxuries, strategic resources, gold, and so on).
- Ruled: the result of a deal (accepted, refused) shows on the deal's side of the screen, where the player is looking, and not only on the leader's banner at the left. A playtester did not see that a deal was accepted.

### The wager rework waits for the fifth age (2026-11-25)

State on 2026-11-25: the wager was ruled on 2026-11-22 (`docs/plans/wager-spec-2026-11-22.md`). Astra built the rules, the score lines and the readings (commit `be9c80bb`, merged with `636afbe0`), but they run only when a game's wager book is in `calibrated` mode. Ordinary games still play the old wagers. The marks are not placed from bot games, the weights of the two new score lines are not ruled, and the Claude session has not built the new screens.

The user, 2026-11-25: "where are we at with the wagers rework? we ruled on it right, did we start the implementation? I think we may want to hink about the final fifth age before we commit to a design"

- Held: the wager screens, the marks and the switch to the new rules, until the shape of a fifth and last age is decided.
- Open: the fifth age. The beta checklist says "After the beta (ruled 2026-11-21)". The user now wants to think about it before the wager design is fixed. Earlier the same week the user raised an alchemy theme for the last age (the Great Work, the philosopher's stone, the elements across belief systems).

### Rites tab and Standings: the user's comments on the final mock-ups (2026-11-26)

Page: https://claude.ai/artifact/VWUvyYqLCeiedX2r85Hus6 (source `~/code/webciv-review/screen-flair/rites-standings-final.html`). The user in chat: "ok commented on the rites and standings doc. its looking great so far." Six comment threads, in the user's words:

| Where | The user's words | Reading |
|---|---|---|
| Standings, the calibrated frame | "love this, looks great. in the full build, make sure each leader portrait is centered." | Approved. In the build each leader portrait is centred in its frame. |
| Standings, the part "Cards in play" | "Do these include wonder and great people effects? If not, let's include them, let's add renown, happiness, and authority to this score, basically all yields that appear in the 'in-play' screen." | Fact: the six rows already add the lifetime yields of every source on the In play screen (`inPlayYieldTallies` in `explainScore`), so wonders and great people's legacies count. Renown, happiness and authority do not. Ruled: add them. Open: their weights, and how a level such as happiness becomes a lifetime figure. This is a rule change with a save version step. |
| Rites, the great rite in the ring | "could we also do a simple version of this when there are 3 cities or less, maybe we have the cities in a line with the great rite positioned over the cities, and do this orbiting thing once there are 4 cities or more?" | Ruled: with three towns or fewer the towns stand in a line with the great rite above them. The ring starts at four towns. |
| Rites, a rite not yet known | "lets just hide every unavailable rite." | Ruled: the rail shows only the rites the empire knows. |
| Rites, "Open from the city panel" | "Let's just have the city panel display a current rite, with a simple link to this panel. I dont think we need a special state from opening it from a specific city." then "We'll be updating the city screen soon, so no action other than noting it." | Ruled: no special state when opened from a town. Noted for the city panel pass: it shows the town's current rite with a link to this screen. No action now. |
| Rites, the great rite's price | "this is great, but i'm not sure about this pricing. Could you give me some ideas for rite pricing? The great rite is a wonderful idea, but 2x the cost of a rite feels too cheap? At the same time, maybe rites in general are too expensive, or scale too quickly in cost?" | The great rite paid in faith with no prophet (option R1) is accepted as an idea. Open: its price, and the price of rites in general. |

### The fifth age: the direction (2026-11-26)

The user, 2026-11-26: "Let's do this: age 5 should be entirely about winning the game. the great work should be an alchemical great work, creating the philosopher's stone, which must be completed in parts, each with an elemental-themed alchemical project related to a yield. Each subsequent project is cheaper after one is completed. There should be ways in age 5 to aquire beads if you're missing them. I want to hone in on the renaissance-age notions of alchemy as the future, and make age 5 feel more arcane. Powerful units and buildings can also be unlocked to fulfill endgame goals. what do you think?"

- Direction, the user's: the fifth age is only about winning. The Great Work is the making of the philosopher's stone. It is completed in parts. Each part is an alchemical project with an element as its theme, tied to a yield. Each later project is cheaper once one is completed. The fifth age has ways to gain beads for a seat that lacks them. The tone is Renaissance alchemy seen as the future, more arcane than the earlier ages. Strong units and buildings unlock for the endgame.
- Open: the design document `docs/plans/fifth-age-2026-11-26.md` (the parts and their yields, what beads do, how missing beads are gained, length, what rivals can do, the units and buildings, what it means for the wager rework, and what the smallest version for the beta is). Nothing is ruled beyond the direction. The beta checklist line "A fifth age: after the beta (ruled 2026-11-21)" stands until the user changes it.

- Built 2026-11-26 by the Claude session: the Major Second type scale with the larger base at 1600 px wide and above, the floor, the shorter chair card and the scrolling council. Open: the city build list's names are cut shorter at 1728 wide; the last step of a card's text fit is 11 px; windows under 1180 px wide push the close button off the Statecraft screen (older fault).

### Rulings of 2026-11-26: the score, rite prices, text sizes, the fifth age, In play

The user, 2026-11-26, in one message. Each part is quoted where it is ruled.

**The score.** "is the score cumulative or based on the per turn number. If it's cumulative, then adding the total happiness makes sense, if its the per turn use the per turn happiness/authority numbers. +5 happines for 60 turns would then give the score for 5 happiness per turn, until it wears off, just implement it as simply as you can. mark the bot game measurement for yield score as a to do."
- Fact: the yield rows of the score are cumulative. `explainScore` folds `yieldTallies` and `inPlayYieldTallies`, which are lifetime sums.
- Ruled: the score also counts the renown, happiness and authority that sources in play gave, summed over the game, built as simply as possible.
- Weights, the orchestrator's default until measured: renown 0.04 a point; happiness and authority 0.2 for each point held for a turn.
- TO DO: measure the yield part of the score in bot games and set the weights from it.

**Rite prices.** "Ok option A for rite pricing is fine, lets playtest that and see what makes sense after."
- Ruled: a rite costs a flat price by age: 15, 30, 50 and 120 faith in ages I to IV. The rising ladder (20 plus 5 for each rite started) goes.
- Taken with it, as proposed in the same message and not objected to: the great rite needs no prophet, needs a holy city, starts the rite in every town, and costs half a rite price for each town. To be judged in playtest.

**Text sizes.** "FOr orders and doctrines: i think only the 1728+ screen needed to be sized up. The technology chart is probably too big for the 1280 screen. I think the width of elements needs to be slightly bigger for 1728+."
- Ruled: windows under 1600 px wide go back to the sizes they had before commit 10d51025, and the technology chart fits the window there as it did. The crowded council fix stays.
- Ruled: at 1600 px wide and above the larger text stays, and the elements of the Statecraft screen are a little wider.

**The fifth age.** "For the age 5 mechanics: my reasoning for the later project cheaper is, i don't want the optimal playstyle to be to be well-rounded in every yield. each leader has a different deck and they're optimizing for different things, so a science leader isn't stuck trying to generate enough faith to win the game. I'm open to other ways of achieving that same result. I'd also remove a levy for a final project (to win a game you could just levy every single city, and then the winner would just be the person with the most cities to levy). Please fold that into the design document, i haven't looked at it yet, but modify it with this so the first pass matches my vision. Please also include a flavor section, where we can fold in this alchemical final goal into the other ages (changing the science projects, at least), maybe we can include references to alchemical figures like thoth, or hermes trismegorius, or include alchemical instruments into the design of the board/magister's table? feel free to be creative. Please try to be succinct with your ideas, no need to get too in-depth at the moment."
- Ruled: the goal of "later projects are cheaper" is that a specialised empire can win without being rounded in every yield. Other rules that reach the same result are welcome.
- Ruled: no part of the Work is paid by a levy of citizens.
- Open: the document is revised to match, with a short flavour section (the earlier ages, alchemical figures, instruments on the board and the Magister's table). Ideas stay short.

**In play.** "I think the marks in the new in play screen is a bit confusing to read. Could we try some other ideas for displaying yields? Things i like in the design, sorting the cards when clicking yields, i'd also like for the top of the stack to show the highest yield item in the stack, descending order. I like the fewer categories, but i'm not sure why wonders is it's own tab while the others in the 'kept for good' column aren't. Could we use a more thematic word instead of 'kept for good'. I hate the ledger of sources, the cards are a huge part of what make this screen interesting. Take inspiration from other deckbuilding games and how they visualize cards in your next pass."
- Rejected: the grid of dots for yields; the ledger of sources (direction 3).
- Kept: a press on a yield sorts the cards; fewer categories.
- Ruled: the top of each stack is its highest-paying object, in descending order.
- Open: a third pass. Other ways to show yields; a reason or a change for Wonders standing apart; a thematic name in place of "Kept for good"; the cards stay the centre; inspiration from other deckbuilding games.

### Foreign courts and Caravans: the user's comments on the first mock-ups (2026-11-26)

Page: https://claude.ai/artifact/R51QJt4huW9ja6fsytxTWD (source `~/code/webciv-review/screen-flair/courts-caravans-mockups.html`). Seventeen comment threads, in the user's words.

**Foreign courts**

| Where | The user's words | Reading |
|---|---|---|
| Layout A, the heading | "i think i like A a lot more than B, but it has a lot of issues that we need to design for. take another pass? If it's too hard to make work, B seems fine to me." | A is the direction. A second pass is wanted. B is the fallback. |
| "An offer waits" | "could we have a visual difference between a pending offer vs open negotiation? I'd love for them to be very different at a glance, maybe the blue ribbon is saved for an offer from them, or the ribbon is a different color depending on the state?" | Ruled: an offer from them and a proposal of yours look clearly different at a glance, for example by the ribbon's colour. |
| Your side, the whole bar | "i'm worried the top and bottom bars aren't large enough to show everything in the late game." | Open: the shelves must hold a late game's goods. |
| Towns, a town button | "we need a way to scale this, there are going to be so many cities in the late game." | Open: the towns list must scale. |
| The paper, "Jayavarman gives" | "for whatever reason, having the player on the left feels more intuitive? Wdyt, i'm not hard set on this." | A question to the orchestrator. |
| Your side, the portrait | "is the player portrait being smaller intentional?" | A question. |
| Your side, the lock line | "the text here is awkward, remove" | Ruled: remove "Answer Cleopatra's offer first. Then you can propose." The lock must show another way. |
| Luxuries, the small text | "remove subtext here, and for strategic resources." | Ruled: no small text under those two headings. |
| Towns, the small text "peace only" | "no subtext" | Ruled: no small text there. |
| The refusal line on the paper | "i think this modal doesn't need to go, but it's too repetitive of the text on the right." | Ruled: keep the answer on the paper, and do not repeat it at the right. |
| "Declare war" | "let's have this be a big button and not hidden here." | Ruled: Declare war is a large, plain control. |
| The seals on the paper | "lets get rid of the seals, they add to clutter" | Ruled: no seals on the paper. The result of a deal still shows on the paper (ruling of 2026-11-25). |
| Layout B, the head line | "this text is not needed i think" | Ruled: drop "turn 120 · 5 courts met · 2 offers wait". |
| Layout B, the offer section | "scaling for this section needs to be expandable" | Ruled: the deal area grows with its content. |
| Layout B, the leader picture | "leader screen probably too large, i can see the resolution of the image when its scaled up like this." | Ruled: a portrait is never shown larger than its picture holds. |

**Caravans and Roads**

| Where | The user's words | Reading |
|---|---|---|
| Layout A | "this is better, but i don't like that it only shows one option for each recommendation. It feels like we're sacrificing a lot of function here. Maybe one idea is a menu where you can select one city and another and see the proposed yields? Maybe something like B, except the cities are arranged geometrically? Not sure exactly how to scale that for all the foreign cities that will be in view. Regardless, i think we need a screen that shows multiple candidates for each of the categories. One more small thing: the road paving preview should assume that all active trade routes will complete, so that the recommendation for 'paves a road' doesn't recommend a road that will be paved by an existing route." | A is closer. Ruled: several candidates in each category, not one. Ruled: the paving preview treats every active route's road as already laid. Open: a way to pick an origin and a destination and see the yields. |
| Layout B | "this one is interesting but doesn't work in the current build. The UX is confusing to me, you should be able to click a city, and view the routes available from that city, and click a second city to propose a route. I also think the map view will be hard to implement, and would work better if the graphic was a geometric diagram? I'm not sure how this would be implemented otherwise without rendering the actual map. Would it be possible to create a simplified view of the map?" | Ruled: press a town to see the routes from it; press a second town to propose the route. Open: a simplified or geometric view of the map. |

### Standings: no full reckoning (ruled 2026-11-26)

On the page of pictures of the built screen (https://claude.ai/artifact/3F4p9d8zmrFxTj6pUL2wAS), on the picture of the full reckoning, the user: "lets get rid of the full reckoning, i dont think this is actually helpful for players"

- Ruled: the Standings has no "Show the full reckoning" control and no table of every row. The plaques and the rods are the whole screen.

### In play: the user's comments on the third pass (2026-11-26)

Page: https://claude.ai/artifact/NurQt8CNPcjxDFH9bUZYRK (source `~/code/webciv-review/inplay-mock/in-play-third-pass.html`). Eleven comment threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| A. The gem | "i like this, but the pile of cards is a bit too haphazard, maybe a tiny bit of grouping/organization here" | Direction A is chosen. It needs a little grouping. |
| B. The fan | "this one is a lot worse" | Rejected. |
| C. The table | "this one is interesting, but it doesn't look as visually appealing. Could we fold some of these design ideas, like the focus on a smaller set of cards in a row." | Not chosen. Fold in its focus on a smaller set of cards in a row. |
| The card and the gem | "let's do a few versions, the badge kind of looks bad, and i feel like the top right is weird considering our yields show on the bottom of the card in the draft screen, lets make them feel like part of the same system. Maybe we can add some indicator of the yields that are hidden." then "dot indicators? Stripes? ribbons? idk" | Open: a few versions of how the one figure shows. It sits at the foot of the card, as yields do on the draft screen, in one system with it. A mark shows that other yields are hidden. The badge in the top right corner is rejected. |
| The council's group | "same here, maybe the governments/doctrines occupy the first row, with a small space, with a grid of the orders." | Ruled: the government and the Doctrines take the first row, then a small space, then a grid of the Orders. |
| The second group, the cards | "maybe we can show fewer in the grid, but have them in greater detail. I miss the old art frames and visual appeal of the cards." then "Maybe we could have implicit groupings of like types (legacies, wonders, etc) but don't have explicit headings, just separators and things are sorted in their groups in descending order." | Ruled: fewer cards in the grid, each in more detail, with the old art frames of each kind (the wonder plate, the belief tablet, the legacy seal and so on). Like kinds sit together with a separator and no heading, each kind sorted in descending order. |
| The name "Monuments" | "instead of monuments, maybe just, 'active'? or 'standing'? something in that vein is better i think" | Ruled: a name in the vein of "Active" or "Standing", not "Monuments". |
| "seated: you can move these" | "remove subheadings here" | Ruled: no small text beside the group names. |
| "Each card shows its largest yield on it…" | "i think this text isnt needed" | Ruled: remove the line. |
| "you cannot move anything here" | "Remove subtext here" | Ruled: remove it. |
| "43 more, press to open" | "lets have this open full screen" then "the full screen view can have tabs, for beliefs/legacies/wonders/commissions/charters" | Ruled: "more" opens a full screen view with tabs for beliefs, legacies, wonders, commissions and charters. |

### The fifth age: the user's second round of comments (2026-11-26)

Page: https://claude.ai/artifact/Kjc3P4WrKbRLFA7rhHkkbZ (`docs/plans/fifth-age-2026-11-26.md`, the second revision). The user in chat: "ok commented on the tier 5 build. its looking pretty good." Eight new threads, in the user's words. The first round of 25 is recorded at the top of the document.

| Where | The user's words | Reading |
|---|---|---|
| The last step, option A, the sealed vessel | "how about this: the sealed vessel begins a countdown, three turns for each bead. Every city has options to hurry the progress of the bead - contribute their science/culture/production to the countdown. The sealed vessel city has options to spend gold/faith to hurry the progress too.<br><br>Maybe instead of 'the sealed vessel' we call it, the grand ritual or something on theme." | Option A is chosen, changed: the countdown is three turns for each bead. Every town may give its science, culture or production to hurry it. The town that holds the vessel may also spend gold or faith to hurry it. A new name is wanted in the vein of "the grand ritual". |
| The Shew-Stone: "You see every rival's land and armies" | "how about: every enemy city's production queue is revealed. this effect as it stands is too broken, and also slows down the performance of the game." | Changed: it reveals every enemy town's production queue. |
| The Panacea: "Boon: every unit heals fully and every town gains two citizens" | "additionally: unlock a great person" | Changed: it also grants a great person. |
| The Art of Navigation: "A bead the first time you trade with four empires at once" | "lets rework this. What about a building that can only be purchased that gives a bead." | Changed: its bead comes from a building that can only be bought, not built. |
| Multiplication, the name | "this can be the last technology, and can be researched multiple times." | Ruled: it is the last technology of the tree and can be researched again and again. |
| Multiplication, "Each run pays a bead" | "each time the tech is researched, gain a bead." | Ruled. |
| Multiplication, the project of half a base price | "remove" then "once researched, gain a bead. Also gain: +20% to all yields. The technology doubles in price." | Ruled: the project goes. Each time it is researched: a bead and +20% to all yields, and its price doubles. |
| The Tier V Orders table | "all great" | The nine Tier V Orders are approved. |

### Foreign courts and Caravans: the user's comments on the second pass (2026-11-26)

Page: https://claude.ai/artifact/U9aVCXk2dMH8VhCmS3sZ84 (source `~/code/webciv-review/screen-flair/courts-caravans-second-pass.html`, sources and captures in `courts2/`). Eleven comment threads, in the user's words.

**Foreign courts**

| Where | The user's words | Reading |
|---|---|---|
| The section heading | "great." | The layout is approved: the player's column at the left, the leader's at the right, the paper between. |
| "Your proposal", the green ground | "this color feels awkward, how about we use blue here, and a purple ribbon for one of their offers?" | Ruled: your proposal is on blue. An offer from them has a purple ribbon. |
| The heading "Towns" on a shelf | "move towns to bottom" | Ruled: Towns is the last group on each shelf. |
| Deals in force, the "Back Esc" button | "awkward, because there are two corner exits next to each other." | Ruled: no Back button beside the close button. |
| Deals in force, the panel | "lets move the CTA to the bottom right instead, maybe a big button that says "return to offers" or something else that makes sense." | Ruled: the way back from Deals in force is one large button at the bottom right, such as "Return to offers". |

**Caravans and Roads**

| Where | The user's words | Reading |
|---|---|---|
| Layout C, the chart and the route book | "i like this a lot. The map won't be fully revealed to the player for most of the game, make sure we have a solution for that. I think the map could also use more styling in the final version." | Layout C is chosen. Ruled: the chart shows only what the player has explored. The final chart gets more styling. |
| The chart, the town marks | "i dont think we need caravan badges on the map. this map should probably be zoomable because its quite cluttered in the late game." | Ruled: no caravan badges on the chart. The chart can be zoomed. |
| "Deals in force 2" on this screen | "this deals in force isn't needed" | Ruled: no Deals in force door on the Caravans screen. It stays on Foreign courts only. |
| The head, "Your routes pay each turn" | "this route yield also not needed" | Ruled: remove the totals from the head. |
| "a hire costs 105 gold" | "this is not needed, it should show on the button" | Ruled: the price of a hire shows on the hire button only. |
| "Hanseong gets" nothing | "haesong gets nothing should just be omitted" | Ruled: an end of a route that gets nothing is not printed. |

Not commented, taken by the orchestrator's default until the user rules: a bot's offer ends after 10 turns and counts as a refusal (without it, an offer the player ignores blocks that leader for the rest of the game); "Change the terms" stays as a quiet link under Deny.

### The fifth age: the user's third round of comments (2026-11-26)

Page: https://claude.ai/artifact/Kjc3P4WrKbRLFA7rhHkkbZ (`docs/plans/fifth-age-2026-11-26.md`, the third revision). Nine new threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| The title | "i can't help but feel our determinations are fun, but a bit complicated. wdyt?" | A question to the orchestrator. A simpler shape is wanted if it keeps the fun. |
| The last step, the heading "The Vigil of the Furnace" | "whats the last step of creating the philosopher's stone, or the great work, in actual literature? Lets just choose something authentic and go with it, easy to change later" | Ruled: the last step takes its name from the real literature. The orchestrator's answer: Projection, the last of George Ripley's twelve gates, where the finished Stone is cast on base metal and turns it to gold. |
| Decision 1, beads above 7 | "let's just stop counting beads above 7 (the abacus only has 7 beads). maybe we change the required number of beads after playtesting." | Ruled: a seat holds at most 7 beads. Nothing counts above 7. The number needed may change after playtesting. |
| Decision 2, the price of hurry | "leave open for playtesting" | Open by choice. The build uses first figures. |
| Decision 3, who gives science and culture | "town project that gives one of the three yields that town produces" | Ruled: a town hurries the last step by a town project that sends one of three yields that town makes: production, science or culture. |
| Decision 5, Multiplication | "yup" | Ruled: +20% is added each time (20, 40, 60). Prices 6,000, 12,000, 24,000. |
| Decision 6, The Navy Royal | "the navy royal: +40% gold across your empire." | Ruled: The Navy Royal (bought only, once per empire, a bead) gives +40% gold in the whole empire, not +1 movement for ships. |
| Decision 8, how a Tier V Order opens the age | "Yes. Lets tune the exact tier later" | Ruled: a step on the draft ladder deals Tier V Orders, and taking one opens the age. The step's number is tuned later. |
| Decision 14, before or after the beta | "before." | Ruled: the fifth age ships before the beta. This reverses the beta checklist line of 2026-11-21. |

### In play: the user's comments on the fourth pass (2026-11-26)

Page: https://claude.ai/artifact/VpEuQVuK329rB2fxkJdcNA (source `~/code/webciv-review/inplay-mock/in-play-fourth-pass.html`, sources and captures in `src4/`). The user in chat: "ok commented on the in-play tab, i think it's looking very close". Four threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| Foot figure, version (b) Stripes | "yeah i like this one too" | Ruled: one headline figure on the pay plate at the foot, with thin coloured stripes on the foot edge for the other yields. |
| The names | "good" | Ruled: the groups are named Standing and Passing. |
| Layout II, the desk | "this one is way cleaner. I wish the passing section were a bit bigger. I think its a bit too thin" | Ruled: layout II. Passing is larger than a thin strip. |
| The council group | "the council probably doesn't need to be so large, what if we split the left side into 'the council' and 'passing' and hid more of the council? And then have "standing" on the left and "the council and passing" on the right, which makes more sense to my brain." | Ruled: Standing is on the left. The right side holds The council above and Passing below. The council shows fewer cards, with the rest behind "more". |

The earlier rulings on this screen stand (the third pass comments above): the old art frames, like kinds together with a separator and no heading, each sorted in descending order, "more" opening a full screen view with tabs for Beliefs, Legacies, Wonders, Commissions and Charters, a press on a total sorting by that yield, no small text, and a charter showing only what its technology or buildings pay.

### The fifth age: the user's fourth round of comments (2026-11-26)

Page: https://claude.ai/artifact/Kjc3P4WrKbRLFA7rhHkkbZ (`docs/plans/fifth-age-2026-11-26.md`, the fourth revision: one Work on one bar). The user in chat: "ok commented on the fifth age document". Two new threads with three comments, in the user's words. The user also marked eight earlier threads resolved.

| Where | The user's words | Reading |
|---|---|---|
| "The bar has four quarters, and each one is shorter" | "let's just have them be the same length." | Ruled: the four quarters are the same length. The rule that later parts cost less is dropped. |
| The same passage | "the world is notified after each stage that's completed." | Ruled: when a seat completes a stage, every empire is told. |
| "The Reddening is Projection, and it needs 7 beads." | "let's remove the mark system, just 7 turns to win." | Ruled: Projection has no marks. With 7 beads, a seat begins it in a town and wins after 7 turns if it still holds the town. |

The orchestrator reads these as acceptance of the simpler shape with these three changes. Open after them, for the builder's first pass unless the user says otherwise: whether the town projects still hurry Projection (the user's words "just 7 turns to win" read as no); whether the first three quarters keep their boons (yes, nothing was said against them).

- Ruled in chat, 2026-11-26, on the fourth quarter. The user: "three stages on the bar, then projection". The bar has three equal stages (the Blackening, the Whitening, the Yellowing), each with a boon and a notice to every empire. Projection, the Reddening, follows: 7 beads, one town that every empire sees, and a win after 7 turns if the seat still holds the town.

### A simplification pass before the beta (2026-11-26)

The user, 2026-11-26: "one thing i'm worried about: the game is very complex. I think we'll need to do a simplification pass at some point before the game launches for beta."

- Open: an audit of every system a new player must learn and when each first appears, then a choice for each confusing one: cut, merge, or delay to a later age. Not started. It is on the beta checklist.

### Foreign courts: the user's comments on the built screen (2026-11-26)

Page of pictures of the built screen: https://claude.ai/artifact/YDiJy5tePJcUNdT3uxgNkp (pictures in `~/code/webciv-review/courts-shots/`). Five threads, in the user's words.

| Picture | The user's words | Reading |
|---|---|---|
| An offer from them | "10 turns to answer is probably unneeded" | Ruled: the paper does not print how many turns are left to answer. The 10-turn rule itself stays. |
| An offer at 1728 by 1117 | "i think this bottom text isn't needed" | Ruled: remove the sentence at the foot of the paper ("If you accept, you get Silk for 20 turns and 30 gold at once. Cleopatra gets Spices for 20 turns."). |
| Your proposal at 1728 by 1117 | "this bottom text is also unnecesssary" | Ruled: remove the line at the foot of your proposal ("You are offering your last copy of Coffee. You lose its use while the deal runs."). |
| You deny | "mansa musa shouldn't be crossed out in this" | Ruled: a denied offer does not strike through the leader's name in the paper's title. |
| Declare war, the confirm step | "remove "this is what follows" and remove the last two bullets. Lets format the first two bullets as just two short sentences. "Your deals end, and all caravans return to their sender"." | Ruled: the confirm card has no lead line and no bullets. It says, in short plain sentences, that your deals end and all caravans return to their sender. |

### Caravans and Roads: the user's comments on the built screen (2026-11-26)

Page of pictures of the built screen: https://claude.ai/artifact/AJMtY9JK8YYqWMJTtc3QiL (pictures in `~/code/webciv-review/caravans-shots/`). The user in chat: "caravans looks good, but i'm wondering if there's more to make the map better, check my comment. Maybe the zoom can focus on a route once it's selected?" Two threads, in the user's words.

| Picture | The user's words | Reading |
|---|---|---|
| At rest, late game | "is it possible to make this graphic more readable? maybe hide city names so that aren't selected, make the map a little less detailed, idk" | Ruled: the chart is calmer. Town names show only for chosen or pointed-at towns. The land and water are drawn in less detail. |
| The Running tab, the roads strip | "roads each turn is just city connections - road maintenence right? Lets just remove." | Ruled: remove "Roads each turn" from the strip. (It is connection income less road maintenance.) |
| In chat | "Maybe the zoom can focus on a route once it's selected?" | Ruled: when a route is chosen, the chart moves and zooms to show that route. |

### In play: the user's comments on the built screen (2026-11-26)

Page of pictures of the built screen: https://claude.ai/artifact/YHApszfG8R4ffTFvk6Af5m (pictures in `~/code/webciv-review/inplay-shots/`). Three threads, in the user's words.

| Picture | The user's words | Reading |
|---|---|---|
| At rest at 1728 by 1117 | "could we preserve the aspect ratios? It's fine if we leave space at the bottom" | Ruled: every object keeps the shape of its own form at every window size. A larger window does not stretch cards taller. Empty space at the foot is acceptable. |
| An open commission under the pointer | "these feel very large, could we keep a consistent size and aspect ratio with what we had before" | Ruled: the cards in this group, and a card lifted under the pointer, keep the size and shape the screen used before this build. |
| The same picture | "passing feels unclear now, when its under the council. what's a good word here, something along the lines of temporary, transient, not sure." | Open: a clearer name than "Passing". The orchestrator's default until the user rules: "Temporary", the name today's screen already uses for that column. |

### An art pass, later (2026-11-26)

On the empire building card, which uses one engraved stand-in for all 17 buildings. The user, 2026-11-26: "ok mark that as a to-do, we'll do an art pass down the road".

- Deferred: paintings for the empire buildings, and the other stand-in pictures (rite emblems, the altar, head bands, seal marks). It is on the beta checklist as "An art pass". No prompts are written for the empire buildings yet.

- Built 2026-11-26 by the Claude session, in one commit: the Rites tab, Foreign courts, Caravans and Roads with its chart, and the In play screen, each with the user's comments on its built pictures. Save version 271. Open: the recorded bot games need a new record; rite emblems, seal marks and head bands are stand-ins; a charter that opens an improvement, a unit or a rite has no figure.

### Caravans chart: the style (2026-11-26)

The user on the built chart, 2026-11-26: "the caravan screen is a ton better. i think the outline thickness and color palette make it feel very boring/uninspired, what are some styling options we could do? No need to build yet, lets brainstorm". Style studies on a real map: https://claude.ai/artifact/8g1BpoA98zsfJnUbLyd8Gi (source `~/code/webciv-review/caravans-shots/chart-styles.html`, sources in `styles/`): A paper on the dark table, B lapis and gilt, C gouache, D engraved atlas, E gilt on lampblack, and a row of dials on A's ground. Seven comment threads, all on style A and its dials, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| Style A, the land's shape | "my one gripe: I don't like the general shape, it looks very rounded/jagged, the shapes feel kind of unnatural, too illustrator pen tool. Could we somehow 'smooth out' the shape or something, i'm not sure how to describe it. I'm willing to sacrific accuracy to make the shape a bit more appealing" | Style A is the direction ("my one gripe"). Open: a more natural shape for the land. Accuracy may be given up for it. |
| Dial: coast weight, "Medium (used in A)" | "this one" | Ruled: the medium coast line. |
| Dial: waterlines, "On" | "i like the water lines" | Ruled: fine lines along the coast in the sea. |
| Dial: territory wash, "On (used in A)" | "territory wash is good" | Ruled: a wash of each empire's colour on its land. |
| Dial: town marks, "Seals (used in A)" | "seals" | Ruled: towns are wax seals. |
| Dial: the unknown, "Plain, soft edge (used in A)" | "maybe it could be slightly less fuzzy?" | Ruled: the plain treatment with a firmer edge. |
| Dial: landmarks, "On" | "i quite like the landmarks" | Ruled: a few small engraved hills and trees. |

The orchestrator's default for the territory wash until the user rules otherwise: it shows each hex's owner as the seat last saw it, not today's true owner.

- The user, 2026-11-26, on the chart's colours: "one note: i like A's plain gray ocean, could we pair it with goache's land colors". Open: the shape study also shows style A's grey sea with style C's gouache land colours, for the user to compare with A's parchment land.

### Caravans chart: shape and palette ruled (2026-11-26)

Shape study: https://claude.ai/artifact/YJDSuqVyLZeAWdY1ZfxsPc (source `~/code/webciv-review/caravans-shots/chart-shapes.html`, code in `styles/shapes.mjs` and `styles/check-shapes.mjs`). The user, 2026-11-26: "4 is great. lets make the unknown a lighter grey, use the gauche palette for land/territory shading."

- Ruled: the land's shape is shape 4, the hand-drawn coast (the land mask blurred and contoured, then a small seeded wobble at two scales and an uneven ink line).
- Ruled: the unknown is a lighter grey than the sea.
- Ruled: land and territory use the gouache palette as flat planes: the seat's own land in salmon, unclaimed land in cream, other empires in muted planes. The sea stays style A's plain dark grey.
- With the dials ruled earlier the same day: medium coast line, waterlines, seals for towns, landmarks, a red chosen route with a dark casing.

### After the first play on the new screens (2026-11-26)

The user, 2026-11-26, after the builds reached the play server: "ah ok, the in play screen has the government cards looking way too small compared to the other cards, could we rebalance the sizing? Also, we need designs for the other religion page tabs outside the rites. We should have the recruitment of religious units also feel similar to the selection of rites (doesn't need to be the exact same UI but similar in theme/interaction). It also needs to feel consistent with the black background of the rites screen (full screen, dark background, same navigation tabs)"

- Ruled, In play: the council's cards (the government, the Doctrines and the Orders) are too small beside the other cards. Rebalance the sizes.
- Open, the Faith sheet: designs for the tabs other than Rites (Religion and followers, Bonuses), in the Rites tab's form: full screen, the dark ground, the same tabs.
- Open, religious units: recruiting them should feel like choosing a rite, in theme and in interaction, though not the same interface.

- The user, 2026-11-26, on the built chart: "i like it! just to verify, the color of the empire should roughly correspond with your leader choice, right?" It did not for the seat's own land, which was a fixed salmon. Built: the seat's own land takes its banner colour, mixed more strongly than the other empires' (55% against 30%), held light and coloured, and kept apart from neighbours. Pictures with several leaders: https://claude.ai/artifact/Hjpzemp8r56ZPEgc94kvQM . The user: "great".

### Faith sheet tabs: the user's comments on the first mock-ups (2026-11-26)

Page: https://claude.ai/artifact/KcCAaZjgVG9U9YBk2q8hdN (source `~/code/webciv-review/rites-shots/faith-tabs-mockups.html`). Six threads, in the user's words. The first mock-ups reused the Rites tab's ring of towns on every tab, on the orchestrator's brief. The user rejects that.

| Where | The user's words | Reading |
|---|---|---|
| Clergy, concept A (its own tab) | "this is confusing because it looks exactly like the rites tab, could we make the middle section different? It should have its own bespoke design. I don't like B either, it should be separate from rites." | Ruled: recruiting is its own tab, separate from Rites. It must not look like the Rites tab. It gets its own design. |
| Followers, concept A (the ring of faith) | "again, the assignment was not to copy past the rites design. could we make a bespoke design that fits the gameplay goals here?" | Rejected. A design made for this tab's own purpose is wanted. |
| Followers, concept B (bands) | "this is useful information, but too boring." | Rejected as drawn. The information is wanted. |
| Followers, concept B, the hint text | "the text here is too long, and the descriptions from hovering too verbose." | Ruled: short text, and short hover descriptions. |
| Followers, concept B | "maybe some kind of star chart here, where the larger the star, the more followers/larger city? links between stars show pressure, and they're arranged visually kind of like the map? Thats just one idea, lets get more creative here." | An idea to try: towns as stars placed as on the map, sized by followers or town size, with links for pressure. More creative options are wanted. |
| Bonuses | "this is fine. What is the 'founder's share'? I almost feel like the rites and holy city section isn't needed, maybe we can just have this page be more graphic with a larger splash? What other elements are useful here for the player, just having a 'your gods' and 'beliefs' section feels a bit plain" | The tablets are fine. Remove the rites and holy city section. Make the page more graphic, with a larger picture. Open: what else is useful there. A question on the founder's share. |

What stays from the user's first words: every tab is full screen, on the dark ground, with the same tabs in the head; recruiting should feel akin to choosing a rite in theme and interaction, and need not be the same interface.

- The user, 2026-11-26, while the second pass of the Faith sheet tabs was being drawn: "idea: the principal use case for the clergy recruitment is to gain a prophet to create a holy city, and to gain units to spread religion. In theory, that has a lot of overlap with the map of religious pressure. Maybe we can have the clergy recruitment on the same map of religious pressure, have one version where that's visualized. THe other ideas seem interesting, lets keep the deisgner on those." Open: the second pass also shows one version where clergy are recruited on the map of religious pressure, beside the separate Clergy concepts and the other followers concepts.

### Suggestions for what to research and what to build (2026-11-26)

The user, 2026-11-26: "one more thing: i think newer players need guidance on what to build and what to research. We should show suggestions for the next technology to research in the star chart, and suggestions of what next to build in a city, similar to the advisors in civ 5. Maybe we can have different colors highlighting suggestions (get bronzeworking for a better military unit, get plantations because you have olives, etc). Could you do a design pass on this too?"

- Open: a design pass with mock-ups. Suggestions for the next technology on the technology chart and for the next build in a town, each with a short reason in plain words, in the manner of the advisors of Civilization V, perhaps with a colour for each kind of advice. Nothing is built until the user approves.

### Test discipline (ruled 2026-11-26)

The user, 2026-11-26: "heads up, i'm having astra re-do our testing suite, tests should be much faster now." and then: "in general, lets have subagents only run their own tests. lets save the full test suite for merges into the decks branch, which i guess we use for testing now."

- Ruled: a subagent runs only the test files of its own change.
- Ruled: the full test suite runs when work is merged into the `decks` branch. `decks` is the testing branch; the play server follows it.
- Astra is reworking the test suite. The commands in CLAUDE.md ("Commands & test discipline") may be out of date until that lands; the orchestrator reads the current commands before each full run. CLAUDE.md itself is not edited without the user's approval.

### Faith sheet tabs, second pass: the user's comments (2026-11-26)

Page: https://claude.ai/artifact/WzXwkfkG5Cgo3WscpuiihD (source `~/code/webciv-review/rites-shots/faith-tabs-second-pass.html`). Eight threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| Followers, the star chart | "lets do the combined version. Could we have a rough outline of the landmass so it's clear its a map. The moving lines are too much, lets just use different thicknesses to show pressure magnitude. The star representing a religion is unclear, lets just have it show influence from whatever city it's coming from. I'm imagining the star chart can zoom in and out to see pressure in other areas of the world. I'd also like to not show actions on unowned cities, that's counterintuitive. Could we have a small rail/panel listing the available religious units, and you can click a unit portrait and then a city to call one there. Make sure its easy to tell at a glance which cities are yours, maybe the outline could be leader color, and the body of the star is the color of your religion." | Ruled: the combined tab (clergy on the map of pressure). Changes: a rough outline of the land; no moving lines, thickness shows how much pressure; no separate star for a religion, pressure is drawn from the town it comes from; the chart zooms in and out; no acts offered on towns the player does not own; a small rail of the religious units, press a unit's portrait and then a town of yours to call it there; own towns clear at a glance, perhaps the outline in the leader's colour and the body in the religion's colour. |
| The star chart, a line between towns | "would be nice for the link between cities to be hoverable and show a breakdown of the pressure (+X from holy site, +X from trade route, etc)" | Ruled: hover a line to see the parts of its pressure. |
| The world's religions table | "i like this, it's useful" | Kept. |
| Clergy, the purposes | "boring, list will be way too long in the late game" | Rejected. |
| Bonuses, the large painting | "i think the splash isn't helpful, could we redo this with a focus on the beliefs. I think i like what we had earlier better. Maybe statistics like total followers or other important information could go here too?" | Rejected: no large painting. The beliefs are the focus, as in the first pass's tablets. Add figures such as total followers. |
| Bonuses, "Abroad: the founder's share" | "let's just get rid of the 'abroad: founders share' section, i want to remove that from the game eventually" | Ruled: not shown. Noted for later: the user wants the founder's share removed from the game. |
| Bonuses, "Where it stands" | "this is interesting, this can reflect global information that the player hasn't seen yet." | Read as approval. The orchestrator's reading: it may count religions and towns the player has not met. To confirm with the user. |
| Bonuses, "The next belief: draw it" | "i like this, this could also call a prophet when you don't have one" | Kept. When the player has no prophet, the same button calls one. |

### Suggestions for research and building: the user's comments on the design pass (2026-11-26)

Page: https://claude.ai/artifact/LWHxPPitFr4iTuspVU1YBv (source and toys in `~/code/webciv-review/advice-mock/`). The user in chat: "commented on the advice, it looks very helpful! just styling comments". Twelve threads, in the user's words. Ruled: build it, with these changes. First version: reasons from plain facts in the player's empire, no call to the bots.

| Where | The user's words | Reading |
|---|---|---|
| Technology chart | "feedback: i love the functionality, the reasons look great when you hover the technology. Could we have the recommendation show as just a badge without text? I like the star icon + color. Let's have the 'wealth' indicator give advice for gold and production, rename it to 'economy'. For the advice at the bottom, just list the name of the technology with the highlight. We also dont need the 'step 1 of 2', clicking a technology that's recommended will already correctly queue it." | The mark on a node is a badge: the kind's shape in its colour, no text. Four kinds: Arms, Growth, Economy (gold and production), Learning. The strip at the foot lists only technology names, each with its highlight. No "Step 1 of 2". |
| Technology chart | "let's have the badge show on the top right of the technology" | The badge sits at the node's top right. |
| Technology chart, the hover card | "i dont like the colorful bar on the side of the expanded hint, lets make it show prominently (player can't miss it) but integrate it with the design of the information popover." | The advice block in the node's card has no coloured side bar. It is prominent and in the card's own style. |
| Technology chart, the fading note | "i dont think we need this, just have it show persistently" | A suggestion stays until its fact changes. No fading. |
| Technology chart, the foot strip | "clicking this should probably queue the technology" then "showing the tab in addition to queueing is great." | Pressing a name in the foot strip queues that technology, and also shows that technology's card. |
| Technology chart, the foot | "make sure the queue that shows here will properly not overflow into the advice column" | The research plan at the foot must never run into the advice strip. |
| Technology chart, the era band | "While we're at it, could we remove this off-gray background, we can just use one background color. Keep the \"era I omens\" text." | One background colour across the chart. The age labels stay. |
| City build list, the row | "i think just a badge is fine. no text" | The row's mark is the badge alone. |
| City build list, the buy price | "let's just put a badge on this buy button, top right, instead of the highlight" | A suggestion to buy is a badge at the top right of the buy button, no ring. |
| City build list | "i think this is unneeded" | The orchestrator's reading: the chip at the head of the list ("Advice: a Worker") is removed. To confirm from the built screen. |
| City build list, the reason | "could we have this reason show on hover, on the left side?" | The reason is not printed under the row. It shows in the row's hover card, at the left of the list. |
| City build list, the hover card | "again, i dont like the colorful bar on the left, let's have it feel more integrated with the design." | No coloured side bar in the city's card either. |

Not commented, kept from the design: at most three suggestions on the chart; nothing shown when nothing is clearly best; one switch in the settings, on for a new player.

### Faith sheet, final design: approved with changes (2026-11-26)

Page: https://claude.ai/artifact/T9NhMMBzDBW7hAmnJMu919 (source and toys in `~/code/webciv-review/rites-shots/faith-final.html` and `faith-final/`). The user in chat: "ok commented on the faith sheet. One note, it runs pretty slowly in the browser, pay attention to the performance of the page when building it". Four threads, in the user's words. Ruled: build the Spread tab and the Bonuses tab from this design, with these changes. The sheet's tabs become Rites, Spread, Bonuses.

| Where | The user's words | Reading |
|---|---|---|
| Spread, units in the field | "let's just not show existing units, i think it'll be hard to place on the map if not on a city." | Units the player already has are not drawn on the chart. |
| Spread, the land | "for the borders, let's use the same hand drawn shape as the caravans page" | The land outline uses the Caravans chart's shape (`src/ui/chartShape.ts`). |
| Spread, the unit rail | "unit portraits probably need to be bigger on the bigger window" | Larger portraits at 1600 px wide and above. |
| Bonuses | "sure, this works" | Approved as drawn. Defaults taken: "where it stands" counts the whole world with unmet religions unnamed; a religion keeps its founder's banner colour. |
| The whole page | "it runs pretty slowly in the browser, pay attention to the performance of the page when building it" | The built screen must be fast: measure it, no per-frame work, no heavy filters or blurs over the chart. |

- The user, 2026-11-26, on the suggestions build: "could you elaborate what you mean by 'plain facts' and no calls to the bots? Are the suggestions based on the bot's reading of priority, that would be cool" and then "astra is no longer working on the bots, so you're good to proceed, lets just build the bot rankings in now, and the bot ranking could be a useful guide for whether or not to show a suggestion". Ruled: the first build includes the bots' ranking. The bots' valuation orders the suggestions and decides whether one shows at all; a fact from the player's own empire still writes the reason, and nothing the seat cannot see may leak. Astra no longer works on the bots, so this session may edit `src/ai/`.

- The user, 2026-11-26, playing with the suggestions: an inland capital was told to learn Sailing for a Lighthouse (fixed: a building is a reason only if a town can stand it); then "i had plantations and a mining resource near my capital, why didn't it suggest those? The early game should probably look at hexes in the three hex ring around my capital, no?" (fixed: the suggestions read every hex in a town's reach, and a resource whose technology can be researched now always shows); then "what about cases like plantations, which supply both happiness and gold. Are we separating yields in the recommendations and missing out on recommendations that cross yield boundaries? We should probably give the strongest suggestions, and then label the suggestion with it's highest value yield." Ruled: the strongest suggestions show, whatever their kinds; the kind is a label taken from the largest yield, and two of one kind may show.

### The bots' technology valuation, and the suggestions that read it (ruled 2026-11-26)

Found while the user played with the suggestions: on a first-turn inland capital with one Olives hex and three camp resources in its borders, the bots' technology table (`techGoalTable`, `src/ai/bot.ts`) scored Calendar 22 (holding one more technology 14, the Tithes project 7.8) and Husbandry 14 (holding one more technology 14), with no term for the Plantations or Camps a Worker could then build; and it scored Sailing 153 (Trireme 62, "Lighthouse in 1 town that would raise it" 59) though the town is inland.

The user, 2026-11-26: "i actually don't mind if the bots valued a technology that was unexpected to me, i just want to make sure the bot evaluation wasn't bugged. Instead of programming specific cases into the logic, lets improve how the bots play and reuse the logic. please take a look and fix the bots, undo any specific evaluation cases that are suggestion specific."

- Ruled: fix the bots' valuation where it is wrong, at its cause. The suggestions reuse the bots' valuation; they hold no ranking logic of their own.
- Ruled: remove from `src/ui/suggestions.ts` the evaluation added for the suggestions alone: the ordering of resource suggestions by the land they open, and the rule that a resource suggestion shows whatever the bots rank. What stays is fact gathering and honest wording: reading the hexes in a town's reach, counting every hex a technology opens, a reason only for a building a town can stand, and the user's ruling that the strongest show whatever their kinds.

### Religious reach (ruled 2026-11-26)

The user, 2026-11-26: "ok lets modify - holy sites should reach 10 tiles, towns should reach 6 tiles. proclaim from a prophet should reach 15 tiles, an apostle should reach 10 tiles. I find religious combat to be quite boring in civ, what's a good way to fight for religious pressure with some kind of historical analog?"

- Ruled and built: `rules.religion.siteRange` 6 to 10, `cityRange` 3 to 6, `bombRange` 10 to 15 (`data/rules.json`); `apostle.proclaimRange` 6 to 10 (`data/religion.json`). Strengths are unchanged.
- Not changed, to confirm with the user: the cards that add to these reaches now add to larger figures. Liturgy (a technology) adds 6 hexes to a holy site, so 16. Itinerant Preachers (a belief) adds 5 to a town, so 11. Mission Houses (a Devotion Order) adds 50% to a proclamation's reach, so 22 for a prophet and 15 for an apostle.
- Open: a way to contest religious pressure that is not unit combat, with a historical model. Ideas given in chat; nothing built.
- The user, 2026-11-26, on the totals with the cards that add reach (Liturgy 16, Itinerant Preachers 11, Mission Houses 22 for a prophet and 15 for an apostle): "The totals are fine." Ruled: the additions stay.

### Playtest notes and rulings of 2026-11-27 (after the user's game)

The user, 2026-11-27, in one message. Each part is quoted and given a letter that the build briefs cite.

**A. Religion.** "let's give the apostle a build ability (mission) that can only be built in neutral territory. It presses with half the strength of a city, but extends 12 tiles. We'd probably also need to add missions to the star chart. Let's deem it that capital cities press with twice the strength. Otherwise, i don't want to add too many complicated mechanics. Let's also add back pressing through roads."
- Ruled: an apostle may build a mission on a hex no empire owns. A mission presses its builder's religion at half a town's strength, out to 12 hexes. A capital that follows a religion presses it at twice a town's strength. Pressure travels along roads again (the earlier rule, restored). Missions show on the Spread chart. No other new mechanics.

**B. Floating gardens.** "floating gardens should be removed from the game, i thought we'd done that earlier."
- Ruled: remove (retire the row; keep saves loading).

**C. Age IV cards.** "The age 4 cards are boring, they're all related to the magnum opus, so we'll need to rework them once astra completes its age 5 build."
- Noted for after the fifth age build.

**D. Rites tab.** "For the rites screen, the upper right is not a good place to put the cost of a rite, could we have it integrated in that middle section, so its very clear how much a rite costs?"
- Ruled: the price of a rite shows in the middle section.

**E. Age IV technologies.** "The age 4 tech tree needs some work, the observatory and printing house are extremely strong, but everything else in that age feels lackluster. We probably need better unlocks for some of the age 4 techs, some of them basically unlock jsut a single unit. Geomancy should probably be removed, along with surveying and replaced with something else."
- Open: a design pass, for the user's approval.

**F. Fog of war.** "We should update how fog of war works: players should be able to see the position of new cities and city borders. Lets not fade cities that are out of view, the 'last seen' indicator is confusing and unneeded. lets try to copy civ's rules on this. The star chart should show the relevant religion stats of rival cities, and their religious pressure should just show on the chart even when they're not visible. new cities should appear here too. Same with the trade route screen, new cities and city borders should appear there."
- Ruled: on land a seat has explored, towns and borders show as they are now, new towns included. A town out of sight is not faded and carries no "last seen" mark. The Spread chart shows rival towns' religion figures and their pressure when they are not in sight, and new towns. The Caravans chart shows new towns and borders too.

**G. Trade routes.** "Unlocking currency should unlock 1 trade route for free. All trade route related wonders should give 2 additional trade routes."
- Ruled as written.

**H. Beta checklist.** "Add \"coastal mapgen pass\" to the beta checklist, I think there are too few sea resources to go predominantly coastal currently. Also add \"mapgen pass\" to the checklist, i think the current map is a tad too big for 6 players."

**I. Roads.** "I wish the styling/rendering for the roads wasn't so straight and rigid, let's have them also look hand drawn and approximate."
- Ruled: roads on the board drawn with a hand-drawn, approximate line.

**J. Bots' deals.** "The bots tend to offer too many strategic for luxury deals that i deny, at the very least let's prevent the bots from proposing the same deal multiple times within some turn cooldown."
- Ruled: a bot does not propose a deal the player refused again within a number of turns.

**K. Foreign courts.** "Let's have the banners on the right be their civ banners and not the leader portrait, and make the leader banners on the two sides slightly larger. Let's also mute the blue/purple slightly, slightly desaturate and darken the color. Luxuries on loan should just not show on the trade screen."
- Ruled as written.

**L. Card tiers.** "One more meta point: it feels like some of the scaling options on tier 2 are too good, and are competitive with tier 3/4 cards. Also, I think we should tone down the power level in tier 3, and move some of the build defining cards to tier 4, what do you think?"
- Open: the orchestrator's view is asked; then a pass with C.

**M. Improvements through the ages.** "I also think the tech tree should upgrade mines and lumber mills throughout the ages. Quarries probably need a bit of love too."
- Open: part of the design pass E.

### One victory screen: the bead race and the Abacus together (2026-11-27)

The user, 2026-11-27: "ok, lets add one more design pass: i want to combine the bead race screen and the abacus screen so they're just a single page. For now, leave out the information in the bead race screen about how to gain a bead, because i want to go through and make it such that wagers are the only way to gain a bead (remove the science projects that gain beads). Clicking the beads on the top bar should bring up this screen, which should show the abacus and the wagers of the age, along with every leader's progress. Let's include a reworked wager screen for this too, i don't mind making splash art for each of the wagers. Victory progress should be the focus of this screen. Try to be creative, and make these screens feel like a game in a similar way we did for the trade/faith screens"

- Open: a design pass with working mock-ups. One page that joins the bead race screen and the Abacus screen: the abacus, the wagers of the age, and every leader's progress, with victory progress as the focus. The beads on the top bar open it. It leaves out how a bead is gained. A reworked wager screen is part of it; each wager may have its own splash art, which the user will make.
- Stated intent, not yet a ruling to build: wagers become the only way to gain a bead, and the science projects that gain beads are removed. To reconcile with `docs/plans/fifth-age-2026-11-26.md`, which gives beads from other sources (the Multiplication technology, the Navy Royal, the captor of a Projection town).

### Age IV technologies, improvements and card tiers: the user's comments (2026-11-27)

Page: https://claude.ai/artifact/5Z57Xtox7tcBDaoN8xJWER (source `docs/plans/age-four-and-tiers-2026-11-27.md`). 28 threads, in the user's words, with the place each was pinned. The row a comment sits on is found from the document's tables; the designer maps each one in the document itself.

**E.2 The Observatory and the Printing House**
- Table row 1: "good"
- Table row 2 (two comments): "we don't need two science buildings of the age, especially too game defining ones. Let's make this a cultural/economic building" and "+10% culture, trade routes leaving this city gain +3 gold and +3 culture."
- Row "+2 production, +10% production in its town, +15% production toward units. It takes the Printing House's production": "remove the +15% production towards units. +4 production, +10% production in its town."
- Row "Natural Philosophy (3,250). The name fits, and a thin technology gains a building": "sure"
- Row "The Astrolabe. An inland empire then gets something from The Astrolabe": "let's remove the turning heavens. My thoughts on this: I want to re-orient these projects around the alchemy theme. Maybe these become strong empire buildings that fit the theme and don't award a bead, wdyt?"

**E.3 A better unlock for each thin technology**
- Row "Crossbowman. Mines +1 production (moved from Geomancy). Lumber mills +1 production (new, part M)": "great"
- Row "Trebuchet, shows Niter, Observatory": "great"
- Row "One more trade route. Units move twice as far along roads. ...": "How about: 2 more trade routes, trade routes gain +3 gold. Units move twice as far along roads."
- Row "Bank: +4 gold and +20% gold. The route condition goes. One less thing to read": "good"
- Row "Inquisitor with two charges. Apostles gain +1 charge. Missions (ruling A ...) ...": "Should missions appear earlier? Lets try this for now. Keep the missions at half strength, i think they're somewhat abusable for the faith player. In terms of counterplay, I think there should be a corresponding age 4 empire building that decreases the pressure from roads, trade routes and missions. A civilization at war with you should also be able to pillage the missions."
- Row "The same, and quarries +1 production (part M)": "great"

**E.4 Geomancy**
- Row "+3 authority, the same shape as Code of Laws. Your gold buys 50% more hexes. ...": "how about: +3 authority. New cities start with +3 population and +3 hexes."

**E.5 Surveying, the age II charter technology**
- "I meant the action, sorry. the current surveying charter is fine."

**M.2 The proposed ladder**
- Rows "Quarries +1 production" (twice), "Mines +1 production", "Lumber mills +1 production (the sawmill)", "Mines +1 production (moved from Geomancy) and lumber mills +1 production": "great" on each of the five.

**L.5 Options, simplest first**
- "Option 1: slower growth, no cap (recommended for the counters).": "these are good, unless otherwise noted"
- Row "+1% science and culture for every rank earned, at most +30%": "this ones fine" and "ranks are earned slowly"
- Row "+1 faith and +1 culture for each rite started, and again for each ten turns kept": "keep this one."
- Row "+1 production and +1 gold each time a town grows past its largest size": "this is fine as is."
- "Option 3: move the 'pays twice' cards from tier 3 to tier 4. Candidates, two for each deck:": "are these in the game currently? These are good to move to tier 4"
- Row "You may build a second copy of every empire building": "this one keep in tier 3"
- Row "The bonuses your Orders give to improved tiles are doubled": "let's buff this: the bonuses your _cards_ give to improved tiles are doubled. Includes great people and wonders and doctrines."
- "What fills tier 3: plain tier 4 cards moved down. ...": "great"
- Row "Your ships gain +6 strength and +1 movement": "+4 strength"
- The section heading: "do both option 1 and 3."

### City panel: the build queue's hover card (2026-11-27)

The user, 2026-11-27: "In the city panel, hovering over the build queue item should make the hover panel appear on the side to the left, instead of the top of the page. It should also link to the compendium item. I notice some of the descriptions are missing the building effects, could you build a description there that explains what a given building will yield, similar to how tile yields are explained in the hover over panel? for example, the smithy should say that it gains 3 production from 3 strategic resources, or something along those lines"

- Ruled: the card for an item in the build queue opens at the left of the list, not at the top of the page. It links to the item's Compendium entry. A building's card lists what the building will pay in this town, line by line with the cause of each line, as a hex's card does for its yields (for example the Smithy: production from each strategic resource the town works).

- The user, 2026-11-27, on the age IV build spec (`docs/plans/age-four-and-tiers-build-2026-11-27.md`), asked whether to include the three alchemy buildings, The Consistory and the pillage rule for missions: "thats fine, remove the survey action." Ruled: build the spec with those included. The Survey action is removed.

### The victory page and the wager screen: the user's reply to the first mock-ups (2026-11-27)

Page: https://claude.ai/artifact/XjfbnHsVWw9vPSCQufC1Rs . The user, 2026-11-27: "For the abacaus screen, please re-use the abacus screen that's already in the game. I don't like either of the mocks for the wager screen, tbh. I want it to feel like an actual wager, like some element of gamblin with a mystic figure, or some high stakes decision at the magister table playing this game. Maybe we lean into the magister's desk imagery? Or some kind of renaissance era game of chance?"

- Ruled: the victory page is built on the Abacus screen the game already has (`src/ui/abacusScreen.ts`), not on a new counting frame.
- Rejected: both wager concepts (the Vessel and the Deed).
- Open: a second pass on the wager screen. It should feel like a real wager: gambling with a mystic figure, or a high-stakes decision at the Magister's table, or a Renaissance game of chance.

### The Ledger and the Census; roads' pressure; the mission field (2026-11-27)

The user, 2026-11-27: "Let's do a pass on the ledger and the census. i don't think the player really needs all the information currently in the ledger, lets cut down on the information massively, and move the graphs to an endgame option to view. The census works as is, but i want it to feel more thematic, like it's hesiod or herodotus writing about the wonders of the world, i'd love for that to come across. happy to make splash for this as always. And yes, you're ok to make the mission change to the hexes. For roads: let's say roads press at 1/4th the strength of cities, and long road makes it 1:1."

- Open: a design pass on the Ledger (far less information; the graphs move to a view offered at the end of a game) and the Census (the same content, in the voice and look of Hesiod or Herodotus writing about the wonders of the world; the user will make splash art).
- Ruled: CLAUDE.md's list of mutable tile fields gains the mission's field (`missionFaith`).
- Ruled: a road presses at one quarter of a town's strength. The Long Road (a belief) makes a road press at a town's full strength.

### Victory page and wagers, second pass: the user's comments (2026-11-27)

Page: https://claude.ai/artifact/NUocDFiByt7w8Rp8hwQcZp . The user in chat: "i did not like this design, lets try again. i commented on the abacus page doc." Seven threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| The Abacus, the line "7 beads open the Magnum Opus; finishing it mints the golden bead" | "golden bead is no longer valid right?" | The line goes. Under the fifth age design the game is won by Projection, not by a golden bead. |
| The Abacus, the wager panel at the right | "this panel feels confusing and out of place for me." | Rejected. |
| The Abacus, the whole sheet | "can we give this a styling pass, didn't we rule that full page screens should be grey? Could we have the abacus render be the entire panel, and the informational items render over it, instead of having it just render in this small box?" and "Can we make the design feel cohesive, like it's one thing and the wager that's chosen with the milestones feel like part of the design? I feel like the left bottom panel jsut rehash the info already on the abacus. The portrait icons also look awkward next to the names." | The sheet takes the dark ground of the other full-page screens. The abacus render fills the whole panel, and information sits over it. The chosen wager and its milestones are part of the one design. The table under the frame that repeats the abacus goes. The small portraits beside the names go or change. |
| The Magister's table | "this is probably closest to what i was thinking, but the design feels pretty amateur. I was imagining a detailed alchemical table, or a desk with medieval instruments, etc. The portrait of Hermes trismegistus feels haphazardly placed. I think the \"in progress\" and \"kept\" \"lost\" screens should be integrated with the first abacus screen, where it should show progress on the milestones. could we make the entire design between these two cohesive? The offer should be its own page, while the abacus and milestone tracking a separate page i think." | The direction is the Magister's table, drawn far better: a detailed alchemical table or a desk with medieval instruments, with the figure placed with intent. Two pages: the offer is its own page; the Abacus page tracks the milestones and holds the states in progress, kept and lost. The two pages share one design. |
| The Magister's table | "are there medieval games we could use as inspiration for styling? Maybe something like backgammon idk" | Open: medieval games as the model for the styling. |
| Fortune's wheel | "this is interesting but hard to understand." | Rejected. |
| The reading | "this also feels like it doesn't fit the format. We wager one category and track the milestones, whereas this feels like 9 different things." | Rejected. A wager is one category with milestones. |

### The Ledger and the Census: the user's comments on the mock-ups (2026-11-27)

Page: https://claude.ai/artifact/PkL33RDHgZ11Hpmokcn5H1 (source in `~/code/webciv-review/ledger-census/`). Thirteen threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| Ledger A: the account | "i like a combination of A and B. Let's do slightly more detail in A, what is the empire list?" | Build A with somewhat more detail, joined with B (the short lines also in the top bar's hover card). A question about the door named "Empire list". |
| Ledger A, the six tiles' coloured left bar | "i dont like this side bar coloring, lets do a different decorative flair" | No coloured side bar. Another flourish. |
| Ledger A, the sheet's top bar | "i don't like this top bar" | The coloured bar across the top of the sheet goes. |
| Ledger A, a tile's text | "text too small for large resolution" | Larger text at the large window. |
| Ledger A, "Worth a look" | "this section doesn't seem very important." | Removed. |
| Ledger B, the line "Building upkeep is your largest cost ..." | "this is unneeded." | Removed. |
| Ledger B, the note "By town: the list this card shows today ..." | "this comment will be gone in the build right, lets remove it." | A designer's note, not part of the build. |
| The chronicle | "this looks great." | Approved. |
| The chronicle, a leader's chip | "chips too small in the large version, text could be bigger throughout too." | Larger chips and text at the large window. |
| Census A, the left page | "this left side feels too random, but i like the flavour text. \"Flavour\" isn't needed, just write the flavour without marking it." | The left page goes. The flavour text stays. On this screen flavour is written without the "Flavour" label (an exception to hard rule 7, by the user's word). |
| Census A, the right page | "maybe we just keep this section, with the heading from the left and a splash for each type of census." | Keep the ranking, with the heading, and one splash picture for each kind of census. |
| Census A, the user's own row | "i like that the flavor text encourages you to feel like you're falling behind. flavour text here is great." | Approved. |
| Census A, the whole sheet | "i'm not sure if this needs to be full screen, could we have it unfurl kind of liek the wonder screen? not the exact same layout, but i like how it shows as a popup and not a full screen, with a nice furling animation. Something of a similar effect, but don't reuse the exact wonder animation unfurl." | Not full screen. A pop-up that unfurls, in the manner of the wonder screen but with its own layout and its own animation. |

- The user, 2026-11-27, on the third pass of the victory page and wagers (https://claude.ai/artifact/VPABHRrUqE2BEw4GCa8Mki), one comment: "this is much better. could we talk about how this should work in practice? The biggest discrepency is that i think the glass beads look different than the abacus. Are we wagering beads or just trying to achieve a certain milestone?" Also in chat, with a draft painting of Hermes Trismegistus (kept at `~/code/webciv-review/victory-mock/hermes-user-draft.png`): "i made this for the hermes trismegorius splash, not final, but a point of inspiration for you". Open: what a wager stakes. Under the rules as built, nothing is staked: the seat picks one wager and one milestone for 1, 2 or 3 beads, and a miss costs nothing.
- The user, 2026-11-27, asked whether a seat should see which milestone a rival claimed: "yes, you should be able to see all milestones that rivals have claimed". Ruled: every seat's claimed wager and milestone is open to all. (Today a rival's number is open and its pick is hidden: a rule change for the wager build.)
- The user, 2026-11-27, asked what a wager stakes: "todays rules yes". Ruled: nothing of the seat's is staked. A seat claims one milestone of one wager for 1, 2 or 3 beads, and a miss costs nothing. The beads shown on a wager's board are the prize, drawn like the abacus's beads.

### Ledger and Census, final design: the user's comments (2026-11-27)

Page: https://claude.ai/artifact/S8NxBRudU4mpguF8cp78H5 . Five threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| The Census scroll | "this is great. The scroll design feels a bit too simple (the gradient and flat outline feel a bit too plain) but it otherwise is great. Have the final build decorate the scroll somehow, like how the ribbon is decorated for the wonder screen." | Approved for the build. The build decorates the scroll in the manner of the wonder screen's ribbon. |
| The Ledger, a yield tile at the left | "i still dont like this design. lets keep it simple, i think this is doing too much." | The Ledger design is rejected again. Simpler. |
| The Ledger, the "comes in" lines | "could we do more headings? Also, linking to just a single city feels wrong. THere should probably be headings for government, wonders, resources, etc. We had this in the previous ledger, lets just use those, but don't give as much information." | Use the old Ledger's source headings (government, wonders, resources and the rest), with less information under each. No door to a single town. |
| The Ledger, the parts under a line | "table is way too small for this view, the text on the left column is too." | Larger table and larger text. |
| The top bar's hover card, its headline | "this headlin text isn't needed, since it just repeats the number in the bar." | The hover card has no headline figure. |

### Victory page and wagers, fourth pass: the user's comments (2026-11-27)

Page: https://claude.ai/artifact/PqLqPCQKvUTCgcZUKtirEs . The user in chat: "ok i think we're close, i commented on the victory page." Four threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| The Wager (the offer page) | "i think this is conceptually there. Let's just have this be a flat UX, but have this be the concept. Could we design this similar to how we did the rites, the decorative elements arranged flat, with the charts more clearly laid out? Let's split the difference between the game board and a milestones UX, it needs to be slightly more readable." | The concept is approved. The layout becomes flat, as the Rites tab is: decorative elements arranged flat, no desk in perspective. A wager is shown half as a game board and half as a plain milestone track, and reads more easily. |
| The Abacus page | "same here. Let's show all available milestones (with your own claim being the focus) so that you can see your rivals' progress on the other wagers." | Flat as well. Every wager of the age shows with its milestones and every leader's progress; the player's own claim is the focus. |
| The Abacus, the 3D frame | "render this more head on? so its not tilted" | The abacus is drawn from the front, not at an angle. |
| The guide banner example | "we can do a generic hermes for this splash." | A general picture of Hermes serves there. |

- The user, 2026-11-27, on the simple Ledger (https://claude.ai/artifact/XwVybRkhxwYLMwbz6s7vAk), one comment pinned on the head of the frame of design 2 (one yield at a time): "this is probably right. The white panel is jarring, could we make it grey background, and decorate it like a full screen, you can use the research screen as inspiration." Ruled: the simple Ledger is right; it sits on the dark ground with no light panel, decorated as a full screen in the manner of the research screen. To confirm: whether the comment chooses design 2 (tabs, one yield at a time) or approves the simple direction as a whole; the orchestrator recommended design 1 (one table).

### Victory page and wagers, final design: the user's comments (2026-11-27)

Page: https://claude.ai/artifact/YXaYkP3g6dH5KhpVHjvUSF . The user in chat: "ok we're getting there, more comments on the wagers". Five threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| The Abacus, the band and starburst behind the frame | "the background of the abacus is too busy, let's just do the ribbon. the abacus should be much more legible." | No starburst behind the abacus. Only the ribbon. The abacus itself must read clearly. |
| The offer page, the ribbon with Hermes's plate | "The ribbon here looks weird. Could we just do a vertical splash with text overlaid on top." | On the offer page Hermes is a vertical splash picture with his text laid over it, not a plate on a ribbon. |
| The offer page, a wager's panel | "this is much better, but i think the bar is still a little too busy. The beads also don't look great. Could we make the progress more readable? Hovering over the left text should also give more info about the criteria for reaching the milestone." | A calmer track with progress that reads at once. Better beads. Hovering the wager's name gives what counts toward it. |
| The offer page, "Press a milestone" | "what about: when you select a milestone, it populates text for you to 'respond' to Hermes. fill this in for me, but you could say like \"I wager my economy, my trade routes are strong\" or something along those lines idk. And then a confirm button, no need to hold." | Choosing a milestone writes the player's reply to Hermes. A plain Confirm button follows. No hold. The orchestrator writes the replies. |
| The Abacus page, another wager's panel | "indicators should only appear for those who have chosen the milestone. These should also be labelled as such so that players aren't confused." | A wager's track shows a marker only for a leader who claimed that wager, and each marker is labelled. |
- The user, 2026-11-27, on which simple Ledger to build: "design 2, please note my decoration comment though." Ruled: design 2 (six yield tabs, one list of source headings with one figure each for the chosen yield, the gold costs), on the dark ground with no light panel, decorated as a full screen in the manner of the research screen. The top bar's hover card shows the same headings for its yield with no headline figure, and a press opens the Ledger.

### Victory page and wagers, revised final design: the user's comments (2026-11-27)

Page: https://claude.ai/artifact/YXaYkP3g6dH5KhpVHjvUSF (second version). The user in chat: "sorry, i gave bad directions, i commented on the victory page. it's really close". Four new threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| The offer page, Hermes's picture | "Sorry, i meant horizontal splash." | Hermes is a wide splash picture across the page, with the text laid over it, not a tall one at the side. |
| The offer page, a wager's panel | "Could we maybe make these borders more interesting. maybe lean into the arcane angle here." | The panels' borders get arcane ornament. |
| The Abacus page, the ribbon | "let's decorate this ribbon and render it in the background of the abacus." | The ribbon is decorated and passes behind the abacus. |
| The Abacus page, the wager panel | "keep the same decoration here." | The Abacus page's wager panels carry the same decoration as the offer page's. |
- The user, 2026-11-27, on the built Ledger's heading "Technologies", which held the leftover lines (science from citizens, the happiness penalty, the empire stage) and read −31 gold; asked whether to split out a "Happiness" row and name the rest "Other": "happiness yes". Ruled: a "Happiness" row of its own, and the rest under "Other".

### Victory page and wagers: approved for the build (2026-11-27)

Page: https://claude.ai/artifact/YXaYkP3g6dH5KhpVHjvUSF (third version; source `~/code/webciv-review/victory-mock/victory-final.html`). The user in chat: "Ok i left a few comments, but it's basically there. Could we also make sure to leave the current abacus animation when one is achieved, i really like how that screen is now. Maybe do a bit of light styling to make it match the new screen." Three new threads, in the user's words:

| Where | The user's words | Reading |
|---|---|---|
| The offer page, Hermes's picture | "lets have this be full width, left to right, the panels on the bottom can overlay on top. Have it be a full bleed that fades to black at the bottom." | The picture bleeds to the full width of the page with no frame, and fades to black at its foot. The wager panels may lie over its lower part. |
| A claimant's label on a track | "no need for 'claims'" | The label is the leader's name and the milestone's figure, without the word "claims". |
| The Abacus page, "won" beside a count | "'won' is not needed" | Removed. |

- Ruled: build the design with these changes.
- Ruled: the present animation when a bead is won (the bead award on the Abacus) stays as it is, with light styling to match the new screen.

- The user, 2026-11-27, asked whether age V keeps its own bead sources or wagers become the only source: "age 5 beads yes." Ruled: the age V bead sources stay as designed in `docs/plans/fifth-age-2026-11-26.md`. Wagers are not the only source of beads. Build the two missing shelf technologies, Aqua Regia and Automata, with their beads.
- The user, 2026-11-27, on the Ledger's row "Happiness and authority": "the ledger: two rows". Ruled: a "Happiness" row and an "Authority" row.

### Tile yields, a prompts page, the census kinds (2026-11-27)

The user, 2026-11-27: "let's do one pass on the tile yields, when the yields become double digits, they should show in a single chip instead of one for each digit. could you giv me an artifact with midjourney prompts for all remaining paintings? Also, run me through the current census types, i'd like to review them."

- Ruled: on the board, a tile yield of ten or more shows in one chip, not one chip for each digit.
- Open: one page with a Midjourney prompt for every painting the game still lacks.
- Open: a review of the kinds of census.

### The census kinds (ruled 2026-11-27)

The user, 2026-11-27, after a review of the 13 kinds: "lets remove beads. followers should only arrive in age 3. Lets add one that adds all yields from cards, one for land held, and one for wonders held. Let's have the renown won be 5 renown * world age."

- Ruled: the Beads census is removed.
- Ruled: the Followers census is drawn only from age III on.
- Ruled: three new kinds: all yields from cards, land held, and wonders held.
- Ruled: the empire at the head gains 5 renown times the world's age.

### In play: back to the stacks of cards (ruled 2026-11-29)

The user, 2026-11-29: "i'm sorry to do this, but i think i like the old in-play layout better. Could we revert to the stacks of cards layout again? lets have it exactly as it was before, except with our new yield previews"

- Ruled: the In play screen returns to the layout it had before the rebuild of 2026-11-26 (commit `e0c603d4`): the columns of stacked cards, exactly as they were at `e0c603d4^`.
- Ruled: one thing stays from the rebuild: the yield preview on each object (one headline figure on the pay plate at the foot, with thin stripes on the foot edge for the other yields).
- The three groups (Standing, The council, Temporary), the full screen view with tabs and the sorting by a press on a total go with the rebuilt layout.
- Built 2026-11-29. The old layout had no place for commissions and charters, so Charters is a stack under Wonders and Commissions a stack under Legacies. A charter's figure is in no sum. The yield preview's reading moved to `src/ui/yieldPreview.ts`. Open: whether the line "you cannot move anything here" stays (the user removed it from a mock-up on 2026-11-26).

### Screen audit: the new game screen and the leader sheet are next (2026-12-02)

The user, 2026-12-02: "what's left in terms of screens from the screen audit? we can tackle the new game screen and leader screen next"

- Ruled: the next two screens of the audit (https://claude.ai/artifact/Tvp3vjaVS6hjpqc7P9osxu) are "New game: world and leader" and "Your Civ (the leader sheet)".
- Open: mock-ups for both, in the audit's direction, for the user's comments before a build.
- Left from the audit after these two: Load game, the Compendium, the city panel, the capture sheet, the war dispatch.

### New game and the leader sheet: the user's comments on the first mock-ups (2026-12-02)

Page: https://claude.ai/artifact/PSW1AHbVDYyuPdfRe7Smcs (source `~/code/webciv-review/newgame-leader/newgame-leader-mockups.html`). Three threads, in the user's words.

| Where | The user's words | Reading |
|---|---|---|
| L2, a plate on the ribbon, over the board | "i like L2." | Ruled: the leader sheet is L2, a plate over the board, not a full screen. |
| A, the world sheet | "i like this being a separate step before leader selection, could we have a different screen in this same leaders selection style as a screen before this? Have the seed be randomized by default, and allow players to paste seed values. the difficulty slider will get a lot longer, could you check how slay the spire displays its difficulty level?" | Ruled: the world is its own step before the leader, a screen in the style of the leader screen. The seed is random by default and a player can paste a seed. Open: how difficulty shows when there are many tiers; look at Slay the Spire. |
| A, the portrait | "i don't like how the top bar is just the same leader icon that shows below, could we make the icons it's banner, or should we have different graphics representing the civilization? How do the civ games / humankind handles this?" | Direction A is the base for the leader step. Open: the row that changes the leader does not repeat the portraits. Options: the banners, or another mark for each civilization. Look at the Civilization games and Humankind. |

### New game and the leader sheet: the second pass is approved (ruled 2026-12-02)

Page: https://claude.ai/artifact/79mu8jh6saKj7c9ZV5mcKq (source `~/code/webciv-review/newgame-leader/newgame-leader-second-pass.html`; live mock-ups in `~/code/webciv-review/newgame-leader/build/mock2.html?m=W1|R3|D|L2` with `mock2.css` and `motifs.js`). The user, 2026-12-02: "cool, approved. 1. every time you enter the screen, have a new seed. 2. tiers is fine 3. no leader goes 4. hot seat is fine to keep for now. Let's have the 'draw a world' screen have a different shape than the leader portrait because it wont be a picture of a leader, a rounded rectangle is fine probably unless you have a better idea"

- Ruled: build the recommended designs. Step one is the world (W1). Step two is the leader, with a named list at the left (R3). Difficulty is the control D (two arrows, a track with one mark for each tier, what this tier adds, the tiers below it). The leader sheet is the plate over the board (L2).
- Ruled: a new random seed is made every time the player enters the world step. A player can copy the seed and paste one.
- Ruled: tiers keep the name "Tier N". All tiers stay open (no unlock rule was asked for).
- Ruled: "No leader" is removed from the player's choices. Random stays.
- Ruled: the hot-seat mode switch stays for now.
- Ruled: the picture window on the world step is not the leader's arch. A rounded rectangle is acceptable.
- Open: one painting for the world step (a stand-in until the user makes it).
- Built 2026-12-02: `src/ui/worldStep.ts`, `leaderStep.ts`, `leaderCards.ts`, `leaderSheet.ts` (the plate), `difficultyTier.ts`. The world picture is an engraved stand-in; its prompt is `docs/plans/world-step-art.md`. One reading for the user to confirm: a new seed is made on each entry from the title, but Back from the leader step keeps the seed, so a pasted seed is not lost. Open: whether the step opens on Random or on the last leader picked; the Opponent row stays in the Seats row for a game of two seats.

### Astra's balance sheet: a redesign pass is asked for (2026-12-03)

Astra's documents, on branch `codex/bot-impact-evaluation` (commit `e1f6160e`): `docs/audit/bot-roster-balance-2026-12-03.md` (eight games, 48 starts) and `docs/audit/balance-proposal-2026-12-03.md` (91 candidates). The user, 2026-12-03: "ok, take a look at the bot balance sheet astra just drafted. Could you take a pass and propose some redesigns?"

- Open: Claude's redesign proposals are in `docs/plans/balance-redesigns-2026-12-03.md`, for the user's comments. Nothing is built.

### Balance, first round: the user's comments on the redesign page (ruled 2026-12-03)

Page: https://claude.ai/artifact/FewhxaPu18ejprNB5WHi22 (source `docs/plans/balance-redesigns-2026-12-03.md`). 23 threads, in the user's words. Astra's IDs (LN, SB, LB) are from `docs/audit/balance-proposal-2026-12-03.md` on branch `codex/bot-impact-evaluation` (commit `e1f6160e`).

| Where | The user's words | Reading |
|---|---|---|
| R1, The Kermis | "instead of distributing happiness (this is clumsy to reason about). let's keep the per-town scaling and reduce the value. Let's make it every 3 points of spare happiness for these, instead of every 1." | Ruled: no dealing out. The Kermis: each town gains +1 food and +1 production for every 3 points of spare happiness. The Festival Calendar: towns keeping a rite gain +3% culture and +3% faith for every 3 points of spare happiness. |
| R3, Money at Work | "+1 science for every 4 gold it makes." | Ruled: each town gains +1 science for every 4 gold that town makes. |
| R4, The Twelve Tables | "Lets make it +1 production and +1 culture" | Ruled: +1 production and +1 culture for each seated card. |
| R5, The Casa da Índia | "let's keep this as is, i think the luxury count cards don't have enough support." | Ruled: no change. |
| R6, The Changing Council | "Sure" | Ruled: +2 production and +2 science in the capital for each different Order seated while it is active. The lock stays. |
| R7, The Encyclopedia | "sure" | Ruled: starts at +4 science; each Order gained, wonder completed or commission met adds +4 science. No culture. |
| R8, The Boule | "sure" | Ruled: every seated Order adds +3% science. No culture. |
| R9, The Revised Edition | "sure" | Ruled: each reroll banks +3 gold. The faith clause stays. |
| R10, doubling | "lets keep as is. i like these broken combos as they're hard to assemble." | Ruled: no change to The Arthashastra, The Privy Council or The Builders' Lodge, and no new rule. |
| R11, The National Exhibition, The Lodge Books, The Unveiling | "keep as is, this is a cool interaction" | Read as: no change to any of the three, the Exhibition included. To confirm with the user. |
| R12, The Symposium | "lets keep this i think its fun." | Read as: no change to the card of today. To confirm with the user. |
| R13, Veteran Colonies | "ok lets make this ranked units." | Ruled: only a unit with a rank can retire for the reward. No limit for each town. |
| Common Festivals | "+2 happiness" | Ruled: +2 happiness in each town. |
| Local Clerks | "+3 authority and +2 culture" | Ruled: +3 authority and +2 culture in the capital. |
| The Almanac | "+3 production" | Ruled. |
| First Rites | "sounds good" | Ruled: +2 faith and +1 culture in Shrine towns. |
| The Dikes (LB02) | "great" | Ruled as Astra wrote it. |
| The Sum of Knowledge (LB07) | "sure" | Ruled as Astra wrote it. |
| The Anointing (LB08) | "sure" | Ruled as Astra wrote it. |
| The Host Restored (LB10) | "8 is not hard to achieve, keep as is" | Ruled: no change. |
| The Orrery (LB12) | "what is the orrery again?" | A question. Taken with the section's approval unless the user says otherwise. |
| Hanging Gardens (LB13) | "sure" | Ruled as Astra wrote it. |
| The buffs, the section | "these buffs feel fine, let's queue these with the first round of changes too." | Ruled: the buffs go in the first round: SB01 to SB04 and SB06 as Astra wrote them, and the rows above. The buffs that pay for each town or for land stay held (LB01, LB03, LB05, LB06). |

- The user, 2026-12-03, on the two readings and the Orrery: "yup i meant for those two cards to be unchanged. orrery can be: +3 science, +2 renown, +10% science, doubled if the city contains a mountain."
  - Ruled: The National Exhibition and The Symposium are unchanged.
  - Ruled: the Orrery gives +3 science, +2 renown toward scholars and +10% science in its town. With a mountain, all three are doubled (+6, +4, +20%). This replaces Astra's LB12.
  - Reading: "the city contains a mountain" uses the test the building has today, a mountain within two hexes of the town. To confirm.
  - The user, 2026-12-03: "let's use owning a mountain hex". Ruled: the Orrery doubles when its town owns a mountain hex. This replaces the reading above.

- Built 2026-12-03 (the first balance round): all 23 rows. Save version 279. New fields: `ranked` on a windfall rider, `eachOrderOnce` on a pays effect, `within: 'city'` on the `empireYield` count, the commission figure `firstThreeAgesResearchComplete`. The recorded six-standard game now ends on turn 136 (it ended on 118), so `LATE_BOT_TURN` is 131. Open: the bots still retire unranked soldiers under Veteran Colonies and overvalue the card (`src/ai/bot.ts` `retireCommand`, `src/ai/value.ts`); a disband of an unranked unit shows no warning; The Anointing counts an empire rite once for each town; The Instrument-Makers' Charter is too long for the card face.

- The user, 2026-12-03, on the Orrery's text: "only the 10% science should be doubled if the town owns a mountain hex. Let's add that phrase in regardless". Ruled: the Orrery gives +3 science, +2 renown toward scholars and +10% science; only the +10% science is doubled (to +20%) when its town owns a mountain hex. The card text gains a "doubled if" phrase in the describers. This replaces the ruling that all three double.
  - Built 2026-12-03. Save version 280. The describers join two equal lines into one with "doubled in ..." or "doubled while ..." (`describeDoubled`). Four other texts became shorter by the same rule: The Pythagorean Brotherhood, The Scribes, The Cathedral School and The Schoolmen's Charter. The Instrument-Makers' Charter fits the card face. The recorded six-standard game ends on turn 132; `LATE_BOT_TURN` is 127.

### Deck maps, and an idea on tiers (2026-12-03)

The user, 2026-12-03: "i'm toying with another mechanic: having some way for the player to upgrade the tier of their drafts - i.e. spending culture, or sacrificing an order draft to upgrade the deck. One thing i'm thinking about: having to go through drafts that aren't impactful once you have your government filled out with satisfactory cards from your tier. I'm also considering how the cards synergize with each other, it feels like there are a lot of cards that just stack bonuses. I like how the great people improvements feel to play, but i feel like the other ideas in the deck aren't as fleshed out, but maybe that's my own bias, what do you think?" Then: "ok lets start the deck map. On the subject of dead drafts: i'm toying with the idea that you need to pass a certain number of drafts to upgrade your tier (i.e. you have to pass 3 drafts to upgrade to tier 4). I'm still toying with the idea."

- Open: a map of each deck (what each card raises, what it reads, which cards are standing yields with no link), Commerce and Scientific first, with proposals to turn some standing yields into acts, goals or moments. In `docs/plans/deck-map-2026-12-03.md`. Nothing is built.
- Not ruled: how a seat moves to the next tier. Ideas on the table: a pass counts double; a number of passes is needed to open a tier (the user's example: three passes for tier 4). The user is still deciding.

### Deck maps for every deck, read by "builds" (2026-12-07)

The user, 2026-12-07: "could you do the same pass across all decks? I'm worried the game is mostly just stacking bonuses, but the cards don't significantly change the player's play pattern. My goal is that many of the mechanics in their deck all have a satisfying 'build' like great people currently do in the magisterial deck. What do you think?"

- Open: maps for Dominion, Expansionist, Devotion and Magisterial in the form of `docs/plans/deck-map-2026-12-03.md`, and for all six decks a reading by builds. A build is a mechanic with the parts that great people have: a supply the player grows, an act the player takes, a place or object on the map or the council, a reward, and cards that widen and multiply it. Files: `docs/plans/deck-map-dominion-expansionist-2026-12-07.md`, `docs/plans/deck-map-devotion-magisterial-2026-12-07.md`, and a section "Builds" added to the map of 2026-12-03. Nothing is built.

### Deck map, Commerce and Scientific: the user's comments (2026-12-07)

Page: https://claude.ai/artifact/6PvANAF4fLPbgVqiezxdjw (source `docs/plans/deck-map-2026-12-03.md`). 25 threads. The user in chat: "ok commented on the commerce/scientific deck. I think the scope of the commerce changes isn't enough, i think i'd like to see more significant changes before we playtest commerce."

| Where | The user's words | Reading |
|---|---|---|
| Commerce 1, The Common Road (a lump when a trading post is established) | "I think this is a cool idea, but right now there's no notification to players when a trading post is created, and it's not easily tracked in the UI which cities have a trading post. Maybe this is something we add into the caravan screen? Maybe trade posts need to have some function in the base game as well?" | Liked. Open: trading posts need a notice when one is made, a place in the interface that shows which towns hold one (the Caravans screen is named), and perhaps a function in the base game. |
| Commerce 2, The Estate Lands (improving a luxury claims the hexes beside it) | "great" | Approved. |
| Commerce 3, The Cloth Halls | "giving the commerce player production is probably too strong. How about 'purchased buildings give +1 science and +1 culture'." | Changed: purchased buildings give +1 science and +1 culture. |
| Commerce 4, The Salt Pans | "let's make it a bit more situational: +2 food, gains +2 gold for each water hex beside it." | Changed: the salt pan gives +2 food, and +2 gold for each water hex beside it. |
| Commerce 5, The Treaty Ports | "sure" | Approved. |
| Commerce 6, The Nest Egg | "ok sure" | Approved. |
| Commerce 7, The Periplus | "sure" | Approved. |
| Commerce 8, The Tiraz as a commission | "great" | Approved. |
| The Caravan Masters (new: one more route for every three towns with your post) | "great" | Approved. |
| The Capitulations moved to band 2 | "these should count as 'loaned' luxuries, so you can't trade them." | Approved with a rule: the luxuries it lends count as loaned and cannot be traded. |
| Scientific 1, The Royal Tutors | "sure" | Approved. |
| Scientific 2, The Assay | "the current effect is more fun i think." and "see above, veto" | Rejected. The Assay stays as it is. |
| Scientific 3, The Curators of Works | "i like this" | Approved. |
| Scientific 4, Illuminated Treatises | "great" | Approved. |
| The Book of Ingenious Devices (new: unique improvements yield 50% more) | "great" and "this should be shared with expansionist i think." | Approved, shared by Scientific and Expansionist. |
| The Scholars' Fame, "doubled if" | "sure" | Approved. |

- Ruled: the Commerce changes above are not enough in scope. The user wants more significant changes to Commerce before a playtest. Open: a second, larger pass on Commerce, in `docs/plans/commerce-second-pass-2026-12-07.md`.
- Nothing is built. The approved rows wait for one build with the Commerce pass, unless the user asks for them sooner.

### Commerce, second pass: the user's comments (2026-12-07)

Page: https://claude.ai/artifact/9793yuCwL73Z3hcqjLMioa (source `docs/plans/commerce-second-pass-2026-12-07.md`). 21 threads. The user in chat: "ok commented on the commerce pass. keep my determinations for now, let's try to flesh out the rest of the builds that are partial. Luxuries, the sea, the treasury, the gold buildings, could all use some attention. You can just propose a bunch of ideas and i can filter through them"

| Where | The user's words | Reading |
|---|---|---|
| Trading posts, the 20 turns to establish | "lets turn this down to maximum of (10 turns, how long a caravan takes to pave the road there)" | Ruled: a post is established after 10 turns, or after the time the caravan takes to pave the road there, whichever is longer. |
| Trading posts, the base reward (+2 gold a turn) | "+2 gold gets quickly outscaled. Let's have it yield +1 gold, plus 50% of what the city connection gold would be between the two cities." | Ruled: an established post pays +1 gold a turn plus half of what a city connection between the two towns would pay. Sight of the town is not ruled. |
| Trading posts, the interface | "let's have trading posts appear as an element over the cities on the map, and hovering a city would show whether a city has a trading post, or the number of turns until it gets one, along with what the trading post supplies in gold." | Ruled: a post shows as an element over its town on the map. The hover on a town says if it has a post or how many turns remain, and the gold the post supplies. |
| Direction 2, bought buildings marked as bought | "yeah this is needed for that new card change, i think this is a good change." | Approved. |
| The Common Road | "lets make this 4 turns, for now." | Ruled: establishing a post grants science and culture equal to four turns of gold income. |
| Houses of Account (40 merchant renown at a post established) | "sure" | Approved. |
| The Caravan Masters | "great" | Approved. |
| The Tea Horse Road | "i like the old card too, let's make the proposed a new card: \"each trading post gives +1 gold and +1 culture for every 10 hexes between it and your capital\"" | Ruled: The Tea Horse Road stays. A new card pays +1 gold and +1 culture for every 10 hexes between each post and the capital. It needs a name. |
| The Exchange | "great" | Approved. |
| The Treaty Ports | "great" | Approved. |
| The Free Ports | "lets change this: your trading posts give 50% more yields, doubled in coastal towns." | Ruled as written. |
| The Capitulations | "this only applies if the foreign town has an improved luxury you lack, right? or does it apply regardless" then "if the latter, this is way too strong" | A question. Fact (the row's note and `resourceEffects.ts`): a town lends only a luxury it has improved, that the empire does not hold and that no other post already brings. So the move to band 2 stands. |
| The Staple Right | "too strong. Let's rework: gain +4 gold and +3 gold for every duplicate luxury you hold. (nothing to do with trading posts, but this card could use a buff)." | Ruled: no post clause. It pays for every duplicate copy, not for each kind held twice. Read as +4 gold and +3 culture; the second "gold" is taken as a slip, to confirm. |
| Commercial Education | "this adds tedium, i like the old effect better." | Rejected. The card stays (gold buildings provide +3 science). |
| Private Patronage | "how about: purchasing a building grants +3 gold and +3 science in that city for 10 turns. stacks from further purchases." | Ruled as written. |
| The Cloth Halls, The Nest Egg, The Estate Lands, The Tiraz, The Salt Pans, The Periplus | "great", "good" | Confirmed as ruled before. |

- Ruled: these stand "for now". Nothing is built yet.
- Open: ideas for the partial builds of Commerce (luxuries, the sea, the treasury, gold buildings), many of them, for the user to filter. In `docs/plans/commerce-ideas-2026-12-07.md`.

### Commerce ideas: the user's comments (2026-12-13)

Page: https://claude.ai/artifact/HDGBjR9iDAzubJm6pckNvW (source `docs/plans/commerce-ideas-2026-12-07.md`, where each number has its full text). 60 threads. The user in chat: "ok i commented on it. Could you do another pass with my determinations, i want a satisfying payoff and synergies between the themes, \"a luxury you receive in a deal counts as two for your cards\" is a great example of synergy. Please take a look"

| Idea | The user's words | Reading |
|---|---|---|
| L1 The Dye Works | "no" | Rejected. The card stays. |
| L2 Salt Tithes | "sure" | Approved. |
| L3 The Emporia | "ok" | Approved. |
| L4 The Palace Stores | "keep as is" | The card stays. |
| L5 The Spice Exchange | "sounds good" | Approved. |
| L6 Commission: The Alum of Tolfa | "cool" | Approved. |
| L7 The Pepper Sacks | "great", then "lets make this tier 1" | Approved, in band 1. |
| L8 The Fondaco dei Tedeschi | "no" | Rejected. |
| L9 The Sumptuary Laws | "no" | Rejected. |
| L10 the goods list | "i like this" | Approved. |
| L11 a route delivers a luxury | "veto" | Rejected. |
| L12 The Champagne Fairs | "i like this" | Approved. So Commerce may have a rite paid in gold. |
| Luxuries, whole section | "overall, i think the deck is missing cards that improve the tile yields on luxuries. I like how great people works actively improve the land, could we add more synergies that are stackable on the land? I think the luxury deck also lacks payoff, the other builds seems quite a bit stronger. Maybe on card could read \"double the yields on tiles holding an improved luxury resource\"" | Open: cards that raise the yields of luxury hexes and stack on the land, and a stronger payoff. |
| S1 The Fishing Fleets | "keep as is" | The card stays. |
| S2 The Herring Fleets | "keep as is", then "lets add this new ability as a new card" | The card stays. A new card: sea routes pay twice their gold and culture. It needs a name. |
| S3 The Consulate of the Sea | "cool" | Approved. |
| S4 The Cinque Ports | "sure", then "let's have this just be a charter" | Approved as a charter. |
| S5 Commission: The Spice Fleet | "cool" | Approved. |
| S6 The Prize Courts | "cool" | Approved. |
| S7 The Thalassocracy | "let's come up with a different rule for this. Maybe something like: towns connected by road to a coastal town count as coastal cities. your coastal cities gain +2 gold and +2 culture." | The connection-by-sea rule is rejected. The user's rule replaces it. |
| S8 The Garum Works | "great" | Approved. |
| S9 The Stockfish Trade | "axe" | Rejected. |
| S10 The Monsoon Pilots | "not very useful i think" | Rejected. |
| S11 The Flanders Galleys | "great" | Approved. |
| S12 sea lanes | "too much i think, but its a neat idea." | Rejected. |
| T1 the reserve line | "sure" | Approved. |
| T2 The Aerarium | "cool" | Approved. |
| T3 The Bank of Saint George | "cool" | Approved. |
| T4 The Exchequer | "no" | Rejected. |
| T5 The Forced Loan | "cool" | Approved. |
| T6 The Gold Florin | "cool" | Approved. |
| T7 Commission: The Temple Treasury | "no" | Rejected. |
| T8 The Tally Sticks | "no" | Rejected. |
| T9 The Money Lenders | "keep as is" | The card stays. |
| T10 The Lombard Bankers | "cool yes" | Approved. |
| T11 The Juros | "no" | Rejected. No debt. |
| G1 The Merchant Adventurers | no comment on the page; in chat, 2026-12-13: "lets axe G1." | Rejected. |
| G2 The Rialto | "yes. lets make it +25% gold and +25% science" | Approved with science in place of culture. |
| G3 The Wool Towns | "cool" | Approved. |
| G4 The Bastides | "cool" | Approved. |
| G5 The Lombards | "no" | Rejected. |
| G6 The Arte di Calimala | "yes" | Approved. |
| G7 The Fondaco | "yes" | Approved. |
| G8 Commission: The Hanse Towns | "yes" | Approved. |
| G9 The Money Changers' Bridge | "yes" | Approved. |
| G10 The Market Writ | "this seems too strong, lets keep it as is" | The card stays. |
| G11 The Second Market | "no, but interesting" | Rejected. |
| G12 Market Day | "cool" | Approved. |
| Gold buildings, whole section | "i think we need payoff cards that give yields to gold buildings, or scale based on the number of gold buildings, to better support the card that counts gold buildings twice" | Open: payoff cards that pay on gold buildings or grow with their count. |
| A1 The Free Companies | "this is already true, no?" | Fact: yes. `createUnit` (`src/sim/state.ts`) gives a new unit its full movement, so a bought unit may act at once. The idea is dropped. |
| A2 The Muster Rolls | "sure" | Approved. |
| A3 The Paymasters | "cool" | Approved. |
| A4 hire at a post | "no, too much i think" | Rejected. |
| D1 The Chrysobull | "no" | Rejected. |
| D2 The Reciprocal Tariff | "sure" | Approved. The user names it in chat as "a great example of synergy". |
| D3 The Resident Envoys | "this is too weak, lets axe it" | Rejected. |
| D4 Commission: The Great Embassy | "great" | Approved. |
| D5 the deal lines on the Caravans chart | "that's a bit confusing, lets just show active deals in a separate tab." | Ruled: active deals show in a tab of their own, with no lines on the chart. |
| E1 The Amber Road | "cool" | Approved. |
| E2 The Proxenoi | "cool" | Approved. |
| E3 The Road Books | "no" | Rejected. |
| E4 The Peutinger Table | "no" | Rejected. |

- Open: a third pass on Commerce that keeps these rulings and adds payoff and synergy between the themes. In `docs/plans/commerce-third-pass-2026-12-13.md`.
- Nothing is built.

### Commerce, third pass: the user's comments (2026-12-13)

Page: https://claude.ai/artifact/GzDNinnyyaPLPyH2UF2WNF (source `docs/plans/commerce-third-pass-2026-12-13.md`, where each number has its full text). 21 threads. The user in chat: "ok i like the commerce deck now. please assemble all the determinations, and see if there are any cards that we could cut to make the gameplay feel tighter"

| Proposal | The user's words | Reading |
|---|---|---|
| N1 The Emporia as "+2 food" on the hex, and The Mercers' Company with the L3 text | "sure" | Approved. |
| N2 The Tenant Farms | "great" | Approved. |
| N3 The Old Vines | "yes" | Approved. |
| N4 The Putting-Out Houses | "great" | Approved. |
| N5 The Entrepôt | "great" | Approved. |
| N6 The Company Estates | "no" | Rejected. |
| N7 The Livery Halls | "great" | Approved. |
| N8 The Arte del Cambio | "great" | Approved. |
| N9 The Steelyard | "harbours should count as gold buildings, what are they now?" | Ruled: the Harbour is a gold building. Fact: its row in `data/buildings.json` has the category `food` today, and the Lighthouse and the Market have `gold`. The card is not needed. |
| N10 The Deposit Banks | "cool" | Approved. |
| N11 The Arsenal Contracts | "no" | Rejected. |
| N12 The Export Quays | "no" | Rejected. |
| N13 The Silk Caravans | "cool" | Approved. |
| N14 The Bills of Exchange | "no" | Rejected. |
| N15 The Most Favoured Nation | "cool" | Approved. |
| N16 The Jewel House | "no" | Rejected. |
| N17 The Sea Loans | "no" | Rejected. |
| N18 The Customs Quay | "no" | Rejected. |
| N19 The Campaign Chest | "ok" | Approved. |
| The Port Roads, the simplest reading ("counts as coastal" applies to cards only) | "yup, this is what i mean" | Ruled as recommended. |
| The Cinque Ports as a charter | "this text is good. i just meant to have this be a charter so it doesn't need to be slotted. requiring a harbour is fine." | Ruled: the text with the Wharf stands. |

- Open: one document with every Commerce determination, and candidates to cut. In `docs/plans/commerce-deck-assembled-2026-12-13.md`.
- Not ruled: the names The Treasure Fleet and The Far Factories, whether a card that names Markets counts for The Arte di Calimala, and the second yield of The Staple Right. Nothing is built.

### Commerce, the assembled deck and the cuts: the user's comments (2026-12-13)

Page: https://claude.ai/artifact/X2WXkSfVCC8649dpRSDg8m (source `docs/plans/commerce-deck-assembled-2026-12-13.md`, where each number has its full text). 19 threads. The user in chat: "ok commented"

| Where | The user's words | Reading |
|---|---|---|
| The name The Treasure Fleet | "yeah" | Approved. |
| The name The Far Factories | "yeah" | Approved. |
| A card that names Markets counts for The Arte di Calimala | "yes" | Ruled as recommended. |
| The second yield of The Staple Right | "lets cut the staple right" | Ruled: The Staple Right is cut. |
| Rarities with a star, and the chair types of new cards | "yup" | Approved: use the table. |
| "Connected by road" for The Port Roads | "yes" | Ruled: the capital's road network. |
| The Harbour: The Rialto's line of three | "this is fine" | The line stays at three. |
| The Harbour: the coast holds more gold buildings | "yes" | Accepted. |
| The recommended set (C1 to C14), whole section | "approved unless commented on" | Cut: C1 The Provision Trade, C2 The Potters' Quarter, C3 The Mineral Trade, C5 The Grain Banks, C6 The Factors' Houses, C7 The Home Market, C8 The Bonded Warehouses, C10 Corner the Market, C11 Commission: The Stipendium, C13 The Chartered Metropolis, C14 The World's Exchange. |
| C4 Provisioning Contracts | "keep" | The card stays. |
| C9 Numidian Cavalry | "keep" | The card stays. |
| C12 The Grain Barges | "keep" | The card stays. |
| The moves M1 to M4 | "approved" | The Bastides to band 1. The Deposit Banks, The Campaign Chest and The Most Favoured Nation to band 4. |
| The deeper set (C15 to C26), whole section | "keep unless commented" | The other seven stay. |
| C15 Travellers' Letters | "cut" | Cut. |
| C17 Financed Industry | "cut" | Cut. |
| C18 The Strongbox | "cut" | Cut. |
| C19 The Paymasters | "cut" | Cut. It was approved on 2026-12-13 and is now not built. |
| C24 The Prize Courts | "cut" | Cut. It was approved on 2026-12-13 and is now not built. |

- Not commented: the belief The Alms Box no longer sells a Harbour for faith once the Harbour is a gold building. The recommendation (accept it) stands.
- A cut card is a `retired: true` row, so saves still load.
- Nothing is built.
- Ruled in chat, 2026-12-13: "i think spare copies of a luxury isn't all that important, it feels a bit unfun to track". Both The Staple Right and Corner the Market stay cut, and no new card reads a duplicate luxury.

### Commerce, tension proposals: the user's rulings (2026-12-13)

Page: https://claude.ai/artifact/Jr96QwTjUZ4Ff9GeYxL6ka (source `docs/plans/commerce-grid-and-tension-2026-12-13.md`, where each number has its full text). The user in chat: "T6 is fine. T7 is also fine. Veto T4 and T5, the others are fine. T1 and T3 look fun."

| Proposal | Reading |
|---|---|
| T1 The Endowment: "Buying a building grants science equal to a tenth of the gold left in your treasury." | Approved. |
| T2 The Scholars' Roads: "A trade route to a town that holds your trading post pays twice its science and culture." | Approved. |
| T3 The Money Lenders: "Earn interest equal to 4% of your treasury each turn that you buy nothing, with no cap." | Approved. It replaces the ruling "keep as is" of the same day. |
| T4 cut Commission: The Great Embassy | Vetoed. The commission stays in the build spec. |
| T5 reword Export Guilds | Vetoed. The card stays as it is. |
| T6 percentages on one route add and apply once | Approved. |
| T7 the notice for a new post offers to send the caravan on or keep the route | Approved. |

- The example cards X1 to X6 are not ruled. Nothing is built.

### Common objects, and an experimental small deck (2026-12-13)

The question in chat: should cards read a short list of things that every seat has, so that every deck can support every build? The user: "do you think we're overcomplicating things? Should we narrow the range of card types so that it's easier to have support across all decks (i.e. simplify the things the cards read so all decks read similar things?)" Then, on the list I proposed: "to the common objects list, let's add: drafting, charters + commissions, religion, wonders. What if we tried an experimental build, where we massively simplified the cards in the deck, and slowly added things to it? Could you draft a simplified, smaller deck as an example that i could playtest?"

- Ruled: the common objects are improved hexes (luxury hexes are a kind of these), great person works, buildings by category, towns and citizens, units and their ranks, purchases, trade routes, technologies learned, drafting, charters and commissions, religion, and wonders.
- Proposed with the list, not yet ruled in words: a deck differs in what it does with a common object; each deck keeps one or two private objects for its top payoffs; a card reads a common object unless it is one of those payoffs.
- Open: a draft of a much simpler and smaller Commerce deck for an experimental build, to which cards are added slowly. In `docs/plans/commerce-small-deck-2026-12-13.md`. Nothing is built.
- The user in chat, 2026-12-13: "i kind of want to do an entirely simplified set of decks to playtest. Could you take the commerce build yourself, lets keep it single threaded for now so there's maximum context in your design decisions". Reading: all six decks get a small version. I draft and build Commerce myself, with no subagents for now. The draft is `docs/plans/commerce-small-deck-2026-12-13.md`.
- The user on the small Commerce deck, 2026-12-13: "i think we need more tier 3 and 4 cards. Could you do a similar pass through all the other decks? Lets first start by establishing the basic form of the other decks, and then once thats settled you can draft the deck list." Then: "let's first agree on the major builds of the other decks, before you start on the actual cards". Reading: the small Commerce deck grows to 45 cards (13 in tier 3, 8 in tier 4). For the other five decks, the builds are agreed first and the card lists come after.

### The small set: builds of the six decks (2026-12-13)

Proposed in chat, four builds a deck. The user: "these feel good to me. Lets focus on doing a deck list that has the _maximum_ amount of synergy with each other. Ideally in this version, every build has support from other decks, and payoff cards that feel impactful in the way that great people improvements did previously. For the scientific build: Discovery feels weak to me, maybe scientific needs an additional theme. what are some ideas here?"

| Deck | Builds | Private objects |
|---|---|---|
| Commerce | trading posts; luxury estates; market towns (gold buildings); the purse (purchases and the treasury) | trading posts, the treasury |
| Magisterial | works districts; wonders; the council; great people's acts | the council's chairs, great people's acts |
| Expansionist | new towns; great cities; the worked land; roads and public works | the road network, the levy |
| Dominion | the garrison state; ranks and generals; conquest; raiding | captured towns, kills |
| Devotion | rites; faith as money; spreading the faith; temple towns | rites, towns abroad that follow |
| Scientific | schools (science buildings); Academies; charters and empire buildings; a fourth build to replace Discovery, open | empire buildings, charter technologies |

- Approved: the builds above, apart from Scientific's Discovery. Approved with them: leave out of the small set the military cards outside Dominion, the authority cards, the cards for one terrain, and Dominion's unit-type cards.
- Ruled: the deck lists aim for the most synergy between decks. Every build has support from other decks, and a payoff card with the impact of a great person work.
- Open: Scientific's fourth build.
- Scientific's fourth build, ruled in chat 2026-12-13. After the user rejected a payoff from the functions of strategic resources ("the strategic resource bonuses aren't strong enough that the payoff should be based on their effects") and asked for something thematic, I proposed the foundry: mine ore and stone, place a smelter among the mines, and arm what the town trains. The user: "that sounds good to me. Let's write the deck list now. Remember, _maximum_ synergy. Support cards should synergize with other decks, try to keep things mostly historically accurate. I like the discussion we had about science through trade routes."
- The user on the small set's card lists, 2026-12-13: "these look good to me. doublers feel good to me. shared cards are great, i wouldn't even mind if a large portion of the total cards list were shared. Could you fill in more general cards that could also weave together synergies across the deck?" Reading: the ten new cards, the doubler at the end of each build and the return of the shared cards are approved. Next: more shared and generic cards that join the builds of different decks.
- The user on generic cards for the small set, 2026-12-13: "lets add some more generic cards, let's have it be the size of ~1/3 of a deck". Reading (mine): about 16 new generic cards, a third of a 48-card deck. The second pass had 4, so a third pass adds 12.
- The user's comments on the small set page, 2026-12-13: "cut" on The Field Wardens, The Court Chronicles and The Two Crowns; "add: your completed commissions apply twice." Then in chat: "ok i commented. let's build this, i'd like to playtest". Reading: the lists in `docs/plans/small-decks-lists-2026-12-13.md` and `docs/plans/commerce-small-deck-2026-12-13.md` are the spec, and the build is approved on `decks`.
- The user after the first playtest of the small set, 2026-12-13: "unfortunately, the new decks immediately feel worse. The cards just seem not very useful -- i think a lot of the building cards appear too early (tier 0 unlocks happen before the buildings are unlocked) but they just didn't seem useful for my stage of the game generally. Please take a look."
- The user on the small set's tier 1, 2026-12-14: "Could you draft more tier 1 cards, and then move them to the correct tier"
- The user on the bot study of the small set, 2026-12-14: "lets limit the investigation to the small deck for now. highlight any cards that are never taken"
- The user after the 30-game bot study of the small set, 2026-12-14: "ok take a look at devotion cards. Also we should definitely nerf the deposit banks. Show me some of the endgame councils of the strongest builds (along with the leader) and show me some of the weakest endgame councils". The Deposit Banks now pays science and not gold, so gold no longer feeds gold.
- The user on Devotion and the beliefs, 2026-12-14: "i think devotion should play extremely flexibly, and contain the most synergies. I'm imagining cards such as: \"+1 faith on luxury and bonus resources\" or \"obtaining a discovery yields +15 faith and +15 gold\". In addition, i think a lot of the power in devotion needs to come from religion - i think the religious beliefs need strong synergy with the same simple themes that cards look at, could you draft new tier 0 and tier 1 cards in this direction and then do an audit of the religious beliefs?"
- The user on the beliefs audit, 2026-12-14, in answer to four decisions (1: the new belief texts apply only in small-decks games; 3: one Devotion card adds a god slot and one adds a follower belief slot): "#1 is fine. #3 can be a charter/commission." Decisions 2 (a cheaper first god) and 4 (bot values for faith) have no ruling yet.
- The user on the small-set beliefs, 2026-12-14: "lady of the hunt, merge with the pasture pantheon: camps and pastures gain +1 production and +1 faith. Spirits of the woods should be renamed. River mother: each public work gives +2 faith and +1 food. Lord of the sea: +2 production and +1 gold on every hex with a fishing boat. Sacred fire: +2 production and +1 faith in ever town. The hermits keep as is. Cult of heroes: +20% renown." and "warrior monks: +3 faith and +3 production while it has a garrison. everything else looks good." Read as: The Hermits keeps its full-game text (desert and tundra), and Herd Gods leaves the small set because Lady of the Hunt now covers pastures.
- The user on trading posts, 2026-12-14: "i thought it takes 10 turns to establish, let's make it 10, because if games are ending in ~130 turns 20 is way too long. All 6 parts work, could you make an artifact mockup first?" The six parts are the post displays on the Caravans screen: the chart mark, the line on each running route, the line on each candidate with a "New posts" list, a Posts tab, a notice when a post is established, and the city panel chip.
- The user on the trading posts mockup, 2026-12-14, in two comments on the page. On the Posts tab's third column: "let's just have the yields from the trading post (it gives gold be default). Change the heading to just 'yields', list the trade connection amount and then the cards after." On the notice: "where does this show?" A post paid no gold then. Asked which amount to build, the user first said "trading posts should give 1/3rd the city connection gold from being connected to that city, right? what do you think", and then chose the ruling of 2026-12-07: a post pays +1 gold plus half of the city connection gold of its town. Ruled also: every post pays it, in a town of your own or abroad. The notice is a toast at the start of the turn, and a press on it opens the Caravans screen.
- The user after a playtest of the small set, 2026-12-14: "playtest feedback: in age 2, there are probably too many percentage based abilities, these should show up in age 3 or later. Please make some revisions."
- The user on the age 3 gate, 2026-12-14: "could we just move them to tier 3 (cut a few that don't have strong synergies or see play, or duplicate function from other cards), and fill in some age 2 cards? Show me some proposals in an artifact. I think commerce is missing some trade route synergies (pure yields from trade routes), or maybe i just lowrolled and didnt see any"
- The user on the page "Tier 3 Moves" (https://claude.ai/artifact/HpsEX3tiVqcMMxQSpcibG6), 2026-12-14. In chat: "ok i added comments. the new cards generally look good." Comments: on the Commerce route cards, "trade routes come in age 2, so they should appear in tier 2. Remove all tier 0 and 1 cards from this proposal."; on The Convoy Season, "that's cool"; on The Monsoon Fleets, "great"; on The Merchants' Inns, "Let's have this be +3 gold and +3 production."; on The Salt Road, "add this to tier 2, with a small buff: your trade routes pay +3 food and +2 production." Read as: The Donkey Caravans, The Karum and The Merchant Letters are dropped. The four decisions on the page had no answer, so my choices stand: 12 cards move to tier 3, 5 are cut, 2 take a flat number, and the age 3 gate is removed.
- The user on The Convoy Season, 2026-12-15, after the bot games showed it paying 3,000 to 24,000 yield a turn: "how about 'your trade routes pay +1 gold for every two trade routes you run'." Built as written: gold only, one for every two routes.
- The user, 2026-12-15: "garden should count as a public work". The Garden row carries the public work marker, so every card that counts or pays public works now includes it.

## Peace gold: a payer pays at most what it holds (2026-12-15)

Open ruling. Nothing here is the user's words; Claude chose the rule to fix a bug.

- **The bug.** A peace offer can stand for many turns. If the payer spent the promised gold before the other side signed, the signature still took the full sum. In the recorded six-seat standard game one signature took 1,424 gold from a treasury of 743. The debt then made the payer disband soldiers.
- **The rule now.** `payLump` in `src/sim/diplomacy.ts` pays at most what the payer's treasury holds. An ordinary deal is checked when it is accepted, so this changes only a peace offer that was signed later.
- **What the rule allows.** A player can offer gold for peace, spend it, and pay less when the other side signs.
- **The other rule tried.** Refuse the signature when the payer cannot pay. A bot offers its whole treasury, and its treasury often shrinks each turn, so its offer became unpayable one turn later and it withdrew and rewrote the offer every turn.
- **A third rule, not built.** Take the gold out of the treasury when the offer is made, and return it if the offer is withdrawn or refused.
- **For the user.** Keep the rule now, or build the third rule.
- **A test that changed.** The siege game in `test/sim/aiWar.slow.test.ts` passed only because of the bug. Its defender now starts with no gold, so it cannot buy peace before the attacking force arrives.

## Wagers and beads: tracks, no cap, golden and dark ages (2026-12-15)

Not built. One ruling and four proposals from the user, in the user's words.

- **Ruled, no bead cap.** "we definitely should have no cap on the total beads." This replaces the ruling of 2026-11-26, "let's just stop counting beads above 7 (the abacus only has 7 beads)."
- **Proposed, tracks.** "should we make it you select a track, and you get whatever beads you achieve on the track, insteaad of choosing a specific bead amount?"
- **Proposed, golden and dark ages.** "we can take from civ's golden age system. If you achieve 3 beads you draft a special golden age bonus, and if you get 0 beads, you draft a strong dark age bonus that also gives a malice."
- **Proposed, beads and the Great Work.** "The more beads you have in the endgame, the cheaper the Great Work."
- **Proposed, score.** "And beads count for 'high score' points that you'll be ranked on in the end. Maybe there can be a global leaderboard"

Open questions, put to the user on 2026-12-15:

- Does Projection still need 7 beads, or does the bead count only change the price of the Great Work?
- Does an age with 1 or 2 beads give anything?
- The build order. Claude's recommendation: tracks, no cap and the Great Work bonus first, then one full playtest, then golden and dark ages, then score.

**Ruled on 2026-12-15, later the same day.** The user: "ok yes i like your suggestions. lets implement #1, and there's no minimum number of beads for the great work."

- Build step 1 now: a wager is a choice of track, each mark reached on it pays one bead, beads have no cap, and each bead adds to the Great Work points a player makes.
- Projection needs the three complete stages and no beads.
- An age with 1 or 2 beads gives nothing for now. Golden and dark ages, and score, come after a full playtest.
- The size of the bonus for each bead is Claude's first figure, kept in `data/greatWork.json`.

## Shrine science, and the Commerce notes from the Deck Workbench (2026-12-16)

**Shrine.** The user, 2026-12-16: "Currently, there's no way to get early science. Could we update the shrine to supply +2 science and +2 faith." Built: the Shrine row in `data/buildings.json` gives +2 science beside its +2 faith.

**Commerce notes.** The user wrote these on the Deck Workbench page (its `notes` and `proposals` collections) on 2026-12-15 and 2026-12-16, then asked: "Could you fold in my comments and update the workbench?" Each line is the card, the verdict the user set, and the user's words. All cards are small-set cards.

Cut, with no words or as quoted:

- Land Speculation, Market Gardens, The Capitulations, The Common Road, The Merchant Shrines, The Bastides, The Cowrie Money, The Livery Halls, The Pit Villages.
- The Arte del Cambio: "too easy i think".
- The Endowment: "this is just a copy of the tier 1 except for science".

Change:

- Civic Receipts: "this shouldn't be a tier 1. Lets merge it with the other card: Tier 3, buying a building grants science and culture equal to 15% of the gold or faith paid."
- Salt Tithes: "+2 gold +2 science for each different luxury you have improved".
- The Emporia: "+1 food and +1 gold on all resource tiles."
- The Country Fair: "luxury resources gain +1 food +1 prod".
- The Art Dealers: "+6 gold for each economic card seated in your government".
- The Incense Road: "+3 faith on trade routes to a city following your religion."
- The Collectors' Cabinets: "lets make this +1, this feels quite strong."
- The Temple Herds: "no cap".
- The Cloth Halls: "make sure this reads 'throughout the entire game' and not while this card is slotted. Let's buff this to +2 science and +2 culture."
- The Cloth Towns: "word this so that this gets doubled by 'the builders' lodge'. should read \"gold buildings in Towns of ten or more citizens gain +3 gold and +3 production\"".
- The Apprentices: "your gold and faith are 50% more effective when purchasing buildings. rare. shared with devotion."
- The Planters' Charter: "change the building: +2 gold on luxury resources in the city. Gives +1 trade route."
- The Caravan Guards: "trade routes pay +3 gold for each garrisoned town it passes (stacks from each city it walks through with a garrison, including the origin)."
- The Patrons' Ledger: "let's make this a commission. Make it fairly challenging to complete. I'm worried about fitting all these effects. This one is cool but i can see it being easily displaced."
- The Gifts of the Faithful: "this should just be a devotion card".
- Magnificence: "this shouldn't be a commerce card i think".
- The Votive Accounts: "make sure this applies +1 for every city when you do an empire-wide rite."
- Merchant Princes (a question): "where does this sit in the UI?"
- The Doctrines The Apoikia, The Delian League and The Laurion Leases carry the verdict "change" and no words.

New cards the user proposed (names are the user's placeholders):

- "wagon stops (needs better name)", Tier 1 uncommon: "charter that unlocks a unique improvement that can only be built on a road. Gives +1 science +1 culture and +2 gold. All trade routes passing through that hex gains its yields on the route. Once per city." Note: "should combine with expansionist's buff for unique improvements. Can stack along long trade routes."
- Tier 2 uncommon: "Commission: reach 50 yields across all trade routes. Gain +3 trade routes."
- Tier 1 uncommon: "Commission: Spend 800 gold purchasing buildings. All purchased buildings give +1 food and +1 production."
- Tier 1 uncommon: "Purchased units gain +2 combat strength and 4 experience points. Shared with dominion (we might have something like this already that was previously cut, if we do add it back in with this effect)".
- Tier 3 uncommon: "After purchasing anything with gold, refund 20% of the amount after 5 turns." Note: "should stack with the double purchase effect order."

Claude's readings, where the words leave a choice:

- A cut card loses its place in the small set. A live row keeps its row and loses the `small` mark. A row that exists only in `data/smallSet.json` is deleted.
- Civic Receipts takes the merged text at Tier 3, and The Endowment is the cut half.
- The Emporia pays every hex with a resource the empire can see, improved or not.
- The Apprentices becomes a Commerce and Devotion card and leaves Scientific. "50% more effective" is "gold and faith buy 50% more".
- The Gifts of the Faithful and Magnificence were already one-deck cards. The page listed them under Commerce builds as support. They leave those lists.

**Built on 2026-12-16** (commits `290cdda2` and the one after it): the Shrine, every cut, and every change above except these.

- The Caravan Guards and the "wagon stops" card. Both read the hexes or towns a trade route passes. A route stores its two ends and no path, so both need a new rule. Not built.
- The commission "reach 50 yields across all trade routes", the commission "spend 800 gold purchasing buildings", and the delayed refund card. Each needs a new rule. Not built.
- The three Doctrines, which have no words yet.

Claude's choices in what was built:

- The Patrons' Ledger is a commission: spend 1,500 gold buying, then buying anything with gold grants renown equal to 10% of the gold paid. The 1,500 is a first figure.
- The bought units card is The Ten Thousand, a card that was outside the small set ("Military units you buy with gold start as Veterans"). It is now a Dominion and Commerce card: military units you buy gain +2 strength and start as Veterans. A Veteran is the rank at 4 experience.
- Merchant Princes: the gold purchase is on the rail at the foot of the Reliquary screen.
- The Votive Accounts already gains +1 for each town when a rite is said over the whole empire (`sayRiteOverRealm`).

### The route path and the three new cards (2026-12-16, later the same day)

Claude asked two questions. (1) Should a route record the road hexes it walks, so that The Caravan Guards and the "wagon stops" card can read them? (2) Should the three new cards that each need a new rule be built?

The user: *"1. yes build it, lets try it out. 2. go for it."*

Built, with Claude's choices marked:

- **The route path.** A trade route records the hexes of the leg its caravan walks now (`TradeRoute.hexes`), written at the start and at each turn-round. `routeWalk` (`src/sim/routes.ts`) is the one reading. The Trade screen's preview uses the path the route gate surveyed, so a preview and a running route agree.
- **The Caravan Guards.** "Your trade routes pay +3 gold for each garrisoned town of yours they pass. The two ends count." Claude's choice: a town is passed when the caravan walks its own hex, and only the sender's towns count. A caravan stops at the doorstep of a foreign town.
- **The Waystations** (the "wagon stops" proposal; the name is Claude's). A charter: "Workers may build one waystation in each town, on a road: +2 gold, +1 science and +1 culture. Each of your trade routes that passes it gains the yields of its hex." Claude's choices: the route gains the whole yield of the hex, the ground included, because that is the figure the map shows; and only the sender's own hexes count. It is a unique improvement, so the cards that raise unique improvements raise it and the route.
- **Commission: The Champagne Fairs** (name Claude's). "Goal: have your trade routes pay you 50 yields a turn in total. Reward: you may run 3 more trade routes." The total is the "You get" figure of each running route, over all six yields.
- **Commission: The Civic Benefactors** (name Claude's). "Goal: spend 800 gold buying buildings. Reward: each building you have bought gives +1 food and +1 production." Claude's choice: the reward counts buildings bought with gold or with faith; the goal counts gold only. The game already recorded which buildings were bought (`City.buildingBanks`).
- **The Bills of Exchange** (name Claude's). "Buying anything with gold returns 20% of the gold paid, 5 turns later." The Double Entry doubles it. The promise is kept on `Player.duePayments` and paid by the new `duePayments` turn phase. "Anything" is a unit or a building; buying a hex is not a purchase in this sense, as for every other purchase card.

Still open: The Apoikia, The Delian League and The Laurion Leases carry "change" with no words.

### Four changes after Claude's review (2026-12-16)

Claude gave its opinion of the Commerce changes. The user: *"sure cloth halls can be a rare. Sure let's raise bills of exchange to 30%. change champagne fair's to 80. The other points i'm ok with, you can give the apprentices' a new name."*

Built:

- **The Cloth Halls** is rare. Its text is unchanged: "Your empire gains +2 science and +2 culture for each building you have bought this game."
- **The Bills of Exchange:** "Buying anything with gold returns 30% of the gold paid, 5 turns later."
- **Commission: The Champagne Fairs:** "Goal: have your trade routes pay you 80 yields a turn in total. Reward: you may run 3 more trade routes."
- **The Apprentices** of the small set is now **The Confraternities** (the name is Claude's): "Your gold and faith buy 50% more when buying buildings." A confraternity was a lay brotherhood, often of merchants, that paid for churches, hospitals and halls. The live Scientific card The Apprentices keeps its name.

## One-time payouts must be visible (2026-12-16)

The user: *"ok i think i know what's missing - the one time payouts need to become visible to the player, could we brainstorm some ways to accomplish this? The obvious thing is raising it as a special kind of toast (click, and an animation shows the payout). Anything more creative we could do?"*

Claude proposed: (1) a number that rises from the place of the event, (2) the seated card pulses and keeps a running total, (3) the payout shown before the act, (4) a chip beside the bank, (5) a block on the turn card, (6) a list of due payments in the Ledger.

The user: *"let's have the running total appear on hover, for sure. It'd be fun to do this on all cards, and then show the most valuable cards of each era to the player. the other parts of 1,2,3 seem to subtle to me, i think the one time payout cards need to feel rewarding/fun somehow. I notice I don't take them very often because they're invisible. #2 feels difficult, because the card in the council is invisible to the player unless they open the council, which never happens during a triggered event. I like the idea of #2 though, maybe some kind of animation that fires? One thing I want to make clear to the player is when a one time payment of production finishes something in the queue, or a payment of culture unlocks a draft, i think that would make these one time payments more satisfying, what do you think"*

Ruled:

- Every card shows a running total of what it has paid, on hover.
- The player sees the most valuable cards of each age.
- A one-time payout fires an animation. It does not depend on the council being open.
- The game makes it clear when a one-time payout finishes the front item of a queue or opens a draft.

Claude's plan, not yet confirmed by the user:

- A small copy of the card appears on the map at the place of the event, counts the payout up, and sends it to its target. No click.
- If the payout finishes something, the target says so: "finished by <card>" or "opened by <card>". The same for a new citizen (food) and a finished technology (science).
- Payouts of one card in one turn merge. At the end of a turn the three largest play and the rest fold into one line.
- A card that only changes combat or a rule shows no total.
- The best cards of an age are the three with the most yields paid in that age, the six yields added as equals.

## Workbench notes of 2026-12-16, evening

The user: *"i added edits to the workbench, please fold them in. just 1 cut which affects the game, the others are just organizing within the workbench"*

- **The Patent Trade** ("Your trade routes to other empires pay +2 gold for each technology you know that no empire you have met knows."): cut from the small set. The full game keeps it.
- The Salt Road, The Convoy Season, The Monsoon Fleets and The Merchants' Inns: *"this goes with the trading posts build"*. The plan's table now names that build for the four, and the Workbench shows it.

### The payout show goes into the game (2026-12-16, night)

The user saw the mock-up and then the first in-game version (branch `payout-animation`).

On the in-game version: *"'a payout finishes a build' should move the camera to the city. If multiple payouts occur, it should pan to the first one, but the animations should send yields in the direction of the other cities. "since your last turn" is not disappearing. Could you do a pass to beautify the popups? The blue popup for something being completed needs a bit of window dressing. Let's also make the animations a bit snappier, like 20% faster. The card disappearing feels slow, that can be like 60% faster. otherwise it looks solid"*

On timing: *"I was imagining at the beginning of a turn, all the triggered events appear together, and then subsequent triggers during the turn play when triggered. Yes i agree with your running totals point, they should show on hover in the council i think."*

Then: *"wow that feels really good. Could we add that to the game? you can proceed with your plan, add the tally into the game and the hover total first, than add the animations. Afterwards, add the best cards on the age screen."*

Built, with Claude's choices marked:

- **The tally.** The game already kept what each card pays each turn (`yieldTallies`). One-time payouts now have their own tally (`grantTallies`), and the Council shows the two added up under the pointer. Claude's choice: the two lists stay apart, because the score reads the first and its weights were set for it.
- **The show.** It plays at once after the player's own order, and all together when the player's turn begins, after the turn card has left. At most three cards show at once, the largest first, and the rest are one line.
- **What a payout finished** is said for a build, a technology, a draft and a new citizen. Claude's choice: the plate names the town and does not say how many turns were saved, because the game does not compute that figure.
- **The camera** goes to the first town where a payout finished something. Claude's choice: it does not move for a payout that finished nothing.
- **The best cards of an age:** the three that paid the most in the age that ended, on the age plate. An age starts for an empire when that empire enters it.
- **Limits:** a card that raises an occasion's own payout by a percentage has no record of its own, and a belief or a wonder that pays once has no card in the show.

### A unique improvement improves the resource it stands on (2026-12-16, night)

The user, while we discussed the Commerce Doctrines: *"lets add a rule: unique improvements built on a resource improves it. that way, a terrace built on top of unrevealed iron also improves it. Let's include that in the unique improvements entry in the compendium."*

Built:

- A unique improvement (one that a leader, a card or a charter technology opens) gives access to the resource under it, as a great person's work does. The test is `improvesAnyResource` (`src/sim/improvementData.ts`), read by `openedResource` and by `improvementError`.
- A resource hex no longer refuses a unique improvement. A waystation can stand on a luxury hex.
- The Compendium page "Unique improvements" states the rule.

Claude's readings:

- The reveal rule stays. A terrace on iron gives no iron until its owner learns the technology that names iron. On that day the iron is open, and no mine is needed.
- The hex pays the unique improvement's own yields and the resource's yields. It does not gain the yields of the mine or the plantation that was not built.

### Commerce Doctrines: the user's test, and what is agreed so far (2026-12-16, night)

Nothing here is built. The user asked for suggestions to refresh the Commerce Doctrines for the new builds.

The test, in the user's words: *"they should be powerful enough that you build your game around them... a perfect doctine is something that is somewhat strong and applies to many of the builds or its fairly strong but requires the player to invest/play into them, or its something that allows the player to break the rules and find interesting combos."*

On the second set of Tier I suggestions: *"these tier 1 cards sound so fun but also sound so broken. this is the right direction but maybe too strong. these feel like the power level of a tier 4 doctrine"*. On the third set: *"the trapezitai was probably fine as it was. i like the others."*

Tier I as it stands after the user's words:

| Doctrine | Text | State |
|---|---|---|
| The Karum of Kanesh (takes the place of The Delian League) | For every three trading posts you hold, you may run one more trade route. | liked |
| The Apoikia | Your other towns gain +100% production toward gold buildings your capital holds. | liked |
| The Trapezitai (new) | You may spend gold you do not have, up to 100 gold for each gold building you hold. Your income pays the debt first. | liked at this size |
| The Laurion Leases | Improved luxury hexes gain +1 gold, and every bonus your cards give to Markets or gold buildings. | the user's own version, with Claude's +1 gold floor: *"i like that!"* |

Open: The Livery Halls (gold buildings provide +2 culture) at tier 1 to feed The Laurion Leases; the strong versions as Tier IV Doctrines; Tiers II to IV.

### The Livery Halls joins the small set (2026-12-16, night)

The user: *"great, lets add in the livery halls. Let's get new proposals for tiers 2-4"*.

- **The Livery Halls** (Commerce, tier 1, common): Gold buildings provide +2 culture. The row is in `data/smallSet.json`. It has Commercial Education's shape with culture.
- It is there to feed the proposed Doctrine The Laurion Leases, which is not built.- This reverses the cut of The Livery Halls in the workbench notes earlier on 2026-12-16. The other cards cut with it stay cut.

### Commerce Doctrines, Tiers II to IV: the user's first answers (2026-12-16, night)

Nothing here is built. The proposals were made in chat. The user's words, whole:

*"how about this: forbidden silks - you retain the happiness and bonus of luxuries you trade away. treasury of persepolis is a bit too strong, lets make it 150 gold. Flying money: lets make it 40%. Is the sogdian colonies comparable in terms of yields to the other doctrines? Grand canal seems weak, does it deplete the surplus food from the origin city? Let's make it: the grand canal - your domestic trade routes supply +1 food for every 2 hexes they travel. maybe? The year and a day seems fairly weak, need something different. Colleganza seems fun, great. This means the city gains the bonus yields on each trade route from gold building cards right? I think the Muda was fine as is. Casa de contratacion seems like crazy snowball, what do you think? Haciendas is crazy strong, i'm not sure i would ever not take that, probably needs a nerf. Estado da india and new exchange seem good. The new exchange probably needs to be in tier 3 though, because it seems too late to be building new gold buildings? Longitude prize is great."*

| Doctrine | Tier | Text after these answers | State |
|---|---|---|---|
| The Forbidden Silks | II | You keep the happiness and the bonus of luxuries you trade away. | the user's text |
| The Treasury of Persepolis (new) | II | Every town gains +1 production for every 150 gold in your treasury. | the user's figure |
| The Flying Money | II | In towns with a gold building, your gold buys 40% more when buying units and buildings. Your other towns cannot buy them with gold. | the user's figure |
| The Grand Canal | II | Your domestic trade routes supply +1 food for every 2 hexes they travel. | the user's text, marked "maybe?" |
| The Sogdian Colonies | II | Each town holding your trading post gives +3 culture and +3 renown, favouring merchants. | kept; the user asked if it is comparable |
| The Colleganza | III | Each of your trade routes counts as a gold building of its origin town for your cards. | accepted |
| The Muda | III | Your trade routes to other empires pay +6 science and +6 culture, and cannot be plundered. | stays as it is today |
| The New Exchange (new) | III, moved from IV | Each of your towns may hold a second copy of each gold building. | accepted |
| The Estado da Índia (new) | IV | A trade route establishes your trading post in each town it passes. For every two trading posts you hold, you may run one more trade route. | accepted |
| The Longitude Prize (new) | IV | You may pay gold to finish the technology you are researching, at 4 gold for each science still needed. | accepted |
| The Year and a Day | III | open: the user wants something different | open |
| The Casa de Contratación (new) | III | open: the user thinks it grows without limit | open |
| The Haciendas (new) | IV | open: needs to be weaker | open |

The user, next: *"turnpike trusts ok to drop, peace of lodi good to drop."* So The Turnpike Trusts (your gold buys 100% more when hiring caravans, hexes with a road gain +1 gold) and The Peace of Lodi (routes pay 50% more at peace and 25% less at war) leave the Commerce Doctrines. Not built yet.

The user, next: *"i like that version of casa. Haciendas is good. forbidden silks: basically you can trade away your luxuries and still gain the same benefit. It doesn't give you extra copies of the luxury once they're traded. How about the year and a day - gain science and culture equal to 15% of your gold income. Just a generic strong payoff for everything the commerce player is trying to do?"*

| Doctrine | Tier | Text | State |
|---|---|---|---|
| The Casa de Contratación (new) | III | Your capital also gains the yields of your best improved hex of each different luxury. | accepted |
| The Haciendas (new) | IV | An improved luxury hex also gains the yields of the best hex beside it. | accepted |
| The Forbidden Silks | II | You keep the happiness and the bonus of luxuries you trade away. A traded copy is still traded: you do not get a second copy to trade. | the user's reading |
| The Year and a Day | III | Gain science and culture equal to 15% of your gold income. | the user's text; the name may change |

The user, next: *"new name is fine. Delegate the build to a subagent."* So The Year and a Day takes the name **The Bardi and Peruzzi**, and the build of the Commerce Doctrines goes to a subagent. The build list is `docs/plans/commerce-doctrines-build-2026-12-16.md`. Two readings by Claude that the user did not object to: The Grand Canal gives its food to the destination town, and The Opera del Duomo loses its penalty.

### Workbench notes of 2026-12-16, late night, and the Expansionist pass

The user: *"lets' move on to the expansionist deck: the settling new cities build is very lackluster, too many cards of the same shape. the improved lands cards are also too one-note. The farm synergies are strong but it seems like farms are the only build that pay off. i think expansionist needs the most work - i'm imagining more synergies across all four builds. We need abilities that scale based on number of cities, abilities that scale off population, and these should reinforce or read improved lands or public works and roads. could you do a pass? I've already added a few comments and additional cards"*

The notes in the Deck Workbench (collection `notes`), verbatim. None is built yet. They wait for the Commerce Doctrine build to land, so the test games are recorded once.

| Card | Text today | Verdict | The user's words |
|---|---|---|---|
| The Founders' Schools | Towns you found start with a Library. | cut | "we have too many 'towns you found start with a X' cards, they seem repetitive" |
| The Founding Furrow | Founding or capturing a town grants culture equal to five times the number of towns you hold. | cut | none |
| The Hearth Fire | Towns you found start with a Shrine. | cut | none |
| The Oikists | Founding a town grants 50 renown. | cut | none |
| The Seed Grain | Towns you found start with one extra citizen. | change | "feels too weak, how about towns you found start with 3 extra tiles." |
| The Printers' Charter | Opens Printing: +1 trade route, and you may build the Aldine Press, one in your empire: +1 culture for each technology you know. | change | "+2 trade routes instead of +1" |
| The Republic of Letters | Your trade routes to other empires pay +6 science and +3 culture. | change | "let's make this a shared card" |

New cards the user wrote (collection `proposals`, both named "asdf", so they need names):

| Deck | Tier | Rarity | Text, verbatim |
|---|---|---|---|
| Expansionist | 0 | common | "commission: have 3 total cities. reward: gain +3 authority" |
| Expansionist | 1 | common | "+2 authority and +3 culture for each empire building you've built. shared with scientific" |

Claude's pass on the deck was given in chat on the same night. Its cards are proposals until the user rules on them.

The user on the pass: *"wow these are great, i like all of the towns cards. How does the itinerary work, the wording feels wierd. The chora seems not useful, extra worked hexes tend to be lower in value, this deck also doesn't need help getting the population to work tiles. collegia and royal granaries fine to include, three field system is cool, water tribunal is cool. don't make cuts for now, lets just add all new cards to the workbench, and i can make cuts looking at all the cards together. republic of letters as shared card is fine yeah"*

- The Chora is dropped. Claude's four cuts are not made.
- The Republic of Letters becomes a shared card of Scientific and Commerce.
- The nine accepted cards and the user's two are in the Deck Workbench with the tag "Proposed" (`scripts/deck-workbench/atlas/proposed.json`). They are not in the game.

| Card | Tier, rarity | Text |
|---|---|---|
| The Daughter Towns | 1, common | Each town gains +1 food and +1 production for each other town of yours within five hexes. |
| The Cleruchies | 1, common | Each town gains +1 culture for every three hexes between it and your capital. |
| The Centuriation | 1, common | Improved hexes beside a town centre gain +1 food and +1 production. |
| The Annona | 2, uncommon | Each public work gives its town +1 food for every three towns you hold. |
| The Itinerary | 2, uncommon | For every two towns joined to your capital by road, each of those towns gains +1 production. (Reworded after the user's question.) |
| The Collegia | 2, uncommon | Each public work gives its town +1 culture for every four citizens there. |
| The Royal Granaries | 2, common | Towns joined to your capital by road gain +1 food for every four citizens in your capital. |
| The Three-Field System | 1, common | A town gains +2 production for each different kind of improvement it works. |
| The Water Tribunal | 2, uncommon | Improved hexes gain +1 food in towns with three or more public works. |
| Commission: The Three Tribes (the user's card) | 0, common | Goal: hold three towns. Reward: +3 authority. |
| The Royal Foundations (the user's card, with Scientific) | 1, common | +2 authority and +3 culture for each empire building you have built. |

### Built on 2026-12-17: the Commerce Doctrines and the workbench notes

- The Commerce Doctrines are built to `docs/plans/commerce-doctrines-build-2026-12-16.md` by a subagent. Schema 284.
- Readings the subagent took, kept by Claude unless the user says otherwise:
  - The Bardi and Peruzzi reads gold income after upkeep. Gold that a card pays to the empire as a whole, and not to a town, does not count.
  - The Karum of Kanesh and The Estado da Índia count only posts that pay now. A post paused by war does not count.
  - The Trapezitai counts gold buildings as cards count them, so The Colleganza's routes add credit.
  - The Longitude Prize counts as a gold purchase for cards that pay on a purchase. Bots do not use it, and bots do not build second copies under The New Exchange.
  - A second copy of a gold building stays if the Doctrine is lost or the town is captured.
- The workbench notes are built: The Founders' Schools, The Founding Furrow, The Hearth Fire and The Oikists left the small set; The Seed Grain reads "Towns you found start with 3 extra hexes."; Printing gives +2 trade routes (the technology row, so the full decks too); The Republic of Letters is shared with Commerce.

### Late payoffs for the town build (2026-12-17)

The user: *"the town build needs a payoff for the later tiers, could you generate some ideas?"* Then, on Claude's seven ideas: *"Provincial assemblies is great. municipal charters great. Free imperial cities is great, maybe that should be a doctrine. Parilia sounds good on ppaer, but i think large empires will be struggling with happiness, maybe something to ease the happiness burden of a large empire (that a small empire can't take advantage of) would be better. Dodecapolis great. Imperial capital great. Colonial Charters is great, let's add these into the workbench."*

In the Deck Workbench as proposed cards (`scripts/deck-workbench/atlas/proposed.json`). None is in the game.

| Card | Tier, rarity | Text | State |
|---|---|---|---|
| The Provincial Assemblies | 3, uncommon | Every town gains +1 science and +1 culture for every two towns you hold. | accepted |
| The Municipal Charters | 4, rare | Each of your towns counts as two towns for your cards. | accepted |
| Commission: The Dodecapolis | 3, uncommon | Goal: hold ten towns. Reward: every town gains +3 food, +3 production and +3 culture. | accepted |
| The Imperial Capital | 4, uncommon | Your capital gains +4% to every yield for each town you hold. | accepted |
| The Colonial Charters | 3, rare | Towns you found start with each public work your capital holds. | accepted |
| The Free Imperial Cities | Doctrine, Tier III (Claude's choice of tier) | Your towns of ten or more citizens cost no authority. | accepted as a Doctrine |
| The Roman Peace | 3, uncommon | While you hold eight or more towns, each of your towns gives +1 happiness. | Claude's answer to the note on The Parilia; not ruled |

The Parilia (founding a town gives each of your other towns a citizen) is dropped.

The user, on the happiness card: *"how about: your towns of 7 or fewer citizens cost no happiness. Include the eight or more towns +1 happiness in all towns card too, lets have both."* So both are proposed cards in the workbench: The Roman Peace (tier 3, uncommon: while you hold eight or more towns, each of your towns gives +1 happiness) and The Vici (tier 2, uncommon; the name and tier are Claude's: your towns of 7 or fewer citizens cost no happiness).

### Great cities: one payoff more and two happiness cards (2026-12-17)

The user: *"i think we need 1-2 payoff card for the great cities, but the cards look strong as is, what do you think? Maybe it also needs 1-2 happiness cards to support large population"*. Then, on Claude's ideas: *"what do you think of: for your cards, your cities count as having twice the number of citizens. Million city sounds great, let's include both. On the happiness cards: tier 3 uncommon: citizens above ten cost half the amount of happiness. for tier 2 uncommon: Each public work supplies +1 happiness."*

Proposed cards in the workbench, not in the game:

| Card | Tier, rarity | Text | State |
|---|---|---|---|
| The Lustrum (name and tier are Claude's) | 4, rare | For your cards, your towns count as having twice their citizens. | the user's text |
| The Million City | 4, uncommon | Towns of twenty or more citizens gain +20% to every yield. | accepted |
| Bread and Circuses | 3, uncommon | Citizens above ten cost half their happiness. | the user's text |
| The Public Gardens | 2, uncommon | Each public work gives +1 happiness. | the user's text |

Claude read "let's include both" as The Lustrum and The Million City. The Grain Fleets (citizens above ten eat no food) is not added. Open reading for The Lustrum: Claude suggests that the doubled count applies to what cards pay and to their size conditions, and not to what citizens cost (food, happiness) or to levies.

### A short animation for Scalers (2026-12-17)

The user: *"could we add a scaler animation too - when something triggers a scaling card, have a very short animation appear, do a demo first so i can approve"*. On the demo: *"the animation speed feels good to me."* On which cards: *"i meant the scaler cards (this card gains X for Y) whereas there are cards with passive scaling, like (gains X for every Y) ... the first only scales while the cards is slotted and say 'scaler' while the latter does not, they affect their full value as soon as they're slotted. Originally i was thinking just the former gets shown. Only when a step is reached is definitely right."*

Built: only a card with the Scaler keyword shows the plate, and only when its figure changes, so a step card shows it when a step is reached. `src/ui/payoutNews.ts` compares each Scaler's figure after the player's own order and at the start of the player's turn. The plate is small (name, old figure, new figure) and stands in the middle of the screen, because the game does not record where a Scaler's moment happened. Open: the user asked whether the full card should show, as a payout does; Claude advised the small plate and the user has not ruled.

### Workbench notes of 2026-12-17 on the Expansionist deck

The user: *"Please fold in my changes thus far"*. The notes, read from the Deck Workbench database, in the user's words:

| Card | Verdict | Note | Built as |
|---|---|---|---|
| Commission: The Reclaimed Lands | | "reward: +2 food and +2 production" | Reward: unique improvements gain +2 food and +2 production. |
| Dark Earth | cut | "lets cut all the 'stood X turns' cards" | Left the small set. The Old Holy Places (holy sites gain +1 faith and +1 culture for every ten turns they have stood) left with it, as the only other card that counts turns stood. |
| Garden Cities | change | "every two improved tiles" | Towns with a Monument gain +1 culture for every two improved tiles they work. |
| Old Workings | change | "move to tier 2, nerf to +2 production." | Tier 2: mines, quarries and lumber mills gain +2 production. |
| The Cornerstone | change | "why is it payout on a moment, lets just remove the gold clause, its too wordy" | Towns build wonders, culture buildings and public works 25% faster. |
| The Rope Stretchers | cut | | Left the small set. |
| The Ambarvalia | cut | | Left the small set. |
| The Aediles | change | "buff: +2 production and +2 culture in your capital" | Gains +2 production and +2 culture in your capital each time you finish a public work. It starts at +2 of each, as before. |
| The Harvest Festivals | cut | | Left the small set. |
| The Herbalists' Charter | change | "add to expansionist: worked land build and scientific: charter and empire buildings build" | The workbench lists it under both builds. The card is unchanged. |
| The Makers of Land | change | "for every two improvements you build" | Gains +1 science and +1 culture for every 2 improvements you build. |

Each changed live card is a new row in `data/smallSet.json` that replaces the deck row.

### Public works, roads and improvements: second round (2026-12-17)

The user, on Claude's first ideas: *"does the roman plan count duplicates (i.e. the town and the capital both have a granary, is this two granaries or one). I think the other roads/public works building cards feel lackluster to me - aqueducts come much later so thats a bad tier 1 card, and this doesn't feel like it has a big effect. finishing a public work is actually not much production, and upkeep/road tiles arent that impactful. I think we need some strong support cards here. The village commons is too on the nose. Let's rework fish traps and orchards to be strong, once a city, unique improvements (in general, i think unique improvements should be once a city for balance reasons, we made that decision on pachacuti's terrace farms right, i can't remember). woodwards and transhumance are fine. Land registry should be buffed given that unique improvements are more rare, 2 food and 2 production. First fruits is too similar to an existing card. Master builders is great."*

Then: *"lets make polders stronger and 1 per town, they should count as a unique improvement. Outposts should also be 1 per town, in theory they can gain the bonuses of unique improvements. Spamming outposts should also be discouraged because its tedious. Fish weir: as is, but requires an adjacent sea resource. Orchard is great. master of works good. Is a harbour a public work, because it shouldn't be, it should be a gold building right? same as lighthouse. Engineer of waters lets cut, i dont want to encourage people building sea buildings in land anyways. PUblic works is good. King's highway is good, but don't we already have a card like that? Update the workbench, no need to update the game until my say so"*

Nothing here is built. The game changes wait for the user's word.

- Proposed in the workbench: The Transhumance, The Woodwards, The Master Builders, The Land Registry (+2 food and +2 production), The Roman Plan (a town that holds the public work counts it once), The Fish Weirs (beside a sea resource), The Orchards, The Master of Works, The Public Works, and changes to The Polders and Outposts (one in each town, unique improvements).
- Dropped: The Aqua Appia, The Corvée, The Fountain Houses, The Public Purse, The Market Roads, The Village Commons, The First Fruits, The Engineers of the Waters.
- The King's Highway is not added: The Capital's Example (tier 1: your other towns build buildings your capital already has 25% faster) is the card the user remembered.
- Rule to build on the user's word: a unique improvement is one in each town. Terraces are the open case (no limit today; they need a hill beside a mountain).
- The Harbour is a public work in the food category today. The user wants it to be a gold building and not a public work, as the Lighthouse is. Waits for the user's word.

The user, next: *"let's keep it as no limit for now, maybe that will be broken but who knows. yeah bread and water change is great, you can change the name. Let's make the capital's example stronger, bump to 50% faster. What is the road/public works build missing?"*

- Terraces keep no limit for each town.
- Commission: Bread and Water becomes Commission: Marble for Brick (the name and the goal of 10 are Claude's): goal, hold 10 public works; reward, each public work gives its town +2 culture.
- The Capital's Example rises from 25% to 50%.
- All three wait in the workbench with the rest. Nothing is built.

### Connected towns (2026-12-17)

The user: *"mill pond is great. Could we get more creative with connected cities. i'm imagining, what are the historic benefits of an actual well connected empire historically. The theme should infrastructure and public works, to join these two gameplay ideas"*. Then, on six ideas: *"didnt we add something like the royal post? let's replace it with the royal post, i like the road town condition. lets make it +1 authority for each road town. The tier 2's are too powerful, but i like the idea. what about: they each give the bonus to all cities within 6 tiles, this encourages the player to pack cities in tightly (and thus fit more cities). i like the staple towns, let's axe the same track."*

Proposed in the workbench, not built:

| Card | Tier, rarity | Text |
|---|---|---|
| The Mill Ponds | 1, uncommon | Workers may dig one mill pond in each town, beside a river: +2 food and +2 production. It counts as a public work. |
| The Royal Post | 1, uncommon | +1 authority for each town joined to your capital by road. |
| The Ever-Normal Granaries | 2, uncommon | Each Granary gives +1 food to every other town of yours within six hexes. |
| The Travelling Masons | 2, uncommon | Each town gains +1 science and +1 production for each different public work in your towns within six hexes. |
| The Mitma | 2, uncommon | Food that a town cannot use for growth goes to your smallest town within six hexes. |
| The Staple Towns | 3, uncommon | Each town joined to your capital by road gains +15% to the yield it makes most of. |

The Royal Post takes the place of the user's Commission: The Three Tribes (goal: hold three towns; reward: +3 authority), which Claude read as the card the user remembered. The Same Track is dropped. The Milestones was not ruled on and is not added.

The user, a moment later: *"actually, lets do the same track for all cities within 6 tiles, again."* So The Same Track returns as a proposed card (tier 3, rare): each public work also pays its yields to every other town of yours within six hexes.

The user, next: *"oh, keep the three tribes, thats not what i was thinking of. having both of these is fine. lets make the condition: connected towns within six hexes (they need to be connected to the capital). Lets try and find the most concise way of saying this."*

- Commission: The Three Tribes stays, beside The Royal Post.
- The four six-hex cards pay only towns joined to the capital by road. Claude's wording uses "connected town" for "a town joined to your capital by road" (Garden Provinces already says "connected cities"): "Each Granary gives +1 food to every other connected town within six hexes."
- Claude suggests the same two words on every card that says "joined to your capital by road". Not ruled.

The user, on the wording and the cards: *"yes please do. Cut the mitma, i dont like that one. otherwise approved"*. So: every card that says "joined to your capital by road" will say "connected town" when the cards are built, with a hover note for the term. The Mitma is dropped. The Royal Post, The Ever-Normal Granaries, The Travelling Masons, The Staple Towns, The Same Track and Commission: The Three Tribes are approved as worded. The build still waits for the user's word (*"no need to update the game until my say so"*).

### Workbench notes of 2026-12-17, evening: builds and three cuts

The user: *"added a bunch of recategorizations, please fold them in so i can do a full audit to cut cards"*. The notes, in the user's words:

| Card | Note | Done |
|---|---|---|
| Sweet Water | "add to improved land build" | Listed under the worked land. |
| The Founders' Stores | "add to new towns build" | Listed under new towns. |
| The Founding Sacrifice | "add to new towns build" | Listed under new towns. |
| The Granary Accounts | "add to public works build" | Listed under roads and public works. |
| The Harvest Homes | "add to great cities build" | Listed under great cities. |
| The Metropolis | "add to new towns build" | Listed under new towns. |
| The Muster of the Fields | "add to great cities build" | Listed under great cities. |
| Commission: Break the Sod | "cut" | Hidden in the workbench. Still in the game. |
| The Farming Garrisons | "cut" | Hidden in the workbench. Still in the game. |
| The Ploughmen | cut | Hidden in the workbench. Still in the game. |

The three cuts wait for the build, as the user ruled that the game changes on their word. They are the `PENDING_CUTS` list in `scripts/deck-workbench/atlas/gen.py`. Claude also listed The Common Granary under roads and public works, because it was the only Expansionist card with no build.

### Expansionist cuts toward 90 to 100 cards (2026-12-17)

The user: *"ok, let's aim for ~90-100 cards per deck. What would you cut in the expansionist deck. Try to opt for enough to create meaningful builds, you're free to edit some effects to make sure the deck has enough utility (i.e. options for multiple playstyles, like a way to get science, ways to get culture etc)"*. On Claude's 14 cuts: *"keep mountain sluices, make it shared with scientific. all the other cuts look good to me. The college towns can go. one thing that does bother me: no deck makes great engineers, originally that was going to be the expansionists' responsibility. What do you think?"*

- Cut, approved: The Founders' Stores, The Cleruchies, The Annona, The Imperial Capital, Commission: The Measure of the Land, The Royal Granaries, The Collegia, Seasonal Levies, The Watercourses, The Sculpted Landscape, The Common Granary, The Mill Wheels, The College Towns. Commission: The Engineers' Yards was in the approved list; Claude now advises keeping it if the deck makes great engineers, so it is not hidden yet.
- The Mountain Sluices stays and becomes shared with Scientific.
- The live cards among these are hidden in the workbench (`PENDING_CUTS` in `gen.py`) and stay in the game until the build.
- Not ruled: Claude's two edits (The Itinerary pays gold; The Daughter Towns counts six hexes).

### Great engineers belong to Expansionist (2026-12-17)

The user: *"lets have all public works give great engineer renown. I like your suggestions, lets do all 3. Make marble for brick a rare, as it's incredibly strong."*

To build on the user's word:

- Rule: every public work gives renown toward great engineers. Today only the Watermill (2 a turn) and the Public Bath (1 a turn) do. Claude's figure for the Granary, Aqueduct, Garden and Cistern is 1 a turn.
- New card, The Curators of Works (tier 1, uncommon): each public work gives +1 renown toward great engineers each turn.
- Commission: Marble for Brick is rare. Goal: hold 10 public works. Reward: a great engineer, and each public work gives its town +2 culture.
- Commission: The Engineers' Yards stays.
- Claude read "I like your suggestions" as covering the two edits asked in the same message: The Itinerary pays gold (for every two connected towns, each connected town gains +1 gold), and The Daughter Towns counts six hexes.

### Expansionist Doctrines: the pass of 2026-12-17

The user: *"lets do a pass on the doctrines like we did for commerce."* On Claude's table of 20: *"Commandaries should probably have some drawback, let's keep it as is. Gift of the river is good. Lets buff bound to the soil: unique improvements gain +2 food and +3 production. Curator of waters i dislike, lets replace with some new ideas. highland clans is good to cut. Synoecism good. Human sacrifice is not very useful, doesn't really amount to much faith. Lets make some other levy ability. Georgics good. Empire without end let's change to: Abilities with a tile range are 3 higher. Cities within 6 hexes of your capital gain X (fill in for me). Royal road is good. Crop rotation great. Free imperial cities good. Builder kings really cool. All roads rome good. planted towns not very good for tier 3, how about: towns you found from now on supply 4 happiness and gain +1 culture for every 3 hexes from your capital. Physiocrats good. Hydraulic good. High towns good. Cathedral lodges good. Mandarinate good. Inward roads good."*

Settled (not built):

| Tier | Doctrine | Text |
|---|---|---|
| I | The Commanderies | Unchanged: each of your towns costs 1 less authority, minimum one. Your borders grow 30% more slowly. |
| I | The Gift of the River | Worked tiles beside a river gain +1 food and +1 production. |
| I | Bound to the Soil | Workers gain +1 charge. Unique improvements gain +2 food and +3 production. |
| II | Synoecism | Your towns of six or more citizens grow 30% faster. |
| II | The Georgics | Every improved tile gains +1 food and +1 gold. |
| II | The Royal Road | Connected towns gain +1 production for each public work in your capital. |
| III | Crop Rotation | Unchanged. |
| III | The Free Imperial Cities | Your towns of ten or more citizens cost no authority. |
| III | The Builder Kings | When a great engineer rushes a build, every connected town within six hexes gains the same production. |
| III | All Roads Lead to Rome | Your capital gains +3% production and gold for each connected town. |
| III | The Planted Towns | Towns you found from now on supply 4 happiness and gain +1 culture for every 3 hexes from your capital. |
| IV | The Physiocrats, The Hydraulic Empire, The High Towns | Unchanged. |
| IV | The Cathedral Lodges | Manufactories and the hexes beside them pay twice their yields. |
| IV | The Mandarinate | Each point of spare authority gives +1% science and culture. |
| IV | The Inward Roads | Connected towns gain +20% science and culture. |

Retire: The Highland Clans, The Censors, The Contented City. Open: a Tier I Doctrine in place of The Curator of Waters, a levy Doctrine in place of Human Sacrifice, and the figure for Empire Without End ("Abilities with a tile range are 3 higher. Cities within 6 hexes of your capital gain X").

The user, on the three open Doctrines: *"abilities that count towns within a range sounds good, i dont mean for it to count outputosts or staked claims. Lets do C for the tier 1 doctrine. B for tier 2 sounds so interesting, lets use that for now."*

| Tier | Doctrine | Text |
|---|---|---|
| I | The Office of Works | The first time you hold each kind of public work, gain 100 renown toward great engineers. Public works give twice their renown. |
| II | Empire Without End | Abilities that count towns within a range reach 3 hexes further. Towns within six hexes of your capital gain +3 production and +2 culture. (The figures are Claude's.) |
| II | The Corvée | A levy in one town also pays every connected town within six hexes half as much. |

The Curator of Waters and Human Sacrifice retire. The range rule does not apply to Outposts or The Staked Claims.

### The Expansionist build is approved (2026-12-18)

The user: *"wdym by a granary in a town with no roads feeds its connected neighbors? You can proceed with the build, 1 renown a turn for great engineers approved, royal post stays at tier 1 approved. subagent is fine"*. The build list is `docs/plans/expansionist-build-2026-12-18.md`. A subagent builds it.

Claude, 2026-12-18: the new Expansionist card "The Curators of Works" is renamed **The Clerks of Works**, because Scientific already has a live card called The Curators of Works (public works give +1 science and +1 happiness). The text does not change.

### The Expansionist build is on `decks` (2026-12-18)

Commit `8b614eb7` builds all of `docs/plans/expansionist-build-2026-12-18.md`; its "Built" section has the notes. Claude named the new Tier I Doctrine **The Ministry of Works**, because a live Order is called The Office of Works.

**Open:** is the capital a connected town? As built it is not, as before the build. So The Royal Post, The Royal Road, The Staple Towns, The Same Track and The Inward Roads pay the capital nothing.

### The capital is a connected town (2026-12-19)

The user: *"i think we need to focus the build of the scientific deck, list out its current themes in the cards, and we should consolidate/cut. The capital should count as a connected town."* This closes the open point above. Every card and legacy that reads connected towns counts and pays the capital too.


### Scientific: four themes, and large towns (2026-12-20)

The user: *"I think charters and technologies should be one theme, empire buildings and wonders can be another theme. Mines feel awkward to me - maybe we can express land improvement through the other builds? Do you think there's enough utility for scientific with these themes: Schools, scholars and academies, charters/technologies, wonders/empire buildings. I also like the idea of th scientific build wanting to build large cities, so synergies with population, strategic resources, dispersed through those 4 themes, wdyt? One thing i'm worried about, in a well-played game, it may be difficult to guarantee scholar drafts"*

- The four themes are: Schools; Scholars and Academies; Charters and technologies; Wonders and empire buildings.
- Mines and quarries stop being a theme of their own. Land improvement comes through the other themes.
- Large towns and strategic resources are spread through the four themes. They are not a fifth theme.
- **Open:** how a seat can count on great scholars. Claude's proposal is in the session of 2026-12-20 and is not ruled.

### Magisterial: a rework around the council (2026-12-20, open)

The user: *"one thought - should we rework magisterial? instead of great people, magisterial reads great artists? find a different build theme than wonders, combine it with culture buildings? I think magisterial should be the faction most concerned with playing around with the council and cards, and i think the great people/generic wonder cards can just sit in the generic deck?"*

This is a direction under discussion, not a ruling. Claude's proposal of the same day: four builds (the council, the hand, culture buildings with great artists, commissions), and about ten wonder and great-person cards move to the generic deck.

The user, later on 2026-12-20: *"i think the council/hand should be one single theme. culture buildings + wonders should be one theme. great artists it's own theme. I kind of thought of dominion being the 'commission' deck, but magisterial could have a different flavor."* Then: *"I think the court is the most interesting gameplay wise (you play around a very large capital, which makes the run feel different).i'm not sure whether it should be it's own theme. I think governments and doctrines should fall under the council. One of each feels generic and not in line with the magisterial change we're making, making it less general and more focused around council, artists and culture."*

- Settled: three Magisterial themes are the council (with the hand, governments and Doctrines), culture buildings with wonders, and great artists.
- Settled: "one of each" is not a Magisterial theme. Commissions lean to Dominion.
- Open: whether the court (a very large capital) is a fourth theme or runs through the other three, and what else could be a fourth theme.

The user, on Claude's proposal (three themes, the court through all of them, the provinces feeding the capital, festivals inside the artist theme): *"yes i agree - i'm thinking about theme-sized ideas from historical examples of civilizations that were known for their strong culture. Festivals does feel like the closest thing, maybe happiness and festivals could be the synergy, and we add some mechanics around festivals/city projects in general. lets look at some other ideas first"*

- Settled: the court is not a fourth theme. It runs through the three themes.
- Leaning: festivals with happiness, and new mechanics for festivals and city projects. Not ruled. The user wants to see other theme ideas first.

### City projects complete (2026-12-20)

The user: *"ok yes - i think city projects should be completeable, and give a burst of yields, renown and a temporary effect on completion. what are the current set of city projects? We should have one for each yield outside of production"*

- A city project completes. On completion it pays a burst of its yield, renown, and a temporary effect.
- There is one project for each yield except production: food, gold, science, culture and faith. Today there are three (Tithes for gold, Scholarship for science, Pageants for culture). The Great Work project is a separate thing.
- Names, costs, amounts and the temporary effects are not ruled. Claude's draft is in the session of 2026-12-20.

The user, on Claude's first project draft: *"i think science could use a better name. let's make the effects more interesting. for balance reasons, let's make the cost per build scale more slowly, but have the effect not be a percentage. Maybe every project gives +3 happiness and some amount of yields per population point for 10 turns. Could you tweak the numbers for me? the yield and renown of the project should scale based on some multiple of its production cost, and the effect gives yield per population point and happiness. It should feel like a good option when you have no priorities in the build queue remaining, and cheap enough (comparable to a building) so that it's easy to produce if the game gives you incentive to do so a bunch"*

- A project's cost grows more slowly than a building's.
- The burst and the renown are each a multiple of the production cost.
- The temporary effect is +3 happiness and an amount of the yield for each citizen, for ten turns. It is not a percentage.
- A project must be a good choice for an empty queue, and about as cheap as a building.

The user, on the second project draft: *"gold should give +2 of its yield for every two citizens. i agree with not being able to stack the same project. What about something like, symposium? The conference? something along those lines, an event celebrating science?"*

- The gold project's effect is +1 gold for each citizen. The other four give +1 of their yield for every two citizens.
- The same project does not stack in one town. Its ten turns start again. Different projects add up.
- The science project needs a name for an event that celebrates science. Not ruled.
- Claude's second draft, which the user did not object to: cost by age 40 / 70 / 120 / 200 / 320; burst of food 1 × cost, gold 2 ×, science ½ ×, culture ½ ×, faith 1 ×; renown 0.2 × cost; +3 happiness for ten turns.

The user: *"ok lets call it the symposium. the numbers look good for now"*. The science project is **The Symposium**. The build list is `docs/plans/city-projects-2026-12-20.md`. The live Magisterial card The Symposium needs a new name or a cut in the Magisterial rework.

### A great person's act holds its project in every town (2026-12-20)

The user: *"Let's have each great person act give a city project ... i like the synergy there, but we need to balance this with placing the work"*, then *"oh i was thinking about replacing the act altogether with a finished project, what do you think? The engineer should still probably give a burst of production."*, then on Claude's proposal: *"ok, let's do 1x cost, and the act holds its project in every town. let's leave an open note about the engineer and general for future playtests"*.

- The scholar's, artist's and merchant's acts no longer pay eight turns of empire income. Each completes its project (The Symposium, The Festival, The Fair) in every one of the owner's towns.
- The Fair's burst is 1 × cost.
- Claude's reading, not ruled: a project that an act holds gives no renown.
- **Open for the playtest:** the engineer's act (today's production burst in one town, plus The Harvest Feast in that town) and the general's act (no change).

Details are in `docs/plans/city-projects-2026-12-20.md`, section 6.

### City projects are on `decks` (2026-12-20)

Commit `98c6bbef` builds `docs/plans/city-projects-2026-12-20.md`. Open for the playtest:

- In one recorded bot game the winner gained 18 great people by turn 113 (7 by turn 117 before the build), and all six seats made 53 acts and 3 works. A project gives renown, renown gives a great person, and the act holds a project in every town.
- The bots build many projects. When a bot wants gold, it values The Fair at about five times the production spent, because the bots do not charge production.
- After an act, the player gets no list of the towns that held the project.
- The engineer's act and the general's act (see above).
- The "Projects" paragraph in `CLAUDE.md` describes the old rule. It needs the user's approval to change.

### Discovery rewards scale with the game (2026-12-20)

The user: *"i think now is also the time to look at discovery awards from goody huts. Could you measure the relative impact of each option, let's try to balance these."* Claude measured three bot games: the flat amounts were uneven early (20 food was a full citizen; 25 gold bought 6 production) and worth less than one turn of income after turn 50. Claude proposed to tie each reward to a price the game already has.

The user, on the proposal: *"ok, the free worker should appear in your nearest city. let's nerf the production a bit too, to 1/3rd of a city project's cost. let's have grain cache just scale based on 50% of the food needed for a city of the average population of the empire. star tablet and forgotten hymns should scale based on age - base them on 50% of the first technology of an age, and 30% of the cost of the first draft of your tier."*

| Reward | Pays | By age or tier |
|---|---|---|
| Grain cache | half the food that a town of the empire's average size needs to grow | 8 at size 2, 17 at size 4, 44 at size 9 |
| Masons' hoard | one third of a city project's cost for your age, in production | 13 / 23 / 40 / 66 / 106 |
| Traders' hoard | a city project's cost for your age, in gold | 40 / 70 / 120 / 200 / 320 |
| Relics of the old faith | the price of one rite for your age, in faith | 15 / 30 / 50 / 120 |
| Star tablets | half the cost of the first technology of your age, in science | 5 / 50 / 180 / 980 / 2000 |
| Forgotten hymns | 30% of the cost of the first draft of your Order tier, in culture | 3 / 15 / 66 / 203 / 431 |
| A guide offers service | a free Scout at the site | no change |
| Laborers join you | a free Worker in your nearest town | |

The user, after the build: *"let's also enforce a minimum for early game: 10 food, 15 production, 40 gold, 15 faith, 8 science, 8 culture. That way, they serve as early game tempo as intended."* Each land reward pays at least that amount. So in age 1 the rewards are 10 food, 15 production, 40 gold, 15 faith, 8 science and 8 culture, and the table above applies when its figure is larger.

The user, after the minimums: *"let's halve the science bonus in age 3 and 4"*. Star tablets pay a quarter of the first technology in ages 3 and 4: 8 / 50 / 90 / 490 / 2000. Claude's reading: the sea reward (a dead pilot's charts) is halved in the same ages, and age 5 is not changed.

Claude's readings, not ruled:

- The gold and faith rows are Claude's proposal, which the user did not change.
- The three sea rewards pay twice the land amount of their yield.
- The first technology of age 1 is the cheapest one after the root (11 science).
- The average town size is rounded to the nearest whole number.
- The amount is read when the player picks, not when the unit claims the site.
- The bot still takes the first option. The user did not answer whether the bot should weigh the options.

### Scientific: the four mine cards are cut (2026-12-21)

The user: *"yeah lets cut the mine cards, we should distribute hex improvement cards throughout the existing themes, but i'll figure out how to do that. Let's reexamine the scholar plan later."*

- Cut from the small playtest set: The Copper Pits, The Prospectors' Notes, The Bloomery Towns, The Great Foundry. The three rows in `data/smallSet.json` are deleted. The Prospectors' Notes stays in the full Scientific deck without the `small` mark.
- The user will place hex improvement cards in the four themes. Claude does not propose them.
- The scholar plan (The Royal Tutors to tier 1, Academy cards that pay without an Academy) waits.
- Not cut, and still reading mines or the smelter: The Smelters' Charter, The Exchange of Discoveries, The Fuggers' Mines, The Mountain Sluices, The Blast Furnaces, The Stone Yards.

### A science building for each age (2026-12-21, not built)

The user, on Claude's finding that a town has no science building to build between the Library (age 1) and the University (age 4): *"ah ok, we need an age 2 and age 3 science building. remember, age 1 is pre-bronze age, age 2 is bronze age, age 3 is classical. What buildings are thematic here? We may need to move library to age 2 for thematic reasons."* Then: *"what about tablet house for age 1? what did the romans use as a place for learning/scholars"*. On Claude's ladder: *"ok this is fine."*

| Age | Building | Opens at |
|---|---|---|
| 1 | Tablet House (new, small) | Writing |
| 2 | Library (moved from age 1) | Chronology |
| 3 | Gymnasium (new) | Mathematics or Rhetoric |
| 4 | University, Observatory | no change |

- Yields, sizes and the exact technologies are not ruled. The leader buildings that replace the Library are not reviewed.
- The user then asked for the same check on culture, military, public works, gold and faith buildings. Claude's findings are in the session of 2026-12-21.

The user, on Claude's check of the other building kinds: *"what are some other options from non-western civilizations? I think the gymnasium could be both a science and military building, move armoury to age 4. Shrine is both a faith and science building. Let's add kiln as an early production option, gold doesn't need an age 1 building."*

- The Gymnasium is a science building and a military building.
- The Armoury moves from age 3 to age 4.
- The Shrine is a faith building and a science building.
- A Kiln is the age 1 production building.
- Gold gets no age 1 building.
- Build note from Claude: a building row has one `category` today, so a building of two kinds is a new shape. Every card that counts science buildings will count Shrines.
- Open: the names for culture in age 3, gold in age 3, public works in age 4 and faith in age 4. The user asked for options from outside Europe.

The user, on the names: *"let's just call the age 3 building a theater, to be as generic as possible. Guild hall is great. Bimaristan is good. Could we move cathedral to age 4? What is a classical era faith building, cathedrals should be seen as medieval/renaissance right"*

- Culture, age 3: the Theater.
- Gold, age 3: the Guild Hall.
- Public works, age 4: the Bimaristan.
- The Cathedral moves to age 4. The age 3 faith building is open; Claude proposed the Monastery.

The user, on the faith line: *"ok let's do Altar. cathedrals can be built if the city is following a religion, does not need the owner to have founded the religion."*

| Age | Faith building | Condition |
|---|---|---|
| 1 | Shrine (also a science building) | none |
| 2 | Altar (today's Temple row under a new name) | none |
| 3 | Temple (new row) | none |
| 4 | Cathedral (moved from age 3) | the town follows a religion, any founder |

- Correction by Claude: today the Cathedral has no religion condition. Its `consecrated` mark only gives the town a patron when the Cathedral is finished. So "the town follows a religion" is a new condition, not a looser one.
- Open: each card that names a Temple keeps the Temple (age 3) or changes to the Altar (age 2).

The user, on Claude's three questions: *"let's also move water mill to age 2. I'd also like to add an age 1 public work, maybe fountain? which gives +2 happiness. Lets change all instances to altar for now, and i'll go through it again when we look at devotion. I have a feeling most of those cards are going to change anyways. I thought the amphitheater was a bronze age greek thing, i'm open to a new name. And yes, propose some new yields and technologies. I'm open to creating new technologies in the tree for these as well, we probably need to look at the unlock flow and see what's fun from a gameplay perspective"*

- The Watermill moves from age 3 to age 2.
- A new age 1 public work gives +2 happiness. The name "Fountain" is a first idea, not ruled.
- Every card that names a Temple names the Altar for now. The Devotion pass looks at them again.
- The age 2 culture building may get a new name.
- Claude proposes yields and technologies for all of it. New technologies are allowed. The unlock order must be judged for play, not only for history.

The user, on Claude's table of buildings and technologies: *"I don't like bard's hall, well is good. what is a good name from all of world cultures? Kiln at +2 prod is fine. +1 for every 4 citizens is fine. For flexibility, let's just make Gymnasium have no requirements. Tbh, the building cost scaling is already prohibitive enough, lets just make every building have no build requirements. The technologies look fine for now, we can playtest in the future."*

- The age 1 public work is the Well.
- The Kiln gives +2 production. The Library and the Theater gain +1 for every 4 citizens.
- No building needs another building. Claude's reading: a condition on the place (the coast, a pasture, a captured town) stays.
- The technologies in Claude's table are approved for the playtest.
- Open: the name of the age 2 culture building. "Bard's Hall" is rejected.
- The build list is `docs/plans/town-buildings-2026-12-21.md`.

The user, on the names for the age 2 culture building: *"Festival Court sounds good to me"*. The Amphitheater becomes the Festival Court.

### The town buildings are on `decks` (2026-12-21)

Commit `cca99145` builds `docs/plans/town-buildings-2026-12-21.md`. Open:

- Three alchemy empire buildings still need another building in their town: The Alembic (a Library), Uraniborg (a University), The Book of Fires (The Alchemical Society). The user has not said whether "every building" covers them.
- Seven new buildings have no art and use the fallback mark: Well, Kiln, Tablet House, Theater, Gymnasium, Guild Hall, Bimaristan. The Altar and the new Temple share one model.
- The Library and the Theater pay +1 for every four whole citizens.
- The recorded standard bot game now ends on turn 104 (122 before the build).
- Cards that count science buildings now count Shrines and Gymnasiums. Their numbers are not checked.

The user, on the open points: *"let's remove the observatory, the three alchemy empire buildings also lose their rule. You can update the project rule"*

- The Observatory is removed from the game.
- The Alembic, Uraniborg and The Book of Fires need no other building.
- Claude may update the "Projects" paragraph in `CLAUDE.md`.
- Claude's readings: Copernicus's legacy (the Observatory yields twice as much) now reads the University. Euclid's legacy keeps its Library and University lines and loses the Observatory line.

### Scientific: buildings and wonders are one build (2026-12-22)

The user: *"direction 1 still feels somewhat boring, i think the build needs another theme to be part of it. I think empire buildings, wonders and science buildings should all just be a single build: science -> production -> buildings -> cards that read buildings. let's combine the two in the deck workbench"*

- The builds "schools" and "wonders and empire buildings" are one build, "buildings and wonders", in the Deck Workbench.
- Its loop: science makes production, production makes buildings, and cards read the buildings.
- Scientific now has three builds: buildings and wonders, scholars and academies, charters and technologies.
- Open: a second theme inside the build. The user asked about happiness, authority and military.

### Scientific: four builds that compete (2026-12-22)

The user wants builds with tension: *"investment in one build will preclude the player form others"*. On the split Claude proposed: *"ok i like that"*. On the fourth build: *"I think the arsenal makes sense - there is an immediate tension for scientific to choose either the military techs to defend/attack or reach the infrastructure techs early for longer term gain."*

| Build | Production goes to | Research goes | Towns |
|---|---|---|---|
| Buildings and wonders | buildings and wonders | forward, building technologies | few, large |
| Scholars and academies | The Symposium | either | with land for Academies |
| Charters | charter works | sideways, into charters | many |
| The arsenal | units and walls | forward, military technologies | any |

- The user's card ideas for the new themes: a scaling card for every Symposium completed (a great scholar's act counts once for each town); more yields for completing a Symposium; yields for towns while they have a Symposium's effect (a keyword, perhaps "celebrating"); happiness from defensive buildings; a charter that unlocks a unique defensive building; production from Academies.
- Twelve placeholder cards for these ideas are in the Deck Workbench (`scripts/deck-workbench/atlas/proposed.json`). None is built.
- The card labels are a hand list: `scripts/deck-workbench/atlas/sci_builds.json`.
- Open: which of the cards that join two builds stay as bridges (The Royal Tutors, The Lecture Halls, The Invitations, the four charters that open a building).

### Fewer drafts, and Reform (2026-12-23)

The user: *"what do you think about having fewer order drafts altogether? And what about some kind of mechanic to 'upgrade' the tier of your drafts?"*, then *"after reform, drafts become much more expensive. players should quickly realize tiering too quickly will simply make drafts unaffordable"*, then *"costs increase slowly over the same tier, and become a large step more expensive after reforming. Could you find some reasonable numbers for this to aim for ~20 drafts in a game?"*, and on the numbers: *"ok lets do it, please scope changes and then implement. Pay attention to the new UX that astra built"*

- A player Reforms to move to the next tier. The draft count no longer opens a tier.
- The first draft costs 15 culture. Each pick in a tier adds 10% of that tier's starting price. Each Reform makes the starting price four times higher.
- A Reform costs one pick, and nothing else.
- The spec, with Claude's readings: `docs/plans/draft-reform-2026-12-23.md`.
- The user, 2026-12-26: *"One more rule: you can only tier up to 1 tier higher than your current science age. Should we make it so you need to reform twice to upgrade to tier 3,4,5?"* The limit is ruled and built.
- The user, 2026-12-26, on reading the Tier IV cards: *"i think there does need to be some kind of large investment to gain access to tier 3 or 4 cards"*. Built, after the user said *"i like this!"* to the proposal: a Reform to Tier III, IV or V has a price in culture (1,200, 4,800 and 12,000), and culture buys no hand while the seat pays it. In the user's game of turn 97, a Reform cost about three turns of culture.
- The user, 2026-12-27: *"we need to do the same for tiers I and II. It should be expensive to encourage players to stay on tiers I and II for some time, keeping two different systems is also needlessly complicated"*. Ruled. Claude's prices: 75 culture for Tier I and 300 for Tier II. That is five times the first draft of the tier the player leaves, the same as Tiers III and IV. In the user's two saved games, the four prices are each about ten turns of culture.
- The user, 2026-12-26: *"The bar at the top left shifts from "next draft" to "reform in progress". Could we use a different word than reform, that more obviously means upgrading your card pool?"* The interface now says "Upgrade decks" and "Deck upgrade". Claude chose the words. The code keeps `reform`.

### One document for card design (2026-12-23)

The user: *"could you take all the game design research we've done across all the games we've looked at, and draft a document for card design? Lets deprecate existing documents that do this, and let's review together once you're done"*. The document is `docs/card-design.md`.

The user, on the first draft: *"ok the money lenders change doesnt matter, keep as is. Please update the card-design skill. 1 sounds like the right goal, or rather, the player's empire does 1-2 odd things very well, and everything else kind of well. 2 seems okay for now, maybe even more commons and uncommons. late commons can just be a plain number, that's fine. I'm not sure how to address the risk that late hands feel dull. Please publish when you're done with revisions"*

- The Money Lenders keeps its live text (4% interest on your treasury each turn). This replaces the approval of T3 on 2026-12-13.
- The goal of a game, the jobs of the rarities (for now) and plain late commons are ruled.
- Open: a rule that the third card of every Tier III and IV hand is uncommon or rare, and the sizes of the late pools (10 / 6 / 2 and 6 / 4 / 2 for one deck).

The user's comments on the page of the document, 2026-12-23, verbatim:

- On the three-card hand: *"let's simplify, all 3 cards share the 60% 30% 10% ratio, from either of the two decks + generic pools."* Reading: one pool for each tier (both decks, their shared cards and the cards of no deck), and no positions. Ruled, not built.
- On the rule that the third card is uncommon or rare: *"ruled above, i like keeping it to random chance for now."* and *"this feels not too consequential as well, something to look at in playtesting"*. Declined.
- On plain numbers that count something, on a hand that answers different needs, and on Reform as the way out: *"great"*, three times. Ruled.
- On Pass: *"question: should we just remove 'pass' altogether now that we have reform?"* Open. Claude recommends yes.

### One pass over all six decks (2026-12-23)

The user: *"I'm at this point, inclined to just let you modify the entire card pool. I'd like you to do a pass on all decks simultaneously. before we do so, lets go over the builds for each deck again. let's talk them out and after approval you can do the all decks pass."*

- The proposed builds are in `docs/plans/builds-2026-12-23.md`. They wait for approval.

The user on the proposed builds, 2026-12-23: *"new towns: lets have it read towns of 9 citizens or fewer. commerce looks good. devotion: i see religion as a way to synergize with other aspects of the game with an alternate currency that is potentially more efficient than gold, and also give access to unique bonuses that other players don't have access to. temple towns as the build that saves faith is interesting, what are some other historical examples for religious civs in history? For dominion: i imagined this to be the most commission heavy deck - units on the board allow this player to exert influence in the world. I think ranks and generals isn't a strong build, as it's contingent on having other players with large armies to defeat, let's replace it with commissions/campaigns and generals, maybe building cards themed around renown from commissions, being active on the map to fulfill criteria and earning permanent bonuses, maybe the individual bonuses aren't as large as other decks, but they don't need to be slotted, and this is how the military deck compensates for having many military slots. Scientific looks good to me and magisterial looks good to me, except maybe lets have festivals fall under great artists. what are some ideas for a fourth build?"*

- Approved: the builds of Commerce and Scientific, and of Expansionist with small towns at 9 citizens or fewer.
- Ruled: Dominion's build of ranks and generals becomes campaigns (commissions) and generals. Festivals go under great artists.
- Open: Devotion's build that saves faith, Magisterial's fourth build, and Pass (no answer yet).

The user, on the second round of builds, 2026-12-23: *"ok, i think i've realized what dominion is missing: we need non-player city states like in civ 5. What do you think? Commissions can involve taking them, or even spawning special challenge cities for the player to take. For devotion: i think we need the last build of faith to be something useful for the other builds (faith is somewhat of a utility oriented currency). I think the spreading mechanic probably needs some work, as it feels less fun/interactive than the trading posts for commerce. I think the last build could maybe be around happiness/authourity? i'm not sure about magisterial, what's a way of playing that suits the magisterial ruler? What should the goal of a magisterial player be?"*

- Open: independent towns, a rework of spreading, Devotion's fourth build around happiness and authority, and the goal of Magisterial. Claude's proposals are in `docs/plans/builds-2026-12-23.md`, "Second round".
- The lawgivers and the temple treasury were proposed and not taken up.

The user, third round, 2026-12-23: *"i like 'the court' but i think we need to hash out the specifics of what that entails for gameplay. Maybe it could read total renown or have interactions with city states and diplomacy? I like the independent towns, and I agree, the influence meter isn't good. I think the best system so far has been civ 6's approach, but that also feels somewhat heavy to implement at this stage, what do you think? i like the idea of city states giving quests for unique rewards, but that might be too heavy. I like the idea of missions working like trading posts, but im worried religious play will devolve into something tedious. Maybe religious combat like in civ 6 is the right approach?"*

- Agreed: independent towns, no influence meter, missions that work like trading posts, and the court as a direction for Magisterial.
- Open: envoys, how quests work, how religions contest a town, and the details of the court. Claude's proposals are in `docs/plans/builds-2026-12-23.md`, "Third round".

The user, fourth round, 2026-12-23: *"i feel a tension between the mission mechanic and the proclaim mechanic. how should those two interact? I like the independent towns system, I think the towns should not be able to be 'purchased' and you can only get envoys by completing their quests. I don't think great people should give you one. Maybe a trading post is one envoy, if they follow your religion that's an envoy. What do you think? Maybe envoys can also be unlocked through culture/science like in civ? I think envoys feel a bit thin for a full build, maybe this build could synergize with trade/deiplomacy somehow too? i'm not sure"*

- Ruled: independent towns cannot be bought. Envoys come from their quests. Great people give none.
- Open: envoys from a trading post and from religion, envoys from culture or science, one act for the apostle, and guests as the centre of the court. Claude's proposals are in `docs/plans/builds-2026-12-23.md`, "Fourth round".

The user, fifth round, 2026-12-23: *"Agh i'm not sure about the guest loop. Should we expand the diplomacy options? Civ 6 and 7 have interesting options for declaring friendship and becoming allies, which would really flesh out this build. Missions and proclaim can become one act, it can only be performed on a city for a permanent source of pressure at that city? Pass can be removed"*

- Ruled: Pass is removed. Missions and Proclaim are one act, done on a city, for a permanent source of pressure there. Neither is built.
- Open: friendship and alliances. Claude's proposal is in `docs/plans/builds-2026-12-23.md`, "Fifth round".

The user, 2026-12-23, on one alliance at a time, on a court that profits from strong allies, and on building the draft change and writing the three specs: *"yup, that meant you can have up to 5 alliances at a time, one of each type. court from strong allies sounds great. lets draft the changes"*

- Ruled: friendship and alliances. An empire may hold up to five alliances, one of each type (trade, learning, culture, faith, defence). This replaces Claude's limit of one.
- Ruled: Magisterial's fourth build is the court, and it profits from strong allies.
- Claude's reading: two empires share one alliance at a time, so five alliances need five partners.
- Approved to build: the draft change (no Pass, one pool). To be specified: missions, independent towns, friendship and alliances.

The user, 2026-12-23, after the three specs were written: *"we don't need to run tests until the very end. Could we begin with the next set of implementations?"*

- Approved to build, in this order: missions (`docs/plans/missions-2026-12-23.md`), independent towns (`docs/plans/independent-towns-2026-12-23.md`), friendship and alliances (`docs/plans/alliances-2026-12-23.md`). Claude's readings in those files stand until the user changes them.
- The test games, the core tier and the build run once, after the last of the three.

### The League of Cities reaches beliefs (2026-12-25)

The user, 2026-12-25: *"lets make the card include beliefs too"*

- Ruled: The League of Cities pays the second-largest town for beliefs as well as Orders and Doctrines. Its text is now "Orders, Doctrines and beliefs that pay your capital also pay your second-largest town."
- Claude's reading: The Two Capitals uses the same rule, so it counts beliefs too. Wonders, governments, leaders, great people and luxuries still pay the true capital alone, and a one-time gift still lands there.

### Devotion and Commerce buffs (2026-12-25)

The user, 2026-12-25, on fourteen proposed changes after the bot games to turn 65: *"all devotion changes look good to me except the temple labourers change. Commerce looks good."*

- Not taken: The Temple Labourers ("Your towns may buy workers with faith."). The Roadside Altars stays as it is ("Claiming a discovery grants 15 faith and 15 gold.").
- Not answered, so not changed: The Dedication Games ("Completing a wonder grants culture equal to five turns of your culture.").
- Approved and built, for the small set and the live Doctrines:

| Card | Tier | Before | Now |
|---|---|---|---|
| The Household Gods | 0 | +1 faith in every town. | +1 faith and +1 production in every town. |
| The Thank-Offerings | 0 | When a town grows, gain 8 faith. | When a town grows, gain 8 faith and 8 science. |
| Commission: The Twin Shrines (was The Three Shrines) | 0 | Goal: build three Shrines. | Goal: build two Shrines. The reward is the same. |
| The Hearth Cults | I | Each town gains +1 faith for every two citizens. | Each town gains +1 faith and +1 science for every three citizens. |
| The Rogations | I | Gains +2 faith each time a town starts a rite. | Gains +1 faith and +1 culture each time a town starts a rite. |
| The Stall Rents | 0 | Finishing a building grants 10 gold. | Finishing a building grants 10 gold and 10 science. |
| Market Day | 0 | Your capital gains +1 gold for every citizen. | Your capital gains +1 gold and +1 science for every two citizens. |
| The Clearing of the Groves | 0 | Improving a luxury hex grants 25 gold and 10 culture. | Improving a luxury hex grants 25 gold and 20 culture. |
| Commission: The Road to Punt | 0 | Goal: claim three discoveries. | Goal: claim two discoveries. The reward is the same. |
| The Livery Halls | I | Gold buildings provide +2 culture. | Gold buildings provide +2 culture and +2 production. |
| The Karum of Kanesh (Doctrine) | I | For every three trading posts you hold, you may run one more trade route. | For every two trading posts you hold, you may run one more trade route. |
| The Treasury of Persepolis (Doctrine) | II | Every town gains +1 production for every 150 gold in your treasury. | Every town gains +1 production for every 100 gold in your treasury. |
| Commission: The Hanse Towns | II | Goal: hold a Market in six towns. | Goal: hold a Market in four towns. The reward is the same. |

Result of the same 60 bot games to turn 65, before and after (total yield against the average seat, the runaway game left out, margin about 7 to 10 points):

| Deck | No leaders, before | No leaders, now | With leaders, before | With leaders, now |
|---|---|---|---|---|
| Commerce | −21% | −19% | −6% | −2% |
| Devotion | −15% | −16% | −10% | −16% |

- Commerce's science at turn 35 went from −29% to about the average without leaders. The bots hold most of the changed cards more often.
- The gap at turn 65 did not close. The bots hold 0.6 Devotion Doctrines and 0.7 Commerce Doctrines a seat, against 1.4 to 1.7 for Dominion, Expansionist and Magisterial.

### The Captured Arms and Blood Brothers (2026-12-25)

The user, 2026-12-25: *"units that attack you and killed in the process should count as 'killed' for the cards reading that number. The captured arms also probably needs a buff, +2 +2 for each unit killed"*, then *"Could you verify that captured arms also counts counter attack kills? the two commissions are fine as is"*.

- Checked: a unit that attacks you and dies already counted as a kill, for a rival and for a barbarian, in the open and at a town. A test now holds this.
- Built: The Captured Arms is "Starts at +2 science and +2 culture. Gains +2 of each for every unit you have killed this game, no cap." It was +1 and +1 for each kill, with no starting amount. The user, 2026-12-25: *"it should also start at +2 science and +2 culture"*.
- Built: a barbarian that joins under Blood Brothers ("A barbarian unit you kill has a 50% chance to join your side.") counts as a kill for every kill card. Before, it did not.
- Built: Blood Brothers also rolls for a barbarian that dies attacking you. Before, it rolled only when you attacked. The text does not change. This is Claude's reading of that text.
- Ruled: Commission: The First Trophies stays at three kills, and Commission: Clear the Frontier stays at two camps.
- Built: the notice for an attack on your unit now says when the attacker died ("killed a warrior that attacked it") or joined you. Before, it only said that your unit was attacked.

### An empire falls with its last city (2026-12-25)

The user, 2026-12-25: *"once the last city is taken, eliminate the player. Their units become barbarians."*

- Built: an empire that loses its last city, by capture, by razing or in a treaty, is out of the game at once. Before, it stayed in while it had a unit.
- Built: its units join the barbarians where they stand, civilians included. Claude's readings: a trader leaves the board, because its route has no home, and in a game without barbarians all the units leave. An empire that has never held a city stays in while it has a unit, so nobody falls on turn one.
- Built: every seat gets a notice when an empire falls. The fallen player sees the standings with a defeat line, and End Turn shows it again.
- Fixed: a game started from the court setup screen asked for barbarians but not for independent towns, so it had none (`mockups/court-rooms/opening.js`). A test now compares it with `currentConfig` in `src/main.ts`.

### A card's payout fills its bar at once (2026-12-25)

The user, 2026-12-25: *"could we make it so that if a card triggers during a turn, it applies to the city on trigger (i.e. a boon of food should increase the population if it completes the bar, it creates the unit if the city receives production, it triggers the technology or draft completion when those bars fill)."*

- Built: after each order and each step of the end of the turn, every bar that a card paid into is settled at once. Before, some triggers checked only some of the bars. A commission's production and science, and the science a bought unit paid, waited for the end of the turn or for the next turn.
- Built: food that a card pays adds as many citizens as it covers. Before, it added one and the rest waited. A town's own harvest still adds at most one citizen a turn. This is Claude's reading of the ruling.
- Not changed: if a bar is already full when you pick a new build or technology, it completes at the end of the turn, so a wrong choice can be undone.

### Bots and diplomacy (2026-12-25)

The user agreed to two of Claude's proposals ("#2 yes. #3 yes."), and added: *"all bots should be capable of starting wars, those bots just have a higher bar to declare. Lets talk more about the bot behavior for diplomacy after this iteration."*

- Ruled: each bot has an opinion of each empire, and the player can see it.
- Ruled: every bot can start a war. Tall and zealot bots have a higher bar.
- Ruled 2026-12-26 (the user, on Claude's two recommendations: *"I agree with your two suggestions"*): a bot shows that it is hostile, and why, 5 to 10 turns before it declares war. The player does not see the exact turn.
- Ruled 2026-12-26, the same answer: when an empire is attacked, only its friends and allies think less of the attacker. Other empires do not react.
- Not built. The details wait for the talk with the user.
- The mark for a celebrating town goes to Astra, who is doing a design pass in the same style.

### A connected town is a town with your trading post (2026-12-26)

The user, 2026-12-26: *"should it show an icon if the city _is_ connected or _is not_ connected. I think connected icons give the benefit of giving the player confidence that their cities are actually connected. We need to add logic for coastal cities: what if we just simplified the logic, cities with a trading post are connected? Maybe we can also re-use the post screen and some specific word choice to make these two game concepts equate?"* Then, on Claude's plan: *"I think the road home should keep today's effect - so maybe it should read: each town you found (not capture) is joined to your nearest town by road and gains a trading post. you can make placeholder label icon for now so i can see how it reads."*

- Ruled: a connected town is one of your towns that holds your established trading post. Your capital always counts. Roads do not decide it any more, so a sea route connects a town too.
- Ruled: a post at home takes the same 10 turns as a post abroad. The connection stays for good once the post is established. A captured town that already holds your established post is connected at once.
- Ruled: The Road Home reads "Each town you found is joined to your nearest town by road and gains a trading post." Before: "Each town you found or capture is joined to your nearest town by road." The post is established at once (Claude's reading).
- Ruled: the town label shows an icon when the town is connected, not when it is not. The icon is a placeholder until Astra draws it. A ring fills around it while the post is being established.
- Ruled again 2026-12-26: the icon stays on the town label. The user: *"Trading post icons are fine i think, its nice to see them at a glance"*.
- The words: "trading post" is the thing you have in a town, at home or abroad. "Connected" means one of your own towns that has one. The Posts tab on the Caravans screen lists your connected towns first and your posts abroad second.
- The Pilgrim Roads still makes towns that follow your religion count as connected, for cards only.
- Card texts that say "joined to your capital by road" say "connected" now.
- Claude's readings: a war or a blockade stops the gold of a post, as before, but does not disconnect a town. The connection gold and the gold of a post at home are one line in the treasury, with the same total.

### More independent towns (2026-12-27)

The user, 2026-12-27, in a page comment: *"I think 1 independent town per civ in the game is too few, it should be around 1.5-1.75x"*.

- Ruled: a game has about 1.5 to 1.75 independent towns for each empire.
- Claude's reading: 1.6 for each empire, rounded to the nearest whole town. Four empires get 6 towns, six get 10 and eight get 13.
- `data/independents.json` has ten towns, and a game can have 12 empires. So the sheet needs ten more towns, each with a patron bonus. Claude proposes these before the build.
- Every new map changes, and older saves do not replay. So this is built together with the Tier III cards, which also change the save version.
- Not built.

### The Book of Settlements is cut (2026-12-27)

The user: *"lets revert the staked claims, and just cut the book of settlements"*. This replaces the user's message of the same day that asked for a weaker Staked Claims.

- The Book of Settlements (Expansionist, III uncommon) was going to read "Towns you found claim every unowned hex within two hexes of them." The Staked Claims (I rare) already does this, and keeps its text.
- The user, a little later: *"how about: move staked claims to tier II and tier III (it can be drafted in both)"*. Built: one card, dealt in both tiers and held once. It stays rare.

### The Parilia and The Annona (2026-12-27)

The move left Expansionist with no rare in Tier I. Claude proposed four, and the user picked two: *"parilia sounds really fun, lets do it. Annona sounds like a cool tier 2 uncommon. lets add both in"*. Both are built.

- The Parilia (Expansionist, I rare, Economic): "When you found a town, each of your other towns gains one citizen." The new town gains none. The citizens do not count as growth, so cards that pay when a town grows do not pay.
- The Annona (Expansionist, II uncommon, Civic): "Your capital's citizens cost no happiness."

### Readings of the Tier III cards (2026-12-27)

The user, about the readings Claude reported: *"attalid bequest: you should gain the independent town's military units. Let's have the gun shoot a random enemy, and the kill does give kill rewards. An enemy beside the twosn does not stop it form healing for the palladium. For the prorogation, agree. Akinji aggree."*

- The Attalid Bequest: "When you complete a quest for an independent town you are the patron of, the town and its units join your empire." The units cost no upkeep, as every unit that changes sides.
- The Wall Guns: "At the end of each turn, each of your towns with walls shoots a random enemy unit within two hexes." A kill counts and pays as a kill by a town's counter-blow does.
- The Palladium: a town with a wonder heals even when an enemy stands beside it.
- The Prorogation: a commission that pays a golden bead does not come back.
- The Akinji: they pillage only the land of empires at war with you.

### The bonuses of the new independent towns (2026-12-27)

The user, about Claude's first ten: *"we should have their abilities give synergies across multiple builds, wanna take a stab at drafting those abilities? I like the design of mohenjo daro from civ 6: all cities count as having fresh water."*

- Direction: a patron's bonus changes a rule or makes one thing count as another, so that it serves two or more builds. A plain yield is not enough.
- The user then narrowed it: *"I think some of these are too strong, let's have them be similar to a tier 2/3 effect in terms of strength. I like jingdezhen and mohenjo daro. Zurich is cool too. I think the others are a bit too much, i dont want too many effects that are X counts as Y. Let's have them be situationally very useful, or generically somewhat strong with some synergy with builds."*
- Then, about Claude's third draft: *"these are great. Lets add like ten more to the pool, and games choose a random subset of them."* The twenty towns are in `docs/plans/independent-towns-2026-12-23.md`, section 10.
- The user, after the first ten were listed for review: *"cut: ragusa malacca chinquetti kyoto echternach and varanasi. Let's add in the new kyoto and malacca"*. Malacca: "Your harbours give +4 gold and +3 food." Kyoto: "You build wonders 20% faster." The pool is 26 towns.

### The ground of a splash painting (2026-12-27)

The user, about the prompts for the discovery paintings: *"should we use a different color for the discoveries? i think all blue background should be associated with rreligion"*

- The square paintings with one object on a plain blue ground are for religion alone: beliefs and rites.
- Claude's choice for the discoveries is a warm saffron ground. The prompts are in `docs/plans/splash-art-batch-1-2026-12-27.md`.
- The skies of wide scenes and portraits (wonders, governments, towns, people) stay as they are.
- Claude's choices for the second batch: a gold dawn sky for triumphs and a wine red ground for the Great Work. The prompts are in `docs/plans/splash-art-batch-2-2026-12-27.md`. All 49 paintings are in the game.

### The four open readings of the Tier IV cards (2026-12-27)

The user, about the readings in `docs/plans/tier-four-build-2026-12-27.md`: *"your determinations seem good"*. So the recommended reading of each of the four decisions stands (The Estates General, The Commendams, The House of Salomon, and The Factors with The Bishops' Granges).

The user on the play server: *"lets save it for when all the code changes are done"*. It is updated once, after Tier IV.

### The Municipal Charters pays small towns more (2026-12-27)

The user asked how much support the card has. Only cards that count towns read it, and it does nothing for the cards that pay each small town. Claude proposed a new version, and the user said: *"ok, yeah lets use that version."*

- **Text:** "The yields your cards give to towns of 9 or fewer citizens are 50% larger." The approved draft said "bonuses". Claude changed that word to "yields", because happiness, authority and strength do not change.
- **Cards:** your Orders and Doctrines, and the rewards of commissions. Not wonders, beliefs or great people.
- **What grows:** flat yields that a card pays to the town itself. Yields on hexes and trade routes do not grow, and neither do percentages.
- **Citizens:** real citizens, so The Lustrum does not change which towns are small.
- **The old rule** (`townsCountTwice`, each town counts as two) goes.

The user keeps The Lustrum. The Commendams needs no new screen: a choice of gold or faith where a trade route is bought, and a faith price beside each gold price.

### Bots price the new cards (2026-12-27)

The user: *"ok, lets run a few bot games and work on improving bot performance. One big issue flagged in the other session is the fact that many of the doctrines are valued at zero. Please try running a game and auditing the places where bots aren't able to properly value the new cards."*

Claude's readings, for the user to change:

- A rule with no exact price is worth a share of what the empire makes (`score.ruleShare` in `data/ai.json`). The shares of the rules the books can show were measured in thirty bot games. The others are estimates.
- A power the bots never use keeps its low price. These are gold to finish a technology or a Festival, hexes with faith, and great-person drafts with gold or faith. The price rises on the day the bots learn the power.
- The rules are in `docs/bot-priorities.md`, "Cards that wait for the board".
- Result over the same 30 games on the old and the new prices, six seats, 120 turns: offered Doctrines priced at nothing fell from 23% to 13%, and offered Orders from 17% to 13%. The change in yields is too small to measure: the total at turn 110 is 2% higher, with a range of 16% lower to 25% higher.

### Bots fight their wars (2026-12-28)

The user, after a measurement found that no bot ever pillages and about nine seats in ten capture no town: *"yeah take a look. you can iteratively keep working on this and the new town cards without me approving, i'm going to call it for the night"*

What stopped the wars, in saved bot games:

- One empty town called back every soldier of the empire.
- Each soldier scored its blow on the walls alone, and it never looked worth the damage. Towns stood at one hit point with fifteen soldiers beside them, and then healed.
- Old warriors filled the army quota, so towns trained no archers or siege engines.
- Seats declared war on towns 15 to 24 hexes away, because any soldier near them counted as reach.
- Seats signed peace about four turns into a war, before the army arrived, or after losing two soldiers out of forty.
- No bot had an order to pillage.

Claude's readings, for the user to change:

- The ruling of 2026-09-15 stands: heavy losses end a war. "Heavy" is now 15% of the army or any town (`war.bleedShare`). It was any loss at the bad ratio, one soldier included.
- A seat with an appetite for war (the warmonger) holds out for its first 20 turns of war, unless the peace pays what the town it marches on is worth (`war.pressTurns`).
- Reach for a declaration is measured from the seat's towns, still 12 hexes (`war.reachRadius`).
- The bots now price the cards about new towns: The Seed Grain ("Towns you found start with 3 extra hexes."), The Frontier Militia ("Each town you found starts with a melee unit."), The Staked Claims ("Each town you found claims every unowned hex within two hexes of it.") and The Colonial Charters ("Towns you found start with each public work your capital holds.").
- The rules are in `docs/bot-priorities.md`, "How a seat fights its war".
- Nobody signs a peace with an enemy whose Projection would win the game first. Armies march on that town at once.

Ruled, 2026-12-28, after the measurement below:

- Projection stays at seven turns. Nine of these eleven games reached one and nobody broke any. The user: *"i think projection is difficult to get working in practice, 7 turns isn't a lot to attack a city. But i think that's fine, i don't think taking the projection city needs to be a huge part of the game."*
- The loss share that ends a war goes to tuning. The user: *"15% feels low, maybe this is something we can tune in bot games."* Until then `war.bleedShare` stays at 0.15.

Measured on the same seeds before and after, four seats, 120 turns:

| Measure | Before | After |
|---|---|---|
| Wars between empires, 11 games | 59 | 50 |
| Towns captured in them | 1 | 22, in 5 wars |
| Wars on independent towns, 11 games | 27 | 12 |
| Towns captured in them | 4 | 10 |
| Improvements pillaged | 0 | 137 |
| Production per seat at turn 100, 12 games | 950 | 973 |

The Projection rule came after these games. Nine of them were played again from the first Projection, and still nobody stopped one.

Open for the user:

- Four of the five wars that took a town from another empire began before turn 75, and the warmonger started all five. The other seats mostly fight only over a Projection.

### Four gaps in the bots (2026-12-28)

Asked whether the bots have large holes before any tuning, Claude found four in 48 saved seats: the first boon of every ruin was taken unweighed, no captured town was ever annexed, no forest was ever cleared, and faith piled up. The user: *"ok, lets close the 4 gaps. the faith should use the same system that gold uses for prioritizing purchases, the bot should also have some intrinsic value for spreading its religion. once that's working, walk me through how the tuner works and is configured"*

What was wrong with faith:

- Gold and faith already went through one buyer. The faith list had no price for a mission, so a rich seat had nothing to buy.
- A unit the list could not price was worth the faith it cost. Seats bought 123 scouts and 53 inquisitors that way in 12 games, and no inquisitor ever purged.
- One idle prophet or apostle stopped the seat from buying a second, and a preacher that slept was never asked again.
- The largest hoard, 35,204 faith at turn 100, came from The Feast of Dedication ("Completing a wonder grants faith equal to ten turns of your faith."). The card works as written and stays.

Claude's readings, for the user to change:

- A citizen won to the seat's religion is worth 1.5 points a turn (`religion.spreadValue`), and 3 to the zealot. One point of faith a turn is worth 2 to 4.
- Annexing a town is worth 20% of what it makes (`war.annexShare`), against the authority and happiness it asks for.
- A bot also sends missions to its own towns, for the citizens there who follow another faith or none.
- All of these numbers have bounds, so the tuner may move them.
- The rules are in `docs/bot-priorities.md`, "Faith, ruins, puppets and forests".

Measured on 24 matched maps of four seats, old code against new:

- To turn 100, all seats together opened 164 missions (46 before), cleared 89 forests (0 before) and annexed 28 towns (0 before).
- At turn 50, production is 16% higher (give or take 10%) and gold income 16% higher (give or take 13%). From turn 90 the differences are inside the noise.
- The first version made early play worse. It priced gold at the live price of one purchase, so a bag of gold beat a free worker in 35 of 36 early ruins. Gold in a ruin is now worth the hammers it buys.

Two follow-ups the same day. The user: *"clearing a forest should also be used to place an improvement that would be better than a lumber camp. Once you verify the bot can 'see' that use case, let's make it play today's game. Maybe to speed things along we could use a large grid search? I think some of these numbers are far from settled. Before we start, could you show me the 303 parameters, and suggest which ones would need tuning?"*

- A worker now clears a forest for a better work as well as for the timber. It counts the timber, the change in the hex and the new work, less what the second charge would earn elsewhere. The lumber camp it gives up counts against both, because trees do not grow back. In eight games, 22 of 59 cleared hexes got a farm, a mine or another work (34 of 89 before, most of them much later).
- The tuner plays the game the landing page starts (`scripts/tunerGame.ts`): six seats, the standard map, leaders, the wager setup and the small decks.
- No tuning run starts until the user has seen the list of settings.

### How bots price gifts, bonuses and cards (2026-12-28)

The user commented on the page of bot settings and then ruled. The build follows `docs/plans/bot-decision-forecasts.md`, the user's plan of the same day, step by step.

- **The planning length counts down.** *"this should be dynamic - the average game lasts 120, so this value should just be 120 - currentTurn, maybe with a floor of 10 for calculations sake?"* It replaces the fixed `priorities.horizonTurns` of 60.
- **A gift is worth what it buys now.** *"one time gifts feel like they need to be calculated differently - a bonus now is much better than over many turns"*
- **"Build X faster" is priced on the bot's own build list.** *"don't we have a priority list for the bot? Could we just apply the build X faster cards towards it's priority ranking, and see the yields saved from those cards?"*
- **Religious conversion is calculated, not a setting.** *"#4 should just be a calculation, i'm assuming its fairly quick to calculate and won't slow the bot down?"* It replaces `religion.tideShare`. The pressure on all 41 towns of a turn 85 board took 2 ms.
- **No value of its own for each card.** *"Let's try to get rid of all the individual card value params, and instead prioritize values that the bot needs to read to be able to price them effectively."* The `score.ruleShare` settings go as each forecast replaces them.
- **Ranges for the tuning run**, from the user's comments: `war.declareThreshold` 1.1 to 3, `war.declareThresholdPeaceful` 1.5 to 7, `war.secondWarMultiple` 1 to 3, `war.bleedShare` 0.05 to 0.6. The run comes after the forecasts, and the user starts it.

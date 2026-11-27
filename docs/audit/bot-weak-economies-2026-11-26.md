# Why some bot economies fall behind

Date: 2026-11-26. Audit only. No game rules, bot settings or server changed.

## Scope and limits

- The user reported a weak Cleopatra with three cities and few improvements, alongside a competitive Sejong.
- The user confirmed this was around turn 80, with no cities lost. They asked to continue the audit with manageable CPU use. Follow-up diagnostics use saved snapshots, run one at a time and throttle their own process group. No full-game simulation is needed for this stage.
- This audit did not read the user's screen or load their save. The exact failure in that game remains unconfirmed.
- Replayed recorded commands from two six-player games, seeds 166 and 172, through turn 80. Every command was accepted. No new full bot simulation ran.
- The recordings use the private Great Work branch at `581040e3`, standard difficulty and wager measurement mode. Port 5199 serves `269b1bcb`. These are not identical rulesets.
- The worker-planning module, trade evaluator, leader definitions and tall-persona settings discussed below are unchanged between those builds.
- Samples are after each named turn resolves. Production probes reprice a saved position; they are not the original frozen-plan explanations.
- Total yields use `readEmpire().totals`, the same reading as the HUD. They sum food, production, net gold, science, culture and faith.

## Recorded outcomes

| Game | Leader | Turn | Cities | Population | Total yields | Science | Culture | Improved worked tiles |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 166, six players | Cleopatra | 20 | 1 | 3 | 31 | 2 | 10 | 0 / 3 |
| 166, six players | Cleopatra | 40 | 4 | 13 | 214 | 30 | 29 | 7 / 12 |
| 166, six players | Cleopatra | 60 | 6 | 28 | 595 | 97 | 70 | 21 / 25 |
| 166, six players | Cleopatra | 80 | 8 | 42 | 1,276 | 380 | 144 | 28 / 33 |
| 172, six players | Sejong | 20 | 2 | 3 | 74 | 12 | 25 | 2 / 3 |
| 172, six players | Sejong | 40 | 2 | 7 | 124 | 14 | 36 | 4 / 7 |
| 172, six players | Sejong | 60 | 6 | 23 | 684 | 243 | 123 | 13 / 21 |
| 172, six players | Sejong | 80 | 13 | 101 | 5,440 | 878 | 1,200 | 42 / 90 |

These are different starts, not a controlled leader comparison.

- In game 172, the other five seats produced 270–684 total yields at turn 80. No seat lost a city. Sejong stayed out of the wars; several other seats fought after turn 46. Fighting can explain part of their lost growth.
- In game 166, no empire declared war through turn 80. Cyrus still reached 4,553 yields while the other seats ranged from 512 to 1,276. Conquest and war do not explain that gap.
- Cleopatra can build an economy and improve her land. Her first improvement in game 166 came at turn 24. She had 37 improvements by turn 80, including some not currently worked.
- Sejong's strong economy did not require consistently better tile improvement. Less than half his worked tiles were improved at turn 80. Strong card combinations can hide basic planning weaknesses.

## Confirmed: Cleopatra's trade ability is missing from deal valuation

Cleopatra's Queen's Alliances pays her capital gold and culture for each active deal, scaled by her age. The simulation represents this with `activeDealAges`.

`src/ai/diplomacy.ts` prices rewards for `copiesLent` and `dealPartners`. It does not ask for the change in `activeDealAges`. Its `newPartnerTerm` also only applies when the partner has no existing deal.

This means the bot collects Cleopatra's reward once a deal exists, but does not count that extra reward when weighing a deal. A second deal with the same partner can also pay her ability, so simply adding the reward inside the existing new-partner check would be wrong.

At the saved start of turn 41, `explainCountStep('activeDealAges', ctx.age, ctx)` valued another deal's rewards at 43.24 planning points. The `dealPartners` step was zero. The diplomacy path never requested the nonzero term.

Proposed correction: value the actual changes caused by a proposed ongoing deal. Count new partners only when needed; count each additional active deal separately. Keep the existing resource and last-copy rules.

## Confirmed: remote workers suppress demand for local workers

In `src/ai/plan.ts`, `spokenFor` reserves the destination of a worker's existing route before checking whether the worker can arrive within the worker forecast. `walkTheList` uses straight-line distance divided by movement for later jobs. It does not use the actual route or safety checks that the worker's action planner uses.

At the start of turn 41 in game 166:

- Cleopatra's worker 206 had a 55-step route to an improvement site.
- The worker first received a logged move at turn 38 and first built an improvement at turn 64. Its destination changed several times in between.
- Alexandria's worker-value reading was 7.73.
- In an isolated copy of the same position, removing only that remote worker raised the reading to 18.20.
- The repriced production table changed from Library first, score 16.49, to Worker first, score 17.89. The Library's score did not change.

The probe demonstrates a real production effect. It does not show that choosing a Library on that turn was harmful by itself, or that the issue caused the user's three-city game.

Proposed correction: reserve a job only when an existing worker can plausibly finish it within the forecast. Reuse the route already stored on the worker. Account for blocked or unsafe work without adding a full path search for every candidate. Reduce unnecessary destination changes.

## Expansion setting to review, not a proven bug

Cleopatra and Sejong both use the `tall` persona. It starts a future city's base value at 145 and multiplies it by 0.6 for each existing or incoming city. With three cities, the fourth city's base term is only 31.32. Other site, economy and expansion-chain terms also affect the decision.

This makes further expansion much less attractive when an economy is already weak. It is a plausible contributor to a three-city stall. It cannot explain the leader difference alone, because both use the same settings and both expanded well in these recordings.

Proposed check: examine safe, legal settlement opportunities in weak saves and their complete settler scores. Do not remove personality differences or raise settler production across the board based on this base term alone.

## The strong economy has a compounding card engine

Sejong combines Scientific and Magisterial. His population ability gives science and culture automatically. His Royal Lectures gives renown when he completes technologies, which helps recruit more great people.

In game 172:

- **The Twelve Tables:** capital production and culture for each seated card. It contributed 8 production and 8 culture at turn 20.
- **The Magnaura:** science in every city for each seated Civic card. It contributed 72 science at turn 60 and 182 at turn 80.
- **The Barmakids:** food and production in every city for every great person gained. It contributed 182 food and 182 production at turn 80.
- **The Roll of Scholars:** production and culture percentages for recruited scholars. It contributed about 357 production and 106 culture at turn 80.
- Sejong had recruited 14 great people by turn 80, including seven scholars. Cleopatra had recruited six in the other game.

These contributions come from the game's source ledger. They describe its attribution, not the result of removing a card and rerunning the game.

The feedback is direct: culture opens more Orders and chairs; the council pays more science; research and renown bring great people; great people add yields and multipliers. More cities extend the benefits. A bot can reach a very high ceiling through this combination while another bot's basic economy remains weak.

This supports a balance investigation, but does not establish that Sejong alone needs a nerf. Leader abilities, offered cards, Doctrines, starts and wars all differ in these two games.

## Follow-up: development planning on saved positions

Five probes examined four saved positions. They repriced decisions without advancing the games. Each probe checked that its original snapshot stayed byte-identical. One extra probe changed only Nezahualcoyotl's city-value falloff in an isolated process.

The probes used about 20.5 CPU seconds over 94 elapsed seconds in total. They ran sequentially. After the first probe, a process-group throttle and reduced priority kept each probe near 20% of one core on average. No full simulations or tests ran. A separate `record-test-games.ts` process was already using about one core; this audit did not stop it.

### Settlement quality does not enter the expansion payoff

At the start of turn 61 in game 166, Nezahualcoyotl had three cities, one settler, 7 spare authority and 15 spare happiness. The bot found 149 legal site hexes within its search areas. These are overlapping alternatives, not 149 possible cities, and legality does not prove safe access.

The settler candidates in two cities considered sites four hexes away:

| Candidate site | Site score | New-city payoff before happiness cost |
|---|---:|---:|
| (36,16), near Texcoco | 103.0 | 52.38 |
| (43,23), near Tenochtitlan | 18.6 | 52.38 |

`expansionChain` prints the site score with value zero. Its payoff instead uses the persona's base city value and a share of existing technology/building plans. `settlerTerms` asks for the nearest unclaimed legal site. The site value matters when choosing where an existing settler should go, but not as an economic reward for producing that settler.

This is an explicit approximation in the existing code, not a newly introduced arithmetic error. It can make attractive land fail to increase expansion demand. The new-city calculation also does not directly fold the proposed city's starting yields and active empire benefits.

A diagnostic change from the tall falloff of 0.6 to 0.9, with every other setting fixed, increased Tenochtitlan's settler score from 17.58 to 53.25. The Worker still ranked first at 53.87. Texcoco's settler score rose from 8.49 to 25.71. This confirms that the falloff matters, but does not demonstrate that the higher setting improves a full game.

Correction to consider: value a small set of reachable candidate sites using a shared forecast of their actual city economy. Keep personality as a preference around that value. Avoid another fixed bonus that makes poor and good sites pay the same.

### New-worker forecasts omit extra charges

The simulation creates a worker with its base charges plus `cardExtraCharges`, including technology effects and city-scoped effects. The Wheel adds one charge; State Workforce adds another.

`explainWorkerCraving` starts a proposed worker with `UnitDef.charges` only. `spokenFor` makes the same assumption for queued workers. Existing workers use their actual remaining charges.

- Base worker: three charges.
- Nezahualcoyotl at turn 60 and Harun at turn 40 held The Wheel, so a new worker had at least four.
- Lorenzo at turn 80 held both technologies, so a new worker had at least five. His recorded worker 677 still held five charges.

The proposed worker's value excludes jobs that its extra charges can complete. Queued workers also reserve too few future jobs, so the aggregate production effect needs a paired continuation check. The forecast should use the simulation's birth-capacity reading for the city producing the worker.

### Focus uses a separate, incomplete growth forecast

`growthTerm` estimates growth time as remaining food divided by food minus upkeep. It does not call `growthSurplus`, so the estimate omits the growth modifiers and transfers that the simulation applies.

At Lorenzo's turn-80 position, under balanced focus and fixed rates:

| City | Estimate before growth modifiers | Estimate using the simulation's growth surplus |
|---|---:|---:|
| Florence | 9 turns | 33 turns |
| Pisa | 2 turns | 9 turns |

Lorenzo had about -10 happiness. Florence's growth surplus was reduced by 75%. Pisa also had the dry-settlement reduction. The normal focus arm defers to happiness management in this position, so this comparison demonstrates a forecast mismatch, not that it caused the recorded focus choices.

The growth term also values only the next worked tile minus happiness demand. It omits the base science from another citizen, the small-city premium used by `explainCitizen`, and population-dependent city/card rewards. Its focus yield comparison uses the worked tiles' yields, rather than the full city yield difference. These separate approximations can disagree with the rest of the economy planner.

Correction to consider: share the simulation's growth-surplus reading and a placement-stable estimate of the next citizen's full benefit. Preserve the protection against repeatedly switching focus.

### The tall persona's growth preference is weaker than its name suggests

The tall persona strongly reduces expansion value. It also overrides food weights to 8 / 7 / 6 / 5, below the current balanced weights of 9.8 / 8.4 / 7 / 5.6. It charges more for happiness use: 16 versus 12 at the base price.

Its larger small-city premium is absent from `growthTerm`. That premium still has other readers, including population grants and the choice of which held city may grow again; it is not wholly unused. But it does not directly give the city-focus growth comparison the intended preference for larger cities.

This combination can discourage both expansion and growth. Test the complete persona's development decisions after correcting the forecasts, before changing the numbers.

### A focus can stay after its original reason has gone

Harun's Baghdad switched to gold focus at turn 35 and returned to balanced focus at turn 42. At the saved start of turn 41, with four citizens:

- Gold focus produced 8 food, exactly its food upkeep, and 14 gold.
- Balanced focus produced 12 food and 10 gold, with the same production, science and culture. It also gave up two faith.
- The current focus scorer preferred balanced focus; gold scored -7.59 against it.
- The settler remained at the head of the production queue until turn 42.

The original rule chooses focus once per build. It deliberately avoids changing focus while a build continues. This explains why a fresh score alone need not change the focus. The command log does not establish that the turn-35 choice was wrong when made, or that the city had zero food surplus for the whole interval.

The user's earlier instruction explicitly asked to finish a build without swapping focus. Changing that policy needs a separate ruling. First correct the forecast used at the start of the build. If needed, propose a narrow exception for starvation or a material change in the city, while keeping the production choice.

### Not every small empire should train another settler

Nezahualcoyotl's three-city position had spare capacity and a settler already on the board. Lorenzo's five-city position had negative happiness and sharply negative settler scores. Expanding further there would deepen a real constraint. His next priorities need to include happiness recovery, not simply more cities.

The audit should classify weak seats by missing workers, blocked workers, growth, available settlement opportunities, happiness and war costs. City count alone is not a sufficient failure signal.

## Recommended next work

1. Fix the missing active-deal reward in bot valuation.
2. Fix worker birth-capacity forecasts and remote job reservations. Inspect destination changes.
3. Make the focus growth forecast use the simulation's growth rules and the next citizen's full benefit. Keep the once-per-build rule unless the user changes it.
4. Replace the site-independent expansion payoff with a bounded forecast of the proposed city's economy. Keep tuning fixed while measuring the correction.
5. Measure weak economies directly: worked tiles awaiting improvements, time to the next useful worker, growth, and safe settlement opportunities. Separate legitimate happiness and war constraints.
6. Compare the lower-performing seats across paired starts, then review the tall persona's complete settings.
7. Run a separate balance comparison of the strongest card and Doctrine combinations. Track the lower end and median as well as the best seat.

## Evidence and reproduction

- `scripts/botWeakSeatAudit.ts` replays the saved command logs and writes turn 20/40/60/80 snapshots.
- `scripts/botWeakSeatProbe.ts` reprices production and worker demand on a snapshot. It changes only an isolated diagnostic copy for the remote-worker comparison.
- `scripts/botDevelopmentProbe.ts` inspects production, city focus, growth and research on a snapshot. An optional JSON argument changes only that diagnostic process's tuning. It asserts that the source state remains unchanged.
- Compact results: `docs/audit/bot-weak-economy-evidence-2026-11-26.json`.
- Original local recordings: `/private/tmp/wager-great-work-study-33/checkpoint-measure-{166,172}-standard-6.json.gz`.
- Full local audit output: `/private/tmp/bot-weak-seat-{166,172}.json` and adjacent snapshots.
- Worker probe: `/private/tmp/bot-weak-seat-166-probe40.json`.
- Follow-up outputs: `/private/tmp/bot-development-166-60-nezahualcoyotl.json`, `/private/tmp/bot-development-166-60-nezahualcoyotl-falloff.json`, `/private/tmp/bot-development-172-40-harun.json`, `/private/tmp/bot-development-166-20-cleopatra.json`, and `/private/tmp/bot-development-166-80-lorenzo.json`.

No broad tests ran for this read-only investigation. Both log replays completed without rejected commands. The production probe ran successfully. No tuning result is claimed.

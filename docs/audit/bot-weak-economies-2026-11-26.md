# Why some bot economies fall behind

Date: 2026-11-26. Audit only. No game rules, bot settings or server changed.

## Scope and limits

- The user reported a weak Cleopatra with three cities and few improvements, alongside a competitive Sejong.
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

## Recommended next work

1. Fix the missing active-deal reward in bot valuation.
2. Fix worker job reservations and inspect destination changes.
3. Measure weak economies directly: worked tiles awaiting improvements, time to the next useful worker, growth, and safe settlement opportunities.
4. Compare the lower-performing seats across paired starts. Keep current tuning fixed for the first two corrections.
5. Run a separate balance comparison of the strongest card and Doctrine combinations. Track the lower end and median as well as the best seat.

## Evidence and reproduction

- `scripts/botWeakSeatAudit.ts` replays the saved command logs and writes turn 20/40/60/80 snapshots.
- `scripts/botWeakSeatProbe.ts` reprices production and worker demand on a snapshot. It changes only an isolated diagnostic copy for the remote-worker comparison.
- Compact results: `docs/audit/bot-weak-economy-evidence-2026-11-26.json`.
- Original local recordings: `/private/tmp/wager-great-work-study-33/checkpoint-measure-{166,172}-standard-6.json.gz`.
- Full local audit output: `/private/tmp/bot-weak-seat-{166,172}.json` and adjacent snapshots.
- Worker probe: `/private/tmp/bot-weak-seat-166-probe40.json`.

No broad tests ran for this read-only investigation. Both log replays completed without rejected commands. The production probe ran successfully. No tuning result is claimed.

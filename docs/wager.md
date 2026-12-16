# Wager rules

The current system uses score and yield milestones. The old wager deck and its
penalties were removed in save version 270. A fresh game is required.

## Configuration

- A calibrated game stores its marks and score weights in `GameConfig.wagerSetup`.
- A measurement game records readings at each age's close without awarding wager beads.
- A configuration without `wagerSetup` has no wager offers or awards. It does not fall back to the removed deck.
- The calibration tools and activation requirements are in [the wager specification](plans/wager-spec-2026-11-22.md). This cleanup does not choose new marks or activate an unmeasured calibration.

## Play

- Age I offers score milestones. Each reached mark pays a bead, once per player.
- Ages II through IV offer two metrics from different groups, plus score. The metric deal is shared by all players.
- A player chooses a metric. The choice blocks End Turn until made. The metric has three marks (the user's ruling of 2026-12-15, `docs/flags.md`).
- Each mark the player reaches during the age pays one bead, at once. A missed mark has no penalty. Nothing of the seat's is staked.
- An age with one or two beads gives nothing more for now. Golden and dark ages (three beads, no beads) are designed and not built.
- Every seat's claimed wager and milestone is open to every seat, and to the bots (the user's ruling of 2026-11-27). `wagerClaims` reads them. Before the ruling the interface hid a rival's claim; the state always held it.
- The deal avoids the metrics offered in the previous age.
- Readings that measure income or purchases count payments during the current age. Spending later does not erase earned income. Standing readings use the current board.
- The world's age clock closes the age after its final yields. The final record keeps each player's readings.

## Code and data

- `data/wagerMilestones.json`: metric names, groups, bead families and difficulty adjustment.
- `wagerMilestoneData.ts`: setup validation, age records and payment counters.
- `wagerMilestones.ts`: offers, choices, current readings and milestone awards.
- `wagers.ts`: turn integration and bead payment.
- `wagerClaims` in `wagerMilestones.ts`: every seat's claim in the current age, with its three marks, how many it has reached and its figure now.
- `src/ui/wagerOffer.ts`: the offer page (Hermes, the reply and Confirm). `src/ui/abacusScreen.ts`: the Abacus page, with the claimed wager and every claimant's progress. `src/ui/wagerPanel.ts`: one wager's panel, shared by both. `src/ui/wagerWords.ts`: the lines. `src/ui/wagerPaintings.ts`: the pictures (prompts in `plans/wager-art.md`).
- `test/sim/wagerMilestones.test.ts`: current rules, command refusals, accounting and replay.

Beads have no cap. Each bead adds to the points a seat makes for the Great Work
(`docs/beads.md`). Research and buildings can also grant beads.

The removed rules are recorded in [the history](history/wager-before-retired-cleanup-2026-11-25.md).

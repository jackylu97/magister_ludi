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
- A player chooses a metric and its low, middle or high mark. The choice blocks End Turn until made.
- A reached mark pays immediately. A missed mark has no penalty.
- The deal avoids the metrics offered in the previous age.
- Readings that measure income or purchases count payments during the current age. Spending later does not erase earned income. Standing readings use the current board.
- The world's age clock closes the age after its final yields. The final record keeps each player's readings.

## Code and data

- `data/wagerMilestones.json`: metric names, groups, bead families and difficulty adjustment.
- `wagerMilestoneData.ts`: setup validation, age records and payment counters.
- `wagerMilestones.ts`: offers, choices, current readings and milestone awards.
- `wagers.ts`: turn integration and bead payment.
- `wagerSheet.ts`: the milestone screen and standings.
- `test/sim/wagerMilestones.test.ts`: current rules, command refusals, accounting and replay.

Beads unlock the Magnum Opus at the threshold in `data/beads.json`. The player
who completes the Opus wins. Research and completed Great Works can also grant beads.

The removed rules are recorded in [the history](history/wager-before-retired-cleanup-2026-11-25.md).

# Age V and wager playtest

The user asked to merge the Age V and wager build into the latest `decks`, then
move it to port 5199. Use the existing bot games to supply provisional wager
milestones based on the median bot. No new simulation sweep is required for
this playtest.

- Start with `decks` at `d5e691c9` and merge the tested Great Work foundation
  at `e0ef098d`. Preserve the newer religion changes.
- Keep the bot development changes in their separate checkout until validated.
- For each age and metric, take the median closing reading across the six
  recorded normal-leader games. Use the existing measured military-score
  weights when calculating score.
- Use the rounded median as the middle mark. Use seventy-five percent of the
  median for low and one hundred twenty-five percent for high. Floor low and
  round high up. Keep all marks positive and distinct for count metrics.
- Age IV has only six observations from two shortened ages. Its marks are
  placeholders, not a validated balance result.
- Keep immediate Age V opening and the existing Great Work prices. Alchemy
  grants no bead. The seven-bead target remains a later validation task.
- Enable these marks in new games started from the game page. Store the whole
  calibration in each game's config so later tuning cannot change its replay.
- Add basic Great Work controls to the existing screen for funding, boon
  choices, technology offers and Projection. The foundation has no human
  controls for these actions yet. Claude can replace their presentation later.
- The combined build uses save version 274 and requires a fresh game. Both
  development branches used version 273 with different rules. Neither old
  format can load into the combined build.

The source data is `docs/plans/wager-study-results-2026-11-26.json`. The checked-in
calibration and its source medians must agree in a focused test.

## Merge coordination

- Integration branch: `codex/age-v-wager-playtest-2026-11-26`.
- The user confirmed that Claude finished and authorized the merge.
- Merge `3d51c930` from `decks`, refresh the recordings under the combined rules,
  and validate the result. Then merge into `decks` before updating 5199.
- The basic Abacus controls are temporary playtest controls. The unified
  victory-screen design remains Claude's task. No bead sources change here.

## Test recordings

The newer religion rules invalidate some old late-game commands. Rebuild each
recording from its accepted command prefix, then use normal bot decisions for
the remaining turns. Do not skip rejected commands or change game rules for a
test recording.

The first refreshed standard recording ended with Projection on turn 117, so
its late test window moved to turns 113 through 117. Under the final combined
rules, that window includes an active Projection due to end on turn 122.
`LATE_BOT_TURN` shares that starting point between policy, economy and profiling
tools. The two-turn policy checks and four-turn economy checks retain their
coverage. The duel recording still uses its original late window.

## Validation and rollback

- Type checking passed on the combined rules and final UI text.
- Core: 12,685 tests passed across 619 files.
- Affected slow checks: all 12 policy, economy and replay checks passed.
- The production build passed. Vite still reports its existing large-chunk warning.
- No full slow-suite run or merge to `main` is part of this playtest update.
- The old Opus caption is removed from the Abacus, as requested in the latest
  victory-screen feedback. The new controls explain Projection.
- Rollback branch: `codex/playtest-before-age-v-274`, at `3d51c930`.
- The bot development changes in `codex/great-work-foundation` remain separate.

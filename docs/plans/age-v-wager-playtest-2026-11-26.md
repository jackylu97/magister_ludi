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
- This isolated build uses save version 273 and requires a fresh game. Claude's
  ongoing rule changes also reserve version 273. The final merge must choose a
  new version and refresh its test recordings before deployment.

The source data is `docs/plans/wager-study-results-2026-11-26.json`. The checked-in
calibration and its source medians must agree in a focused test.

## Merge coordination

- Integration branch: `codex/age-v-wager-playtest-2026-11-26`.
- The user confirmed that Claude is still editing the main `decks` checkout.
  Keep that checkout and port 5199 unchanged during this work.
- Finish and commit the isolated integration. Once Claude commits its work,
  merge the latest `decks` into it, resolve the save version, and validate the
  combined rules. Then merge into `decks` before updating 5199.
- The basic Abacus controls are temporary playtest controls. The unified
  victory-screen design remains Claude's task. No bead sources change here.

## Test recordings

The newer religion rules invalidate some old late-game commands. Rebuild each
recording from its accepted command prefix, then use normal bot decisions for
the remaining turns. Do not skip rejected commands or change game rules for a
test recording.

The refreshed standard six-player recording ends with Projection on turn 117.
Its late test window now starts at turn 113 and includes the victory state.
`LATE_BOT_TURN` shares that starting point between policy, economy and profiling
tools. The two-turn policy checks and four-turn economy checks retain their
coverage. The duel recording still uses its original late window.

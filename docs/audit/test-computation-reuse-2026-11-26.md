# Reuse of test calculations

The user approved these three changes on 2026-11-26. They asked for shared test
helpers and as much safe reuse as possible.

- Replay recorded commands for simulation cache checks. Warm the cache before
  each command and compare cached and fresh values after it.
- Share overlapping bot continuations within one test suite. Keep command,
  state, economy and refusal assertions. Return private copies to callers.
- Reuse map analyses for shared, read-only generated maps. Keep every seed and
  size. Mutating maps and determinism checks continue to calculate independently.

The test library must reject invalid replay commands. Reuse must not cross a
change to bot tuning or balance data. Worker/page and spectator/regular bot
comparisons must still run both paths. This work changes no game rules.

The policy and economy assertions will share one slow test entry so they use
the same worker. Research-cache assertions will join the existing instrumented
turn-28-to-36 continuation. The old research check used turns 24 to 32; direct
research tests remain, and simulation cache replay still covers that window.

The previous measured tiers took 184.91 seconds for core and 269.41 seconds for
slow, with two workers. Compare new timings under the same worker limit.

## Implementation

- `test/support/commandReplay.ts` dispatches commands with optional before/after
  hooks. The empire-lines check warms its cache before each command and compares
  every seat with a fresh calculation afterwards. It also checks the final state
  against the recorded snapshot. This replaces eight bot-planned setup turns.
- `test/support/botContinuations.ts` owns a private game and per-turn snapshots,
  command offsets, observations and bot memories. Requests for overlapping turns
  reuse that work. Every returned game and result is private. A failed run is
  discarded. The suite clears its pool after use.
- `aiDigest.slow.test.ts` now registers the economy assertions from
  `aiEconomyChecks.ts`. This keeps both concerns in one worker and reduces their
  planned turns from 32 to 28. All eight exact policy baselines remain unchanged.
  The command replay still executes independently from the bot-planned state.
- Decision, research and path-cache assertions share one eight-turn run with
  shadow checks. Shadow checks compare reused values with fresh calculations.
  Both diagnostic flags return to their previous settings after the run.
- `test/support/mapAnalysis.ts` caches continent, land-region, resource-tile and
  start-plan results for registered read-only maps. It copies results before
  returning them. Start plans and their tile lists share the same calculation.
  Resource, start-position, strategic-resource and pangaea sweeps use these
  helpers. All original seeds, sizes and assertions remain.
- Calculation options and relevant data-table values identify cached analyses.
  Unregistered maps bypass the cache. The continent determinism check still
  invokes the actual calculation twice.

The changed checks now plan 36 bot turns instead of 56. They also replay the
recorded eight-turn cache window. Other tests retain their independent runs.
Seven new helper checks cover copy isolation, prefix results, incremental runs,
failed runs, warning counts, replay refusal and analysis-option changes.

The shared-library guide is `test/support/README.md`. It states which work can
be reused and which comparisons must remain independent.

## Validation and timing

The full core and slow tiers passed sequentially with two workers. Their report
union covers all 644 current test files: 12,597 checks passed. This is the
previous 12,590 checks plus seven helper checks. No policy baseline changed.
Typecheck and the production build passed. The build took 9.99 seconds and
retained its existing large-chunk warnings. The focused run passed all 47 checks
across eight files.

| Tier | Previous run | This run | Checks |
|---|---:|---:|---:|
| Core | 184.91 s | 149.83 s | 12,422 |
| Slow | 269.41 s | 188.92 s | 175 |
| Combined | 454.32 s | 338.75 s | 12,597 |

The sum fell from 7m34s to 5m39s, about 25%. These are sequential tier timings,
not a separate `test:all` run. Worker counts match, but machine load and which
worker first builds a shared map can vary. Core changed little, so its faster
run is evidence of that variation, not a claimed benefit of these slow changes.

The combined policy/economy entry took 119.81 seconds; the former separate
entries totalled 148.52 seconds. The empire-cache check fell from 19.01 to
5.40 seconds while comparing after each command instead of only after turns.
The resource sweep took 29.68 seconds in the full run versus 28.01 previously;
it took 16.32 seconds in the focused run. Its map-generation cost depends on
which maps that worker already holds. Reuse does not guarantee that every file
will show a lower individual wall time in every run.

No simulation, bot tuning, renderer or production source file changed. The
play server was updated separately to the existing `decks` game build before
this work, as requested. Claude's unfinished UI work remained separate.

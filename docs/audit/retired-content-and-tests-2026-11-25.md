# Retired content and test cleanup

## Scope and ruling

The user requested removal of retired content, obsolete tests, and a major
test-speed pass on 2026-11-25. The user then chose:
"Remove retired content; require a fresh game".

- Remove retired rows and code used only by those rows.
- Increase the save version. Old saves do not need to replay in this build.
- Keep current mechanics and their tests. Replace retired fixtures when a
  test still checks a current mechanic.
- Keep historical design records in documentation and git.
- Do not treat a partially deferred rule, a frozen renderer, or a live Great
  Person legacy as removed merely because of its name.
- Keep the playtest server unchanged during cleanup.

## Baseline

The starting commit is `2792d276`, save version 269. Work uses a separate
checkout on `codex/retired-content-and-test-speed`.

Existing validation reports cover 592 core files and 50 slow files, with
13,392 cases in total. The most recent core run took 325.8 seconds with two
workers. An earlier combined run took 3,641.6 seconds while another test run
used the same machine. These are diagnostic timings, not a controlled
before-and-after comparison. Hook time is included in the console file
duration but can be missing from the JSON file interval.

The initial catalog scan found 915 rows with `retired: true` across Orders,
Doctrines, governments, buildings, leaders, beliefs, rites, wagers, old bead
deeds, Great People, and the augur. String references alone cannot prove that
a test is obsolete: IDs can occur in more than one catalog, and a generic
test can use an old row as its fixture.

## Test decisions

| Test area | Decision | Reason |
|---|---|---|
| Commands, rejected writes, save replay, deterministic bot decisions | Keep | These protect saved games and the command boundary. |
| Yield arithmetic, modifier order, cached versus fresh values | Keep | A cache error can silently change the game's rules. |
| Current cards and deck interactions | Keep | Test the printed rule and its interactions. Replace old fixtures. |
| Tests of retired cards and removed mechanisms | Remove | The old rules are no longer a supported game. |
| Long bot games used only to prove removed deeds never award beads | Remove | Current grants and wager awards have direct tests. |
| Long games used only to prepare a UI fixture | Replace with controlled fixtures where possible | The screen needs known effects and totals, not a bot's strategy. |
| Multi-turn cache shadow checks | Keep in slow tier | They compare cached and fresh answers throughout real commands. |
| Cold imports from every simulation and bot module | Keep | These detect browser and worker import-cycle failures. |
| Map seed and size sweeps | Keep in slow tier | One hand-built map cannot establish start and terrain invariants. |
| Render geometry, resource cleanup, animation and ownership checks | Keep | These cover errors a simulation test cannot see. |
| Exact source-text checks | Review individually | Keep architecture and data contracts. Prefer behavior where exact spelling is not the rule. |
| Bot balance and score targets | Use research runs, not correctness gates | A valid game can have a weak start or a defeated seat. |

## Cleanup

Save version 270 requires a fresh game. The cleanup removes 956 named catalog
entries: 915 rows already marked retired and 41 related entries that had no
live owner or belonged to a removed system. The complete list is
[removed-content.json](cleanup-2026-11-25/removed-content.json).

| Removed content | Entries |
|---|---:|
| Orders | 731 |
| Doctrines | 57 |
| Governments | 4 |
| Old wager cards and penalties | 36 |
| Old bead entries | 55 |
| Buildings | 27 |
| Units and leaders | 18 |
| Beliefs, rites and consecrations | 20 |
| Great People | 3 |
| Orphan technologies and abilities | 5 |

A semantic comparison of retained data values found only eight changed text
fields describing milestone wager rewards. Balance values were not retuned.
Removed keys and stale technology unlocks are part of the cleanup. The changed
JSON data files shrink from 1,563,350 to 890,679 uncompressed bytes. This is a
file-size measurement, not a frame-rate or load-time benchmark.

The removed runtime systems include the old wager deck and its penalty cards,
old bead deeds and bonuses, the augur's unit action, and eleven effect shapes
with no current rows. The cleanup also removes their AI branches, screens,
state fields, model registrations and unused art. Six counters had only writers after their old rules were
removed: faith spent on holy units, Tithes gold, Scholarship science, route
yields this age, Great People this age, and lifetime renown. Those counters
and their per-turn work are removed. Milestone wagers, city
rites, patron consecrations, current Great Person legacies and current leaders
remain.

Historical design documents and benchmark captures remain. The `retired`
objects in map-generation data are text changelogs, not playable entries.
Future naval rows marked `awaitsTech` remain planned content. Frozen 2D
renderers still compile.

## Test changes

- Removed `beads.slow.test.ts`. Its two absence checks tested retired deeds.
  The two-bot case alone took about 25 minutes in an earlier run. Direct tests
  still cover current grants, wagers and age progression.
- Removed `endgame.slow.test.ts`. Its 10,500-turn script still queued retired
  buildings and did not reach the finish. It injected beads directly into state,
  so its victory case did not prove config/log replay. The separate 700-turn
  replay never reached victory. Current core tests retain unlock, purchase,
  contribution, production, grant, winner and deterministic-finish coverage.
  Both full bot games now check config/log replay unconditionally. A full
  command-only victory replay remains a separate coverage gap; this cleanup
  does not claim that the old script covered it.
- The long card audit yields between small groups of cards so Vitest can
  deliver its reports. Its first diagnostic run blocked that reporting channel
  and ended with worker timeouts. Every temporary data edit is restored before
  the audit yields.
- Removed card-specific tests for deleted cards. Generic effect tests now use
  controlled inputs where the same effect remains supported. The fixture
  helper restores whole data rows and clears cached initial games on entry
  and exit.
- Replaced the old leader-start sweeps with one 24-seed sweep over the current
  roster. It checks spacing, legal sites, bias limits and whether a better
  preferred site was still available. Each current leader gets equal coverage.
- Replaced the Council screen's 30-turn setup and the In Play screen's
  120-turn setup with a controlled mature empire.
  The same assertions check Orders, wonders, beliefs, legacies, timed effects,
  per-piece values and whole-sheet totals.
- Replaced the card-value core test's 30-turn setup with a controlled economy.
  The slow test still checks real positions after turns 40, 80 and game end.
- Fixed the effect-audit fixture's cache invalidation. It cleared yield caches
  after lending a card different effects but left the separate live-effect
  cache intact. It now clears both before and after each loan. A seated-card
  regression checks the separate effects and the restored full price.
- Calculate each card's empty-effect baseline once during the effect audit.
  Reuse a single-effect card's full price when it is already available. The
  independent comparison with the simulation's calculation remains.
- Moved the long decision-cache, empire-cache and research-cache games into
  sibling slow files. Their assertions remain. This reduces core time, not
  full-suite work.
- Cold-import tests still load every simulation and bot module first, generate
  a map and run a real turn. They use a smaller map because import safety does
  not need a full duel map.
- Border-plan tests compare complete ordered plans with one deep assertion.
  They still check every field and the identity of reused marks.
- Replaced the renderer cache test's old-save snapshot with a controlled
  position containing current content. Historical benchmark captures were
  not rewritten.
- Start the two full bot games first. Keep Vitest's normal ordering for the
  remaining files. This changes scheduling only, not tier membership.
- Default to two fork workers to bound retained module graphs and memory on
  the 10-core, 16 GB development machine. CLI worker flags still override it.
  This is a resource limit, not a claim that two workers are optimal everywhere.
- Reuse the normal-state calculation sheet across a seat's card comparisons.
  Read each effect's present value once before temporary effect loans clear
  the caches. The loaned-card comparisons still calculate their own worlds.
- Corrected the planning-cache test to compare requests with the earlier
  request count, rather than subtracting the earlier cache-hit count. Its
  fresh-versus-cached comparison still runs through real bot commands.
- Added `scripts/audit-tests.mjs` to list files, tiers, coverage buckets,
  measured cases and literal references to removed entries.

## Measured targeted changes

With two workers, the same targeted group took 16.65 seconds before the setup
changes and 13.46 seconds after them. File intervals were:

| Test | Before | After |
|---|---:|---:|
| Card-value core checks | 5.00 s | 0.74 s |
| Research-cache core check | 3.64 s | 0.08 s |
| Simulation cold imports | 9.69 s | 9.57 s |
| Bot cold imports | 5.11 s | 4.53 s |
| Border plans | 6.76 s | 7.64 s |

The research-cache row includes moving its long game to slow. The border-plan
change did not show a speed gain in this run. File intervals overlap because
the workers run concurrently. These measurements do not establish a speedup
for the whole suite.

## Bot behavior changed for a valid reason

The cleanup removes stale technology unlocks as well as their data rows. The
old research planner priced these unlocks even when the player could no
longer use them.

The first command difference in the six-seat duel is command 60, seat 2:
Writing before cleanup, The Wheel after cleanup. I replayed the same first
60 commands in both builds and compared the research tables.

| Reading | Writing score | The Wheel score | Chosen goal |
|---|---:|---:|---|
| Old code and old unlocks | 118.5503 | 98.4672 | Writing |
| Old code with current unlock lists only | 75.5200 | 98.4672 | The Wheel |
| Cleanup code | 75.5200 | 98.4672 | The Wheel |

The missing 43.0303 points were the retired Augur on the Divination step.
The controlled change reproduces the new result without changing AI weights
or simulation algorithms. Keeping the old digest would require preserving a
reward for an unavailable unit.

Both cleanup games reached turn 120 with no refusals or stalls. Both saved
logs replayed exactly. Their command counts changed: duel 7,358 to 8,067;
standard 7,013 to 8,071. The old standard game ended on turn 110; the new one
has no winner at turn 120. This is a behavior change, not evidence that bot
strength improved. A later balance run should use the cleaned catalog as its
baseline.

## Coverage inventory

The generated [test inventory](cleanup-2026-11-25/test-inventory.md) gives the
high-level buckets and every file beneath them. The generated JSON inventories
include test titles and catalog-reference candidates for detailed review.
`retired-content-baseline.json` preserves the original scan before cleanup;
`retired-content-inventory.json` contains the current references to removed IDs.
The remaining source matches are active names shared with deleted rows:
`reliquary`, `terraces`, `booksFromTheShips`, `publicWorks` and `triumphs`.
They identify a screen, an improvement, a leader trait, a current rule category
and a UI category. They are not references to the removed catalog entries.

Regenerate with:

```sh
node scripts/audit-tests.mjs --out docs/audit/cleanup-2026-11-25 \
  --retired-manifest docs/audit/cleanup-2026-11-25/removed-content.json \
  --core-report /path/to/core.json --all-report /path/to/all.json
```

## Remaining test costs

The complete cleanup run took 2,041.81 seconds (34 minutes) with two workers.
All 12,461 tests passed in 637 files. These are elapsed file times, including
setup. Files overlap across workers.

| File | Seconds | What the cost protects |
|---|---:|---|
| `aiCardStamp.slow.test.ts` | 1,989.3 | A six-seat duel, exact replay, and card valuation at several game stages. |
| `aiDigest.slow.test.ts` | 503.1 | A second six-seat board and its exact decision/replay baseline. |
| `aiBot.slow.test.ts` | 373.7 | Long-game legality, spending, solvency and replay. |
| `aiDecision.slow.test.ts` | 324.2 | Spectator/driver parity and exact decision arithmetic. |
| `botWorker.slow.test.ts` | 67.6 | Worker plan behavior across a played game. |
| `aiDriver.slow.test.ts` | 58.7 | Replanning, determinism and repeated-order prevention. |
| `resources.slow.test.ts` | 51.7 | Resource invariants across map seeds and sizes. |

The full suite remains too expensive for each small edit. Keep narrow tests
for iteration, core for a settled batch, and the combined suite for the main
branch gate. Moving a test into slow does not make the combined suite faster.

The next large gain needs work on the bot simulation or on how the real-game
card audit shares unchanged calculations. Do not replace its independent
simulation comparison with the bot's own answer. Further consolidation must
also preserve the distinct command, cache and spectator checks above.

## Validation

- Full core and slow suite: 12,461 passed, 637 files, 2,041.81 seconds.
- Typecheck passed. Production build passed in 25.16 seconds.
- The asset bundle check and Codex document generator passed.
- After that run, the final cleanup removed six write-only counters and one
  test that checked their reset. A focused run passed all 319 cases in eight
  files. Replaying both recorded games after the removal matched the earlier
  states byte for byte after deleting only those six fields. The final digests
  are `b802e4e3:462943` (duel) and `9275edfe:1140004` (standard).
- Restoring the removed fields in both exploration fixtures reproduced their
  old hashes. Their new pins contain only the field removals.
- The final Council fixture keeps all five core/slow checks. Both files passed
  after replacing the bot setup (3.02 and 3.92 seconds in the focused run).
  The Council core file then took 0.48 seconds in the final core run.
- The final bot valuation and planning-cache checks passed all 11 cases.
  Typecheck passed after the final code cleanup.
- Whole-suite timings used a shared machine. Process sampling during the final
  core run showed another Vitest process and a busy browser. No unrelated
  process was stopped, and these runs do not establish a controlled percentage
  improvement for the whole suite.
- Final production build passed in 2 minutes 43 seconds under shared load.
- Final core suite: 12,294 passed in 589 files, 574.53 seconds. This run shared
  CPU time with other work and the final build. Its timing is not comparable
  with the earlier isolated setup measurements.
- The slow games were not replanned after the counter-only change; their
  complete logs were replayed. The changed slow Council and planning-cache
  tests passed separately. Run the combined gate again when integrating this
  branch with other gameplay changes before a main-branch push.

## Follow-up: saved test positions

The user approved replacing long setup games with saved states on November 26.
The implementation and validation are tracked in
[saved-test-positions-2026-11-26.md](saved-test-positions-2026-11-26.md).
The timings above describe the earlier cleanup, before that follow-up.

The November 26 reconciliation with newer `decks` changes uses save version
272. See the follow-up above for the new routine audit and explicit diagnostics.

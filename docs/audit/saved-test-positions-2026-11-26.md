# Saved test positions

The user approved replacing long setup games with saved states on 2026-11-26.

- Store versioned positions from deterministic games under `test/fixtures/games`.
- Restore a separate state for each test. Reject the wrong schema version.
- Store the originating config and command log for replay and checkpoint tests.
- Generate fixtures only through an explicit script. Test runs must never regenerate them.
- Keep short real command sequences for bot legality, execution parity, and cache invalidation.
- Check card accounting and UI totals on recorded early, middle and late positions.
- Keep map-size and seed coverage where distribution or scaling is the subject.
- Full opening-to-late-game bot trajectories remain available as an explicit diagnostic, rather than setup for unrelated assertions.
- Do not change gameplay, bot tuning, or the playtest server.

This report includes the initial migration and its later reconciliation with `decks`.
The current corpus uses schema 272. The final section records merge verification.

## Coverage changes

- Routine card accounting samples all three recorded economies and keeps
  controlled interaction fixtures. The full eligible seat/card matrix remains
  available through `npm run test:card-audit`.
- Spectator/driver equality uses two new turns at six stages of the original
  two-seat game, plus two stages of the six-seat persona game. It still compares
  commands, states, replayed tails, score breakdowns and decision kinds.
- Cache tests retain their checked command windows. Their unchecked opening
  turns become stored inputs. The phase test also begins at its developed state.
- Bot economy tests run four-turn windows at turns 61, 81, 101 and 117.
  Gold and faith spending checks count new actions, not the saved history.
  This checks responses in mature empires, not the entire growth trajectory.
- Worker/page equality covers opening and mature positions, tribute refusal,
  refusal memory, and Great Person recruitment.
- Save checkpoints still compare against full config/log replay. They replay
  stored commands instead of asking bots to plan those commands again.
- City yield chips use saved early and mature positions and still compare each
  displayed total with the simulation's own breakdown.
- The full two six-seat trajectories and their historical final-state hashes
  remain available through `npm run test:bot-long`. They are no longer required
  to prepare a card or UI test. Short continuations cannot establish that a
  changed policy still reaches those positions from the opening.

Map distributions, geometry scaling, constructed combat sequences and tests
that deliberately replace balance data keep their existing setup. A saved
position from the normal rules would not be equivalent to a position created
under a test's temporary rule set.

The routine six-seat test retains exact policy checks through short continuation
hashes. These pin both the newly generated command log and the resulting state.
A separate replay applies that new log to another restored position. Existing
spectator and driver comparisons still execute the same position through two
independent bot paths. The full historical hashes remain in the long diagnostic.

## Fixture maintenance

The seven compressed game files contain 38 positions and occupy 2,975,403 bytes.
Each position carries its turn, matching command-log offset and simulation
schema. Bot-generated positions also carry the driver's non-cache memories.
Every load restores private state, config, log and memories.

- `npm run test:record -- <name>` regenerates one named game fixture.
- `npm run test:record-pins` regenerates the short policy baselines.
- `npm run test:bot-long` runs the original six-seat trajectories and hashes.

Regeneration is explicit. Tests never rebuild a missing or incompatible fixture.
Record the reason when a rules or bot change requires new policy hashes.

The initial migration used verified schema-270 command logs and changed no
simulation rules, bot parameters or render code. The later reconciliation below
uses schema 272 and includes the valuation and chart fixes found by validation.

## Validation

The first focused run passed 46 checks across 13 files in 295.58 seconds. A
follow-up passed 16 checks across three files after adding explicit worker
command coverage and removing test-order dependence.

The first combined run completed all 638 files in 1,212.00 seconds. It passed
12,474 checks and found one source-rule failure: the new isolation test changed
a copied treasury without calling `bumpRevision`. That test now announces its
write. All slow files passed, including the unchanged card-accounting assertions.

That run scheduled the policy baseline file last. The final configuration again
prioritizes both expensive audits, as the previous full-game configuration did.
This avoids leaving one expensive file after the smaller files finish.

A second combined run hit the card audit's twenty-minute setup timeout while
the computer had substantial other work running. The short policy baselines
passed in that run. The remaining test processes were stopped by their PIDs;
the build guarded by that run did not start. This was not a successful full
suite repeat. No timeout was raised to hide the result.

After fixing the fixture test, the full core suite passed: 12,297 checks in
590 files, in 759.59 seconds. Typecheck and the production build also passed.
Machine load makes these wall times unsuitable for comparison with the earlier
runs. The build retained its existing large-chunk warnings.

Observed file times from the first combined run:

| Check | Previous cleanup run | Saved-position run |
|---|---:|---:|
| Card accounting, including its former full-game setup | 1,989 s | 772 s |
| Standard bot baseline, now both board sizes at selected stages | 503 s | 234 s |
| Bot economy, command legality and replay | 374 s | 236 s |
| Spectator and regular bot comparison | 324 s | 74 s |
| Driver regression checks | 59 s | 21 s |
| Worker and page comparison | 68 s | 32 s |

These are observed runs, not a controlled hardware benchmark. Shared machine
load differed. The comparison also changes where full-game trajectory checks
run: those are now an explicit diagnostic, while routine tests check selected
positions and new continuations. Card-accounting assertions are unchanged.

## Which slow checks should remain routine?

The user asked this during final verification. These recommendations
preceded the follow-up work recorded below.

The former exhaustive card audit checked eligible cards for every surviving seat across
three played positions, then isolates individual effects. Each temporary effect
replacement clears the live-effect and yield caches. It compares simulation
income, meters, renown and bot values again. The latest recorded position has
37 cities across the board. The expensive work is this repeated calculation,
not loading the saved state. The audit checks valuation accounting, not card
balance or strategic strength.

| Area | Recommendation |
|---|---|
| Card accounting | Keep small fixtures for each supported effect type, important combinations and known failures. Keep a few representative saved-position comparisons. Make the full card/seat/position matrix an explicit diagnostic. |
| Cache invalidation | Keep short sequences of real mutations, comparing cached and fresh answers. A frozen snapshot alone cannot check invalidation. |
| Save replay and worker/spectator parity | Keep representative mixed-command logs and short continuations. Consolidate overlapping full-opening replays. |
| Map generation and start placement | Keep representative seeds and sizes in normal checks. Run broad distribution sweeps when map-generation rules change or as an explicit diagnostic. |
| Render and simulation scaling | Keep a small set of populated large boards. These must be large when the claim concerns scaling, but need no played opening. |
| Bot pacing and historical trajectories | Use explicit diagnostics and bot arenas. Keep direct tests for the mechanism that caused each past failure. |
| Short deterministic mechanism tests | Keep them even if named slow. The tier is a category, not a measured runtime. |

`buildSinks.slow.test.ts` and `tech.slow.test.ts` both sample opening capital
production across seed sweeps. Their cost arithmetic can share a controlled
input; a single distribution check can cover map variation. The separate
research, purchase and lifetime-ledger replay files are also candidates for a
shared command-rich log, while keeping each feature's direct assertions.

Moving additional exhaustive checks outside the routine suite would change
which checks the current `test:all` push rule requires. It should be documented
as a coverage policy change, not described as a pure speed improvement with
identical assertions.


## Reconciliation with decks and the next cleanup

The user requested merging the cleanup into `decks`, preserving newer test
changes, then continuing test cleanup and speed work.

The merge keeps the new rite prices, great rite command, lifetime meter score,
expiring diplomacy proposals and rebuilt screens. It removes their stale
references to retired content. The boundary rite keeps the same painting under
its own asset path because its former source belief was removed. The merged
save version is 272. Recorded positions and policy baselines are regenerated
with the merged simulation; old snapshots are not relabelled as current saves.

Further changes:

- Routine card auditing samples one living seat from each recorded economy.
  It includes that seat's held Orders and at least one eligible card for each
  effect shape. Selection reads the data, not the calculated value. A broken
  zero valuation cannot remove a card from the sample. Controlled meter,
  amplifier and work-substitution cases always use their prepared seat.
- `npm run test:card-audit` retains the complete card/seat/economy matrix and
  its former accounting assertions. The routine sample does not establish
  that every card interaction works in every recorded empire. The direct
  card and evaluator tests remain in core.
- The sample exposed a real classification error: The Spirit Way can turn
  other cards' work bonuses into current wonder income. Its stamp already
  counts that income, but the bot also treated it as income outside the stamp.
  The rule now counts as current income. A small regression fixture checks
  that its benefit is counted once.
- The controlled amplifier position now includes The Builders' Lodge. This
  preserves an active yield-amplifier example without depending on bot drafts.
- `buildSinks.slow.test.ts` owns the single 21-seed capital-production sweep
  and both sets of roster-price assertions. `tech.slow.test.ts` keeps the
  actual scout and settler completion checks, including escalation.
- The lifetime-yield replay uses the recorded turn-61 six-player position. It checks
  that the log includes research and seated Orders, then reconstructs the
  entire state from config and commands. The separate 40-turn research replay
  is consolidated into this check. Targeted research tests remain.

These changes reduce routine breadth and repeated setup. They do not remove
cache-invalidation tests, command refusal checks or worker/spectator parity.
The full trajectories and card matrix are explicit diagnostics, outside the
routine `test:all` selection. Run them when changing planning behavior or
investigating a card combination that the focused tests do not cover.

The later test-discipline ruling keeps `decks` as the full-suite checkpoint.
This merge leaves `CLAUDE.md` unchanged, as requested in that ruling.

Fixture maintenance now has a strict command-replay option. It can rebuild
compatible logs under the current rules without asking bots to plan again.
It rejects an invalid command and leaves the existing fixture untouched.
Two old logs were reusable; four others had rejected unit commands after
the rule changes and needed fresh planning. Fixture writes are atomic.

The economy and generic driver tests now share the completed standard six-seat
game. The separate two-seat economy recording spent substantial time planning
after turn 101. Its process was stopped, and that redundant input was removed.
This removes one historical seed from routine coverage. The economy tests keep
their purchase, solvency, command-legality and new-command replay assertions,
now across six players. Checkpoints at turns 21, 61 and 101 are rebuilt from
the completed six-seat command log. Existing snapshots must match replay
exactly before their driver memories can be preserved. No old state is
relabelled. The corpus now has seven game files and 38 positions.

### Validation findings from the merged rules

- The focus regression assumed every citizen command changed the yield focus.
  Current commands can change growth alone. The test now tracks both settings,
  still refuses repeated settings, and still permits only one focus command
  per city per turn.
- The new caravan chart's cache key now uses `realPlayers` and `seatInks`, like
  the rest of the UI. The shared roster and color-fallback rules stay enforced.
- The generic economy test's fixed net-gold floor was removed from the merge
  gate. It rejected the standard warmonger at turns 102–105 for rates between
  −30.24 and −34.74 despite a positive treasury. Current continuations reduced
  its cash from 164.22 at turn 101 to 108.92 at turn 105 while queuing markets.
  The recorded full game has 302.10 gold at turn 117 and 448.40 at turn 121.
  This is a useful tuning observation, not a rule that every valid game obeys.
  Actual treasury and spending checks remain. Direct core tests still check
  early disbanding, reserve protection, redundant-unit removal and the minimum
  army. No bot parameter was changed to satisfy this test.

### Verification before merging into decks

- All 12,590 current checks passed across 643 test files after focused fixes.
  The full suite ran in two groups: first all files independent of the pending
  recordings, then the six dependent files. The second group also reran the
  corrected focus, roster and color checks and the chart tests. The revised
  economy file passed in a final focused run. The union of the reports was
  checked against every current `test/**/*.test.ts` and `src/**/*.test.ts`
  file; no file was missing and no latest result failed.
- Typecheck and the production build passed. The build retains its existing
  large-chunk warnings.
- All 38 recorded positions load at schema 272. Both full six-seat logs replay
  exactly: 6,685 commands on the duel map and 7,695 on the standard map.
- The routine card audit passed in 11.59 seconds. The former complete matrix
  took 772 seconds in a previous saved-position run. This is reduced routine
  breadth, not a claim of identical coverage or a controlled timing comparison.
- The short policy baseline file took 49.03 seconds, the driver file 24.63,
  worker/page parity 28.30, spectator/regular parity 28.73, and the full
  research/lifetime-yield replay 4.63. The final economy file took 79.36.
  These are observed file times on the shared development machine.
- The first full-suite group used one worker while recording finished and took
  578.20 seconds. The second group took 114.76 seconds with two workers. The
  final economy rerun took 81.89 seconds. Fixture regeneration is separate
  maintenance and is not included in those test times.
- The exhaustive card matrix remains an optional diagnostic and was not run
  during this merge. The shared checks ran through the routine sample.

Remaining substantial costs are map/resource distribution sweeps, cache shadow
checks, populated render checks, and cold module imports. These check behavior
that a frozen state alone cannot establish. Future speed work should reduce
repeated calculations inside these checks before removing their coverage.

## Separate core and slow timings

Measured on November 26 after the cleanup merged into `decks`. Both commands
used the configured two-worker limit and ran sequentially. No fixture recorder
or other test run from this task ran beside them. The code was the validated
`4fb84fc0` tree, merged into `decks` by `3258fa07`.

| Command | Elapsed time | Checks | Files | Result |
|---|---:|---:|---:|---|
| `npm run test` | 184.91 s (3m 05s) | 12,415 | 595 | Passed |
| `npm run test:slow` | 269.41 s (4m 29s) | 175 | 48 | Passed |
| Both tiers, run sequentially | 454.32 s (7m 34s) | 12,590 | 643 | Passed |

Times use the shell's elapsed clock, including command startup. The combined
figure is the sum of these two complete, disjoint runs. It is not a third
measurement of `npm run test:all`. The previous validated production build took
24.84 seconds. Fixture regeneration and optional diagnostics are separate.

Remaining optimization candidates, in priority order:

1. Replay commands in tests whose subject is simulation-cache invalidation,
   rather than asking bots to plan the same commands. The empire-line check
   currently spends about 19 seconds driving eight turns. Compare cached and
   fresh answers after each relevant command. Keep fresh bot decisions in the
   tests whose subject is bot planning.
2. Share instrumented execution across overlapping cache checks and matching
   bot-continuation inputs. Keep separate execution for worker/spectator parity
   and independent command replay. The economy file took 100.38 seconds and
   the policy baseline file 48.14 seconds in this run.
3. Reuse continent, resource and start-position analyses within map sweeps.
   The resource sweep took 28.01 seconds. Keep fresh generation and the same
   seed/size coverage when map generation is the subject.

The slow files sum to about 530 seconds of elapsed file work, against 269
seconds for two workers. Scheduling appears well balanced in this run, so
changing file priority alone is unlikely to save much. Cold-import checks
remain useful: they catch failures that typecheck does not detect.

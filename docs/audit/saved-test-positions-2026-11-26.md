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

Validation and measured timings will be recorded after implementation.

## Coverage changes

- Card accounting keeps all three recorded economies, every eligible seat/card,
  and the separate controlled condition fixtures. Only its game setup is removed.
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

The eight compressed game files contain 43 positions and occupy 3,468,206 bytes.
Each position carries its turn, matching command-log offset and simulation
schema. Bot-generated positions also carry the driver's non-cache memories.
Every load restores private state, config, log and memories.

- `npm run test:record -- <name>` regenerates one named game fixture.
- `npm run test:record-pins` regenerates the short policy baselines.
- `npm run test:bot-long` runs the original six-seat trajectories and hashes.

Regeneration is explicit. Tests never rebuild a missing or incompatible fixture.
Record the reason when a rules or bot change requires new policy hashes.

The six-seat fixtures in this commit came from the already verified schema-270
command logs. The remaining fixture games were generated once with the current
bot. No simulation rules, bot parameters or render code changed.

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

The user asked this during final verification. The changes below are
recommendations, not additional removals in this commit.

The card audit currently checks eligible cards for every surviving seat across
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

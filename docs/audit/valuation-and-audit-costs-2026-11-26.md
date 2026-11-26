# Valuation and audit costs

The user approved the next structural performance work on 2026-11-26:

1. Profile the current bot, then reduce unnecessary work behind valuations.
2. Reduce measurement and replay overhead in the large bot audit.
3. Map import cycles and remove unnecessary dependencies where a small,
   behavior-preserving extraction is justified. Keep import-order coverage.

Start from `decks` at 12278fce. Work in an isolated checkout because other
changes are active. Keep decisions, labelled yield lines and simulation state
identical to this starting version. Do not tune bots or change balance.

Use focused checks while implementing. Run typecheck, the complete core and
slow suites, and the production build before integration. Keep separate
commits. No main push or play-server deployment is part of this work.

## Implementation

### Building effects

A building-supply count now indexes its payment effects once, when its first
building requests them. This keeps the existing recursion guard in effect.
The index groups possible matches by building, category and public-work
selector. Supply-based selectors stay dynamic. Each building still checks
conditions and calculates amounts from the current state. Candidate lists
retain the original effect order.

The index lives only for one supply count. It adds no persistent state cache
and changes no yield totals, labelled lines or bot weights. A focused check
compares all six supply counts with individual full package calculations.

### Audit measurement and replay

The economy observer no longer calculates net income. Its assertions use
banked gold, purchases, faith progress and command validity. The removed
number was not used by any assertion or failure message in this audit.

Policy and economy checks share independently replayed command prefixes.
Every replay checkpoint comes from command dispatch, never from the bot state
being checked. A longer request dispatches the missing suffix. Shorter
requests and returned objects stay independent. Changed prefixes fail, and a
refused extension leaves earlier checkpoints intact.

Complete game copies now live in `test/support/gameCopies.ts`. Replay helpers
can preserve bot memories without importing the bot driver through the
continuation helper.

### Import dependencies

The manual import audit follows static imports after TypeScript removes
type-only references. Starting from simulation and AI modules, it found
142 modules and 1,353 edges. Cycles formed groups of 51 simulation modules
and two AI modules.

The AI pair was `bot.ts` and `council.ts`. Council decisions now receive a
callback for their appraisal context. They request it at the same point as
before, including after any early refusal. Council no longer imports the bot
coordinator. The graph now has 1,352 edges and only the simulation group.
All cold-entry tests remain. A source check prevents the removed AI import
from returning. Splitting the 51-module simulation group needs a separate
design effort; this change does not claim to remove that coupling.

## Validation results

The first refreshed profile overlapped the user's playtest, so its elapsed
times are not suitable for a before/after comparison. It still identified
card and yield evaluation as expensive. The newly added ground forecast was
a small part of this particular late-game sample.

The user then authorized the heavy checks after the implementation was ready.
The initial seven-file run passed all 47 checks. Further validation compares
the optimized code with unchanged 12278fce code, including the recent
technology-valuation ruling. Old policy hashes predate that ruling.

All eight saved-position comparisons now match the unchanged starting code
exactly. This checks both final state and commands. The checked-in hashes were
refreshed from the unchanged version, after verifying this equality, to include
Claude's intentional technology-valuation change from 8a048798.

Paired two-turn profiles at the large turn-117 position:

| Run | Starting code | Updated code |
|---|---:|---:|
| First | 8.646 seconds | 8.245 seconds |
| Second | 7.534 seconds | 7.034 seconds |

Both pairs improved by about 5–7%. The command digest remained
`bb6e3c59:26948` and the state digest remained `31fc524f:1106691`.
This is one saved position, not a general speedup claim. The profiler includes
simulation resolution as well as planning.

### Full validation

Merged the committed UI changes through `decks` at 21260e2e before running
the full checks. The tested integration commit is f3363698. Separate,
uncommitted trade work in the main checkout was outside this run.

| Check | Result | Time |
|---|---|---:|
| Core, two workers | 12,537 tests in 608 files passed | 516.01 seconds |
| Slow, one worker | 175 tests in 46 files passed | 564.55 seconds |
| Typecheck | Passed | 26.99 seconds |
| Production build | Passed | 48.08 seconds |

The two tiers passed 12,712 tests in 654 files, with no skipped or pending
tests. Their combined file lists match every tracked test file, with no
overlap or omission. Each command exited with code zero. The full slow run
also passed all eight policy baselines and the four economy checks.

The test tiers took 18 minutes combined on this run. The Mac had substantial
compressed memory, and the slow tier used one worker to reduce memory use.
These conditions differ from the earlier full-suite timing. Use the paired
saved-position measurements above for this change's measured speedup; this
full run establishes correctness, not a controlled suite speed comparison.

No test coverage was removed. No bot weights, game rules or save version
changed. The play server was not rebuilt or restarted as part of this work.

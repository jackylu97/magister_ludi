# Remaining test and planning optimizations

The user approved these steps in sequence on 2026-11-26:

1. Replace remaining simulated setup with recorded inputs where setup is not
   the behavior under test. Preserve actual planning in behavior checks.
2. Consolidate old game-growing helpers with the continuation library. Preserve
   state, command logs and external bot memories in every copy.
3. Reuse immutable renderer fixture preparation. Keep cached and independently
   rebuilt render plans separate.
4. Profile the remaining bot planning and optimize measured repeated work where
   behavior can stay identical. Record timing and command/state comparisons.

Work starts from `decks` commit b55fd572 in an isolated checkout. Each step gets
focused validation and a separate commit. The complete core and slow suites,
typecheck and build run before integration into `decks`. No push to main or
play-server update is part of these steps.

## Step 1: saved setup and shared assertions

- Loading-screen tests use the existing loader recording at turns 7 and 9.
  Both independent replays still execute. The progress check requires more
  than four commands per reported turn and checks monotonic progress to the
  actual final turn. It no longer plans a 45-turn game for that log.
- The focus regression begins at recorded turn 31 under its stocked card
  table and plans through turn 52. The saved input fingerprints that table;
  loading it under normal rules fails. The recorder installs and restores the
  same test rules. Existing loader snapshots and bot memories stayed identical
  when checkpoints were added by replay.
- The shared 60-turn focus/draft game remains because it tests changing
  decisions over time. Its first 40 turns also supply the research-change
  count, removing a second 40-turn simulation. Independent stepper/driver
  comparisons remain elsewhere.
- Focused validation passed 31 checks across the three affected files.
  Typecheck passed. The final loading-screen file passed its 19 checks in
  1.39 seconds, versus 4.88 seconds in the first baseline. The focus file took
  10.10 seconds after the change. Timings vary with machine load.

## Step 2: one continuation implementation

- Fresh openings and recorded positions now use `gameContinuations.ts`.
  The older helper remains a small compatibility wrapper for its nine callers.
- Each checkpoint stores state, bot memories and a log offset. A continuation
  keeps one live log instead of a complete growing log in every checkpoint.
- `copyGameWithMemory` also serves prepared fixtures. A new regression compares
  the next turn after a copied opening with uninterrupted play, including all
  commands, state bytes and external memories.
- Preserving memories exposed two test assumptions. The solvency fixture now
  identifies its inserted soldiers as an established army. The focus-memory
  test checks the changed city and also verifies that other city memories stay
  intact. The disbanding and memory assertions remain.
- All 264 checks across the twelve affected files passed after those fixture
  corrections. Typecheck passed. Full-suite validation remains the final gate.

## Step 3: reusable render preparation

- Border and road tests build the world fixture once per file and receive
  private state copies. Prepared terrain uses the existing worker packet format
  to preserve hill and wrapping metadata on new map objects.
- Map contents, wrapping and render-style settings form the cache key. Input
  changes force preparation again. No border or road plan is cached by this
  helper; every reference plan still calculates independently.
- All 25 checks passed across both render files and the helper checks. Typecheck
  passed. With one worker, the border file fell from 4.83 to 2.69 seconds. Its
  18 checks, six styles and sequences of ownership changes are unchanged.

## Step 4: measured bot calculations

- Added a manual profiler that restores saved input before measuring. Its
  sampling mode writes CPU profiles; its count mode records exact function
  calls. Neither runs in the test suite. The measurement includes planning,
  applied commands and turn resolution, rather than planning alone.
- The large six-seat position at turn 117 spends substantial time evaluating
  card effects and yields. The initial profile attributed more self time to
  the card evaluator than to pathfinding. Repeated city-local effect lists
  were one removable source of work.
- A single read now shares each city's local effect list and its filtered
  lists. Different states and cities stay separate. Recursive calculations
  and simulation writes still calculate fresh. The outer read clears the
  cache, including on exceptions. Debug shadow checks compare hits with fresh
  calculation.
- The before and after runs produced the same 359 commands and final state:
  command digest `d2ed9fc4:26984`, state digest `883fda56:1106968`.
  The full suite also checks eight independent policy baselines and their
  command replays; those expected values have not changed.
- Exact counts for those two turns:

  | Calculation | Before | After | Reduction |
  |---|---:|---:|---:|
  | Build city-local effect lists | 276,258 | 109,737 | 60.3% |
  | Filter an effect list by kind | 627,868 | 524,696 | 16.4% |

- A wider building-package cache saved only 1.5% of those calculations in the
  experiment. It was removed. The focused checks retain the case that exposes
  incorrect reuse across recursive yield calculations.
- All 165 focused checks passed. Timing varied widely while other work was
  active on the machine. These samples do not establish a reliable percentage
  improvement in complete bot-turn time. Count-mode timings must not be used
  for that purpose because precise coverage changes V8 optimization.

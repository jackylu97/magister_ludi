# Reusable test work

These helpers share expensive setup. Keep assertions in the test that owns the
behavior. Never import a `.test.ts` file from another test.

| Need | Helper | Reuse boundary |
|---|---|---|
| Fresh opening game | `../sim/newGameHelpers.ts` | Cached input, private state per caller. Clear it when changing data. |
| Recorded developed position | `../sim/recordedGameHelpers.ts` | Versioned input, private state, config, log and bot memories. |
| Simulation changes without new planning | `recordedCommandWindow` and `commandReplay.ts` | Recorded commands still run through the real reducer. Refusals throw. Hooks can warm and check caches around each command. |
| Fresh-game continuations | `gameContinuations.ts`, also used by `../sim/grownGameHelpers.ts` | One live log plus per-turn state and memory checkpoints. Builds lazily after test rules are installed. |
| Overlapping current bot turns | `botContinuations.ts` | One pool per suite with fixed rules and tuning. Longer requests extend the run. Shorter requests return the exact prefix. Returned data is private. Clear the pool in `afterAll`. |
| Generated map analyses | `mapAnalysis.ts` | Only maps registered by `../mapgen/fixtures.ts` are cached. Calculation options and data tables form the keys. Results are copied. Live or unregistered maps calculate fresh. |

Keep checks that share bot turns in one slow entry file. Vitest can put separate
files in different workers. Non-test check modules can keep concerns separate;
`aiEconomyChecks.ts` is registered by `aiDigest.slow.test.ts` for this reason.
Do not change data tables or bot tuning while using a continuation pool. Use a
new pool for a different configuration. An observer must only read its input.

A generated map from `mapFor` is shared and read-only. Use a fresh map for tile
mutations or temporary data-table replacements. Repeated analyses of that map
can use the helpers. Determinism tests must call the real calculations twice.

Worker/page and spectator/regular comparisons must run both paths independently.
Replay comparisons must dispatch the command log independently. Cached results
must never supply both sides of the comparison under test. Fixture regeneration
is explicit; a test never generates a missing saved position.

`copyGameWithMemory` copies a complete fixture, including the bot memories held
outside its JSON state. Use it when a copied fixture will make new decisions.

`renderFixtures.ts` supplies private world copies and prepared terrain copies.
The terrain cache includes map contents, wrapping and render-style settings.
It uses the worker transfer format to preserve hill and wrap metadata. Every
copy has a new identity, so reference render plans still calculate independently.

For a manual CPU profile from a saved position, run:

```sh
npx vite-node scripts/profile-bot-continuation.ts six-standard 117 2 /tmp/bot-profile 3 profile
```

The arguments are recording, starting turn, turns to play, output prefix, runs
and mode. Input loading stays outside the measurement. Each run includes bot
planning, its commands and turn resolution. Reports include command and final
state hashes. Repeated runs must agree. Use `counts` instead of `profile` for
exact function-call counts. That mode changes V8 optimization, so its times
are not normal runtime measurements. Neither mode runs in the test suite.

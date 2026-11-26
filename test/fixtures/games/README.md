# Recorded games for tests

These compressed files are test inputs, not player saves. Each file includes:

- The simulation schema version and the source commit.
- The game config and successful command log.
- Full state snapshots at the named turns, with the matching log offsets.

`recordedGame` restores a private state, config and log for each caller. It never
runs bots or regenerates missing files. A different schema version fails with
an instruction to regenerate the fixture.

Run `npm run test:record -- <name>` to regenerate one file. The names and input
configs are in `test/sim/recordedGameSpecs.ts`. Run without a name to regenerate
all files. This is deliberately separate from the test commands. It can take
several minutes. Inspect the diff and run the affected tests after regeneration.

A test must execute new commands when command order, cache invalidation or bot
behavior is its subject. A saved state's existing history is not evidence that
the current bot still makes those decisions. UI and valuation tests can read
saved positions directly because they calculate their answers with current code.

The full config/log replay tests still rebuild their expected state. Never use a
snapshot as both the expected and actual result of a replay assertion.

Bot-generated fixtures also store the driver's deal, recruitment and focus
memories. A fixture imported from a player command log starts with empty driver
memories, as a newly loaded game does. Both sides of a parity test start with the
same memories.

`npm run test:bot-long` retains the full six-seat games, their historical final
state hashes and complete config/log replay checks as an explicit diagnostic.
Short continuations do not prove that a new bot still reaches the recorded
position from the opening. Use the long diagnostic when that is the question.

Routine policy tests compare new command and state hashes against
`continuation-pins.json`, then replay the new commands independently. Update
those hashes with `npm run test:record-pins` only after reviewing an intentional
policy or rules change. Record the reason in the commit. Regenerating a fixture
can also change these hashes; review both together.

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

`npm run test:card-audit` runs all eligible cards for all surviving seats at the
recorded turns, with each effect measured separately. The routine slow test
samples effect shapes and held Orders instead. It keeps controlled interaction
fixtures and uses the same accounting checks as the exhaustive command.

When rules change, try `npm run test:record -- --replay-existing <name>` to
rebuild snapshots from the existing commands. This runs the current simulation,
refuses any invalid command, and writes the file only after every required
position is captured. It never copies or relabels old state bytes. If the old
commands no longer work, generate that fixture with the normal bot command.
Replayed inputs start with empty driver memories, like a loaded game. If the
existing fixture has the current schema and its snapshot matches the fresh
replay exactly, keep its original driver memory. This lets checkpoint additions
preserve existing continuation inputs. New checkpoints start with empty memory.

The standard six-player game also supplies the economy and generic driver tests.
They run new decisions from its saved positions. A separate two-player economy
opening is no longer generated for those generic checks.

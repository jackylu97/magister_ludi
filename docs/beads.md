# Beads and victory

Bead grants are defined in `data/beads.json`. Milestone wager rules are in
[Wagers](wager.md).

## Awards

- `awardBead` is the only function that records a bead award.
- `GameState.beads.claimed` records the grant, recipient, age and turn.
- A non-repeatable grant can be awarded once per empire.
- The four wager-family grants are repeatable. A completed milestone awards
  its configured reward through the same award function.
- Buildings and technology can award grants through their completion rules.
- `Player.beads` holds the earned beads. UI reports compare this list before
  and after a command.

## Victory

- `rules.threshold` in `data/beads.json` sets the bead requirement for starting
  the Magnum Opus. `buildError` enforces it.
- `opusOpen` is derived from whether any real player knows Alchemy.
- Completing the Magnum Opus awards the Golden Bead and sets the builder as
  the winner through `closeTheGreatWork`.
- `closeTheGreatWork` brings the current age's close forward to the current
  turn. The ordinary world-clock phase announces the close.
- `updateElimination` is the other path that sets a winner.

## Interface and state

The Beads screen and Abacus show the earned grants and current victory
requirements. The wager sheet reads milestone progress. There is no old wager
deck, deed deck, deed counter, bead bonus, or penalty-card system.

Schema 270 removes retired deeds and their replay state. This build requires
a fresh game. Historical rules remain in `docs/history/` and git.

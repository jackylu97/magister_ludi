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
- Beads have no cap (the user's ruling of 2026-12-15, `docs/flags.md`).
- `Player.beads` holds the earned beads. UI reports compare this list before
  and after a command.

## Victory

- `data/greatWork.json` sets the point prices, stage size, the points a bead adds and Projection duration.
- `greatWorkOpen` is true when a real player knows Alchemy or owns a Tier V Order.
- Alchemy opens the age but grants no bead. The wager calibration targets
  seven wager beads before Alchemy.
- Three funded stages and their chosen boons complete the bar. Each stage needs
  6,400 points. Cities send production, science or culture. The capital buys points
  with gold or faith. `greatWorkProgress` returns the shared reading.
- Each bead a seat holds adds `pointsPercentPerBead` percent to the points it
  makes, from a town's project and from the capital's purchases. `beadWorkBonus`
  is the one reader, and the line joins both breakdown lists.
- `projectionError` requires the complete bar and no beads. A Projection ends
  at its start turn plus seven. Holding that city on the end turn wins through
  `closeTheGreatWork` and awards the Golden Bead.
- Capturing the city breaks the Projection. The former owner keeps all points
  and beads. The captor gains one bead, or two with The Shew-Stone.
  Beginning another Projection takes the full duration.
- `closeTheGreatWork` brings the current age's close forward to the current
  turn. The ordinary world-clock phase announces the close.
- `updateElimination` is the other path that sets a winner.
- The old Magnum Opus building is retired.

## Interface and state

The Beads screen and Abacus show the earned grants and current victory
requirements. The wager sheet reads milestone progress. There is no old wager
deck, deed deck, deed counter, bead bonus, or penalty-card system.

Schema 273 adds the Great Work. This build requires a fresh game. Historical rules remain in `docs/history/` and git.

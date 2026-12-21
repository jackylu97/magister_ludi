# Tile yield cache position

This is a controlled renderer test position, not a replay save. It preserves
unit positions and sight from the historical turn-120 input-latency capture.
The fresh-save cleanup removed obsolete cards, units, buildings and state fields.
The tests compare cached tile values with fresh values after each command.
The historical benchmark capture and its recorded hash remain unchanged.

The schema-272 reconciliation removes the old rite-price counter and supplies
an empty lifetime meter tally. This position tests tile prices, not lifetime score.

The town buildings build of 2026-12-21 renamed two building ids in this
position. The old `temple` is now `altar`, and `amphitheater` is now
`festivalCourt`. The rename covers each city's `buildings` and `buildingTurns`
and the `firsts` entries. Nothing else changed.

# Great Work: first price checks

These checks use the new rules and bots, with no bead from Alchemy. They are a
first comparison, not a completed balance study. The play server is unchanged.

## Inputs and limits

- Saved scenario: `six-standard`, continued from turn 101. Age V opened on turn 113.
- All six seats use the development pool of all six decks. This is not a sample
  of the normal leaders and their smaller card pools.
- The leading seat had 19 cities when Age V opened. Its production alone was
  about 4,208 per turn. It exceeds the design's example of a strong economy.
- Beads at opening, in seat order: **1, 0, 1, 0, 1, 1**.
- No calibrated wagers were enabled. This study does not test the new target
  of seven wager beads before Alchemy.
- Both price comparisons restore the same opening snapshot and driver memory.
  A separate uninterrupted continuation is reported below. Compare the two
  restarted runs to each other.

## Results

| Run | Stage points | Points per gold | Points per faith | Win turn | Turns after opening | Broken Projections |
|---|---:|---:|---:|---:|---:|---:|
| Continue from turn 101 | 6,400 | 1.5 | 3.5 | 125 | 12 | 0 |
| Restart the opening position | 6,400 | 1.5 | 3.5 | 126 | 13 | 0 |
| Restart the same opening position | 6,400 | 1.5 | 2.5 | 126 | 13 | 0 |

Seat 1 won all three runs. The saved-position restart changes the continuation
by one turn, so the first row is not a controlled comparison with the last row.
The smaller faith rate did not change the winning turn in the matched runs.
The focused normal-driver test separately verifies a bot capturing a Projection
city. These natural continuations do not establish how often bots can stop one.

## Equal-income check

This check holds total income at 1,000 across production, science, culture, gold
and faith. There are no card bonuses or starting currency banks. The rounded
profile earns 200 of each. The specialist earns all 1,000 in one yield.

| Profile | Points per turn at faith rate 3.5 | Points per turn at faith rate 2.5 |
|---|---:|---:|
| Production, science or culture specialist | 1,000 | 1,000 |
| Gold specialist | 1,500 | 1,500 |
| Faith specialist | 3,500 | 2,500 |
| Rounded | 1,200 | 1,000 |

The original prices made the rounded profile faster than three specialist
profiles. The provisional faith rate is **2.5**. This removes that advantage.
A regression test checks all five specialists against the rounded profile.
Gold and faith remain more efficient per raw unit because their usual incomes
are lower. This first check does not prove balance between actual decks.

Keep the stage size at **6,400**, gold at **1.5**, and the Tier V draft step at
**34** until normal leader games provide better evidence. The 17-turn target
still needs that measurement. The next study must also calibrate wagers for
seven wager beads before Alchemy and track Projection captures.

## Reproduction

Run `scripts/greatWorkStudy.ts` with a fixture ID, starting checkpoint, output
directory and turn limit. A saved `opening.json.gz` can replace the fixture ID.
An optional fifth argument overrides the faith rate for that process only.
The output records the source hash, prices, opening readings, each turn, winner
and Projection events. It writes a checkpoint after each turn.

Local outputs for this comparison:

- `/private/tmp/gw-study-6400-23`
- `/private/tmp/gw-study-faith25-24`
- `/private/tmp/gw-study-faith35-25`

## Normal-leader follow-up

Six new games cover all sixteen leaders. Four skip the Age IV wager, and the
other two give it nine turns and one turn. Raising the draft threshold from
thirty-four to forty-two in one matched continuation still allows Alchemy to
open Age V during Age III. The user kept immediate Age V opening and deferred
further tuning on November 26. See
`wager-calibration-2026-11-26.md` for the measurements and the exact opening actions.
No stage size or draft-threshold change has been adopted from these games.

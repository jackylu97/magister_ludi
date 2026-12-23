# Wager calibration: first normal-leader measurements

The user target is seven wager beads before Alchemy. Alchemy grants no bead.
The existing Great Work rule opens Age V immediately when a seat learns Alchemy
or takes a Tier V Order. The later playtest ruling enables provisional marks
based on these medians. See `age-v-wager-playtest-2026-11-26.md`. The formal
fitting and validation described below remain incomplete.

## Method

- Six games on standard maps, with three or six seats. Seeds: 160, 166 and 172.
- All sixteen leaders appear. Each keeps its normal decks and current bot persona.
- The rules include the Great Work build and both newer `decks` fixes, at
  commit `5436cc41`. The report records the full source hash.
- Measurement mode records each wager reading but pays no wager beads. It
  makes no wager deals and uses no extra random draws for them.
- Stop when Age IV closes or Age V opens. Keep a checkpoint for a later
  continuation. Games run one at a time.
- Replay the recorded commands to identify the exact action that opens Age V.
  This audit runs no bot planning.

## Openings

| Seed | Seats | Age V opens | Calendar age before opening | Age IV wager turns | What opened Age V | Runtime |
|---|---:|---:|---:|---:|---|---:|
| 160 | 3 | 110 | III | None | Alexander takes The Green Lion | 68 s |
| 160 | 6 | 110 | III | None | Genghis takes The Black Sun | 370 s |
| 166 | 3 | 111 | IV | 9 | Cyrus takes The Green Lion | 99 s |
| 166 | 6 | 81 | III | None | Cyrus takes The Peacock's Tail | 64 s |
| 172 | 3 | 92 | IV | 1 | Sejong takes The Peacock's Tail | 42 s |
| 172 | 6 | 84 | III | None | Sejong completes Alchemy with a great person | 79 s |

Four games skip the Age IV wager. The other two provide nine turns and one turn.
The single-turn case closes before ordinary science and faith income is
collected for several seats. Its zero observations make two low marks zero.

There are twenty-seven seat observations in each of Ages I to III. Age IV has
only six observations, from two games. That is too little evidence for an Age IV
calibration intended to represent all leaders and both seat counts.

## Draft threshold comparison

Replay the first game's valid command prefix up to its first thirty-fourth
draft. Continue the normal bots from that position in separate processes.
Use the same prefix for both trials; earlier bot choices are held fixed.
Neither restart restores the original driver's temporary sitting state.
This is a controlled continuation, not a second fresh game.

| Tier V starts at | Age V opens | Calendar age before opening | Opening action |
|---:|---:|---:|---|
| 34 drafts | Turn 110 | III | An Order draft |
| 42 drafts | Turn 116 | III | A great person completes Alchemy |

A later draft threshold delays this opening, but does not supply the missing
Age IV wager. The shipped threshold remains thirty-four. The experiment changes
only that process's data; it changes no save or play server.

## What the fit found

The fitter uses the approved initial reach fractions: three quarters of seats
for low, half for middle and one sixth for high. It returns no usable calibration
because two Age IV readings have a zero low mark:

- Science and culture gained: 0 / 7,493.28 / 56,665.671.
- Faith and gold gained: 0 / 2,715.5 / 21,720.4135.

The score-weight proposal is also provisional. Its fit uses the incomplete
Age IV sample, so it should not become a production value yet. The full report
includes every raw closing reading, score-line share and proposed mark.

No held-out validation has run. The immediate Age V rule can cut off an age
before its wager has time to pay. These measurements remain evidence for later
tuning; they do not establish the seven-wager-bead target.

## Resolved timing decision, November 26

The user, November 26: "keep the immediate age 5 logic,  lets figure out how to tune the game after".

Keep Age V opening immediately through Alchemy or a Tier V Order. It does not
wait for the Age IV wager. The user deferred further tuning. Keep the current
draft threshold and prices. This ruling originally left the measured wager
marks disabled. The later playtest request enables provisional median marks.

## Files and reproduction

- Manifest: `wager-study-2026-11-26.json`.
- Measurements and proposals: `wager-study-results-2026-11-26.json`.
- Local raw output and checkpoints: `/private/tmp/wager-great-work-study-33`.
- Run measurement and fitting with `scripts/wagerCalibration.ts` as described
  in the wager specification. Run `scripts/greatWorkOpeningAudit.ts` with the
  output directory and the desired opening-report path.
- The comparison of draft thresholds used a script that was removed on 2026-12-23,
  when a Reform replaced the draft counts. Its two result files are included in
  the committed measurement report.

The calibration tool now counts actual wager beads separately from other bead
sources. It also reports qualified wager rewards when another source has already
filled part of the seven-bead cap. Age IV results freeze at the close, so a later
Age V reward cannot improve the reported earlier outcome.

## Validation

The study helpers pass their focused tests. After the later `decks` fixes,
all 12,593 core tests pass in 144.39 seconds, and the production build passes.
The game foundation had already passed all 12,766 core and slow tests before
that merge. No play-server or main-branch update is part of this study.

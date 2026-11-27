# Great Work implementation

Approved source: `astra-handoff-2026-11-18.md`, section 0.1p, and the latest
user comments in `fifth-age-2026-11-26.md`. The user approved implementation
on November 26. Start from `decks` at 76d5b405 in an isolated checkout.

This batch implements R1 through R5: funding, stages, boons, Projection,
capture, card conversions, Age V content, shared readings and bot support.
Claude owns the screens. The play server stays on its current build.
The user deferred further price measurement and wager calibration on November 26.

Implementation details:

- Points carry into the next stage. Each completed stage allows one boon
  choice, in stage order. Repeated elements are allowed. The completion
  notification includes the element when that choice is made.
- One project carries a production, science or culture choice in its queue
  item. The selected yield leaves its normal bank. Normal production stops
  for all three choices. Existing banked production is not a contribution.
- Purchases name points and charge the rounded-up currency cost. Universal
  purchase modifiers, the capital's gold discounts and point bonuses use the same
  additive buying-power calculation. Excess
  points beyond the completed bar cannot be purchased.
- Projection uses an absolute end turn. Check the city after the final
  resolution's movement and combat, so capture can interrupt the last turn.
- Every player receives the same event records, including unmet empires.
  An active Projection reveals its city hex. Explored terrain remains known.
- Reuse the existing grant settlement paths for the six boons.
- The source handoff predates save version 272 and retired-content cleanup.
  Do not restore deleted card rows. The endgame requires one new save version.

## Provisional card rules

The user, November 26: "i don't think so, use placeholder values for now".
This authorizes provisional replacements without the missing comparison sheet.
These preserve each card's main purpose. They are not final balance choices.

- The Grand Design: the capital gains one production per two empire citizens.
- The Sum of Knowledge: its existing goal grants the capital two production per known technology.
- The Court of Rudolf II: the capital gains production equal to ten percent of empire science.
- The Last Commission: spending a great person while a city funds the Work adds 150 points per age, once per turn.
- The Opera del Duomo: gold buys twice as many points; city contributions are twenty-five percent lower.
- The Last Offering: faith buys fifty percent more points. Purchases use the capital, so the old holy-city condition is removed.
- The Interdict: a foreign city following your religion sends no points from its Work project. Its normal unselected yields continue.
- The Closed Book: being first to Alchemy blocks new rival Projections for ten turns unless that rival knows Alchemy.
- The Sappers' Charter: a siege hit on a city funding the Work removes five percent of its owner's current unfinished stage. Completed stages and Projection are unchanged.

The purchase modifier and point grant reuse the shared effect and windfall readers.
All values remain in data. No new player choice is added.

## Wager target and Alchemy

The user, November 26: "seven wager beads before Alchemy, alchemy should not supply a bead".

- Calibrate the wagers so a strong seat choosing the middle mark can earn
  seven wager beads by the end of Age IV, before learning Alchemy.
- Alchemy opens Age V and its research path. It grants no bead.
- Multiplication and the other approved endgame bead sources remain available.
- This ruling replaces the proposed six-wager-bead target and the earlier
  statement that Alchemy provides the seventh bead.

The user, November 26: "keep the immediate age 5 logic,  lets figure out how to tune the game after".
Keep immediate Age V opening through Alchemy or a Tier V Order. Do not wait
for the Age IV wager. Further tuning is deferred, and no measured wager marks
are enabled. No runtime change is needed for this ruling.

## Interface for Claude

- Import `greatWorkProgress`, `explainGreatWorkContribution`,
  `foldGreatWorkContribution`, `explainGreatWorkPurchase`,
  `foldGreatWorkPurchase` and the refusal checks from `src/sim/greatWork.ts`.
- `greatWorkProgress(state, playerId)` returns points, stage counts, pending
  boons, chosen elements, beads and Projection. All bars are public.
- A queue item uses `{ kind: 'project', id: 'greatWork', workYield }`.
  `workYield` is `production`, `science` or `culture`; omitted means production.
- `foldCityAllocation` in `src/sim/yields/town.ts` returns normal `yields` and
  labelled `work` lines. `foldCity` returns only the normal yields.
- Purchase quotes must pass state and player ID after points and currency.
  These arguments include the provisional gold and faith card bonuses and
  universal discounts. `affordableGreatWorkPoints` returns the affordable whole
  points for a budget using the same quote.
- Commands: `buyGreatWorkPoints { playerId, cityId, points, currency }`,
  `chooseGreatWorkBoon { playerId, element }`, and
  `beginProjection { playerId, cityId }`. Currency is gold or faith.
- The Book of Secrets opens `player.techOffers`. Use
  `chooseTechnologyOffer { playerId, optionIndex }` for its first offer.
- `state.greatWorkEvents` contains stage choices, Projection starts and broken
  Projections. Accepted commands return new records in `greatWorkEvents`.
  These records include unmet empires and do not grant additional map sight.
- `canSeeCityQueue(state, viewerId, city)` includes The Shew-Stone. The caller
  must keep normal map visibility separate from queue visibility.
- Save version is 273. Claude owns the screens and final player flow.

## Validation status

The implementation is in an isolated checkout. The live server is unchanged.
Typecheck and all 12,766 tests pass across 659 files, including core and slow tests.
The full test run took 330.29 seconds. It covers rejected commands, contribution
accounting, boon choices, Projection timing and capture, card conversions, bot
choices, module cycles, document sync and saved command replay.
The saved bot continuation baselines were regenerated for schema 273 after
reviewing the rules and policy changes. Alchemy has explicit no-bead tests.
A fresh six-player standard game ended before the old turn-117 checkpoint.
The old recorder discarded its terminal details; do not use this run as a balance measurement.
The recorder now preserves early finishes and can replay an existing valid prefix
with `--resume-at TURN`, then generate only the remaining turns.
The first matched price comparison is in `great-work-calibration-2026-11-26.md`.
The provisional faith rate is now 2.5 points. Stage size remains 6,400, gold buys
1.5 points, and Tier V begins at 34 drafts. Further leader and wager calibration
are deferred by the user. Alchemy grants no bead under the user's later ruling.

The foundation is committed as `6084bfbb`. The isolated branch also includes
the two later `decks` fixes at merge `5436cc41`. After that merge and the
calibration-tool additions, all 12,593 core tests and the production build pass.
The six normal-leader measurements and the resolved timing decision are in
`wager-calibration-2026-11-26.md`. The wager marks remain disabled.

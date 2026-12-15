# The Sunlit Court

A standalone Three.js study of the Wager and Abacus. Run the project's Vite server and open
`/mockups/hermes-table/` for the tracks or `/mockups/hermes-table/#abacus` for the reverse side.
Append `?scene=painting` before the hash to compare the earlier painted Hermes backdrop.

- The crown shows Lorenzo's position at the end of the gold fill. The counter below each track
  shows a rival's current position. The arrow in the label points to their chosen mark.
- Choose a milestone to see the gap and payout. For example, choose 57 citizens, seal the wager,
  then preview the payout. Choose 42 for an immediate award. Trying another wager starts from
  the same Age III position so you can compare outcomes.
- Select a row on the abacus to inspect another seat. Up and down change tracks or seats.
  Left and right change milestones. Escape returns to the abacus or to Lorenzo's row.
  The prototype respects reduced motion.

The court looks out on a miniature bay inspired by the Age III tower and Age IV armillary.
The lighthouse, terraced island, bridge, boats, trees, hills and clouds are modeled in Three.js.
Shore reflections are baked into one small render target at startup. The animated water shader
uses that texture, and the boats have their own moving wakes. Reduced motion stops the ambient
animation and pointer parallax. The three track pictures come from the belief gallery.

The study shares the four-seat fixture, abacus geometry, base styles and drawing helpers
with `../court-of-seven/`. It uses fixed sample data and never reads or writes a save.

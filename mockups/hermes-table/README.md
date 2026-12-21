# The Sunlit Court

A standalone Three.js study of the Wager and Abacus. Run the project's Vite server and open
`/mockups/hermes-table/` for the tracks or `/mockups/hermes-table/#abacus` for the reverse side.
The default Fresco model shares its controls, seat state and timing with the earlier versions.
Use `?study&paint=fresco#wager` for the on-screen comparison, or use the number keys 1 through 4
for Original, Painted, Gouache and Fresco. The matching Hall is at
`/mockups/court-rooms/?setting=hall#standings`. Add `&paint=original` before the hash for the older hall.

Fresco uses the board's gouache texture on the models. A warm band of pigment separates sunlight
from cool shadows. The dry brush adds broken stipple along that band and shows more of the
paper through the shadows. Both textures follow the surfaces as they move.
Use `?stipple=off` or `?paper=off` to hide one layer, or combine the switches as in
`/mockups/court-rooms/?setting=hall&stipple=off&paper=off#standings` to see just the lighting change.

For a softer wash, try `/mockups/hermes-table/?texture=wash#abacus` or
`/mockups/court-rooms/?setting=hall&texture=wash#standings`. Both finishes leave the sky and water clear.

Append `?scene=painting` before the hash to compare the earlier painted Hermes backdrop.

- The crown shows Lorenzo's position at the end of the gold fill. The counter below each track
  shows a rival's current position. The arrow in the label points to their chosen mark.
- Choose a milestone to see the gap and payout. For example, choose 57 citizens, seal the wager,
  then preview the payout. Choose 42 for an immediate award. Trying another wager starts from
  the same Age III position so you can compare outcomes.
- Select a row on the abacus to inspect another seat. Up and down change tracks or seats.
  Left and right change milestones. Escape returns to the abacus or to Lorenzo's row.
  The prototype respects reduced motion.
- **[The Great Work](http://127.0.0.1:5372/mockups/court-rooms/#work)** on the Abacus opens a separate late-game study using the Six Courts recording.

Fresco looks across a lapis bay to a domed sanctuary. The earlier finishes use the Age III tower and Age IV armillary.
The lighthouse, terraced island, bridge, boats, trees, hills and clouds are modeled in Three.js.
Shore reflections are baked into one small render target at startup. The animated water shader
uses that texture, and the boats have their own moving wakes. Reduced motion stops the ambient
animation and pointer parallax. The three track pictures come from the belief gallery.

The study shares the four-seat fixture, abacus geometry, base styles and drawing helpers
with `../court-of-seven/`. It uses fixed sample data and never reads or writes a save.

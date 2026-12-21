# The Court of Seven

Interactive Three.js study for the Wager and Abacus. Run the project's Vite dev server and open
`/mockups/court-of-seven/` for the chamber or `/mockups/court-of-seven/#wager` for the deal.

A fixed Age III game in `table.js` puts Lorenzo across the desk from Cleopatra, Sejong and
Pachacuti. The masks represent the opposing players. The three paintings are the current
stand-ins from the belief gallery. All choices and preview payouts stay on this page.

- Select a mask or a row to see that player's wager. Gold sparks mark the waiting pearls.
- Choose a mark, then seal the wager. A reached mark pays immediately. For other marks use
  **Preview payout** to see a hypothetical win. **Try another wager** reopens the deal for comparison.
- Up and down change the seat or mark. Left and right change cards. Escape returns to your seat.
  The page respects reduced motion.

This scene has its own camera, materials and bead animation. It assumes a four-seat game
and seven beads per rod. The production renderer, save data and wager rules are independent.

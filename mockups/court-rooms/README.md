# 3D menu prototypes

Run `npm ci` and `npm run dev` at the repository root. Open a path below on the local URL that Vite prints. The prototypes run separately from the game and do not read or write player saves.

| Screen | Path |
| --- | --- |
| [The Sunlit Court](../hermes-table/README.md) | `/mockups/hermes-table/` for Wager and `/mockups/hermes-table/#abacus` for Abacus |
| The Reliquary | `/mockups/court-rooms/#reliquary` |
| Trade | `/mockups/court-rooms/#trade` |
| [The Court of Seven](../court-of-seven/README.md), the earlier chamber | `/mockups/court-of-seven/` for Abacus and `/mockups/court-of-seven/#wager` for Wager |

The Faith section below is a design proposal.

## The Magister’s Tarot

Click the central card, swipe in either direction or use the arrow keys. Choose any of the three portraits on the left to draw that person directly. Press the Legacy page for larger text.

The five families remember their last card. The gallery uses the active Great People roster, portraits, tier marks, era, epigrams and Legacy text from the game. Missing paintings get illuminated initials. Only the front card and the next three portraits need to load. Reduced motion skips the deal.

A future in-game version could open on the newest honored person and limit the deck to earned legacies. The gallery has no personal renown ledger, offer odds or city-level impact figures.

## Caravans and Roads

The selector loads a turn from one of two [recorded matches](../../test/fixtures/games/README.md) on generated worlds. Reset turn restores the original position. Switching worlds discards changes. Commands run in memory on the selected turn. There is no turn advance or underlying game camera here.

- **Send a caravan** lets you compare payouts, paving and price. Choose **Coastal towns** to try a new route from Aldermarch to Greyharbour. Select an origin on the map or use the six ranking buttons.
- **Running** shows the active network. **Six courts** opens here because all ten routes are in use. Select a route to see its progress. Cancel an eligible caravan to reuse it from the Send tab.
- **Posts** lists the towns, payments and progress. Press a name to find its miniature. Return to Send to review your unsent proposal.

The prototype uses the game’s [Trade controller](../../src/ui/tradeScreen.ts), command handlers and [interactive chart](../../src/ui/caravanChart.ts). The same chart positions the labels, hit targets, paths, explored coastline and 3D miniatures. The little boat follows the highlighted sea line for illustration. It does not track turn progress. The table and the relief share a WebGL renderer.

## Faith — one altar in three positions

The existing [Faith screen](../../src/ui/religionScreen.ts) already has the right pieces for a physical menu. Keep the name, faith bank, costs and tabs in the regular interface. Let the table move under them. Use the same tablets, hinges and carved towns throughout.

| View | What changes on the table | What the player does |
| --- | --- | --- |
| Rites | A shallow brass bowl sits inside a ring of town seals. With up to three towns, the seals form a row. Tablets rest along the front rail. | Lift a tablet to show eligible sockets and a payoff preview. Drop it on a town or in the bowl for a Great Rite. Keep click selection, 1–9 and B for the best towns. |
| Spread | The bowl sinks flush and the Trade relief rises. Overlapping translucent washes show pressure. The selected town gets a crisp breakdown on the facing leaf. | Choose a religious unit’s portrait and then a valid home town. Keep zoom and frame controls. Show cost and availability before the purchase. |
| Bonuses | The wings open into rows of enamel tablets. Four figures stay visible above the rail. The next available belief catches the light. | Select a god or belief to read its full effect and current contribution. Reserve the illuminated edge for the next available choice. |

**Prototype Rites first.** Hold a rite, compare two towns, switch to the Great Rite, then press Escape. The first Escape releases the tablet. The second closes the screen. One wooden tap acknowledges selection and a second marks a confirmed placement. Animate the result only after the game accepts the action. Keep all input available during reveals and use a stationary layout with reduced motion.

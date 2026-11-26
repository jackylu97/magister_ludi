# Synergy implementation review, 2026-11-25

This review follows the data and simulation code for the [build specification](../plans/synergy-changes-for-astra-2026-11-25.md). The [user's rulings](../plans/synergy-pass-2026-11-25.md) define the card texts. The final combined suite passed all 13,350 tests. Typecheck, the production build and both bot save replays also passed. The [build report](../plans/synergy-build-2026-11-25.md) records the checks, UI exports and deferred work.

## Scope

This section records the initial batch. Commits `8d31ef01` and `15615810`
approved part H and the Conscript during validation. Their implementation is
the next batch in the same release.

The specification has 115 rows. R12 waits for part H. The other 24 rule rows, 80 card rows, eight building and technology rows, and two religion and Temple rows are in scope. Four Commerce card changes are part of R5. The Temple appears separately from the six charter buildings.

| Deck | Card rows |
|---|---:|
| Dominion | 14 |
| Expansionist | 13 |
| Commerce | 9 |
| Devotion | 12 |
| Scientific | 11 |
| Magisterial | 7 |
| Shared cards | 14 |

The 13 converted commissions keep their Order IDs. The five charters with retired predecessors use those IDs in their deck files. The Sappers' Charter keeps the ID of The Breaching Batteries. The new shared names are The Provincial Caravans, The Patent Trade, The University Roads and The National Exhibition.

## Checks from the specification

| Check | Reading |
|---|---|
| 1. Total War | The outer condition requires war. The inner condition requires zero or positive happiness. The evaluator expands the inner condition after it finishes evaluating the outer condition. Both the strength and movement bonuses use these conditions. |
| 2. The Loyal Provinces | Combat reads the current authority. Each full two points give one strength. The combat line stops at five. |
| 3. The Field of Mars | Finishing a technology grants experience to each owned military unit. A unit crossing a rank threshold uses the ordinary rank rewards, including Up Through the Ranks. A unit that starts with a rank also counts as earning it. |
| 4. The Apprentices and The Dedications | Construction and purchase both call `realiseItem`. Each uses the building's production cost. A science building that is also an empire building qualifies once for The Dedications. |
| 5. The Patrons' Ledger | The purchase rider takes a tenth of the gold actually paid. Unit and building purchases, hexes, caravan hire, great-person drafts and paid gold rerolls all announce the purchase. A purchased great-person draft is in place before its renown reward arrives. |
| 6. Gold rerolls | A paid gold reroll records gold spent and one gold purchase. The purchase rider receives the amount. The Strongbox and The Votive Accounts count the purchase. A free reroll spends nothing. |
| 7. The Double Entry | The Fabric Fund reads a building purchase. The Pilgrim Staff reads faith spent. The Consecration Feast reads a building gained. A faith purchase marks its spend, and buying a building with gold or faith marks its completion. This lets The Double Entry double the qualifying payments. A paid faith reroll still pays The Pilgrim Staff at its ordinary rate. Land Speculation also distinguishes a purchased hex from a founding or outpost claim. |
| 8. Great-person works | The Holy Site has the prophet as its builder. The shared work predicate accepts any improvement with a great-person builder and any improvement marked as counting as a work. The Compendium lists the builder beside each work, including the worker for the Paradise Garden. The family page lists the recruitable families and their two actions. |
| 9. Citizens spent | All levy uses and the settler cost use `spendCitizen`. The town's population before the loss sets the payment. Famine goes directly through the population loss function. The Soldiers' Households can start its ten-turn bonus once every ten turns in each town. |
| 10. Human Sacrifice | The empire rite starts one rite in each owned town. Each town raises the tally, pays its rite riders using its own population and raises the count that sets the next rite price. |
| 11. Two hex amplifiers | The Age of Improvement and The Divine Proportion each add their share of the original qualifying Order bonus. A bonus of two on an improved great-person work becomes six when both apply. |
| 12. The Water Boards | Its share applies to the building's food, production, gold, science, culture and faith. Public-work happiness goes through the separate happiness calculation and keeps its original value. |
| 13. Free reroll grants | The First Offering grants its stock on draft. The Oracle uses a periodic grant. The High Temple opens the Temple in age II. A Temple built with production or bought grants one reroll from its building row. The Painted Chapels adds one through the faith-building completion rider. An apostle places a Relic directly, so it does not trigger the rider. |
| 14. Reroll price | A paid reroll doubles the next price for that hand. A free reroll leaves its paid count unchanged. A fresh hand starts at its base. The belief hand uses its own ladder and free first reroll. The faith price reads reroll discounts. Discounts totalling 100% reduce it to zero. The Offering Chests affects purchases. The normal End Turn interface requires the player to answer each open hand. The simulation's raw end-turn command checks the wager decision separately. |
| 15. Charter building costs | The Coinworks, Gilded Hall, Almshouse and Assize Court use column six. The Vizier's Hall uses column four. The Orrery takes column eight from Instrument-Making. All six use the large size. Their base prices are 231, 134 and 397 production at columns six, four and eight, respectively. The Gilded Hall can only be bought. The Assize Court reduces happiness demand by 15%. |
| 16. Technology placements | Instrument-Making follows Mathematics in age III, column eight, charter row one. Sapping follows Machinery in age IV, column ten, charter row three. They occupy separate charter shelf cells and keep every ordinary technology on its existing row. |
| 17. The Revised Edition | Its faith reroll discount and printed text stay in place. |

## Other interactions

- The Collected Works and The Second Summons each give a scholar one additional use. Together they allow three uses for a scholar and two for another family. The existing test of both cards covers this result.
- Land Speculation pays five culture per surrounding hex that a new town claims. With The Staked Claims, the two full rings contain 18 hexes and pay 90 culture. The centre already belongs to the town. Ordinary border growth pays nothing.
- The Field Mass converts the town immediately before its owner changes. This can trigger Pentecost and The Mission. After capture, The Mass Baptisms counts only the foreign towns that still follow the religion.
- The National Exhibition lets a completed empire building trigger wonder-completion cards, including a completion tally. The ordinary building keeps its identity. A city adds no world wonder or wonder production to Commission: The Wonder of the Age.
- The Cadastre reads the empire's charter count when it prices a unique improvement. The Age of Improvement can therefore double the science for its charters as well as the flat bonus.
- When The Oblates and The Pyramid of the Sun apply in the same holy city, their levy payments add. At 15 citizens the levy pays 225 faith, 75 science and 45 renown.
- The Host Restored heals in any owned town after the commission is fulfilled. The Sum of Knowledge excludes Alchemy and the charter technologies from its goal. The Conscript and the six cards awaiting part H stay open.

## Capture appraisal limits

- If one tactical plan captures two towns, the bot estimates each town from the starting happiness. It can miss a deficit that appears only after both captures.
- The capture estimate uses the town’s current religion. The Field Mass converts the town before transfer, so devotion-based happiness can differ from the estimate.

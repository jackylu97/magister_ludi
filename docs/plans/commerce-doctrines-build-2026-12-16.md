# Commerce Doctrines: the build list

Date: 2026-12-16. The rulings and the user's words are in `docs/flags.md`, from the section "Commerce Doctrines: the user's test, and what is agreed so far" to the end of the file. This file is the list to build from. If this file and `docs/flags.md` disagree, the user's words in `docs/flags.md` win.

The live rows are in `data/decks/commerce.json`, key `doctrines`. A Doctrine's tier is its `band` (1 to 4).

## The set

| Tier | Doctrine | Row today | Text to build | Notes |
|---|---|---|---|---|
| I | **The Karum of Kanesh** | new; takes the place of `theDelianLeague` | For every three trading posts you hold, you may run one more trade route. | Counts established posts, at home and abroad. |
| I | **The Apoikia** | `theApoikia`, changed | Your other towns gain +100% production toward gold buildings your capital holds. | "Other towns" means every town but the capital. A gold building is a building of category gold. |
| I | **The Trapezitai** | new | You may spend gold you do not have, up to 100 gold for each gold building you hold. Your income pays the debt first. | The treasury may go below zero only through a purchase. A card that reads the treasury reads a debt as zero. |
| I | **The Laurion Leases** | `theLaurionLeases`, changed | Improved luxury hexes gain +1 gold, and every bonus your cards give to Markets or gold buildings. | The bonuses are the flat yields a card gives for each gold building or each Market (Commercial Education, The Livery Halls, The Cloth Towns, the reward of The Hanse Towns). A condition on the card stays (The Cloth Towns asks for a town of ten or more citizens). Cards that only count gold buildings do not apply. |
| II | **The Forbidden Silks** | `theForbiddenSilks`, changed | You keep the happiness and the bonus of luxuries you trade away. | A traded copy is still traded. The giver gets no second copy to trade. |
| II | **The Treasury of Persepolis** | new | Every town gains +1 production for every 150 gold in your treasury. | |
| II | **The Flying Money** | `theFlyingMoney`, changed figure | In towns with a gold building, your gold buys 40% more when buying units and buildings. Your other towns cannot buy them with gold. | 25% becomes 40%. |
| II | **The Sogdian Colonies** | `theSogdianColonies`, unchanged | Each town holding your trading post, at home or abroad, gives you +3 culture and +3 renown, favouring merchants. | No change. |
| II | **The Grand Canal** | `theGrandCanal`, changed | Your domestic trade routes supply +1 food for every 2 hexes they travel. | The food goes to the destination town. The old rule that moves surplus food goes. |
| III | **The Colleganza** | `theColleganza`, changed | Each of your trade routes counts as a gold building of its origin town for your cards. | For cards only. It gives no building yields and no purchase rights. |
| III | **The Muda** | `theMuda`, unchanged | Your trade routes to other empires pay +6 science and +6 culture, and cannot be plundered. | No change. |
| III | **The New Exchange** | new | Each of your towns may hold a second copy of each gold building. | The largest change. A town holds each building once today. Wonders are not included. |
| III | **The Casa de Contratación** | new | Your capital also gains the yields of your best improved hex of each different luxury. | "Best" is the hex with the largest sum of yields. |
| III | **The Bardi and Peruzzi** | `theYearAndADay`, changed and renamed | Gain science and culture equal to 15% of your gold income. | Gold income is the empire's net gold for the turn, the figure the top bar shows. A loss pays nothing. |
| IV | **The Estado da Índia** | new | A trade route establishes your trading post in each town it passes. For every two trading posts you hold, you may run one more trade route. | A route records the hexes it walks (commit `8e74afe4`). A post still takes `postEstablishTurns`. |
| IV | **The Longitude Prize** | new | You may pay gold to finish the technology you are researching, at 4 gold for each science still needed. | The figure goes in data. |
| IV | **The Haciendas** | new | An improved luxury hex also gains the yields of the best hex beside it. | The Keeps has a shape that reads a neighbour's yields. |
| IV | **The Sea Ban** | `theSeaBan`, unchanged | Your domestic routes pay twice as much. You cannot send trade routes to other empires. | No change. |
| IV | **The Opera del Duomo** | `theOperaDelDuomo`, changed | Your gold buys 100% more Great Work points. | The penalty goes. |

## Rows that leave

- `theDelianLeague` (coastal towns gain +3 production and +3 gold), `theTurnpikeTrusts` (gold buys 100% more caravans, road hexes +1 gold) and `thePeaceOfLodi` (routes pay 50% more at peace and 25% less at war) become `retired: true`. Keep the rows.

## Rules for the build

- A card whose text needs a one-off that does not fit is deferred and annotated, never bent into a near fit (CLAUDE.md). Report each deferred Doctrine and say what is missing.
- A text changes only if the game cannot do what it says. Report each such change.
- Every yield joins its breakdown list (hard rule 5).
- Build in this order: Tier I, II, III, IV. The New Exchange goes last.

# Commerce: the deck assembled, and candidates to cut

Date: 2026-12-13. The request is in `docs/flags.md`, "Commerce, third pass: the user's comments (2026-12-13)". The user: "ok i like the commerce deck now. please assemble all the determinations, and see if there are any cards that we could cut to make the gameplay feel tighter".

This page is design only. Nothing is built. Part A is the spec for a builder. Part B is a list for the user to rule on.

- A script made the card list from `data/decks/*.json` (live rows only) and put the rulings on top. Every "Today" text is the data's text.
- Each new name is checked free in `data/`.
- Sources of the rulings: the four Commerce sections of `docs/flags.md` dated 2026-12-07 and 2026-12-13.

## Summary

- **The deck grows from 86 cards of its own to 127.** 41 cards are new, 19 change, one of them moves a band.
- **Bands 2 and 3 nearly double.** Each goes to 39 cards. No other deck has more than 26 in a band.
- **Why that matters.** A hand holds one card from Commerce's own rows, and sometimes two. A seat makes about eight drafts in band 2. Today it sees about half of the band. After the rulings it sees about a quarter.
- **The recommended set:** 14 cuts and 4 moves. The bands become 14, 22, 33, 33 and 10. No card in this set was approved or kept in the last two rounds.
- **The deeper set:** 12 more cuts. The bands become 12, 20, 29, 29 and 10. Six of the 12 were approved on 2026-12-13, and each row says so.
- **Even the deeper set leaves bands 2 and 3 at 29 and 29.** To go lower, the user must drop cards that were approved this week.

# Part A. The assembled deck

## A1. Base rules and interface items

| Item | The rule | Source |
|---|---|---|
| Time to establish a trading post | 10 turns, or the time the caravan needs to pave the road there, whichever is longer. Today it is 20 turns (`rules.trade.postEstablishTurns`). | Ruled 2026-12-07 |
| Base pay of a post | An established post pays its owner +1 gold a turn, plus 50% of what a city connection between the two towns would pay. Today a post pays nothing without a card. | Ruled 2026-12-07 |
| The post on the map | A post shows as an element over its town. The hover on a town says if it has a post, or the turns until it gets one, and the gold the post supplies. | Ruled 2026-12-07 |
| A notice for a new post | The player is told when a post is established. | The user's comment on The Common Road, 2026-12-07 |
| Bought buildings | A building bought with gold or faith is marked as bought in the city panel. The sim records it already (`City.buildingBanks`). | Approved 2026-12-07 |
| A rite paid in gold | A rite's row may name gold as its bank. The rite gate then compares the price with the treasury, not with the faith bank. The rest of a rite does not change. | Accepted 2026-12-13 (L12, G12) |
| The Harbour is a gold building | The Harbour's category changes from `food` to `gold` in `data/buildings.json`. | Ruled 2026-12-13 (N9) |
| Loaned luxuries | A luxury that The Capitulations lends counts as loaned. It cannot be lent in a deal. | Ruled 2026-12-07 |
| The goods list | In the Caravans screen, one row for each luxury: copies held, lent and borrowed, the town that works each copy, and the empires that hold it. A mark for a luxury that only you hold. | Approved 2026-12-13 (L10) |
| The reserve line | The hover on the gold chip lists what each seated card pays at the present treasury, and the next figure at which a card pays more. | Approved 2026-12-13 (T1) |
| A tab for active deals | The Caravans screen shows active deals in a tab of their own. The chart draws no lines for them. | Ruled 2026-12-13 (D5) |
| "Counts as coastal" | The Port Roads changes the answer for Orders and Doctrines only. It gives no Harbour, Lighthouse, ship or sea route. | Ruled 2026-12-13 |

## A2. The cards

- **Rarity** with a star is my choice, because no ruling names one.
- **Chair** is the card's type for the chairs. For a new card it is my reading of the sorting rules.
- **Status:** unchanged, changed (with Today and Now), or new. One card moves a band.
- Charters and commissions have their own tables after band 4. They are also counted in their bands.

### Band 0: Orders (19)

| Card | Rarity | Chair | Theme | Status | Text |
|---|---|---|---|---|---|
| **The Emporia** | common | Economic | luxuries | changed | Today: Improved luxury hexes gain +1 food and +1 production. **Now:** Improved luxury hexes gain +2 food. |
| **The First Caravan** | uncommon | Economic | posts and routes | unchanged | On draft: gain a caravan, and room for one more trade route. |
| **The Fishing Fleets** | common | Civic | the sea | unchanged | Fishing boats gain +1 production and +1 faith. |
| **Land Speculation** | uncommon | Civic | general | unchanged | Claiming a hex by purchase, by an outpost or by founding a town grants 5 culture. |
| **Market Day** | common | Economic | gold buildings | changed | Today: Your capital gains +1 gold for every citizen. **Now:** Towns with a Market may hold a market day, a rite paid in gold: for ten turns the town gains +1 gold for every citizen. |
| **The Mineral Trade** | common | Economic | general | unchanged | Mines and quarries gain +2 gold. |
| **The Nest Egg** | common | Civic | the treasury | changed | Today: Your capital gains +1 culture for every 4 gold you make each turn. **Now:** Your capital gains +1 culture for every 40 gold in your treasury. |
| **The Open Market** | rare | Economic | buying | unchanged | Your gold buys 25% more. |
| **The Palace Stores** | rare | Civic | luxuries | unchanged | Your capital gains +2 production and +2 culture for each different luxury you hold. |
| **The Pathfinders' Company** | uncommon | Military | exploring | unchanged | Scouts gain +1 sight and +1 movement. |
| **The Periplus** | uncommon | Civic | exploring | changed | Today: Coastal towns gain +1 science and +1 culture. **Now:** Your capital gains +1 science and +1 culture for every 150 hexes you have revealed. |
| **The Potters' Quarter** | uncommon | Civic | general | unchanged | The hexes beside your capital gain +1 production and +1 science. |
| **The Provision Trade** | common | Economic | general | unchanged | Improved bonus resources gain +1 food and +1 production. |
| **Salt Tithes** | common | Economic | luxuries | changed | Today: +3 gold for each different luxury you have improved. **Now:** Improving a luxury hex grants its town +3 gold and +3 culture for 20 turns. Stacks. |
| **Travellers' Letters** | common | Civic | exploring | unchanged | Your capital gains +2 science and +2 culture for each empire you have met. |
| **The Country Fair** (shared with Expansionist) | common | Economic | luxuries | unchanged | Luxury resources gain +1 gold. |
| **The Merchant Shrines** (shared with Devotion) | common | Civic | luxuries | unchanged | Towns working an improved luxury gain +2 faith. |
| **The Amber Road** | common* | Economic | exploring | **new** | Claiming a discovery grants 30 gold and 15 culture. |
| **The Proxenoi** | common* | Economic | exploring | **new** | Meeting an empire grants 40 gold and 20 culture. |

### Band 1: Orders (27)

| Card | Rarity | Chair | Theme | Status | Text |
|---|---|---|---|---|---|
| **Civic Receipts** | uncommon | Civic | buying | unchanged | Buying a building grants culture equal to 25% of the gold or faith paid. |
| **Commercial Education** | common | Civic | gold buildings | unchanged | Gold buildings provide +3 science. |
| **The Dye Works** | common | Civic | luxuries | unchanged | Improved luxury hexes gain +2 culture. |
| **The Estate Lands** | common | Economic | luxuries | changed | Today: Hexes beside an improved luxury gain +1 food and +1 gold. **Now:** Improving a luxury hex claims the unowned hexes beside it. |
| **Export Guilds** | uncommon | Civic | deals | unchanged | Each luxury you lend to another empire in a deal gives your capital +4 culture and +2 production. |
| **Financed Industry** | rare | Economic | general | unchanged | Towns gain production equal to 20% of their gold. |
| **The Garum Works** | uncommon | Civic | the sea | changed | Today: +1 happiness for each fishing boat in your borders. **Now:** +1 happiness for each fishing boat in your borders, and +3 gold in each town that works three or more. |
| **The Grain Banks** | uncommon | Economic | general | unchanged | When a town with a Granary grows, gain 15 gold. |
| **Letters of Credit** | rare | Economic | the treasury | unchanged | On draft: gain 400 gold. Your towns make 30% less gold for fifteen turns. |
| **The Market Halls** | common | Economic | gold buildings | unchanged | Towns with a Market or a Lighthouse gain +1 food and +1 production, plus +1 food and +1 production for every three citizens. |
| **The Market Writ** | uncommon | Civic | gold buildings | unchanged | +2 happiness and +1 authority for every two Markets in your empire. |
| **Provisioning Contracts** | common | Economic | posts and routes | unchanged | Domestic routes grant their destination +2 food and +2 production, doubled if the destination holds a garrison. |
| **The Slipways** | common | Military | the sea | unchanged | +50% production toward ships, Lighthouses and Harbours. |
| **The Staple Right** | common | Economic | luxuries | changed | Today: Gain +4 gold and +3 culture for each luxury you hold two or more copies of. **Now:** Gain +4 gold and +3 culture for every duplicate luxury you hold. |
| **The Strongbox** | uncommon | Civic | buying | unchanged | Gains +1 science and +1 culture each time you buy something with gold or faith, up to +15. |
| **The Ten Thousand** | uncommon | Military | the bought army | unchanged | Military units you buy with gold start as Veterans. |
| **The Art Dealers** (shared with Magisterial) | common | Economic | general | unchanged | +3 gold for each card seated in your government. |
| **The Exchange of Discoveries** (shared with Scientific) | uncommon | Civic | general | unchanged | Mines and quarries on a resource gain +2 science. |
| **The Founders' Stores** (shared with Expansionist) | uncommon | Economic | general | unchanged | Towns you found start with a Granary. |
| **The Incense Road** (shared with Devotion) | common | Civic | luxuries | unchanged | +2 faith for each different luxury you hold. |
| **The Patent Trade** (shared with Scientific) | uncommon | Civic | posts and routes | unchanged | Your trade routes to other empires pay +2 gold for each technology you know that no empire you have met knows. |
| **The Standing Army** (shared with Dominion) | uncommon | Military | the bought army | unchanged | Garrisoned units cost no upkeep. |
| **The Votive Accounts** (shared with Devotion) | uncommon | Civic | buying | unchanged | Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20. |
| **The Aerarium** | common* | Civic | the treasury | **new** | +2 happiness, doubled while your treasury holds 300 gold or more. |
| **The Mercers' Company** | common | Civic | luxuries | **new** | A town that works an improved luxury gains +1 gold and +1 culture for each different luxury you hold. |
| **The Pepper Sacks** | uncommon* | Civic | luxuries | **new** | Gains +1 gold and +1 culture each time you improve a luxury hex or receive a luxury in a deal. |
| **The Tenant Farms** | uncommon | Economic | luxuries | **new** | An improved luxury hex gains +1 gold for each improved hex beside it. |

### Band 2: Orders (43)

| Card | Rarity | Chair | Theme | Status | Text |
|---|---|---|---|---|---|
| **The Bonded Warehouses** | uncommon | Economic | the great merchant | unchanged | Hexes on or beside a customs house gain +2 production and +2 gold. |
| **The Capitulations** | uncommon | Economic | luxuries | changed, moved from band 3 | Today: Each foreign town with your trading post lends you a luxury you lack. **Now:** Each foreign town with your trading post lends you a luxury you lack. You cannot lend these luxuries in a deal. |
| **The Common Road** | common | Civic | posts and routes | changed | Today: Your foreign routes give +3 gold, +3 science and +3 culture. **Now:** Establishing a trading post grants science and culture equal to four turns of your gold income. |
| **The Exchange** | uncommon | Civic | posts and routes | changed | Today: +5% science and culture for each empire you trade with. **Now:** +5% science and culture for each other empire that holds one of your trading posts. |
| **The Factors' Houses** | common | Civic | posts and routes | unchanged | Each town holding your trading post, at home or abroad, gives you +2 gold and +4 culture. |
| **The Home Market** | common | Economic | posts and routes | unchanged | Towns that receive two domestic routes gain +30% food and production. |
| **Houses of Account** | common | Civic | posts and routes | changed | Today: Gold buildings provide +2 renown. **Now:** Establishing a trading post grants 40 renown toward great merchants. |
| **The Kontor** | uncommon | Economic | buying | unchanged | Your capital may spend a citizen. For ten turns, your gold buys 100% more there. |
| **The Merchant Consuls** | uncommon | Civic | the great merchant | unchanged | On draft: choose a great merchant. |
| **Names in Stone** | rare | Civic | buying | unchanged | +1% science and culture for every 400 gold you have spent buying this game. |
| **Private Patronage** | uncommon | Economic | buying | changed | Today: Towns gain +25% gold. **Now:** Purchasing a building grants +3 gold and +3 science in that city for 10 turns. Stacks. |
| **The Sea Lords** | rare | Economic | the sea | unchanged | Coastal towns work water hexes one ring further out. |
| **The Spice Exchange** | rare | Civic | luxuries | changed | Today: Every city gains +2% science and +2% culture for each different luxury you hold. **Now:** Every city gains +2% science and +2% culture for each different luxury you hold, doubled for each luxury that only you hold. |
| **The Tea Horse Road** | common | Civic | posts and routes | unchanged | Your trade routes give +1 gold and +1 culture for every six hexes they travel. |
| **The Treaty Ports** | uncommon | Economic | posts and routes | changed | Today: +8% production for each empire you trade with, at most +40%. **Now:** Your towns that send a trade route to another empire gain +25% production. |
| **The Weigh House** | uncommon | Economic | the great merchant | unchanged | A customs house gains +3 gold and +3 production for each improved resource beside it. |
| **The Army Contractors** (shared with Dominion) | uncommon | Economic | the bought army | unchanged | Buying a military unit grants its town production equal to a quarter of the gold paid. |
| **The Brokers' Redraw** (shared with Magisterial) | rare | Wildcard | general | unchanged | You may reroll any hand with gold. |
| **The Grain Merchants** (shared with Expansionist) | uncommon | Economic | general | unchanged | Towns gain gold equal to 20% of their food. |
| **The League of Cities** (shared with Magisterial) | rare | Wildcard | general | unchanged | Cards that pay your capital also pay your second-largest town. |
| **Market Gardens** (shared with Expansionist) | common | Economic | general | unchanged | Hexes with a road gain +1 gold. |
| **The Merchant Navigators** (shared with Scientific) | common | Civic | the sea | unchanged | A town's fishing boats gain +2 science for its Lighthouse and +2 science for its Harbour. |
| **The Patrons' Ledger** (shared with Magisterial) | uncommon | Civic | buying | unchanged | Buying anything with gold grants renown equal to 10% of the gold paid. |
| **The Patrons' Quarter** (shared with Magisterial) | uncommon | Civic | gold buildings | unchanged | Great-person works gain +2 production and +2 culture for each gold building in their town. |
| **Pilgrim Markets** (shared with Devotion) | uncommon | Civic | posts and routes | unchanged | Trade routes to or from a town that follows your religion gain +3 gold and +3 faith. |
| **The Provincial Fair** (shared with Expansionist) | uncommon | Economic | luxuries | unchanged | Towns with a Market gain +2 gold on plantations, camps and pastures. |
| **The Sutlers** (shared with Dominion) | uncommon | Economic | general | unchanged | Garrisoned towns gain +1 gold for each citizen. |
| **The Tithe** (shared with Devotion) | rare | Economic | general | unchanged | Towns with a Temple gain gold equal to 25% of their faith. |
| **The University Roads** (shared with Scientific) | common | Civic | posts and routes | unchanged | Your trade routes pay their origin +1 science for every four citizens of the origin. |
| **The Bastides** | uncommon* | Economic | gold buildings | **new** | Towns you found start with a Market. |
| **The Caravan Masters** | uncommon | Economic | posts and routes | **new** | Room for one more trade route for every three towns that hold your trading post. |
| **The Champagne Fairs** | uncommon* | Civic | luxuries | **new** | Opens the Fair, a rite paid in gold: for ten turns its town gains +2 gold and +2 culture for each different luxury you hold. |
| **The Consulate of the Sea** | uncommon* | Economic | the sea | **new** | A town of yours that sends a sea route gains +2 gold on each water hex it works. |
| **The Entrepôt** | uncommon | Economic | luxuries | **new** | Improved luxury hexes beside a customs house gain +3 gold and +2 culture. |
| **The Far Factories** | common* | Civic | posts and routes | **new** | Each trading post gives +1 gold and +1 culture for every 10 hexes between it and your capital. |
| **The Forced Loan** | uncommon* | Economic | the treasury | **new** | Your capital may spend a citizen for eight turns of your gold income. |
| **The Livery Halls** | common | Civic | gold buildings | **new** | Gold buildings provide +2 culture. |
| **The Money Changers' Bridge** | uncommon* | Civic | gold buildings | **new** | Gold buildings in a town that works a customs house give +2 renown toward great merchants and +2 gold. |
| **The Muster Rolls** | uncommon* | Military | the bought army | **new** | Your units gain +1 strength for every five military units you have bought this game. |
| **The Old Vines** | common | Civic | luxuries | **new** | A work on a luxury that has stood 30 turns gains +2 gold and +2 culture. |
| **The Paymasters** | common* | Civic | the bought army | **new** | Buying a military unit grants its town +3 gold and +3 culture for 10 turns. Stacks. |
| **The Putting-Out Houses** | uncommon | Civic | luxuries | **new** | Improved luxury hexes gain +1 science for each gold building in their town. |
| **The Wool Towns** | common* | Economic | gold buildings | **new** | Your trade routes pay +2 gold for each gold building in their destination. |

### Band 3: Orders (37)

| Card | Rarity | Chair | Theme | Status | Text |
|---|---|---|---|---|---|
| **The Chartered Metropolis** | uncommon | Economic | posts and routes | unchanged | Towns that send three trade routes gain +50% food, production and culture. |
| **The Cloth Halls** | common | Economic | buying | changed | Today: Gold buildings provide +3 production. **Now:** Purchased buildings give +1 science and +1 culture. |
| **The Company of the Staple** | rare | Civic | the great merchant | unchanged | Your great merchants may act twice. |
| **A Court of Merchants** | rare | Civic | the great merchant | unchanged | Gain +50% renown, but great-person offers contain only Great Merchants. |
| **The Endowment** | common | Civic | buying | unchanged | Buying a building grants science equal to 25% of the gold or faith paid. |
| **The Feitorias** | uncommon | Civic | posts and routes | unchanged | Each town holding your trading post gives you +1 science and +1 culture for every two of its citizens. |
| **The Free Ports** | common | Economic | posts and routes | changed | Today: Towns with a Harbour gain +20% production and culture. **Now:** Your trading posts give 50% more yields, doubled in coastal towns. |
| **The Gilded Scaffold** | rare | Economic | buying | unchanged | You may buy world wonders with gold. |
| **The Grain Barges** | uncommon | Economic | posts and routes | unchanged | Your domestic trade routes pay their destination +1 food and +1 production for every three citizens of their origin. |
| **The Herring Fleets** | uncommon | Civic | the sea | unchanged | Coast hexes gain +2 culture and +1 production. |
| **The Latifundia** | uncommon | Economic | luxuries | unchanged | Improved luxury hexes pay twice their yields. |
| **Merchant Princes** | rare | Civic | the great merchant | unchanged | You may buy great-person drafts with gold. |
| **The Monopoly** | rare | Economic | luxuries | unchanged | For each luxury that only you hold, every town gains +5 gold and +3 culture. |
| **The Return Leg** | rare | Economic | posts and routes | unchanged | Your trade routes between your own towns also pay their origin everything they pay their destination. |
| **The Scholars' Roads** | common | Civic | posts and routes | unchanged | Your routes pay twice their science and culture. |
| **The Stato da Mar** | uncommon | Economic | the sea | unchanged | Water hexes pay twice their yields. |
| **The Wooden Walls** | uncommon | Military | the sea | unchanged | Your ships gain +4 strength and +1 movement. |
| **Letters of Marque** (shared with Dominion) | rare | Military | the sea | unchanged | A ship you defeat has a 50% chance to join your side. |
| **Mercenary Contracts** (shared with Dominion) | uncommon | Military | the bought army | unchanged | Military units you buy cost no upkeep for twenty turns. |
| **Professional Soldiers** (shared with Dominion) | uncommon | Military | the bought army | unchanged | Units you purchase gain +3 combat strength. |
| **The Provincial Caravans** (shared with Dominion) | uncommon | Economic | posts and routes | unchanged | Your trade routes to towns you captured pay twice as much. |
| **The Royal Patents** (shared with Scientific) | uncommon | Economic | general | unchanged | Researching a technology grants 100 gold for each age you have reached. |
| **The Arte del Cambio** | uncommon | Economic | gold buildings | **new** | Every town gains +1% gold and +1% science for each gold building you hold. |
| **The Arte di Calimala** | rare | Wildcard | gold buildings | **new** | Your gold buildings count twice for your cards. |
| **The Bank of Saint George** | uncommon* | Civic | the treasury | **new** | Your empire gains +1 science for every 40 gold in your treasury. |
| **The Campaign Chest** | uncommon | Military | the bought army | **new** | Military units you bought gain +1 strength for every 400 gold in your treasury. |
| **The Deposit Banks** | uncommon | Economic | gold buildings | **new** | Gold buildings provide +1 gold for every 200 gold in your treasury. |
| **The Flanders Galleys** | uncommon* | Economic | the sea | **new** | A sea route to a town that holds your trading post pays twice. |
| **The Gold Florin** | rare | Wildcard | the treasury | **new** | Your treasury counts as twice its size for your cards. |
| **The Lombard Bankers** | uncommon* | Economic | the treasury | **new** | Each customs house gains +1 gold for every 100 gold in your treasury. |
| **The Most Favoured Nation** | uncommon | Economic | posts and routes | **new** | Your trading posts in the towns of an empire you have a deal with pay twice. |
| **The Port Roads** | rare | Economic | the sea | **new** | Your towns connected by road to a coastal town count as coastal for your cards. Your coastal towns gain +2 gold and +2 culture. |
| **The Prize Courts** | uncommon* | Economic | the sea | **new** | Sinking a ship grants four turns of your gold income. |
| **The Reciprocal Tariff** | rare* | Wildcard | deals | **new** | A luxury you receive in a deal counts as two for your cards. |
| **The Rialto** | uncommon* | Economic | gold buildings | **new** | Towns with three or more gold buildings gain +25% gold and +25% science. |
| **The Silk Caravans** | uncommon | Civic | posts and routes | **new** | Your trade routes pay +1 gold and +1 culture for each different luxury you hold. |
| **The Treasure Fleet** | uncommon* | Economic | the sea | **new** | Your sea routes pay twice their gold and culture. |

### Band 4: Orders (7)

| Card | Rarity | Chair | Theme | Status | Text |
|---|---|---|---|---|---|
| **Bought and Paid For** | rare | Civic | buying | unchanged | +2% production and culture for each building you have bought with gold or faith, at most +30%. |
| **The Casa da Índia** | rare | Economic | luxuries | unchanged | Your cards count every copy of a luxury you hold. Extra copies pay the luxury's yields but give no extra innate happiness. |
| **The Double Entry** | rare | Wildcard | buying | unchanged | Cards that pay when you buy something pay twice. |
| **The Great Loan** | rare | Economic | the treasury | unchanged | On draft: gain twenty turns of gold income. Your towns make 25% less gold for forty turns. |
| **The Money Lenders** | rare | Economic | the treasury | unchanged | Earn interest equal to 4% of your treasury each turn, with no cap. |
| **Money at Work** | rare | Civic | general | unchanged | Each town gains +1 science for every 4 gold it makes each turn. |
| **The World's Exchange** | uncommon | Economic | deals | unchanged | +20% to Great Work points sent by your towns per empire you trade with. |

### Charters (8)

A charter opens a building, a unit or a work, and then leaves its chair.

| Card | Band | Rarity | Chair | Theme | Status | Text |
|---|---|---|---|---|---|---|
| **The Planters' Charter** | 1 | uncommon | Economic | luxuries | unchanged | Unlocks the Plantation House, a building you buy with gold. The building gives +2 food and +2 gold on each plantation its town works. |
| **The Salt Pans** | 1 | common | Economic | the sea | changed | Today: Water hexes gain +1 food and +1 production in towns with a Lighthouse. **Now:** Workers may build one salt pan in each coastal town, on flat land beside the sea: +2 food, and +2 gold for each water hex beside it. |
| **Numidian Cavalry** | 2 | uncommon | Military | the bought army | unchanged | Unlocks Numidian Cavalry: a Horseman with +1 strength for each luxury you hold. |
| **The Cinque Ports** | 2 | uncommon | Economic | the sea | **new** | Unlocks the Wharf, a building you buy with gold in a town with a Harbour. It gives +2 gold and room for one more trade route. |
| **The Fondaco** | 2 | uncommon* | Economic | gold buildings | **new** | Unlocks the Fondaco, a building you buy with gold: +2 gold, and the trading post in its town pays twice. |
| **The Mint Charter** | 2 | uncommon | Economic | gold buildings | unchanged | Unlocks the Coinworks. It gives +2 gold and +1 merchant renown a turn. Its town gains culture equal to 10% of its gold. |
| **The Chartered Company** (shared with Dominion) | 3 | uncommon | Military | the bought army | unchanged | Unlocks the Company Guard, a melee unit you buy with gold. |
| **The Goldsmiths' Charter** | 3 | uncommon | Economic | gold buildings | unchanged | Unlocks the Gilded Hall, a building you buy with gold. It gives +6 gold, +2 culture and +1 merchant renown a turn. |

### Commissions (14)

| Card | Band | Rarity | Chair | Theme | Status | Text |
|---|---|---|---|---|---|---|
| **Commission: The Trade Mission** | 1 | uncommon | Wildcard | deals | unchanged | Goal: trade with two empires at once. Reward: a great merchant. |
| **Commission: The Customs Houses** | 2 | uncommon | Civic | the great merchant | unchanged | Goal: hold two customs houses. Reward: customs houses gain +6 science and +6 culture. |
| **Commission: The Great Embassy** | 2 | uncommon* | Wildcard | deals | **new** | Goal: lend three luxuries at once. Reward: a great merchant. |
| **Commission: The Hanse Towns** | 2 | uncommon* | Wildcard | gold buildings | **new** | Goal: hold a Market in six towns. Reward: a great merchant, and each Market gives +2 culture. |
| **Corner the Market** | 2 | uncommon | Wildcard | luxuries | unchanged | Goal: hold three copies of one luxury. Reward: +2 happiness for each different luxury you hold. |
| **The Tiraz** | 2 | uncommon | Economic | luxuries | changed | Today: Every town gains +1 production for each different luxury you hold. **Now:** Goal: hold five different luxuries. Reward: every town gains +1 production for each different luxury you hold. |
| **A Guild Commission** | 3 | uncommon | Wildcard | buying | unchanged | Goal: buy five buildings with gold or faith. Reward: a free great-person draft. |
| **Commission: The Alum of Tolfa** | 3 | uncommon* | Wildcard | luxuries | **new** | Goal: hold a luxury that no other empire holds. Reward: a great merchant, and that luxury counts as two for your cards. |
| **Commission: The Harbour League** | 3 | uncommon | Wildcard | the sea | unchanged | Goal: hold five towns with a Harbour. Reward: water hexes gain +1 science and +1 culture. |
| **Commission: The Spice Fleet** | 3 | uncommon* | Wildcard | the sea | **new** | Goal: run four sea routes at once. Reward: eight turns of your gold income, and your sea routes cannot be plundered. |
| **Commission: The Stipendium** | 3 | common | Military | the bought army | unchanged | Goal: make 200 gold each turn. Reward: your units gain +1 strength for every 75 gold you make each turn, at most +8. |
| **The Strongroom** | 3 | uncommon | Wildcard | the treasury | unchanged | Goal: hold 1,500 gold. Reward: a great merchant, and culture equal to a fifth of your treasury. |
| **The World's Fair** | 4 | rare | Wildcard | deals | unchanged | Goal: trade with four empires. Reward: your trade routes to other empires pay twice as much. |
| **Commission: The Emperor's Alchemists** | 5 | common | Wildcard | buying | unchanged | Goal: spend 5000 gold buying. Reward: a bead. |

Notes for the builder:

- **The Tiraz** becomes a commission, and **The Salt Pans** becomes a charter. Both are Orders today.
- **Market Day** and **The Champagne Fairs** are Orders that open a rite while seated. They need the rite paid in gold.
- **The Emporia** keeps its place on the hex ("+2 food"). The text that was approved for it as L3 is now The Mercers' Company.
- **The Cinque Ports** opens the Wharf, which is a gold building.
- The two Doctrines that read posts and gold buildings do not change: **The Sogdian Colonies** ("Each town holding your trading post, at home or abroad, gives you +3 culture and +3 renown, favouring merchants.") and **The Flying Money** ("In towns with a gold building, your gold buys 25% more when buying units and buildings. Your other towns cannot buy them with gold.").
- Cards that were proposed and rejected are not in this list: L1, L4, L8, L9, L11, S1, S2 as a change, S9, S10, S12, T4, T7, T8, T9, T11, G1, G5, G10, G11, A1, A4, D1, D3, E3, E4, N6, N11, N12, N14, N16, N17 and N18.

## A3. Counts

Commerce's own cards, in `data/decks/commerce.json`, with the new cards:

| Band | Before | After | New | Moved in |
|---|---|---|---|---|
| 0 | 15 | 17 | 2 |  |
| 1 | 19 | 23 | 4 |  |
| 2 | 20 | 39 | 18 | +1 (The Capitulations) |
| 3 | 23 | 39 | 17 | -1 |
| 4 | 8 | 8 | 0 |  |
| 5 | 1 | 1 | 0 | |
| All | 86 | 127 | 41 | |

With the 28 shared cards that Commerce can draw, the deck has 114 cards before and 155 after.

| Rarity (own and shared) | Before | After |
|---|---|---|
| common | 34 | 43 |
| uncommon | 56 | 84 |
| rare | 24 | 28 |

- **41 new cards in all:** 2 in band 0, 4 in band 1, 18 in band 2 and 17 in band 3.
- **19 cards change.** None is cut by a ruling.
- After the rulings there are 8 charters and 14 commissions.

## A4. Still not ruled

The builder may use each recommendation if the user is silent.

| Item | Recommendation |
|---|---|
| The name **The Treasure Fleet** ("Your sea routes pay twice their gold and culture.") | Use it. |
| The name **The Far Factories** ("Each trading post gives +1 gold and +1 culture for every 10 hexes between it and your capital.") | Use it. A factory was the old word for a trading post abroad. |
| Does a card that names Markets count for **The Arte di Calimala** ("Your gold buildings count twice for your cards.")? | Yes. The rare doubles every count of buildings of the gold category, and a count of one named gold building, such as the Market. So it doubles **The Market Writ** ("+2 happiness and +1 authority for every two Markets in your empire.") and the reward of The Hanse Towns. It does not change a goal, or a test of "has one". |
| The second yield of **The Staple Right** | Culture: "+4 gold and +3 culture for every duplicate luxury you hold." |
| Rarities with a star, and the chair types of new cards | Use the table. |
| "Connected by road" for **The Port Roads** | Use the capital's road network: if it holds a coastal town, every town in it counts. |

## A5. The Harbour as a gold building

Cards that count gold buildings, and so count a Harbour after the ruling:

| Card | Text |
|---|---|
| **Commercial Education** | Gold buildings provide +3 science. |
| **The Livery Halls** (new) | Gold buildings provide +2 culture. |
| **The Arte del Cambio** (new) | Every town gains +1% gold and +1% science for each gold building you hold. |
| **The Deposit Banks** (new) | Gold buildings provide +1 gold for every 200 gold in your treasury. |
| **The Putting-Out Houses** (new) | Improved luxury hexes gain +1 science for each gold building in their town. |
| **The Wool Towns** (new) | Your trade routes pay +2 gold for each gold building in their destination. |
| **The Money Changers' Bridge** (new) | Gold buildings in a town that works a customs house give +2 renown toward great merchants and +2 gold. |
| **The Rialto** (new) | Towns with three or more gold buildings gain +25% gold and +25% science. |
| **The Patrons' Quarter** (shared with Magisterial) | Great-person works gain +2 production and +2 culture for each gold building in their town. |
| **The Arte di Calimala** (new) | Your gold buildings count twice for your cards. |
| The Doctrine **The Flying Money** | In towns with a gold building, your gold buys 25% more when buying units and buildings. Your other towns cannot buy them with gold. |

What becomes easy or odd:

- **The Rialto's line of three.** A coastal town reaches it with a Market, a Lighthouse and a Harbour, which are all early buildings. An inland town needs a Bank or a charter building. With the Wharf a coastal town has four. I would keep the line at three and accept that the coast is the home of this build. If a playtest shows it is free, raise the line to four.
- **The coast holds more gold buildings.** A coastal town has two or three more than an inland town. So every card in the table pays more on the coast. That joins the sea to gold buildings, which the user asked for.
- **The Bastides** ("Towns you found start with a Market.") is not changed by the ruling.
- **Charters.** The Wharf needs a Harbour, so it is always the second gold building of its kind in the town. The other charter buildings do not change.
- **The Slipways** ("+50% production toward ships, Lighthouses and Harbours.") now makes two gold buildings faster. That is a small help for the build, and it is production toward a building, not a yield.
- **One belief changes.** Devotion's The Alms Box ("A town that follows may buy food and production buildings with faith.") reads the food category. After the ruling it no longer sells a Harbour for faith. The builder must decide to accept that or to name the Harbour in the belief.
- **Houses of Account** no longer counts gold buildings after its ruling, so the Harbour does not touch it. The Harbour's own merchant renown (+1 a turn, in its row) stays.

# Part B. Candidates to cut

## B1. The size of the bands

Own cards in each band, by script. A deck's shared cards are not in these figures.

| Band | Commerce today | Commerce after the rulings | Dominion | Expansionist | Devotion | Scientific | Magisterial | Drafts in the band |
|---|---|---|---|---|---|---|---|---|
| 0 | 15 | **17** | 10 | 11 | 8 | 9 | 8 | about 4 |
| 1 | 19 | **23** | 20 | 18 | 18 | 19 | 17 | about 6 |
| 2 | 20 | **39** | 26 | 23 | 22 | 21 | 23 | about 8 |
| 3 | 23 | **39** | 19 | 22 | 22 | 14 | 12 | about 8 |
| 4 | 8 | **8** | 13 | 7 | 7 | 5 | 12 | the rest of the game |

- **The drafts.** A band opens at a count of drafts: band 1 at 4, band 2 at 10, band 3 at 18 and band 4 at 26 (the card-design skill, from `docs/flags.md`).
- **The hand.** A hand has three cards. One comes from each of the seat's two decks, and the third rotates: a generic card, a shared card, a generic card, then a card of either deck (`src/sim/statecraft/draft.ts`). So a seat sees one of Commerce's own cards in each hand, and a second in about one hand of eight.
- **What a seat sees.** In band 2 that is about 9 own cards. Today that is 9 of 20. After the rulings it is 9 of 39. A player who starts a build in band 2 has a small chance to see its second card.
- **Shared cards do not make this worse.** They come in the third position of one hand in four, from their own bag. So Part B cuts Commerce's own cards only. B5 has a short note on the shared cards.

## B2. The recommended set

Fourteen cuts and four moves. Every cut is an old card. None was approved or ruled "keep as is" in the last two rounds.

| # | Card | Text | Why it can go | What the deck loses |
|---|---|---|---|---|
| C1 | **The Provision Trade**, band 0 | Improved bonus resources gain +1 food and +1 production. | A flat standing yield with no build. It pays production. | Nothing that a build reads. |
| C2 | **The Potters' Quarter**, band 0 | The hexes beside your capital gain +1 production and +1 science. | A flat standing yield with no build. It pays production. | A small early science source. |
| C3 | **The Mineral Trade**, band 0 | Mines and quarries gain +2 gold. | A flat standing yield. No Commerce build reads mines. | Early gold from hills. Salt Tithes and Market Day still open with gold. |
| C4 | **Provisioning Contracts**, band 1 | Domestic routes grant their destination +2 food and +2 production, doubled if the destination holds a garrison. | It pays food and production, and its condition has two facts (a domestic route, and a garrison). | The first card of the domestic routes. See the note on domestic routes. |
| C5 | **The Grain Banks**, band 1 | When a town with a Granary grows, gain 15 gold. | No build wants it. It reads the Granary and growth, which are Expansionist's. | Nothing that a build reads. |
| C6 | **The Factors' Houses**, band 2 | Each town holding your trading post, at home or abroad, gives you +2 gold and +4 culture. | Three cards pay a flat sum for each post. The ruled base pay of a post now does this job, and The Far Factories and The Feitorias read the place. | A plain counter of posts. The Doctrine The Sogdian Colonies still pays for each post town. |
| C7 | **The Home Market**, band 2 | Towns that receive two domestic routes gain +30% food and production. | It pays food and production, and it asks for two domestic routes into one town. | A place card for domestic routes. |
| C8 | **The Bonded Warehouses**, band 2 | Hexes on or beside a customs house gain +2 production and +2 gold. | Two cards with one job. The Weigh House and The Entrepôt already pay on and beside a customs house. It pays production. | One of three customs house cards. |
| C9 | **Numidian Cavalry**, band 2 | Unlocks Numidian Cavalry: a Horseman with +1 strength for each luxury you hold. | A one-card theme. No other card reads its unit. | The only bridge from luxuries to the army. |
| C10 | **Corner the Market**, band 2 | Goal: hold three copies of one luxury. Reward: +2 happiness for each different luxury you hold. | Band 2 holds five goals. The Staple Right now pays for every spare copy, so the goal of three copies has less to add. | One goal for spare luxuries. |
| C11 | **Commission: The Stipendium**, band 3 | Goal: make 200 gold each turn. Reward: your units gain +1 strength for every 75 gold you make each turn, at most +8. | Three cards turn money into strength. This one has a cap, and The Muster Rolls and The Campaign Chest do not. | A goal on gold income. |
| C12 | **The Grain Barges**, band 3 | Your domestic trade routes pay their destination +1 food and +1 production for every three citizens of their origin. | It pays food and production from domestic routes. | A domestic route card. |
| C13 | **The Chartered Metropolis**, band 3 | Towns that send three trade routes gain +50% food, production and culture. | It pays food, production and culture, and it asks one town to send three routes. That works against a seat that spreads its posts. | The only card that rewards many routes from one town. |
| C14 | **The World's Exchange**, band 4 | +20% to Great Work points sent by your towns per empire you trade with. | A flat counter of partners in band 4, with no link to a build. | A source of Great Work points for a seat with many partners. |

Moves:

| # | Card | Text | From | To | Why |
|---|---|---|---|---|---|
| M1 | **The Bastides** | Towns you found start with a Market. | band 2 | band 1 | The Founders' Stores (towns you found start with a Granary) is in band 1, and settlers are an early act. |
| M2 | **The Deposit Banks** | Gold buildings provide +1 gold for every 200 gold in your treasury. | band 3 | band 4 | It needs many gold buildings and a large treasury. Both come late. |
| M3 | **The Campaign Chest** | Military units you bought gain +1 strength for every 400 gold in your treasury. | band 3 | band 4 | It needs a large treasury and a bought army. |
| M4 | **The Most Favoured Nation** | Your trading posts in the towns of an empire you have a deal with pay twice. | band 3 | band 4 | It needs posts abroad and deals with several empires. |

Band sizes with the recommended set:

| Band | After the rulings | Cuts | Moves | Recommended set |
|---|---|---|---|---|
| 0 | 17 | -3 | +0 | **14** |
| 1 | 23 | -2 | +1 | **22** |
| 2 | 39 | -5 | -1 | **33** |
| 3 | 39 | -3 | -3 | **33** |
| 4 | 8 | -1 | +3 | **10** |
| All (with band 5) | 127 | -14 | 0 | **113** |

**A note on domestic routes.** C4, C7, C12 and C13 are four of the five cards for routes between your own towns. Each pays food and production, which the user doubts for Commerce. With them gone, **The Return Leg** ("Your trade routes between your own towns also pay their origin everything they pay their destination.") is the one card left, and it is a rare. Domestic routes still make posts at home, which every post card counts. If the user wants domestic routes as a way to play, keep C7 and C13 and cut only C4 and C12.

## B3. The deeper set

Twelve more cuts, if the user wants the bands tighter. Six of them were approved on 2026-12-13. I list those because the deck has two or three cards for one job there, and the user may choose which one stays.

| # | Card | Text | Why it can go | What the deck loses |
|---|---|---|---|---|
| C15 | **Travellers' Letters**, band 0 | Your capital gains +2 science and +2 culture for each empire you have met. | Two cards with one job: The Proxenoi pays at the meeting, and this card pays for the same empires each turn. | A standing reward for contact. |
| C16 | **The Pathfinders' Company**, band 0 | Scouts gain +1 sight and +1 movement. | With C15 it ends exploring as a theme of four cards and leaves two openers. | Faster scouting. |
| C17 | **Financed Industry**, band 1 | Towns gain production equal to 20% of their gold. | It turns gold into production, which the user doubts for Commerce. | A rare converter. It is strong, so I list it in the deeper set only. |
| C18 | **The Strongbox**, band 1 | Gains +1 science and +1 culture each time you buy something with gold or faith, up to +15. | Two cards with one job: The Votive Accounts (shared with Devotion) also grows with each purchase. This one has a cap. | The Commerce-only grower for buying. |
| C19 | **The Paymasters**, band 2 | Buying a military unit grants its town +3 gold and +3 culture for 10 turns. Stacks. | The same shape as Private Patronage, for a side theme. Approved on 2026-12-13. | The moment card of the bought army. |
| C20 | **The Money Changers' Bridge**, band 2 | Gold buildings in a town that works a customs house give +2 renown toward great merchants and +2 gold. | Its condition is narrow: gold buildings in a town that also works a customs house. Approved on 2026-12-13. | One bridge from gold buildings to the great merchant. The Patrons' Quarter and the charters still join them. |
| C21 | **The Consulate of the Sea**, band 2 | A town of yours that sends a sea route gains +2 gold on each water hex it works. | The sea has sixteen cards of its own after the rulings. This one pays a small sum by a rule that needs explaining. Approved on 2026-12-13. | The card that reads the origin of a sea route. |
| C22 | **The Old Vines**, band 2 | A work on a luxury that has stood 30 turns gains +2 gold and +2 culture. | The plainest of the five cards on the luxury hex. Approved on 2026-12-13. | The reward for old estates. |
| C23 | **The Wooden Walls**, band 3 | Your ships gain +4 strength and +1 movement. | War at sea is three cards. Cut them together or keep them together. | Stronger ships. |
| C24 | **The Prize Courts**, band 3 | Sinking a ship grants four turns of your gold income. | See C23. Approved on 2026-12-13. | Gold from a war at sea. |
| C25 | **The Lombard Bankers**, band 3 | Each customs house gains +1 gold for every 100 gold in your treasury. | The same shape as The Deposit Banks: a count multiplied by the treasury. Approved on 2026-12-13. | The bridge from the treasury to the customs house. |
| C26 | **The Scholars' Roads**, band 3 | Your routes pay twice their science and culture. | Three cards double a route. The Treasure Fleet and The Flanders Galleys read the sea and the post, and this one reads nothing. | The doubler for routes on land. |

Band sizes with both sets: 12, 20, 29, 29 and 10. That is 101 cards with band 5.

## B4. The thin themes

- **Exploring: keep it as an opening.** It is five cards, all in band 0: The Periplus (as ruled: the capital gains science and culture for hexes revealed), The Amber Road (new: a discovery grants 30 gold and 15 culture), The Proxenoi (new: meeting an empire grants 40 gold and 20 culture), Travellers' Letters ("Your capital gains +2 science and +2 culture for each empire you have met.") and The Pathfinders' Company ("Scouts gain +1 sight and +1 movement."). It is not a build and it has no payoff. It earns its place because it finds the towns that posts go to. Three cards are enough for that, so C15 and C16 are in the deeper set.
- **The bought army: keep it as a side theme of four own cards.** After C9 and C11 it has The Ten Thousand ("Military units you buy with gold start as Veterans."), The Muster Rolls ("Your units gain +1 strength for every five military units you have bought this game."), The Paymasters ("Buying a military unit grants its town +3 gold and +3 culture for 10 turns. Stacks.") and The Campaign Chest ("Military units you bought gain +1 strength for every 400 gold in your treasury."), and the shared cards with Dominion. That is a real path for a rich seat at war. I would not cut the theme.
- **Deals: keep it.** After C14 it has five cards: Export Guilds ("Each luxury you lend to another empire in a deal gives your capital +4 culture and +2 production."), Commission: The Trade Mission ("Goal: trade with two empires at once. Reward: a great merchant."), Commission: The Great Embassy ("Goal: lend three luxuries at once. Reward: a great merchant."), The Reciprocal Tariff ("A luxury you receive in a deal counts as two for your cards.") and The World's Fair ("Goal: trade with four empires. Reward: your trade routes to other empires pay twice as much."). The user named The Reciprocal Tariff as the model of synergy. Deals are also what The Most Favoured Nation and The Pepper Sacks read.

## B5. Shared cards

Commerce shares 28 cards with the other five decks. They do not fill Commerce's own bands, so I propose no cut for tightness. Two of them pull against the user's rule that Commerce does not pay production, and the user may want them to leave Commerce and stay in Dominion:

- **The Army Contractors** (band 2, shared with Dominion): "Buying a military unit grants its town production equal to a quarter of the gold paid."
- **The Standing Army** (band 1, shared with Dominion): "Garrisoned units cost no upkeep." This one pays no production, but no Commerce build reads a garrison.

## B6. Each build after the recommended cuts

| Build | Supply | Act or place | Multiplier | Payoff |
|---|---|---|---|---|
| Trading posts | The First Caravan (a caravan and a route), The Caravan Masters (a route for every three posts), The Cinque Ports (the Wharf gives a route), The Bastides (a Market gives a route) | The Common Road and Houses of Account (a lump at each post), The Far Factories (distance), The Exchange (which empire), The Feitorias (the size of the town), The Capitulations (the luxury of the town) | The Fondaco (the post in its town pays twice), The Most Favoured Nation (posts in a deal partner's towns pay twice) | The Free Ports (posts give 50% more, doubled in coastal towns), The Return Leg (rare) |
| Luxuries | The Estate Lands (claims the hexes beside), The Capitulations, the map | Salt Tithes and The Pepper Sacks (at the improving), The Tenant Farms (the hexes beside), The Entrepôt (a customs house beside), The Putting-Out Houses (the town's gold buildings), The Champagne Fairs (a rite) | The Latifundia (improved luxury hexes pay twice), The Spice Exchange, The Reciprocal Tariff | The Monopoly (rare), Commission: The Alum of Tolfa, The Casa da Índia (rare, band 4) |
| The sea | The Slipways (ports and ships faster), The Salt Pans (a placed work), The Sea Lords (one ring further) | The Consulate of the Sea (the origin of a sea route), The Garum Works (three boats in one town), The Flanders Galleys (a sea route to a post town) | The Stato da Mar (water hexes pay twice), The Treasure Fleet (sea routes pay twice) | The Port Roads (rare), Commission: The Spice Fleet, Commission: The Harbour League |
| The treasury | Letters of Credit and The Great Loan (a lump on draft), The Forced Loan (a citizen for gold) | The Aerarium (hold 300 gold), The Nest Egg and The Bank of Saint George (culture and science for gold held), The Lombard Bankers (the customs house) | The Gold Florin (the treasury counts twice) | The Strongroom (a great merchant at 1,500 gold), The Money Lenders (interest, band 4) |
| Gold buildings | The Bastides, the charters (Mint, Goldsmiths', Planters', the Fondaco, the Wharf), the Harbour ruling | The Rialto (three in one town), The Wool Towns (the destination of a route), The Money Changers' Bridge (a customs house town), Market Day (a rite) | The Arte di Calimala (gold buildings count twice) | The Arte del Cambio (+1% gold and science for each), The Deposit Banks, Commission: The Hanse Towns |
| Buying | The Open Market (gold buys 25% more), The Kontor (a citizen for buying power) | Private Patronage and Civic Receipts (at the purchase, in the town), The Cloth Halls (each bought building) | The Double Entry (cards that pay on a purchase pay twice) | Names in Stone, Bought and Paid For, A Guild Commission |
| The great merchant | Houses of Account, The Merchant Consuls (choose one on draft), the commissions that grant one | The customs house: The Weigh House, The Entrepôt, The Lombard Bankers | The Company of the Staple (merchants act twice) | Commission: The Customs Houses, A Court of Merchants, Merchant Princes |

Every build keeps all four parts with the recommended set. The texts of the cards in this table are in A2.

## What I could not check

- **No cut is measured.** I did not run bot games, so "no build wants it" is my reading of the card texts and the deck map.
- **How many own cards a seat sees** is my arithmetic from the hand's rule in `draft.ts`. I did not count hands in a real game.
- **The chair types and starred rarities of new cards** are my choices.
- **Market before Currency.** M1 moves The Bastides to band 1. I did not check which technology opens the Market, so a town founded early might get a building its owner cannot build yet. The Founders' Stores has the same case with the Granary.
- **The Alms Box** is the one place I found that reads the food category by name. I searched `data/` only, not the code.

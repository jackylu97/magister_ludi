# Commerce: third pass

Date: 2026-12-13. The request is in `docs/flags.md`, "Commerce ideas: the user's comments (2026-12-13)". This page is design only. Nothing is built.

The user: "Could you do another pass with my determinations, i want a satisfying payoff and synergies between the themes, \"a luxury you receive in a deal counts as two for your cards\" is a great example of synergy."

## Summary

- **Part 1** lists the deck as it stands after three rounds of rulings, one table for each theme.
- **Part 2** answers the two section comments. Luxuries get six cards that stack on the hex. Gold buildings get five cards that pay for each building.
- **Part 3** adds eight bridge cards between themes, and a grid of every pair.
- **Part 4** names the top of each build.
- **Part 5** settles the open items: the coastal card, three names, the charter, the rite paid in gold.
- **Part 6** shows three councils for each of two games.
- **19 new proposals, N1 to N19.** Each has a size: card only, small shape, or rule or screen.
- **Three facts changed my view:**
  - The doubler that the user asks for exists. **The Latifundia** (band 3, uncommon) reads "Improved luxury hexes pay twice their yields." The luxury hex is weak because few cards put yields on it, not because the doubler is missing.
  - The approved L3 takes the hex yields of **The Emporia** away. That pulls against the user's comment. N1 is a fix.
  - After the rulings, **The Arte di Calimala** (approved: "Your gold buildings count twice for your cards.") doubles two live cards and three approved cards. My earlier figure of seven counters is no longer true. Part 2 has the list.
- Existing names and "Today" texts are checked by script against `data/decks/*.json`. Each new name is checked free in `data/`.

Rules that every proposal keeps: one effect, no cap, no production, no plain penalty, no "costs X% less", no new button.

## Part 1. The deck as it stands

"Today" is the live text. "Now" is the ruled text. A row marked **new** has no data row yet. A row marked "stays" does not change.

### Trading posts and routes

Base rules, as ruled:

- A post is established after 10 turns, or after the time the caravan needs to pave the road, whichever is longer.
- An established post pays +1 gold a turn, plus half of what a city connection between the two towns would pay.
- A post shows as an element over its town. The hover says if the town has a post, or the turns left, and the gold the post supplies.
- A notice tells the player when a post is established.

| Card | Today | Now |
|---|---|---|
| **The Common Road**, band 2, common | Your foreign routes give +3 gold, +3 science and +3 culture. | Establishing a trading post grants science and culture equal to four turns of your gold income. |
| **Houses of Account**, band 2, common | Gold buildings provide +2 renown. | Establishing a trading post grants 40 renown toward great merchants. |
| **The Caravan Masters**, band 2, uncommon, **new** | none | Room for one more trade route for every three towns that hold your trading post. |
| **The distance card**, band 2, **new** (name in Part 5) | none | Each trading post gives +1 gold and +1 culture for every 10 hexes between it and your capital. |
| **The Exchange**, band 2, uncommon | +5% science and culture for each empire you trade with. | +5% science and culture for each other empire that holds one of your trading posts. |
| **The Treaty Ports**, band 2, uncommon | +8% production for each empire you trade with, at most +40%. | Your towns that send a trade route to another empire gain +25% production. |
| **The Free Ports**, band 3, common | Towns with a Harbour gain +20% production and culture. | Your trading posts give 50% more yields, doubled in coastal towns. |
| **The Capitulations**, band 3, uncommon | Each foreign town with your trading post lends you a luxury you lack. | The same text, dealt in band 2. The luxuries it lends count as loaned, so you cannot lend them in a deal. |
| **The Tea Horse Road**, band 2, common | Your trade routes give +1 gold and +1 culture for every six hexes they travel. | Stays. |
| **The First Caravan**, band 0, uncommon | On draft: gain a caravan, and room for one more trade route. | Stays. |
| **The Factors' Houses**, band 2, common | Each town holding your trading post, at home or abroad, gives you +2 gold and +4 culture. | Stays. |
| **The Feitorias**, band 3, uncommon | Each town holding your trading post gives you +1 science and +1 culture for every two of its citizens. | Stays. |
| **The Return Leg**, band 3, rare | Your trade routes between your own towns also pay their origin everything they pay their destination. | Stays. |

### Luxuries

| Card | Today | Now |
|---|---|---|
| **The Estate Lands**, band 1, common | Hexes beside an improved luxury gain +1 food and +1 gold. | Improving a luxury hex claims the unowned hexes beside it. |
| **Salt Tithes**, band 0, common (L2) | +3 gold for each different luxury you have improved. | Improving a luxury hex grants its town +3 gold and +3 culture for 20 turns. Stacks. |
| **The Emporia**, band 0, common (L3) | Improved luxury hexes gain +1 food and +1 production. | A town that works an improved luxury gains +1 gold and +1 culture for each different luxury you hold. See N1. |
| **The Staple Right**, band 1, common | Gain +4 gold and +3 culture for each luxury you hold two or more copies of. | Gain +4 gold and +3 culture for every duplicate luxury you hold. The second yield is read as culture, to confirm. |
| **The Spice Exchange**, band 2, rare (L5) | Every city gains +2% science and +2% culture for each different luxury you hold. | The same, doubled for each luxury that only you hold. |
| **The Tiraz**, band 2, uncommon | Every town gains +1 production for each different luxury you hold. | Goal: hold five different luxuries. Reward: every town gains +1 production for each different luxury you hold. |
| **Commission: The Alum of Tolfa**, band 3, **new** (L6) | none | Goal: hold a luxury that no other empire holds. Reward: a great merchant, and that luxury counts as two for your cards. |
| **The Pepper Sacks**, band 1, **new** (L7) | none | Gains +1 gold and +1 culture each time you improve a luxury hex or receive a luxury in a deal. |
| **The Champagne Fairs**, band 2, **new** (L12) | none | Opens the Fair, a rite paid in gold: for ten turns its town gains +2 gold and +2 culture for each different luxury you hold. |
| The goods list (L10), a screen | none | In the Caravans screen, one row for each luxury: copies held, lent and borrowed, the town that works each copy, and the empires that hold it. |
| **The Dye Works**, band 1, common | Improved luxury hexes gain +2 culture. | Stays. |
| **The Country Fair**, band 0, common, shared with Expansionist | Luxury resources gain +1 gold. | Stays. |
| **The Palace Stores**, band 0, rare | Your capital gains +2 production and +2 culture for each different luxury you hold. | Stays. |
| **The Latifundia**, band 3, uncommon | Improved luxury hexes pay twice their yields. | Stays. |
| **The Monopoly**, band 3, rare | For each luxury that only you hold, every town gains +5 gold and +3 culture. | Stays. |
| **Corner the Market**, band 2, uncommon | Goal: hold three copies of one luxury. Reward: +2 happiness for each different luxury you hold. | Stays. |
| **The Casa da Índia**, band 4, rare | Your cards count every copy of a luxury you hold. Extra copies pay the luxury's yields but give no extra innate happiness. | Stays. |

### The sea

| Card | Today | Now |
|---|---|---|
| **The Salt Pans**, band 1, common | Water hexes gain +1 food and +1 production in towns with a Lighthouse. | Workers may build one salt pan in each coastal town, on flat land beside the sea: +2 food, and +2 gold for each water hex beside it. |
| **The Garum Works**, band 1, uncommon (S8) | +1 happiness for each fishing boat in your borders. | +1 happiness for each fishing boat in your borders, and +3 gold in each town that works three or more. |
| **The Consulate of the Sea**, band 2, **new** (S3) | none | A town of yours that sends a sea route gains +2 gold on each water hex it works. |
| **The Cinque Ports**, band 2, **new** (S4) | none | A charter. See Part 5. |
| **Commission: The Spice Fleet**, band 3, **new** (S5) | none | Goal: run four sea routes at once. Reward: eight turns of your gold income, and your sea routes cannot be plundered. |
| **The Prize Courts**, band 3, **new** (S6) | none | Sinking a ship grants four turns of your gold income. |
| **The Flanders Galleys**, band 3, **new** (S11) | none | A sea route to a town that holds your trading post pays twice. |
| **The sea route card**, band 3, **new** (from S2; name in Part 5) | none | Your sea routes pay twice their gold and culture. |
| **The coastal card**, band 3, **new** (the user's rule for S7; Part 5) | none | Towns connected by road to a coastal town count as coastal. Your coastal towns gain +2 gold and +2 culture. |
| **The Fishing Fleets**, band 0, common | Fishing boats gain +1 production and +1 faith. | Stays. |
| **The Herring Fleets**, band 3, uncommon | Coast hexes gain +2 culture and +1 production. | Stays. |
| **The Sea Lords**, band 2, rare | Coastal towns work water hexes one ring further out. | Stays. |
| **The Stato da Mar**, band 3, uncommon | Water hexes pay twice their yields. | Stays. |
| **Commission: The Harbour League**, band 3, uncommon | Goal: hold five towns with a Harbour. Reward: water hexes gain +1 science and +1 culture. | Stays. |

### The treasury

| Card | Today | Now |
|---|---|---|
| **The Nest Egg**, band 0, common | Your capital gains +1 culture for every 4 gold you make each turn. | Your capital gains +1 culture for every 40 gold in your treasury. |
| **The Aerarium**, band 1, **new** (T2) | none | +2 happiness, doubled while your treasury holds 300 gold or more. |
| **The Forced Loan**, band 2, **new** (T5) | none | Your capital may spend a citizen for eight turns of your gold income. |
| **The Bank of Saint George**, band 3, **new** (T3) | none | Your empire gains +1 science for every 40 gold in your treasury. |
| **The Gold Florin**, band 3, **new** (T6) | none | Your treasury counts as twice its size for your cards. |
| **The Lombard Bankers**, band 3, **new** (T10) | none | Each customs house gains +1 gold for every 100 gold in your treasury. |
| The reserve line (T1), in the interface | none | The hover on the gold chip lists what each seated card pays at the present treasury, and the next figure at which a card pays more. |
| **The Strongroom**, band 3, uncommon | Goal: hold 1,500 gold. Reward: a great merchant, and culture equal to a fifth of your treasury. | Stays. |
| **The Money Lenders**, band 4, rare | Earn interest equal to 4% of your treasury each turn, with no cap. | Stays. |

### Gold buildings and buying

A gold building is a building of the gold category: the Market, the Lighthouse, the Bazaar, the Caravanserai, the Bank, the Bourse, and the buildings that charters open.

| Card | Today | Now |
|---|---|---|
| **The Cloth Halls**, band 3, common | Gold buildings provide +3 production. | Purchased buildings give +1 science and +1 culture. |
| **Private Patronage**, band 2, uncommon | Towns gain +25% gold. | Purchasing a building grants +3 gold and +3 science in that city for 10 turns. Stacks. |
| **Market Day**, band 0, common (G12) | Your capital gains +1 gold for every citizen. | Towns with a Market may hold a market day, a rite paid in gold: for ten turns the town gains +1 gold for every citizen. |
| **The Rialto**, band 3, **new** (G2) | none | Towns with three or more gold buildings gain +25% gold and +25% science. |
| **The Wool Towns**, band 2, **new** (G3) | none | Your trade routes pay +2 gold for each gold building in their destination. |
| **The Bastides**, band 2, **new** (G4) | none | Towns you found start with a Market. |
| **The Arte di Calimala**, band 3, rare, **new** (G6) | none | Your gold buildings count twice for your cards. |
| **The Fondaco**, band 2, **new** (G7) | none | Unlocks the Fondaco, a building you buy with gold: +2 gold, and the trading post in its town pays twice. |
| **Commission: The Hanse Towns**, band 2, **new** (G8) | none | Goal: hold a Market in six towns. Reward: a great merchant, and each Market gives +2 culture. |
| **The Money Changers' Bridge**, band 2, **new** (G9) | none | Gold buildings in a town that works a customs house give +2 renown toward great merchants and +2 gold. |
| A seal on a bought building, in the city panel | none | Approved. |
| **Commercial Education**, band 1, common | Gold buildings provide +3 science. | Stays. |
| **The Market Writ**, band 1, uncommon | +2 happiness and +1 authority for every two Markets in your empire. | Stays. |
| **The Planters' Charter**, band 1, uncommon | Unlocks the Plantation House, a building you buy with gold. The building gives +2 food and +2 gold on each plantation its town works. | Stays. |
| **The Mint Charter**, band 2, uncommon | Unlocks the Coinworks. It gives +2 gold and +1 merchant renown a turn. Its town gains culture equal to 10% of its gold. | Stays. |
| **The Goldsmiths' Charter**, band 3, uncommon | Unlocks the Gilded Hall, a building you buy with gold. It gives +6 gold, +2 culture and +1 merchant renown a turn. | Stays. |
| **The Double Entry**, band 4, rare | Cards that pay when you buy something pay twice. | Stays. |

### The bought army

| Card | Today | Now |
|---|---|---|
| **The Muster Rolls**, band 2, **new** (A2) | none | Your units gain +1 strength for every five military units you have bought this game. |
| **The Paymasters**, band 2, **new** (A3) | none | Buying a military unit grants its town +3 gold and +3 culture for 10 turns. Stacks. |
| **The Ten Thousand**, band 1, uncommon | Military units you buy with gold start as Veterans. | Stays. |
| **Professional Soldiers**, band 3, uncommon, shared with Dominion | Units you purchase gain +3 combat strength. | Stays. |
| **Mercenary Contracts**, band 3, uncommon, shared with Dominion | Military units you buy cost no upkeep for twenty turns. | Stays. |

### Deals with other empires

| Card | Today | Now |
|---|---|---|
| **The Reciprocal Tariff**, band 3, **new** (D2) | none | A luxury you receive in a deal counts as two for your cards. |
| **Commission: The Great Embassy**, band 2, **new** (D4) | none | Goal: lend three luxuries at once. Reward: a great merchant. |
| A deals tab in the Caravans screen (D5, as ruled) | none | Active deals show in a tab of their own. The chart draws no lines for them. |
| **Export Guilds**, band 1, uncommon | Each luxury you lend to another empire in a deal gives your capital +4 culture and +2 production. | Stays. |
| **Commission: The Trade Mission**, band 1, uncommon | Goal: trade with two empires at once. Reward: a great merchant. | Stays. |
| **The World's Fair**, band 4, rare | Goal: trade with four empires. Reward: your trade routes to other empires pay twice as much. | Stays. |

### Exploring

| Card | Today | Now |
|---|---|---|
| **The Periplus**, band 0, uncommon | Coastal towns gain +1 science and +1 culture. | Your capital gains +1 science and +1 culture for every 150 hexes you have revealed. |
| **The Amber Road**, band 0, **new** (E1) | none | Claiming a discovery grants 30 gold and 15 culture. |
| **The Proxenoi**, band 0, **new** (E2) | none | Meeting an empire grants 40 gold and 20 culture. |
| **The Pathfinders' Company**, band 0, uncommon | Scouts gain +1 sight and +1 movement. | Stays. |
| **Travellers' Letters**, band 0, common | Your capital gains +2 science and +2 culture for each empire you have met. | Stays. |

## Part 2. The two section comments

### Luxuries: cards that stack on the land

The user: "the deck is missing cards that improve the tile yields on luxuries. I like how great people works actively improve the land, could we add more synergies that are stackable on the land? ... the luxury deck also lacks payoff ... Maybe on card could read \"double the yields on tiles holding an improved luxury resource\""

**What sits on a luxury hex after the rulings.**

- The work itself. A plantation gives +2 gold, and more with later technologies.
- **The Country Fair**: +1 gold.
- **The Dye Works**: +2 culture.
- **The Planters' Charter**: its building gives +2 food and +2 gold on each plantation the town works.
- **The Provincial Fair** (shared with Expansionist): "Towns with a Market gain +2 gold on plantations, camps and pastures."
- The approved L3 removes the +1 food and +1 production of **The Emporia**. The approved change to **The Estate Lands** removes its yields on the hexes beside.
- So **The Latifundia**, the doubler, has less to double than it has today.

**Does L3 pull the wrong way?** Yes. It moves pay from the hex to the town, and the user now asks for pay on the hex. N1 is the fix: keep both.

| # | Proposal | Text | What it stacks on | Size |
|---|---|---|---|---|
| N1 | Keep **The Emporia** on the hex, without production. Put the L3 text on a new card, **The Mercers' Company**, band 1, common. | The Emporia, today: "Improved luxury hexes gain +1 food and +1 production." Proposed: "Improved luxury hexes gain +2 food." The Mercers' Company: "A town that works an improved luxury gains +1 gold and +1 culture for each different luxury you hold." | The hex. Food makes the hex worth a citizen in any town. | card only |
| N2 | New card: **The Tenant Farms**, band 1, uncommon. | "An improved luxury hex gains +1 gold for each improved hex beside it." | The hexes beside it. The Estate Lands claims those hexes, and workers improve them. Up to +6 gold on one hex. | card only (the shape of **The Weigh House**) |
| N3 | New card: **The Old Vines**, band 2, common. | "A work on a luxury that has stood 30 turns gains +2 gold and +2 culture." | The age of the work. It rewards early estates, and a pillaged hex starts again. | card only (the game stamps the turn a work went up) |
| N4 | New card: **The Putting-Out Houses**, band 2, uncommon. | "Improved luxury hexes gain +1 science for each gold building in their town." | The town's buildings. A bridge from luxuries to gold buildings. | card only (the shape of **The Patrons' Quarter**) |
| N5 | New card: **The Entrepôt**, band 2, uncommon. | "Improved luxury hexes beside a customs house gain +3 gold and +2 culture." | A great merchant's work. The player places the customs house among the estates. | card only |
| N6 | New card: **The Company Estates**, band 3, rare. | "Your towns work their improved luxury hexes without a citizen." | The payoff. Every stacked hex pays for free, and the citizens go to other hexes. | rule or screen (a hex that pays with no citizen is new in the citizen rules) |

- **The doubler.** I propose no new doubler. The Latifundia is the card the user describes. With N1 to N5 seated it has a real hex to double. If the user wants it as a rare, it can move from uncommon to rare with no other change. I would leave it uncommon, so that more games see it.
- **A worked example.** A plantation in a town with three gold buildings and a customs house beside it, four improved hexes around it, and 30 turns of age. With The Country Fair, The Dye Works and N1 to N5 the hex pays about 2 food, 12 gold, 4 culture and 3 science. The Latifundia doubles that. N6 makes it free of a citizen. That is hard to assemble, and it is the size of an Academy with its cards.
- **Production.** None of the six pays production.

### Gold buildings: cards that pay for each building

The user: "we need payoff cards that give yields to gold buildings, or scale based on the number of gold buildings, to better support the card that counts gold buildings twice"

**What The Arte di Calimala doubles, checked against the data and the rulings.**

| Card | Text | Doubled? |
|---|---|---|
| **Commercial Education** | Gold buildings provide +3 science. | Yes. |
| **The Patrons' Quarter**, shared with Magisterial | Great-person works gain +2 production and +2 culture for each gold building in their town. | Yes. |
| The Wool Towns (approved) | Your trade routes pay +2 gold for each gold building in their destination. | Yes, for a destination that you own. |
| The Money Changers' Bridge (approved) | Gold buildings in a customs house town give +2 renown and +2 gold. | Yes. |
| The Rialto (approved) | Towns with three or more gold buildings gain +25% gold and +25% science. | In part. Two buildings reach the line of three. |
| **The Market Writ** | +2 happiness and +1 authority for every two Markets in your empire. | Only if a card that names Markets counts as a card that counts gold buildings. I recommend yes. To confirm. |
| Commission: The Hanse Towns (approved) | The reward: each Market gives +2 culture. | The same question. The goal counts towns, so it is not doubled. |
| **Houses of Account** | Now: a post grants 40 merchant renown. | No. The ruled text no longer counts gold buildings. |
| **The Cloth Halls** | Now: purchased buildings give +1 science and +1 culture. | No. It counts purchased buildings. |
| **The Market Halls** | Towns with a Market or a Lighthouse gain +1 food and +1 production, plus +1 food and +1 production for every three citizens. | No. It asks if the town has one. |
| The Doctrine **The Flying Money** | In towns with a gold building, your gold buys 25% more when buying units and buildings. Your other towns cannot buy them with gold. | No. It asks if the town has one. |

So the rare doubles two live cards and two or three approved cards. It needs more.

| # | Proposal | Text | Why | Size |
|---|---|---|---|---|
| N7 | New card: **The Livery Halls**, band 2, common. | "Gold buildings provide +2 culture." | The plain counter in culture, beside Commercial Education in science. | card only |
| N8 | New card: **The Arte del Cambio**, band 3, uncommon. | "Every town gains +1% gold and +1% science for each gold building you hold." | It grows with the count in the whole empire. Fifteen buildings give +15%, and the rare makes it +30%. | card only |
| N9 | New card: **The Steelyard**, band 2, uncommon. | "Your Harbours count as gold buildings for your cards." | A bridge from the sea, in the form of The Reciprocal Tariff. The Lighthouse is a gold building already. | small shape |
| N10 | New card: **The Deposit Banks**, band 3, uncommon. | "Gold buildings provide +1 gold for every 200 gold in your treasury." | A bridge from the treasury. The Arte di Calimala and The Gold Florin each double it. | small shape (the shape of The Lombard Bankers) |
| N11 | New card: **The Arsenal Contracts**, band 2, uncommon. | "In each town, your gold buys 10% more military units for each gold building there." | A bridge to the bought army. A market town becomes the place where the army is hired. | small shape |

- N4 (science on luxury hexes for each gold building in the town) is a sixth card that the rare doubles.
- With N4 and N7 to N11, The Arte di Calimala doubles ten or eleven cards.

## Part 3. Synergy between the themes

The model is The Reciprocal Tariff: one theme's object counts for another theme's cards.

| # | Pair | Proposal | Text | Size |
|---|---|---|---|---|
| N12 | Luxuries and the sea | New card: **The Export Quays**, band 2, common. | "Improved luxury hexes in coastal towns gain +2 gold and +1 science." | card only |
| N13 | Posts and luxuries | New card: **The Silk Caravans**, band 3, uncommon. | "Your trade routes pay +1 gold and +1 culture for each different luxury you hold." | card only |
| N14 | Posts and the treasury | New card: **The Bills of Exchange**, band 2, uncommon. | "Establishing a trading post grants gold equal to a tenth of your treasury." | small shape (a grant from the treasury exists for commissions only) |
| N15 | Deals and posts | New card: **The Most Favoured Nation**, band 3, uncommon. | "Your trading posts in the towns of an empire you have a deal with pay twice." | small shape (the shape of The Free Ports) |
| N16 | Luxuries and the treasury | New card: **The Jewel House**, band 2, uncommon. | "Each different luxury you hold counts as 100 gold in your treasury for your cards." | small shape (shared with The Gold Florin) |
| N17 | The sea and the treasury | New card: **The Sea Loans**, band 2, common. | "Each sea route you run counts as 150 gold in your treasury for your cards." | small shape (the same as N16) |
| N18 | The sea and the great merchant | New card: **The Customs Quay**, band 3, uncommon. | "A customs house in a coastal town pays twice its yields." | card only |
| N19 | The bought army and the treasury | New card: **The Campaign Chest**, band 3, uncommon. | "Military units you bought gain +1 strength for every 400 gold in your treasury." | small shape |

Notes:

- N16 and N17 add to the treasury only for standing cards, such as The Nest Egg, The Aerarium, The Bank of Saint George, The Lombard Bankers and **The Money Lenders** (interest of 4%). They do not add real gold, and I would not count them for the goal of **The Strongroom**. The reserve line (T1) shows the figure.
- N19 gives the player a real choice: gold spent on a new unit makes the units already bought weaker.
- N12 and N18 read "coastal", so the coastal card (Part 5) widens both.

### The grid of pairs

Each cell names the cards on the pair. Approved cards are in plain text, cards that exist are marked (live), and new proposals carry their number. A dash means no card, and I leave it so.

| | Luxuries | The sea | The treasury | Gold buildings | Bought army | Deals | Great merchant |
|---|---|---|---|---|---|---|---|
| **Posts and routes** | The Capitulations (live, band 2); N13 | The Free Ports; The Flanders Galleys; The Consulate of the Sea; the sea route card | N14 | The Fondaco; The Wool Towns; The Bastides | - | The Exchange; N15 | Houses of Account |
| **Luxuries** | | N12 | N16 | N4; The Planters' Charter (live) | Numidian Cavalry (live) | The Reciprocal Tariff; The Pepper Sacks; Export Guilds (live) | N5; The Weigh House (live); The Alum of Tolfa |
| **The sea** | | | N17 | N9 | The Prize Courts; Letters of Marque (live) | - | N18 |
| **The treasury** | | | | N10 | N19 | - | The Lombard Bankers; The Strongroom (live) |
| **Gold buildings** | | | | | N11 | - | The Money Changers' Bridge; The Hanse Towns; The Patrons' Quarter (live) |
| **Bought army** | | | | | | - | The Patrons' Ledger (live) |
| **Deals** | | | | | | | The Great Embassy; The Trade Mission (live) |

Short texts for the live cards that the grid names and Part 1 does not:

- **Numidian Cavalry**: "Unlocks Numidian Cavalry: a Horseman with +1 strength for each luxury you hold."
- **The Weigh House**: "A customs house gains +3 gold and +3 production for each improved resource beside it."
- **Letters of Marque** (shared with Dominion): "A ship you defeat has a 50% chance to join your side."
- **The Patrons' Ledger** (shared with Magisterial): "Buying anything with gold grants renown equal to 10% of the gold paid."

The empty cells are deals with the sea, the treasury, gold buildings and the bought army, and posts with the bought army. A deal is a short contract and leaves no object, so I would not force cards onto it.

## Part 4. A payoff for each build

"Strong enough" is my judgement against the trading-post build and against great people in Magisterial. No bot game has measured it.

| Build | The top today and approved | Strong enough? | With this pass |
|---|---|---|---|
| Trading posts | The Free Ports (posts give 50% more, doubled in coastal towns); The Caravan Masters (one more route for every three posts); The Return Leg (live: domestic routes also pay their origin) | Yes. It is the measure. | N13, N14 and N15 join it to luxuries, the treasury and deals. |
| Luxuries | The Latifundia (live: improved luxury hexes pay twice); The Monopoly (live: +5 gold and +3 culture in every town for each luxury only you hold); The Alum of Tolfa | No. The doubler has little to double. | N1 to N5 fill the hex. N6 (hexes worked with no citizen) is the top. |
| The sea | The Stato da Mar (live: water hexes pay twice); The Sea Lords (live: one ring further); the sea route card; the coastal card | Yes, once the coastal card is in. | N9, N12, N17 and N18 join it to the other themes. |
| The treasury | The Gold Florin (the treasury counts twice); The Money Lenders (live, band 4: interest of 4%) | Close. It has many readers and one doubler, but it is passive. | N16 and N17 give the player acts that raise the figure. N10 and N19 spend it in two new ways. |
| Gold buildings | The Arte di Calimala (gold buildings count twice); The Rialto | No. See Part 2. | N7 to N11 and N4. N8 is the top below the rare. |
| The bought army | The Muster Rolls (+1 strength for every five units bought); The Double Entry (live, band 4: cards that pay on a purchase pay twice) | It is a side theme, and that is right for Commerce. | N11 and N19. |
| Deals | The Reciprocal Tariff; The World's Fair (live, band 4) | A side theme. | N15. |
| Exploring | The Periplus | An opening only. | Nothing. |

**Combinations that are hard to assemble, and wanted.**

- **The estate.** N1 to N5 on one hex, The Latifundia, and N6. One hex pays like a small town.
- **The counting house.** The Arte di Calimala, N9 (Harbours count), N8 (+1% for each) and N10 (gold for the treasury), with The Gold Florin. Each rare doubles N10, so it pays four times.
- **The phantom hoard.** N16, N17 and The Gold Florin. Eight luxuries and four sea routes count as 2,800 gold before a coin is saved. The Bank of Saint George then pays +70 science.
- **The far coast.** The Free Ports, The Fondaco, N15 and The Flanders Galleys on one coastal post in a deal partner's town.

## Part 5. Items to settle

### The coastal card (the user's rule for S7)

- **Name:** **The Port Roads**. Band 3, rare.
- **Text:** "Your towns connected by road to a coastal town count as coastal for your cards. Your coastal towns gain +2 gold and +2 culture."
- **What "coastal" does today** (`isCoastalCity` in `src/sim/cities.ts`: the town owns a coast hex within two hexes):
  - It allows the Harbour, the Lighthouse, the Shipyard, three wonders and the Navy Royal (`requiresSite` in `data/buildings.json`).
  - It allows ships to be built (`src/sim/tech.ts`).
  - It is the scope of four live cards: **The Periplus** (changed by ruling), **The Sea Lords**, the Doctrine **The Delian League** ("Your coastal towns gain +3 production and +3 gold.") and Expansionist's **The Harbour Cities** ("Coastal towns gain +1 culture for every two citizens.").
  - It is the scope of the ruled The Free Ports, of one great merchant's legacy (Hanno the Navigator: +2 gold in every coastal city) and of some luxury effects.
- **The simplest reading, which I recommend:** the card changes the answer for cards only. That means Orders and Doctrines that say "coastal".
- **What an inland town on the road gains:**
  - the card's own +2 gold and +2 culture;
  - the doubling of The Free Ports for the post in it;
  - The Delian League's +3 production and +3 gold, and The Harbour Cities' culture, if seated;
  - N12 and N18 of this pass.
- **What it does not gain:** a Harbour, a Lighthouse, ships, a sea route, any card that reads a water hex or a Harbour, great people's legacies, and luxury effects.
- **"Connected by road."** The game already knows which towns have a city connection to the capital. The smallest build is: if that network holds a coastal town, every town in it counts. A town on a road network apart from the capital would not count. To confirm.
- **Size:** small shape. One note for the build: the same test serves the building sites, so the card must not change it there.
- **Production.** The Delian League pays production to coastal towns, so this card widens a production Doctrine. I flag it and would accept it, because it needs a Doctrine and a rare together.

### Names

Each is checked free in `data/`.

- The sea route card ("Your sea routes pay twice their gold and culture."): **The Treasure Fleet**.
- The distance card ("Each trading post gives +1 gold and +1 culture for every 10 hexes between it and your capital."): **The Far Factories**. A factory was the old word for a trading post abroad.
- The coastal card: The Port Roads, above.

### The Cinque Ports as a charter (S4)

- **Text:** "Unlocks the Wharf, a building you buy with gold in a town with a Harbour. It gives +2 gold and room for one more trade route."
- Band 2, uncommon. The Wharf is a gold building, so the gold-building cards count it.
- I read "just be a charter" as: the route comes from a building that the player buys, town by town, and no count of Harbours is needed. To confirm.
- **Size:** card only, and one building row.

### Two changed figures

- The Pepper Sacks (L7) is dealt in band 1. Its text does not change.
- The Rialto (G2): "Towns with three or more gold buildings gain +25% gold and +25% science."

### The rite paid in gold (L12 and G12)

The smallest rule: **a rite's row may name gold as its bank.** Everything else about a rite stays.

- Today the last clause of the rite gate compares the price with the faith bank (`riteGate` in `src/sim/religion.ts`). With the rule, it reads the bank that the row names.
- The price follows the age, as a faith rite's does.
- A town still keeps one rite at a time for its ten turns.
- A card opens the rite, as The Fast's charter does for Devotion today.
- The Fair needs the card seated. A market day also needs a Market in the town.
- **Size:** small shape. The player starts it where rites start today, so there is no new button.

## Part 6. Example councils

### Game one: estates and the counting house (luxuries, gold buildings, the treasury)

**Early, five chairs.**

1. Salt Tithes (as ruled: improving a luxury grants its town +3 gold and +3 culture for 20 turns)
2. The Emporia (N1: improved luxury hexes gain +2 food)
3. The Estate Lands (as ruled: improving a luxury claims the hexes beside it)
4. The Tenant Farms (N2: a luxury hex gains +1 gold for each improved hex beside it)
5. The Pepper Sacks (approved: grows with each luxury improved or received)

The player settles toward luxuries and sends workers to them first. Each one improved claims land, pays its town and grows a card. Then the workers improve the ring around it.

**Middle, eight chairs.** Chairs 2, 4 and 5 stay. The rest:

- The Putting-Out Houses (N4: +1 science on luxury hexes for each gold building in the town)
- The Livery Halls (N7: gold buildings provide +2 culture)
- The Bastides (approved: towns you found start with a Market)
- The Jewel House (N16: each luxury counts as 100 gold in the treasury)
- The Nest Egg (as ruled: +1 culture in the capital for every 40 gold in the treasury)

The player now buys gold buildings into the estate towns, because each one lifts every luxury hex there. Luxuries count as a hoard, so the capital's culture grows with no gold saved.

**Late, eleven chairs.** Add or swap in:

- The Latifundia (live: improved luxury hexes pay twice)
- The Company Estates (N6: luxury hexes worked with no citizen)
- The Arte di Calimala (approved: gold buildings count twice)
- The Arte del Cambio (N8: +1% gold and science in every town for each gold building)
- The Bank of Saint George (approved: +1 science for every 40 gold in the treasury)
- The Gold Florin (approved: the treasury counts twice)

The empire is a few rich towns. Each has a ring of estates that pay with no citizens, and a street of gold buildings that counts twice.

### Game two: the sea and the posts (the sea, posts, deals)

**Early, five chairs.**

1. The First Caravan (live: on draft, a caravan and room for one more route)
2. The Periplus (as ruled: science and culture in the capital for hexes revealed)
3. The Proxenoi (approved: meeting an empire grants 40 gold and 20 culture)
4. The Salt Pans (as ruled: a salt pan in each coastal town)
5. The Garum Works (as ruled: happiness for fishing boats, and gold in a town that works three)

The player founds towns on the coast, explores by sea and meets the neighbours early. The first caravan goes out as soon as a town is in range.

**Middle, eight chairs.** Chairs 1 and 4 stay. The rest:

- The Common Road (as ruled: a post grants four turns of gold income as science and culture)
- The Caravan Masters (approved: one more route for every three posts)
- The Far Factories (ruled: each post pays for its distance from the capital)
- The Cinque Ports (the charter: the Wharf gives a route)
- The Bills of Exchange (N14: a post grants gold equal to a tenth of the treasury)
- The Sea Loans (N17: each sea route counts as 150 gold in the treasury)

The player sends each caravan by sea to the farthest port, and moves it on when the post is established. Each new post pays a lump twice.

**Late, eleven chairs.** Add or swap in:

- The Free Ports (as ruled: posts give 50% more, doubled in coastal towns)
- The Port Roads (the coastal card)
- The Treasure Fleet (sea routes pay twice their gold and culture)
- The Flanders Galleys (approved: a sea route to a post town pays twice)
- The Most Favoured Nation (N15: posts in a deal partner's towns pay twice)
- The Reciprocal Tariff (approved: a luxury received in a deal counts as two)
- The Exchange (as ruled: +5% science and culture for each empire with your post)

The empire is a coast and a net of posts abroad. The player keeps deals with every neighbour, because a deal doubles the posts there, and builds roads inland so that more towns count as coastal.

**How the two games differ.** Game one looks at its own land and buys. Game two looks at other empires and sends caravans. They share the treasury cards and little else.

## What I could not check

- No number here is measured. The sizes of the lumps and the percentages are first guesses.
- "Size" is my reading of the effect vocabulary in `src/sim/statecraftData.ts`. No triage of the code is done.
- N6 needs the citizen rules to pay a hex with no citizen. I did not read `assignCitizens` for how hard that is.
- I did not check if a wonder of the gold category (such as the Colossus) counts as a gold building for the cards. If it does, The Arte di Calimala counts it twice too.
- I did not check if a city connection can run by sea through Harbours. That changes how many towns The Port Roads reaches.
- The Staple Right's second yield (culture) still waits for the user.

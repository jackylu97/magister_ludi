# Synergy pass, part F: more charters and commissions (2026-11-25)

The user, 2026-11-25 (`docs/flags.md`, last section): "What about charters/comissions? Science should have the most charters and dominion should have the most commissions, but i think each deck could have a few more (some of the exsiting cards could be made weaker and turned into charters/commission bonuses) and that solves a problem in the late game where you have a committed direction and new cards don't help your empire."

This file is a design review. Nothing here is ruled or built. No test or bot game was run for it. It follows parts A, B and C (`synergy-pass-2026-11-25-a.md`, `-b.md`, `-c.md`) and does not repeat them.

## The user's comments

None yet. Rulings go here and outrank the text below.

## The eight changes to make first

Each one puts a card a committed seat still wants into Tier III or IV. Six are conversions of live cards. Full rows are in sections 3 and 4.

| # | Card | Deck, tier | Today | Proposed |
|---|---|---|---|---|
| 1 | The Proconsuls | Dominion, IV | A seated card: captured towns gain +25% production and +25% gold. | A commission. Goal: hold five captured towns. Reward: captured towns gain +20% production and +20% gold. |
| 2 | The Victory Mint | Dominion, III | A seated card: capturing a city grants gold equal to sixty times its population. | A commission, common. Goal: hold three captured towns. Reward: capturing a city grants gold equal to forty times its population. |
| 3 | Commission: The King's Peace | Dominion, III | New. | Goal: hold a garrison in six towns. Reward: each town with a garrison gains +2 happiness. |
| 4 | The Freedom of the City | Expansionist, III | A seated card: the first time a town reaches 15 citizens, it gains production equal to forty times its population. | A commission. Goal: hold three towns of 15 or more citizens. Reward: each of your towns of 15 or more citizens gains production equal to forty times its population. |
| 5 | The Stipendium | Commerce, III | A seated card: your units gain +1 strength for every 50 gold you make each turn, at most +8. | A commission. Goal: make 200 gold each turn. Reward: your units gain +1 strength for every 75 gold you make each turn, at most +8. |
| 6 | The Mass Baptisms | Devotion, III | A seated card: the first time a foreign town turns to your religion, gain science and culture equal to twenty times its population. | A commission. Goal: six foreign towns follow your religion. Reward: science and culture equal to twenty times the population of each of them. |
| 7 | The Breaching Batteries | Scientific, IV | A seated card: each hit your siege units land on a city removes 5% of its Magnum Opus progress. | A charter (The Sappers' Charter). It opens a charter technology that carries the same rule. Scientific's first Tier IV charter. |
| 8 | The Justices' Charter | Magisterial, III | New card. The building is in the data today and no live card opens it. | A charter. It unlocks the Assize Court, a building whose town demands less happiness. |

Two findings change how to read the rest:

- **A commission needs a chair until its goal is met.** Only a charter helps with no chair at all. So a late commission should have a goal that a committed seat has already met or will meet in a few turns. Then it borrows a Wildcard chair for a turn and its reward stays for good.
- **The count of cards is not the main gap. Rarity is.** Most charters and commissions are uncommon or rare, in large tiers. A Dominion seat is shown about 0.4 of them in all of Tier III. Changes 2 and 3 are common for that reason.

## 0. The terms, checked in the code and data

**Charter.**
- An Order row with a `charter` field (`CharterSpec`, `src/sim/statecraftData.ts`). The field names what the card opens: a technology, a building, an improvement, a unit or rites.
- `applyCharter` writes the grant onto the seat when the card is picked. The card stays in the collection (`PlayerStatecraft.orders`).
- A charter can never sit in a chair. `slotOrderError` (`src/sim/statecraft/council.ts`) refuses it.
- The thing it opens still costs what it costs. A charter technology costs half the price of its column (`rules.research.charterCostPercent` is 50 in `data/rules.json`, read in `explainTechCost`, `src/sim/tech.ts`). This is rule B of the list for Astra.
- 19 technologies in `data/techs.json` carry `charter: true`.

**Commission.**
- An Order row with a `commission` field (`CommissionSpec`: goals and a reward). The phase is `runCommissions` in `src/sim/commissions.ts`.
- **The goal is checked only while the card sits in a chair.** A goal that counts moments (kills, captures, purchases) adds to its count only while the card is seated. The count is kept if the card leaves the chair. A goal that reads a figure of the empire (towns held, gold each turn) reads the empire as it is now.
- When every part of the goal is met, the card leaves its chair, the reward is paid, and the card is marked fulfilled (`commissionsFulfilled`). It can never be seated again. A lasting reward stays for the rest of the game with no chair.
- All live commissions but one are Wildcard cards, and a Wildcard card fits only a Wildcard chair. The exception is Commission: The Eighth Wonder (Magisterial: complete a wonder for a free great-person draft and +3 culture for each wonder), which is Civic.
- Wildcard chairs by government tier (`data/statecraft.json`): 1 at tiers 4 and 10, 2 at tier 18, 3 at tier 26. The Chiefdom's three chairs are all Wildcard.
- A card that enters a chair is sealed there for 5 turns (`meter.sealTurns`). The seal does not hold a met commission.

**Boon.** There is a third kind of card that takes no chair: an "On draft:" card. `slotOrderError` refuses it too. Example: The Master of Soldiers (Dominion, Tier III: on draft, choose a great general). 18 live boons sit in Tiers II to IV. They already help a committed seat, but each pays once.

**What `ordersHeld` counts.** `ordersHeldCount` (`src/sim/statecraft/evaluator.ts`) returns the length of the collection. It counts every Order held: seated cards, unseated cards, boons, charters and fulfilled commissions. It does not count Doctrines.

**Who reads these counts today.**

| Count | Readers |
|---|---|
| Orders held | Commission: The Roll of the Senate (Magisterial, I: hold eight Orders for one more Wildcard chair). Commission: The Golden Bull (Magisterial, II: hold 12 Orders for a Doctrine offer). The Universal Library (Magisterial, IV: +2% production toward the Magnum Opus for each Order held, at most +40%). The Grand Retrospective (Magisterial, IV, on draft: 40 culture, science and production for each wonder, great-person work and Order held). |
| Cards seated | The Twelve Tables (Magisterial, 0: the capital gains +2 production and +2 culture for each card seated; changed today in commit 0ae108ef). The Boule (Magisterial, III: +2% science and culture for each card seated). The Art Dealers (shared by Commerce and Magisterial, I: +3 gold for each card seated). The Doctrine The Magnaura (each town gains +2 science for each Civic card seated). |
| Charters held | The Great Archive, the building The Archivists' Charter opens (Scientific, II: +5 science for each charter held). The Alchemists' Charter (Scientific, III: the warrior line gains +1 strength for each charter held). The Great Catalogue (Scientific, IV: +10% production toward the Magnum Opus for each charter held; the list for Astra removes its cap). |
| Commissions fulfilled | The Royal Annals (a card every seat can be dealt, II: +4% production and gold for each commission fulfilled, at most +28%). |

Dominion had two readers of fulfilled commissions. The pass of 2026-11-10 cut both: The Ovation (Tier I: completing a commission gives every town +30% production for ten turns) and The Res Gestae (Tier II: +4% production and culture for each commission completed, at most +28%). The reason given for The Ovation was "it reads commissions, and the deck now has fewer of them".

**The ruling that these mechanics stay** is in `docs/decks/deck-design.md`. The user, 2026-10-13: "the levies tended works, commissions and charters are interesting and fun, we just need more cards that have synergy." The same file says that only the current tier is dealt, so earlier tiers leave the draw.

## 1. Today

### Counts

A shared card counts for each deck that names it. Retired rows are left out.

| Deck | Charters: 0 / I / II / III / IV | Total | Commissions: 0 / I / II / III / IV | Total |
|---|---|---|---|---|
| Dominion | 0 / 0 / 1 / 1 / 0 | 2 | 0 / 2 / 3 / 2 / 2 | 9 |
| Expansionist | 2 / 3 / 2 / 2 / 1 | 10 | 0 / 1 / 2 / 0 / 1 | 4 |
| Commerce | 0 / 1 / 1 / 1 / 0 | 3 | 0 / 1 / 1 / 3 / 1 | 6 |
| Devotion | 1 / 3 / 4 / 1 / 0 | 9 | 0 / 1 / 2 / 2 / 1 | 6 |
| Scientific | 2 / 5 / 5 / 3 / 0 | 15 | 0 / 1 / 1 / 1 / 0 | 3 |
| Magisterial | 0 / 0 / 1 / 0 / 0 | 1 | 0 / 2 / 2 / 2 / 1 | 7 |
| Cards with no deck | 0 / 1 / 0 / 0 / 0 | 1 | 0 / 1 / 1 / 1 / 0 | 3 |

Scientific already has the most charters and Dominion the most commissions. Dominion leads Magisterial by only two.

### Every live charter and commission

**Dominion**

| Tier | Kind | Card | What it does |
|---|---|---|---|
| I | Commission, common | Clear the Frontier | Clear 2 barbarian camps. Reward: choose a great general. |
| I | Commission | The First Province | Capture a town. Reward: towns you captured gain +5 food and +5 gold. |
| II | Charter, shared with Expansionist | The Hillforts | Workers may build one hillfort in each town, on a hill: +2 production, more beside farms, pastures and camps, and +5 strength to a defender on it. |
| II | Commission | Take the City | Capture a city of 8 or more citizens. Reward: each city you capture grants 250 science and 250 culture per age. |
| II | Commission | The Border Fortress | Plant a citadel. Reward: choose a great general. |
| II | Commission | The Decisive Battle | Kill 10 units. Reward: military units gain +3 strength. |
| III | Charter, shared with Commerce | The Chartered Company | Unlocks the Company Guard, a melee unit you buy with gold. |
| III | Commission, rare | A Victor's Peace | Take two cities from an empire, then make peace with it or destroy it. Reward: one more Wildcard chair. |
| III | Commission | The Chosen Men | Have three units become Elite. Reward: Elite units gain +1 movement and ignore enemy zone of control. |
| IV | Commission, rare | Hold the Capital | Hold a rival capital. Reward: a great general, and +25% production in every town for twenty turns. |
| IV | Commission | The Grand Campaign | Capture three cities. Reward: a great general, and science and culture equal to forty times their population. |

**Expansionist**

| Tier | Kind | Card | What it does |
|---|---|---|---|
| 0 | Charter | The Gathering Grounds | Workers may build fish traps on coast and lake hexes and orchards in forest and jungle. |
| 0 | Charter, common, shared with Scientific | The Herbalists' Charter | Opens Herbals: one Physic Garden in each town, +2 science and +2 happiness, more beside forest or jungle. |
| I | Charter | The Totem Poles | One totem pole in each town, in forest or jungle: +3 culture, and the forest hexes beside it gain +1 culture and +1 production. |
| I | Charter | The Desert and the Snow | Workers may draw Nazca lines on flat desert (faith and culture) and raise inuksuit on tundra and snow (food and culture). |
| I | Charter | Outposts | Workers may plant an outpost on an unowned hex near your border. It claims its hex and the ring around it. |
| I | Commission, common | Break the Sod | Work 12 improved tiles. Reward: farms gain +1 food. |
| II | Charter | The Stepwells | One stepwell in each town, on land with no fresh water: +2 food, +1 engineer renown, and fresh water for the hexes beside it. |
| II | Charter, shared with Dominion | The Hillforts | As above. |
| II | Commission | Bread and Water | Hold 12 public works. Reward: each public work gives its town +1 food and +1 production. |
| II | Commission | The Reclaimed Lands | Build 8 unique improvements. Reward: unique improvements gain +1 food and +1 production. |
| III | Charter | The Barays | One baray in each town, beside a river: +2 food, and +2 production for each farm beside it. |
| III | Charter | The Polders | Workers may build a polder on a coast hex beside three of your land hexes. A polder is a farm. |
| IV | Charter, rare | The Keeps | One Keep in each town. A Keep gains the yields of every hex around it. |
| IV | Commission | The Domesday Survey | Own 120 hexes and work 40 improved tiles. Reward: each town gains +1 science for each improved tile it works. |

**Commerce**

| Tier | Kind | Card | What it does |
|---|---|---|---|
| I | Charter | The Planters' Charter | Unlocks the Plantation House, bought with gold: +2 food and +2 gold on each plantation its town works. |
| I | Commission | The Trade Mission | Trade with two empires at once. Reward: a great merchant. |
| II | Charter | Numidian Cavalry | Unlocks a Horseman with +1 strength for each luxury you hold. |
| II | Commission | Corner the Market | Hold three copies of one luxury. Reward: +2 happiness for each different luxury you hold. |
| III | Charter, shared with Dominion | The Chartered Company | As above. |
| III | Commission | The Strongroom | Hold 1,500 gold. Reward: a great merchant, and culture equal to a fifth of your treasury. |
| III | Commission | A Guild Commission | Buy five buildings with gold. Reward: a free great-person draft. |
| III | Commission | The Harbour League | Hold five towns with a Harbour. Reward: water hexes gain +1 science and +1 culture. |
| IV | Commission, rare | The World's Fair | Trade with four empires. Reward: your trade routes to other empires pay twice as much. |

**Devotion**

| Tier | Kind | Card | What it does |
|---|---|---|---|
| 0 | Charter | The Megaliths | One stone circle in each town: +2 faith and +1 culture, more beside pastures, camps and plantations. |
| I | Charter | The Chantries | Unlocks the Chapel: +2 faith, +2 culture, and rites in its town last 50% longer. |
| I | Charter | The Fast | Unlocks the Rite of Fasting: for ten turns a town does not grow and gains science and culture equal to its population. |
| I | Charter, shared with Scientific | The Observers' Charter | Opens Astronomy: towns may keep the Night Watch, a rite that gives +1 science for each citizen for ten turns. |
| I | Commission | The Founding Vows | Start three rites. Reward: 250 faith. |
| II | Charter | The Vigil of Arms | Unlocks a rite: your units within three hexes of the town gain +4 strength. |
| II | Charter | The Cliff Monasteries | One cliff monastery in each town, beside a mountain: +3 faith and +3 science, more for each mountain beside it. |
| II | Charter | The Sabbath Laws | Unlocks the Rite of the Sabbath: for ten turns a town builds nothing and gains culture equal to its production. |
| II | Charter, shared with Scientific | The Schoolmen's Charter | Opens Scholasticism, which unlocks the Cathedral School: +2 science for each faith building in its town. |
| II | Commission | The Mission | Convert two foreign towns. Reward: an Apostle and 300 culture. |
| II | Commission | The State Church | Hold six towns, all devout. Reward: +1 happiness for every two devout towns. |
| III | Charter | The Call to Prayer | Opens Liturgy: your holy sites press your religion twice as far. |
| III | Commission | The Anointing | Hold 10 spare authority. Reward: every town you hold keeps a rite that your capital starts. |
| III | Commission, rare | The Conversion of Kings | Convert a rival's capital. Reward: a Prophet and 1,000 culture. |
| IV | Commission, rare | The Great Commission | More than half the world's towns follow your religion. Reward: each such town gives you +3 science and +3 culture. |

**Scientific**

| Tier | Kind | Card | What it does |
|---|---|---|---|
| 0 | Charter | The Smelters' Charter | Opens Smelting: one smelter in each town, production and science beside mines and quarries. |
| 0 | Charter, common, shared | The Herbalists' Charter | As above. |
| I | Charter | The Glassmakers' Charter | Opens Glassmaking, which unlocks the Glasshouse: +3 food, and +1 science for each farm its town works. |
| I | Charter, common | The Bronze-Founders' Charter | Opens Casting: spear and chariot lines gain +2 strength for good. |
| I | Charter, common | The Surveyors' Charter | Opens Surveying: the Aqueduct early, and one qanat in each town (food, production, fresh water). |
| I | Charter | The Librarians' Charter | Opens Cataloguing, which unlocks the Mouseion: +4 scholar renown, and +2 culture for each empire building you hold. |
| I | Charter, shared | The Observers' Charter | As above. |
| I | Commission | The Old Learning | Know every technology of the first age. Reward: choose a great scholar. |
| II | Charter | The Archivists' Charter | Opens Record-Keeping, which unlocks the Great Archive: +5 science for each charter you hold. |
| II | Charter | The Mechanists' Charter | Opens Mechanics: catapults gain +1 range, and the archer line may move after it shoots. |
| II | Charter, common | The Paper-Makers' Charter | Opens Papermaking, which unlocks the Scriptorium: +2 science, and +10% science beside an Academy. |
| II | Charter | The Printers' Charter | Opens Printing: +1 trade route, and the Aldine Press: +1 culture for each technology you know. |
| II | Charter, shared | The Schoolmen's Charter | As above. |
| II | Commission | The Royal Charter Commission | Complete a charter technology. Reward: a great scholar and 100 culture. |
| III | Charter | The Alchemists' Charter | Opens Chemistry: the warrior line gains +1 strength for each charter you hold. |
| III | Charter | The Gunfounders' Charter | Opens Gunfounding, which unlocks the Tophane: its town builds military units 50% faster, with +4 strength. |
| III | Charter, rare | The Closed Book | Opens Ciphers: if you complete Alchemy first, other empires may not begin the Magnum Opus for 10 turns. |
| III | Commission | The Lynx-Eyed Academy | Hold three Academies. Reward: a great scholar, and Academies gain +5 science and +5 culture. |

**Magisterial**

| Tier | Kind | Card | What it does |
|---|---|---|---|
| I | Commission, Civic | The Eighth Wonder | Complete a wonder. Reward: a free great-person draft, and each wonder you hold gives +3 culture. |
| I | Commission | The Roll of the Senate | Hold eight Orders. Reward: one more Wildcard chair. |
| II | Charter | The Senate Charter | Unlocks the Assembly Hall in your capital: one more Wildcard chair and +3 happiness. |
| II | Commission | The Golden Bull | Hold 12 Orders. Reward: a Doctrine offer. |
| II | Commission | The Patron's Gallery | Hold three great-person works. Reward: a free great-person draft and 200 culture. |
| III | Commission | The Wonder of the Age | Put 1,500 production into wonders. Reward: 250 culture and one more Wildcard chair. |
| III | Commission, rare | The Paradise Garden | Have one town work three great-person works. Reward: each work gives +2 of its own yield for each other work in its town. |
| IV | Commission, rare | The Ideal City | Have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled. |

**Cards with no deck:** Cistern Works (I, a charter: unlocks the Cistern, +2 food and fresh water for its town). Commission: The Land Register (I: have 30 citizens; every town gains +2 food and +2 production). Commission: The Building Programme (II: finish 12 buildings; every town gains +10% production). Commission: The Master Plan (III: hold four towns of 20 or more citizens; +40% production toward the Magnum Opus).

### How many a seat is dealt

A hand is three cards: one from each of the seat's two decks, and a third that rotates (`drawHandPositions`, `src/sim/statecraft/draft.ts`). The draw rolls a rarity first, at 60 / 30 / 10, then picks evenly inside it. The tiers run 4, 6, 8 and 8 drafts, and Tier IV runs to the end of the game.

The table is my estimate from those rules. It gives the charters plus commissions that one deck shows a seat in a whole tier. It ignores cards already held and the third card, and it gives Tier IV eight drafts. A two-deck seat adds two rows.

| Deck | Tier 0 | Tier I | Tier II | Tier III | Tier IV |
|---|---|---|---|---|---|
| Dominion | 0 | 0.5 | 0.5 | 0.4 | 1.8 |
| Expansionist | 0.5 | 0.7 | 0.6 | 0.5 | 1.0 |
| Commerce | 0 | 0.3 | 0.3 | 0.9 | 0.4 |
| Devotion | 0.4 | 0.5 | 0.8 | 0.6 | 0.4 |
| Scientific | 0.7 | 1.2 | 1.5 | 1.1 | 0 |
| Magisterial | 0 | 0.3 | 0.4 | 1.2 | 0.8 |

Example: a Dominion and Commerce seat is shown about 0.8 charters and commissions in the eight drafts of Tier II, and about 1.3 in Tier III.

### The gaps

- **Tier IV has one charter in the whole game.** It is The Keeps (Expansionist, rare: a Keep gains the yields of every hex around it). Scientific, the charter deck, has no charter and no commission in Tier IV.
- **Tier III charters are thin outside Scientific.** Dominion and Commerce have one, and they share it. Magisterial has none.
- **Expansionist has no commission in Tier III.**
- **Tier II is the longest tier and the thinnest.** Dominion, Commerce and Magisterial each show a seat about half a card in eight drafts.
- **The cards are uncommon or rare.** Of the 74 live rows, 7 are common. The 60% share of each roll that goes to commons almost never lands on a charter or a commission.
- **Many late commissions ask for an act, not a state.** A Victor's Peace (take two cities from an empire, then end the war) and The Wonder of the Age (put 1,500 production into wonders) count only while seated. A committed seat must give up a Wildcard chair for many turns to pursue one.

### What today's bot measurements say

- The files are `scratchpad/qin-deficit/results/compare3.md` and `scratchpad/qin/results/cards.md` (the full paths are in the task brief). The games end near turn 100 to 115, so they show Tiers 0 to II. They say little about Tier III and IV cards.
- The leading seats' chairs hold cards that multiply: The Polymath's Study (+8% science and production for each deck among the cards held), The Return Leg (domestic routes also pay their origin), The Working Court (Monument towns gain production from their culture), The Regimental Schools (each garrisoned unit gives its town +6 science and +6 production). A new flat card cannot push these out. This is the problem the user describes.
- Several seated cards pay nothing: City Watches (towns gain +8 defence), The Wooden Walls (ships gain +6 strength and +1 movement) and The Royal Patents (a technology grants gold) in seed 4. Narrow rule cards hold chairs because the seat has nothing better that fits. These are the best cards to convert.
- Happiness is the limit for wide seats. Qin's lowest happiness was between −3 and −29, and Jayavarman was below zero on 175 of 646 turns. Two new commissions below pay happiness for that reason. Part D covers happiness cards in full.

## 2. Target counts

| Deck | Charters today | Target | Commissions today | Target | Why it leans this way |
|---|---|---|---|---|---|
| Scientific | 15 | **18** | 3 | 5 | Charters are its engine: it turns science into things no other empire can build. Its few commissions mark what it has learned. |
| Dominion | 2 | 2 | 9 | **13** | The user's picture: "goal oriented", with commissions "that involve using your soldiers actively". `deck-design.md` says its institutions are the lasting effects its commissions leave, so it gets no new charter. |
| Expansionist | 10 | 10 | 4 | 8 | It is already the second charter deck, through unique improvements. It lacks goals that read what a wide empire has: large towns, hexes, roads, manufactories. |
| Devotion | 9 | 10 | 6 | 9 | Balanced. Its charters are rites and faith buildings. The list for Astra folded two rite charters into plain cards, so I add no rite. Its commissions read conversion and rites kept. |
| Commerce | 3 | 5 | 6 | 9 | It leans to commissions, because gold made, gold spent and things bought are easy to count. Its charters open buildings you buy, and each purchase feeds its cards that pay on buying. |
| Magisterial | 1 | 3 | 7 | 8 | It stays below Dominion on commissions. Its charters are institutions of government. It reads every chairless card through the count of Orders held. |

- Total change: 25 cards. 15 are conversions of live cards. 10 are new, and 6 of those open a building that is in the data today with no live card.
- Dominion leads commissions by four. Scientific leads charters by eight.

The same estimate after the changes, for the tiers that move:

| Deck | Tier II | Tier III | Tier IV |
|---|---|---|---|
| Dominion | 1.1 | 2.8 | 3.3 |
| Expansionist | 0.6 | 1.9 | 1.6 |
| Commerce | 0.5 | 2.0 | 1.4 |
| Devotion | 1.5 | 0.9 | 1.0 |
| Scientific | 2.0 | 2.5 | 2.4 |
| Magisterial | 0.6 | 1.9 | 0.8 |

A two-deck seat is then shown about four of these cards in Tier III, against about 1.5 today. Tier II stays thin for Commerce, Magisterial and Expansionist. If the user wants more there, the cheapest step is to make one live Tier II commission in each of those decks common.

## 3. Conversions

Rules I used:

- A converted card keeps its name, tier and theme. A commission becomes a Wildcard card, as the type rules say.
- A conversion to a commission keeps the effect as a lasting reward. The effect is a little smaller where the card was a fair chair card, and the same where the card was weak.
- **Late goals read a state, not an act.** "Hold five captured towns" is met by what the seat already did. The card then needs a Wildcard chair for one turn.
- One pattern repeats on purpose: "hold two of your deck's great-person work, and that work pays more." Scientific has it today in Commission: The Lynx-Eyed Academy (hold three Academies; Academies gain +5 science and +5 culture). Dominion, Expansionist and Commerce get the same card for the citadel, the manufactory and the customs house.

### Dominion

| Card | Today | Proposed | Why it is weak today | Shape |
|---|---|---|---|---|
| The Citadel Works | Tier II, common, Civic. "Citadels gain +8 science and +8 general renown." | Tier II, common, a commission. "Goal: hold two citadels. Reward: citadels gain +6 science and +6 general renown." | It pays nothing before a great general plants a citadel, and 16 a turn with one. The Tier II bar is 35 to 60. | Reward exists. Goal: **small extension**, the count that `academyHexes` makes for Academies, for a named work. |
| The Victory Mint | Tier III, uncommon, Economic. "Capturing a city grants gold equal to sixty times its population." | Tier III, **common**, a commission. "Goal: hold three captured towns. Reward: capturing a city grants gold equal to forty times its population." | It pays nothing at peace, so a seat between wars unseats it and then misses the next capture. | Exists: `citiesAdmitted` with the `captured` test; a lasting capture rider. |
| The Proconsuls | Tier IV, uncommon, Economic. "Captured towns gain +25% production and +25% gold." | Tier IV, uncommon, a commission. "Goal: hold five captured towns. Reward: captured towns gain +20% production and +20% gold." | By Tier IV a conqueror's chairs are full of cards that pay every town. This one pays some towns. | Exists. |

Notes:
- Part A proposes that The Citadel Works' renown stops favouring generals. That change and this one do not conflict.
- With The Border Fortress (Tier II: plant a citadel for a great general) the citadel cards chain: the first citadel brings a general, the general plants the second, and the second meets The Citadel Works.

### Scientific

| Card | Today | Proposed | Why it is weak today | Shape |
|---|---|---|---|---|
| The Model Army | Tier III, uncommon, Military. "Research upgrades your units even when you lack the strategic resource the new unit needs, and an upgrade heals the unit." | Tier III, uncommon, a charter: **The Armourers' Charter.** "Opens Pattern-Making: research upgrades your units even when you lack the strategic resource the new unit needs." The heal goes. | A rule card that pays no yield. A deck with few units rarely gives it a chair. | Exists: a technology row may carry card effects. Needs one charter technology row, age 4. |
| The Breaching Batteries | Tier IV, uncommon, Military. "Each hit your siege units land on a city removes 5% of its Magnum Opus progress." | Tier IV, uncommon, a charter: **The Sappers' Charter.** "Opens Sapping: each hit your siege units land on a city removes 5% of its Magnum Opus progress." | It matters only in one siege at the end of the game. No seat holds a chair for that. | Exists. Needs one charter technology row, age 4. |
| The Sum of Knowledge | Tier IV, uncommon, Economic. "The town raising your Magnum Opus gains +2 production for each technology you know." | Tier IV, uncommon, a commission. "Goal: know every technology of the third age. Reward: the town raising your Magnum Opus gains +2 production for each technology you know." | About +100 production in one town, when the leading seats make 1,000 to 4,000. It does not win a chair in Tier IV. | Reward exists. Goal: **small extension**, `firstAgeResearchComplete` with an age. |

Notes:
- The two new technologies need a place on the tree. The lanes are the user's chart, so the placement is the user's.
- The list for Astra retired The Military Engineers' Charter (opened the Bastion, a defence building) and The Physicians' Charter (opened the Bimaristan, +25% food). Neither comes back here.

### Expansionist

| Card | Today | Proposed | Why it is weak today | Shape |
|---|---|---|---|---|
| The Freedom of the City | Tier III, common, Economic. "The first time a town reaches 15 citizens, it gains production equal to forty times its population." | Tier III, common, a commission. "Goal: hold three towns of 15 or more citizens. Reward: each of your towns of 15 or more citizens gains production equal to forty times its population." | A town that passed 15 citizens before the card was seated pays nothing. So the seat that grew first, the committed one, gains least. | Goal exists (`townsAtPopulation`). Reward: **small extension**, a payout to each town in a scope, sized by its citizens. |
| The Engineers' Yards | Tier III, common, Economic. "Improvements beside a manufactory gain +4 production." | Tier III, common, a commission. "Goal: hold two manufactories. Reward: improvements beside a manufactory gain +3 production." | It pays nothing with no great engineer. | The same extension as The Citadel Works. |
| The Measure of the Land | Tier IV, uncommon, Civic. "Every town gains +1 science for every 25 hexes your empire owns, at most +10." | Tier IV, uncommon, a commission. "Goal: own 120 hexes. Reward: every town gains +1 science for every 30 hexes your empire owns, at most +10." | A flat card in Tier IV, with a limit. | Exists (`hexesOwned`). |

Notes:
- The Freedom of the City becomes one large moment: at least 1,800 production across three towns. The Tier III bar for a lump is 1,000.
- The limit on The Measure of the Land is the card's own. The user may want it removed.

### Commerce

| Card | Today | Proposed | Why it is weak today | Shape |
|---|---|---|---|---|
| The Customs Houses | Tier II, uncommon, Civic. "Customs houses gain +8 science and +8 culture." | Tier II, uncommon, a commission. "Goal: hold two customs houses. Reward: customs houses gain +6 science and +6 culture." | It pays nothing with no great merchant, and 16 a turn with one. | The same extension as The Citadel Works. |
| The Stipendium | Tier III, common, Military. "Your units gain +1 strength for every 50 gold you make each turn, at most +8." | Tier III, common, a commission. "Goal: make 200 gold each turn. Reward: your units gain +1 strength for every 75 gold you make each turn, at most +8." | A trading seat has few units and does not give a combat card a chair. The seat that makes the gold never uses the card. | Exists (`goldIncome`). |

Note: The Stipendium's limit is the card's own. With no limit, a seat that makes 2,000 gold a turn would gain +26 strength. That may be a broken combo the user wants; I left the limit in.

### Devotion

| Card | Today | Proposed | Why it is weak today | Shape |
|---|---|---|---|---|
| The Parishes | Tier II, common, Civic. "Each town you found starts out devout." | Tier II, common, a commission. "Goal: hold four devout towns. Reward: each town you found starts out devout." | It does nothing between foundings. A seat does not hold a chair for a town it may found. | Exists: `citiesAdmitted` with the devout test, as The State Church uses. A commission's lasting reward can carry a rule (The Anointing does). |
| The Mass Baptisms | Tier III, uncommon, Civic. "The first time a foreign town turns to your religion, gain science and culture equal to twenty times its population." | Tier III, uncommon, a commission. "Goal: six foreign towns follow your religion. Reward: science and culture equal to twenty times the population of each foreign town that follows your religion." | A committed seat converted its neighbours before Tier III. The card then pays for nothing. | **Small extension:** a count of foreign towns that follow the religion, and a payout sized by their citizens. |
| The Host Restored | Tier IV, uncommon, Military. "Your units heal an additional 20 in your towns keeping a rite." | Tier IV, uncommon, a commission. "Goal: keep a rite in six towns at once. Reward: your units heal an additional 20 in your towns." | A small defensive rule in the last tier. | Exists: `citiesAdmitted` with the `keepingRite` test. |

Note: part A proposes that The Field Mass (shared with Dominion, Tier III: proclamations heal units) becomes "capturing a town turns it to your religion". The Parishes keeps to towns you found, so the two do not overlap.

### Magisterial

| Card | Today | Proposed | Why it is weak today | Shape |
|---|---|---|---|---|
| The Envious Eye | Tier II, uncommon, Economic. "When a rival finishes a wonder you were building, your production moves to the next item." | Tier II, uncommon, a commission. "Goal: complete two wonders. Reward: when a rival finishes a wonder you were building, your production moves to the next item." | It is insurance. It pays nothing in most turns, so it loses its chair, and then it is absent on the one turn it matters. | Exists: the count of wonders completed, and a rule as a lasting reward. |

### Cards I did not convert, because they are ruled

- **The Mit'a** (Expansionist, III: a citizen spent on a levy returns twenty turns later) and **The Corvée** (Expansionist, IV: towns may levy a citizen toward the Magnum Opus). Both look like good charters. The list for Astra keeps the levy loop as it is and lists "any change to ... The Mit'a" as not chosen.
- **The Drill Masters** (Dominion: garrisoned units gain 1 experience each turn). The list for Astra moves it to Tier II and keeps the drill loop "with no change to either card".
- **The Hallowed Ground** and **The Naming Feasts** (Devotion). They were rite charters. The list for Astra made them plain cards that pay towns keeping a rite. They stay plain.
- **Spoils of War** (Dominion, II: pillaging a hex grants 50 gold and 15 culture). Part A proposes a grower for it. I leave it to part A.
- **The Second Seat** (Scientific, III, rare: a second copy of every empire building) and **The World's Exchange** (Commerce, IV: +20% production toward the Opus for each empire you trade with). Both are in the list for Astra. No change here.

## 4. New charters and commissions

### New charters

Six open a building that `data/buildings.json` holds today. Each building is marked as opened by a card, and no live card opens it. Their old charter rows are retired in `data/statecraft.json`, from before the decks rework. I could not find a ruling that cut the buildings. Question 3 at the end asks.

| Card | Deck, tier, rarity, type | Text | What the building does | Synergy | Shape |
|---|---|---|---|---|---|
| **The Instrument-Makers' Charter** | Scientific, III, common, Civic | "Opens Horology, which unlocks the Orrery." | Orrery: +1 science, +2 scholar renown, and +10% science within two hexes of a mountain. One in each town. | Raises scholar renown in every town. Readers: The Roll of Scholars (+4% production and culture for each scholar gained), The Doctorate (a scholar pays eight turns of culture), The Collected Works (scholars act twice). Also one more charter for the three charter counts. | Exists. Needs one charter technology row. |
| **The Mint Charter** | Commerce, II, uncommon, Economic | "Unlocks the Coinworks." | Coinworks: +2 gold, +1 merchant renown, and its town gains culture equal to 10% of its gold. | Turns gold into culture, the draft currency. Fed by Private Patronage (towns +25% gold) and Market Day (the capital gains +1 gold for each citizen). | Exists. The retired row `mintCharter` can be the base. |
| **The Goldsmiths' Charter** | Commerce, III, uncommon, Economic | "Unlocks the Gilded Hall, a building you buy with gold." | Gilded Hall: +6 gold, +2 culture and +1 merchant renown. It cannot be built, only bought. | One more purchase in every town. Readers: A Guild Commission (buy five buildings for a great-person draft), The Endowment (a purchase grants science equal to 25% of the gold), Bought and Paid For (+2% production and culture for each building bought), The Double Entry (cards that pay on a purchase pay twice). | Exists. |
| **The Almoners' Charter** | Devotion, III, uncommon, Civic | "Unlocks the Almshouse." | Almshouse: +1 culture, and its town may buy civilian units with faith. | Faith buys settlers and workers. This is the "towns gained" thread for a faith seat, and it is strong beside Expansionist. Readers: The Offering Chests (faith buys 25% more), The Parishes above. | Exists. The retired row `almshouseCharter` can be the base. |
| **The Justices' Charter** | Magisterial, III, uncommon, Civic | "Unlocks the Assize Court." | Assize Court: its town demands less happiness (the data row gives 15). | Raises spare happiness. Readers: The Good Years (the bonus from spare happiness is doubled) and the cards part D proposes. | Exists. The retired row `justicesCharter` can be the base. |
| **The Vizierate** | Magisterial, II, uncommon, Economic | "Unlocks The Vizier's Hall." | The Vizier's Hall: +30% production while its town's queue holds two or more items, and +1 engineer renown. | A production building for a wonder town. Fed by The Wonder Commonwealth (wonder towns gain +35% production and food). | Exists. The retired row `toolmakersCharter` can be the base. |

No new building, improvement or unit is needed. Three charter technologies are needed, all in Scientific (Pattern-Making, Sapping, Horology).

### New commissions

Each goal reads a count that the deck's way to play already makes. Three of the four touch a thread that crosses decks.

| Card | Deck, tier, rarity | Text | Reachable? | Thread and synergy | Shape |
|---|---|---|---|---|---|
| **Commission: The King's Peace** | Dominion, III, common | "Goal: hold a garrison in six towns. Reward: each town with a garrison gains +2 happiness." | Yes. In today's games Qin holds 9 to 13 towns by turn 75 to 90, and garrisons them for The Regimental Schools (each garrisoned unit gives its town +6 science and +6 production). | Spare happiness. A wide garrison seat is the seat with the worst happiness (as low as −29). Readers: The Good Years (the bonus from spare happiness is doubled). | Exists: `garrisonedTowns`; happiness for each town in a scope. |
| **Commission: The Lyceum** | Scientific, II, common | "Goal: hold 6 spare happiness. Reward: choose a great scholar." | Yes for a tall seat. Sejong was below zero on 105 of 627 turns, so it is not free. | Spare happiness and great people. The Herbalists' Charter (Physic Gardens give +2 happiness) raises it. The Garden of Epicurus (Scientific, III, rare: the bonus from spare happiness has no upper limit) reads it. | **Small extension:** a figure for spare happiness, beside `authoritySurplus`. |
| **Commission: The King's Highway** | Expansionist, III, uncommon | "Goal: join six towns to your capital by road. Reward: towns joined to your capital by road gain +2 happiness." | Yes. The deck already pays for roads: Provincial Councils (road-joined towns cost 1 less authority), The Mansiones (road-joined towns gain culture for each public work). | Spare happiness, for the wide seat. It gives a reason to finish the road net before The Mother City (IV, rare: the capital gains production and culture for each citizen in road-joined towns). | Exists: `citiesAdmitted` with the `connected` test. |
| **Commission: The Great Company** | Commerce, IV, uncommon | "Goal: spend 4,000 gold buying things. Reward: your gold buys 25% more." | Yes, in a few turns. The median seat makes about 300 gold a turn in the last age and the leaders far more. | Purchases. It makes every later purchase cheaper, so it multiplies Bought and Paid For, The Endowment and The Double Entry (all described above). Part E's purchase cards in other decks gain from it too. | The count of gold spent exists. The rule exists for faith (The Offering Chests); the gold side is to check. |

Names: I searched `data/` and `docs/decks/` for these names. "The Mint Charter" is the retired row's own name. The others had no match as a card name. A wider check comes before the build.

### Combinations these open

- **Charters held.** A Scientific seat with Commerce or Devotion can hold ten or more charters. The Great Catalogue then gives +100% production toward the Opus, and The Alchemists' Charter gives the warrior line +10 strength. The user removed The Great Catalogue's cap in the list for Astra, so I read this as wanted.
- **The purchase loop.** The Goldsmiths' Charter adds a purchase in every town, The Great Company makes each one cheaper, and The Double Entry pays each one twice.
- **Happiness for the wide war seat.** A Dominion and Expansionist seat that meets The King's Peace and The King's Highway gains +4 happiness in each town that has a garrison and a road. Part A rates this pair "Strong" already. This makes it stronger.
- **Faith settlers.** The Almoners' Charter with The Parishes: a town bought with faith starts devout, and each devout town feeds The State Church (hold six devout towns; +1 happiness for every two).

## 5. Late game check

What a committed seat could be dealt in Tiers III and IV after the changes. "Chair" says what the card asks of the council.

**Dominion**

| Tier | Card | Chair | What it gives |
|---|---|---|---|
| III | The Chartered Company (charter) | none | A melee unit to buy with gold. |
| III | The Victory Mint (commission, changed) | one turn for a conqueror | Gold on every later capture. |
| III | The King's Peace (commission, new) | one turn for a garrison seat | +2 happiness in each garrisoned town. |
| III | The Chosen Men (commission) | until three units become Elite | Elite units gain +1 movement and ignore zone of control. |
| III | A Victor's Peace (commission, rare) | a whole war | One more Wildcard chair. |
| IV | The Proconsuls (commission, changed) | one turn for a conqueror | +20% production and gold in captured towns. |
| IV | Hold the Capital (commission, rare) | one turn if a rival capital is held | A great general, and +25% production for twenty turns. |
| IV | The Grand Campaign (commission) | until three more captures | A great general, and science and culture by population. |

**Expansionist**

| Tier | Card | Chair | What it gives |
|---|---|---|---|
| III | The Barays, The Polders (charters) | none | A river reservoir that pays production for each farm beside it; farms on the coast. |
| III | The Freedom of the City (commission, changed) | one turn for a grown seat | One large payment of production in each large town. |
| III | The Engineers' Yards (commission, changed) | one turn with two manufactories | +3 production on improvements beside a manufactory. |
| III | The King's Highway (commission, new) | one turn with a road net | +2 happiness in road-joined towns. |
| IV | The Keeps (charter, rare) | none | A Keep that gains the yields of the hexes around it. |
| IV | The Measure of the Land (commission, changed) | one turn at 120 hexes | Science in every town by hexes owned. |
| IV | The Domesday Survey (commission) | one turn at 120 hexes and 40 improved tiles | +1 science for each improved tile worked. |

**Commerce**

| Tier | Card | Chair | What it gives |
|---|---|---|---|
| III | The Chartered Company (charter) | none | A melee unit to buy with gold. |
| III | The Goldsmiths' Charter (new) | none | The Gilded Hall to buy in each town. |
| III | The Stipendium (commission, changed) | one turn at 200 gold a turn | Strength for every unit, by gold made. |
| III | The Strongroom (commission) | one turn at 1,500 gold | A great merchant, and culture from the treasury. |
| III | A Guild Commission (commission) | until five buildings are bought | A free great-person draft. |
| III | The Harbour League (commission) | one turn with five Harbours | Science and culture on water hexes. |
| IV | The Great Company (commission, new) | a few turns of buying | Gold buys 25% more. |
| IV | The World's Fair (commission, rare) | one turn with four trade partners | Routes to other empires pay twice. |

**Devotion**

| Tier | Card | Chair | What it gives |
|---|---|---|---|
| III | The Call to Prayer (charter) | none | Holy sites press the religion twice as far. |
| III | The Almoners' Charter (new) | none | Civilian units bought with faith. |
| III | The Mass Baptisms (commission, changed) | one turn with six converted foreign towns | One large payment of science and culture. |
| III | The Anointing (commission) | one turn at 10 spare authority | The capital's rite is kept by every town. |
| III | The Conversion of Kings (commission, rare) | until a rival capital converts | A Prophet and 1,000 culture. |
| IV | The Host Restored (commission, changed) | one turn with six rites kept | Units heal 20 more in your towns. |
| IV | The Great Commission (commission, rare) | until half the world follows | +3 science and +3 culture for each following town. |

Devotion's Tier IV is still the thinnest. A later pass could add a charter there.

**Scientific**

| Tier | Card | Chair | What it gives |
|---|---|---|---|
| III | The Alchemists' Charter | none | The warrior line gains +1 strength for each charter. |
| III | The Gunfounders' Charter | none | The Tophane: military units 50% faster with +4 strength. |
| III | The Closed Book (rare) | none | A ten-turn lock on rivals' Magnum Opus. |
| III | The Armourers' Charter (changed) | none | Units upgrade with no strategic resource. |
| III | The Instrument-Makers' Charter (new) | none | The Orrery in each town: science and scholar renown. |
| III | The Lynx-Eyed Academy (commission) | one turn with three Academies | A scholar, and richer Academies. |
| IV | The Sappers' Charter (changed) | none | Siege hits remove a rival's Opus progress. |
| IV | The Sum of Knowledge (commission, changed) | one turn with the third age complete | Opus production for each technology known. |

Each charter also adds one to the three charter counts, so every charter is worth something to this seat.

**Magisterial**

| Tier | Card | Chair | What it gives |
|---|---|---|---|
| III | The Justices' Charter (new) | none | The Assize Court: less happiness demanded. |
| III | The Wonder of the Age (commission) | until 1,500 production goes into wonders | 250 culture and one more Wildcard chair. |
| III | The Paradise Garden (commission, rare) | one turn if a town works three works | Works pay more for each other work in the town. |
| IV | The Ideal City (commission, rare) | one turn if a town qualifies | That town's culture, science and production are doubled. |

Every chairless card also adds to Orders held, which The Universal Library and The Grand Retrospective read (both described in section 0).

## 6. Risks

**Too many chairless cards make the council matter less.**
- After the changes, about one hand in three in Tiers III and IV shows a charter or a commission. A seat takes perhaps half of them: five to seven chairless cards over the last two tiers, beside 8 to 11 chairs. The council still makes most of the seat's yield.
- The rewards are kept smaller than a seated card of the same tier, or they pay once. Only seated cards are doubled by cards such as The Privy Council (Magisterial, IV: cards in Wildcard chairs pay twice) and The Grand Vizier (Magisterial, II: the card in the first Economic chair pays twice).
- A draft spent on a chairless card is a draft not spent on a better seated card. That is a real choice, and it is the choice the user asked for.
- Cards that count seated cards (The Twelve Tables, The Boule, The Art Dealers, The Magnaura; section 0) gain nothing from these. Cards that count Orders held or charters held gain a lot. Watch The Great Catalogue and The Universal Library in play.
- The Royal Annals (+4% production and gold for each commission fulfilled, at most +28%) will reach its limit of seven more often. The user may want the limit raised or removed.

**Commissions the bots cannot pursue.**
- The bots price a commission by how near its goal is (`data/ai.json`, the `commission` block). I did not find code that steers a bot's play toward a goal, and I did not read the bot code in depth.
- This is the second reason for state goals. A bot that already holds five captured towns takes The Proconsuls and seats it for one turn. It needs no plan.
- Check in the build that a bot will put a met commission into a full Wildcard chair for one turn and then seat the old card again. If it will not, the bot gains nothing from the late commissions.
- The commissions that ask for acts stay hard for bots: A Victor's Peace, The Great Company, A Guild Commission. They are for people.

**Tedium of tracking goals.**
- A commission is open only while it is seated, and nearly all fit only a Wildcard chair. So a player holds at most **one open commission through Tier II, two at Tier III and three at Tier IV**. A chair won from a commission, or from the Doctrine The Council of Ten (two more Wildcard chairs), adds to that. In practice it is one or two.
- A late commission whose goal is already met has nothing to track. It is seated, paid and gone at the end of the turn.
- The cost is a small chore: move a Wildcard card out, seat the commission, and move the card back next turn. If playtests show this is tedious, the fix is a rule, not a card: a commission whose goal is met when it is drafted pays at once. That is a new rule, so it is the user's decision.
- Charters add no tracking. They add build choices. The six building charters each add one more thing to build or buy in each town, which is a cost in attention for a wide empire.

**Other risks.**
- Three new charter technologies must be placed on the user's tree chart.
- Two happiness commissions and one happiness building overlap with part D. Build them with part D, not before it.
- The "hold two works" pattern needs one small extension to a goal figure. Three conversions wait on it.

## Questions for the user

1. **Should a commission still need a chair until its goal is met?** Recommended: yes. It limits open goals to the Wildcard chairs, and the late goals here are met at once.
2. **Should The Ovation come back in Dominion?** It was cut on 2026-11-10 because the deck had few commissions: "Completing a commission gives every town +30% production for ten turns." Dominion would now have 13. Recommended: yes, at Tier II, as the deck's one reader of commissions.
3. **May the six buildings come back?** The Orrery, the Coinworks, the Gilded Hall, the Almshouse, the Assize Court and The Vizier's Hall are in the data with no live card to open them. Recommended: yes. If any was cut on purpose, its charter goes.

## Rulings this document touches

- "Levies, tended works, commissions and charters stay" (`deck-design.md`, 2026-10-13): followed.
- "Only the current band is dealt" (`deck-design.md`, 2026-10-13): this is why the late tiers need their own chairless cards.
- Charter technologies cost half their column (the list for Astra, rule B): the three new technologies follow it.
- Charter counts read every charter held, from any deck (the list for Astra): the new charters in Commerce, Devotion and Magisterial count.
- The Twelve Tables counts seated cards (commit 0ae108ef, today): no card here feeds it.
- Not undone: the retired charters, the folded rites, the levy loop, the drill loop, and every row of the list for Astra named in section 3.

## New shapes and small extensions

No new mechanic and no new player input. No card adds a percentage of combat strength, a cap that is not already on the card, or a penalty.

| Need | Used by | Size |
|---|---|---|
| A goal figure: hold N of a named great-person work | The Citadel Works, The Engineers' Yards, The Customs Houses | Small extension of `academyHexes` |
| A goal figure: every technology of a given age | The Sum of Knowledge | Small extension of `firstAgeResearchComplete` |
| A goal figure: spare happiness | The Lyceum | Small extension, beside `authoritySurplus` |
| A goal figure: foreign towns that follow your religion | The Mass Baptisms | Small extension of the following-towns count |
| A reward: a payout to each town in a scope, sized by its citizens | The Freedom of the City, The Mass Baptisms | Small extension of the each-town reward |
| The rule "gold buys more" for all purchases | The Great Company | To check; the faith side exists |
| Three charter technology rows | The Armourers', The Sappers' and The Instrument-Makers' Charters | Data, and a place on the tree |
| Six charter rows for buildings in the data | Section 4 | Data only |

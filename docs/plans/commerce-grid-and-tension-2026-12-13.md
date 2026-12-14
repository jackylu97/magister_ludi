# Commerce: the grid of objects, and where the deck needs tension

Date: 2026-12-13. Design only. Nothing is built. The Commerce deck in this file is the deck of record, `docs/plans/commerce-build-spec-2026-12-13.md`: retired cards are out, changed texts are the ruled texts, and the 39 new cards are in. The other five decks are the live rows of `data/decks/*.json`. A script made the tables and checked every card name and text.

The user: "every deck has it's own synergies with great people improvements, but magisterial has it as a focus. Ideally, each 'build' has support from all other decks in the same way". And on tension: "i think the tension does make the game interesting."

## Decisions for the user

1. **Two rewords that make a choice (T1, T2).** The Endowment pays by the gold you keep, and The Scholars' Roads pays a route that stays on a post. I recommend both. They change two old cards and add nothing.
2. **Interest and spending (T3).** The Money Lenders pays interest only in a turn with no purchase. This changes a card you ruled "keep as is", so it is your call. I recommend it, because interest is the one place where holding gold always wins.
3. **The last two cards that read spare copies (T4, T5).** Cut Commission: The Great Embassy and reword Export Guilds. I recommend both, from your ruling that spare copies are "a bit unfun to track".
4. **Cards in the other decks (X1 to X6).** I recommend that you do not build them now. Keep them as the list for each deck's own pass. The grid shows where the gaps are.
5. **The order of work.** Build the plain cards and the post rules first, and a small test tool, before the fourteen new shapes. Part 3 has the reasons. I recommend it.

# Part 1. The grid

## How to read it

- **A row is an object** that one deck owns. **A column is a deck.** A cell holds that deck's cards that read the object or make more of it.
- **Full:** two or more of the deck's own cards, in two or more bands. **Thin:** one card, or shared cards only, or own cards in one band. **Empty:** no card.
- A shared card is counted under each deck that can draw it, and it never makes a cell full. A seat sees a shared card in one hand of four, so a build cannot count on one.
- **The method.** A script matched each card's effect fields and its text against a pattern for the row. I read the great people row and Commerce's three rows card by card. The other seven rows are the script's result, and I checked samples only.
- **The rows.** I split two of the user's rows, because the data reads them as separate things: public works and improved land, and technologies and science buildings. The luxury row also counts a card that names plantations, because 11 of the 13 plantation goods are luxuries.

## The marks

| Object (owner) | Magisterial | Commerce | Dominion | Expansionist | Devotion | Scientific |
|---|---|---|---|---|---|---|
| **Great people and their works** (Magisterial) | full (27 own, 9 shared) | full (18 own, 2 shared) | full (14 own, 1 shared) | full (3 own, 1 shared) | full (3 own, 4 shared) | full (18 own, 3 shared) |
| **Things bought with gold** (Commerce) | full (2 own, 3 shared) | full (19 own, 6 shared) | full (2 own, 5 shared) | thin (2 own, 0 shared) | full (11 own, 5 shared) | thin (2 own, 1 shared) |
| **Trade routes and trading posts** (Commerce) | empty (0 own, 0 shared) | full (25 own, 4 shared) | thin (0 own, 1 shared) | empty (0 own, 0 shared) | thin (0 own, 1 shared) | thin (1 own, 2 shared) |
| **Luxury hexes and luxuries held** (Commerce) | empty (0 own, 0 shared) | full (25 own, 4 shared) | empty (0 own, 0 shared) | thin (1 own, 2 shared) | full (3 own, 2 shared) | empty (0 own, 0 shared) |
| **Ranked units and garrisons** (Dominion) | thin (0 own, 1 shared) | thin (2 own, 2 shared) | full (17 own, 4 shared) | thin (1 own, 0 shared) | thin (1 own, 0 shared) | thin (0 own, 1 shared) |
| **Public works** (Expansionist) | thin (1 own, 0 shared) | empty (0 own, 0 shared) | empty (0 own, 0 shared) | full (5 own, 1 shared) | thin (0 own, 1 shared) | thin (1 own, 0 shared) |
| **Improved land** (Expansionist) | full (2 own, 3 shared) | full (10 own, 4 shared) | full (11 own, 2 shared) | full (26 own, 7 shared) | full (9 own, 4 shared) | full (10 own, 4 shared) |
| **Rites** (Devotion) | thin (0 own, 1 shared) | full (2 own, 1 shared) | empty (0 own, 0 shared) | empty (0 own, 0 shared) | full (14 own, 5 shared) | thin (0 own, 3 shared) |
| **Holy sites, relics and missions** (Devotion) | thin (0 own, 1 shared) | empty (0 own, 0 shared) | empty (0 own, 0 shared) | empty (0 own, 0 shared) | full (3 own, 2 shared) | thin (0 own, 1 shared) |
| **Technologies and charters** (Scientific) | thin (0 own, 2 shared) | thin (0 own, 2 shared) | full (2 own, 1 shared) | thin (1 own, 1 shared) | thin (1 own, 2 shared) | full (29 own, 8 shared) |
| **Science buildings** (Scientific) | empty (0 own, 0 shared) | empty (0 own, 0 shared) | thin (1 own, 0 shared) | thin (0 own, 1 shared) | thin (0 own, 2 shared) | full (8 own, 3 shared) |

What the marks say:

- **Great people and their works are shared by every deck.** 6 of 6 cells are full. Each deck has its own work (the Academy, the customs house, the citadel, the manufactory, the holy site) and its own cards on it.
- **Improved land is shared too.** 6 of 6 cells are full, because every deck has cards on farms, mines or pastures. It is a wide object, and the cards on it rarely meet on one hex.
- **Commerce's three objects are nearly private.** Trade routes: no other deck has a card of its own that names a route, except one Scientific charter. Luxuries: only Devotion has a full cell, and it reaches them through plantations. Buying: three decks have "your gold buys more" cards, but few cards pay at the purchase.
- **The same is true of the other decks' objects.** Rites, public works, technologies and ranks are full in their owner's column and thin or empty elsewhere.
- So the user's reading is right. Great people are shared by design. The land is shared by habit. Every other object belongs to one deck.

## The model: great people and their works

**Magisterial: full (27 own, 9 shared)**

- Commission: The Eighth Wonder, band 1: Goal: complete a wonder. Reward: a free great-person draft, and each wonder you hold gives +3 culture.
- The Landmark Bounds, band 1: Laying a great-person work claims every unowned hex beside it.
- The Laureate, band 1: Towns working a great-person work gain +5 culture and +3 science.
- The Overseers of Works, band 1: Each time you gain a great person, your capital gains 100 production for each age you have reached.
- The Panegyric, band 1: When one of your great people acts, you gain one free reroll.
- The Wandering Muse, band 1: On draft: gain a free great-person draft.
- The Workshop at Olympia, band 1: +3 renown a turn for each wonder you hold.
- Commission: The Patron's Gallery, band 2: Goal: hold three great-person works. Reward: a free great-person draft and 200 culture.
- Letters Patent, band 2: Your great people's acts pay double.
- The Hall of Heroes, band 2: Your units gain +2 strength for each family of great person you have gained.
- The Honoured Dead, band 2: Gains +5 science and +5 production in your capital each time you gain a great person.
- The Quarter of Masters, band 2: A great-person work beside another great-person work gives +4 culture and +4 production.
- The Sed Festival, band 2: On draft: gain a free great-person draft.
- The Spirit Way, band 2: Your wonders count as great-person works.
- The Symposium, band 2: Each time one of your great people acts, you are dealt a free Order hand.
- The Vizierate, band 2: Unlocks The Vizier's Hall. It gives +1 engineer renown a turn and +30% production while its town queues two or more items.
- Commission: The Paradise Garden, band 3: Goal: have one town work three great-person works. Reward: each great-person work gives +2 of its own yield for each other work in its town.
- The Masters' Domain, band 3: Worked great-person works give +6 food and +6 production.
- Commission: The Ideal City, band 4: Goal: have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled.
- The Divine Proportion, band 4: The bonuses your cards give great-person works are doubled.
- The Grand Retrospective, band 4: On draft: gain 40 culture, science and production for each wonder, great-person work and Order you hold.
- The Last Commission, band 4: Spending a great person (at most once a turn, only while a city funds the Great Work) adds 150 Great Work points for each age you have reached.
- The Nine Jewels, band 4: On draft: gain two free great-person drafts.
- The Processional Way, band 4: Hexes beside two or more great-person works give +10 culture and +10 science.
- The Pull of the Masters, band 4: Each turn, each great-person work takes one unworked hex beside it from a rival town.
- The Second Summons, band 4: Your great people may act twice.
- Commission: The Theatre of the World, band 5: Goal: hold 20 Orders, seated or not. Reward: a bead, and a great person to call.
- Looted Art (shared), band 2: Capturing a city grants 50 culture for each wonder and great-person work you hold.
- Sacred Commissions (shared), band 2: Towns with a Holy Site build wonders 30% faster.
- The Casting of Lots (shared), band 2: When you reroll a hand, gain 25 renown.
- The Hanlin Academy (shared), band 2: +20% renown toward scholars. Great-person works give +2 science.
- The Patrons' Ledger (shared), band 2: Buying anything with gold grants renown equal to 10% of the gold paid.
- The Patrons' Quarter (shared), band 2: Great-person works gain +2 production and +2 culture for each gold building in their town.
- Sacred Patronage (shared), band 3: You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs.
- The House of Wisdom (shared), band 3: Towns working an Academy build wonders 30% faster.
- The Sculpted Landscape (shared), band 3: Farms beside a great-person work gain +2 food and +2 culture.

**Commerce: full (18 own, 2 shared)**

- Commission: The Trade Mission, band 1: Goal: trade with two empires at once. Reward: a great merchant.
- Commission: The Customs Houses, band 2: Goal: hold two customs houses. Reward: customs houses gain +6 science and +6 culture.
- Commission: The Great Embassy, band 2: Goal: lend three luxuries at once. Reward: a great merchant.
- Commission: The Hanse Towns, band 2: Goal: hold a Market in six towns. Reward: a great merchant, and each Market gives +2 culture.
- Houses of Account, band 2: Establishing a trading post grants 40 renown toward great merchants.
- The Entrepôt, band 2: Improved luxury hexes beside a customs house gain +3 gold and +2 culture.
- The Merchant Consuls, band 2: On draft: choose a great merchant.
- The Mint Charter, band 2: Unlocks the Coinworks. It gives +2 gold and +1 merchant renown a turn. Its town gains culture equal to 10% of its gold.
- The Money Changers' Bridge, band 2: Gold buildings in a town that works a customs house give +2 renown toward great merchants and +2 gold.
- The Weigh House, band 2: A customs house gains +3 gold and +3 production for each improved resource beside it.
- A Court of Merchants, band 3: Gain +50% renown, but great-person offers contain only Great Merchants.
- A Guild Commission, band 3: Goal: buy five buildings with gold or faith. Reward: a free great-person draft.
- Commission: The Alum of Tolfa, band 3: Goal: hold a luxury that no other empire holds. Reward: a great merchant, and that luxury counts as two for your cards.
- Merchant Princes, band 3: You may buy great-person drafts with gold.
- The Company of the Staple, band 3: Your great merchants may act twice.
- The Goldsmiths' Charter, band 3: Unlocks the Gilded Hall, a building you buy with gold. It gives +6 gold, +2 culture and +1 merchant renown a turn.
- The Lombard Bankers, band 3: Each customs house gains +1 gold for every 100 gold in your treasury.
- The Strongroom, band 3: Goal: hold 1,500 gold. Reward: a great merchant, and culture equal to a fifth of your treasury.
- The Patrons' Ledger (shared), band 2: Buying anything with gold grants renown equal to 10% of the gold paid.
- The Patrons' Quarter (shared), band 2: Great-person works gain +2 production and +2 culture for each gold building in their town.

**Dominion: full (14 own, 1 shared)**

- Commission: Clear the Frontier, band 1: Goal: clear 2 barbarian camps. Reward: choose a great general.
- The Castle Demesne, band 1: Citadels give +5 food and +5 production.
- The General Staff, band 1: Each Barracks gives +5 production and +2 general renown.
- Commission: The Border Fortress, band 2: Goal: plant a citadel. Reward: choose a great general.
- Commission: The Citadel Works, band 2: Goal: hold two citadels. Reward: citadels gain +6 science and +6 general renown.
- The Grass Crown, band 2: Capturing a city grants 200 renown, favouring great generals, doubled if the city holds a wonder.
- The Taker of Cities, band 2: Your units beside one of your great generals gain +5 strength against towns.
- The Bakufu, band 3: A town with a citadel gains +25% production, science and culture.
- The Master of Soldiers, band 3: On draft: choose a great general.
- The Mural Crown, band 3: Gaining a great person grants 200 science and culture for each great general you have gained.
- Up Through the Ranks, band 3: Each time one of your units becomes an Elite, gain 250 renown, favouring great generals.
- Commission: Hold the Capital, band 4: Goal: hold a rival capital. Reward: a great general, and +25% production in every town for twenty turns.
- Commission: The Grand Campaign, band 4: Goal: capture three cities. Reward: a great general, and science and culture equal to forty times their population.
- The Marshalate, band 4: Your great generals' aura gives +1 more strength for each great general you have gained this game, at most +5.
- Looted Art (shared), band 2: Capturing a city grants 50 culture for each wonder and great-person work you hold.

**Expansionist: full (3 own, 1 shared)**

- The Stepwells, band 2: Workers may dig one stepwell in each town, on flat land with no fresh water: +2 food and +1 renown toward great engineers, and the hexes beside it have fresh water.
- A Court of Engineers, band 3: Gain +50% renown, but great-person offers contain only great engineers.
- Commission: The Engineers' Yards, band 3: Goal: hold two manufactories. Reward: improvements beside a manufactory gain +3 production.
- The Sculpted Landscape (shared), band 3: Farms beside a great-person work gain +2 food and +2 culture.

**Devotion: full (3 own, 4 shared)**

- Temple Estates, band 2: A holy site gains +2 food and +2 production for each improved hex beside it.
- The Old Holy Places, band 2: Holy sites gain +1 faith and +1 culture for every ten turns they have stood.
- The Pilgrim Towns, band 3: Holy sites gain +1 production and +1 culture for each town in the world that follows your religion.
- Sacred Commissions (shared), band 2: Towns with a Holy Site build wonders 30% faster.
- The Casting of Lots (shared), band 2: When you reroll a hand, gain 25 renown.
- Sacred Patronage (shared), band 3: You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs.
- The Monastic University (shared), band 3: Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites.

**Scientific: full (18 own, 3 shared)**

- Commission: The Old Learning, band 1: Goal: know every technology of the first age. Reward: choose a great scholar.
- The Librarians' Charter, band 1: Opens Cataloguing, which unlocks the Mouseion: +4 scholar renown, and +2 culture for each empire building you hold.
- The Royal Tutors, band 1: +2 scholar renown each turn for each science building.
- The Scholars' Fame, band 1: Completing a technology grants scholar renown equal to a twentieth of its cost.
- The Invitations, band 2: The first time you complete each empire building, gain a great scholar.
- The Latin Quarter, band 2: Hexes on or beside an Academy gain +2 science and +1 culture.
- The Lecture Halls, band 2: An Academy gains +2 science for each science building in its town.
- The Old Academy, band 2: Academies gain +3 food and +3 production.
- The Paper-Makers' Charter, band 2: Opens Papermaking, which unlocks the Scriptorium: +2 science, and +10% science beside an Academy.
- The Roll of Scholars, band 2: +4% production and culture for each great scholar you have gained this game, at most +28%.
- The Royal Charter Commission, band 2: Goal: complete a charter technology. Reward: a great scholar and 100 culture.
- The Strategikon, band 2: Your units gain +4 strength within two hexes of an Academy.
- The Wandering Scholars, band 2: Towns of twelve or more citizens may send a citizen away for science equal to five times their citizens and scholar renown equal to two times their citizens. The citizen returns ten turns later.
- The Collected Works, band 3: Your great scholars may act twice.
- The Doctorate, band 3: Gaining a great scholar grants culture equal to eight turns of your culture.
- The Lynx-Eyed Academy, band 3: Goal: hold three Academies. Reward: a great scholar, and Academies gain +5 science and +5 culture.
- The Nizamiyya, band 3: Academies yield 50% more.
- The Invisible College, band 4: On draft: choose two great scholars.
- The Hanlin Academy (shared), band 2: +20% renown toward scholars. Great-person works give +2 science.
- The House of Wisdom (shared), band 3: Towns working an Academy build wonders 30% faster.
- The Monastic University (shared), band 3: Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites.

## Commerce: things bought with gold

**Magisterial: full (2 own, 3 shared)**

- The Cornerstone, band 0: Towns build wonders, culture buildings and public works 25% faster. Your gold buys 25% more culture buildings.
- Magnificence, band 3: You may buy a wonder you are building with culture, one culture for each hammer it still needs.
- The Painted Chapels (shared), band 1: Finishing or buying a faith building gives you one free reroll.
- The Patrons' Ledger (shared), band 2: Buying anything with gold grants renown equal to 10% of the gold paid.
- Sacred Patronage (shared), band 3: You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs.

**Commerce: full (19 own, 6 shared)**

- Land Speculation, band 0: Claiming a hex by purchase, by an outpost or by founding a town grants 5 culture.
- The Open Market, band 0: Your gold buys 25% more.
- Civic Receipts, band 1: Buying a building grants culture equal to 25% of the gold or faith paid.
- The Planters' Charter, band 1: Unlocks the Plantation House, a building you buy with gold. The building gives +2 food and +2 gold on each plantation its town works.
- The Ten Thousand, band 1: Military units you buy with gold start as Veterans.
- Names in Stone, band 2: +1% science and culture for every 400 gold you have spent buying this game.
- The Cinque Ports, band 2: Unlocks the Wharf, a building you buy with gold in a town with a Harbour. It gives +2 gold and room for one more trade route.
- The Fondaco, band 2: Unlocks the Fondaco, a building you buy with gold: +2 gold, and the trading post in its town pays twice.
- The Kontor, band 2: Your capital may spend a citizen. For ten turns, your gold buys 100% more there.
- The Muster Rolls, band 2: Your units gain +1 strength for every five military units you have bought this game.
- A Guild Commission, band 3: Goal: buy five buildings with gold or faith. Reward: a free great-person draft.
- Merchant Princes, band 3: You may buy great-person drafts with gold.
- The Endowment, band 3: Buying a building grants science equal to 25% of the gold or faith paid.
- The Gilded Scaffold, band 3: You may buy world wonders with gold.
- The Goldsmiths' Charter, band 3: Unlocks the Gilded Hall, a building you buy with gold. It gives +6 gold, +2 culture and +1 merchant renown a turn.
- Bought and Paid For, band 4: +2% production and culture for each building you have bought with gold or faith, at most +30%.
- The Campaign Chest, band 4: Military units you bought gain +1 strength for every 400 gold in your treasury.
- The Double Entry, band 4: Cards that pay when you buy something pay twice.
- Commission: The Emperor's Alchemists, band 5: Goal: spend 5000 gold buying. Reward: a bead.
- The Votive Accounts (shared), band 1: Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20.
- The Army Contractors (shared), band 2: Buying a military unit grants its town production equal to a quarter of the gold paid.
- The Patrons' Ledger (shared), band 2: Buying anything with gold grants renown equal to 10% of the gold paid.
- Mercenary Contracts (shared), band 3: Military units you buy cost no upkeep for twenty turns.
- Professional Soldiers (shared), band 3: Units you purchase gain +3 combat strength.
- The Chartered Company (shared), band 3: Unlocks the Company Guard, a melee unit you buy with gold.

**Dominion: full (2 own, 5 shared)**

- The Spear Makers, band 0: +40% production toward military units. Your gold buys 40% more military units.
- The Victor's Works, band 2: In towns you captured, your gold buys 100% more.
- The Shrine Guards (shared), band 1: Towns with a Shrine may buy melee units with faith.
- The Army Contractors (shared), band 2: Buying a military unit grants its town production equal to a quarter of the gold paid.
- Mercenary Contracts (shared), band 3: Military units you buy cost no upkeep for twenty turns.
- Professional Soldiers (shared), band 3: Units you purchase gain +3 combat strength.
- The Chartered Company (shared), band 3: Unlocks the Company Guard, a melee unit you buy with gold.

**Expansionist: thin (2 own, 0 shared)**

- The Centuriation, band 1: Your gold buys 100% more hexes.
- The Land Hunger, band 1: Towns build settlers 50% faster. Your gold buys 50% more settlers.

**Devotion: full (11 own, 5 shared)**

- Consecrated Labor, band 1: Towns with a Shrine may buy settlers and workers with faith.
- The Gifts of the Faithful, band 1: Towns with a Shrine may buy culture and faith buildings with faith.
- The Offering Chests, band 2: Your faith buys 25% more.
- The Second Prophet, band 2: Prophets and apostles you buy start with one extra charge.
- The Almoners' Charter, band 3: Unlocks the Almshouse. It gives +1 culture and lets its town buy civilian units with faith.
- The Consecration Feast, band 3: Finishing or buying a faith building grants its town food and culture equal to ten times its population.
- The Fabric Fund, band 3: Buying a building with faith grants its town production equal to a quarter of the faith paid.
- The Offered Stones, band 3: +4 culture for each building you have bought with faith.
- The Pious Masons, band 3: Towns with a Cathedral may buy a half-built wonder with faith.
- The Soldiers of God, band 3: Military units you buy with faith gain +6 strength.
- The Last Offering, band 4: Your faith buys 50% more Great Work points.
- The Monastery Libraries (shared), band 1: Towns with a Shrine may buy science buildings with faith. Temples give +2 science.
- The Painted Chapels (shared), band 1: Finishing or buying a faith building gives you one free reroll.
- The Shrine Guards (shared), band 1: Towns with a Shrine may buy melee units with faith.
- The Votive Accounts (shared), band 1: Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20.
- Sacred Patronage (shared), band 3: You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs.

**Scientific: thin (2 own, 1 shared)**

- The City Architects, band 2: +30% production towards buildings and wonders of your current age. Your gold buys 30% more buildings of your current age.
- The City Benefactors, band 2: In towns of ten or more citizens, your gold buys 50% more when buying buildings.
- The Monastery Libraries (shared), band 1: Towns with a Shrine may buy science buildings with faith. Temples give +2 science.

## Commerce: trade routes and trading posts

**Magisterial: empty (0 own, 0 shared)**

- No card.

**Commerce: full (25 own, 4 shared)**

- The First Caravan, band 0: On draft: gain a caravan, and room for one more trade route.
- Provisioning Contracts, band 1: Domestic routes grant their destination +2 food and +2 production, doubled if the destination holds a garrison.
- Houses of Account, band 2: Establishing a trading post grants 40 renown toward great merchants.
- The Capitulations, band 2: Each foreign town with your trading post lends you a luxury you lack. You cannot lend these luxuries in a deal.
- The Caravan Masters, band 2: Room for one more trade route for every three towns that hold your trading post.
- The Cinque Ports, band 2: Unlocks the Wharf, a building you buy with gold in a town with a Harbour. It gives +2 gold and room for one more trade route.
- The Common Road, band 2: Establishing a trading post grants science and culture equal to four turns of your gold income.
- The Consulate of the Sea, band 2: A town of yours that sends a sea route gains +2 gold on each water hex it works.
- The Exchange, band 2: +5% science and culture for each other empire that holds one of your trading posts.
- The Far Factories, band 2: Each trading post gives +1 gold and +1 culture for every 10 hexes between it and your capital.
- The Fondaco, band 2: Unlocks the Fondaco, a building you buy with gold: +2 gold, and the trading post in its town pays twice.
- The Tea Horse Road, band 2: Your trade routes give +1 gold and +1 culture for every six hexes they travel.
- The Treaty Ports, band 2: Your towns that send a trade route to another empire gain +25% production.
- The Wool Towns, band 2: Your trade routes pay +2 gold for each gold building in their destination.
- Commission: The Spice Fleet, band 3: Goal: run four sea routes at once. Reward: eight turns of your gold income, and your sea routes cannot be plundered.
- The Feitorias, band 3: Each town holding your trading post gives you +1 science and +1 culture for every two of its citizens.
- The Flanders Galleys, band 3: A sea route to a town that holds your trading post pays twice.
- The Free Ports, band 3: Your trading posts give 50% more yields, doubled in coastal towns.
- The Grain Barges, band 3: Your domestic trade routes pay their destination +1 food and +1 production for every three citizens of their origin.
- The Return Leg, band 3: Your trade routes between your own towns also pay their origin everything they pay their destination.
- The Scholars' Roads, band 3: Your routes pay twice their science and culture.
- The Silk Caravans, band 3: Your trade routes pay +1 gold and +1 culture for each different luxury you hold.
- The Treasure Fleet, band 3: Your sea routes pay twice their gold and culture.
- The Most Favoured Nation, band 4: Your trading posts in the towns of an empire you have a deal with pay twice.
- The World's Fair, band 4: Goal: trade with four empires. Reward: your trade routes to other empires pay twice as much.
- The Patent Trade (shared), band 1: Your trade routes to other empires pay +2 gold for each technology you know that no empire you have met knows.
- Pilgrim Markets (shared), band 2: Trade routes to or from a town that follows your religion gain +3 gold and +3 faith.
- The University Roads (shared), band 2: Your trade routes pay their origin +1 science for every four citizens of the origin.
- The Provincial Caravans (shared), band 3: Your trade routes to towns you captured pay twice as much.

**Dominion: thin (0 own, 1 shared)**

- The Provincial Caravans (shared), band 3: Your trade routes to towns you captured pay twice as much.

**Expansionist: empty (0 own, 0 shared)**

- No card.

**Devotion: thin (0 own, 1 shared)**

- Pilgrim Markets (shared), band 2: Trade routes to or from a town that follows your religion gain +3 gold and +3 faith.

**Scientific: thin (1 own, 2 shared)**

- The Printers' Charter, band 2: Opens Printing: +1 trade route, and you may build the Aldine Press, one in your empire: +1 culture for each technology you know.
- The Patent Trade (shared), band 1: Your trade routes to other empires pay +2 gold for each technology you know that no empire you have met knows.
- The University Roads (shared), band 2: Your trade routes pay their origin +1 science for every four citizens of the origin.

## Commerce: luxury hexes and luxuries held

**Magisterial: empty (0 own, 0 shared)**

- No card.

**Commerce: full (25 own, 4 shared)**

- Salt Tithes, band 0: Improving a luxury hex grants its town +3 gold and +3 culture for 20 turns. Stacks.
- The Emporia, band 0: Improved luxury hexes gain +2 food.
- The Palace Stores, band 0: Your capital gains +2 production and +2 culture for each different luxury you hold.
- Export Guilds, band 1: Each luxury you lend to another empire in a deal gives your capital +4 culture and +2 production.
- The Dye Works, band 1: Improved luxury hexes gain +2 culture.
- The Estate Lands, band 1: Improving a luxury hex claims the unowned hexes beside it.
- The Mercers' Company, band 1: A town that works an improved luxury gains +1 gold and +1 culture for each different luxury you hold.
- The Pepper Sacks, band 1: Gains +1 gold and +1 culture each time you improve a luxury hex or receive a luxury in a deal.
- The Planters' Charter, band 1: Unlocks the Plantation House, a building you buy with gold. The building gives +2 food and +2 gold on each plantation its town works.
- The Tenant Farms, band 1: An improved luxury hex gains +1 gold for each improved hex beside it.
- Commission: The Great Embassy, band 2: Goal: lend three luxuries at once. Reward: a great merchant.
- Numidian Cavalry, band 2: Unlocks Numidian Cavalry: a Horseman with +1 strength for each luxury you hold.
- The Capitulations, band 2: Each foreign town with your trading post lends you a luxury you lack. You cannot lend these luxuries in a deal.
- The Champagne Fairs, band 2: Opens the Fair, a rite paid in gold: for ten turns its town gains +2 gold and +2 culture for each different luxury you hold.
- The Entrepôt, band 2: Improved luxury hexes beside a customs house gain +3 gold and +2 culture.
- The Old Vines, band 2: A work on a luxury that has stood 30 turns gains +2 gold and +2 culture.
- The Putting-Out Houses, band 2: Improved luxury hexes gain +1 science for each gold building in their town.
- The Spice Exchange, band 2: Every city gains +2% science and +2% culture for each different luxury you hold, doubled for each luxury that only you hold.
- The Tiraz, band 2: Goal: hold five different luxuries. Reward: every town gains +1 production for each different luxury you hold.
- Commission: The Alum of Tolfa, band 3: Goal: hold a luxury that no other empire holds. Reward: a great merchant, and that luxury counts as two for your cards.
- The Latifundia, band 3: Improved luxury hexes pay twice their yields.
- The Monopoly, band 3: For each luxury that only you hold, every town gains +5 gold and +3 culture.
- The Reciprocal Tariff, band 3: A luxury you receive in a deal counts as two for your cards.
- The Silk Caravans, band 3: Your trade routes pay +1 gold and +1 culture for each different luxury you hold.
- The Casa da Índia, band 4: Your cards count every copy of a luxury you hold. Extra copies pay the luxury's yields but give no extra innate happiness.
- The Country Fair (shared), band 0: Luxury resources gain +1 gold.
- The Merchant Shrines (shared), band 0: Towns working an improved luxury gain +2 faith.
- The Incense Road (shared), band 1: +2 faith for each different luxury you hold.
- The Provincial Fair (shared), band 2: Towns with a Market gain +2 gold on plantations, camps and pastures.

**Dominion: empty (0 own, 0 shared)**

- No card.

**Expansionist: thin (1 own, 2 shared)**

- The Three Sisters, band 1: Farms beside a plantation or pasture gain +2 food and +2 production.
- The Country Fair (shared), band 0: Luxury resources gain +1 gold.
- The Provincial Fair (shared), band 2: Towns with a Market gain +2 gold on plantations, camps and pastures.

**Devotion: full (3 own, 2 shared)**

- Lay Offerings, band 0: Pastures, camps and plantations gain +1 faith and +1 food.
- The Megaliths, band 0: Workers may raise one stone circle in each town, on flat land: +2 faith and +1 culture, and +1 faith more for each pasture, camp or plantation beside it.
- The Temple Herds, band 2: Pastures, camps and plantations gain +1 food and +1 production for each building that supplies faith in their town, at most +3 of each.
- The Merchant Shrines (shared), band 0: Towns working an improved luxury gain +2 faith.
- The Incense Road (shared), band 1: +2 faith for each different luxury you hold.

**Scientific: empty (0 own, 0 shared)**

- No card.

## What the other decks could do with Commerce's objects

One line for each thin or empty cell. An example card is given where the deck has a flat card to give up, so that no band grows. Each example is plain: one effect, on a rule that every deck shares.

| Cell | Mark | What the deck could do, in its own currency | Example | It replaces |
|---|---|---|---|---|
| Luxuries, Magisterial | empty | Luxuries feed its wonders. | **X1**, band 0: "+5% production toward wonders for each different luxury you hold." | **The Quarry Gangs** (band 0: "Quarries give +1 production and +1 culture.") |
| Routes, Magisterial | empty | A route to a town with a wonder or a great work pays culture. | No example. Magisterial has no flat card in the bands where routes exist. | |
| Routes, Dominion | thin | A garrison guards the route. | **X2**, band 1: "A trade route to or from a town with a garrison pays +3 gold." | **The Naadam** (band 1: "Pastures and camps gain +2 culture.") |
| Luxuries, Dominion | empty | A garrison town gets more from its estates. | **X3**, band 0: "Towns with a garrison gain +1 gold and +1 culture on improved luxury hexes." | **The Grain Tribute** (band 0: "+1 food and +1 production in every city.") |
| Routes, Expansionist | empty | A route carries the old town's public works to the new town. | **X4**, band 2: "Domestic trade routes give their destination +1 food for each public work in their origin." | **The Hedgerows** (band 2: "Farms beside a forest or jungle gain +3 food.") |
| Buying, Expansionist | thin | A bought hex feeds its town. | **X5**, band 0: "Buying a hex grants its town food equal to half the gold paid." | **Sweet Water** (band 0: "Tiles beside a river or lake gain +1 food.") |
| Luxuries, Expansionist | thin | It has **The Three Sisters** (band 1: "Farms beside a plantation or pasture gain +2 food and +2 production.") and two shared cards. | No example. The cell needs one more own card at most. | |
| Routes, Devotion | thin | A town on a route gains faith. | **X6**, band 0: "A town that sends or receives a trade route gains +2 faith and +1 culture." | **The Tithe Barns** (band 0: "Cities with a Granary gain +1 faith and +1 production.") |
| Buying, Scientific | thin | It has two "gold buys more" cards in band 2. A purchase could pay science at the moment. | No example. The flat Scientific cards (**The Scribes**, **The Almanac**, **The Scribes' Hall**) were ruled on 2026-12-03. | |
| Routes, Scientific | thin | It has a charter that gives a route, and two shared cards. | No example, for the same reason. | |
| Luxuries, Scientific | empty | Luxury hexes gain science for each science building in their town, as The Putting-Out Houses does with gold buildings. | No example, for the same reason. | |

- X2 and X4 read a route, which Commerce players send. They pay nothing in a seat that sends no routes, so each needs a floor check in its own deck's pass.
- None of the six pays a percentage of another deck's yields, and none "counts twice".

# Part 2. Tension in Commerce

## What tension is

**Two things the player wants, which cannot both be had, decided again several times in a game.** A card that only adds a yield makes no tension. Two cards make tension when they both want the same scarce thing.

The scarce things in a Commerce game:

1. Gold in hand, against gold spent.
2. A caravan kept on its route, against a caravan moved to a new town.
3. Route slots: home or abroad, land or sea.
4. Where the next post goes.
5. Citizens on luxury hexes, against other hexes.
6. Chairs.
7. A luxury kept, against a luxury lent.
8. A merchant's act, against its work.
9. One rich town, against many towns.
10. The capital's citizens, and a town's one rite.

## The audit

| Scarce thing | Cards that pull one way | Cards that pull the other way | Is the choice real? |
|---|---|---|---|
| 1. Gold in hand or spent | Hold: **The Nest Egg** (band 0: "Your capital gains +1 culture for every 40 gold in your treasury."), **The Aerarium** (band 1: "+2 happiness, doubled while your treasury holds 300 gold or more."), **The Bank of Saint George** (band 3: "Your empire gains +1 science for every 40 gold in your treasury."), **The Lombard Bankers** (band 3: "Each customs house gains +1 gold for every 100 gold in your treasury."), **The Deposit Banks** (band 4: "Gold buildings provide +1 gold for every 200 gold in your treasury."), **The Campaign Chest** (band 4: "Military units you bought gain +1 strength for every 400 gold in your treasury."), **The Money Lenders** (band 4: "Earn interest equal to 4% of your treasury each turn, with no cap."), **The Gold Florin** (band 3: "Your treasury counts as twice its size for your cards.") | Spend: **Civic Receipts** (band 1: "Buying a building grants culture equal to 25% of the gold or faith paid."), **Private Patronage** (band 2: "Purchasing a building grants +3 gold and +3 science in that city for 10 turns. Stacks."), **The Endowment** (band 3: "Buying a building grants science equal to 25% of the gold or faith paid."), **The Cloth Halls** (band 3: "Purchased buildings give +1 science and +1 culture."), **Names in Stone** (band 2: "+1% science and culture for every 400 gold you have spent buying this game."), **The Muster Rolls** (band 2: "Your units gain +1 strength for every five military units you have bought this game.") | **Mostly no.** See the arithmetic below. With two "hold" cards seated, to hold is always right. |
| 2. A caravan kept or moved | Move: **The Common Road** (band 2: "Establishing a trading post grants science and culture equal to four turns of your gold income."), **Houses of Account** (band 2: "Establishing a trading post grants 40 renown toward great merchants."), **The Caravan Masters** (band 2: "Room for one more trade route for every three towns that hold your trading post."), and every card that counts posts | Keep: **The Flanders Galleys** (band 3: "A sea route to a town that holds your trading post pays twice.") | **No, on land.** I found no cost to cancel a route and send the caravan to a new town (`docs/trade.md`). A new route pays as an old one does. So to move on is always right, and that makes a chore. At sea The Flanders Galleys gives a reason to stay. |
| 3. Route slots | Home: **Provisioning Contracts** (band 1: "Domestic routes grant their destination +2 food and +2 production, doubled if the destination holds a garrison."), **The Grain Barges** (band 3: "Your domestic trade routes pay their destination +1 food and +1 production for every three citizens of their origin."), **The Return Leg** (band 3: "Your trade routes between your own towns also pay their origin everything they pay their destination.") | Abroad: **The Treaty Ports** (band 2: "Your towns that send a trade route to another empire gain +25% production."), **The Exchange** (band 2: "+5% science and culture for each other empire that holds one of your trading posts."), **The Capitulations** (band 2: "Each foreign town with your trading post lends you a luxury you lack. You cannot lend these luxuries in a deal."). Sea: **The Treasure Fleet** (band 3: "Your sea routes pay twice their gold and culture."), **Commission: The Spice Fleet** (band 3: "Goal: run four sea routes at once. Reward: eight turns of your gold income, and your sea routes cannot be plundered.") | **Yes, early.** Each slot is one of four kinds. Later the deck gives slots freely (The Caravan Masters, the Wharf, a Market in each new town), and the price of a caravan becomes the limit. That price is paid from the treasury, so it still makes a choice. |
| 4. Where the next post goes | Far: **The Far Factories** (band 2: "Each trading post gives +1 gold and +1 culture for every 10 hexes between it and your capital."). Coastal: **The Free Ports** (band 3: "Your trading posts give 50% more yields, doubled in coastal towns."). A new empire: The Exchange. | A large town: **The Feitorias** (band 3: "Each town holding your trading post gives you +1 science and +1 culture for every two of its citizens."). A town with a luxury you lack: The Capitulations. An empire you have a deal with: **The Most Favoured Nation** (band 4: "Your trading posts in the towns of an empire you have a deal with pay twice.") | **Yes. This is the best choice in the deck.** One town is rarely far, coastal, large and new at once. Each card seated changes the answer. |
| 5. Citizens on luxury hexes | **The Emporia** (band 0: "Improved luxury hexes gain +2 food."), **The Dye Works** (band 1: "Improved luxury hexes gain +2 culture."), **The Tenant Farms** (band 1: "An improved luxury hex gains +1 gold for each improved hex beside it."), **The Old Vines** (band 2: "A work on a luxury that has stood 30 turns gains +2 gold and +2 culture."), **The Putting-Out Houses** (band 2: "Improved luxury hexes gain +1 science for each gold building in their town."), **The Entrepôt** (band 2: "Improved luxury hexes beside a customs house gain +3 gold and +2 culture."), **The Latifundia** (band 3: "Improved luxury hexes pay twice their yields.") | **The Stato da Mar** (band 3: "Water hexes pay twice their yields."), **The Weigh House** (band 2: "A customs house gains +3 gold and +3 production for each improved resource beside it.") | **No.** A town has more citizens than good hexes, so it works them all. The cards only add. I would accept that: the estate is a thing the player builds, as an Academy town is. |
| 6. Chairs | Each "counts twice" card needs its plain cards seated beside it. | | **Yes.** A seat has 5, 8 or 11 chairs. A doubler and four cards under it leave little room. This is the real limit on every stack below. Note: 7 charters and 12 commissions in the deck take no chair once they are done. |
| 7. A luxury kept or lent | Keep it to yourself: **The Monopoly** (band 3: "For each luxury that only you hold, every town gains +5 gold and +3 culture."), **The Spice Exchange** (band 2: "Every city gains +2% science and +2% culture for each different luxury you hold, doubled for each luxury that only you hold."), **Commission: The Alum of Tolfa** (band 3: "Goal: hold a luxury that no other empire holds. Reward: a great merchant, and that luxury counts as two for your cards.") | Trade it: **The Reciprocal Tariff** (band 3: "A luxury you receive in a deal counts as two for your cards."), **The Pepper Sacks** (band 1: "Gains +1 gold and +1 culture each time you improve a luxury hex or receive a luxury in a deal."), **Export Guilds** (band 1: "Each luxury you lend to another empire in a deal gives your capital +4 culture and +2 production."), **Commission: The Great Embassy** (band 2: "Goal: lend three luxuries at once. Reward: a great merchant.") | **Yes.** To lend a luxury gives it to a rival, so it is no longer yours alone. A player with The Monopoly and The Reciprocal Tariff must choose for each luxury. |
| 8. A merchant's act or its work | Work: The Weigh House, The Entrepôt, The Lombard Bankers, **Commission: The Customs Houses** (band 2: "Goal: hold two customs houses. Reward: customs houses gain +6 science and +6 culture."), **The Money Changers' Bridge** (band 2: "Gold buildings in a town that works a customs house give +2 renown toward great merchants and +2 gold.") | Act: **The Company of the Staple** (band 3: "Your great merchants may act twice."). The act pays eight turns of gold, which every treasury card then counts. | **Yes.** The base rule makes the choice, and both sides have cards. |
| 9. One rich town or many | One: **The Rialto** (band 3: "Towns with three or more gold buildings gain +25% gold and +25% science."), The Putting-Out Houses, The Money Changers' Bridge, **The Garum Works** (band 1: "+1 happiness for each fishing boat in your borders, and +3 gold in each town that works three or more.") | Many: **The Mercers' Company** (band 1: "A town that works an improved luxury gains +1 gold and +1 culture for each different luxury you hold."), **The Arte del Cambio** (band 3: "Every town gains +1% gold and +1% science for each gold building you hold."), **Commission: The Hanse Towns** (band 2: "Goal: hold a Market in six towns. Reward: a great merchant, and each Market gives +2 culture."), **The Bastides** (band 1: "Towns you found start with a Market.") | **Yes.** Each purchase is a third gold building in the rich town or a first Market in a new one. |
| 10. The capital's citizens, a town's rite | **The Kontor** (band 2: "Your capital may spend a citizen. For ten turns, your gold buys 100% more there.") | **The Forced Loan** (band 2: "Your capital may spend a citizen for eight turns of your gold income."). And **Market Day** (band 0: "Towns with a Market may hold a market day, a rite paid in gold: for ten turns the town gains +1 gold for every citizen.") against **The Champagne Fairs** (band 2: "Opens the Fair, a rite paid in gold: for ten turns its town gains +2 gold and +2 culture for each different luxury you hold."): a town keeps one rite at a time. | **Yes**, when both of a pair are seated. |

**The arithmetic for gold in hand.** Take 800 gold.

- **Held,** with The Nest Egg and The Bank of Saint George seated, it pays +20 culture and +20 science each turn, for as long as it is held. The Money Lenders adds 32 gold each turn, which also compounds.
- **Spent,** it buys 200 hammers of building (`goldPerHammer` is 4). A building of that size pays a few yields each turn. Civic Receipts and The Endowment add 200 culture and 200 science once.
- So the lump from the two receipt cards is worth ten turns of holding. After ten turns, holding is ahead and stays ahead. With The Gold Florin it is ahead after five.
- In a seat with treasury cards, the best play is to buy almost nothing. The buying cards and the treasury cards then cannot sit in one council. That is a choice at the draft, but it is made once, not several times.

**Pairs that make a decision when both are seated.**

- The Monopoly and The Reciprocal Tariff: keep a luxury to yourself, or swap it.
- The Far Factories and The Free Ports: a far town, or a coastal town.
- The Exchange and The Feitorias: a new empire, or a large town.
- The Rialto and Commission: The Hanse Towns: gather gold buildings, or spread Markets.
- The Kontor and The Forced Loan: the capital's citizen buys cheaply, or pays a lump.
- The Campaign Chest and The Muster Rolls: gold kept makes the bought army stronger, and gold spent on a new unit does too.
- The Aerarium and any purchase: stay above 300 gold, or dip below it.

**Where the deck only adds.**

- The luxury hex (row 5).
- The treasury readers. Seven cards count the same gold and none of them competes with another.
- The route doublers. See below.

## Where the deck is over the top

Multipliers and "counts twice" cards, against the plain cards under them. Shared cards and Doctrines are not counted.

| Theme | Multipliers | Plain cards they multiply | Ratio | Reading |
|---|---|---|---|---|
| Trade routes | 5: **The Scholars' Roads** (routes pay twice their science and culture), The Treasure Fleet (sea routes pay twice their gold and culture), The Flanders Galleys (a sea route to a post town pays twice), **The World's Fair** (routes abroad pay twice, after a goal), The Return Leg (domestic routes also pay their origin) | 5: **The Tea Horse Road**, **The Silk Caravans**, **The Wool Towns**, Provisioning Contracts, The Grain Barges | 5 to 5 | **Too many.** One sea route abroad to a post town can have four of the five on it. |
| Trading posts | 3: The Free Ports, **The Fondaco** (the post in its town pays twice), The Most Favoured Nation | 2 and the base pay: The Far Factories, The Feitorias | 3 to 2 | **Thin under the multipliers** since The Factors' Houses was cut. I would leave it: each multiplier asks for a place, a purchase or a deal. |
| The treasury | 1: The Gold Florin | 7: The Nest Egg, The Aerarium, The Bank of Saint George, The Lombard Bankers, The Deposit Banks, The Campaign Chest, The Money Lenders | 1 to 7 | The ratio is good. **The interest is the problem:** it compounds, and The Gold Florin makes it 8% a turn. |
| Gold buildings | 1: **The Arte di Calimala** (gold buildings count twice) | 9: **Commercial Education**, **The Livery Halls**, The Arte del Cambio, The Deposit Banks, The Putting-Out Houses, The Wool Towns, The Money Changers' Bridge, **The Market Writ**, the reward of The Hanse Towns | 1 to 9 | Good. |
| Luxuries held | 3: The Reciprocal Tariff, the reward of The Alum of Tolfa, **The Casa da Índia** (band 4) | 7: **The Palace Stores**, The Mercers' Company, The Spice Exchange, **The Tiraz**, The Champagne Fairs, The Silk Caravans, **Numidian Cavalry** | 3 to 7 | Acceptable. Each of the three needs a deal, a goal or band 4. |
| The luxury hex | 1: The Latifundia | 6: The Emporia, The Dye Works, The Tenant Farms, The Old Vines, The Putting-Out Houses, The Entrepôt | 1 to 6 | Good. |
| Buying | 1: **The Double Entry** (band 4: cards that pay on a purchase pay twice) | 3: Civic Receipts, Private Patronage, The Endowment | 1 to 3 | Thin, since The Strongbox and The Paymasters were cut. It is a band 4 card, so I would leave it. |

**Stacks that multiply each other with no cost but chairs:**

- The Arte di Calimala, The Deposit Banks and The Gold Florin: gold for each gold building, times the treasury, with both counts doubled. Four times the plain card.
- The Arte di Calimala, The Putting-Out Houses and The Latifundia: science on a luxury hex for each gold building, with the count doubled and the hex doubled. Four times.
- The Gold Florin and The Money Lenders: interest on interest at twice the rate.
- The first two are three chairs each and need two rares. The user asked for a few combinations of that kind, so I would keep them. The third needs no skill and no place, and I would change it (T3).

## Proposals

Seven. Five are rewords or cuts of cards in the deck of record. One is a rule reading. None adds a card.

| # | Kind | Card | Today | Proposed | The choice it makes |
|---|---|---|---|---|---|
| T1 | Reword | **The Endowment**, band 3, common | Buying a building grants science equal to 25% of the gold or faith paid. | Buying a building grants science equal to a tenth of the gold left in your treasury. | Gold in hand against gold spent. The card pays at the purchase, by what the player keeps. So the best play is a large reserve and steady purchases from above it. Each purchase asks how far to dip. It joins the treasury cards and the buying cards in one council. |
| T2 | Reword | **The Scholars' Roads**, band 3, common | Your routes pay twice their science and culture. | A trade route to a town that holds your trading post pays twice its science and culture. | A caravan kept against a caravan moved. When a post is established, the route to it doubles. The player then chooses: keep the doubled route, or move on for the lump of The Common Road and a new post. It also takes one unconditional doubler away. |
| T3 | Reword. **Against a ruling:** on 2026-12-13 the user ruled "keep as is" when I proposed to double it at peace | **The Money Lenders**, band 4, rare | Earn interest equal to 4% of your treasury each turn, with no cap. | Earn interest equal to 4% of your treasury each turn that you buy nothing, with no cap. | Gold in hand against gold spent, each turn. It keeps "no cap". It ends the case where holding always wins, because a turn of buying now has a price and a turn of waiting has a reward. Players will gather their purchases into one turn, which The Kontor already asks for. |
| T4 | Cut | **Commission: The Great Embassy**, band 2 (new, approved 2026-12-13) | Not built. | Do not build it. | Its goal is to lend three luxuries at once, so the player must hold and track spare copies. The user ruled that out after approving the card. Commission: The Trade Mission (trade with two empires) and The World's Fair (trade with four) are the goals for deals. Band 2 goes to 32 cards. |
| T5 | Reword | **Export Guilds**, band 1, uncommon | Each luxury you lend to another empire in a deal gives your capital +4 culture and +2 production. | Each empire you have a deal with gives your capital +4 culture and +2 gold. | A deal kept against its price. It no longer counts copies lent and it no longer pays production. Each deal ends after 20 turns, so the player decides again to renew it. |
| T6 | Rule reading | Every card that says a route "pays twice" | Not stated. | Percentages on one route add, and are applied once. Four "pays twice" cards on one route make five times its pay, not sixteen. | It is the rule the yields already follow (riders on one occasion add before they multiply once). It keeps the route doublers from multiplying each other. |
| T7 | Interface | The notice for a new post | The notice names the town. | The notice also offers "send this caravan to a new town" and "keep this route". | A caravan kept against a caravan moved. With T2 the choice is real. This makes it one press, so it is a decision and not a chore. |

What I do not propose, and why:

- **No change to the luxury hex.** It only adds, and it is the deck's engine.
- **No cut of an approved multiplier.** The chairs limit the stacks, and T6 limits the routes.
- **No change to The Caravan Masters** (one more route for every three post towns). It is a loop: posts give routes and routes give posts. The price of a caravan is the brake. If a playtest shows ten or more routes, change it then.
- **No new card.** Every proposal is on a card the deck has.
- **T2 and The Flanders Galleys.** With T2, a sea route to a post town has both cards on it. By T6 they add. If the user wants one card for this job, cut The Flanders Galleys and keep T2, which works on land and sea.

After T1 to T5 the deck has 109 own cards. Band 2 has 32.

# Part 3. The approach

## How to find the deep interactions and the dead cards without full games

| Option | What it finds | What it misses | Cost |
|---|---|---|---|
| **A. A table of card pairs, from the data.** A script reads every card's effect row and lists the pairs in a seat's pool that read the same quantity, where one raises what the other reads, or where both want the same scarce thing (a slot, a citizen of the capital, a rite, the treasury). | Dead pay-offs (a reader with fewer than three raisers at its band). Stacks that multiply. Pairs that compete. It is the audit of Part 2, done for every deck and kept current. | Sizes. It cannot say which side wins. | Small. A script and a test file. No game code. |
| **B. A council test on saved positions.** A headless script loads a saved game, seats a council that we name, and reads what each card pays (`explainCardImpact` in `src/sim/cardImpact.ts`). It then removes one card, or changes one fact such as the treasury, and reads again. | The size of each card in a real empire. The margin of a pair (both, one, neither). Whether a choice flips: is 800 gold worth more held or spent, at turn 80 and at turn 160? | The feel. It does not play forward. | Small to medium. The reading exists. It needs five or six saved positions from bot games, and a way to seat a council in a test. |
| **C. A late start for a person.** A saved bot game at the start of band 2, with the user in a Commerce seat and a hand that we choose. Thirty minutes of play covers one band. | The feel of a build, and chores. Only a person finds these. | Early game, and luck of the draft. | Medium. It needs a dev command that deals a chosen hand, because a save is a command log and the hand must be in the log. |
| **D. Bot games with a log for each card:** offered, picked, turns seated, yield paid. | Cards never picked, cards that pay nothing, a deck that wins too much. | Tension. A bot does not weigh a choice as a person does, and a card it plays badly looks weak. | Small, if Astra's measurements already log these. I did not check that. |

**Recommendation: A and B first, then C once.**

- A and B need no new game rule, and they answer the questions of Part 2 with numbers. B is the tool that would have told us that holding gold always wins.
- C is worth one session of the user's time for each deck, after A and B have removed the dead cards.
- D runs beside them and needs no decision.

## The order of work

Build so that a playtest can overturn a decision at little cost.

1. **The plain part of the spec.** Retire the 15 rows. Change and add the cards on shapes that exist (31 cards). Add the post rules R1 to R3 and the Harbour ruling R4. These are data rows and three small rules, and they hold most of the deck's choices: where a post goes, held gold, the estate.
2. **The tools A and B,** on that deck. Run them. They cost less than one new shape.
3. **T1 to T6,** if the user approves them. Each is a text on an existing shape, or a rule reading. T1 needs a grant from the treasury on a purchase, which is a small shape.
4. **The new shapes that carry several cards:** the post multiplier (three cards), the "counts twice" targets (three cards), the commission figures (three cards after T4), the timed town bonus (two cards). Run tool B again after each.
5. **The rest, after the user's session (C):** the rite paid in gold, the salt pan, and the shapes that serve one card each (the levy for gold, the route line that counts buildings, the count times a count, strength from a count). These are the most work for each card, and the most likely to change.
6. **The interface** for posts (the element on the map, the hover, the notice) goes with step 1, because the post choices cannot be seen without it. The goods list, the reserve line and the deals tab can wait for step 5.

## What I could not check

- **The grid's other rows.** I read the great people row and Commerce's three rows. The other seven rows are a pattern match, and a card can be missing or wrongly counted there.
- **The cost of moving a caravan.** I found none in `docs/trade.md`. I did not read the code for a hidden one, such as turns with no pay while the caravan travels.
- **What may be lent.** I did not confirm if a player can lend the only copy of a luxury. If only spare copies can be lent, row 7 of the audit is weaker.
- **The arithmetic for held gold** uses first guesses for card sizes. Tool B would measure it.
- **If Astra's bot runs log offers and picks for each card.** Option D's cost depends on it.
- No number in the X or T proposals is measured.

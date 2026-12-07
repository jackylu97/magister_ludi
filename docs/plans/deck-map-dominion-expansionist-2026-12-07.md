# Deck map: Dominion and Expansionist, read by builds

Date: 2026-12-07. The request is in `docs/flags.md`, "Deck maps for every deck, read by builds". This file follows the form of `docs/plans/deck-map-2026-12-03.md` (Commerce and Scientific). Nothing in this file is built. Every card name and text is from `data/decks/*.json` on branch `decks`.

## Summary

- **Dominion** has 116 live cards (89 of its own and 27 shared). Only 28 (24%) are standing yields. It has 26 moment cards and 13 commissions. It is the deck nearest to the goal.
- Dominion's complete builds: great generals and citadels, ranks, captures, and barbarian camps (bands 0 and 1 only).
- Dominion's half builds: kills, units lost, units gained, raiding, commissions. Only bonuses: garrisons (11 cards), military buildings, pastures.
- **Expansionist** has 105 live cards (82 of its own and 23 shared). 46 (44%) are standing yields, and 34 of those have no act, place, moment or mark.
- Expansionist's complete builds: levies, settling, unique improvements.
- Expansionist's half builds: land claims and outposts, great engineers and manufactories, ordinary improvements. Only bonuses: roads, public works, authority and happiness, terrain.
- Complete first in Dominion:
  - **The garrison as the soldier's home.** The Regimental Schools (today: each garrisoned unit gives its town +6 science and +6 production) lets a ranked unit retire into a town for a lasting bonus. Standing Garrisons (today: +12% production and culture for each garrisoned unit) pays only for a Veteran or Elite garrison.
  - **Commissions.** The Grain Tribute (today: +1 food and +1 production in every city) gains +1 of each for every commission you complete.
- Complete first in Expansionist:
  - **Land claims.** The Rope Stretchers (today: +1 science for every three improved tiles in a town) pays science when you claim a hex. Commission: The Measure of the Land (today: band 4, own 120 hexes) moves to band 2 with a goal of 60 hexes.
  - **Great engineers.** The Thermae (today: each public work gives its town +2 science) gives engineer renown for each public work. Old Workings (today: mines, quarries and lumber mills gain +3 production) pays a manufactory for each of those beside it.
- I propose 3 changes for Dominion and 4 for Expansionist. None needs a new shape. Three need a check in the build.

## How to read the map

The columns and tags are the same as in the map of 2026-12-03. In short:

- **Band** is the tier in which a card is dealt, 0 to 5.
- **Kind:** *standing yield* (flat, counts, or multiplies), *moment* (a *grower* pays each turn and grows at a moment), *rule*, *commission*, *charter*, and *other* (on draft, a levy, a military card, a production or buying bonus).
- **Raises** and **Reads** use the deck's list of quantities and moments in section 3.
- **Qualities** are my judgement:
  - *act*: the card pays on, or opens, an order that the player gives at a time and place of their choice (an attack, a capture, a levy, a worker's build, a purchase). A unit or building that finishes in the queue does not count;
  - *place*: the pay depends on where the player puts something (a unit, a town, an improvement);
  - *moment*: the pay arrives as an event;
  - *mark*: the card leaves a new thing on the map or in a town.
- **Link:** *connected* (another live card of the deck raises what this card reads, or reads what it raises), *currency only* (the only link is the deck's currency: units for Dominion, food for Expansionist), or *island*.
- **An island is not always a weak card.** Play supplies some quantities with no card: barbarian camps, units lost, pastures, terrain. A card that reads one of these has no raiser in the deck, so the table calls it an island.

**A build** has the five parts that great people have:

1. **Supply:** something the player grows on purpose. For great people it is renown.
2. **An act:** a moment where the player does something and chooses. For great people: which person, and the act or the work.
3. **A place or object:** it lands where the player picks, and it stays visible. For great people: the work on a hex, and the legacy.
4. **A reward** that is worth the effort.
5. **Cards that widen and multiply it:** cards that raise the supply, cards that pay at the act, cards that count the objects, and one or two rare cards that change its rules.

A build changes what the player does on the map. A standing yield does not. Section 5 of each deck marks each part **present**, **thin** or **missing**, and gives one verdict: **complete build**, **half build** or **only bonuses**.

**Cards changed on 2026-12-03.** I propose nothing for them. In Expansionist: The Kermis (Each town gains +1 food and +1 production for every three points of spare happiness.) and Veteran Colonies (A military unit with a rank in one of your towns may retire. The town gains two citizens, and a lasting +4 food and +4 production for each rank the unit holds.). Dominion has none.

## Dominion

### 1. What a Dominion player does

The deck design says: "Your army is your economy. Training, keeping and using units sustains a working state." The user's picture (2026-10-20) adds: a goal-oriented deck, many commissions that use soldiers actively, soldiers gained and deployed to cities, early tempo, and late bonuses for captured cities.

From the data, a Dominion player does these things more than other players:

- fights: kills pay, losses pay, and units earn ranks;
- clears barbarian camps in the first two bands;
- captures towns, and holds them;
- calls great generals and plants citadels;
- keeps a military unit in each town;
- takes commissions. Thirteen of the deck's cards are commissions.

The deck gives up development at home, unless it keeps acting.

### 2. Every live card

**Band 0** (12 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Blood Brothers | rare | A barbarian unit you kill joins your side. | rule | units | kills | act, moment, mark | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 14 more |
| Blooded Spears | common | Military units gain +2 strength. | other: military | kills | - | - | **connected**: feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| Rites of Passage (shared) | common | Gaining a military unit grants 12 faith. | moment | faith | units | moment | **connected**: feeds The Oriflamme, The Shrine Guards, The Crusader Orders |
| Sword and Plough | common | Each city with a garrison gains +1 culture and +2 production. | standing yield, flat | - | garrisons | place | **connected**: fed by The Frontier Militia, The Auxilia |
| The Bards' Praise | common | Killing a unit grants culture equal to its strength. | moment | - | kills | act, moment | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 14 more |
| The Captured Arms | common | +1 science for every unit you have killed this game, no cap. | standing yield, counts | - | kills | act | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 14 more |
| The Frontier Militia (shared) | common | Each town you found starts with a melee unit. | other | units, garrisons | towns founded | mark | **connected**: fed by The Ver Sacrum; feeds Sword and Plough, Martial Law, The Standing Army and 8 more |
| The Grain Tribute | common | +1 food and +1 production in every city. | standing yield, flat | - | - | - | **island** |
| The Horse Herds | common | Worked pastures and camps give +1 food and +1 production. | standing yield, flat | - | pastures | - | **island** |
| The Outriders | common | Clearing a barbarian camp grants 20 production to every town. | moment | - | camps | act, moment | **island** |
| The Spear Makers | common | +40% production toward military units. Your gold buys 40% more military units. | other: production or buying | units | - | - | currency only |
| The Ver Sacrum | rare | On draft: gain a Settler and a melee unit. | other: on draft | units, towns founded | - | moment, mark | **connected**: feeds The Frontier Militia |

**Band 1** (29 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: Clear the Frontier | common | Goal: clear 2 barbarian camps. Reward: choose a great general. | commission | generals, commissions | camps | act, moment, mark | **connected**: feeds The Castle Demesne, Commission: The Border Fortress, Commission: The Citadel Works and 6 more |
| Commission: The First Province | uncommon | Goal: capture a town. Reward: towns you captured gain +6 gold and +3 happiness. | commission | commissions | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Ovation |
| Field Academies (shared) | uncommon | Your first kill each turn grants 25 science for each age you have reached. | moment | - | kills | act, moment | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 14 more |
| Honours of the Legion | uncommon | Each time one of your units earns a rank, gain science and culture equal to its strength. | moment | - | ranks | moment | **connected**: fed by The Training Cadre, The Drill Masters, The Field of Mars and 1 more |
| Horse Lords | rare | Mounted units gain +3 strength and +1 movement. | other: military | kills | - | - | **connected**: feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| Martial Law | common | Each garrisoned unit grants its city +2 happiness and +4 food. | standing yield, counts | - | garrisons | place | **connected**: fed by The Frontier Militia, The Auxilia |
| Songs of the Fallen | rare | Killing or losing a unit grants science and culture equal to twice its strength. | moment | - | kills, losses | act, moment | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 14 more |
| The Barbarian Frontier (shared) | uncommon | Clearing a barbarian camp claims its hex and the unowned hexes around it. | rule | hexes | camps | act, place, moment, mark | **island** |
| The Captive Craftsmen | uncommon | Gains +2 science and +2 production each time you pillage a hex. | moment (grower) | - | raiding | act, moment | **connected**: fed by The Swift Riders, The Horde |
| The Castle Demesne | uncommon | Citadels give +5 food and +5 production. | standing yield, flat | - | generals | place | **connected**: fed by Commission: Clear the Frontier, The General Staff, Commission: The Border Fortress and 6 more |
| The Farming Garrisons (shared) | common | Hexes with a fortified unit gain +1 food and +1 production. | standing yield, flat | - | units | place | currency only |
| The Foederati | uncommon | Clearing a barbarian camp adds 2 citizens to your capital. | moment | citizens | camps | act, moment | **connected**: feeds The Muster of the Fields, Examinations of State, The Sutlers |
| The Gathering Host | uncommon | Gains +1 science and +1 culture each time you gain a military unit. | moment (grower) | - | units | moment | currency only |
| The General Staff | common | Each Barracks gives +5 production and +2 general renown. | standing yield, counts | generals | military buildings | - | **connected**: feeds The Castle Demesne, Commission: The Border Fortress, Commission: The Citadel Works and 5 more |
| The Muster Charter | uncommon | Unlocks the Conscript, a light melee unit with 30 strength and 70 health. | charter | units | - | mark | currency only |
| The Muster of the Fields (shared) | uncommon | Towns of 5 or more citizens may spend a citizen to raise a melee unit. | other: levy | units, levies | citizens | act, place, moment, mark | **connected**: fed by The Foederati; feeds The Soldiers' Households |
| The Naadam | common | Pastures and camps gain +2 culture. | standing yield, flat | - | pastures | - | **island** |
| The Oriflamme (shared) | uncommon | Military units beside one of your religious units gain +4 strength. | other: military | kills | faith | - | **connected**: fed by Rites of Passage, The Sacred Host, The Field Mass; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| The Pacified Marches | uncommon | +1 authority and +5 culture for each barbarian camp you have cleared, at most +8 and +40. | standing yield, counts | authority | camps | act | **connected**: feeds The Loyal Provinces, The Missi Dominici |
| The Quartermasters | common | Worked strategic resources gain +3 food and +3 production. | standing yield, flat | - | - | - | **island** |
| The Sacred Host (shared) | uncommon | Kills grant faith equal to the strength of the unit you killed. | moment | faith | kills | act, moment | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 14 more; feeds The Oriflamme, The Shrine Guards, The Crusader Orders |
| The Shrine Guards (shared) | common | Towns with a Shrine may buy melee units with faith. | rule | units | faith | act | **connected**: fed by Rites of Passage, The Sacred Host, The Field Mass |
| The Soldiers' Households | uncommon | Needs a levy. After a town spends a citizen, it gains +3 happiness for ten turns. | other: levy | - | levies | act, place, moment | **connected**: fed by The Muster of the Fields |
| The Standing Army (shared) | uncommon | Garrisoned units cost no upkeep. | other | - | garrisons | place | **connected**: fed by The Frontier Militia, The Auxilia |
| The Swift Riders | uncommon | Mounted units may move after attacking, and pillage without spending movement. | rule | raiding, kills | - | act | **connected**: feeds Blood Brothers, The Bards' Praise, The Captured Arms and 11 more |
| The Sword of State (shared) | common | On draft: gain a melee unit. It costs no upkeep. | other: on draft | units | - | moment, mark | currency only |
| The Training Cadre | common | Units gained in a town with a Barracks start as Veterans. | other: military | ranks | military buildings, units | place | **connected**: feeds Honours of the Legion, The Veterans' Roll, Commission: The Chosen Men and 5 more |
| The Upstarts | uncommon | Your units gain +5 strength against an empire that knows more technologies than you. | other: military | kills | - | - | **connected**: feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| War Foundries | rare | Towns with a Barracks gain gold equal to 30% of their production. | standing yield, counts | - | military buildings | - | **island** |

**Band 2** (34 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: Take the City | uncommon | Goal: capture a city of 8 or more citizens. Reward: each city you capture grants 250 science and 250 culture per age. | commission | commissions | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Ovation |
| Commission: The Border Fortress | uncommon | Goal: plant a citadel. Reward: choose a great general. | commission | generals, commissions | generals | act, place, moment, mark | **connected**: fed by Commission: Clear the Frontier, The General Staff, Commission: The Citadel Works and 5 more; feeds The Castle Demesne, Commission: The Citadel Works, The Ovation and 5 more |
| Commission: The Citadel Works | common | Goal: hold two citadels. Reward: citadels gain +6 science and +6 general renown. | commission | generals, commissions | generals | place, moment | **connected**: fed by Commission: Clear the Frontier, The General Staff, Commission: The Border Fortress and 5 more; feeds The Castle Demesne, Commission: The Border Fortress, The Ovation and 5 more |
| Commission: The Decisive Battle | uncommon | Goal: kill 10 units. Reward: your military units gain +3 strength. | commission | kills, commissions | kills | act, moment | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 13 more; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| Conquered Archives | common | Captured cities gain +5 science and +5 culture, and +5 more of each for each science building they hold. | standing yield, counts | - | captures | - | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| Examinations of State (shared) | rare | Garrisoned towns gain +1 science and +1 culture for every three citizens. | standing yield, counts | - | garrisons, citizens | place | **connected**: fed by The Frontier Militia, The Foederati, The Auxilia |
| Hegemony | rare | Towns you captured cost 1 less authority. | rule | authority | captures | - | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Loyal Provinces, The Missi Dominici |
| Looted Art (shared) | uncommon | Capturing a city grants 50 culture for each wonder and great-person work you hold. | moment | - | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| Master Bowyers | rare | Ranged and siege units gain +1 range. | other: military | kills, captures | - | - | **connected**: feeds Blood Brothers, The Bards' Praise, The Captured Arms and 30 more |
| Siege Works | common | Siege units gain +1 movement and +4 strength against towns. | other: military | captures | - | - | **connected**: feeds Commission: The First Province, Commission: Take the City, Conquered Archives and 20 more |
| Spear-won Land | uncommon | +3% production and science for each town you have captured. | standing yield, counts | - | captures | act | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| Spoils of War | uncommon | Gains +3 gold a turn each time you pillage a hex or plunder a trader, and pays 15 culture each time. | moment (grower) | - | raiding | act, moment | **connected**: fed by The Swift Riders, The Horde |
| Stockpiles | common | Cities gain +4 food and +1 happiness per defensive building. | standing yield, counts | - | military buildings | - | **island** |
| The Amabutho | uncommon | On draft: every town with a Barracks gains a melee unit. | other: on draft | units | military buildings | moment, mark | currency only |
| The Army Contractors (shared) | uncommon | Buying a military unit grants its town production equal to a quarter of the gold paid. | moment | - | buying, units | act, place, moment | **connected**: fed by The Victor's Works, The Chartered Company |
| The Auxilia | common | Capturing a city grants a melee unit in that city. It costs no upkeep. | moment | units, garrisons | captures | act, moment, mark | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds Sword and Plough, Martial Law, The Standing Army and 8 more |
| The Crusader Orders (shared) | uncommon | Military units gain +3 strength in land that does not follow your religion. | other: military | kills, captures | faith | - | **connected**: fed by Rites of Passage, The Sacred Host, The Field Mass; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 30 more |
| The Drill Masters | common | Garrisoned units gain 1 experience each turn. | other | ranks | garrisons | place | **connected**: fed by The Frontier Militia, The Auxilia; feeds Honours of the Legion, The Veterans' Roll, Commission: The Chosen Men and 5 more |
| The Field of Mars | uncommon | Each time you complete a technology, every military unit you have gains 2 experience. | moment | ranks | - | moment | **connected**: feeds Honours of the Legion, The Veterans' Roll, Commission: The Chosen Men and 5 more |
| The Grass Crown | uncommon | Capturing a city grants 200 renown, favouring great generals, doubled if the city holds a wonder. | moment | generals | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Castle Demesne, Commission: The Border Fortress, Commission: The Citadel Works and 5 more |
| The Hillforts (shared) | uncommon | Workers may build one hillfort in each town, on a hill: +2 production, and +1 production more for each farm, pasture or camp beside it. A unit on it gains +5 strength when it defends. | charter | - | pastures | act, place, mark | **island** |
| The Longbowmen | common | Ranged units gain +4 strength. | other: military | kills | - | - | **connected**: feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| The Loyal Provinces | uncommon | Your units gain +1 strength for every two points of spare authority, at most +5. | other: military | kills | authority | - | **connected**: fed by The Pacified Marches, Hegemony; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| The Melted Arms | common | Killing a unit grants production equal to twice its strength in your capital. | moment | - | kills | act, moment | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 14 more |
| The Missi Dominici (shared) | uncommon | Each of your towns gains +1 science and +1 culture for each point of spare authority. | standing yield, counts | - | authority | - | **connected**: fed by The Pacified Marches, Hegemony |
| The Ovation | uncommon | Completing a commission gives every town +30% production for ten turns. Completing another restarts the ten turns. | moment | - | commissions | moment | **connected**: fed by Commission: Clear the Frontier, Commission: The First Province, Commission: Take the City and 10 more |
| The Serried Ranks | rare | Melee units beside another melee unit gain +10 strength when defending. | other: military | kills | - | - | **connected**: feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| The Soldier-Scholars (shared) | uncommon | Each military unit in your towns gives +2 science. | standing yield, counts | - | garrisons | place | **connected**: fed by The Frontier Militia, The Auxilia |
| The Sutlers (shared) | uncommon | Garrisoned towns gain +1 gold for each citizen. | standing yield, counts | - | garrisons, citizens | place | **connected**: fed by The Frontier Militia, The Foederati, The Auxilia |
| The Tactica | uncommon | Great generals give 1 experience each turn to units beside them. | other | ranks | generals | place | **connected**: fed by Commission: Clear the Frontier, The General Staff, Commission: The Border Fortress and 6 more; feeds Honours of the Legion, The Veterans' Roll, Commission: The Chosen Men and 5 more |
| The Taker of Cities | uncommon | Your units beside one of your great generals gain +5 strength against towns. | other: military | captures | generals | place | **connected**: fed by Commission: Clear the Frontier, The General Staff, Commission: The Border Fortress and 6 more; feeds Commission: The First Province, Commission: Take the City, Conquered Archives and 20 more |
| The Veterans' Roll | uncommon | +1% science and culture for every rank your units have earned this game, at most +30%. | standing yield, counts | - | ranks | act | **connected**: fed by The Training Cadre, The Drill Masters, The Field of Mars and 1 more |
| The Victor's Works | uncommon | In towns you captured, your gold buys 100% more. | other: production or buying | buying | captures | act, place | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Army Contractors, Mercenary Contracts, Professional Soldiers |
| War Feeds Itself | rare | At the end of your turn, each of your units in enemy territory yields you its hex's yields. | other | - | raiding | act, place | **connected**: fed by The Swift Riders, The Horde |

**Band 3** (27 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Carried-Off Scholars (shared) | uncommon | Capturing a city grants a technology that its owner knows and you do not. If there is none, it grants science equal to thirty times its population. | moment | - | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| Commission: A Victor's Peace | rare | Goal: take two cities from an empire, then make peace with it or destroy it. Reward: one more Wildcard chair. | commission | commissions | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Ovation |
| Commission: The Chosen Men | uncommon | Goal: have three units become Elite. Reward: your Elite units gain +1 movement and ignore enemy zone of control. | commission | commissions | ranks | moment | **connected**: fed by The Training Cadre, The Drill Masters, The Field of Mars and 1 more; feeds The Ovation |
| Commission: The Victory Mint | common | Goal: hold three captured towns. Reward: capturing a city grants gold equal to forty times its population. | commission | commissions | captures | moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Ovation |
| Letters of Marque (shared) | rare | A ship you defeat has a 50% chance to join your side. | rule | units | kills | act, moment, mark | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 14 more |
| Mercenary Contracts (shared) | uncommon | Military units you buy cost no upkeep for twenty turns. | other: military | - | buying, units | act | **connected**: fed by The Victor's Works, The Chartered Company |
| Pax Romana | rare | Towns you capture are pacified at once, and each gains +5 food and +5 production for good. | moment | - | captures | act, place, moment, mark | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| Professional Soldiers (shared) | uncommon | Units you purchase gain +3 combat strength. | other: military | kills | buying, units | act | **connected**: fed by The Victor's Works, The Chartered Company; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| Standing Garrisons | common | Per garrisoned unit, the city gains +12% production and +12% culture. | standing yield, counts | - | garrisons | place | **connected**: fed by The Frontier Militia, The Auxilia |
| The Bakufu | uncommon | A town with a citadel gains +25% production, science and culture. | standing yield, flat | - | generals | place | **connected**: fed by Commission: Clear the Frontier, The General Staff, Commission: The Border Fortress and 6 more |
| The Castellans | uncommon | Towns gain +6 production for each military and defensive building. | standing yield, counts | - | military buildings | - | **island** |
| The Chartered Company (shared) | uncommon | Unlocks the Company Guard, a melee unit you buy with gold. | charter | units, buying | - | mark | **connected**: feeds The Army Contractors, Mercenary Contracts, Professional Soldiers |
| The Field Mass (shared) | uncommon | Capturing a town turns it to your religion. | rule | faith | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Oriflamme, The Shrine Guards, The Crusader Orders |
| The Horde | rare | Pillaging a hex also pillages every enemy improvement beside it. | rule | raiding | raiding | act, moment | **connected**: fed by The Swift Riders; feeds The Captive Craftsmen, Spoils of War, War Feeds Itself |
| The Limitanei | rare | A garrisoned town works one more hex. | rule | - | garrisons | place | **connected**: fed by The Frontier Militia, The Auxilia |
| The Master of Soldiers | uncommon | On draft: choose a great general. | other: on draft | generals | - | moment, mark | **connected**: feeds The Castle Demesne, Commission: The Border Fortress, Commission: The Citadel Works and 5 more |
| The Mesta | uncommon | Worked pastures and camps give +4 food, +4 production and +4 gold. | standing yield, flat | - | pastures | - | **island** |
| The Mural Crown | uncommon | Gaining a great person grants 200 science and culture for each great general you have gained. | moment | - | generals | moment | **connected**: fed by Commission: Clear the Frontier, The General Staff, Commission: The Border Fortress and 6 more |
| The New Code (shared) | rare | Capturing a city deals you a free Order hand, at most once every ten turns. | moment | - | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| The Provincial Caravans (shared) | uncommon | Your trade routes to towns you captured pay twice as much. | rule | - | captures | place | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| The Regimental Schools | common | Each garrisoned unit gives its town +6 science and +6 production. | standing yield, counts | - | garrisons | place | **connected**: fed by The Frontier Militia, The Auxilia |
| The Sacred Band | rare | When one of your Elite units dies, gain a melee unit in your capital. It starts as a Veteran. | moment | units | ranks, losses | moment, mark | **connected**: fed by The Training Cadre, The Drill Masters, The Field of Mars and 1 more |
| The Tagmata | uncommon | Veteran and Elite units gain +5 strength. | other: military | kills | ranks | - | **connected**: fed by The Training Cadre, The Drill Masters, The Field of Mars and 1 more; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| The Tributary Kings | uncommon | Your capital gains +1 production and +1 gold for each citizen in towns you captured. | standing yield, counts | - | captures | - | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| Total War | rare | While you are at war and your happiness is not below zero: your military units gain +3 strength and +1 movement. | other: military | kills, captures | - | - | **connected**: feeds Blood Brothers, The Bards' Praise, The Captured Arms and 30 more |
| Up Through the Ranks | uncommon | Each time one of your units becomes an Elite, gain 250 renown, favouring great generals. | moment | generals | ranks | moment | **connected**: fed by The Training Cadre, The Drill Masters, The Field of Mars and 1 more; feeds The Castle Demesne, Commission: The Border Fortress, Commission: The Citadel Works and 5 more |
| Valhalla | rare | When one of your units dies, gain 15 culture for each Monument and each Shrine in your empire. | moment | - | losses | moment | **island** |

**Band 4** (13 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Circumvallation | uncommon | A rival city under siege by your units makes no production. A city under siege by your units takes 100% more siege damage. | rule | captures | - | - | **connected**: feeds Commission: The First Province, Commission: Take the City, Conquered Archives and 20 more |
| Commission: Hold the Capital | rare | Goal: hold a rival capital. Reward: a great general, and +25% production in every town for twenty turns. | commission | generals, commissions | captures | act, moment, mark | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Castle Demesne, Commission: The Border Fortress, Commission: The Citadel Works and 6 more |
| Commission: The Grand Campaign | uncommon | Goal: capture three cities. Reward: a great general, and science and culture equal to forty times their population. | commission | generals, commissions | captures | act, moment, mark | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Castle Demesne, Commission: The Border Fortress, Commission: The Citadel Works and 6 more |
| Commission: The Proconsuls | uncommon | Goal: hold five captured towns. Reward: captured towns gain +20% production and +20% gold. | commission | commissions | captures | moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Ovation |
| The Annexed Provinces | rare | Each captured city you hold gives +5% science and +5% culture in every city, at most +25%. | standing yield, counts | - | captures | - | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |
| The Companion Cavalry | rare | A unit of yours that kills a unit regains its movement and may attack again. | rule | kills | kills | act, moment | **connected**: fed by Blooded Spears, Horse Lords, The Oriflamme and 13 more; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 6 more |
| The Glorious Dead | rare | Losing a unit grants production equal to half its cost in your capital. | moment | - | losses | moment | **island** |
| The Grand Army | rare | Your capital gains +6 science and +6 culture for each military unit you have. | standing yield, counts | - | units | - | currency only |
| The Great Bombards | rare | Your siege units break a town's walls in one blow. | rule | captures | - | - | **connected**: feeds Commission: The First Province, Commission: Take the City, Conquered Archives and 20 more |
| The Huscarls | rare | Elite units in a garrison give twice the per-unit garrison bonuses of your other cards. | rule | - | garrisons, ranks | place | **connected**: fed by The Frontier Militia, The Training Cadre, The Auxilia and 3 more |
| The Marshalate | rare | Your great generals' aura gives +1 more strength for each great general you have gained this game, at most +5. | rule | kills | generals | - | **connected**: fed by Commission: Clear the Frontier, The General Staff, Commission: The Border Fortress and 6 more; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| The Varangian Guard | rare | Elite units may attack twice a turn. | rule | kills | ranks | act | **connected**: fed by The Training Cadre, The Drill Masters, The Field of Mars and 1 more; feeds Blood Brothers, The Bards' Praise, The Captured Arms and 7 more |
| Vae Victis | rare | Your capture rewards are paid twice. | rule | - | captures | - | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more |

**Band 5** (1 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: Solve et Coagula | common | Goal: capture 2 cities. Reward: a bead, and all your units heal fully. | commission | commissions | captures | act, moment | **connected**: fed by Master Bowyers, Siege Works, The Crusader Orders and 4 more; feeds The Ovation |

### 3. The quantities and moments of Dominion

"Cards that raise it" counts cards only. The fourth column says if ordinary play supplies the quantity with no card.

| Quantity or moment | Cards that raise it | Cards that read it | Does play supply it without a card? | Note |
|---|---|---|---|---|
| Units gained (the deck's currency) | 13 (B0: 4, B1: 4, B2: 2, B3: 3) | 8 (B0: 1, B1: 3, B2: 1, B3: 2, B4: 1) | yes: every town can build units | Healthy. Thirteen cards make units and eight read them. Each unit also needs orders every turn, so this should not grow. |
| Garrisons (a military unit in a town) | 2 (B0: 1, B2: 1) | 11 (B0: 1, B1: 2, B2: 4, B3: 3, B4: 1) | yes | **Saturates.** A town holds one military unit, so the pay grows with towns and not with effort. Eleven cards read it and nearly all are standing yields. |
| Ranks and experience | 4 (B1: 1, B2: 3) | 8 (B1: 1, B2: 1, B3: 4, B4: 2) | yes: every fight gives experience | Healthy. Four cards give experience away from a fight, and eight cards read a rank. |
| Kills, and the strength that wins them | 17 (B0: 1, B1: 4, B2: 6, B3: 3, B4: 3) | 10 (B0: 3, B1: 3, B2: 2, B3: 1, B4: 1) | yes, at war and against barbarians | Healthy. Seventeen cards add strength or an extra attack. Ten cards pay at a kill. |
| Units lost | 0 | 4 (B1: 1, B3: 2, B4: 1) | yes | Four cards read it. All four are rare. |
| Barbarian camps cleared | 0 | 5 (B0: 1, B1: 4) | the world decides | Five cards read it, all in bands 0 and 1. No card makes camps, and none reads them after band 1. |
| Captures and captured towns | 7 (B2: 4, B3: 1, B4: 2) | 23 (B1: 1, B2: 8, B3: 8, B4: 5, B5: 1) | yes, at war | The largest theme: 23 readers. Seven cards make a siege faster. |
| Raiding (pillage, plunder, units in enemy land) | 2 (B1: 1, B3: 1) | 4 (B1: 1, B2: 2, B3: 1) | yes, at war | **Thin.** Four readers and two raisers, and every one needs a war. |
| Great generals and citadels | 9 (B1: 2, B2: 3, B3: 2, B4: 2) | 8 (B1: 1, B2: 4, B3: 2, B4: 1) | partly: a Barracks gives renown | Healthy. Nine cards raise generals or their renown. Eight read the general or the citadel. |
| Commissions completed | 13 (B1: 2, B2: 4, B3: 3, B4: 3, B5: 1) | 1 (B2: 1) | no: the draft deals them | **One reader.** Thirteen cards are commissions. Only The Ovation pays for completing one. |
| Military and defensive buildings | 0 | 6 (B1: 3, B2: 2, B3: 1) | yes | **Saturates.** Six cards read them and no card raises them. One of each building in a town. |
| Pastures and camps (the improvement) | 0 | 4 (B0: 1, B1: 1, B2: 1, B3: 1) | the map decides | Four cards read them. Three are flats on the same hexes. |
| Spare authority | 2 (B1: 1, B2: 1) | 2 (B2: 2) | yes | Two cards raise it and two read it. |
| Buying units | 2 (B2: 1, B3: 1) | 3 (B2: 1, B3: 2) | yes, with gold or faith | Two cards raise it and three read it. Most are shared with Commerce. |
| Faith and religion | 3 (B0: 1, B1: 1, B3: 1) | 3 (B1: 2, B2: 1) | only with a religion | Three cards raise it and three read it. All six are shared with Devotion. |

Quantities that one or two cards touch, and that I do not list: citizens, levies, hexes claimed, towns founded.

**Pay-offs with fewer than three card raisers at or before their band:**

- Every card that reads garrisons (11 cards). Play supplies a garrison, so these cards are not dead. But a town holds one military unit, so a seat cannot push the number.
- Every card that reads camps (5 cards) and every card that reads a unit lost (4 cards). Play supplies both.
- Every card that reads raiding (4 cards). Only The Swift Riders (band 1: mounted units may move after attacking, and pillage without spending movement) and The Horde (band 3, rare: pillaging a hex also pillages every enemy improvement beside it) raise it.
- The three kill cards of band 0. Only Blooded Spears (band 0: military units gain +2 strength) raises kills in that band. Barbarians supply the kills.

**Quantities that many cards raise and few read:** commissions (13 raise, 1 reads). This is the clearest gap in the table.

### 4. Counts

| Band | Cards | Standing yields | Moments and growers | Commissions | Charters | Rules | Other | Islands | Currency only |
|---|---|---|---|---|---|---|---|---|---|
| B0 | 12 | 4 (33%) | 3 | 0 | 0 | 1 | 4 | 3 | 1 |
| B1 | 29 | 8 (28%) | 7 | 2 | 1 | 3 | 8 | 4 | 4 |
| B2 | 34 | 8 (24%) | 8 | 4 | 1 | 1 | 12 | 2 | 1 |
| B3 | 27 | 6 (22%) | 7 | 3 | 1 | 5 | 5 | 3 | 0 |
| B4 | 13 | 2 (15%) | 1 | 3 | 0 | 7 | 0 | 1 | 1 |
| B5 | 1 | 0 (0%) | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| All | 116 | 28 (24%) | 26 | 13 | 3 | 17 | 29 | 13 | 7 |

| Quality | Cards | Of them standing yields |
|---|---|---|
| act | 45 | 4 |
| place | 28 | 10 |
| moment | 51 | 0 |
| mark | 19 | 0 |
| none of the four | 32 | 14 |
| three or four of them | 13 | 0 |

- **Islands (13):** The Grain Tribute, The Horse Herds, The Outriders, The Barbarian Frontier, The Naadam, The Quartermasters, War Foundries, Stockpiles, The Hillforts, The Castellans, The Mesta, Valhalla, The Glorious Dead.
- **Currency only (7):** The Spear Makers, The Farming Garrisons, The Gathering Host, The Muster Charter, The Sword of State, The Amabutho, The Grand Army.
- **Cards with three or four of the qualities (13):** Blood Brothers, Commission: Clear the Frontier, The Barbarian Frontier, The Muster of the Fields, The Soldiers' Households, Commission: The Border Fortress, The Army Contractors, The Auxilia, The Hillforts, Letters of Marque, Pax Romana, Commission: Hold the Capital, Commission: The Grand Campaign.
- Fourteen standing yields have none of the four qualities. Ten standing yields have a place, and seven of those are garrison cards.

### 5. The builds of Dominion

Each named card is a row of section 2, with its full text. The words in brackets are a short description.

| Build | Supply | Act | Place or object | Reward | Cards that widen and multiply | Verdict |
|---|---|---|---|---|---|---|
| **Great generals and citadels** | **Present.** Renown: The General Staff (each Barracks gives +2 general renown), The Grass Crown (a capture grants 200 renown), Up Through the Ranks (a unit that becomes Elite grants 250 renown). A general at once: Commission: Clear the Frontier (clear 2 camps), Commission: The Border Fortress (plant a citadel), The Master of Soldiers (on draft). | **Present.** The general plants a citadel, or gives strength to the units near it for five turns. | **Present.** The citadel. It claims the hexes beside it, and a unit on it defends at +8. | **Present.** The Castle Demesne (citadels give +5 food and +5 production), Commission: The Citadel Works (hold two: citadels gain +6 science and +6 renown), The Bakufu (a town with a citadel gains +25% production, science and culture). | **Present.** The Taker of Cities (+5 strength against towns beside a general), The Tactica (generals give experience to units beside them), The Mural Crown (gaining a great person pays 200 science and culture for each general gained), The Marshalate (rare: the aura grows with each general gained). | **Complete build** |
| **Ranks** | **Present.** A fight gives 1 experience, a kill 2. Veteran at 4, Elite at 10. Away from a fight: The Drill Masters (garrisoned units gain 1 experience each turn), The Field of Mars (a technology gives every military unit 2 experience), The Training Cadre (units gained in a Barracks town start as Veterans). | **Present.** The player chooses which unit takes the fight and the kill. | **Present.** The ranked unit, with its badge. It can die. The Sacred Band (rare: when an Elite dies, gain a Veteran melee unit in the capital) covers that. | **Present.** Veteran +3 strength, Elite +6. Honours of the Legion (a rank earned pays science and culture equal to the unit's strength), Up Through the Ranks (250 renown for an Elite), Commission: The Chosen Men (three Elites: Elites gain +1 movement and ignore zone of control). | **Present.** The Veterans' Roll (+1% science and culture for every rank earned this game), The Tagmata (Veterans and Elites gain +5 strength), The Varangian Guard (rare: Elites attack twice), The Huscarls (rare: an Elite in a garrison doubles the garrison bonuses). | **Complete build.** The card that turns a rank into a lasting thing is Veteran Colonies, and it is an Expansionist card. |
| **Captures** | **Present.** A faster siege: Siege Works (siege units +1 movement, +4 against towns), Master Bowyers (rare: +1 range), Circumvallation (a besieged city makes no production and takes double siege damage), The Great Bombards (rare: walls break in one blow). | **Present.** The capture. The target matters: Commission: Take the City (a city of 8 or more citizens), The Grass Crown (doubled for a city with a wonder), Commission: Hold the Capital (a rival capital). | **Present.** The captured town. Pax Romana (rare: pacified at once, and a lasting +5 food and +5 production) and The Auxilia (a free melee unit in that city) mark it. | **Present.** Looted Art (50 culture for each wonder and great-person work held), Carried-Off Scholars (a technology), Commission: The Victory Mint (gold equal to forty times the population), The New Code (rare: a free Order hand). | **Present.** Conquered Archives (captured cities gain +5 science and culture, more for science buildings), Spear-won Land (+3% production and science for each town captured), The Tributary Kings (the capital gains production and gold for each citizen in captured towns), Hegemony (rare: captured towns cost 1 less authority), Vae Victis (rare: capture rewards are paid twice). | **Complete build.** The largest in the deck: 23 cards read a capture. |
| **Barbarian camps** | **Thin.** The world makes camps. No card makes more. | **Present.** A unit clears the camp. | **Present with one card.** The Barbarian Frontier (clearing a camp claims its hex and the unowned hexes around it). | **Present.** The Outriders (20 production to every town), The Foederati (2 citizens to the capital), Commission: Clear the Frontier (two camps: a great general). | **Thin.** The Pacified Marches (+1 authority and +5 culture for each camp cleared, at most +8 and +40), Blood Brothers (rare: a barbarian unit you kill joins you). No multiplier. | **Complete build in bands 0 and 1.** No card reads a camp after band 1. That fits the deck: camps are the early war. |
| **Kills** | **Present.** Seventeen cards add strength or attacks. | **Present.** The attack. Field Academies (the first kill each turn grants 25 science for each age) makes the timing matter. A stronger victim pays more. | **Missing.** A kill leaves nothing. The Captured Arms (+1 science for every unit killed this game) keeps the count. | **Present.** The Bards' Praise (culture equal to the victim's strength), The Melted Arms (production equal to twice its strength in the capital), The Sacred Host (faith), Commission: The Decisive Battle (10 kills: +3 strength). | **Present.** The Companion Cavalry (rare: a unit that kills may attack again). | **Half build.** It has no object. I leave it: the kill is the deck's verb, as the purchase is Commerce's. |
| **Units lost** | **Thin.** Cheap units: The Muster Charter (unlocks the Conscript), The Muster of the Fields (a town spends a citizen for a melee unit). | **Thin.** The player sends a unit to a fight that it loses. | **Missing.** | **Present.** Songs of the Fallen (science and culture equal to twice the unit's strength), Valhalla (15 culture for each Monument and Shrine), The Glorious Dead (production equal to half its cost), The Sacred Band (an Elite returns as a Veteran). | **Missing.** | **Half build.** All four readers are rare, in bands 1 to 4. It is hard to assemble, and the user likes that. I leave it. |
| **Units gained** | **Present.** The Spear Makers (+40% production toward military units, and gold buys 40% more of them), The Muster of the Fields (a levy for a melee unit), The Shrine Guards (Shrine towns buy melee units with faith), The Amabutho (on draft: a melee unit in every Barracks town). | **Present for a levy or a purchase.** A unit from the queue is not an act. | **Present.** The unit. The Training Cadre (units gained in a Barracks town start as Veterans) makes the town matter. | **Present.** Rites of Passage (12 faith), The Gathering Host (gains +1 science and +1 culture for each military unit gained), The Army Contractors (a bought unit gives its town production). | **Thin.** The Grand Army (rare: the capital gains +6 science and +6 culture for each military unit). | **Half build.** Thirteen cards raise it and eight read it. Each unit needs orders every turn, so more readers would make chores. I leave it. |
| **Garrisons** | **Present.** Any unit. The Frontier Militia (a town you found starts with a melee unit), The Auxilia (a captured city gains a melee unit). | **Thin.** The player moves a unit into a town once. Only The Drill Masters gives a reason to move it again. | **Present.** The town. Examinations of State (rare: garrisoned towns gain science and culture for every three citizens) and The Sutlers (gold for each citizen) pay more in a large town. | **Present, and all standing.** Sword and Plough (+1 culture and +2 production), Martial Law (+2 happiness and +4 food), The Soldier-Scholars (+2 science), The Regimental Schools (+6 science and +6 production), Standing Garrisons (+12% production and culture), The Standing Army (no upkeep), The Limitanei (rare: the town works one more hex). | **Thin.** The Huscarls (rare, band 4: an Elite in a garrison doubles the bonuses). | **Only bonuses.** Eleven cards read it. A town holds one military unit, so the player places it once and the cards stack. |
| **Raiding** | **Thin.** Enemy improvements, in a war. The Swift Riders (mounted units pillage without spending movement). | **Present.** The pillage: the player chooses the hex. It pays 25 gold and heals the unit. | **Thin.** The burned hex is on the enemy's land. War Feeds Itself (rare: each of your units in enemy territory yields you its hex's yields) makes the hex matter. | **Present.** The Captive Craftsmen (gains +2 science and +2 production each time you pillage), Spoils of War (gains +3 gold a turn each time, and pays 15 culture). | **Present.** The Horde (rare: a pillage also pillages every enemy improvement beside it). | **Half build.** Its cards are already moments and growers. It needs a war, and nothing lands at home. See the note in section 6. |
| **Commissions** | **Present.** Thirteen commissions, in bands 1 to 5. | **Present.** The deed that each one asks for. | **Present.** The lasting reward, which needs no chair. | **Present.** Each commission's own reward. | **Thin.** The Ovation (completing a commission gives every town +30% production for ten turns), Commission: A Victor's Peace (rare: one more Wildcard chair). No card counts commissions completed. | **Half build.** Thirteen cards raise it and one reads it. |
| **Military buildings** | **Missing.** No card helps to build them. | **Missing.** They come from the queue. | **Thin.** One of each in a town. | **Present, and all standing.** The General Staff, War Foundries (rare: Barracks towns gain gold equal to 30% of production), Stockpiles (+4 food and +1 happiness for each defensive building), The Castellans (+6 production for each military and defensive building). | **Missing.** | **Only bonuses.** |
| **Pastures and camps** | **Missing.** The map decides. | **Thin.** A worker builds the pasture. No card pays for it. | **Thin.** The Hillforts (a charter: a hillfort gains production for each farm, pasture or camp beside it). | **Present, and all standing.** The Horse Herds (+1 food and +1 production), The Naadam (+2 culture), The Mesta (+4 food, production and gold). | **Missing.** | **Only bonuses.** Three flats on the same hexes. No card links a pasture to a mounted unit. |

**Reading.**

- **Four builds are complete,** and three of them (generals, ranks, captures) have rare cards that change their rules. This is why Dominion feels closer to great people than Commerce does.
- **The builds feed each other.** A capture grants renown, renown calls a general, a general plants a citadel. A unit that becomes Elite grants renown too. This is the deck's best quality, and no proposal below breaks it.
- **Garrisons are the deck's stack of bonuses.** Eleven cards read a garrison. Seven of them pay the same way: a unit stands in a town and the town gains a yield. The user's picture asks for "gaining and deploying soldiers to cities". Today the player deploys once.
- **One garrison card is different.** The Drill Masters (band 2: garrisoned units gain 1 experience each turn) makes a town a school. A unit that stands in a town for ten turns becomes Elite, and Up Through the Ranks then pays 250 renown. That is a real loop, and it shows what the garrison could be: the place where the ranks build starts and ends.
- **Commissions have one reader.** The user's picture calls Dominion "goal oriented". The deck has the goals, and nearly nothing that rewards a seat for completing many of them.
- **No Dominion card reads a general's act** (the strength for five turns). Every general card rewards the citadel or the aura. The Scientific map found the same for scholars. I propose nothing: the citadel is the better half.

### 6. Proposals for Dominion

Each number is a first guess, sized against the power bar in the card-design skill.

#### Build 1. The garrison as the soldier's home

**The build after the changes.** Supply: ranked units, from fights, The Drill Masters (garrisoned units gain 1 experience each turn), The Field of Mars (a technology gives every military unit 2 experience) and The Training Cadre (units gained in a Barracks town start as Veterans). Act: the player brings a ranked unit home, and then keeps it in the garrison or retires it. Place: the town that the player chooses. Reward: a town bonus that depends on the unit's rank, or a lasting bonus when it retires. Widening: The Huscarls (rare: an Elite in a garrison doubles the garrison bonuses), and the seven plain garrison cards that stay.

An Elite unit becomes Dominion's great person. It can keep acting (it fights, or it holds a garrison), or it can become a lasting work in a town of the player's choice.

**Change 1. The Regimental Schools**

| | Today | Proposed |
|---|---|---|
| Card | band 3, common | the same band and rarity |
| Text | Each garrisoned unit gives its town +6 science and +6 production. | A military unit with a rank in one of your towns may retire. The town gains a lasting +6 science and +6 culture for each rank the unit holds. |

- **Part of the build:** the act, and the object (a lasting line in the town).
- **Shape:** existing. A `windfallRider` on the `disband` moment with `inTown` and `ranked`, and the grant `lastingTownYieldsPerRank`. Veteran Colonies (Expansionist, band 2) uses exactly this: "A military unit with a rank in one of your towns may retire. The town gains two citizens, and a lasting +4 food and +4 production for each rank the unit holds." The build must check that the grant accepts science and culture. Veteran Colonies uses food and production.
- **Floor:** a seat that fights has ranked units. A Veteran gives +6 and +6 for good. An Elite gives +12 and +12. A seat with no ranked unit gets nothing, where today it gets +6 science and +6 production in each garrisoned town.
- **Raisers at or before band 3:** The Training Cadre (band 1), The Drill Masters, The Field of Mars and The Tactica (band 2: great generals give 1 experience each turn to units beside them), and every fight.
- **With Veteran Colonies,** in a seat that holds Dominion and Expansionist, one retirement pays both cards. Two cards that pay different things on one moment is the pattern that the map of 2026-12-03 uses for science buildings.
- **A loop to rule on.** The Training Cadre (units gained in a town with a Barracks start as Veterans) lets a new unit retire at once. The price is the unit's production. Veteran Colonies has the same loop today, and the ruling of 2026-12-03 sets no limit for each town. See question 1.

**Change 2. Standing Garrisons**

| | Today | Proposed |
|---|---|---|
| Card | band 3, common | the same band and rarity |
| Text | Per garrisoned unit, the city gains +12% production and +12% culture. | A town with a Veteran or Elite unit in its garrison gains +20% production and +20% culture. |

- **Part of the build:** the place. It matters which unit stands in which town.
- **Shape:** existing. `percentYields` with the town scope `garrisonRank`. No live row uses this scope today, so the build must check its reader.
- **Floor:** lower than today. A town with an unranked garrison gains nothing. The Drill Masters makes any garrison a Veteran in four turns, and The Training Cadre makes one at once.
- **The choice it makes:** a Veteran at the front is +3 strength in a fight. The same Veteran at home is +20% production in the player's best town. With change 1, the player has a third use for it.
- **What stays:** the seven plain garrison cards stay as they are. Section 7 lists them. They are the floor of the build.

#### Build 2. Commissions

**The build after the change.** Supply: the 13 commissions of the deck, and those of the partner deck. Act: the deed. Object: the lasting reward. Reward: each commission's own. Widening: The Ovation (a commission completed gives every town +30% production for ten turns), and one card that grows with every commission completed.

**Change 3. The Grain Tribute**

| | Today | Proposed |
|---|---|---|
| Card | band 0, common | the same band and rarity |
| Text | +1 food and +1 production in every city. | Starts at +1 food and +1 production in every city. Gains +1 of each every time you complete a commission. |

- **Part of the build:** a card that counts the objects. It is the scaler that the build lacks.
- **Shape:** existing. A grower: `pays` with `count: tally` and the tally `commissionMet`. The Encyclopedia (Magisterial: starts at +4 science, and gains +4 science for each Order gained, wonder completed or commission met) uses this tally. The Aediles (Expansionist: gains +1 production and +1 culture each time you finish a public work) uses the same form for a town yield.
- **Floor:** the card of today. It can only gain.
- **Ceiling:** a seat that completes five commissions has +6 food and +6 production in every city. In eight cities that is 48 of each. A commission must be met while the card is seated, so the player takes the card early and keeps it.
- **Why this card:** it is the plainest standing yield in the deck, and it is an island in the map. A tribute that grows with each deed fits its name.
- **No cap.** The number of commissions a seat can meet is the limit.

#### A note on raiding

I do not propose a change. The build is half, but its cards are moments and growers already, and two rare cards change its rules. Its weak part is that nothing lands at home. Its two rare cards are The Horde (a pillage also pillages every enemy improvement beside it) and War Feeds Itself (each of your units in enemy territory yields you its hex's yields). One option, if the user wants it: The Captive Craftsmen (today: gains +2 science and +2 production each time you pillage a hex) becomes "Your first pillage each turn adds a citizen to your capital." The shape exists (a `pillage` rider with `oncePerTurn` and the `citizens` grant that The Foederati uses for a cleared camp). It would make a long raid a way to grow the capital. I think the grower of today is good enough.

### 7. What stays plain in Dominion

- **The seven plain garrison cards:** Sword and Plough (+1 culture and +2 production), Martial Law (+2 happiness and +4 food), The Standing Army (garrisoned units cost no upkeep), Examinations of State (science and culture for every three citizens), The Soldier-Scholars (+2 science), The Sutlers (+1 gold for each citizen) and The Limitanei (the town works one more hex). A garrison is a steady base that does not reward a huge army. The skill says so, and the tempo ruling asks for it.
- **The military building cards:** The General Staff (each Barracks gives +5 production and +2 general renown), War Foundries (Barracks towns gain gold equal to 30% of their production), Stockpiles (+4 food and +1 happiness for each defensive building) and The Castellans (+6 production for each military and defensive building). They are the deck's economy at peace, and The General Staff supplies general renown.
- **The pasture cards:** The Horse Herds (+1 food and +1 production on pastures and camps), The Naadam (+2 culture) and The Mesta (+4 food, production and gold). The card-design skill gives "+1 production on pastures" as its example of a satisfying plain card.
- **The strength cards:** Blooded Spears (military units +2 strength), The Longbowmen (ranged units +4), Horse Lords (mounted units +3 strength and +1 movement), The Tagmata (Veterans and Elites +5) and the others. They supply kills and captures. A war card must be strong enough to hold a chair through peace.
- **The captured-town yields:** Conquered Archives (captured cities gain +5 science and +5 culture, and more for science buildings), Spear-won Land (+3% production and science for each town captured), The Tributary Kings (the capital gains production and gold for each citizen in captured towns) and The Annexed Provinces (+5% science and culture for each captured city held, at most +25%). They are standing yields, but each one counts captures, and a capture is an act.
- **The Quartermasters** (worked strategic resources gain +3 food and +3 production). It is an island and a good opener.

### 8. How play changes in Dominion

- **The garrison.** Today the player parks one unit in each town and forgets it. With the changes, units move in a circle. New units go to the front or to a drill town. Units that earn a rank come home to the towns where +20% is worth most. At the end of a war, the player decides for each Elite: keep it for the next war, hold a town with it, or retire it for a lasting +12 science and +12 culture. A war now leaves something in the player's own towns, and not only in the captured ones.
- **Commissions.** Today a commission is a card the player takes when its reward is good. With The Grain Tribute seated, every commission is also +1 food and +1 production in every city. So the player drafts commissions more often, starts two at once, and plans the army's moves around the deeds they ask for: this camp, that city of eight citizens, the third Elite. The Ovation then pays the same deeds with ten turns of production.

## Expansionist

### 1. What an Expansionist player does

The deck design says: "The map is your engine." The player cultivates, tends and claims the land. The user's picture (2026-10-20) adds: tall and wide, bonuses from population and the number of cities, land made valuable quickly, public works and empire buildings, and population as a second economic engine.

From the data, an Expansionist player does these things more than other players:

- founds towns, and gives each new town a start (a citizen, a Granary, a road);
- builds improvements, and places unique improvements that count their neighbours;
- grows citizens and spends them in levies;
- claims land with outposts, with gold and with the towns it founds;
- builds public works in every town;
- joins towns to the capital by road, which makes them cheaper to hold.

The deck gives up room: without land to claim, it stalls. It is weak at science and culture, and it reaches both through terrain.

### 2. Every live card

**Band 0** (18 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Granary Levies | common | When a city grows in population, gain 15 production | moment | - | citizens | moment | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more |
| Sacred Groves (shared) | uncommon | Worked forests gain +1 food and +1 faith. | standing yield, flat | food | terrain | - | currency only |
| Smallholdings | common | Worked farms and pastures gain +1 food and +1 gold. | standing yield, flat | food | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| Sweet Water | common | Tiles beside a river or lake gain +1 food. | standing yield, flat | food | terrain | - | currency only |
| The Ambarvalia (shared) | common | Each town gains +1 faith for every two improved tiles. | standing yield, counts | - | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Country Fair (shared) | common | Luxury resources gain +1 gold. | standing yield, flat | - | - | - | **island** |
| The Founding Furrow | common | Founding or capturing a town grants culture equal to five times the number of towns you hold. | moment | - | towns | act, place, moment | **connected**: fed by The Land Hunger, The Colonists |
| The Frontier Militia (shared) | common | Each town you found starts with a melee unit. | other | - | towns | mark | **connected**: fed by The Land Hunger, The Colonists |
| The Gathering Grounds | uncommon | Workers may build fish traps on coast and lake tiles (+2 food, +1 production) and orchards in forest and jungle (+2 food, +2 gold). | charter | improvements, unique improvements, charters, food | terrain | act, place, mark | **connected**: feeds Smallholdings, The Ambarvalia, The Rope Stretchers and 24 more |
| The Herbalists' Charter (shared) | common | Opens Herbals: workers may plant one Physic Garden in each town, on flat land with fresh water: +2 science and +2 happiness, and +1 science more for each forest or jungle hex beside it. | charter | unique improvements, charters, happiness | terrain | act, place, mark | **connected**: feeds Commission: The Reclaimed Lands, The Kermis, The Cadastre |
| The Holy Spring (shared) | common | Towns beside a mountain or a lake gain +2 faith and +1 culture. | standing yield, flat | - | terrain | place | **island** |
| The Horrea | uncommon | Each Granary you hold gives +1 authority. | standing yield, counts | authority | public works | - | **connected**: fed by The Founders' Stores; feeds The Missi Dominici, The Sovereign Writ |
| The Mountain Observatories (shared) | common | Cities with a mountain in their borders gain +3 science. | standing yield, flat | - | terrain | place | **island** |
| The Patient Harvest | rare | Towns keep 30% of their food when they grow. | rule | citizens | - | - | **connected**: feeds Granary Levies, Levy of the Land, The Grain Census and 14 more |
| The Road Home | common | Each town you found or capture is joined to your nearest town by road. | other | roads | towns | moment, mark | **connected**: fed by The Land Hunger, The Colonists; feeds The Road Towns, Garden Provinces, Market Gardens and 5 more |
| The Rope Stretchers | common | Each town gains +1 science for every three improved tiles in its borders. | standing yield, counts | - | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Seed Grain | uncommon | Towns you found start with one extra citizen. | other | citizens | towns | - | **connected**: fed by The Land Hunger, The Colonists; feeds Granary Levies, Levy of the Land, The Grain Census and 14 more |
| The Woodland Bands | common | Your units ignore the movement cost of forest, jungle and hills. | rule | - | terrain | - | **island** |

**Band 1** (26 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: Break the Sod | common | Goal: work 12 improved tiles. Reward: farms gain +1 food. | commission | food | improvements | act, moment | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| Dark Earth | uncommon | Farms that have stood 20 turns gain +2 food. | standing yield, flat | food | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| Garden Cities (shared) | uncommon | Towns with a Monument gain +1 culture for every three improved tiles they work. | standing yield, counts | - | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| Levy of the Land | common | A town may spend a citizen for production equal to the food it took to grow. Once every five turns. | other: levy | levies | citizens | act, place, moment | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more; feeds The Terraces of Moray, Seasonal Levies, The Mit'a |
| Outposts | uncommon | Workers may plant an outpost on an unowned hex within three hexes of your border. It claims its hex and the ring around it. | charter | hexes, unique improvements, charters | - | act, place, moment, mark | **connected**: feeds The Beacons, Commission: The Reclaimed Lands, The Cadastre and 3 more |
| The Aediles | uncommon | Gains +1 production and +1 culture each time you finish a public work. | moment (grower) | - | public works | moment | **connected**: fed by The Founders' Stores |
| The Assay (shared) | common | Hexes with a strategic resource gain +2 science. | standing yield, flat | - | - | - | **island** |
| The Barbarian Frontier (shared) | uncommon | Clearing a barbarian camp claims its hex and the unowned hexes around it. | rule | hexes | - | act, place, moment, mark | **connected**: feeds The Beacons, The Quitrents, Commission: The Measure of the Land and 1 more |
| The Beacons | common | Your units gain +1 movement inside your borders. | other: military | - | hexes | - | **connected**: fed by Outposts, The Barbarian Frontier, The Centuriation and 1 more |
| The Centuriation | uncommon | Your gold buys 100% more hexes. | other: production or buying | hexes | - | act | **connected**: feeds The Beacons, The Quitrents, Commission: The Measure of the Land and 1 more |
| The Desert and the Snow | uncommon | Workers may draw Nazca lines on flat desert (+2 faith, +2 culture, and +2 faith more for each Nazca line beside it) and raise inuksuit on tundra and snow (+1 food, +2 culture, and +1 culture more for each inuksuk beside it). | charter | improvements, unique improvements, charters | terrain | act, place, mark | **connected**: feeds Smallholdings, The Ambarvalia, The Rope Stretchers and 24 more |
| The Farming Garrisons (shared) | common | Hexes with a fortified unit gain +1 food and +1 production. | standing yield, flat | food | - | place | currency only |
| The Founders' Schools (shared) | uncommon | Towns you found start with a Library. | other | - | towns | mark | **connected**: fed by The Land Hunger, The Colonists |
| The Founders' Stores (shared) | uncommon | Towns you found start with a Granary. | other | public works | towns | mark | **connected**: fed by The Land Hunger, The Colonists; feeds The Horrea, The Aediles, Commission: Bread and Water and 6 more |
| The Grain Census | uncommon | Gains +1 production and +1 gold each time a town grows past its largest size. | moment (grower) | - | citizens | moment | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more |
| The Hard Country | common | Worked desert and tundra tiles gain +1 food and +1 production. | standing yield, flat | food | terrain | - | currency only |
| The Hearth Fire (shared) | uncommon | Towns you found start with a Shrine. | other | - | towns | mark | **connected**: fed by The Land Hunger, The Colonists |
| The Land Hunger | common | Towns build settlers 50% faster. Your gold buys 50% more settlers. | other: production or buying | towns | - | - | **connected**: feeds The Founding Furrow, The Frontier Militia, The Road Home and 8 more |
| The Local Census | common | A town working four improved tiles costs 1 less authority. | rule | authority | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more; feeds The Missi Dominici, The Sovereign Writ |
| The Makers of Land | uncommon | Gains +1 science and +1 culture for every 3 improvements you build. | moment (grower) | - | improvements | act, moment | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Muster of the Fields (shared) | uncommon | Towns of 5 or more citizens may spend a citizen to raise a melee unit. | other: levy | levies | citizens | act, place, moment, mark | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more; feeds The Terraces of Moray, Seasonal Levies, The Mit'a |
| The Road Towns | common | Towns joined to your capital by road gain +4 production and +1 happiness. | standing yield, flat | happiness | roads | - | **connected**: fed by The Road Home; feeds The Kermis |
| The Staked Claims | rare | Each town you found claims every unowned hex within two hexes of it. | other | hexes | towns | act, mark | **connected**: fed by The Land Hunger, The Colonists; feeds The Beacons, The Quitrents, Commission: The Measure of the Land and 1 more |
| The Three Sisters | common | Farms beside a plantation or pasture gain +2 food and +2 production. | standing yield, flat | food | improvements | place | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Timber Yards | common | Lumber mills gain +1 production for each forest or jungle hex beside them. | standing yield, flat | - | improvements, terrain | place | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Totem Poles | uncommon | Workers may raise one totem pole in each town, in a forest or jungle: +3 culture, and each forest or jungle hex beside it gains +1 culture and +1 production. | charter | improvements, unique improvements, charters | terrain | act, place, mark | **connected**: feeds Smallholdings, The Ambarvalia, The Rope Stretchers and 24 more |

**Band 2** (30 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: Bread and Water | uncommon | Goal: hold 12 public works. Reward: each public work gives its town +1 food and +1 production. | commission | food | public works | moment | **connected**: fed by The Founders' Stores |
| Commission: The Reclaimed Lands | uncommon | Goal: build 8 unique improvements. Reward: unique improvements gain +1 food and +1 production. | commission | food | unique improvements | act, place, moment | **connected**: fed by The Gathering Grounds, The Herbalists' Charter, Outposts and 7 more |
| Garden Provinces (shared) | common | Connected cities with a Monument gain +3 food and +3 culture. | standing yield, flat | food | roads | - | **connected**: fed by The Road Home |
| Market Gardens (shared) | common | Hexes with a road gain +1 gold. | standing yield, flat | - | roads | place | **connected**: fed by The Road Home |
| Provincial Councils | common | Towns joined to your capital by road cost 1 less authority. | rule | authority | roads | - | **connected**: fed by The Road Home; feeds The Missi Dominici, The Sovereign Writ |
| The Book of Settlements | uncommon | +2% production and gold for every town you have founded this game. | standing yield, counts | - | towns | act | **connected**: fed by The Land Hunger, The Colonists |
| The Breadbasket | uncommon | A town told to stop growing adds its food surplus to its production. | other | - | food | act, place | currency only |
| The Coast | common | Worked fishing boats gain +3 food and +3 culture. | standing yield, flat | food | improvements, terrain | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Colonists | uncommon | Towns of at least six citizens may spend a citizen to raise a settler. | other: levy | towns, levies | citizens | act, place, moment, mark | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more; feeds The Founding Furrow, The Frontier Militia, The Road Home and 11 more |
| The Fyrd | common | Military units gain +1 combat strength in your territory for every 2 yields on the tile they occupy, up to +6 strength. | other: military | - | improvements | place | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Grain Dole | common | Towns of 10 or more citizens gain +4 happiness. | other | happiness | citizens | - | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more; feeds The Kermis |
| The Grain Merchants (shared) | uncommon | Towns gain gold equal to 20% of their food. | standing yield, counts | - | food | - | currency only |
| The Great Colonies | rare | Towns you found start with a fourth of the citizens of your largest town. | other | citizens | towns, citizens | act | **connected**: fed by The Patient Harvest, The Seed Grain, The Land Hunger and 5 more; feeds Granary Levies, Levy of the Land, The Grain Census and 13 more |
| The Great Households | common | Each town gains +1 production for every 2 citizens. | standing yield, counts | - | citizens | - | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more |
| The Harbour Cities | common | Coastal towns gain +1 culture for every two citizens. | standing yield, counts | - | citizens, terrain | place | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more |
| The Hedgerows | common | Farms beside a forest or jungle gain +3 food. | standing yield, flat | food | improvements, terrain | place | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Highlands | common | Mines and quarries on hills gain +2 science and +1 production. | standing yield, flat | - | improvements, terrain | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Hillforts (shared) | uncommon | Workers may build one hillfort in each town, on a hill: +2 production, and +1 production more for each farm, pasture or camp beside it. A unit on it gains +5 strength when it defends. | charter | improvements, unique improvements, charters | improvements, terrain | act, place, mark | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 4 more; feeds Smallholdings, The Ambarvalia, The Rope Stretchers and 23 more |
| The Kermis | common | Each town gains +1 food and +1 production for every three points of spare happiness. | standing yield, counts | food | happiness | - | **connected**: fed by The Herbalists' Charter, The Road Towns, The Grain Dole and 2 more |
| The Mansiones | common | Towns joined to your capital by road gain +2 culture for each public work. | standing yield, counts | - | roads, public works | - | **connected**: fed by The Road Home, The Founders' Stores |
| The Missi Dominici (shared) | uncommon | Each of your towns gains +1 science and +1 culture for each point of spare authority. | standing yield, counts | - | authority | - | **connected**: fed by The Horrea, The Local Census, Provincial Councils and 1 more |
| The Provincial Fair (shared) | uncommon | Towns with a Market gain +2 gold on plantations, camps and pastures. | standing yield, flat | - | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Seven Fat Years | uncommon | On draft: each of your towns gains a citizen. | other: on draft | citizens | towns | moment | **connected**: fed by The Land Hunger, The Colonists; feeds Granary Levies, Levy of the Land, The Grain Census and 14 more |
| The Stepwells | uncommon | Workers may dig one stepwell in each town, on flat land with no fresh water: +2 food and +1 renown toward great engineers, and the hexes beside it have fresh water. | charter | improvements, unique improvements, charters, engineers, food | terrain | act, place, mark | **connected**: feeds Smallholdings, The Ambarvalia, The Rope Stretchers and 24 more |
| The Temple Baths (shared) | common | Each public work gives its town +2 faith and +1 happiness. | standing yield, counts | happiness | public works | - | **connected**: fed by The Founders' Stores; feeds The Kermis |
| The Terraces of Moray | uncommon | A levy also grants science equal to half its production. | moment | - | levies | act, place, moment | **connected**: fed by Levy of the Land, The Muster of the Fields, The Colonists and 2 more |
| The Thermae | uncommon | Each public work gives its town +2 science. | standing yield, counts | - | public works | - | **connected**: fed by The Founders' Stores |
| The Watercourses | uncommon | Irrigated farms gain +2 production. | standing yield, flat | - | improvements, terrain | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Waterworks | common | Aqueducts give +3 happiness. | other | happiness | public works | - | **connected**: fed by The Founders' Stores; feeds The Kermis |
| Veteran Colonies | uncommon | A military unit with a rank in one of your towns may retire. The town gains two citizens, and a lasting +4 food and +4 production for each rank the unit holds. | moment | citizens | - | act, place, moment, mark | **connected**: feeds Granary Levies, Levy of the Land, The Grain Census and 14 more |

**Band 3** (23 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| A Court of Engineers | uncommon | Gain +50% renown, but great-person offers contain only great engineers. | rule | engineers | - | - | **connected**: feeds Commission: The Engineers' Yards, The Sculpted Landscape |
| Commission: The Engineers' Yards | common | Goal: hold two manufactories. Reward: improvements beside a manufactory gain +3 production. | commission | - | engineers, improvements | place, moment | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 6 more |
| Commission: The Freedom of the City | common | Goal: hold three towns of 15 or more citizens. Reward: each of your towns of 15 or more citizens gains production equal to forty times its population. | commission | - | citizens | moment | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more |
| Old Workings | common | Mines, quarries and lumber mills gain +3 production. | standing yield, flat | - | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| Plenty | common | When a town grows, it gains production equal to five times its new population. | moment | - | citizens | moment | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more |
| Seasonal Levies | common | After a town levies a citizen, it gains +60% food for ten turns. | other: levy | food | levies | act, place, moment | **connected**: fed by Levy of the Land, The Muster of the Fields, The Colonists and 2 more |
| The Barays | uncommon | Workers may dig one baray in each town, on flat land beside a river: +2 food, and +2 production for each farm beside it. | charter | improvements, unique improvements, charters, food | improvements, terrain | act, place, mark | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 4 more; feeds Smallholdings, The Ambarvalia, The Rope Stretchers and 23 more |
| The Cadastre | uncommon | Unique improvements gain +2 science, and +1 more for each charter you hold. | standing yield, counts | - | unique improvements, charters | - | **connected**: fed by The Gathering Grounds, The Herbalists' Charter, Outposts and 7 more |
| The Capitolia | common | Each empire building you hold gives each of your towns +1 culture. | standing yield, counts | - | - | - | **island** |
| The Corvée | uncommon | A town may spend one citizen for production equal to the food it took to grow that citizen, paid to your nearest other town building a world wonder (once every 5 turns). | other: levy | levies | citizens | act, place, moment | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more; feeds The Terraces of Moray, Seasonal Levies, The Mit'a |
| The General Levy | uncommon | Your towns may spend a citizen to raise a melee unit. At war, they may do it every 2 turns. | other: levy | levies | citizens | act, place, moment, mark | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more; feeds The Terraces of Moray, Seasonal Levies, The Mit'a |
| The Imperial Roads | rare | Towns joined to your capital by road cost no authority. | rule | authority | roads | - | **connected**: fed by The Road Home; feeds The Missi Dominici, The Sovereign Writ |
| The Megalopolis | rare | Each town gains +2 science and +2 production for each citizen above ten. | standing yield, counts | - | citizens | - | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more |
| The Mill Wheels | common | Towns with a Watermill gain +15% production. | standing yield, flat | - | public works | - | **connected**: fed by The Founders' Stores |
| The Mit'a | uncommon | Needs a levy. A citizen spent on a levy returns to its town twenty turns later. | rule | citizens | levies | - | **connected**: fed by Levy of the Land, The Muster of the Fields, The Colonists and 2 more; feeds Granary Levies, Levy of the Land, The Grain Census and 14 more |
| The Mountain Sluices | uncommon | Mines and quarries gain +1 production for each mountain, mine or quarry beside them. | standing yield, flat | - | improvements, terrain | place | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Mountain Terraces | uncommon | Your towns may work the mountains in their borders. A worked mountain yields 4 science and 2 production. | rule | - | terrain | place | **island** |
| The Philosophers' Peaks | common | Each town gains +4 science for every mountain in its borders, at most +12. | standing yield, counts | - | terrain | place | **island** |
| The Polders | uncommon | Workers may build a polder on a coast tile beside three of your land tiles. A polder is a farm. | charter | improvements, unique improvements, charters, food | terrain | act, place, mark | **connected**: feeds Smallholdings, The Ambarvalia, The Rope Stretchers and 24 more |
| The Quitrents | common | +1 gold for every two hexes you own. | standing yield, counts | - | hexes | - | **connected**: fed by Outposts, The Barbarian Frontier, The Centuriation and 1 more |
| The Sculpted Landscape (shared) | uncommon | Farms beside a great-person work gain +2 food and +2 culture. | standing yield, flat | food | engineers, improvements | place | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 6 more |
| The Sovereign Writ | rare | Spare authority's bonus has no ceiling. | rule | - | authority | - | **connected**: fed by The Horrea, The Local Census, Provincial Councils and 1 more |
| The Thousand Villages | common | +1 culture for every two citizens in your empire. | standing yield, counts | - | citizens | - | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 4 more |

**Band 4** (7 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: The Measure of the Land | uncommon | Goal: own 120 hexes. Reward: every town gains +1 science for every 30 hexes your empire owns. | commission | - | hexes | moment | **connected**: fed by Outposts, The Barbarian Frontier, The Centuriation and 1 more |
| The Age of Improvement | rare | The bonuses your cards give to improved tiles are doubled. This includes Doctrines, wonders and great people. | rule | - | improvements | - | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 5 more |
| The Domesday Survey | uncommon | Goal: own 120 hexes and work 40 improved tiles. Reward: each town gains +1 science for each improved tile it works. | commission | - | hexes, improvements | moment | **connected**: fed by The Gathering Grounds, Outposts, The Barbarian Frontier and 9 more |
| The Imperial Highways | uncommon | +3% to Great Work points sent by your towns per city joined to your capital by road (at most +45%). | standing yield, counts | - | roads | - | **connected**: fed by The Road Home |
| The Keeps | rare | Workers may build one Keep in each town. A Keep gains the yields of every tile around it. | charter | improvements, unique improvements, charters | improvements | act, place, mark | **connected**: fed by The Gathering Grounds, The Desert and the Snow, The Totem Poles and 4 more; feeds Smallholdings, The Ambarvalia, The Rope Stretchers and 23 more |
| The Mother City | rare | Your capital gains +1 production and +1 culture for each citizen in the towns joined to it by road. | standing yield, counts | - | roads, citizens | - | **connected**: fed by The Patient Harvest, The Road Home, The Seed Grain and 5 more |
| The Water Boards | uncommon | Your public works yield twice as much. | standing yield, multiplies | - | public works | - | **connected**: fed by The Founders' Stores |

**Band 5** (1 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: The Green Lion | common | Goal: hold 3 towns of 25 or more citizens. Reward: a bead, and +2 citizens in every town. | commission | citizens | citizens | moment | **connected**: fed by The Patient Harvest, The Seed Grain, The Great Colonies and 3 more; feeds Granary Levies, Levy of the Land, The Grain Census and 13 more |

### 3. The quantities and moments of Expansionist

| Quantity or moment | Cards that raise it | Cards that read it | Does play supply it without a card? | Note |
|---|---|---|---|---|
| Food (the deck's currency) | 20 (B0: 4, B1: 5, B2: 7, B3: 4) | 2 (B2: 2) | yes | Twenty cards raise food. Food becomes citizens, so I count it as the currency. |
| Citizens (growth and population) | 7 (B0: 2, B2: 3, B3: 1, B5: 1) | 17 (B0: 1, B1: 3, B2: 5, B3: 6, B4: 1, B5: 1) | yes: food | Healthy. Seven cards add citizens. Seventeen read them: five levies spend them, three pay when a town grows, and the others count them. |
| Levies (a citizen spent) | 5 (B1: 2, B2: 1, B3: 2) | 3 (B2: 1, B3: 2) | no: a card must open a levy | Healthy. Five cards open a levy. Three read the levy. |
| Towns founded and held | 2 (B1: 1, B2: 1) | 11 (B0: 4, B1: 4, B2: 3) | yes: settlers | Healthy. Eleven cards read a founding or count towns. Two cards make settlers. Authority is the limit. |
| Hexes owned and claimed | 4 (B1: 4) | 4 (B1: 1, B3: 1, B4: 2) | yes: borders grow, gold buys hexes | **No moment.** Four cards claim land. Four read land, three of them in bands 3 and 4, and none pays when a hex is claimed. |
| Improved hexes (farms, mines and the others) | 8 (B0: 1, B1: 2, B2: 2, B3: 2, B4: 1) | 25 (B0: 3, B1: 7, B2: 7, B3: 5, B4: 3) | yes: workers | The largest theme: 25 readers. Most are flats. One grower (The Makers of Land) pays when an improvement is built. |
| Unique improvements | 10 (B0: 2, B1: 3, B2: 2, B3: 2, B4: 1) | 2 (B2: 1, B3: 1) | no: a charter opens each one | Healthy. Ten charters open them. Two cards read them as a group. |
| Charters held | 10 (B0: 2, B1: 3, B2: 2, B3: 2, B4: 1) | 1 (B3: 1) | no: the draft | Ten charters. One card counts them (The Cadastre). |
| Roads and towns joined to the capital | 1 (B0: 1) | 8 (B1: 1, B2: 4, B3: 1, B4: 2) | yes: workers lay roads | **No moment.** Eight cards read a joined town or a road hex. One card lays roads. No card pays when a road joins a town. |
| Public works | 1 (B1: 1) | 9 (B0: 1, B1: 1, B2: 5, B3: 1, B4: 1) | yes: the build queue | **Saturates.** Nine cards read them. One of each building in a town. |
| Great engineers and manufactories | 2 (B2: 1, B3: 1) | 2 (B3: 2) | partly: production buildings give renown | **Thin.** Two cards raise engineers and two read the manufactory. The deck design gives this family to Expansionist. |
| Spare authority | 4 (B0: 1, B1: 1, B2: 1, B3: 1) | 2 (B2: 1, B3: 1) | yes | Four cards raise it and two read it. It is also the limit on towns. |
| Spare happiness | 5 (B0: 1, B1: 1, B2: 3) | 1 (B2: 1) | yes | Five cards raise it and one reads it (The Kermis). It is also the limit on growth. |
| Terrain (mountains, forest, desert, coast, fresh water) | 0 | 23 (B0: 7, B1: 4, B2: 7, B3: 5) | the map decides | Twenty-three cards read it. No card can raise it. The player chooses it once, with the site of a town. |

Quantities that one or two cards touch, and that I do not list: units, ranks, camps, luxuries, strategic resources, empire buildings, faith.

**Pay-offs with fewer than three card raisers at or before their band:**

- Every card that reads roads (8 cards). Only The Road Home (band 0: each town you found or capture is joined to your nearest town by road) lays a road. Workers supply the others.
- Every card that reads public works (9 cards). Only The Founders' Stores (band 1: towns you found start with a Granary) adds one. The build queue supplies the others.
- Every card that reads towns (11 cards). Two cards make settlers. Play supplies settlers, and authority is the limit.
- The two cards that read a manufactory. Before band 3, only The Stepwells (band 2: a stepwell gives +1 renown toward great engineers) raises engineers.
- Every card that reads terrain (23 cards). Nothing can raise terrain. That is by design: the deck design says that the map gives this deck its variety.

**Quantities that many cards raise and few read:** unique improvements (10 raise, 2 read), charters (10 and 1), happiness (5 and 1). The first two are fine: a unique improvement pays by itself. Happiness is a limit more than a quantity.

### 4. Counts

| Band | Cards | Standing yields | Moments and growers | Commissions | Charters | Rules | Other | Islands | Currency only |
|---|---|---|---|---|---|---|---|---|---|
| B0 | 18 | 9 (50%) | 2 | 0 | 2 | 2 | 3 | 4 | 2 |
| B1 | 26 | 8 (31%) | 3 | 1 | 3 | 2 | 9 | 1 | 2 |
| B2 | 30 | 16 (53%) | 2 | 2 | 2 | 1 | 7 | 0 | 2 |
| B3 | 23 | 10 (43%) | 1 | 2 | 2 | 5 | 3 | 3 | 0 |
| B4 | 7 | 3 (43%) | 0 | 2 | 1 | 1 | 0 | 0 | 0 |
| B5 | 1 | 0 (0%) | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| All | 105 | 46 (44%) | 8 | 8 | 10 | 11 | 22 | 8 | 6 |

| Quality | Cards | Of them standing yields |
|---|---|---|
| act | 28 | 1 |
| place | 36 | 11 |
| moment | 26 | 0 |
| mark | 21 | 0 |
| none of the four | 48 | 34 |
| three or four of them | 21 | 0 |

- **Islands (8):** The Country Fair, The Holy Spring, The Mountain Observatories, The Woodland Bands, The Assay, The Capitolia, The Mountain Terraces, The Philosophers' Peaks.
- **Currency only (6):** Sacred Groves, Sweet Water, The Farming Garrisons, The Hard Country, The Breadbasket, The Grain Merchants.
- **Cards with three or four of the qualities (21):** The Founding Furrow, The Gathering Grounds, The Herbalists' Charter, Levy of the Land, Outposts, The Barbarian Frontier, The Desert and the Snow, The Muster of the Fields, The Totem Poles, Commission: The Reclaimed Lands, The Colonists, The Hillforts, The Stepwells, The Terraces of Moray, Veteran Colonies, Seasonal Levies, The Barays, The Corvée, The General Levy, The Polders, The Keeps. Ten are charters, six are levies.
- 34 standing yields have none of the four qualities. Eleven standing yields have a place: five count the neighbours of an improvement, and four read the site of a town.

### 5. The builds of Expansionist

| Build | Supply | Act | Place or object | Reward | Cards that widen and multiply | Verdict |
|---|---|---|---|---|---|---|
| **Levies** (citizens grown and spent) | **Present.** Food, which twenty cards raise. The Patient Harvest (rare: towns keep 30% of their food when they grow), The Seven Fat Years (on draft: each town gains a citizen). | **Present.** A town spends a citizen, once every five turns. The player chooses the town and the use. | **Present.** The town, and the thing the levy makes. | **Present.** Levy of the Land (production equal to the food the citizen took to grow), The Muster of the Fields (a melee unit), The Colonists (a settler), The Corvée (production for a wonder in another town), The General Levy (a melee unit, every two turns at war). | **Present.** The Terraces of Moray (a levy also grants science equal to half its production), Seasonal Levies (+60% food for ten turns after a levy), The Mit'a (the citizen returns twenty turns later). Growth pays too: Granary Levies (15 production), Plenty (production equal to five times the new population), The Grain Census (a grower). | **Complete build** |
| **Settling** | **Present.** Settlers: The Land Hunger (settlers 50% faster, and gold buys 50% more of them), The Colonists (a levy for a settler). Authority is the budget: The Horrea (each Granary gives +1 authority), The Local Census (a town working four improved tiles costs 1 less authority), Provincial Councils (towns joined by road cost 1 less). | **Present.** The player founds a town and chooses its site. Terrain cards make the site matter. | **Present.** The town. | **Present.** The Founding Furrow (culture equal to five times the towns you hold). A start for the town: The Seed Grain (one more citizen), The Founders' Stores (a Granary), The Founders' Schools (a Library), The Frontier Militia (a melee unit), The Road Home (a road). | **Present.** The Book of Settlements (+2% production and gold for every town founded this game), The Staked Claims (rare: a new town claims every unowned hex within two hexes), The Great Colonies (rare: a new town starts with a fourth of the citizens of your largest town). | **Complete build** |
| **Unique improvements** | **Present.** Ten charters, one or more in every band from 0 to 4. | **Present.** A worker builds it. Most are one in each town, so the player picks the best hex. | **Present.** The improvement. Most count their neighbours: The Barays (+2 production for each farm beside it), The Totem Poles (the forest and jungle hexes beside it gain +1 culture and +1 production). | **Present.** The improvement's own yields. | **Present.** Commission: The Reclaimed Lands (build 8: unique improvements gain +1 food and +1 production), The Cadastre (+2 science, and +1 more for each charter held), The Keeps (rare: a Keep gains the yields of every tile around it), The Age of Improvement (rare: card bonuses on improved tiles are doubled). | **Complete build** |
| **Ordinary improvements** | **Present.** Workers. | **Present.** The worker's order. | **Present on five cards** that count neighbours: The Three Sisters (farms beside a plantation or pasture), The Hedgerows (farms beside forest or jungle), The Timber Yards (lumber mills, for each forest or jungle hex beside them), The Mountain Sluices (mines and quarries, for each mountain, mine or quarry beside them), The Sculpted Landscape (farms beside a great-person work). | **Present, and nearly all standing.** Flats such as Smallholdings (+1 food and +1 gold on farms and pastures), Dark Earth (+2 food on farms that have stood 20 turns), Old Workings (+3 production on mines, quarries and lumber mills). | **Thin.** The Makers of Land (gains +1 science and +1 culture for every 3 improvements built), Commission: Break the Sod (work 12 improved tiles: farms gain +1 food), The Domesday Survey (band 4: own 120 hexes and work 40 improved tiles), The Age of Improvement (rare: card bonuses on improved tiles are doubled). | **Half build.** 25 cards read it. The act and the place exist, and the pay is standing. I leave it: see section 7. |
| **Land claims and outposts** | **Present.** Unowned land, a worker's charge, gold. The Centuriation (gold buys 100% more hexes). | **Present.** Outposts (a worker plants an outpost on an unowned hex within three hexes of the border; it claims its hex and the ring around it), a hex bought, a town founded. | **Present.** The outpost and the new border. | **Thin.** The land. No Expansionist card pays when a hex is claimed. | **Thin and late.** The Quitrents (band 3: +1 gold for every two hexes owned), Commission: The Measure of the Land (band 4: own 120 hexes), The Domesday Survey (band 4: own 120 hexes and work 40 improved tiles). Rules: The Staked Claims (rare: a new town claims every unowned hex within two hexes), The Barbarian Frontier (a cleared camp claims its hex and the hexes around it). | **Half build.** The player claims land in bands 1 and 2. The cards that read land come in bands 3 and 4. |
| **Great engineers and manufactories** | **Thin.** The Stepwells (band 2: +1 engineer renown for each stepwell), A Court of Engineers (band 3: +50% renown, and offers contain only engineers). Workshops, Watermills and Public Baths give 1 or 2 renown each. | **Present.** The engineer plants a manufactory, or gives a town a lump of production. | **Present.** The manufactory. | **Thin.** The manufactory's own production. | **Thin.** Commission: The Engineers' Yards (band 3: hold two manufactories, and improvements beside a manufactory gain +3 production), The Sculpted Landscape (band 3: farms beside a great-person work gain +2 food and +2 culture). | **Half build.** Four cards, and three of them are in band 3. The deck design calls the engineer "the great-person family this deck owns". |
| **Roads** | **Thin.** Workers lay roads. The Road Home (each town you found or capture is joined to your nearest town by road) lays one for each new town. | **Thin.** A road joins a town to the capital once. The Road Home does it for the player. | **Present.** The road. Market Gardens (hexes with a road gain +1 gold). | **Present, and all standing.** The Road Towns (+4 production and +1 happiness), Garden Provinces (+3 food and +3 culture with a Monument), The Mansiones (+2 culture for each public work), Provincial Councils (a joined town costs 1 less authority). | **Thin.** The Imperial Roads (rare: joined towns cost no authority), The Mother City (rare: the capital gains production and culture for each citizen in joined towns). | **Only bonuses.** A town is joined or it is not. The sim announces the moment a road joins a town, and no live card reads it. |
| **Public works** | **Thin.** The build queue. The Founders' Stores (towns you found start with a Granary). | **Missing.** | **Thin.** One of each in a town. | **Present, and nearly all standing.** The Thermae (+2 science for each), The Temple Baths (+2 faith and +1 happiness for each), The Waterworks (Aqueducts give +3 happiness), The Mill Wheels (+15% production with a Watermill). | **Present.** The Aediles (gains +1 production and +1 culture for each public work finished), Commission: Bread and Water (hold 12), The Water Boards (public works yield twice as much). | **Only bonuses,** with one grower and one multiplier. |
| **Authority and happiness** | **Present.** Four cards raise authority and five raise happiness. | **Missing.** They are meters. | **Missing.** | **Present.** More towns, and larger towns. | **Thin.** The Missi Dominici (science and culture in each town for each point of spare authority), The Sovereign Writ (rare: spare authority's bonus has no ceiling), The Kermis (food and production for every three points of spare happiness). | **Only bonuses.** They are the budget of the settling and levy builds. |
| **Terrain** | **Missing.** The map decides. | **Thin.** The player chooses the site of a town. | **Present.** The site. | **Present, and all standing.** The Mountain Observatories (+3 science with a mountain), The Hard Country (+1 food and +1 production on desert and tundra), Sweet Water (+1 food beside a river or lake), and twenty more. | **Thin.** The Mountain Terraces (towns may work mountains). | **Only bonuses.** That is by design. |
| **Retiring veterans** | **Missing in this deck.** Ranks come from fights, and the rank cards are Dominion's. | **Present.** Veteran Colonies (a ranked unit in a town may retire). | **Present.** The town. | **Present.** Two citizens, and a lasting +4 food and +4 production for each rank. | **Missing.** | **One card.** It is the end of Dominion's ranks build, placed in this deck. |

**Reading.**

- **Three builds are complete,** and they are the three things the user's picture names first: population, the number of cities, and land made valuable. Expansionist has more act, place and mark than Commerce: 21 cards have three or four of the qualities.
- **The standing yields are 44% of the deck,** against 24% for Dominion. Most of them sit on improvements (25 cards read them) and terrain (23 cards). The card-design skill's example of a satisfying card is a flat on an improvement, so I read these as wanted.
- **Land claims have the act and no pay.** An outpost is the nearest thing in this deck to a great person's work: a worker places it on a hex the player picks, and the border moves. But no Expansionist card pays at that moment, and the three cards that count land come in bands 3 and 4. Commerce has the only card on the moment: Land Speculation (band 0: Claiming a hex by purchase, by an outpost or by founding a town grants 5 culture.).
- **The engineer has no build.** The deck design gives the engineer and the manufactory to Expansionist. The deck has four cards for it, and no supply before band 2. Nine cards read public works, which are the engineer's subject, and none of them leads to an engineer.
- **Roads are a state.** A town is joined or it is not, and The Road Home joins it for the player. I do not think a road should become a build: laying a road hex by hex is a chore, and the game is right to do it for the player. See section 7.
- **Public works stop at one of each in a town.** They cannot be a build alone. They can be the supply of the engineer build, and proposal 3 below does that.

### 6. Proposals for Expansionist

#### Build 1. Land claims and outposts

**The build after the changes.** Supply: unowned land, worker charges, and gold (The Centuriation: gold buys 100% more hexes). Act: an outpost planted, a hex bought, a town founded. Place: the outpost and the border. Reward: the land, and science at each claim. Widening: a goal in band 2, The Quitrents (+1 gold for every two hexes owned) in band 3, The Domesday Survey (a goal of 120 hexes and 40 improved tiles worked) in band 4, and the rare card The Staked Claims (a new town claims every unowned hex within two hexes).

**Change 1. The Rope Stretchers**

| | Today | Proposed |
|---|---|---|
| Card | band 0, common | the same band and rarity |
| Text | Each town gains +1 science for every three improved tiles in its borders. | Claiming a hex by purchase, by an outpost or by founding a town grants 5 science. |

- **Part of the build:** the reward at the act.
- **Shape:** existing. A `windfallRider` on the `hexClaimed` moment. Land Speculation (Commerce) is the same row with culture.
- **Floor:** every seat founds towns. A new town claims up to six hexes, so it pays up to 30 science. An outpost claims up to seven hexes: 35 science. In band 0 that is several turns of science.
- **Ceiling:** The Staked Claims (rare: a new town claims every unowned hex within two hexes, which is up to 18 hexes) makes one founding worth up to 90 science.
- **The name fits better.** The rope stretchers of Egypt measured new land.
- **What goes:** science for improved tiles. The Ambarvalia (+1 faith for every two improved tiles), Garden Cities (Monument towns gain +1 culture for every three improved tiles they work) and The Makers of Land (gains +1 science and +1 culture for every 3 improvements built) still read improvements.
- **A limit to know:** a hex claimed by a border that grows does not pay. A camp cleared under The Barbarian Frontier does not pay today either. The sim pays this moment for a purchase, an outpost and a founding only.

**Change 2. Commission: The Measure of the Land**

| | Today | Proposed |
|---|---|---|
| Card | band 4, uncommon | band 2, uncommon |
| Text | Goal: own 120 hexes. Reward: every town gains +1 science for every 30 hexes your empire owns. | Goal: own 60 hexes. Reward: every town gains +1 science for every 30 hexes your empire owns. |

- **Part of the build:** a card that counts the objects, dealt while the player still claims land.
- **Shape:** existing. Only the band and the goal change.
- **Floor:** none until the goal is met, as for every commission. At 60 hexes the reward is +2 science in every town, and it grows with the land.
- **Why move it:** band 4 has two commissions with the same goal of 120 hexes. The Domesday Survey (Goal: own 120 hexes and work 40 improved tiles. Reward: each town gains +1 science for each improved tile it works.) stays as the late one.
- **The number is a guess.** One bot game can show how many hexes a seat owns at turns 72 and 133, which are the first and last hands of band 2.

#### Build 2. Great engineers and manufactories

**The build after the changes.** Supply: engineer renown from every public work. Act: the engineer plants a manufactory. Place: a hex among mines, quarries and lumber mills. Reward: a manufactory that pays for each of them. Widening: Commission: The Engineers' Yards (improvements beside a manufactory gain +3 production), The Sculpted Landscape (farms beside a great-person work gain +2 food and +2 culture), A Court of Engineers (+50% renown, engineers only).

**Change 3. The Thermae**

| | Today | Proposed |
|---|---|---|
| Card | band 2, uncommon | the same band and rarity |
| Text | Each public work gives its town +2 science. | Each public work gives +2 renown toward great engineers. |

- **Part of the build:** the supply.
- **Shape:** existing. The `renown` effect with a count and a family. The Royal Tutors (Scientific: +2 scholar renown each turn for each science building.) is the model. The build must check that `renown` accepts the count of public works.
- **Floor:** renown is one pool, so the card helps any great person. A seat with six public works gains 12 renown a turn. The first great person costs 75 renown and the second 134.
- **It gives nine cards a purpose.** The nine cards that read public works make the player build them. With this card, each public work is also a step toward an engineer.
- **What goes:** science from public works. The deck design asks that this deck's science comes from terrain, so the card of today is against the design.
- **An option:** if the user takes the proposal of 2026-12-03 for The Royal Tutors (renown when a science building is gained), this card can copy it: renown when a public work is finished. The Aediles (gains +1 production and +1 culture each time you finish a public work) pays on the same moment.

**Change 4. Old Workings**

| | Today | Proposed |
|---|---|---|
| Card | band 3, common | the same band and rarity |
| Text | Mines, quarries and lumber mills gain +3 production. | A manufactory gains +3 production for each mine, quarry or lumber mill beside it. |

- **Part of the build:** the place, and a reward that the player earns by the choice of hex.
- **Shape:** existing. `pays` on a hex with `perNeighbour`, as The Timber Yards and The Mountain Sluices use for lumber mills and mines. The Weigh House (Commerce: A customs house gains +3 gold and +3 production for each improved resource beside it.) is the same idea.
- **Floor:** lower than today. A seat with no engineer gets nothing. A manufactory with three mines beside it gains +9 production on one hex, and Commission: The Engineers' Yards then adds +3 to each of those mines.
- **Raisers at or before band 3:** The Thermae (with change 3), The Stepwells (+1 engineer renown for each stepwell), A Court of Engineers (+50% renown, engineers only), and the generic card The Office of Works (band 3: on draft, gain a great engineer draft). Production buildings give engineer renown with no card.
- **What stays:** The Highlands (mines and quarries on hills gain +2 science and +1 production), The Mountain Sluices (mines and quarries gain +1 production for each mountain, mine or quarry beside them) and The Timber Yards (lumber mills gain +1 production for each forest or jungle hex beside them) stay as the flats on mines and mills.

**What the build still lacks:** a rare card that changes its rules. Scientific has The Collected Works (great scholars may act twice) and Commerce has The Company of the Staple (great merchants may act twice). I propose no new card now. If the user likes the build, an engineer card of that kind is the next step.

### 7. What stays plain in Expansionist

- **The flats on improvements:** Smallholdings (farms and pastures +1 food and +1 gold), Dark Earth (old farms +2 food), The Three Sisters (farms beside a plantation or pasture +2 food and +2 production), The Hedgerows (farms beside forest or jungle +3 food), The Watercourses (irrigated farms +2 production), The Timber Yards (lumber mills +1 production for each forest or jungle hex beside them), The Highlands (hill mines and quarries +2 science and +1 production), The Mountain Sluices (mines and quarries +1 production for each mountain, mine or quarry beside them), The Coast (fishing boats +3 food and +3 culture) and The Provincial Fair (Market towns gain +2 gold on plantations, camps and pastures). The player already chooses where farms and mines go, and these cards make the choice pay. Five of them count neighbours, so they have a place. The Age of Improvement (rare: card bonuses on improved tiles are doubled) needs them.
- **The terrain cards:** The Mountain Observatories (+3 science with a mountain in the borders), The Philosophers' Peaks (+4 science for each mountain, at most +12), The Holy Spring (+2 faith and +1 culture beside a mountain or lake), Sweet Water (+1 food beside a river or lake), The Hard Country (+1 food and +1 production on desert and tundra), Sacred Groves (+1 food and +1 faith on forests) and The Harbour Cities (coastal towns gain +1 culture for every two citizens). They are how this deck reaches science and culture, and they make each game's best sites different.
- **The road cards:** The Road Towns (joined towns gain +4 production and +1 happiness), Provincial Councils (joined towns cost 1 less authority), Garden Provinces (joined towns with a Monument gain +3 food and +3 culture), The Mansiones (joined towns gain +2 culture for each public work), Market Gardens (road hexes gain +1 gold) and The Imperial Roads (rare: joined towns cost no authority). A joined town that costs less authority is the deck's earned relief for a wide empire. The road is not an act worth more attention.
- **The public work cards, apart from The Thermae:** The Horrea (each Granary gives +1 authority), The Temple Baths (each public work gives +2 faith and +1 happiness), The Waterworks (Aqueducts give +3 happiness), The Mill Wheels (Watermill towns gain +15% production), The Aediles (gains +1 production and +1 culture for each public work finished) and The Water Boards (public works yield twice as much). They are the infrastructure in the user's picture, and they become the supply of the engineer build.
- **The population counters:** The Great Households (+1 production for every 2 citizens), The Megalopolis (rare: +2 science and +2 production for each citizen above ten) and The Thousand Villages (+1 culture for every two citizens in the empire). The user's picture asks for late bonuses that scale with population. The levy build spends the same citizens, so each levy is a real cost.
- **The meters:** The Kermis (food and production for every three points of spare happiness; changed on 2026-12-03), The Missi Dominici (science and culture for each point of spare authority) and The Grain Dole (towns of 10 or more citizens gain +4 happiness). They raise the two budgets or turn the spare part into yields, and that gives the player a reason not to spend all of the budget.

### 8. How play changes in Expansionist

- **Land claims.** Today the player claims land when a resource needs it. With The Rope Stretchers changed, each claim pays science at once, in a deck that has little science. So the player plants outposts early, founds towns in open land before towns in tight land, and spends spare gold on hexes. The commission in band 2 gives the land a target of 60 hexes. The player then has a reason to keep a worker at the border, and not only in the fields.
- **Great engineers.** Today an engineer arrives by chance, and the manufactory goes on any free hex. With the changes, the player builds public works for renown, and knows about when the engineer comes. Before it comes, the player prepares a site: a hex with mines, quarries or lumber mills around it. The manufactory is then the centre of a small industrial district, and the commission for two manufactories asks for a second site. That is the Academy's pattern, on Expansionist's own ground.

## The shapes that the proposals need

No proposal needs a new shape. Three need a check in the build.

| Proposal | Shape | Check |
|---|---|---|
| The Regimental Schools | `windfallRider` on `disband`, `inTown`, `ranked`, grant `lastingTownYieldsPerRank` | The grant is used with food and production today. Check science and culture. |
| Standing Garrisons | `percentYields` with the scope `garrisonRank` | No live row uses the scope. Check its reader and its describer line. |
| The Grain Tribute | `pays` with `count: tally`, tally `commissionMet` | None. |
| The Rope Stretchers | `windfallRider` on `hexClaimed` | None. Land Speculation is the same row. |
| Commission: The Measure of the Land | The row of today, with band 2 and a count of 60 | None. |
| The Thermae | `renown` with a count and `family: engineer` | Check that `renown` accepts the count of public works. |
| Old Workings | `pays` on a hex with `perNeighbour` | None. |

The map of 2026-12-03 asks for one new shape, a lasting town bonus on a moment other than a capture. The Regimental Schools does not need it: the `disband` moment already carries a lasting town bonus.

## Where the two decks meet

A seat that holds Dominion and Expansionist gets three links from these proposals, each through a general moment:

- **Retirement.** The Regimental Schools and Veteran Colonies both pay when a ranked unit retires in a town.
- **The frontier.** The Barbarian Frontier is in both decks. A cleared camp claims land, and land is what The Quitrents and the commission of 60 hexes count.
- **Commissions.** Expansionist has eight commissions. Each one feeds The Grain Tribute.

## Questions for the user

1. **Retirement and The Training Cadre.** With The Training Cadre (units gained in a town with a Barracks start as Veterans), a new unit can retire at once under The Regimental Schools, as it can today under Veteran Colonies. I recommend that we accept it: the unit's production is the price. The other choice is that only an Elite may retire for The Regimental Schools (+12 science and +12 culture). That needs one small addition: a rank filter on the `disband` moment.
2. **Veteran Colonies in Dominion.** It is the end of Dominion's ranks build, and it is dealt only to an Expansionist seat. Do you want it shared with Dominion? I recommend yes. I did not change the card.
3. **Standing Garrisons and The Regimental Schools lose their floor.** A seat with no ranked unit gets nothing from either. I recommend it, because seven plain garrison cards stay. Do you agree?
4. **The Grain Tribute with no cap.** It gains +1 food and +1 production in every city for each commission. I recommend no cap.
5. **The Thermae loses its science.** Expansionist then has no science from public works. I recommend it, because the deck design asks for science from terrain. Do you want to keep the science and change another public work card?
6. **The Measure of the Land at 60 hexes in band 2.** I recommend one bot game to set the number.
7. **Roads and raiding stay as they are.** I think a road is not worth more of the player's attention, and that raiding's cards are good enough. Do you want a proposal for either?
8. **A rare engineer card.** If the engineer build is wanted, do you want a card of the kind "your great engineers may act twice", as scholars and merchants have?

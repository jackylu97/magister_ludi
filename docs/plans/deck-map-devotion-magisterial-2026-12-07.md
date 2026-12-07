# Deck map: Devotion and Magisterial, read by builds

Date: 2026-12-07. The request is in `docs/flags.md`, "Deck maps for every deck, read by builds". This file follows the form of `docs/plans/deck-map-2026-12-03.md` (Commerce and Scientific). Nothing in this file is built. Every card name and text is from `data/decks/*.json` and `data/religion.json` on branch `decks`, written into this file by a script.

## Summary

- **Devotion** has 107 live cards (78 of its own and 29 shared). 41 of them (38%) are standing yields, and 30 of those have no act, place, moment or mark.
- **Devotion's builds.** Complete: rites, buying with faith, holy sites, spreading by proclamation, rerolls (a small loop). Half: relics, missions, beliefs, the worker's sacred works, the holy city, the holy war, martyrs. Only bonuses: devout towns, faith buildings, spare authority.
- **Complete first in Devotion:** the three things that the clergy leave on the map.
  - **Relics.** The Chapter Houses (today: every Cathedral town gains +2 science and +2 culture for each Cathedral, at most +12) counts relics, with no limit. Leaving a relic counts as finishing a faith building for your cards.
  - **Missions.** One new card, The Daughter Houses: each of your missions gives +4 culture and +4 gold.
  - **The raising of a holy site.** One fix (a prophet's holy site pays the cards that pay when a great-person work is laid) and one new card, The Encaenia: raising a holy site presses your religion like a proclamation.
- **Magisterial** has 96 live cards (73 of its own and 23 shared). 29 (30%) are standing yields. It is the deck in the best shape.
- **Magisterial's builds.** Complete: great people (the reference), wonders, the collection of Orders, rerolls (a small loop). Half: the council and its chairs, commissions, Doctrines, the levy on wonders. Only bonuses: culture buildings, culture turned into other yields.
- **Complete first in Magisterial:**
  - **Commissions.** One new card, The Cursus Honorum: fulfilling a commission deals you a free Order hand.
  - **The council.** One new card, The Oath of Office: adopting a government grants your capital 60 production for each card you have seated.
- I propose 1 changed card, 4 new cards and 2 small rule changes. They need 3 new shapes, all small: the two rule changes and one count. I touch no card that changed on 2026-12-03.

## How to read the map

- **Band** is the tier in which a card is dealt, 0 to 5.
- **Kind:**
  - *standing yield*: the card pays each turn while it is seated and asks nothing more. It is *flat* (a fixed amount on a hex, a town or a route), it *counts* something (per belief, per building, a share of another yield), or it *multiplies* other yields;
  - *moment*: the card pays when something happens. A *grower* pays each turn, and its pay grows each time a moment happens;
  - *rule*, *commission*, *charter*, and *other* (a card that acts on draft, a levy, a military card, a production or buying bonus).
- **Raises** and **Reads** use the deck's list of quantities and moments in section 3. A card raises a quantity when it makes more of it. A card reads a quantity when its pay depends on it.
- **Qualities** are the four things that a great person has. They are my judgement:
  - *act*: the card pays on, or opens, an order that the player gives at a time and place of their choice (a purchase, a worker's build, a levy, a rite, a clergy unit's act, a reroll). A building that finishes in the queue does not count;
  - *place*: the pay depends on where the player puts something;
  - *moment*: the pay arrives as an event;
  - *mark*: the card leaves a new thing on the map or in a town.
- **Link:**
  - *connected*: another live card of the deck raises what this card reads, or reads what this card raises. The cell names up to three of them. Each named card is a row of the same deck's tables, with its text;
  - *currency only*: the only link is the deck's currency (faith for Devotion, culture for Magisterial);
  - *island*: no other card of the deck touches what it reads or raises.
- **A build** has five parts, as great people have: a supply that the player grows, an act, a place or object, a reward, and cards that widen and multiply it. Section 6 of each deck reads the deck by builds. A part is *present*, *thin* or *missing*.
- **The map lists Orders.** Doctrines, beliefs and rites are not in the card tables. The builds in section 6 name them where they fill a part.
- **Cards changed on 2026-12-03.** I propose nothing for them. Their texts are in the tables. In Devotion: First Rites and Commission: The Anointing; Commission: The Host Restored was ruled to stay. In Magisterial: The Twelve Tables, The Encyclopedia, The Boule, The Changing Council and The Revised Edition. Shared: The Festival Calendar. Ruled to stay as they are: The Symposium, The Unveiling, The Lodge Books and The National Exhibition.

## Devotion

### 1. What a Devotion player does

The deck design says: "Belief as a second economy. Faith is a currency you earn from your land and practices and spend in place of production, and your belief spreads past your borders." The user's picture (2026-10-20) adds: higher costs up front, strength from followers, from religious actions, from actions in devout cities, and from the bonuses of your religion.

From the data, a Devotion player does six things that other players do less:

- makes faith from land, Shrines and Temples, and spends it in place of production;
- starts rites in towns. A seat with a holy city can start one rite in every town at once (the great rite);
- buys prophets and apostles with faith. A prophet founds the religion, raises a holy site, draws a belief or proclaims. An apostle proclaims, heals, leaves a relic or raises a mission;
- spreads the religion to foreign towns, and is paid for each town that follows;
- keeps its own towns devout, which pays happiness and authority;
- fights best on land that follows its religion.

The deck gives up early tempo, because it pays up front.

### 2. Every live card

**Band 0** (13 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Rites of Passage (shared) | common | Gaining a military unit grants 12 faith. | moment | faith | units gained | moment | currency only |
| Sacred Groves (shared) | uncommon | Worked forests gain +1 food and +1 faith. | standing yield, flat | faith | forests | - | currency only |
| The Ambarvalia (shared) | common | Each town gains +1 faith for every two improved tiles. | standing yield, counts | faith | improved tiles | - | currency only |
| The Holy Spring (shared) | common | Towns beside a mountain or a lake gain +2 faith and +1 culture. | standing yield, flat | faith | - | - | currency only |
| The Merchant Shrines (shared) | common | Towns working an improved luxury gain +2 faith. | standing yield, flat | faith | luxuries | - | currency only |
| Lay Offerings | common | Pastures, camps and plantations gain +1 faith and +1 food. | standing yield, flat | faith | pastures | - | currency only |
| The Calling | common | Your capital gains +2 faith, and +1 faith more for each point of spare authority. | standing yield, counts | faith | spare authority | - | **connected**: fed by The Caliphate |
| The First Offering | common | On draft: gain 20 faith and three free rerolls. | other: on draft | faith, rerolls | - | moment | **connected**: feeds Commission: The Apocrypha, The Casting of Lots |
| The Healer-Priests | common | Your units gain +10 healing per turn in your own territory. | other: military | - | - | - | **island** |
| The Household Gods | common | +2 faith in every town. | standing yield, flat | faith | - | - | currency only |
| The Megaliths | uncommon | Workers may raise one stone circle in each town, on flat land: +2 faith and +1 culture, and +1 faith more for each pasture, camp or plantation beside it. | charter | sacred works, faith | pastures | act, place, mark | currency only |
| The Royal Cult | uncommon | Your capital gains +1 faith for each citizen. | standing yield, counts | faith | citizens | - | currency only |
| The Tithe Barns | common | Cities with a Granary gain +1 faith and +1 production. | standing yield, flat | faith | granaries | - | currency only |

**Band 1** (29 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| The Blessed Forges (shared) | uncommon | Improved strategic resources gain +1 faith and +1 production. | standing yield, flat | faith | strategic resources | - | currency only |
| The Hearth Fire (shared) | uncommon | Towns you found start with a Shrine. | other | faith buildings | - | mark | **connected**: feeds The Monastery Libraries, The Painted Chapels, The Shrine Guards and 14 more |
| The Incense Road (shared) | common | +2 faith for each different luxury you hold. | standing yield, counts | faith | luxuries | - | currency only |
| The Monastery Libraries (shared) | common | Towns with a Shrine may buy science buildings with faith. Temples give +2 science. | rule | buying with faith | faith buildings | act | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more; feeds The Painted Chapels, The Votive Accounts, The Pilgrim Staff and 6 more |
| The Observers' Charter (shared) | uncommon | Opens Astronomy: your towns may keep the Night Watch, a rite: for ten turns the city gains +1 science for each citizen. | charter | rites | - | act, place | **connected**: feeds The Priest-Astronomers, The Votive Accounts, The Founding Vows and 10 more |
| The Oriflamme (shared) | uncommon | Military units beside one of your religious units gain +4 strength. | other: military | - | clergy | place | **connected**: fed by The Mission, The Second Prophet, The Conversion of Kings and 1 more |
| The Painted Chapels (shared) | uncommon | Finishing or buying a faith building gives you one free reroll. | moment | rerolls | faith buildings, buying with faith | act, moment | **connected**: fed by The Hearth Fire, The Monastery Libraries, The Shrine Guards and 8 more; feeds Commission: The Apocrypha, The Casting of Lots |
| The Priest-Astronomers (shared) | common | Your capital gains +2 science and +2 faith for each town keeping a rite. | standing yield, counts | faith | rites | act | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Sacred Host (shared) | uncommon | Kills grant faith equal to the strength of the unit you killed. | moment | faith | kills | moment | currency only |
| The Shrine Guards (shared) | common | Towns with a Shrine may buy melee units with faith. | rule | buying with faith | faith buildings | act | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more; feeds The Painted Chapels, The Votive Accounts, The Pilgrim Staff and 6 more |
| The Votive Accounts (shared) | uncommon | Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20. | moment (grower) | faith | buying with faith, rites | act, moment | **connected**: fed by The Monastery Libraries, The Observers' Charter, The Shrine Guards and 14 more |
| Consecrated Labor | common | Towns with a Shrine may buy settlers and workers with faith. | rule | buying with faith | faith buildings | act | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more; feeds The Painted Chapels, The Votive Accounts, The Pilgrim Staff and 6 more |
| First Rites | common | Shrines give +2 faith and +1 culture. | standing yield, flat | faith | faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| The Chantries | uncommon | Unlocks the Chapel: +2 faith and +2 culture, and rites in its town last 50% longer. | charter | faith buildings, rites | - | mark | **connected**: feeds The Monastery Libraries, The Painted Chapels, The Priest-Astronomers and 26 more |
| The Creed | uncommon | Your capital gains +3 faith and +3 culture for every god and belief you hold. | standing yield, counts | faith | beliefs | - | **connected**: fed by The Conversion of Kings, Commission: The Emerald Tablet |
| The Fast | uncommon | Unlocks the Rite of Fasting: for ten turns a town does not grow, and gains science and culture equal to its population. | charter | rites | - | act, place | **connected**: feeds The Priest-Astronomers, The Votive Accounts, The Founding Vows and 10 more |
| The Founding Vows | uncommon | Goal: start three rites. Reward: 250 faith. | commission | faith | rites | act, moment | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Gifts of the Faithful | uncommon | Towns with a Shrine may buy culture and faith buildings with faith. | rule | buying with faith, faith buildings | faith buildings | act | **connected**: fed by The Hearth Fire, The Chantries, The Almoners' Charter; feeds The Monastery Libraries, The Painted Chapels, The Shrine Guards and 20 more |
| The Hallowed Ground | uncommon | Towns keeping a rite gain +1 faith on each improved hex. | standing yield, flat | faith | rites | act, place | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Martyrology | uncommon | Gains +2 faith and +2 culture each time one of your units dies in battle or one of your towns spends a citizen. | moment (grower) | faith | losses | moment | **connected**: fed by The Oblates |
| The Oblates | uncommon | Your holy city may spend a citizen for faith equal to ten times its citizens. | other: levy | faith, losses | the holy city | act, place, moment | **connected**: feeds The Martyrology |
| The Octave | uncommon | Your rites last twice as long. | rule | rites | - | - | **connected**: feeds The Priest-Astronomers, The Votive Accounts, The Founding Vows and 10 more |
| The Pilgrim Staff | common | Spending faith grants culture equal to a fourth of it. | moment | - | buying with faith | act, moment | **connected**: fed by The Monastery Libraries, The Shrine Guards, Consecrated Labor and 6 more |
| The Rites Commonwealth | rare | A rite your capital starts is kept by every town you hold. | rule | rites | - | act | **connected**: feeds The Priest-Astronomers, The Votive Accounts, The Founding Vows and 10 more |
| The Rogations | uncommon | Gains +1 faith and +1 culture each time a town starts a rite, and again for each ten turns it keeps one. | moment (grower) | faith | rites | act, moment | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Temple Storehouses | common | Temples give +2 food and +2 happiness. | standing yield, flat | - | faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| The Temple Workshops | common | Faith buildings give +1 food and +1 production each. | standing yield, counts | - | faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| The Votive Gifts | common | Towns keeping a rite gain production equal to half their faith. | standing yield, counts | - | rites, faith | act, place | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Zealots | common | Your units gain +1 strength for every 10 faith you make each turn, at most +5. | other: military | - | faith | - | currency only |

**Band 2** (32 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: The Apocrypha (shared) | uncommon | Goal: reroll six times. Reward: a hand you reroll deals one extra card. | commission | rerolls | rerolls | act, moment | **connected**: fed by The First Offering, The Painted Chapels; feeds The Casting of Lots |
| Pilgrim Markets (shared) | uncommon | Trade routes to or from a town that follows your religion gain +3 gold and +3 faith. | standing yield, flat | faith | followers, routes | place | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| Sacred Commissions (shared) | uncommon | Towns with a Holy Site build wonders 30% faster. | other: production or buying | wonders | holy sites | place | **connected**: fed by The Anchorites, The Monastic University, The Conversion of Kings and 1 more |
| The Casting of Lots (shared) | uncommon | When you reroll a hand, gain 25 renown. | moment | renown | rerolls | act, moment | **connected**: fed by The First Offering, The Painted Chapels, Commission: The Apocrypha |
| The Cloister (shared) | rare | Towns with a Temple gain science equal to 30% of their faith. | standing yield, counts | - | faith, faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| The Crusader Orders (shared) | uncommon | Military units gain +3 strength in land that does not follow your religion. | other: military | - | followers | place | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| The Festival Calendar (shared) | uncommon | Cities keeping a rite gain +3% culture and +3% faith for every three points of spare happiness. | standing yield, multiplies | faith | rites, spare happiness | act, place | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Schoolmen's Charter (shared) | uncommon | Opens Scholasticism, which unlocks the Cathedral School: +2 science for each faith building in its town, doubled while the town keeps a rite. | charter | - | faith buildings, rites | mark | **connected**: fed by The Hearth Fire, The Observers' Charter, The Chantries and 8 more |
| The Temple Baths (shared) | common | Each public work gives its town +2 faith and +1 happiness. | standing yield, counts | faith | public works | - | currency only |
| The Tithe (shared) | rare | Towns with a Temple gain gold equal to 25% of their faith. | standing yield, counts | - | faith, faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| Commission: The Parishes | common | Goal: hold four devout towns. Reward: each town you found starts out devout. | commission | devout towns | devout towns | moment | **connected**: fed by The Field Mass, The Holy Inquisition; feeds Commission: The State Church, The Deaconries, The Settled Faith and 1 more |
| Commission: The State Church | uncommon | Goal: hold six towns, all devout. Reward: +1 happiness for every devout town. | commission | - | devout towns | moment | **connected**: fed by Commission: The Parishes, The Field Mass, The Holy Inquisition |
| Mission Houses | common | Your proclamations reach 50% farther and are 50% more effective in foreign towns. | rule | followers | clergy | act, place | **connected**: fed by The Mission, The Second Prophet, The Conversion of Kings and 1 more; feeds Pilgrim Markets, The Crusader Orders, Pentecost and 11 more |
| Pentecost | rare | When a foreign town turns to your religion, your religion presses every town within four hexes of it. | moment | followers | followers | place, moment | **connected**: fed by Mission Houses, The Mission, The Second Prophet and 2 more; feeds Pilgrim Markets, The Crusader Orders, The Living Hymnal and 10 more |
| Temple Estates | common | A holy site gains +2 food and +2 production for each improved hex beside it. | standing yield, counts | - | holy sites | place | **connected**: fed by The Anchorites, The Monastic University, The Conversion of Kings and 1 more |
| The Anchorites | common | Your prophets raise a further holy site for one charge instead of two. | rule | holy sites | clergy | act, mark | **connected**: fed by The Mission, The Second Prophet, The Conversion of Kings and 1 more; feeds Sacred Commissions, Temple Estates, The Old Holy Places and 3 more |
| The Book of Life | uncommon | +1% science and culture for every 300 faith you have spent this game. | standing yield, counts | - | buying with faith | act | **connected**: fed by The Monastery Libraries, The Shrine Guards, Consecrated Labor and 6 more |
| The Cliff Monasteries | uncommon | Workers may build one cliff monastery in each town, on a hex beside a mountain: +3 faith and +3 science, and +1 of each more for each mountain beside it. | charter | sacred works, faith | - | act, place, mark | currency only |
| The Deaconries | common | Devout towns gain +1 happiness for every three citizens. | standing yield, counts | - | devout towns | - | **connected**: fed by Commission: The Parishes, The Field Mass, The Holy Inquisition |
| The Double Feast | rare | Your towns may keep two rites at once. | rule | rites | - | act | **connected**: feeds The Priest-Astronomers, The Votive Accounts, The Founding Vows and 10 more |
| The Fetials | uncommon | Military units you gain in a town keeping a rite start as Veterans. | other: military | - | rites | act, place | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Living Hymnal | uncommon | Your capital gains +3 science and +3 culture for every town in the world that follows your religion, with no cap. | standing yield, counts | - | followers | - | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| The Mission | uncommon | Goal: convert two foreign towns. Reward: an Apostle and 300 culture. | commission | clergy, followers | followers | moment, mark | **connected**: fed by Mission Houses, Pentecost, The Second Prophet and 2 more; feeds The Oriflamme, Pilgrim Markets, The Crusader Orders and 13 more |
| The Offering Chests | rare | Your faith buys 25% more. | other: production or buying | buying with faith | - | - | **connected**: feeds The Painted Chapels, The Votive Accounts, The Pilgrim Staff and 6 more |
| The Old Holy Places | uncommon | Holy sites gain +1 faith and +1 culture for every ten turns they have stood. | standing yield, counts | faith | holy sites | place | **connected**: fed by The Anchorites, The Monastic University, The Conversion of Kings and 1 more |
| The Patriarchate | uncommon | Your holy city gains +2 production and +2 science for each point of spare authority. | standing yield, counts | - | the holy city, spare authority | - | **connected**: fed by The Caliphate |
| The Sabbath Laws | uncommon | Unlocks the Rite of the Sabbath: for ten turns a town builds nothing, and gains culture equal to its production. | charter | rites | - | act, place | **connected**: feeds The Priest-Astronomers, The Votive Accounts, The Founding Vows and 10 more |
| The Second Prophet | uncommon | Prophets and apostles you buy start with one extra charge. | other | clergy, followers | buying with faith | act | **connected**: fed by The Monastery Libraries, The Shrine Guards, Consecrated Labor and 6 more; feeds The Oriflamme, Pilgrim Markets, The Crusader Orders and 14 more |
| The Settled Faith | uncommon | Devout towns gain +15% science and culture. | standing yield, multiplies | - | devout towns | - | **connected**: fed by Commission: The Parishes, The Field Mass, The Holy Inquisition |
| The Spiritual Host | common | Military units gain +4 strength in land that follows your religion. | other: military | - | followers | place | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| The Temple Herds | common | Pastures, camps and plantations gain +1 food and +1 production for each building that supplies faith in their town, at most +3 of each. | standing yield, counts | - | pastures, faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| The Vigil of Arms | uncommon | Unlocks the Vigil of Arms, a rite: all your units within three hexes of the town gain +4 strength, and keep it while the rite lasts. | charter | rites | - | act, place | **connected**: feeds The Priest-Astronomers, The Votive Accounts, The Founding Vows and 10 more |

**Band 3** (25 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Sacred Patronage (shared) | rare | You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs. | rule | buying with faith, great people | faith | act | **connected**: feeds The Painted Chapels, The Votive Accounts, The Pilgrim Staff and 6 more |
| The Field Mass (shared) | uncommon | Capturing a town turns it to your religion. | rule | followers, devout towns | captures | moment | **connected**: feeds Pilgrim Markets, The Crusader Orders, Commission: The Parishes and 16 more |
| The Monastic University (shared) | rare | Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites. | rule | holy sites | holy sites | - | **connected**: fed by The Anchorites, The Conversion of Kings, Commission: The Emerald Tablet; feeds Sacred Commissions, Temple Estates, The Old Holy Places and 2 more |
| Commission: The Anointing | uncommon | Goal: start eight rites. Reward: towns keeping a rite gain +15% science and production. | commission | - | rites | act, moment | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| Commission: The Mass Baptisms | uncommon | Goal: six foreign towns follow your religion. Reward: science and culture equal to twenty times the population of each foreign town that follows your religion. | commission | - | followers | moment | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| The Almoners' Charter | uncommon | Unlocks the Almshouse. It gives +1 culture and lets its town buy civilian units with faith. | charter | buying with faith, faith buildings | - | act, mark | **connected**: feeds The Monastery Libraries, The Painted Chapels, The Shrine Guards and 21 more |
| The Caliphate | rare | Devout towns cost 1 authority. | rule | spare authority | devout towns | - | **connected**: fed by Commission: The Parishes, The Field Mass, The Holy Inquisition; feeds The Calling, The Patriarchate, The Commander of the Faithful and 1 more |
| The Call to Prayer | uncommon | Opens Liturgy: your holy sites press your religion 6 hexes further. | charter | followers | holy sites | - | **connected**: fed by The Anchorites, The Monastic University, The Conversion of Kings and 1 more; feeds Pilgrim Markets, The Crusader Orders, Pentecost and 11 more |
| The Cathedral Works | common | Cathedrals give +8 science and +2 happiness. | standing yield, flat | - | faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| The Chapter Houses | common | Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each. | standing yield, counts | - | faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| The Commander of the Faithful | uncommon | +3 faith and +3 culture for each point of spare authority. | standing yield, counts | faith | spare authority | - | **connected**: fed by The Caliphate |
| The Consecration Feast | uncommon | Finishing or buying a faith building grants its town food and culture equal to ten times its population. | moment | - | faith buildings, buying with faith | act, place, moment | **connected**: fed by The Hearth Fire, The Monastery Libraries, The Shrine Guards and 8 more |
| The Conversion of Kings | rare | Goal: convert a rival's capital. Reward: a Prophet and 1,000 culture. | commission | clergy, holy sites, beliefs | followers | moment, mark | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more; feeds The Oriflamme, The Creed, Sacred Commissions and 8 more |
| The Defenders of the Faith | common | Your units gain +1 strength for every three towns in the world that follow your religion. | other: military | - | followers | - | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| The Fabric Fund | common | Buying a building with faith grants its town production equal to a quarter of the faith paid. | moment | - | buying with faith | act, place, moment | **connected**: fed by The Monastery Libraries, The Shrine Guards, Consecrated Labor and 6 more |
| The Holy Inquisition | uncommon | Rival religions press your towns 80% less. | rule | devout towns | - | - | **connected**: feeds Commission: The Parishes, Commission: The State Church, The Deaconries and 2 more |
| The Naming Feasts | uncommon | Towns keeping a rite gain +1 food for each citizen. | standing yield, counts | - | rites | act, place | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Offered Stones | uncommon | +4 culture for each building you have bought with faith. | standing yield, counts | - | buying with faith | act | **connected**: fed by The Monastery Libraries, The Shrine Guards, Consecrated Labor and 6 more |
| The Pilgrim Towns | uncommon | Holy sites gain +1 production and +1 culture for each town in the world that follows your religion. | standing yield, counts | - | holy sites, followers | place | **connected**: fed by Mission Houses, Pentecost, The Anchorites and 7 more |
| The Pious Masons | rare | Towns with a Cathedral may buy a half-built wonder with faith. | rule | buying with faith, wonders | faith buildings | act | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more; feeds The Painted Chapels, The Votive Accounts, The Pilgrim Staff and 6 more |
| The Poor Tables | common | +1 happiness for every 20 faith you make each turn. | standing yield, counts | - | faith | - | currency only |
| The Psalter | uncommon | Each rite a town starts grants science and culture equal to five times the town's population, and again for each ten turns it keeps the rite. | moment | - | rites | act, place, moment | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Soldiers of God | common | Military units you buy with faith gain +6 strength. | other: military | - | buying with faith | act | **connected**: fed by The Monastery Libraries, The Shrine Guards, Consecrated Labor and 6 more |
| The Turning of Swords | rare | An enemy unit you kill on land that follows your religion joins your side instead, at most once a turn. | rule | - | followers | place, moment | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| The Two Swords | common | +1 happiness for each point of spare authority. | standing yield, counts | - | spare authority | - | **connected**: fed by The Caliphate |

**Band 4** (7 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: The Host Restored | uncommon | Goal: keep a rite in eight towns at once. Reward: your units heal an additional 20 in your towns. | commission | - | rites | act, moment | **connected**: fed by The Observers' Charter, The Chantries, The Fast and 5 more |
| The Doctors of the Church | rare | Follower beliefs pay 150% more in your towns. | standing yield, multiplies | - | beliefs | - | **connected**: fed by The Conversion of Kings, Commission: The Emerald Tablet |
| The Great Commission | rare | Goal: more than half the world's towns follow your religion. Reward: each town that follows your religion, at home or abroad, gives you +3 science and +3 culture. | commission | - | followers | moment | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| The Interdict | rare | A rival city that follows your religion sends no points from its Great Work project. | rule | - | followers, the Great Work | - | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more |
| The Last Offering | uncommon | Your faith buys 50% more Great Work points. | other: production or buying | buying with faith, the Great Work | - | act | **connected**: feeds The Painted Chapels, The Votive Accounts, The Pilgrim Staff and 6 more |
| The Prince-Bishops | uncommon | Your faith buildings yield twice as much. | standing yield, multiplies | faith | faith buildings | - | **connected**: fed by The Hearth Fire, The Chantries, The Gifts of the Faithful and 1 more |
| The Year of Release | uncommon | On draft: gain faith equal to ten turns of your faith. | other: on draft | faith | faith | moment | currency only |

**Band 5** (1 card)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: The Emerald Tablet | common | Goal: have 10 foreign towns follow your religion. Reward: a bead, and a Prophet, trained in your capital free of upkeep. | commission | clergy, holy sites, beliefs | followers | moment, mark | **connected**: fed by Mission Houses, Pentecost, The Mission and 3 more; feeds The Oriflamme, The Creed, Sacred Commissions and 8 more |

### 3. The quantities and moments of Devotion

"Cards that raise it" counts Orders only. The fourth column says if ordinary play supplies the quantity with no card.

| Quantity or moment | Cards that raise it | Cards that read it | Does play supply it without a card? | Note |
|---|---|---|---|---|
| Faith income | 32 (B0: 12, B1: 12, B2: 5, B3: 1, B4: 2) | 7 (B1: 2, B2: 2, B3: 2, B4: 1) | yes | The deck's currency. Every rite and every purchase spends it. |
| Buying with faith (a purchase, faith spent) | 9 (B1: 4, B2: 1, B3: 3, B4: 1) | 9 (B1: 3, B2: 2, B3: 4) | partly: prophets, apostles and faith houses are sold for faith; the rest needs a card or a building | A full loop. Cards open things to buy, and cards pay at the purchase. |
| Rites (started, kept, how long) | 8 (B1: 5, B2: 3) | 13 (B1: 6, B2: 3, B3: 3, B4: 1) | yes: the technology tree teaches five rites | The largest group. Most readers ask "is the town keeping a rite", and fewer pay when a rite starts. |
| Holy sites | 4 (B2: 1, B3: 2, B5: 1) | 6 (B2: 3, B3: 3) | yes: a prophet raises one | The deck's placed work. Readers pay by where it stands, how long it has stood, and who follows. |
| Prophets, apostles and their charges | 4 (B2: 2, B3: 1, B5: 1) | 3 (B1: 1, B2: 2) | yes, for faith | Few cards. The price ladder is the real limit. |
| Towns that follow your religion (anywhere), and conversions | 6 (B2: 4, B3: 2) | 14 (B2: 6, B3: 5, B4: 2, B5: 1) | yes: the tide | The player pushes it with holy sites, proclamations, missions, roads and routes. |
| Devout towns (your own towns that follow your religion) | 3 (B2: 1, B3: 2) | 5 (B2: 4, B3: 1) | yes | A state, not an act. A town at home turns by itself in time. |
| Faith buildings (Shrine, Temple, Cathedral, Chapel) | 4 (B1: 3, B3: 1) | 17 (B1: 8, B2: 4, B3: 4, B4: 1) | yes | It stops at one of each building in a town. |
| Gods and beliefs held | 2 (B3: 1, B5: 1) | 2 (B1: 1, B4: 1) | yes: the faith ladder, then a prophet | Two Orders read it. Four Doctrines do the rest. |
| The holy city | 0 | 2 (B1: 1, B2: 1) | yes, one | Fixed when the religion is founded. |
| Spare authority | 1 (B3: 1) | 4 (B0: 1, B2: 1, B3: 2) | yes | Four cards read it, one raises it. |
| Rerolls | 3 (B0: 1, B1: 1, B2: 1) | 2 (B2: 2) | yes, for faith | Shared with Magisterial. |
| Units lost and citizens spent | 1 (B1: 1) | 1 (B1: 1) | yes | One grower reads both. |
| Pastures, camps and plantations | 0 | 3 (B0: 2, B2: 1) | the map decides | The deck's improvement family. |
| Stone circles and cliff monasteries | 2 (B0: 1, B2: 1) | 0 | no: a charter opens each | Each charter is its own reader. No other card reads them. |
| Relics | 0 | 0 | yes: an apostle leaves one in a Cathedral town | **No Order reads or raises it.** One belief does (Reliquaries). |
| Missions | 0 | 0 | yes: an apostle raises one on unowned land | **No Order reads or raises it.** The mission is new (2026-11-27). |

Quantities that one or two cards touch, and that I do not list: luxuries, improved tiles, forests, granaries, citizens, kills, units gained, spare happiness, public works, trade routes, wonders, great people, captures, the Great Work.

**Pay-offs with fewer than three card raisers at or before their band:**

- The two Orders that read gods and beliefs: The Creed (band 1: Your capital gains +3 faith and +3 culture for every god and belief you hold.) and The Doctors of the Church (band 4: Follower beliefs pay 150% more in your towns.). Play supplies beliefs (the faith ladder gives gods, and a prophet draws a belief for two charges), so they are not dead.
- The four standing yields that read spare authority. One Order raises it, in band 3: The Caliphate (band 3: Devout towns cost 1 authority.).
- The two cards that read the holy city: The Oblates (band 1: Your holy city may spend a citizen for faith equal to ten times its citizens.) and The Patriarchate (band 2: Your holy city gains +2 production and +2 science for each point of spare authority.). There is one holy city, and no card raises anything about it.

**Things on the map that no Order reads:** relics, missions, stone circles and cliff monasteries. The first two are the subject of section 7.

**Quantities that many cards raise and few read:** faith income (32 raise, 7 read). That is correct for a currency: the readers are the rites and the purchases, which are not cards.

### 4. Counts

| Band | Cards | Standing yields | Moments and growers | Commissions | Charters | Rules | Other | Islands | Currency only |
|---|---|---|---|---|---|---|---|---|---|
| B0 | 13 | 9 (69%) | 1 | 0 | 1 | 0 | 2 | 1 | 10 |
| B1 | 29 | 9 (31%) | 6 | 1 | 3 | 6 | 4 | 0 | 4 |
| B2 | 32 | 13 (41%) | 2 | 4 | 4 | 3 | 6 | 0 | 2 |
| B3 | 25 | 8 (32%) | 3 | 3 | 2 | 7 | 2 | 0 | 1 |
| B4 | 7 | 2 (29%) | 0 | 2 | 0 | 1 | 2 | 0 | 1 |
| B5 | 1 | 0 (0%) | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| All | 107 | 41 (38%) | 12 | 11 | 10 | 17 | 16 | 1 | 18 |

| Quality | Cards | Of them standing yields |
|---|---|---|
| act | 41 | 7 |
| place | 26 | 8 |
| moment | 28 | 0 |
| mark | 10 | 0 |
| none of the four | 40 | 30 |
| three or four of them | 6 | 0 |

- **Islands (1):** The Healer-Priests.
- **Currency only (18):** Rites of Passage, Sacred Groves, The Ambarvalia, The Holy Spring, The Merchant Shrines, Lay Offerings, The Household Gods, The Megaliths, The Royal Cult, The Tithe Barns, The Blessed Forges, The Incense Road, The Sacred Host, The Zealots, The Temple Baths, The Cliff Monasteries, The Poor Tables, The Year of Release.
- **Cards with three or four of the qualities (6):** The Megaliths, The Oblates, The Cliff Monasteries, The Consecration Feast, The Fabric Fund, The Psalter.
- No standing yield has a moment or a mark. The standing yields with an act or a place are mostly the rite cards and the holy site cards.

### 5. Reading

- **Devotion is in the middle.** 31 of its 74 cards in bands 0 to 2 are standing yields (42%). Commerce had 66% in the same bands. Band 0 is the plain band: 9 of 13 cards there are standing yields of faith.
- **The deck has three full loops.** Rites: 8 cards raise them and 13 read them. Buying with faith: 9 raise and 9 read. Followers: 6 raise and 14 read. In each loop, the player gives an order at a time and place of their choice.
- **Most rite cards ask "is the town keeping a rite".** Seven cards read the state (five standing yields, a charter building and a military card). Six pay or count when a rite starts (The Votive Accounts (band 1: Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20.), The Founding Vows (band 1: Goal: start three rites. Reward: 250 faith.), The Rogations (band 1: Gains +1 faith and +1 culture each time a town starts a rite, and again for each ten turns it keeps one.), The Psalter (band 3: Each rite a town starts grants science and culture equal to five times the town's population, and again for each ten turns it keeps the rite.), Commission: The Anointing (band 3: Goal: start eight rites. Reward: towns keeping a rite gain +15% science and production.), and Commission: The Host Restored (band 4: Goal: keep a rite in eight towns at once. Reward: your units heal an additional 20 in your towns.) which counts towns). The deck design warned in October that rites could become a switch. The great rite makes the switch one button for every town. I come back to this in the questions.
- **The clergy leave four things on the map, and the cards read one of them.** Six Orders read holy sites. No Order reads a relic or a mission. No Order pays when a prophet raises a site. This is the largest gap, and the cheapest to close, because the acts and the objects exist.
- **Faith buildings stop at one in each town.** 17 cards read them, and 9 of those are standing yields. They are a steady base, and they are not a build. Three of the 17 are better than that: The Painted Chapels (band 1: Finishing or buying a faith building gives you one free reroll.) and The Consecration Feast (band 3: Finishing or buying a faith building grants its town food and culture equal to ten times its population.) pay when a faith building is finished or bought, and The Gifts of the Faithful (band 1: Towns with a Shrine may buy culture and faith buildings with faith.) makes the building a purchase.
- **Spare authority has four standing readers and no act.** The Calling (band 0: Your capital gains +2 faith, and +1 faith more for each point of spare authority.), The Patriarchate (band 2: Your holy city gains +2 production and +2 science for each point of spare authority.), The Commander of the Faithful (band 3: +3 faith and +3 culture for each point of spare authority.) and The Two Swords (band 3: +1 happiness for each point of spare authority.) all count the same meter. The player does nothing new for the second card.
- **Devout towns are a state, not an act.** Five cards read them. A town at home turns by itself under the tide. The two commissions (Commission: The Parishes (band 2: Goal: hold four devout towns. Reward: each town you found starts out devout.) and Commission: The State Church (band 2: Goal: hold six towns, all devout. Reward: +1 happiness for every devout town.)) give the state a goal, which is the right form for it.
- **A finding in the code.** A holy site counts as a great-person work for every card that counts works or tests a hex. But when a prophet raises a holy site, the sim does not pay the cards that pay "when a great-person work is laid". Only a great person's work and a worker's build pay them (`payWorkLaidRiders` has those two callers; the prophet's planting in `src/sim/religion.ts` is not one). So The Landmark Bounds (band 1: Laying a great-person work claims every unowned hex beside it.), a Magisterial card, claims nothing around a new holy site. Proposal 3 depends on this.

### 6. The builds of Devotion

| Build | Supply | Act | Place or object | Reward | Cards that widen and multiply | Verdict |
|---|---|---|---|---|---|---|
| Rites | present | present | present | present | present | **complete** |
| Buying with faith | present | present | present | present | present | **complete** |
| Holy sites | present | present | present | present | present, with no card at the act | **complete** |
| Spreading by proclamation | present | present | thin | present | present | **complete** |
| Relics | present | present | thin | thin | missing | **half** |
| Missions | present | present | present | thin | missing | **half** |
| Gods and beliefs | present | present | thin | present | thin | **half** |
| The worker's sacred works | missing | present | present | present | missing | **half** |
| The holy city | missing | thin | present | thin | thin | **half** |
| The holy war | thin | thin | present | present | present | **half** |
| Martyrs | thin | thin | missing | thin | thin | **half** |
| Rerolls | present | present | missing | present | present | **complete as a small loop** (shared; see Magisterial) |
| Devout towns | thin | missing | present | present | present | **only bonuses** |
| Faith buildings | thin | thin | thin | present | present | **only bonuses** |
| Spare authority | thin | missing | missing | present | thin | **only bonuses** |

The detail of each build follows. Each card is named with its band and text the first time in a table.

#### Rites: complete

| Part | State | What fills it |
|---|---|---|
| Supply | present | Faith. A rite costs 15, 30, 50 or 120 faith by age. 32 Orders raise faith. |
| Act | present | The player starts a rite in a town and chooses which rite. With a holy city, the great rite starts one rite in every town, for half a rite's price for each town. Four charters add rites with a real cost: The Fast (band 1: Unlocks the Rite of Fasting: for ten turns a town does not grow, and gains science and culture equal to its population.), The Sabbath Laws (band 2: Unlocks the Rite of the Sabbath: for ten turns a town builds nothing, and gains culture equal to its production.), The Vigil of Arms (band 2: Unlocks the Vigil of Arms, a rite: all your units within three hexes of the town gain +4 strength, and keep it while the rite lasts.) and The Observers' Charter (band 1: Opens Astronomy: your towns may keep the Night Watch, a rite: for ten turns the city gains +1 science for each citizen.). |
| Place or object | present | The town that keeps the rite, for ten turns. The Rites tab shows each town and rings the three best towns. |
| Reward | present | The rite's own effect. |
| Cards that raise the supply | present | The Octave (band 1: Your rites last twice as long.), The Double Feast (band 2: Your towns may keep two rites at once.), The Rites Commonwealth (band 1: A rite your capital starts is kept by every town you hold.), The Chantries (band 1: Unlocks the Chapel: +2 faith and +2 culture, and rites in its town last 50% longer.), and The Capitulary of Herstal (a Doctrine: Rites cost half as much.). |
| Cards that pay at the act | present | The Psalter (band 3: Each rite a town starts grants science and culture equal to five times the town's population, and again for each ten turns it keeps the rite.), The Rogations (band 1: Gains +1 faith and +1 culture each time a town starts a rite, and again for each ten turns it keeps one.), The Votive Accounts (band 1: Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20.), The Founding Vows (band 1: Goal: start three rites. Reward: 250 faith.), Commission: The Anointing (band 3: Goal: start eight rites. Reward: towns keeping a rite gain +15% science and production.), and Ecclesia (a belief: A town that starts a rite adds 20 pressure for your religion to every town within six hexes.). |
| Cards that count the object | present | The Priest-Astronomers (band 1: Your capital gains +2 science and +2 faith for each town keeping a rite.), The Hallowed Ground (band 1: Towns keeping a rite gain +1 faith on each improved hex.), The Votive Gifts (band 1: Towns keeping a rite gain production equal to half their faith.), The Naming Feasts (band 3: Towns keeping a rite gain +1 food for each citizen.), The Festival Calendar (band 2: Cities keeping a rite gain +3% culture and +3% faith for every three points of spare happiness.), The Fetials (band 2: Military units you gain in a town keeping a rite start as Veterans.), Commission: The Host Restored (band 4: Goal: keep a rite in eight towns at once. Reward: your units heal an additional 20 in your towns.), and The Rites of Zhou (a Doctrine: Each town holding a rite gains +2 food and +2 happiness.). |
| Rare cards that bend the rules | present | The Rites Commonwealth and The Double Feast, named above. |

#### Buying with faith: complete

| Part | State | What fills it |
|---|---|---|
| Supply | present | Faith. The Offering Chests (band 2: Your faith buys 25% more.), The Oblates (band 1: Your holy city may spend a citizen for faith equal to ten times its citizens.) and The Year of Release (band 4: On draft: gain faith equal to ten turns of your faith.) add to it. |
| Act | present | A purchase in a town that the player chooses. Cards open what faith can buy: The Shrine Guards (band 1: Towns with a Shrine may buy melee units with faith.), Consecrated Labor (band 1: Towns with a Shrine may buy settlers and workers with faith.), The Gifts of the Faithful (band 1: Towns with a Shrine may buy culture and faith buildings with faith.), The Monastery Libraries (band 1: Towns with a Shrine may buy science buildings with faith. Temples give +2 science.), The Almoners' Charter (band 3: Unlocks the Almshouse. It gives +1 culture and lets its town buy civilian units with faith.), The Pious Masons (band 3: Towns with a Cathedral may buy a half-built wonder with faith.) and Sacred Patronage (band 3: You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs.). |
| Place or object | present | The unit or the building, in the town of the purchase. |
| Reward | present | The thing itself, with no production spent. |
| Cards that pay at the act | present | The Pilgrim Staff (band 1: Spending faith grants culture equal to a fourth of it.), The Fabric Fund (band 3: Buying a building with faith grants its town production equal to a quarter of the faith paid.), The Consecration Feast (band 3: Finishing or buying a faith building grants its town food and culture equal to ten times its population.), The Painted Chapels (band 1: Finishing or buying a faith building gives you one free reroll.), The Soldiers of God (band 3: Military units you buy with faith gain +6 strength.), and The Votive Accounts. |
| Cards that count the object | present | The Book of Life (band 2: +1% science and culture for every 300 faith you have spent this game.) and The Offered Stones (band 3: +4 culture for each building you have bought with faith.). |
| Rare cards that bend the rules | present | The Pious Masons, Sacred Patronage, and The Canons of the Holy Sepulchre (a Doctrine: In towns with a holy site, your faith buys 40% more.). |

#### Holy sites: complete, with no card at the act

| Part | State | What fills it |
|---|---|---|
| Supply | present | Faith buys a prophet (120 faith, and 60 more for each one after). A prophet has two charges. The Anchorites (band 2: Your prophets raise a further holy site for one charge instead of two.) and The Second Prophet (band 2: Prophets and apostles you buy start with one extra charge.) stretch the charges. The user said on 2026-11-20 that buying prophets with faith already gives the deck reliable works. |
| Act | present | A prophet with two charges chooses: raise a holy site, draw a belief, or proclaim twice. This is the same kind of choice as a great person's act or work. |
| Place or object | present | The holy site, on a hex of the player's choice. It stays, it is drawn, and it presses the religion for ten hexes. |
| Reward | present | +2 faith and +1 culture on the hex, pressure, and the great rite once the first site makes a holy city. |
| Cards that pay at the act | **missing** | None. See the finding in section 5. |
| Cards that count the object | present | Temple Estates (band 2: A holy site gains +2 food and +2 production for each improved hex beside it.), The Old Holy Places (band 2: Holy sites gain +1 faith and +1 culture for every ten turns they have stood.), The Pilgrim Towns (band 3: Holy sites gain +1 production and +1 culture for each town in the world that follows your religion.), Sacred Commissions (band 2: Towns with a Holy Site build wonders 30% faster.) and The Call to Prayer (band 3: Opens Liturgy: your holy sites press your religion 6 hexes further.). Every Magisterial card that reads a great-person work reads a holy site too. |
| Rare cards that bend the rules | present | The Monastic University (band 3: Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites.) and The Two Sanctuaries (a Doctrine: Hexes with a holy site have double yields, applied after every other change to the hex.). |

#### Spreading by proclamation: complete

| Part | State | What fills it |
|---|---|---|
| Supply | present | Faith buys an apostle (90 faith, and 40 more for each one after; two charges). The Second Prophet adds a charge. The Mission (band 2: Goal: convert two foreign towns. Reward: an Apostle and 300 culture.) gives an apostle, and Apostles (a belief: Your faith buys 40% more when you buy an apostle.) helps to buy them. |
| Act | present | A proclamation, from a hex that the player chooses, with a preview of the towns in reach. |
| Place or object | thin | The towns that turn. They show on the Spread chart, and nothing is placed. |
| Reward | present | Followers. The cards below pay for them. |
| Cards that pay at the act | present | Pentecost (band 2: When a foreign town turns to your religion, your religion presses every town within four hexes of it.), Commission: The Mass Baptisms (band 3: Goal: six foreign towns follow your religion. Reward: science and culture equal to twenty times the population of each foreign town that follows your religion.), and the beliefs The Pulse of Bells (a belief: A proclamation raises production in your towns within its reach by 25% for ten turns. A later proclamation restarts the ten turns.) and Congregation (a belief: The first time a foreign town turns to your religion, your capital gains a citizen.). |
| Cards that count the object | present | The Living Hymnal (band 2: Your capital gains +3 science and +3 culture for every town in the world that follows your religion, with no cap.), The Pilgrim Towns, The Defenders of the Faith (band 3: Your units gain +1 strength for every three towns in the world that follow your religion.), Pilgrim Markets (band 2: Trade routes to or from a town that follows your religion gain +3 gold and +3 faith.), The Great Commission (band 4: Goal: more than half the world's towns follow your religion. Reward: each town that follows your religion, at home or abroad, gives you +3 science and +3 culture.), The Conversion of Kings (band 3: Goal: convert a rival's capital. Reward: a Prophet and 1,000 culture.) and Commission: The Emerald Tablet (band 5: Goal: have 10 foreign towns follow your religion. Reward: a bead, and a Prophet, trained in your capital free of upkeep.). |
| Rare cards that bend the rules | present | Mission Houses (band 2: Your proclamations reach 50% farther and are 50% more effective in foreign towns.), The Field Mass (band 3: Capturing a town turns it to your religion.), The Interdict (band 4: A rival city that follows your religion sends no points from its Great Work project.), and The Apostolic Camera (a Doctrine: Your follower beliefs also pay you in every foreign town that follows your religion.). |

#### Relics: half

| Part | State | What fills it |
|---|---|---|
| Supply | present | An apostle's charge, as above. |
| Act | present | The apostle walks to one of your towns and leaves a relic, for one charge. |
| Place or object | thin | The relic, a building in the town. A town needs a Cathedral to hold one, and holds one only. So the player chooses the use of the charge, and not much about the place. |
| Reward | thin | +3 faith a turn. The relic is also a faith building, so by its data row the cards that count faith buildings count it: The Temple Workshops (band 1: Faith buildings give +1 food and +1 production each.), The Prince-Bishops (band 4: Your faith buildings yield twice as much.) and others. The build must confirm that. |
| Cards that pay at the act | missing | None. The sim pays nothing when a relic is left. |
| Cards that count the object | missing | No Order. |
| Rare cards that bend the rules | present, outside the deck | Reliquaries (a belief: An apostle can spend a charge to leave a relic in one of your towns with a Temple. Each relic adds +4 science and +4 culture to that Temple.). A seat gets it only if its religion draws it. |

#### Missions: half

| Part | State | What fills it |
|---|---|---|
| Supply | present | An apostle's charge. |
| Act | present | The apostle raises a mission on the hex where it stands, for one charge. |
| Place or object | present | The mission, on land that no empire owns. It is drawn on the board and on the Spread chart. An empire at war with you can pillage it. |
| Reward | thin | Pressure only: half a town's strength, for twelve hexes. The pay comes later, through the cards that count followers. |
| Cards that pay at the act | missing | None. |
| Cards that count the object | missing | None. The mission was added on 2026-11-27, after the deck's last pass. |
| Rare cards that bend the rules | missing | None. |

#### Gods and beliefs: half

| Part | State | What fills it |
|---|---|---|
| Supply | present | The faith ladder gives gods (40, 56 and 72 faith). A prophet draws a belief for two charges. No Order adds to either. The Seven Councils (a Doctrine: Your religion may hold one more follower belief and one more enhancer belief.) adds two places. |
| Act | present | The pick from a hand of beliefs, with a free first reroll. |
| Place or object | thin | The belief itself, on the Bonuses tab. Nothing on the map. |
| Reward | present | The belief's effect. |
| Cards that pay at the act | missing | None. The world announces a belief gained, and no card can pay on it. |
| Cards that count the object | thin | The Creed (band 1: Your capital gains +3 faith and +3 culture for every god and belief you hold.), and The Paean (a Doctrine: Your military units gain +1 strength for every god and belief you hold.). |
| Rare cards that bend the rules | present | The Doctors of the Church (band 4: Follower beliefs pay 150% more in your towns.), The Serapeum (a Doctrine: Each of your gods gives twice its effects.) and The Apostolic Camera (a Doctrine: Your follower beliefs also pay you in every foreign town that follows your religion.). |

#### The worker's sacred works: half

| Part | State | What fills it |
|---|---|---|
| Supply | missing | A worker's charge. No card adds to it, and each town holds one of each. |
| Act | present | The worker builds it. Two charters open them: The Megaliths (band 0: Workers may raise one stone circle in each town, on flat land: +2 faith and +1 culture, and +1 faith more for each pasture, camp or plantation beside it.) and The Cliff Monasteries (band 2: Workers may build one cliff monastery in each town, on a hex beside a mountain: +3 faith and +3 science, and +1 of each more for each mountain beside it.). |
| Place or object | present | The hex. Each work pays more by what stands beside it, so the player chooses the hex. |
| Reward | present | The work's yields. |
| Cards that widen and multiply | missing | Lay Offerings (band 0: Pastures, camps and plantations gain +1 faith and +1 food.) and The Temple Herds (band 2: Pastures, camps and plantations gain +1 food and +1 production for each building that supplies faith in their town, at most +3 of each.) pay on the pastures beside a stone circle. No card reads the works themselves. The Megaliths is dealt only in bands 0 and 1. |

This build is the same thing as Expansionist's charters that open an improvement. One card of each kind is right for Devotion. I propose nothing.

#### The holy city: half

| Part | State | What fills it |
|---|---|---|
| Supply | missing | There is one. |
| Act | thin | The founding fixes it once. The Oblates is an act there. |
| Place or object | present | The town. |
| Reward | thin | The great rite. |
| Cards that widen and multiply | thin | The Oblates, The Patriarchate (band 2: Your holy city gains +2 production and +2 science for each point of spare authority.) and The Patrimony of Peter (a Doctrine: Your holy city's citizens demand no happiness.). |

#### The holy war: half

| Part | State | What fills it |
|---|---|---|
| Supply | thin | Land that follows your religion. The spreading build raises it. |
| Act | thin | The fight itself. |
| Place or object | present | Where the army stands: on land that follows, beside a religious unit, near a town keeping a rite. |
| Reward | present | Strength, faith for kills, and enemy units that change sides. |
| Cards | present | The Spiritual Host (band 2: Military units gain +4 strength in land that follows your religion.), The Crusader Orders (band 2: Military units gain +3 strength in land that does not follow your religion.), The Oriflamme (band 1: Military units beside one of your religious units gain +4 strength.), The Zealots (band 1: Your units gain +1 strength for every 10 faith you make each turn, at most +5.), The Sacred Host (band 1: Kills grant faith equal to the strength of the unit you killed.), The Turning of Swords (band 3: An enemy unit you kill on land that follows your religion joins your side instead, at most once a turn.), The Defenders of the Faith, The Soldiers of God and The Fetials. |

It changes where a Devotion player fights, which is a change of play. It belongs mostly to the Dominion and Devotion pair, and it is in good shape. I propose nothing.

#### Martyrs: half

The Martyrology (band 1: Gains +2 faith and +2 culture each time one of your units dies in battle or one of your towns spends a citizen.) grows on a unit lost or a citizen spent. The Oblates spends citizens. Rites of Blood (a belief: When one of your units dies in battle, gain faith equal to twice its strength.) and The Martyr's Crown (a Doctrine: Each of your units that dies in battle presses your religion on every town within three hexes.) pay on a death. The user wants losing units to be a way to play (2026-10-13). Four pieces exist, and nothing is placed. It is a side line, and I propose nothing.

#### Devout towns, faith buildings, spare authority: only bonuses

- **Devout towns.** The Deaconries (band 2: Devout towns gain +1 happiness for every three citizens.), The Settled Faith (band 2: Devout towns gain +15% science and culture.), The Caliphate (band 3: Devout towns cost 1 authority.), Commission: The Parishes (band 2: Goal: hold four devout towns. Reward: each town you found starts out devout.), Commission: The State Church (band 2: Goal: hold six towns, all devout. Reward: +1 happiness for every devout town.), and The Holy Inquisition (band 3: Rival religions press your towns 80% less.), which defends them. The player does not act to make a town devout. This is the reward half of the spreading build, turned toward home.
- **Faith buildings.** First Rites (band 1: Shrines give +2 faith and +1 culture.), The Temple Storehouses (band 1: Temples give +2 food and +2 happiness.), The Temple Workshops, The Tithe Barns (band 0: Cities with a Granary gain +1 faith and +1 production.), The Cathedral Works (band 3: Cathedrals give +8 science and +2 happiness.), The Chapter Houses (band 3: Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each.), The Cloister (band 2: Towns with a Temple gain science equal to 30% of their faith.), The Tithe (band 2: Towns with a Temple gain gold equal to 25% of their faith.), The Prince-Bishops.
- **Spare authority.** The Calling (band 0: Your capital gains +2 faith, and +1 faith more for each point of spare authority.), The Patriarchate, The Commander of the Faithful (band 3: +3 faith and +3 culture for each point of spare authority.), The Two Swords (band 3: +1 happiness for each point of spare authority.).

### 7. Proposals for Devotion, by build

The three builds below are the things that the clergy leave on the map. I chose them because the acts and the objects are built, the player already walks a unit to a place to do them, and no card answers. Each number is a first guess.

#### Proposal 1. Relics

**Change 1a. The Chapter Houses (band 3: Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each.)**

| | Today | Proposed |
|---|---|---|
| Card | band 3, common | the same band and rarity |
| Text | Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each. | Every town with a relic gains +2 science and +2 culture for each relic you hold. |

- **Part of the build:** a card that counts the object.
- **Raises:** nothing. **Reads:** relics.
- **Shape:** existing. The same `pays` row, with the count `buildingsOfKind` on the relic and the scope `hasBuilding` on the relic. The limit goes (the user's rule: no caps).
- **Floor:** one relic gives its town +2 and +2. Four relics give +32 science and +32 culture in all, which is what the card pays today for four Cathedrals. After that it grows with no limit, and each step costs an apostle's charge and a Cathedral.
- **A reading to confirm:** the relics that Reliquaries (a belief: An apostle can spend a charge to leave a relic in one of your towns with a Temple. Each relic adds +4 science and +4 culture to that Temple.) leaves in a Temple are a second record in the sim, and this count does not see them. I recommend that only the Cathedral's relic counts at first.
- **Cost:** a seat with Cathedrals and no apostle loses what the card pays today. The Cathedral Works (band 3: Cathedrals give +8 science and +2 happiness.) still pays on every Cathedral.

**Change 1b. A rule, with no card: leaving a relic counts as finishing a faith building for your cards.**

- **Part of the build:** cards that pay at the act. Two live cards then pay when an apostle leaves a relic: The Painted Chapels (band 1: Finishing or buying a faith building gives you one free reroll.) and The Consecration Feast (band 3: Finishing or buying a faith building grants its town food and culture equal to ten times its population.).
- **Shape:** **New shape**, small. Today `placeRelicAt` (`src/sim/religion.ts`) pays no card, by design ("nothing was built"). The change is one call that pays the `buildingCompletion` moment for the relic.
- **Floor:** nothing alone. It makes two cards that the deck already has answer the act.

**After the change:** supply present, act present, object present, reward present (the faith, the count, a reroll, a feast), counting card present, rule-bender present in the belief pool. **Complete.**

#### Proposal 2. Missions

**New card. The Daughter Houses** (band 2, uncommon, Civic)

| | Today | Proposed |
|---|---|---|
| Card | no card reads a mission | New |
| Text | | Each of your missions gives +4 culture and +4 gold. |

- **Part of the build:** the reward, and the card that counts the object. Today a mission pays pressure only.
- **Raises:** culture and gold. **Reads:** missions.
- **Fed by:** The Second Prophet (band 2: Prophets and apostles you buy start with one extra charge.) (an apostle with three charges raises three missions), The Mission (band 2: Goal: convert two foreign towns. Reward: an Apostle and 300 culture.) (a free apostle), and Apostles (a belief: Your faith buys 40% more when you buy an apostle.). **Feeds:** no count. Gold is a yield that the deck has little of.
- **Shape:** **New shape**. The sim lists an empire's missions (`missionSites`), and no card count reads the list. One count is missing.
- **Floor:** one mission costs one charge, about 45 faith at the first apostle's price. It then pays +4 and +4 each turn until an enemy pillages it, and it presses twelve hexes. That is a good trade alone.
- **The name:** a great abbey founded daughter houses in new land, and each one owed its mother house a yearly due. The name is not used in `data/` or `docs/`.
- **What I leave:** Mission Houses (band 2: Your proclamations reach 50% farther and are 50% more effective in foreign towns.) is the user's own line of 2026-11-20, and it is about proclamations. I do not change it.

**After the change:** supply present, act present, object present, reward present, one counting card. No card pays at the act and no rare bends the rule. **Complete, and small.** I think that is the right size for a mechanic that is ten days old. The user said on 2026-11-27: "i don't want to add too many complicated mechanics".

#### Proposal 3. The raising of a holy site

**Change 3a. A rule, with no card: a holy site that a prophet raises pays the cards that pay when a great-person work is laid.**

- **Part of the build:** cards that pay at the act.
- **Shape:** existing function, one new call. See the finding in section 5.
- **What it does today:** it makes The Landmark Bounds (band 1: Laying a great-person work claims every unowned hex beside it.) claim the unowned hexes beside a new holy site. That is the Devotion and Magisterial pair ("the cathedral"), with no new card.
- **A ruling is needed** because it changes a live card's reach. I recommend yes: the card's text says "a great-person work", and every other card treats a holy site as one.

**New card 3b. The Encaenia** (band 2, uncommon, Civic)

| | Today | Proposed |
|---|---|---|
| Card | no Devotion card pays when a holy site is raised | New |
| Text | | Raising a holy site presses your religion on every town within 15 hexes of it, as a prophet's proclamation does. |

- **Part of the build:** a card that pays at the act.
- **Raises:** followers. **Reads:** a holy site raised.
- **Fed by:** The Anchorites (band 2: Your prophets raise a further holy site for one charge instead of two.) (a further site for one charge, so a prophet with two charges raises two sites, and each one proclaims) and The Second Prophet. **Feeds:** the 14 cards that read followers.
- **Shape:** existing, after change 3a. A `windfallRider` on `improvementBuilt` with a tile test for the holy site and the grant `pressure`. Pentecost (band 2: When a foreign town turns to your religion, your religion presses every town within four hexes of it.) uses the same grant.
- **Floor:** each site is also one proclamation, which is one prophet's charge. A seat that drafts the card before it founds its religion converts its home towns on the day of the founding.
- **The name:** the Encaenia was the feast of the dedication of a church. The name is not used in `data/` or `docs/`.
- **If the user wants one new card only for this build,** take change 3a and leave the card.

**After the change:** every part is present. The site's place now has two pulls: the heartland, where Temple Estates (band 2: A holy site gains +2 food and +2 production for each improved hex beside it.) pays for improved hexes beside it, and the border, where the proclamation reaches foreign towns.

#### Standing yields that Devotion should keep as they are

- **The plain faith of band 0:** The Household Gods (band 0: +2 faith in every town.), The Calling (band 0: Your capital gains +2 faith, and +1 faith more for each point of spare authority.), The Royal Cult (band 0: Your capital gains +1 faith for each citizen.), Lay Offerings (band 0: Pastures, camps and plantations gain +1 faith and +1 food.), The Tithe Barns (band 0: Cities with a Granary gain +1 faith and +1 production.) and the five shared openers. The deck pays up front, so it needs faith before it has anything to do with it. Band 0 is dealt for three or four drafts.
- **The cards on holy sites:** Temple Estates, The Old Holy Places (band 2: Holy sites gain +1 faith and +1 culture for every ten turns they have stood.) and The Pilgrim Towns (band 3: Holy sites gain +1 production and +1 culture for each town in the world that follows your religion.). Each reads a different thing about the site (its neighbours, its age, its followers), and the site brings the act and the place.
- **The counters of followers:** The Living Hymnal (band 2: Your capital gains +3 science and +3 culture for every town in the world that follows your religion, with no cap.), The Defenders of the Faith (band 3: Your units gain +1 strength for every three towns in the world that follow your religion.) and Pilgrim Markets (band 2: Trade routes to or from a town that follows your religion gain +3 gold and +3 faith.). The player pushes the count with prophets, apostles, roads and routes.
- **The converters:** The Cloister (band 2: Towns with a Temple gain science equal to 30% of their faith.), The Tithe (band 2: Towns with a Temple gain gold equal to 25% of their faith.) and The Votive Gifts (band 1: Towns keeping a rite gain production equal to half their faith.). They turn the currency into what the deck lacks.
- **The faith building cards.** They are the deck's base, and they stop at one building in each town, so they do not reward a huge empire more than the count of its towns.
- **The devout town cards.** The two commissions already give the state a goal.
- **The four spare authority cards.** They are the user's picture of the deck ("faith allows greater authority and wider empires"). They are the weakest group by the measure of this file. If one of them changes later, it should become a moment, and I have no good one today.

### 8. How play changes in Devotion

- **Relics.** Today an apostle goes abroad, proclaims twice and is gone. With the two changes, an apostle has a reason to walk home. Each Cathedral town is a place for one relic, and each relic makes every other relic town better. So the player decides, for each charge, between a foreign town turned now and a home town improved for good. A seat with The Painted Chapels (band 1: Finishing or buying a faith building gives you one free reroll.) gains a reroll for each relic, and a seat with The Consecration Feast (band 3: Finishing or buying a faith building grants its town food and culture equal to ten times its population.) times the relic for a large town. The Cathedral becomes a building that the player wants in many towns.
- **Missions.** Today a mission is a weaker proclamation that lasts. With The Daughter Houses, a mission is income that stands on open land. The player sends apostles to the gaps between empires, not to the towns. The player then has to watch those hexes: an enemy at war pillages a mission, so a mission near a hostile border wants a unit beside it. A rival whose border grows over the mission can remove it, so the player prefers land that nobody will settle soon.
- **The raising of a holy site.** Today the second site goes beside the first, in the heartland. With The Encaenia, a site at the edge of the realm converts the neighbour's towns on the day it is raised. The player walks a prophet to the border, and chooses between the safe hex and the far hex. With The Anchorites (band 2: Your prophets raise a further holy site for one charge instead of two.), one prophet does this twice in two places. With The Landmark Bounds (band 1: Laying a great-person work claims every unowned hex beside it.) in a Magisterial pair, the site also takes the land around it.

## Magisterial

### 1. What a Magisterial player does

The deck design says: "Play the draft. [...] If Expansionist plays the board, Magisterial plays the card game." The user's picture (2026-10-20) adds: adapting to the draft, strong governance, the patronage of great people, great monuments, and a culture engine. The user ruled that Magisterial owns the government system.

From the data, a Magisterial player does five things that other players do less:

- calls great people, and plants their works beside each other;
- builds wonders, and is paid when each one is completed;
- drafts more: free Order hands, extra cards in a hand, rerolls;
- fills a larger council, and puts the right card in the right chair;
- takes commissions and Doctrines.

The deck gives up depth: it depends on what the draft offers.

### 2. Every live card

**Band 0** (9 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Illuminated Treatises (shared) | common | Completing a technology grants culture equal to a tenth of its cost. | moment | culture | technologies | moment | currency only |
| The Cornerstone | common | Towns build wonders, culture buildings and public works 25% faster. Your gold buys 25% more culture buildings. | other: production or buying | wonder production, wonders, a wonder completed, culture buildings | - | - | **connected**: feeds The Temple of the Muses, Garden Cities, Civic Granaries and 19 more |
| The Heralds | common | Founding a town grants 30 culture. | moment | culture | towns founded | act, moment | currency only |
| The Polemarch | common | Your units gain +2 strength for each Military card you have seated. | other: military | - | seated cards, chairs | - | **connected**: fed by Commission: The Roll of the Senate, The Mixed Constitution, The Senate Charter and 2 more |
| The Prytaneion | uncommon | Each town gains +1 food for each card you have seated. | standing yield, counts | - | seated cards | - | **connected**: fed by Commission: The Roll of the Senate, The Senate Charter, Commission: The Wonder of the Age and 1 more |
| The Quarry Gangs | common | Quarries give +1 production and +1 culture. | standing yield, flat | culture | quarries | - | currency only |
| The Second Reading | uncommon | The first reroll of each hand is free. | rule | rerolls | - | act | **connected**: feeds Commission: The Apocrypha, The Casting of Lots, The Revised Edition |
| The Temple of the Muses | common | Culture buildings give +2 faith each. | standing yield, counts | - | culture buildings | - | **connected**: fed by The Cornerstone |
| The Twelve Tables | rare | Your capital gains +1 production and +1 culture for each card you have seated. | standing yield, counts | culture, capital pay | seated cards | - | **connected**: fed by Commission: The Roll of the Senate, The Senate Charter, Commission: The Wonder of the Age and 1 more; feeds The League of Cities |

**Band 1** (21 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Garden Cities (shared) | uncommon | Towns with a Monument gain +1 culture for every three improved tiles they work. | standing yield, counts | culture | culture buildings, improved tiles | - | **connected**: fed by The Cornerstone |
| The Art Dealers (shared) | common | +3 gold for each card seated in your government. | standing yield, counts | - | seated cards | - | **connected**: fed by Commission: The Roll of the Senate, The Senate Charter, Commission: The Wonder of the Age and 1 more |
| The Painted Chapels (shared) | uncommon | Finishing or buying a faith building gives you one free reroll. | moment | rerolls | faith buildings | act, moment | **connected**: feeds Commission: The Apocrypha, The Casting of Lots, The Revised Edition |
| The Sword of State (shared) | common | On draft: gain a melee unit. It costs no upkeep. | other: on draft | a unit | - | moment, mark | **island** |
| Civic Granaries | common | Culture buildings give +1 food and +2 production each. | standing yield, counts | - | culture buildings | - | **connected**: fed by The Cornerstone |
| Commission: The Eighth Wonder | uncommon | Goal: complete a wonder. Reward: a free great-person draft, and each wonder you hold gives +3 culture. | commission | great people, works, acts, culture, commissions | a wonder completed, wonders | moment, mark | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 3 more; feeds The Encyclopedia, The Landmark Bounds, The Laureate and 22 more |
| Commission: The Roll of the Senate | uncommon | Goal: hold eight Orders. Reward: one more Wildcard chair. | commission | chairs, seated cards, commissions | Orders held | moment | **connected**: fed by The Unveiling, The Symposium, The New Code and 1 more; feeds The Polemarch, The Prytaneion, The Twelve Tables and 7 more |
| The Anteroom | uncommon | Your capital gains +3 culture for each Order you hold but have not seated. | standing yield, counts | culture, capital pay | Orders held | - | **connected**: fed by The Unveiling, The Symposium, The New Code and 1 more; feeds The League of Cities |
| The Ceremonial Guard | common | Completing a wonder grants a melee unit and a ranged unit in its town. They cost no upkeep. | moment | a unit | a wonder completed | place, moment, mark | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 3 more |
| The Encyclopedia | uncommon | Starts at +4 science for your empire. Gains +4 science every time you gain an Order, complete a wonder or fulfil a commission. | moment (grower) | - | Orders held, a wonder completed, commissions | moment | **connected**: fed by The Cornerstone, Commission: The Eighth Wonder, Commission: The Roll of the Senate and 17 more |
| The Friends of Khufu | uncommon | A town building a wonder may spend a citizen for production equal to 25% of the wonder's cost. Once every five turns. | other: levy | wonder production, wonders, a wonder completed, citizens spent | - | act, place, moment | **connected**: feeds Commission: The Eighth Wonder, The Ceremonial Guard, The Encyclopedia and 14 more |
| The Keepers of Wonders | common | Each wonder you hold gives +2 happiness and +1 authority. | standing yield, counts | - | wonders | - | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 2 more |
| The Landmark Bounds | uncommon | Laying a great-person work claims every unowned hex beside it. | moment | - | works | act, place, moment, mark | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| The Laureate | uncommon | Towns working a great-person work gain +5 culture and +3 science. | standing yield, flat | culture | works | place | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| The Nomarchs | uncommon | +2 authority. Your capital gains +1 culture for each point of authority you have to spare. | standing yield, counts | culture, capital pay | spare authority | - | **connected**: feeds The League of Cities |
| The Overseers of Works | uncommon | Each time you gain a great person, your capital gains 100 production for each age you have reached. | moment | wonder production | great people | moment | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, The Workshop at Olympia and 9 more; feeds Commission: The Wonder of the Age |
| The Panegyric | uncommon | When one of your great people acts, you gain one free reroll. | moment | rerolls | acts | act, moment | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more; feeds Commission: The Apocrypha, The Casting of Lots, The Revised Edition |
| The Unveiling | uncommon | Completing a wonder deals you a free Order hand. | moment | hands, Orders held | a wonder completed | moment | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 3 more; feeds Commission: The Roll of the Senate, The Anteroom, The Encyclopedia and 6 more |
| The Wandering Muse | uncommon | On draft: gain a free great-person draft. | other: on draft | great people, works, acts | - | moment, mark | **connected**: feeds The Landmark Bounds, The Laureate, The Overseers of Works and 21 more |
| The Working Court | rare | Towns with a Monument gain production equal to 20% of their culture. | standing yield, counts | - | culture, culture buildings | - | **connected**: fed by The Cornerstone |
| The Workshop at Olympia | common | +3 renown a turn for each wonder you hold. | standing yield, counts | great people | wonders | - | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 2 more; feeds The Overseers of Works, The Hall of Heroes, The Honoured Dead and 2 more |

**Band 2** (36 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: The Apocrypha (shared) | uncommon | Goal: reroll six times. Reward: a hand you reroll deals one extra card. | commission | rerolls, commissions | rerolls | act, moment | **connected**: fed by The Second Reading, The Painted Chapels, The Panegyric and 2 more; feeds The Encyclopedia, The Casting of Lots, The Revised Edition |
| Examinations of State (shared) | rare | Garrisoned towns gain +1 science and +1 culture for every three citizens. | standing yield, counts | culture | garrisons | place | currency only |
| Garden Provinces (shared) | common | Connected cities with a Monument gain +3 food and +3 culture. | standing yield, flat | culture | culture buildings, roads | - | **connected**: fed by The Cornerstone |
| Looted Art (shared) | uncommon | Capturing a city grants 50 culture for each wonder and great-person work you hold. | moment | culture | works, wonders, captures | moment | **connected**: fed by The Cornerstone, Commission: The Eighth Wonder, The Friends of Khufu and 11 more |
| Sacred Commissions (shared) | uncommon | Towns with a Holy Site build wonders 30% faster. | other: production or buying | wonder production, wonders, a wonder completed | holy sites | place | **connected**: feeds Commission: The Eighth Wonder, The Ceremonial Guard, The Encyclopedia and 13 more |
| The Brokers' Redraw (shared) | rare | You may reroll any hand with gold. | rule | rerolls | gold | act | **connected**: feeds Commission: The Apocrypha, The Casting of Lots, The Revised Edition |
| The Casting of Lots (shared) | uncommon | When you reroll a hand, gain 25 renown. | moment | great people | rerolls | act, moment | **connected**: fed by The Second Reading, The Painted Chapels, The Panegyric and 3 more; feeds The Overseers of Works, The Hall of Heroes, The Honoured Dead and 2 more |
| The Festival Calendar (shared) | uncommon | Cities keeping a rite gain +3% culture and +3% faith for every three points of spare happiness. | standing yield, multiplies | culture | rites, spare happiness | act, place | currency only |
| The Hanlin Academy (shared) | uncommon | +20% renown toward scholars. Great-person works give +2 science. | standing yield, flat | great people | works | - | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more; feeds The Overseers of Works, The Hall of Heroes, The Honoured Dead and 2 more |
| The League of Cities (shared) | rare | Cards that pay your capital also pay your second-largest town. | rule | - | capital pay | - | **connected**: fed by The Twelve Tables, The Anteroom, The Nomarchs and 2 more |
| The Lodge Books (shared) | rare | Completing a wonder completes the technology you are researching. | moment | - | a wonder completed | moment | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 3 more |
| The Patrons' Ledger (shared) | uncommon | Buying anything with gold grants renown equal to 10% of the gold paid. | moment | great people | purchases | act, moment | **connected**: feeds The Overseers of Works, The Hall of Heroes, The Honoured Dead and 2 more |
| The Patrons' Quarter (shared) | uncommon | Great-person works gain +2 production and +2 culture for each gold building in their town. | standing yield, counts | culture | works, gold buildings | place | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| Commission: The Envious Eye | uncommon | Goal: complete two wonders. Reward: when a rival finishes a wonder you were building, your production is not lost and applied to the next item. | commission | wonder production, commissions | a wonder completed | moment | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 3 more; feeds The Encyclopedia, Commission: The Wonder of the Age |
| Commission: The Golden Bull | uncommon | Goal: hold 12 Orders. Reward: a Doctrine offer. | commission | Doctrines, commissions | Orders held | moment | **connected**: fed by The Unveiling, The Symposium, The New Code and 1 more; feeds The Encyclopedia, The Pandects |
| Commission: The Patron's Gallery | uncommon | Goal: hold three great-person works. Reward: a free great-person draft and 200 culture. | commission | great people, works, acts, culture, commissions | works | moment, mark | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, The Sed Festival and 5 more; feeds The Encyclopedia, The Landmark Bounds, The Laureate and 21 more |
| Letters Patent | uncommon | Your great people's acts pay double. | rule | - | acts | act | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| The Accessions Register | uncommon | Each card you draft grants your capital production equal to half the culture its hand cost. | moment | wonder production | hands | act, moment | **connected**: fed by The Unveiling, The Symposium, The New Code and 1 more; feeds Commission: The Wonder of the Age |
| The Golden Age | rare | Completing a wonder gives your cities +25% production and culture for ten turns. A later one restarts the ten turns. | moment | culture | a wonder completed | moment | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 3 more |
| The Grand Vizier | rare | The card in your first Economic chair pays its yields twice. | rule | - | chairs | place | **connected**: fed by Commission: The Roll of the Senate, The Mixed Constitution, The Senate Charter and 2 more |
| The Hall of Heroes | common | Your units gain +2 strength for each family of great person you have gained. | other: military | - | great people | - | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, The Workshop at Olympia and 9 more |
| The Honoured Dead | uncommon | Gains +5 science and +5 production in your capital each time you gain a great person. | moment (grower) | capital pay | great people | moment | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, The Workshop at Olympia and 9 more; feeds The League of Cities |
| The Lawgiver | rare | On draft: gain a Doctrine offer. | other: on draft | Doctrines | - | moment | **connected**: feeds The Pandects |
| The Learned Patron | common | Towns with an Amphitheater gain science equal to 30% of their culture. | standing yield, counts | - | culture, culture buildings | - | **connected**: fed by The Cornerstone |
| The Mixed Constitution | rare | Your cards fit any chair. | rule | chairs | - | - | **connected**: feeds The Polemarch, The Grand Vizier, The Prefects and 1 more |
| The Pandects | uncommon | +5% science and production for each Doctrine you hold. | standing yield, counts | - | Doctrines | - | **connected**: fed by Commission: The Golden Bull, The Lawgiver |
| The Prefects | uncommon | +5% production for each Economic card you have seated. | standing yield, counts | - | seated cards, chairs | - | **connected**: fed by Commission: The Roll of the Senate, The Mixed Constitution, The Senate Charter and 2 more |
| The Quarter of Masters | common | A great-person work beside another great-person work gives +4 culture and +4 production. | standing yield, flat | culture | works | place | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| The Revised Edition | uncommon | Each draft you reroll while this is seated adds +3 gold. Rerolls cost 50% less faith. | moment (grower) | rerolls | rerolls | act, moment | **connected**: fed by The Second Reading, The Painted Chapels, The Panegyric and 2 more; feeds Commission: The Apocrypha, The Casting of Lots |
| The Sed Festival | uncommon | On draft: gain a free great-person draft. | other: on draft | great people, works, acts | - | moment, mark | **connected**: feeds The Landmark Bounds, The Laureate, The Overseers of Works and 21 more |
| The Senate Charter | uncommon | Unlocks the Assembly Hall in your capital: one more Wildcard chair and +3 happiness. | charter | chairs, seated cards | - | mark | **connected**: feeds The Polemarch, The Prytaneion, The Twelve Tables and 6 more |
| The Seven Sights | uncommon | +3% culture and science for each wonder you hold. | standing yield, counts | culture | wonders | - | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 2 more |
| The Spirit Way | uncommon | Your wonders count as great-person works. | rule | works | wonders | - | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 2 more; feeds The Landmark Bounds, The Laureate, Looted Art and 13 more |
| The Symposium | uncommon | Each time one of your great people acts, you are dealt a free Order hand. | moment | hands, Orders held | acts | act, moment | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more; feeds Commission: The Roll of the Senate, The Anteroom, The Encyclopedia and 6 more |
| The Vizierate | uncommon | Unlocks The Vizier's Hall. It gives +1 engineer renown a turn and +30% production while its town queues two or more items. | charter | great people, wonder production | - | mark | **connected**: feeds The Overseers of Works, The Hall of Heroes, The Honoured Dead and 3 more |
| The Workers' Town | uncommon | Needs a levy. Each time a town spends a citizen, gain culture equal to five times its citizens. | moment | culture | citizens spent | act, moment | **connected**: fed by The Friends of Khufu |

**Band 3** (17 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Sacred Patronage (shared) | rare | You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs. | rule | great people, works, acts | faith | act | **connected**: feeds The Landmark Bounds, The Laureate, The Overseers of Works and 21 more |
| The House of Wisdom (shared) | uncommon | Towns working an Academy build wonders 30% faster. | other: production or buying | wonder production, wonders, a wonder completed | works | place | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more; feeds Commission: The Eighth Wonder, The Ceremonial Guard, The Encyclopedia and 13 more |
| The National Exhibition (shared) | rare | Completing an empire building counts as completing a wonder for your cards. | rule | a wonder completed | empire buildings | - | **connected**: feeds Commission: The Eighth Wonder, The Ceremonial Guard, The Encyclopedia and 4 more |
| The New Code (shared) | rare | Capturing a city deals you a free Order hand, at most once every ten turns. | moment | hands, Orders held | captures | moment | **connected**: feeds Commission: The Roll of the Senate, The Anteroom, The Encyclopedia and 6 more |
| The Sculpted Landscape (shared) | uncommon | Farms beside a great-person work gain +2 food and +2 culture. | standing yield, flat | culture | works | place | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| Commission: The Paradise Garden | rare | Goal: have one town work three great-person works. Reward: each great-person work gives +2 of its own yield for each other work in its town. | commission | commissions | works | place, moment | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more; feeds The Encyclopedia |
| Commission: The Wonder of the Age | uncommon | Goal: put 1,500 production into wonders. Reward: 250 culture and one more Wildcard chair. | commission | chairs, seated cards, culture, commissions | wonder production | moment | **connected**: fed by The Cornerstone, The Friends of Khufu, The Overseers of Works and 5 more; feeds The Polemarch, The Prytaneion, The Twelve Tables and 7 more |
| Magnificence | rare | You may buy a wonder you are building with culture, one culture for each hammer it still needs. | rule | wonders, a wonder completed | culture | act | **connected**: feeds Commission: The Eighth Wonder, The Ceremonial Guard, The Encyclopedia and 12 more |
| Officials by Merit | rare | Order hands deal two extra cards. You cannot reroll Order hands. | rule | hands | - | - | **connected**: feeds The Accessions Register |
| The Boule | uncommon | +3% science for each card you have seated. | standing yield, counts | - | seated cards | - | **connected**: fed by Commission: The Roll of the Senate, The Senate Charter, Commission: The Wonder of the Age and 1 more |
| The Cabinet of Curiosities | rare | On draft: gain a random card of your tier from a deck you do not hold. | other: on draft | Orders held | - | moment | **connected**: feeds Commission: The Roll of the Senate, The Anteroom, The Encyclopedia and 5 more |
| The Changing Council | rare | Each different Order you seat while this is active adds +2 production and +2 science in your capital. Seating the same Order again adds nothing. Orders are locked for two turns. | moment (grower) | capital pay | seated cards | act, moment | **connected**: fed by Commission: The Roll of the Senate, The Senate Charter, Commission: The Wonder of the Age and 1 more; feeds The League of Cities |
| The Divan | uncommon | You have one more Economic chair and one more Military chair. | rule | chairs, seated cards | - | - | **connected**: feeds The Polemarch, The Prytaneion, The Twelve Tables and 6 more |
| The Justices' Charter | uncommon | Unlocks the Assize Court. Its town asks 15% less happiness. | charter | happiness | - | mark | **island** |
| The Masters' Domain | uncommon | Worked great-person works give +6 food and +6 production. | standing yield, flat | - | works | place | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| The Universal Genius | rare | Your great people may act, and then still lay their work. Each leaves one legacy. | rule | acts, works | - | act | **connected**: feeds The Landmark Bounds, The Laureate, The Panegyric and 16 more |
| The Wonder Commonwealth | rare | Towns holding a wonder gain +35% production and food. | standing yield, multiplies | - | wonders | place | **connected**: fed by The Cornerstone, The Friends of Khufu, Sacred Commissions and 2 more |

**Band 4** (12 cards)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: The Ideal City | rare | Goal: have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled. | commission | commissions | wonders, works | place, moment | **connected**: fed by The Cornerstone, Commission: The Eighth Wonder, The Friends of Khufu and 11 more; feeds The Encyclopedia |
| The Divine Proportion | rare | The bonuses your cards give great-person works are doubled. | rule | - | works | - | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| The Grand Retrospective | rare | On draft: gain 40 culture, science and production for each wonder, great-person work and Order you hold. | other: on draft | culture | wonders, works, Orders held | moment | **connected**: fed by The Cornerstone, Commission: The Eighth Wonder, The Friends of Khufu and 15 more |
| The Immortals | rare | The legacies of your great people count twice. | rule | - | great people | - | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, The Workshop at Olympia and 9 more |
| The Last Commission | rare | Spending a great person (at most once a turn, only while a city funds the Great Work) adds 150 Great Work points for each age you have reached. | moment | the Great Work | great people | act, moment | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, The Workshop at Olympia and 9 more |
| The Nine Jewels | rare | On draft: gain two free great-person drafts. | other: on draft | great people, works, acts | - | moment, mark | **connected**: feeds The Landmark Bounds, The Laureate, The Overseers of Works and 21 more |
| The Polymath's Study | rare | Your towns gain +8% science and production for each different deck among the cards you hold, at most +40%. | standing yield, counts | - | Orders held | - | **connected**: fed by The Unveiling, The Symposium, The New Code and 1 more |
| The Privy Council | rare | The cards in your Wildcard chairs pay their yields twice. | rule | - | chairs | place | **connected**: fed by Commission: The Roll of the Senate, The Mixed Constitution, The Senate Charter and 2 more |
| The Processional Way | rare | Hexes beside two or more great-person works give +10 culture and +10 science. | standing yield, flat | culture | works | place | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| The Pull of the Masters | rare | Each turn, each great-person work takes one unworked hex beside it from a rival town. | rule | - | works | place, mark | **connected**: fed by Commission: The Eighth Wonder, The Wandering Muse, Commission: The Patron's Gallery and 6 more |
| The Second Summons | rare | Your great people may act twice. | rule | acts | - | act | **connected**: feeds The Panegyric, Letters Patent, The Symposium |
| The Universal Library | rare | +2% to Great Work points sent by your towns per Order you hold, seated or not (at most +40%). | other | the Great Work | Orders held | - | **connected**: fed by The Unveiling, The Symposium, The New Code and 1 more |

**Band 5** (1 card)

| Card | Rarity | Text | Kind | Raises | Reads | Qualities | Link |
|---|---|---|---|---|---|---|---|
| Commission: The Theatre of the World | common | Goal: hold 20 Orders, seated or not. Reward: a bead, and a great person to call. | commission | great people, works, acts, commissions | Orders held | moment, mark | **connected**: fed by The Unveiling, The Symposium, The New Code and 1 more; feeds The Encyclopedia, The Landmark Bounds, The Laureate and 22 more |

### 3. The quantities and moments of Magisterial

"Cards that raise it" counts Orders only. The fourth column says if ordinary play supplies the quantity with no card.

| Quantity or moment | Cards that raise it | Cards that read it | Does play supply it without a card? | Note |
|---|---|---|---|---|
| Culture income | 23 (B0: 4, B1: 5, B2: 10, B3: 2, B4: 2) | 3 (B1: 1, B2: 1, B3: 1) | yes | The deck's currency. It buys every Order hand. |
| Order hands and cards drafted | 4 (B1: 1, B2: 1, B3: 2) | 1 (B2: 1) | yes, for culture | Four cards deal a free hand at a moment. Two cards pay when a card is drafted. |
| Orders held (the collection, seated or not) | 4 (B1: 1, B2: 1, B3: 2) | 8 (B1: 3, B2: 1, B4: 3, B5: 1) | yes | Three commissions set a goal on it (8, 12 and 20 Orders). |
| Seated cards | 4 (B1: 1, B2: 1, B3: 2) | 7 (B0: 3, B1: 1, B2: 1, B3: 2) | yes: the chairs fill | It stops at the number of chairs. The readers are standing yields. |
| Chairs, and which chair a card sits in | 5 (B1: 1, B2: 2, B3: 2) | 4 (B0: 1, B2: 2, B4: 1) | yes: each government has more | Four Orders add chairs. Two rares pay by the chair a card sits in. |
| Rerolls | 6 (B0: 1, B1: 2, B2: 3) | 3 (B2: 3) | yes, for faith | A small full loop. Shared with Devotion. |
| Renown and great people gained | 12 (B1: 3, B2: 6, B3: 1, B4: 1, B5: 1) | 5 (B1: 1, B2: 2, B4: 2) | partly: buildings and wonders give renown | Healthy. The reference build. |
| A great person's act | 9 (B1: 2, B2: 2, B3: 2, B4: 2, B5: 1) | 3 (B1: 1, B2: 2) | yes, once the person is called | Two moments, one multiplier, two rules. |
| Great-person works | 9 (B1: 2, B2: 3, B3: 2, B4: 1, B5: 1) | 16 (B1: 2, B2: 5, B3: 4, B4: 5) | yes, once the person is called | The deepest group. Most readers pay by where the work stands. |
| Wonders held | 5 (B0: 1, B1: 1, B2: 1, B3: 2) | 9 (B1: 3, B2: 3, B3: 1, B4: 2) | yes | Counted by many cards. A wonder stands in a town, not on a hex. |
| A wonder completed | 6 (B0: 1, B1: 1, B2: 1, B3: 3) | 7 (B1: 4, B2: 3) | yes | Seven cards pay or count at the moment. |
| Production toward wonders, and lumps of production in the capital | 8 (B0: 1, B1: 2, B2: 4, B3: 1) | 1 (B3: 1) | yes | Supply for the wonder build. |
| Culture buildings (Monument, Amphitheater and others) | 1 (B0: 1) | 6 (B0: 1, B1: 3, B2: 2) | yes | It stops at one of each building in a town. |
| Doctrines held | 2 (B2: 2) | 1 (B2: 1) | yes: one offer with each government | Two cards give an offer. One card counts them. |
| Commissions fulfilled | 10 (B1: 2, B2: 4, B3: 2, B4: 1, B5: 1) | 1 (B1: 1) | yes: every deck deals commissions, and a commission takes no chair | **Thin.** The deck deals ten commissions, and one of its cards pays when one is fulfilled. |
| Citizens spent | 1 (B1: 1) | 1 (B2: 1) | no: a levy card opens it | One levy and one reader. |
| What cards pay the capital | 5 (B0: 1, B1: 2, B2: 1, B3: 1) | 1 (B2: 1) | yes | One shared rule copies it to a second town. |

Quantities that one or two cards touch, and that I do not list: technologies, towns founded, quarries, faith buildings, garrisons, roads, captures, gold and purchases, rites, spare happiness, spare authority, empire buildings, the Great Work, the decks among your cards.

**Pay-offs with fewer than three card raisers at or before their band:**

- The Pandects (band 2: +5% science and production for each Doctrine you hold.). Two cards give a Doctrine offer, both in band 2: The Lawgiver (band 2: On draft: gain a Doctrine offer.) and Commission: The Golden Bull (band 2: Goal: hold 12 Orders. Reward: a Doctrine offer.). Play supplies four Doctrines, one with each government, so the card is not dead.
- The Workers' Town (band 2: Needs a levy. Each time a town spends a citizen, gain culture equal to five times its citizens.). One Magisterial card is a levy: The Friends of Khufu (band 1: A town building a wonder may spend a citizen for production equal to 25% of the wonder's cost. Once every five turns.). The card is dealt only to a seat that holds a levy, so this is handled.
- The League of Cities (band 2: Cards that pay your capital also pay your second-largest town.) has five raisers and is fine.

**Quantities that many cards raise and one card reads:** commissions fulfilled (10 commissions, and one card that reads the moment). Section 7 takes this up.

### 4. Counts

| Band | Cards | Standing yields | Moments and growers | Commissions | Charters | Rules | Other | Islands | Currency only |
|---|---|---|---|---|---|---|---|---|---|
| B0 | 9 | 4 (44%) | 2 | 0 | 0 | 1 | 2 | 0 | 3 |
| B1 | 21 | 9 (43%) | 7 | 2 | 0 | 0 | 3 | 1 | 0 |
| B2 | 36 | 10 (28%) | 10 | 4 | 2 | 6 | 4 | 0 | 2 |
| B3 | 17 | 4 (24%) | 2 | 2 | 1 | 6 | 2 | 1 | 0 |
| B4 | 12 | 2 (17%) | 1 | 1 | 0 | 5 | 3 | 0 | 0 |
| B5 | 1 | 0 (0%) | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| All | 96 | 29 (30%) | 22 | 10 | 3 | 18 | 14 | 2 | 5 |

| Quality | Cards | Of them standing yields |
|---|---|---|
| act | 22 | 1 |
| place | 19 | 9 |
| moment | 40 | 0 |
| mark | 13 | 0 |
| none of the four | 32 | 20 |
| three or four of them | 3 | 0 |

- **Islands (2):** The Sword of State, The Justices' Charter.
- **Currency only (5):** Illuminated Treatises, The Heralds, The Quarry Gangs, Examinations of State, The Festival Calendar.
- **Cards with three or four of the qualities (3):** The Ceremonial Guard, The Friends of Khufu, The Landmark Bounds.
- No standing yield has a moment or a mark. Nine have a place, and six of those read great-person works.

### 5. Reading

- **Magisterial is the deck in the best shape.** 23 of its 66 cards in bands 0 to 2 are standing yields (35%). It has 22 moments and growers, 10 commissions, 7 cards that act on draft and 18 rules.
- **The user's feeling about great people is correct, and the reason is on the map.** Great-person works have 16 readers, and 11 of them pay by where the work stands. No other quantity in the six decks has that. The player places something, and then a second card changes where the next one should go.
- **Wonders are the second complete build, and they lack only the hex.** Seven cards pay or count when a wonder is completed. Nine count the wonders held. A wonder stands in a town and not on a hex, so the choice of place is the choice of town. Two late cards make that choice matter: The Wonder Commonwealth (band 3: Towns holding a wonder gain +35% production and food.) wants one wonder in each town, and Commission: The Ideal City (band 4: Goal: have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled.) wants two in one town.
- **The draft is a build that lives off the map.** Every Order gained pays in this deck (The Encyclopedia (band 1: Starts at +4 science for your empire. Gains +4 science every time you gain an Order, complete a wonder or fulfil a commission.), The Accessions Register (band 2: Each card you draft grants your capital production equal to half the culture its hand cost.), three commissions on Orders held). So Magisterial already answers the user's worry about drafts that do nothing: a card that will never sit in a chair still pays when it is taken.
- **Rerolls are a small full loop.** Six cards raise them and three pay at the reroll. The best line in the deck joins three builds through general quantities: a reroll gives renown (The Casting of Lots (band 2: When you reroll a hand, gain 25 renown.)), renown calls a great person, the person's act gives a free reroll (The Panegyric (band 1: When one of your great people acts, you gain one free reroll.)) and a free hand (The Symposium (band 2: Each time one of your great people acts, you are dealt a free Order hand.)), and the first reroll of that hand is free (The Second Reading (band 0: The first reroll of each hand is free.)).
- **The seated-card counters are the deck's stacking bonuses.** Seven cards read the number of seated cards, and five are standing yields. The count stops at the number of chairs, and the player does nothing for it but fill the chairs. Most of these texts are the user's own. I do not propose to change them; see section 7.
- **Commissions have a moment that the deck does not use.** The deck deals ten commissions. A commission takes no chair. One Magisterial card pays when a commission is fulfilled (The Encyclopedia), and one generic card counts them (The Royal Annals, band 2: +4% production and gold for each commission you have fulfilled this game, at most +28%).
- **Adopting a government has a moment that no card uses.** The sim pays cards on `governmentAdopted` (built in batch MG7). No live card in any deck reads it.
- **Cards with no link but the currency.** The Quarry Gangs (band 0: Quarries give +1 production and +1 culture.) and The Heralds (band 0: Founding a town grants 30 culture.) are band 0 cards that pay early culture, which is scarce. The Justices' Charter (band 3: Unlocks the Assize Court. Its town asks 15% less happiness.) is an island that pays a meter. They are honest floor cards, and I leave them.

### 6. The builds of Magisterial

| Build | Supply | Act | Place or object | Reward | Cards that widen and multiply | Verdict |
|---|---|---|---|---|---|---|
| Great people | present | present | present | present | present | **complete** (the reference) |
| Wonders | present | thin | present, a town and not a hex | present | present | **complete** |
| The collection of Orders | present | present | present, off the map | present | present | **complete** |
| Rerolls | present | present | missing | present | present | **complete as a small loop** |
| The council and its chairs | present | thin | present | present | present, with no card at the act | **half** |
| Commissions | present | present | present | present | thin | **half** |
| Doctrines | thin | present | present | present | thin | **half** |
| The levy on wonders | thin | present | present | present | thin | **half** |
| Culture buildings | thin | missing | thin | present | present | **only bonuses** |
| Culture turned into other yields | present | missing | missing | present | missing | **only bonuses** |

Empire buildings are not a Magisterial build. One shared rare touches them: The National Exhibition (band 3: Completing an empire building counts as completing a wonder for your cards.). The deck design gives empire buildings to Scientific and Expansionist. Magisterial's three charter buildings (the Assembly Hall, the Vizier's Hall, the Assize Court) are ordinary buildings that a card opens.

#### Great people: complete. This is the reference.

| Part | State | What fills it |
|---|---|---|
| Supply | present | Renown, one pool for the empire. Buildings, wonders and Triumphs give it with no card. The first great person costs 75 renown and the seventh 538, so a game has about seven. |
| Cards that raise the supply | present | Renown: The Workshop at Olympia (band 1: +3 renown a turn for each wonder you hold.), The Casting of Lots (band 2: When you reroll a hand, gain 25 renown.), The Patrons' Ledger (band 2: Buying anything with gold grants renown equal to 10% of the gold paid.), The Hanlin Academy (band 2: +20% renown toward scholars. Great-person works give +2 science.), The Vizierate (band 2: Unlocks The Vizier's Hall. It gives +1 engineer renown a turn and +30% production while its town queues two or more items.), and The Choregia (a Doctrine: Culture buildings give +3 culture and +2 renown each.). A person outright: The Wandering Muse (band 1: On draft: gain a free great-person draft.), The Sed Festival (band 2: On draft: gain a free great-person draft.), The Nine Jewels (band 4: On draft: gain two free great-person drafts.), Commission: The Eighth Wonder (band 1: Goal: complete a wonder. Reward: a free great-person draft, and each wonder you hold gives +3 culture.), Commission: The Patron's Gallery (band 2: Goal: hold three great-person works. Reward: a free great-person draft and 200 culture.), Sacred Patronage (band 3: You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs.) and The Escorial (a Doctrine: Completing a wonder gives you a free great-person draft.). |
| Act | present | Three choices, one after the other. Who: a name from a hand, of five families, each with its own legacy. What: the act (a lump now) or the work (an improvement for good). Where: a land hex of the player's choice, and the work opens a resource under it. |
| Place or object | present | The work on its hex, and the legacy in the Reliquary. Both stay for the game. |
| Reward | present | Eight turns of a yield at once, or a work that starts at +4 and grows with two technologies, and a legacy in either case. |
| Cards that pay at the act | present | The Panegyric (band 1: When one of your great people acts, you gain one free reroll.), The Symposium (band 2: Each time one of your great people acts, you are dealt a free Order hand.), The Overseers of Works (band 1: Each time you gain a great person, your capital gains 100 production for each age you have reached.), The Honoured Dead (band 2: Gains +5 science and +5 production in your capital each time you gain a great person.), The Landmark Bounds (band 1: Laying a great-person work claims every unowned hex beside it.), The Last Commission (band 4: Spending a great person (at most once a turn, only while a city funds the Great Work) adds 150 Great Work points for each age you have reached.), and The Kitabkhana (a Doctrine: Spending a great person grants 200 renown for each age you have reached.). |
| Cards that count the object | present | By place: The Laureate (band 1: Towns working a great-person work gain +5 culture and +3 science.), The Quarter of Masters (band 2: A great-person work beside another great-person work gives +4 culture and +4 production.), The Patrons' Quarter (band 2: Great-person works gain +2 production and +2 culture for each gold building in their town.), The Sculpted Landscape (band 3: Farms beside a great-person work gain +2 food and +2 culture.), The Masters' Domain (band 3: Worked great-person works give +6 food and +6 production.), The Processional Way (band 4: Hexes beside two or more great-person works give +10 culture and +10 science.), Commission: The Paradise Garden (band 3: Goal: have one town work three great-person works. Reward: each great-person work gives +2 of its own yield for each other work in its town.), Commission: The Ideal City (band 4: Goal: have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled.), and the Doctrines The Peregrini (a Doctrine: Great-person works give +1 food and +1 production to every hex beside them.) and The Bourgs (a Doctrine: Towns working a great-person work grow 50% faster.). By number: The Hall of Heroes (band 2: Your units gain +2 strength for each family of great person you have gained.), Looted Art (band 2: Capturing a city grants 50 culture for each wonder and great-person work you hold.), The Grand Retrospective (band 4: On draft: gain 40 culture, science and production for each wonder, great-person work and Order you hold.) and The Barmakids (a Doctrine: Each great person you have gained gives every town +1 food and +1 production.). |
| Rare cards that bend the rules | present | Letters Patent (band 2: Your great people's acts pay double.), The Universal Genius (band 3: Your great people may act, and then still lay their work. Each leaves one legacy.), The Second Summons (band 4: Your great people may act twice.), The Divine Proportion (band 4: The bonuses your cards give great-person works are doubled.), The Immortals (band 4: The legacies of your great people count twice.), The Spirit Way (band 2: Your wonders count as great-person works.) and The Pull of the Masters (band 4: Each turn, each great-person work takes one unworked hex beside it from a rival town.). |

**What makes it work.** I measure the other builds against these seven points.

1. **Play supplies it, and cards add to it.** A seat with no great-person card still calls several people in a game. So a card that reads works is never dead, and a supply card lifts the ceiling.
2. **The act is rare.** About seven times in a game. Each one is an event, and none is a chore.
3. **The act has three choices, and each is real.** Who, act or work, and where. The choice of place has no single right answer, because of the next point.
4. **The cards that read the object pay by where it stands.** A work beside a work, a farm beside a work, the town that works it, three works in one town. Each card that the player seats changes where the next work goes. This is the part that the other decks lack most.
5. **The object stays and is seen.** The work is drawn on the board, and the legacy has its own screen.
6. **Each part has cards, in several bands.** Supply from band 1, the moment from band 1, place from band 1, the rules from band 2.
7. **The cards join through general quantities.** A wonder counts as a work (The Spirit Way). A holy site counts as a work. A reroll gives renown. No card names another.

#### Wonders: complete

| Part | State | What fills it |
|---|---|---|
| Supply | present | Production. The Cornerstone (band 0: Towns build wonders, culture buildings and public works 25% faster. Your gold buys 25% more culture buildings.), Sacred Commissions (band 2: Towns with a Holy Site build wonders 30% faster.), The House of Wisdom (band 3: Towns working an Academy build wonders 30% faster.), The Overseers of Works and The Accessions Register (band 2: Each card you draft grants your capital production equal to half the culture its hand cost.) add to it. |
| Act | thin | A wonder is an item in a queue. Two cards make an act of it: The Friends of Khufu (band 1: A town building a wonder may spend a citizen for production equal to 25% of the wonder's cost. Once every five turns.) and Magnificence (band 3: You may buy a wonder you are building with culture, one culture for each hammer it still needs.). |
| Place or object | present | The wonder, in its town. The race with other empires makes it a prize. |
| Reward | present | The wonder's own effect. |
| Cards that pay at the act | present | The Unveiling (band 1: Completing a wonder deals you a free Order hand.), The Lodge Books (band 2: Completing a wonder completes the technology you are researching.), The Golden Age (band 2: Completing a wonder gives your cities +25% production and culture for ten turns. A later one restarts the ten turns.), The Ceremonial Guard (band 1: Completing a wonder grants a melee unit and a ranged unit in its town. They cost no upkeep.), The Encyclopedia (band 1: Starts at +4 science for your empire. Gains +4 science every time you gain an Order, complete a wonder or fulfil a commission.), Commission: The Eighth Wonder, Commission: The Envious Eye (band 2: Goal: complete two wonders. Reward: when a rival finishes a wonder you were building, your production is not lost and applied to the next item.) and Commission: The Wonder of the Age (band 3: Goal: put 1,500 production into wonders. Reward: 250 culture and one more Wildcard chair.). |
| Cards that count the object | present | The Keepers of Wonders (band 1: Each wonder you hold gives +2 happiness and +1 authority.), The Workshop at Olympia, The Seven Sights (band 2: +3% culture and science for each wonder you hold.), The Wonder Commonwealth (band 3: Towns holding a wonder gain +35% production and food.), Looted Art, The Grand Retrospective, and the Doctrines The Periclean Works (a Doctrine: Each wonder you hold gives +2 production in every town.), The Carroccio (a Doctrine: Your units gain +1 strength for each wonder you hold, at most +8.) and The Stele of Deeds (a Doctrine: You have one more Wildcard chair for every three wonders you hold, at most two more.). |
| Rare cards that bend the rules | present | The Spirit Way, The National Exhibition (band 3: Completing an empire building counts as completing a wonder for your cards.) and Magnificence. |

#### The collection of Orders: complete

| Part | State | What fills it |
|---|---|---|
| Supply | present | Culture buys a hand. Free hands: The Unveiling, The Symposium and The New Code (band 3: Capturing a city deals you a free Order hand, at most once every ten turns.). A card outright: The Cabinet of Curiosities (band 3: On draft: gain a random card of your tier from a deck you do not hold.). |
| Act | present | The pick from a hand, or the pass. |
| Place or object | present, off the map | The collection: every Order held, seated or not. |
| Reward | present | The card. |
| Cards that pay at the act | present | The Encyclopedia and The Accessions Register. |
| Cards that count the object | present | Commission: The Roll of the Senate (band 1: Goal: hold eight Orders. Reward: one more Wildcard chair.), Commission: The Golden Bull (band 2: Goal: hold 12 Orders. Reward: a Doctrine offer.), Commission: The Theatre of the World (band 5: Goal: hold 20 Orders, seated or not. Reward: a bead, and a great person to call.), The Anteroom (band 1: Your capital gains +3 culture for each Order you hold but have not seated.), The Polymath's Study (band 4: Your towns gain +8% science and production for each different deck among the cards you hold, at most +40%.), The Universal Library (band 4: +2% to Great Work points sent by your towns per Order you hold, seated or not (at most +40%).), The Grand Retrospective and Scutage (a Doctrine: Orders you hold but have not seated pay half their yields. You have one fewer Wildcard chair.). |
| Rare cards that bend the rules | present | Officials by Merit (band 3: Order hands deal two extra cards. You cannot reroll Order hands.) and The Hospitium (a Doctrine: The third card in each of your Order hands comes from a deck you do not hold.). |

#### Rerolls: complete as a small loop

| Part | State | What fills it |
|---|---|---|
| Supply | present | Faith, and free rerolls from The Second Reading (band 0: The first reroll of each hand is free.), The Painted Chapels (band 1: Finishing or buying a faith building gives you one free reroll.) and The Panegyric. |
| Act | present | The reroll of a hand. |
| Place or object | missing | Nothing stays. That is correct for an act on a hand. |
| Reward | present | A better hand. |
| Cards that pay at the act | present | The Casting of Lots, The Revised Edition (band 2: Each draft you reroll while this is seated adds +3 gold. Rerolls cost 50% less faith.) and Commission: The Apocrypha (band 2: Goal: reroll six times. Reward: a hand you reroll deals one extra card.). |
| Rare cards that bend the rules | present | The Brokers' Redraw (band 2: You may reroll any hand with gold.), and Officials by Merit which forbids the reroll for a larger hand. |

#### The council and its chairs: half

| Part | State | What fills it |
|---|---|---|
| Supply | present | Each government has more chairs (3, 5, 5, 8 and 11). More chairs: Commission: The Roll of the Senate, The Senate Charter (band 2: Unlocks the Assembly Hall in your capital: one more Wildcard chair and +3 happiness.), The Divan (band 3: You have one more Economic chair and one more Military chair.), Commission: The Wonder of the Age, and the Doctrines The Arthashastra (a Doctrine: You have one more Wildcard chair. The card seated in it counts twice.), The Jinshi (a Doctrine: You have two more Civic chairs.) and The Council of Ten (a Doctrine: You have two more Wildcard chairs.). |
| Act | thin | Seating a card is free and can be done at any time. The real act is the adoption of a government, four times a game: a choice of one from three, each with its own mix of chairs. |
| Place or object | present | The council. A chair has a type and a position. |
| Reward | present | The seated cards themselves. |
| Cards that pay at the act | **missing** | None pays at an adoption. One pays at a seating: The Changing Council (band 3: Each different Order you seat while this is active adds +2 production and +2 science in your capital. Seating the same Order again adds nothing. Orders are locked for two turns.). |
| Cards that count the object | present | All chairs: The Prytaneion (band 0: Each town gains +1 food for each card you have seated.), The Twelve Tables (band 0: Your capital gains +1 production and +1 culture for each card you have seated.), The Art Dealers (band 1: +3 gold for each card seated in your government.) and The Boule (band 3: +3% science for each card you have seated.). By type of chair, so the mix of a government matters: The Polemarch (band 0: Your units gain +2 strength for each Military card you have seated.), The Prefects (band 2: +5% production for each Economic card you have seated.) and The Magnaura (a Doctrine: Each town gains +2 science for each Civic card you have seated.). |
| Rare cards that bend the rules | present | The Grand Vizier (band 2: The card in your first Economic chair pays its yields twice.), The Privy Council (band 4: The cards in your Wildcard chairs pay their yields twice.), The Mixed Constitution (band 2: Your cards fit any chair.) and The Union of Lublin (a Doctrine: You also gain the abilities of the other two governments of your tier.). |

#### Commissions: half

| Part | State | What fills it |
|---|---|---|
| Supply | present | The draft. Magisterial deals 10 commissions, every deck deals some, and 4 are generic. A commission takes no chair, so a seat can hold several. |
| Act | present | The deed that meets the goal: a wonder completed, three works held, six rerolls. |
| Place or object | present | The institution that the commission leaves (a lasting effect with no chair), or a great person, a chair, a Doctrine offer. The commission rail shows the progress. |
| Reward | present | As above. |
| Cards that pay at the act | thin | The Encyclopedia only. Dominion has one more: The Ovation (band 2: completing a commission gives every town +30% production for ten turns). |
| Cards that count the object | thin | The generic card The Royal Annals, named in section 5. |
| Rare cards that bend the rules | missing | None. |

#### Doctrines: half

| Part | State | What fills it |
|---|---|---|
| Supply | thin | One offer with each government. Two cards give one more: The Lawgiver (band 2: On draft: gain a Doctrine offer.) and Commission: The Golden Bull. |
| Act | present | The pick from an offer drawn from both decks. |
| Place or object | present | The Doctrine: a rule for the rest of the game, with no chair. |
| Reward | present | The Doctrine's rule. |
| Cards that widen and multiply | thin | The Pandects (band 2: +5% science and production for each Doctrine you hold.) counts them. No card pays when one is gained. |

A Doctrine is the strongest thing a seat can gain. More supply means more permanent rules in one game, and that is a decision about balance. I propose nothing.

#### The levy on wonders: half

The Friends of Khufu is the act, and The Workers' Town (band 2: Needs a levy. Each time a town spends a citizen, gain culture equal to five times its citizens.) pays at it. The count of citizens spent belongs to Expansionist, which has seven levies. In a pair with Expansionist or Devotion this is a full build. In the deck alone it is two cards, and that is enough.

#### Culture buildings, and culture turned into other yields: only bonuses

- **Culture buildings.** The Cornerstone, The Temple of the Muses (band 0: Culture buildings give +2 faith each.), Civic Granaries (band 1: Culture buildings give +1 food and +2 production each.), Garden Cities (band 1: Towns with a Monument gain +1 culture for every three improved tiles they work.), Garden Provinces (band 2: Connected cities with a Monument gain +3 food and +3 culture.) and The Choregia (a Doctrine: Culture buildings give +3 culture and +2 renown each.). They stop at one of each building in a town.
- **Culture turned into other yields.** The Working Court (band 1: Towns with a Monument gain production equal to 20% of their culture.) and The Learned Patron (band 2: Towns with an Amphitheater gain science equal to 30% of their culture.). They give the deck production and science from its own currency.

### 7. Proposals for Magisterial, by build

Magisterial needs less than Devotion. Its three largest builds are complete. I propose two new cards, and each one fills the part "cards that pay at the act" with a moment that the sim already has. I propose no change to a live Magisterial card: the user wrote or ruled most of the texts that I would have chosen, in the passes of 2026-10-25, 2026-11-19 and 2026-12-03.

#### Proposal 1. Commissions

**New card. The Cursus Honorum** (band 2, uncommon, Civic)

| | Today | Proposed |
|---|---|---|
| Card | one Magisterial card pays when a commission is fulfilled | New |
| Text | | Fulfilling a commission deals you a free Order hand. |

- **Part of the build:** a card that pays at the act.
- **Raises:** Order hands, and so Orders held. **Reads:** a commission fulfilled.
- **Fed by:** the two Magisterial commissions of band 1 and the four of band 2, the commissions of the seat's other deck, and the four generic ones. That is more than three raisers at or before its band.
- **Feeds:** the free hand can hold another commission, and a commission takes no chair. Each card taken raises the count for Commission: The Roll of the Senate (band 1: Goal: hold eight Orders. Reward: one more Wildcard chair.) (8 Orders), Commission: The Golden Bull (band 2: Goal: hold 12 Orders. Reward: a Doctrine offer.) (12) and Commission: The Theatre of the World (band 5: Goal: hold 20 Orders, seated or not. Reward: a bead, and a great person to call.) (20), and it grows The Encyclopedia (band 1: Starts at +4 science for your empire. Gains +4 science every time you gain an Order, complete a wonder or fulfil a commission.) twice: once for the commission and once for the Order.
- **Shape:** existing. A `windfallRider` on `commissionMet` (The Ovation uses the moment) with the grant `freeDraft` (The Unveiling (band 1: Completing a wonder deals you a free Order hand.) uses the grant). No live card uses the pair, so the build must check its describer line.
- **Floor:** a seat with one commission gains one hand, worth its price in culture (about 180 at the middle of the game). A seat with none gains nothing, and Magisterial alone deals six commissions by band 2.
- **Why a free hand and not a yield:** The Unveiling, The Symposium (band 2: Each time one of your great people acts, you are dealt a free Order hand.) and The New Code (band 3: Capturing a city deals you a free Order hand, at most once every ten turns.) already make "a deed deals a hand" the deck's signature. This card adds the one deed that every partner deck supplies. A Dominion pair, which the user wants full of commissions, feeds it most.
- **The name:** the cursus honorum was the ladder of Roman offices. A man who finished one office could stand for the next. The name is not used in `data/` or `docs/`.

**After the change:** the act has two Magisterial payers, and three in a Dominion pair. No rare bends the rule. **Complete enough.** If the user wants a rare later, the simple one is "your commissions pay their one-time rewards twice", and it needs a new shape.

#### Proposal 2. The council: the adoption of a government

**New card. The Oath of Office** (band 1, uncommon, Economic)

| | Today | Proposed |
|---|---|---|
| Card | no card pays when a government is adopted | New |
| Text | | Adopting a government grants your capital 60 production for each card you have seated. |

- **Part of the build:** a card that pays at the act.
- **Raises:** production in the capital, which is supply for wonders. **Reads:** seated cards, at the adoption.
- **Fed by:** every card that adds a chair, named in section 6. **Feeds:** Commission: The Wonder of the Age (band 3: Goal: put 1,500 production into wonders. Reward: 250 culture and one more Wildcard chair.) (1,500 production into wonders) and every wonder card.
- **Shape:** existing pieces. A `windfallRider` on `governmentAdopted`, with a production grant to the capital and the field `perSlottedOrder`. The sim reads the cards after it seats the council again, so the card counts the new council. No live card uses the moment or the field, so the build must check both.
- **Floor:** a card of band 1 sees three adoptions (at 10, 18 and 26 drafts). With full councils of 5, 8 and 11 chairs it pays 300, 480 and 660 production. Each is a large part of a wonder of its age. Between adoptions it pays nothing, so it is a card that a player seats before an adoption and may unseat after.
- **What it does to the count:** today the seated-card counters pay each turn and ask for nothing. This card asks the player to fill every chair before the adoption, and it makes an added chair worth 60 production on that day.
- **Another reading, if the user prefers it:** "Adopting a government deals you two free Order hands", to fill the new chairs at once. I prefer the production, because Proposal 1 is a free hand too.
- **The name** is not used in `data/` or `docs/`.
- **History of the moment:** The Sed Festival (band 2: On draft: gain a free great-person draft.) was built on this moment in batch MG7 and became a boon on draft in the pass of 2026-11-19. I found no ruling against the moment itself. If there is one, drop this proposal.

**After the change:** supply present, act present with one payer, object present, counters present, rules present. **Complete.**

#### What Magisterial gains from Devotion's Proposal 3

Change 3a (a prophet's holy site pays the cards that pay when a work is laid) makes The Landmark Bounds (band 1: Laying a great-person work claims every unowned hex beside it.) work for a seat that pairs Magisterial with Devotion. That seat buys prophets with faith, and every holy site is a great-person work for the 16 cards that read works.

#### Standing yields that Magisterial should keep as they are

- **The seated-card counters:** The Prytaneion (band 0: Each town gains +1 food for each card you have seated.), The Twelve Tables (band 0: Your capital gains +1 production and +1 culture for each card you have seated.), The Art Dealers (band 1: +3 gold for each card seated in your government.), The Boule (band 3: +3% science for each card you have seated.), The Prefects (band 2: +5% production for each Economic card you have seated.) and The Polemarch (band 0: Your units gain +2 strength for each Military card you have seated.). They are the deck's stacking bonuses, and they should stay for three reasons. The user wrote, ruled or approved each text. They are the floor that the deck design asks for while a seat gathers its combinations. And an act of seating cannot be added without a chore: a card that pays for each seating asks the player to move cards every turn, which is why The Changing Council (band 3: Each different Order you seat while this is active adds +2 production and +2 science in your capital. Seating the same Order again adds nothing. Orders are locked for two turns.) has a lock of two turns.
- **The cards on great-person works:** the six that pay by place, named in section 6. They are the model.
- **The counters of wonders:** The Keepers of Wonders (band 1: Each wonder you hold gives +2 happiness and +1 authority.), The Seven Sights (band 2: +3% culture and science for each wonder you hold.) and The Workshop at Olympia (band 1: +3 renown a turn for each wonder you hold.). A wonder is a large act, and the user shaped the first of them.
- **The culture building cards** and the two converters. They are the base of the culture engine, and the deck design names them as that.
- **The band 0 floor cards:** The Quarry Gangs (band 0: Quarries give +1 production and +1 culture.) and The Heralds (band 0: Founding a town grants 30 culture.). Early culture is scarce, and a seat has quarries and new towns before it has anything else.

### 8. How play changes in Magisterial

- **Commissions.** Today a commission is a card that the player takes if the goal is near. With The Cursus Honorum, each commission is also a hand of cards, so the player takes commissions early and plans the next few turns around their goals: one more wonder, a third work, six rerolls. On the map that means the player finishes the deed sooner than they otherwise would. When the deed is done, the hand arrives in the same turn, and it can hold the next goal. In a Dominion pair, the goals are deeds of the army, and each one feeds the council.
- **The council.** Today the player adopts a government when the offer comes, and fills the chairs after. With The Oath of Office, the turns before an adoption have a purpose. The player counts the drafts to the next government, drafts for the empty chair and not for the best card, and takes the commission or the charter building that adds a chair before the day. The player also queues a wonder in the capital for that turn, because 300 to 660 production lands there at once. The choice among the three governments now has one more term: the one with the most chairs pays most on the day.

## The new shapes that the proposals need

| Need | For | What exists | What is missing |
|---|---|---|---|
| A relic left pays the cards that pay when a faith building is finished | Devotion, change 1b | The `buildingCompletion` moment and its two readers | One call from `placeRelicAt`, and a ruling that a relic left counts as a building finished |
| A count of an empire's missions | The Daughter Houses | The list `missionSites` in `src/sim/religion.ts` | One member of `CountKind`, and its words |
| A prophet's holy site pays the cards that pay when a work is laid | Devotion, change 3a, and The Encaenia | `payWorkLaidRiders`, called for a great person's work and for a worker's build | One call from the prophet's planting, and a ruling, because it changes the reach of a live card |

The Chapter Houses, The Encaenia (after change 3a), The Cursus Honorum and The Oath of Office use shapes that exist. Each one uses a pair of fields that no live card uses together, so each needs a check of its describer line in the build.

## Questions for the user

1. **Relics.** Do you accept that The Chapter Houses counts relics with no limit? I recommend yes: each relic needs a Cathedral and an apostle's charge, so it is hard to assemble.
2. **A relic left counts as a faith building finished** (change 1b). I recommend yes. It makes The Painted Chapels (a free reroll) and The Consecration Feast (food and culture equal to ten times the town's population) pay at the act, with no new card.
3. **A prophet's holy site pays "when a work is laid"** (change 3a). I recommend yes. Today The Landmark Bounds (laying a great-person work claims every unowned hex beside it) does nothing for a holy site.
4. **Missions.** One card that pays for each mission, and no more for now. Is that the right size? If you want a second card later, the simple one is "your missions press at twice a town's strength", and it needs one new rule id.
5. **The Oath of Office.** Is there a ruling against cards that pay at the adoption of a government? The Sed Festival left that moment on 2026-11-19, and I did not find the reason.
6. **Rite cards: "keeping" or "starting".** Five standing yields pay while a town keeps a rite. I did not propose a change, because rites are a complete build. One example of the other form, for your view: The Naming Feasts (band 3, today: towns keeping a rite gain +1 food for each citizen) could read "A town that starts a rite gains a citizen". The shape exists. A town cannot start a rite while it keeps one, so there is no repeated action. Do you want proposals of that kind in a later pass?
7. **The Anteroom** (band 1: your capital gains +3 culture for each Order you hold but have not seated) still pays culture for a count of Orders. The ruling of 2026-12-03 took culture off The Encyclopedia (it now gains +4 science for each Order gained, wonder completed or commission fulfilled) and The Boule (+3% science for each seated card). Do you want the same here? I recommend that it stays: it is the one card that pays for the cards outside the council, which the deck design asks for.

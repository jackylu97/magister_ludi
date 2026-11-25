# Synergy pass, part B: five deck pairs (2026-11-25)

This is a design review. It changes no data, no code and no test. No test or bot game was run for it. Nothing here is built until the user rules on it.

The request is in `docs/flags.md`, section "Synergy pass across deck pairs, and Qin Shi Huang (2026-11-25)".

This part covers five pairs:

1. Expansionist + Commerce (leader: Pachacuti)
2. Expansionist + Devotion (leader: Jayavarman VII)
3. Expansionist + Scientific (leader: Nezahualcoyotl)
4. Expansionist + Magisterial (leader: Cyrus the Great)
5. Commerce + Devotion (leader: Mansa Musa)

All card text was read from `data/decks/*.json` on 2026-11-25. Rows with `retired: true` were ignored.

## Summary

### Ratings

| Pair | Rating | One-line reason |
|---|---|---|
| Expansionist + Commerce | **Strong** | They share roads, citizens, Granaries and hex bonuses. Food becomes gold, and gold becomes production. |
| Expansionist + Devotion | **Strong** | Expansionist raises spare authority, improved land and citizens. Devotion reads all three. This is the pair for "religion built on authority". |
| Expansionist + Scientific | **Strong** | They share public works, big towns, charters and unique improvements. |
| Expansionist + Magisterial | **Some** | They meet on the number of towns and on great-person works as land. Magisterial's core (Orders, rerolls, great people's acts, wonders) reads nothing that Expansionist raises. |
| Commerce + Devotion | **Some** | Both decks buy things, and five shared cards join them. But gold purchases and faith purchases are counted by different cards, and routes do not read followers. |

No pair of these five is thin. The two "some" pairs each get a theme below.

### The three strongest suggestions

1. **"Buy" means gold or faith (Commerce + Devotion).** Four Commerce cards count only gold purchases today. Let them count faith purchases too. One wording rule joins the two decks, and it removes a distinction that the player must remember. The ruling of 2026-11-24 on Bought and Paid For (+2% production and culture for each building bought with gold or faith) already goes this way. See pair 5, area A.
2. **A citizen spent is a sacrifice (Expansionist + Devotion).** The Martyrology (Devotion, Tier I: gains +2 faith and +2 culture each time one of your units dies in battle) also gains each time a town spends a citizen. Expansionist's levy cards then feed a Devotion grower. With the Doctrine Human Sacrifice (towns may levy every two turns), this is a new broken combo. See pair 2, area B.
3. **Unique improvements read charters (Expansionist + Scientific).** The Cadastre (Expansionist, Tier III: unique improvements gain +3 science) pays +1 science for each charter the seat holds. This pair holds more charters than any other pair, and each charter adds a unique improvement to pay. See pair 3, area A.

### Three facts that shape every pair

These were checked in the code and they matter for the counts below.

- **A shared card is dealt to every seat that holds either of its decks** (`src/sim/statecraft/draft.ts`, the test `home.some(...)`). So The Missi Dominici (shared by Dominion and Expansionist: each town gains +1 science and +1 culture for each point of spare authority) is in the pool of every Expansionist seat, not only the Dominion + Expansionist seat.
- **A caravan that carries a route lays a road under it** (`src/sim/arrival.ts`, `layRoadUnder`). So a domestic trade route joins towns to the capital by road. A route also puts a trading post in both of its end towns.
- **A great-person work is an improvement.** The card test `improved` passes on a hex with a work. So a card that pays "improved hexes" pays works too.

---

## Pair 1: Expansionist + Commerce

Leader: Pachacuti. His abilities: every city joined to the capital by road pays +1 happiness and +1 production; farms pay +1 gold for each mountain beside them.

### 1. What each deck raises and reads

| | Expansionist | Commerce |
|---|---|---|
| **Raises (quantities)** | towns founded, citizens, improved hexes, unique improvements, public works, hexes owned, towns joined by road, spare authority, food | gold each turn, the treasury, trade routes, trading posts, luxuries held, empires traded with, gold buildings, customs houses, great merchants |
| **Raises (moments)** | a town founded, a town grows, an improvement built, a public work finished, a citizen spent (a levy) | a purchase with gold, a hex bought, a deal made |
| **Reads (quantities)** | improved hexes, citizens, towns joined by road, public works, hexes owned, towns founded this game, mountains, spare authority | gold each turn, gold spent this game, luxuries, routes, trading posts, empires traded with, gold buildings, citizens (in four cards), Granaries, mines and quarries, water hexes |
| **Reads (moments)** | a town grows, a town founded, a levy, a public work finished | a purchase with gold, a hex bought |

### 2. Interactions today

**Rating: strong.**

- **Roads.** Domestic routes lay roads, and Expansionist pays towns joined by road:
  - The Road Towns (Expansionist, Tier I): joined towns gain +4 production.
  - Provincial Councils (Expansionist, Tier II): joined towns cost 1 less authority.
  - The Mansiones (Expansionist, Tier II): joined towns gain +2 culture for each public work.
  - The Imperial Roads (Expansionist, Tier III, rare): joined towns cost no authority.
  - The Mother City (Expansionist, Tier IV, rare): the capital gains +1 production and +1 culture for each citizen in joined towns.
  - Market Gardens (shared, Tier II): hexes with a road gain +1 gold.
  - Pachacuti pays the same count.
- **Food becomes gold, and gold becomes production.**
  - The Grain Merchants (shared, Tier II): towns gain gold equal to 20% of their food.
  - Financed Industry (Commerce, Tier I, rare): towns gain production equal to 20% of their gold.
  - Money at Work (Commerce, Tier IV, rare): every town gains +1 science for every 20 gold you make each turn.
  - Expansionist makes the most food of any deck, so this chain is long.
- **Citizens.** Four Commerce cards read citizens, and Expansionist raises them:
  - Market Day (Tier 0): the capital gains +1 gold for each citizen.
  - The Market Halls (Tier I): towns with a Market or a Lighthouse gain +1 food and +1 production for every three citizens.
  - The Grain Barges (Tier IV): domestic routes pay their destination +1 food and +1 production for every three citizens of their origin.
  - The Feitorias (Tier IV): each town with your trading post gives +1 science and +1 culture for every two of its citizens. A domestic route puts a post in your own towns.
- **Granaries.**
  - The Founders' Stores (shared, Tier I): towns you found start with a Granary.
  - The Grain Banks (Commerce, Tier I): cities with a Granary gain +3 gold.
  - The Horrea (Expansionist, Tier 0): each Granary gives +1 authority.
- **Hex bonuses doubled.** The Age of Improvement (Expansionist, Tier III, rare: the bonuses your Orders give to improved tiles are doubled) also doubles Commerce's hex cards: The Mineral Trade (mines and quarries gain +2 gold), The Emporia (improved luxury hexes gain +1 food and +1 production), The Dye Works (improved luxury hexes gain +2 culture) and The Bonded Warehouses (hexes on or beside a customs house gain +2 production and +2 gold).
- **Gold buys growth.** The Doctrine The Apoikia (your gold buys 100% more when buying settlers and workers) feeds The Founding Furrow (Expansionist, Tier 0: founding a town grants culture equal to five times your number of towns) and The Book of Settlements (Expansionist, Tier II: +3% production and gold for every town founded this game).
- **Trading posts cover the culture gap.** The Factors' Houses (Commerce, Tier II: each town holding your trading post, at home or abroad, gives +2 gold and +4 culture) pays for each of Expansionist's many towns that a route reaches.

**What is missing.** No Commerce card reads the moment "a town grows". No Expansionist card reads a purchase. The best citizen reader among the route cards (The Grain Barges) arrives in Tier IV, after Expansionist's strongest period.

### 3. Areas where the decks could interact

**Area A. Shared moment: a town grows.** Expansionist makes this moment more often than any deck. Commerce does not read it.

| Card | Today | Proposed |
|---|---|---|
| The Grain Banks (Commerce, Tier I, uncommon) | Cities with a Granary gain +3 gold. | When a town with a Granary grows, gain gold equal to three times its new size. |

- Raisers in the pool: The Seven Fat Years (on draft, each town gains a citizen, so every Granary town pays at once), The Patient Harvest (towns keep 30% of their food when they grow), The Founders' Stores (new towns start with a Granary), the Doctrine Synoecism (towns of six or more citizens grow 30% faster).
- The gold then feeds Financed Industry, The Strongbox (gains +1 science and +1 culture each time you buy something with gold) and every purchase.
- Shape: a payout on the `growth` moment exists (Plenty uses it). The Granary condition on it may be a small extension.

**Area B. Shared quantity: citizens along a domestic route.** Move one card earlier. Change no text.

| Card | Today | Proposed |
|---|---|---|
| The Grain Barges (Commerce, uncommon) | Tier IV. Your domestic trade routes pay their destination +1 food and +1 production for every three citizens of their origin. | The same text, in Tier III. |

- Reason: Expansionist is strongest in the middle game. A card that reads its big towns should arrive then. The skill's audit found that most scaling readers sat in Tier IV, too late to build around.
- It then sits beside The Return Leg (Commerce, Tier III, rare: a domestic route also pays its origin everything it pays its destination). A big town and a small town on one route feed each other. This adds to the full route stack, which the user kept as a broken combo.

**Area C. Shared moment: a hex claimed.** This touches a card ruled on 2026-11-24, so it is an option for the user and not a recommendation to build.

| Card | Today | Proposed (option) |
|---|---|---|
| Land Speculation (Commerce, Tier 0, uncommon) | Buying a hex grants 6 culture. (The number 6 is the user's ruling of 2026-11-24.) | Claiming a hex by purchase, by an outpost or by founding a town grants 3 culture. |

- Raisers: The Staked Claims (Expansionist, Tier I, rare: each town you found claims every unowned hex within two hexes), Outposts (Expansionist charter, Tier I: an outpost claims its hex and the ring around it), the Doctrine The Laurion Leases (your gold buys 300% more when buying a hex with a resource).
- A town founded with The Staked Claims could claim up to 18 hexes, which is 54 culture in the early game. That is a broken combo. If the user does not want it, keep the card as ruled.
- Shape: the count `hexClaimed` exists. Border growth must be left out of it, or the card pays every turn.

### 4. Theme

The pair is not thin. Its theme is already clear: **the grain supply and the market town**. One region's food feeds another region's towns along roads, and the fairs where routes meet grow rich. Song China and the Grand Canal are the model. The cards that carry it: The Grain Merchants, The Grain Banks, The Grain Barges, The Road Towns, Market Gardens, and the Doctrine The Grand Canal (each domestic route carries half of its origin's surplus food to its destination).

---

## Pair 2: Expansionist + Devotion

Leader: Jayavarman VII. His abilities: freshwater farms gain +1 food and +1 faith for each public work in their city; +1 culture and +1 faith for every four citizens in the empire.

### 1. What each deck raises and reads

| | Expansionist | Devotion |
|---|---|---|
| **Raises (quantities)** | towns founded, citizens, improved hexes, unique improvements, public works, hexes owned, towns joined by road, spare authority | faith each turn, faith spent this game, towns keeping a rite, devout towns, towns in the world that follow, faith buildings, holy sites, gods and beliefs held |
| **Raises (moments)** | a town founded, a town grows, an improvement built, a citizen spent | a rite started, a purchase with faith, a foreign town converted, a unit of yours dies |
| **Reads (quantities)** | improved hexes, citizens, public works, towns joined by road, hexes owned, spare authority | faith each turn, faith spent, towns keeping a rite, devout towns, followers in the world, faith buildings, holy sites, spare authority (four cards), citizens (six cards), improved hexes (two cards), pastures, camps and plantations |
| **Reads (moments)** | a town grows, a town founded, a levy | a rite started, a purchase with faith, a conversion, a death |

### 2. Interactions today

**Rating: strong.** This is the best pair for the play the user likes, where religion is built on authority.

- **Spare authority.** Expansionist is the deck that raises it. Devotion is the deck that reads it.
  - Raisers (Expansionist): The Horrea (each Granary gives +1 authority), The Local Census (a town working four improved tiles costs 1 less authority), Provincial Councils (joined towns cost 1 less authority), The Imperial Roads (joined towns cost no authority), the Doctrine Empire Without End (+1 authority for each town you hold).
  - Raisers (Devotion): The Caliphate (Tier III, rare: devout towns cost 1 authority), and two beliefs: Ancestor Worship (+3 authority, and the bonus for spare authority also raises faith) and Inquisition (+1 authority for every two devout towns).
  - Readers (Devotion): The Patriarchate (Tier II: the holy city gains +2 production and +2 science for each point), The Two Swords (Tier III: +1 happiness for every two points), The Commander of the Faithful (Tier IV: +3 faith and +3 culture for each point), Commission: The Anointing (goal: hold 10 spare authority; reward: every town keeps a rite that the capital starts).
  - Readers (Expansionist side): The Sovereign Writ (Tier III, rare: the bonus for spare authority has no ceiling) and The Missi Dominici (shared, Tier II: each town gains +1 science and +1 culture for each point).
- **Improved land pays faith.**
  - The Ambarvalia (shared, Tier 0): each town gains +1 faith for every two improved tiles.
  - The Hallowed Ground (Devotion, Tier I): towns keeping a rite gain +1 faith on each improved hex. The Age of Improvement (Expansionist, Tier III, rare: Order bonuses on improved tiles are doubled) doubles it.
  - Temple Estates (Devotion, Tier II): a holy site gains +2 food and +2 production for each improved hex beside it.
- **Big towns under a rite.** Devotion has six cards that read citizens. Examples: The Naming Feasts (Tier III: towns keeping a rite gain +1 food for each citizen), The Psalter (Tier III: each rite a town starts grants science and culture equal to five times its population), The Deaconries (Tier II: devout towns gain +1 happiness for every four citizens), The Royal Cult (Tier 0: the capital gains +1 faith for each citizen).
- **Faith settles the land.** The Hearth Fire (shared, Tier I: towns you found start with a Shrine) opens Consecrated Labor (Devotion, Tier I: towns with a Shrine may buy settlers and workers with faith). Each new town then pays The Founding Furrow (Expansionist, Tier 0: culture equal to five times your towns).
- **Unique improvements.** Devotion's charters add two: the stone circle (The Megaliths, Tier 0) and the cliff monastery (The Cliff Monasteries, Tier II). Both count for The Cadastre (Expansionist, Tier III: unique improvements gain +3 science) and for Commission: The Reclaimed Lands (Expansionist, Tier II: build 8 unique improvements; they then gain +1 food and +1 production).
- **Public works.** The Temple Baths (shared, Tier II): each public work gives its town +2 faith and +1 happiness. Jayavarman reads the same count.
- **The levy and the rite already meet once.** The Doctrine Human Sacrifice (Expansionist, Tier II): towns may levy every two turns, and the capital may levy a citizen to perform a rite across the empire.
- **Beliefs that read Expansionist's quantities:** Harvest Blessing (+1 food on every farm worked by a town that follows), Common Table (a town that follows keeps a quarter of its food when it grows), Feast Days (+1 faith for every two citizens while the town keeps a rite), The Hermits (desert and tundra hexes gain +1 food and +1 faith; it pairs with The Hard Country, which gives worked desert and tundra +1 food and +1 production).

**What is missing.** Devotion's spare-authority readers start at Tier II. The user's note of 2026-11-24 says there is little spare-authority support by age 2, and that Devotion needs pay-offs for authority, not more supply. Devotion reads no levy and no growth. One card that reads founding arrives after most towns are founded.

### 3. Areas where the decks could interact

**Area A. Shared quantity: spare authority, read early.** Give Devotion one reader in Tier 0. It is a pay-off, not supply, so it follows the user's note.

| Card | Today | Proposed |
|---|---|---|
| The Calling (Devotion, Tier 0, common) | Your capital gains +3 faith. | Your capital gains +3 faith, and +1 faith more for each point of spare authority. |

- Raisers at or before its tier: The Horrea, The Local Census, the Doctrines The Commanderies (each town costs 1 less authority) and The Highland Clans (towns on hills cost 1 less authority), the god Ancestor Worship.
- The floor stays at +3 faith, which is the card today. The ceiling comes late, with The Imperial Roads.
- Shape: a count of spare authority paid to the capital. The Nomarchs (Magisterial, Tier I: the capital gains +1 culture for each point of spare authority) uses it.

**Area B. Shared moment: a citizen spent.** A levy is a sacrifice. Let Devotion's death grower read it.

| Card | Today | Proposed |
|---|---|---|
| The Martyrology (Devotion, Tier I, uncommon) | Gains +2 faith and +2 culture each time one of your units dies in battle. | Gains +2 faith and +2 culture each time one of your units dies in battle or one of your towns spends a citizen. |

- Raisers: Levy of the Land (Expansionist, Tier I: a town may spend a citizen for production, once every five turns), The Muster of the Fields (shared with Dominion, Tier I: towns of 5 or more citizens may spend a citizen to raise a melee unit), The Colonists (Expansionist, Tier II: towns of six citizens may spend a citizen to raise a settler), The General Levy (Expansionist, Tier III: towns may spend a citizen to raise a melee unit), The Corvée (Expansionist, Tier IV: towns may levy a citizen toward the Magnum Opus).
- **A new broken combo.** With the Doctrine Human Sacrifice, every town levies every two turns. With The Mit'a (Expansionist, Tier III: a citizen spent on a levy returns twenty turns later), the citizens come back. The levy loop is a combo the user kept on 2026-11-24. This proposal adds a reader to it and changes none of its cards.
- Shape: **a small extension.** The payout moment `levy` exists. A running count of levies for a grower does not, and must be added.

**Area C. Shared moment: a town founded.** Move one card earlier. Change no text.

| Card | Today | Proposed |
|---|---|---|
| The Parishes (Devotion, common) | Tier II. Each town you found starts out devout. | The same text, in Tier I. |

- Reason: Tier II opens at about turn 72. An Expansionist seat founds most of its towns before that. A pay-off must be reachable in the tier where it is dealt.
- In Tier I it sits beside The Hearth Fire (new towns start with a Shrine) and The Land Hunger (Expansionist, Tier I: towns build settlers 50% faster). A new town is then devout on its first turn, and counts at once for The Deaconries, for the belief Inquisition and for Commission: The State Church (goal: hold six towns, all devout).

**A combo to check, not a change.** The Doctrine Human Sacrifice lets the capital perform a rite across the empire. If each town counts as starting that rite, The Psalter pays science and culture equal to five times the population of every town, every two turns. The Rogations (Devotion, Tier I: gains +1 faith and +1 culture each time a town starts a rite) would grow by one for each town each time. The user may want this as a broken combo. The build should confirm which reading the game uses.

### 4. Theme

The pair is not thin. Its theme is **the temple estate and the god-king's public works**: Egypt's temples owned fields and granaries, and Angkor's kings built reservoirs and hospitals as acts of faith. The cards that carry it: Temple Estates, The Temple Baths, The Ambarvalia, The Tithe Barns (Devotion, Tier 0: cities with a Granary gain +1 faith and +1 production), The Horrea, and the three changes above.

---

## Pair 3: Expansionist + Scientific

Leader: Nezahualcoyotl. His abilities: in cities with an Aqueduct, farms give +1 science and +1 production; +1 culture for every two citizens in the capital.

### 1. What each deck raises and reads

| | Expansionist | Scientific |
|---|---|---|
| **Raises (quantities)** | towns founded, citizens, improved hexes, unique improvements, public works, hexes owned, towns joined by road, spare authority, happiness, charters held (eight) | technologies known, charters held (about twelve), science buildings, empire buildings, Academies, great scholars gained, big towns, spare happiness |
| **Raises (moments)** | a town founded, a town grows, an improvement built, a public work finished, a levy | a technology finished, a building finished, an age entered, a great scholar gained |
| **Reads (quantities)** | improved hexes, citizens, big towns (10 and 15 citizens), public works, mines and quarries, mountains, unique improvements, empire buildings (one card) | big towns (8, 12 and 15 citizens), Libraries, public works (one card), empire buildings, Academies, charters held (three cards), mines and quarries, farms (one building), spare happiness |
| **Reads (moments)** | a town grows, a size record, a levy, a public work finished | a technology finished, a building finished, a size record, an age entered |

### 2. Interactions today

**Rating: strong.** `docs/decks/deck-design.md` calls this the pair that covers a gap most directly, and the live cards agree.

- **Charters.** Scientific's three charter counters read charters from any deck (ruled 2026-11-24). Expansionist holds eight charters of its own, and two shared ones (The Hillforts and The Herbalists' Charter).
  - The Great Archive (from The Archivists' Charter, Tier II): +5 science for each charter you hold.
  - The Alchemists' Charter (Tier III): the warrior line gains +1 strength for each charter you hold.
  - The Great Catalogue (Tier IV): +10% production toward the Magnum Opus for each charter you hold, with no cap.
  - The Charter Rolls (Tier I): your drafts contain an additional charter if one is available.
- **Public works.** The Curators of Works (Scientific, Tier 0: public works give +1 science and +1 happiness), The Thermae (Expansionist, Tier II: each public work gives its town +2 science), The Water Boards (Expansionist, Tier III: public works yield twice as much). The Surveyors' Charter (Scientific, Tier I) lets you build the Aqueduct early and dig qanats, which give fresh water for The Watercourses (Expansionist, Tier II: irrigated farms gain +2 production).
- **Big towns.** The Megalopolis (Expansionist, Tier III, rare: each town gains +2 science and +2 production for each citizen above ten), The Queen of Cities (Scientific, Tier III, rare: towns of at least 15 citizens produce 50% more food and production), The Round City (Scientific, Tier II: +1% production and culture for each citizen in the capital), The Astronomical Diaries (Scientific, Tier I: gains +1 science and +1 culture each time a town grows past eight citizens), The Grain Census (Expansionist, Tier I: gains +1 production and +1 gold each time a town grows past its largest size).
- **Spare happiness.** The Garden of Epicurus (Scientific, Tier III, rare: the bonus from spare happiness has no upper limit) is fed by The Grain Dole (Expansionist, Tier II: towns of 10 or more citizens gain +4 happiness), The Waterworks (Expansionist, Tier II: Aqueducts give +3 happiness), the Doctrine The Curator of Waters (public works give +2 happiness) and The Reading Rooms (Scientific, Tier I: towns with a Library gain +1 happiness for every five citizens).
- **Libraries in new towns.** The Founders' Schools (shared, Tier I: towns you found start with a Library) feeds The Almanac (Scientific, Tier I: Libraries give +2 production), The Scribes' Hall (Scientific, Tier I: Libraries give +2 science) and The Humanists (Scientific, Tier III: towns with a Library gain culture equal to a quarter of their science).
- **Empire buildings.** The Capitolia (Expansionist, Tier III: each empire building gives each town +1 culture) multiplies Scientific's empire buildings by Expansionist's number of towns. The Second Seat (Scientific, Tier III, rare: you may build a second copy of all empire buildings) doubles it.
- **A levy pays science.** The Terraces of Moray (Expansionist, Tier II: a levy also grants science equal to half its production) turns the levy loop into research. The Journeymen (Scientific, Tier III: completing a technology grants each town production equal to three times its population) then pays every town.
- **Mines and quarries.** The Smelters' Charter (Scientific, Tier 0: a smelter gains production and science for each mine or quarry beside it), The Highlands (Expansionist, Tier II: mines and quarries on hills gain +2 science and +1 production), The Assay (shared, Tier I: hexes with a strategic resource gain +2 science).

**What is missing.** No Expansionist card reads charters, though the seat holds about twenty. Before Tier III, the moment "a technology finished" pays only the capital. One Scientific card is dead in a wide seat.

### 3. Areas where the decks could interact

**Area A. Shared quantity: charters held.** Give Expansionist one reader.

| Card | Today | Proposed |
|---|---|---|
| The Cadastre (Expansionist, Tier III, uncommon) | Unique improvements gain +3 science. | Unique improvements gain +1 science for each charter you hold. |

- Raisers: every charter in the pool. Each Expansionist charter both raises the count and adds a unique improvement to pay. Scientific's charters add the smelter, the qanat and the Physic Garden.
- A seat with six charters pays +6 science on each unique improvement. The card has no cap.
- **A broken combo.** The Age of Improvement (Expansionist, Tier III, rare) doubles it. The Keeps (Expansionist charter, Tier IV, rare: a Keep gains the yields of every tile around it) collects it again.
- Shape: the count of charters exists (the Great Archive). A count used as a hex bonus may be a small extension.

**Area B. Shared moment: a technology finished, paid to every town.**

| Card | Today | Proposed |
|---|---|---|
| The Royal Workshops (Scientific, Tier 0, common) | Completing a technology grants 15 production in your capital. | Completing a technology grants 5 production in each of your towns. |

- With three towns the card pays the same as today. With eight towns it pays 40.
- Raisers of the moment: The Terraces of Moray (a levy grants science), The Founders' Schools, The Translation Movement (Scientific, Tier II: technologies of an earlier age cost a third less research).
- It is the early form of The Journeymen. A seat that leans wide has a reason to keep researching.
- A Scientific seat with few towns gets less from it. That is a real cost: Scientific's partner in other pairs may hold three or four towns. If the user wants no loss there, use "5 production in each town, and 15 in your capital".
- Shape: exists (The Journeymen pays each town on the same moment).

**Area C. Shared quantity: big towns, in place of a town limit.**

| Card | Today | Proposed |
|---|---|---|
| The Free Cities (Scientific, Tier I, uncommon) | While you hold at most five towns, your towns build buildings and wonders 20% faster. | Your towns of eight or more citizens build buildings and wonders 20% faster. |

- Today the card is dead in most Expansionist seats, which hold more than five towns by Tier II. The skill warns about conflicting plans that make cards dead.
- The new condition reads citizens, which both decks raise. It matches the size that The Astronomical Diaries uses.
- This changes how the card shows Scientific's cost ("few cities"). The user may prefer to keep the town limit for that reason. The decision is the user's.
- Shape: exists (a town-size condition, as on The Queen of Cities).

### 4. Theme

The pair is not thin. Its theme is **the engineers and the surveyors**: Egypt measured its fields again after each flood, and Persia dug qanats to water dry land. The cards that carry it: The Surveyors' Charter, The Rope Stretchers (Expansionist, Tier 0: each town gains +1 science for every three improved tiles), The Curators of Works, The Thermae, The Cadastre and the charter counters.

---

## Pair 4: Expansionist + Magisterial

Leader: Cyrus the Great. His abilities: cities joined to the capital by road gain +1 happiness and +1 culture for each Order in a Civic or Wildcard chair; cities you found start with a Worker.

### 1. What each deck raises and reads

| | Expansionist | Magisterial |
|---|---|---|
| **Raises (quantities)** | towns founded, citizens, improved hexes, public works, hexes owned, towns joined by road, spare authority, great engineers (a little) | Orders held, cards seated, chairs, Doctrines held, wonders held, great people gained, great-person works, culture, renown |
| **Raises (moments)** | a town founded, a town grows, an improvement built, a public work finished, a levy | an Order gained, a reroll, a wonder finished, a great person gained, a great person acts |
| **Reads (quantities)** | improved hexes, citizens, public works, towns joined by road, hexes owned, spare authority, manufactories (two cards) | Orders held, cards seated, wonders held, great-person works, works beside works, culture, culture buildings, spare authority (one card), quarries (one card) |
| **Reads (moments)** | a town grows, a town founded, a levy | a wonder finished, a great person gained or acting, an Order gained, a reroll, a town founded (one card) |

### 2. Interactions today

**Rating: some.**

- **Per-town cards scale with the number of towns.** These Magisterial cards pay each town, so a wide empire multiplies them:
  - The Prytaneion (Tier 0): each town gains +1 food for each card you have seated.
  - The Doctrine The Periclean Works: each wonder you hold gives +2 production in every town.
  - The Doctrine The Barmakids: each great person you have gained gives every town +1 food and +1 production.
  - The Doctrine The Magnaura: each town gains +2 science for each Civic card you have seated.
- **Founding pays culture twice.** The Heralds (Magisterial, Tier 0: founding a town grants 30 culture) and The Founding Furrow (Expansionist, Tier 0: culture equal to five times your towns). Culture buys drafts, and drafts raise Orders held for The Twelve Tables (Magisterial, Tier 0, rare: the capital gains +2 production and +2 culture for each Order you hold).
- **Monuments and gardens (three shared cards).** Garden Cities (Tier I: towns with a Monument gain +1 culture for every three improved tiles they work), Garden Provinces (Tier II: connected cities with a Monument gain +3 food and +3 culture), The Sculpted Landscape (Tier III: farms beside a great-person work gain +2 food and +2 culture). The Doctrine The Planted Towns (Expansionist: towns you found start with four citizens and a Monument) feeds all three and The Working Court (Magisterial, Tier I, rare: towns with a Monument gain production equal to 30% of their culture).
- **A wonder levy is a levy.** The Friends of Khufu (Magisterial, Tier I: a town building a wonder may spend a citizen for production equal to 25% of the wonder's cost) uses the same levy effect as Expansionist's cards. So The Terraces of Moray (a levy also grants science equal to half its production), Seasonal Levies (Expansionist, Tier III: after a levy the town gains +60% food for ten turns) and The Mit'a (the citizen returns twenty turns later) all apply to it.
- **Works as land.** The Landmark Bounds (Magisterial, Tier I: laying a great-person work claims every unowned hex beside it) raises hexes owned for The Quitrents (Expansionist, Tier III: +1 gold for every two hexes you own). The Age of Improvement (Expansionist, Tier III, rare) doubles The Masters' Domain (Magisterial, Tier III: worked great-person works give +6 food and +6 production), because a work is an improved hex. The Divine Proportion (Magisterial, Tier III, rare: the bonuses your cards give great-person works are doubled) may double it again. The build should confirm whether the two stack.
- **Spare authority.** The Nomarchs (Magisterial, Tier I: +2 authority, and the capital gains +1 culture for each point of spare authority) reads what Expansionist raises. The Sovereign Writ and The Missi Dominici are in the same pool.
- **Manufactories.** The Engineers' Yards (Expansionist, Tier III: improvements beside a manufactory gain +4 production) and the Doctrine The Builder Kings (+25% production toward wonders, and manufactories gain +2 production for each wonder in their town).

**What is missing.** Magisterial reads no citizens, no public works and no improved hexes of its own. Expansionist reads no Orders, no wonders held and no great people. Expansionist's one great-person card, A Court of Engineers (Tier III: +50% renown, but great-person offers contain only great engineers), works against The Hall of Heroes (Magisterial, Tier II: units gain +2 strength for each family of great person you have gained).

### 3. Areas where the decks could interact

**Area A. Shared quantity: improved hexes beside a great-person work.** Magisterial supplies works of every family. Expansionist supplies the improved land around them.

| Card | Today | Proposed |
|---|---|---|
| The Engineers' Yards (Expansionist, Tier III, common) | Improvements beside a manufactory gain +4 production. | Improvements beside a great-person work gain +4 production. |

- Today the card needs great engineers, and the pair has little engineer renown. After the change it reads every work that Magisterial's free drafts bring: The Wandering Muse (Tier I: on draft, a free great-person draft), The Sed Festival (Tier II: the same) and The Nine Jewels (Tier IV, rare: two free drafts).
- It joins The Sculpted Landscape (farms beside a work gain +2 food and +2 culture) and the Doctrine The Peregrini (works give +1 food and +1 production to every hex beside them). The Age of Improvement doubles it.
- In other Expansionist pairs it reads holy sites, Academies and customs houses in the same way.
- Shape: exists (The Sculpted Landscape uses the test "beside a great-person work").

**Area B. Shared quantity: public works, built with the culture buildings.**

| Card | Today | Proposed |
|---|---|---|
| The Cornerstone (Magisterial, Tier 0, common) | Towns build wonders and culture buildings 25% faster. | Towns build wonders, culture buildings and public works 25% faster. |

- It becomes supply for Expansionist's public-work cards: The Aediles (Tier I: gains +1 production and +1 culture each time you finish a public work), The Mansiones (Tier II: joined towns gain +2 culture for each public work), Commission: Bread and Water (Tier II: hold 12 public works; each then gives its town +1 food and +1 production).
- The Mansiones turns public works into culture, which is Magisterial's currency. So the chain is: build public works faster, gain culture, draft more often.
- Shape: exists (a production percentage toward a list of building kinds).

**Area C. Shared moment: a citizen spent on a monument.** No text changes. Two things to confirm and one move to consider.

- Confirm that the levy from The Friends of Khufu fires the same moment as the other levies. The data says it does. Then the cards in the pool already make a build: The Friends of Khufu, The Terraces of Moray, The Mit'a and the Doctrine Human Sacrifice (towns may levy every two turns).
- If area B of pair 2 is adopted, The Martyrology would read this levy too.

| Card | Today | Proposed (option) |
|---|---|---|
| The Corvée (Expansionist, uncommon) | Tier IV. Your towns may levy a citizen toward the Magnum Opus. | Tier III. Your towns may levy a citizen toward a wonder or the Magnum Opus. |

- This gives the levy build a wonder card that does not depend on drafting The Friends of Khufu. The skill asks that no theme depends on one card.
- The Corvée is part of the levy loop that the user kept on 2026-11-24. This option widens it and moves it. It does not weaken the loop.

### 4. A theme to unify the pair: the paradise garden and the king's works

The Achaemenid kings built walled gardens (the Persian word gives English "paradise") and palaces with labour owed by their subjects, and joined their provinces with the Royal Road. The Mughal *charbagh* continued the form: a monument at the centre, with ordered gardens and water around it. Cyrus is already the pair's leader.

In game terms: **a great-person work or a wonder is the centre, and the improved land, public works and citizens around it make it richer.** The cards that would carry it:

| Card | What it does | Role in the theme |
|---|---|---|
| The Landmark Bounds (Magisterial, Tier I) | Laying a great-person work claims every unowned hex beside it. | Supply: land for the garden. |
| The Friends of Khufu (Magisterial, Tier I) | A town building a wonder may spend a citizen for 25% of the wonder's cost. | Act: labour for the monument. |
| Garden Cities (shared, Tier I) | Towns with a Monument gain +1 culture for every three improved tiles they work. | Widen: improved land pays culture. |
| The Sculpted Landscape (shared, Tier III) | Farms beside a great-person work gain +2 food and +2 culture. | Widen. |
| The Engineers' Yards, as proposed (Expansionist, Tier III) | Improvements beside a great-person work gain +4 production. | Widen. |
| The Cornerstone, as proposed (Magisterial, Tier 0) | Wonders, culture buildings and public works are built 25% faster. | Supply. |
| Commission: The Paradise Garden (Magisterial, Tier III, rare) | Goal: one town works three great-person works. Reward: each work gives +2 of its own yield for each other work in its town. (Ruled 2026-11-24; no change.) | The capstone. |
| The Age of Improvement (Expansionist, Tier III, rare) | The bonuses your Orders give to improved tiles are doubled. | Multiply. |

---

## Pair 5: Commerce + Devotion

Leader: Mansa Musa. His abilities: +2 gold on mines and camps, and +1 gold on every desert hex worked; trade routes that begin or end at a city holding a holy site pay +2 gold and +2 faith.

### 1. What each deck raises and reads

| | Commerce | Devotion |
|---|---|---|
| **Raises (quantities)** | gold each turn, the treasury, gold spent this game, trade routes, trading posts, luxuries held, empires traded with, gold buildings, customs houses, spare authority (one card) | faith each turn, faith spent this game, towns keeping a rite, devout towns, followers in the world, faith buildings, holy sites, gods and beliefs held |
| **Raises (moments)** | a purchase with gold, a hex bought | a purchase with faith, a rite started, a foreign town converted |
| **Reads (quantities)** | gold each turn, gold spent, buildings bought (with gold or faith), luxuries, routes, trading posts, empires traded with, gold buildings, citizens | faith each turn, faith spent, buildings bought with faith, rites, devout towns, followers in the world, faith buildings, holy sites, spare authority, plantations, camps and pastures |
| **Reads (moments)** | a purchase with gold (five cards) | a purchase with faith (four cards), a rite started, a conversion |

### 2. Interactions today

**Rating: some.** `docs/decks/deck-design.md` marks this pair as the first to check in play, because neither deck makes production.

- **Five shared cards.**
  - The Merchant Shrines (Tier 0): towns working an improved luxury gain +2 faith.
  - The Incense Road (Tier I): +2 faith for each different luxury you hold.
  - The Votive Accounts (Tier I): starts at +2 culture and +2 faith, and gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20.
  - Pilgrim Markets (Tier II): trade routes to or from a town with a Holy Site gain +3 gold and +3 faith.
  - The Tithe (Tier II, rare): towns with a Temple gain gold equal to 25% of their faith.
- **Faith becomes gold, and gold becomes production and science.** The Tithe feeds Financed Industry (Commerce, Tier I, rare: towns gain production equal to 20% of their gold), Money at Work (Commerce, Tier IV, rare: every town gains +1 science for every 20 gold you make each turn) and The Stipendium (Commerce, Tier III: units gain +1 strength for every 50 gold you make each turn). The Votive Gifts (Devotion, Tier I: towns keeping a rite gain production equal to half their faith) covers production from the other side.
- **Buildings bought.** Bought and Paid For (Commerce, Tier IV, rare: +2% production and culture for each building bought with gold or faith) and The Offered Stones (Devotion, Tier III: +4 culture for each building bought with faith) read the same purchases.
- **Luxury land.** Lay Offerings (Devotion, Tier 0: pastures, camps and plantations gain +1 faith and +1 food) puts faith on plantations. The Latifundia (Commerce, Tier III: improved luxury hexes pay twice their yields) doubles it.
- **Authority.** The Market Writ (Commerce, Tier I: +1 authority and +1 happiness for every two Markets) raises spare authority for Devotion's readers: The Patriarchate (the holy city gains +2 production and +2 science for each point), The Two Swords (+1 happiness for every two points) and The Commander of the Faithful (+3 faith and +3 culture for each point).
- **Routes carry religion, through one belief.** The Long Road (enhancer belief: your trade routes press your religion at both ends) is the only link between routes and conversion.
- **Peace.** The Doctrine Canossa (Devotion: you and an empire whose capital follows your religion cannot declare war on each other) protects the Doctrine The Peace of Lodi (Commerce: at peace, your trade routes pay 50% more).
- **The Magnum Opus.** Both decks pour a currency into it: the Doctrine The Opera del Duomo (gold poured into the Opus buys twice as many hammers) and The Last Offering (Devotion, Tier IV: in your holy city, faith poured into the Opus buys 50% more production).

**What is missing.** The two decks do the same act (buying) and count it apart. Routes and followers are both counts of foreign towns reached, and no card joins them. Two shared cards do the same job (luxuries pay faith).

### 3. Areas where the decks could interact

**Area A. Shared moment: a purchase, with gold or with faith.** One rule: where a card says "buy", it counts gold and faith alike, unless the card names one of them for a reason. The Votive Accounts and Bought and Paid For already work this way.

| Card | Today | Proposed |
|---|---|---|
| The Strongbox (Commerce, Tier I, uncommon) | Gains +1 science and +1 culture each time you buy something with gold, up to +15. | Gains +1 science and +1 culture each time you buy something with gold or faith, up to +15. |
| Civic Receipts (Commerce, Tier I, uncommon) | Buying a building grants culture equal to 25% of the gold paid. | Buying a building grants culture equal to 25% of the gold or faith paid. |
| The Endowment (Commerce, Tier III, common) | Buying a building grants science equal to 25% of the gold paid. | Buying a building grants science equal to 25% of the gold or faith paid. |
| A Guild Commission (Commerce, Tier III, uncommon) | Goal: buy five buildings with gold. Reward: a free great-person draft. | Goal: buy five buildings with gold or faith. Reward: a free great-person draft. |

- Raisers on the Devotion side: The Gifts of the Faithful (Tier I: towns with a Shrine may buy culture and faith buildings with faith), Consecrated Labor (Tier I: towns with a Shrine may buy settlers and workers with faith), The Offering Chests (Tier II, rare: your faith buys 25% more), the belief The Alms Box (a town that follows may buy food and production buildings with faith).
- **A combo to confirm.** The Double Entry (Commerce, Tier III, rare: cards that pay when you buy something pay twice) should also double Devotion's purchase cards: The Pilgrim Staff (Tier I: spending faith grants culture equal to a fourth of it), The Fabric Fund (Tier III: buying a building with faith grants its town production equal to a quarter of the faith paid) and The Consecration Feast (Tier III: finishing or buying a faith building grants its town food and culture equal to ten times its population). The data reads a list named `purchaseOrders`. The build should confirm that the three are on it. If they are, a faith purchase of one Cathedral pays culture, production, food, science and a count on four growers, all twice. That is a broken combo worth keeping.
- The Strongbox is part of "the treasury" group that the user kept on 2026-11-24. This proposal widens what it counts and does not change its size.
- The two twins stay apart: Names in Stone (Commerce, Tier II, rare: +1% science and culture for every 200 gold spent buying this game) and The Book of Life (Devotion, Tier II: +1% science and culture for every 150 faith spent this game). A seat that holds both is paid for each currency.
- Shape: exists. The counts `goldPurchase` and `faithPurchase` are both in the data, and The Votive Accounts already adds them.

**Area B. Shared quantity: towns that follow your religion, read by routes.**

| Card | Today | Proposed |
|---|---|---|
| Pilgrim Markets (shared, Tier II, uncommon) | Trade routes to or from a town with a Holy Site gain +3 gold and +3 faith. | Trade routes to or from a town that follows your religion gain +3 gold and +3 faith. |

- Today the card needs holy sites, and a seat holds few of them. Mansa Musa already pays routes at a holy site, so the card and the leader do the same job.
- After the change, each conversion raises route pay. With the belief The Long Road, a route presses its far end, the town converts, and the route pays more. Raisers: Commission: The Mission (Devotion, Tier II: convert two foreign towns for an Apostle and 300 culture), Pentecost (Devotion, Tier II, rare: when a foreign town turns, your religion presses every town within four hexes of it), The Parishes (each town you found starts devout, for domestic routes).
- It adds to the full route stack, which the user kept as a broken combo.
- The review of 2026-11-23 proposed a new text for Mission Houses (Devotion, Tier II: today, your proclamations reach 50% farther and are 50% more effective in foreign towns; proposed, "Gains +3 gold and +3 culture each time a foreign town turns to your religion"). The user has not confirmed it. It would fit this area well. This document does not decide it.
- Shape: a route condition on the faith of an end town. The condition "follows the owner's religion" exists for towns (The Caliphate uses it). Its use on a route end may be a small extension.

**Area C. Shared quantity: gold buildings and faith buildings.** Each deck has cards that read its own building family. A mirror card makes each family pay the other deck's currency.

| Card | Today | Proposed |
|---|---|---|
| The Merchant Shrines (shared, Tier 0, common) | Towns working an improved luxury gain +2 faith. | Gold buildings give +1 faith. Faith buildings give +1 gold. |

- Reason: The Incense Road (+2 faith for each different luxury you hold) already makes luxuries pay faith. Two cards with the same job should be merged, or one should change what it reads.
- The model is The Monastery Libraries (shared by Devotion and Scientific: Libraries give +2 faith, and Temples give +2 science).
- Readers that then cross the decks: The Prince-Bishops (Devotion, Tier III: your faith buildings yield twice as much) doubles the gold. The Tithe turns the new faith into gold again. Commercial Education (Commerce, Tier I: gold buildings provide +3 science) and The Temple Workshops (Devotion, Tier I: faith buildings give +1 food and +1 production each) make both families worth buying in every town.
- Shape: exists (a flat yield on a building category).

**Not proposed: a card that turns gold into faith directly.** `deck-design.md` suggests the endowment (the Islamic *waqf*: gold given once pays faith every turn after). Buying a faith building with gold already does this with the mechanics the game has. Areas A and C reward that purchase, so a new mechanic is not needed.

### 4. A theme to unify the pair: the pilgrim road and the endowment

Mansa Musa's hajj of 1324 moved so much gold through Cairo that prices changed for years, and he paid for mosques and schools along the way. Buddhist monasteries on the Silk Road were built with merchants' money, and merchants carried the religion with their goods.

In game terms: **every purchase is an offering, and every route is a mission.** The cards that would carry it:

| Card | What it does | Role in the theme |
|---|---|---|
| The Votive Accounts (shared, Tier I) | Gains +1 culture and +1 faith every time you buy something with gold or faith, or start a rite. | The signpost: it already counts both currencies. |
| The Strongbox, Civic Receipts, The Endowment and A Guild Commission, as proposed | Each counts purchases with gold or faith. | Purchases as offerings. |
| The Merchant Shrines, as proposed (shared, Tier 0) | Gold buildings give +1 faith, and faith buildings give +1 gold. | The endowment: a bought building pays both currencies. |
| The Tithe (shared, Tier II, rare) | Towns with a Temple gain gold equal to 25% of their faith. | Faith returns as gold. |
| Pilgrim Markets, as proposed (shared, Tier II) | Routes to or from a town that follows your religion gain +3 gold and +3 faith. | Routes as missions. |
| The Long Road (enhancer belief) | Your trade routes press your religion at both ends. | Supply for the routes. |
| The Double Entry (Commerce, Tier III, rare) | Cards that pay when you buy something pay twice. | The capstone. |

---

## Shared quantities across all decks

Some quantities and moments could be read by several decks, so that every pair gains synergy at once. "Raises" and "reads" below count live cards in the five decks of this document. Dominion is covered by the other two parts, so its column is marked "not reviewed here" where I did not check it.

| Quantity or moment | Decks that raise it | Decks that read it | Which decks lack it |
|---|---|---|---|
| **Spare authority** | Expansionist (many cards), Commerce (The Market Writ: +1 authority for every two Markets), Devotion (The Caliphate: devout towns cost 1 authority; two beliefs), Magisterial (The Nomarchs: +2 authority) | Devotion (four cards), Expansionist (The Sovereign Writ: the bonus has no ceiling), Magisterial (The Nomarchs: capital culture for each point), the shared card The Missi Dominici (+1 science and +1 culture in each town for each point) | **Commerce has no reader. Scientific has no raiser and no reader** (its design stays out of civic life). An early reader is missing everywhere: the earliest is Tier I. Pair 2, area A proposes one at Tier 0. |
| **Citizens** | Expansionist, Scientific (a few big towns) | Expansionist, Scientific, Commerce (four cards), Devotion (six cards) | **Magisterial has no card that reads citizens.** One reader there would join it to Expansionist and Scientific. |
| **A citizen spent (a levy)** | Expansionist (four cards and a Doctrine), Magisterial (The Friends of Khufu: a citizen for 25% of a wonder's cost), the shared card The Muster of the Fields (a citizen for a melee unit) | Expansionist only (three cards) | **No other deck reads it.** Devotion could (pair 2, area B). A running count of levies is the one small extension needed. |
| **A purchase, with gold or faith** | Commerce, Devotion, and every seat a little | Commerce (gold only, five cards), Devotion (faith only, four cards), two cards that read both | **Expansionist, Scientific and Magisterial have no reader.** Pair 5, area A makes Commerce's readers count both currencies. That is the cheapest gain on this list. |
| **Charters held** | Scientific (about twelve), Expansionist (eight), Devotion (seven), Commerce (two), Magisterial (one) | Scientific only (three cards) | **Every deck but Scientific lacks a reader.** Pair 3, area A gives Expansionist one. Devotion holds enough charters to carry a reader too. |
| **Great-person works, of any family** | Magisterial (free great-person drafts), Scientific (Academies), Commerce (customs houses), Devotion (holy sites), Expansionist (manufactories) | Magisterial (six cards read any work), Scientific (Academies only), Commerce (customs houses only), Devotion (holy sites only), Expansionist (manufactories only) | **Four decks read only their own family.** A card that reads "a great-person work" works in every pair. Pair 4, area A widens one Expansionist card this way. The same could be done for one card in Commerce and one in Devotion. |
| **Public works** | Expansionist, and every seat that builds a Granary, an Aqueduct or a Harbour | Expansionist (five cards), Scientific (The Curators of Works: +1 science and +1 happiness each), the shared card The Temple Baths (+2 faith and +1 happiness each) | **Commerce and Magisterial have no reader.** Commerce reads Harbours by name in two cards (The Free Ports: towns with a Harbour gain +20% production and culture; Commission: The Harbour League), and a Harbour is a public work. |
| **Wonders held, and a wonder finished** | Magisterial, Scientific (production toward them), Commerce (The Gilded Scaffold: you may buy world wonders with gold), Devotion (The Pious Masons: buy a half-built wonder with faith) | Magisterial (about ten cards), the shared card The Lodge Books (completing a wonder completes your current technology), one belief | **Expansionist, Commerce and Devotion buy or build wonders and do not read them.** The user deferred this on 2026-11-24 ("cards in the other five decks that read wonders held": "let's defer and add it to the beta checklist"). I make no proposal here. |
| **A technology finished** | Every seat; Scientific most often | Scientific (five cards), the shared card The Royal Patents (100 gold for each age reached), the leaders Harun al-Rashid and Sejong | **Expansionist, Devotion and Magisterial have no reader.** Every seat makes this moment all game, so a reader has a high floor in any pair. |
| **An age entered** | Every seat | Scientific (The Reform of the Calendar: an Order draft at once; The Ordinance Companies: three free units) | **Five decks lack a reader.** The moment comes only three times a game, so it suits large one-time payouts. |
| **A town grows; a size record** | Expansionist, Scientific | Expansionist (four cards), Scientific (The Astronomical Diaries) | **Commerce, Devotion and Magisterial have no reader.** Pair 1, area A gives Commerce one. |
| **Towns joined to the capital by road** | Expansionist (The Road Home: each town you found is joined to your nearest town), Commerce (every domestic route lays a road) | Expansionist (six cards and two Doctrines), two leaders, the shared card Garden Provinces | **Commerce raises it and never reads it.** One Commerce reader would make its domestic routes matter in every Commerce pair. |
| **Trade routes and trading posts** | Commerce; Scientific a little (The Printers' Charter: +1 trade route) | Commerce (about twelve cards), the shared card Pilgrim Markets | **No other deck reads routes.** Routes are few in a seat without Commerce, so a reader outside Commerce would have a low floor. Leave this one to Commerce and its shared cards. |
| **Faith in the bank** | Every deck pays some faith through shared cards and Shrines | Devotion spends it. Every seat can spend it on rerolls of an Order hand, which cost faith. | **Magisterial is the one other deck with a faith sink** (The Revised Edition: gains +2 culture and +2 gold on each reroll, and rerolls cost 50% less faith). Faith as the reroll currency already joins Devotion and Magisterial. No change is needed. |
| **Spare happiness** | Expansionist, Devotion, Commerce (luxuries), Magisterial (The Keepers of Wonders: each wonder gives +2 happiness) | Scientific (The Garden of Epicurus: the bonus has no upper limit) | **Only Scientific reads it.** The base rule already pays every seat for spare happiness, so the lack is small. |

### What to do first

If the user wants the largest gain for the fewest changes, these three quantities do the most:

1. **A purchase with gold or faith.** Four Commerce cards change one phrase (pair 5, area A). It helps every Commerce pair and every Devotion pair, because most seats can buy with faith through shared cards and beliefs.
2. **Spare authority.** The user likes this play and has noted twice that its pay-offs are few and late. One Tier 0 reader in Devotion (pair 2, area A) and one reader in Commerce would make it work in four decks.
3. **Great-person works of any family.** One widened card per deck (pair 4, area A is the first) lets Magisterial's supply of works pay in every pair, and lets each deck's own work feed Magisterial's readers.

## Rulings this document touches

Every suggestion that touches a card ruled in `docs/plans/card-changes-for-astra-2026-11-24.md` is listed here. None undoes a ruling.

| Card | The ruling | What this document suggests |
|---|---|---|
| Land Speculation (buying a hex grants 6 culture) | The number 6 is the user's. | An option to count every hex claimed, at 3 culture. The user decides. |
| The Strongbox (gains on each gold purchase) | Kept as it is, with the treasury group. | It also counts faith purchases. Its size does not change. |
| The Corvée (levy a citizen toward the Magnum Opus) | Part of the levy loop, kept as a broken combo. | An option to move it to Tier III and let it serve wonders. The loop is not weakened. |
| The Martyrology, with the levy loop | The loop is kept. | The card reads the loop. No card of the loop changes. |
| The Grain Barges, The Return Leg, Pilgrim Markets | The full route stack is kept as a broken combo. | One tier move and one wider condition. Both add to the stack. |
| Mission Houses (proclamations reach farther abroad) | A proposed new text waits for the user's confirmation. | No decision. The proposed text would fit pair 5, area B. |
| The Parishes (each town you found starts out devout) | Not ruled. | A move from Tier II to Tier I. |
| Wonders read by the other five decks | Deferred to the beta checklist. | No proposal. |

## New shapes and small extensions

No suggestion adds a mechanic or a player input. These need work beyond a data edit:

| Suggestion | What is needed |
|---|---|
| The Martyrology reads a citizen spent | A running count of levies (the payout moment `levy` exists; the count does not). |
| The Grain Banks pays on growth | The Granary condition on a growth payout, if the shape does not carry it. |
| The Cadastre pays for each charter | A count used as a hex bonus, if the shape does not carry it. |
| Pilgrim Markets reads a town that follows | The condition "follows your religion" on a route end. |
| Land Speculation reads every hex claimed | The count `hexClaimed` with border growth left out. |

All other suggestions use shapes that live cards already use, or are tier moves.

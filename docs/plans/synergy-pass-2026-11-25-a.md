# Synergy pass A: Dominion with each other deck (2026-11-25)

This is a design review. It changes no data, no code and no test. No test and no bot game was run for it. Nothing here is built until the user rules on it.

The request is in `docs/flags.md`, section "Synergy pass across deck pairs, and Qin Shi Huang (2026-11-25)". This file covers five pairs: Dominion with Expansionist, Commerce, Devotion, Scientific and Magisterial. Files `-b` and `-c` cover the other ten pairs.

**How to read it.**
- Card texts come from `data/decks/*.json` on 2026-11-25. Retired rows are left out.
- A card name is followed by a short description in brackets. "T2" means Tier II. "Shared" means the row is in `data/decks/common.json` and belongs to two decks.
- "Raises" means the card makes more of a quantity or makes a moment happen more often. "Reads" means the card pays on that quantity or moment.
- A change shows Today and Proposed side by side. Each row says if it is a new card or needs a new effect shape, and if it touches a card ruled in `docs/plans/card-changes-for-astra-2026-11-24.md` (called "the Astra file" below).
- Numbers are first guesses. The shape is the proposal.

---

## Summary

### The five ratings

| Pair | Leaders | Rating | One line |
|---|---|---|---|
| Dominion + Expansionist | Alexander the Great, Mithridates VI | **Strong** | Levies, garrisons in every new town, and pastures all connect. Captured towns do not count for Expansionist's "towns you found" cards. |
| Dominion + Commerce | Genghis Khan | **Some** | Buying units connects well. War works against Commerce's count of empires it trades with. |
| Dominion + Devotion | Joan of Arc, Modu Chanyu | **Strong** | Kills pay faith, faith buys units, deaths pay both decks. Conversion by conquest sits on one Doctrine only. |
| Dominion + Scientific | Mehmed the Conqueror | **Some** | Dominion's fights pay science, and science completes technologies. Scientific's schools and big towns read nothing that Dominion does. |
| Dominion + Magisterial | Qin Shi Huang, Emperor Taizong | **Strong, and too strong** | Dominion has the cheapest supply of great people in the game. Magisterial has the most cards that pay on a great person. See the section. |

No pair is thin. The two pairs rated "some" each get a theme below.

### The three strongest suggestions

| # | Pair | Card | Today | Proposed | Why |
|---|---|---|---|---|---|
| 1 | Dominion + Devotion | **The Field Mass** (shared, T3, uncommon, Military) | "Your proclamations heal your units within three hexes by 25 health." | "Capturing a town turns it to your religion." | The capture becomes a Devotion moment. Ten live Devotion cards read a town that follows your religion. Today only the Doctrine The Ribats (units from a town of your religion gain +3 strength; conquering a town converts it) does this. |
| 2 | Dominion with Expansionist, Devotion and Magisterial | **The Loyal Provinces** (new card, Dominion, T2, uncommon, Military) | New | "Your units gain +1 strength for every two points of spare authority." | The user's note of 2026-11-23: "there should be maybe more payoff for spare authority in the deck". Three partner decks raise spare authority. Dominion reads it on no card of its own. |
| 3 | Dominion + Commerce | **The Unequal Treaties** (new card, shared by Dominion and Commerce, T2, uncommon, Civic) | New | "An empire you took a town from and then made peace with counts as an empire you trade with, for good." | It turns the pair's main conflict into a link. Five Commerce cards read "an empire you trade with". Today a war removes a partner. |

A fourth, close behind: **The Field of Mars** (Dominion, T2, uncommon; today "On draft: every military unit you have gains 4 experience") becomes "Each time you complete a technology, every military unit you have gains 2 experience." See Dominion + Scientific.

---

## What Dominion raises and reads

This table is the same for all five pairs. Each pair section adds the partner's table.

| Quantity or moment | Dominion cards that raise it | Dominion cards that read it |
|---|---|---|
| **A military unit gained** | The Spear Makers (+40% production toward military units), The Ver Sacrum (on draft: a Settler and a melee unit), The Amabutho (on draft: a melee unit in every Barracks town), The Auxilia (a capture grants a melee unit), The Sacred Band (a dead Elite is replaced by a Veteran), Blood Brothers (a barbarian you kill joins you), the Doctrine The Citizen Phalanx (a town spends a citizen for a melee unit) | The Gathering Host (gains +1 science and +1 culture each time) |
| **A kill** | Every strength card | The Bards' Praise (culture equal to the dead unit's strength), The Captured Arms (+1 science for every kill this game), Songs of the Fallen (science and culture, twice the strength, for a kill or a loss), The Melted Arms (production in the capital, twice the strength), Commission: The Decisive Battle (kill 10 units) |
| **A unit lost** | Any war | Songs of the Fallen (above), Valhalla (25 culture for each Monument), The Glorious Dead (production equal to half the unit's cost), The Sacred Band (above) |
| **A rank earned** | The Training Cadre (units from a Barracks town start as Veterans), The Drill Masters (garrisoned units gain 1 experience a turn), The Field of Mars (on draft: 4 experience for every unit), The Tactica (generals give 1 experience a turn to units beside them) | Honours of the Legion (science and culture equal to the unit's strength), The Veterans' Roll (+1% science and culture for each rank this game, at most +30%), Up Through the Ranks (250 renown for each new Elite), The Tagmata (Veterans and Elites gain +5 strength) |
| **Garrisons** (one or more units standing in a town) | Any unit; The Auxilia (above) | Sword and Plough (+1 culture, +2 production in a garrisoned town), Martial Law (+2 happiness, +4 food for each garrisoned unit), Standing Garrisons (+12% production and culture for each garrisoned unit), The Regimental Schools (+6 science, +6 production for each), The Limitanei (a garrisoned town works one more hex), The Huscarls (an Elite in a garrison counts twice) |
| **Camps cleared** | Strength against barbarians | The Outriders (20 production in every town), The Foederati (2 citizens in the capital), The Pacified Marches (+1 authority and +5 culture for each camp, at most +8 and +40), Commission: Clear the Frontier (2 camps; a great general) |
| **A town captured; captured towns held** | Siege Works, The Taker of Cities, The Great Bombards (all strength or damage against towns) | The Auxilia, The Grass Crown (200 renown), The Victory Mint (gold, sixty times the population), Conquered Archives (+10 science, +10 culture), Spear-won Land (+5% production and science for each), Hegemony (1 less authority), Pax Romana (pacified at once; +5 food, +5 production), The Tributary Kings (capital gains +1 production, +1 gold for each citizen in captured towns), The Proconsuls (+25% production and gold), The Annexed Provinces (+5% science and culture in every city for each), Vae Victis (capture rewards are paid twice), four commissions |
| **A hex pillaged** | The Swift Riders (mounted units pillage for no movement), The Horde (a pillage also pillages every enemy improvement beside it) | The Captive Craftsmen (gains +2 science, +2 production each time), Spoils of War (50 gold, 15 culture) |
| **Great generals and citadels** | Commissions: Clear the Frontier, The Border Fortress, Hold the Capital, The Grand Campaign (each rewards a general); The Master of Soldiers (on draft: a general); The General Staff (each Barracks gives +5 production, +2 general renown); The Grass Crown; Up Through the Ranks | The Castle Demesne (citadels give +5 food, +5 production), The Citadel Works (citadels gain +8 science, +8 renown), The Bakufu (a citadel town gains +25% production, science and culture), The Mural Crown (each great person gained pays 200 science and culture for each general gained), The Marshalate (general aura grows with generals gained) |
| **Pastures, camps, strategic resources** | The map | The Horse Herds (+1 food, +1 production), The Naadam (+2 culture), The Mesta (+4 food, production and gold), The Quartermasters (strategic resources gain +3 food, +3 production) |
| **Spare authority** | The Pacified Marches (above), Hegemony (above), the Doctrine The Universal Monarchy (captured towns cost no authority) | None of its own. The Missi Dominici (shared with Expansionist: each town gains +1 science, +1 culture for each point) is the only reader a Dominion seat is dealt. |

One fact from the code matters for several pairs: **a unit that starts with a rank counts as having earned it** (`settleRanksEarned` in `src/sim/cities.ts`). So every card that makes a unit start as a Veteran feeds Dominion's rank cards today.

---

## 1. Dominion + Expansionist

Leaders: Alexander the Great (units gain +3 strength when they attack; a capture heals all units; gaining a military unit pays science equal to half its strength) and Mithridates VI (+2 strength against an empire with more cities; +2 food on plantations and camps).

### What Expansionist raises and reads

| Quantity or moment | Raises | Reads |
|---|---|---|
| **A town founded** | The Land Hunger (settlers 50% faster), The Colonists (a town of six spends a citizen for a settler) | The Founding Furrow (culture, five times the number of towns), The Seed Grain (one extra citizen), The Great Colonies (a fourth of the largest town's citizens), The Book of Settlements (+3% production and gold for each town founded, at most +30%), The Road Home (a road to the nearest town) |
| **Citizens and growth** | Sweet Water (+1 food beside rivers and lakes), The Patient Harvest (towns keep 30% of food on growth), The Seven Fat Years (on draft: a citizen in every town) | Granary Levies (15 production on growth), Plenty (production, five times the new population), The Grain Census (gains +1 production, +1 gold on a new largest size), The Great Households (+1 production for every 2 citizens), The Megalopolis (+2 science, +2 production for each citizen above ten), The Thousand Villages (+1 culture for every two citizens) |
| **A citizen spent (a levy)** | Levy of the Land (a citizen for production), The General Levy (a citizen for a melee unit), The Colonists | The Terraces of Moray (a levy also pays science), Seasonal Levies (+60% food for ten turns after a levy), The Mit'a (the citizen returns after twenty turns) |
| **Improved hexes** | Workers; the unique improvements | The Rope Stretchers (+1 science for every three), The Makers of Land (gains +1 science, +1 culture for every 3 built), The Age of Improvement (card bonuses on improved hexes are doubled), The Fyrd (units gain strength from the yields of the hex they stand on) |
| **Towns joined by road** | The Road Home | The Road Towns (+4 production), Provincial Councils (1 less authority), The Imperial Roads (no authority), The Mother City (capital gains +1 production, +1 culture for each citizen in joined towns) |
| **Hexes owned** | The Staked Claims (a new town claims two rings), Outposts | The Quitrents (+1 gold for every two hexes), The Measure of the Land (+1 science in every town for every 25 hexes) |
| **Spare authority** | The Horrea (+1 for each Granary), The Local Census, Provincial Councils, The Imperial Roads | The Sovereign Writ (the bonus has no ceiling), The Missi Dominici (shared; above) |

### Interactions today

- **Every new town has a garrison.** The Frontier Militia (shared, T0: each town you found starts with a melee unit) puts a unit in each new town. Sword and Plough, Martial Law, Standing Garrisons and The Regimental Schools (all described in the Dominion table) then pay in every town Expansionist founds. Garrison pay grows with the number of towns, and Expansionist is the deck that adds towns.
- **Citizens become soldiers, and soldiers pay.** The General Levy, The Muster of the Fields (shared, T1: a town of five spends a citizen for a melee unit) and the Doctrine The Citizen Phalanx each make "a military unit gained". The Gathering Host (gains +1 science, +1 culture for each) and Alexander's second ability read it. A levied unit that dies pays Songs of the Fallen and Valhalla.
- **Soldiers become citizens.** Veteran Colonies (Expansionist, T2: a military unit in a town may retire, and the town gains a citizen) turns every free unit into a citizen: The Auxilia's, The Amabutho's, The Ver Sacrum's.
- **A loop that exists today.** The Citizen Phalanx spends a citizen for a unit. Veteran Colonies turns the unit back into a citizen. Each turn of the loop pays The Gathering Host once, and with The Training Cadre it pays Honours of the Legion (science and culture equal to the unit's strength for each rank earned) too. This is a broken combo. I recommend that it stays, with a check on how often the levy may be used.
- **Food from the army feeds growth cards.** Martial Law pays +4 food for each garrisoned unit. That food reaches Granary Levies, Plenty, The Grain Census and The Megalopolis. The Doctrine The Laws of Lord Shang (a town's surplus food goes into the military unit it builds) turns Expansionist's food cards into units.
- **Pastures are paid twice.** The Horse Herds, The Naadam and The Mesta (Dominion) stack with Smallholdings (farms and pastures gain +1 food, +1 gold) and The Three Sisters (farms beside a pasture gain +2 food, +2 production). The Age of Improvement doubles all of them.
- **Cleared camps become land.** The Barbarian Frontier (shared, T1: clearing a camp claims its hex and the hexes around it) feeds The Quitrents and The Measure of the Land.
- **Captured towns cost nothing to hold.** Hegemony and The Imperial Roads together remove the authority cost of a captured town that has a road.

**Rating: strong.**

One trap for this pair: A Court of Engineers (Expansionist, T3: +50% renown, but great-person offers contain only great engineers) removes great generals from the offers. That turns off The Grass Crown's and Up Through the Ranks' "favouring great generals". It is a real choice, so I would leave it.

### Areas to add interaction

**Area 1. A town gained: founded or captured.** Expansionist's cards say "a town you found". A Dominion seat gains towns by capture, so those cards go quiet after the first war.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **The Road Home** (Expansionist, T0 and T1, common) | "Each town you found is joined to your nearest town by road." | "Each town you found or capture is joined to your nearest town by road." | Touches a card in the Astra file. That ruling made it dealt in Tiers 0 and I, and this keeps it. A captured town with a road then pays The Road Towns, Provincial Councils, The Imperial Roads and The Mother City at once. It also meets the Dominion Doctrine The Consular Roads (a town with a road and a garrison gains +5 science, +5 culture and is pacified at once). Small extension: the road grant on the `capture` moment. |
| **The Founding Furrow** (Expansionist, T0, common) | "Founding a town grants culture equal to five times the number of towns you hold." | "Founding or capturing a town grants culture equal to five times the number of towns you hold." | The same lump for the fifth town, however it came. Existing shape, on a second moment. |

I would not change The Book of Settlements (+3% production and gold for each town founded). Spear-won Land (+5% production and science for each town captured) already does that job for captures.

**Area 2. Ranks carried home.** Dominion raises ranks. Nothing in Expansionist reads them.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **Veteran Colonies** (Expansionist, T2, uncommon) | "A military unit in one of your towns may retire. The town gains a citizen." | "A military unit in one of your towns may retire. The town gains a citizen, or two if the unit is a Veteran or an Elite." | The Roman practice: a veteran got land. With The Training Cadre every unit from a Barracks town is worth two citizens. That makes production into population. I think this is a good broken combo. Small extension: the `disband` rider needs the unit's rank as a fact. |

**Area 3. Spare authority.** Expansionist is the largest source of spare authority. Dominion has no reader of its own. See **The Loyal Provinces** in the summary. In this pair, The Horrea, Provincial Councils and The Imperial Roads supply it, and The Sovereign Writ and The Missi Dominici read it beside the new card.

---

## 2. Dominion + Commerce

Leader: Genghis Khan (mounted units gain +1 movement on grassland and plains; pillaging pays half again; traders cannot be plundered; routes pay +3 gold).

### What Commerce raises and reads

| Quantity or moment | Raises | Reads |
|---|---|---|
| **Gold made each turn; the treasury** | Market Day (capital gains +1 gold for each citizen), Private Patronage (+25% gold), The Money Lenders (4% interest on the treasury) | The Nest Egg (capital gains +1 culture for every 4 gold a turn), The Stipendium (units gain +1 strength for every 50 gold a turn, at most +8), Money at Work (+1 science in every town for every 20 gold a turn), Financed Industry (towns gain production equal to 20% of their gold), The Strongroom (hold 1,500 gold) |
| **A purchase with gold** | The Open Market (gold buys 25% more), Letters of Credit (on draft: 400 gold) | Civic Receipts (a bought building pays culture), The Endowment (a bought building pays science), The Strongbox (gains +1 science, +1 culture for each purchase, up to +15), Names in Stone (+1% science and culture for every 200 gold spent), The Double Entry (purchase cards pay twice), Bought and Paid For (+2% production and culture for each building bought) |
| **Different luxuries held** | The Capitulations (each foreign town with your post lends a luxury), The Casa da Índia (cards count every copy) | Salt Tithes (+3 gold for each), The Palace Stores (capital gains +2 production, +2 culture for each), The Spice Exchange (+4% science and culture for each, at most +32%), The Tiraz (+1 production in every town for each), Numidian Cavalry (a Horseman with +1 strength for each), The Monopoly (+5 gold, +3 culture in every town for each luxury only you hold) |
| **Trade routes** | The First Caravan (a caravan and one more route) | Provisioning Contracts (domestic routes give their destination +3 food, +3 production), The Home Market (two domestic routes give +30% food and production), The Common Road (foreign routes give +3 gold, science and culture), The Scholars' Roads (routes pay twice their science and culture), The Return Leg (domestic routes also pay their origin) |
| **Empires you trade with** | Routes and deals | The Exchange (+5% science and culture for each), The Treaty Ports (+8% production for each, at most +40%), The World's Exchange (+20% toward the Opus for each), Commission: The Trade Mission (two empires), The World's Fair (four empires) |
| **Trading posts** | Routes | The Factors' Houses (+2 gold, +4 culture for each town with your post), The Feitorias (science and culture for each two citizens of a post town) |

### Interactions today

- **Buying an army.** This is where the pair's seven shared cards sit: The Standing Army (garrisoned units cost no upkeep), The Sutlers (garrisoned towns gain +1 gold for each citizen), The Army Contractors (buying a military unit pays its town production, a quarter of the gold), Mercenary Contracts (bought units cost no upkeep for twenty turns), Professional Soldiers (bought units gain +3 strength), The Chartered Company (unlocks a melee unit bought with gold), Letters of Marque (a defeated ship may join you).
- **A bought unit is a unit gained and a purchase at once.** One purchase pays The Gathering Host, The Strongbox and The Army Contractors. If the unit dies it pays Songs of the Fallen, Valhalla and The Glorious Dead. Buying units to lose them is a real way to play here, and the user wants that supported.
- **Bought Veterans feed the rank cards.** The Ten Thousand (Commerce, T1: military units bought with gold start as Veterans) pays Honours of the Legion and The Veterans' Roll on each purchase, because a starting rank counts as earned. The Tagmata gives those units +5 strength.
- **Loot is spent.** The Victory Mint (gold, sixty times a captured town's population) and Spoils of War (50 gold for each pillage) make lumps of gold. Spending the lump on buildings in the captured town pays Civic Receipts, The Endowment, Names in Stone and Bought and Paid For.
- **Conquest makes a monopoly.** The Monopoly pays for each luxury that only you hold. Taking the other holder's town is the direct way to get there. Captured luxuries also raise every "different luxury" card.
- **Mounted units.** Numidian Cavalry stacks with Horse Lords (mounted units gain +3 strength, +1 movement) and The Swift Riders. This fits Genghis Khan.

**Where the two decks work against each other.**
- A war removes a trade partner, so The Exchange, The Treaty Ports and the two exchange commissions lose a step. The Commerce Doctrine The Peace of Lodi (routes pay 50% more at peace and 25% less at war) says the same.
- The Stipendium, The Nest Egg and Money at Work read gold made each turn. Dominion's gold comes in lumps, which those cards do not see.
- The Commerce Doctrine The Colleganza (lent luxuries still count for you; your units lose 4 strength) carries a plain strength penalty that a Dominion seat will never accept.

**Rating: some.** The purchase half is strong. The connection half (routes, partners, posts) does not touch Dominion's deeds.

### Areas to add interaction

**Area 1. The peace after a war makes a partner.** The shared moment is a peace (`peace` and `warEnded` exist). The shared quantity is "an empire you trade with".

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **The Unequal Treaties** (new card, shared by Dominion and Commerce, T2, uncommon, Civic) | New | "An empire you took a town from and then made peace with counts as an empire you trade with, for good." | New card. Small extension: the count `tradePartnerEmpires` adds the beaten empires. The count was ruled one count in the Astra file ("An empire you trade with"). This adds a third way into it and undoes nothing. It pays through The Exchange, The Treaty Ports, The World's Exchange and both commissions. It also gives Commission: A Victor's Peace (Dominion, T3: take two cities from an empire, then make peace or destroy it; reward: one more Wildcard chair) a second reason to choose peace. |

**Area 2. Routes that end in a garrisoned town.** A captured town needs food and production, and it holds a garrison. Domestic routes already carry both.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **Provisioning Contracts** (Commerce, T1, common) | "Domestic routes grant their destination +3 food and +3 production." | "Domestic routes grant their destination +3 food and +3 production, doubled if the destination holds a garrison." | The scopes `routeEndsHere` and `garrisoned` both exist. Any seat can garrison a town, so the card stays useful outside the pair. The Home Market, The Return Leg and The Grain Barges (domestic routes pay +1 food, +1 production for every three citizens of the origin) build on it. |

**Area 3. Plunder that counts as income.** Dominion's gold arrives in lumps, and three Commerce cards read gold made each turn.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **Spoils of War** (Dominion, T2, uncommon) | "Pillaging a hex grants 50 gold and 15 culture." | "Gains +2 gold a turn each time you pillage a hex or plunder a trader, and pays 15 culture each time." | The lump becomes a grower, in the shape of The Captive Craftsmen (gains +2 science, +2 production each time you pillage). The gold then counts for The Stipendium, The Nest Egg, Money at Work and Financed Industry. With The Horde (one pillage becomes several) this grows fast. That is the intent. Existing shape: a grower on the `hexPillaged` tally. The trader half needs `pillageTrader` as a tally, a small extension. |

### A theme for the pair: trade follows the army

The model is the chartered company and the treaty port. A company hired its own soldiers. Its wars ended in treaties that opened markets. The cards that carry it:
- hired soldiers: The Ten Thousand, Mercenary Contracts, Professional Soldiers, The Chartered Company, The Army Contractors (all described above);
- the opened market: The Unequal Treaties (new) with The Treaty Ports and The Exchange;
- the supply line: Provisioning Contracts into garrisoned towns;
- the plunder: Spoils of War as a grower, The Victory Mint, The Monopoly.

---

## 3. Dominion + Devotion

Leaders: Joan of Arc (a kill pays faith and presses your faith on the towns near it; +4 strength on ground that follows your faith) and Modu Chanyu (mounted units gain +1 movement on grassland and plains; pillaging pays half again; +1 production and +1 faith on every pasture).

### What Devotion raises and reads

| Quantity or moment | Raises | Reads |
|---|---|---|
| **Faith made each turn; faith spent** | The Calling (+3 faith in the capital), The Household Gods (+2 faith in every town), The Royal Cult (+1 faith for each capital citizen), The Year of Release (on draft: ten turns of faith) | The Zealots (units gain +1 strength for every 10 faith a turn, at most +5), The Pilgrim Staff (spending faith pays culture, a fourth of it), The Book of Life (+1% science and culture for every 150 faith spent, at most +30%), The Poor Tables (+1 happiness for every 20 faith a turn) |
| **A rite started; towns keeping a rite** | The Octave (rites last twice as long), The Rites Commonwealth (the capital's rite is kept by every town), The Double Feast (two rites at once) | The Rogations (gains +1 faith, +1 culture for each rite), The Votive Gifts (production equal to half the town's faith), The Naming Feasts (+1 food for each citizen), The Psalter (science and culture, five times the population), The Fetials (units gained in a rite town start as Veterans), The Host Restored (units heal 20 more in a rite town) |
| **Towns that follow your religion** | Mission Houses (proclamations reach farther), Pentecost (a foreign conversion presses every town within four hexes), The Parishes (towns you found start devout) | The Living Hymnal (capital gains +3 science, +3 culture for each in the world), The Defenders of the Faith (+1 strength for every three in the world), The Pilgrim Towns (holy sites gain +1 production, +1 culture for each), The Settled Faith (devout towns gain +15% science and culture), The Deaconries (+1 happiness for every four citizens of a devout town), The Caliphate (devout towns cost 1 authority), The Mass Baptisms (a first foreign conversion pays science and culture, twenty times the population), The Spiritual Host (+4 strength in land of your religion) |
| **Spare authority** | The Caliphate (above) | The Patriarchate (holy city gains +2 production, +2 science for each point), The Two Swords (+1 happiness for every two points), The Commander of the Faithful (+3 faith, +3 culture for each point), Commission: The Anointing (hold 10) |
| **A unit lost** | Any war | The Martyrology (gains +2 faith, +2 culture each time a unit dies in battle), the Doctrine The Martyr's Crown (a death presses your religion on towns within three hexes) |
| **Pastures, camps, plantations** | The map | Lay Offerings (+1 faith, +1 food), The Megaliths (a stone circle gains faith for each beside it), The Temple Herds (+1 food, +1 production for each faith building in the town) |

### Interactions today

- **Kills pay faith, and faith buys the next unit.** The Sacred Host (shared, T1: a kill pays faith equal to the dead unit's strength) and Joan's first ability fill the bank. The Shrine Guards (shared, T1: Shrine towns buy melee units with faith) and The Soldiers of God (Devotion, T4: units bought with faith gain +6 strength) spend it. Each faith purchase pays The Pilgrim Staff and The Book of Life.
- **Units gained pay faith.** Rites of Passage (shared, T0: gaining a military unit grants 12 faith) reads every unit Dominion makes. The Amabutho in six Barracks towns pays 72 faith on the draft.
- **Deaths pay both decks.** A lost unit pays The Martyrology, Songs of the Fallen, Valhalla and The Glorious Dead, and under The Martyr's Crown it presses the religion. This is the strongest "feed units to die" seat in the game.
- **Converted enemies and converted barbarians.** The Turning of Swords (Devotion, T3: an enemy killed on land of your religion joins you, once a turn) and Blood Brothers (a barbarian you kill joins you) both make "a unit gained", which pays The Gathering Host and Rites of Passage.
- **Rite towns make Veterans.** The Fetials feeds Honours of the Legion, The Veterans' Roll and The Tagmata, because a starting rank counts as earned.
- **Authority from the army pays the church.** The Pacified Marches (+1 authority for each camp cleared, at most +8) and Hegemony (captured towns cost 1 less) raise spare authority. The Patriarchate, The Two Swords and The Commander of the Faithful read it. This is the play the user likes: religion built on authority.
- **The same land.** Pastures and camps are paid by The Horse Herds, The Naadam and The Mesta, and by Lay Offerings, The Megaliths and The Temple Herds. This fits Modu Chanyu.
- **Strength everywhere.** The Spiritual Host pays in land of your religion and The Crusader Orders (shared, T2: +3 strength in land that does not follow it) pays in the rest.

**Rating: strong.**

### Areas to add interaction

**Area 1. The capture as a conversion.** Ten live Devotion cards read towns that follow your religion. Dominion's best moment is the capture. Only the Doctrine The Ribats joins the two, and a seat may never be offered it.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **The Field Mass** (shared, T3, uncommon, Military) | "Your proclamations heal your units within three hexes by 25 health." | "Capturing a town turns it to your religion." | Today's text asks for timing and position for a small result. The new text is one line and needs no input. It repeats the second sentence of The Ribats. I recommend that the Doctrine keeps its sentence, so two routes exist. A question for the build: a town converted this way should count as "a foreign town turns to your religion" for Pentecost (it presses every town within four hexes), The Mass Baptisms (science and culture, twenty times the population) and Commission: The Mission (convert two foreign towns; reward: an Apostle and 300 culture). I recommend yes. With Vae Victis (capture rewards are paid twice) nothing doubles, because a conversion is not a payout. |

The chain this opens: a capture converts the town. Pentecost presses its neighbours. The Caliphate makes the town cost 1 authority. The Living Hymnal, The Defenders of the Faith and The Pilgrim Towns each count one more town. The holy war becomes a way to play that an Order can start.

**Area 2. Spare authority pays the army.** See **The Loyal Provinces** in the summary. In this pair The Caliphate, The Pacified Marches and Hegemony supply the authority. The Two Swords and The Patriarchate read it beside the new card, so one quantity pays happiness, the holy city and the army.

**Area 3. Monuments and Shrines for the dead.** Valhalla reads Monuments, which neither deck builds on purpose.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **Valhalla** (Dominion, T3, rare, Civic) | "When one of your units dies, gain 25 culture for each Monument in your empire." | "When one of your units dies, gain 25 culture for each Monument and each Shrine in your empire." | Devotion builds a Shrine in every town (First Rites: Shrines give +2 faith; The Shrine Guards and Consecrated Labor need one). The count of buildings by kind exists. In a Magisterial seat the Monuments still carry it. No cap, as today. |

---

## 4. Dominion + Scientific

Leader: Mehmed the Conqueror (each Barracks gives +1 science, and +1 more for every great scholar and great general gained; units gain +5 strength against cities; a capture pays science, thirty times the population).

### What Scientific raises and reads

| Quantity or moment | Raises | Reads |
|---|---|---|
| **A technology completed** | The House of Life (capital gains science equal to half its production), The Alfonsine Tables (on draft: complete the current technology), The Translation Movement (older technologies cost a third less) | The Royal Workshops (15 production in the capital), The Scholars' Fame (scholar renown, a twentieth of the cost), The Journeymen (production in each town, three times its population), the Doctrine The Jixian Academy (culture, a fifth of the cost) |
| **A lead in technologies** | Everything above | The Edge of the Sword (+3 strength against an empire with fewer technologies), The Armoury Patterns (a kill on such an empire pays science, twice the unit's strength), The Secret Arts (+1 production in each town for each technology only you know, at most +5) |
| **Science buildings; empire buildings** | The City Architects (+30% production toward buildings and wonders of your age), The Royal Estates (+50% toward empire buildings), The Second Seat (a second copy of each empire building) | The Scribes' Hall and The Almanac (Libraries give +2 science; +2 production), The Royal Tutors (+2 scholar renown for each science building), The Royal Academies (+5% production and culture for each empire building), The Palace Schools (units gained in a town with an empire building start with +4 strength), The Laboratories (science buildings give +10% production) |
| **Great scholars and Academies** | The Invitations (a scholar for each first empire building), The Invisible College (on draft: two scholars), three commissions | The Roll of Scholars (+4% production and culture for each scholar, at most +28%), The Doctorate (a scholar pays eight turns of culture), The Old Academy (Academies gain +3 food, +3 production), The Nizamiyya (Academies yield 50% more), The Strategikon (units gain +4 strength within two hexes of an Academy) |
| **Big towns** | The Reading Rooms (Library towns gain +1 happiness for every five citizens) | The Astronomical Diaries (gains +1 science, +1 culture when a town passes eight citizens), The Round City (+1% production and culture for each capital citizen), The Queen of Cities (towns of 15 produce 50% more food and production) |
| **A kill** | The War Manuals (ranged units gain +2 strength), the charters that open units | The Armoury Patterns (above), The Barber-Surgeons (+10 health after a kill) |

### Interactions today

- **Fights pay science, and science completes technologies.** The Captured Arms, Songs of the Fallen, Honours of the Legion, The Gathering Host and The Captive Craftsmen all pay science for deeds. Field Academies (shared, T1: the first kill each turn pays 25 science for each age) and The Armoury Patterns add to it. Each technology that science completes pays The Royal Workshops, The Journeymen and The Scholars' Fame. So a kill becomes production two steps later.
- **A capture completes a technology.** Carried-Off Scholars (shared, T3: a capture grants a technology its owner knows) fires the same three cards.
- **Great people of two families.** The Mural Crown (Dominion, T3: each great person gained pays 200 science and culture for each general gained) pays on every scholar that The Invitations, The Invisible College and the commissions bring. Mehmed's first ability counts both families.
- **Kill, heal, attack again.** The Barber-Surgeons (+10 health after a kill) with The Companion Cavalry (Dominion, T3: a unit that kills regains its movement and may attack again).
- **A few very good units.** The Palace Schools (+4 strength at birth), The Training Cadre (Veterans at birth) and The Tagmata (+5 for Veterans and Elites) stack on one unit. This matches Scientific's cost: few units.
- **The army in the towns is a school.** The Soldier-Scholars (shared, T2: each military unit in your towns gives +2 science) and The Regimental Schools (each garrisoned unit gives +6 science, +6 production).
- **The big capital.** The Foederati (a cleared camp adds 2 citizens to the capital) and Martial Law (+4 food for each garrisoned unit) feed The Round City and The Astronomical Diaries.

**Where they work against each other.**
- The Upstarts (Dominion, T1: +5 strength against an empire that knows more technologies) and The Edge of the Sword (+3 against one that knows fewer) seldom both pay. In this seat The Upstarts is a card for a bad start. I would leave both.
- The Doctrine The Platonic Academy (great people of every family found an Academy as their work) removes citadels, so The Castle Demesne, The Citadel Works and The Bakufu stop paying. It is a real choice between two themes. I would leave it.

**Rating: some.** Science flows well from Dominion to Scientific. Almost nothing flows back: technologies do nothing for garrisons or ranks, and Scientific's buildings read nothing in a captured town.

### Areas to add interaction

The user ruled that Scientific gets no more combat cards for now (the Astra file). So each change below is on a Dominion card.

**Area 1. A technology completed drills the army.** The moment is Scientific's. The quantity it raises is Dominion's ranks.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **The Field of Mars** (Dominion, T2, uncommon, Military) | "On draft: every military unit you have gains 4 experience." | "Each time you complete a technology, every military unit you have gains 2 experience." | A Veteran needs 4 experience and an Elite needs 10. Two technologies make a Veteran, five make an Elite. Every seat researches, so the card has a floor in any pair. In this pair The Alfonsine Tables and Carried-Off Scholars each fire it. The ranks pay Honours of the Legion (science and culture equal to the unit's strength), and that science completes the next technology. With Up Through the Ranks (250 renown for each new Elite) the whole army pays renown on the fifth technology. It is a loop on purpose. Existing shapes: the `tech` moment and the experience grant. Check that a rider on `tech` may grant experience. |

**Area 2. A captured town's schools.** The pair grid in `docs/decks/deck-design.md` asks for "developing captured cities through institutions". No card does it.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **Conquered Archives** (Dominion, T2, common, Civic) | "Captured cities gain +10 science and +10 culture." | "Captured cities gain +5 science and +5 culture, and +5 more of each for each science building they hold." | A captured town with a Library pays the same +10 as today. With two science buildings it pays +15. In this pair The City Architects (+30% toward buildings) and The Laboratories (science buildings give +10% production) make those buildings worth adding. A count of buildings by category inside a town exists. |

**Area 3. Great people of any family.** The Mural Crown already reads this. One Dominion card could widen in the same way.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **The Citadel Works** (Dominion, T2, common, Civic) | "Citadels gain +8 science and +8 general renown." | "Citadels gain +8 science, and +8 renown." | The renown stops favouring generals. In this seat it can call a scholar, which feeds The Roll of Scholars and Mehmed's first ability. In other seats it calls whatever the seat wants. One word changes. |

### A theme for the pair: the soldiers' school

The model is the Ottoman Enderun and the war colleges after it. The state taught its soldiers, and a new manual changed the drill. The shared quantities are ranks and technologies. The cards that carry it:
- The Field of Mars (proposed: a technology gives experience);
- Honours of the Legion (a rank pays science and culture);
- The Regimental Schools and The Soldier-Scholars (units in towns pay science);
- The Palace Schools and The Training Cadre (units start stronger);
- Conquered Archives (proposed: captured schools pay);
- Field Academies and The Armoury Patterns (kills pay science).

---

## 5. Dominion + Magisterial

Leaders: Qin Shi Huang (garrisoned cities build wonders and buildings 25% faster; every city gains +1 production for every three citizens) and Emperor Taizong (melee units gain +3 strength and +1 movement; garrisoned cities pay +1 happiness and +15% culture).

### What Magisterial raises and reads

| Quantity or moment | Raises | Reads |
|---|---|---|
| **Orders held and seated** | The Unveiling (a wonder deals a free hand), The Symposium (a great person's act deals a free hand), The Cabinet of Curiosities (a random card from another deck) | The Twelve Tables (capital gains +2 production, +2 culture for each Order held), The Prytaneion (+1 food in each town for each card seated), The Polemarch (units gain +2 strength for each Military card seated), The Prefects (+5% production for each Economic card seated), The Boule (+2% science and culture for each card seated), The Encyclopedia (gains +1 science, +1 culture for each Order, wonder or great person gained) |
| **A great person gained; a great person's act** | The Wandering Muse and The Sed Festival (on draft: a free great-person draft), The Nine Jewels (two), Commission: The Eighth Wonder, the Doctrine The Escorial (a wonder gives a free draft) | The Overseers of Works (capital gains 100 production for each age, each time), The Honoured Dead (gains +5 science, +5 production each time), The Hall of Heroes (+2 strength for each family gained), The Panegyric (an act gives a free reroll), Letters Patent (acts pay double), The Second Summons (great people act twice), the Doctrine The Barmakids (+1 food, +1 production in every town for each great person gained) |
| **Great-person works** | The Universal Genius (a great person acts and still lays a work), The Spirit Way (wonders count as works) | The Laureate (a town working a work gains +5 culture, +3 science), The Quarter of Masters (a work beside a work gives +4 culture, +4 production), The Masters' Domain (worked works give +6 food, +6 production), The Divine Proportion (card bonuses on works are doubled), The Landmark Bounds (a work claims the hexes beside it) |
| **Wonders held; a wonder completed** | The Cornerstone (wonders and culture buildings 25% faster), The Friends of Khufu (a citizen spent for 25% of a wonder's cost), Magnificence (buy a wonder with culture) | The Keepers of Wonders (+2 happiness and +1 of five yields for each), The Seven Sights (+5% culture and science for each, at most +30%), The Wonder Commonwealth (+35% production and food in wonder towns), The Ceremonial Guard (a wonder grants a melee and a ranged unit), The Golden Age (+25% production and culture for ten turns), the Doctrine The Carroccio (+1 strength for each wonder, at most +8) |
| **Culture** | The Working Court (Monument towns gain production equal to 30% of their culture), The Nomarchs (+2 authority; capital culture for each spare point) | The draft itself |

### Interactions today

- **Generals are great people.** Dominion gains them from four commissions, The Master of Soldiers, The Grass Crown and Up Through the Ranks. Each one pays The Encyclopedia, The Overseers of Works, The Honoured Dead and The Barmakids. In return every free great-person draft from Magisterial pays The Mural Crown (200 science and culture for each general gained).
- **Citadels are works.** The Castle Demesne (+5 food, +5 production on a citadel) and The Citadel Works (+8 science) are card bonuses on a work, so The Divine Proportion doubles them. The Masters' Domain, The Laureate and The Quarter of Masters pay on the citadel too. The Bakufu (+25% production, science and culture in a citadel town) sits on top.
- **Wonders hand back soldiers.** The Ceremonial Guard gives two free units for each wonder. They garrison the town. The garrison pays Sword and Plough, Martial Law and Standing Garrisons (+12% production and culture for each garrisoned unit). That production builds the next wonder.
- **Garrisons read citizens.** Examinations of State (shared, T2, rare: garrisoned towns gain +1 science, +1 culture for every three citizens) and the reworked wonder The Great Wall (every garrisoned city gains +3 production, +3 culture).
- **Military cards are a quantity.** The Polemarch is a Tier 0 common, and most of Dominion's early cards are Military. The Mixed Constitution (cards fit any chair) and The Divan (one more Economic and one more Military chair) raise the count.
- **Kills buy drafts.** The Bards' Praise (culture equal to the dead unit's strength) and Songs of the Fallen pay culture in the first age, when culture is scarce. Culture is the price of a draft, so Dominion's fights make Magisterial's "Orders held" cards grow early.
- **A capture is a draft.** The New Code (shared, T3, rare: a capture deals a free Order hand, at most once every ten turns) and The Sword of State (shared, T1: on draft, a free melee unit).
- **Doubled chairs.** The Privy Council (cards in Wildcard chairs pay twice) and The Grand Vizier (the first Economic chair pays twice) double Dominion's strongest cards, such as Standing Garrisons or The Mesta.
- **Monuments.** Magisterial builds culture buildings fast (The Cornerstone), and Valhalla pays 25 culture for each Monument when a unit dies.

**Rating: strong.** It is the most connected of the five pairs.

### Is the pair too strong? Yes, I think so, for four reasons

1. **Supply meets pay-off.** Dominion has the cheapest supply of great people in the game. The Drill Masters with Up Through the Ranks is a broken combo that the user kept, and the review estimated 200 to 300 renown a turn from it. Magisterial has more than twenty cards and Doctrines that pay on a great person gained, acted or laid. Other pairs have the supply or the pay-off. This pair has both in bulk. The nerfs of 2026-11-24 (The Honoured Dead to +5, The Golden Age to wonders only, The Symposium to acts) reduce this, but The Overseers of Works (100 production for each age in the capital, for each great person) and The Barmakids were not changed.
2. **Each deck removes the other's cost.** Dominion gives up development at home. Magisterial's wonders and the units they hand back pay for that development. Magisterial depends on what the draft offers. Dominion's early culture from kills and The New Code give it more hands to choose from. A pair with no cost left has no weak age.
3. **Garrison pay does not saturate here.** In most seats a garrison is one unit in each town. Here The Ceremonial Guard adds two units for each wonder, and Standing Garrisons, Martial Law and The Regimental Schools pay for each unit. The wonder towns become the strongest towns in the game.
4. **The leader adds an unconditional line.** Qin Shi Huang's first ability (garrisoned cities build wonders and buildings 25% faster) is a good bridge: a Dominion quantity that pays a Magisterial goal. His second (+1 production for every three citizens in every city) asks for nothing and pays from turn one. In the first age a city makes little production, so it is a large share. I think the second ability and the unit explain more of the playtests than the pair does.

**What I recommend.**
- Measure first, as `docs/flags.md` says. Run Qin Shi Huang with and without each ability, and run Emperor Taizong on the same pair. If Taizong is also far ahead, the pair is the cause.
- Do not change the kept combo (The Drill Masters with Up Through the Ranks).
- If the leader is the cause, consider a condition in place of a smaller number. "Every garrisoned city gains +1 production for every three citizens" keeps the size and makes the ability ask for the thing the leader is about. The user dislikes plain penalties, and this is not one. The proposal in `docs/flags.md` (one for every four citizens) is the other option.
- If the pair is the cause, the first card to look at is The Overseers of Works. It is where the renown loop becomes production. One option: it pays when a great person lays a work, not when one is gained. That asks for land and a choice, and it still doubles under The Universal Genius.
- Add no new power to this pair. The two changes below move pay toward deeds. They replace weak texts.

### Areas to add interaction

**Area 1. The triumph: a capture reads what you have built.** The moment is Dominion's capture. The quantity is Magisterial's wonders and works.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **Looted Art** (shared, T2, uncommon, Civic) | "Capturing a city grants 20 renown for each great-person work and wonder inside its borders." | "Capturing a city grants 50 culture for each wonder and great-person work you hold." | Today the card often pays nothing, because most towns hold no work, and The Grass Crown (200 renown on a capture, doubled for a wonder) does the same job better. The new text is a Roman triumph: the parade passes your own monuments. The count `worksAndWondersHeld` exists. It pays culture, so it does not add to the great-person loop. Vae Victis (capture rewards are paid twice) doubles it. |

**Area 2. Orders held read deeds.** Magisterial counts Orders. Dominion fulfils commissions, and a fulfilled commission leaves its chair.

| Card | Today | Proposed | Notes |
|---|---|---|---|
| **The Encyclopedia** (Magisterial, T1, uncommon, Civic) | "Starts at +1 science and +1 culture for your empire. Gains +1 of each every time you gain an Order, complete a wonder or gain a great person." | "Starts at +1 science and +1 culture for your empire. Gains +1 of each every time you gain an Order, complete a wonder or fulfil a commission." | The great-person step leaves, which takes one reader out of the renown loop. The commission step enters. Dominion has nine live commissions, and every deck has some. The moment `commissionMet` exists. This is a move, not a nerf: in a Dominion seat it grows on deeds. |

I looked for a third area and found none that the pair needs. Culture from kills, citadels as works and Military cards as a count already work.

---

## Shared quantities across all decks

These are the quantities and moments that several decks could raise and read. A card that reads one of them gains synergy in every pair at once. "Lacks" names the decks with no card on that side. The count covers all six decks and the shared cards.

| Quantity or moment | Decks that raise it today | Decks that read it today | Lacks | Suggestion |
|---|---|---|---|---|
| **Spare authority** | Expansionist (The Horrea, Provincial Councils, The Imperial Roads), Devotion (The Caliphate), Dominion (The Pacified Marches, Hegemony), Magisterial (The Nomarchs: +2 authority), Commerce (The Market Writ: +1 authority for every two Markets) | Expansionist (The Sovereign Writ), Devotion (The Patriarchate, The Two Swords, The Commander of the Faithful), Magisterial (The Nomarchs: capital culture for each point), the shared card The Missi Dominici | Readers: Dominion, Commerce, Scientific. Raisers: Scientific, by the direction of 2026-10-20. | The Loyal Provinces (new, Dominion: +1 strength for every two points). One Commerce reader would finish the set, for example a route card that pays for each point. This is the quantity the user asked about twice, so I rank it first. |
| **A great person gained; a great person's act** | Magisterial (many), Scientific (scholars), Dominion (generals), Commerce (The Merchant Consuls: on draft, a merchant; three commissions), Expansionist (A Court of Engineers: +50% renown, engineers only) | Magisterial (many), Dominion (The Mural Crown), Scientific and Commerce for their own family only (The Doctorate: a scholar pays eight turns of culture; The Company of the Staple: merchants act twice) | Readers: Devotion, Expansionist. Raisers: Devotion. | Widen the family-only readers to any family where the card is not about the family's work. The Citadel Works change above is one example. Be careful in the Dominion + Magisterial seat, where this quantity is already too rich. |
| **A military unit gained** | Dominion, Expansionist (levies), Commerce (purchases), Devotion (faith purchases, The Turning of Swords), Scientific (The Ordinance Companies: three units on each new age), Magisterial (The Ceremonial Guard, The Sword of State) | Dominion (The Gathering Host), the shared card Rites of Passage, Alexander | Readers: Expansionist, Commerce, Scientific, Magisterial | Every deck raises it and one deck reads it. One reader in each of two more decks would be enough. Expansionist could read it at the levy. Keep the user's rule: "a unit gained", whatever its source. |
| **A rank earned** | Dominion, Commerce (The Ten Thousand), Devotion (The Fetials) | Dominion only | Readers: all five others. Scientific is excluded by ruling (its units start better and do not use ranks). | A starting rank already counts as earned in the code. Say so in the Compendium, because it makes three decks' cards connect. Veteran Colonies (proposed above) would be Expansionist's reader. |
| **A unit lost** | Any seat at war | Dominion (Songs of the Fallen, Valhalla, The Glorious Dead, The Sacred Band), Devotion (The Martyrology) | Readers: the other four | It is a way to play that the user wants supported. Two decks are enough. |
| **A town captured; a town gained** | Dominion (any seat can capture) | Dominion, the shared cards The New Code, Looted Art and Carried-Off Scholars | Readers: Expansionist, Commerce, Devotion own cards | "Founded or captured" on two Expansionist cards, and The Field Mass for Devotion (both proposed above). |
| **Garrisons** | Any seat; The Frontier Militia, The Ceremonial Guard, The Auxilia | Dominion, and shared cards with Expansionist, Commerce, Scientific and Magisterial | Readers: Devotion | It saturates, so it is a base and not a build. One Devotion reader is enough, for example a rite that lasts longer in a garrisoned town. |
| **Citizens** | Expansionist, Scientific (the great city), Dominion (The Foederati, Martial Law) | Every deck | None | This is the one quantity every deck reads today. It is why Expansionist pairs well with all five. No change needed. |
| **A purchase, with gold or faith** | Commerce, Devotion | Commerce, Devotion, the shared cards The Army Contractors, The Votive Accounts and The Patrons' Ledger | Readers: Expansionist, Scientific | The Double Entry (purchase cards pay twice) already reads both banks. A Scientific card that pays on a bought science building would join it. |
| **A technology completed** | Every seat; Scientific fastest; The Lodge Books (shared: a wonder completes a technology); Carried-Off Scholars | Scientific, the shared card The Royal Patents (100 gold for each age) | Readers: Dominion, Expansionist, Devotion, Magisterial | The Field of Mars (proposed above) is Dominion's. This moment happens in every game, many times and at a steady rate, so it is a good anchor for one card in each deck. |
| **A wonder completed; wonders held** | Magisterial, Scientific (The City Architects, The Free Cities), Commerce (The Gilded Scaffold: buy wonders with gold), Devotion (The Pious Masons, Sacred Commissions), Expansionist (the Doctrine The Builder Kings) | Magisterial; Dominion only on a captured wonder (The Grass Crown) | Readers: the other five | The user deferred "cards in the other five decks that read wonders held" to the beta checklist (the Astra file, Wonders). I add nothing here. |
| **An empire you trade with; trade routes** | Commerce; The Printers' Charter (Scientific: +1 route) | Commerce, the shared card Pilgrim Markets | Readers and raisers: every other deck | The Unequal Treaties (proposed above) gives Dominion a way to raise it. |
| **A commission fulfilled** | Every deck; Dominion has nine live | The Royal Annals (a card every seat is dealt: +4% production and gold for each, at most +28%) | Deck readers: all six | The Encyclopedia change above adds one. It is the natural counter for Dominion's "deeds". |
| **Pastures, camps and plantations** | The map | Dominion, Devotion, Expansionist, Commerce (The Provincial Fair, shared) | Scientific, Magisterial | This already works as land synergy. The Age of Improvement (Expansionist: card bonuses on improved hexes are doubled) and The Latifundia (Commerce: improved luxury hexes pay twice) multiply all of it. |

**The three I would act on first.**
1. **Spare authority.** Four decks raise it and three read it. One Dominion reader and one Commerce reader finish it.
2. **A town gained.** One phrase ("found or capture") on two or three cards joins Dominion to Expansionist, and one card joins it to Devotion.
3. **A technology completed.** It happens in every game at a steady rate, and only Scientific reads it. One card in each other deck would give every Scientific pair a shared moment.

---

## Checks before any of this is built

- The Field Mass: decide if a town converted by capture counts as a foreign conversion.
- The Field of Mars: confirm that a rider on the `tech` moment may grant experience, and watch the renown from Up Through the Ranks.
- The Unequal Treaties: the count `tradePartnerEmpires` needs a record of empires beaten and then at peace.
- The Loyal Provinces: `authoritySurplus` answers nothing while the meter is being folded (the Astra file's note on The Missi Dominici). A combat line reads it at a different time, so check that it answers there.
- Veteran Colonies: the loop with the Doctrine The Citizen Phalanx. Check how often that levy may be used.
- The Road Home: it is in the Astra file. This proposal extends its text and keeps the ruled tiers.
- Every new name (The Loyal Provinces, The Unequal Treaties) was checked against `data/`, `src/` and `docs/decks/` and is free.

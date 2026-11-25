# Synergy pass, part D: the happiness cards (2026-11-25)

This is a design review. It changes no data, no code and no test. No test and no game was run for it. Nothing here is built until the user rules on it.

The request is in `docs/flags.md`, last section. The user, 2026-11-25: "Could we look at the happiness cards that exist, and see if any of them need a buff?" Earlier the same day: "i think happiness is a missing theme, similar to how we added more authority related interactions."

**Sources.** The live rows in `data/decks/*.json` (rows with `retired: true` left out), `data/leaders.json`, `data/buildings.json`, `data/rules.json` (`meters`), the card-design skill and its power bar, `docs/plans/card-changes-for-astra-2026-11-24.md` (called "the Astra file" below), and parts A, B and C of this pass.

**How to read it.**
- A card name is followed by a short description. "T2" means Tier II. "Shared" means the card belongs to two decks. "Generic" means every seat can be dealt it.
- A change shows Today and Proposed side by side.
- Numbers are first guesses. The shape is the proposal.

---

## The five changes I would make first

| # | Card | Today | Proposed | Why |
|---|---|---|---|---|
| 1 | **Total War** (Dominion, T3, rare, Military) | "While you are at war: your military units gain +4 strength and +1 movement, and every city demands +2 more happiness." | "While you are at war and your happiness is not below zero: your military units gain +6 strength and +1 movement." | Under the new rule the drawback costs a nine-town empire 18 happiness, which is 36% of its gold, science, culture and faith. Nobody would seat it. The change turns a plain penalty into a condition. It also gives Dominion a card that reads happiness. |
| 2 | **Stockpiles** (Dominion, T2, common, Economic) | "Cities gain +8 food per defensive building." | "Cities gain +4 food and +1 happiness per defensive building." | Dominion has one happiness card, and it is dealt only in Tier I. A conqueror gains citizens faster than any other seat. This puts a second supplier in the long tier. Food alone is also worth less now, because a town below zero grows 75% slower. |
| 3 | **The Road Towns** (Expansionist, T1, common, Economic) | "Towns joined to your capital by road gain +4 production." | "Towns joined to your capital by road gain +4 production and +1 happiness." | Expansionist's happiness cards serve big towns and Aqueduct towns. A wide empire of small towns gets nothing from them. This card pays by the town, and the wide seat already wants it. |
| 4 | **The Festival Calendar** (shared by Devotion and Magisterial, T2, uncommon) | "Cities keeping a rite gain +30% food and +30% culture." | "Cities keeping a rite gain +3% culture and +3% faith for each point of spare happiness." | One change gives two decks a card that reads spare happiness, and it pays in their own currencies. At 10 spare happiness it pays what it pays today. Above 10 it keeps growing. Needs one new count (spare happiness), which three cards in this file share. |
| 5 | **The Gift of the River** (Expansionist Doctrine, T1) | "Worked tiles beside a river gain +1 food and +1 production. Towns away from fresh water cost 3 more happiness." | "Worked tiles beside a river gain +1 food and +1 production. Towns away from fresh water cost 1 more happiness." | The drawback was written when a deficit cost nothing until −10. Now four dry towns cost 12 happiness, which is 24% of four yields. The user dislikes plain penalties. One point keeps the choice and removes the trap. |

Close behind:
- **The Two Swords** (Devotion, T3, common: +1 happiness for every two points of spare authority) pays +1 for each point.
- **Commission: The State Church** (Devotion, T2, uncommon: hold six towns, all devout; the reward is +1 happiness for every two devout towns) pays +1 for each devout town. This is open point 15 of the Astra file.
- **The Market Writ** (Commerce, T1, uncommon: +1 authority and +1 happiness for every two Markets) pays its happiness for each Market.
- **Private Patronage** (Commerce, T2, uncommon: towns gain +25% gold) becomes Commerce's card that reads spare happiness.

---

## What changed, and what a point of happiness is worth

The rule changed today (`data/rules.json`, `meters`):
- Each point of happiness below zero costs 2% of gold, science, culture and faith in the whole empire. The loss stops at 75%.
- Below zero, towns grow 75% slower. At −10 they stop.
- Spare happiness of 5 gives +10% science and culture. Spare happiness of 10 gives +20%.
- Each citizen asks 1 happiness. The palace gives 6. Each different luxury gives 4.

So a point of happiness has a price in yields while the seat is below zero. I used the median seat yields in the power bar (gold + science + culture + faith).

| Age | Gold + science + culture + faith, median seat | One point of happiness below zero is worth |
|---|---|---|
| 1 | 13 | 0.3 yield a turn |
| 2 | 88 | 1.8 |
| 3 | 272 | 5.4 |
| 4 | 1,362 | 27 |

Three facts follow, and they shape every verdict below.

1. **A flat happiness card never goes stale.** Its value grows with the empire. Common Festivals (generic, T1: every town gains +1 happiness) is worth about 7 yield a turn when it is dealt and more than 300 a turn in age 4, if the seat is below zero. So late happiness cards do not need larger numbers. The cards that need help are the early ones with small counts, and the cards that take happiness away.
2. **A penalty in happiness is now a penalty in four yields.** A card that costs 2 happiness in each town was a small cost last week. Today it is the largest drawback in the game.
3. **Between 0 and 4 spare happiness, a point pays nothing.** The bonus starts at 5 and stops at 10. The cards that read spare happiness are the only reason to go past 10, and a seat can hold two of them at most.

## How much happiness a seat needs

The power bar gives towns for each age but not citizens. The town sizes below are my estimate. They agree with the bot games: a 12-town empire at about 4 citizens a town asks 48, has about 22, and sits near −26. The bots measured −23 to −29.

| Tier dealt | First hand at about turn | Towns | Citizens (the need) | Palace | Luxuries | Buildings | Supply before cards | Balance before cards |
|---|---|---|---|---|---|---|---|---|
| 0 | 1 | 2 | 6 | 6 | 1 luxury: 4 | 0 | 10 | +4 |
| I | 32 | 4 | 18 | 6 | 2 luxuries: 8 | 1 | 15 | −3 |
| II | 72 | 6 | 38 | 6 | 3 luxuries: 12 | 6 | 24 | −14 |
| III | 133 | 9 | 65 | 6 | 4 luxuries: 16 | 21 | 43 | −22 |
| IV | 161 | 12 | 100 | 6 | 5 luxuries: 20 | 37 | 63 | −37 |
| A wide seat in Tier II | 72 | 12 | 48 to 60 | 6 | 3 luxuries: 12 | 4 | 22 | −26 to −38 |

- A real seat does not reach these depths. Growth slows by 75% below zero, so the seat sits near −3 and has fewer citizens than it could feed. The balance column is the growth that the seat gives up.
- "Buildings" counts what a seat builds without cards:
  - the Garden (age 2: +1 happiness for every five citizens in its town);
  - the Public Bath (age 3: +1 happiness if its town is joined to the capital by road);
  - the Cathedral (age 3, a large building: +3 happiness).
- Wonders add more for the seat that builds them: the Temple of Artemis (+2 happiness), the Circus Maximus (+4, and +1 for each military building), the Theatre of Dionysus (+1 for each Amphitheater), Notre-Dame (+1 for each building that supplies faith) and Chichen Itza (+2 in each town keeping a rite).
- Six luxuries give extra happiness of their own, and Ivory gives +4.

**The size a happiness card should have.** A regular card should close about a third of the gap of the tier in which it is dealt: about 3 or 4 points in Tier I, 5 to 8 in Tier II, 8 to 12 in Tier III and 12 or more in Tier IV. A wide seat needs twice that, so the best cards for it pay by the town.

---

## 1. Every live card, Doctrine and leader ability that touches happiness

"Gives" is happiness for the typical seat of the table above, in the tier the card is dealt. "Later" is the same card in Tier IV, or in a wide seat of 12 towns.

### Generic and shared cards

| Card | Tier, rarity | Text | Gives when dealt | Later | Verdict |
|---|---|---|---|---|---|
| The Royal Household (generic) | T0, common | Your capital gains +3 culture and +2 happiness. | +2. It lifts the Tier 0 seat from +4 to +6, past the first bonus line. | +2 | Fine |
| The Herbalists' Charter (shared: Expansionist, Scientific) | T0, common, charter | Opens Herbals: workers may plant one Physic Garden in each town, on flat land with fresh water: +2 science and +2 happiness, and more science beside forest or jungle. | +4 (two towns) | +16 to +24 | Fine. The best supplier for a wide seat. |
| Common Festivals (generic) | T1, common | Every town gains +1 happiness. | +4 | +12 | Fine |
| The Public Peace (generic) | T2, common | While you are at peace, every town gains +2 food and +1 happiness. | +6 at peace, 0 at war | +12 at peace | Fine. The user set these numbers on 2026-11-18. |
| The Temple Baths (shared: Devotion, Expansionist) | T2, common | Each public work gives its town +2 faith and +1 happiness. | +9 (about 1.5 public works a town) | +36 | Fine, and strong late |
| The Good Years (generic) | T3, rare | Your bonus from spare happiness is doubled. | Reads. +20% science and culture at 5 spare, +40% at 10. | The same | Fine. Ruled to stay in the Astra file. It is dead for the 29 seats in 36 that go below zero. |
| The Settled Realm (generic) | T4, common | Every town gains +2 happiness. | +24 | +24 | Fine. Worth about 650 yield a turn to a seat below zero. |

A public work is a Granary, an Aqueduct, a Watermill, a Harbour, a Public Bath or a Cistern.

### Commerce

| Card | Tier, rarity | Text | Gives when dealt | Later | Verdict |
|---|---|---|---|---|---|
| The Market Writ | T1, uncommon | +1 authority and +1 happiness for every two Markets in your empire. | +1 and +1 (two Markets) | +6 and +6 | **Needs a buff** |
| The Garum Works | T1, uncommon | +1 happiness for each fishing boat in your borders. | +2 or +3 on a coast, 0 inland | +6 to +8 | Fine. It is a card for one kind of map. |
| Corner the Market | T2, uncommon, commission | Goal: hold three copies of one luxury. Reward: +2 happiness for each different luxury you hold. | +6 to +8 after the goal | +10 to +12 | Fine |
| The Capitulations | T3, uncommon | Each foreign town with your trading post lends you a luxury you lack. | +8 to +12 (each lent luxury gives 4) | The same | Fine |
| The Casa da Índia | T4, rare | Your cards count every copy of a luxury you hold. Extra copies pay the luxury's yields but give no extra innate happiness. | Nothing alone. It doubles Corner the Market's reward or more. | The same | Fine. Ruled in the Astra file. |
| The Forbidden Silks (Doctrine) | T2 | Your luxuries give twice their happiness. You cannot lend luxuries in deals. | +12 (three luxuries) | +20 | Fine, and strong. The drawback locks a choice. It does not take a yield away. |

### Devotion

| Card | Tier, rarity | Text | Gives when dealt | Later | Verdict |
|---|---|---|---|---|---|
| The Temple Storehouses | T1, common | Temples give +2 food and +2 happiness. | +4 (two Temples) | +16 to +24 | Fine |
| The Deaconries | T2, common | Devout towns gain +1 happiness for every four citizens. | +6 (six devout towns of about six citizens) | +24 | **Needs a small buff** |
| Commission: The State Church | T2, uncommon, commission | Goal: hold six towns, all devout. Reward: +1 happiness for every two devout towns. | +3 after the goal | +6 | **Needs a buff.** The Astra file left its number open. |
| The Cathedral Works | T3, common | Cathedrals give +8 science and +2 happiness. | +6 (three Cathedrals), and +24 science | +10 | Fine |
| The Two Swords | T3, common | +1 happiness for every two points of spare authority. | 0 to +2 (spare authority is usually 0 to 4) | +9 with a card that makes towns cheap | **Needs a buff** |
| The Poor Tables | T4, common | +1 happiness for every 20 faith you make each turn. | +6 for a median seat, +12 to +20 for a Devotion seat | The same | Fine |
| The Rites of Zhou (Doctrine) | T1 | Each town holding a rite gains +2 food and +2 happiness. | +4 (two towns under a rite) | +24 if every town keeps a rite | Fine |
| The Patrimony of Peter (Doctrine) | T2 | Your holy city's citizens demand no happiness. | +8 to +10 | +20 | Fine |

Two follower beliefs also supply happiness: The Quiet Hours (each building that supplies faith gives +2 culture and +1 happiness in a town that follows) and Temple Spires (unlocks the Wat: +3 happiness, and +1 faith for every two citizens).

### Dominion

| Card | Tier, rarity | Text | Gives when dealt | Later | Verdict |
|---|---|---|---|---|---|
| Martial Law | T1, common | Each garrisoned unit grants its city +2 happiness and +4 food. | +8 (four garrisoned towns) | +24 | Fine, and strong. It is the best common happiness card in the game. |
| Total War | T3, rare | While you are at war: your military units gain +4 strength and +1 movement, and every city demands +2 more happiness. | **−18** at war (nine towns) | −24 | **The drawback is now too large.** Change it. |

### Expansionist

| Card | Tier, rarity | Text | Gives when dealt | Later | Verdict |
|---|---|---|---|---|---|
| The Grain Dole | T2, common | Towns of 10 or more citizens gain +4 happiness. | +4 (one big town) | +24 tall, 0 wide | Fine for a tall seat. Nothing for a wide one. |
| The Waterworks | T2, common | Aqueducts give +3 happiness. | +6 (two Aqueducts, an age 3 building) | +36 | Fine, and strong late |
| The Gift of the River (Doctrine) | T1 | Worked tiles beside a river gain +1 food and +1 production. Towns away from fresh water cost 3 more happiness. | −3 (one dry town) | −12 wide | **The drawback is now too large.** |
| The Curator of Waters (Doctrine) | T2 | Public works give +2 happiness and are built 50% faster. | +18 (nine public works) | +72 | Strong. Leave it. See "combos" below. |
| The Censors (Doctrine) | T2 | When the world takes a census, each of your towns gains a citizen. If you lead the census, each of your towns also gains +1 happiness for the rest of the game. | 0, then +6 for each census led | +12 for each | Fine |
| The Contented City (Doctrine) | T3 | Your citizens ask 20% less happiness. Your gold income is halved. | +13 (65 citizens), for half the seat's gold | +20 | **Soften the drawback.** |

### Magisterial

| Card | Tier, rarity | Text | Gives when dealt | Later | Verdict |
|---|---|---|---|---|---|
| The Keepers of Wonders | T1, common | Each wonder you hold gives +2 happiness, and +1 food, production, science, culture and faith in its town. | +2 (one wonder) | +8 to +10 | Fine. Part C proposes "+2 happiness and +1 authority" for each wonder. That keeps the happiness. |
| The Senate Charter | T2, uncommon, charter | Unlocks the Assembly Hall in your capital: one more Wildcard chair and +3 happiness. | +3 | +3 | Fine. The chair is the point. |

### Scientific

| Card | Tier, rarity | Text | Gives when dealt | Later | Verdict |
|---|---|---|---|---|---|
| The Curators of Works | T0, common | Public works give +1 science and +1 happiness. | +2 | +36 | Fine. Small at first, strong late. |
| The Reading Rooms | T1, common | Towns with a Library gain +1 happiness for every five citizens. | +1 (only the capital has five citizens) | +12 to +20 | **Weak when dealt.** Ruled as a new card in the Astra file. |
| The Garden of Epicurus | T3, rare | The bonus from spare happiness has no upper limit. | Reads. +10% science and culture for every 5 spare. | The same | Fine. Ruled in the Astra file. |
| The Hippodamian Plan (Doctrine) | T2 | Your towns of ten or more citizens ask 30% less happiness. Towns you found cost 1 more authority. | +3 to +7 | +25 | Fine as text. See the flag below. |

### Leaders

| Leader | Decks | Ability | Gives | Verdict |
|---|---|---|---|---|
| Pachacuti | Expansionist + Commerce | Every city joined to your capital by road pays +1 happiness and +1 production. | +3 in Tier I, +11 with 12 towns | Fine |
| Cyrus the Great | Expansionist + Magisterial | Cities joined to your capital by road gain +1 happiness, and +1 culture for each Order in a Civic or Wildcard chair. His Paradise Garden improvement gives +1 happiness, one in each town. | +3 to +6 in Tier I, +22 with 12 towns | Fine |
| Justinian | Devotion + Magisterial | Each Holy Site gives +5 production. Each Holy Site a citizen works gives your empire +2 happiness. | +2 to +4 | Fine |

Emperor Taizong (garrisoned cities pay +1 happiness and +15% culture) is retired in `data/leaders.json`, so no seat plays him.

### Cards that read happiness today

| Card | Text | Note |
|---|---|---|
| The Good Years (generic, T3, rare) | Your bonus from spare happiness is doubled. | In every seat's pool |
| The Garden of Epicurus (Scientific, T3, rare) | The bonus from spare happiness has no upper limit. | Scientific seats only |
| The Two Swords (Devotion, T3, common) | +1 happiness for every two points of spare authority. | Makes happiness. It does not read it. |

The great scholar Hypatia has a legacy that pays science while happiness is not below zero. So the test "happiness is not below zero" exists in the data.

---

## 2. The buffs and changes

Cards with the verdict "fine" are not listed again.

### 2.1 Cards that take happiness away

The user dislikes plain penalties. All three cards below were written when a deficit cost nothing until −10.

| Card | Today | Proposed | Reason |
|---|---|---|---|
| **Total War** (Dominion, T3, rare, Military) | "While you are at war: your military units gain +4 strength and +1 movement, and every city demands +2 more happiness." | "While you are at war and your happiness is not below zero: your military units gain +6 strength and +1 movement." | See below. |
| **The Gift of the River** (Expansionist Doctrine, T1) | "Worked tiles beside a river gain +1 food and +1 production. Towns away from fresh water cost 3 more happiness." | "Worked tiles beside a river gain +1 food and +1 production. Towns away from fresh water cost 1 more happiness." | A wide seat with four dry towns pays 12 happiness today, which is 24% of four yields. At 1 it pays 4. The Doctrine still asks the player to settle on rivers. |
| **The Contented City** (Expansionist Doctrine, T3) | "Your citizens ask 20% less happiness. Your gold income is halved." | "Your citizens ask 25% less happiness. Your towns make 25% less gold." | Half of all gold is the harshest drawback on any live Doctrine, and it makes the Doctrine useless to the Expansionist and Commerce pair. The Hippodamian Plan (Scientific Doctrine: towns of ten or more citizens ask 30% less happiness; towns you found cost 1 more authority) gives more for less. The new numbers give +16 happiness at 65 citizens and +25 at 100. |

**Total War, in detail.**
- Today, at nine towns, the card costs 18 happiness while at war. That is 36% of gold, science, culture and faith. In age 4 that is about 480 yield a turn, for +4 strength on units of 45 to 80 strength. The power bar asks +6 for a regular Tier III combat card and +12 for a strong one.
- The proposal keeps the idea that a long war needs a content people. But the player now earns the bonus and is not charged for the card. If the war drags the seat below zero, the bonus stops, and the player sees why.
- It is Dominion's card that reads happiness (section 4).
- Shape: the tests `atWar` and `happinessNonnegative` both exist. I did not verify that one `conditionRule` can hold two tests. If it cannot, one rule nests inside the other.
- Flag: `docs/decks/deck-design.md` names Total War as the model of a card with a drawback. The principle says "conditional or a drawback", so a condition still fits it. The doc line would need a new example.

Two more cards add citizens at once, and so cost happiness under the new rule. I propose no change, but the user should know:
- The Seven Fat Years (Expansionist, T2, uncommon: on draft, each of your towns gains a citizen) costs a 12-town seat 12 happiness on the turn it is drafted.
- The Censors (Expansionist Doctrine, above) does the same at each census, and pays it back only if the seat leads the census.

### 2.2 Cards that give too little when they are dealt

| Card | Today | Proposed | Reason |
|---|---|---|---|
| **The Market Writ** (Commerce, T1, uncommon, Civic) | "+1 authority and +1 happiness for every two Markets in your empire." | "+1 happiness for each Market, and +1 authority for every two Markets." | A Tier I seat has two Markets, so the card gives +1 and +1. An uncommon should close the Tier I gap. At one for each Market it gives +2 when dealt, +5 in Tier II and +12 late. The authority stays, because the user ruled today that authority must be harsh. |
| **The Deaconries** (Devotion, T2, common, Civic) | "Devout towns gain +1 happiness for every four citizens." | "Devout towns gain +1 happiness for every three citizens." | It has two conditions (a religion, and a devout town) and gives +6, the same as Common Festivals (generic, T1: every town gains +1 happiness) gives with none. At three it gives +12 in Tier II. It also beats the Garden building (+1 for every five citizens), which every seat can build. |
| **Commission: The State Church** (Devotion, T2, uncommon, Wildcard) | "Goal: hold six towns, all devout. Reward: +1 happiness for every two devout towns." | "Goal: hold six towns, all devout. Reward: +1 happiness for every devout town." | The goal is hard: one town of another faith blocks it. The reward is +3. The Astra file took away the reward's authority and left the happiness number open (its open point 15). The review text there already said "for every devout town". This gives +6 at the goal and +12 late. |
| **The Two Swords** (Devotion, T3, common, Civic) | "+1 happiness for every two points of spare authority." | "+1 happiness for each point of spare authority." | A seat has 0 to 4 spare authority unless it builds for it, so the card gives 0 to 2 in a tier where the gap is −22. At one for one, a seat with The Caliphate (Devotion, T3, rare: devout towns cost 1 authority) gets about +18. Parts A and C propose more cards that raise spare authority. Each of them is then worth more here. |
| **The Reading Rooms** (Scientific, T1, common, Civic) | "Towns with a Library gain +1 happiness for every five citizens." | "Towns with a Library gain +1 happiness for every four citizens." | Flag: the user ruled this card as new in the Astra file ("great"). In Tier I only the capital has five citizens, so it gives +1. At four it gives +3. It is low on my list, because a Scientific seat is tall and the card grows with it. |

### 2.3 Nothing is too strong

I mark no card "too strong".
- Martial Law (Dominion, T1: each garrisoned unit grants its city +2 happiness and +4 food) and The Curator of Waters (Expansionist Doctrine, T2: public works give +2 happiness and are built 50% faster) are the two strongest suppliers. Each asks the player to do something on the map for it. Leave both.
- The user asked for a few broken combos. Happiness has three today, and each uses general quantities:
  - **The public work.** The Curator of Waters (+2 for each public work), The Temple Baths (shared, T2: each public work gives +2 faith and +1 happiness) and The Curators of Works (Scientific, T0: public works give +1 science and +1 happiness) make each public work give +4 happiness. Three public works in each of 12 towns is +144. I did not verify whether The Water Boards (Expansionist, T3: your public works yield twice as much) also doubles the happiness.
  - **The luxury.** The Forbidden Silks (Commerce Doctrine: luxuries give twice their happiness) with The Capitulations (Commerce, T3: each foreign town with your trading post lends you a luxury you lack) and Corner the Market (Commerce, T2 commission: +2 happiness for each different luxury): eight luxuries give +80.
  - **No limit, doubled.** The Garden of Epicurus (no upper limit on the bonus) with The Good Years (the bonus is doubled) pays +20% science and culture for every 5 spare happiness. The user approved this pair in the Astra file.

---

## 3. Which decks are short of happiness

The need depends on how the deck plays. A wide empire asks about twice what a tall one asks (the table in "How much happiness a seat needs").

| Deck | How it plays | Its suppliers (Orders and Doctrines) | Short? |
|---|---|---|---|
| **Dominion** | Wide, by capture. Each captured town brings its citizens at once. | One: Martial Law (T1). Total War takes happiness away. | **Yes, the shortest.** A seat that misses Martial Law in Tier I is dealt nothing later, because only the current tier is dealt. |
| **Expansionist** | Wide by settling, or tall by water. | The Herbalists' Charter (shared, T0), The Temple Baths (shared, T2), The Grain Dole (T2), The Waterworks (T2), and three Doctrines. | **Yes for the wide seat, before age 3.** The Grain Dole needs towns of ten citizens. The Waterworks needs Aqueducts, an age 3 building. The Doctrines are one offer in four tiers. |
| **Commerce** | Middle. Luxuries are its happiness. | The Market Writ (T1), The Garum Works (T1), Corner the Market (T2), The Capitulations (T3), The Forbidden Silks (Doctrine). | No, after the buff to The Market Writ. |
| **Devotion** | Middle to wide. | Six Orders across Tiers I to IV, two Doctrines, two beliefs. | No. It has the most. Its cards need a religion first. |
| **Scientific** | Tall. | The Curators of Works (T0), The Herbalists' Charter (shared, T0), The Reading Rooms (T1), The Hippodamian Plan (Doctrine). | No. A tall seat asks less, and all its suppliers come early. |
| **Magisterial** | Tall. Wonders and the capital. | The Keepers of Wonders (T1), The Senate Charter (T2). Wonders themselves give happiness. | A little. It is fine alone, and short when it is paired with Dominion. The Dominion fix covers that seat. |

### The fix with the fewest cards

Three changes to existing cards. No new card.

| Card | Today | Proposed | What it fixes |
|---|---|---|---|
| **Stockpiles** (Dominion, T2, common, Economic) | "Cities gain +8 food per defensive building." | "Cities gain +4 food and +1 happiness per defensive building." | Dominion gets a supplier in Tier II, the longest tier. A defensive building is a Palisade, Stone Walls or a Castle. A captured town keeps its walls, so the card pays in the towns that cause the problem. About +6 when dealt, and +20 or more late. |
| **Commission: The First Province** (Dominion, T1, uncommon, Wildcard) | "Goal: capture a town. Reward: towns you captured gain +5 food and +5 gold." | "Goal: capture a town. Reward: towns you captured gain +5 gold and +2 happiness." | It pays the conqueror in the towns he takes. Five captured towns give +10. The food goes, because a seat below zero grows 75% slower and the food is lost. |
| **The Road Towns** (Expansionist, T1, common, Economic) | "Towns joined to your capital by road gain +4 production." | "Towns joined to your capital by road gain +4 production and +1 happiness." | The wide Expansionist seat gets a supplier that pays by the town, in Tier I, before the gap opens. About +3 when dealt and +11 with 12 towns. |

- If the user wants only one Dominion change, take Stockpiles.
- The Road Towns links to part A. Part A proposes that The Road Home (Expansionist, T0 and T1: each town you found is joined to your nearest town by road) also joins captured towns. A captured town then pays The Road Towns at once, which helps the Dominion and Expansionist seat.
- The Road Towns matches what two leaders already do (Pachacuti and Cyrus the Great, above), and what the Public Bath does. So "a town on the road is content" is already a rule the player knows.
- An option I do not recommend: about 35 retired happiness cards are still in the data. The user cut most of them after the playtest note "too much happiness in the game". The rule has changed since, but three changed cards do the job with less to read.

---

## 4. Cards that read spare happiness

Today two cards read spare happiness, and both are Tier III rares. Spare authority has about ten readers. The proposals below add one reader to each deck that has none, and each pays in that deck's own currency.

**One new count.** The count "spare authority" exists (`authoritySurplus`). Its twin for happiness does not. Three cards below need it. This is the only new shape in this file. The cards marked "existing shape" need nothing.

**A flag first.** In the Astra file the user cut The Learned Leisure ("Your capital gains +3 science for each point of spare happiness") with the one word "cut". I do not know if the user disliked the shape or only that card. So none of the cards below pays science, and Scientific gets no new reader. If the user dislikes every "for each point of spare happiness" card, only Total War and The Breadbasket below remain.

| Deck | Card | Today | Proposed | Pays in | New? |
|---|---|---|---|---|---|
| Dominion | **Total War** (T3, rare, Military) | "While you are at war: your military units gain +4 strength and +1 movement, and every city demands +2 more happiness." | "While you are at war and your happiness is not below zero: your military units gain +6 strength and +1 movement." | Strength | Changed card. Existing shape. |
| Commerce | **Private Patronage** (T2, uncommon, Economic) | "Towns gain +25% gold." | "Towns gain +5% gold for each point of spare happiness." | Gold | Changed card. New count. |
| Devotion and Magisterial | **The Festival Calendar** (shared, T2, uncommon) | "Cities keeping a rite gain +30% food and +30% culture." | "Cities keeping a rite gain +3% culture and +3% faith for each point of spare happiness." | Faith and culture | Changed card. New count. |
| Expansionist | **The Kermis** (T2, common, Economic) | New | "Each town gains +1 food and +1 production for each point of spare happiness." | Food and production | **New card.** New count. |
| Expansionist | **The Breadbasket** (T2, uncommon, Economic) | "A town told to stop growing adds its food surplus to its production." | "A town that is told to stop growing, or that cannot grow because your happiness is too low, adds its food surplus to its production." | Production | Changed card. A wider condition. Small extension, not verified. |
| Scientific | The Garden of Epicurus (T3, rare) | "The bonus from spare happiness has no upper limit." | No change. | Science and culture | Exists. Ruled. |

### Notes on each

**Private Patronage (Commerce).**
- At 5 spare happiness it pays what it pays today. A Commerce seat reaches 5 more easily than any other seat, because each luxury gives 4, and The Forbidden Silks (Doctrine: luxuries give twice their happiness) makes that 8.
- With The Forbidden Silks and Corner the Market (commission reward: +2 happiness for each different luxury), a seat with four luxuries has about 20 spare. The card then pays +100% gold. That is a combo of the size the user asked for.
- Its floor is zero in a seat below zero. That is a real loss against today's card. I accept it because Commerce has enough flat gold cards and no card that makes its luxuries matter after the tenth point of happiness.
- Suppliers at or before Tier II in a Commerce seat: The Market Writ (T1), The Garum Works (T1), Corner the Market (T2), The Royal Household (generic, T0: the capital gains +3 culture and +2 happiness), Common Festivals (generic, T1: every town gains +1 happiness), The Public Peace (generic, T2: at peace, every town gains +2 food and +1 happiness). Six, before the partner deck.
- Flag: `docs/decks/deck-design.md` says Commerce stays out of civic life (happiness, authority and government). This card reads happiness and pays gold, so it stays an Economic card. The user may still read it as crossing that line.

**The Festival Calendar (Devotion and Magisterial).**
- A shared card is dealt to every seat that holds either deck, so one change serves two decks.
- The food goes. Food in a town under a rite is worth less now, and the Devotion seat has The Naming Feasts (Devotion, T3: towns keeping a rite gain +1 food for each citizen) for that.
- At 10 spare it pays +30% culture and +30% faith in each town keeping a rite. With The Rites Commonwealth (Devotion, T1, rare: a rite your capital starts is kept by every town you hold) that is every town.
- For Magisterial, culture is the draft currency, so spare happiness becomes more Order hands.
- Suppliers at or before Tier II. Devotion: The Temple Storehouses (T1: Temples give +2 food and +2 happiness), The Deaconries (T2: devout towns gain happiness by their citizens), The Temple Baths (shared, T2: each public work gives +2 faith and +1 happiness), and the Doctrine The Rites of Zhou (each town holding a rite gains +2 food and +2 happiness), which pays in the same towns. Magisterial: The Keepers of Wonders (T1: each wonder gives +2 happiness), The Senate Charter (T2: the Assembly Hall gives a chair and +3 happiness), and the three generic cards named above.

**The Kermis (Expansionist, new).** A kermis was the yearly fair and feast of a village in the Low Countries.
- Tier II, common, Economic. It is the twin of The Missi Dominici (shared by Dominion and Expansionist, T2: each town gains +1 science and +1 culture for each point of spare authority).
- Theme and role: the tall "waterworks" theme, a multiply card. It pays what Expansionist is paid in.
- Power: six towns at 5 spare happiness is +30 food and +30 production. The Tier II bar is 35 to 60 for a regular card and 100 for a headline.
- It corrects itself. The food grows the towns, and each new citizen takes a point of spare happiness away. A tall seat has many spare points and few towns. A wide seat has many towns and few spare points.
- Floor: zero below zero. Ceiling: with The Curator of Waters (Doctrine: public works give +2 happiness) a seat can hold 20 or more spare.
- Attention: none. The player already watches the happiness number.
- Suppliers at or before Tier II in an Expansionist seat: The Herbalists' Charter (shared, T0: a Physic Garden in each town gives +2 science and +2 happiness), The Road Towns as proposed (T1), The Grain Dole (T2: towns of 10 or more citizens gain +4 happiness), The Waterworks (T2: Aqueducts give +3 happiness), The Temple Baths (shared, T2), and the generic cards.
- The name is not used in `data/` or `docs/`. I first chose "The Harvest Home", which an old row in `data/statecraft.json` already holds.

**The Breadbasket (Expansionist).**
- This card reads the bad side of the meter. A wide empire at −10 cannot grow. Today its food is wasted. With this change every town turns its food surplus into production.
- So a wide Expansionist seat has a real choice: fix its happiness, or stay unhappy and build. It still pays 2% of four yields for each point below zero.
- It also pairs with the levy cards. Levy of the Land (Expansionist, T1: a town may spend a citizen for production equal to the food it took to grow) removes a citizen, and so gives a point of happiness back.
- I did not verify how the card tests "told to stop growing". The second case reads the growth rule at −10 (`meters.growthStifle`).

**Scientific.** The Garden of Epicurus is its reader, and The Good Years is in its pool. Part B proposes that The Free Cities (Scientific, T1, uncommon: while you hold at most five towns, your towns build buildings and wonders 20% faster) reads towns of eight or more citizens. I leave that card to part B.

### What the theme looks like after these changes

| Deck | Supplies | Reads |
|---|---|---|
| Dominion | Martial Law, Stockpiles, The First Province | Total War |
| Expansionist | The Road Towns, The Herbalists' Charter, The Grain Dole, The Waterworks, The Temple Baths, four Doctrines | The Kermis, The Breadbasket |
| Commerce | The Market Writ, The Garum Works, Corner the Market, The Capitulations, The Forbidden Silks | Private Patronage |
| Devotion | Six Orders, two Doctrines, two beliefs | The Festival Calendar |
| Scientific | The Curators of Works, The Herbalists' Charter, The Reading Rooms, The Hippodamian Plan | The Garden of Epicurus |
| Magisterial | The Keepers of Wonders, The Senate Charter | The Festival Calendar |
| Generic | The Royal Household, Common Festivals, The Public Peace, The Settled Realm | The Good Years |

Every card named in this table is described in sections 1 to 4.

---

## Flags: cards that an earlier ruling covers

| Card | The ruling | What this file does |
|---|---|---|
| The Public Peace (generic, T2: at peace, +2 food and +1 happiness in every town) | The user, 2026-11-18: "too strong, +2 food and +1 happiness". | No change. |
| The Good Years (generic, T3, rare: the bonus from spare happiness is doubled) | The Astra file: it stays. | No change. |
| The Garden of Epicurus (Scientific, T3, rare: the bonus has no upper limit) | The Astra file: new, "great". | No change. |
| The Reading Rooms (Scientific, T1: Library towns gain +1 happiness for every five citizens) | The Astra file: new, "great". | Proposes "every four". Number only. Low priority. |
| The Hippodamian Plan (Scientific Doctrine: big towns ask 30% less happiness; founded towns cost 1 more authority) | The Astra file: new, "great". | No change. Note: the user ruled today that each point of authority below zero costs 4% of three yields. The drawback is harsher than when the user approved it. |
| Commission: The State Church (Devotion, T2: six devout towns; +1 happiness for every two) | The Astra file: the authority goes; the happiness number is open point 15. | Proposes "+1 for every devout town". |
| The Casa da Índia (Commerce, T4, rare: cards count every copy of a luxury; extra copies give no innate happiness) | The Astra file: settled. | No change. |
| The Sed Festival (Magisterial, T2: on draft, a free great-person draft) | The Astra file: "sed festival is fine." | Not touched. I considered it for Magisterial's reader and left it. |
| The Learned Leisure (cut: the capital gains +3 science for each point of spare happiness) | The Astra file: "cut". | Not proposed again. See the flag in section 4. |
| The Keepers of Wonders (Magisterial, T1: each wonder gives +2 happiness and five yields) | Part C proposes "+2 happiness and +1 authority". | No change here. Both versions keep the happiness. |
| Total War (Dominion, T3, rare) | `docs/decks/deck-design.md` names it as the model of a drawback. | Proposes a condition in place of the drawback. |

## Questions for the user

1. **Cards that pay for each point of spare happiness.** You cut The Learned Leisure. Do you accept the shape for gold, faith and culture, and food and production (Private Patronage, The Festival Calendar, The Kermis)? I recommend yes: spare authority has about ten such cards and spare happiness has none.
2. **Total War.** Do you want the condition ("happiness is not below zero"), or the card with no drawback at all? I recommend the condition.
3. **Commission: The State Church.** Is "+1 happiness for every devout town" the number you meant in the Astra file? I recommend yes.

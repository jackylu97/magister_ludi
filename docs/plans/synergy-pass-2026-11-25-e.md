# Synergy pass, part E: purchases outside Commerce and Devotion, and citizens spent, 2026-11-25

The user, 2026-11-25 (`docs/flags.md`, "After the three-state bot comparison"): "I think purchasing is a good theme, in that the other decks could get utility cards that aren't necessarily a main thread. I think spending citizens can also be more widely available."

This file is a design review. It changes no data, no code and no test. No test and no bot game was run for it. Nothing here is ruled. Numbers are first guesses for a playtest.

It follows parts A, B and C (`synergy-pass-2026-11-25-{a,b,c}.md`) and does not repeat them. Where a proposal there touches these two threads, this file refers to it.

## The user's comments

None yet. Rulings go here and outrank the text below.

## The six changes I would make first

| # | Deck | Card | Today | Proposed | Shape |
|---|---|---|---|---|---|
| 1 | Devotion | **The Oblates** (new, Tier I, uncommon, Civic) | New. Devotion has no card that lets a town spend a citizen. | "Your holy city may spend a citizen for faith equal to ten times its citizens." | Exists. The wonder The Pyramid of the Sun already uses it. |
| 2 | Scientific | **The Wandering Scholars** (new, Tier II, uncommon, Civic) | New. Scientific has no card that lets a town spend a citizen. | "Towns of twelve or more citizens may spend a citizen for science equal to ten times their citizens." | Exists, the same shape as row 1. |
| 3 | Magisterial | **The Workers' Town** (new, Tier II, uncommon, Civic) | New. Magisterial has one card that spends a citizen and none that rewards it. | "Needs a levy. Each time a town spends a citizen, gain culture equal to five times its citizens." | Exists: a payout on the `levy` moment, sized by the town. |
| 4 | Dominion | **The Soldiers' Households** (new, Tier I, uncommon, Civic) | New. Dominion can turn citizens into soldiers and has no reward for it. | "Needs a levy. After a town spends a citizen, it gains +3 happiness for ten turns." | Exists: the shape of Seasonal Levies (after a levy, +60% food for ten turns). |
| 5 | Dominion | **The Victor's Works** (new, Tier II, uncommon, Economic) | New. Dominion makes gold from war and has no card of its own that spends it. | "In towns you captured, your gold buys 100% more." | Exists: a purchase discount with a town scope. |
| 6 | Five decks | One wording rule: **a card that makes a thing faster to build also makes it cheaper to buy.** It changes The Spear Makers (Dominion), The Land Hunger (Expansionist), The City Architects (Scientific), The Cornerstone (Magisterial) and The Old Patterns (generic). | Each says "+X% production toward" a kind of thing, or "build it X% faster". | Each says the thing "costs X% less to build and to buy". The texts are in section A2. | Exists: a purchase discount row beside the production row. |

Three more new cards follow in the sections below: The Centuriation (Expansionist: hexes cost half as much gold), The City Benefactors (Scientific: in towns of ten or more citizens, gold buys 50% more buildings) and The Free Companies (Commerce: the capital may spend a citizen for gold).

Two small extensions serve all of thread B:
- One moment and one running count for "a citizen spent". Part B asked for the same count for The Martyrology (Devotion, Tier I: gains +2 faith and +2 culture each time one of your units dies in battle).
- One more bank, gold, on the levy that pays a bank. Only The Free Companies needs it.

## Two corrections to the brief

The live data (`data/decks/expansionist.json`) puts two cards in Expansionist, not where the brief placed them:
- The Doctrine Human Sacrifice (Tier II: towns may levy every two turns instead of every five, and the capital may levy a citizen to perform a rite across the empire) is an Expansionist Doctrine. Devotion has no levy today.
- The Corvée (Tier IV, uncommon: towns may levy a citizen toward the Magnum Opus) is an Expansionist card. Magisterial's one levy card is The Friends of Khufu (Tier I, uncommon: a town building a wonder may spend a citizen for production equal to 25% of the wonder's cost).

So today a seat without Expansionist has little access to the levy. That makes the user's request larger than it looks.

## Rulings this file must not undo

From `docs/plans/card-changes-for-astra-2026-11-24.md`:
- The levy loop stays as a broken combo, with no card changes: Levy of the Land (Expansionist, Tier I and II, common: a town may spend a citizen for production equal to the food it took to grow, once every five turns), The Mit'a (Expansionist, Tier III, uncommon: a citizen spent on a levy returns to its town twenty turns later), the Doctrine Human Sacrifice and The Corvée. "Not to build: any change to Levy of the Land, Seasonal Levies or The Mit'a."
- The Pyramid of the Sun (wonder, age 2) is ruled: its levy pays 5 faith, 5 science and 3 renown for each citizen the town had. The user dropped a rise to 10 faith.
- Land Speculation (Commerce, Tier 0: buying a hex grants 6 culture). The number 6 is the user's.
- The Gilded Scaffold (Commerce, Tier III, rare: you may buy world wonders with gold) lost its penalty.
- Bought and Paid For (Commerce, Tier IV, rare: +2% production and culture for each building bought with gold or faith, at most +30%) counts both banks.
- Scientific gets no more combat cards for now.

No proposal below changes the text of a ruled card. Three proposals touch one, and each says so: section B2 (the Pyramid of the Sun in the holy city), section B3 (the levy loop gains new outlets) and section A3 (The Gilded Scaffold gains a discount from other cards).

From the simplification pass of 2026-11-10 (`docs/decks/expansionist.md`): The Labour Rolls (+1% production and food for every two citizens levied this game, at most +30%) was cut as "one of the capped 'for every X this game' cards", and The Trained Bands (units raised by a levy start as Veterans) was cut because too few cards raised units by levy. I do not bring either back.

---

# Thread A. Purchases

## A1. What exists today

**How buying works** (`src/sim/purchase.ts`):
- Gold buys any unit or building the town could build, at 4 gold for each hammer of its full cost. Gold also buys hexes.
- Faith buys religious units. It buys ordinary things only where a card, a belief or a building allows it, at 2 faith for each hammer.
- Culture buys one thing: a wonder at the front of the queue, under Magnificence (Magisterial, Tier III, rare: one culture for each hammer the wonder still needs).
- A town buys one unit of each class each turn. Buildings have no limit.
- A wonder is never for sale, unless a card says so.
- A bought thing arrives through the same routine as a built thing. So every card that reads "a unit gained" or "a building finished" already pays on a purchase.

**Median gold each turn in bot games** (`.claude/skills/card-design/references/power-bar.md`): 5 in age 1, 19 in age 2, 47 in age 3, 298 in age 4. A Library costs 204 gold, a Market 356 and a University 2,080 (`docs/production-costs.md`). So a seat without Commerce buys something about once every ten turns until age 4. That is a good rate for a utility card: a moment the player notices, with little to manage.

**Cards that supply the act** (make buying possible or cheaper):

| Deck | Card | Tier | Short text |
|---|---|---|---|
| Commerce | The Open Market | 0, rare | Your gold buys 25% more. |
| Commerce | The Planters' Charter | I | Unlocks the Plantation House, a building you buy with gold. |
| Commerce | The Gilded Scaffold | III, rare | You may buy world wonders with gold. |
| Commerce | Merchant Princes | III, rare | You may buy great-person drafts with gold. |
| Commerce, Doctrines | The Apoikia (I), The Laurion Leases (I), The Flying Money (II), The Turnpike Trusts (III), The Opera del Duomo (IV) | | Gold buys more of one kind of thing: settlers and workers; hexes with a resource; units and buildings in towns with a gold building; caravans; the Magnum Opus. |
| Devotion | Consecrated Labor | I | Towns with a Shrine may buy settlers and workers with faith. |
| Devotion | The Gifts of the Faithful | I | Towns with a Shrine may buy culture and faith buildings with faith. |
| Devotion | The Offering Chests | II, rare | Your faith buys 25% more. |
| Devotion | The Pious Masons | III, rare | Towns with a Cathedral may buy a half-built wonder with faith. |
| Devotion, Doctrines | The Canons of the Holy Sepulchre (III), The House of Worship (III) | | Faith buys 40% more in towns with a holy site; four faith houses bought with faith. |
| Dominion + Devotion | The Shrine Guards | I | Towns with a Shrine may buy melee units with faith. |
| Dominion + Commerce | The Chartered Company | III | Unlocks the Company Guard, a melee unit you buy with gold. |
| Devotion + Magisterial | Sacred Patronage | III, rare | You may buy a great-person draft with faith. |
| Magisterial | Magnificence | III, rare | You may buy a wonder you are building with culture. |

**Cards that read the act:**

| Deck | Card | Tier | Short text |
|---|---|---|---|
| Commerce | Land Speculation | 0 | Buying a hex grants 6 culture. |
| Commerce | Civic Receipts | I | Buying a building grants culture equal to 25% of the gold paid. |
| Commerce | The Strongbox | I | Gains +1 science and +1 culture each time you buy with gold, up to +15. |
| Commerce | The Ten Thousand | I | Military units bought with gold start as Veterans. |
| Commerce | Names in Stone | II, rare | +1% science and culture for every 200 gold spent buying this game, at most +30%. |
| Commerce | The Endowment | III | Buying a building grants science equal to 25% of the gold paid. |
| Commerce | A Guild Commission | III | Goal: buy five buildings with gold. Reward: a free great-person draft. |
| Commerce | The Double Entry | III, rare | Cards that pay when you buy something pay twice. |
| Commerce | Bought and Paid For | IV, rare | +2% production and culture for each building bought with gold or faith, at most +30%. |
| Devotion | The Second Prophet | II | Prophets and apostles you buy start with one extra charge. |
| Devotion | The Fabric Fund | III | Buying a building with faith grants its town production equal to a quarter of the faith paid. |
| Devotion | The Offered Stones | III | +4 culture for each building bought with faith. |
| Devotion | The Consecration Feast | III | Finishing or buying a faith building grants its town food and culture equal to ten times its population. |
| Devotion | The Soldiers of God | IV | Military units bought with faith gain +6 strength. |
| Commerce + Devotion | The Votive Accounts | I | Gains +1 culture and +1 faith each time you buy with gold or faith, or start a rite, at most +20. |
| Dominion + Commerce | The Army Contractors | II | Buying a military unit grants its town production equal to a quarter of the gold paid. |
| Dominion + Commerce | Mercenary Contracts | III | Military units you buy cost no upkeep for twenty turns. |
| Dominion + Commerce | Professional Soldiers | III | Units you purchase gain +3 combat strength. |
| Commerce + Magisterial | The Patrons' Ledger | II | Buying a building grants renown equal to 10% of the gold paid. |

**The other four decks, counted alone:**

| Deck | Supplies the act | Reads the act | Makes gold to spend |
|---|---|---|---|
| Dominion | Nothing of its own. The Doctrine The Marian Reforms (military units cost no upkeep, towns build them 25% more slowly, "buying them is unaffected") points at buying and does not help it. | Only through "a unit gained": The Gathering Host (gains +1 science and +1 culture for each military unit gained), The Training Cadre (units gained in a Barracks town start as Veterans). | War Foundries (Barracks towns gain gold equal to 30% of their production), Spoils of War (a pillage grants 50 gold and 15 culture), The Victory Mint (a capture grants gold equal to sixty times the town's population), The Mesta (pastures and camps give +4 food, production and gold). |
| Expansionist | Nothing. | Nothing. | The Quitrents (+1 gold for every two hexes owned), Smallholdings (farms and pastures give +1 food and +1 gold). |
| Scientific | Nothing. The Doctrine The Workshops of Syracuse (units gain +5 strength and cost 50% more to build and to buy) makes buying dearer. | Only through "a building finished": The Apprentices (science equal to a fifth of the building's cost), The Dedications (finishing a science building or an empire building grants culture equal to its cost). | Nothing. |
| Magisterial | Magnificence only (culture buys a wonder). | Only through "a wonder completed" and the generic The Brick Kilns (gains +1 science and +1 gold each time you finish a building, at most +20). | The Revised Edition (each reroll while seated adds +2 culture and +2 gold). |

The gap is clear for Dominion: it has four cards that make gold and none that spends it.

## A2. Proposals

### One wording rule, five existing cards

**The rule: a card that makes a kind of thing faster to build also makes it cheaper to buy.** The game already uses the phrase. The Doctrine The Workshops of Syracuse says units "cost 50% more to build and to buy".

This is the cheapest way to give every deck a purchase card. It adds no card. It makes each deck's existing speed card useful to a seat with spare gold, and that card stays a general card and not a purchase build.

| Deck | Card | Today | Proposed |
|---|---|---|---|
| Dominion | The Spear Makers (Tier 0, common, Military) | "+40% production toward military units." | "Military units cost 30% less to build and to buy." |
| Expansionist | The Land Hunger (Tier I, common, Economic) | "Towns build settlers 50% faster." | "Settlers cost a third less to build and to buy." |
| Scientific | The City Architects (Tier II, common, Economic) | "+30% production towards buildings and wonders of your current age." | "Buildings and wonders of your current age cost 25% less to build and to buy." |
| Magisterial | The Cornerstone (Tier 0, common, Economic) | "Towns build wonders and culture buildings 25% faster." | "Wonders and culture buildings cost 20% less to build and to buy." |
| Generic | The Old Patterns (Tier III, uncommon, Economic) | "Towns build buildings of earlier ages 40% faster." | "Buildings of earlier ages cost 30% less to build and to buy." |

- **The numbers do not move for building.** "+40% production toward" and "costs 29% less" are the same arithmetic. I rounded each to a clean figure. The build may keep the production row as it is and add a purchase row.
- **"To buy" means gold, faith or culture**, whichever bank the seat may use for that thing. This follows part B's rule that "buy" means gold or faith.
- **Theme and role.** Each card is engine glue in its deck and stays so. None becomes a purchase pay-off.
- **Attention.** None. The price on the button is lower.
- **Power.** For a seat with no gold to spare, nothing changes. For a seat with gold, The Spear Makers turns 60 gold for a Warrior into 42. That matters most to Dominion paired with Commerce.
- **Synergy.** Raises: purchases of the card's kind of thing. Read by every purchase reader in table A1, and by every "gained" and "finished" reader.
- **Shape: exists**, to check. The purchase discount (`purchaseRider`) already selects by unit class (The Apoikia) and by town (The Flying Money). Check that it can select "culture buildings", "buildings of the current age" and "buildings of earlier ages", and that it applies to a wonder bought under The Gilded Scaffold, The Pious Masons or Magnificence.
- **Not a rule for every speed card.** About fifteen cards and Doctrines speed up one kind of thing. I propose the rule for these five only. If the user likes it, a later pass can decide the others one at a time.

None of these five cards has a ruling in the Astra list.

### Dominion

**The Victor's Works** (new). Tier II, uncommon, Economic.

| | |
|---|---|
| Text | "In towns you captured, your gold buys 100% more." |
| Name | Roman generals spent their share of the loot on public buildings in the city. |
| Age goal | Age 2 and 3: make a captured town pay quickly. |
| Theme and role | Captured towns, act. It fills the gap in A1: Dominion makes gold and has no card that spends it. |
| Floor and ceiling | Floor: nothing until the first capture, as with every captured-town card. Ceiling: a captured town gets its Barracks, walls and Monument on the turn it falls. |
| Attention | The player already opens a captured town to set its queue. Now they also buy there. Nothing new to track. Low attention, high impact. |
| Power | The Victory Mint pays 600 gold for a town of ten citizens. With this card that gold buys 300 hammers of buildings in the town: a Barracks, a Monument, a Library and a Market, with gold left over. Without it, 150 hammers. |
| Synergy | Raises: buildings and units gained in captured towns, gold spent. Reads: towns captured. Gold comes from The Victory Mint, Spoils of War, War Foundries and The Sutlers (shared with Commerce: garrisoned towns gain +1 gold for each citizen). Readers of what it buys: Conquered Archives (captured towns gain +10 science and +10 culture) wants the town working; The Castellans (Tier IV: towns gain +6 production for each military and defensive building); The Training Cadre; and, in a Commerce pair, The Army Contractors, Civic Receipts and The Strongbox. |
| Condition | It works only in captured towns. A peaceful seat does not take it. |
| Shape | Exists: a purchase discount of 50% with the town scope `captured`. |

### Expansionist

**The Centuriation** (new). Tier I, uncommon, Economic.

| | |
|---|---|
| Text | "Hexes cost half as much gold." |
| Name | The Roman survey that divided new land into square lots. |
| Age goal | Age 1 and 2: claim the good land around each new town before a neighbour does. |
| Theme and role | Land, supply. Expansionist reads hexes and has no way to gain them faster by choice, only by luck of the border. |
| Floor and ceiling | Floor: a few cheap hexes for any seat. Ceiling: a seat that reads hexes owned. |
| Attention | Buying a hex is one press on a hex the player has chosen, so each press is a decision about the land. A hex costs 30 gold in a town's first three rings and 60 in the fourth, and the price does not rise with each purchase. With the card a seat in age 2 can afford about one hex a turn. See the risk in A4. |
| Power | Small each time, steady all game. It is a utility card on purpose. |
| Synergy | Raises: hexes owned, hexes bought. Readers: The Quitrents (+1 gold for every two hexes owned, which pays the gold back), The Measure of the Land (Tier IV: every town gains +1 science for every 25 hexes owned), The Domesday Survey (Tier IV goal: own 120 hexes), The Rope Stretchers (Tier 0: +1 science for every three improved tiles). In a Commerce pair: Land Speculation (6 culture for each hex bought) and the Doctrine The Laurion Leases (gold buys 300% more of a hex with a resource), which stacks. |
| Condition | An empire below zero authority cannot buy hexes at all. That rule stays. |
| Shape | Exists: the hex price rule that The Laurion Leases uses, with no hex test. |

The Land Hunger changes under the wording rule above. With the Commerce Doctrine The Apoikia (gold buys 100% more settlers and workers) a settler then costs a third of its gold price. With Consecrated Labor (Devotion: Shrine towns buy settlers with faith) the discount applies in faith.

### Scientific

**The City Benefactors** (new). Tier II, uncommon, Economic.

| | |
|---|---|
| Text | "In towns of ten or more citizens, your gold buys 50% more when buying buildings." |
| Name | Rich citizens of Greek and Roman cities paid for libraries, baths and schools. |
| Age goal | Age 2 and 3: fill the great city with science buildings and empire buildings. |
| Theme and role | The great city (the build the user adopted on 2026-11-24), act. Scientific pays for each building finished and has no way to gain one faster with gold. |
| Floor and ceiling | Floor: a discount in the capital for any seat. Ceiling: a seat with The Apprentices and The Dedications is paid twice for each building it buys. |
| Attention | One purchase about every ten turns, in a town the player is already building up. Low attention. |
| Power | A Market costs 356 gold, and 237 with the card. A University costs 2,080 gold, and 1,387 with the card. The Dedications then pays 520 culture for that University, which is six turns of culture in age 3. |
| Synergy | Raises: buildings gained in large towns. Reads: towns of ten or more citizens. Raisers of that count: The Removal to Xianyang (Doctrine: towns grow 30% faster), The Reading Rooms (Library towns gain +1 happiness for every five citizens), The Hippodamian Plan (Doctrine: towns of ten or more ask 30% less happiness). Readers of what it buys: The Apprentices, The Dedications, The Lecture Halls (an Academy gains +2 science for each science building in its town), The Royal Academies (Tier III, rare: +5% production and culture for each empire building), the generic The Brick Kilns. |
| Condition | The size line. Small towns pay full price. |
| Shape | Exists: a purchase discount on buildings with the town scope `populationAtLeast`. |

The City Architects changes under the wording rule above. Part C proposes that The Apprentices and The Dedications say "gaining a building". These two cards make that wording matter.

### Magisterial

I propose no new card. Magisterial already has the most unusual purchase in the game, Magnificence, and part C gives it two more links:
- The Patrons' Ledger (shared with Commerce, Tier II) pays renown on any gold purchase, not only a building.
- A reroll paid with gold counts as a purchase.

The Cornerstone changes under the wording rule above. With Magnificence a wonder then costs 0.8 culture for each hammer it still needs.

### Generic

The Old Patterns changes under the wording rule above. It is dealt to every seat at Tier III, when median gold rises from 47 to 298 a turn. A wide empire can then buy the old buildings its new towns lack. This one card gives all six decks a purchase card late in the game.

## A3. The combinations this opens

Each is stated through a general count or moment.

- **Loot becomes buildings (gold gained on a capture, spent in a captured town).** The Victory Mint pays gold on a capture, and The Victor's Works doubles what that gold buys in the captured town. In a Commerce pair, each building bought there pays Civic Receipts, The Endowment and The Strongbox.
- **A bought unit is a unit gained.** The Spear Makers makes units cheaper to buy. The Training Cadre makes a unit bought in a Barracks town a Veteran. The Gathering Host gains for each one. Honours of the Legion (Dominion, Tier I: each rank earned grants science and culture equal to the unit's strength) pays for the starting rank.
- **A bought building is a building finished.** The City Benefactors and The City Architects make the purchase cheap. The Apprentices, The Dedications and The Brick Kilns pay for it.
- **Hexes bought.** The Centuriation halves the price, The Quitrents returns gold for hexes owned, and Land Speculation pays culture for each one.
- **Deliberately strong: the cheap wonder.** Three discounts apply to one wonder: The Cornerstone (20%), The City Architects (25%, in a Scientific and Magisterial seat, if the wonder is of the current age) and a general discount such as The Open Market (Commerce: gold buys 25% more). Under Magnificence the seat buys the wonder with culture at about 0.6 culture a hammer. Under The Gilded Scaffold it buys with gold. Each wonder completed pays The Unveiling (Magisterial, Tier I: a free Order hand), The Golden Age (Tier II, rare: +25% production and culture for ten turns) and The Lodge Books (Tier II, rare: completes the current technology). This touches the ruled card The Gilded Scaffold. Its text does not change, and it becomes stronger.
- **Deliberately strong: the conqueror's double payout.** Vae Victis (Dominion, Tier IV, rare: capture rewards are paid twice) doubles The Victory Mint. A town of ten citizens then pays 1,200 gold, and The Victor's Works makes it worth 2,400 in that town. That is 600 hammers of buildings in the town on the turn it falls.

## A4. Risks

- **Tedium.** Low. No proposal adds an action. Every one lowers a price the player already sees. The one case to watch is The Centuriation. A hex then costs 15 gold in the first three rings, so a seat could buy one every turn. Each purchase is a choice of hex and the hexes in reach of a town run out, so I judge it investment and not a chore. If a playtest disagrees, make the price cut smaller.
- **Buy and sell loops.** The game has no way to sell a building or a unit for gold, so there is no direct loop. Two indirect ones exist:
  - *Buy a unit, then retire it.* Veteran Colonies (Expansionist, Tier II: a military unit in a town may retire, and the town gains a citizen) turns a bought Warrior into a citizen. The Spear Makers makes that citizen cost 42 gold. The limit of one unit of each class in each town each turn holds it to one citizen a turn in each town. Part A already asks the user to keep the Veteran Colonies loop and to check its rate. The discount makes that check more important.
  - *Buy a unit to lose it.* The Glorious Dead (Dominion, Tier IV, rare: losing a unit grants production equal to half its cost in the capital) returns one hammer for each 5.6 gold with The Spear Makers. That is worse than buying a building, so it is not a loop.
- **Stacked discounts.** Discounts from several cards may reach a very low price. The user asked for no caps, so I propose none. The build should decide one thing: discounts add together, or each applies to what is left. I recommend that each applies to what is left, so the price never reaches zero.
- **Bots.** A bot values a card by what it pays each turn, and a discount pays nothing until gold is spent. Bots will likely undervalue all of these cards. That is safe. The risk to watch is the opposite case: a bot with The Victor's Works that leaves its loot unspent. Bot work is Astra's.

---

# Thread B. Citizens spent

## B1. What exists today

**How a levy works** (`src/sim/levies.ts`, `rules.cities.levy` in `data/rules.json`):
- An empire can levy only if a card, a Doctrine or a wonder it holds grants a use. Each use is one line in the town's levy menu.
- The town loses one citizen at once and gets what the line says.
- A town needs at least two citizens. A row may ask for more.
- A town waits five turns between levies. All uses share that one wait.
- A levy for production pays the food it took to grow the citizen: about 88 hammers from a town of ten, 156 from fifteen and 235 from twenty.
- Each levy fires one moment, `levy`, that cards can pay on. It also raises a lifetime count on the player (`citizensLevied`). No live card reads that count.
- A card marked "Needs a levy" is dealt only to a seat that can levy. So a reward card is never dead in a hand.
- Bots levy through the same menu and price it in `src/ai/value.ts`.

**What grants a levy:**

| Where | Card | Tier | What the citizen buys |
|---|---|---|---|
| Expansionist | Levy of the Land | I and II, common | Production in the town. |
| Expansionist | The Colonists | II, uncommon | A settler, from a town of six or more. |
| Expansionist | The General Levy | III, uncommon | A melee unit. At war, every two turns. |
| Expansionist | The Corvée | IV, uncommon | Production toward the Magnum Opus in another town. |
| Expansionist, Doctrine | Human Sacrifice | II | A rite across the empire, from the capital. It also cuts every town's wait to two turns. |
| Dominion + Expansionist | The Muster of the Fields | I, uncommon | A melee unit, from a town of five or more. |
| Dominion, Doctrine | The Citizen Phalanx | I | A melee unit with no upkeep, from a town of three or more. |
| Magisterial | The Friends of Khufu | I, uncommon | Production equal to 25% of the cost of the wonder the town is building. |
| Wonder, any seat | The Pyramid of the Sun | Age 2 | 5 faith, 5 science and 3 renown for each citizen in its town. |

**What reads a levy:**

| Where | Card | Tier | Short text |
|---|---|---|---|
| Expansionist | The Terraces of Moray | II, uncommon | A levy also grants science equal to half its production. It pays nothing on a levy that pays no production. |
| Expansionist | Seasonal Levies | III, common | After a town levies, it gains +60% food for ten turns. |
| Expansionist | The Mit'a | III, uncommon | The citizen returns twenty turns later. |

**Things that take a citizen and are not a levy:**
- The Doctrine The Planted Towns (Expansionist, Tier III: towns you found start with four citizens and a Monument, and training a settler costs its town a citizen). It fires no `levy` moment.
- Famine. It should never count.

**Things near the theme that spend no citizen:** the Doctrine The Laws of Lord Shang (Dominion, Tier II: surplus food goes into the military unit a town builds, not into growth) and the Doctrine The Landsturm (Dominion, Tier IV: when a war begins, each town of five or more raises a melee unit). Both turn people into soldiers with no button. They are the model for a levy without tedium.

**Things that give a citizen back:** Veteran Colonies (Expansionist, Tier II: a unit retires and its town gains a citizen), The Foederati (Dominion, Tier I: clearing a camp adds 2 citizens to the capital), The Seven Fat Years (Expansionist, Tier II: on draft, each town gains a citizen), the Doctrine The Censors (Expansionist, Tier II: each town gains a citizen at a census).

**No leader ability spends a citizen** (`docs/leaders.md`).

**By deck:**

| Deck | Can spend a citizen | Is rewarded for it |
|---|---|---|
| Expansionist | Four cards and a Doctrine | Three cards |
| Dominion | One shared card and one Doctrine | Only through "a unit gained" |
| Magisterial | One card, for wonders only | Nothing |
| Devotion | Nothing | Nothing. Part B proposes The Martyrology. |
| Scientific | Nothing | Nothing |
| Commerce | Nothing | Nothing |

**The link to happiness.** A citizen asks 1 happiness. Since 2026-11-25 each point of happiness below zero costs 2% of gold, science, culture and faith in the whole empire. So for an empire below zero, a levy pays twice: what the menu line says, and 2% of four yields everywhere until the town grows back. A levy is the only tool that lowers the demand for happiness at once. The cards do not say this anywhere.

## B2. Proposals

### One wording rule

**"A citizen spent" is one moment, from any source.** A card that rewards it says "each time a town spends a citizen". It counts every levy use and any citizen a card takes as a cost, such as the settler under the Doctrine The Planted Towns. It never counts famine. This is the same kind of rule as the user's ruling of 2026-10-13 that cards read "a unit gained" from any source.

- **Small extension:** the settler cost under The Planted Towns must fire the `levy` moment, and a running count of citizens spent while a card is seated must exist. Part B asks for the same running count.

### One shape for four decks: the levy that pays a bank

The Pyramid of the Sun already has a levy that pays a bank for each citizen in the town. The shape takes faith, science and renown. Three of the new cards below use it as it is. A town pays more the larger it is, so the player uses it in one or two large towns and ignores the rest. That is the main answer to tedium.

### Devotion

**The Oblates** (new). Tier I, uncommon, Civic. First proposed in October in `docs/plans/devotion-builds.md` (question 12) and never built.

| | |
|---|---|
| Text | "Your holy city may spend a citizen for faith equal to ten times its citizens." |
| Name | Children given to a monastery by their families. |
| Age goal | Age 2: faith for the first prophet, the first beliefs and the first faith purchases. |
| Theme and role | The faith economy, supply. It gives Devotion the levy, which it lacks entirely. |
| Floor and ceiling | Floor: about 60 faith every five turns from a holy city of six. Ceiling: the holy city becomes a town the seat feeds on purpose. |
| Attention | One town, one press every five turns. The holy city is a town the player already watches. Low attention. |
| Power | 12 faith a turn at six citizens and 30 at fifteen, against a Tier I regular card at 15 to 25. The lost citizen is the cost. |
| Synergy | Raises: faith, faith spent, a citizen spent. Reads: citizens in the holy city. Readers of the faith: The Pilgrim Staff (Devotion, Tier I: spending faith grants culture equal to a fourth of it), The Book of Life (Tier II: +1% science and culture for every 150 faith spent this game), every faith purchase card in A1. Reader of the citizen: The Martyrology, as part B proposes it. |
| Condition | The seat needs a holy city, so it needs a religion. |
| Shape | Exists: the levy use `faith` with `faithPerCitizen: 10` and the town scope `holyCity`. |

- **A combination with a ruled card.** If the holy city also holds The Pyramid of the Sun, the town has two rows for the same menu line. Today one row wins. I recommend that the rows add: one citizen then pays 15 faith, 5 science and 3 renown for each citizen. The wonder's own text and numbers do not change.

### Scientific

**The Wandering Scholars** (new). Tier II, uncommon, Civic.

| | |
|---|---|
| Text | "Towns of twelve or more citizens may spend a citizen for science equal to ten times their citizens." |
| Name | Students and masters who left a crowded town to study and teach elsewhere. |
| Age goal | Age 3: finish technologies, and keep the great city content. |
| Theme and role | The great city, act. A great city today only grows. This gives the player a decision about it. |
| Floor and ceiling | Floor: 120 science from a town of twelve, a little more than one turn of science in age 3. Ceiling: an empire below zero happiness, where each levy also gives back 2% of four yields. |
| Attention | Only towns of twelve or more show the line. A typical seat has one to three. Low attention. |
| Power | 24 science a turn for each large town at twelve citizens, 40 at twenty. A Tier II regular card pays 35 to 60. |
| Synergy | Raises: science, a citizen spent, spare happiness. Reads: citizens in a large town. Readers of spare happiness: The Garden of Epicurus (Scientific, Tier III, rare: the bonus from spare happiness has no upper limit) and the generic The Good Years (Tier III, rare: the bonus from spare happiness is doubled). Readers of a technology finished sooner: The Journeymen (Tier III: a technology grants each town production equal to three times its population), The Royal Workshops (Tier 0: a technology grants 15 production in the capital). |
| Condition | The town must be large, and the deck wants large towns: The Queen of Cities (Tier III, rare: towns of 15 or more produce 50% more food and production) and The Round City (Tier II: +1% production and culture for each citizen in the capital). So each levy costs something the seat can see. That tension is the point of the card. |
| Shape | Exists: the levy use `faith` with `sciencePerCitizen: 10` and `minPopulation: 12`. The use is named after faith in the code and pays any of three banks. |

This is not a combat card, so it stays inside the ruling that Scientific gets no more combat cards for now.

### Magisterial

**The Workers' Town** (new). Tier II, uncommon, Civic.

| | |
|---|---|
| Text | "Needs a levy. Each time a town spends a citizen, gain culture equal to five times its citizens." |
| Name | The town beside the pyramids where the builders lived, were fed and were buried with honour. |
| Age goal | Age 2 and 3: culture for drafts. |
| Theme and role | Wonders, widen. A citizen spent on a wonder now also pays culture, which Magisterial turns into Orders. |
| Floor and ceiling | Floor: none without a levy, and the card is not dealt then. With The Friends of Khufu alone it pays 50 culture for each wonder levy in a town of ten. Ceiling: a seat paired with Expansionist, where every levy in every town pays. |
| Attention | None of its own. It pays on a press the player already makes. The culture arrives as one moment. |
| Power | 50 culture is two turns of culture in age 2. From three towns every five turns it is 30 culture a turn, against a Tier II regular card at 35 to 60, and culture early is worth more than its face. |
| Synergy | Raises: culture, and so Orders held. Reads: a citizen spent. Raisers in a Magisterial seat's pool at or before Tier II: The Friends of Khufu, The Pyramid of the Sun, and from the partner deck Levy of the Land, The Muster of the Fields, the Doctrine The Citizen Phalanx, The Colonists, The Oblates or The Wandering Scholars. Every pair has at least three. Readers of the culture: The Twelve Tables (Tier 0, rare: the capital gains +2 production and +2 culture for each card seated), The Anteroom (Tier I: the capital gains +3 culture for each Order held and not seated), The Accessions Register (Tier II: each card drafted grants the capital production equal to half the culture its hand cost). |
| Condition | "Needs a levy." |
| Shape | Exists: a payout on the `levy` moment, sized by the town's population, as The Consecration Feast (Devotion) sizes its payout on a building. Culture paid goes through `settleCultureWindfall`. |

The Friends of Khufu does not change.

### Dominion

**The Soldiers' Households** (new). Tier I, uncommon, Civic.

| | |
|---|---|
| Text | "Needs a levy. After a town spends a citizen, it gains +3 happiness for ten turns." |
| Name | Many states freed a serving soldier's family from tax and labour. |
| Age goal | Age 2: raise an army without the empire falling below zero happiness. |
| Theme and role | Units gained, widen. A citizen who becomes a soldier now also calms the town. |
| Floor and ceiling | Floor: a town that levies once every ten turns holds +3 happiness for good. Ceiling: an empire at war under Total War (Dominion, Tier III, rare: at war, units gain +4 strength and +1 movement, and every city demands +2 more happiness). |
| Attention | One levy in a town every ten turns keeps the bonus. The game must show the turns left on the town, as it does for Seasonal Levies. Low attention. |
| Power | A levy changes the town's happiness by 4: one for the citizen and three for the card. Below zero that is 8% of gold, science, culture and faith in the whole empire. |
| Synergy | Raises: happiness. Reads: a citizen spent. Raisers in a Dominion seat's pool at Tier I: The Muster of the Fields, the Doctrine The Citizen Phalanx, The Pyramid of the Sun, and every levy card of the partner deck. Readers of the unit raised: The Gathering Host, The Training Cadre, Martial Law (Tier I: each garrisoned unit grants its town +2 happiness and +4 food), which stacks if the new unit stays as the garrison. |
| Condition | "Needs a levy." |
| Shape | Exists: the levy row with `after`, ten turns, at most once every ten turns in each town, hanging a happiness payment on the town. |

- This may overlap part D, the happiness review, which I have not seen. If part D proposes a card that pays happiness after a levy, keep one of the two.
- The Muster of the Fields and The Citizen Phalanx do not change.

### Commerce

**The Free Companies** (new). Tier II, uncommon, Economic.

| | |
|---|---|
| Text | "Your capital may spend a citizen for gold equal to twenty times its citizens." |
| Name | The Swiss cantons and Italian towns hired out their own men as soldiers and were paid for it. |
| Age goal | Age 2 and 3: gold for a purchase now. |
| Theme and role | The treasury, supply. It joins the two threads of this file: a citizen becomes gold, and gold becomes a purchase. |
| Floor and ceiling | Floor: 240 gold from a capital of twelve, enough for one building of age 2. Ceiling: a seat with purchase readers, where the gold is spent the same turn. |
| Attention | One town, one press every five turns, and only when the player wants to buy something. Low attention. |
| Power | 48 gold a turn from a capital of twelve, against 19 gold a turn for a median seat in age 2. It is strong, and the capital stays small. |
| Synergy | Raises: gold, gold spent, a citizen spent. Reads: citizens in the capital. Readers: every card in table A1 that reads a gold purchase, and Financed Industry (Commerce, Tier I: towns gain production equal to 20% of their gold). |
| Condition | The capital pays with its size. |
| Shape | **Small extension:** the bank levy needs a fourth bank, gold. Scope `capital` exists (Human Sacrifice's rite uses it). |

- If the user wants no extension for one card, drop this card. Commerce then reaches the levy through its partner deck only.

### Expansionist

I propose no change. Expansionist is the home of the levy, and its loop is ruled.

- Part B offers an option to move The Corvée to Tier III and let it serve wonders. That option stands as written there.
- The Terraces of Moray pays science equal to half a levy's production, so it pays nothing on the new bank levies. I would leave it. If it paid on every levy it would need a second number.

### Devotion, a second card

Part B proposes that The Martyrology also gains each time a town spends a citizen. I support it. With The Oblates, a Devotion seat can now feed that card with no partner.

## B3. The combinations this opens

- **A citizen spent pays three ways.** One levy pays its menu line, a reward card (The Workers' Town, The Soldiers' Households, The Martyrology as proposed, The Terraces of Moray, Seasonal Levies) and, below zero happiness, 2% of four yields in the empire.
- **A citizen spent becomes a purchase.** The Free Companies turns a citizen into gold. The gold buys a building at a discount (The City Benefactors, The Old Patterns). The purchase pays Civic Receipts and The Strongbox.
- **A citizen spent becomes a unit gained.** The Muster of the Fields or The Citizen Phalanx raises a unit. The Gathering Host gains. The Soldiers' Households calms the town. If the unit dies, Songs of the Fallen (Dominion, Tier I, rare: killing or losing a unit grants science and culture equal to twice its strength) pays.
- **Wonders built by hand.** The Friends of Khufu pays 25% of a wonder for a citizen. The Workers' Town pays culture for the same citizen. Four levies finish a wonder in twenty turns from one town, and the wonder pays every Magisterial card that reads one.
- **Deliberately strong: the temple of sacrifice.** The Doctrine Human Sacrifice cuts the wait to two turns. The holy city, with The Oblates and The Pyramid of the Sun, pays 15 faith, 5 science and 3 renown for each citizen every two turns. At fifteen citizens that is 225 faith, 75 science and 45 renown for each levy. The Mit'a returns each citizen twenty turns later, and Seasonal Levies adds +60% food so the town regrows. The Martyrology gains +2 faith and +2 culture each time. This extends the levy loop that the user kept on 2026-11-24. No card of the loop changes.
- **Deliberately strong: the contented empire.** A seat with The Soldiers' Households levies once in each of ten towns. That is +40 happiness for ten turns. With The Garden of Epicurus (no upper limit on the bonus, +10% science and culture for every five spare happiness) those forty points are worth up to +80% science and culture. The Good Years doubles the bonus again. The pool that holds all of it is Dominion with Scientific.

## B4. Risks

- **Tedium.** This is the main risk, and each proposal answers it:
  - The Oblates and The Free Companies work in one town only.
  - The Wandering Scholars works only in towns of twelve or more, and pays by size, so one or two towns matter.
  - The Workers' Town and The Soldiers' Households add no press. They pay on a levy the player already makes.
  - The Soldiers' Households lasts ten turns in a town, so one levy every ten turns keeps it. The "contented empire" above is ten presses every ten turns.
  - The worst case stays the one that exists today: Human Sacrifice in a wide empire, where every town may levy every two turns. The new cards do not add towns to that case. They add a second reason to press in the one or two towns that pay most.
  - A check for the build: the levy menu should show the payout for each line before the press (it does today) and the turns left on any timed bonus.
- **Levy and regrow.** A levy takes the newest citizen, and the town grows it back for the same food. Three live cards pay on growth: Granary Levies (Expansionist, Tier 0: a town that grows gains 15 production), Plenty (Tier III: a town that grows gains production equal to five times its new population) and The Patient Harvest (Tier 0, rare: towns keep 30% of their food on growth). So a town that levies and regrows is paid at both ends. This exists today and is part of the kept loop. The bank levies add outlets, and the five-turn wait still limits each town.
  - Safe by construction: The Astronomical Diaries (Scientific, Tier I: gains each time a town grows past eight citizens) and The Grain Census (Expansionist, Tier I: gains each time a town grows past its largest size) read a size record. Regrowing pays them nothing.
- **Retire and levy.** Veteran Colonies turns a unit into a citizen, and a levy turns the citizen into a payout. With a cheap bought unit (section A4) the loop is: about 42 gold, then a citizen, then a levy worth ten times the town's size. In a capital of fifteen with The Free Companies, a 42-gold Warrior returns 300 gold every five turns. Part A recommends that this loop stays and asks for a check on its rate. I agree, and the new cards raise what one turn of the loop pays. The user should see it in play before any limit is added.
- **A levy at two citizens.** The levy that pays a bank scales with the town, so a small town pays almost nothing. No floor is needed on The Oblates or The Free Companies.
- **Bots.**
  - The bot prices a levy in `src/ai/value.ts` (`explainCitizenLevy`) and has caps for unit levies in `data/ai.json`. It has no price for a levy that pays a bank, except the Pyramid of the Sun's. Until it does, bots will ignore the new cards or press at every chance.
  - The bot must count the happiness a levy frees. The user ruled on 2026-11-25 that the bots must price the happiness deficit. A bot below zero that can levy should do so, and a bot far above zero should not levy for happiness.
  - A bot with The Soldiers' Households must not levy every town to two citizens for the bonus. The once-in-ten-turns limit on each town helps. The bot's value of a citizen is the real guard.
  - Bot work is Astra's.

---

## New shapes and counts, in one place

| What | Kind | Who shares it |
|---|---|---|
| A purchase discount row beside a production row | Exists, to check the selectors | The Spear Makers, The Land Hunger, The City Architects, The Cornerstone, The Old Patterns |
| A purchase discount with a town scope | Exists | The Victor's Works, The City Benefactors |
| The hex price rule with no hex test | Exists | The Centuriation |
| The levy that pays a bank, for each citizen | Exists (The Pyramid of the Sun) | The Oblates, The Wandering Scholars |
| Gold as a fourth bank on that levy | Small extension | The Free Companies |
| Two rows of the same levy use in one town add | Small extension | The Oblates with The Pyramid of the Sun |
| A payout on the `levy` moment sized by the town | Exists, to check | The Workers' Town |
| A timed bonus on a town after a levy | Exists (Seasonal Levies) | The Soldiers' Households |
| "A citizen spent" as one moment from any source, with a running count | Small extension | The Workers' Town, The Soldiers' Households, and part B's The Martyrology |

No proposal adds a button, a menu or a choice. Every new levy line appears in the levy menu that exists.

## Questions for the user

1. **The wording rule for purchases.** I recommend it for the five cards in A2. Do you want it on those five, on none, or on every card that speeds up one kind of thing?
2. **The Pyramid of the Sun with The Oblates.** I recommend that the two rows add in one town. The other reading is that the better row wins and the wonder gains nothing from the card.
3. **The Free Companies.** It is the one card that needs gold as a new bank on the levy. I recommend it, because it joins the two threads. Say if Commerce should instead reach the levy only through its partner deck.

## Checks before building

- That a purchase discount can select culture buildings, buildings of the current age and buildings of earlier ages, and that it applies in the faith and culture banks.
- Whether stacked discounts add or multiply (section A4).
- That a levy under The Friends of Khufu, The Pyramid of the Sun and each unit levy fires the same `levy` moment. Part B asks the same.
- That a payout on the `levy` moment can read the town's population before the citizen leaves. The Pyramid of the Sun's levy reads it before.
- Each new name was checked against `data/` and `docs/` and is free, except The Oblates, which reuses the name of the October proposal for the same idea.
- Type counts by tier after the pass: these proposals add four Civic cards (Tiers I and II) and four Economic cards (Tiers I and II).

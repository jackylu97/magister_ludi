# Synergy pass, part H: text for the six open cards, 2026-11-25

The user accepted six items of the synergy pass in direction (`synergy-pass-2026-11-25.md`, rows S66, S70, S71, S76, S79, S83, S101, S102 and ruling T12). None had text. This file writes them.

This file is a design review. It changes no data, no code and no test. No test and no bot game was run for it. Nothing here is ruled. Numbers are first guesses for a playtest. Astra does not build these six until the user rules (T12).

Each item gives three candidates, A, B and C. The recommended one is marked. To rule, the user can answer with the item number and a letter.

## The user's comments

The user, 2026-11-25, in chat, by item number: "1. C is interesting, could we combine B and C, and nerf the numbers for both? 2. A is great 3. i don't really like any of these, lets just cut. 4. A is cool 5. A is good. 6. great. I think for decision 1: the current commission list is fine, lets stop that design question."

| id | Item | Ruling | Text to build |
|---|---|---|---|
| H1 | A Scientific card that spends a citizen | Combine candidates B and C, with both numbers lowered. | The Wandering Scholars (Scientific, Tier II, uncommon, Civic): "Towns of twelve or more citizens may send a citizen away for science equal to five times their citizens and scholar renown equal to two times their citizens. The citizen returns ten turns later." The two numbers (five and two, down from ten and five) are the orchestrator's default until the user rules otherwise. |
| H2 | A Commerce card that spends a citizen | Candidate A. | The Kontor (Commerce, Tier II, uncommon, Economic): "Your capital may spend a citizen. For ten turns, your gold buys 100% more there." |
| H3 | The Model Army (Scientific, Tier III: units upgrade without the strategic resource) | "i don't really like any of these, lets just cut." | Retire the row. No replacement. |
| H4 | The Apocrypha as a commission | Candidate A. | Commission: The Apocrypha (Devotion and Magisterial, Tier II, uncommon): "Goal: reroll six times. Reward: a hand you reroll deals one extra card." Paid and free rerolls both count. |
| H5 | The Casting of Lots | Candidate A. | The Casting of Lots (Devotion and Magisterial, Tier II, uncommon, Civic): "When you reroll a hand, gain 25 renown." The renown favours no family. |
| H6 | The purchase clause on five speed cards | "great". | Each keeps its text and adds: The Spear Makers "Your gold buys 40% more military units."; The Land Hunger "Your gold buys 50% more settlers."; The City Architects "Your gold buys 30% more buildings of your current age."; The Cornerstone "Your gold buys 25% more culture buildings."; The Old Patterns "Your gold buys 40% more buildings of earlier ages." |
| H7 | The quest list on the map screen (T7) | "the current commission list is fine, lets stop that design question." | No new quest list. The commission list the game has stays. It must list every commission held, since a commission no longer needs a chair. The separate display in the statecraft screen (T8) is still wanted. |

These rulings outrank the candidates below.

## The six recommended texts

| # | Card | Deck, tier, rarity, type | Recommended text |
|---|---|---|---|
| 1 | **The Founding Fellows** (new; replaces The Wandering Scholars) | Scientific, II, uncommon, Economic | "Towns of ten or more citizens may spend a citizen to finish the building they are working on." |
| 2 | **The Kontor** (new; replaces The Free Companies) | Commerce, II, uncommon, Economic | "Your capital may spend a citizen. For ten turns, your gold buys 100% more there." |
| 3 | **The Armourers' Charter** (was The Model Army) | Scientific, III, uncommon, Military, a charter | "Opens Pattern-Making: your units need no strategic resources." |
| 4 | **Commission: The Apocrypha** (new) | Shared by Devotion and Magisterial, II, uncommon, Wildcard | "Goal: reroll six times. Reward: a hand you reroll deals one extra card." |
| 5 | **The Casting of Lots** (new) | Shared by Devotion and Magisterial, II, uncommon, Civic | "When you reroll a hand, gain 25 renown." The renown favours no family. |
| 6 | Five speed cards | As today | Each keeps its text and gains "Your gold buys X% more" of the same things, with the card's own number: 40, 50, 30, 25 and 40. The five texts are in item 6. |

## How "gold buys more" works, and how several cards combine

I checked this in `src/sim/purchase.ts` (`applyRiders`, `purchaseDiscountLines`), `cardPurchaseRiders` in `src/sim/statecraft/evaluator.ts`, `docs/flags.md` ("A purchase discount is 'gold buys more'", ruled 2026-11-20) and `docs/decks/commerce.md` ("Buying power").

- The price is the full price divided by (1 + the sum of every bonus that applies), rounded up once.
- **The bonuses add together inside that one sum.** They never multiply each other. Three cards at 40%, 25% and 25% give a sum of 90%, and the price is the full price divided by 1.9. The price can never reach zero, so no cap is needed.
- A bonus names its bank. "Your gold buys" changes a gold price only. A faith price is unchanged.
- A bonus may name a kind of unit (The Apoikia, Commerce Doctrine: gold buys 100% more settlers and workers), a building category, or a town (The Flying Money, Commerce Doctrine: gold buys 25% more in towns with a gold building).
- The data row holds the bonus as a signed percentage of the price: a bonus of X% is stored as −100X / (100 + X). 25% is −20, 40% is −28.57, 50% is −33.33, 100% is −50. The Canons of the Holy Sepulchre (Devotion Doctrine: faith buys 40% more in towns with a holy site) already stores −28.57.
- A production bonus never changes a price. The gold price is 4 gold for each hammer of the full cost. So a speed card with a purchase clause helps a build and a purchase separately, and neither is counted twice.

No text in this file says "costs less".

---

## 1. A Scientific card that spends a citizen (S66, S76)

**The user:** "lets give a more creative ability - science builds will tend to have lots of population, should provide utility and maybe science".

| | Name | Deck, tier, rarity, type | Text |
|---|---|---|---|
| **A, recommended** | The Founding Fellows | Scientific, II, uncommon, Economic | "Towns of ten or more citizens may spend a citizen to finish the building they are working on." |
| B | The Wandering Scholars | Scientific, II, uncommon, Civic | "Towns of twelve or more citizens may send a citizen away for science equal to ten times their citizens. The citizen returns ten turns later." |
| C | The King's Scholars | Scientific, II, uncommon, Civic | "Your capital may spend a citizen for scholar renown equal to five times its citizens." |

**A in detail.** The name: the first fellows of a college were townsmen who moved into the new house and left the town's rolls.

- **What it does.** The town loses a citizen and the building at the front of its queue is finished. A wonder, a unit and a project do not count. The levy shares the town's wait of five turns with every other levy.
- **Floor.** A seat with one town of ten finishes a Library (51 hammers) or a Market (89 hammers) for a citizen. That is weaker than a levy for production, so the player waits for a large building.
- **Ceiling.** A University costs 520 hammers. A citizen in a town of twelve cost about 120 food. So one press turns 120 food into 520 hammers, once every five turns in each large town. An empire building (one in the empire, and the most expensive rows) is the best target.
- **Against the power bar.** A Tier II headline card pays 100 or more a turn. One University every five turns is 104 hammers a turn in one town. It is a headline only while the town still has large buildings to build, so it limits itself. No cap is needed.
- **Raises:** buildings finished, a citizen spent, spare happiness (one point for each citizen).
- **Reads:** towns of ten or more, which a Scientific seat makes without help.
- **Readers, where the science comes from:**
  - The Apprentices (Scientific, Tier I: finishing a building grants science equal to a fifth of its cost) pays 104 science for that University.
  - The Dedications (Scientific, Tier II: finishing a science building or an empire building grants culture equal to its cost) pays 520 culture.
  - The Lecture Halls (Scientific, Tier II: an Academy gains +2 science for each science building in its town).
  - The Royal Academies (Scientific, Tier III, rare: +5% production and culture for each empire building).
  - The Brick Kilns (every seat, gains +1 science and +1 gold for each building finished, at most +20).
  - The accepted cards of part E: The Workers' Town (Magisterial: each time a town spends a citizen, gain culture equal to five times its citizens) and The Soldiers' Households (Dominion: after a town spends a citizen, it gains +3 happiness for ten turns).
- **A broken combo, on purpose.** The Doctrine Human Sacrifice (Expansionist, Tier II: towns may levy every two turns) lets the capital finish a building every two turns. The Mit'a (Expansionist, Tier III: a citizen spent returns twenty turns later) gives the citizens back.
- **Attention.** Only towns of ten or more show the line, and the player is already choosing that town's queue. One decision in one place.
- **Shape: small extension.** The Friends of Khufu (Magisterial, Tier I: a town building a wonder may spend a citizen for production equal to 25% of the wonder's cost) is the model: `kind: 'levy'`, `use: 'wonder'`, `percentOfCost: 25`. This card needs one more `LevyUse`, `building`, with `percentOfCost: 100` and `minPopulation: 10`. Nothing else is new.
- **Risk.** It does the main job of Levy of the Land (Expansionist: a citizen for production equal to the food it took to grow) better, in large towns, for buildings. If that is too much, the dial is "for production equal to half the building's cost".

**Why not B or C.** B is the old card with the citizen lent and not lost. It is safe, and it only gives science and a short rest from happiness. C exists in the data today (`renownPerCitizen` on a levy row) and gives scholars, but it is one more "citizen for a bank" card, like The Oblates (Devotion, accepted: the holy city may spend a citizen for faith equal to ten times its citizens).

---

## 2. A Commerce card that spends a citizen (S79)

**The user:** "This is boring too, lets make this more interesting than just giving gold".

| | Name | Deck, tier, rarity, type | Text |
|---|---|---|---|
| **A, recommended** | The Kontor | Commerce, II, uncommon, Economic | "Your capital may spend a citizen. For ten turns, your gold buys 100% more there." |
| B | The Karum | Commerce, II, uncommon, Economic | "Your capital may spend a citizen. Its trade routes pay twice as much for ten turns." |
| C | The Free Companies | Commerce, II, uncommon, Military | "Your capital may spend a citizen to raise its best melee unit. The unit starts as a Veteran and costs no upkeep." |

**A in detail.** The name: a Kontor was a Hanseatic trading house abroad, staffed by citizens of the home town, who bought goods at the source.

- **What it does.** One press in the capital starts ten turns of cheap buying there. The citizen buys no gold. It makes the player's own gold worth twice as much, so the player then decides what to buy.
- **Floor.** A seat with little gold buys one thing in the window. A Market costs 356 gold and then costs 178. That is about 18 gold a turn for a citizen, close to the median gold of age 2 (19 a turn).
- **Ceiling.** A University costs 2,080 gold and then costs 1,040. A seat that spends 2,000 gold in the window gets 4,000 gold of things. One unit of each class each turn can also be bought there, so the capital can raise an army at half price.
- **Against the power bar.** A Tier II regular card pays 35 to 60 a turn and a headline 100 or more. Saving 1,040 gold in ten turns is 104 a turn. The card pays nothing to a seat that does not buy, which is its condition.
- **How it adds with other cards.** The bonuses add in one sum. With The Open Market (Commerce, Tier 0, rare: your gold buys 25% more) and The Flying Money (25% in towns with a gold building) the sum is 150%, and the price is the full price divided by 2.5.
- **Raises:** purchases made, a citizen spent.
- **Reads:** gold in the treasury, which Commerce makes in bulk.
- **Readers:** The Strongbox (Commerce, Tier I: gains +1 science and +1 culture each time you buy with gold, up to +15), Bought and Paid For (Commerce, Tier IV, rare: +2% production and culture for each building bought), A Guild Commission (Commerce, Tier III: buy five buildings for a free great-person draft), The Double Entry (Commerce, Tier III, rare: cards that pay on a purchase pay twice). Civic Receipts (Commerce, Tier I: culture equal to 25% of the gold paid) pays less for each purchase, because less gold is paid.
- **A broken combo, on purpose.** The Gilded Scaffold (Commerce, Tier III, rare: you may buy world wonders with gold) in the capital during the window, if a purchase bonus reaches a wonder. The build must check that.
- **Attention.** One town, one press every ten turns, and then purchases the player chooses.
- **Shape: small extension.** The levy row's `after` exists (`turns: 10, every: 10`, as on Seasonal Levies, Expansionist: after a levy, +60% food for ten turns). The effect it hangs is an ordinary `purchaseRider` (`on: 'all'`, `currency: 'gold'`, `percent: -50`), and `cardPurchaseRiders` already reads a town's own effects. Missing: a levy use that pays nothing but its `after`, with its menu line. The scope `capital` exists.
- **Risk.** A capital that already holds every building has little to buy. If a playtest shows that, the dial is "your gold buys 50% more in every town for five turns", which needs the timed effect on the empire and not on the town.

**Why not B or C.** B is a good card too, and it fits Commerce's routes, but nothing happens after the press. C exists in the data today (`use: 'conscript'`, `freeUpkeep`, `rank`), and it repeats The Muster of the Fields (shared by Dominion and Expansionist: a town of five or more may spend a citizen for a melee unit).

---

## 3. The Model Army (S83)

**The user:** "i think with strategic trading in the game, this is not very strong. I think needs a rework".

**Today:** The Model Army, Scientific, Tier III, uncommon, Military, a seated card. "Research upgrades your units even when you lack the strategic resource the new unit needs, and an upgrade heals the unit."

| | Name | Deck, tier, rarity, type | Text |
|---|---|---|---|
| **A, recommended** | The Armourers' Charter | Scientific, III, uncommon, Military, **a charter** | "Opens Pattern-Making: your units need no strategic resources." |
| B | The Model Army | Scientific, III, uncommon, Military, seated | "Your units that need a strategic resource gain +4 strength." |
| C | The Model Army | Scientific, **II**, uncommon, Military, seated | "Each time research upgrades one of your units, it gains a rank and heals fully." |

**A in detail.** It becomes a charter, as part F proposed, and the rule grows.

- **What changes.** Today the rule covers upgrades only. The new rule covers building, buying and upgrading. Units hold no copies, so **every copy of iron, horses and niter the empire owns is free to trade away.** Trade was the reason the old card was weak. Now trade is how the card pays. The heal goes, so the card has one effect.
- **Floor.** The seat builds the Longswordsman (needs iron), the Knight (needs horses) and The Fire Lance (needs niter, 583 hammers, the strongest land unit) with none of those resources and with no trade partner. It takes no chair.
- **Ceiling.** A seat with six copies of iron and four of horses sells all ten. A strategic row in a deal starts at four copies (`docs/flags.md`, "Strategic resources are traded in a quantity"), and a bot prices each copy.
- **Against the power bar.** A rule card pays no yield, so it is measured as a charter: it costs half of a column's science once and no chair. It also raises the count of charters held by one. That count pays The Great Archive (the building The Archivists' Charter opens: +5 science for each charter held), The Alchemists' Charter (the warrior line gains +1 strength for each charter held) and The Great Catalogue (Scientific, Tier IV: +10% production toward the Magnum Opus for each charter held).
- **Raises:** charters held, strategic copies free to trade.
- **Reads:** nothing. It is a rule.
- **Shape: small extension.** The rule `upgradeIgnoresResource` and the mark `Unit.unsupplied` exist (the unit holds no copy). Missing: the same lift where a unit is built or bought, with the same mark written there. It also needs one charter technology row, Pattern-Making.
- **Risk.** Pattern-Making needs a place on the user's tree chart, and the placement is the user's. The bots must also learn to sell copies they no longer need (Astra's work).

**Why not B or C.** B turns the card round: it rewards the seat that trades for the resource. It is simple and strong (+4 is between a regular and a strong line for Tier III), but it is a plain combat card in a deck that is to get no more of them for now. C is the most fun to read. A Veteran has +3 strength and an Elite +6. But at Tier III each unit line has only one upgrade left, so C must move to Tier II to matter.

---

## 4. The Apocrypha as a commission (S102, T7)

**The user:** "lets make this a commission". Ruling T7: a commission needs no chair, counts from the moment it is drafted, and shows at the side of the screen as a quest.

The reward is fixed: "A hand you reroll deals one extra card." The three candidates are three goals.

| | Name | Deck, tier, rarity, type | Text |
|---|---|---|---|
| **A, recommended** | Commission: The Apocrypha | Devotion and Magisterial, II, uncommon, Wildcard | "Goal: reroll six times. Reward: a hand you reroll deals one extra card." |
| B | Commission: The Apocrypha | The same | "Goal: spend 300 faith on rerolls. Reward: a hand you reroll deals one extra card." |
| C | Commission: The Apocrypha | The same | "Goal: reroll one hand three times. Reward: a hand you reroll deals one extra card." |

**A in detail.**

- **The name.** The Apocrypha are the extra books outside the canon. An extra card in a second hand fits the name. The name is not in `data/`. It follows the form of Commission: The Golden Bull (Magisterial: hold 12 Orders for a Doctrine offer). If the user wants a name that sounds like a task, "Commission: The Septuagint" is free: a king ordered that translation, and it holds the extra books.
- **The goal.** Every reroll counts, paid or free, on any kind of hand. It counts from the draft.
- **How long it takes.** Reroll prices are 25 faith for an Order hand, doubling within a draft. A draft comes every 7 or 8 turns.
  - A Devotion seat rerolls three times a draft: two drafts, about 15 turns.
  - A typical seat rerolls twice a draft: three drafts, about 22 turns.
  - A seat with no religion rerolls once a draft: six drafts, about 45 turns.
  - A Magisterial seat with The Second Reading (the first reroll of each hand is free) or The Panegyric (when one of your great people acts, you gain one free reroll) is faster.
- **Floor.** After the goal, each rerolled hand shows four cards and not three, for the rest of the game, with no chair. A hand never holds more than five cards.
- **Ceiling.** It also widens Doctrine hands (100 faith for the first reroll) and great-person hands (50), where one more choice is worth the most.
- **Against the power bar.** It pays no yield. Its value is choice, and a seat that rerolls two or three times a draft sees two or three more cards in each draft.
- **Raises:** rerolls, while the goal is open. The player has a reason to reroll early.
- **Reads:** the count of rerolls.
- **Readers of those rerolls:** The Casting of Lots (item 5), The Revised Edition (Magisterial, Tier II: each reroll while seated adds +2 culture and +2 gold), The Votive Accounts (shared by Commerce and Devotion: gains on each purchase, rite or reroll, as accepted).
- **Shape.** The goal exists: a commission goal that counts a moment, on the tally `draftRerolled`. The reward is a **new shape**: the size of a hand when it is dealt again. Officials by Merit (Magisterial, Tier III, rare: Order hands deal two extra cards, and you cannot reroll them) has the size rule for a first deal only.
- **Risk.** A seat that holds Officials by Merit cannot reroll Order hands, so the reward then reaches only Doctrine and great-person hands.

**Why not B or C.** B counts only paid rerolls, so Magisterial's free rerolls do not help, and the pair stops working together. C asks for one deep hand (25, 50 and 100 faith). It is a good moment, but it needs a new figure for the rerolls of one hand.

---

## 5. The Casting of Lots (S101)

**The user:** "this feels a bit too strong. What about gain some flat amount of renown instead, maybe 25 renown?"

| | Name | Deck, tier, rarity, type | Text |
|---|---|---|---|
| **A, recommended** | The Casting of Lots | Devotion and Magisterial, II, uncommon, Civic | "When you reroll a hand, gain 25 renown." The renown favours no family. |
| B | The Casting of Lots | The same | "When you reroll a hand, gain 25 artist renown." |
| C | The Casting of Lots | The same | "When you reroll a hand, gain 40 renown." The renown favours no family. |

**A in detail.**

- **The number against the price of a great person.** Renown is one pool. The price is `75 + 58n + n^2.65` for a seat that has called n great people (`rules.renown`, `renownThreshold`). It rises with each person, not with the age.

| Great people already called | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| Renown for the next | 75 | 134 | 197 | 267 | 346 | 436 | 538 | 786 | 1,101 |

- **What 25 pays.** A typical seat rerolls twice a draft: 50 renown a draft, about 7 a turn. A Devotion seat rerolls three times: 75 a draft, about 10 a turn. In Tier II the next great person costs about 270 to 540, so the card adds one great person every four to seven drafts. In age 4 a great person costs 800 or more, and the card fades, as a Tier II card should.
- **Why not more than 25.** The game sells renown at 5 faith a point (`offerFaithPerRenown`, used by Sacred Patronage, shared by Devotion and Magisterial, Tier III, rare: buy a great-person draft with faith). So 25 renown is worth 125 faith. The first reroll of an Order hand costs 25 faith, the second 50 and the third 100. All three are a good trade, and the fourth (200) is not. So 25 already makes two or three rerolls a draft worth their price. At 40 (candidate C) the fourth is worth it too.
- **Which family.** No family. The data already has renown that favours no family, and a moment pays that kind by convention. The note on the retired row Triumphal Arches (shared by Dominion and Magisterial: capturing a city grants 40 culture and renown) says the renown an occasion pays "favours nobody in particular". The data row The Great Patrons (Magisterial: each wonder you hold gives +2 family-neutral renown) uses the same kind. The text should not say "general renown", because the player reads that as renown toward a great general. Candidate B, artist renown, is the choice if the user wants a family: the great artist Aesop gives three free rerolls.
- **The loop with The Panegyric** (Magisterial, Tier I: when one of your great people acts, you gain one free reroll). A great person acts, the free reroll pays 25 renown, and the renown goes toward the next great person. One act returns 25 renown, which is 5% to 10% of the next price. The loop never pays for itself.
- **The loop at its strongest, a combo to keep.** The Symposium (Magisterial, Tier II: each act of a great person deals a free Order hand), The Second Reading (the first reroll of each hand is free) and The Second Summons (Magisterial, Tier III, rare: great people may act twice). Each act then gives two free rerolls, and each person acts twice: 100 renown for each great person. With The Personal Union (every seat, Tier II, rare: cards that belong to two decks pay 50% more) it is 150. The next great person costs 346 or more by then. So the combo returns a third of each great person and still stops by itself.
- **Floor.** A Magisterial seat with no religion rerolls once a draft: 25 renown a draft.
- **Ceiling.** The combo above, and a Devotion seat in age 4 that rerolls five times a draft: 125 renown a draft.
- **Raises:** renown, and so great people called and great people's acts.
- **Reads:** the reroll moment, paid or free, on any kind of hand.
- **Fed by:** Devotion's faith, and Magisterial's free rerolls (The Second Reading, The Panegyric, The Painted Chapels as accepted: a faith building finished or bought gives one free reroll).
- **Shape: small extension, already listed for S101.** A reroll must become a moment that pays (`windfallRider` on a new reroll occasion). The grant `renown: 25` exists.
- **Risk.** The best play may be to reroll every hand twice whatever it holds. The doubling price ends it, and each reroll throws away the hand on the table.

---

## 6. A purchase clause on five speed cards (S70, S71)

**The user:** "i'm down for the purchase effect to be added to these though, but make sure to keep the +X% modifier instead of a discount". And today: "i dont want discounts to stack".

Each card keeps its text, word for word. Each gains one sentence. The three candidates are three ways to choose the number.

| Card (today's text) | **A, recommended: the card's own number** | B: 25% on all five | C: twice the card's number |
|---|---|---|---|
| The Spear Makers (Dominion, Tier 0, common: "+40% production toward military units.") | "Your gold buys 40% more military units." | 25% | 80% |
| The Land Hunger (Expansionist, Tier I, common: "Towns build settlers 50% faster.") | "Your gold buys 50% more settlers." | 25% | 100% |
| The City Architects (Scientific, Tier II, common: "+30% production towards buildings and wonders of your current age.") | "Your gold buys 30% more buildings of your current age." | 25% | 60% |
| The Cornerstone (Magisterial, Tier 0, common: "Towns build wonders and culture buildings 25% faster.") | "Your gold buys 25% more culture buildings." | 25% | 50% |
| The Old Patterns (every seat, Tier III, uncommon: "Towns build buildings of earlier ages 40% faster.") | "Your gold buys 40% more buildings of earlier ages." | 25% | 80% |

**A in detail.**

- **Why the card's own number.** The player remembers one number for each card. "+40% production toward military units. Your gold buys 40% more military units."
- **Wonders.** A wonder is never for sale, so the clauses of The Cornerstone and The City Architects name buildings only.
- **The bank.** Gold only, because a bonus names its bank (`docs/flags.md`, 2026-10-12). A faith purchase is unchanged.
- **Floor.** Nothing for a seat that never buys. The card's building half is unchanged.
- **Ceiling, with the arithmetic** (4 gold for each hammer):
  - The Spear Makers: a Warrior costs 60 gold and then 43.
  - The Land Hunger: a settler of 36 hammers costs 144 gold and then 96. With The Apoikia (gold buys 100% more settlers and workers) the sum is 150%, and it costs 58.
  - The City Architects: a University costs 2,080 gold and then 1,600.
  - The Cornerstone: a culture building of 400 gold costs 320.
  - The Old Patterns: a Market costs 356 gold and then 255.
- **How they combine.** As in the section at the top: every bonus that applies is added into one sum. The Spear Makers (40%), The Open Market (25%) and The Flying Money (25%) give 90%, and a Warrior costs 60 / 1.9 = 32 gold. The Kontor (item 2) adds 100% in the capital. Nothing multiplies, and no price reaches zero.
- **Against the power bar.** These are common glue cards. The clause adds nothing each turn. It makes each deck's speed card useful to a seat with spare gold, most of all a seat paired with Commerce.
- **Raises:** purchases of the card's kind of thing.
- **Reads:** nothing new.
- **Readers:** every card that reads a purchase, a unit gained or a building finished. Examples: The Training Cadre (Dominion: units gained in a Barracks town start as Veterans), The Apprentices (Scientific: finishing a building grants science equal to a fifth of its cost), The Victor's Works (Dominion, accepted: in towns you captured, your gold buys 100% more), which adds to the sum.
- **Shape.** One `purchaseRider` row beside each production row, with `currency: 'gold'`.
  - Exists for three cards: The Spear Makers (`on: 'unit'`, `class: { category: 'military' }`, `percent: -28.57`), The Land Hunger (`class: { type: 'settler' }`, `percent: -33.33`), The Cornerstone (`on: 'building'`, `buildingCategory: 'culture'`, `percent: -20`).
  - **Small extension** for two: The City Architects and The Old Patterns need the production bonus's `buildingFilter` (`newestAge`, `earlierAges`) on the purchase rider, which has no such field today.
- **Risk.** Each of the five cards now has two sentences, against the rule of one effect for each card. The user asked for it, and both sentences point the same way.

**Why not B or C.** B is the game's usual step (The Open Market is 25%), but it is weak on a settler card and it gives two numbers on four of the cards. C makes common cards as strong as Doctrines such as The Apoikia.

---

## Shapes, in one place

| Card | Kind | What is missing |
|---|---|---|
| The Founding Fellows | Small extension | One more levy use, `building`, with `percentOfCost`. |
| The Kontor | Small extension | A levy use that pays only its `after`. |
| The Armourers' Charter | Small extension | The resource lift at build and purchase, and the charter technology Pattern-Making with its place on the tree. |
| Commission: The Apocrypha | New shape | The size of a hand that is dealt again. The goal exists. |
| The Casting of Lots | Small extension, listed for S101 | A reroll as a moment that pays. |
| The five speed cards | Exists for three, small extension for two | `buildingFilter` on the purchase rider. |

No card adds a button, a menu or a choice. The two new levy lines appear in the levy menu that exists.

## Checks before building

- That a town's timed effects reach `cardPurchaseRiders` (The Kontor).
- Whether a purchase bonus reaches a wonder bought under The Gilded Scaffold.
- That a building finished by a levy fires the ordinary "building finished" moment (The Founding Fellows).
- That the renown a reroll pays carries no family (The Casting of Lots).
- That a free reroll raises the `draftRerolled` count (Commission: The Apocrypha). Part G says it does.
- The names The Founding Fellows, The Kontor, The Karum, The King's Scholars and The Septuagint had no match in `data/` or `docs/` on 2026-11-25. "The Armourers' Charter" and "Pattern-Making" are part F's names. `data/decks/dominion.json` holds a row named The Armourers' Secret (researching a technology that unlocks a military unit grants one of that unit), so the two names are close. If that is a problem, "The Pattern-Makers' Charter" is free.

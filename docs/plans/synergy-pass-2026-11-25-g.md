# Synergy pass, part G: rerolls, the shared Devotion and Magisterial card, and faith as the reroll currency, 2026-11-25

The user, 2026-11-25 (`docs/flags.md`, "Rerolls: a price per kind of hand that resets each draft"): "i think devotion/magisterial should have some shared card around rerolls, and i think faith is currently missing support for the reroll theme, which has become more important i think. We have wonders that add re-rolls, and faith is an important currency to reroll drafts for players that aren't playing for a religion."

This file is a design review. It changes no data, no code and no test. No test and no bot game was run for it. Nothing here is ruled. Numbers are first guesses for a playtest.

It follows parts A to E (`synergy-pass-2026-11-25-{a,b,c,d,e}.md`). Part C, section 4, reviewed the Devotion and Magisterial pair. Where this file replaces a suggestion from part C, it says so.

All prices in this file are the new default prices from that flags section: an Order hand 25 faith, a Doctrine hand 50, a great-person hand 50, each further reroll of the same hand at twice the one before, the price back at the base with each new draft, and the age multiplier 1, 1, 1.6, 2.2. The code today (`explainRerollCost`, `src/sim/religion.ts`) still has the old rule: 35 faith, times 1.35 for every reroll taken all game.

## The user's comments

None yet. Rulings go here and outrank the text below.

## The five changes I would make first

| # | Deck | Card | Today | Proposed | Shape |
|---|---|---|---|---|---|
| 1 | Shared, Devotion + Magisterial | **The Casting of Lots** (new, Tier II, uncommon, Civic) | New. The pair has no live reroll card. The old one, The Penitents' Roll, is retired. | "When you reroll a hand, gain culture equal to your faith each turn." | **Small extension:** a reroll as a moment that pays a lump. The size ("your faith each turn") exists on The Year of Release. |
| 2 | Shared, Devotion + Magisterial | **The Painted Chapels** (Tier I, uncommon, Civic) | "Religious buildings give +3 culture each." | "Finishing or buying a faith building gives you one free reroll." | Existing parts, to check: the moment of The Consecration Feast and the reward of The Panegyric. |
| 3 | Shared, Commerce + Devotion | **The Votive Accounts** (Tier I, uncommon, Civic) | "Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20." | "Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, start a rite or reroll a hand, at most +20." | Small extension: one more counted moment (`draftRerolled`, which exists). |
| 4 | Devotion | **The First Offering** (Tier 0, common, Civic) | "On draft: gain 60 faith." | "On draft: gain 60 faith and three free rerolls." | Existing reward (the great artist Aesop gives the same). To check: that an on-draft grant can carry it. |
| 5 | Every seat (a god) | **Oracle of the Crossroads** | "Scouts and settlers gain +1 movement and +1 sight." | "Gain one free reroll every eight turns." | Existing parts, to check: the `periodic` moment and the free-reroll reward on a god's row. |

Three things to know before the detail:

- **The new prices make rerolls common.** Under the old rule a seat could pay for about ten rerolls in a game. Under the new rule a typical seat can pay for two or three in every draft. So a card that reads a reroll now fires about six times as often as when it was written.
- **Under a doubling price, a discount is weak and a free reroll is strong.** Half price buys exactly one more reroll of a hand. A free reroll removes the most expensive reroll you would have paid for. So I propose free rerolls and payouts, and no new discount.
- **A seat with no Devotion deck never sees a Devotion card.** For that seat, faith support must sit in a god, a building or a card of its own decks. Row 5 and the option in section 4.2 are for that seat.

## 1. Today

### 1.1 The rule

- A reroll deals a new hand in place of the one on the table: Orders, a Doctrine hand, a great-person hand or a belief hand.
- It costs faith. A paid reroll counts as faith spent (`settleReroll` pays through `spendFaith`). A free reroll spends nothing and counts as a reroll.
- The door is the technology Chronology (age 2, the ability `theLongCount`). A seat with a free reroll in stock, or with a "first reroll free" rule, may reroll before Chronology (`rerollDoorOpen`).
- A belief hand has its own price list. Its first reroll is always free.

### 1.2 Every source of rerolls

| Source | Where | What it does |
|---|---|---|
| The Second Reading | Magisterial, Tier 0 and Tier I, uncommon, Wildcard | The first reroll of each hand is free. It works before Chronology. |
| The Panegyric | Magisterial, Tier I, uncommon, Civic | When one of your great people acts, you gain one free reroll. |
| The Revised Edition | Magisterial, Tier II, uncommon, Wildcard | Rerolls cost 50% less faith. (Its other half is a reader, in 1.3.) |
| The Brokers' Redraw | Shared, Commerce + Magisterial, Tier II, rare, Wildcard | You may reroll with gold, at three times the faith price. |
| The Great Sphinx | Wonder, age 1, 130 production | +2 faith, +1 culture for each building that supplies faith, and five free rerolls on completion. It is the only wonder that gives rerolls. |
| Aesop | Great artist, age 2 | When spent: three free rerolls and one Order draft. He is the only great person that gives rerolls. |
| Ibn Battuta, The Rihla | Leader, every deck | The first redraw of every hand costs nothing: Orders, Doctrines and great people, never a belief. It is the same rule as The Second Reading, so the two do not add. |
| No building | | No ordinary building gives a reroll. |

Things that deal a new hand, which then starts at the base price:
- The Symposium (Magisterial, Tier II: each act of a great person deals a free Order hand).
- The Unveiling (Magisterial, Tier I: completing a wonder deals a free Order hand).
- The New Code (shared, Dominion + Magisterial, Tier III, rare: capturing a city deals a free Order hand, at most once every ten turns).
- The Reform of the Calendar (Scientific, Tier I, rare: entering a new age opens an Order draft at once).
- The Theatre of Dionysus (wonder: a Doctrine hand on completion) and John Dee (great scholar, age 4: two Order drafts when spent).

One card turns rerolls off: Officials by Merit (Magisterial, Tier III, rare: Order hands deal two extra cards, and you cannot reroll Order hands). Doctrine and great-person hands may still be rerolled.

### 1.3 Every card that reads a reroll

| Reader | Where | What it reads | Does a free reroll count? |
|---|---|---|---|
| The Revised Edition | Magisterial, Tier II, uncommon | Each draft you reroll while it is seated adds +2 culture and +2 gold. It counts every kind of hand (`draftRerolled`). | Yes |
| The Pilgrim Staff | Devotion, Tier I, common | Spending faith grants culture equal to a fourth of it. A reroll is faith spent. | No, it paid nothing |
| The Book of Life | Devotion, Tier II, uncommon | +1% science and culture for every 150 faith spent this game, at most +30%. | No |
| The Saint Peter's Indulgence | Devotion, Doctrine, Tier IV | +1% production toward the Magnum Opus for every 150 faith spent this game. | No |
| Patron of Merchants | A god, every seat | +1 gold each turn for every 50 faith spent this game. | No |

What does not read a reroll:
- The Votive Accounts (shared, Commerce + Devotion, Tier I: gains +1 culture and +1 faith on each purchase or rite, at most +20). The code says a reroll only spends faith and is not a purchase (`buyWithFaith`, `src/sim/state.ts`).
- Every Commerce card that reads gold spent. A reroll bought with gold does not count (the note on a Commerce row says so). Parts C and E both propose to change that.
- The count `rerollsWhileSlotted` (Order hands only). No live card reads it. Two retired rows did.

**Devotion has no card that says "reroll".** Its three readers work through "faith spent", and no card text tells the player that a reroll is faith spent.

### 1.4 The history of the shared card

- The Penitents' Roll (shared, Devotion + Magisterial, Tier II, uncommon) read: "+6 science and +6 culture for every Order hand you reroll while this is seated. Rerolls cost 30% less faith while this is seated." It was cut on 2026-11-10: "The best play is a dull repeated action. Reroll, collect, reroll." The row is retired in `data/decks/common.json`.
- On 2026-11-24 the user wrote the same shape, smaller, for Magisterial alone. It is live as The Revised Edition (+2 culture and +2 gold for each reroll, and half price).
- So the shared card must not be a third card that grows with each reroll. It needs a different job.

### 1.5 What a reroll costs

Faith each turn for a typical seat is 0, 14, 36 and 128 in ages 1 to 4 (`power-bar.md`). The other two columns are my estimates, not measurements: a seat with no religion at half of that (0, 7, 18, 64), and a committed Devotion seat at 30, 90 and 300.

The price of each reroll of one hand:

| Hand | Ages 1 and 2 | Age 3 | Age 4 |
|---|---|---|---|
| Order hand: 1st, 2nd, 3rd, 4th reroll | 25, 50, 100, 200 | 40, 80, 160, 320 | 55, 110, 220, 440 |
| Doctrine or great-person hand | 50, 100, 200, 400 | 80, 160, 320, 640 | 110, 220, 440, 880 |

Turns of faith for the first reroll:

| Seat | Order hand, age 2 | Age 3 | Age 4 | Doctrine or great person, age 2 | Age 3 | Age 4 |
|---|---|---|---|---|---|---|
| Typical (14, 36, 128) | 1.8 | 1.1 | 0.4 | 3.6 | 2.2 | 0.9 |
| No religion (7, 18, 64) | 3.6 | 2.2 | 0.9 | 7.1 | 4.4 | 1.7 |
| Devotion (30, 90, 300) | 0.8 | 0.4 | 0.2 | 1.7 | 0.9 | 0.4 |

A draft comes every 7 or 8 turns. This table shows how many rerolls of one Order hand a seat can pay for from the faith it makes between two drafts, if it buys nothing else:

| Seat | Age 2 | Age 3 | Age 4 |
|---|---|---|---|
| Typical | 2 (75 of 105 faith) | 2 (120 of 270) | 4 (825 of 960) |
| No religion | 1 (25 of 52) | 2 (120 of 135) | 3 (385 of 480) |
| Devotion | 3 (175 of 225) | 4 (600 of 675) | 5 (1,705 of 2,250) |

In age 1 the typical seat makes no faith and the door is shut. A seat with two Shrines makes 4 faith, so 25 faith is six turns. Only free rerolls matter in age 1.

## 2. The shared Devotion and Magisterial card

The test for each candidate: Devotion supplies the faith, and Magisterial supplies the rerolls. A card that only one deck can feed fails.

### Candidate A: The Casting of Lots (recommended)

| Field | |
|---|---|
| Name | The Casting of Lots. Priests cast lots at the altar to ask a question again. The name is not used in `data/` or `docs/`. |
| Tier, rarity, type | Tier II, uncommon, Civic |
| Text | "When you reroll a hand, gain culture equal to your faith each turn." |
| Floor | A Magisterial seat with no religion makes about 18 faith in age 3. Two rerolls in a draft pay 36 culture. That is small, but the seat was going to reroll anyway. |
| Ceiling | A Devotion seat with 90 faith in age 3 takes three rerolls in a draft and gains 270 culture. The draft itself cost about 400 (the 14th draft costs 414). In age 4, at 300 faith, five rerolls pay 1,500 culture, which is more than the 26th draft costs (1,440). |
| Raises | Culture, as a lump. Culture is the draft currency, so it raises drafts, and each draft is a new hand at the base price. |
| Reads | The reroll moment, paid or free, on any kind of hand. Its size reads faith made each turn. |
| Fed by, Devotion | Every faith card. Examples: The Household Gods (Tier 0: +2 faith in every town), The Royal Cult (Tier 0: the capital gains +1 faith for each citizen), First Rites (Tier I: Shrines give +2 faith). |
| Fed by, Magisterial | Every free reroll: The Second Reading (the first reroll of each hand is free), The Panegyric (a great person's act gives one free reroll), The Revised Edition (half price, so one more reroll of each hand), and The Painted Chapels as proposed in row 2. |
| Feeds | Every Magisterial card that reads a card drafted. Examples: The Encyclopedia (Tier I: gains +1 science and +1 culture each time you gain an Order), The Accessions Register (Tier II: each card you draft grants the capital production equal to half the culture its hand cost). |
| Attention | Low. The player decides, for each hand, whether one more look is worth its price. The button should show the price and the payout. Nothing new sits on the map. |
| Why it is not The Penitents' Roll | It pays a lump and does not grow. The doubling price stops the repeated action after three to five rerolls. Each reroll also throws away the hand on the table, so a good hand is a reason to stop. |
| Shape | **Small extension.** A reroll is a counted moment today (`draftRerolled`) and not a moment that pays a lump. The size exists: The Year of Release (Devotion, Tier IV: on draft, gain faith equal to ten turns of your faith) reads `faithPerTurn`. |
| Dial | If it pays too much, change "your faith each turn" to "half your faith each turn". |

### Candidate B: The Apocrypha

| Field | |
|---|---|
| Tier, rarity, type | Tier II, uncommon, Wildcard |
| Text | "A hand you reroll deals one extra card." |
| Floor | Every seat that rerolls sees one more card in the new hand. A hand never holds more than five cards. |
| Ceiling | With The Second Reading (the first reroll of each hand is free), every hand is seen twice, and the second look is wider. It also widens Doctrine hands and great-person hands. |
| Raises | Choice in a hand. It raises no number. |
| Reads | The reroll moment. |
| Verdict | It is fun and simple. But Devotion adds nothing to it beyond paying the base price, and no other card can read what it raises. |
| Shape | **New shape:** the size of a hand read when a hand is dealt again. Officials by Merit (Magisterial, Tier III, rare: Order hands deal two extra cards, and you cannot reroll them) has the size rule for a first deal only. |

### Candidate C: The Sibylline Books

| Field | |
|---|---|
| Tier, rarity, type | Tier III, rare, Wildcard |
| Text | "The price of a reroll does not rise within a draft." |
| Floor | Nothing, unless you reroll a hand twice or more. |
| Ceiling | No limit. With The Revised Edition (each reroll adds +2 culture and +2 gold, and rerolls cost half), 27 faith in age 4 buys +4 yield a turn for good, as often as the bank allows. With Candidate A, 55 faith buys 300 culture, again and again. |
| Raises | The number of rerolls in a draft. |
| Reads | Nothing. It is a rule. |
| Verdict | This is the deliberately broken one. It is also the reason The Penitents' Roll was cut: the best play is to press one button until the bank is empty. I do not recommend it. If the user wants it, do not ship it together with Candidate A. |
| Shape | **New shape:** a rule on the reroll price. |

### Recommendation

Take Candidate A, The Casting of Lots. It is the only one of the three that both decks feed. Devotion sets the size and Magisterial sets the count. It also gives a seat with no religion a reason to build Shrines: its faith now sets the size of a payout.

## 3. Faith support for rerolls

### 3.1 The Painted Chapels: a faith building gives a free reroll

| Card | Today | Proposed |
|---|---|---|
| The Painted Chapels (shared, Devotion + Magisterial, Tier I, uncommon, Civic) | "Religious buildings give +3 culture each." | "Finishing or buying a faith building gives you one free reroll." |

- Today's text is a flat number on buildings a seat holds once in each town. The Temple of the Muses (Magisterial, Tier 0: culture buildings give +2 faith each) and the leader Hildegard already link the two building families.
- A seat with five towns that builds a Shrine and a Temple in each gains ten free rerolls through ages 1 and 2. A Devotion seat that buys faith buildings gains more. The Gifts of the Faithful (Devotion, Tier I: towns with a Shrine may buy culture and faith buildings with faith) makes each purchase a building and a reroll.
- A free reroll in stock opens the door before Chronology. So this card works from the turn it is seated, in Tier I.
- Each free reroll is read by The Revised Edition (+2 culture and +2 gold for each reroll) and by The Casting of Lots.
- **It replaces part C's row 13,** which gave this card "Starting a rite gives you one free reroll." I prefer the building. A rite costs 20 faith and more each time, and an Order reroll costs 25. So a rite started for the reroll is a poor trade. A Shrine is something every seat builds.
- Shape: existing parts. The Consecration Feast (Devotion, Tier III: finishing or buying a faith building grants its town food and culture) has the moment. The Panegyric has the reward. Check: that a Relic left by an apostle does not count as a faith building finished, or one apostle charge becomes one reroll.

### 3.2 The Votive Accounts: a reroll is a counted moment

| Card | Today | Proposed |
|---|---|---|
| The Votive Accounts (shared, Commerce + Devotion, Tier I, uncommon, Civic) | "Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20." | "Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, start a rite or reroll a hand, at most +20." |

- This is the "reroll as a moment that pays" on a card that already counts every other way to spend faith.
- It pays faith, so each reroll makes the next one a little cheaper to reach. Its own text stops that at +20.
- It also counts a reroll bought with gold through The Brokers' Redraw (shared, Commerce + Magisterial, Tier II, rare: you may reroll with gold). That fits parts C and E, which both ask that a gold reroll count as a purchase.
- Shape: small extension. The card's list of counted moments gains `draftRerolled`.

### 3.3 The First Offering: Devotion's first hand teaches the theme

| Card | Today | Proposed |
|---|---|---|
| The First Offering (Devotion, Tier 0, common, Civic) | "On draft: gain 60 faith." | "On draft: gain 60 faith and three free rerolls." |

- Magisterial meets rerolls at Tier 0, through The Second Reading (the first reroll of each hand is free). Devotion meets them nowhere. This puts the word "reroll" on a Devotion card in the first three drafts.
- Three free rerolls are worth 75 faith at the base price, and they work before Chronology. A seat sees more of the eleven Tier 0 cards, which is where games differ most.
- One-off grants measured as too small to notice (`power-bar.md`). 60 faith alone buys one god. The rerolls make the card a real pick for a seat that will not found a religion.
- It is two rewards on one moment. Aesop (great artist: three free rerolls and one Order draft when spent) is the model.
- **Flag:** the user said of another Tier 0 change, "tier 0 is probably fine for now" (`card-changes-for-astra-2026-11-24.md`, on The Calling). That remark was about rites, which Tier 0 cannot reach. Rerolls reach Tier 0 through the stock. If the remark covers this card too, drop this row.
- Shape: the reward exists. Check that an on-draft grant can carry free rerolls.

### 3.4 Oracle of the Crossroads: a god for the seat that rerolls

| God | Today | Proposed |
|---|---|---|
| Oracle of the Crossroads (a god, open to every seat) | "Scouts and settlers gain +1 movement and +1 sight." | "Gain one free reroll every eight turns." |

- A god is the one faith purchase that every seat makes, with or without a religion. A god costs 40 faith, then 56, 72 and 90. So this is faith spent once for about one free reroll in each draft, all game.
- It adds to The Second Reading and to Ibn Battuta's ability (the first reroll of each hand is free). A "first reroll free" god would not add to them, so I did not write that.
- The stock can wait for a Doctrine hand or a great-person hand, where a reroll costs twice as much.
- It opens the door before Chronology.
- **Flag:** the beliefs pass gave this god the verdict "Keep", and the Astra list repeats it under "No change". That verdict was the review's default, with no comment from the user. This row reverses it.
- Shape: existing parts. The `periodic` moment and the free-reroll reward both exist. Check that a god's row can carry them.

### 3.5 One wording change

The Pilgrim Staff (Devotion, Tier I, common: spending faith grants culture equal to a fourth of it) keeps its text. Its note should say that rerolls count, as the note on The Book of Life (Devotion, Tier II: +1% science and culture for every 150 faith spent) already does. Part C found that the player cannot see this link.

### 3.6 What I did not change

- The Panegyric (a great person's act gives one free reroll): its text is settled in the Astra list. No change.
- The Revised Edition (+2 culture and +2 gold for each reroll, and half price): the user wrote its text. The Astra list has its name open ("the reroll card"), and the live row has the name. No change.
- The Second Reading and Officials by Merit: no change.
- No belief of a religion (follower or enhancer). Those pay only a seat that founds a religion, and the user asked about the seat that does not.
- No new discount. Discounts add together in the code, and two that reach 100% make every reroll free (section 5.3).

## 4. Other decks

### 4.1 The Brokers' Redraw: say what it does

| Card | Today | Proposed |
|---|---|---|
| The Brokers' Redraw (shared, Commerce + Magisterial, Tier II, rare, Wildcard) | "You may reroll an Order hand with gold." | "You may reroll any hand with gold." |

- The row's own note says that gold may reroll any hand that faith may. The text should say so.
- At three times the faith price, an Order reroll costs 75 gold in age 2, 120 in age 3 and 165 in age 4. A typical seat makes 19, 47 and 298 gold a turn. So the card is dear in age 2 (four turns of gold) and cheap in age 4 (half a turn). The multiple can stay.
- With row 3 above, each gold reroll also grows The Votive Accounts in a Commerce and Devotion seat. With part C's row 5, it counts as a purchase for Commerce.

### 4.2 Option: the Temple gives a free reroll, for every seat

| Building | Today | Proposed |
|---|---|---|
| Temple (faith building, from the age 2 technology The High Temple; the age is to check) | +2 faith | +2 faith, and one free reroll when it is finished |

- The user asked to consider faith buildings that give a free reroll. A card in Devotion cannot reach a Scientific and Commerce seat. A building can.
- The Great Sphinx (wonder: five free rerolls on completion) uses the same grant on its row, so this is data only. Check that the grant fires for an ordinary building and for one that is bought.
- A seat with five towns gains five free rerolls in ages 2 and 3. That is as many as one Great Sphinx gives, spread over many turns.
- With The Painted Chapels as proposed, a Temple gives two. That is fine: the card doubles the base rule.
- This is an option and not one of the five. It changes a building that every seat builds, so it is the user's call.

### 4.3 Decks where I propose nothing

- **Scientific.** Part C's row 10 changes The Sky Watchers (Scientific, Tier I, common: "Shrines give +1 faith and +2 science") to "Completing a technology grants faith equal to a tenth of its cost." That is the right link for Scientific: research makes faith, and faith pays for rerolls. I add nothing to it.
- **Dominion and Expansionist.** Each makes faith through its shared cards with Devotion. Examples: The Sacred Host (shared, Dominion + Devotion, Tier I: kills grant faith equal to the strength of the unit killed) and The Ambarvalia (shared, Expansionist + Devotion, Tier 0: each town gains +1 faith for every two improved tiles). A kill of a 30-strength unit pays for one Order reroll. Without Devotion, these two decks reach rerolls through the god and the Temple above.

## 5. Combinations and loops

### 5.1 Combinations

1. **The reroll table, from Tier I.** The Second Reading (first reroll free), The Painted Chapels as proposed (a faith building gives a free reroll) and The Pilgrim Staff (culture for a fourth of the faith spent). A Devotion and Magisterial seat rerolls each early hand two or three times for 25 faith or less. Early culture is scarce, so seeing nine cards for the price of three is the reward.
2. **Faith sets the size, great people set the count.** The Casting of Lots (a reroll pays culture equal to your faith each turn), The Panegyric (an act gives a free reroll), The Symposium (Magisterial, Tier II: an act deals a free Order hand) and The Second Summons (Magisterial, Tier III, rare: great people may act twice). One great person makes two free hands and two free rerolls. With The Second Reading that is four free rerolls. At 90 faith a turn, one great person pays 360 culture and two new hands.
3. **The doublers.**
   - The Personal Union (generic, Tier II, rare: cards that belong to two decks pay 50% more) raises The Casting of Lots to one and a half times your faith.
   - The Long Memory (generic, Tier III, rare: your scalers gain twice as much each time) doubles The Revised Edition to +4 culture and +4 gold for each reroll, and The Votive Accounts to +2 of each.
   - The Privy Council (Magisterial, Tier IV, rare: cards in Wildcard chairs pay their yields twice) doubles The Revised Edition again, because it is a Wildcard card.
4. **Gold and faith in one seat.** In a Commerce and Devotion seat, The Votive Accounts as proposed gains on every reroll. In a Commerce and Magisterial seat, The Brokers' Redraw lets gold pay when the faith is gone, and The Revised Edition counts both.
5. **The deliberately strong one: the draft that pays for itself.** A Devotion and Magisterial seat in age 4, at 300 faith a turn, with The Casting of Lots, The Revised Edition and The Second Reading:
   - the first reroll is free, and the next four cost 27, 55, 110 and 220 faith at half price: 412 faith for five rerolls;
   - five rerolls pay 1,500 culture, and the 26th draft costs 1,440;
   - each reroll also adds +2 culture and +2 gold for good, so one draft adds +10 of each;
   - 412 faith is under two turns of faith. So the seat drafts about every two turns, where another seat drafts every seven or eight.
   - The Year of Release (Devotion, Tier IV: on draft, gain faith equal to ten turns of your faith) adds 3,000 faith to it, which is enough for several more drafts.
   - What ends it: the draft price rises with every draft (`12 + 5n + n^2.2`). The 32nd costs about 2,200 culture, which needs seven rerolls and 1,732 faith. The burst is about six extra drafts, and then the seat is back near the normal rate.
   - This is the combo I would leave in for the playtest. It needs three cards from two decks and a large faith income, and it ends without a cap.

### 5.2 How a few turns feel with the five changes

A Magisterial and Devotion seat, turn 80, age 2, about 30 faith a turn. A draft opens. The first reroll is free (The Second Reading) and pays 30 culture (The Casting of Lots). The hand is poor, so the player pays 25 faith for a second look and gains 30 more culture and 6 from The Pilgrim Staff. A Temple finished last turn left one free reroll in stock (The Painted Chapels), so a third look costs nothing. The player takes a card from the fourth hand they have seen, 90 culture richer, with the next draft a third paid for.

### 5.3 Loops to watch

1. **A free reroll that pays for the next reroll.** No card proposed here pays a lump of faith or gold on a reroll, so no reroll buys the next one directly. The Votive Accounts pays +1 faith a turn for each reroll, and its own text stops at +20. If a later card pays faith on a reroll (for example "gain 20 faith"), then with half price the first reroll of each hand makes a profit. Do not write that card.
2. **Culture from rerolls opens the next draft.** This is combination 5. Three things bound it: the price doubles inside a draft, the draft price rises, and a seat drafts at most once a turn. Keep all three.
3. **Discounts that reach 100%.** `applyRerollDiscount` adds the percentages of every card. The Revised Edition gives 50%. A second card at 50% makes every reroll free, with no count, and then The Revised Edition and The Casting of Lots pay without end. I propose no discount. Check whether The Offering Chests (Devotion, Tier II, rare: your faith buys 25% more) reaches the reroll price today. It should not.
4. **The Sibylline Books** (Candidate C: the price does not rise within a draft). It removes the first bound in loop 2. Do not combine it with a card that pays for each reroll.
5. **Faith buildings that can be made again.** The Painted Chapels pays on each faith building finished or bought. Buildings are one of each kind in a town, so the supply ends. A Relic (a faith building an apostle leaves, under the belief Reliquaries) can repeat. Exclude it.
6. **A hand held on the table.** Check that a hand must be answered before End Turn, or that holding one gains nothing. Under the doubling price it gains nothing today. With the god's free reroll every eight turns it still gains nothing, because a new hand would get the same reroll.
7. **The dull action.** With The Casting of Lots, the best play is to reroll each hand until the next price is more than the payout. That is two to five presses in a draft, and each one shows new cards. I judge that acceptable. The Penitents' Roll had no such stop.

### 5.4 Three readings the build of the new prices should take

These follow from how the code treats free rerolls today, and each card above assumes them.
- A free reroll does not raise the price of the hand. Today a free reroll does not raise the count either. So with one free reroll, a seat pays 25 and 50 for three looks, not 50 and 100.
- A free hand is a new draft, and its rerolls start at the base price.
- The stock is spent before faith, as today. Because of the first reading, the order does not change what the player pays.

One consequence: a free reroll is worth the most expensive reroll the player would have paid for. It is worth 25 faith to a seat that rerolls once a hand and 200 to a seat that rerolls four times. Free rerolls and deep rerolls are worth more together than apart, and that is a synergy the player will find without any card text.

## 6. The default prices

**The arithmetic.** From section 1.5, the first Order reroll costs a typical seat 1.8 turns of faith in age 2, 1.1 in age 3 and 0.4 in age 4. For a seat with no religion (my estimate) it is 3.6, 2.2 and 0.9. Faith income grows about 2.6 times from age 2 to age 3 and 3.6 times from age 3 to age 4. The age multiplier grows 1.6 and then 1.4 times. So the first reroll gets cheaper all game, while a hand gets more valuable.

**My reading, kind by kind.**

| Price | Verdict | Why |
|---|---|---|
| Order hand, 25 | Right in age 2. Cheap in age 3. Very cheap in age 4. | Two turns of faith for one more look is a real choice in age 2. Under half a turn in age 4 is no choice: every seat rerolls every hand at least once. |
| Doubling | Right, and it does most of the work. | It decides how deep a seat goes: two rerolls in age 2, three or four in age 4. It also makes a discount worth one reroll and a free reroll worth much more. Keep it at twice. |
| Doctrine hand, 50 | Too cheap. | A Doctrine is a permanent rule, and a seat sees about four Doctrine hands in a game. In age 4 the first reroll is 110 faith, under one turn. |
| Great-person hand, 50 | About right. | A seat sees more of these hands, and each great person matters less than a Doctrine. |
| The reset with each draft | Right. | It turns rerolls from about ten in a game into two or three in each draft. That is what makes the theme playable. |
| Age multiplier 1, 1, 1.6, 2.2 | It does not keep up with faith. | See the arithmetic above. |

**What I would do.**
- Ship the defaults for the playtest, with one change: a Doctrine hand at 100. The user asked for fun over balance, and cheap rerolls are what the theme needs. A seat with no religion can then afford one or two rerolls in each draft from Shrines and Temples alone, which is the user's point about that seat.
- If the playtest shows that every seat rerolls every hand in age 4, change the age multiplier to 1, 1, 2, 4. An Order reroll is then 25, 25, 50 and 100. The first reroll costs a typical seat 1.8, 1.4 and 0.8 turns of faith, and a seat with no religion 3.6, 2.8 and 1.6.
- Do not raise the base above 25. In age 2 a seat with no religion already needs almost four turns of faith for one reroll.

**What the new prices do to live cards.**
- The Revised Edition (+2 culture and +2 gold for each reroll, and half price) was written under the old prices. A seat that takes it at the start of Tier II sees about seventeen more drafts. At three rerolls a draft, it reaches about +100 culture and +100 gold a turn by turn 200. The best seated card in the last 25 turns measured 194 yield a turn (`power-bar.md`), so it becomes a headline card. I would leave it and watch it.
- Its half price is now worth exactly one more reroll of each hand.
- The Second Reading and Ibn Battuta's ability (the first reroll of each hand is free) save the most expensive reroll of each hand, so both get stronger as a seat rerolls deeper.
- The Great Sphinx's five free rerolls and Aesop's three are worth 125 and 75 faith at the base, and far more to a seat that rerolls deep.
- The Brokers' Redraw's gold price falls with the faith price: 75 gold for the first reroll in age 2.
- The Pilgrim Staff pays less on a reroll than before (6 culture on a 25-faith reroll), because rerolls are cheaper. The Casting of Lots takes over that job.

## Cards in the Astra list that this file touches

`docs/plans/card-changes-for-astra-2026-11-24.md`. No ruled text is changed.
- The Panegyric (a great person's act gives one free reroll): settled there. This file reads it and does not change it.
- The Revised Edition (+2 culture and +2 gold for each reroll, and half price), listed there as "the reroll card" with its name open: this file reads it and does not change it. Section 6 notes that the new prices make it much stronger.
- Oracle of the Crossroads (god: scouts and settlers gain +1 movement and +1 sight): listed there under "No change", from the beliefs pass's default verdict. Row 5 changes it. This is the one reversal.
- The First Offering (on draft: 60 faith): not in the list. The user's remark that Tier 0 "is probably fine for now" may cover it (section 3.3).
- The Painted Chapels, The Votive Accounts and The Brokers' Redraw: not ruled there.

## Checks for the build

1. A reroll as a moment that pays a lump (The Casting of Lots), sized by `faithPerTurn`.
2. The faith-building moment with a free-reroll reward (The Painted Chapels), on a purchase as well as a build, and not on a Relic.
3. `draftRerolled` in the list of moments The Votive Accounts counts.
4. Free rerolls as an on-draft grant (The First Offering).
5. A `periodic` free reroll on a god's row (Oracle of the Crossroads).
6. A completion grant on an ordinary building, bought or built (the Temple option).
7. The three readings in section 5.4, in the build of the new prices.
8. That no reroll discount but The Revised Edition's reaches the price, and what happens at 100%.
9. That a hand must be answered before End Turn, or that holding one gains nothing.

## Questions for the user

1. **The shared card.** I recommend The Casting of Lots (a reroll pays culture equal to your faith each turn). Take it, or one of the other two candidates?
2. **The Painted Chapels.** Take the free reroll on a faith building (this file), the free reroll on a rite (part C), or leave the card as it is?
3. **Doctrine hands.** Raise the first reroll of a Doctrine hand from 50 to 100? I recommend yes.
4. **The Temple.** Should every Temple give a free reroll, for every seat (section 4.2)? I recommend yes, if the seat with no religion is the player you want to serve first.

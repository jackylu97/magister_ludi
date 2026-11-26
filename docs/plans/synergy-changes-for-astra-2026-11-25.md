# Synergy changes for Astra, 2026-11-25

This file is one build specification. It collects the user's rulings of 2026-11-25 on the synergy pass: three rounds of comments on the review of the 15 deck pairs and on the four follow-up reviews (happiness, purchases and citizens spent, charters and commissions, rerolls). It changes no data, no code and no test. No test, bot game or dev server was run for it.

**The specification of record is the user's words in the index, `docs/plans/synergy-pass-2026-11-25.md`.** Its section "The user's comments" holds rows S1 to S110. Its last section, "Third round, in chat", holds rows T1 to T12, and that section outranks the S rows where they differ. This file is an index of those rows. If this file and the index disagree, the index is right.

**Who builds.** The user, 2026-11-25: "Let's have astra build it because the credits are cheap. You can hand off now, but run a design pass for the six cards in parallel". Astra builds every row in this file that is not in "Not to build". The six cards of the design pass wait for the user (row T12).

**Sources** (all in `docs/plans/` unless the row says another place). The short name is used in the tables.

| Short name | File | Subject |
|---|---|---|
| IDX | `synergy-pass-2026-11-25.md` | The index: rows S1 to S110 and T1 to T12 |
| A | `synergy-pass-2026-11-25-a.md` | The Dominion pairs |
| B | `synergy-pass-2026-11-25-b.md` | The Expansionist pairs, and Commerce with Devotion |
| C | `synergy-pass-2026-11-25-c.md` | The other Commerce, Devotion and Scientific pairs |
| D | `synergy-pass-2026-11-25-d.md` | The happiness cards |
| E | `synergy-pass-2026-11-25-e.md` | Purchases and citizens spent |
| F | `synergy-pass-2026-11-25-f.md` | Charters and commissions |
| G | `synergy-pass-2026-11-25-g.md` | Rerolls |
| H | `synergy-pass-2026-11-25-h.md` | The design pass for six cards. Not written yet. |
| FLAGS | `docs/flags.md`, the sections dated 2026-11-25 | The same day's other rulings |
| ASTRA-24 | `card-changes-for-astra-2026-11-24.md` | Yesterday's index of the same kind |

---

## Counts

**Rows to build: 115.**

| Section | Rows | SETTLED | DEFAULT | OPEN |
|---|---|---|---|---|
| Rule changes (R1 to R25) | 25 | 22 | 2 | 1 |
| Dominion | 14 | 13 | 1 | 0 |
| Expansionist | 13 | 13 | 0 | 0 |
| Commerce | 9 | 8 | 1 | 0 |
| Devotion | 12 | 10 | 2 | 0 |
| Scientific | 11 | 9 | 2 | 0 |
| Magisterial | 7 | 6 | 1 | 0 |
| Shared | 14 | 9 | 5 | 0 |
| Buildings and charter technologies | 8 | 6 | 2 | 0 |
| The god's row and the Temple | 2 | 1 | 1 | 0 |
| Total | 115 | 97 | 17 | 1 |

**The 80 card rows by kind.**

| Kind | Rows |
|---|---|
| change | 44 |
| new | 19 |
| convert to commission | 13 |
| convert to charter | 1 |
| move | 1 |
| move + change | 1 |
| keep | 1 |
| retire | 0 |
| rarity (alone) | 0 |

Four more card texts change inside rule row R5 (The Strongbox, Civic Receipts, The Endowment, A Guild Commission). One conversion also changes a rarity (The Victory Mint).

**The check: every S row and every T row has one home.** A row may be named in other places as a cross-reference. The home is the place below.

| Home | Rows | Count |
|---|---|---|
| Rule changes | S30 (R5), S38 (R6), S44 (R4), S71 (R7), T4 (R1), T7 (R2), T8 (R3) | 4 S, 3 T |
| Dominion | S2, S9, S11, S13, S14, S48, S56, S57, S59, S68, S69, S72, S78, S80, S81, S82, T2, T9 | 16 S, 2 T |
| Expansionist | S4, S5, S6, S24, S29, S49, S50, S58, S62, S73, S86, S87, S88, T1, T6 | 13 S, 2 T |
| Commerce | S8, S18, S19, S20, S51, S89, S90, S96, S97 | 9 S |
| Devotion | S21, S22, S52, S53, S54, S65, S75, S91, S92, S93, S98, S106, S108 | 13 S |
| Scientific | S25, S26, S33, S34, S42, S55, S64, S74, S84, S85, S95 | 11 S |
| Magisterial | S17, S28, S43, S67, S77, S94, S99, S100 | 8 S |
| Shared | S1, S7, S10, S16, S31, S36, S37, S39, S40, S41, S46, S47, S61, S104, S109, T3, T5 | 15 S, 2 T |
| The god's row and the Temple | S107, S110 | 2 S |
| Not to build, rejected | S3, S15, S23, S27, S32, S35, S45, S60, S63, S70, S103, S105, T10 | 12 S, 1 T |
| Not to build, waiting for part H | S66, S76, S79, S83, S101, S102, T12 | 6 S, 1 T |
| Not to build, no card | S12 | 1 S |
| The header of this file | T11 | 1 T |
| Total | | 110 S, 12 T |

The index counts 93 accepted rows (accepted, accepted with a change, keep and add). Of these, 90 are built here. The other three are S27 (withdrawn by T1), S101 and S102 (both wait for part H). S7 was open and T5 settles it, so 91 S rows are built.

---

## The tree Astra starts from

- **Branch:** `decks`.
- **Save version:** 268 (`SCHEMA_VERSION` in `src/sim/state.ts`).
- **Yesterday's build is in the data.** The rows of ASTRA-24 are live. Examples: Land Speculation reads "Buying a hex grants 6 culture.", The Road Home has `lastBand: 1`, and The Missi Dominici, The Patriarchate, The Anteroom, The Panegyric and The Revised Edition have live rows.

**The commits of 2026-11-25** (`git log --oneline 831c0087..HEAD`, oldest first):

| Commit | What it did |
|---|---|
| `31578981` | Fixed regressions in the deck review's valuations and display. |
| `166456e9` | Added the synergy review of the 15 deck pairs (parts A to C). Documents only. |
| `0ae108ef` | The Twelve Tables (Magisterial, Tier 0, rare) now counts only seated cards: "Your capital gains +2 production and +2 culture for each card you have seated." |
| `da20a363` | The deficit rule. Each point of happiness below zero costs 2% of gold, science, culture and faith in the whole empire. Each point of authority below zero costs 4% of production, science and culture. Each loss stops at 75%. The numbers are in `data/rules.json`, `meters.deficit`. The bots price both losses. Save version 268. |
| `5c26886c` | Recorded the pinned bot games for save version 268 (`test/sim/aiDigestPins.ts`). |
| `f9035790` | Recorded the rulings on The Working Court and on bot happiness, and opened three design reviews (parts D, E, F). Documents only. |
| `6049bd98` | Recorded the ruling on reroll prices and opened the reroll review (part G). Documents only. |
| `98d67b48` | Recorded the user's 47 comments (S1 to S47) and added parts D to G. Documents only. |
| `64cbd7e9` | The Working Court (Magisterial, Tier I, rare) pays 20%: "Towns with a Monument gain production equal to 20% of their culture." It paid 30%. |
| `eefaf138` | The bots hold growth when the empire has no spare happiness, and they price happiness in that state. |
| `79713ad1` | Noted that the measurement of the leader Qin Shi Huang waits for the synergy changes. Documents only. |
| `8f16b63d` | Recorded the second round of comments (S48 to S110). Documents only. |
| `da9891f8` | Recorded the third round of rulings (T1 to T12). Documents only. |

**Known gaps. Astra closes them in this build.**

1. **The pins are old.** `test/sim/aiDigestPins.ts` was recorded at commit `5c26886c`. Commits `64cbd7e9` and `eefaf138` changed the outcomes after that. The pins need a new record. This build changes them again, so record them once, at the end.
2. **The card stamp test records turns that the game does not reach.** `test/sim/aiCardStamp.slow.test.ts` records turns 40, 80 and 120 (`RECORDED = [40, 80, 120]`). The duel now ends near turn 117. Record the last turn played in place of turn 120.
3. **A bot that captures a town ignores the happiness its citizens ask for.** The deficit rule makes this cost real yields. Price the citizens of a town before the bot attacks it. This matters more with the new cards that pay happiness in captured towns (Commission: The First Province, below).

---

## How to read a row

**Columns.**
- **Item:** the name, then the row id (the JSON key) and the file under `data/`.
- **Kind:** `change` (new text or number), `new` (no live row, or a retired row that comes back), `move` (another tier), `retire`, `rarity`, `keep` (the row stays as it is), `convert to commission` (a seated card becomes a commission: a card with a goal and a lasting reward), `convert to charter` (a seated card becomes a charter: a card that needs no chair and opens a technology, a building or a unit).
- **Today:** the live `text` of the row, its tier, rarity and type, read from `data/decks/*.json` on 2026-11-25. "Tier II" is `band: 2`. A Doctrine has no rarity and no type.
- **Ruled:** the text to build.
- **The user's words:** a short quote, with the user's spelling.
- **Size and check:** the size as the part judged it (text change, number change, existing shape, small extension, new shape), the shape names the part gave, and the checks. "Not judged" means that the part gave no size for the text that the user settled.
- **Status:** one of the words below.
- **Source:** the S or T row of IDX.

**Status words.**
- **SETTLED:** the user ruled in words.
- **DEFAULT:** the change is settled, and one part of the row has no direct answer. The row names that part and the reading I recommend. The user can overrule it. Every such part is also in "Defaults the builder may take".
- **OPEN:** do not build the row until the user rules.

**Rules for every row.**
- A card that the build cannot write with a live shape or a named extension is **deferred and annotated**, never bent into a near-fit (CLAUDE.md, "Cards").
- A new card needs a `flavor` line. The build writes it. It is the one place where plain English is not required.
- A new card name must be free. The parts checked the names in `data/`, `src/` and `docs/decks/`. The rows note the retired rows that share a name.

---

## Rule changes

Build these before the cards. R1 to R7 are rulings. R8 to R25 are the shared counts and moments that the accepted cards need, one row for each extension, with the cards that share it.

### The rulings

| Id | Rule | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|---|
| R1 | **Reroll prices** (`data/religion.json`, `reroll`; `explainRerollCost` in `src/sim/religion.ts`) | change | `{"base": 35, "exponent": 1.35, "ageMultiplier": [1, 1, 1.6, 2.2], "heavyMultiple": 2}`. The price is 35 faith, times the age multiplier, times 1.35 for every reroll the empire has taken all game (`PlayerStatecraft.rerollsTaken`). A Doctrine hand or a great-person hand costs twice that. The count never starts again. | An Order hand costs 25 faith. A Doctrine hand costs 100. A great-person hand costs 50. Each further reroll of the same hand costs twice the one before. The price starts again at the base with each new draft. The age multiplier stays (1, 1, 1.6, 2.2). A belief hand keeps its own price list and its free first reroll. The gold price stays three times the faith price. Free rerolls and discounts work as today. Prices, ages 1 and 2: Order 25, 50, 100, 200. Doctrine 100, 200, 400, 800. Great person 50, 100, 200, 400. Age 3: Order 40, Doctrine 160, great person 80. Age 4: Order 55, Doctrine 220, great person 110. | "Could we have the cost for faith rerolls vary depending on the tier of the roll (orders, doctrines, great people, etc) and have the cost reset with each draft" (FLAGS, "Rerolls") and "doctrine at 100 is fine" (T4) | Small extension. The data needs a base for each kind of hand and a doubling, in place of `base`, `exponent` and `heavyMultiple`. The count is the rerolls of the open hand (the offer carries a `rerolls` field today, read near line 1207 of `src/sim/religion.ts`). The breakdown list of `explainRerollCost` stays the one source of the total (hard rule 5). Three readings from G, section 5.4, are DEFAULT (see "Defaults", 1). Checks (G): no discount but that of The Revised Edition (Magisterial, Tier II: "Rerolls cost 50% less faith.") reaches the price, so The Offering Chests (Devotion, Tier II, rare: "Your faith buys 25% more.") does not; what happens when discounts sum to 100%; a hand must be answered before End Turn, or holding one gains nothing. | SETTLED | T4 |
| R2 | **A commission needs no chair** (`src/sim/commissions.ts`, `src/sim/statecraft/council.ts`, `src/ai/`) | change | `runCommissions` walks `sc.slots` only, so a commission is checked only while it sits in a chair. A goal that counts moments (`kind: 'counted'`) adds only while the card is seated. All live commissions but one are Wildcard cards and fit only a Wildcard chair (one chair at government tiers 4 and 10, two at 18, three at 26). When the goal is met the card leaves its chair, pays, and joins `commissionsFulfilled`. `seatedCommissions(sc)` is the list that `src/ui/commissionRail.ts` shows. | A commission takes no chair. It counts toward its goal from the moment it is drafted. It shows at the side of the screen as a quest. | "I think it would be cool for commissions to not need a chair, and automatically show on the side as a quest." (T7) | Small extension in four places. **1. The phase.** `runCommissions` walks the open commissions of the collection (`PlayerStatecraft.orders`, in collection order, fulfilled ones left out), not the chairs. The lines that empty a chair and call `settleCouncilFit` go. `commissionRewardWaits` stays: a reward that cannot land keeps the commission open. **2. The counts.** A tally for a `counted` goal starts when the card is drafted. Find every place that tests "seated" before it adds to a commission's tally. **3. The chair fit rules.** `slotOrderError` (`council.ts`) refuses a chair to a commission, as it does to a charter and to an "On draft:" card. `reseatCouncil` never seats one. A commission's `type` (Wildcard, or Civic for Commission: The Eighth Wonder: "Goal: complete a wonder.") no longer decides anything; keep the field. **4. What the counts read.** `ordersHeldCount` returns the length of the collection, so it still counts every commission, open or fulfilled. No change. The counts of seated cards (The Twelve Tables above, and every other reader of chairs) no longer see an open commission, because it never sits. Find those readers through the count. The count of Orders held and not seated is DEFAULT (see "Defaults", 3). **The bots** (`src/ai/council.ts`, `src/ai/value.ts`, `src/ai/wants.ts`, `data/ai.json`, the `commission` block): a bot no longer seats a commission, and it no longer swaps a met commission into a Wildcard chair for one turn. It values a commission at the draft by how near its goal is. A commission no longer competes for a Wildcard chair, so the value of a Wildcard chair to a bot changes. **Checks:** the save version rises, because old command logs seat commissions; the 13 conversions below were sized by F for a card that sits in a chair, so read each one again as a quest. | SETTLED for the rule. DEFAULT for the details in "Defaults", 2 and 3. | T7 |
| R3 | **The quest list and the statecraft screen** | change | `src/ui/commissionRail.ts` shows the seated commissions. The statecraft screen shows charters and commissions in the hand of Orders. | Charters and commissions show apart from the hand of Orders. Open commissions show at the side as quests. **This is UI work for the Claude session, not for Astra.** | "I'd also like for charters and commissions to show separately from your hand in the statecraft screen, as it can get cluttered quite quickly." (T8) | **Astra supplies the data and says where to read it.** 1. One exported function in `src/sim/commissions.ts` that returns the open commissions of a seat, in collection order (it replaces `seatedCommissions`). 2. `commissionProgress(state, playerId, card)` stays the one reading of a goal's parts (`have`, `need`, `met`). 3. One exported reading that sorts the collection into four lists: cards that can take a chair, charters, open commissions, fulfilled commissions. Astra keeps `commissionRail.ts` compiling by pointing it at the new function. Astra changes no layout. Astra's report names the three exports and their files. | SETTLED | T8 |
| R4 | **A holy site counts as a great-person work** (the holy site's row carries the marker `greatPerson`); the Compendium (`src/ui/compendium.ts`, `src/ui/compendiumText.ts`) | change | C read the data marker only and ran no game. The Spirit Way (`magisterialTheSpiritWay`, Magisterial, Tier II, uncommon, Civic) reads: "Your wonders count as great-person works." | The rule stands for every seat, with no card text change: a holy site counts as a great-person work. The Spirit Way keeps today's text. The Compendium labels great-person works and the kinds of great people clearly. | "let's not change the text, holy sites should jsut count as great person works. Lets make sure that the great person works and types of great people are labelled clearly in the compendium" | Check in play that each card that reads a great-person work reads a holy site. C names the readers: The Laureate, The Landmark Bounds, The Quarter of Masters, Commission: The Patron's Gallery, The Masters' Domain (works give +6 food and +6 production), The Processional Way (hexes beside two or more works give +10 culture and +10 science), The Hanlin Academy (works give +2 science), The Divine Proportion (card bonuses on works are doubled). If a reader does not read a holy site, fix the reader. Compendium: one entry that lists every great-person work with the family that lays it, and one that lists the kinds of great people. Every entry is generated from data rows, never hand-written about a number. | SETTLED | S44 |
| R5 | **"Buy" counts gold or faith on four Commerce cards** (`data/decks/commerce.json`): The Strongbox (`theStrongbox`), Civic Receipts (`civicReceipts`), The Endowment (`theEndowment`), A Guild Commission (`aGuildCommission`) | change | The Strongbox, Tier I, uncommon, Civic: "Gains +1 science and +1 culture each time you buy something with gold, up to +15." Civic Receipts, Tier I, uncommon, Civic: "Buying a building grants culture equal to 25% of the gold paid." The Endowment, Tier III, common, Civic: "Buying a building grants science equal to 25% of the gold paid." A Guild Commission, Tier III, uncommon, a commission: "Goal: buy five buildings with gold. Reward: a free great-person draft." | Each reads "gold or faith" where it reads "gold". The Strongbox: "Gains +1 science and +1 culture each time you buy something with gold or faith, up to +15." Civic Receipts: "Buying a building grants culture equal to 25% of the gold or faith paid." The Endowment: "Buying a building grants science equal to 25% of the gold or faith paid." A Guild Commission: "Goal: buy five buildings with gold or faith. Reward: a free great-person draft." The rule: where a card says "buy", it counts gold and faith alike, unless the card names one of them for a reason. | "Great" | Existing shape (B): "The counts `goldPurchase` and `faithPurchase` are both in the data, and The Votive Accounts already adds them." A Guild Commission's goal counts the occasion `buildingBoughtWithGold` today; it needs the faith twin. The cards Names in Stone and The Book of Life name one bank for a reason and stay apart (B). | SETTLED | S30 |
| R6 | **Gold paid for a reroll counts as a purchase with gold** | change | A paid faith reroll goes through `spendFaith`, so it counts as faith spent. A gold reroll is not counted as gold spent, and a reroll is not a purchase. | Gold paid through The Brokers' Redraw (shared row below) counts as gold spent on a purchase. | "great, yeah sounds good" | Small extension (C). Check first whether the gold reroll already raises `goldSpent`. Readers that then pay on a gold reroll: The Strongbox (R5), The Patrons' Ledger (shared row below), The Double Entry (Commerce, Tier III, rare: "Cards that pay when you buy something pay twice."), Names in Stone. The Votive Accounts is a DEFAULT (see "Open points", 3). A free reroll spends nothing and is never a purchase. | SETTLED | S38 |
| R7 | **The wording rule for purchases and for building speed** | change | FLAGS, "A purchase discount is 'gold buys more'" (ruled 2026-11-20). | Never write "costs X% less". For building, write "+X% production toward" a kind of thing. "Towns build X X% faster" is the same live form and stays where it is. For buying, write "Your gold buys X% more" (or faith). The price is the full price divided by (1 + the sum of the bonuses that apply), rounded up once. Bonuses add inside the sum. | "Veto, this regresses an earlier ruling, i dont want discounts to stack. i'm down for the purchase effect to be added to these though, but make sure to keep the +X% modifier instead of a discount" | Text rule. **One accepted text breaks it and is rewritten here:** The Centuriation was accepted as "Hexes cost half as much gold." It becomes "Your gold buys 100% more hexes." The price is the same (see the Expansionist table). The two other new purchase cards already have the form (The Victor's Works, The City Benefactors). The five speed cards keep today's texts; the purchase effect on them waits for part H (see "Not to build"). | SETTLED | S71 |

### The shared counts and moments

| Id | Extension | Today | What to build | Cards that share it | Size and check | Status |
|---|---|---|---|---|---|---|
| R8 | **"A citizen spent" is one moment with a running count** (`src/sim/levies.ts`; `rules.cities.levy` in `data/rules.json`: `everyTurns: 5`, `minPopulation: 2`) | Every levy fires the moment `levy` and raises the lifetime count `Player.citizensLevied`. No live card reads that count. The settler under the Doctrine The Planted Towns (Expansionist, Tier III: "Training a settler also costs its town a citizen.") fires no `levy` moment. | 1. The moment counts every levy and every citizen that a card takes as a cost. Famine never counts. The Planted Towns' settler fires it. The Doctrine The Citizen Phalanx (Dominion, Tier I: "Towns of three or more citizens may spend a citizen to raise a melee unit.") is a levy grant, so it already counts. 2. A running count of citizens spent while a card is seated, for a card that grows. 3. A timed bonus on the town after the moment (the shape of Seasonal Levies: "After a town levies a citizen, it gains +60% food for ten turns."). | The Martyrology (Devotion), The Workers' Town (Magisterial), The Soldiers' Households (Dominion) | Small extension (B, E). Checks (E): a payout on the moment reads the town's citizens before the citizen leaves; the levy of The Friends of Khufu (Magisterial, Tier I: a town building a wonder may spend a citizen for production equal to 25% of the wonder's cost), the levy of the wonder The Pyramid of the Sun and each unit levy fire the same moment. "Needs a levy" is a live mark: the card is dealt only to a seat that can levy. | DEFAULT: no user comment names the one moment (IDX, "Proposals in parts D to G with no comment", part E). Two accepted cards use its words. |
| R9 | **A levy that pays a bank, limited to one town** | The bank levy exists on The Pyramid of the Sun (wonder, age 2: a levy pays 5 faith, 5 science and 3 renown for each citizen the town had). The levy use is named `faith` and pays faith, science or renown. When a town has two rows for the same levy line, one row wins. | The Oblates uses "the levy use `faith` with `faithPerCitizen: 10` and the town scope `holyCity`" (E). **Two rows of the same levy use in one town add**: with both in the holy city, one levy pays 15 faith, 5 science and 3 renown for each citizen. Gold as a fourth bank is NOT built: its only card waits for part H. | The Oblates (Devotion) | Existing shape for the card. The adding of two rows is a small extension (E). The Terraces of Moray (Expansionist, Tier II: "A levy also grants science equal to half its production.") pays nothing on a bank levy; leave it. | DEFAULT: E recommends that the rows add. The user accepted the card and did not answer the question. |
| R10 | **Spare happiness as a count** | The count of spare authority exists (`authoritySurplus`). Its twin for happiness does not. The tests `atWar` and `happinessNonnegative` exist. | One new count, the happiness above zero, with a floor at zero. The same warning as for `authoritySurplus` applies: the count answers nothing while the meter is being folded. A card that pays food grows towns, and each new citizen removes a point; the build must make sure that no line that feeds happiness reads the count. | The Festival Calendar (shared), The Kermis (Expansionist). Total War (Dominion) uses the two live tests. | New count (D): "This is the only new shape in this file." The name is the builder's. A reader pays nothing at zero or below. | SETTLED |
| R11 | **A free reroll as a grant from four more sources** | The stock is `PlayerStatecraft.freeRerolls`. Granters today: The Panegyric (Magisterial, Tier I: "When one of your great people acts, you gain one free reroll."), the wonder The Great Sphinx (five on completion, the building grant `{ grant: 'freeRerolls' }`), and the great person Aesop. | The grant on four more moments: an "On draft:" card (The First Offering), a `periodic` line on a god's row (Oracle of the Crossroads), the completion of an ordinary building, built or bought (the Temple), and a faith building finished or bought as a card's rider (The Painted Chapels, on the moment The Consecration Feast uses). | The First Offering (Devotion), The Painted Chapels (shared), Oracle of the Crossroads (god), the Temple (building) | Existing parts (G). Checks (G): an on-draft grant can carry free rerolls; a god's row can carry a `periodic` grant; a completion grant fires for an ordinary building and for a bought one; a Relic (the building an apostle leaves) does not count for The Painted Chapels. | SETTLED |
| R12 | **A reroll as a moment that pays a lump** | `draftRerolled` is a counted moment today (The Revised Edition reads it). It does not pay a lump. | Nothing yet. Its one card, The Casting of Lots, waits for part H. | None in this build | Small extension (G), when it is built. | OPEN: wait for part H (T12). |
| R13 | **A town captured as a second moment for founding cards, and a conversion on capture** | The Road Home and The Founding Furrow fire on a town founded. | The road grant and the culture payout also fire on the `capture` moment. Capture also turns the town to the owner's religion under The Field Mass. | The Road Home, The Founding Furrow (Expansionist), The Field Mass (shared) | "Small extension: the road grant on the `capture` moment." and "Existing shape, on a second moment." (A). The Field Mass: not judged. | SETTLED |
| R14 | **A unit's rank as a fact when it retires, and a lasting town bonus that grows** | Veteran Colonies' retire rider (`disband`) does not know the unit's rank. | The rider carries the rank. A town keeps a lasting bonus that grows by a fixed step each time, with no limit. | Veteran Colonies (Expansionist) | "Small extension: the `disband` rider needs the unit's rank as a fact." (A). The lasting bonus is a new shape for a town; ASTRA-24 gave Pax Romana a lasting +5 food and +5 production in a captured town, so check that shape first. | SETTLED |
| R15 | **A purchase bonus limited to a town or to a kind of thing** | Purchase bonuses are `purchaseRider` rows. They select by unit class and by town today. The hex price rule is that of The Laurion Leases (Commerce: gold buys 300% more of a hex with a resource). | "Your gold buys X% more" with the town scopes `captured` and `populationAtLeast`, and the hex price rule with no hex test. Bonuses add inside one sum (R7). | The Victor's Works (Dominion), The City Benefactors (Scientific), The Centuriation (Expansionist) | Existing shape for all three (E). E asked whether stacked bonuses add or multiply; FLAGS (2026-11-20) already answers: they add inside the sum. | SETTLED |
| R16 | **"Gaining a building" means finished or bought** | A bought building "is realised by the same routine as a built one" (C), so the two cards may already pay. | The words change. Check that each card pays on a building bought with gold and on one bought with faith. | The Apprentices, The Dedications (Scientific) | "Shape: existing", "mostly a change of words" (C). | SETTLED |
| R17 | **Two "counts as" rules** | The Spirit Way makes wonders count as great-person works. No rule makes one work count as another, and no rule announces a wonder's moment for another building. | 1. A holy site counts as an Academy, and an Academy as a holy site, for the owner's cards. 2. The moment "a wonder is completed" is also announced when the owner completes an empire building, behind a card flag. Only the moment counts: an empire building is not added to the wonders the seat holds. | The Monastic University (shared); the new card of S46 (shared) | Small extension, each (C). A hex is doubled once (see "Defaults", 9). Commission: The Wonder of the Age does not count empire buildings (C). | SETTLED |
| R18 | **Five route extensions** | Routes pay by the scope `routeEndsHere`; the town scopes `garrisoned`, `captured` and "follows the owner's religion" exist for towns; the count `techLead` exists; The Grain Barges reads the citizens of the origin. | 1. A route end that follows the owner's religion. 2. A destination that holds a garrison doubles a route line. 3. A destination that the owner captured doubles everything the route pays. 4. A route pays its origin by the origin's citizens. 5. A route to another empire pays by the count `techLead`. | Pilgrim Markets, the new card of T5, the two new cards of S36 and S37 (shared); Provisioning Contracts (Commerce) | 1: "Its use on a route end may be a small extension." (B). 2: "The scopes `routeEndsHere` and `garrisoned` both exist." (A). 3: not judged; the doubling is a new line on a route. 4: check "that the pay can go to the origin" (C). 5: "Check that the two combine." (C). `docs/yields.md` keeps the register of `where` and `basis` pairs; a new pair needs a row there. | SETTLED |
| R19 | **Commission goals and rewards** | Goals: `counted` (an occasion and a count) and `reached` (a figure and a count). Figures that exist: `citiesAdmitted` with a test, `townsAtPopulation`, `hexesOwned`, `goldIncome`, `academyHexes`, `firstAgeResearchComplete`. The moment `commissionMet` exists. | 1. A goal "hold N of a named great-person work" (citadel, manufactory, customs house): F's "small extension of `academyHexes` for a named work". 2. A goal "know every technology before Alchemy" (see "Defaults", 5). 3. A goal "N foreign towns follow your religion", and a payout sized by each such town's citizens. 4. A one-time payout to each town in a scope, sized by its citizens. 5. `commissionMet` as a step for The Encyclopedia and as the moment of The Ovation. | The Citadel Works, The Ovation (Dominion); The Engineers' Yards, The Freedom of the City (Expansionist); The Customs Houses (Commerce); The Mass Baptisms (Devotion); The Sum of Knowledge (Scientific); The Encyclopedia (Magisterial) | Small extension for 1 to 4 (F). Existing for 5 (A). | SETTLED |
| R20 | **Hexes claimed, without border growth** | "the count `hexClaimed` exists" (B). | The count must leave out a hex gained by border growth, "or the card pays every turn" (B). It counts a hex bought, a hex claimed by an outpost, and each hex claimed when a town is founded. | Land Speculation (Commerce) | Small extension (B). | SETTLED |
| R21 | **Charters held as a bonus on a hex** | The count `chartersDrafted` exists; the Great Archive (building: +5 science for each charter you hold) reads it in a town. | The same count as a hex bonus on unique improvements. | The Cadastre (Expansionist) | "A count used as a hex bonus may be a small extension." (B). | SETTLED |
| R22 | **Spare authority read by a combat line and by the capital** | `authoritySurplus` "answers nothing while the meter is being folded" (ASTRA-24, on The Missi Dominici). | Check that the count answers when a combat plan reads it. Add a limit to the line. The capital line is the shape The Nomarchs uses. | The Loyal Provinces (Dominion), The Calling (Devotion) | Not judged for the combat line (A names only the check). Existing shape for the capital line (B). | SETTLED |
| R23 | **A tally of traders plundered** | The tally `hexPillaged` exists. | The tally `pillageTrader`, so that one card grows on both. | Spoils of War (Dominion) | "The trader half needs `pillageTrader` as a tally, a small extension." (A). The model is The Captive Craftsmen. | SETTLED |
| R24 | **A payout when a town grows, limited to towns with a building** | "a payout on the `growth` moment exists (Plenty uses it)" (B). | The same payout with a Granary condition. | The Grain Banks (Commerce) | "The Granary condition on it may be a small extension." (B). | SETTLED |
| R25 | **A technology completed** | The `tech` moment pays a share of the technology's cost (The Scholars' Fame) and pays each town (The Journeymen). | No new shape. Four cards move to this moment. | The Sky Watchers, The Royal Workshops (Scientific); Illuminated Treatises (shared); The Field of Mars (Dominion) | Existing shapes (A, B, C). Check that a rider on `tech` may grant experience (A). | SETTLED |

---

## Dominion

Rows are in `data/decks/dominion.json`. Dominion's shared cards are in "Shared cards".

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| The Loyal Provinces (no live row) | new | New | Tier II, uncommon, Military: "Your units gain +1 strength for every two points of spare authority, at most +5." | "i think this is way too strong tbh, let's cap at +5" | R22. | SETTLED | S2 |
| Spoils of War (`spoilsOfWar`) | change | Tier II, uncommon, Economic: "Pillaging a hex grants 50 gold and 15 culture." | "Gains +3 gold a turn each time you pillage a hex or plunder a trader, and pays 15 culture each time." The 50 gold goes. IDX reads "+3" as the gold step. | "intersting. Let's make this +3." | "Existing shape: a grower on the `hexPillaged` tally." and R23. No limit. It grows fast with The Horde (Dominion, Tier III, rare: pillaging a hex also pillages every enemy improvement beside it), by intent. | SETTLED | S9 |
| Valhalla (`valhalla`) | change | Tier III, rare, Civic: "When one of your units dies, gain 25 culture for each Monument in your empire." | "When one of your units dies, gain 15 culture for each Monument and each Shrine in your empire." | "too strong now, lets make it 15 culture." | "The count of buildings by kind exists." (A). No limit. The user's second comment asks for a cheap unit; see "Open points", 1. | SETTLED | S11 |
| The Field of Mars (`dominionTheFieldOfMars`) | change | Tier II, uncommon, Military: "On draft: every military unit you have gains 4 experience." | "Each time you complete a technology, every military unit you have gains 2 experience." It becomes a seated card, so it needs a chair. | "that's cool." | R25. Watch the renown from Up Through the Ranks (Dominion, Tier III: each new Elite pays 250 renown). A Veteran needs 4 experience and an Elite needs 10. | SETTLED | S13 |
| Conquered Archives (`conqueredArchives`) | change | Tier II, common, Civic: "Captured cities gain +10 science and +10 culture." | "Captured cities gain +5 science and +5 culture, and +5 more of each for each science building they hold." | "sure" | "A count of buildings by category inside a town exists." (A). | SETTLED | S14 |
| The Citadel Works (`dominionTheCitadelWorks`) | convert to commission | Tier II, common, Civic, a seated card: "Citadels gain +8 science and +8 general renown." | A commission, Tier II, common: "Goal: hold two citadels. Reward: citadels gain +6 science and +6 general renown." The renown stays general. The name takes the live form "Commission: ...". | "Sure" (S80) and "second round" (T2) | R19, goal 1. | SETTLED | S80, T2 |
| Total War (`totalWar`) | change | Tier III, rare, Military: "While you are at war: your military units gain +4 strength and +1 movement, and every city demands +2 more happiness." | "While you are at war and your happiness is not below zero: your military units gain +3 strength and +1 movement." The drawback goes. +3 is less than today's +4; the user chose it. | "sure, let's say +3 strength, +6 is too much without the malice" and "see above" | "the tests `atWar` and `happinessNonnegative` both exist." Not verified: whether one `conditionRule` can hold two tests. "If it cannot, one rule nests inside the other." (D). `docs/decks/deck-design.md` names Total War as the model of a card with a drawback; that line needs a new example. | SETTLED | S48, S59 |
| Stockpiles (`stockpiles`) | change | Tier II, common, Economic: "Cities gain +8 food per defensive building." | "Cities gain +4 food and +1 happiness per defensive building." A defensive building is a Palisade, Stone Walls or a Castle. | "great" | Not judged. A flat happiness line on a building category. | SETTLED | S56 |
| Commission: The First Province (`dominionTheFirstProvince`) | change | Tier I, uncommon, a commission: "Goal: capture a town. Reward: towns you captured gain +5 food and +5 gold." | "Goal: capture a town. Reward: towns you captured gain +6 gold and +3 happiness." The food goes. | "great" and "let's make it +6 gold and +3 happiness" | The lasting line is `pays`, `where: city`, scope `captured`; it gains a happiness part. | SETTLED | S57 |
| The Soldiers' Households (no live row) | new | New | Tier I, uncommon, Civic: "Needs a levy. After a town spends a citizen, it gains +3 happiness for ten turns." | "sure" and "Cool" | R8, part 3. E: "the levy row with `after`, ten turns, at most once every ten turns in each town". The town must show the turns left. | SETTLED | S68, S78 |
| The Victor's Works (no live row) | new | New | Tier II, uncommon, Economic: "In towns you captured, your gold buys 100% more." | "great" and "great" | R15. | SETTLED | S69, S72 |
| The Victory Mint (`theVictoryMint`) | convert to commission | Tier III, uncommon, Economic, a seated card: "Capturing a city grants gold equal to sixty times its population." | A commission, Tier III, **common**: "Goal: hold three captured towns. Reward: capturing a city grants gold equal to forty times its population." | "great" | Existing shape: the goal is `citiesAdmitted` with the `captured` test, 3 (F). | SETTLED | S81 |
| The Proconsuls (`dominionTheProconsuls`) | convert to commission | Tier IV, uncommon, Economic, a seated card: "Captured towns gain +25% production and +25% gold." | A commission, Tier IV, uncommon: "Goal: hold five captured towns. Reward: captured towns gain +20% production and +20% gold." | "great" | Existing shape (F). | SETTLED | S82 |
| The Ovation (`theOvation`, a retired row) | new | Retired. The row has `band: 1`, uncommon and no type: "Completing a commission gives every town +30% production for ten turns. Completing another restarts the ten turns." | It comes back, "for now", with its text. Tier II, as F recommends. | "The ovation is interesting, lets add it in for now." | Existing: `runCommissions` already pays riders on `commissionMet`. Remove `retired`, set `band: 2`, give the row a type. | DEFAULT: Tier II and uncommon are F's and the row's; the type is the builder's (Economic by the sort rule, to confirm). | T9 |

**Not to build (Dominion).** See "Not to build" for the full list. In short: The Citadel Works with plain renown (S15), a conscript unit and its charter (S11, second comment), Commission: The King's Peace.

---

## Expansionist

Rows are in `data/decks/expansionist.json`. Doctrines are in the same file under `doctrines`.

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| The Road Home (`theRoadHome`) | change | Tier 0 and Tier I (`lastBand: 1`), common, Economic: "Each town you found is joined to your nearest town by road." | "Each town you found or capture is joined to your nearest town by road." The tiers stay. | "great" | R13. A captured town then pays the cards that read "joined to your capital by road". | SETTLED | S4 |
| The Founding Furrow (`theFoundingFurrow`) | change | Tier 0, common, Civic: "Founding a town grants culture equal to five times the number of towns you hold." | "Founding or capturing a town grants culture equal to five times the number of towns you hold." | "great" | R13. | SETTLED | S5 |
| Veteran Colonies (`veteranColonies`) | change | Tier II, uncommon, Economic: "A military unit in one of your towns may retire. The town gains a citizen." | "A military unit in one of your towns may retire. The town gains two citizens, and a lasting +4 food and +4 production for each rank the unit holds." A Veteran holds one rank and an Elite holds two. The loop with the Doctrine The Citizen Phalanx (R8) stays. | "The town gains 2 citizens, plus a permanent +4 food and production for each promotion on the unit." (S6) and "each promotion = each rank" (T6) | R14. No limit on the lasting bonus. A unit that starts with a rank counts as holding it (`settleRanksEarned`, `src/sim/cities.ts`), so The Training Cadre (Dominion, Tier I: units gained in a town with a Barracks start as Veterans) gives every such unit one rank. | SETTLED | S6, T6 |
| The Cadastre (`theCadastre`) | change | Tier III, uncommon, Civic: "Unique improvements gain +3 science." | "Unique improvements gain +2 science, and +1 more for each charter you hold." | "cool, i like it. Let's say: unique improvements gain +2 science, +1 for each charter you hold" | R21. No limit. | SETTLED | S24 |
| The Corvée (`theCorvee`) | move + change | Tier IV, uncommon, Economic: "Your towns may levy a citizen toward the Magnum Opus." | Tier III: "Your towns may levy a citizen toward a wonder or the Magnum Opus." | "great" | Not judged (B gave no size). It widens the levy loop, which stays (see "Kept strong combinations"). | SETTLED | S29 |
| The Gift of the River (`theGiftOfTheRiver`, doctrines) | change | Doctrine, Tier I: "Worked tiles beside a river gain +1 food and +1 production. Towns away from fresh water cost 3 more happiness." | The same, with "cost 1 more happiness". | "great" | Number change. | SETTLED | S49 |
| The Contented City (`theContentedCity`, doctrines) | change | Doctrine, Tier III: "Your citizens ask 20% less happiness. Your gold income is halved." | "Your citizens ask 25% less happiness. Your towns make 25% less gold." | "great" | Number change. The drawback moves from the empire's income to the towns' gold; D names no shape. | SETTLED | S50 |
| The Road Towns (`theRoadTowns`) | change | Tier I, common, Economic: "Towns joined to your capital by road gain +4 production." | "Towns joined to your capital by road gain +4 production and +1 happiness." | "great" | Not judged. A happiness part on a live `pays` line. | SETTLED | S58 |
| The Kermis (no live row) | new | New | Tier II, common, Economic: "Each town gains +1 food and +1 production for each point of spare happiness." | "sure" | R10. It is the twin of The Missi Dominici (shared: each town gains +1 science and +1 culture for each point of spare authority). | SETTLED | S62 |
| The Centuriation (no live row) | new | New | Tier I, uncommon, Economic: "Your gold buys 100% more hexes." The user accepted "Hexes cost half as much gold."; R7 rewrites it, and the price is the same. | "sure" | R15: "the hex price rule that The Laurion Leases uses, with no hex test" (E). A hex costs 30 gold in rings one to three and 60 in the fourth; with the card, 15 and 30. An empire below zero authority still cannot buy hexes. | SETTLED | S73 |
| The Freedom of the City (`theFreedomOfTheCity`) | convert to commission | Tier III, common, Economic, a seated card: "The first time a town reaches 15 citizens, it gains production equal to forty times its population." | A commission, Tier III, common: "Goal: hold three towns of 15 or more citizens. Reward: each of your towns of 15 or more citizens gains production equal to forty times its population." The reward is paid once. | "cool" | The goal `townsAtPopulation` exists. The reward is R19, part 4. | SETTLED | S86 |
| The Engineers' Yards (`theEngineersYards`) | convert to commission | Tier III, common, Economic, a seated card: "Improvements beside a manufactory gain +4 production." | A commission, Tier III, common: "Goal: hold two manufactories. Reward: improvements beside a manufactory gain +3 production." It reads a manufactory, not any great-person work. | "cool" (S87) and "second round" (T1) | R19, goal 1. | SETTLED | S87, T1 |
| The Measure of the Land (`theMeasureOfTheLand`) | convert to commission | Tier IV, uncommon, Civic, a seated card: "Every town gains +1 science for every 25 hexes your empire owns, at most +10." | A commission, Tier IV, uncommon: "Goal: own 120 hexes. Reward: every town gains +1 science for every 30 hexes your empire owns." No limit. | "cool" and "lets do no cap, it comes late anyways" | Existing shape: the goal is `hexesOwned`, 120 (F). | SETTLED | S88 |

**Not to build (Expansionist).** The Engineers' Yards beside any great-person work (S27, withdrawn by T1), the wider condition on The Breadbasket (S63), Commission: The King's Highway.

---

## Commerce

Rows are in `data/decks/commerce.json`. The four cards of R5 are in the rule table. Commerce's shared cards are in "Shared cards".

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| Provisioning Contracts (`provisioningContracts`) | change | Tier I, common, Economic: "Domestic routes grant their destination +3 food and +3 production." | "Domestic routes grant their destination +2 food and +2 production, doubled if the destination holds a garrison." | "What about: domestic routes grant their destination +2 food and +2 production, doubled if the destination holds a garrison." | R18, part 2. The base falls from +3 to +2; the user chose it. | SETTLED | S8 |
| The Grain Banks (`theGrainBanks`) | change | Tier I, uncommon, Economic: "Cities with a Granary gain +3 gold." | "When a town with a Granary grows, gain 15 gold." | "Let's make this flat: When a town with a granary grows, gain 15 gold." | R24. The Seven Fat Years (Expansionist, Tier II: "On draft: each of your towns gains a citizen.") makes every Granary town pay at once. | SETTLED | S18 |
| The Grain Barges (`theGrainBarges`) | move | Tier IV, uncommon, Economic: "Your domestic trade routes pay their destination +1 food and +1 production for every three citizens of their origin." | It moves to Tier III. The text stays. | "sure" | Tier move. | SETTLED | S19 |
| Land Speculation (`landSpeculation`) | change | Tier 0, uncommon, Civic: "Buying a hex grants 6 culture." | "Claiming a hex by purchase, by an outpost or by founding a town grants 5 culture." Border growth does not count. This replaces the 6 culture of ASTRA-24. | "let's make this 5 culture." | R20. With The Staked Claims (Expansionist, Tier I, rare: "Each town you found claims every unowned hex within two hexes of it.") one town can claim up to 18 hexes, which is 90 culture. | DEFAULT: the user did not answer B's question on The Staked Claims. The pair is built as ruled and stays (see "Defaults", 7). | S20 |
| The Market Writ (`theMarketWrit`) | change | Tier I, uncommon, Civic: "+1 authority and +1 happiness for every two Markets in your empire." | "+2 happiness and +1 authority for every two Markets in your empire." | "let's simplify the text. +2 happiness and +1 authority for every two markets" | Number change. | SETTLED | S51 |
| The Customs Houses (`theCustomsHouses`) | convert to commission | Tier II, uncommon, Civic, a seated card: "Customs houses gain +8 science and +8 culture." | A commission, Tier II, uncommon: "Goal: hold two customs houses. Reward: customs houses gain +6 science and +6 culture." | "great" | R19, goal 1. | SETTLED | S89 |
| The Stipendium (`theStipendium`) | convert to commission | Tier III, common, Military, a seated card: "Your units gain +1 strength for every 50 gold you make each turn, at most +8." | A commission, Tier III, common: "Goal: make 200 gold each turn. Reward: your units gain +1 strength for every 75 gold you make each turn, at most +8." The limit stays. | "great" | Existing shape: the goal is `goldIncome`, 200 (F). | SETTLED | S90 |
| The Mint Charter (no live row; the retired row `mintCharter` in `data/statecraft.json` has the name) | new | New. The retired row is Tier III, uncommon: "Unlocks the Coinworks." | A charter, Tier II, uncommon, Economic: "Unlocks the Coinworks." The printed text describes the building, as the live charters do. | "cool" | Data only (F). The build decides whether the retired row comes back or a new row is written in `data/decks/commerce.json`; one name must not have two live rows. | SETTLED | S96 |
| The Goldsmiths' Charter (no live row) | new | New | A charter, Tier III, uncommon, Economic: "Unlocks the Gilded Hall, a building you buy with gold." | "cool" | Data only (F). | SETTLED | S97 |

**Not to build (Commerce).** Private Patronage by spare happiness (S60), The Merchant Shrines' new text (S32), the Commerce card that spends a citizen (S79, waits), Commission: The Great Company.

---

## Devotion

Rows are in `data/decks/devotion.json`. Devotion's shared cards are in "Shared cards".

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| The Calling (`theCalling`) | change | Tier 0, common, Civic: "Your capital gains +3 faith." | "Your capital gains +2 faith, and +1 faith more for each point of spare authority." | "let's say +2 faith, and +1 more for each point of spare authority" | R22: existing shape, "a count of spare authority paid to the capital" (B). This outranks "tier 0 is probably fine for now" of ASTRA-24. | SETTLED | S21 |
| The Martyrology (`theMartyrology`) | change | Tier I, uncommon, Civic: "Gains +2 faith and +2 culture each time one of your units dies in battle." | "Gains +2 faith and +2 culture each time one of your units dies in battle or one of your towns spends a citizen." | "sure" | R8, part 2. | SETTLED | S22 |
| The Deaconries (`theDeaconries`) | change | Tier II, common, Civic: "Devout towns gain +1 happiness for every four citizens." | "Devout towns gain +1 happiness for every three citizens." | "sure" | Number change. | SETTLED | S52 |
| Commission: The State Church (`commissionTheStateChurch`) | change | Tier II, uncommon, a commission: "Goal: hold six towns, all devout. Reward: +1 happiness for every two devout towns." | "Goal: hold six towns, all devout. Reward: +1 happiness for every devout town." | "great" | Number change: `per: 2` becomes 1 on the lasting line. It closes open point 15 of ASTRA-24. | SETTLED | S53 |
| The Two Swords (`theTwoSwords`) | change | Tier III, common, Civic: "+1 happiness for every two points of spare authority." | "+1 happiness for each point of spare authority." | "sure" | Number change on the count `authoritySurplus`. | SETTLED | S54 |
| The Oblates (no live row) | new | New | Tier I, uncommon, Civic: "Your holy city may spend a citizen for faith equal to ten times its citizens." | "sure" and "sure" | R9. It needs a holy city. | DEFAULT: with The Pyramid of the Sun in the holy city, the two levy rows add (R9). | S65, S75 |
| The Parishes (`theParishes`) | convert to commission | Tier II, common, Civic, a seated card: "Each town you found starts out devout." | A commission, Tier II, common: "Goal: hold four devout towns. Reward: each town you found starts out devout." It stays in Tier II (S23). | "great" | Existing shape: the goal is `citiesAdmitted` with the devout test, 4; the reward is a rule (F). | SETTLED | S91 |
| The Mass Baptisms (`theMassBaptisms`) | convert to commission | Tier III, uncommon, Civic, a seated card: "The first time a foreign town turns to your religion, gain science and culture equal to twenty times its population." | A commission, Tier III, uncommon: "Goal: six foreign towns follow your religion. Reward: science and culture equal to twenty times the population of each foreign town that follows your religion." The reward is paid once. | "reat" | R19, part 3. | SETTLED | S92 |
| The Host Restored (`theHostRestored`) | convert to commission | Tier IV, uncommon, Military, a seated card: "Your units heal an additional 20 in your towns keeping a rite." | A commission, Tier IV, uncommon: "Goal: keep a rite in eight towns at once. Reward: your units heal an additional 20 in your towns." | "let's make this 8 towns at once." | Existing shape: the goal is `citiesAdmitted` with the `keepingRite` test, 8 (F wrote 6). | DEFAULT: the reward heals in every town of yours, as F wrote it. The live text heals only in towns keeping a rite. See "Open points", 2. | S93 |
| The Almoners' Charter (no live row; the retired row `almshouseCharter` in `data/statecraft.json` is named The Almshouse Charter) | new | New | A charter, Tier III, uncommon, Civic: "Unlocks the Almshouse." | "cool" | Data only (F). | SETTLED | S98 |
| The First Offering (`theFirstOffering`) | change | Tier 0, common, Civic: "On draft: gain 60 faith." | "On draft: gain 20 faith and three free rerolls." | "lets say, gain 20 faith and three free rereolls" | R11. A free reroll opens the reroll door before the technology Chronology (`rerollDoorOpen`). 60 faith bought one god; 20 does not. | SETTLED | S106 |
| The Pilgrim Staff (`thePilgrimStaff`) | change | Tier I, common, Civic: "Spending faith grants culture equal to a fourth of it." Its note does not say that rerolls count. | The text stays. The note says that faith paid for a reroll counts. A free reroll does not feed it. | "cool" | Text change to the note. The note is player prose with no identifiers (hard rule 7). | SETTLED | S108 |

**Not to build (Devotion).** The Parishes in Tier I (S23), Commission: The Mission and The Mass Baptisms are not changed by The Field Mass beyond the reading in "Defaults", 6.

---

## Scientific

Rows are in `data/decks/scientific.json`. Scientific's shared cards are in "Shared cards".

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| The Royal Workshops (`theRoyalWorkshops`) | change | Tier 0, common, Economic: "Completing a technology grants 15 production in your capital." | "Completing a technology grants 5 production in each of your towns." | "sure" | R25. A seat with fewer than three towns gets less than today; the user accepted the plain form. | SETTLED | S25 |
| The Free Cities (`theFreeCities`) | change | Tier I, uncommon, Economic: "While you hold at most five towns, your towns build buildings and wonders 20% faster." | "Your towns of eight or more citizens build buildings and wonders 20% faster." | "great" | Existing shape: "a town-size condition, as on The Queen of Cities" (B). | SETTLED | S26 |
| The Apprentices (`theApprentices`) | change | Tier 0, common, Economic: "Finishing a building grants science equal to a fifth of its production cost. Wonders do not count." | "Gaining a building grants science equal to a fifth of its production cost. Wonders do not count." | "great" | R16. | SETTLED | S33 |
| The Dedications (`theDedications`) | change | Tier I, uncommon, Civic: "Finishing a science building or an empire building grants culture equal to its production cost." | "Gaining a science building or an empire building grants culture equal to its production cost." | "great" | R16. | SETTLED | S34 |
| The Sky Watchers (`theSkyWatchers`) | change | Tier I, common, Civic: "Shrines give +1 faith and +2 science." | "Completing a technology grants faith equal to a tenth of its cost." | "great" | R25: "the `tech` moment, with pay as a share of the cost" (C). | SETTLED | S42 |
| The Reading Rooms (`theReadingRooms`) | change | Tier I, common, Civic: "Towns with a Library gain +1 happiness for every five citizens." | "Towns with a Library gain +1 happiness for every four citizens." It replaces the number of ASTRA-24. | "sure" | Number change: `per: 5` becomes 4. | SETTLED | S55 |
| The Garden of Epicurus (`theGardenOfEpicurus`) | keep | Tier III, rare, Civic: "The bonus from spare happiness has no upper limit." | No change. | "reat" | None. | SETTLED | S64 |
| The City Benefactors (no live row) | new | New | Tier II, uncommon, Economic: "In towns of ten or more citizens, your gold buys 50% more when buying buildings." | "great" | R15. | SETTLED | S74 |
| The Breaching Batteries (`theBreachingBatteries`), which becomes The Sappers' Charter | convert to charter | Tier IV, uncommon, Military, a seated card: "Each hit your siege units land on a city removes 5% of its Magnum Opus progress." | A charter, The Sappers' Charter, Tier IV, uncommon: "Opens Sapping: each hit your siege units land on a city removes 5% of its Magnum Opus progress." | "sure" | Existing shape, and one new charter technology (see "Buildings and charter technologies"). The build decides whether the old row is renamed or retired beside a new row; a save must still read the old id. The retired row The Naval Gunners' Charter is the other Tier IV charter. | SETTLED | S84 |
| The Sum of Knowledge (`theSumOfKnowledge`) | convert to commission | Tier IV, uncommon, Economic, a seated card: "The town raising your Magnum Opus gains +2 production for each technology you know." | A commission, Tier IV, uncommon: "Goal: know all technologies prior to Alchemy. Reward: the town raising your Magnum Opus gains +2 production for each technology you know." Alchemy is the technology that opens the Magnum Opus. | "too easy to accomplish, lets say 'know all technologies prior to alchemy'" | R19, goal 2. F's extension was `firstAgeResearchComplete` with an age. | DEFAULT: the set is every technology except Alchemy and the charter technologies (see "Defaults", 5). | S85 |
| The Instrument-Makers' Charter (no live row; the retired row `stargazersCharter` in `data/statecraft.json` unlocked the Orrery) | new | New | A charter, Tier III, common, Civic. The user accepted: "Opens Horology, which unlocks the Orrery." | "cool" | Data only for the card, and one new charter technology. **The name Horology is taken**: `horology` is a live technology of age 3 that unlocks the Clocktower and the wonder Chichen Itza. | DEFAULT: the charter technology takes another name. I recommend "Instrument-Making" (`instrumentMaking`), so the text reads "Opens Instrument-Making, which unlocks the Orrery." | S95 |

**Not to build (Scientific).** The Model Army as a charter (S83, waits), the Scientific card that spends a citizen (S66, S76, waits), The Royal Workshops with 15 in the capital, Commission: The Lyceum.

---

## Magisterial

Rows are in `data/decks/magisterial.json`. The Spirit Way is in rule row R4. Magisterial's shared cards are in "Shared cards".

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| The Encyclopedia (`theEncyclopedia`) | change | Tier I, uncommon, Civic: "Starts at +1 science and +1 culture for your empire. Gains +1 of each every time you gain an Order, complete a wonder or gain a great person." | "Starts at +3 science and +3 culture for your empire. Gains +3 of each every time you gain an Order, complete a wonder or fulfil a commission." | "this scales way too slowly i think. Let's make it +3, start at +3." | R19, part 5: "The moment `commissionMet` exists." (A). | DEFAULT: the step "gain a great person" becomes "fulfil a commission". The thread is on the proposed text; the user did not name the swap (see "Defaults", 8). | S17 |
| The Cornerstone (`theCornerstone`) | change | Tier 0, common, Economic: "Towns build wonders and culture buildings 25% faster." | "Towns build wonders, culture buildings and public works 25% faster." | "sure" | Existing shape: "a production percentage toward a list of building kinds" (B). | SETTLED | S28 |
| The Keepers of Wonders (`theKeepersOfWonders`) | change | Tier I, common, Civic: "Each wonder you hold gives +2 happiness, and +1 food, production, science, culture and faith in its town." | "Each wonder you hold gives +2 happiness and +1 authority." | "cool i like this change." | Existing shape: "pay to authority by the count `wonders`" (C). | SETTLED | S43 |
| The Workers' Town (no live row) | new | New | Tier II, uncommon, Civic: "Needs a levy. Each time a town spends a citizen, gain culture equal to five times its citizens." | "great" and "cool" | R8. The culture goes through `settleCultureWindfall`. The payout reads the citizens before the citizen leaves. | SETTLED | S67, S77 |
| The Envious Eye (`theEnviousEye`) | convert to commission | Tier II, uncommon, Economic, a seated card: "When a rival finishes a wonder you were building, your production moves to the next item." | A commission, Tier II, uncommon: "Goal: complete two wonders. Reward: when a rival finishes a wonder you were building, your production is not lost and applied to the next item." | "sure" and "let's rephrase, \"when a rival finishes a wonder you were building, your production is not lost and applied to the next item.\"" | Existing shape: the reward is the live rule (F). | SETTLED | S94 |
| The Justices' Charter (no live row; the retired row `justicesCharter` in `data/statecraft.json` has the name) | new | New. The retired row is Tier III, uncommon: "Unlocks the Assize Court." | A charter, Tier III, uncommon, Civic: "Unlocks the Assize Court." | "cool" | Data only (F). | SETTLED | S99 |
| The Vizierate (no live row; the retired row `toolmakersCharter` in `data/statecraft.json` has the name) | new | New. The retired row is Tier II, uncommon: "Unlocks The Vizier's Hall." | A charter, Tier II, uncommon, Economic: "Unlocks The Vizier's Hall." | "cool" | Data only (F). | SETTLED | S100 |

---

## Shared cards

Rows are in `data/decks/common.json`, with two decks in `decks`.

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| The Field Mass (`theFieldMass`, Devotion and Dominion) | change | Tier III, uncommon, Military: "Your proclamations heal your units within three hexes by 25 health." | "Capturing a town turns it to your religion." | "i'm not sure how useful this is, but i'm down to put it in the game." and "see above, good" | R13. Vae Victis (Dominion, Tier IV, rare: "Your capture rewards are paid twice.") doubles nothing here: a conversion is not a payout (A). | DEFAULT: a town converted by capture counts as "a foreign town turns to your religion" (see "Defaults", 6). | S1, S10 |
| Looted Art (`lootedArt`, Dominion and Magisterial) | change | Tier II, uncommon, Civic: "Capturing a city grants 20 renown for each great-person work and wonder inside its borders." | "Capturing a city grants 50 culture for each wonder and great-person work you hold." | "great" | "The count `worksAndWondersHeld` exists." (A). Vae Victis doubles it. | SETTLED | S16 |
| The card for routes to captured towns (no live row; no name) | new | New | Shared by Dominion and Commerce. The user's text: "trade route yileds are double when sent to captured cities." Text to build: "Your trade routes to towns you captured pay twice as much." | "routes pay double for captured cities is good." | R18, part 3. A route to your own captured town is a domestic route, so the card joins the route stack (see "Kept strong combinations"). The Unequal Treaties is not built (S3). | DEFAULT: Tier III, uncommon (T5). The name and the type are the builder's; I recommend Economic. | S7, T5 |
| Pilgrim Markets (`pilgrimMarkets`, Commerce and Devotion) | change | Tier II, uncommon, Civic: "Trade routes to or from a town with a Holy Site gain +3 gold and +3 faith." | "Trade routes to or from a town that follows your religion gain +3 gold and +3 faith." | "sure" | R18, part 1. | SETTLED | S31 |
| The route card for a lead in technologies (no live row; no name) | new | New. The Exchange of Discoveries (`theExchangeOfDiscoveries`, Commerce and Scientific, Tier I, uncommon, Civic: "Mines and quarries on a resource gain +2 science.") stays as it is. | Shared by Commerce and Scientific: "Your trade routes to other empires pay +2 gold for each technology you know that no empire you have met knows." No limit. | "i like this effect as is, could we just add the proposed as a new card, shared?" | R18, part 5. The count `techLead` exists; The Secret Arts reads it. | DEFAULT: Tier I, uncommon, Civic, from the card whose retext this was (C). The name is the builder's. | S36 |
| The route card that pays science to the origin (no live row; no name) | new | New. The Merchant Navigators (`theMerchantNavigators`, Commerce and Scientific, Tier II, common, Civic: "A town's fishing boats gain +2 science for its Lighthouse and +2 science for its Harbour.") stays as it is. | "Your trade routes pay their origin +1 science for every four citizens of the origin." | "again, i like the new effect but i'd like to keep both." | R18, part 4. | DEFAULT: shared by Commerce and Scientific, Tier II, common, Civic, from the card whose retext this was (C). The user did not say "shared" here. The name is the builder's. | S37 |
| The Patrons' Ledger (`thePatronsLedger`, Commerce and Magisterial) | change | Tier II, uncommon, Civic: "Buying a building grants renown equal to 10% of the gold paid." | "Buying anything with gold grants renown equal to 10% of the gold paid." | "great" | "the `purchase` moment exists." Check "that a share of the gold paid can go to renown for any item kind." (C). With R6, a gold reroll pays renown. | SETTLED | S39 |
| The Monastery Libraries (`theMonasteryLibraries`, Devotion and Scientific) | change | Tier I, common, Civic: "Libraries give +2 faith. Temples give +2 science." | "Towns with a Shrine may buy science buildings with faith. Temples give +2 science." The Libraries lose their +2 faith. | "great" | Existing shape: "The Gifts of the Faithful uses the same unlock with other building categories." (C). | SETTLED | S40 |
| The Monastic University (`theMonasticUniversity`, Devotion and Scientific) | change | Tier III, rare, Civic: "A Holy Site and an academy standing beside each other each gain +5 science and +3 faith." | "Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites." | "great" | R17, part 1. The model is The Spirit Way (R4). | SETTLED | S41 |
| The card that makes an empire building count as a wonder completed (no live row; no name) | new | New. The House of Wisdom (`commonTheHouseOfWisdom`, Scientific and Magisterial, Tier III, uncommon, Civic: "Towns working an Academy build wonders 30% faster.") stays as it is. | "Completing an empire building counts as completing a wonder for your cards." Only the moment counts. | "keep the existing card, add a new on e for the proposed" | R17, part 2. | DEFAULT: shared by Scientific and Magisterial, Tier III, rare (C says "It should become a rare"), Wildcard by the sort rule, to confirm. The name is the builder's. | S46 |
| Illuminated Treatises (`illuminatedTreatises`, Scientific and Magisterial) | change | Tier 0, common, Civic: "Libraries give +1 culture. Monuments give +1 science." | "Completing a technology grants culture equal to a tenth of its cost." | "great" | R25. | SETTLED | S47 |
| The Festival Calendar (`theFestivalCalendar`, Devotion and Magisterial) | change | Tier II, uncommon, Civic: "Cities keeping a rite gain +30% food and +30% culture." | "Cities keeping a rite gain +3% culture and +3% faith for each point of spare happiness." The food goes. | "sure" | R10. No limit. | SETTLED | S61 |
| The Painted Chapels (`thePaintedChapels`, Devotion and Magisterial) | change | Tier I, uncommon, Civic: "Religious buildings give +3 culture each." | "Finishing or buying a faith building gives you one free reroll." With the Temple's own free reroll, a Temple gives two. | "sure" (S104) and "both is fine" (T3) | R11. A Relic does not count. | SETTLED | S104, T3 |
| The Brokers' Redraw (`theBrokersRedraw`, Commerce and Magisterial) | change | Tier II, rare, Wildcard: "You may reroll an Order hand with gold." | "You may reroll any hand with gold." | "great" | Text change; G says the row's note already says so. The gold price is three times the faith price of R1. See R6. | SETTLED | S109 |

**Not to build (shared).** The Unequal Treaties (S3), The Merchant Shrines' new text (S32), The Royal Patents in Tier II (S35), The Painted Chapels with a free reroll for each rite (S45), The Votive Accounts with the reroll moment (S105), The Sibylline Books (S103), The Casting of Lots and The Apocrypha (S101, S102, wait), The Grand Tour.

---

## Buildings and charter technologies

Buildings are in `data/buildings.json`. Technologies are in `data/techs.json`. All six buildings are live rows today with `unlockedByCard: true` and `size: large`, and no live card opens them. A building row carries a size and never a cost (`docs/production-costs.md`).

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| The Orrery (`orrery`) | change (comes back) | A science building, `column: 6`: +1 science, +2 scholar renown a turn, and +10% science if its town is within two hexes of a mountain. | It comes back. The Instrument-Makers' Charter opens it through a charter technology. | "cool" | Data only. Put it in the `unlocks.buildings` list of the new charter technology. | SETTLED | S95 |
| The Coinworks (`coinworks`) | change (comes back) | A gold building, `column: 6`: +2 gold, +1 merchant renown a turn, and its town gains culture equal to 10% of its gold. | It comes back. The Mint Charter unlocks it. | "cool" | Data only. The card is Tier II and the row's column is 6; check that the price fits the tier. | SETTLED | S96 |
| The Gilded Hall (`gildedHall`) | change (comes back) | A gold building, `column: 6`, `purchaseOnly: true`: +6 gold, +2 culture and +1 merchant renown a turn. It cannot be built, only bought. | It comes back. The Goldsmiths' Charter unlocks it. | "cool" | Data only. | SETTLED | S97 |
| The Almshouse (`almshouse`) | change (comes back) | A faith building, `column: 6`: +1 culture, and its town may buy civilian units with faith (`faithPurchases: "civilian"`). | It comes back. The Almoners' Charter unlocks it. | "cool" | Data only. It is a faith building, so it gives a free reroll under The Painted Chapels. | SETTLED | S98 |
| The Assize Court (`assizeCourt`) | change (comes back) | A culture building, `column: 6`: its town asks 15 less happiness (`demandRelief: 15`). | It comes back. The Justices' Charter unlocks it. | "cool" | Data only. Check what unit `demandRelief: 15` is (points or a share) and print it through the building's describer. | SETTLED | S99 |
| The Vizier's Hall (`viziersHall`) | change (comes back) | A production building, `column: 4`: +30% production while its town's queue holds two or more items, and +1 engineer renown a turn. | It comes back. The Vizierate unlocks it. | "cool" | Data only. | SETTLED | S100 |
| Sapping (no live row) | new | No technology has the name. Charter technologies cost half the price of their column (`rules.research.charterCostPercent`: 50). 19 technologies carry `charter: true`. | A charter technology of age 4 that The Sappers' Charter opens. It carries the effect of The Breaching Batteries. | "sure" | One technology row, `charter: true`. A prerequisite inside age 4 chooses the column, and the column prices it. | DEFAULT: the builder places it as the 19 live charter technologies are placed, under one prerequisite of its age, and reports the place. The lanes of the tree are the user's chart, and the test of crossings must still pass. | S84 |
| The Orrery's charter technology (no live row) | new | `horology` is a live technology of age 3 (cost 1,150, needs Mathematics) that unlocks the Clocktower and Chichen Itza. It is not a charter technology. | A charter technology of age 3 that The Instrument-Makers' Charter opens. It unlocks the Orrery. | "cool" | One technology row, `charter: true`. Do not change the live `horology`. | DEFAULT: the name "Instrument-Making" and the place, as for Sapping. | S95 |

The technology Pattern-Making (for The Armourers' Charter) is NOT built. Its card waits for part H.

---

## The god's row and the Temple

| Item | Kind | Today | Ruled | The user's words | Size and check | Status | Source |
|---|---|---|---|---|---|---|---|
| Oracle of the Crossroads (`oracleOfTheCrossroads`, `data/religion.json`, `beliefs`), a god open to every seat | change | "Scouts and settlers gain +1 movement and +1 sight." Four `unitStat` lines. | "Gain one free reroll every eight turns." The four unit lines go. This reverses the "No change" line of ASTRA-24. | "oooo i like this, great" | R11: the `periodic` moment and the free-reroll grant exist; check that a god's row can carry them. `docs/beliefs.md` mirrors the row (`test/sim/beliefsDocSync.test.ts`). | SETTLED | S107 |
| The Temple (`temple`, `data/buildings.json`), a faith building that needs a Shrine | change | +2 faith. Its note says that the town's religion presses on it more strongly. | +2 faith, and one free reroll when it is finished, for every seat. | "thats interesting, lets add it" | R11: data only, the grant of The Great Sphinx. Check the Temple's age (G: "from the age 2 technology The High Temple; the age is to check"). | DEFAULT: a Temple that is bought also gives the free reroll, as The Painted Chapels says "finishing or buying". | S110 |

---

## Not to build

### Rejected, with the user's words

| Row | What was proposed | The user's words | What stays |
|---|---|---|---|
| S3 | The Unequal Treaties, a new card shared by Dominion and Commerce: "An empire you took a town from and then made peace with counts as an empire you trade with, for good." | "this feels too difficult to do in practice, and you only take this card when you're already winning. lets do something different, but i like this as a creative idea" | Nothing. The card of T5 takes its place (shared table). The first text of S7 ("empires you've previously been at war with") is not built either. |
| S15 | The Citadel Works with plain renown: "Citadels gain +8 science, and +8 renown." | "i'm worried that dominion doesn't have a way of gaining general renown reliably. Let's keep this as is for now." | The renown stays general. The card still becomes a commission (S80, T2). |
| S23 | The Parishes (each town you found starts out devout) moved to Tier I. | "too early right, religion only unlocks in age 2, veto" | Tier II. The card still becomes a commission (S91). |
| S27 | The Engineers' Yards as a seated card: "Improvements beside a great-person work gain +4 production." | "great", then withdrawn: "second round" (T1) | The commission of S87 reads a manufactory. |
| S32 | The Merchant Shrines (shared by Commerce and Devotion, Tier 0: "Towns working an improved luxury gain +2 faith.") as "Gold buildings give +1 faith. Faith buildings give +1 gold." | "Veto, tier 0 has no gold buildings and 1 faith building" | Today's text. The Incense Road (shared, Tier I: "+2 faith for each different luxury you hold.") also stays, although B says the two do one job. |
| S35 | The Royal Patents (shared by Commerce and Scientific, Tier III: "Researching a technology grants 100 gold for each age you have reached.") moved to Tier II. | "probably needs a nerf if offered in age 2. I think its fine as is, veto." | Tier III, today's text. |
| S45 | The Painted Chapels as "Starting a rite gives you one free reroll." | "way too strong, i like the direction though. Maybe some rarer interaction that grants rerolls" | S104 gives the card its text (shared table). |
| S60 | Private Patronage (Commerce, Tier II: "Towns gain +25% gold.") as "Towns gain +5% gold for each point of spare happiness." | "way too strong. let's keep the original" | Today's text. |
| S63 | The Breadbasket (Expansionist, Tier II: "A town told to stop growing adds its food surplus to its production.") with a second case: a town that cannot grow because happiness is too low. | "keep it the same, i dont like this change" | Today's text. |
| S70 | The wording "costs X% less to build and to buy" on five speed cards: The Spear Makers (Dominion, Tier 0: "+40% production toward military units."), The Land Hunger (Expansionist, Tier I: "Towns build settlers 50% faster."), The City Architects (Scientific, Tier II: "+30% production towards buildings and wonders of your current age."), The Cornerstone (Magisterial, Tier 0: "Towns build wonders and culture buildings 25% faster."), The Old Patterns (no deck, Tier III: "Towns build buildings of earlier ages 40% faster."). | "veto, i thought we've been over this" | Each card keeps its text for building. The Cornerstone gains public works (S28). See R7. |
| S103 | The Sibylline Books, a candidate card: "The price of a reroll does not rise within a draft." | "too strong, cut" | Nothing. |
| S105 | The Votive Accounts (shared by Commerce and Devotion, Tier I: "Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20.") with "or reroll a hand". | "this is too many things, lets keep as is" | Today's text. See "Open points", 3. |
| T10 | The Learned Leisure: "Your capital gains +3 science for each point of spare happiness." | "yeah lets cut the learned leisure, it seems boring." | It stays cut. No card pays science for each point of spare happiness. |

### Waiting for the design pass (part H, not written yet; T12)

Astra builds none of these until the user rules on part H.

| Row | The item | What is known | The user's words |
|---|---|---|---|
| S66, S76 | A Scientific card that spends a citizen. It replaces The Wandering Scholars (towns of twelve or more citizens may spend a citizen for science equal to ten times their citizens). | No text. | "lets give a more creative ability - science builds will tend to have lots of population, should provide utility and maybe science" |
| S79 | A Commerce card that spends a citizen. It replaces The Free Companies (the capital may spend a citizen for gold equal to twenty times its citizens). | No text. Gold as a levy bank is not built (R9). | "This is boring too, lets make this more interesting than just giving gold" |
| S83 | A rework of The Model Army (`theModelArmy`, Scientific, Tier III, uncommon, Military: "Research upgrades your units even when you lack the strategic resource the new unit needs, and an upgrade heals the unit."). | No text. The card keeps today's text and stays a seated card. The Armourers' Charter and the technology Pattern-Making are not built. | "i think with strategic trading in the game, this is not very strong. I think needs a rework" |
| S102 | The Apocrypha as a commission. | The reward: "A hand you reroll deals one extra card." No goal. G: the reward is a new shape, and a hand never holds more than five cards. | "lets make this a commission" |
| S101 | The Casting of Lots with flat renown (shared by Devotion and Magisterial, Tier II, uncommon, Civic). | "When you reroll a hand, gain 25 renown." The kind of renown is not stated, and 25 is a first number. R12 waits with it. | "this feels a bit too strong. What about gain some flat amount of renown instead, maybe 25 renown?" |
| S71 | The purchase effect on the five speed cards of S70. | The form is "Your gold buys X% more ..." for the same kind of thing. No number and no bank is stated. | "i'm down for the purchase effect to be added to these though, but make sure to keep the +X% modifier instead of a discount" |

### No card

- **S12.** A question on a table heading in part A: "Also population and happiness, right?" The answer is yes: parts B and C list citizens in one large town and spare happiness for Scientific. Nothing is built from it.

### Proposals with no comment

These got no thread. They are not accepted. Do not build them.

**Part A**
- A condition on the second ability of the leader Qin Shi Huang ("Every garrisoned city gains +1 production for every three citizens"). FLAGS holds every change to him until the synergy changes are built.
- The Overseers of Works (Magisterial, Tier I: "Each time you gain a great person, your capital gains 100 production for each age you have reached.") paid when a work is laid.
- A Commerce card that reads spare authority. No text.
- A Devotion card that reads garrisons. No text.
- A Compendium line that a starting rank counts as a rank earned. It is true in the code (`settleRanksEarned`); add the line only if the Compendium work of R4 reaches it.

**Part B**
- The Royal Workshops as "5 production in each town, and 15 in your capital".
- Mission Houses (Devotion, Tier II: "Your proclamations reach 50% farther and are 50% more effective in foreign towns.") as "Gains +3 gold and +3 culture each time a foreign town turns to your religion". It still waits from ASTRA-24.
- One reader of great-person works of any family in Commerce and one in Devotion. No text.

**Part C**
- The Grand Tour, a new shared card: "Trade routes to or from a town holding a wonder gain +3 gold and +3 culture." A retired row in `data/decks/magisterial.json` has the name.
- The Gilded Scaffold (Commerce, Tier III, rare: "You may buy world wonders with gold.") moved to Tier II.
- Civic Granaries (Magisterial, Tier I: "Culture buildings give +1 food and +2 production each.") as a payout on a culture building gained.
- The Curators of Works (Scientific, Tier 0: "Public works give +1 science and +1 happiness.") with authority in place of happiness.
- Illuminated Treatises at a twentieth of the cost.
- A rule that The Collected Works (Scientific, Tier III, rare: "Your great scholars may act twice.") and The Second Summons (Magisterial, Tier III, rare: "Your great people may act twice.") add to three acts. Keep what the code does today and report it.

**Part D**
- Any change to The Seven Fat Years, to the Doctrine The Censors (each town gains a citizen at a census), or to The Water Boards (Expansionist, Tier III: "Your public works yield twice as much.").
- A return of any retired happiness card.

**Part E**
- A change to The Terraces of Moray.
- A limit on the loop of a bought unit and Veteran Colonies. E asks the user to see it in play first.

**Part F**
- Commission: The King's Peace (Dominion, Tier III: "Goal: hold a garrison in six towns. Reward: each town with a garrison gains +2 happiness.").
- Commission: The Lyceum (Scientific, Tier II: "Goal: hold 6 spare happiness. Reward: choose a great scholar.").
- Commission: The King's Highway (Expansionist, Tier III: "Goal: join six towns to your capital by road. Reward: towns joined to your capital by road gain +2 happiness.").
- Commission: The Great Company (Commerce, Tier IV: "Goal: spend 4,000 gold buying things. Reward: your gold buys 25% more.").
- F's target counts of charters and commissions for each deck.
- A change to the limit of The Royal Annals (no deck, Tier II: "+4% production and gold for each commission you have fulfilled this game, at most +28%.").
- One live Tier II commission made common in each of Commerce, Magisterial and Expansionist.
- A Tier IV charter for Devotion.
- A removal of the limit on The Stipendium.

**Part G**
- An age multiplier of 1, 1, 2, 4. The multiplier stays (T4).
- A change to The Revised Edition (Magisterial, Tier II: each draft you reroll while it is seated adds +2 culture and +2 gold, and rerolls cost 50% less faith). Watch it under the new prices.
- Any new reroll discount.

---

## Defaults the builder may take

Each default is my recommendation where the user gave no direct answer. The user can overrule each one. Astra reports each default it took.

1. **Reroll prices, three readings** (R1; G, section 5.4). A free reroll does not raise the price of the hand. A free hand is a new draft, so its rerolls start at the base. The stock of free rerolls is spent before faith, as today.
2. **Commissions without a chair** (R2). Every open commission a seat holds is active at once, with no limit on their number. A goal that is already met when the card is drafted pays in the next commissions phase. A lasting reward works as it does today.
3. **Orders held and not seated** (R2). The Anteroom (Magisterial, Tier I: "Your capital gains +3 culture for each Order you hold but have not seated.") does not count a commission, open or fulfilled, because a commission cannot take a chair. Leave what it does with charters as it is today, and report it. Without this default every commission would pay the card +3 culture for the rest of the game.
4. **"A citizen spent"** (R8). Every levy counts, and so does every citizen a card takes as a cost. Famine never counts.
5. **The Sum of Knowledge** (S85). "All technologies prior to Alchemy" is every technology in the tree except Alchemy and the charter technologies. A charter technology needs a card, so the goal must not ask for one.
6. **The Field Mass** (S1, S10). A town converted by capture counts as "a foreign town turns to your religion". So it fires Pentecost (Devotion, Tier II, rare: "When a foreign town turns to your religion, your religion presses every town within four hexes of it.") and counts for the commission The Mission (Devotion, Tier II: "Goal: convert two foreign towns. Reward: an Apostle and 300 culture."). A recommends this reading. A captured town is yours, so it does not count toward the goal of The Mass Baptisms ("six foreign towns follow your religion").
7. **Land Speculation with The Staked Claims** (S20). Build both as ruled. The pair pays up to 90 culture for one town and stays. It is in "Kept strong combinations" with a note to watch it.
8. **The Encyclopedia** (S17). "Gain a great person" leaves and "fulfil a commission" comes in. Each of the three steps adds +3 science and +3 culture.
9. **A hex is doubled once** (S41). With The Monastic University seated, a hex with a holy site counts as an Academy. The Doctrine The Pandidakterion (Scientific: "Hexes with an Academy have double yields, applied after every other change to the hex.") and the Doctrine The Two Sanctuaries (Devotion: "Hexes with a holy site have double yields, applied after every other change to the hex.") then double one hex once, not twice. This is C's simple reading.
10. **The four new shared cards with no name** (S7 and T5, S36, S37, S46). The builder chooses each name. The tiers, rarities and types are in the rows.
11. **The Ovation** (T9). Tier II, uncommon, with its old text.
12. **The Oblates with The Pyramid of the Sun** (R9). The two levy rows add.
13. **The two charter technologies** (S84, S95). The builder places Sapping in age 4 and the Orrery's technology in age 3, each under one prerequisite of its age, and reports the places. The Orrery's technology is named "Instrument-Making", because Horology is a live technology.
14. **The Temple** (S110). A bought Temple gives the free reroll.
15. **The rows that change shape.** A seated card that becomes a commission or a charter keeps its row id where the build can do so, so that saves and the Compendium anchors (`kind:id`) hold. The Breaching Batteries takes the name The Sappers' Charter.
16. **The Model Army, Private Patronage, The Breadbasket, The Votive Accounts, The Merchant Shrines and The Royal Patents keep today's texts.**

## Open points

Only the user can answer these. Each has a reading that Astra builds until the user answers.

1. **The Conscript** (S11, second comment). You asked for a Dominion charter that unlocks "a cheap unit: conscript - half the cost of a swordsman but has -5 combat strength and only 70 hp", and you ended with "open to other ideas". Do you want it built as you wrote it, or do you want other ideas first? Two facts for the answer: a unit row carries a size and never a cost, so "half the cost of a Swordsman" must become a size (a Swordsman is size `line`, strength 35, 100 health); and the unit needs a new row in `data/units.json`. **Until you answer: not built.**
2. **The Host Restored** (S93). The live card heals 20 more "in your towns keeping a rite", which is your text of 2026-11-23. The commission you approved heals "in your towns", and you changed only the goal to eight towns. Should the reward heal in every town of yours, or only in towns keeping a rite? **Until you answer: every town of yours.**
3. **The Votive Accounts and a gold reroll** (S38, S105). You ruled that gold paid for a reroll counts as a purchase with gold. You refused "or reroll a hand" on The Votive Accounts, which gains each time you buy something with gold or faith. Should a gold reroll make that card gain? **Until you answer: yes, because one rule with no exception is the simplest, and the card's text does not change.**

---

## Kept strong combinations

The user accepted the rows that make these, or kept them in an earlier ruling. Do not "fix" them. Report their size if the build measures it.

| Combination | What it does | Source |
|---|---|---|
| The levy loop, now with The Corvée in Tier III and The Martyrology | Levy of the Land (a town spends a citizen for production), the Doctrine Human Sacrifice (towns may levy every two turns), The Mit'a (a citizen spent returns twenty turns later) and The Corvée (a levy toward a wonder or the Magnum Opus). The Martyrology gains +2 faith and +2 culture on each levy. ASTRA-24 kept the loop; the two new rulings make it stronger. | S22, S29 |
| The Citizen Phalanx with Veteran Colonies | A town spends a citizen for a melee unit, and the unit retires for two citizens. Each turn of the loop adds a citizen. T6: the loop stays. | S6, T6 |
| The Training Cadre with Veteran Colonies | Every unit from a Barracks town starts as a Veteran, so it retires for two citizens and a lasting +4 food and +4 production. | S6, T6 |
| The Painted Chapels with the Temple | A finished Temple gives two free rerolls. A seat with five towns that builds a Shrine and a Temple in each gains fifteen. | T3 |
| A gold reroll pays renown and grows The Strongbox | A gold reroll is a purchase (R6). The Patrons' Ledger pays renown equal to 10% of the gold, and The Strongbox gains. The user accepted both rows. Check the size. | S38, S39 |
| The Garden of Epicurus with The Good Years | The bonus from spare happiness has no upper limit, and The Good Years (no deck, Tier III, rare) doubles it. The Kermis and The Festival Calendar now read the same spare happiness. | S64 |
| The Soldiers' Households across an empire | One levy in each of ten towns gives +30 happiness for ten turns. | S68 |
| The Victor's Works with The Victory Mint and Vae Victis | Capture gold is paid twice, and gold buys 100% more in captured towns. The Victory Mint now pays forty times the population, not sixty. | S69, S81 |
| The route stack, with three more cards | The Grain Barges in Tier III, Pilgrim Markets on towns that follow your religion, and the new card that doubles routes to captured towns. With The Return Leg (Commerce, Tier III, rare: a route between your own towns also pays its origin everything it pays its destination), the doubling is paid at both ends. ASTRA-24 kept the stack. | S19, S31, T5 |
| Spoils of War with The Horde | One pillage becomes several, and each adds +3 gold a turn. | S9 |
| The Field of Mars with Up Through the Ranks | Each technology gives every unit 2 experience, and each new Elite pays 250 renown. | S13 |
| The Monastery Libraries and one University bought with faith | The Dedications pays culture equal to the cost, The Apprentices pays science, The Pilgrim Staff pays culture, and The Fabric Fund (Devotion, Tier III: a building bought with faith pays its town production equal to a quarter of the faith) pays production. | S33, S34, S40 |
| The Monastic University with cheap holy sites | The Anchorites (a further holy site for one charge) makes cheap Academies. C: "broken combo by design". | S41 |
| The new card of S46 with the cards that pay on a wonder completed | An empire building fires them: The Golden Age (a wonder gives +25% production and culture for ten turns), The Encyclopedia, and the others C names. | S46 |
| The Cadastre with The Age of Improvement | The Age of Improvement (Expansionist, Tier III, rare: "The bonuses your Orders give to improved tiles are doubled.") doubles the science for each charter. | S24 |
| The Oblates in the holy city with The Pyramid of the Sun | At fifteen citizens one levy pays 225 faith, 75 science and 45 renown, every two turns under Human Sacrifice. | S65 |
| Land Speculation with The Staked Claims | Up to 90 culture when one town is founded. Watch it. | S20 |

---

## Bot values

The parts name almost no bot value, and bot work is Astra's. Each line is a thing the bots cannot price today.

1. **A commission with no chair** (R2): its value at the draft, with no chair cost, and the changed value of a Wildcard chair. The `commission` block of `data/ai.json`.
2. **The 13 conversions**: each is now a goal and a lasting reward, not a seated card.
3. **Reroll prices** (R1): the new price of a reroll for each kind of hand, and the value of a free reroll in the stock (`explainRerollCost` has a forecast flag, `ignoreFreeOffers`).
4. **A free reroll from a building** (the Temple, The Painted Chapels): part of the value of a faith building.
5. **A citizen spent** (R8): `explainCitizenLevy` in `src/ai/value.ts` and the levy caps in `data/ai.json`. A levy that pays a bank (The Oblates) has no price except the Pyramid's. The bot must count the happiness that a levy frees, and it must not levy every town to two citizens for The Soldiers' Households.
6. **Spare happiness as a yield** (R10): The Kermis and The Festival Calendar pay for each point, so a point above zero now has a value. Commit `eefaf138` prices happiness only at zero and below.
7. **Purchase bonuses** (R15): E says that bots will undervalue them and may leave capture gold unspent under The Victor's Works.
8. **Veteran Colonies**: the value of retiring a unit, by its rank.
9. **Captured towns**: The Road Home, The Founding Furrow, The Field Mass, Commission: The First Province (+3 happiness in each), Conquered Archives and the new route card all change what a capture is worth. Close known gap 3 first.
10. **The Loyal Provinces and The Calling**: spare authority now buys strength and faith.
11. **The six buildings that come back**, and the two charter technologies as research targets.
12. **Oracle of the Crossroads**: the god's value changes from unit movement to rerolls.
13. **The Ovation**: a timed +30% production each time a commission is met.

A new bot knob must appear in the arena panel with no page edit (`arena.html` walks `data/ai.json`).

---

## Checks

**Before or during the build** (each is a "check" or "not verified" from a part):

1. Total War: whether one `conditionRule` holds two tests (D).
2. The Loyal Provinces: `authoritySurplus` answers when a combat plan reads it (A).
3. The Field of Mars: a rider on `tech` may grant experience (A).
4. The Apprentices and The Dedications: both pay on a building bought with gold and with faith (C).
5. The Patrons' Ledger: a share of the gold can go to renown for any item kind (C).
6. R6: whether a gold reroll already raises `goldSpent` (C).
7. The Double Entry: the data reads a list named `purchaseOrders`. Confirm that The Pilgrim Staff, The Fabric Fund and The Consecration Feast (Devotion, Tier III: a faith building finished or bought pays its town food and culture equal to ten times its population) are on it (B).
8. R4: each reader of great-person works reads a holy site (C).
9. R8: every levy fires the same moment, and a payout reads the citizens before the citizen leaves (E).
10. Human Sacrifice's rite across the empire: one rite started, or one for each town. The Psalter (Devotion, Tier III: each rite a town starts pays science and culture equal to five times its population) and The Rogations (Devotion, Tier I: gains +1 faith and +1 culture each time a town starts a rite) depend on it. Report what the game does; change nothing (B).
11. The Age of Improvement with The Divine Proportion on one hex: report whether they stack; change nothing (B).
12. The Water Boards: whether it doubles the happiness of public works (D). Report only.
13. R11: the four checks in that row (G).
14. R1: the three checks in that row (G).
15. The Coinworks and the other five buildings: `column` against the tier of the charter.
16. The two new technologies: the lanes and the crossings test of the tree.
17. The Revised Edition reads "Rerolls cost 50% less faith." A reroll is not a purchase with faith, so R7 does not rewrite it. Leave it.

**Tests and documents that mirror the data.**

- `test/sim/statecraftDocSync.test.ts`: the deck sheets `docs/decks/*.md` mirror the card rows, the rarity column included. Every changed, new and converted row changes in both.
- `test/sim/beliefsDocSync.test.ts` and `docs/beliefs.md`: Oracle of the Crossroads.
- `test/sim/techDocSync.test.ts`: the two new charter technologies.
- `test/sim/productionCosts.test.ts` and `docs/production-costs.md`: the six buildings carry a size and never a cost.
- `test/sim/yieldsDocSync.test.ts` and `docs/yields.md`: a new pair of `where` and `basis` (R18) needs a row.
- `test/sim/statecraft.test.ts`: the register of shapes. A shape that is declared and never read fails. The live pairs are pinned there.
- `test/sim/cardTextSnapshot.test.ts` and `test/fixtures/cardText.json`: the card text fixture. Regenerate it on purpose and read the diff.
- `test/mapgen/moduleCycles.test.ts`: `commissions.ts`, `levies.ts` and `religion.ts` gain readers; `export *` is never used.
- `docs/decks/deck-design.md`: Total War is no longer the model of a card with a drawback.
- `docs/README.md` and `docs/flags.md`: the reroll rule, the commission rule and the deficit rule as they are built.
- The Compendium: R4, and every new card, building and technology gets its generated entry with a stable `kind:id` anchor. A named thing in a describer is a keyword ref.

**The save version.** `SCHEMA_VERSION` is 268. This build changes rules (R1, R2), so it rises, with a version comment in `src/sim/state.ts` in plain English.

**The slow pins.** Record `test/sim/aiDigestPins.ts` once, after the last change (known gap 1). Fix `test/sim/aiCardStamp.slow.test.ts` to record the last turn played (known gap 2).

**After the build.** FLAGS holds one measurement for the Claude session: run the six bot games for Qin Shi Huang again, with a breakdown at turns 75 and 90.

---

## What I could not match

**Names that differ from the review.**
- IDX and part A write "Commission: The Mission". The live row is named "The Mission" (`theMission`, `data/decks/devotion.json`). It is a commission.
- The Old Patterns has no deck (`decks: []`) and is uncommon.

**Names with a retired row.** Five of the six new charters have a retired row in `data/statecraft.json`: `mintCharter` (The Mint Charter, Tier III there, Tier II here), `almshouseCharter` (The Almshouse Charter), `stargazersCharter` (The Stargazers' Charter, for the Orrery), `justicesCharter` (The Justices' Charter) and `toolmakersCharter` (The Vizierate). I found none for the Gilded Hall. `theOvation` is a retired row in `data/decks/dominion.json` with `band: 1`. `theGrandTour` is a retired Magisterial row.

**A name that is taken.** Horology. See the Scientific table and "Defaults", 13.

**Texts where the review and the data differ.** None of the Today cells in IDX differs from the live `text`. I read every changed row from `data/decks/*.json`. The types in the Today cells come from the data; the parts did not give them for most Expansionist and Commerce rows.

**Things I was unsure of.**
- The six new charters. The user wrote "cool" on the cell that describes each building. IDX reads that as a yes to the charter, with F's tier, rarity and type. I marked them SETTLED.
- Spoils of War. IDX reads "+3" as the gold step. The 15 culture each time stays.
- The conversions. F sized each one for a commission that sits in a Wildcard chair. T7 came later. I kept F's goals and rewards and marked no conversion DEFAULT for that reason alone.
- The Freedom of the City and The Mass Baptisms. I read each reward as paid once, when the goal is met, because each is a payout and not a lasting line.
- The Assize Court. The data gives `demandRelief: 15` and the row does not say if that is points or a share.

---

## Added 2026-11-25: the six items of part H are ruled (build these)

The user ruled on `synergy-pass-2026-11-25-h.md`. The words are in that file's section "The user's comments" and in the index's "Fourth round". These rows replace the "waits for part H" entries under "Not to build". Shapes and checks for each are in part H.

The user: "1. C is interesting, could we combine B and C, and nerf the numbers for both? 2. A is great 3. i don't really like any of these, lets just cut. 4. A is cool 5. A is good. 6. great. I think for decision 1: the current commission list is fine, lets stop that design question."

| id | Item | Ruling | Text to build |
|---|---|---|---|
| H1 | A Scientific card that spends a citizen | Combine candidates B and C, with both numbers lowered. | The Wandering Scholars (Scientific, Tier II, uncommon, Civic): "Towns of twelve or more citizens may send a citizen away for science equal to five times their citizens and scholar renown equal to two times their citizens. The citizen returns ten turns later." The two numbers (five and two, down from ten and five) are the orchestrator's default until the user rules otherwise. |
| H2 | A Commerce card that spends a citizen | Candidate A. | The Kontor (Commerce, Tier II, uncommon, Economic): "Your capital may spend a citizen. For ten turns, your gold buys 100% more there." |
| H3 | The Model Army (Scientific, Tier III: units upgrade without the strategic resource) | "i don't really like any of these, lets just cut." | Retire the row. No replacement. |
| H4 | The Apocrypha as a commission | Candidate A. | Commission: The Apocrypha (Devotion and Magisterial, Tier II, uncommon): "Goal: reroll six times. Reward: a hand you reroll deals one extra card." Paid and free rerolls both count. |
| H5 | The Casting of Lots | Candidate A. | The Casting of Lots (Devotion and Magisterial, Tier II, uncommon, Civic): "When you reroll a hand, gain 25 renown." The renown favours no family. |
| H6 | The purchase clause on five speed cards | "great". | Each keeps its text and adds: The Spear Makers "Your gold buys 40% more military units."; The Land Hunger "Your gold buys 50% more settlers."; The City Architects "Your gold buys 30% more buildings of your current age."; The Cornerstone "Your gold buys 25% more culture buildings."; The Old Patterns "Your gold buys 40% more buildings of earlier ages." |
| H7 | The quest list on the map screen (T7) | "the current commission list is fine, lets stop that design question." | No new quest list. The commission list the game has stays. It must list every commission held, since a commission no longer needs a chair. The separate display in the statecraft screen (T8) is still wanted. |

Notes for the builder:
- H1 needs a levy whose citizen returns after ten turns and which pays two things. Part H candidate B describes the return; candidate C the scholar renown.
- H3: retire `The Model Army` (the row leaves every pool and keeps its place for saves).
- H4: the reward (one extra card in a rerolled hand) is a new shape. The commission needs no chair (T7).
- H5 opens the one row that waited: "a reroll as a moment that pays". It is now settled.
- H6: bonuses of this kind add and never multiply. The City Architects and The Old Patterns need a building filter on the purchase rider.
- H7: do not build a new quest list. Keep the game's commission list and make it show every commission held.

## Added 2026-11-25: two of the three open points are answered

The user: "the conscript unit can just be 1 tier cheaper than a swordsman, thats fine. gold rerolls should count as a reroll. What is the the host?"

| id | Point | Ruling |
|---|---|---|
| U1 | The Conscript (S11): a Dominion charter that unlocks a cheap unit. | Build it. The unit is one size cheaper than a Swordsman, with 5 less combat strength than a Swordsman and 70 hp. Name, tier and rarity of the charter are the builder's. |
| U2 | Gold rerolls (S38, S105). | A reroll paid with gold counts as a reroll for every card that reads a reroll (The Casting of Lots, Commission: The Apocrypha, The Revised Edition, The Painted Chapels' free rerolls are spent the same way). The orchestrator's reading for The Votive Accounts (gains on a purchase or a rite; the user kept its text in S105): a gold reroll does not make it gain. S38 (gold paid for a reroll counts as gold spent on a purchase, for the cards that read gold spent) stands unless the user says otherwise. |
| U3 | The Host Restored (S93). | The user asked what the card is. Not ruled yet. The default stands: the reward heals in every town of yours. |

## Added 2026-11-25: the last open points are answered (one changes a built row)

The user: "a gold reroll does not make it gain yes. host restored should be only in cities keeping a rite (if i'm reading your text right). wandering scholar looks good"

| id | Point | Ruling |
|---|---|---|
| V1 | The Votive Accounts (Commerce and Devotion: gains culture and faith on each purchase or rite) and gold rerolls. | A gold reroll does not make it gain. Settled. |
| V2 | Commission: The Host Restored (Devotion, Tier IV; goal: keep a rite in eight towns at once). | The reward heals only in towns keeping a rite: "Reward: your units heal an additional 20 in your towns keeping a rite." This replaces the default "every town of yours" (U3, S93). The live row was built with `where: ownTown`; change it to towns keeping a rite. |
| V3 | The Wandering Scholars (H1): science at five times and scholar renown at two times the town's citizens; the citizen returns ten turns later. | "looks good". Settled. |

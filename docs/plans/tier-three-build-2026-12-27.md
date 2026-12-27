# Building the deck rework, Tier III

Status: triage, 2026-12-27. Nothing here is built.

- **The spec** is `docs/plans/deck-rework-2026-12-24.md`. If this file and the spec disagree about a card, the spec wins.
- **In scope:** every Tier III Order and Doctrine, and four extras: The Laurels, The Dedication Games, The Town Watch and The Attalid Bequest.
- **Out of scope:** the other Tier IV cards, the number of independent towns, and bot diplomacy.
- The triage comes from reading the code. No test ran.

## Counts

| | New | Changes | Cuts | Moves | Total |
|---|---|---|---|---|---|
| Orders, data only | 33 | 53 | 25 | 3 | 114 |
| Orders, new rule | 17 | 5 | 0 | 0 | 22 |
| Doctrines, data only | 0 | 4 | 4 | 0 | 8 |
| Doctrines, new rule | 8 | 5 | 0 | 0 | 13 |
| Extras, data only | 0 | 3 | 0 | 0 | 3 |
| Extras, new rule | 1 | 0 | 0 | 0 | 1 |
| **All** | **59** | **70** | **29** | **3** | **161** |

- **Data only: 125. New rule: 36. Needs a decision: 1** (The Book of Settlements, which is also in the data-only count).
- The Town Watch counts as a change here, because its row exists.
- **Keep: 36 Orders and 14 Doctrines.** Their text, tier, rarity and the small mark match the spec. No work.
- **Check of the Orders:** 122 are dealt in Tier III today. Take away 25 cuts and 2 cards that move to Tier IV, and add 50 new. The result is 145, the total in the spec's table of pool sizes.
- **Check of the Doctrines:** 27 are live in Tier III today. Take away 4 cuts and 2 that move to Tier IV, and add 8. The result is 29.

## Rules for every group

- The rules of `docs/plans/deck-rework-build-2026-12-24.md` apply: rows, `replaces`, `small`, flavour lines, and no bent cards.
- Leave *(placeholder)* out of the card text.
- One exception to "a new row with `replaces`": if a changed Order is already in `data/smallSet.json`, edit it in place.
- If only the tier, rarity, deck or type changes, edit the row in place. If the row is in `data/decks/`, update its row in `docs/decks/<deck>.md` and `docs/orders-and-doctrines.md`, or the sync tests fail.
- A deck change is different. A row in a deck file must name that deck, and a row in `common.json` names two decks or none. So a card that breaks this gets a new row in `data/smallSet.json`.
- A Doctrine edit changes the same two documents. If its `band` changes, change `tier` to match (`governmentTierForDoctrineBand`). Add a cut Doctrine to `RETIRED_DECK_DOCTRINES` in `test/sim/decks.test.ts`.
- Ids of new rows in this file are suggestions. None of them is in use.
- Short forms: `scope: capital` means `scope: {test: "capital"}`, and `scope: populationAtMost 9` means `scope: {test: "populationAtMost", value: 9}`.

## Decision for the user

**1. The Book of Settlements does the same thing as a Tier I card.**

- The Book of Settlements (Expansionist, III uncommon): "Towns you found claim every unowned hex within two hexes of them."
- The Staked Claims (Expansionist, I rare, live today): "Each town you found claims every unowned hex within two hexes of it."
- The game takes the larger radius, so a player who holds both gains nothing from the second card.
- **Recommendation:** The Book of Settlements claims within **three** hexes. This is one number, `claimRadius: 3`. Three is also the largest distance at which a town may own land today (`cities.claimRadius` in `data/rules.json`).
- Until the user answers, build the text of the spec.

No other card needs a new button, choice or screen. The Naffatun shoots when you attack from two hexes away and fights when you attack from beside, so the attack command does not change.

## Group 1. Data only (125 rows)

No code changes. Split it by deck if it is too large for one builder.

### New Orders (33)

All of these are new rows in `data/smallSet.json`, unless the table says otherwise.

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Caravan Cooks | Commerce, III common, Economic | Your trade routes pay their origin +4 food and +3 production. | none; new row `theCaravanCooks` | `pays`, `where: route`, `payTo: origin`, food 4, production 3. Model: `theSaltRoad`. |
| The Mercers' Chapels | Commerce, III common, Civic | Gold buildings give +3 culture and +1 happiness. | none; new row `theMercersChapels` | One `pays` per yield: `where: city`, `basis: count`, `count: buildingsOfCategory`, `category: gold`, `within: city`, to culture 3 and to happiness 1. |
| The Provisioners | Commerce, III common, Economic | Buying a building grants its town food equal to a fifth of the gold paid. | none; new row `theProvisioners` | `windfallRider`, `occasion: purchase`, `anyBuilding: true`, `grant: {yield: food, amount: 0.2, fromOccasion: gold}`. Model: `civicReceipts`. |
| The Danegeld | Commerce, III uncommon, Military | Your towns gain +1 defence for every 250 gold in your treasury. | none; new row `theDanegeld` | `cityStat`, `stat: defense`, `amount: 1`, `count: bankedGold`, `per: 250`. The plan calls this a new shape. `cardCityStat` already reads `count` and `per`. |
| The Sugar Estates | Commerce, III common, Economic | Improved luxury hexes gain +3 food and +3 production. | none; new row `theSugarEstates` | `pays`, `where: hex`, `on: all[improved, resourceKind luxury]`, food 3, production 3. |
| Numidian Cavalry | Commerce, III uncommon, Military | Unlocks Numidian Cavalry: a Horseman with +1 strength for each luxury you hold. | `numidianCavalryCharter` (live row, not `small`) | Add `small: true`. Change `band` from 2 to 3. The charter and the unit row `numidianCavalry` exist (strength 48, the same as the Horseman). Update its row in `docs/decks/commerce.md`. |
| The Cabinet of Models | Scientific, III common, Civic | Your capital gains +5 science and +5 production for each charter technology you know. | none; new row `theCabinetOfModels` | One `pays` per yield: `where: city`, `basis: count`, `count: charterTechsKnown`, `scope: capital`, to science 5 and to production 5. |
| The Garden School | Scientific, III common, Civic | Celebrating towns gain +20% science. | none; new row `theGardenSchool` | `percentYields`, `yield: science`, `percent: 20`, `scope: celebrating`. The plan calls this new. The scope was built with Tiers 0 to II. |
| The Powder Mills | Scientific, III common, Military | Military and defensive buildings give +3 science and +2 production. | none; new row `thePowderMills` | One `pays` per yield: `where: city`, `basis: count`, `count: defensiveBuildings`, `category: military`, to science 3 and to production 2. Model: `dominionTheCastellans`. |
| The Décapole | Expansionist, III rare, Economic | Towns of 9 or fewer citizens gain +2 production and +4 gold for each of your towns within six hexes. | none; new row `theDecapole` | One `pays` per yield: `where: city`, `basis: count`, `count: townsInRange`, `range: 6`, `scope: populationAtMost 9`, to production 2 and to gold 4. Model: `theBurghalHidage`. |
| The Water Stairs | Expansionist, III common, Civic | Each public work gives its town +3 culture and +2 gold. | none; new row `theWaterStairs` | One `pays` per yield: `where: city`, `basis: count`, `count: publicWorks`, `within: city`, to culture 3 and to gold 2. |
| The Burghers' Watch | Expansionist, III common, Military | Your towns gain +1 defence for every two of their citizens. | none; new row `theBurghersWatch` | `cityStat`, `stat: defense`, `amount: 1`, `count: population`, `within: city`, `per: 2`. The plan calls this new. It is not. |
| Commission: The Tally of Trophies | Dominion, III common, Wildcard | Goal: kill twelve units. Reward: killing a unit grants 80 gold. | none; new row `theTallyOfTrophies` | `commission`: goal `{kind: counted, occasion: unitKilled, count: 12}`; reward `lasting` a `windfallRider`, `occasion: kill`, `grant: {yield: gold, amount: 80}`. |
| The Burnt Fields | Dominion, III common, Economic | Pillaging a hex grants 40 science and 40 gold. | none; new row `theBurntFields` | Two `windfallRider`, `occasion: pillage`, grant science 40 and gold 40. |
| The Castle Towns | Dominion, III common, Civic | Defensive buildings give +4 culture and +2 happiness. | none; new row `theCastleTowns` | One `pays` per yield: `where: city`, `basis: count`, `count: defensiveBuildings`, no `category`, to culture 4 and to happiness 2. Model: `stockpiles`. |
| The Campaign Ledger | Dominion, III uncommon, Civic | Your capital gains +5 science and +5 culture for each commission you have fulfilled. | none; new row `theCampaignLedger` | One `pays` per yield: `where: city`, `basis: count`, `count: commissionsMet`, `scope: capital`, to science 5 and to culture 5. Model: `theTriumphalRolls`. |
| The Razzia | Dominion, III uncommon, Military | Killing a unit grants science and production equal to four times its strength. | none; new row `theRazzia` | Two `windfallRider`, `occasion: kill`, `amount: 4`, `fromOccasion: strength`, for science and for production. Model: `theBardsPraise`. |
| The Field Contributions | Dominion, III common, Economic | Your units outside your borders cost no upkeep. | none; new row `theFieldContributions` | `upkeepRebate`, `free: true`, `where: foreignTerritory`. The plan calls this new. `rebateReaches` already reads it, and it admits land that nobody owns. |
| The Occupation Rolls | Dominion, III common, Economic | Towns you captured gain +6 production and +4 science. | none; new row `theOccupationRolls` | `pays`, `where: city`, `scope: captured`, production 6, science 4. |
| The Book of Hours | Devotion, III common, Civic | Gains +3 science and +3 culture for your empire each time a town starts a rite. | none; new row `theBookOfHours` | `pays`, `where: empire`, `basis: count`, `count: tally`, `tally: riteStarted`, `excludeKeptRites: true`, to science 3 and to culture 3. Model: `smallTheRogations`. An empire rite already counts once for each town (`sayRiteOverRealm`). |
| The Almshouses | Devotion, III common, Economic | Faith buildings give +4 food and +1 happiness. | none; new row `theAlmshouses` | One `pays` per yield: `where: city`, `basis: count`, `count: buildingsOfCategory`, `category: faith`, `within: city`, to food 4 and to happiness 1. |
| The Mission Presses | Devotion, III common, Civic | Your empire gains +5 science and +4 gold for each town abroad that holds your mission. | none; new row `theMissionPresses` | `pays`, `where: empire`, `basis: count`, `count: missionsAbroad`, to science 5 and to gold 4. The plan calls this new. `theMissionGardens` already uses the count. |
| The Churchwardens | Devotion, III common, Civic | Devout towns gain +6 production and +2 happiness. | none; new row `theChurchwardens` | `pays`, `where: city`, production 6, and `happiness`, `amount: 2`, `per: city`, both with `scope: {test: ownersFaith, keeps: true}`. |
| The Palace Guard | Magisterial, III common, Military | Your towns gain +3 strength for each card you have seated. | none; new row `thePalaceGuard` | `cityStat`, `stat: defense`, `amount: 3`, `count: slottedOrders`. The plan calls this new. It is not. |
| Embassy Row | Magisterial, III common, Civic | Your capital gains +6 culture and +6 gold for each empire you are friends with. | none; new row `embassyRow` | One `pays` per yield: `where: city`, `basis: count`, `count: friends`, `scope: capital`, to culture 6 and to gold 6. Model: `theGuestFriends`. The plan calls this new. It is not. |
| The Painters' Company | Magisterial, III common, Civic | Celebrating towns gain +6 culture and +3 gold. | none; new row `thePaintersCompany` | `pays`, `where: city`, culture 6, gold 3, `scope: celebrating`. Model: `theFestivalGrounds`. |
| The Rolls of Precedence | Magisterial, III common, Civic | Your capital gains +3 production and +3 faith for each card you have seated. | none; new row `theRollsOfPrecedence` | `pays`, `where: capital`, `basis: count`, `count: slottedOrders`, to production 3 and to faith 3. Model: `magisterialTheTwelveTables`. |
| The Royal Theatre | Magisterial, III common, Civic | Culture buildings in your capital give +5 science and +4 production. | none; new row `theRoyalTheatre` | One `pays` per yield: `where: city`, `basis: count`, `count: buildingsOfCategory`, `category: culture`, `within: city`, `scope: capital`, to science 5 and to production 4. |
| The Dionysia | Magisterial, III uncommon, Civic | Celebrating towns gain +25% culture. | none; new row `theDionysia` | `percentYields`, `yield: culture`, `percent: 25`, `scope: celebrating`. |
| The Parish Registers | No deck, III common, Civic | Each town gains +2 science for every three citizens. | none; new row `theParishRegisters` | `pays`, `where: city`, `basis: count`, `count: population`, `within: city`, `per: 3`, to science 2. |
| The Town Wells | No deck, III common, Economic | Each town gains +4 food and +2 happiness. | none; new row `theTownWells` | `pays`, `where: city`, food 4, and `happiness`, `amount: 2`, `per: city`. |
| City Watches | No deck, III common, Military | Your towns gain +8 defence. | `cityWatches` (live row, not `small`) | Add `small: true`. Tier, rarity and type are right today. |
| The École de Mézières | Expansionist and Scientific (shared), III rare, Economic | Completing a technology grants 40 production to every connected town. | none; new row `theEcoleDeMezieres` | `windfallRider`, `occasion: tech`, `grant: {yield: production, amount: 40, toEveryTown: {test: connected}}`. Models: `theOutriders`, and `theLandsturm` for the scope. The capital counts as connected. |

### Changed Orders (53)

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Monopoly | Commerce, III rare → III uncommon, Economic | For each luxury that only you hold, your capital gains +15 gold and +10 culture. | `theMonopoly` in `commerce.json`; new row `smallTheMonopoly` with `replaces` | Two lines as today, plus `scope: capital`: gold 15, culture 10. `rarity: uncommon`. |
| The Latifundia | Commerce, III uncommon → III rare, Economic | (same text) Improved luxury hexes pay twice their yields. | `theLatifundia` in `commerce.json`; edit in place | `rarity: rare`. |
| Civic Receipts | Commerce, III uncommon, Civic | Buying anything with gold or faith grants science and culture equal to 10% of the price. | `smallCivicReceipts` in `smallSet.json`; edit in place | The four `windfallRider` lines: remove `anyBuilding`, `amount: 0.1`. |
| The Scholars' Roads | Commerce, III common, Civic | Your trade routes to a town that holds your trading post pay +2 science and +2 culture. | `smallTheScholarsRoads` in `smallSet.json`; edit in place | `pays`, `where: route`, `destination: holdsPost`, science 2, culture 2. Remove `share`. |
| The Cloth Halls | Commerce, III rare → III uncommon, Economic | Your empire gains +3 science and +2 culture for each building you have bought this game. | `smallTheClothHalls` in `smallSet.json`; edit in place | To science 3, to culture 2. `rarity: uncommon`. |
| The Spice Exchange | Commerce, III rare → IV uncommon, Civic | Your capital gains +5% science and +5% culture for each different luxury you hold. | `smallTheSpiceExchange` in `smallSet.json`; edit in place | `percent: 5` on both lines, `scope: capital`. `band: 4`, `rarity: uncommon`. |
| The Bills of Exchange | Commerce, III uncommon, Economic | Buying anything with gold returns 25% of the gold paid, 5 turns later. | `theBillsOfExchange` in `smallSet.json`; edit in place | `amount: 0.25`. |
| The Feitorias | Commerce, III uncommon, Civic | Each town holding your trading post gives you +1 science and +1 culture for every four of its citizens. | `theFeitorias` in `commerce.json`; new row `smallTheFeitorias` with `replaces` | `perTown: 4` on both lines. |
| The Rialto | Commerce, III uncommon, Economic | Towns with three or more gold buildings gain +20% gold and +20% science. | `theRialto` in `smallSet.json`; edit in place | `percent: 20` on both lines. |
| The Lynx-Eyed Academy | Scientific, III uncommon → III common, Wildcard | Goal: hold three Academies. Reward: Academies gain +5 science and +5 culture. | `theLynxEyedAcademy` in `scientific.json`; new row `smallTheLynxEyedAcademy` with `replaces` | Remove the reward `{greatPerson: scholar}`. `rarity: common`. |
| The House of Wisdom | Scientific, III uncommon, Civic | (same text) Towns working an Academy build wonders 30% faster. | `commonTheHouseOfWisdom` in `common.json`; new row in `smallSet.json` | `decks: [scientific]`. A row in `common.json` may not name one deck (`decks.test.ts`). So add a new row `smallTheHouseOfWisdom` in `data/smallSet.json` with `replaces`, and remove `small` from the old row. |
| The Blast Furnaces | Scientific, III uncommon → III common, Economic | Strategic resources gain +1 science for each military building in their town. | `theBlastFurnaces` in `smallSet.json`; edit in place | `pays`, `where: hex`, `on: resourceKind strategic`, `basis: count`, `count: buildingsOfCategory`, `category: military`, `within: city`, science 1. Model: `thePatronsQuarter`. `rarity: common`. |
| The Latin Quarter | Scientific, III uncommon → III common, Civic | (same text) Hexes on or beside an Academy gain +2 science and +1 culture. | `smallTheLatinQuarter` in `smallSet.json`; edit in place | `rarity: common`. |
| The Nizamiyya | Scientific, III common, Civic | Each Academy gives your empire +2 happiness and +1 authority. | `theNizamiyya` in `scientific.json`; new row `smallTheNizamiyya` with `replaces` | `pays`, `where: empire`, `basis: count`, `count: tilesInBorders`, `tile: improvement academy`, to happiness 2 and to authority 1. Model: `theGarumWorks`. |
| The Royal Academies | Scientific, III rare → III uncommon, Civic | +4% production and culture for each empire building you hold. | `theRoyalAcademies` in `scientific.json`; new row `smallTheRoyalAcademies` with `replaces` | `percent: 4` on both lines. `rarity: uncommon`. |
| The Collected Works | Scientific, III rare → IV rare, Civic | (same text) Your great scholars may act twice. | `theCollectedWorks` in `scientific.json`; edit in place | `band: 4`. |
| The Doctorate | Scientific, III common, Civic | Gaining a great scholar grants culture equal to four turns of your culture. | `theDoctorate` in `scientific.json`; new row `smallTheDoctorate` with `replaces` | `amount: 4`. |
| The Polders | Expansionist, III uncommon → III common, Economic | Workers may build one polder in each town, on a coast tile beside two of your land tiles: +3 food and +2 production, and +1 food more for each improved hex beside it. | `thePolders` in `expansionist.json`; new row `smallThePolders` with `replaces` | `rarity: common` and the new text. Also edit the row `polder` in `data/improvements.json`: `landBeside: 2`, `perNeighbour.on: {test: improved}`. `improved` is already a hex condition. The old card shares this improvement, so its text goes out of date. It is not dealt in the small set. Update its row in `docs/decks/expansionist.md` as well. |
| The Provincial Assemblies | Expansionist, III uncommon → III common, Civic | Towns of 9 or fewer citizens gain +4 science and +4 culture. | `theProvincialAssemblies` in `smallSet.json`; edit in place | `pays`, `where: city`, science 4, culture 4, `scope: populationAtMost 9`. `rarity: common`. |
| The Roman Peace | Expansionist, III uncommon → III common, Civic | While you hold eight or more towns, each of your towns gives +2 happiness. | `theRomanPeace` in `smallSet.json`; edit in place | `amount: 2`. `rarity: common`. |
| Bread and Circuses | Expansionist, III uncommon, Civic | Citizens above twelve cost half their happiness. | `breadAndCircuses` in `smallSet.json`; edit in place | `above: 12`. |
| The Megalopolis | Expansionist, III rare → III uncommon, Civic | Each town gains +2 science and +1 production for each citizen above twelve. | `theMegalopolis` in `expansionist.json`; new row `smallTheMegalopolis` with `replaces` | `countAbove: 12`, to science 2 and to production 1. `rarity: uncommon`. |
| Commission: The Dodecapolis | Expansionist, III uncommon, Civic | Goal: hold ten towns. Reward: every town gains +2 food, +2 production and +3 culture. | `commissionTheDodecapolis` in `smallSet.json`; edit in place | `lasting`: food 2, production 2, culture 3. |
| The Book of Settlements | Expansionist, III uncommon, Economic | Towns you found claim every unowned hex within two hexes of them. | `smallTheBookOfSettlements` in `smallSet.json`; edit in place | `foundingRider`, `claimRadius: 2`. The plan calls this new. `theStakedClaims` already does it. See decision 1. |
| The Staple Towns | Expansionist, III uncommon, Economic | Connected towns gain +9% to the yield they make most of. | `theStapleTowns` in `smallSet.json`; edit in place | `percent: 9`. |
| Commission: The Chosen Men | Dominion, III uncommon → III common, Wildcard | (same text) Goal: have three units become Elite. Reward: your Elite units gain +1 movement and ignore enemy zone of control. | `dominionTheChosenMen` in `dominion.json`; edit in place | `rarity: common`. |
| The Castellans | Dominion, III uncommon → III common, Economic | Towns gain +4 production for each military and defensive building. | `dominionTheCastellans` in `dominion.json`; new row `smallDominionTheCastellans` with `replaces` | `amount: 4`. `rarity: common`. |
| The Tagmata | Dominion, III uncommon → III common, Military | (same text) Veteran and Elite units gain +5 strength. | `theTagmata` in `dominion.json`; edit in place | `rarity: common`. |
| Standing Garrisons | Dominion, III common → III uncommon, Civic | Towns with a garrison gain +10% production and +10% science. | `standingGarrisons` in `dominion.json`; new row `smallStandingGarrisons` with `replaces` | `percentYields` production 10 and science 10, `scope: garrisoned`. `rarity: uncommon`. |
| The Regimental Schools | Dominion, III common, Civic | Each garrisoned unit gives its town +4 science and +4 production. | `theRegimentalSchools` in `dominion.json`; new row `smallTheRegimentalSchools` with `replaces` | `amount: 4` on both lines. |
| Commission: The Mass Baptisms | Devotion, III uncommon, Civic | Goal: six foreign towns follow your religion. Reward: +3 science and +3 culture for each foreign town that follows your religion. | `theMassBaptisms` in `devotion.json`; new row `smallTheMassBaptisms` with `replaces` | Reward: `lasting` two `pays`, `where: empire`, `basis: count`, `count: followingForeign`, to science 3 and to culture 3. |
| The Pilgrim Towns | Devotion, III uncommon → III rare, Economic | (same text) Holy sites gain +1 production and +1 culture for each town in the world that follows your religion. | `thePilgrimTowns` in `devotion.json`; edit in place | `rarity: rare`. |
| The Cloister | Devotion, III rare, Civic | (same text) Towns with an Altar gain science equal to 30% of their faith. | `smallTheCloister` in `smallSet.json`; edit in place | `decks: [devotion]`. |
| The Call to Prayer | Devotion, III uncommon → III common, Civic | (same text) Opens Liturgy: your holy sites press your religion 6 hexes further. | `theCallToPrayer` in `devotion.json`; edit in place | `rarity: common`. |
| The Consecration Feast | Devotion, III uncommon → III common, Economic | (same text) Finishing or buying a faith building grants its town food and culture equal to ten times its population. | `theConsecrationFeast` in `devotion.json`; edit in place | `rarity: common`. |
| The Naming Feasts | Devotion, III uncommon → III common, Economic | Towns keeping a rite gain +1 food for every two citizens. | `theNamingFeasts` in `devotion.json`; new row `smallTheNamingFeasts` with `replaces` | Add `per: 2`. `rarity: common`. |
| The Conversion of Kings | Devotion, III rare → III uncommon, Wildcard | Goal: convert a rival's capital. Reward: a Prophet and 800 culture. | `theConversionOfKings` in `devotion.json`; new row `smallTheConversionOfKings` with `replaces` | Reward culture 800. `rarity: uncommon`. |
| The Cathedral Works | Devotion, III common, Civic | Cathedrals give +6 science and +2 happiness. | `theCathedralWorks` in `devotion.json`; new row `smallTheCathedralWorks` with `replaces` | Science 6. |
| Commission: The Anointing | Devotion, III uncommon, Wildcard | Goal: start twelve rites. Reward: towns keeping a rite gain +12% science and production. | `commissionTheAnointing` in `devotion.json`; new row `smallCommissionTheAnointing` with `replaces` | Goal `count: 12`. Reward `percent: 12` on both lines. |
| The Settled Faith | Devotion, III uncommon, Civic | Devout towns gain +12% science and culture. | `smallTheSettledFaith` in `smallSet.json`; edit in place | `percent: 12` on both lines. |
| The Divan | Magisterial, III uncommon → III rare, Civic | You have one more Economic chair. The card in it pays its yields twice. | `magisterialTheDivan` in `magisterial.json`; new row `smallMagisterialTheDivan` with `replaces` | `slotRider`, `slot: economic`, `extra: 1`, and `slotPosition`, `slot: economic`, `position: -1`, `factor: 2`. Model: `theArthashastra`, without `whole`. `rarity: rare`. |
| Commission: The Wonder of the Age | Magisterial, III uncommon → III common, Wildcard | (same text) Goal: put 1,500 production into wonders. Reward: 250 culture and one more Wildcard chair. | `magisterialTheWonderOfTheAge` in `magisterial.json`; edit in place | `rarity: common`. |
| The Cabinet of Curiosities | Magisterial, III rare → III common, Wildcard | (same text) On draft: gain a random card of your tier from a deck you do not hold. | `theCabinetOfCuriosities` in `magisterial.json`; edit in place | `rarity: common`. |
| The Masters' Domain | Magisterial, III uncommon → III common, Economic | (same text) Worked great-person works give +6 food and +6 production. | `theMastersDomain` in `magisterial.json`; edit in place | `rarity: common`. |
| Commission: The Paradise Garden | Magisterial, III rare → III uncommon, Wildcard | (same text) Goal: have one town work three great-person works. Reward: each great-person work gives +2 of its own yield for each other work in its town. | `magisterialTheParadiseGarden` in `magisterial.json`; edit in place | `rarity: uncommon`. |
| The Seven Sights | Magisterial, III uncommon, Civic | Your capital gains +3% culture and +3% science for each wonder it holds. | `smallTheSevenSights` in `smallSet.json`; edit in place | Add `within: city` and `scope: capital` to both lines. |
| The Boule | Magisterial, III uncommon, Civic | +2% science for each card you have seated. | `theBoule` in `magisterial.json`; new row `smallTheBoule` with `replaces` | `percent: 2`. |
| The Office of Works | No deck, III uncommon → III common, Civic | (same text) On draft: gain a great engineer draft. | `theOfficeOfWorks` in `common.json`; edit in place | `rarity: common`. |
| The Old Patterns | No deck, III uncommon → III common, Economic | (same text) Towns build buildings of earlier ages 40% faster. Your gold buys 40% more buildings of earlier ages. | `theOldPatterns` in `common.json`; edit in place | `rarity: common`. |
| The Summer Palace | No deck, III rare → III uncommon, Wildcard | (same text) Cards that pay your capital pay 50% more. | `smallTheSummerPalace` in `smallSet.json`; edit in place | `rarity: uncommon`. |
| The Seat of Empire | No deck, III uncommon, Wildcard | Your capital gains +3 science and +3 culture for each wonder and great-person work you hold. | `theSeatOfEmpire` in `smallSet.json`; edit in place | `amount: 3` on both lines. |
| The Cloth Towns | Commerce and Expansionist (shared), III uncommon, Economic | Gold buildings in towns of 12 or more citizens gain +4 gold and +2 production. | `theClothTowns` in `smallSet.json`; edit in place | `scope: populationAtLeast 12`, to gold 4 and to production 2. |
| The Fair Days | Commerce and Devotion (shared), III uncommon, Civic | Trade routes from a town keeping a rite pay 30% more. | `theFairDays` in `smallSet.json`; edit in place | `percent: 30` on all six `share` lines. |

### Cut Orders (25)

| Card | Deck, tier, rarity | Text | Row | What to write |
|---|---|---|---|---|
| A Guild Commission | Commerce, III uncommon | Goal: buy five buildings with gold or faith. Reward: a free great-person draft. | `aGuildCommission` in `commerce.json` | remove `small` |
| The Bank of Saint George | Commerce, III uncommon | Your empire gains +1 science for every 40 gold in your treasury. | `theBankOfSaintGeorge` in `smallSet.json` | set `retired: true`, remove `small` |
| The Laboratories | Scientific, III common | Science buildings give +10% production. | `theLaboratories` in `scientific.json` | remove `small` |
| The Instrument-Makers' Charter | Scientific, III common | Opens Instrument-Making, which unlocks the Orrery. | `stargazersCharter` in `scientific.json` | remove `small` |
| The Roman Plan | Expansionist, III rare | For your cards, connected towns count as holding each public work your capital holds. | `theRomanPlan` in `smallSet.json` | set `retired: true`, remove `small` |
| The Barays | Expansionist, III uncommon | Workers may dig one baray in each town, on flat land beside a river: +2 food, and +2 production for each farm beside it. | `theBarays` in `expansionist.json` | remove `small` |
| The Mit'a | Expansionist, III uncommon | Needs a levy. A citizen spent on a levy returns to its town twenty turns later. | `theMita` in `expansionist.json` | remove `small` |
| The Veterans' Roll | Dominion, III uncommon | +1% science and culture for every rank your units have earned this game, at most +30%. | `smallTheVeteransRoll` in `smallSet.json` | set `retired: true`, remove `small` |
| Up Through the Ranks | Dominion, III uncommon | Each time one of your units becomes an Elite, gain 250 renown, favouring great generals. | `upThroughTheRanks` in `dominion.json` | remove `small` |
| The Sacred Band | Dominion, III rare | When one of your Elite units dies, gain a melee unit in your capital. It starts as a Veteran. | `theSacredBand` in `dominion.json` | remove `small` |
| The Pious Masons | Devotion, III rare | Towns with a Cathedral may buy a half-built wonder with faith. | `thePiousMasons` in `devotion.json` | remove `small` |
| The Rites Commonwealth | Devotion, III rare | A rite your capital starts is kept by every town you hold. | `smallTheRitesCommonwealth` in `smallSet.json` | set `retired: true`, remove `small` |
| The Chapter Houses | Devotion, III common | Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each. | `theChapterHouses` in `devotion.json` | remove `small` |
| The Changing Council | Magisterial, III rare | Each different Order you seat while this is active adds +2 production and +2 science in your capital. Seating the same Order again adds nothing. Orders are locked for two turns. | `theChangingCouncil` in `magisterial.json` | remove `small` |
| The Golden Age | Magisterial, III rare | Completing a wonder gives your cities +25% production and culture for ten turns. A later one restarts the ten turns. | `smallTheGoldenAge` in `smallSet.json` | set `retired: true`, remove `small` |
| The Grand Vizier | Magisterial, III rare | The card in your first Economic chair pays its yields twice. | `smallTheGrandVizier` in `smallSet.json` | set `retired: true`, remove `small` |
| The Wonder Commonwealth | Magisterial, III rare | Towns holding a wonder gain +35% production and food. | `theWonderCommonwealth` in `magisterial.json` | remove `small` |
| The Builders' Lodge | No deck, III rare | Orders that add yields to buildings pay double. | `smallTheBuildersLodge` in `smallSet.json` | set `retired: true`, remove `small` |
| The Personal Union | No deck, III rare | Cards that belong to two decks pay 50% more. | `smallThePersonalUnion` in `smallSet.json` | set `retired: true`, remove `small` |
| The Monastic University | Devotion and Scientific (shared), III rare | Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites. | `theMonasticUniversity` in `common.json` | remove `small` |
| The Engineers' Corps | Expansionist and Scientific (shared), III rare | Your public works count as science buildings for your cards. | `theEngineersCorps` in `smallSet.json` | set `retired: true`, remove `small` |
| The Military Treatises | Dominion and Scientific (shared), III rare | Your military buildings count as science buildings for your cards. | `theMilitaryTreatises` in `smallSet.json` | set `retired: true`, remove `small` |
| The Royal Patents | Commerce and Scientific (shared), III uncommon | Researching a technology grants 100 gold for each age you have reached. | `theRoyalPatents` in `common.json` | remove `small` |
| The National Exhibition | Scientific and Magisterial (shared), III rare | Completing an empire building counts as completing a wonder for your cards. | `theNationalExhibition` in `common.json` | remove `small` |
| The Tithe | Commerce and Devotion (shared), III rare | Towns with an Altar gain gold equal to 25% of their faith. | `smallCommonTheTithe` in `smallSet.json` | set `retired: true`, remove `small` |

### Orders that move to the no-deck pool (3)

| Card | Deck, tier, rarity | Text | Row | What to write |
|---|---|---|---|---|
| The Gilded Scaffold | Commerce to No deck, III rare | You may buy world wonders with gold. | `theGildedScaffold` in `commerce.json` | New row `smallTheGildedScaffold` in `smallSet.json` with `decks: []` and `replaces`. Remove `small` from the old row. A row in a deck file must name that deck |
| Letters Patent | Magisterial to No deck, III uncommon | Your great people's acts pay double. | `smallLettersPatent` in `smallSet.json` | Edit in place: `decks: []` |
| The Universal Genius | Magisterial to No deck, III rare | Your great people may act, and then still lay their work. Each leaves one legacy. | `theUniversalGenius` in `magisterial.json` | New row `smallTheUniversalGenius` in `smallSet.json` with `decks: []` and `replaces`. Remove `small` from the old row. A row in a deck file must name that deck |

### Changed Doctrines (4)

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Muda | Commerce, III, Doctrine | Your trade routes to other empires pay +4 science and +4 culture, and cannot be plundered. | `theMuda` in `commerce.json`; edit in place | Science 4, culture 4. |
| The Mustansiriya | Scientific, III to IV, Doctrine | You may build more than one copy of an empire building, in a city with an Academy. +50% production toward empire buildings, except buildings that grant beads. | `theKulliye` in `scientific.json`; edit in place | `band: 4`. The effects stay. |
| The Planted Towns | Expansionist, III, Doctrine | Your towns of 9 or fewer citizens cost no authority. | `thePlantedTowns` in `expansionist.json`; edit in place | `meterRule`, `rule: cityCost`, `value: 0`, `scope: {test: populationAtMost, value: 9, trueSize: true}`. Remove the two `foundedSince` lines. |
| The Imarets | Devotion, III, Doctrine | Your devout towns with three or more faith buildings demand 30% less happiness. | `theImarets` in `devotion.json`; edit in place | `rulePercent`, `rule: happinessDemand`, `percent: -30`, `scope: all[ownersFaith keeps, buildingsOfCategory faith atLeast 3]`. The plan calls this new. `meters.ts` already reads this rule with a scope (`thePatrimonyOfPeter`). |

### Cut Doctrines (4)

| Doctrine | Deck | Text | Row | What to write |
|---|---|---|---|---|
| The New Exchange | Commerce | Each of your towns may hold a second copy of each gold building. | `theNewExchange` in `commerce.json` | `retired: true` |
| All Roads Lead to Rome | Expansionist | Your capital gains +3% production and gold for each connected town. | `allRoadsLeadToRome` in `expansionist.json` | `retired: true` |
| The Bourgs | Magisterial | Towns working a great-person work grow 50% faster. | `theBourgs` in `magisterial.json` | `retired: true` |
| The Carroccio | Magisterial | Your units gain +1 strength for each wonder you hold, at most +8. | `theCarroccio` in `magisterial.json` | `retired: true` |

### Extras (3)

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Laurels | No deck, II common, Wildcard | Gaining a great person grants culture equal to two turns of your culture. | `theLaurels` in `smallSet.json` | `amount: 2` and the text |
| The Dedication Games | Magisterial, II common, Civic | Completing a wonder grants culture equal to two turns of your culture. | `theDedicationGames` in `smallSet.json` | `amount: 2` and the text |
| The Town Watch | No deck, II common, Military | Your units gain +5 strength when defending in your territory. | `theTownWatch` in `common.json`, not `small` | Add `small: true` |

**Tests**
- Add `test/sim/tierThreeStage1.test.ts` on the model of `deckReworkStage1.test.ts`: the pool totals, one payment for each kind of line, and the cut cards that must not be dealt.
- Update `smallSetCards.test.ts`, `smallDecks.test.ts`, `decks.test.ts`, `statecraftDocSync.test.ts`, `doctrineOffer.test.ts`, `growingOrders.test.ts`, `commissions.test.ts`, `improvements.test.ts` (the polder), `typedChairs.test.ts` and `test/sim/decks/*.test.ts`, where they pin a changed row.

## Group 2. Counts, scopes and filters (13 cards)

These add one reading to a rule that exists. Most changes are in `statecraftData.ts`, `statecraft/evaluator.ts` and `statecraft/describers.ts`. Build The Psalter before The Stational Masses.

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Damask Looms | Commerce, III common, Economic | Your empire gains +4 gold and +2 science for each extra copy of a luxury you hold. | none; new row `theDamaskLooms` | `duplicateLuxuries` counts kinds held twice, not extra copies, so the plan mark "existing" is wrong. Add a `CountKind` `extraLuxuryCopies` (copies less kinds) beside it in `countOf`. Then two `pays`, `where: empire`, to gold 4 and to science 2. |
| The Tribute Bearers | Magisterial, III uncommon, Civic | Your capital gains +8 science and +8 culture for each independent town you are the patron of. | none; new row `theTributeBearers` | Add a `CountKind` `patronTowns` from `patronages(state, playerId)` (`independents.ts`). `citiesAdmitted` sees only your own towns. Then One `pays` per yield: `where: city`, `basis: count`, `count: patronTowns`, `scope: capital`, to science 8 and to culture 8. |
| The Paper Road | Scientific, III uncommon, Civic | Your trade routes to your allies pay +6 science and +4 gold. | `thePaperRoad` in `smallSet.json`; edit in place | Add a `CityScope` `allyTown`: the owner is another empire and has an alliance with you. Then `pays`, `where: route`, `destination: allyTown`, science 6, gold 4. `decks: [commerce, scientific]`. |
| The Paiza | Commerce, III common, Economic | Your trade routes of 12 or more hexes pay +6 gold and +4 science. | none; new row `thePaiza` | `minHexes` is read only on `share` lines (`cardRouteShareLines`, `routeYields.ts`), so the plan mark "existing" is wrong. Read it in `cardRouteYieldLines` too, and print it in `describers.ts`. Then `pays`, `where: route`, `minHexes: 12`, gold 6, science 4. |
| The Swiss Contracts | Commerce, III common, Military | Units you have bought cost no upkeep. | none; new row `theSwissContracts` | Add `bought?: true` to `CardUpkeepRebateEffect`. Test `Unit.bought` in `rebateReaches`, and print it. The mark is already saved. Then `upkeepRebate`, `free: true`, `bought: true`. |
| The Psalter | Devotion, III uncommon → III common, Civic | Each rite a town starts grants science and culture equal to five times the town's population. | `thePsalter` in `devotion.json`; new row `smallThePsalter` with `replaces` | The `rite` moment also fires every ten turns (`settleKeptRites`). Add `excludeKeptRites` to `CardWindfallRiderEffect`, and pass the fact from `payRiteRiders` (its `starts` flag). Set it on both lines. `rarity: common`. The plan does not name this rule. |
| The Stational Masses | Devotion, III, Doctrine | When a town starts a rite, it gains one citizen. | none; new row `theStationalMasses` in `data/decks/devotion.json` | `windfallRider`, `occasion: rite`, `excludeKeptRites: true`, grant one citizen. `payRiteRiders` returns early when a payout has no yields, and it never pays `payout.citizens`. Fix both. Needs the flag of The Psalter. |
| The Silk Caravans | Commerce, III uncommon → III common, Economic | Each time one of your trade routes opens a new trading post, gain 150 gold and 150 culture. | `theSilkCaravans` in `smallSet.json`; edit in place | The moment `postEstablished` exists, but it fires for every way to gain a post. Add a fact `byRoute`, set in `runPostEstablishments` (`trade.ts`), and a rider filter that reads it. Then two riders: gold 150, culture 150. `rarity: common`. |
| The Levant Company | Commerce, III, Doctrine | When one of your great merchants acts, you gain a trading post in every town within ten hexes of them. | none; new row `theLevantCompany` in `data/decks/commerce.json` | Add a rule id `merchantsOpenPosts` with a `range` of 10. Read it in the `merchant` arm of `greatPeople.ts`, after the act. Walk `state.cities` in order and call `writeEstablishedPost` (`posts.ts`) for each town in range without your post. |
| Commission: The Eagles Abroad | Dominion, III common, Wildcard | Goal: keep eight units outside your borders at one time. Reward: your capital gains +12 gold and +12 culture. | none; new row `theEaglesAbroad` | Add a `CommissionFigure` `unitsAbroad` in `statecraftData.ts` and `commissionFigure` (`commissions.ts`). Goal `{kind: reached, figure: unitsAbroad, count: 8}`; reward `lasting` `pays`, `scope: capital`, gold 12, culture 12. |
| The Statute of Monopolies | Scientific, III, Doctrine | +100% production toward Symposiums and toward buildings that your charters unlock. | none; new row `theStatuteOfMonopolies` in `data/decks/scientific.json` | `productionBonus`, `category: project`, `project: symposium`, `percent: 100` exists. Add `buildingFilter: charterUnlocked`, read in `buildingProductionBonusMatches`: the unlocking technology is a charter technology, or a charter names the building. |
| The Directorate of Arms | Scientific, III, Doctrine | Your units gain +5 strength while no empire you have met knows the technology that unlocks them. | `theDirectorateOfArms` in `scientific.json`; edit in place | Add a `CombatCondition` `aheadOfEveryMetEmpire`. `unitAheadOfMet` (`rivals.ts`) already has the test. Then `combatLine`, `amount: 5`, `side: both`. |
| Officials by Merit | Magisterial, III rare, Wildcard | Order hands deal uncommon and rare cards more often. Your rerolls cost twice as much. | `officialsByMerit` in `magisterial.json`; new row `smallOfficialsByMerit` with `replaces` | `rareWeight` raises only the rare points (60 / 30 / 20), so it cannot give 45 / 35 / 20. Let the rule carry points for all three rarities, read in `rarityOdds` (`draft.ts`). The reroll line is `rulePercent`, `rule: rerollCost`, `percent: 100`, but `applyRerollDiscount` (`religion.ts`) changes only the faith price. Apply it to a gold reroll too. Remove `offerRider` and `noOrderReroll`. |

**Tests**
- Add `tierThreeStage2.test.ts`.
- Update `statecraft.test.ts` (the register of kinds), `tradingPosts.test.ts`, `trade.test.ts`, `upkeep.test.ts`, `religion.test.ts`, `commissions.test.ts`, `offers.test.ts`, `reroll.test.ts`, `greatPeople.test.ts`, `patronage.test.ts` and `aiSmallReadings.test.ts`.

## Group 3. Yields, projects and sight (11 cards)

These add steps to the yields of a hex, a town or an empire, or to what a player sees. Every yield is a labelled line in its breakdown. Build The Congress of Princes before Canossa.

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Book of Ingenious Devices | Scientific, III uncommon, Economic | Academies gain production equal to half their science. | none; new row `theBookOfIngeniousDevices` | Add a hex line that pays a percentage of one yield of the hex as another: `on: improvement academy`, `from: science`, `to: production`, `percent: 50`. Price it in `yields/hex.ts` after the other card lines (`cardTileLines`). Update `docs/yields.md`. |
| The Limitanei | Dominion, III rare, Economic | A garrisoned town gains the yields of its best hex twice. | `theLimitanei` in `dominion.json`; new row `smallTheLimitanei` with `replaces` | Add a rule id `garrisonedBestHexTwice`. Model: `capitalLuxuryHexLines`. Find the worked hex with the highest sum (`foldTile`) and add its yields as one town line. Read it after the hexes, so that it cannot feed itself. Update `docs/yields.md`. |
| The Free Imperial Cities | Expansionist, III, Doctrine | Your towns of 12 or more citizens gain production equal to half their spare food. | `theFreeImperialCities` in `expansionist.json`; edit in place | Add a rule for `scope: populationAtLeast 12` that pays half of the food surplus as production. Model: step 14, `explainSurplusMoved` (`yields/town.ts`), but the food is not taken away. Update `docs/yields.md`. |
| The Canons of the Holy Sepulchre | Devotion, III, Doctrine | Buildings you buy with faith count as faith buildings for your cards. | `theCanonsOfTheHolySepulchre` in `devotion.json`; edit in place | Add a rule id `faithBoughtCountAsFaith`. Read it in `countsAsBuildings` for `faith`: buildings with `buildingBank(town, id) === "faith"` that are not faith buildings already. Check each caller of `isBuildingOfCategory` that asks for a town, such as hex and happiness lines. |
| The Congress of Princes | Magisterial, III uncommon, Civic | Your capital gains science and culture equal to 4% of what each of your allies makes. | none; new row `theCongressOfPrinces` | Add a line that pays a percentage of what other empires make: `from: allies`, `percent: 4`, science and culture, to the capital. One function serves this card and Canossa. Cut the loop with a depth counter, as `rateDepth` does. Update `docs/yields.md`. |
| Canossa | Devotion, III to IV, Doctrine | An empire whose capital follows your religion cannot declare war on you, and you gain 15% of its science and culture. | `canossa` in `devotion.json`; edit in place | `faithfulPeace` works both ways (`diplomacy.ts`). Make it one way: only they cannot declare war. Add the share of The Congress of Princes with `from: faithfulCapitals`, `percent: 15`. `band: 4`. |
| The Feast of the Muses | Magisterial and Scientific (shared), III rare, Civic | Your towns celebrate for twice as long. | none; new row `theFeastOfTheMuses` | `stampProjectEffect` (`cities.ts`) reads the fixed `effectTurns` (10). Add an `AmplifierTarget` `projectDuration` and read it there. Then `effectAmplifier`, `target: projectDuration`, `percent: 100`. Great-person acts use the same function. Update the turns shown on the project row. |
| The Joyous Entries | Magisterial, III, Doctrine | Your towns that work a great-person work always celebrate a Festival. | none; new row `theJoyousEntries` in `data/decks/magisterial.json` | Add a rule id `worksKeepFestival`. Read it in `townCelebrates` and in the town effect list (`buildCityLocalEffects`), for towns that pass `workingGreatWork`. Derive it. Do not write a timed effect. |
| The Bâtiments du Roi | Magisterial, III, Doctrine | Your capital also builds the second item in its queue, at half speed. | none; new row `theBatimentsDuRoi` in `data/decks/magisterial.json` | Add a rule id `capitalBuildsSecond`. In the production step, add half of the capital's production to `City.itemProgress[queueItemKey(second)]`. If the second item reaches its cost, complete it. Production settling assumes the front item, so this needs a completion path for item two. Show both bars in the city panel. |
| The Merchant Newsletters | Commerce, III common, Civic | You always see the land within two hexes of every town that holds your trading post. | none; new row `theMerchantNewsletters` | Add a rule id `postsSee` with `radius: 2`. In `sightSources` (`visibility.ts`), add a source at each town with your post. Model: `followersShareSight`. Recompute sight when a post opens or is lost. |
| The Resident Ambassadors | Magisterial, III common, Civic | You see everything that the units and towns of your friends and allies see. | none; new row `theResidentAmbassadors` | Add a rule id `friendsShareSight`. In `sightSources`, add `ownSources` of each friend and ally. A defence alliance does this for one ally today. Read only their own sources, so that sight does not chain. Recompute when a pact starts or ends. |

**Tests**
- Add `tierThreeStage3.test.ts`. Two allies who both hold The Congress of Princes must not loop.
- Update `yieldsDocSync.test.ts`, `yieldOrder.test.ts`, `statecraft.test.ts`, `stages.test.ts`, `cityProjects.test.ts`, `sunkProgress.test.ts`, `buildSinks.test.ts`, `visibility.test.ts`, `pacts.test.ts`, `war.test.ts` and `readings.test.ts`.

## Group 4. War, movement and saved records (12 cards)

These change combat, movement and purchases, or save new facts. Build The Truce of God before The Volley Fire, because they share the damage factor.

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Truce of God | Devotion, III common, Civic | Towns that keep a rite take half damage. | none; new row `theTruceOfGod` | Add one damage factor, `damageTakenPercent` with a scope or a class, read in `planCombat` where the damage band is made. The forecast, the roll and `strikeTownsNear` must all use it. Here: `-50`, `scope: keepingRite`, for the town. |
| The Volley Fire | Scientific, III, Doctrine | Your archer line may attack twice a turn. These units take twice as much damage when they defend. | `theVolleyFire` in `scientific.json`; edit in place | Keep `secondAttack`. Replace the `combatLine` of -4 with the damage factor above: `100`, `class: {modelClass: ranged}`, `side: defend`. |
| The Palladium | Magisterial and Scientific (shared), III uncommon, Military | Your towns with a wonder cannot be besieged. | none; new row `thePalladium` | Add a rule id `cannotBeBesieged` with a city scope. `underSiege` (`combat.ts`) returns false for a town the scope admits. All callers use that function: healing, wear, production, new units, the banner and the panel. |
| The Wall Guns | Scientific, III uncommon, Military | At the end of each turn, each of your towns with walls shoots one enemy unit within two hexes. | none; new row `theWallGuns` | Add a rule id `wallsShoot` with `range: 2` and a step in `turn.ts`, before healing. Each town with a building that passes `isFortification` shoots one unit at war with you. Model: `strikeTownsNear`, turned round. It draws from `state.rng`. Report the hits for the turn card. |
| The Naphtha-Makers' Charter | Scientific, III common, Military | Opens Naphtha, which unlocks the Naffatun: a Heavy Swordsman that may also attack from two hexes away once every five turns. | none; new row `theNaphthaMakersCharter` | `charter: {unlocks: {tech: naphtha}}`. Add the technology `naphtha` (age III, `charter: true`), the unit `naffatun` with the numbers of the Heavy Swordsman row, and its art. Add a unit field for a timed shot (range 2, every 5 turns). `attackRange`, `isRanged` callers, the forecast and the target tint must read it. The last shot is a turn stamp on `Unit`. Update `docs/units.md` and `docs/tech-tree.md`. |
| The Border Marches | Expansionist, III common, Military | Enemy units pay 1 more movement for each hex inside your borders. | none; new row `theBorderMarches` | Add a rule id `slowBorders`. Put the owners' ground in `MoveProfile` and add the price in `stepCost` (`pathfind.ts`). All four readers go through it. |
| The Akinji | Dominion, III, Doctrine | Your units pillage every enemy hex they enter, at no cost in movement. | none; new row `theAkinji` in `data/decks/dominion.json` | Add a rule id `marchPillages`. In `advanceAlongPath` (`movement.ts`), after each step, call `pillageAt` when `pillageError` allows it, with no movement cost. Also call it when a melee winner advances. Report each pillage in the command result. |
| The War Academies | Dominion and Scientific (shared), III uncommon, Military | On the turn you complete a technology, pillaging gives you twice as much, healing included. | none; new row `theWarAcademies` | `effectAmplifier`, `target: pillageRewards` boosts yields but not the healing. Add the healing, and an `EmpireCondition` `technologyThisTurn` that reads a turn stamp. No such stamp exists. |
| The Recruiting Captains | Commerce, III common, Military | Each of your towns may buy one more military unit each turn. | none; new row `theRecruitingCaptains` | `purchaseError` reads one stamp, `City.purchasedUnitTurn`. Add a rule id `extraMilitaryPurchase` and a second stamp `purchasedExtraTurn`. Change the words in the purchase panel. A rule that lifts the limit already exists there (`arsenal`); keep it. |
| The Prorogation | Dominion, III, Doctrine | A commission you fulfil comes back with the number in its goal doubled. Each time you fulfil it, you gain its reward again. | none; new row `theProrogation` in `data/decks/dominion.json` | Add a rule id `commissionsReturn`. `PlayerStatecraft.commissionsFulfilled` already allows one card more than once, but `openCommissions` and `commissionFulfilledTurn` stop at the first. Read the number of times met, double the goal for each, and reset its tally. Skip `greatWork` commissions. The commission rail must show the new goal. |
| The Bureau of Tributaries | Magisterial, III, Doctrine | When you complete a quest for an independent town, one other independent town you have met also gives you an envoy. The town is random. | none; new row `theBureauOfTributaries` in `data/decks/magisterial.json` | Add a rule id `questsPayAnotherTown`. In `independentTurns.ts`, after a quest pays, choose one other independent town you have met with `nextInt(state.rng, ...)` and add one envoy. Draw only if a town qualifies. |
| The Attalid Bequest | Magisterial, I, Doctrine | When you complete a quest for an independent town you are the patron of, the town joins your empire. | none; new row `theAttalidBequest` in `data/decks/magisterial.json` | Add a rule id `questsJoinPatronTown`. After `payOccasionRiders` in `independentTurns.ts`, check the patron and hand the town over. `handOverCity` marks a town as captured and as a puppet, so it needs a peaceful mode. Then call `endIndependence`. Collect the towns first and hand them over after the loop, because the loop walks `state.independents`. `band: 1`. |

**Tests**
- Add `tierThreeStage4.test.ts`. The forecast must match the blow for The Truce of God, The Volley Fire and the Naffatun.
- Update `combat.test.ts`, `war.test.ts`, `movement.test.ts`, `pathfind.test.ts`, `stepSeen.test.ts`, `homeHealing.test.ts`, `purchase.test.ts`, `commissions.test.ts`, `commissionQuests.test.ts`, `independents.test.ts`, `patronage.test.ts`, `units.test.ts`, `unitsDocSync.test.ts`, `techDocSync.test.ts`, `charterTechs.test.ts`, `charters.test.ts`, `state.test.ts` and `productionCosts.test.ts`.

After Group 4, the orchestrator records the test games again, refreshes the card text snapshot (`cardTextSnapshot.test.ts`) and runs the full check.

## Readings

Each text below can be read in two ways. The reading here is the recommended one. The user can change any of them after a playtest.

**Commerce**
- *Civic Receipts*, "buying anything": every payment that fires the `purchase` moment. That is units, buildings, hexes, projects, caravans, great-person drafts, gold rerolls and technologies. Rites and faith rerolls are not purchases.
- *The Provisioners*: gold only. A building bought with faith grants nothing.
- *The Danegeld*: "defence" is the town's strength. It reads the treasury at the moment of the blow.
- *The Damask Looms*: with four copies of one luxury, three are extra.
- *The Swiss Contracts*: units bought with gold or with faith, for as long as the card is seated. Units bought before the card count too.
- *The Recruiting Captains*: one more military unit, with gold or faith. The first purchase may be any unit. So a town may buy a settler and a soldier, or two soldiers, but not two settlers.
- *The Paiza*: the length of the route, as the route panel shows it. This is the count that `minHexes` reads today.
- *The Silk Caravans*: it pays when the route makes the post, which is at the end of its term and not when the route starts. A post in your own town counts. A post from The Levant Company, a founding or a commission does not.
- *The Merchant Newsletters*: this is real sight, so it can also make you meet an empire.
- *The Levant Company*: towns of every owner, your own included. The distance is from the merchant.
- *The Monopoly*: today's reading of "only you hold" does not change.

**Scientific**
- *The Book of Ingenious Devices*: half of all the science of the hex, other cards included, rounded down for each hex. The science stays.
- *The Blast Furnaces*: worked hexes with a strategic resource that you can see. The hex does not need an improvement.
- *The Nizamiyya*: each Academy inside your borders, worked or not.
- *The Paper Road*: any kind of alliance. Friendship is not enough.
- *The Wall Guns*: the target is an enemy at war with you or a barbarian, on a hex that the town can see. Choose the unit with the least health, then the nearest, then the oldest. The unit does not strike back. The shot uses the town's strength and may kill. It pays no kill rewards.
- *The Naffatun*: it copies the numbers of the Heavy Swordsman. It needs no iron, as Numidian Cavalry needs no horses. Its shot has the strength of its blow, and the target does not strike back. After a shot on turn 10, it may shoot again on turn 15.
- *The Volley Fire*: twice the damage from every attack, ranged and melee, and from towns. It does not change the damage they take when they attack.
- *The Directorate of Arms*: if you have met nobody, there is no bonus. A unit that no technology unlocks has no bonus.
- *The Statute of Monopolies*: buildings that a charter card or its technology unlocks. Improvements and units do not count.

**Expansionist**
- *The Border Marches*: units at war with you, and barbarians. The extra cost applies to a step onto a hex you own.
- *The Free Imperial Cities*: the citizens still get all the spare food. The production is extra. Round down.
- *The Planted Towns*: the citizens that the town really has. Cards that count citizens twice do not raise it.
- *The Polders*: an improvement of any owner counts. A pillaged one does not.
- *The Décapole*: "your towns within six hexes" does not include the town itself.

**Dominion**
- *The Eagles Abroad*: military units. "Outside your borders" includes land that nobody owns.
- *The Field Contributions*: all units, civilians too. Land that nobody owns counts, as the code reads it today.
- *The Razzia*: the strength of the unit that died.
- *The Limitanei*: the worked hex with the highest sum of all yields. The town centre does not count. If two are equal, the first in map order.
- *The Prorogation*: a goal of 5 becomes 10, then 20. Its count starts again at zero. For a goal that asks you to hold something, you need the doubled number. Commissions fulfilled before the Doctrine also come back. Each lasting reward adds to the last one, extra chairs included.
- *The Akinji*: only at war, only military units, only on their own movement. It includes the hex where the unit stops. Pillage rewards and healing are as usual.

**Devotion**
- *The Truce of God*: the town takes half damage from every attack and from a siege. Units inside do not.
- *The Mission Presses*: a mission in an independent town counts.
- *The Psalter* and *The Stational Masses*: a swap to another rite counts as a start, as the user ruled. The ten-turn credit does not. An empire rite counts in each town.
- *The Canons of the Holy Sepulchre*: buildings bought before the Doctrine count. A faith building bought with faith counts once. Wonders do not count.
- *Canossa*: the game asks which religion the capital follows each time war is declared. A war already running goes on.

**Magisterial**
- *The Palace Guard*: "strength" is town strength. It counts all seated Orders, this one included.
- *The Divan*: the card in your last Economic chair. This is the chair that the card opens, while no other card opens one after it.
- *Officials by Merit*: the points move by -15, +5 and +10 from the seat's own table, because the table depends on difficulty. At the usual table this gives 45 / 35 / 20. Free rerolls stay free.
- *The Congress of Princes* and *Canossa*: a share of what the empire makes in a turn, before shares from other empires. Round down. The other empire loses nothing.
- *The Resident Ambassadors*: you see what their own units and towns see, not what they see through others.
- *The Joyous Entries*: the ten-turn effect only. No culture is paid, and no Festival is counted as held.
- *The Bâtiments du Roi*: the second item gains half, and the first item loses nothing. A second item that is a project may complete too.
- *The Bureau of Tributaries*: a town at war with you cannot be chosen.
- *The Attalid Bequest*: the quest's envoy is added first, then the game asks who the patron is. The town joins as a full town. It is not captured and not a puppet, and it costs normal authority. Its units leave the game. Its buildings and citizens stay.

**Shared**
- *The Feast of the Muses*: twenty turns in place of ten, for projects and for great-person acts. An effect that is already running does not grow.
- *The War Academies*: the turn on which the technology is yours at the start or during the turn. If it completes at the end of turn 20, the bonus holds in turn 21.
- *The Palladium*: a siege does not wear the town down or stop new units. An enemy beside the town still stops its healing, as it does for any town today.

## Saved state and replays

- `SCHEMA_VERSION` is 301. Raise it **once** for the whole build and add one line to the changelog in `src/sim/state.ts`. Data changes alone alter every replay.
- `docs/flags.md` plans the new maps, with more independent towns, for the same save version. Join the two if they land together.
- **New saved fields:**
  - a second purchase stamp on `City` (The Recruiting Captains);
  - the turn of the last shot on `Unit` (the Naffatun);
  - the turn stamp of the last completed technology on `Player` (The War Academies).
- **Existing fields with a new use:** `commissionsFulfilled` may name one card more than once (The Prorogation), and `City.itemProgress` fills for the second item (The Bâtiments du Roi).
- **New random draws from `state.rng`:** The Wall Guns and The Bureau of Tributaries. Draw only when the card is held and a target exists.
- No new command is needed.

## Bots

Bots price cards by their effects in `src/ai/value.ts`. The switches there are exhaustive, so typecheck names each new rule id, count, scope and condition that has no price.

- **No bot work for Group 1.** Bots already price every shape in it. `cityStat` with a `count` goes through `cityStatHelpings`.
- **Group 2:** price each new count and scope. The Statute needs the new building filter. Officials by Merit needs a change where `rareWeight` is read (`value.ts`, `wants.ts`, `council.ts`).
- **Group 3:** The Congress of Princes and Canossa need the yields of the other empire. `faithfulPeaceWorth` in `value.ts` must become one way. Sight has only a small flat price today, and that is enough for the two sight cards.
- **Group 4:** a plain estimate is enough for the price. Three cards also change what a bot should do:
  - the Naffatun: `bot.ts` reads `attackRange` to choose attacks, so check that it does not stand two hexes away for the four turns without a shot;
  - The Recruiting Captains: the purchase planner in `bot.ts` assumes one unit for each town;
  - The Volley Fire: the forecast must carry the doubled damage, or bots leave archers in the open.
- If a price needs a new number, put it in `data/ai.json` with its limits in `data/ai.bounds.json`. The arena page shows it without an edit.

## Where the spec was wrong about the code

- **Marked new, but today's code does it (11):** The Danegeld, The Burghers' Watch, The Palace Guard, The Field Contributions, The Mission Presses, Embassy Row, The Garden School, The Painters' Company, The Dionysia, The Book of Settlements, The Imarets. Some of these shapes came with the Tiers 0 to II build.
- **Marked existing, but the code cannot do it (2):** The Damask Looms and The Paiza.
- **Not marked, but it needs a rule (1):** The Psalter.
- **Right mark, wrong reason (3):** The Silk Caravans (the moment exists, but not the fact that a route made the post), Officials by Merit (a rule for the odds exists, but it moves only the rare share) and The War Academies (a doubler for pillage exists, but without the healing or the turn).

## Keep: no work

**Orders (36)**

- Commerce: Merchant Princes (`merchantPrinces`).
- Scientific: The Old Academy (`smallTheOldAcademy`), The Arsenal (`theArsenal`), The Gunfounders' Charter (`theGunfoundersCharter`), The Lecture Halls (`smallTheFoundingGift`), The Second Seat (`theSecondSeat`).
- Expansionist: The Same Track (`theSameTrack`), Commission: The Engineers' Yards (`theEngineersYards`), Commission: The Freedom of the City (`theFreedomOfTheCity`), Plenty (`plenty`), The Thousand Villages (`theThousandVillages`), The Cadastre (`theCadastre`), The Colonial Charters (`theColonialCharters`).
- Dominion: Commission: The Victory Mint (`theVictoryMint`), The Bakufu (`theBakufu`), The Tributary Kings (`theTributaryKings`), Pax Romana (`paxRomana`), The Horde (`theHorde`).
- Devotion: Temple Estates (`smallTempleEstates`), The Fabric Fund (`fabricFund`), The Offered Stones (`theOfferedStones`).
- Magisterial: The Quarter of Masters (`smallMagisterialTheQuarterOfMasters`), Magnificence (`magnificence`).
- No deck: The Sound Coinage (`theSoundCoinage`).
- Shared by two decks: Carried-Off Scholars (`carriedOffScholars`), Professional Soldiers (`professionalSoldiers`), The Collectors' Cabinets (`theCollectorsCabinets`), The Field Mass (`theFieldMass`), The Fuggers' Mines (`theFuggersMines`), The Mountain Sluices (`smallTheMountainSluices`), The Pilgrim Shrines (`thePilgrimShrines`), The Provincial Caravans (`theProvincialCaravans`), Sacred Patronage (`sacredPatronage`), The New Code (`theNewCode`), The Resettlement (`theResettlement`), The Temple Banks (`theTempleBanks`).

**Doctrines (14):** The Colleganza (`theColleganza`), The Casa de Contratación (`theCasaDeContratacion`), The Bardi and Peruzzi (`theYearAndADay`), The Universitas (`theUniversitas`), The Platonic Academy (`thePlatonicAcademy`), Crop Rotation (`cropRotation`), The Builder Kings (`theBuilderKings`), The Universal Monarchy (`theUniversalMonarchy`), The Strategoi (`theStrategoi`), Combined Arms (`combinedArms`), The House of Worship (`theHouseOfWorship`), The Martyr's Crown (`theMartyrsCrown`), The Council of Ten (`theCouncilOfTen`), Scutage (`scutage`).

# Building the deck rework, Tier IV

Status: triage, 2026-12-27. Nothing here is built.

- **The spec** is `docs/plans/deck-rework-2026-12-24.md`. If this file and the spec disagree about a card, the spec wins. The user's words in `docs/flags.md` win over both.
- **In scope:** every Tier IV Order and Doctrine that the Tier III build did not finish.
- **Already done with Tier III:** The Spice Exchange (`smallTheSpiceExchange`), The Collected Works (`theCollectedWorks`), The Mustansiriya (`theKulliye`) and Canossa (`canossa`).
- The triage comes from reading the code after `ab18ed2c`. No test, typecheck or bot game ran.

## Counts

| | New | Changes | Cuts | Moves | Total |
|---|---|---|---|---|---|
| Orders, data only | 39 | 24 | 9 | 1 | 73 |
| Orders, new rule | 15 | 5 | 0 | 0 | 20 |
| Doctrines, data only | 4 | 2 | 8 | 0 | 14 |
| Doctrines, new rule | 8 | 7 | 0 | 0 | 15 |
| **All** | **66** | **38** | **17** | **1** | **122** |

- **Data only: 87. New rule: 35.** Three of the 35 need a decision (Group 6). Two of the 87 need a decision about their text (decision 4).
- The Immortals counts twice: a cut Order and a new Doctrine.
- **Keep: 12 Orders and 7 Doctrines.** No work.
- **Check of the Orders:** 53 are dealt in Tier IV today. Take away 9 cuts and add 54 new. The result is 98, the total in the spec's table of pool sizes. The Nine Jewels only changes its deck.
- **Check of the Doctrines:** 26 are live in Tier IV today. Take away 8 cuts and add 12 new. The result is 30. With the 29 of Tier III, that is the 59 of the spec.

Orders in each pool after the build (common / uncommon / rare). Each cell matches the spec.

| Commerce | Scientific | Expansionist | Dominion | Devotion | Magisterial | No deck | Shared |
|---|---|---|---|---|---|---|---|
| 7 / 4 / 3 | 7 / 5 / 3 | 7 / 5 / 2 | 7 / 4 / 3 | 6 / 6 / 2 | 6 / 4 / 2 | 3 / 2 / 4 | 0 / 6 / 0 |

## Rules for every group

- The rules of `docs/plans/tier-three-build-2026-12-27.md` apply: rows, `replaces`, `small`, flavour lines, the documents to update, and no bent cards.
- Every new Order goes in `data/smallSet.json` with `small: true` and `band: 4`. Every Doctrine goes in its deck file with `band: 4` and the matching `tier`.
- Each new row needs a flavour line.
- Add each cut Doctrine to `RETIRED_DECK_DOCTRINES` in `test/sim/decks.test.ts`.
- Ids of new rows are suggestions. None is in use.
- Short forms: `scope: capital` means `scope: {test: "capital"}`, and `scope: amongLargest 4` means the new scope of Group 2 with `count: 4`.

## Decisions for the user

1. **The Estates General** (Magisterial Doctrine: "Take two cards from each Order hand."). Today a hand closes after one card.
   - Recommended: the hand stays open until you take two different cards. You pay once, and the price rises once. You may pass after the first card.
   - The other way: two cards are chosen at once and confirmed with a button.
2. **The Commendams** (Devotion Doctrine: "You may buy with faith anything that you may buy with gold."). The spec says that the rule exists. It exists only in part.
   - Recommended: units, buildings, hexes and trade routes always. Wonders, projects, great people, technologies and rerolls only while another card or building lets you buy them with gold. The price is the usual faith price where one exists, and otherwise the gold price in faith.
   - A smaller version: units, buildings and hexes only. This is data only, but the text must then say so.
3. **The House of Salomon** (Scientific Doctrine: "Unlocks three wonders that only you can build: The Athanor of Prague, The Gallery of Inventors and The Deep Caves."). Two Scientific players can hold this Doctrine, and then "only you" is false.
   - Recommended: they are normal wonders. Only a holder of the Doctrine can build them, and the first to finish one keeps it.
   - The other way: each holder can build a set. Then a wonder is no longer unique in the world.
4. **The Factors** (Commerce, common: "Each town that holds your trading post gives your empire +4 science and +4 food.") and **The Bishops' Granges** (Devotion, common: "Your empire gains +8 gold and +8 production for each building you have bought with faith."). An empire has no store for food or production. Only a town has one.
   - Recommended: the capital gains the food and the production. The texts must say it:
     - "For each town that holds your trading post, your empire gains +4 science and your capital gains +4 food."
     - "For each building you have bought with faith, your empire gains +8 gold and your capital gains +8 production."

## Group 1. Data only (87 rows)

No code changes. Split it by deck if it is too large for one builder. If a row fails validation, stop and report it. Do not change its meaning to make it fit.

### New Orders (39)

| Card | Deck, tier, rarity, type | Text | What to write |
|---|---|---|---|
| The Auction Rooms | Commerce, IV common, Economic | Your capital gains +2 production and +2 culture for each building you have bought. | New row `theAuctionRooms`. Two `pays`: `where: capital`, `basis: count`, `count: buildingsBought`, to production 2 and to culture 2. Model: `smallTheNestEgg`. |
| The Company Ships | Commerce, IV common, Economic | Your trade routes pay +4 gold and +3 culture. | New row `theCompanyShips`. `pays`, `where: route`, gold 4, culture 3. |
| The Factors | Commerce, IV common, Civic | Each town that holds your trading post gives your empire +4 science and +4 food. | New row `theFactors`. Two `pays`, `basis: count`, `count: allPostCities`: science 4 with `where: empire` (model `theFactorsReports`), and food 4 with `where: city`, `scope: capital` (model `theMissionGardens`). An empire has no food store, so the food goes to the capital. See decision 4. |
| The Joint-Stock Houses | Commerce, IV common, Economic | Gold buildings give +6 production. | New row `theJointStockHouses`. `pays`, `where: city`, `basis: count`, `count: buildingsOfCategory`, `category: gold`, `within: city`, to production 6. |
| The Great Estates | Commerce, IV common, Economic | Improved luxury hexes gain +6 gold and +4 science. | New row `theGreatEstates`. `pays`, `where: hex`, `on: all[improved, resourceKind luxury]`, gold 6, science 4. Model: `theSugarEstates`. |
| The Sinews of War | Commerce, IV rare, Military | Your units gain +1 strength for every 1,000 gold in your treasury. | New row `theSinewsOfWar`. `combatLine`, `amount: 1`, `side: both`, `when: always`, `class: {category: military}`, `scaled: {count: bankedGold, per: 1000}`. |
| The Charter Library | Scientific, IV common, Civic | Your capital gains +10 science and +6 culture for each charter technology you know. | New row `theCharterLibrary`. Two `pays`: `where: city`, `basis: count`, `count: charterTechsKnown`, `scope: capital`, to science 10 and to culture 6. Model: `theCabinetOfModels`. |
| The Endowed Chairs | Scientific, IV common, Civic | Each empire building gives its town +12 science and +4 happiness. | New row `theEndowedChairs`. Two `pays`: `where: city`, `basis: count`, `count: empireBuildings`, `within: city`, to science 12 and to happiness 4. Model: `theRoyalEstates`. |
| The Polytechnic | Scientific, IV common, Military | Military buildings give +4 science and +3 production. | New row `thePolytechnic`. Two `pays`: `where: city`, `basis: count`, `count: buildingsOfCategory`, `category: military`, `within: city`, to science 4 and to production 3. |
| The Balloon Corps | Scientific, IV common, Military | Your units gain +2 sight and +1 movement. | New row `theBalloonCorps`. Two `unitStat`: `stat: sight`, `amount: 2`, and `stat: movement`, `amount: 1`. No class, so civilians gain it too. |
| The Great Laboratory | Scientific, IV common, Economic | Academies gain +10 production and +6 food. | New row `theGreatLaboratory`. `pays`, `where: hex`, `on: improvement academy`, production 10, food 6. Model: `smallTheOldAcademy`. |
| The Learned Journals | Scientific, IV common, Civic | Science buildings give +6 culture. | New row `theLearnedJournals`. `pays`, `where: city`, `basis: count`, `count: buildingsOfCategory`, `category: science`, `within: city`, to culture 6. |
| The Great Theatres | Expansionist, IV common, Civic | Towns of 12 or more citizens gain +1 culture for each citizen. | New row `theGreatTheatres`. `pays`, `where: city`, `basis: count`, `count: population`, `within: city`, `scope: populationAtLeast 12`, to culture 1. |
| The Improved Estates | Expansionist, IV common, Economic | Unique improvements gain +6 production and +6 science. | New row `theImprovedEstates`. `pays`, `where: hex`, `on: uniqueImprovement`, production 6, science 6. |
| The Post Roads | Expansionist, IV common, Economic | Connected towns gain +7 gold and +5 culture. | New row `thePostRoads`. `pays`, `where: city`, `scope: connected`, gold 7, culture 5. The capital counts as connected (ruled 2026-12-19). |
| The Settled Frontier | Expansionist, IV common, Economic | Towns of 9 or fewer citizens gain +7 science and +7 production. | New row `theSettledFrontier`. `pays`, `where: city`, `scope: populationAtMost 9`, science 7, production 7. |
| The Storehouses | Expansionist, IV common, Economic | Improved resource hexes gain +4 production and +2 food. | New row `theStorehouses`. `pays`, `where: hex`, `on: all[improved, hasResource]`, production 4, food 2. |
| Commission: The Last Rampart | Dominion, IV common, Wildcard | Goal: keep a garrison in ten towns at one time. Reward: garrisoned towns gain +7 production and +5 culture. | New row `theLastRampart`. `commission`: goal `{kind: reached, figure: garrisonedTowns, count: 10}`; reward `lasting` a `pays`, `where: city`, `scope: garrisoned`, production 7, culture 5. |
| Commission: The Thousand Banners | Dominion, IV common, Wildcard | Goal: kill 25 units. Reward: military units gain +3 strength. | New row `theThousandBanners`. `commission`: goal `{kind: counted, occasion: unitKilled, count: 25}`; reward `lasting` a `combatLine`, `amount: 3`, `side: both`, `when: always`, `class: {category: military}`. Model: `commissionTheFirstTrophies`. |
| The General Quarters | Dominion, IV common, Economic | Citadels give +12 production and +10 science. | New row `theGeneralQuarters`. `pays`, `where: hex`, `on: improvement citadel`, production 12, science 10. |
| The Governors | Dominion, IV common, Economic | Towns you captured gain +12 production and +8 gold. | New row `theGovernors`. `pays`, `where: city`, `scope: captured`, production 12, gold 8. Model: `theOccupationRolls`. |
| The Scorched Earth | Dominion, IV common, Civic | Pillaging a hex grants 100 science and 100 culture. | New row `theScorchedEarth`. Two `windfallRider`, `occasion: pillage`, grant science 100 and culture 100. Model: `theBurntFields`. |
| The Fortress Academies | Dominion, IV common, Civic | Defensive buildings give +8 science. | New row `theFortressAcademies`. `pays`, `where: city`, `basis: count`, `count: defensiveBuildings`, to science 8. Model: `theCastleTowns`. |
| The Bishops' Granges | Devotion, IV common, Economic | Your empire gains +8 gold and +8 production for each building you have bought with faith. | New row `theBishopsGranges`. Two `pays`, `basis: count`, `count: buildingsBoughtWithFaith`: gold 8 with `where: empire` (model `theOfferedStones`), and production 8 with `where: city`, `scope: capital`. An empire has no production store. See decision 4. |
| The Great Synods | Devotion, IV common, Civic | Devout towns gain +10 culture and +3 happiness. | New row `theGreatSynods`. `pays`, `where: city`, culture 10, and `happiness`, `amount: 3`, `per: city`, both with `scope: {test: "ownersFaith", keeps: true}`. Model: `theChurchwardens`. |
| The Mission Colleges | Devotion, IV common, Civic | Your empire gains +12 science for each town abroad that holds your mission. | New row `theMissionColleges`. `pays`, `where: empire`, `basis: count`, `count: missionsAbroad`, to science 12. |
| The Perpetual Rites | Devotion, IV common, Civic | Towns keeping a rite gain +7 production and +4 food. | New row `thePerpetualRites`. `pays`, `where: city`, `scope: keepingRite`, production 7, food 4. |
| The Chantry Endowments | Devotion, IV uncommon, Economic | Gains +3 production and +3 culture in your capital each time you buy something with faith. | New row `theChantryEndowments`. Two `pays`: `where: city`, `basis: count`, `count: tally`, `tally: faithPurchase`, `scope: capital`, to production 3 and to culture 3. Model: `theDatiniLedgers`. A tally grows only while the card is seated, and the text says the same. |
| The Reductions | Devotion, IV uncommon, Civic | You gain +3 happiness and +1 authority for each foreign town that follows your religion. | New row `theReductions`. Two `pays`: `where: empire`, `basis: count`, `count: followingForeign`, to happiness 3 and to authority 1. Model: `smallTheNizamiyya`. |
| The Academy of Painting | Magisterial, IV common, Civic | Great-person works gain +8 culture and +6 production. | New row `theAcademyOfPainting`. `pays`, `where: hex`, `on: greatWork`, culture 8, production 6. |
| The Carnival | Magisterial, IV common, Civic | Celebrating towns gain +10 culture and +6 gold. | New row `theCarnival`. `pays`, `where: city`, `scope: celebrating`, culture 10, gold 6. The scope was built with an earlier tier. |
| The Hall of Minutes | Magisterial, IV common, Civic | Your capital gains +6 science and +6 production for each card you have seated. | New row `theHallOfMinutes`. Two `pays`: `where: city`, `basis: count`, `count: slottedOrders`, `scope: capital`, to science 6 and to production 6. |
| The Palace of Audiences | Magisterial, IV common, Civic | Your capital gains +20 culture and +20 science for each of your allies. | New row `thePalaceOfAudiences`. Two `pays`: `where: city`, `basis: count`, `count: alliances`, `scope: capital`, to culture 20 and to science 20. |
| The Town Embassies | Magisterial, IV common, Economic | Your capital gains +15 gold and +10 production for each independent town you are the patron of. | New row `theTownEmbassies`. Two `pays`: `where: city`, `basis: count`, `count: patronTowns`, `scope: capital`, to gold 15 and to production 10. Model: `theTributeBearers`. |
| The Crown of Cities | Magisterial, IV uncommon, Civic | Your capital gains +4% culture and +4% production for each culture building and wonder it holds. | New row `theCrownOfCities`. Four `pays`: `where: city`, `basis: count`, `percent: 4`, `stage: city`, `within: city`, `scope: capital`. Two use `count: buildingsOfCategory`, `category: culture`, `excludeWonders: true`. Two use `count: wonders`. Each pair goes to culture and to production. Models: `theLaboratories`, `smallTheSevenSights`. |
| The Great Census | No deck, IV common, Economic | Each town gains +1 production for each citizen. | New row `theGreatCensus`. `pays`, `where: city`, `basis: count`, `count: population`, `within: city`, to production 1. `decks: []`. |
| The People's Libraries | No deck, IV common, Civic | Each town gains +1 science and +1 culture for every two citizens. | New row `thePeoplesLibraries`. Two `pays`: `where: city`, `basis: count`, `count: population`, `within: city`, `per: 2`, to science 1 and to culture 1. `decks: []`. |
| The Year of Games | No deck, IV common, Civic | Each town gains +5 happiness and +5 gold. | New row `theYearOfGames`. `pays`, `where: city`, gold 5, and `happiness`, `amount: 5`, `per: city`. `decks: []`. |
| The Glebe Lands | Expansionist and Devotion (shared), IV uncommon, Economic | Towns keeping a rite demand 15% less happiness. | New row `theGlebeLands`. `rulePercent`, `rule: happinessDemand`, `percent: -15`, `scope: keepingRite`. Model: `theImarets`. |

### Changed Orders (24)

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| Money at Work | Commerce, IV rare to IV common, Civic | Each town gains +1 science for every 12 gold it makes each turn. | `moneyAtWork` in `commerce.json`: "Each town gains +1 science for every 4 gold it makes each turn." | New row `smallMoneyAtWork` with `replaces`. `per: 12` in place of 4. `rarity: common`. |
| The World's Fair | Commerce, IV rare to IV uncommon, Wildcard | Goal: trade with four empires. Reward: your trade routes to other empires pay +4 gold, +4 science and +4 culture. | `theWorldsFair` in `commerce.json`: "Goal: trade with four empires. Reward: your trade routes to other empires pay twice as much." | New row `smallTheWorldsFair` with `replaces`. The goal stays. Reward `lasting`: `pays`, `where: route`, `crossing: international`, gold 4, science 4, culture 4. `rarity: uncommon`. |
| The Invisible College | Scientific, IV rare to IV uncommon, Civic | On draft: choose two great scholars. (The text does not change.) | `theInvisibleCollege` in `scientific.json`: the same text | Edit in place: `rarity: uncommon`. |
| The Maragha Observatory | Scientific, IV rare, Civic | An Academy beside another Academy pays three times its yields. | `theMaraghaObservatory` in `smallSet.json`: "Your Academies pay twice their yields." | Edit in place. `on: all[improvement academy, beside{of: improvement academy}]`, `wholePercent: 200`. The Cathedral Lodges ("Manufactories and the hexes beside them pay twice their yields.") uses the same two parts today. |
| The Imperial Highways | Expansionist, IV uncommon to IV common, Economic | +3% to Great Work points sent by your towns per connected town (at most +45%). (The text does not change.) | `theImperialHighways` in `expansionist.json`: the same text | Edit in place: `rarity: common`. |
| The Keeps | Expansionist, IV rare to IV uncommon, Economic | Workers may build one Keep in each town. A Keep gains the yields of every tile around it. (The text does not change.) | `theKeeps` in `expansionist.json`: the same text | Edit in place: `rarity: uncommon`. |
| The Mother City | Expansionist, IV rare to IV uncommon, Civic | Your capital gains +1 production and +1 culture for every three citizens in your connected towns. | `theMotherCity` in `expansionist.json`: "Your capital gains +1 production and +1 culture for each citizen in your connected towns." | New row `smallTheMotherCity` with `replaces`. `per: 3` on both lines. `rarity: uncommon`. |
| The Million City | Expansionist, IV uncommon, Economic | Towns of twenty or more citizens gain +16% to every yield. | `theMillionCity` in `smallSet.json`: "Towns of twenty or more citizens gain +20% to every yield." | Edit in place: `percent: 16`. |
| The Lustrum | Expansionist, IV rare, Civic | While you hold six or fewer towns, your towns count as having twice their citizens for your cards. | `theLustrum` in `smallSet.json`: "For your cards, your towns count as having twice their citizens." | Edit in place. Put the rule inside a `conditionRule`: `when: cityCountAtMost 6`, `then: [rule citizensCountTwice]`. Model: the live row "While you hold six or fewer towns, they grow twice as fast." |
| The Annexed Provinces | Dominion, IV rare to IV uncommon, Civic | Your capital gains +6% science and +6% culture for each captured town you hold. | `dominionTheAnnexedProvinces` in `dominion.json`: "Each captured city you hold gives +5% science and +5% culture in every city, at most +25%." | New row `smallTheAnnexedProvinces` with `replaces`. Two `pays`: `where: city`, `basis: count`, `count: capturedCities`, `percent: 6`, `stage: city`, `scope: capital`, to science and to culture. No `max`. `rarity: uncommon`. |
| The Grand Army | Dominion, IV rare to IV uncommon, Civic | Your capital gains +9 science and +9 culture for each town with a garrison. | `dominionTheGrandArmy` in `dominion.json`: "Your capital gains +6 science and +6 culture for each military unit you have." | New row `smallTheGrandArmy` with `replaces`. Two `pays`: `where: capital`, `basis: count`, `count: citiesAdmitted`, `admits: garrisoned`, to science 9 and to culture 9. `rarity: uncommon`. |
| The Marshalate | Dominion, IV rare to IV uncommon, Military | When one of your great generals acts, all your units also gain +4 strength for three turns. | `dominionTheMarshalate` in `dominion.json`: "Your great generals' aura gives +1 more strength for each great general you have gained this game, at most +5." | New row `smallTheMarshalate` with `replaces`. `windfallRider`, `occasion: greatPersonAct`, `family: general`, grant `timed: {turns: 3, renews: true, effects: [combatLine, amount 4, side both, when always]}`. `payActRiders` (`greatPeople.ts`) and `payWindfallGrants` already hang this on `Player.timed`. `rarity: uncommon`. |
| The Huscarls | Dominion, IV rare, Wildcard | Elite units pay your garrison bonuses twice. | `theHuscarls` in `dominion.json`: "Elite units in a garrison give twice the per-unit garrison bonuses of your other cards." | Edit in place: the text only. The effect stays. |
| The Great Commission | Devotion, IV rare, Wildcard | Goal: more than half the world's towns follow your religion. Reward: each town that follows your religion, at home or abroad, gives you +6 science and +6 culture. | `theGreatCommission` in `devotion.json`: "Goal: more than half the world's towns follow your religion. Reward: each town that follows your religion, at home or abroad, gives you +3 science and +3 culture." | New row `smallTheGreatCommission` with `replaces`. `amount: 6` on both lines. |
| Commission: The Host Restored | Devotion, IV uncommon to IV common, Military | Goal: keep a rite in eight towns at once. Reward: your units heal an additional 20 in your towns. (The text does not change.) | `theHostRestored` in `devotion.json`: the same text | Edit in place: `rarity: common`. |
| The Last Offering | Devotion, IV uncommon to IV common, Economic | Your faith buys 50% more Great Work points. (The text does not change.) | `theLastOffering` in `devotion.json`: the same text | Edit in place: `rarity: common`. |
| The Doctors of the Church | Devotion, IV rare to IV uncommon, Civic | Follower beliefs pay 100% more in your towns. | `theDoctorsOfTheChurch` in `devotion.json`: "Follower beliefs pay 150% more in your towns." | New row `smallTheDoctorsOfTheChurch` with `replaces`. `percent: 100`. `rarity: uncommon`. |
| The Prince-Bishops | Devotion, IV uncommon, Economic | Faith buildings yield twice as much in devout towns of 12 or more citizens. | `thePrinceBishops` in `devotion.json`: "Your faith buildings yield twice as much." | New row `smallThePrinceBishops` with `replaces`. Keep the effect and add `scope: all[ownersFaith keeps, populationAtLeast 12]`. |
| Commission: The Ideal City | Magisterial, IV rare to IV uncommon, Wildcard | Goal: have one town hold two wonders and work two great-person works. Reward: that town gains +50% culture, science and production. | `magisterialTheIdealCity` in `magisterial.json`: "Goal: have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled." | New row `smallTheIdealCity` with `replaces`. `percent: 50` on the three lines. Change `markedBy.card` to the new id, or the reward pays nothing. `rarity: uncommon`. |
| The Polymath's Study | Magisterial, IV rare to IV uncommon, Civic | Your capital gains +5% science and +5% production for each different deck among the cards you hold. | `thePolymathsStudy` in `magisterial.json`: "Your towns gain +8% science and production for each different deck among the cards you hold, at most +40%." | New row `smallThePolymathsStudy` with `replaces`. Both lines: `percent: 5`, `scope: capital`, no `max`. `rarity: uncommon`. |
| The Processional Way | Magisterial, IV rare to IV uncommon, Civic | Hexes beside two or more great-person works give +10 culture and +10 science. (The text does not change.) | `theProcessionalWay` in `magisterial.json`: the same text | Edit in place: `rarity: uncommon`. |
| The Good Years | No deck, IV rare to IV uncommon, Civic | Your bonus from spare happiness is 50% larger. | `theGoodYears` in `common.json`: "Your bonus from spare happiness is doubled." | New row `smallTheGoodYears` with `replaces`, `decks: []`. `percent: 50`. `rarity: uncommon`. |
| The Long Memory | No deck, IV rare to IV uncommon, Wildcard | Your scalers gain twice as much each time. (The text does not change.) | `theLongMemory` in `common.json`: the same text | Edit in place: `rarity: uncommon`. |
| The Palace Quarter | No deck, IV rare, Wildcard | The buildings in your capital yield 40% more. | `thePalaceQuarter` in `smallSet.json`: "The buildings in your capital yield twice as much." | Edit in place: `percent: 40`. |

### Cut Orders (9)

| Card | Deck, tier, rarity, type | Today | What to write |
|---|---|---|---|
| The Deposit Banks | Commerce, IV uncommon, Economic | Towns with a gold building gain +1 science for every 100 gold in your treasury. | `theDepositBanks` in `smallSet.json`. Set `retired: true` and remove `small`. |
| The Gold Florin | Commerce, IV rare, Economic | Your treasury counts as twice its size for your cards. | `theGoldFlorin` in `smallSet.json`. Set `retired: true` and remove `small`. |
| The Age of Improvement | Expansionist, IV rare, Wildcard | The bonuses your cards give to improved tiles are doubled. This includes Doctrines, wonders and great people. | `theAgeOfImprovement` in `expansionist.json`. Remove `small`. |
| The Varangian Guard | Dominion, IV rare, Military | Elite units may attack twice a turn. | `theVarangianGuard` in `dominion.json`. Remove `small`. |
| The Divine Proportion | Magisterial, IV rare, Wildcard | The bonuses your cards give great-person works are doubled. | `theDivineProportion` in `magisterial.json`. Remove `small`. |
| The Immortals | Magisterial, IV rare, Civic | The legacies of your great people count twice. | `theImmortals` in `magisterial.json`. Remove `small`. It becomes a Doctrine (below). |
| The Second Summons | Magisterial, IV rare, Wildcard | Your great people may act twice. | `theSecondSummons` in `magisterial.json`. Remove `small`. |
| The Charter of Liberties | No deck, IV rare, Wildcard | Your unique improvements pay twice their yields. | `theCharterOfLiberties` in `smallSet.json`. Set `retired: true` and remove `small`. |
| The Republic of Letters | Commerce and Scientific (shared), IV uncommon, Civic | Your trade routes to other empires pay +6 science and +3 culture. | `theRepublicOfLetters` in `smallSet.json`. Set `retired: true` and remove `small`. |

### Moved Orders (1)

| Card | Deck, tier, rarity, type | Text | What to write |
|---|---|---|---|
| The Nine Jewels | Magisterial to no deck, IV rare, Civic | On draft: gain two free great-person drafts. | New row `smallTheNineJewels` in `smallSet.json` with `decks: []`, the same `onDraft`, and `replaces: magisterialTheNineJewels`. Remove `small` from the old row. |

### New and changed Doctrines (6)

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Estado da Índia | Commerce, IV, Doctrine | A trade route establishes your trading post in each town it passes. For every three trading posts you hold, you may run one more trade route. | `theEstadoDaIndia` in `commerce.json`: "A trade route establishes your trading post in each town it passes. For every two trading posts you hold, you may run one more trade route." | Edit in place: `per: 3` on the `routeRider`. |
| The Trace Italienne | Scientific, IV, Doctrine | Your towns gain +10 defence. Your units gain +4 strength inside your borders. | `theTraceItalienne` in `scientific.json`: "Your towns gain +10 defence. Your units gain +4 strength inside your borders and lose 4 strength outside them." | Edit in place: remove the `combatLine` of -4. |
| The Pax Ottomana | Dominion, IV, Doctrine | While you are at war with nobody, towns you captured gain +50% to every yield. | none | New row `thePaxOttomana` in `dominion.json`. `conditionRule`, `when: atPeace`, `then: [percentYields, yield all, percent 50, scope captured]`. |
| The Mandate of Heaven | Devotion, IV, Doctrine | Gain +1% science and +1% culture for each point of spare happiness and each point of spare authority. | none | New row `theMandateOfHeaven` in `devotion.json`. Four `pays`: `where: empire`, `basis: count`, `percent: 1`, `stage: empire`. Two use `count: happinessSurplus` and two use `count: authoritySurplus`, each to science and to culture. Model: the live row of The Mandarinate, which Group 3 changes. |
| The Peace of Westphalia | Magisterial, IV, Doctrine | Your capital gains +2% to every yield for each envoy you have. | none | New row `thePeaceOfWestphalia` in `magisterial.json`. Six `pays`, one for each yield: `where: city`, `basis: count`, `count: envoys`, `percent: 2`, `stage: city`, `scope: capital`. No row pays a counted percentage of food today, so test the food line first. |
| The Immortals | Magisterial, IV, Doctrine | The legacies of your great people count twice. | none (the Order `theImmortals` has the same text) | New row in `magisterial.json`. Use the id `theImmortalsDoctrine`, because an Order already has `theImmortals`. `metaRule`, `rule: legaciesCountTwice`, `value: 2`. |

### Cut Doctrines (8)

| Card | Deck, tier, rarity, type | Today | What to write |
|---|---|---|---|
| The Opera del Duomo | Commerce, IV, Doctrine | Your gold buys 100% more Great Work points. | `theOperaDelDuomo` in `commerce.json`. Set `retired: true`. |
| The Two Capitals | Scientific, IV, Doctrine | Your largest town besides your capital also counts as your capital for your cards. Your other towns grow 25% more slowly. | `theTwoCapitals` in `scientific.json`. Set `retired: true`. |
| The Physiocrats | Expansionist, IV, Doctrine | Every improved tile gains +2 food, +2 production and +2 gold. | `thePhysiocrats` in `expansionist.json`. Set `retired: true`. |
| The Fortress Empire | Dominion, IV, Doctrine | Units gain +5 strength when fortified. Each city gains +5% science and production for each fortified military unit inside its borders, at most +30%. | `theFortressEmpire` in `dominion.json`. Set `retired: true`. |
| The Saint Peter's Indulgence | Devotion, IV, Doctrine | +1% to Great Work points sent by your towns per 150 faith you have spent. | `theSaintPetersIndulgence` in `devotion.json`. Set `retired: true`. |
| The Union of Lublin | Magisterial, IV, Doctrine | You also gain the abilities of the other two governments of your tier. | `theUnionOfLublin` in `magisterial.json`. Set `retired: true`. |
| The Kitabkhana | Magisterial, IV, Doctrine | Spending a great person grants 200 renown for each age you have reached. | `theKitabkhana` in `magisterial.json`. Set `retired: true`. |
| The Gobelins | Magisterial, IV, Doctrine | +10% to Great Work points sent by your towns per hex carrying a great person's work in your borders (at most +50%). | `theGobelins` in `magisterial.json`. Set `retired: true`. |

**Tests**
- Add `test/sim/tierFourStage1.test.ts` on the model of `tierThreeStage1.test.ts`: the pool totals, one payment for each kind of line, and the cut cards that must not be dealt.
- Test these first, because no live row uses the same mix: the food line of The Peace of Westphalia, The Lustrum at six and at seven towns, and The Marshalate when two generals act in one turn.
- Update the tests that pin a changed row: `smallSetCards.test.ts`, `smallDecks.test.ts`, `decks.test.ts`, `statecraftDocSync.test.ts`, `doctrineOffer.test.ts`, `growingOrders.test.ts`, `commissions.test.ts` and `test/sim/decks/*.test.ts`.

## Group 2. Limits on doublers (8 cards)

Build the new scope first. Add a `CityScope` `{test: "amongLargest", count: 4}` in `statecraftData.ts`, answer it in `cityScopeAdmits` (`evaluator.ts`), and print it in `describers.ts` as "your four largest towns". If two towns have the same size, the older one wins, as in `secondCapitalCity`. An empire with four towns or fewer has them all. The Landsturm and The Scourge of God (Group 4) use it too.

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Hall of Worthies | Scientific, IV uncommon, Civic | Science buildings yield twice as much in your four largest towns. | `theHallOfWorthies` in `smallSet.json`: "Your science buildings yield twice as much." | Edit in place. Add `scope: amongLargest 4` to the `buildingYieldPercent`. |
| The Water Boards | Expansionist, IV uncommon, Economic | Public works yield twice as much in your four largest towns. | `theWaterBoards` in `expansionist.json`: "Your public works yield twice as much." | New row `smallTheWaterBoards` with `replaces`. Add `scope: amongLargest 4`. |
| The Arte di Calimala | Commerce, IV rare to IV uncommon, Economic | Your gold buildings count twice for your cards in your four largest towns. | `theArteDiCalimala` in `smallSet.json`: "Your gold buildings count twice for your cards." | Edit in place. `goldBuildingsCountTwice` has no scope. Read a `scope` in `countsAsBuildings` (`evaluator.ts`), then add `amongLargest 4`. `rarity: uncommon`. |
| The Municipal Charters | Expansionist, IV rare, Civic | Your towns of 9 or fewer citizens count as two towns each for your cards. | `theMunicipalCharters` in `smallSet.json`: "Each of your towns counts as two towns for your cards." | Edit in place. `cardTownWeight` answers one number for the empire, and its callers multiply a finished total. Make it a weight for one town, with a `scope`, and add the weights in each caller: about eight places in `evaluator.ts`, and one in `commissions.ts`. Then `scope: populationAtMost 9` with `trueSize: true`, or the weight and The Lustrum read each other in a loop. |
| The Jubilee Year | Devotion, IV rare, Civic | Your rites pay three times in towns of 9 or fewer citizens. | `theJubileeYear` in `smallSet.json`: "Your rites pay twice." | Edit in place. `metaRule ritesCountTwice` has no scope. Add one, and read it in `buildCityLocalEffects` for the town in hand. Then `value: 3`, `scope: populationAtMost 9`. |
| The Ommegang | Magisterial and Devotion (shared), IV uncommon, Civic | Rites pay twice in celebrating towns. | none | New row `theOmmegang`. The same scope: `value: 2`, `scope: celebrating`. Build it with The Jubilee Year. |
| The Society of Arts | Scientific, IV uncommon, Economic | Buildings that your charters unlock yield twice as much. | none | New row `theSocietyOfArts`. Add `buildingFilter: charterUnlocked` to `buildingYieldPercent`, read in `buildingMatchesYieldPercent`. The filter exists for `productionBonus` (The Statute of Monopolies). `percent: 100`. |
| The Holy See | Devotion, IV, Doctrine | Your beliefs pay their yields twice. | none | New row `theHolySee` in `devotion.json`. `cardYieldAmplifier` can read only `followerBeliefs`. Add `reads: allBeliefs` for each belief of the player: pantheon, founder, enhancer and follower. `yield: all`, `percent: 100`. |

**Tests:** add `tierFourStage2.test.ts`. A town that grows past the fourth must gain the bonus, and the other must lose it in the same turn. Update `statecraft.test.ts`, `religion.test.ts`, `commissions.test.ts` and the tests of the counts that use towns.

## Group 3. Counts, facts, routes and prices (11 cards)

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Plantation Isles | Commerce, IV uncommon, Economic | Your capital gains +4% gold and +4% production for each copy you hold of the luxury you hold most of. | none | New row `thePlantationIsles`. Add a `CountKind` `mostHeldLuxuryCopies` beside `extraLuxuryCopies` in `countOf`. Then two `pays`: `where: city`, `percent: 4`, `stage: city`, `scope: capital`, to gold and to production. |
| The Annals of the School | Scientific, IV uncommon, Civic | +4 culture in your capital for each Symposium you have held this game. | none | New row `theAnnalsOfTheSchool`. The tally `projectHeld` starts when the card is seated (`recordScalingOccasion`, `draft.ts`), so it cannot pay for "this game". Save a count for each project on `Player`, raised in `announceProjectHeld` (`cities.ts`). Add a `CountKind` `projectsHeld` with a `project`. Then `pays`, `scope: capital`, to culture 4. |
| The Leipzig Fairs | Commerce, IV common, Economic | Your trade routes pay +1 gold for every two citizens of the town they go to. | none | New row `theLeipzigFairs`. `cardRouteYieldLines` asks a count of the town the route comes from. Add a count `destinationCitizens` that reads the town it goes to, as `techGap` does. Then `pays`, `where: route`, `per: 2`, gold 1. |
| The Condottieri | Commerce and Dominion (shared), IV uncommon, Economic | When a unit you have bought kills a unit, gain gold equal to ten times the strength of the dead unit. | none | New row `theCondottieri`. `windfallRider`, `occasion: kill`, grant gold 10, `fromOccasion: strength`. Add a filter `bought: true` that reads `Unit.bought` from the unit that killed (`facts.actor`). Model: `theRazzia`. |
| The Foreign Correspondents | Commerce and Scientific (shared), IV uncommon, Civic | +30% science toward a technology that an empire you trade with already knows. | none | New row `theForeignCorrespondents`. The learning alliance is the model: the last line of `explainTechCost` (`tech.ts`) reads +25% science as a lower remaining cost. Add a rule id `partnerTechScience` with `percent: 30`, read beside it. Add the two percentages before you divide. |
| The Mandarinate | Expansionist, IV, Doctrine | You have one more Wildcard chair for each town of 25 or more citizens. | `theMandarinate` in `expansionist.json`: "Each point of spare authority gives +1% science and culture." | Edit in place. `slotRider.count` knows only `wonders` and `alliances` (`cardExtraChairs`). Add `citiesAdmitted` with `admits: populationAtLeast 25`. `slot: wildcard`, `extra: 1`. Chairs that close must send their cards back, as they do for wonders. |
| The Marshals of the Empire | Dominion, IV, Doctrine | Your great generals' aura gives +4 more strength and reaches one hex further. | none | New row `theMarshalsOfTheEmpire` in `dominion.json`. `effectAmplifier`, `target: generalAura`, `amount: 4` exists. The range is the fixed `generalAuraRange` (2) in `combat.ts`. Add a card addition of 1 there, and in the forecast. |
| The Apostolic Camera | Devotion, IV, Doctrine | Your religion presses with twice the strength, and your missions take half as long to build. | `theApostolicCamera` in `devotion.json`: "Your follower beliefs also pay you in every foreign town that follows your religion." | Edit in place. `pressureRule` has no share for all pressure, and `missionOpenTurns` only subtracts. Add `pressurePercent: 100`, applied once where the pressure of a source is made (`religion.ts`, `missions.ts`). Add `missionOpenPercent: -50`, applied in `missionOpenTurns` after the subtraction. |
| The Grand Alliance | Magisterial, IV rare, Wildcard | Your alliances pay you twice. | none | New row `theGrandAlliance`. Add a rule id `alliancesPayTwice`. Read it in `allianceGain` (`alliancePay.ts`) for trade and culture, in `missionWage` for faith, and in `explainTechCost` for learning. |
| The Concert of Europe | Magisterial, IV, Doctrine | You also gain the patron bonus of every independent town whose patron is your ally. | none | New row `theConcertOfEurope` in `magisterial.json`. Add a rule id `alliesPatronBonuses`. The last block of `buildLiveEffects` adds the patron bonus of each town in `patronages(state, playerId)`. Add the towns of each ally there. Find the rule in the list built so far, as `firstEnvoyCountsTwice` does, so that nothing loops. |
| The High Towns | Expansionist, IV, Doctrine | Your towns may work mountains. Each mountain pays the yields of a manufactory. | `theHighTowns` in `expansionist.json`: "Your towns may work mountains. Mountains gain +4 production, and each gives +1 production to the hexes beside it." | Edit in place. Keep `workMountains`. Add a rule id `mountainsAreManufactories`: a mountain pays the yields of the `manufactory` row, with its two technology upgrades (+4 to +8 production), and the test `improvement manufactory` admits it. Price it as a labelled line in `yields/hex.ts`. Update `docs/yields.md`. |

**Tests:** add `tierFourStage3.test.ts`. Two allies who both hold The Concert of Europe must not loop. Update `tech.test.ts`, `trade.test.ts`, `pacts.test.ts`, `patronage.test.ts`, `religion.test.ts`, `greatPeople.test.ts`, `typedChairs.test.ts` and `yieldsDocSync.test.ts`.

## Group 4. Moments and gifts (9 cards)

This group needs the scope of Group 2.

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Court of Rudolf II | Scientific, IV, Doctrine | When you complete a technology, every town that works an Academy celebrates a Symposium. | `theCourtOfRudolf` in `scientific.json`: "Your capital gains production equal to 10% of your empire's science." | Edit in place. Add a rule id `techStartsSymposium`. When a technology completes, call `stampProjectEffect(state, town, "symposium")` for each town with the scope `workingImprovement academy`. No science is paid. |
| The Registan | Scientific, IV rare, Civic | When you complete a technology, your towns with a wonder of the fourth age finish what they are working on, wonders excluded. | none | New row `theRegistan`. Add a grant `completeQueues` with a `scope` to `windfallRider` on `occasion: tech`. The on-draft grant of The Great Raising has the code (`planDraftCompletion`, then `settleProductionWindfall`). Add an `age` to the scope `hasWonder`. Pay after the research settles. |
| The Academy of Secrets | Magisterial and Scientific (shared), IV uncommon, Civic | A Festival that a town finishes also counts as a Symposium, and a Symposium as a Festival. The town gains the pay of both. | none | New row `theAcademyOfSecrets`. Add a rule id `festivalsAndSymposiums`. In `completeProject` (`cities.ts`), also stamp the effect, bank the burst, pay the renown and call `announceProjectHeld` for the other project. Do it in one step, so that the second does not call the first. |
| The Welser House | Commerce, IV, Doctrine | Each time you have spent 5,000 gold, gain a great merchant. | none | New row `theWelserHouse` in `commerce.json`. The count `goldSpent` exists. The repeated threshold does not. Save the figure on the day of the Doctrine and the number of merchants paid. Check in `spendGold` after the purchase is complete, and pay through `grantOrQueueGreatPersonOffer` with `family: merchant`. |
| The Inward Roads | Expansionist, IV, Doctrine | When your capital finishes a building, every connected town of 9 or fewer citizens gains that building. | `theInwardRoads` in `expansionist.json`: "Connected towns gain +20% science and culture." | Edit in place. Add a rule id `capitalSharesBuildings`. When the capital finishes a building, call `addBuilding` for each town that is connected, has 9 or fewer citizens and lacks it. Skip wonders, empire buildings and the Great Work. Then re-seat each town (`refreshCityDerived`). |
| The Devshirme | Dominion, IV, Doctrine | When you capture a town of 12 or more citizens, gain a random card from the decks of the empire that held it. | none | New row `theDevshirme` in `dominion.json`. `windfallRider`, `occasion: capture`, with a floor of 12 citizens. Add a grant `cardFromFormerOwner`. Model: `drawForeignCard` (`draft.ts`), with the bag of the two decks of that empire. Then `addToCollection` and `settleCardTaken`. |
| The Landsturm | Dominion, IV, Doctrine | Every eight turns, gain a melee unit in each of your four largest towns. They cost no upkeep. | `theLandsturm` in `dominion.json`: "When a war begins, each city of five or more citizens raises a melee unit, at most once every twenty turns. It costs no upkeep. Melee units gain +3 strength, doubled beside a great general." | Edit in place. The effect `periodic` pays yields only. Add a grant of a unit (`bestMelee`) with `toEveryTown: amongLargest 4`, paid through `raiseFreeUnit`. `everyTurns: 8`. A Doctrine uses the clock of the world, so no new saved field is needed. Remove the `combatLine` rows. |
| The Scourge of God | Dominion, IV, Doctrine | Units that have pillaged in the last five turns gain +3 strength. Pillaging gives your four largest towns +50% production for five turns, which does not stack. | `theScourgeOfGod` in `dominion.json`: "Units that have pillaged in the last five turns gain +6 strength. Pillaging gives your capital +100% production for five turns, which does not stack." | Edit in place, after Group 2. `amount: 3` on the unit. `percent: 50` and `scope: amongLargest 4` on the towns. |
| Commission: The Guarantor Powers | Magisterial, IV common, Wildcard | Goal: gain six envoys. Reward: when an empire declares war on you, each independent town you are the patron of sends you two melee units. They cost no upkeep. | none | New row `theGuarantorPowers`. Add a `CommissionFigure` `envoys` (goal `reached`, 6). Add `whenDefending: true` to `windfallRider` on `declareWar`; `diplomacy.ts` already passes `warDefender`. Add a unit count of two for each patron town. Raise them in the capital with `free: true`. |

**Tests:** add `tierFourStage4.test.ts`. Test The Registan with a Symposium in the queue, and The Academy of Secrets with The Crowned Poets. Update `cityProjects.test.ts`, `war.test.ts`, `commissions.test.ts` and `state.test.ts`.

## Group 5. War and movement (4 cards)

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Commissariat | Dominion, IV common, Military | Your units heal 5 more each turn, even when they move or attack. | none | New row `theCommissariat`. `explainUnitHeal` (`healing.ts`) pays card healing only to a unit that rested. Add a `unitStat` `heal` with `always: true`, `amount: 5`, read outside the test `unitHealRefusal`. The rite sources there are the model. |
| The Pré Carré | Expansionist, IV common, Military | Enemy units that end a turn inside your borders take 5 damage. | none | New row `thePreCarre`. Add a rule id `bordersWound` with `value: 5` and a step in `turn.ts` beside `runWallGuns`, before healing. Walk `state.units` in order. Use the kill path of `runWallGuns`. Report the hits for the turn card. |
| The Grenzers | Dominion and Expansionist (shared), IV uncommon, Military | Every hex inside your borders counts as a road for your units. | none | New row `theGrenzers`. `stepCost` and `cheapestStepCostFor` (`pathfind.ts`) read `Tile.road`. Add the own ground to `MoveProfile`, as `slowGroundFor` does for The Border Marches. A step is a road step if each of its two hexes has a road or is yours. Roads on the map and their upkeep do not change. |
| The Excommunications | Devotion, IV uncommon, Civic | While an empire is at war with you, its towns that follow your religion make half as much production. | none | New row `theExcommunications`. Add a rule id `faithfulEnemiesSlow` with `percent: -50`. Read it in `cityYieldPercents` (`yields/town.ts`), as a labelled production line of the enemy town. Model: `cardOpusSiegeBy`. Update `docs/yields.md`. |

**Tests:** add `tierFourStage5.test.ts`. The path, the movement highlight and the walk must agree for The Grenzers. Update `homeHealing.test.ts`, `pathfind.test.ts`, `movement.test.ts`, `yieldsDocSync.test.ts` and `yieldOrder.test.ts`.

## Group 6. Waits for a decision (3 cards)

| Card | Deck, tier, rarity, type | Text | Today | What to write |
|---|---|---|---|---|
| The Estates General | Magisterial, IV, Doctrine | Take two cards from each Order hand. | none | New row `theEstatesGeneral` in `magisterial.json`. Add a rule id `picksPerHand` with `value: 2`. `settleOrderChoice` (`draft.ts`) deletes the hand after one pick. Keep it, remove the chosen card, and save the picks left on the offer. `tierPicks` rises when the hand is bought, so the price rises once already. The draft screen must say "Take one more". Decision 1. |
| The Commendams | Devotion, IV, Doctrine | You may buy with faith anything that you may buy with gold. | none | New row `theCommendams` in `devotion.json`. These rules exist: `faithBuysUnits`, `faithBuysBuildings`, `faithBuysHexes`. Projects, trade routes, technologies and rerolls have only a gold path or a card of their own. Each needs a faith price, a command field and a button. Decision 2. |
| The House of Salomon | Scientific, IV, Doctrine | Unlocks three wonders that only you can build: The Athanor of Prague, The Gallery of Inventors and The Deep Caves. | none | New row `theHouseOfSalomon` in `scientific.json`. `unlocksBuilding` exists, for three new rows in `data/buildings.json` with `unlockedByCard`. The wonders are listed below. Each needs art in `flair.html`. Decision 3. |

The three wonders of The House of Salomon:

| Wonder | Text | What is missing |
|---|---|---|
| The Athanor of Prague | Great Work points that this city makes from science count twice. Grants a bead. | A `greatWorkBonus` for one town and for points made from science. Read how other wonders grant a bead. |
| The Gallery of Inventors | On completion: gain 300 culture for each great scholar you have gained this game. | A completion grant with a count. The count `greatPeopleGained` with `family: scholar` exists. |
| The Deep Caves | This city gains gold equal to the science of its Academies. | A town line that sums the science of its worked Academy hexes and pays it as gold. The hex line of The Book of Ingenious Devices is the nearest code. |

The spec does not give their cost, technology or site. Use the size of the other wonders of the fourth age.

**Tests:** add `tierFourStage6.test.ts`. Update `offers.test.ts`, `purchase.test.ts`, `wonders.test.ts` and the draft screen tests.

After the last group, the orchestrator records the test games again, refreshes `cardTextSnapshot.test.ts` and runs the full check.

## Readings

Each text can be read in two ways. The first reading is the recommended one. The user can change any of them after a playtest.

**Commerce**
- *The Auction Rooms*, "bought": with gold or with faith, as the count reads it today. The other way: gold only.
- *The Factors*: posts in your own towns count too. The other way: only towns abroad.
- *The Sinews of War*: it reads the treasury at the moment of the blow, in whole steps of 1,000. All military units gain it.
- *The Plantation Isles*: copies that you own or import, as the other copy counts read them. If two luxuries are equal, they give the same number.
- *The Leipzig Fairs*: domestic routes count too. Round down for each route.
- *The Arte di Calimala*: it doubles the count of gold buildings in those towns, not the buildings' own yields.
- *The World's Fair*, "trade with": the goal keeps its figure today, `dealPartners`.
- *The Welser House*: gold spent from the day you take the Doctrine. 15,000 spent at once gives three merchants. The other way: gold spent in the whole game, which would pay several merchants on the first day.

**Scientific**
- *The Annals of the School*: every Symposium since the start of the game, also before you drafted the card. A great scholar's act counts once for each town, as in The Proceedings. The other way: count only while the card is seated. That is data only, but the text must then change.
- *The Endowed Chairs*: with The Mustansiriya, each extra copy counts.
- *The Balloon Corps*: all units, civilians and ships too.
- *The Learned Journals*, *The Joint-Stock Houses* and *The Hall of Worthies*: the two new cards count buildings of the category. The Hall keeps its live test, which is a building that supplies science.
- *The Maragha Observatory*: an Academy of any owner beside yours counts. "Three times" covers the whole hex, terrain and card bonuses included.
- *The Society of Arts*: buildings that a charter card or its technology unlocks, in every town. Their own yields only.
- *The Registan*: a wonder of the fourth age is one whose technology is in age IV. Each technology finishes one item for each town. A unit needs a free hex. A Symposium finished this way pays its science, which can finish the next technology. The chain ends when the science is too little or the queue is empty.
- *The Court of Rudolf II*: the ten-turn effect only (the spec says so). It is not a Symposium held, so The Annals of the School does not count it. "Works an Academy" means that a citizen works it.
- *The Foreign Correspondents*: "trade with" means a trade route or a live deal (`tradingPartnerSeats`). With a learning alliance, +30% and +25% add to +55%.

**Expansionist**
- *The Lustrum*: "six or fewer towns" uses the count of towns for cards (`cityCountAtMost` does this today). So with The Municipal Charters, four small towns count as eight, and The Lustrum stops. The user wants the two builds to exclude each other.
- *The Municipal Charters*: 9 or fewer real citizens. Only counts of your own towns change.
- *The Great Theatres* and every other text with a number of citizens: with The Lustrum, a town of 6 counts as 12 (`populationAtLeast` reads the size for cards today). *Your four largest towns* does not change, because all towns double.
- *The Pré Carré*: units at war with you and barbarians, on a hex you own, at the end of the turn. It may kill, and a kill pays kill rewards, as for The Wall Guns.
- *The High Towns*: every worked mountain in your borders. Your cards for manufactories pay it. The Cathedral Lodges ("Manufactories and the hexes beside them pay twice their yields.") then pays the mountains and the hexes beside them. One Doctrine draft can give you both, so watch it.
- *The Inward Roads*: a building that the capital buys also counts as finished. The town must still meet the building's site rule. No completion rewards are paid in the small towns.
- *The Mandarinate*: with The Lustrum, a town of 13 counts as 26 and opens a chair. The other way: 25 real citizens (`trueSize: true`). If a town falls below 25, the chair closes and its card goes back to your collection.

**Dominion**
- *The Governors* and *The Pax Ottomana*: a town you captured and still hold.
- *The Pax Ottomana*, "at war with nobody": a war with an independent town also ends the bonus.
- *The Marshalate*: a second act starts the three turns again. It does not add another +4. "Acts" does not include building a citadel.
- *The Huscarls*: it doubles bonuses that count each unit in the garrison. It does not double "garrisoned towns gain", such as Commission: The Last Rampart. If the shorter text misleads, add a note.
- *The Commissariat*: a unit that rested also heals 5 more (the spec says so).
- *The Condottieri*: the unit must be yours by purchase. A captured unit does not count.
- *The Devshirme*: a random card of your present tier, from either deck of the former owner, that you do not hold. Use the rarity odds. Citizens are counted before the capture. Barbarians and independent towns have no decks and give nothing.
- *The Landsturm*: the best melee unit you can build. If there is no free hex, that town gives nothing.
- *The Marshals of the Empire*: +4 to the aura, and a range of 3 in place of 2.

**Devotion**
- *The Jubilee Year* and *The Ommegang*: in one town, the larger figure wins. They do not multiply to six times.
- *The Holy See*: every belief of yours, pantheon included, wherever it pays you. Its +100% adds to The Doctors of the Church (+100%), so follower beliefs pay three times and not four. Only yields double.
- *The Apostolic Camera*: all pressure from your holy site, towns, routes and missions. It doubles the total once. Missions take half of what is left after other cards, rounded up, and at least one turn. Missions already on their way do not change.
- *The Mandate of Heaven*: points below zero cost nothing.
- *The Reductions*: independent towns count as foreign towns.
- *The Excommunications*: the town follows your religion by majority. Its line shows the reason to its owner.
- *The Chantry Endowments*: rites and faith rerolls are not purchases, as for the Tier III cards. Units, buildings, hexes, great people and Great Work points are. Today a belief hand that you pay for with faith also counts (`openFaithLadder` calls `buyWithFaith`). Keep that.

**Magisterial, shared and no deck**
- *The Crown of Cities*: a wonder that is also a culture building counts once.
- *The Grand Alliance*: gold, culture, mission pay and learning double (+25% science becomes +50%). A defence alliance pays nothing, so it does not change.
- *The Guarantor Powers*: "gain six envoys" means that you have six at one time. Envoys are worked out from quests, posts and religion, and the game does not record when you gained them. A player of the court may fulfil it on the first turn. The other way: count from the draft, which needs a new saved figure.
- *The Guarantor Powers*, reward: the units come to your capital. It pays once for each declaration. A call to help an ally is not a declaration on you.
- *The Peace of Westphalia*: envoys in every town, and the extra envoy of The Proxenoi counts.
- *The Concert of Europe*: any kind of alliance. If you and your ally both hold it, neither gains the other's borrowed bonuses.
- *The Immortals*: the same as the Order today. A lost legacy counts for nothing.
- *The Academy of Secrets*: only projects that a town finishes. A great person's act does not count.
- *The Grenzers*: land hexes you own, for your units only.

The readings of the Tier III cards in `docs/flags.md` carry over: a kill by a shot from a town pays kill rewards, and a free unit costs no upkeep.

## Power: cards far from the target

The user's target for Tier IV is about 200 yields a turn (100 for a common, 180 for an uncommon, 300 for a rare). The sizes of empires below are assumptions, not measurements. Yields of every kind are added together.

| Card | Assumption | Sum |
|---|---|---|
| The Scorched Earth (common) | five hexes a turn with The Akinji ("Your units pillage every enemy hex they enter, at no cost in movement.") | 200 × 5 = 1,000 in each such turn |
| The Endowed Chairs (common) with The Mustansiriya | eight empire buildings in each of five towns | 16 × 40 = 640. Without The Mustansiriya: 16 × 8 = 128 |
| The Peace of Westphalia (Doctrine) | 20 envoys, a capital of 1,500 yields | +40% = 600 |
| The Bishops' Granges (common) | 20 buildings bought with faith | 16 × 20 = 320 |
| The Learned Journals (common) | five science buildings in each of ten towns | 6 × 50 = 300 |
| The Joint-Stock Houses (common) | four gold buildings in each of ten towns | 6 × 40 = 240 |
| The Fortress Academies (common) | three defensive buildings in each of ten towns | 8 × 30 = 240 |
| The Improved Estates (common) | 20 worked unique improvements | 12 × 20 = 240 |
| The Palace of Audiences (common) | five allies, one for each kind of alliance | 40 × 5 = 200 |

- The first four are far above the target. Build the printed numbers and watch them in a playtest. If one is too strong, lower The Bishops' Granges to +5 and +5, and The Learned Journals to +4.
- Near the target, for a rare or an uncommon: The Great Commission, 12 × 15 towns = 180. The Grand Army, 18 × 10 towns = 180 (the user approved +9 and +9).
- Watch The Joint-Stock Houses with The Arte di Calimala: gold buildings in the four largest towns pay +12 production each.

## Saved state and replays

- `SCHEMA_VERSION` is 302. Raise it **once** for the whole build and add one line to the changelog in `src/sim/state.ts`. Data changes alone alter every replay.
- **New saved fields:**
  - the number of times each project was held, on `Player` (The Annals of the School);
  - the gold spent on the day of the Doctrine, and the merchants paid (The Welser House);
  - the picks left in an open hand (The Estates General).
- **New random draw from `state.rng`:** The Devshirme. Draw only when the Doctrine is held and a card is left to draw.
- **No new command type** for Groups 1 to 5. The Commendams may need a `currency` field on the commands for projects, trade routes and technologies.

## Bots

- **No bot work is expected for Group 1.** Bots price its shapes today.
- **Groups 2 to 5:** the switches in `src/ai/value.ts` are exhaustive, so typecheck names each new rule id, count, scope and grant without a price. A plain estimate is enough.
- Four cards also change what a bot should do:
  - The Estates General: the bot must pick again while the hand is open, or its turn stops;
  - The Commendams: the purchase planner must compare two stores;
  - The Pré Carré: a bot should not leave weak units on your land;
  - The House of Salomon: the bot must want the three wonders.
- Put a new number for a price in `data/ai.json`, with its limits in `data/ai.bounds.json`.

## Where the spec is wrong about the code

- **Marked new, but today's code does it (12):** The Mission Colleges, The Palace of Audiences, The Town Embassies, The Carnival, The Glebe Lands, The Maragha Observatory, The Lustrum, The Prince-Bishops, The Marshalate, The Mandate of Heaven, The Pax Ottomana and The Peace of Westphalia.
- **Marked existing, but the code does only a part (3):** The Commendams, the food of The Factors, and the production of The Bishops' Granges.
- **The Immortals:** the new Doctrine and the cut Order have the same name, so the Doctrine needs another id.
- **The status line** at the top of the spec still calls Tiers III and IV a proposal. Section 11 says that they are reviewed.
- A search of `docs/flags.md` for each card name found no later ruling that changes a Tier IV card.

## Keep: no work

**Orders (12)**

- Commerce: The Double Entry (`theDoubleEntry`), The Money Lenders (`theMoneyLenders`).
- Scientific: The Great Catalogue (`theGreatCatalogue`), Commission: The Sum of Knowledge (`theSumOfKnowledge`).
- Expansionist: The Domesday Survey (`theDomesdaySurvey`).
- Dominion: Commission: The Grand Campaign (`dominionTheGrandCampaign`), The Companion Cavalry (`dominionTheCompanionCavalry`), Vae Victis (`vaeVictis`).
- Devotion: The Year of Release (`theYearOfRelease`).
- Magisterial: The Privy Council (`thePrivyCouncil`).
- No deck: The Great Raising (`theGreatRaising`), The Twice-Told Charter (`theTwiceToldCharter`).

**Doctrines (7):** The Longitude Prize (`theLongitudePrize`), The Haciendas (`theHaciendas`), The Sea Ban (`theSeaBan`), The Hydraulic Empire (`theHydraulicEmpire`), The Cathedral Lodges (`theCathedralLodges`), The Two Sanctuaries (`theTwoSanctuaries`), The Escorial (`theEscorial`).

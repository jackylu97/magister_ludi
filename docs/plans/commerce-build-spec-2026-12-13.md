# Commerce: the build spec

Date: 2026-12-13. This file is the spec for the Commerce build. It holds final decisions only. The rulings behind it are in `docs/flags.md`, the five Commerce sections dated 2026-12-07 and 2026-12-13.

- A script made every list here from `data/decks/*.json`. Each "Today" text and each id is the data's.
- Read `CLAUDE.md` first. Its rules apply to this build: every card effect goes through `src/sim/statecraft/evaluator.ts`, a new shape is declared in `src/sim/statecraftData.ts`, a describer in `statecraft/describers.ts` prints the words, and a number lives in `data/`.
- A row's `text` must equal the text in this file. The deck sheet `docs/decks/commerce.md` and its sync test (`test/sim/decks/`) change with the data.
- **"Expected shape" is a reading of the vocabulary, not a tested design.** Where it says "to confirm", check the type before you write the row. If a card does not fit, add the smallest shape. Do not bend the text.

## 1. Base rules and interface items

### Rules

| # | Item | The rule | Where |
|---|---|---|---|
| R1 | Time to establish a trading post | A post is established after 10 turns, or after the number of turns the caravan needs to pave the road to the town, whichever is longer. Today it is a flat 20 turns. | `rules.trade.postEstablishTurns` in `data/rules.json`; `cityHoldsPost` in `src/sim/routes.ts`; `openPost` in `src/sim/trade.ts` |
| R2 | Base pay of a post | Each established post that pays gives its owner +1 gold a turn, plus 50% of what a city connection between the route's two towns would pay. The post stops paying in a war with the town's owner or under a blockade, as today (`cityPostPays`). | A fifth line in `explainEmpireGold` (`src/sim/empireGold.ts`). The two figures go in `data/rules.json`. |
| R3 | A notice for a new post | When a post is established, the owner gets a notice with the town's name. | `runPostEstablishments` in `src/sim/trade.ts` reports it; the toasts show it |
| R4 | The Harbour is a gold building | The Harbour's `category` changes from `food` to `gold`. Accepted side effect: the belief The Alms Box ("A town that follows may buy food and production buildings with faith.") no longer sells a Harbour. | `data/buildings.json` |
| R5 | A rite paid in gold | A rite's row may name gold as its bank. The last clause of the rite gate then compares the price with the treasury, and the rite spends gold. The price follows the age, as a faith rite's does. A town still keeps one rite at a time. The player starts it where rites start today. | `riteGate` and `performRiteAt` in `src/sim/religion.ts`; `RiteDef` in `src/sim/religionData.ts`; `data/religion.json` |
| R6 | Counts as coastal | The Port Roads widens "coastal" for Orders and Doctrines only. A town counts if it has a city connection to the capital and that road network holds a coastal town. It gives no Harbour, Lighthouse, ship or sea route. | See shape S10 |
| R7 | Loaned luxuries | A luxury that The Capitulations lends counts as loaned. It cannot be lent in a deal. | `lendableCopies` in `src/sim/cities.ts` |
| R8 | Two building rows | **Wharf:** category gold, opened by the charter The Cinque Ports, bought with gold only, needs a Harbour in the town, +2 gold, room for one more trade route (`routeSlots: 1`). **Fondaco:** category gold, opened by the charter The Fondaco, bought with gold only, +2 gold, and the trading post in its town pays twice (shape S2). The Plantation House row is the model (`unlockedByCard`, `purchaseOnly`). Each row has a `size`, not a cost. | `data/buildings.json` |
| R9 | The salt pan | A new improvement, opened by the charter The Salt Pans. A worker builds it on flat land beside a water hex, one in each coastal town. It gives +2 food, and +2 gold for each water hex beside it. It needs a drawn prop, and the prop joins the flair gallery. | `data/improvements.json`, `src/render3d/`, `src/flairGallery/` |
| R10 | The Arte di Calimala and Markets | The card doubles every count of buildings of the gold category, and a count of one named gold building, such as the Market. It does not change a goal, or a test of "has one". | Shape S4 |

### Interface

| # | Item | What it shows | Where |
|---|---|---|---|
| U1 | The post on the map | A post shows as an element over its town. The hover on a town says if it has a post, or the turns until it gets one, and the gold the post supplies. | `CityLook` in `src/render3d/cities3d.ts`; the flair gallery |
| U2 | Bought buildings | A building bought with gold or faith carries a mark in the city panel. The sim records it already (`City.buildingBanks`). | `src/ui/cityPanel.ts` |
| U3 | The goods list | In the Caravans screen, one row for each luxury: copies held, lent and borrowed, the town that works each copy, and the empires that hold it. A mark for a luxury that only you hold. | `src/ui/tradeScreen.ts`; a reading in `src/sim/readings.ts` |
| U4 | The reserve line | The hover on the gold chip lists what each seated card pays at the present treasury, and the next figure at which a card pays more. | The gold chip's hover |
| U5 | A tab for active deals | The Caravans screen shows active deals in a tab of their own. The chart draws no lines for them. | `src/ui/tradeScreen.ts` |

## 2. Cards to retire

Set `retired: true` on each row. Keep the row, so that saves load. All are in `data/decks/commerce.json`.

| Card | Id | Band | Text |
|---|---|---|---|
| **The Provision Trade** | `theProvisionTrade` | 0 | Improved bonus resources gain +1 food and +1 production. |
| **The Potters' Quarter** | `thePottersQuarter` | 0 | The hexes beside your capital gain +1 production and +1 science. |
| **The Mineral Trade** | `theMineralTrade` | 0 | Mines and quarries gain +2 gold. |
| **Travellers' Letters** | `travellersLetters` | 0 | Your capital gains +2 science and +2 culture for each empire you have met. |
| **The Grain Banks** | `theGrainBanks` | 1 | When a town with a Granary grows, gain 15 gold. |
| **Financed Industry** | `financedIndustry` | 1 | Towns gain production equal to 20% of their gold. |
| **The Strongbox** | `theStrongbox` | 1 | Gains +1 science and +1 culture each time you buy something with gold or faith, up to +15. |
| **The Staple Right** | `theStapleRight` | 1 | Gain +4 gold and +3 culture for each luxury you hold two or more copies of. |
| **The Factors' Houses** | `theFactorsHouses` | 2 | Each town holding your trading post, at home or abroad, gives you +2 gold and +4 culture. |
| **The Home Market** | `theHomeMarket` | 2 | Towns that receive two domestic routes gain +30% food and production. |
| **The Bonded Warehouses** | `theBondedWarehouses` | 2 | Hexes on or beside a customs house gain +2 production and +2 gold. |
| **Corner the Market** | `cornerTheMarket` | 2 | Goal: hold three copies of one luxury. Reward: +2 happiness for each different luxury you hold. |
| **Commission: The Stipendium** | `theStipendium` | 3 | Goal: make 200 gold each turn. Reward: your units gain +1 strength for every 75 gold you make each turn, at most +8. |
| **The Chartered Metropolis** | `theCharteredMetropolis` | 3 | Towns that send three trade routes gain +50% food, production and culture. |
| **The World's Exchange** | `theWorldsExchange` | 4 | +20% to Great Work points sent by your towns per empire you trade with. |

15 rows.

## 3. Cards to change

"E" in the shape column means shapes that exist. "S" and a number names a new shape in section 6.

| Card | Id | Band | Today | Now | Shape | Expected shape |
|---|---|---|---|---|---|---|
| **Market Day** | `marketDay` | 0 | Your capital gains +1 gold for every citizen. | Towns with a Market may hold a market day, a rite paid in gold: for ten turns the town gains +1 gold for every citizen. | S7 | A rite paid in gold, open in a town with a Market: for ten turns `pays` +1 gold for each citizen of the town. The Rite of Plenty has the same effect row. |
| **Salt Tithes** | `commerceSaltTithes` | 0 | +3 gold for each different luxury you have improved. | Improving a luxury hex grants its town +3 gold and +3 culture for 20 turns. Stacks. | S6 | `windfallRider`, occasion `improvementBuilt`, `on` a luxury hex, grant `timed` 20 turns: +3 gold and +3 culture in the hex's town. |
| **The Emporia** | `theEmporia` | 0 | Improved luxury hexes gain +1 food and +1 production. | Improved luxury hexes gain +2 food. | E | The `pays` line at `where: 'hex'` as today, with `food: 2` and no production. |
| **The Nest Egg** | `theNestEgg` | 0 | Your capital gains +1 culture for every 4 gold you make each turn. | Your capital gains +1 culture for every 40 gold in your treasury. | E | `pays`, `where: 'capital'`, `basis: 'count'`, `count: 'bankedGold'`, `per: 40`, culture 1. The Money Lenders is the model. |
| **The Periplus** | `thePeriplus` | 0 | Coastal towns gain +1 science and +1 culture. | Your capital gains +1 science and +1 culture for every 150 hexes you have revealed. | E | Two `pays` lines at `where: 'capital'`, `count: 'revealedTiles'`, `per: 150`. |
| **The Estate Lands** | `theEstateLands` | 1 | Hexes beside an improved luxury gain +1 food and +1 gold. | Improving a luxury hex claims the unowned hexes beside it. | E | `windfallRider`, occasion `improvementBuilt`, `on` an improved luxury hex, grant `claimBeside`. The Landmark Bounds is the model. |
| **The Garum Works** | `theGarumWorks` | 1 | +1 happiness for each fishing boat in your borders. | +1 happiness for each fishing boat in your borders, and +3 gold in each town that works three or more. | E | Today's happiness line, and a `pays` line at `where: 'city'`, `gold: 3`, scope `workingImprovement` for fishing boats with `atLeast: 3`. |
| **The Salt Pans** | `theSaltPans` | 1 | Water hexes gain +1 food and +1 production in towns with a Lighthouse. | Workers may build one salt pan in each coastal town, on flat land beside the sea: +2 food, and +2 gold for each water hex beside it. | S14 | A charter that opens the salt pan. See base rule R9. |
| **Houses of Account** | `housesOfAccount` | 2 | Gold buildings provide +2 renown. | Establishing a trading post grants 40 renown toward great merchants. | E | `windfallRider`, occasion `postEstablished`, grant `renown: 40`, `renownFamily: 'merchant'`. |
| **Private Patronage** | `privatePatronage` | 2 | Towns gain +25% gold. | Purchasing a building grants +3 gold and +3 science in that city for 10 turns. Stacks. | S6 | `windfallRider`, occasion `purchase`, `anyBuilding`, grant `timed` 10 turns: +3 gold and +3 science in the buying town. |
| **The Capitulations** | `theCapitulations` | 2 | Each foreign town with your trading post lends you a luxury you lack. | Each foreign town with your trading post lends you a luxury you lack. You cannot lend these luxuries in a deal. | E | The rule `postsLendLuxuries` stays. `band` becomes 2. See base rule R7 for the loaned copies. |
| **The Common Road** | `theCommonRoad` | 2 | Your foreign routes give +3 gold, +3 science and +3 culture. | Establishing a trading post grants science and culture equal to four turns of your gold income. | E | `windfallRider`, occasion `postEstablished`, two grants (science, culture), `amount: 4`, `fromRate: 'goldPerTurn'`. The Doctorate is the model. |
| **The Exchange** | `theExchange` | 2 | +5% science and culture for each empire you trade with. | +5% science and culture for each other empire that holds one of your trading posts. | S1 | Two `pays` lines as today, with the new count of empires that hold your post in place of `dealPartners`. |
| **The Spice Exchange** | `theSpiceExchange` | 2 | Every city gains +2% science and +2% culture for each different luxury you hold. | Every city gains +2% science and +2% culture for each different luxury you hold, doubled for each luxury that only you hold. | E | Today's two lines on `uniqueLuxuries`, and two more of +2% on `monopolyLuxuries`. A luxury that only you hold then gives 4%. |
| **The Tiraz** | `theTiraz` | 2 | Every town gains +1 production for each different luxury you hold. | Goal: hold five different luxuries. Reward: every town gains +1 production for each different luxury you hold. | S8 | A commission. Goal: the new figure for different luxuries, `count: 5`. Reward: `lasting`, today's `pays` line. |
| **The Treaty Ports** | `theTreatyPorts` | 2 | +8% production for each empire you trade with, at most +40%. | Your towns that send a trade route to another empire gain +25% production. | E | `percentYields`, production, 25, scope `routeEndsHere` with `direction: 'departing'`, `crossing: 'international'`. No `max`. |
| **The Cloth Halls** | `theClothHalls` | 3 | Gold buildings provide +3 production. | Purchased buildings give +1 science and +1 culture. | E | Two `pays` lines at `where: 'city'`, `count: 'buildingsBought'`, `within: 'city'`, science 1 and culture 1. |
| **The Free Ports** | `theFreePorts` | 3 | Towns with a Harbour gain +20% production and culture. | Your trading posts give 50% more yields, doubled in coastal towns. | S2 | +50% for every post, and +50% more for a post in a town the `coastal` test admits. |

18 rows. The Tiraz becomes a commission and The Salt Pans becomes a charter. The rest stay Orders.

## 4. Cards to move

| Card | Id | From | To |
|---|---|---|---|
| **The Capitulations** (its text also changes, section 3) | `theCapitulations` | band 3 | band 2 |
| **The Bastides** (new) | new | band 2 in the design | band 1 |
| **The Deposit Banks** (new) | new | band 3 in the design | band 4 |
| **The Campaign Chest** (new) | new | band 3 in the design | band 4 |
| **The Most Favoured Nation** (new) | new | band 3 in the design | band 4 |

Section 5 gives the three new cards their final bands, so only The Capitulations is a change to a data row.

## 5. New cards

All go in `data/decks/commerce.json` as Commerce's own rows. Choose each id in the file's style.

| Card | Band | Rarity | Kind | Chair | Text | Shape | Expected shape |
|---|---|---|---|---|---|---|---|
| **The Amber Road** | 0 | common | Order | Economic | Claiming a discovery grants 30 gold and 15 culture. | E | `windfallRider`, occasion `discovery`, grants of 30 gold and 15 culture. |
| **The Proxenoi** | 0 | common | Order | Economic | Meeting an empire grants 40 gold and 20 culture. | S9 | `windfallRider` on the new occasion, grants of 40 gold and 20 culture. |
| **The Aerarium** | 1 | common | Order | Civic | +2 happiness, doubled while your treasury holds 300 gold or more. | E | `pays` at `where: 'empire'`, happiness 2, and a second line with `count: 'bankedGold'`, `per: 300`, `max: 1`, happiness 2. |
| **The Bastides** | 1 | uncommon | Order | Economic | Towns you found start with a Market. | E | `foundingRider`, `building: 'market'`. The Founders' Stores is the model. |
| **The Mercers' Company** | 1 | common | Order | Civic | A town that works an improved luxury gains +1 gold and +1 culture for each different luxury you hold. | E | Two `pays` lines at `where: 'city'`, `count: 'uniqueLuxuries'`, scope `workingTiles` on an improved luxury hex. |
| **The Pepper Sacks** | 1 | uncommon | Order | Civic | Gains +1 gold and +1 culture each time you improve a luxury hex or receive a luxury in a deal. | S9 | Two `pays` lines at `where: 'empire'`, `count: 'tally'`, on the two new tallies (`alsoTallies`). The Makers of Land is the model. |
| **The Tenant Farms** | 1 | uncommon | Order | Economic | An improved luxury hex gains +1 gold for each improved hex beside it. | E | `pays` at `where: 'hex'`, `on` an improved luxury hex, `perNeighbour: {test: 'improved'}`, gold 1. The Weigh House is the model. |
| **The Caravan Masters** | 2 | uncommon | Order | Economic | Room for one more trade route for every three towns that hold your trading post. | S3 | `routeRider` with `count: 'allPostCities'`, `per: 3`. |
| **The Champagne Fairs** | 2 | uncommon | Order | Civic | Opens the Fair, a rite paid in gold: for ten turns its town gains +2 gold and +2 culture for each different luxury you hold. | S7 | A rite paid in gold: for ten turns two `pays` lines at `where: 'city'`, `count: 'uniqueLuxuries'`, gold 2 and culture 2. |
| **The Cinque Ports** | 2 | uncommon | charter | Economic | Unlocks the Wharf, a building you buy with gold in a town with a Harbour. It gives +2 gold and room for one more trade route. | E | A charter that unlocks the Wharf. See base rule R8. |
| **The Consulate of the Sea** | 2 | uncommon | Order | Economic | A town of yours that sends a sea route gains +2 gold on each water hex it works. | E | `pays` at `where: 'hex'`, `on: {test: 'water'}`, gold 2, scope `routeEndsHere` with `direction: 'departing'`. To confirm: that the scope can ask for a sea route. If it cannot, add `mode` to the scope. |
| **The Entrepôt** | 2 | uncommon | Order | Economic | Improved luxury hexes beside a customs house gain +3 gold and +2 culture. | E | `pays` at `where: 'hex'`, `on` all of: improved, luxury, `beside` a customs house. Gold 3, culture 2. |
| **The Far Factories** | 2 | common | Order | Civic | Each trading post gives +1 gold and +1 culture for every 10 hexes between it and your capital. | S1 | Two `pays` lines at `where: 'empire'` on the new count of hexes, `per: 10`. |
| **The Fondaco** | 2 | uncommon | charter | Economic | Unlocks the Fondaco, a building you buy with gold: +2 gold, and the trading post in its town pays twice. | S2 | A charter that unlocks the Fondaco (base rule R8). The building's row carries the post multiplier: +100% for the post in a town with a Fondaco. |
| **The Forced Loan** | 2 | uncommon | Order | Economic | Your capital may spend a citizen for eight turns of your gold income. | S12 | `levy`, scope the capital, the new use, eight turns of gold income. |
| **Commission: The Great Embassy** | 2 | uncommon | commission | Wildcard | Goal: lend three luxuries at once. Reward: a great merchant. | S8 | Goal: the new figure for copies lent, `count: 3`. Reward: a great merchant. |
| **Commission: The Hanse Towns** | 2 | uncommon | commission | Wildcard | Goal: hold a Market in six towns. Reward: a great merchant, and each Market gives +2 culture. | E | Goal: `citiesAdmitted`, `count: 6`, admits `hasBuilding: 'market'`. Reward: a great merchant, and `lasting` a `pays` line of +2 culture for each Market (`buildingsOfKind`). |
| **The Livery Halls** | 2 | common | Order | Civic | Gold buildings provide +2 culture. | E | Commercial Education's line with `to: 'culture'`, `amount: 2`. |
| **The Money Changers' Bridge** | 2 | uncommon | Order | Civic | Gold buildings in a town that works a customs house give +2 renown toward great merchants and +2 gold. | E | `pays` at `where: 'city'`, `count: 'buildingsOfCategory'`, `within: 'city'`, gold 2, scope: the town works a customs house. And `renown` 2 `per: 'buildingOfCategory'`, family merchant. To confirm: that the `renown` line takes a town scope. |
| **The Muster Rolls** | 2 | uncommon | Order | Military | Your units gain +1 strength for every five military units you have bought this game. | S11 | `combatLine`, `amount: 1`, `scaled` by the new tally of military units bought, `per: 5`, no `max`. |
| **The Old Vines** | 2 | common | Order | Civic | A work on a luxury that has stood 30 turns gains +2 gold and +2 culture. | E | `pays` at `where: 'hex'`, `on` all of: improved, luxury, `standingSince` 30 turns. Gold 2, culture 2. |
| **The Putting-Out Houses** | 2 | uncommon | Order | Civic | Improved luxury hexes gain +1 science for each gold building in their town. | E | `pays` at `where: 'hex'`, `on` an improved luxury hex, `count: 'buildingsOfCategory'`, `category: 'gold'`, `within: 'city'`, science 1. The Patrons' Quarter is the model. |
| **The Wool Towns** | 2 | common | Order | Economic | Your trade routes pay +2 gold for each gold building in their destination. | S13 | A route line, gold 2 for each gold building in the destination. |
| **Commission: The Alum of Tolfa** | 3 | uncommon | commission | Wildcard | Goal: hold a luxury that no other empire holds. Reward: a great merchant, and that luxury counts as two for your cards. | S8 | Goal: the new figure for luxuries only you hold, `count: 1`. Reward: a great merchant, and `lasting` an amplifier on that luxury (S4). |
| **The Arte del Cambio** | 3 | uncommon | Order | Economic | Every town gains +1% gold and +1% science for each gold building you hold. | E | Two `pays` lines at `where: 'city'`, `count: 'buildingsOfCategory'`, `category: 'gold'` for the empire, `percent: 1`, `stage: 'city'`. |
| **The Arte di Calimala** | 3 | rare | Order | Wildcard | Your gold buildings count twice for your cards. | S4 | `effectAmplifier`, +100%, on counts of gold buildings. |
| **The Bank of Saint George** | 3 | uncommon | Order | Civic | Your empire gains +1 science for every 40 gold in your treasury. | E | `pays` at `where: 'empire'`, `count: 'bankedGold'`, `per: 40`, science 1. |
| **The Flanders Galleys** | 3 | uncommon | Order | Economic | A sea route to a town that holds your trading post pays twice. | E | `pays` at `where: 'route'`, `mode: 'sea'`, `destination: {test: 'holdsPost'}`, `share` of all yields 100%. |
| **The Gold Florin** | 3 | rare | Order | Wildcard | Your treasury counts as twice its size for your cards. | S4 | `effectAmplifier`, +100%, on the treasury as cards count it. |
| **The Lombard Bankers** | 3 | uncommon | Order | Economic | Each customs house gains +1 gold for every 100 gold in your treasury. | E | `pays` at `where: 'hex'`, `on` a customs house, `count: 'bankedGold'`, `per: 100`, gold 1. To confirm: that a hex line takes an empire count. |
| **The Port Roads** | 3 | rare | Order | Economic | Your towns connected by road to a coastal town count as coastal for your cards. Your coastal towns gain +2 gold and +2 culture. | S10 | The new rule, and a `pays` line at `where: 'city'`, scope `coastal`, gold 2 and culture 2. |
| **The Reciprocal Tariff** | 3 | rare | Order | Wildcard | A luxury you receive in a deal counts as two for your cards. | S4 | `effectAmplifier`, +100%, on luxuries received in a deal. |
| **The Rialto** | 3 | uncommon | Order | Economic | Towns with three or more gold buildings gain +25% gold and +25% science. | E | `percentYields`, gold 25 and science 25, scope `buildingsOfCategory` gold `atLeast: 3`. |
| **The Silk Caravans** | 3 | uncommon | Order | Civic | Your trade routes pay +1 gold and +1 culture for each different luxury you hold. | E | `pays` at `where: 'route'`, `basis: 'count'`, `count: 'uniqueLuxuries'`, gold 1 and culture 1. To confirm: that a route line takes an empire count. The Tea Horse Road counts `routeLength` there. |
| **Commission: The Spice Fleet** | 3 | uncommon | commission | Wildcard | Goal: run four sea routes at once. Reward: eight turns of your gold income, and your sea routes cannot be plundered. | S8 | Goal: the new figure for sea routes, `count: 4`. Reward: gold, `amount: 8`, `fromRate: 'goldPerTurn'`, and `lasting` a rule that sea routes cannot be plundered. The Doctrine The Muda has that rule for routes abroad. |
| **The Treasure Fleet** | 3 | uncommon | Order | Economic | Your sea routes pay twice their gold and culture. | E | `pays` at `where: 'route'`, `mode: 'sea'`, `share` of gold 100% and culture 100%. The Scholars' Roads is the model. |
| **The Campaign Chest** | 4 | uncommon | Order | Military | Military units you bought gain +1 strength for every 400 gold in your treasury. | S11 | `combatLine`, `amount: 1`, `scaled` by `bankedGold`, `per: 400`, with the condition that the unit was bought. |
| **The Deposit Banks** | 4 | uncommon | Order | Economic | Gold buildings provide +1 gold for every 200 gold in your treasury. | S5 | Commercial Education's line in gold, multiplied by `bankedGold` with `per: 200`. |
| **The Most Favoured Nation** | 4 | uncommon | Order | Economic | Your trading posts in the towns of an empire you have a deal with pay twice. | S2 | +100% for a post in a town whose owner has a deal with you. |

39 rows.

## 6. New shapes

Each shape is listed once, with the cards that use it.

| # | Shape | What is missing | Cards |
|---|---|---|---|
| S1 | New counts for posts | Two new `CountKind`s beside `postCities` and `allPostCities`: the hexes between the capital and each town that holds your post, summed (with `per`), and the number of other empires that hold at least one of your posts. | The Exchange, The Far Factories |
| S2 | A multiplier on what a post pays | A new effect that raises, by a percentage, the yields a post gives: the base pay of the post and every card line that pays for each post town or for its citizens. A `CityScope` or a test of the town's owner chooses the posts. Percentages from several cards add before they multiply once. It does not change a count that gives no yield (route slots, the count of empires). | The Free Ports, The Fondaco, The Most Favoured Nation |
| S3 | Route slots from a count | `routeRider.extra` is a fixed number today. It needs a `count` and a `per`. | The Caravan Masters |
| S4 | New targets for `effectAmplifier` | The Casa da Índia uses `effectAmplifier` with the target `luxuryCounts`. New targets: the count of gold buildings, the treasury as cards count it (`bankedGold`), the copies of a luxury received in a deal, and one named luxury. | The Gold Florin, The Arte di Calimala, The Reciprocal Tariff |
| S5 | A counted line multiplied by a second count | A `pays` line with `basis: 'count'` that a second count multiplies. | The Deposit Banks |
| S6 | A timed town bonus from a moment, which stacks | `WindfallGrantSpec.timed` exists. The builder must confirm that the grant lands on the town of the occasion, and that a second grant adds a second timed effect and does not renew the first. If it does not, that is the new shape. | Salt Tithes, Private Patronage |
| S7 | A card that opens a rite paid in gold | Needs base rule R5. The card teaches the rite while it is seated (`byCard` on the rite's row, as Devotion's card rites). | Market Day, The Champagne Fairs |
| S8 | New commission figures | `CommissionFigure` needs: different luxuries held, copies lent in deals, sea routes running, and luxuries that only you hold. | The Tiraz, Commission: The Great Embassy, Commission: The Alum of Tolfa, Commission: The Spice Fleet |
| S9 | New moments | A `WindfallOccasion` for meeting an empire. Two `TallyOccasion`s: a luxury hex improved, and a luxury received in a deal. | The Proxenoi, The Pepper Sacks |
| S10 | Counts as coastal, for cards | A rule that widens the `coastal` town test when an Order or a Doctrine asks it. Building sites, ships and sea routes ask the same test and must not change. | The Port Roads |
| S11 | Strength that grows with a count, and a mark on a bought unit | `combatLine` has `scaled` (`count`, `per`). It needs a tally of military units bought with gold, a scale by `bankedGold`, and a condition that the unit was bought. | The Muster Rolls, The Campaign Chest |
| S12 | A levy that pays gold | A new `LevyUse`: the capital spends a citizen for a lump of gold from a rate (`fromRate: 'goldPerTurn'`). | The Forced Loan |
| S13 | A route line that counts the destination's buildings | A `pays` line at `where: 'route'` with a count of the buildings of a category in the destination town. It pays only for a destination that you own. | The Wool Towns |
| S14 | A charter that opens an improvement | A charter opens a building or a unit today. The salt pan is an improvement. | The Salt Pans |

- **31 cards use shapes that exist. 26 cards need one of the 14 new shapes.**
- Four of the 31 carry "To confirm" in their row.

Readings to use where a text can be read two ways:

- **The Gold Florin** doubles the treasury for standing lines that count `bankedGold` (The Nest Egg, The Aerarium, The Bank of Saint George, The Lombard Bankers, The Deposit Banks, The Campaign Chest, The Money Lenders). It does not change the goal of The Strongroom (hold 1,500 gold).
- **The Reciprocal Tariff** and the reward of **The Alum of Tolfa** raise the count of different luxuries that cards read. They give no extra happiness of their own.
- **"Pays twice" for a post** (The Fondaco, The Most Favoured Nation) is +100% in shape S2. With The Free Ports the percentages add: a coastal post with a Fondaco pays 1 + 0.5 + 0.5 + 1 = 3 times.
- **A route makes a post at both ends.** So the first route between two towns with no post pays The Common Road and Houses of Account twice.
- **The Wool Towns** pays only for a destination that you own.

## 7. Final band counts

Commerce's own cards after this build:

| Band | Today | After |
|---|---|---|
| 0 | 15 | 13 |
| 1 | 19 | 20 |
| 2 | 20 | 33 |
| 3 | 23 | 33 |
| 4 | 8 | 10 |
| 5 | 1 | 1 |
| All | 86 | 110 |

With the 28 shared cards that Commerce can draw, which do not change, the deck has 138 cards.

## 8. Order of work

Four parts. Each can be tested alone and lands before the next starts.

### Part 1: data rows on shapes that exist

- Retire the 15 rows of section 2.
- Move The Capitulations to band 2.
- Change these rows: Houses of Account, The Cloth Halls, The Common Road, The Emporia, The Estate Lands, The Garum Works, The Nest Egg, The Periplus, The Spice Exchange, The Treaty Ports.
- Add these rows: Commission: The Hanse Towns, The Aerarium, The Amber Road, The Arte del Cambio, The Bank of Saint George, The Bastides, The Consulate of the Sea, The Entrepôt, The Flanders Galleys, The Livery Halls, The Lombard Bankers, The Mercers' Company, The Money Changers' Bridge, The Old Vines, The Putting-Out Houses, The Rialto, The Silk Caravans, The Tenant Farms, The Treasure Fleet.
- Update the deck sheet and its sync test.
- Test: the deck's own test file and `test/sim/statecraft.test.ts`.

### Part 2: base rules

- R1, R2 and R3 (the trading post).
- R4 (the Harbour).
- R5 (the rite paid in gold), with Market Day and The Champagne Fairs (S7).
- R7 (loaned luxuries).
- R8 (the Wharf and the Fondaco rows), with The Cinque Ports. The Fondaco's post multiplier waits for S2 in Part 3.
- R9 (the salt pan), with The Salt Pans (S14).
- Test: the trade, purchase, religion and building tests that cover each rule.

### Part 3: new shapes

Two batches, because all of them edit the same four files.

- **Batch A, posts and counts:** S1 (The Exchange, The Far Factories), S2 (The Free Ports, The Fondaco, The Most Favoured Nation), S3 (The Caravan Masters), S13 (The Wool Towns), S5 (The Deposit Banks), S10 (The Port Roads, with R6).
- **Batch B, moments and amplifiers:** S4 (The Arte di Calimala, The Gold Florin, The Reciprocal Tariff, with R10), S6 (Salt Tithes, Private Patronage), S8 (The Tiraz, The Great Embassy, The Alum of Tolfa, The Spice Fleet), S9 (The Proxenoi, The Pepper Sacks), S11 (The Muster Rolls, The Campaign Chest), S12 (The Forced Loan).
- A shape that is declared and never read fails the register test, so each shape lands with its cards.

### Part 4: interface and bots

- U1 to U5.
- The Compendium entries come from the data rows and the describers. Check that each new card prints.
- The bots: value a route to a town with no post, and send a caravan on when its post is established (`src/ai/value.ts`, `src/ai/bot.ts`). A new knob must show on the arena page with no page edit.

# Commerce, second pass: two builds

Date: 2026-12-07. The request is in `docs/flags.md`, "Deck map, Commerce and Scientific: the user's comments". Nothing in this file is built. Existing card names and texts are checked by script against `data/decks/*.json`. Each new card says "new card".

## Summary

- The first pass repaired cards. This pass gives Commerce two builds at the scale of great people, and keeps the cards that the user approved.
- **Build A, the trading post as a place.** A post gets a function in the base game, a notice, a marker on the map and a view in the Caravans screen. Nine cards then pay by where posts stand: how far, in which empire, on which coast, beside which goods.
- **Build B, patronage.** A building bought with gold is marked as bought. Four cards pay by where the bought buildings stand: spread over many towns, or gathered in a few.
- Luxuries stay a supply, not a build. A player cannot place a luxury, so place cannot matter. They become the goods that feed the posts.
- I reject a new object for deals (an embassy) and a new investment mechanic. A foreign trading post already is the embassy, and each would add a new input for the player.
- The play changes in this way. A Commerce player sends a caravan to plant a post, moves the caravan on when the post is established, and chooses each next town by what the seated cards pay for. At home the player chooses where to buy, and no longer buys only where the queue is slow.
- The card list has 17 rows: 16 existing cards changed and 1 new card. Ten of the rows are the ones the user approved or changed. Seven are new in this pass.
- Outside the cards: one base rule (an established post pays +2 gold a turn and shows its town), a notice, a Posts view in the Caravans screen, a marker on the map, a seal on bought buildings, six small new shapes, one new improvement, and bot work.
- Four questions for the user are at the end.

## 1. Facts: what the game does today

### Trading posts

There are two records, and both are called a post.

- **The shared flag `City.tradingPost`.** `src/sim/trade.ts` sets it on both towns when any route starts. It never goes away. With no card seated it does one thing: each end of a route that has the flag adds 3 turns to how far a caravan may be sent (`routeRange` in `trade.ts`, `rules.trade.postRangeTurns`). The base range is 10 turns.
- **The post of one empire, `City.posts`.** A route opens a record at each of its two ends, the origin and the destination (`openPost` in `trade.ts`). The record is established after 20 turns in which that empire keeps at least one route to the town (`rules.trade.postEstablishTurns`, `cityHoldsPost` in `src/sim/routes.ts`). If the last route ends earlier, the record is dropped (`closePost`). An established post is never removed. It stops paying during a war with the town's owner or a blockade (`cityPostPays`).
- **With no card seated, an empire's own post does nothing.** Only cards read it: four Orders and one Doctrine in Commerce.
- **The moment exists.** `runPostEstablishments` in `trade.ts` pays the `postEstablished` occasion each turn, in the `roadJoinings` phase. No live card uses it.
- **Where a player sees a post.** The city panel shows a "Trading post" chip for the shared flag, in the player's own towns only (`src/ui/cityPanel.ts`). The Caravans screen (`src/ui/tradeScreen.ts`) says of a first route that "its post brings N more towns in range". Nothing in the interface shows an empire's own post, how many turns it needs, or which towns hold one.
- **No notice fires** when a post is established.
- A route has no term. It runs until its owner cancels it, or a war, a plunder or a lost town ends it. A caravan costs 75 gold and 15 more for each running route. A Market or a Lighthouse gives one route, and the Caravanserai gives three (`docs/trade.md`).

### Luxuries

- A luxury is on the map from the start (`placeResources`). An empire holds it when one of its towns has improved the hex, or stands on it, and the empire knows the technology that reveals it (`openedResource` in `src/sim/cities.ts`).
- Each kind held gives 4 happiness once (`rules.json`, `perUniqueLuxury`), and the luxury's own effect, which has a second tier from the third age (`src/sim/resourceEffects.ts`, `docs/luxuries.md`).
- A second copy of a kind does nothing by itself. A player can lend it in a deal for 20 turns (`DealTerms.luxuries` in `src/sim/deals.ts`). A borrowed copy cannot be lent on (`lendableCopies` in `cities.ts`).
- A player cannot place a luxury or move one. The choices are which land to settle, claim or buy.

### Buying with gold

- A town buys a unit or a building for gold at 4 gold for each hammer of the full production cost (`goldPerHammer` in `data/rules.json`, `src/sim/purchase.ts`). A town buys one unit of each class a turn. Buildings have no limit. A wonder is not for sale without a card.
- The sim records which buildings of a town were bought (`City.buildingBanks`, written by `addBuilding`). Cards can count them for the empire or for one town (`buildingsBought`). The interface does not show which buildings were bought.
- The player buys in the city panel.

### Deals

- A deal is between two empires and runs 20 turns (`src/sim/deals.ts`, `src/sim/diplomacy.ts`). Its terms are gold, gold each turn, luxuries, strategic resources and open borders. A war between the two ends it.
- The player makes a deal in the diplomacy screen (`src/ui/diplomacyScreen.ts`). A bot accepts by its own valuation.
- A deal leaves nothing on the map. Cards read deals in two ways: copies lent, and "empires you trade with", which counts an empire once if a route or a deal reaches it.

## 2. The directions

### Direction 1: the trading post as a place (recommended)

- **Historical model.** The Hanseatic Kontor, the Venetian fondaco, the Portuguese feitoria: a house in another people's town, which stays when the ships have gone.
- **Supply.** Route slots and caravans. Play supplies them (Markets, Lighthouses, gold), and The Caravan Masters adds to them.
- **The act and its choices.** The player sends a caravan. The choices are the origin, the destination, and land or sea. Twenty turns later a post is established at both ends. Then there is a second choice: leave the route, or move the caravan to a town with no post.
- **The object.** The post. It stays for good. On the map it is a small marker on the town. In the Caravans screen it is a mark on the chart and a row in a new Posts list.
- **The reward.** With no card: +2 gold a turn from each post that pays, sight of the town, and the 3 turns of range that exist today.
- **Why place matters.** A post stays where it is, and cards pay by where it stands: the distance from the capital, the empire, the coast, the size of the town, the luxury the town grows. A seat with the distance card sends caravans far. A seat with the empire card sends one to each neighbour. Each card seated changes where the next post goes.
- **What it asks of the rules.** One change: an established post pays its owner and shows its town. I would also present the two records as one thing with two stages, "opened" and "established".
- **What it asks of the interface.** A notice when a post is established. A Posts view in the Caravans screen. A marker on the map. Section 4 has the sizes.
- **Turn to turn.** The player opens the Caravans screen when a notice arrives, not each turn. About one post arrives every few turns in the middle game.
- **Risk.** A snowball: posts give routes and routes give posts. The price of caravans and the towns in reach hold it. Chores: a caravan never asks for orders, and a route that stays where it is keeps paying, so moving on is a choice and not a duty. War: a post in a rival's town pays nothing while the two are at war, so the build needs peace, which is the deck's stated cost.
- **Size.** Medium.

### Direction 2: patronage, the bought building as an object (recommended)

- **Historical model.** The Medici and the Fuggers. A merchant house pays for a town's library, and the town remembers who paid.
- **Supply.** Gold, and buying power.
- **The act and its choices.** The purchase. The choices are the town, the building and the turn. This exists and works.
- **The object.** The bought building. Today nothing shows it. It gets a small seal in the city panel, and the town's row shows how many it holds.
- **The reward.** The building now. With no card that is all, as today.
- **Why place matters.** Cards pay by the town a purchase lands in. One card pays each town for its first bought building, so the player spreads purchases. One pays a town for three, so the player gathers them. A seat holds one or both, and buys differently for each.
- **What it asks of the rules.** Nothing. The sim records bought buildings already.
- **What it asks of the interface.** The seal, and a count for each town in the city panel.
- **Turn to turn.** The player buys as often as today. Each purchase has a second question: which town gains most from it.
- **Risk.** Low. The user's limit applies: these cards pay gold, science and culture, not production.
- **Size.** Small.

### Direction 3: luxuries as an act (rejected as a build, kept as supply)

- A build needs an object that the player places. The map places luxuries. A card can make the player want more of them, but it cannot make the player choose where one goes.
- The acts that I weighed each need a new input: naming a staple town, holding a fair in a town, selling a copy at a post. The user asked for few new mechanics, and the card-design skill forbids a new input for a card.
- So luxuries are the goods of the deck. The Estate Lands pays at the one act that exists, the worker's build. The Capitulations and The Staple Right join luxuries to the posts: a post brings a foreign luxury home, and spare copies pay for each empire that the player has reached.

### Direction 4: deals and courts, with an embassy (rejected)

- My view on the open question: do not add an embassy. It would be a second object in a foreign town beside the post, with its own way to make it and its own rules in war.
- The post does the embassy's work. It stands in the other empire's town, it shows that town, and it stops paying in a war. The Exchange, as proposed, counts empires that hold a post, so the cards that reward wide contact now read an object.
- Deals stay as they are. Export Guilds (each luxury lent in a deal gives the capital +4 culture and +2 production) still pays for the act of lending.

### Direction 5: gold as an investment (rejected)

- Gold placed in a venture that pays back later needs a new screen, a new command and a figure that the player must track. That is tedium by the skill's test.
- The purchase is the investment. Direction 2 makes it leave a mark. The Nest Egg, which the user approved, gives the treasury a use from band 0.

### Direction 6: the sea (folded in)

- The sea is land of another kind, and it does not need its own build. It joins the two builds in two places: The Salt Pans is a placed work on the coast, and The Free Ports makes a post in a coastal town count twice.

## 3. The recommendation: posts and patronage, as one Commerce

The two builds are one way to play. Goods grow at home. Caravans carry trade out and leave posts. Posts pay gold, science and culture by where they stand, and bring foreign luxuries home. The gold buys buildings, and the bought buildings pay by where they stand. The great merchant, which is complete today, sits beside both: posts give merchant renown, and a customs house pays for the resources beside it.

### The card list

Seventeen rows. Rows marked "approved" or "the user's" carry the user's rulings of 2026-12-07.

**Build A: the trading post**

| # | Card | Today | Proposed | Part of the build | Shape | Floor |
|---|---|---|---|---|---|---|
| A1 | **The Common Road**, band 2, common (liked; waits for the notice and the view) | Your foreign routes give +3 gold, +3 science and +3 culture. | Establishing a trading post grants science and culture equal to three turns of your gold income. | Pays at the act | Existing (`postEstablished`, a grant from a rate) | One lump for each new town a route has traded with for twenty turns |
| A2 | **Houses of Account**, band 2, common | Gold buildings provide +2 renown. | Establishing a trading post grants 40 renown toward great merchants. | Pays at the act, in a second coin. It joins posts to the great merchant | Existing (`postEstablished`, a renown grant) | Two posts are most of the first great merchant (75 renown) |
| A3 | **The Caravan Masters** (new card), band 2, uncommon, economic (approved) | none | Room for one more trade route for every three towns that hold your trading post. | Raises the supply | **New shape:** a count and a `per` on `routeRider` | One more route at three posts |
| A4 | **The Tea Horse Road**, band 2, common | Your trade routes give +1 gold and +1 culture for every six hexes they travel. | Each trading post gives +1 gold and +1 culture for every six hexes between it and your capital. | Reads the place: distance | **New shape:** a count of hexes from the capital to each post town | A post twelve hexes away pays +2 and +2 for good, after its route has moved on |
| A5 | **The Exchange**, band 2, uncommon | +5% science and culture for each empire you trade with. | +5% science and culture for each other empire that holds one of your trading posts. | Reads the place: which empire | **New shape:** a count of empires with your post. The count for towns exists | +5% from the first post abroad. A post stays when its route ends |
| A6 | **The Treaty Ports**, band 2, uncommon | +8% production for each empire you trade with, at most +40%. | Your towns that send a trade route to another empire gain +25% production. | Reads the place: the origin (approved) | Existing (`routeEndsHere`); the build confirms two fields together | One route abroad lifts one town |
| A7 | **The Free Ports**, band 3, common | Towns with a Harbour gain +20% production and culture. | Your trading posts in coastal towns count twice for your cards. | A rule that bends the count, by place: the coast. I would make it uncommon | **New shape:** a multiplier on the post counts for towns a scope admits | None without a post card. It is a card for a seat that is in the build |
| A8 | **The Capitulations**, band 3, uncommon (moves to band 2) | Each foreign town with your trading post lends you a luxury you lack. | Each foreign town with your trading post lends you a luxury you lack. You cannot lend these luxuries in a deal. | Reads the place: what the town grows. Dealt in band 2 (approved, with the user's rule) | Existing rule. The band changes, and `lendableCopies` must leave these copies out | One luxury for each foreign post town that has one you lack |
| A9 | **The Staple Right**, band 1, common | Gain +4 gold and +3 culture for each luxury you hold two or more copies of. | Gain +4 gold and +3 culture for each luxury you hold two or more copies of, and as much again for each other empire that holds your trading post. | The bridge from goods to posts. Hard to assemble, and it has no cap | **New shape:** a second count that multiplies a counted line | The card of today |

**Build B: patronage**

| # | Card | Today | Proposed | Part of the build | Shape | Floor |
|---|---|---|---|---|---|---|
| B1 | **Commercial Education**, band 1, common | Gold buildings provide +3 science. | Towns where you have bought a building gain +3 science. | Reads the place: spread your purchases over many towns | Existing (the count `buildingsBought` within a town, with `max: 1`) | +3 science in each town from its first purchase |
| B2 | **Private Patronage**, band 2, uncommon | Towns gain +25% gold. | Towns where you have bought three or more buildings gain +40% gold. | Reads the place: gather your purchases in a few towns | Existing count; a town scope that reads it is a small addition | One town at +40% gold after three purchases |
| B3 | **The Cloth Halls**, band 3, common | Gold buildings provide +3 production. | Purchased buildings give +1 science and +1 culture. | Counts the objects (the user's text) | Existing (the count `buildingsBought` within a town) | +1 and +1 for each building bought, in its town |
| B4 | **The Nest Egg**, band 0, common | Your capital gains +1 culture for every 4 gold you make each turn. | Your capital gains +1 culture for every 40 gold in your treasury. | The treasury has a reader from band 0 (approved) | Existing (the count `bankedGold`) | +2 or +3 culture early |

**Goods, the sea and exploring**

| # | Card | Today | Proposed | Part of the build | Shape | Floor |
|---|---|---|---|---|---|---|
| C1 | **The Estate Lands**, band 1, common | Hexes beside an improved luxury gain +1 food and +1 gold. | Improving a luxury hex claims the unowned hexes beside it. | Goods: pays at the act, in land (approved) | Existing (`improvementBuilt`, `claimBeside`) | Up to six hexes for each luxury |
| C2 | **The Tiraz**, band 2, uncommon | Every town gains +1 production for each different luxury you hold. | Goal: hold five different luxuries. Reward: every town gains +1 production for each different luxury you hold. | Goods: a goal (approved) | Existing commission; one new figure | None until the goal is met |
| C3 | **The Salt Pans**, band 1, common | Water hexes gain +1 food and +1 production in towns with a Lighthouse. | Workers may build one salt pan in each coastal town, on flat land beside the sea: +2 food, and +2 gold for each water hex beside it. | The sea: a placed work (the user's numbers). It becomes a charter | Existing charter shape; a new improvement and its prop | +2 food and +4 to +8 gold in a coastal town |
| C4 | **The Periplus**, band 0, uncommon | Coastal towns gain +1 science and +1 culture. | Your capital gains +1 science and +1 culture for every 150 hexes you have revealed. | Exploring finds the towns that posts go to (approved) | Existing (the count `revealedTiles`) | +3 to +5 of each by turn 40 (my estimate) |

Notes on the rows:

- **A route establishes a post at both ends.** So the first route between two new towns pays The Common Road twice. A route from a town that has a post to a new town pays once. I would keep that: it makes the first routes generous.
- **Rows A4 and A5 replace counts of running routes with counts of posts.** A post stays when its route ends. That is what lets the player move a caravan on and keep what the post pays.
- **Row A2 removes a supply of merchant renown** from gold buildings. The Mint Charter and The Goldsmiths' Charter (each of their buildings gives +1 merchant renown a turn) and The Patrons' Ledger (renown equal to 10% of gold paid) still supply it.
- **Row A9 is the wide combination.** With three spare luxuries and posts in four empires it pays five times the card of today. It needs land, goods and peace with four empires at once.
- **Bands.** Posts cannot exist before Currency, in the second age. So no post card is dealt before band 2, except The Staple Right, which works as today until then.
- **Production.** Only The Treaty Ports and The Tiraz pay production, and the user approved both. The seven rows that are new in this pass pay gold, science, culture, renown, routes or luxuries.

### Cards that complete the builds and do not change

- **Posts:** The First Caravan (band 0: on draft, a caravan and room for one more route), The Factors' Houses (band 2: each town holding your post gives +2 gold and +4 culture), The Feitorias (band 3: each post town gives +1 science and +1 culture for every two of its citizens), The Return Leg (band 3: domestic routes also pay their origin), and the Doctrine The Sogdian Colonies (each post town gives +3 culture and +3 renown).
- **Patronage:** The Open Market (band 0: your gold buys 25% more), Civic Receipts (band 1: buying a building grants culture equal to 25% of the price), The Strongbox (band 1: grows with each purchase), The Kontor (band 2: the capital spends a citizen for ten turns of buying power), Names in Stone (band 2: +1% science and culture for every 400 gold spent), The Endowment (band 3: buying a building grants science equal to 25% of the price), Bought and Paid For (band 4: +2% production and culture for each building bought), The Double Entry (band 4: cards that pay on a purchase pay twice).

### Plain cards that stay

- The gold openers: Market Day (the capital gains +1 gold for every citizen), Salt Tithes (+3 gold for each different luxury improved), The Mineral Trade (mines and quarries gain +2 gold).
- The flats on luxury hexes that The Latifundia (improved luxury hexes pay twice) doubles: The Country Fair (luxury resources gain +1 gold), The Emporia (+1 food and +1 production), The Dye Works (+2 culture).
- The converters: Financed Industry (production equal to 20% of a town's gold), The Grain Merchants (gold equal to 20% of food), Money at Work (+1 science for every 4 gold a town makes).
- The routes at home, which already read a place: Provisioning Contracts (domestic routes give their destination +2 food and +2 production), The Home Market (towns that receive two domestic routes gain +30% food and production), The Grain Barges (domestic routes pay by the origin's citizens), The Chartered Metropolis (towns that send three routes gain +50% food, production and culture). These four pay food and production. The user's doubt about production applies to them, and a playtest should watch them.
- The happiness cards: The Market Writ (+2 happiness and +1 authority for every two Markets), The Garum Works (+1 happiness for each fishing boat).

### Flat cards to retire, if the deck is too large

The deck gains one card. If the user wants it smaller, these four are the first to go. Each is a standing yield with no link to either build.

- The Provision Trade (band 0: improved bonus resources gain +1 food and +1 production).
- The Potters' Quarter (band 0: the hexes beside the capital gain +1 production and +1 science).
- The Herring Fleets (band 3: coast hexes gain +2 culture and +1 production).
- The World's Exchange (band 4: +20% Great Work points for each empire you trade with).

### Example councils

**The post player, early (five chairs, the end of band 2).**

  1. The First Caravan (band 0: on draft, a caravan and room for one more route)
  2. The Periplus (band 0, as proposed: science and culture for hexes revealed)
  3. The Common Road (band 2, as proposed: a lump at each post)
  4. The Caravan Masters (band 2, new: one more route for every three posts)
  5. The Tea Horse Road (band 2, as proposed: each post pays by its distance from the capital)

The player explores first, because the capital is paid for it and distant towns are worth more later. The first caravan goes to the farthest town in reach, not the richest. When its post is established, a lump of science and culture arrives, and the player moves the caravan to the next town with no post. At three posts a new route opens.

**The post player, late (eight chairs, band 3).**

  1. The Caravan Masters (band 2, new)
  2. The Tea Horse Road (band 2, as proposed)
  3. The Exchange (band 2, as proposed: +5% science and culture for each empire with your post)
  4. The Capitulations (band 2: each foreign post town lends a luxury you lack)
  5. The Staple Right (band 1, as proposed: pay for spare copies, once more for each empire with your post)
  6. The Free Ports (band 3, as proposed: coastal posts count twice)
  7. The Feitorias (band 3: +1 science and +1 culture for every two citizens of a post town)
  8. The Spice Exchange (band 2: +2% science and culture in every city for each different luxury)

The player now has ten or more posts. Each new one is chosen for three things at once: a new empire, a coastal town, and a luxury the player lacks. Posts in four empires make every spare luxury pay five times. A war with one neighbour turns off that empire's posts, so the player pays for peace or picks the war with care.

**The patron, early (five chairs, the end of band 2).**

  1. The Open Market (band 0: your gold buys 25% more)
  2. Market Day (band 0: the capital gains +1 gold for every citizen)
  3. Commercial Education (band 1, as proposed: +3 science in each town where you have bought a building)
  4. Civic Receipts (band 1: buying a building grants culture equal to 25% of the price)
  5. The Strongbox (band 1: gains +1 science and +1 culture for each purchase, up to +15)

The player buys the cheapest useful building in each town, one town after another, because each first purchase turns on +3 science there. Each purchase also pays culture at once and grows The Strongbox.

**The patron, late (eight chairs, band 3 and one card of band 4).**

  1. The Open Market (band 0)
  2. Commercial Education (band 1, as proposed)
  3. Private Patronage (band 2, as proposed: +40% gold in a town with three bought buildings)
  4. The Kontor (band 2: the capital spends a citizen, and gold buys 100% more there for ten turns)
  5. Names in Stone (band 2: +1% science and culture for every 400 gold spent)
  6. The Cloth Halls (band 3, as proposed: each bought building gives +1 science and +1 culture)
  7. The Endowment (band 3: buying a building grants science equal to 25% of the price)
  8. The Double Entry (band 4: cards that pay on a purchase pay twice)

The player gathers purchases now. Three bought buildings turn a town into a gold town, and each bought building pays science and culture where it stands. The capital spends a citizen before a round of purchases, and every purchase pays twice.

## 4. What it needs outside the cards

| Work | Where | Size |
|---|---|---|
| An established post pays its owner +2 gold a turn while it pays, and shows its town and the hexes beside it | `src/sim/empireGold.ts` (a fifth line in `explainEmpireGold`), `src/sim/visibility.ts`, `data/rules.json` | small to medium |
| A notice when a post is established, with the town's name and a way to open the Caravans screen | `runPostEstablishments` reports it; `src/ui/toasts.ts` | small |
| A Posts view in the Caravans screen: each post with its town, its empire, the turns until it is established, its distance, and what the seated cards pay for it. The chart marks post towns, and marks towns with no post when the player chooses a destination | `src/ui/tradeScreen.ts`, `caravanChart.ts`, a reading in `src/sim/readings.ts` | medium |
| A post marker on a town on the map | `CityLook` in `src/render3d/cities3d.ts`, and the flair gallery | small |
| A seal on a bought building, and a count for each town | `src/ui/cityPanel.ts` | small |
| New shape: route slots from a count (The Caravan Masters) | `routeRider` | small |
| New shape: hexes from the capital to each post town (The Tea Horse Road) | a new count | small |
| New shape: empires that hold your post (The Exchange) | a new count | small |
| New shape: posts in admitted towns count twice (The Free Ports) | every post count in `routes.ts` | medium |
| New shape: a counted line multiplied by a second count (The Staple Right) | the `pays` effect | small to medium |
| New shape: a town scope for "three or more bought buildings" (Private Patronage), and a commission figure for different luxuries (The Tiraz) | `CityScope`, `CommissionFigure` | small |
| The Capitulations: its luxuries count as lent to you, so a deal cannot lend them | `lendableCopies` in `src/sim/cities.ts` | small |
| The salt pan: an improvement row, a placement test for "beside water", a drawn prop | `data/improvements.json`, `src/render3d/`, the flair gallery | medium |
| The bots: value a route to a town with no post, and move a caravan on when its post is established. `src/ai/value.ts` reads the post moment already (`postEstablishedRate`) | `src/ai/value.ts`, `src/ai/bot.ts` | medium |
| The deck sheet, the sync test, the Compendium text | `docs/decks/commerce.md`, `test/sim/decks/` | small |

The whole is one build of medium size. The interface work for posts must land before or with the cards, because the user's comment on The Common Road asks for it.

## 5. Questions for the user

1. **The base function of a post.** I propose that an established post pays +2 gold a turn and shows its town. Do you want both, one, or another function? Sight alone is the smaller change.
2. **Moving a caravan on.** The build rewards a player who moves a caravan to a new town when a post is established. The route that stays also keeps paying. Is that choice wanted, or does it sound like a chore? If it does, the notice can offer "send this caravan on" in one press.
3. **Luxuries are goods, not a build.** I add no act for luxuries, because every act I found needs a new input. Do you accept that, or do you want one new input for luxuries, such as a fair that a town holds?
4. **The Free Ports and The Staple Right** are the two rule-bending cards. Each needs a new shape of medium size. Do you want both in the first build, or only the simpler seven rows?

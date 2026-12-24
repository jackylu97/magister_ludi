# The deck rework, 2026-12-24

Status: a proposal for review. Nothing here is built. The rules are in `docs/card-design.md`.

The list covers every live Order of the small set. Doctrines are not in it. All numbers are first numbers for a playtest.

## 1. Totals

| Verdict | Cards |
|---|---|
| Keep as today | 307 |
| Change | 114 |
| Cut | 61 |
| Move to the no-deck pool | 7 |
| **Live today** | **489** |
| New | 130 |
| **Live after the rework** | **558** |

Of the 114 changes, 38 change the text. The others change only the tier, the rarity, the deck or the name.

### New shapes needed

A new shape is a rule that the card code cannot express today. The other new and changed cards fit the lists of counts, scopes, moments and rules in `src/sim/statecraftData.ts`. The check read those lists, not the code behind each one, so the builder must confirm each fit.

| Shape | Cards | What is missing |
|---|---|---|
| Celebrating towns | 6 | No city scope reads "this town has a finished project's effect". The effect is already stored on the town with an end turn. |
| A multiplier with a limit | 6 | The doubling rules (such as `publicWorksCountTwice`, `citizensCountTwice`, `townsCountTwice`, `ritesCountTwice`) apply everywhere. They need a city scope, a hex condition or an empire condition, and a factor of two or three. |
| Holding a project | 5 | No moment, count or multiplier reads a finished Symposium or Festival, by name. The finish of a project must become a moment that cards can read. |
| Missions abroad | 3 | No count reads "towns abroad that hold my mission". The missions build stores the fact. |
| Friends and allies | 3 | No count reads the empires you are friends with, or your allies. The nearest count reads trade deals. |
| Envoys and patronage | 3 | No count reads your envoys, or the independent towns you are the patron of. |
| Your main luxury | 2 | Nothing finds the luxury you hold the most copies of. It needs one reading, used as a hex condition and as a count. |
| The best town | 2 | No city scope means "the town that holds the most buildings of this kind". |
| Part of one yield as another, on a place | 2 | A share of a yield exists for a town. It does not exist for one hex or for one kind of building. |
| Units outside your borders | 2 | No count or goal reads where your units stand. |
| A quest completed | 2 | A finished quest of an independent town is not a moment that cards can read. |
| A new place to start a trade route | 1 | A trade route starts in your own town. The rule must accept a town that holds your trading post. |
| Longer celebrations | 1 | The ten turns of a project's effect are fixed. A rule must change the length. |
| A share of an ally's yields | 1 | A share reads your own yields only. |
| Alliances that pay twice | 1 | Alliance pay does not go through the card multipliers. |

40 cards need a new shape. Celebrating towns, projects, missions, friends, envoys and quests are parts of systems that already have a design. Each needs a reading for cards.

### Three questions

1. **Is "the common faith" the fourth Devotion build?** You convert your own towns, and faith buildings then raise happiness and authority. You have not confirmed it. Recommendation: yes. If no, its cards in section 6 need a new purpose.
2. **Do the twelve Scientific placeholders go in?** You asked for them to review, and you have not ruled on them. This list includes all twelve and marks each one. Two of them change: The Book of Ingenious Devices ("Academies gain production equal to half their science.") becomes a common, and The Annals of the School ("+2 culture in your capital for each Symposium you have held this game.") moves to Tier IV and pays +4. Recommendation: yes.
3. **Do we build in two stages?** Stage one is the cuts, the moves, the changes and the new cards that fit today's code. Stage two is the cards that need a new shape. Recommendation: yes. You can then playtest the new pool sizes first.

### Pool sizes after the rework

Each cell is common / uncommon / rare. The target is 10 / 6 / 2 in Tier III and 6 / 4 / 2 in Tier IV. Tiers 0 to II aim near 60 / 30 / 10 percent. Great Work commissions are outside the targets.

| Pool | 0 | I | II | III | IV | Great Work |
|---|---|---|---|---|---|---|
| Commerce | 6 / 3 / 1 | 8 / 4 / 1 | 8 / 4 / 1 | 10 / 6 / 2 | 6 / 4 / 2 | 1 / 0 / 0 |
| Scientific | 6 / 3 / 1 | 8 / 4 / 1 | 9 / 5 / 1 | 10 / 6 / 2 | 6 / 4 / 2 | 1 / 0 / 0 |
| Expansionist | 7 / 3 / 1 | 9 / 5 / 1 | 9 / 5 / 2 | 10 / 6 / 2 | 6 / 5 / 2 | 1 / 0 / 0 |
| Dominion | 7 / 3 / 1 | 8 / 4 / 1 | 8 / 5 / 1 | 10 / 6 / 2 | 6 / 4 / 2 | 1 / 0 / 0 |
| Devotion | 8 / 2 / 1 | 12 / 5 / 1 | 9 / 5 / 1 | 10 / 6 / 2 | 6 / 4 / 2 | 1 / 0 / 0 |
| Magisterial | 6 / 3 / 1 | 8 / 4 / 1 | 8 / 5 / 1 | 10 / 6 / 3 | 6 / 4 / 2 | 1 / 0 / 0 |
| No deck | 8 / 0 / 0 | 6 / 5 / 0 | 7 / 4 / 0 | 4 / 4 / 2 | 3 / 2 / 4 | 1 / 0 / 0 |
| Shared by two decks | 4 / 0 / 0 | 10 / 9 / 1 | 8 / 26 / 4 | 0 / 12 / 10 | 0 / 1 / 0 | 0 / 0 / 0 |

Two pools are one card over the target: Magisterial has three rares in Tier III, and Expansionist has five uncommons in Tier IV. The shared cards are heavy in uncommons in Tier II. The hand rolls the rarity first, so this does not make uncommons more frequent.

### Rules that this list keeps

- A small town has 9 or fewer citizens. A large town has 12 or more. Every deck uses the same two numbers.
- A "celebrating" town is a town with a finished project's effect, which lasts ten turns.
- A yield that grows by a percentage starts in Tier III.
- No new card has a cap. These live cards have a limit today, and they keep it until you say otherwise:
  - The Imperial Highways: "+3% to Great Work points sent by your towns per connected town (at most +45%)."
  - The Pacified Marches: "+1 authority and +5 culture for each barbarian camp you have cleared, at most +8 and +40."
  - The Marshalate: "Your great generals' aura gives +1 more strength for each great general you have gained this game, at most +5."
  - The Brick Kilns: "Gains +1 science and +1 gold for your empire each time you finish a building, at most +20."
  - The Votive Accounts: "Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20."
  - The New Code: "Capturing a city deals you a free Order hand, at most once every ten turns."

## 2. Commerce

The four builds:

- **Trading posts:** long routes and many different luxuries pay your empire.
- **Luxury estates:** many copies of one luxury, on improved hexes.
- **Market towns:** a few large towns full of gold buildings.
- **The purse:** you buy units and buildings, and each purchase pays again.

**What competes:** Trading posts and luxury estates compete for the same luxuries. One wants you to trade for different ones, and the other wants copies of one. Market towns and the purse compete for gold: one makes it slowly in a town, and the other spends it.

| | 0 | I | II | III | IV |
|---|---|---|---|---|---|
| After (common / uncommon / rare) | 6 / 3 / 1 | 8 / 4 / 1 | 8 / 4 / 1 | 10 / 6 / 2 | 6 / 4 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (23)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Bargain Tables | 0 common | Civic | Buying a unit or a building grants 10 culture. | the purse | existing |
| The Cargo Seals | 0 common | Economic | Improved luxury hexes gain +2 gold. | luxury estates | existing |
| The Packed Saddles | 0 common | Economic | Your trade routes may run 25% further. | trading posts | existing |
| The Stall Rents | 0 common | Economic | Finishing a building grants 10 gold. | market towns | existing |
| The Clearing of the Groves | 0 uncommon | Economic | Improving a luxury hex grants 25 gold and 10 culture. | luxury estates | existing |
| The Weights of the Agora | 0 uncommon | Economic | Your capital gains +1 gold and +1 culture for each building it holds. | market towns | existing |
| The Open Tab | 0 rare | Economic | You may buy with gold you do not have, down to a debt of 100 gold. | the purse | existing |
| The Quartermasters' Contracts | II common | Economic | Buying a building grants its town 25 food and 25 production. | the purse | existing |
| The Merchant Adventurers | II rare | Wildcard | You may start trade routes from any town that holds your trading post. | trading posts | NEW SHAPE: a new place to start a trade route |
| The Caravan Cooks | III common | Economic | Your trade routes pay their origin +5 food and +5 production. | trading posts | existing |
| The Damask Looms | III common | Economic | Your empire gains +4 gold and +2 science for each extra copy of a luxury you hold. | luxury estates | existing |
| The Exchange Floors | III common | Economic | Gold buildings give +4 production. | market towns | existing |
| The Mercers' Chapels | III common | Civic | Gold buildings give +3 culture and +1 happiness. | market towns | existing |
| The Paiza | III common | Economic | Your trade routes of 12 or more hexes pay +6 gold and +4 science. | trading posts | existing |
| The Provisioners | III common | Economic | Buying a building grants its town food equal to a fifth of the gold paid. | the purse | existing |
| The Sugar Estates | III common | Economic | Improved luxury hexes gain +3 food and +3 production. | luxury estates | existing |
| The Weigh Houses | III common | Economic | Towns with a Market gain +6 gold and +4 food. | market towns | existing |
| The Auction Rooms | IV common | Economic | Your capital gains +4 production and +4 culture for each building you have bought. | the purse | existing |
| The Company Ships | IV common | Economic | Your trade routes pay +8 gold and +5 culture. | trading posts | existing |
| The Factors | IV common | Civic | Each town that holds your trading post gives your empire +4 science and +4 food. | trading posts | existing |
| The Great Estates | IV common | Economic | Improved luxury hexes gain +6 gold and +4 science. | luxury estates | existing |
| The Joint-Stock Houses | IV common | Economic | Gold buildings give +8 production. | market towns | existing |
| The Plantation Isles | IV uncommon | Economic | Your capital gains +4% gold and +4% production for each copy you hold of the luxury you hold most of. | luxury estates | NEW SHAPE: your main luxury |

### Changes (14)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Nest Egg <!-- id:smallTheNestEgg --> | I common | Your capital gains +1 culture for every 40 gold in your treasury. | Your capital gains +2 culture for each building you have bought. | Saving gold is one rare side road now. This card moves to buying. |
| The Tenant Farms <!-- id:theTenantFarms --> | I uncommon → I common | An improved luxury hex gains +1 gold for each improved hex beside it. | The same text. | A plain support card for estates. The tier needs commons. |
| The Aerarium <!-- id:theAerarium --> | II common | +1 happiness for every 150 gold in your treasury. | Gold buildings give +1 happiness. | It read the treasury. Market towns need happiness to grow. |
| The Merchants' Inns <!-- id:theMerchantsInns --> | II uncommon → II common | Your trade routes to a town that holds your trading post pay +3 gold, and pay their origin +3 production. | The same text. | It supports trading posts and works without them after one route. The tier needs commons. |
| The Putting-Out Houses <!-- id:thePuttingOutHouses --> | II uncommon → II common | Improved luxury hexes gain +1 science for each gold building in their town. | The same text. | It works alone and supports two builds, so it is a common. |
| Civic Receipts <!-- id:smallCivicReceipts --> | III uncommon → III common | Buying a building grants science and culture equal to 15% of the gold or faith paid. | The same text. | A plain payment for buying. The tier needs commons. |
| The Scholars' Roads <!-- id:smallTheScholarsRoads --> | III common | A trade route to a town that holds your trading post pays twice its science and culture. | Your trade routes to a town that holds your trading post pay +4 science and +4 culture. | A doubler becomes a plain number. It no longer needs other route cards first. |
| The Cloth Halls <!-- id:smallTheClothHalls --> | III rare → III uncommon | Your empire gains +2 science and +2 culture for each building you have bought this game. | The same text. | It rewards one build and breaks no rule, so it is an uncommon. |
| The Monopoly <!-- id:theMonopoly --> | III rare → III uncommon | For each luxury that only you hold, every town gains +5 gold and +3 culture. | For each luxury that only you hold, your capital gains +15 gold and +10 culture. | It paid every town. Now it pays one place. |
| The Latifundia <!-- id:theLatifundia --> | III uncommon → III rare | Improved luxury hexes pay twice their yields. | Improved hexes of the luxury you hold most of pay three times their yields. | A doubler for every luxury becomes a reward for copies of one. NEW SHAPE: your main luxury. |
| Money at Work <!-- id:moneyAtWork --> | IV rare → IV common | Each town gains +1 science for every 4 gold it makes each turn. | Each town gains +1 science for every 6 gold it makes each turn. | Plain and useful to many. A smaller rate suits a common. |
| The Arte di Calimala <!-- id:theArteDiCalimala --> | IV rare → IV uncommon | Your gold buildings count twice for your cards. | Your gold buildings count three times for your cards in the town that holds the most of them. | A doubler for every town becomes a reward for one great market. NEW SHAPE: the best town. |
| The Spice Exchange <!-- id:smallTheSpiceExchange --> | III rare → IV uncommon | Every city gains +2% science and +2% culture for each different luxury you hold. | Your capital gains +4% science and +4% culture for each different luxury you hold. | It paid every town. It is now the late payoff for different luxuries. |
| The World's Fair <!-- id:theWorldsFair --> | IV rare → IV uncommon | Goal: trade with four empires. Reward: your trade routes to other empires pay twice as much. | The same text. | A commission that points to one build, so it is an uncommon. |

### Cuts (9)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Tally Sticks <!-- id:theTallySticks --> | I common | Founding a town grants 40 gold. | Founding towns is the Expansionist's work, and it points to none of the four builds. |
| The Amber Road <!-- id:theAmberRoad --> | I uncommon | Every town gains +1 gold for each different luxury you hold. | It pays a number from the whole empire again in every town. Salt Tithes (+2 gold and +2 science for each different luxury you have improved) does the same job once. |
| The Grain Banks <!-- id:theGrainBanks --> | I uncommon | When a town with a Granary grows, gain 15 gold. | It reads Granaries and growth, which none of the four builds asks for. |
| The Royal Treasury <!-- id:theRoyalTreasury --> | I uncommon | Your capital gains +1 science for every 25 gold in your treasury. | Saving gold is one rare side road now (The Money Lenders: 4% interest on your treasury each turn). |
| The Convoy Season <!-- id:theConvoySeason --> | II uncommon | Your trade routes pay +1 gold for every two trade routes you run. | Each route pays for every other route, so the pay grows with the square of your routes. |
| A Guild Commission <!-- id:aGuildCommission --> | III uncommon | Goal: buy five buildings with gold or faith. Reward: a free great-person draft. | Merchant Princes (you may buy great-person drafts with gold) does the same job in the same tier. |
| The Bank of Saint George <!-- id:theBankOfSaintGeorge --> | III uncommon | Your empire gains +1 science for every 40 gold in your treasury. | Saving gold is one rare side road now (The Money Lenders: 4% interest on your treasury each turn). |
| The Deposit Banks <!-- id:theDepositBanks --> | IV uncommon | Towns with a gold building gain +1 science for every 100 gold in your treasury. | It pays the treasury again in every town, and saving is one rare side road now. |
| The Gold Florin <!-- id:theGoldFlorin --> | IV rare | Your treasury counts as twice its size for your cards. | An unconditional doubler for saving gold. |

### Moves to the no-deck pool (1)

| Card | Tier and rarity | Text | Why |
|---|---|---|---|
| The Gilded Scaffold <!-- id:theGildedScaffold --> | III rare | You may buy world wonders with gold. | A general wonder card. |

### Keep (30)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| Market Day <!-- id:marketDay --> | 0 common | Your capital gains +1 gold for every citizen. | any build |
| Travellers' Letters <!-- id:travellersLetters --> | 0 common | Your capital gains +2 science and +2 culture for each empire you have met. | trading posts |
| The Pathfinders' Company <!-- id:thePathfindersCompany --> | 0 uncommon | Scouts gain +1 sight and +1 movement. | trading posts |
| Salt Tithes <!-- id:smallCommerceSaltTithes --> | I common | +2 gold and +2 science for each different luxury you have improved. | trading posts |
| The Dye Works <!-- id:theDyeWorks --> | I common | Improved luxury hexes gain +2 culture. | luxury estates |
| The Emporia <!-- id:smallTheEmporia --> | I common | Hexes with a resource gain +1 food and +1 gold. | any build |
| The Estate Lands <!-- id:smallTheEstateLands --> | I common | Improving a luxury hex claims the unowned hexes beside it. | luxury estates |
| The Livery Halls <!-- id:theLiveryHalls --> | I common | Gold buildings provide +2 culture. | market towns |
| The Peddlers <!-- id:thePeddlers --> | I common | Each town gains +1 gold for every two citizens. | market towns |
| Commission: The Civic Benefactors <!-- id:commissionTheCivicBenefactors --> | I uncommon | Goal: spend 800 gold buying buildings. Reward: each building you have bought gives +1 food and +1 production. | the purse |
| The First Caravan <!-- id:smallTheFirstCaravan --> | I uncommon | On draft: gain a caravan, and room for one more trade route. | trading posts |
| The Planters' Charter <!-- id:thePlantersCharter --> | I uncommon | Unlocks the Plantation House, a building you buy with gold. The building gives +2 gold on each luxury resource its town owns, and lets you run one more trade route. | luxury estates |
| The Waystations <!-- id:theWaystations --> | I uncommon | Workers may build one waystation in each town, on a road: +2 gold, +1 science and +1 culture. Each of your trade routes that passes it gains the yields of its hex. | trading posts |
| The Open Market <!-- id:smallCommerceOpenMarket --> | I rare | Your gold buys 25% more. | the purse |
| Commercial Education <!-- id:smallCommercialEducation --> | II common | Gold buildings provide +3 science. | market towns |
| The Monsoon Fleets <!-- id:theMonsoonFleets --> | II common | Your sea trade routes pay +3 gold and +3 science. | trading posts |
| The Salt Road <!-- id:theSaltRoad --> | II common | Your trade routes pay their origin +3 food and +2 production. | trading posts |
| The Tea Horse Road <!-- id:theTeaHorseRoad --> | II common | Your trade routes give +1 gold and +1 culture for every six hexes they travel. | trading posts |
| Commission: The Champagne Fairs <!-- id:commissionTheChampagneFairs --> | II uncommon | Goal: have your trade routes pay you 80 yields a turn in total. Reward: you may run 3 more trade routes. | trading posts |
| Commission: The Hanse Towns <!-- id:commissionTheHanseTowns --> | II uncommon | Goal: hold a Market in six towns. Reward: a great merchant, and each Market gives +2 culture. | market towns |
| Private Patronage <!-- id:smallPrivatePatronage --> | II uncommon | Buying a building grants every town +2 gold and +2 science for ten turns. | the purse |
| The Entrepôt <!-- id:theEntrepot --> | II uncommon | Improved luxury hexes beside a customs house gain +3 gold and +2 culture. | luxury estates |
| The Bills of Exchange <!-- id:theBillsOfExchange --> | III uncommon | Buying anything with gold returns 30% of the gold paid, 5 turns later. | the purse |
| The Feitorias <!-- id:theFeitorias --> | III uncommon | Each town holding your trading post gives you +1 science and +1 culture for every two of its citizens. | trading posts |
| The Rialto <!-- id:theRialto --> | III uncommon | Towns with three or more gold buildings gain +25% gold and +25% science. | market towns |
| The Silk Caravans <!-- id:theSilkCaravans --> | III uncommon | Your trade routes pay +1 gold and +1 culture for each different luxury you hold. | trading posts |
| Merchant Princes <!-- id:merchantPrinces --> | III rare | You may buy great-person drafts with gold. | the purse |
| The Double Entry <!-- id:theDoubleEntry --> | IV rare | Cards that pay when you buy something pay twice. | the purse |
| The Money Lenders <!-- id:theMoneyLenders --> | IV rare | Earn interest equal to 4% of your treasury each turn, with no cap. | the purse |
| Commission: The Emperor's Alchemists <!-- id:theEmperorsAlchemists --> | Great Work common | Goal: spend 5000 gold buying. Reward: a bead. | the purse |

## 3. Scientific

The four builds:

- **Buildings and wonders:** science becomes production, and production becomes buildings that pay.
- **Scholars and academies:** great scholars, Academies and Symposiums.
- **Charters:** you research technologies that only a card can open.
- **The arsenal:** strategic resources, defensive buildings and military buildings pay science.

**What competes:** Buildings and scholars compete for the production of a town: a building or a Symposium. Charters and the arsenal compete for research: a side technology or the next military technology.

| | 0 | I | II | III | IV |
|---|---|---|---|---|---|
| After (common / uncommon / rare) | 6 / 3 / 1 | 8 / 4 / 1 | 9 / 5 / 1 | 10 / 6 / 2 | 6 / 4 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (31)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Bronze Smiths | 0 common | Economic | Hexes with a strategic resource gain +1 production and +1 science. | the arsenal | existing |
| The Counting Boards | 0 common | Civic | Finishing a building grants 10 science. | buildings and wonders | existing |
| The Field Notes | 0 common | Civic | Improving a hex grants 5 science. | charters | existing |
| The Hill Schools | 0 common | Civic | Towns on a hill gain +2 science. | scholars and academies | existing |
| The Stone Tallies | 0 common | Economic | Mines and quarries gain +1 science. | buildings and wonders | existing |
| The Surveying Tour | 0 uncommon | Civic | Your capital gains +1 science for each different kind of improvement it works. | scholars and academies | existing |
| The Disputations | I common | Civic | A Symposium pays twice its science. *(placeholder)* | scholars and academies | NEW SHAPE: holding a project |
| The Long Walls | I common | Military | Each defensive building gives +2 happiness. *(placeholder)* | the arsenal | existing |
| The Toolmakers' Charter | I common | Economic | Opens Improved Tools: farms, mines and quarries gain +1 food and +1 production. *(your proposal)* | charters | existing |
| The Guild of Builders | I uncommon | Economic | +30% production towards buildings. *(your proposal)* | buildings and wonders | existing |
| The Proceedings | I uncommon | Civic | Gains +1 science in your capital each time a Symposium is held in one of your towns. A great scholar's act counts once for each town. *(placeholder)* | scholars and academies | NEW SHAPE: holding a project |
| The Crowned Poets | II common | Civic | Holding a Symposium also grants culture and scholar renown equal to a quarter of its cost. *(placeholder)* | scholars and academies | NEW SHAPE: holding a project |
| The Drill Books | II common | Military | Military buildings give +3 science. | the arsenal | existing |
| The Engineers' Drawings | II common | Civic | Each empire building gives its town +4 science and +3 culture. | buildings and wonders | existing |
| The Mechanical Problems | II common | Economic | Towns that work an Academy gain +4 production. *(placeholder)* | scholars and academies | existing |
| The Reference Shelves | II common | Economic | Science buildings give +2 production and +2 culture. | buildings and wonders | existing |
| The Siege Engineers | II common | Military | Siege and ranged units gain +3 strength. | the arsenal | existing |
| The Painted Porch | II uncommon | Civic | Celebrating towns gain +4 production and +2 culture. *(placeholder)* | scholars and academies | NEW SHAPE: celebrating towns |
| The Wall Wardens | II uncommon | Military | Each defensive building gives +1 science and +1 happiness for each military unit in its town. *(placeholder)* | the arsenal | existing |
| The Wall-Builders' Charter | II uncommon | Civic | Opens Fortification, which unlocks the Bastion: +8 town defence and +2 science, and your units inside its town's borders gain +3 strength. *(placeholder)* | the arsenal | existing |
| The Book of Ingenious Devices | III common | Economic | Academies gain production equal to half their science. *(placeholder, moved from uncommon to common)* | scholars and academies | NEW SHAPE: part of one yield as another, on a place |
| The Cabinet of Models | III common | Civic | Your capital gains +5 science and +5 production for each charter technology you know. | charters | existing |
| The Powder Mills | III common | Military | Military and defensive buildings give +4 science and +2 production. | the arsenal | existing |
| The Garden School | III uncommon | Civic | Celebrating towns gain +20% science. *(placeholder)* | scholars and academies | NEW SHAPE: celebrating towns |
| The Feast of the Muses | III rare | Civic | Your towns celebrate for twice as long. *(placeholder)* | scholars and academies | NEW SHAPE: longer celebrations |
| The Charter Library | IV common | Civic | Your capital gains +10 science and +6 culture for each charter technology you know. | charters | existing |
| The Endowed Chairs | IV common | Civic | Each empire building gives its town +12 science and +4 happiness. | buildings and wonders | existing |
| The Great Laboratory | IV common | Economic | Academies gain +10 production and +6 food. | scholars and academies | existing |
| The Learned Journals | IV common | Civic | Science buildings give +6 culture. | buildings and wonders | existing |
| The Polytechnic | IV common | Military | Military buildings give +8 science and +6 production. | the arsenal | existing |
| The Annals of the School | IV uncommon | Civic | +4 culture in your capital for each Symposium you have held this game. *(placeholder, moved from Tier III and doubled)* | scholars and academies | NEW SHAPE: holding a project |

### Changes (14)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Elders' Lore <!-- id:theEldersLore --> | I uncommon → I common | Your capital gains +1 science for every two technologies you know. | The same text. | Plain, and useful to every Scientific player. |
| The Charter Rolls <!-- id:theCharterRolls --> | I uncommon → I rare | Your drafts contain an additional charter if one is available. | The same text. | It changes how your hands are dealt, so it is a rare. |
| The Paper-Makers' Charter <!-- id:thePaperMakersCharter --> | II common | Opens Papermaking, which unlocks the Scriptorium: +2 science, and +10% science beside an Academy. | Opens Papermaking, which unlocks the Scriptorium: +3 science, and +4 science more beside an Academy. | No percentage yields before Tier III. |
| The Royal Charter Commission <!-- id:theRoyalCharterCommission --> | II uncommon → II common | Goal: complete a charter technology. Reward: a great scholar and 100 culture. | The same text. | A short, plain goal for the charter build. The tier needs commons. |
| The House of Translation <!-- id:theHouseOfTranslation --> | II uncommon | Your trade routes pay their origin +2 science for each science building there. | The same text. | It reads trade routes and science buildings, so it moves to the cards that Commerce and Scientific share. New home: Commerce and Scientific. |
| The Blast Furnaces <!-- id:theBlastFurnaces --> | III uncommon → III common | A smelter gains +2 production and +2 science for each mine or quarry beside it. | The same text. | It supports the smelter and breaks no rule. The tier needs commons. |
| The Latin Quarter <!-- id:smallTheLatinQuarter --> | III uncommon → III common | Hexes on or beside an Academy gain +2 science and +1 culture. | The same text. | It supports Academies. The tier needs commons. |
| The Nizamiyya <!-- id:theNizamiyya --> | III common | Academies yield 50% more. | Academies gain +4 science and +2 culture. | A percentage on every Academy becomes a plain number for a common. |
| The Paper Road <!-- id:thePaperRoad --> | III uncommon | Your Academies gain +1 science for each town that holds your trading post. | The same text. | It reads trading posts and Academies, so it moves to the cards that Commerce and Scientific share. New home: Commerce and Scientific. |
| The Royal Academies <!-- id:theRoyalAcademies --> | III rare → III uncommon | +5% production and culture for each empire building you hold. | The same text. | It rewards one build and breaks no rule, so it is an uncommon. |
| The Hall of Worthies <!-- id:theHallOfWorthies --> | IV uncommon | Your science buildings yield twice as much. | Science buildings yield three times as much in the town that holds the most of them. | A doubler for every town becomes a reward for one great school town. NEW SHAPE: the best town. |
| The Invisible College <!-- id:theInvisibleCollege --> | IV rare → IV uncommon | On draft: choose two great scholars. | The same text. | A large one-time gift, not a broken rule. |
| The Collected Works <!-- id:theCollectedWorks --> | III rare → IV rare | Your great scholars may act twice. | The same text. | It moves up a tier. In Tier III it sat beside two other scholar rares. |
| The Maragha Observatory <!-- id:theMaraghaObservatory --> | IV rare | Your Academies pay twice their yields. | An Academy beside another Academy pays three times its yields. | A doubler for every Academy becomes a reward for where you place them. NEW SHAPE: a multiplier with a limit. |

### Cuts (8)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Royal Workshops <!-- id:theRoyalWorkshops --> | 0 common | Completing a technology grants 8 production in each of your towns. | You cut it in the workbench. |
| The Curators of Works <!-- id:smallTheCuratorsOfWorks --> | I common | Public works give +1 science and +1 happiness. | Public works belong to the Expansionist, whose Thermae (each public work gives its town +2 science) does this job. |
| The Astronomical Diaries <!-- id:theAstronomicalDiaries --> | I uncommon | Gains +1 science and +1 culture in your capital each time one of your towns grows past eight citizens. | It reads towns growing past eight. That is the Expansionist's work, and it fits neither small nor large towns. |
| The Copyists <!-- id:theCopyists --> | II common | Towns with a Library gain +3 culture. | You cut it in the workbench. |
| The Reading Rooms <!-- id:smallTheReadingRooms --> | II common | Towns with a Library gain +1 happiness for every four citizens. | You cut it in the workbench. |
| The Scribes' Hall <!-- id:smallScientificTheScribesHall --> | II common | Libraries give +3 science. | You cut it in the workbench. |
| The Dedications <!-- id:smallTheDedications --> | II uncommon | Gaining a science building or an empire building grants culture equal to its production cost. | You cut it in the workbench. |
| The Translation Movement <!-- id:theTranslationMovement --> | II uncommon | Technologies of an age before your newest cost you a third less research. | You cut it in the workbench. |

### Keep (26)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| The Scribes <!-- id:theScribes --> | 0 common | +1 science in every town and +1 science in your capital. | any build |
| The Clay Map <!-- id:theClayMap --> | 0 uncommon | Scouts gain +1 sight and receive double bonuses from discoveries. | charters |
| The Smelters' Charter <!-- id:theSmeltersCharter --> | 0 uncommon | Opens Smelting: workers may build one smelter in each town: +1 production, and +1 production and +1 science more for each mine or quarry beside it. | charters |
| The House of Life <!-- id:theHouseOfLife --> | 0 rare | Your capital gains science equal to half its production. | buildings and wonders |
| The Royal Estates <!-- id:theRoyalEstates --> | I common | Each empire building gives its town +3 food and +3 production. +50% production towards empire buildings. | buildings and wonders |
| The Scholars' Fame <!-- id:theScholarsFame --> | I common | Completing a technology grants scholar renown equal to a twentieth of its cost. | scholars and academies |
| The Sky Watchers <!-- id:theSkyWatchers --> | I common | Completing a technology grants faith equal to a tenth of its cost. | charters |
| The Surveyors' Charter <!-- id:theSurveyorsCharter --> | I common | Opens Surveying: you may build the Aqueduct early, and workers may dig one qanat in each town, on flat land beside a hill or a mountain: +2 food and +1 production, and +1 food more for each hill or mountain beside it. The hexes within one hex of a qanat have fresh water. | charters |
| Commission: The Old Learning <!-- id:theOldLearning --> | I uncommon | Goal: know every technology of the first age. Reward: choose a great scholar. | scholars and academies |
| The Librarians' Charter <!-- id:theLibrariansCharter --> | I uncommon | Opens Cataloguing, which unlocks the Mouseion: +4 scholar renown, and +2 culture for each empire building you hold. | charters |
| The Royal Tutors <!-- id:smallTheRoyalTutors --> | II common | +2 scholar renown each turn for each science building. | scholars and academies |
| The Archivists' Charter <!-- id:theArchivistsCharter --> | II uncommon | Opens Record-Keeping, which unlocks the Great Archive, one in your empire: +5 science for each charter you hold. | charters |
| The Printers' Charter <!-- id:thePrintersCharter --> | II uncommon | Opens Printing: +2 trade routes, and you may build the Aldine Press, one in your empire: +1 culture for each technology you know. | charters |
| The Invitations <!-- id:theInvitations --> | II rare | The first time you complete each empire building, gain a great scholar. | buildings and wonders |
| The Doctorate <!-- id:theDoctorate --> | III common | Gaining a great scholar grants culture equal to eight turns of your culture. | scholars and academies |
| The Instrument-Makers' Charter <!-- id:stargazersCharter --> | III common | Opens Instrument-Making, which unlocks the Orrery. | charters |
| The Laboratories <!-- id:theLaboratories --> | III common | Science buildings give +10% production. | buildings and wonders |
| The Old Academy <!-- id:smallTheOldAcademy --> | III common | Academies gain +3 food and +3 production. | scholars and academies |
| The Arsenal <!-- id:theArsenal --> | III uncommon | Military units you gain in a town that works a smelter start as Veterans. | the arsenal |
| The Gunfounders' Charter <!-- id:theGunfoundersCharter --> | III uncommon | Opens Gunfounding, which unlocks the Tophane: its town builds military units 50% faster, with +4 strength. | the arsenal |
| The Lecture Halls <!-- id:smallTheFoundingGift --> | III uncommon | An Academy gains +2 science for each science building in its town. | scholars and academies |
| The Lynx-Eyed Academy <!-- id:theLynxEyedAcademy --> | III uncommon | Goal: hold three Academies. Reward: a great scholar, and Academies gain +5 science and +5 culture. | scholars and academies |
| The Second Seat <!-- id:theSecondSeat --> | III rare | You may build a second copy of all empire buildings, while this is active. | buildings and wonders |
| The Great Catalogue <!-- id:theGreatCatalogue --> | IV common | +10% to Great Work points sent by your towns per charter you hold. | charters |
| Commission: The Sum of Knowledge <!-- id:theSumOfKnowledge --> | IV uncommon | Goal: research every technology of the first three ages except charter technologies. Reward: +2 production in your capital per technology you know. | charters |
| The Book of Secrets <!-- id:theBookOfSecrets --> | Great Work common | On draft: choose a technology of age 5 to learn, excluding repeatable technologies. | charters |

## 4. Expansionist

The four builds:

- **New towns:** many towns of 9 or fewer citizens.
- **Great cities:** six or fewer towns, each with 12 or more citizens.
- **Worked land:** many kinds of improvement, and unique improvements.
- **Roads and public works:** connected towns and public works.

**What competes:** New towns and great cities exclude each other. One counts towns of 9 or fewer citizens, and the other works only while you hold six or fewer towns. Worked land and roads compete for the time of your workers.

| | 0 | I | II | III | IV |
|---|---|---|---|---|---|
| After (common / uncommon / rare) | 7 / 3 / 1 | 9 / 5 / 1 | 9 / 5 / 2 | 10 / 6 / 2 | 6 / 5 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (10)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Terraced Slopes | II common | Economic | Improved hexes on hills gain +2 production and +1 food. | worked land | existing |
| The Village Headmen | II common | Civic | Towns of 9 or fewer citizens gain +2 gold and +2 science. | new towns | existing |
| The Field Boundaries | III common | Civic | Each town gains +3 culture for each different kind of improvement it works. | worked land | existing |
| The Paved Streets | III common | Economic | Connected towns gain +5 science and +4 gold. | roads and public works | existing |
| The Water Stairs | III common | Civic | Each public work gives its town +4 culture and +3 gold. | roads and public works | existing |
| The Great Theatres | IV common | Civic | Towns of 12 or more citizens gain +1 culture for each citizen. | great cities | existing |
| The Improved Estates | IV common | Economic | Unique improvements gain +6 production and +6 science. | worked land | existing |
| The Post Roads | IV common | Economic | Connected towns gain +8 gold and +6 culture. | roads and public works | existing |
| The Settled Frontier | IV common | Economic | Towns of 9 or fewer citizens gain +8 science and +8 production. | new towns | existing |
| The Storehouses | IV common | Economic | Improved resource hexes gain +5 production and +3 food. | worked land | existing |

### Changes (25)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Fish Weirs <!-- id:theFishWeirs --> | 0 common → 0 uncommon | Workers may build one fish weir in each town, on a coast or lake tile beside a sea resource: +3 food and +1 production, and +1 food more for each water tile beside it. | The same text. | It adds a new choice for your workers, so it is an uncommon. |
| The Orchards <!-- id:theOrchards --> | 0 common → 0 uncommon | Workers may plant one orchard in each town, in forest or jungle: +2 food and +2 gold, and +1 gold more for each forest or jungle hex beside it. | The same text. | It adds a new choice for your workers, so it is an uncommon. |
| The Daughter Towns <!-- id:theDaughterTowns --> | I common | Each town gains +1 food and +1 production for each other town of yours within six hexes. | Each town with another of your towns within five hexes gains +2 food and +2 production. | Each town paid for every other town, so the pay grew with the square of your towns. |
| The Mill Ponds <!-- id:theMillPonds --> | I uncommon → I common | Workers may dig one mill pond in each town, beside a river: +2 food and +2 production. It counts as a public work. | The same text. | It supports two builds and works alone. The tier needs commons. |
| The Royal Post <!-- id:theRoyalPost --> | I uncommon → I common | +1 authority for each connected town. | The same text. | Plain support for connected towns. |
| The Metropolis <!-- id:theMetropolis --> | I uncommon | Your capital gains +2 food and +2 production for each town you hold. | Your capital gains +2 food and +2 production for each of your towns of 9 or fewer citizens. | It paid the same to many towns and to great cities. Now it pays one build. |
| The Harvest Homes <!-- id:theHarvestHomes --> | II uncommon → II common | When a town grows, it gains culture equal to three times its new population. | The same text. | Plain support for growth. The tier needs commons. |
| The Itinerary <!-- id:theItinerary --> | II uncommon → II common | For every two connected towns, each connected town gains +1 gold. | Connected towns gain +3 gold and +1 culture. | Each town paid for every other town. Now each pays for itself. |
| The Public Gardens <!-- id:thePublicGardens --> | II uncommon → II common | Each public work gives +1 happiness. | The same text. | Plain support for public works. The tier needs commons. |
| The Thermae <!-- id:theThermae --> | II uncommon → II common | Each public work gives its town +2 science. | The same text. | Plain support for public works. The tier needs commons. |
| Commission: Marble for Brick <!-- id:commissionMarbleForBrick --> | II rare → II uncommon | Goal: hold 10 public works. Reward: a great engineer, and each public work gives its town +2 culture. | The same text. | A commission that points to one build, so it is an uncommon. |
| The Vici <!-- id:theVici --> | II uncommon | Your towns of 7 or fewer citizens cost no happiness. | Your towns of 9 or fewer citizens cost no happiness. | A small town is 9 citizens or fewer in every deck. |
| Veteran Colonies <!-- id:veteranColonies --> | II uncommon | A military unit with a rank in one of your towns may retire. The town gains two citizens, and a lasting +4 food and +4 production for each rank the unit holds. | The same text. | It reads military ranks, so it moves to the cards that Dominion and Expansionist share. New home: Dominion and Expansionist. |
| The Master Builders <!-- id:theMasterBuilders --> | I uncommon → II rare | You may build a second of each unique improvement in each town. | The same text. | It breaks a rule, so it is a rare. It moves up a tier, when unique improvements are common. |
| The Polders <!-- id:thePolders --> | III uncommon → III common | Workers may build one polder in each town, on a coast tile beside three of your land tiles: +3 food and +2 production, and +1 food more for each farm beside it. | Workers may build one polder in each town, on a coast tile beside three of your land tiles: +3 food and +2 production, and +1 food more for each improved hex beside it. | It read farms. |
| The Provincial Assemblies <!-- id:theProvincialAssemblies --> | III uncommon → III common | Every town gains +1 science and +1 culture for every two towns you hold. | Towns of 9 or fewer citizens gain +4 science and +4 culture. | It paid a count of towns again in every town. Now each town pays for itself. |
| The Roman Peace <!-- id:theRomanPeace --> | III uncommon → III common | While you hold eight or more towns, each of your towns gives +1 happiness. | The same text. | Plain happiness for the build that lacks it. |
| Bread and Circuses <!-- id:breadAndCircuses --> | III uncommon | Citizens above ten cost half their happiness. | Citizens above twelve cost half their happiness. | A large town is 12 citizens or more in every deck. |
| The Megalopolis <!-- id:theMegalopolis --> | III rare → III uncommon | Each town gains +2 science and +2 production for each citizen above ten. | Each town gains +3 science and +3 production for each citizen above twelve. | A large town is 12 citizens or more. It rewards one build, so it is an uncommon. |
| The Imperial Highways <!-- id:theImperialHighways --> | IV uncommon → IV common | +3% to Great Work points sent by your towns per connected town (at most +45%). | The same text. | Plain support for the Great Work. |
| The Keeps <!-- id:theKeeps --> | IV rare → IV uncommon | Workers may build one Keep in each town. A Keep gains the yields of every tile around it. | The same text. | A new choice for your workers. It rewards well improved land. |
| The Mother City <!-- id:theMotherCity --> | IV rare → IV uncommon | Your capital gains +1 production and +1 culture for each citizen in your connected towns. | The same text. | It rewards one build and breaks no rule, so it is an uncommon. |
| The Water Boards <!-- id:theWaterBoards --> | IV uncommon | Your public works yield twice as much. | Public works in your capital yield three times as much. | A doubler for every town becomes a reward for building them all in the capital. NEW SHAPE: a multiplier with a limit. |
| The Lustrum <!-- id:theLustrum --> | IV rare | For your cards, your towns count as having twice their citizens. | While you hold six or fewer towns, your towns count as having twice their citizens for your cards. | The first two builds must exclude each other. NEW SHAPE: a multiplier with a limit. |
| The Municipal Charters <!-- id:theMunicipalCharters --> | IV rare | Each of your towns counts as two towns for your cards. | Your towns of 9 or fewer citizens count as two towns each for your cards. | The first two builds must exclude each other. NEW SHAPE: a multiplier with a limit. |

### Cuts (11)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| Smallholdings <!-- id:smallholdings --> | 0 common | Worked farms and pastures gain +1 food and +1 gold. | A farm card. |
| The Three Sisters <!-- id:theThreeSisters --> | I common | Farms beside a plantation or pasture gain +2 food and +2 production. | A farm card, and its condition names three improvements. |
| The Clerks of Works <!-- id:smallTheClerksOfWorks --> | I uncommon | Each public work gives +1 renown toward great engineers each turn. | A second card for public works in a tier that has four. |
| The Land Registry <!-- id:theLandRegistry --> | I uncommon | Gains +2 food and +2 production in your capital each time you build a unique improvement. | The Makers of Land (gains +1 science and +1 culture for every 2 improvements you build) does the same job in the same tier. |
| The Ever-Normal Granaries <!-- id:theEverNormalGranaries --> | II uncommon | Each Granary gives +1 food to every other connected town within six hexes. | Each Granary pays every town near it, so the pay grows with the square of your towns. |
| The Travelling Masons <!-- id:theTravellingMasons --> | II uncommon | Connected towns gain +1 science and +1 production for each different public work within six hexes. | Each public work pays every town near it, so the pay grows with the square of your towns. |
| The Water Tribunal <!-- id:theWaterTribunal --> | II uncommon | Improved hexes gain +1 food in towns with three or more public works. | The Public Works (each public work gives its town +2 food and +2 production) already pays food for the same towns. |
| The Barays <!-- id:theBarays --> | III uncommon | Workers may dig one baray in each town, on flat land beside a river: +2 food, and +2 production for each farm beside it. | A farm card. |
| The Mit'a <!-- id:theMita --> | III uncommon | Needs a levy. A citizen spent on a levy returns to its town twenty turns later. | It pays only a player who holds a levy card, and it counts turns. |
| The Same Track <!-- id:theSameTrack --> | III rare | Each public work also pays its yields to every other connected town within six hexes. | Each public work pays every connected town near it, so the pay grows with the square of your towns. |
| The Age of Improvement <!-- id:theAgeOfImprovement --> | IV rare | The bonuses your cards give to improved tiles are doubled. This includes Doctrines, wonders and great people. | An unconditional doubler for every improved hex card. |

### Keep (40)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| Commission: The Three Tribes <!-- id:commissionTheThreeTribes --> | 0 common | Goal: hold three towns. Reward: +3 authority. | new towns |
| Granary Levies <!-- id:expansionistGranaryLevies --> | 0 common | When a city grows in population, gain 15 production | great cities |
| Sweet Water <!-- id:sweetWater --> | 0 common | Tiles beside a river or lake gain +1 food. | great cities |
| The Master of Works <!-- id:theMasterOfWorks --> | 0 common | Towns build public works 100% faster. | roads and public works |
| The Road Home <!-- id:theRoadHome --> | 0 common | Each town you found or capture is joined to your nearest town by road. | roads and public works |
| The Transhumance <!-- id:theTranshumance --> | 0 common | Pastures and camps gain +1 production and +1 culture. | worked land |
| The Woodwards <!-- id:theWoodwards --> | 0 common | Lumber mills and camps gain +1 production and +1 science. | worked land |
| The Seed Grain <!-- id:smallTheSeedGrain --> | 0 uncommon | Towns you found start with 3 extra hexes. | new towns |
| The Patient Harvest <!-- id:thePatientHarvest --> | 0 rare | Towns keep 30% of their food when they grow. | great cities |
| Levy of the Land <!-- id:levyOfTheLand --> | I common | A town may spend a citizen for production equal to the food it took to grow. Once every five turns. | great cities |
| The Centuriation <!-- id:theCenturiationGrid --> | I common | Improved hexes beside a town centre gain +1 food and +1 production. | worked land |
| The Land Hunger <!-- id:theLandHunger --> | I common | Towns build settlers 50% faster. Your gold buys 50% more settlers. | new towns |
| The Public Works <!-- id:thePublicWorks --> | I common | Each public work gives its town +2 food and +2 production. | roads and public works |
| The Road Towns <!-- id:theRoadTowns --> | I common | Connected towns gain +4 production and +1 happiness. | roads and public works |
| The Three-Field System <!-- id:theThreeFieldSystem --> | I common | A town gains +2 production for each different kind of improvement it works. | worked land |
| Outposts <!-- id:outposts --> | I uncommon | Workers may plant one outpost for each town, on an unowned hex within three hexes of its border. It claims its hex and the ring around it. | new towns |
| The Aediles <!-- id:smallTheAediles --> | I uncommon | Gains +2 production and +2 culture in your capital each time you finish a public work. | roads and public works |
| The Grain Census <!-- id:theGrainCensus --> | I uncommon | Gains +1 production and +1 gold each time a town grows past its largest size. | great cities |
| The Makers of Land <!-- id:smallTheMakersOfLand --> | I uncommon | Gains +1 science and +1 culture for every 2 improvements you build. | worked land |
| The Staked Claims <!-- id:theStakedClaims --> | I rare | Each town you found claims every unowned hex within two hexes of it. | new towns |
| Old Workings <!-- id:smallOldWorkings --> | II common | Mines, quarries and lumber mills gain +2 production. | worked land |
| The Great Households <!-- id:theGreatHouseholds --> | II common | Each town gains +1 production for every 2 citizens. | great cities |
| The Mansiones <!-- id:theMansiones --> | II common | Connected towns gain +2 culture for each public work. | roads and public works |
| Commission: The Reclaimed Lands <!-- id:smallCommissionTheReclaimedLands --> | II uncommon | Goal: build 8 unique improvements. Reward: unique improvements gain +2 food and +2 production. | worked land |
| The Breadbasket <!-- id:expansionistTheBreadbasket --> | II uncommon | A town told to stop growing adds its food surplus to its production. | great cities |
| The Colonists <!-- id:theColonists --> | II uncommon | Towns of at least six citizens may spend a citizen to raise a settler. | new towns |
| The Great Colonies <!-- id:theGreatColonies --> | II rare | Towns you found start with a fourth of the citizens of your largest town. | new towns |
| Commission: The Engineers' Yards <!-- id:theEngineersYards --> | III common | Goal: hold two manufactories. Reward: improvements beside a manufactory gain +3 production. | worked land |
| Commission: The Freedom of the City <!-- id:theFreedomOfTheCity --> | III common | Goal: hold three towns of 15 or more citizens. Reward: each of your towns of 15 or more citizens gains production equal to forty times its population. | great cities |
| Plenty <!-- id:plenty --> | III common | When a town grows, it gains production equal to five times its new population. | great cities |
| The Thousand Villages <!-- id:theThousandVillages --> | III common | +1 culture for every two citizens in your empire. | any build |
| Commission: The Dodecapolis <!-- id:commissionTheDodecapolis --> | III uncommon | Goal: hold ten towns. Reward: every town gains +3 food, +3 production and +3 culture. | new towns |
| The Book of Settlements <!-- id:smallTheBookOfSettlements --> | III uncommon | +2% production and gold for every town you have founded this game. | new towns |
| The Cadastre <!-- id:theCadastre --> | III uncommon | Unique improvements gain +2 science, and +1 more for each charter you hold. | worked land |
| The Staple Towns <!-- id:theStapleTowns --> | III uncommon | Connected towns gain +15% to the yield they make most of. | roads and public works |
| The Colonial Charters <!-- id:theColonialCharters --> | III rare | Towns you found start with each public work your capital holds. | new towns |
| The Roman Plan <!-- id:theRomanPlan --> | III rare | For your cards, connected towns count as holding each public work your capital holds. | roads and public works |
| The Domesday Survey <!-- id:theDomesdaySurvey --> | IV uncommon | Goal: own 120 hexes and work 40 improved tiles. Reward: each town gains +1 science for each improved tile it works. | worked land |
| The Million City <!-- id:theMillionCity --> | IV uncommon | Towns of twenty or more citizens gain +20% to every yield. | great cities |
| Commission: The Green Lion <!-- id:theGreenLion --> | Great Work common | Goal: hold 3 towns of 25 or more citizens. Reward: a bead, and +2 citizens in every town. | great cities |

## 5. Dominion

The four builds:

- **The garrison state:** units in towns, and defensive buildings, pay at home.
- **Campaigns and generals:** commissions with permanent rewards that need no chair.
- **Conquest:** captured towns pay.
- **Raiding:** kills and pillage pay, and cheap units may die.

**What competes:** The garrison state and raiding compete for the same units: they stand in a town or they go to fight. Conquest and raiding compete for the same enemy town: you keep its land whole or you pillage it.

| | 0 | I | II | III | IV |
|---|---|---|---|---|---|
| After (common / uncommon / rare) | 7 / 3 / 1 | 8 / 4 / 1 | 8 / 5 / 1 | 10 / 6 / 2 | 6 / 4 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (19)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| Commission: The First Trophies | 0 common | Wildcard | Goal: kill three units. Reward: military units gain +1 strength. | raiding | existing |
| Commission: The Long Patrol | 0 common | Wildcard | Goal: reveal 150 hexes. Reward: your capital gains +3 science and +3 culture. | campaigns and generals | existing |
| Commission: The Border Watch | I common | Wildcard | Goal: keep four units outside your borders at one time. Reward: your capital gains +5 gold and +5 production. | campaigns and generals | NEW SHAPE: units outside your borders |
| Commission: The Punitive Expedition | II common | Wildcard | Goal: pillage six hexes. Reward: pillaging a hex grants 40 production. | raiding | existing |
| Commission: The Winter Quarters | II common | Wildcard | Goal: keep a garrison in six towns at one time. Reward: garrisoned towns gain +2 food and +2 production. | the garrison state | existing |
| The Triumphal Rolls | II uncommon | Civic | Your capital gains +3 production and +3 culture for each commission you have fulfilled. | campaigns and generals | existing |
| Commission: The Eagles Abroad | III common | Wildcard | Goal: keep eight units outside your borders at one time. Reward: your capital gains +12 gold and +12 culture. | campaigns and generals | NEW SHAPE: units outside your borders |
| Commission: The Tally of Trophies | III common | Wildcard | Goal: kill twelve units. Reward: killing a unit grants 80 gold. | raiding | existing |
| The Burnt Fields | III common | Economic | Pillaging a hex grants 40 science and 40 gold. | raiding | existing |
| The Castle Towns | III common | Civic | Defensive buildings give +4 culture and +2 happiness. | the garrison state | existing |
| The Occupation Rolls | III common | Economic | Towns you captured gain +6 production and +4 science. | conquest | existing |
| The Campaign Ledger | III uncommon | Civic | Your capital gains +8 science and +8 culture for each commission you have fulfilled. | campaigns and generals | existing |
| The Razzia | III uncommon | Military | Killing a unit grants science and production equal to five times its strength. | raiding | existing |
| Commission: The Last Rampart | IV common | Wildcard | Goal: keep a garrison in ten towns at one time. Reward: garrisoned towns gain +10 production and +6 culture. | the garrison state | existing |
| Commission: The Thousand Banners | IV common | Wildcard | Goal: kill 25 units. Reward: military units gain +3 strength. | raiding | existing |
| The Fortress Academies | IV common | Civic | Defensive buildings give +6 science. | the garrison state | existing |
| The General Quarters | IV common | Economic | Citadels give +12 production and +10 science. | campaigns and generals | existing |
| The Governors | IV common | Economic | Towns you captured gain +12 production and +8 gold. | conquest | existing |
| The Scorched Earth | IV common | Civic | Pillaging a hex grants 100 science and 100 culture. | raiding | existing |

### Changes (14)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Bards' Praise <!-- id:theBardsPraise --> | 0 common → 0 uncommon | Killing a unit grants culture equal to its strength. | The same text. | It pays for what you do next, so it is an uncommon. |
| The Captured Arms <!-- id:theCapturedArms --> | 0 common → 0 uncommon | +1 science for every unit you have killed this game, no cap. | The same text. | It pays for what you do next, so it is an uncommon. |
| The Ver Sacrum <!-- id:dominionTheVerSacrum --> | 0 rare → 0 uncommon | On draft: gain a Settler and a melee unit. | The same text. | A strong gift, but it breaks no rule. |
| Honours of the Legion <!-- id:theWarHallSchools --> | I uncommon → I common | Each time one of your units earns a rank, gain science and culture equal to its strength. | The same text. | Ranks stay as support, so this is a common. |
| The Foederati <!-- id:dominionTheFoederati --> | I uncommon → I common | Clearing a barbarian camp adds 2 citizens to your capital. | The same text. | A plain payment for clearing camps. |
| Conquered Archives <!-- id:conqueredArchives --> | II common | Captured cities gain +5 science and +5 culture, and +5 more of each for each science building they hold. | Captured cities gain +3 science and +3 culture, and +3 more of each for each science building they hold. | Your note in the workbench. |
| Commission: The Chosen Men <!-- id:dominionTheChosenMen --> | III uncommon → III common | Goal: have three units become Elite. Reward: your Elite units gain +1 movement and ignore enemy zone of control. | The same text. | Ranks stay as support, so this is a common. |
| The Castellans <!-- id:dominionTheCastellans --> | III uncommon → III common | Towns gain +6 production for each military and defensive building. | The same text. | Plain support for the garrison state. The tier needs commons. |
| The Tagmata <!-- id:theTagmata --> | III uncommon → III common | Veteran and Elite units gain +5 strength. | The same text. | Ranks stay as support, so this is a common. |
| Standing Garrisons <!-- id:standingGarrisons --> | III common → III uncommon | Per garrisoned unit, the city gains +12% production and +12% culture. | The same text. | It pays more for each unit you add, so it points to a build. |
| The Limitanei <!-- id:theLimitanei --> | III rare → III uncommon | A garrisoned town works one more hex. | The same text. | It rewards one build, so it is an uncommon. |
| The Annexed Provinces <!-- id:dominionTheAnnexedProvinces --> | IV rare → IV uncommon | Each captured city you hold gives +5% science and +5% culture in every city, at most +25%. | Your capital gains +6% science and +6% culture for each captured town you hold. | It paid every town and needed a cap. Now it pays one place. |
| The Grand Army <!-- id:dominionTheGrandArmy --> | IV rare → IV uncommon | Your capital gains +6 science and +6 culture for each military unit you have. | Your capital gains +8 science and +8 culture for each town with a garrison. | It paid for a large army at peace. Now it pays for towns that are guarded. |
| The Marshalate <!-- id:dominionTheMarshalate --> | IV rare → IV uncommon | Your great generals' aura gives +1 more strength for each great general you have gained this game, at most +5. | The same text. | It rewards generals, so it is an uncommon. Its text already has a limit. |

### Cuts (9)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Tropaion <!-- id:theTropaion --> | I uncommon | Your capital gains +1 culture and +1 production for each unit you have killed, at most +15. | The Captured Arms (+1 science for every unit you have killed this game, no cap) does the same job one tier earlier. |
| The Field of Mars <!-- id:dominionTheFieldOfMars --> | II uncommon | Each time you complete a technology, every military unit you have gains 2 experience. | Ranks are support now, and three rank cards stay below Tier IV. |
| The Phalerae <!-- id:thePhalerae --> | II uncommon | Each time one of your units earns a rank, gain science and culture equal to four times its strength. | Honours of the Legion (each time one of your units earns a rank, gain science and culture equal to its strength) does this job. |
| The Victor's Works <!-- id:theVictorsWorks --> | II uncommon | In towns you captured, your gold buys 100% more. | Buying more with gold is Commerce's work. |
| The Veterans' Roll <!-- id:smallTheVeteransRoll --> | III uncommon | +1% science and culture for every rank your units have earned this game, at most +30%. | Ranks are support now, and it pays a percentage of the whole empire. |
| Up Through the Ranks <!-- id:upThroughTheRanks --> | III uncommon | Each time one of your units becomes an Elite, gain 250 renown, favouring great generals. | Ranks are support now, and it needs an army that has fought for a long time. |
| The Sacred Band <!-- id:theSacredBand --> | III rare | When one of your Elite units dies, gain a melee unit in your capital. It starts as a Veteran. | It needs an Elite unit to die, which is rare and not a plan. |
| The Huscarls <!-- id:theHuscarls --> | IV rare | Elite units in a garrison give twice the per-unit garrison bonuses of your other cards. | A doubler that needs Elite units and garrison cards at the same time. |
| The Varangian Guard <!-- id:theVarangianGuard --> | IV rare | Elite units may attack twice a turn. | It needs Elite units, and The Companion Cavalry (a unit of yours that kills a unit regains its movement and may attack again) does this job. |

### Keep (36)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| Blooded Spears <!-- id:dominionBloodedSpears --> | 0 common | Military units gain +2 strength. | any build |
| Sword and Plough <!-- id:dominionSwordAndPlough --> | 0 common | Each city with a garrison gains +1 culture and +2 production. | the garrison state |
| The Grain Tribute <!-- id:theGrainTribute --> | 0 common | +1 food and +1 production in every city. | any build |
| The Outriders <!-- id:theOutriders --> | 0 common | Clearing a barbarian camp grants 20 production to every town. | campaigns and generals |
| The Spear Makers <!-- id:theSpearMakers --> | 0 common | +40% production toward military units. Your gold buys 40% more military units. | any build |
| Blood Brothers <!-- id:bloodBrothers --> | 0 rare | A barbarian unit you kill joins your side. | raiding |
| Commission: Clear the Frontier <!-- id:dominionClearTheFrontier --> | I common | Goal: clear 2 barbarian camps. Reward: choose a great general. | campaigns and generals |
| Martial Law <!-- id:martialLaw --> | I common | Each garrisoned unit grants its city +2 happiness and +4 food. | the garrison state |
| The Division of Spoils <!-- id:theDivisionOfSpoils --> | I common | Clearing a barbarian camp grants 40 gold and 20 culture. | campaigns and generals |
| The Quartermasters <!-- id:dominionTheQuartermasters --> | I common | Worked strategic resources gain +3 food and +3 production. | any build |
| The Watch Fires <!-- id:theWatchFires --> | I common | Each town with a garrison gains +2 science. | the garrison state |
| Commission: The First Province <!-- id:dominionTheFirstProvince --> | I uncommon | Goal: capture a town. Reward: towns you captured gain +6 gold and +3 happiness. | conquest |
| The Captive Craftsmen <!-- id:theCaptiveCraftsmen --> | I uncommon | Gains +2 science and +2 production each time you pillage a hex. | raiding |
| The Gathering Host <!-- id:theGatheringHost --> | I uncommon | Gains +1 science and +1 culture each time you gain a military unit. | any build |
| The Pacified Marches <!-- id:thePacifiedMarches --> | I uncommon | +1 authority and +5 culture for each barbarian camp you have cleared, at most +8 and +40. | campaigns and generals |
| Songs of the Fallen <!-- id:songsOfTheFallen --> | I rare | Killing or losing a unit grants science and culture equal to twice its strength. | raiding |
| Commission: The Citadel Works <!-- id:dominionTheCitadelWorks --> | II common | Goal: hold two citadels. Reward: citadels gain +6 science and +6 general renown. | campaigns and generals |
| Stockpiles <!-- id:stockpiles --> | II common | Cities gain +4 food and +1 happiness per defensive building. | the garrison state |
| The Drill Masters <!-- id:theDrillMasters --> | II common | Garrisoned units gain 1 experience each turn. | the garrison state |
| The General Staff <!-- id:smallDominionTheGeneralStaff --> | II common | Each Barracks gives +5 production and +2 general renown. | campaigns and generals |
| The Training Cadre <!-- id:smallDrillManuals --> | II common | Units gained in a town with a Barracks start as Veterans. | the garrison state |
| Commission: Take the City <!-- id:dominionTakeTheCity --> | II uncommon | Goal: capture a city of 8 or more citizens. Reward: each city you capture grants 250 science and 250 culture per age. | conquest |
| Spoils of War <!-- id:spoilsOfWar --> | II uncommon | Gains +3 gold a turn each time you pillage a hex or plunder a trader, and pays 15 culture each time. | raiding |
| The Castle Demesne <!-- id:smallTheCastleDemesne --> | II uncommon | Citadels give +5 food and +5 production. | campaigns and generals |
| The Grass Crown <!-- id:dominionTheGrassCrown --> | II uncommon | Capturing a city grants 200 renown, favouring great generals, doubled if the city holds a wonder. | conquest |
| War Feeds Itself <!-- id:warFeedsItself --> | II rare | At the end of your turn, each of your units in enemy territory yields you its hex's yields. | raiding |
| Commission: The Victory Mint <!-- id:theVictoryMint --> | III common | Goal: hold three captured towns. Reward: capturing a city grants gold equal to forty times its population. | conquest |
| The Regimental Schools <!-- id:theRegimentalSchools --> | III common | Each garrisoned unit gives its town +6 science and +6 production. | the garrison state |
| The Bakufu <!-- id:theBakufu --> | III uncommon | A town with a citadel gains +25% production, science and culture. | campaigns and generals |
| The Tributary Kings <!-- id:theTributaryKings --> | III uncommon | Your capital gains +1 production and +1 gold for each citizen in towns you captured. | conquest |
| Pax Romana <!-- id:paxRomana --> | III rare | Towns you capture are pacified at once, and each gains +5 food and +5 production for good. | conquest |
| The Horde <!-- id:theHorde --> | III rare | Pillaging a hex also pillages every enemy improvement beside it. | raiding |
| Commission: The Grand Campaign <!-- id:dominionTheGrandCampaign --> | IV uncommon | Goal: capture three cities. Reward: a great general, and science and culture equal to forty times their population. | conquest |
| The Companion Cavalry <!-- id:dominionTheCompanionCavalry --> | IV rare | A unit of yours that kills a unit regains its movement and may attack again. | raiding |
| Vae Victis <!-- id:vaeVictis --> | IV rare | Your capture rewards are paid twice. | conquest |
| Commission: Solve et Coagula <!-- id:solveEtCoagula --> | Great Work common | Goal: capture 2 cities. Reward: a bead, and all your units heal fully. | conquest |

## 6. Devotion

The four builds:

- **Rites:** many towns keep rites.
- **Faith as money:** you buy buildings and people with faith.
- **Spreading by missions:** missions in towns abroad.
- **The common faith (NOT CONFIRMED):** your own towns follow your religion, and faith buildings raise happiness and authority.

**What competes:** Rites and faith as money compete for the same faith. Spreading and the common faith compete for the same religious units: they go abroad or they stay at home.

| | 0 | I | II | III | IV |
|---|---|---|---|---|---|
| After (common / uncommon / rare) | 8 / 2 / 1 | 12 / 5 / 1 | 9 / 5 / 1 | 10 / 6 / 2 | 6 / 4 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (13)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Oracle's Leave | 0 rare | Civic | Your capital may buy settlers with faith. | faith as money | existing |
| The Covenant | I rare | Civic | Your towns that follow your religion each use 1 less authority. | the common faith | existing |
| The Canon Law | II common | Civic | +1 authority for every two devout towns you hold. | the common faith | existing |
| The Confessors | II common | Civic | Devout towns gain +2 happiness. | the common faith | existing |
| The Mission Gardens | II common | Economic | Your capital gains +3 food and +3 production for each town abroad that holds your mission. | spreading by missions | NEW SHAPE: missions abroad |
| The Almshouses | III common | Economic | Faith buildings give +4 food and +1 happiness. | the common faith | existing |
| The Churchwardens | III common | Civic | Devout towns gain +6 production and +2 happiness. | the common faith | existing |
| The Mission Presses | III common | Civic | Your empire gains +5 science and +4 gold for each town abroad that holds your mission. | spreading by missions | NEW SHAPE: missions abroad |
| The Bishops' Granges | IV common | Economic | Your empire gains +4 gold and +4 production for each building you have bought with faith. | faith as money | existing |
| The Great Synods | IV common | Civic | Devout towns gain +10 culture and +3 happiness. | the common faith | existing |
| The Mission Colleges | IV common | Civic | Your empire gains +10 science for each town abroad that holds your mission. | spreading by missions | NEW SHAPE: missions abroad |
| The Perpetual Rites | IV common | Civic | Towns keeping a rite gain +10 production and +6 food. | rites | existing |
| The Chantry Endowments | IV uncommon | Economic | Gains +4 production and +4 culture in your capital each time you buy something with faith. | faith as money | existing |

### Changes (18)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Founding Vows <!-- id:theFoundingVows --> | I uncommon → I common | Goal: start three rites. Reward: 250 faith. | The same text. | A short, plain goal. |
| The Rogations <!-- id:theRogations --> | I uncommon → I common | Gains +1 faith and +1 culture each time a town starts a rite, and again for each ten turns it keeps one. | Gains +1 faith and +1 culture each time a town starts a rite. | It counted the turns that a rite had run. |
| The Sacred Precinct <!-- id:theSacredPrecinct --> | I uncommon → I common | Your capital gains +1 faith and +1 culture for each town you hold. | The same text. | A plain number for each town. |
| The Fetials <!-- id:theFetials --> | II uncommon → II common | Military units you gain in a town keeping a rite start as Veterans. | The same text. | A plain support card. |
| The Mission <!-- id:theMission --> | II uncommon → II common | Goal: convert two foreign towns. Reward: an Apostle and 300 culture. | The same text. | A plain goal for the missions build. The tier needs commons. |
| Pentecost <!-- id:pentecost --> | II rare → II uncommon | When a foreign town turns to your religion, your religion presses every town within four hexes of it. | The same text. | It rewards one build, so it is an uncommon. |
| The Offering Chests <!-- id:theOfferingChests --> | II rare → II uncommon | Your faith buys 25% more. | The same text. | It changes numbers, not rules, so it is an uncommon. |
| The Call to Prayer <!-- id:theCallToPrayer --> | III uncommon → III common | Opens Liturgy: your holy sites press your religion 6 hexes further. | The same text. | Plain support for holy sites. |
| The Consecration Feast <!-- id:theConsecrationFeast --> | III uncommon → III common | Finishing or buying a faith building grants its town food and culture equal to ten times its population. | The same text. | A plain payment for faith buildings. |
| The Naming Feasts <!-- id:theNamingFeasts --> | III uncommon → III common | Towns keeping a rite gain +1 food for each citizen. | The same text. | Plain support for rites. |
| The Psalter <!-- id:thePsalter --> | III uncommon → III common | Each rite a town starts grants science and culture equal to five times the town's population, and again for each ten turns it keeps the rite. | Each rite a town starts grants science and culture equal to five times the town's population. | It counted the turns that a rite had run. |
| The Conversion of Kings <!-- id:theConversionOfKings --> | III rare → III uncommon | Goal: convert a rival's capital. Reward: a Prophet and 1,000 culture. | The same text. | A commission that points to one build, so it is an uncommon. |
| The Rites Commonwealth <!-- id:smallTheRitesCommonwealth --> | II rare → III rare | A rite your capital starts is kept by every town you hold. | The same text. | It moves up a tier, so that Tier II has one rare for rites. |
| Commission: The Host Restored <!-- id:theHostRestored --> | IV uncommon → IV common | Goal: keep a rite in eight towns at once. Reward: your units heal an additional 20 in your towns. | The same text. | A plain goal for the rites build. |
| The Last Offering <!-- id:theLastOffering --> | IV uncommon → IV common | Your faith buys 50% more Great Work points. | The same text. | Plain support for the Great Work. |
| The Doctors of the Church <!-- id:theDoctorsOfTheChurch --> | IV rare → IV uncommon | Follower beliefs pay 150% more in your towns. | The same text. | It reads beliefs, which you choose, so it is an uncommon. |
| The Prince-Bishops <!-- id:thePrinceBishops --> | IV uncommon | Your faith buildings yield twice as much. | Faith buildings yield three times as much in devout towns of 12 or more citizens. | A doubler for every town becomes a reward for a few large ones. NEW SHAPE: a multiplier with a limit. |
| The Jubilee Year <!-- id:theJubileeYear --> | IV rare | Your rites pay twice. | Your rites pay twice in towns of 9 or fewer citizens. | A doubler for every town becomes the payoff for many small towns. NEW SHAPE: a multiplier with a limit. |

### Cuts (8)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Sacred Fields <!-- id:theSacredFields --> | 0 common | Farms gain +1 faith. | A farm card. |
| The Blessing of the Fields <!-- id:theBlessingOfTheFields --> | I common | Building an improvement grants 6 faith. | The Blessing of the House (finishing a building grants 10 faith) does a like job. |
| The Deep Shrines <!-- id:theDeepShrines --> | I common | Mines and quarries gain +1 faith. | Lay Offerings (pastures, camps and plantations gain +1 faith and +1 food) does the same job in this tier. |
| The Tithe Barns <!-- id:smallTheTitheBarns --> | I common | Cities with a Granary gain +1 faith and +1 production. | Finished commons in this tier are many, and it reads one small building. |
| The Daily Office <!-- id:theDailyOffice --> | I uncommon | Your empire gains +2 faith for each Order you hold. | It reads Orders, which is the Magisterial council. |
| The Offerings of Grain <!-- id:theOfferingsOfGrain --> | I uncommon | Towns gain food equal to half their faith. | One of three cards that turn a town's faith into something else. The Votive Gifts (towns keeping a rite gain production equal to half their faith) stays. |
| The Temple Treasury <!-- id:theTempleTreasury --> | I uncommon | Towns gain gold equal to half their faith. | One of three cards that turn a town's faith into something else. You declined the temple treasury as a build. |
| The Chapter Houses <!-- id:theChapterHouses --> | III common | Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each. | Each Cathedral pays every other Cathedral, so the pay grows with the square. |

### Keep (44)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| The Calling <!-- id:theCalling --> | 0 common | Your capital gains +2 faith, and +1 faith more for each point of spare authority. | the common faith |
| The First Offering <!-- id:theFirstOffering --> | 0 common | On draft: gain 20 faith and three free rerolls. | any build |
| The Healer-Priests <!-- id:theHealerPriests --> | 0 common | Your units gain +10 healing per turn in your own territory. | any build |
| The Household Gods <!-- id:theHouseholdGods --> | 0 common | +2 faith in every town. | any build |
| The Purification <!-- id:thePurification --> | 0 common | Clearing a barbarian camp grants 40 faith. | any build |
| The Roadside Altars <!-- id:theRoadsideAltars --> | 0 common | Claiming a discovery grants 15 faith and 15 gold. | any build |
| The Thank-Offerings <!-- id:theThankOfferings --> | 0 common | When a town grows, gain 8 faith. | the common faith |
| The Votive Stones <!-- id:theVotiveStones --> | 0 common | Luxury and bonus resource hexes gain +1 faith. | faith as money |
| The Megaliths <!-- id:theMegaliths --> | 0 uncommon | Workers may raise one stone circle in each town, on flat land: +2 faith and +1 culture, and +1 faith more for each pasture, camp or plantation beside it. | any build |
| The Royal Cult <!-- id:theRoyalCult --> | 0 uncommon | Your capital gains +1 faith for each citizen. | the common faith |
| First Rites <!-- id:devotionFirstRites --> | I common | Shrines give +2 faith and +1 culture. | rites |
| Lay Offerings <!-- id:smallLayOfferings --> | I common | Pastures, camps and plantations gain +1 faith and +1 food. | any build |
| The Blessing of the House <!-- id:theBlessingOfTheHouse --> | I common | Finishing a building grants 10 faith. | the common faith |
| The Foreign Gods <!-- id:theForeignGods --> | I common | Your capital gains +2 faith and +1 culture for each empire you have met. | spreading by missions |
| The Hearth Cults <!-- id:theHearthCults --> | I common | Each town gains +1 faith for every three citizens. | any build |
| The Pilgrim Staff <!-- id:thePilgrimStaff --> | I common | Spending faith grants culture equal to a fourth of it. | faith as money |
| The Processions <!-- id:theProcessions --> | I common | Towns keeping a rite gain +3 culture. | rites |
| The Temple Workshops <!-- id:theWaysideShrines --> | I common | Faith buildings give +1 food and +1 production each. | the common faith |
| The Votive Gifts <!-- id:theVotiveGifts --> | I common | Towns keeping a rite gain production equal to half their faith. | rites |
| Commission: The Lectisternium <!-- id:commissionTheLectisternium --> | I uncommon | Goal: hold a Shrine in three towns. Reward: you may hold one more god. | the common faith |
| The Creed <!-- id:theCreed --> | I uncommon | Your capital gains +3 faith and +3 culture for every god and belief you hold. | the common faith |
| The Hallowed Ground <!-- id:theHallowedGround --> | I uncommon | Towns keeping a rite gain +1 faith on each improved hex. | rites |
| The Octave <!-- id:devotionTheQuietHours --> | I uncommon | Your rites last twice as long. | rites |
| The Temple Scribes <!-- id:theTempleScribes --> | I uncommon | Your capital gains science equal to its faith. | the common faith |
| Consecrated Labor <!-- id:smallConsecratedLabor --> | II common | Towns with a Shrine may buy settlers and workers with faith. | faith as money |
| Mission Houses <!-- id:missionHouses --> | II common | Your missions open in five turns instead of ten, and press 50% harder in foreign towns. | spreading by missions |
| The Parish Schools <!-- id:theParishSchools --> | II common | Devout towns gain +3 science and +3 culture. | the common faith |
| The Temple Herds <!-- id:smallTheTempleHerds --> | II common | Pastures, camps and plantations gain +1 food and +1 production for each building that supplies faith in their town. | faith as money |
| Commission: The Synod <!-- id:commissionTheSynod --> | II uncommon | Goal: hold four devout towns. Reward: your religion may hold one more follower belief. | the common faith |
| The Gifts of the Faithful <!-- id:smallTheGiftsOfTheFaithful --> | II uncommon | Towns with a Shrine may buy culture and faith buildings with faith. | faith as money |
| The Living Hymnal <!-- id:theLivingHymnal --> | II uncommon | Your capital gains +3 science and +3 culture for every town in the world that follows your religion, with no cap. | spreading by missions |
| The Double Feast <!-- id:theDoubleFeast --> | II rare | Your towns may keep two rites at once. | rites |
| Temple Estates <!-- id:smallTempleEstates --> | III common | A holy site gains +2 food and +2 production for each improved hex beside it. | any build |
| The Cathedral Works <!-- id:theCathedralWorks --> | III common | Cathedrals give +8 science and +2 happiness. | the common faith |
| The Fabric Fund <!-- id:fabricFund --> | III common | Buying a building with faith grants its town production equal to a quarter of the faith paid. | faith as money |
| Commission: The Anointing <!-- id:commissionTheAnointing --> | III uncommon | Goal: start eight rites. Reward: towns keeping a rite gain +15% science and production. | rites |
| Commission: The Mass Baptisms <!-- id:theMassBaptisms --> | III uncommon | Goal: six foreign towns follow your religion. Reward: science and culture equal to twenty times the population of each foreign town that follows your religion. | spreading by missions |
| The Offered Stones <!-- id:theOfferedStones --> | III uncommon | +4 culture for each building you have bought with faith. | faith as money |
| The Pilgrim Towns <!-- id:thePilgrimTowns --> | III uncommon | Holy sites gain +1 production and +1 culture for each town in the world that follows your religion. | spreading by missions |
| The Settled Faith <!-- id:smallTheSettledFaith --> | III uncommon | Devout towns gain +15% science and culture. | the common faith |
| The Pious Masons <!-- id:thePiousMasons --> | III rare | Towns with a Cathedral may buy a half-built wonder with faith. | faith as money |
| The Year of Release <!-- id:theYearOfRelease --> | IV uncommon | On draft: gain faith equal to ten turns of your faith. | faith as money |
| The Great Commission <!-- id:theGreatCommission --> | IV rare | Goal: more than half the world's towns follow your religion. Reward: each town that follows your religion, at home or abroad, gives you +3 science and +3 culture. | spreading by missions |
| Commission: The Emerald Tablet <!-- id:theEmeraldTablet --> | Great Work common | Goal: have 10 foreign towns follow your religion. Reward: a bead, and a Prophet, trained in your capital free of upkeep. | spreading by missions |

## 7. Magisterial

The four builds:

- **The council:** many Orders, held and seated.
- **The great capital:** wonders and culture buildings in one city.
- **Great artists:** great-person works and Festivals.
- **The court:** friends, allies and independent towns pay your capital.

**What competes:** The great capital and great artists compete for the production of the capital: a wonder or a Festival. The council and the court compete for the same Civic chairs.

| | 0 | I | II | III | IV |
|---|---|---|---|---|---|
| After (common / uncommon / rare) | 6 / 3 / 1 | 8 / 4 / 1 | 8 / 5 / 1 | 10 / 6 / 3 | 6 / 4 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (29)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The First Colours | 0 common | Civic | Improved resource hexes in your capital gain +1 culture. | great artists | existing |
| The Monument Masons | 0 common | Civic | Monuments give +2 culture. | the great capital | existing |
| The Olive Branch | 0 common | Civic | While you are at war with nobody, your capital gains +3 culture and +2 gold. | the court | existing |
| The Reed Pens | 0 common | Economic | Drafting a card grants your capital 20 production. | the council | existing |
| The Ancestral Hall | 0 uncommon | Civic | Your capital gains +1 culture for each building it holds. | the great capital | existing |
| The Court Gifts | 0 uncommon | Civic | Completing an independent town's quest grants 40 culture and 40 gold. | the court | NEW SHAPE: a quest completed |
| The Chorus Trainers | I common | Civic | A Festival pays twice its culture. | great artists | NEW SHAPE: holding a project |
| The Guest-Friends | I common | Civic | Your capital gains +3 culture and +3 gold for each empire you are friends with. | the court | NEW SHAPE: friends and allies |
| The Court of Petitions | II common | Civic | Completing an independent town's quest grants 60 renown. | the court | NEW SHAPE: a quest completed |
| The Festival Grounds | II common | Civic | Celebrating towns gain +4 culture and +3 food. | great artists | NEW SHAPE: celebrating towns |
| The Odeon | II common | Civic | Culture buildings in your capital give +3 culture and +2 science. | the great capital | existing |
| The Resident Envoys | II uncommon | Civic | Your capital gains +2 culture and +2 science for each envoy you have. | the court | NEW SHAPE: envoys and patronage |
| Embassy Row | III common | Civic | Your capital gains +6 culture and +6 gold for each empire you are friends with. | the court | NEW SHAPE: friends and allies |
| The Court Painters | III common | Civic | Great-person works gain +4 culture and +3 science. | great artists | existing |
| The Painters' Company | III common | Civic | Celebrating towns gain +8 culture and +4 gold. | great artists | NEW SHAPE: celebrating towns |
| The Public Theatres | III common | Civic | Culture buildings give +4 food and +1 happiness. | any build | existing |
| The Rolls of Precedence | III common | Civic | Your capital gains +3 production and +3 faith for each card you have seated. | the council | existing |
| The Royal Theatre | III common | Civic | Culture buildings in your capital give +5 science and +4 production. | the great capital | existing |
| The Dionysia | III uncommon | Civic | Celebrating towns gain +20% culture. | great artists | NEW SHAPE: celebrating towns |
| The Tribute Bearers | III uncommon | Civic | Your capital gains +6 science and +6 culture for each independent town you are the patron of. | the court | NEW SHAPE: envoys and patronage |
| The Congress of Princes | III rare | Civic | Your capital gains science and culture equal to 10% of what each of your allies makes. | the court | NEW SHAPE: a share of an ally's yields |
| The Academy of Painting | IV common | Civic | Great-person works gain +8 culture and +6 production. | great artists | existing |
| The Carnival | IV common | Civic | Celebrating towns gain +15 culture and +10 gold. | great artists | NEW SHAPE: celebrating towns |
| The Grand Stage | IV common | Civic | Culture buildings in your capital give +12 culture. | the great capital | existing |
| The Hall of Minutes | IV common | Civic | Your capital gains +6 science and +6 production for each card you have seated. | the council | existing |
| The Palace of Audiences | IV common | Civic | Your capital gains +20 culture and +20 science for each of your allies. | the court | NEW SHAPE: friends and allies |
| The Town Embassies | IV common | Economic | Your capital gains +15 gold and +10 production for each independent town you are the patron of. | the court | NEW SHAPE: envoys and patronage |
| The Crown of Cities | IV uncommon | Civic | Your capital gains +4% culture and +4% production for each culture building and wonder it holds. | the great capital | existing |
| The Grand Alliance | IV rare | Wildcard | Your alliances pay you twice. | the court | NEW SHAPE: alliances that pay twice |

### Changes (16)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Prytaneion <!-- id:thePrytaneion --> | 0 uncommon → 0 common | Each town gains +1 food for each card you have seated. | The same text. | A plain number that counts something of yours. |
| The Court Scribes <!-- id:theCourtScribes --> | I uncommon → I common | Your capital gains +2 science for each card you have seated. | The same text. | A plain number that counts something of yours. |
| The Working Court <!-- id:theWorkingCourt --> | I rare | Towns with a Monument gain production equal to 20% of their culture. | Each Culture building gives production equal to its culture. | No percentage yields before Tier III. NEW SHAPE: part of one yield as another, on a place. |
| The Accessions Register <!-- id:theAccessionsRegister --> | II uncommon → II common | Each card you draft grants your capital production equal to half the culture its hand cost. | The same text. | Plain support for drafting. |
| The Landmark Bounds <!-- id:smallTheLandmarkBounds --> | II uncommon → II common | Laying a great-person work claims every unowned hex beside it. | The same text. | Plain support for Landmarks and other works. |
| The Laureate <!-- id:smallMagisterialTheLaureate --> | II uncommon → II common | Towns working a great-person work gain +5 culture and +3 science. | The same text. | Plain support for Landmarks and other works. |
| The Symposium, renamed The Long Table <!-- id:theSymposium --> | II uncommon | Each time one of your great people acts, you are dealt a free Order hand. | The same text. | It takes a new name, The Long Table, because The Symposium is also a city project. |
| The Spirit Way <!-- id:magisterialTheSpiritWay --> | II uncommon → II rare | Your wonders count as great-person works. | The same text. | It changes what counts as a work, so it is a rare. |
| Commission: The Wonder of the Age <!-- id:magisterialTheWonderOfTheAge --> | III uncommon → III common | Goal: put 1,500 production into wonders. Reward: 250 culture and one more Wildcard chair. | The same text. | A plain goal for the great capital. |
| The Cabinet of Curiosities <!-- id:theCabinetOfCuriosities --> | III rare → III common | On draft: gain a random card of your tier from a deck you do not hold. | The same text. | One random card is a small gift, not a new plan. |
| The Masters' Domain <!-- id:theMastersDomain --> | III uncommon → III common | Worked great-person works give +6 food and +6 production. | The same text. | Plain support for works. |
| Commission: The Paradise Garden <!-- id:magisterialTheParadiseGarden --> | III rare → III uncommon | Goal: have one town work three great-person works. Reward: each great-person work gives +2 of its own yield for each other work in its town. | The same text. | A commission that points to one build, so it is an uncommon. |
| The Seven Sights <!-- id:smallTheSevenSights --> | III uncommon | +3% culture and science for each wonder you hold. | Your capital gains +6% culture and +6% science for each wonder it holds. | It paid the whole empire. Now it pays the one city that holds them. |
| Commission: The Ideal City <!-- id:magisterialTheIdealCity --> | IV rare → IV uncommon | Goal: have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled. | The same text. | A commission that points to one build, so it is an uncommon. |
| The Polymath's Study <!-- id:thePolymathsStudy --> | IV rare → IV uncommon | Your towns gain +8% science and production for each different deck among the cards you hold, at most +40%. | Your capital gains +10% science and +10% production for each different deck among the cards you hold. | It paid every town and needed a cap. Now it pays one place. |
| The Processional Way <!-- id:theProcessionalWay --> | IV rare → IV uncommon | Hexes beside two or more great-person works give +10 culture and +10 science. | The same text. | It rewards where you place works, so it is an uncommon. |

### Cuts (8)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Quarry Gangs <!-- id:smallMagisterialTheQuarryGangs --> | I common | Quarries give +1 production and +1 culture. | Quarries belong to no Magisterial build. |
| The Changing Council <!-- id:theChangingCouncil --> | III rare | Each different Order you seat while this is active adds +2 production and +2 science in your capital. Seating the same Order again adds nothing. Orders are locked for two turns. | It asks you to move cards every two turns, which is a chore. |
| The Golden Age <!-- id:smallTheGoldenAge --> | III rare | Completing a wonder gives your cities +25% production and culture for ten turns. A later one restarts the ten turns. | A percentage for every town that wonder cards can keep on for the rest of the game. |
| The Grand Vizier <!-- id:smallTheGrandVizier --> | III rare | The card in your first Economic chair pays its yields twice. | It repeats whatever card is best. The Privy Council (the cards in your Wildcard chairs pay their yields twice) does this job later. |
| The Wonder Commonwealth <!-- id:theWonderCommonwealth --> | III rare | Towns holding a wonder gain +35% production and food. | The Seven Sights (your capital gains +6% culture and +6% science for each wonder it holds) is the one percentage card for wonders. |
| The Divine Proportion <!-- id:theDivineProportion --> | IV rare | The bonuses your cards give great-person works are doubled. | An unconditional doubler for works. The Processional Way (hexes beside two or more great-person works give +10 culture and +10 science) rewards where you place them. |
| The Immortals <!-- id:theImmortals --> | IV rare | The legacies of your great people count twice. | An unconditional doubler for great people. |
| The Second Summons <!-- id:theSecondSummons --> | IV rare | Your great people may act twice. | The Universal Genius (your great people may act, and then still lay their work. Each leaves one legacy.) does this job. |

### Moves to the no-deck pool (6)

| Card | Tier and rarity | Text | Why |
|---|---|---|---|
| The Friends of Khufu <!-- id:magisterialTheFriendsofKhufu --> | I uncommon | A town building a wonder may spend a citizen for production equal to 25% of the wonder's cost. Once every five turns. | A general wonder card. |
| The Wandering Muse <!-- id:theWanderingMuse --> | I uncommon | On draft: gain a free great-person draft. | A general great-person card. |
| The Honoured Dead <!-- id:theHonouredDead --> | II uncommon | Gains +5 science and +5 production in your capital each time you gain a great person. | A general great-person card. |
| Letters Patent <!-- id:smallLettersPatent --> | III uncommon | Your great people's acts pay double. | A general great-person card. |
| The Universal Genius <!-- id:theUniversalGenius --> | III rare | Your great people may act, and then still lay their work. Each leaves one legacy. | A general great-person card. |
| The Nine Jewels <!-- id:magisterialTheNineJewels --> | IV rare | On draft: gain two free great-person drafts. | A general great-person card. |

### Keep (24)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| The Heralds <!-- id:magisterialTheHeralds --> | 0 common | Founding a town grants 30 culture. | any build |
| The Second Reading <!-- id:theSecondReading --> | 0 uncommon | The first reroll of each hand is free. | the council |
| The Twelve Tables <!-- id:magisterialTheTwelveTables --> | 0 rare | Your capital gains +1 production and +1 culture for each card you have seated. | the council |
| Civic Granaries <!-- id:civicGranaries --> | I common | Culture buildings give +1 food and +2 production each. | the great capital |
| The Cornerstone <!-- id:smallTheCornerstone --> | I common | Towns build wonders, culture buildings and public works 25% faster. | the great capital |
| The Foundation Deposits <!-- id:theFoundationDeposits --> | I common | Finishing a building grants 15 culture. | the great capital |
| The Stelae <!-- id:theStelae --> | I common | Towns with a Monument gain +2 culture and +1 science. | any build |
| The Temple of the Muses <!-- id:smallTheTempleOfTheMuses --> | I common | Culture buildings give +2 faith each. | the great capital |
| Commission: The Eighth Wonder <!-- id:magisterialTheEighthWonder --> | I uncommon | Goal: complete a wonder. Reward: a free great-person draft, and each wonder you hold gives +3 culture. | the great capital |
| Commission: The Roll of the Senate <!-- id:magisterialTheRollOfTheSenate --> | I uncommon | Goal: hold eight Orders. Reward: one more Wildcard chair. | the council |
| The Anteroom <!-- id:theAnteroom --> | I uncommon | Your capital gains +3 culture for each Order you hold but have not seated. | the council |
| The Encyclopedia <!-- id:theEncyclopedia --> | I uncommon | Starts at +4 science for your empire. Gains +4 science every time you gain an Order, complete a wonder or fulfil a commission. | the council |
| The Dedication Games <!-- id:theDedicationGames --> | II common | Completing a wonder grants culture equal to five turns of your culture. | the great capital |
| The Workshop at Olympia <!-- id:smallTheWorkshopAtOlympia --> | II common | +3 renown a turn for each wonder you hold. | the great capital |
| Commission: The Patron's Gallery <!-- id:magisterialThePatronsGallery --> | II uncommon | Goal: hold three great-person works. Reward: a free great-person draft and 200 culture. | great artists |
| The Senate Charter <!-- id:theSenateCharter --> | II uncommon | Unlocks the Assembly Hall in your capital: one more Wildcard chair and +3 happiness. | the council |
| The Unveiling <!-- id:smallTheUnveiling --> | II uncommon | Completing a wonder deals you a free Order hand. | the great capital |
| The Quarter of Masters <!-- id:smallMagisterialTheQuarterOfMasters --> | III common | A great-person work beside another great-person work gives +4 culture and +4 production. | great artists |
| The Boule <!-- id:theBoule --> | III uncommon | +3% science for each card you have seated. | the council |
| The Divan <!-- id:magisterialTheDivan --> | III uncommon | You have one more Economic chair and one more Military chair. | the council |
| Magnificence <!-- id:magnificence --> | III rare | You may buy a wonder you are building with culture, one culture for each hammer it still needs. | the great capital |
| Officials by Merit <!-- id:officialsByMerit --> | III rare | Order hands deal two extra cards. You cannot reroll Order hands. | the council |
| The Privy Council <!-- id:thePrivyCouncil --> | IV rare | The cards in your Wildcard chairs pay their yields twice. | the council |
| Commission: The Theatre of the World <!-- id:theTheatreOfTheWorld --> | Great Work common | Goal: hold 20 Orders, seated or not. Reward: a bead, and a great person to call. | the council |

## 8. No deck

Every player can draw these cards. The seven cards that move here are in the lists of Commerce and Magisterial above.

### New cards (5)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Parish Registers | III common | Civic | Each town gains +1 science for every three citizens. | any empire | existing |
| The Town Wells | III common | Economic | Each town gains +4 food and +2 happiness. | any empire | existing |
| The Great Census | IV common | Economic | Each town gains +1 production for every two citizens. | any empire | existing |
| The People's Libraries | IV common | Civic | Each town gains +1 science and +1 culture for every three citizens. | any empire | existing |
| The Year of Games | IV common | Civic | Each town gains +5 happiness and +5 gold. | any empire | existing |

### Changes (9)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Elders' Council <!-- id:theEldersCouncil --> | I uncommon | Your empire gains +1 science and +1 culture for each Order you hold. | Your capital gains +1 science and +1 production for each Order you hold. | It paid culture, which buys the Orders that it counts. |
| Commission: The Building Programme <!-- id:smallTheBuildingProgramme --> | II uncommon → II common | Goal: finish 12 buildings. Reward: every town gains +3 production. | The same text. | A plain goal for any empire. |
| The Master's Workshop <!-- id:theMastersWorkshop --> | II uncommon → II common | A town that works a great-person work builds buildings 25% faster. | The same text. | A plain support card. |
| The Monument Villages <!-- id:theMonumentVillages --> | II uncommon → II common | Improved hexes in a town that holds a wonder gain +1 production. | The same text. | A plain support card. |
| The Office of Works <!-- id:theOfficeOfWorks --> | III uncommon → III common | On draft: gain a great engineer draft. | The same text. | One draft is a gift, not a plan. |
| The Old Patterns <!-- id:theOldPatterns --> | III uncommon → III common | Towns build buildings of earlier ages 40% faster. Your gold buys 40% more buildings of earlier ages. | The same text. | A plain support card. |
| The Summer Palace <!-- id:smallTheSummerPalace --> | III rare → III uncommon | Cards that pay your capital pay 50% more. | The same text. | It rewards one place, so it is an uncommon. |
| The Good Years <!-- id:theGoodYears --> | IV rare → IV uncommon | Your bonus from spare happiness is doubled. | The same text. | It rewards spare happiness, so it is an uncommon. |
| The Long Memory <!-- id:theLongMemory --> | IV rare → IV uncommon | Your scalers gain twice as much each time. | The same text. | It rewards cards that grow. It has a direction, but it breaks no rule. |

### Cuts (4)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Hearth Tax <!-- id:theHearthTax --> | I common | Every town gains +2 gold. | The Census (each town gains +1 gold and +1 culture for every four citizens) does this job and counts something of yours. |
| The Builders' Lodge <!-- id:smallTheBuildersLodge --> | III rare | Orders that add yields to buildings pay double. | An unconditional doubler for every building card. |
| The Personal Union <!-- id:smallThePersonalUnion --> | III rare | Cards that belong to two decks pay 50% more. | It reads how a card is printed, not the map. |
| The Charter of Liberties <!-- id:theCharterOfLiberties --> | IV rare | Your unique improvements pay twice their yields. | An unconditional doubler. The Improved Estates (unique improvements gain +6 production and +6 science) does this job. |

### Keep (29)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| Far Runners <!-- id:commonFarRunners --> | 0 common | All your units gain +1 sight. | any empire |
| First Fruits Feasts <!-- id:firstFruitsFeasts --> | 0 common | Improving a resource tile grants 5 culture. | any empire |
| The Home Fields <!-- id:theHomeFields --> | 0 common | Resource tiles in your capital gain +1 food. | any empire |
| The Marchmen <!-- id:theMarchmen --> | 0 common | Your units gain +3 strength against barbarians. | any empire |
| The Palace School <!-- id:thePalaceSchool --> | 0 common | Your capital gains +2 science and +2 culture. | any empire |
| The Royal Household <!-- id:theRoyalHousehold --> | 0 common | Your capital gains +3 culture and +2 happiness. | any empire |
| The Threshing Floor <!-- id:theThreshingFloor --> | 0 common | Your capital gains +1 production, and +1 production more for every two citizens. | any empire |
| The Wagon Trains <!-- id:theWagonTrains --> | 0 common | Settlers and workers gain +1 movement. | any empire |
| Common Festivals <!-- id:commonFestivals --> | I common | Every town gains +2 happiness. | any empire |
| The Capital's Example <!-- id:smallTheCapitalsExample --> | I common | Your other towns build buildings your capital already has 50% faster. | any empire |
| The Census <!-- id:theCensus --> | I common | Each town gains +1 gold and +1 culture for every four citizens. | any empire |
| The Gilded Country <!-- id:theGildedCountry --> | I common | Every tile that makes at least 1 gold gains 1 more. | any empire |
| The Liturgies <!-- id:theLiturgies --> | I common | On draft: every town gains production equal to ten times its citizens. | any empire |
| The Public Benefactors <!-- id:thePublicBenefactors --> | I common | Buying a building grants culture equal to a tenth of the gold or faith paid. | any empire |
| Commission: The Land Register <!-- id:theLandRegister --> | I uncommon | Goal: have 30 citizens. Reward: every town gains +2 food and +2 production. | any empire |
| The Brick Kilns <!-- id:theBrickKilns --> | I uncommon | Gains +1 science and +1 gold for your empire each time you finish a building, at most +20. | any empire |
| The Caravan Cities <!-- id:theCaravanCities --> | II common | A town at either end of one of your trade routes gains +2 production and +2 culture. | any empire |
| The Hall of Fame <!-- id:smallTheHallOfFame --> | II common | +30% renown in your capital. | any empire |
| The Laurels <!-- id:theLaurels --> | II common | Gaining a great person grants culture equal to five turns of your culture. | any empire |
| The Tax Rolls <!-- id:theTaxRolls --> | II common | Each town gains +1 gold for every three citizens. | any empire |
| The Guild Halls <!-- id:theGuildHalls --> | II uncommon | Each town gains +2 production and +2 culture for each different category of building it holds. | any empire |
| The Royal Demesne <!-- id:theRoyalDemesne --> | II uncommon | Improved hexes beside a great-person work gain +2 production and +2 gold. | any empire |
| The Royal Seal <!-- id:theRoyalSeal --> | II uncommon | Fulfilling a commission deals you a free Order hand. | any empire |
| The Seat of Empire <!-- id:theSeatOfEmpire --> | III uncommon | Your capital gains +4 science and +4 culture for each wonder and great-person work you hold. | any empire |
| The Sound Coinage <!-- id:theSoundCoinage --> | III uncommon | Your gold and your faith each buy 15% more. | any empire |
| The Great Raising <!-- id:theGreatRaising --> | IV rare | On draft: every town finishes what it is building. Not wonders. | any empire |
| The Palace Quarter <!-- id:thePalaceQuarter --> | IV rare | The buildings in your capital yield twice as much. | any empire |
| The Twice-Told Charter <!-- id:theTwiceToldCharter --> | IV rare | The lasting rewards of your commissions apply twice. | any empire |
| Commission: The Royal Art <!-- id:theRoyalArt --> | Great Work common | Goal: choose the same element at 2 Great Work stages. Reward: a bead. | any empire |

## 9. Shared by two decks

A player who holds one of the two decks can draw these cards. Three more cards move here from Scientific and Expansionist, and the lists above show them.

### Changes (4)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Assay <!-- id:scientificTheAssay --> | Expansionist and Scientific. I common | Hexes with a strategic resource gain +2 science. | Hexes with a strategic resource gain +2 production and +1 science. | Your note in the workbench. |
| The Golden Milestone <!-- id:theGoldenMilestone --> | Expansionist and Magisterial. II uncommon | Connected towns gain +1 production and +1 culture for each wonder you hold. | Your capital gains +2 production and +2 culture for each connected town. | Each town paid for every wonder. Now it pays one place. |
| The Grain Merchants <!-- id:theGrainMerchants --> | Commerce and Expansionist. II uncommon | Towns gain gold equal to 20% of their food. | Towns gain +1 gold for every five food they make. | The same pay, without a percentage before Tier III. |
| The Cloth Towns <!-- id:theClothTowns --> | Commerce and Expansionist. III uncommon | Gold buildings in towns of ten or more citizens gain +3 gold and +3 production. | Gold buildings in towns of 12 or more citizens gain +3 gold and +3 production. | A large town is 12 citizens or more in every deck. |

### Cuts (4)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| Illuminated Treatises <!-- id:illuminatedTreatises --> | Magisterial and Scientific. 0 common | Completing a technology grants culture equal to a tenth of its cost. | You cut it in the workbench. |
| The Blessed Forges <!-- id:theBlessedForges --> | Scientific and Devotion. I uncommon | Improved strategic resources gain +1 faith and +1 production. | You cut it in the workbench. |
| The Exchange of Discoveries <!-- id:theExchangeOfDiscoveries --> | Commerce and Scientific. I uncommon | Mines and quarries on a resource gain +2 science. | You cut it in the workbench. |
| The Royal Patents <!-- id:theRoyalPatents --> | Commerce and Scientific. III uncommon | Researching a technology grants 100 gold for each age you have reached. | You cut it in the workbench. |

### Keep (78)

| Card | Tier and rarity | Text | Decks |
|---|---|---|---|
| Rites of Passage <!-- id:commonRitesOfPassage --> | 0 common | Gaining a military unit grants 12 faith. | Dominion and Devotion |
| The Country Fair <!-- id:smallTheCountryFair --> | 0 common | Luxury resources gain +1 food and +1 production. | Commerce and Expansionist |
| The Frontier Militia <!-- id:theFrontierMilitia --> | 0 common | Each town you found starts with a melee unit. | Dominion and Expansionist |
| The Herbalists' Charter <!-- id:theHerbalistsCharter --> | 0 common | Opens Herbals: workers may plant one Physic Garden in each town, on flat land with fresh water: +2 science and +2 happiness, and +1 science more for each forest or jungle hex beside it. | Expansionist and Scientific |
| The Art Dealers <!-- id:smallTheArtDealers --> | I common | +6 gold for each Economic card seated in your government. | Commerce and Magisterial |
| The Founding Sacrifice <!-- id:theFoundingSacrifice --> | I common | Founding a town grants 40 faith. | Expansionist and Devotion |
| The Granary Accounts <!-- id:theGranaryAccounts --> | I common | Towns with a Granary gain +1 science for every three citizens. | Expansionist and Scientific |
| The Incense Road <!-- id:smallTheIncenseRoad --> | I common | Your trade routes to a town that follows your religion pay +3 faith. | Commerce and Devotion |
| The Priest-Astronomers <!-- id:thePriestAstronomers --> | I common | Your capital gains +2 science and +2 faith for each town keeping a rite. | Scientific and Devotion |
| The Ransoms <!-- id:theRansoms --> | I common | Killing a unit grants gold equal to twice its strength. | Commerce and Dominion |
| The Royal Foundations <!-- id:theRoyalFoundations --> | I common | +2 authority and +3 culture for each empire building you have built. | Expansionist and Scientific |
| The Sword of State <!-- id:theSwordOfState --> | I common | On draft: gain a melee unit. It costs no upkeep. | Dominion and Magisterial |
| The Temple Guard <!-- id:theTempleGuard --> | I common | Each garrisoned unit gives its town +2 faith and +1 culture. | Dominion and Devotion |
| Field Academies <!-- id:fieldAcademies --> | I uncommon | Your first kill each turn grants 25 science for each age you have reached. | Dominion and Scientific |
| Garden Cities <!-- id:smallGardenCities --> | I uncommon | Towns with a Monument gain +1 culture for every two improved tiles they work. | Expansionist and Magisterial |
| The Barbarian Frontier <!-- id:theBarbarianFrontier --> | I uncommon | Clearing a barbarian camp claims its hex and the unowned hexes around it. | Dominion and Expansionist |
| The Muster of the Fields <!-- id:theMusterOfTheFields --> | I uncommon | Towns of 5 or more citizens may spend a citizen to raise a melee unit. | Dominion and Expansionist |
| The Observers' Charter <!-- id:theObserversCharter --> | I uncommon | Opens Astronomy: your towns may keep the Night Watch, a rite: for ten turns the city gains +1 science for each citizen. | Scientific and Devotion |
| The Painted Chapels <!-- id:thePaintedChapels --> | I uncommon | Finishing or buying a faith building gives you one free reroll. | Magisterial and Devotion |
| The Sacred Host <!-- id:theSacredHost --> | I uncommon | Kills grant faith equal to the strength of the unit you killed. | Dominion and Devotion |
| The Ten Thousand <!-- id:smallTheTenThousand --> | I uncommon | Military units you buy gain +2 strength and start as Veterans. | Commerce and Dominion |
| The Votive Accounts <!-- id:theVotiveAccounts --> | I uncommon | Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20. | Commerce and Devotion |
| The Confraternities <!-- id:smallTheApprentices --> | I rare | Your gold and faith buy 50% more when buying buildings. | Commerce and Devotion |
| Garden Provinces <!-- id:gardenProvinces --> | II common | Connected cities with a Monument gain +3 food and +3 culture. | Expansionist and Magisterial |
| The Caravan Guards <!-- id:theCaravanGuards --> | II common | Your trade routes pay +3 gold for each garrisoned town of yours they pass. The two ends count. | Commerce and Dominion |
| The Holy Days <!-- id:theHolyDays --> | II common | Towns keeping a rite gain +3 culture and +1 happiness. | Magisterial and Devotion |
| The Military Roads <!-- id:theMilitaryRoads --> | II common | Garrisoned connected towns gain +3 food and +3 production. | Dominion and Expansionist |
| The Monastery Libraries <!-- id:smallTheMonasteryLibraries --> | II common | Towns with a Shrine may buy science buildings with faith. Altars give +2 science. | Scientific and Devotion |
| The Shrine Guards <!-- id:smallTheShrineGuards --> | II common | Towns with a Shrine may buy melee units with faith. | Dominion and Devotion |
| The Temple Baths <!-- id:theTempleBaths --> | II common | Each public work gives its town +2 faith and +1 happiness. | Expansionist and Devotion |
| The University Roads <!-- id:theUniversityRoads --> | II common | Your trade routes pay their origin +1 science for every four citizens of the origin. | Commerce and Scientific |
| Commission: The Patrons' Ledger <!-- id:smallThePatronsLedger --> | II uncommon | Goal: spend 1500 gold buying. Reward: buying anything with gold grants renown equal to 10% of the gold paid. | Commerce and Magisterial |
| Looted Art <!-- id:lootedArt --> | II uncommon | Capturing a city grants 50 culture for each wonder and great-person work you hold. | Dominion and Magisterial |
| Pilgrim Markets <!-- id:pilgrimMarkets --> | II uncommon | Trade routes to or from a town that follows your religion gain +3 gold and +3 faith. | Commerce and Devotion |
| Sacred Commissions <!-- id:sacredCommissions --> | II uncommon | Towns with a Holy Site build wonders 30% faster. | Magisterial and Devotion |
| The Army Contractors <!-- id:theArmyContractors --> | II uncommon | Buying a military unit grants its town production equal to a quarter of the gold paid. | Commerce and Dominion |
| The Caravanserais <!-- id:theCaravanserais --> | II uncommon | Your trade routes pay their origin +2 gold for each public work there. | Commerce and Expansionist |
| The Casting of Lots <!-- id:theCastingOfLots --> | II uncommon | When you reroll a hand, gain 25 renown. | Magisterial and Devotion |
| The Feast of Dedication <!-- id:theFeastOfDedication --> | II uncommon | Completing a wonder grants faith equal to ten turns of your faith. | Magisterial and Devotion |
| The Hanlin Academy <!-- id:magisterialTheHanlinAcademy --> | II uncommon | +20% renown toward scholars. Great-person works give +2 science. | Magisterial and Scientific |
| The Hillforts <!-- id:theHillforts --> | II uncommon | Workers may build one hillfort in each town, on a hill: +2 production, and +1 production more for each farm, pasture or camp beside it. A unit on it gains +5 strength when it defends. | Dominion and Expansionist |
| The Knightly Vows <!-- id:theKnightlyVows --> | II uncommon | Each time one of your units earns a rank, gain faith equal to five times its strength. | Dominion and Devotion |
| The Medici Stipends <!-- id:theMediciStipends --> | II uncommon | Buying a science building with gold grants science equal to the gold paid. | Commerce and Scientific |
| The Patrons' Quarter <!-- id:thePatronsQuarter --> | II uncommon | Great-person works gain +2 production and +2 culture for each gold building in their town. | Commerce and Magisterial |
| The Pilgrim Roads <!-- id:thePilgrimRoads --> | II uncommon | Your towns that follow your religion count as connected for your cards. | Expansionist and Devotion |
| The Praetorians <!-- id:thePraetorians --> | II uncommon | Military units you gain in a town that holds a wonder start as Veterans. | Dominion and Magisterial |
| The Prize Courts <!-- id:thePrizeCourts --> | II uncommon | Killing a unit grants gold equal to three times its strength. | Commerce and Dominion |
| The Provincial Fair <!-- id:theProvincialFair --> | II uncommon | Towns with a Market gain +2 gold on plantations, camps and pastures. | Commerce and Expansionist |
| The Schoolmen's Charter <!-- id:theSchoolmensCharter --> | II uncommon | Opens Scholasticism, which unlocks the Cathedral School: +2 science for each faith building in its town, doubled while the town keeps a rite. | Scientific and Devotion |
| The Soldier-Scholars <!-- id:scientificTheSoldierScholars --> | II uncommon | Each military unit in your towns gives +2 science. | Dominion and Scientific |
| The Stone Yards <!-- id:theStoneYards --> | II uncommon | Towns that work a quarry build wonders 25% faster. | Magisterial and Scientific |
| The Sutlers <!-- id:theSutlers --> | II uncommon | Garrisoned towns gain +1 gold for each citizen. | Commerce and Dominion |
| The Travellers' Road <!-- id:theTravellersRoad --> | II uncommon | Your trade routes to or from a town that holds a wonder pay +4 gold and +4 culture. | Commerce and Magisterial |
| Examinations of State <!-- id:examinationsOfState --> | II rare | Garrisoned towns gain +1 science and +1 culture for every three citizens. | Dominion and Magisterial |
| The Brokers' Redraw <!-- id:theBrokersRedraw --> | II rare | You may reroll any hand with gold. | Commerce and Magisterial |
| The League of Cities <!-- id:theLeagueOfCities --> | II rare | Cards that pay your capital also pay your second-largest town. | Commerce and Magisterial |
| The Lodge Books <!-- id:theLodgeBooks --> | II rare | Completing a wonder completes the technology you are researching. | Magisterial and Scientific |
| Carried-Off Scholars <!-- id:carriedOffScholars --> | III uncommon | Capturing a city grants a technology that its owner knows and you do not. If there is none, it grants science equal to thirty times its population. | Dominion and Scientific |
| Professional Soldiers <!-- id:professionalSoldiers --> | III uncommon | Units you purchase gain +3 combat strength. | Commerce and Dominion |
| The Collectors' Cabinets <!-- id:theCollectorsCabinets --> | III uncommon | Great-person works gain +1 culture for each different luxury you hold. | Commerce and Magisterial |
| The Fair Days <!-- id:theFairDays --> | III uncommon | Trade routes from a town keeping a rite pay 50% more. | Commerce and Devotion |
| The Field Mass <!-- id:theFieldMass --> | III uncommon | Capturing a town turns it to your religion. | Dominion and Devotion |
| The Fuggers' Mines <!-- id:theFuggersMines --> | III uncommon | Towns with a Market gain +1 gold and +1 production on mines and quarries. | Commerce and Scientific |
| The House of Wisdom <!-- id:commonTheHouseOfWisdom --> | III uncommon | Towns working an Academy build wonders 30% faster. | Magisterial and Scientific |
| The Mountain Sluices <!-- id:smallTheMountainSluices --> | III uncommon | Mines and quarries gain +1 production for each mountain, mine or quarry beside them. | Expansionist and Scientific |
| The Pilgrim Shrines <!-- id:thePilgrimShrines --> | III uncommon | Great-person works gain +1 faith and +1 culture for every two towns in the world that follow your religion. | Magisterial and Devotion |
| The Provincial Caravans <!-- id:theProvincialCaravans --> | III uncommon | Your trade routes to towns you captured pay twice as much. | Commerce and Dominion |
| Sacred Patronage <!-- id:sacredPatronage --> | III rare | You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs. | Magisterial and Devotion |
| The Cloister <!-- id:smallTheCloister --> | III rare | Towns with an Altar gain science equal to 30% of their faith. | Scientific and Devotion |
| The Engineers' Corps <!-- id:theEngineersCorps --> | III rare | Your public works count as science buildings for your cards. | Expansionist and Scientific |
| The Military Treatises <!-- id:theMilitaryTreatises --> | III rare | Your military buildings count as science buildings for your cards. | Dominion and Scientific |
| The Monastic University <!-- id:theMonasticUniversity --> | III rare | Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites. | Scientific and Devotion |
| The National Exhibition <!-- id:theNationalExhibition --> | III rare | Completing an empire building counts as completing a wonder for your cards. | Magisterial and Scientific |
| The New Code <!-- id:theNewCode --> | III rare | Capturing a city deals you a free Order hand, at most once every ten turns. | Dominion and Magisterial |
| The Resettlement <!-- id:theResettlement --> | III rare | Towns you captured count as towns you founded for your cards. | Dominion and Expansionist |
| The Temple Banks <!-- id:theTempleBanks --> | III rare | Your faith buildings count as gold buildings for your cards, and your gold buildings count as faith buildings. | Commerce and Devotion |
| The Tithe <!-- id:smallCommonTheTithe --> | III rare | Towns with an Altar gain gold equal to 25% of their faith. | Commerce and Devotion |
| The Republic of Letters <!-- id:theRepublicOfLetters --> | IV uncommon | Your trade routes to other empires pay +6 science and +3 culture. | Commerce and Scientific |

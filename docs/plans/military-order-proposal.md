# More Military Orders

**Applied in save version 304.** Groups A, B, C and E below are the approved mix.
69 Orders moved to Military and 21 moved to Economic. Groups D, F and H stayed
at their original types. No effects, rarity weights or chair layouts changed.
Fifteen of the changed rows are also dealt in full decks. Start a fresh game
because the same commands can now seat different cards or grant different bonuses.

The review below records the comparison against `decks` at `2c283188`. “Today”
refers to that earlier version. “Proposed” and “Revised mix” refer to the approved
version. Counts and odds are a snapshot of this decision.

## What I would playtest

**Move 69 Orders to Military in groups A, B and C.** Leave their effects, names, tiers, decks and rarities alone. My suggested rule is that Military covers fielding units, holding territory, securing routes and managing relations with other powers. A player pursuing a peaceful win should be able to fill a Military chair through a deliberate choice.

The design decision is whether diplomacy belongs here. The [current guide](../../.claude/skills/card-design/SKILL.md) usually sorts a card by what it pays. I would also consider what the player must do. If an Order is useful only while the player maintains a garrison, the player is making a military decision even if it pays science. For a diplomatic Order, ask whether a player would recognise an act of foreign policy. A general science bonus has no such case.

- **Start with A.** The 19 easiest swaps cover recruitment, unit rules, defence, intelligence and garrisons. For example, **The Truce of God** would move from Civic to Military. Towns that keep a rite take half damage.
- **Add B** for 25 more. These cover campaigns, logistics and the frontier. **The Caravan Guards** would move from Economic to Military. Your trade routes pay +3 gold for each garrisoned town of yours they pass. The two ends count.
- **Add C** for 25 more if Military also covers foreign policy and infrastructure. **The Palace of Audiences** would move from Civic to Military. Your capital gains +20 culture and +20 science for each of your allies.
- **Hold D.** These 13 extra swaps would raise Military to 141 of the 445 typed Orders. Some would make the icon harder to interpret. Others leave fewer choices in Dominion’s Civic chairs.
- **Consider E separately** if you want all three types to be close. Moving 21 Civic cards to Economic gives a split of **128 / 152 / 165** with A, B and C. The first ten are the easiest to justify. Type changes alone can get us to **148 / 148 / 149** by including D and reversing all seven Dominion decisions in H. Keep that option for comparison only.
- **F** covers 18 separate candidates for the full decks. They never enter the default pool.
- **Keep the seven Dominion Orders in H at their current types.** This includes three from Tier I and one each from 0, II, III and IV. All seven are exclusive to Dominion. No other deck pair loses Military options.

| Proposal | To Military | To Economic | Military | Economic | Civic | Chance of a Military option¹ |
| --- | --- | --- | --- | --- | --- | --- |
| Today | 0 | 0 | 59 | 161 | 225 | 26.7% |
| A | 19 | 0 | 78 | 152 | 215 | 34.1% |
| A + B | 44 | 0 | 103 | 139 | 203 | 43.8% |
| A + B + C | 69 | 0 | 128 | 131 | 186 | 53.3% |
| Recommended · A + B + C + E | 69 | 21 | 128 | 152 | 165 | 53.3% |
| Earlier mix · A + B + C + E + H | 76 | 21 | 135 | 151 | 159 | 55.1% |
| A through E | 82 | 21 | 141 | 149 | 155 | 59.6% |
| Even comparison · A through E + H | 89 | 21 | 148 | 148 | 149 | 61.2% |

¹ At least one seatable Military Order in a fresh three-card hand. The average gives equal weight to each of 15 deck pairs and Tiers I to IV. These are calculated probabilities. They do not measure how often an option is worth taking.

## Where the problem shows up

- **Justinian, Devotion + Magisterial.** Tier IV currently has **zero** Military options. A, B and C raise the chance of seeing one to 42.6%. Tier I goes from 4.5% to 21.6%. That is still the first pairing I would test. The starting government has three Wildcard chairs, so the first reform matters more than the opening hand.
- **Lorenzo de' Medici, Commerce + Magisterial.** The Tier IV chance rises from 3.3% to 44.0%. Shared sight, foreign intelligence and alliances give this pairing a use for the chair even in peace.
- **Alexander the Great, Dominion + Expansionist.** The average rises from 35.5% to 66.0%. The earlier mix reached 70.5%.

### Dominion after the revision

Of the 77 typed cards printed for Dominion, the Military share falls from 62.3% under the earlier proposal to **53.2%**. Three additional Wildcards stay unchanged. The five leaders who draw Dominion now have between 32.4% and 37.8% Military cards in their combined typed pools. The chance of seeing one in a three-card hand is higher.

| Tier | Today · Mil / Eco / Civ | Earlier proposal | Revised proposal | Wildcards |
| --- | --- | --- | --- | --- |
| 0 | 4 / 3 / 3 | 6 / 3 / 1 | 5 / 3 / 2 | 0 |
| I | 6 / 1 / 7 | 11 / 1 / 2 | 8 / 1 / 5 | 0 |
| II | 7 / 9 / 5 | 13 / 4 / 4 | 12 / 5 / 4 | 0 |
| III | 6 / 7 / 8 | 10 / 6 / 5 | 9 / 6 / 6 | 1 |
| IV | 4 / 3 / 4 | 8 / 2 / 1 | 7 / 2 / 2 | 2 |
| Total | 27 / 23 / 27 | 48 / 16 / 13 | 41 / 17 / 19 | 3 |

Tier I now has eight Military, one Economic and five Civic choices. All five proposed Tier I moves to Military started as Civic, so withdrawing three cannot add an Economic option.

### Effects on chairs and bonuses

A typed card fits its own chair and a Wildcard chair. A Wildcard card only fits a Wildcard chair. A type change can break a saved layout. Check the migration or require a fresh game before deploying. A player keeps earlier cards after reform, so a blank tier means no new options in that tier.

The Sultanate gives eligible Military effects +30%. The Estates and the Curia give the same bonus to Economic and Civic effects respectively. Test the change in both directions. The [engine](../../src/sim/statecraft/evaluator.ts) amplifies specific numbers. It does not multiply a permission such as shared sight. **The Art Dealers** stays Economic and pays +4 gold for each Economic card seated in your government. Its value changes with the remaining supply of Economic cards.

Before shipping, compare the share of unfilled chairs, turns until the first usable Military card, rerolls, and choices of government by deck pair. Look at held cards after each reform. A new Military option that is never seated has not solved the problem. Keep the same maps and leaders for this comparison.

## Counts and hand odds

Counts below use **Military / Economic / Civic** in that order. “Proposed” means A + B + C + E. Omitting E produces the same Military odds. “Even” includes D and H for comparison. Counts use each Order's printed tier once. A card that stays in the draw for another tier also appears in that tier's hand calculation.

| Tier | Today | Proposed | Even | Hand today | Hand proposed | Hand even |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | 10 / 21 / 27 | 18 / 22 / 18 | 19 / 22 / 17 | 44.2% | 62.0% | 64.5% |
| I | 10 / 31 / 44 | 21 / 29 / 35 | 28 / 28 / 29 | 23.6% | 46.2% | 57.1% |
| II | 14 / 39 / 55 | 35 / 32 / 41 | 39 / 30 / 39 | 28.6% | 59.1% | 63.9% |
| III | 17 / 42 / 60 | 33 / 43 / 43 | 37 / 43 / 39 | 33.5% | 54.6% | 59.0% |
| IV | 8 / 28 / 39 | 21 / 26 / 28 | 25 / 25 / 25 | 21.1% | 53.6% | 64.7% |

| Rarity | Today | Proposed | Even | Total |
| --- | --- | --- | --- | --- |
| Common | 35 / 97 / 115 | 77 / 87 / 83 | 89 / 83 / 75 | 247 |
| Uncommon | 20 / 44 / 82 | 40 / 47 / 59 | 47 / 47 / 52 | 146 |
| Rare | 4 / 20 / 28 | 11 / 18 / 23 | 12 / 18 / 22 | 52 |

### Printed deck memberships

Shared cards count in both relevant rows here. Generic cards have their own row. Use the next table for what a player can draw.

| Deck | Today | Proposed | Even |
| --- | --- | --- | --- |
| Commerce | 9 / 53 / 28 | 24 / 47 / 19 | 27 / 46 / 17 |
| Devotion | 7 / 23 / 54 | 18 / 24 / 42 | 20 / 24 / 40 |
| Expansionist | 8 / 45 / 32 | 28 / 33 / 24 | 31 / 33 / 21 |
| Magisterial | 4 / 11 / 62 | 19 / 15 / 43 | 20 / 15 / 42 |
| Scientific | 14 / 15 / 44 | 22 / 18 / 33 | 22 / 18 / 33 |
| Dominion | 27 / 23 / 27 | 41 / 17 / 19 | 51 / 16 / 10 |
| Generic | 5 / 10 / 14 | 6 / 12 / 11 | 8 / 10 / 11 |

### What each leader can draw

Each pair includes the generic cards and counts a shared card once. The percentages average Tiers I to IV for one leader. Ibn Battuta has different draw rules and is outside this comparison.

| Leader | Decks | Today | Proposed | Hand today | Hand proposed | Hand even |
| --- | --- | --- | --- | --- | --- | --- |
| Mansa Musa | Commerce + Devotion | 21 / 84 / 92 | 48 / 81 / 68 | 18.8% | 44.5% | 53.4% |
| Pachacuti | Commerce + Expansionist | 22 / 103 / 74 | 57 / 88 / 54 | 22.7% | 58.1% | 65.2% |
| Lorenzo de' Medici | Commerce + Magisterial | 18 / 73 / 101 | 49 / 72 / 71 | 17.5% | 49.7% | 56.6% |
| Cleopatra | Commerce + Scientific | 28 / 77 / 83 | 50 / 76 / 62 | 28.5% | 49.0% | 54.9% |
| Genghis Khan | Commerce + Dominion | 38 / 81 / 69 | 65 / 74 / 49 | 35.2% | 59.8% | 71.9% |
| Jayavarman VII | Devotion + Expansionist | 20 / 77 / 98 | 51 / 68 / 76 | 19.8% | 51.5% | 58.8% |
| Justinian | Devotion + Magisterial | 16 / 43 / 123 | 43 / 50 / 89 | 14.4% | 42.5% | 49.1% |
| Harun al-Rashid | Devotion + Scientific | 26 / 48 / 111 | 46 / 54 / 85 | 26.7% | 43.6% | 49.5% |
| Joan of Arc | Devotion + Dominion | 35 / 56 / 94 | 60 / 53 / 72 | 31.4% | 54.8% | 67.3% |
| Cyrus the Great | Expansionist + Magisterial | 17 / 66 / 105 | 52 / 60 / 76 | 18.9% | 55.5% | 60.5% |
| Nezahualcoyotl | Expansionist + Scientific | 27 / 68 / 87 | 54 / 62 / 66 | 30.2% | 57.0% | 61.7% |
| Alexander the Great | Expansionist + Dominion | 36 / 77 / 72 | 70 / 62 / 53 | 35.5% | 66.0% | 76.0% |
| Sejong the Great | Magisterial + Scientific | 22 / 36 / 116 | 46 / 45 / 83 | 24.7% | 47.7% | 51.7% |
| Qin Shi Huang | Magisterial + Dominion | 35 / 44 / 101 | 64 / 44 / 72 | 33.7% | 60.2% | 70.9% |
| Mehmed the Conqueror | Scientific + Dominion | 44 / 48 / 83 | 65 / 47 / 63 | 42.9% | 60.3% | 69.9% |

## Card decisions

Keep the printed effect in every row. A dagger (†) marks a row shared with the full set. One change to that row affects both modes. Use the ID to distinguish separate cards that share a name.

### H. Keep these seven Dominion Orders in their current chairs

The recommended mix excludes these seven moves. Only select them in the interactive review to compare against the earlier proposal.

| Tier and rarity | Order and current effect | Earlier proposal | Keep | Why |
| --- | --- | --- | --- | --- |
| 0 · Uncommon | **The Captured Arms**<br>Starts at +2 science and +2 culture. Gains +2 of each for every unit you have killed this game, no cap.<br>`smallTheCapturedArms` | Military | Civic | The accumulated science and culture reward past victories. |
| I · Uncommon | **The Pacified Marches**<br>+1 authority and +3 culture for each barbarian camp you have cleared.<br>`smallThePacifiedMarches` | Military | Civic | Clearing camps earns authority and culture for the state. |
| I · Uncommon | **The Captive Craftsmen** †<br>Gains +2 science and +2 production each time you pillage a hex.<br>`theCaptiveCraftsmen` | Military | Civic | Keep a Civic way to convert raids into science and production. |
| I · Common | **Honours of the Legion**<br>Each time one of your units earns a rank, gain science and culture equal to its strength.<br>`smallTheWarHallSchools` | Military | Civic | A promotion funds research and culture. This gives a veteran army a Civic option. |
| II · Common | **The General Staff**<br>Each Barracks gives +5 production and +2 general renown.<br>`smallDominionTheGeneralStaff` | Military | Economic | The Barracks provides recurring production. Keep one more Economic option here. |
| III · Common | **The Regimental Schools**<br>Each garrisoned unit gives its town +4 science and +4 production.<br>`smallTheRegimentalSchools` | Military | Civic | A garrison supports schools. Leave this payoff available to a Civic government. |
| IV · Common | **The Fortress Academies**<br>Defensive buildings give +8 science.<br>`theFortressAcademies` | Military | Civic | Defensive buildings support research, giving late Dominion a second Civic choice. |

### A. Direct unit rules, defence and scouting (19)

Start here. Include both recruiting a unit and changing what it can do. Include garrisons, sight, resistance to damage and actions that only work during war. Civilian units count because their recruitment, movement and charges are unit rules.

| Tier and rarity | Deck | Order and current effect | Today | Proposed | Reason or tradeoff |
| --- | --- | --- | --- | --- | --- |
| 0 · Rare | Devotion | **The Oracle's Leave**<br>Your capital may buy settlers and workers with faith.<br>`theOraclesLeave` | Civic | Military | Faith recruits the two civilian units in the capital. Apply the same rule as other recruits. |
| 0 · Common | Dominion + Devotion | **Rites of Passage** †<br>Gaining a military unit grants 12 faith.<br>`commonRitesOfPassage` | Civic | Military | Recruit a soldier to earn the reward. This gives Devotion a reason to use the chair early. |
| I · Common | Dominion | **Martial Law** †<br>Each garrisoned unit grants its city +2 happiness and +4 food.<br>`martialLaw` | Civic | Military | The player must station a unit in the town. |
| I · Uncommon | Dominion + Scientific | **Field Academies**<br>Gaining a military unit grants science equal to half its strength.<br>`smallFieldAcademies` | Civic | Military | The value scales with the strength of the recruit. |
| I · Common | Expansionist | **The Land Hunger** †<br>Towns build settlers 50% faster. Your gold buys 50% more settlers.<br>`theLandHunger` | Economic | Military | Both halves make a specific unit cheaper to field. |
| II · Common | Devotion | **Consecrated Labor**<br>Towns with a Shrine may buy settlers and workers with faith.<br>`smallConsecratedLabor` | Economic | Military | This is the Shrine version of recruiting civilian units. |
| II · Uncommon | Dominion + Commerce | **The Army Contractors**<br>Your gold buys 100% more melee units. While this card is seated, units you have bought have +1 movement.<br>`smallTheArmyContractors` | Economic | Military | Melee recruitment and extra movement are both unit rules. |
| II · Common | Dominion + Expansionist | **The Military Roads**<br>Garrisoned connected towns gain +3 food and +3 production.<br>`theMilitaryRoads` | Economic | Military | Requires both a connection and a garrison. |
| II · Uncommon | Expansionist | **The Colonists**<br>Towns of at least eight citizens may spend a citizen to raise a settler.<br>`smallTheColonists` | Economic | Military | A town trades a citizen for a Settler. It changes how the unit enters play. |
| II · Common | Expansionist | **The Work Gangs**<br>Workers you gain have two more charges.<br>`theWorkGangs` | Economic | Military | The benefit travels with the Worker and improves its ability. |
| III · Common | Commerce | **The Merchant Newsletters**<br>You always see the land within two hexes of every town that holds your trading post.<br>`theMerchantNewsletters` | Civic | Military | The trading post becomes an observation post. The entire benefit is sight. |
| III · Common | Devotion | **The Truce of God**<br>Towns that keep a rite take half damage.<br>`theTruceOfGod` | Civic | Military | Halving incoming damage is direct town defence. |
| III · Uncommon | Dominion | **Standing Garrisons**<br>Towns with a garrison gain +10% production and +10% science.<br>`smallStandingGarrisons` | Civic | Military | The garrison must stay in place to keep the bonus. |
| III · Common | Dominion | **The Field Contributions**<br>Your units outside your borders cost no upkeep.<br>`theFieldContributions` | Economic | Military | The saving applies only to troops deployed abroad. |
| III · Common | Magisterial | **The Resident Ambassadors**<br>You see everything that the units and towns of your friends and allies see.<br>`theResidentAmbassadors` | Civic | Military | Shared sight reveals troop movements and targets. |
| III · Common | Scientific | **The Blast Furnaces**<br>Strategic resources gain +1 science for each military building in their town.<br>`theBlastFurnaces` | Economic | Military | The player must build military infrastructure to raise the yield. |
| IV · Uncommon | Commerce + Dominion | **The Condottieri**<br>When a unit you have bought kills a unit, gain gold equal to ten times the strength of the dead unit.<br>`theCondottieri` | Economic | Military | Both buying a unit and getting a kill matter. |
| IV · Uncommon | Devotion | **The Excommunications**<br>While an empire is at war with you, its towns that follow your religion make half as much production.<br>`theExcommunications` | Civic | Military | This only acts during war and directly cuts enemy production. |
| IV · Uncommon | Dominion | **The Grand Army**<br>Your capital gains +9 science and +9 culture for each town with a garrison.<br>`smallTheGrandArmy` | Civic | Military | Every extra garrison directly increases the reward. |

### B. Frontier, logistics and military rewards (25)

Include the work that lets a force reach a frontier and stay there. This covers long routes, strategic resources, claims, roads and intelligence from expeditions. Count an action such as raiding or training troops even if the reward is science. A few proposals, especially the small-town bonus, rely on the theme.

| Tier and rarity | Deck | Order and current effect | Today | Proposed | Reason or tradeoff |
| --- | --- | --- | --- | --- | --- |
| 0 · Common | Commerce | **Travellers' Letters**<br>Your capital gains +2 science for each empire you have met.<br>`smallTravellersLetters` | Civic | Military | Early scouting finds other empires and earns the science. |
| 0 · Common | Devotion | **The Roadside Altars**<br>Claiming a discovery grants 15 faith and 15 gold.<br>`theRoadsideAltars` | Civic | Military | Rewards expeditions that reach discoveries first. |
| 0 · Common | Expansionist | **The Road Home** †<br>Each town you found is joined to your nearest town by road and gains a trading post.<br>`theRoadHome` | Economic | Military | Sets up a road to supply a new settlement immediately. |
| 0 · Common | Scientific | **The Bronze Smiths**<br>Hexes with a strategic resource gain +1 production and +1 science.<br>`theBronzeSmiths` | Economic | Military | The strategic resource is the reason to secure the hex. |
| I · Common | Commerce | **The Estate Lands**<br>Improving a luxury hex claims the unowned hexes beside it.<br>`smallTheEstateLands` | Economic | Military | The improvement pushes the border outward. |
| I · Common | Expansionist | **Levy of the Land** †<br>A town may spend a citizen for production equal to the food it took to grow. Once every five turns.<br>`levyOfTheLand` | Economic | Military | The player can mobilise citizens for an urgent build. The build can be civilian. |
| I · Common | Expansionist | **The Road Towns** †<br>Connected towns gain +4 production and +1 happiness.<br>`theRoadTowns` | Economic | Military | The supply network is what makes a town eligible. |
| I · Common | Expansionist | **The Royal Post**<br>+1 authority for each connected town.<br>`theRoyalPost` | Civic | Military | A capital can maintain authority by keeping routes open. |
| I · Common | Expansionist + Scientific | **The Assay**<br>Hexes with a strategic resource gain +2 production and +1 science.<br>`smallScientificTheAssay` | Civic | Military | Rewards control of strategic deposits in two decks. |
| II · Common | Commerce | **The Monsoon Fleets**<br>Your sea trade routes pay +3 gold and +3 science.<br>`theMonsoonFleets` | Civic | Military | Gives Commerce a reason to invest in sea lanes. It does not require a navy. |
| II · Common | Commerce | **The Tea Horse Road**<br>Your trade routes give +2 gold and +1 culture for every six hexes they travel.<br>`smallTheTeaHorseRoad` | Civic | Military | Rewards the reach of the supply network, including sea routes. |
| II · Rare | Dominion | **War Feeds Itself** †<br>At the end of your turn, each of your units in enemy territory yields you its hex's yields.<br>`warFeedsItself` | Economic | Military | Only units operating on enemy soil generate a return. |
| II · Common | Dominion + Commerce | **The Caravan Guards**<br>Your trade routes pay +3 gold for each garrisoned town of yours they pass. The two ends count.<br>`theCaravanGuards` | Economic | Military | The player must plan a route through garrisoned towns. |
| II · Rare | Dominion + Magisterial | **Examinations of State** †<br>Garrisoned towns gain +1 science and +1 culture for every three citizens.<br>`examinationsOfState` | Civic | Military | The player posts guards in large towns to earn the most. |
| II · Common | Expansionist | **The Mansiones** †<br>Connected towns gain +2 culture for each public work.<br>`theMansiones` | Civic | Military | Rewards a network of connected towns with public works. |
| II · Rare | Expansionist | **The Staked Claims** †<br>Each town you found claims every unowned hex within two hexes of it.<br>`theStakedClaims` | Economic | Military | Secures land before a rival can claim it. |
| II · Uncommon | Expansionist + Devotion | **The Pilgrim Roads**<br>Your towns that follow your religion count as connected for your cards.<br>`thePilgrimRoads` | Civic | Military | A religious network substitutes for a physical supply line for Order effects. |
| II · Uncommon | Expansionist + Magisterial | **The Golden Milestone**<br>Your capital gains +2 production and +2 culture for each connected town.<br>`theGoldenMilestone` | Civic | Military | The capital benefits from extending the road network. |
| III · Common | Commerce | **The Paiza**<br>Your trade routes of 12 or more hexes pay +6 gold and +4 science.<br>`thePaiza` | Economic | Military | A long route needs a network that reaches beyond the home region. |
| III · Uncommon | Dominion + Scientific | **Carried-Off Scholars** †<br>Capturing a city grants a technology that its owner knows and you do not. If there is none, it grants science equal to thirty times its population.<br>`carriedOffScholars` | Civic | Military | A capture is the only route to this technology reward. |
| III · Rare | Expansionist | **The Colonial Charters**<br>Towns you found start with each public work your capital holds.<br>`theColonialCharters` | Economic | Military | New settlements receive a ready set of public works. Treat this as frontier engineering. |
| III · Rare | Expansionist + Scientific | **The École de Mézières**<br>Completing a technology grants 40 production to every connected town.<br>`theEcoleDeMezieres` | Economic | Military | Lets connected towns mobilise production at the same time. |
| IV · Common | Dominion | **The Scorched Earth**<br>Pillaging a hex grants 100 science and 100 culture.<br>`theScorchedEarth` | Civic | Military | The payout is tied to raids. |
| IV · Common | Expansionist | **The Post Roads**<br>Connected towns gain +7 gold and +5 culture.<br>`thePostRoads` | Economic | Military | Rewards keeping distant towns connected. |
| IV · Common | Expansionist | **The Settled Frontier**<br>Towns of 9 or fewer citizens gain +7 science and +7 production.<br>`theSettledFrontier` | Economic | Military | Helps small frontier settlements. Also applies to small towns at home. |

### C. Foreign affairs and public works (25)

This is the main design decision. Let Military cover foreign influence, alliances, and the infrastructure that supports them. It gives peaceful players a reason to fill a Military chair. If a player expects a sword icon to always mean soldiers, skip this group or explain the broader remit on the chair.

| Tier and rarity | Deck | Order and current effect | Today | Proposed | Reason or tradeoff |
| --- | --- | --- | --- | --- | --- |
| 0 · Uncommon | Magisterial | **The Court Gifts**<br>Completing an independent town's quest grants 30 culture and 30 gold.<br>`theCourtGifts` | Civic | Military | Gives the same early incentive to complete independent town quests. |
| 0 · Common | Magisterial | **The Olive Branch**<br>While you are at war with nobody, your capital gains +2 culture and +2 gold.<br>`theOliveBranch` | Civic | Military | The card asks the player to choose peace. It stops paying in a war. |
| I · Uncommon | All decks | **The Friends of Khufu**<br>A town building a wonder may spend a citizen for production equal to 25% of the wonder's cost. Once every five turns.<br>`smallMagisterialTheFriendsofKhufu` | Economic | Military | Mobilises citizens for construction on a timer. The wonder restriction makes this a weaker fit. |
| I · Common | Magisterial | **The Guest-Friends**<br>Your capital gains +3 culture and +3 gold for each empire you are friends with.<br>`theGuestFriends` | Civic | Military | Requires a diplomatic network. Helps a peaceful Magisterial opener. |
| I · Common | Magisterial | **The Proxenoi**<br>Your first envoy in each independent town counts as two.<br>`theProxenoi` | Civic | Military | Changes how quickly an envoy can secure influence over independent towns. |
| II · Common | Commerce | **The Factors' Reports**<br>Each town holding your trading post gives you +3 science.<br>`theFactorsReports` | Economic | Military | Information from trading posts is the entire benefit. |
| II · Uncommon | Commerce | **The Merchant Adventurers**<br>Your trade routes to an independent town you are the patron of pay their origin +3 food and +3 production.<br>`theMerchantAdventurers` | Economic | Military | Link a client town to the supply network. The origin receives the benefit. |
| II · Uncommon | Commerce + Expansionist | **The Caravanserais**<br>Your trade routes pay their origin +2 gold for each public work there.<br>`theCaravanserais` | Economic | Military | Rewards a trade route that starts in a town with public works. |
| II · Common | Devotion | **Mission Houses** †<br>Your missions open in five turns instead of ten, and press 50% harder in foreign towns.<br>`missionHouses` | Civic | Military | Missions open earlier. The extra pressure applies in foreign towns. |
| II · Common | Magisterial | **The Court of Petitions**<br>Completing an independent town's quest grants 60 renown.<br>`theCourtOfPetitions` | Civic | Military | Supports securing independent towns through their quests. Some quests are peaceful. |
| II · Common | Magisterial | **The Landmark Bounds**<br>Laying a great-person work claims every unowned hex beside it.<br>`smallTheLandmarkBounds` | Economic | Military | A great person can claim land on the frontier. |
| II · Uncommon | Magisterial | **The Resident Envoys**<br>Your capital gains +2 culture and +2 science for each envoy you have.<br>`theResidentEnvoys` | Civic | Military | The size of the envoy network is the deciding factor. |
| III · Uncommon | Commerce + Scientific | **The Paper Road**<br>Your trade routes to your allies pay +6 science and +4 gold.<br>`thePaperRoad` | Civic | Military | Rewards maintaining an alliance and actually reaching it by trade. |
| III · Common | Devotion | **The Mission Presses**<br>Your empire gains +5 science and +4 gold for each town abroad that holds your mission.<br>`theMissionPresses` | Civic | Military | Treat foreign missions as a way to gather information and resources. |
| III · Rare | Expansionist | **The Same Track**<br>Each public work also pays its yields to every other connected town within six hexes.<br>`theSameTrack` | Civic | Military | A connected network moves public works benefits between towns. |
| III · Common | Magisterial | **Embassy Row**<br>Your capital gains +6 culture and +6 gold for each empire you are friends with.<br>`embassyRow` | Civic | Military | Requires active friendships. This gives a diplomatic alternative to combat. |
| III · Uncommon | Magisterial | **The Congress of Princes**<br>Your capital gains science and culture equal to 4% of what each of your allies makes.<br>`theCongressOfPrinces` | Civic | Military | Forming an alliance with a strong researcher makes this more valuable. |
| III · Uncommon | Magisterial | **The Tribute Bearers**<br>Your capital gains +8 science and +8 culture for each independent town you are the patron of.<br>`theTributeBearers` | Civic | Military | An incentive to secure independent towns through patronage. |
| IV · Common | Commerce | **The Company Ships**<br>Your trade routes pay +4 gold and +3 culture.<br>`theCompanyShips` | Economic | Military | Treat the merchant fleet as transport capacity. All routes currently qualify. |
| IV · Uncommon | Commerce + Scientific | **The Foreign Correspondents**<br>+30% science toward a technology that an empire you trade with already knows.<br>`theForeignCorrespondents` | Civic | Military | Trade partners provide intelligence on technologies they already know. |
| IV · Common | Devotion | **The Mission Colleges**<br>Your empire gains +12 science for each town abroad that holds your mission.<br>`theMissionColleges` | Civic | Military | Treat the mission as a source of intelligence overseas. This needs the broader definition. |
| IV · Uncommon | Devotion | **The Reductions**<br>You gain +3 happiness and +1 authority for each foreign town that follows your religion.<br>`theReductions` | Civic | Military | Rewards influence outside your own borders. |
| IV · Common | Expansionist | **The Imperial Highways** †<br>+3% to Great Work points sent by your towns per connected town (at most +45%).<br>`theImperialHighways` | Economic | Military | Connected towns can coordinate the final project. This is the broadest road proposal. |
| IV · Common | Magisterial | **The Palace of Audiences**<br>Your capital gains +20 culture and +20 science for each of your allies.<br>`thePalaceOfAudiences` | Civic | Military | Particularly useful to a peaceful Magisterial player with a late Military chair. |
| IV · Common | Magisterial | **The Town Embassies**<br>Your capital gains +15 gold and +10 production for each independent town you are the patron of.<br>`theTownEmbassies` | Economic | Military | Rewards control of an independent town through patronage. |

### D. Extra swaps for comparison (13)

I would hold these. Some have a weak link to defence. Others fit well but remove useful Civic alternatives from Dominion. This group shows the cost of forcing the count.

| Tier and rarity | Deck | Order and current effect | Today | Proposed | Reason or tradeoff |
| --- | --- | --- | --- | --- | --- |
| I · Common | All decks | **The Capital's Example**<br>Your other towns build buildings your capital already has 50% faster.<br>`smallTheCapitalsExample` | Economic | Military | Could represent standardised engineering. The bonus applies to all copied buildings. |
| I · Rare | Devotion | **The Covenant**<br>Your towns that follow your religion each use 1 less authority.<br>`theCovenant` | Civic | Military | Could represent local security. The player only has to spread a religion. |
| I · Uncommon | Dominion | **The Gathering Host** †<br>Gains +1 science and +1 culture each time you gain a military unit.<br>`theGatheringHost` | Civic | Military | Direct recruitment trigger. Hold back if Dominion already has too many Military choices. |
| I · Uncommon | Expansionist | **The Aediles**<br>Gains +2 production and +2 culture in your capital each time you finish a public work.<br>`smallTheAediles` | Civic | Military | Could represent an engineering corps. All public works count. |
| II · Common | Commerce | **The Merchants' Inns**<br>Your trade routes to a town that holds your trading post pay +3 gold, and pay their origin +3 production.<br>`theMerchantsInns` | Economic | Military | Could represent supply depots. Requires a post but gives a straight trade bonus. |
| II · Common | Devotion | **The Canon Law**<br>+1 authority for every two devout towns you hold.<br>`theCanonLaw` | Civic | Military | Represents internal control only if religious administration belongs under Military. |
| II · Common | Expansionist + Magisterial | **Garden Provinces** †<br>Connected cities with a Monument gain +3 food and +3 culture.<br>`gardenProvinces` | Civic | Military | Only the connection suggests logistics. The Monument suggests Civic. |
| III · Uncommon | Commerce | **The Feitorias**<br>Each town holding your trading post gives you +1 science and +1 culture for every four of its citizens.<br>`smallTheFeitorias` | Civic | Military | Overseas posts can supply intelligence but population sets the entire reward. |
| III · Common | Dominion | **The Castle Towns**<br>Defensive buildings give +4 culture and +2 happiness.<br>`theCastleTowns` | Civic | Military | Strong fortification theme. Keep this Civic if garrison builds need a second chair type. |
| III · Common | Expansionist | **The Roman Peace**<br>While you hold eight or more towns, each of your towns gives +2 happiness.<br>`theRomanPeace` | Civic | Military | Could represent maintaining order across a large realm. Town count is the only test. |
| IV · Common | All decks | **The Great Census**<br>Each town gains +1 production for each citizen.<br>`theGreatCensus` | Economic | Military | A universal mobilisation policy would help every Tier IV pair. Here it is just production. |
| IV · Common | Commerce | **The Factors**<br>For each town that holds your trading post, your empire gains +4 science and your capital gains +4 food.<br>`theFactors` | Civic | Military | Trading posts can supply the capital. The text gives no scouting or security benefit. |
| IV · Uncommon | Dominion | **The Annexed Provinces**<br>Your capital gains +6% science and +6% culture for each captured town you hold.<br>`smallTheAnnexedProvinces` | Civic | Military | Strong conquest theme. Moving it narrows the Civic choices in Dominion. |

### E. Optional Civic to Economic changes (21)

These do not add a single Military draw. They close the remaining gap between the other two types. The first ten have a strong economic case. The last eleven require a judgement on a purchase or a tie. The current guide usually gives ties to Civic.

**E1. Predominantly economic benefits**

| Tier and rarity | Deck | Order and current effect | Today | Proposed | Reason or tradeoff |
| --- | --- | --- | --- | --- | --- |
| 0 · Common | Scientific | **The Barley Rations**<br>Every town gains +2 food.<br>`theBarleyRations` | Civic | Economic | Food is the entire benefit. |
| 0 · Rare | Magisterial | **The Twelve Tables**<br>Your capital gains +1 production and +1 gold for each card you have seated.<br>`smallMagisterialTheTwelveTables` | Civic | Economic | Both rewards are Economic, even though seating cards drives them. |
| 0 · Common | Scientific | **The Counting Boards**<br>Completing a technology grants 15 production in your capital.<br>`theCountingBoards` | Civic | Economic | The technology triggers a pure production reward. |
| II · Common | Scientific | **The Engineers' Drawings**<br>Towns with an empire building build buildings and wonders 50% faster.<br>`theEngineersDrawings` | Civic | Economic | Speeds construction of buildings and wonders. |
| II · Common | Expansionist | **The Village Headmen**<br>Towns of 9 or fewer citizens gain +2 science and +3 production.<br>`theVillageHeadmen` | Civic | Economic | Production is the larger of the two rewards. |
| II · Uncommon | Scientific | **The Painted Porch**<br>Celebrating towns gain +4 production and +2 culture.<br>`thePaintedPorch` | Civic | Economic | Production is twice the culture reward. |
| III · Common | Devotion | **The Churchwardens**<br>Devout towns gain +6 production and +2 happiness.<br>`theChurchwardens` | Civic | Economic | Production is the larger line. |
| III · Uncommon | Scientific | **The House of Wisdom**<br>Towns working an Academy build wonders 30% faster.<br>`smallTheHouseOfWisdom` | Civic | Economic | The only bonus is faster wonder construction. |
| IV · Common | Devotion | **The Perpetual Rites**<br>Towns keeping a rite gain +7 production and +4 food.<br>`thePerpetualRites` | Civic | Economic | Both production and food are Economic. |
| II · Uncommon | Commerce + Magisterial | **The Patrons' Quarter**<br>Great-person works gain +2 gold and +1 culture for each gold building in their town.<br>`smallThePatronsQuarter` | Civic | Economic | Gold is twice the culture reward. |

**E2. Purchase rule and tied yields**

| Tier and rarity | Deck | Order and current effect | Today | Proposed | Reason or tradeoff |
| --- | --- | --- | --- | --- | --- |
| III · Rare | Commerce | **Merchant Princes** †<br>You may buy great-person drafts with gold.<br>`merchantPrinces` | Civic | Economic | Gold purchasing power is the proposed category. The player is buying a great person. |
| I · Uncommon | All decks | **The Brick Kilns** †<br>Gains +1 science and +1 gold for your empire each time you finish a building, at most +20.<br>`theBrickKilns` | Civic | Economic | A tie. Choose Economic if construction and gold define this card. |
| III · Uncommon | Scientific | **The Royal Academies**<br>+4% production and culture for each empire building you hold.<br>`smallTheRoyalAcademies` | Civic | Economic | A tie. One of the two percentage bonuses is production. |
| IV · Uncommon | Magisterial | **The Crown of Cities**<br>Your capital gains +4% culture and +4% production for each culture building and wonder it holds.<br>`theCrownOfCities` | Civic | Economic | A tie. Construction raises capital production and culture equally. |
| II · Uncommon | All decks | **The Honoured Dead**<br>Starts at +6 science and +6 production in your capital. Gains +6 of each every time you gain a great person.<br>`smallTheHonouredDead` | Civic | Economic | A tie. Production and science grow at the same rate. |
| III · Common | Magisterial | **The Quarter of Masters**<br>A great-person work beside another great-person work gives +4 culture and +4 production.<br>`smallMagisterialTheQuarterOfMasters` | Civic | Economic | A tie. The player builds a productive cluster of works. |
| IV · Common | Magisterial | **The Hall of Minutes**<br>Your capital gains +6 science and +6 production for each card you have seated.<br>`theHallOfMinutes` | Civic | Economic | A tie. The capital receives as much production as science. |
| III · Common | Magisterial | **The Rolls of Precedence**<br>Your capital gains +3 production and +3 faith for each card you have seated.<br>`theRollsOfPrecedence` | Civic | Economic | A tie. The capital gains production alongside faith. |
| IV · Uncommon | Expansionist | **The Mother City**<br>Your capital gains +1 production and +1 culture for every three citizens in your connected towns.<br>`smallTheMotherCity` | Civic | Economic | A tie. Connected towns supply production alongside culture. |
| I · Uncommon | All decks | **The Elders' Council**<br>Your capital gains +1 science and +1 production for each Order you hold.<br>`theEldersCouncil` | Civic | Economic | A tie. The production scales with the Order collection. |
| I · Common | Commerce | **The Livery Halls**<br>Gold buildings provide +2 culture and +2 production.<br>`theLiveryHalls` | Civic | Economic | A tie. Gold buildings convert into production and culture. |

### F. Full decks only (18)

These separate rows are for games with Small decks switched off. They do not affect the proposal above. Review them separately, even when they share a name with a Small decks card.

The full set has 70 / 163 / 213 in the three types and another 21 Wildcards. The shared rows from A, B, C and E would give 83 / 158 / 205. Adding the 18 below would give 101 / 150 / 195. This is a first list for that mode. It would still have fewer Military cards than the default set.

| Tier and rarity | Deck | Order and current effect | Today | Proposed | Reason or tradeoff |
| --- | --- | --- | --- | --- | --- |
| 0 · Common | Dominion | **The Captured Arms**<br>+1 science for every unit you have killed this game, no cap.<br>`theCapturedArms` | Civic | Military | The technology bonus grows only through kills. |
| I · Common | Commerce | **Provisioning Contracts**<br>Domestic routes grant their destination +2 food and +2 production, doubled if the destination holds a garrison.<br>`provisioningContracts` | Economic | Military | A garrison doubles the whole domestic supply benefit. |
| I · Uncommon | Devotion | **The Martyrology**<br>Gains +2 faith and +2 culture each time one of your units dies in battle or one of your towns spends a citizen.<br>`theMartyrology` | Civic | Military | Rewards battle losses or citizen sacrifice. The second trigger still works in peace. |
| I · Uncommon | Dominion | **Honours of the Legion**<br>Each time one of your units earns a rank, gain science and culture equal to its strength.<br>`theWarHallSchools` | Civic | Military | The player must earn a unit rank. |
| I · Common | Dominion | **The General Staff**<br>Each Barracks gives +5 production and +2 general renown.<br>`dominionTheGeneralStaff` | Economic | Military | Rewards Barracks and helps recruit generals. |
| I · Common | Dominion + Expansionist | **The Farming Garrisons**<br>Hexes with a fortified unit gain +1 food and +1 production.<br>`theFarmingGarrisons` | Economic | Military | The bonus requires a fortified unit. |
| I · Uncommon | Dominion + Scientific | **Field Academies**<br>Your first kill each turn grants 25 science for each age you have reached.<br>`fieldAcademies` | Civic | Military | At least one kill each turn is the objective. |
| II · Uncommon | Dominion | **The Veterans' Roll**<br>+1% science and culture for every rank your units have earned this game, at most +30%.<br>`theVeteransRoll` | Civic | Military | Rewards cumulative unit promotions. |
| II · Uncommon | Dominion + Commerce | **The Army Contractors**<br>Buying a military unit grants its town production equal to a quarter of the gold paid.<br>`theArmyContractors` | Economic | Military | The player must buy a military unit. |
| II · Uncommon | Dominion + Commerce | **The Sutlers**<br>Garrisoned towns gain +1 gold for each citizen.<br>`theSutlers` | Economic | Military | Requires an active garrison. |
| II · Uncommon | Expansionist | **Veteran Colonies**<br>A military unit with a rank in one of your towns may retire. The town gains two citizens, and a lasting +4 food and +4 production for each rank the unit holds.<br>`veteranColonies` | Economic | Military | Directly changes how a veteran unit can be used. |
| II · Common | Scientific | **The Armoury Patterns**<br>Killing a unit of an empire that knows fewer technologies than you grants science equal to twice its strength.<br>`theArmouryPatterns` | Civic | Military | Rewards defeating troops from a less advanced rival. |
| III · Common | Dominion | **Standing Garrisons**<br>Per garrisoned unit, the city gains +12% production and +12% culture.<br>`standingGarrisons` | Civic | Military | Requires a standing garrison. |
| III · Uncommon | Dominion | **The Castellans**<br>Towns gain +6 production for each military and defensive building.<br>`dominionTheCastellans` | Economic | Military | Rewards investment in military and defensive buildings. |
| III · Rare | Dominion | **The Limitanei**<br>A garrisoned town works one more hex.<br>`theLimitanei` | Economic | Military | A stationed unit unlocks another worked hex. |
| III · Common | Dominion | **The Regimental Schools**<br>Each garrisoned unit gives its town +6 science and +6 production.<br>`theRegimentalSchools` | Civic | Military | The player stations troops in the town. |
| III · Uncommon | Dominion | **Up Through the Ranks**<br>Each time one of your units becomes an Elite, gain 250 renown, favouring great generals.<br>`upThroughTheRanks` | Civic | Military | The player has to promote a unit to Elite. |
| IV · Rare | Dominion | **The Grand Army**<br>Your capital gains +6 science and +6 culture for each military unit you have.<br>`dominionTheGrandArmy` | Civic | Military | The size of the standing army is the only count. |

## How I counted

1. The [new game screen](../../index.html) checks Small decks by default. I joined [the six decks and common cards](../../data/decks/) to the [small set](../../data/smallSet.json), kept live rows with `small: true` and used `orderIsDealt` and `orderType` in [statecraftData.ts](../../src/sim/statecraftData.ts). Each ID counts once.
2. [The council rules](../../src/sim/statecraft/council.ts) exclude 59 commissions, 28 charters and 13 Boons from the 570 live rows. Of 470 that can sit, 25 are Wildcards. This leaves **445** for the three-way split. All seven Tier V draws are commissions or a Boon.
3. I checked every pair and tier against `eligibleFor` in [draft.ts](../../src/sim/statecraft/draft.ts) with no held Orders. All 75 pools matched. Include generic cards, either home of a shared card, extra eligible tiers, and any cards that cannot sit when calculating what fills a hand. Respect the gate that requires a held scaler.
4. Draw three times without replacement at the [base odds](../../data/statecraft.json) of 60% Common, 30% Uncommon and 10% Rare. At each draw, renormalise over nonempty rarities. For each rarity multiply its probability by the fraction of remaining cards that are not seatable Military, remove one such card and repeat. Subtract the total probability of missing all three times from one.
5. This is a comparison of ordinary hands. Real games can have held cards, difficulty bonuses, extra options, rerolls, guaranteed draws and foreign cards. I held those out to isolate the effect of changing the type.

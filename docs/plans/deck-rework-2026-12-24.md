# The deck rework, 2026-12-24

Status: Tiers 0 to II, with the Doctrines of Tiers I and II, are approved and built. Later buffs changed some of their numbers, so the data files hold their live texts. Tiers III and IV are a proposal for review (revised 2026-12-26). Two Tier II cards change with them. The rules are in `docs/card-design.md`.

The list covers every live Order of the small set. Section 10 holds the Doctrines of Tiers I and II. Section 11 holds the proposed Doctrines of Tiers III and IV. All numbers are first numbers for a playtest.

## 1. Totals

| Verdict | Cards |
|---|---|
| Keep as today | 200 |
| Change | 187 |
| Cut | 95 |
| Move to the no-deck pool | 7 |
| **Live today** | **489** |
| New | 175 |
| **Live after the rework** | **569** |

Of the 187 changes, 42 have only a lower number and 16 have only a higher number (some also move tier or rarity), 70 have a new text, and 59 change only the tier, the rarity, the deck or the name.

### New shapes needed

A new shape is a rule that the card code cannot express today. The other new and changed cards fit the lists of counts, scopes, moments and rules in `src/sim/statecraftData.ts`. The check read those lists, not the code behind each one, so the builder must confirm each fit.

| Shape | Cards | What is missing |
|---|---|---|
| Celebrating towns | 6 | No city scope reads "this town has a finished project's effect". The effect is already stored on the town with an end turn. |
| A multiplier with a limit | 6 | The doubling rules (such as `publicWorksCountTwice`, `citizensCountTwice`, `townsCountTwice`, `ritesCountTwice`) apply everywhere. They need a city scope, a hex condition or an empire condition, and a factor of two or three. |
| Holding a project | 5 | No moment, count or multiplier reads a finished Symposium or Festival, by name. The finish of a project must become a moment that cards can read. |
| Missions abroad | 3 | No count reads "towns abroad that hold my mission". The missions build stores the fact. |
| Friends and allies | 3 | No count reads the empires you are friends with, or your allies. The nearest count reads trade deals. |
| Envoys and patronage | 6 | No count reads your envoys, or the independent towns you are the patron of. No trade route condition reads patronage. A card cannot change what an envoy counts for, or make a patron's town send a unit. |
| Slow ground inside your borders | 1 | The cost of a step does not read whose land the hex is on. |
| Sight of every camp | 1 | No card changes what a seat sees of barbarian camps. |
| Town strength from a count | 1 | Town strength from a card is a flat number. It cannot grow with the cards you have seated. |
| Your main luxury | 1 | Nothing finds the luxury you hold the most copies of. It needs one reading, used as a hex condition and as a count. |
| Your four largest towns | 5 | No city scope means "your four largest towns". When two towns are equal, the older town comes first. An empire with fewer towns counts them all. |
| Part of one yield as another, on a place | 2 | A share of a yield exists for a town. It does not exist for one hex or for one kind of building. |
| Units outside your borders | 1 | No count or goal reads where your units stand. |
| A quest completed | 2 | A finished quest of an independent town is not a moment that cards can read. |
| Ranks in a garrison | 2 | A count of garrisoned units exists. It does not count the ranks they hold. |
| Garrisoned towns nearby | 1 | A count of your towns in range exists. It does not ask for a garrison. |
| Religious pressure | 1 | No count reads the pressure that a town feels from one religion. |
| A bought unit | 1 | A unit does not remember that you bought it. It needs a lasting mark, as a bought building has, and a movement bonus that reads the mark only while the card is seated. |
| Longer celebrations | 1 | The ten turns of a project's effect are fixed. A rule must change the length. |
| A share of an ally's yields | 1 | A share reads your own yields only. |
| Alliances that pay twice | 1 | Alliance pay does not go through the card multipliers. |
| A discovery or a meeting as a goal | 2 | A commission's goal cannot count claimed discoveries, or the empires you have met. |
| A chance | 1 | Blood Brothers changes every barbarian you kill today. The rule needs a chance, drawn from the game's own seeded random numbers. |
| A building of two kinds | 1 | A building has one category. The House of Measures needs two, so that cards for science buildings and cards for gold buildings both read it. |
| Upkeep of a bought unit | 1 | The upkeep of a unit does not read that you bought it. |
| A trade route to an ally | 1 | No trade route condition reads an alliance. |
| Pillage on the turn of a technology | 1 | No condition reads that you completed a technology this turn. |
| A new trading post | 1 | Opening a post is not a moment that cards can read. |
| Land for a new town | 1 | A new town takes the hexes beside it. No rule makes it take more. |
| The best hex of a town | 1 | Nothing finds the worked hex with the most yields and pays it again. |
| The odds of a hand | 1 | The chance of each rarity is one fixed table. No card moves it. |
| Kills by a bought unit | 1 | Bought units have a mark. The payment for a kill does not read it. |
| A project that counts as two | 1 | The finish of a project pays for one kind only. |
| Less happiness demanded, for a kind of town | 2 | No card lowers what one kind of town demands. The Imarets and The Glebe Lands need it. |
| Sight | 2 | No card shares the sight of friends or watches a trading post. |
| Defence of a town | 6 | Towns do not shoot. No card halves damage, stops a siege, adds defence for each citizen or for your gold, or damages units inside your borders. |
| A price of war | 2 | No card reads that an empire is at war with you, to slow its towns or bring you units. |
| An army in the field | 3 | Upkeep does not read where a unit stands. Healing needs rest. A great general's act reaches only the units near it. |
| A second purchase | 1 | A town buys one unit of each kind a turn. |
| What a trade partner knows | 1 | No science bonus reads the technologies of another empire. |
| Roads inside your borders | 1 | The cost of a step reads the road on the hex, not the owner of the land. |
| Late Scientific cards | 6 | No card reads the age of a wonder in a town, counts the buildings of a town for a Library, works a hex without a citizen, reads which buildings a charter unlocked, compares the technologies of two empires in a fight, or gives a rank on an upgrade. |
| A melee unit that sometimes shoots | 1 | A unit row is melee or ranged. The Naffatun needs both, and a turn stamp for its last shot. |
| A trade route that counts citizens | 1 | The pay of a route does not read the size of the town it goes to. |

86 cards need a new shape, and some of them are built with Tiers 0 to II. Celebrating towns, projects, missions, friends, envoys and quests are parts of systems that already have a design. Each needs a reading for cards.

### A town that joins you through a quest

The user, 2026-12-25: *"i think if it were to be a mechanic, it should happen early, as a new town in the late game is not very impactful."* So it is now a Tier I Doctrine, The Attalid Bequest: "When you complete a quest for an independent town you are the patron of, the town joins your empire." The user agreed to it on 2026-12-27.

The older questions are closed. The common faith and the first Scientific placeholders were built with Tiers 0 to II. The placeholders of Tiers III and IV are still marked. The build will take the cards that fit today's rules first.

### What changed in Tiers III and IV on 2026-12-25

- **Trade routes.** The World's Fair and The Scholars' Roads no longer double anything. In the user's game, Lorenzo de' Medici made about 2,400 science and 2,600 culture a turn from twelve routes, because the route cards multiplied each other. The Republic of Letters ("Your trade routes to other empires pay +6 science and +3 culture.") is now cut.
- **Fewer plain numbers.** The Silk Caravans, The Nizamiyya and The Book of Settlements now change what the player does.
- **Lower numbers.** The Annals of the School (from +8 to +4) and The Great Theatres (from +2 to +1) were far above the target for a large empire.
- **Five shared cards in Tier IV,** which had one.

### What changed on 2026-12-26

- **The Laurels** ("Gaining a great person grants culture equal to five turns of your culture.") and **The Dedication Games** ("Completing a wonder grants culture equal to five turns of your culture.") both pay two turns. They are Tier II cards that are already in the game, so the build must change the live rows. In the user's game, Cyrus took 18,300 culture from five great people with The Laurels.
- **The Doctorate** (Tier III, "Gaining a great scholar grants culture equal to eight turns of your culture.") pays four turns. The last version said six. In the user's game, seven scholars paid about 65,000 culture with it and The Curia.

### Page comments of 2026-12-25

The user commented on Commerce and Scientific, Tier III. All of these comments are in the tables below:

- The Muda stays at +4 and +4. The Volley Fire takes twice the damage in defence. The Directorate of Arms gives +5. The Statute of Monopolies has the user's text.
- Cut: The Neutral Flag, The Exchange Floors, The Laboratories, The Engineers' Corps and The Military Treatises. The last two have a replacement, as asked. Two new commons keep Commerce at ten.
- New numbers: The Cloth Halls (+3 and +2), Civic Receipts (10%, on every purchase), The Fair Days (30%) and The Garden School (10%, common).
- The Book of Ingenious Devices is an uncommon. The Lynx-Eyed Academy gives only a great scholar.
- The Paper Road has a new text.
- The House of Wisdom is Scientific only, The Cloister is Devotion only, and The Feast of the Muses is shared with Magisterial.

### Page comments of 2026-12-26

The user commented on Tier III of all six decks. All of these comments are in the tables below. Where a comment gave a text, the text is the user's.

- **Cut:** The New Exchange, The Fondaco dei Tedeschi, The Roman Plan, The Pious Masons and The Monastic University. The Same Track is back.
- **New:** The Décapole (Expansionist) and The Book of Hours (Devotion), both from the user's texts. The names are Claude's.
- **Replaced by Claude, as asked:** The Prorogation takes the place of The Dardanelles Guns. The Free Imperial Cities and The Stational Masses have new rules.
- **Rarities by Claude:** The Limitanei and The Divan are rares, because they double. The Congress of Princes is an uncommon.
- **One change that the user did not ask for:** The Great Commission (Tier IV) pays +6 and +6, not +3 and +3, because The Mass Baptisms now pays +3 and +3 in Tier III.
- **Ruled after the review, 2026-12-26:** The Décapole pays +2 production and +4 gold. The Book of Hours keeps +3 and +3, and an empire-wide rite counts once for each town. The Universal Genius keeps one legacy. The Free Imperial Cities pays half the spare food. The Stational Masses pays when a rite starts. The Prorogation is agreed. The word "Opens" stays on the charter cards. Swapping a rite early still counts as starting a rite, for The Stational Masses and The Book of Hours. Claude had asked to exclude it, and the user said "rite swapping is fine".
- **Ruling, 2026-12-27:** The Attalid Bequest joins the set as a Magisterial Doctrine in Tier I. The user: *"Sure lets include it. It might not be very good but why not"*. It is not built yet.
- **Rulings, 2026-12-27:** The Danegeld gives +1 defence for every 150 gold in the treasury, and it is a Military card. The user: *"a defense card here doesn't need to be super creative"*. The Recruiting Captains is approved (*"great"*).
- **Second set of rulings, 2026-12-26:** The Book of Hours stays a common with +3 and +3. The user: *"having to get 10 towns, and reaching +240 after 30 turns in tier 3 is not even that good. The game lasts ~100-120 turns anyways"*. The Paper Road pays +6 and +4, The Scholars' Roads pays +2 and +2, The Rites Commonwealth is cut, and Officials by Merit gives a 20% chance of a rare. The Grand Army (Tier IV) pays +9 and +9. The user: *"+9 science and culture is fine"*.

### Your third page comments of 2026-12-26, on Tier IV

All of these are in the tables. Where a comment gave a text, the text is yours.

- **Your four largest towns** is a new phrase. Five cards use it: The Hall of Worthies, The Water Boards, The Arte di Calimala, The Landsturm and The Scourge of God. It pays a tall empire and a wide empire the same, so it limits a doubler without a cap.
- **Orders cut:** The Republic of Letters. **Back:** The Huscarls. **New numbers or texts:** The Cloth Towns, The Glebe Lands, The Marshalate, The Doctors of the Church and The Bishops' Granges.
- **Doctrines cut:** The Bourse of Antwerp, The Lunar Society and The Union of Lublin.
- **Doctrines from your texts:** The Welser House, The House of Salomon with its three wonders, The Pax Ottomana, The Holy See, The Mandate of Heaven and The Immortals. The names are Claude's, except The Immortals.
- **Doctrines from Claude, as asked:** The Estates General, The Peace of Westphalia, and the smaller Kitabkhana.

### Scientific, Tier IV, second try, 2026-12-26

The user: *"for scientific, i just meant endgame generally, not specifically to do with the great work. I think the current roster seem somewhat boring, think about what each build needs to complete their builds up to this point."*

- **Removed:** the three Great Work cards of the last pass, and four plain cards: The Learned Journals, The Annals of the School, The Great Catalogue and Commission: The Sum of Knowledge.
- **Buildings and wonders** needed a use for a wonder and a reason to fill a town: The Registan and The Bodleian. On 2026-12-27 the user found the first Registan too strong and *"a bit too win more"*. It pays production in towns with a wonder of the fourth age now.
- **Scholars and academies** needed room, because every Academy takes a citizen: The Perpetual Secretaries.
- **Charters** needed a payoff for the buildings themselves: The Society of Arts. The user, 2026-12-27: *"lets add in"*.
- **The arsenal** needed a way to win with a lead in science: The Principles of Gunnery and The Woolwich Cadets.
- **The other four new cards stay as they are.** The user, 2026-12-27: *"Let's keep the rest of the cards for now, we can adjust after playtest"*. Claude's reading: the four cuts stand too.
- The first message also ruled: Numidian Cavalry moves to Tier III, and The Reductions gives +3 happiness, not +2.

### Page comments of 2026-12-27

All of these are in the tables. Where a comment gave a text, the text is the user's.

- **Back in the set:** The Paiza, The Sugar Estates, The Great Estates, The Powder Mills, The Great Laboratory, The Storehouses, The Occupation Rolls, The Fortress Academies and The Churchwardens.
- **Cut:** The Tithe, The Closed Harbours (*"i think this is unfun"*), The Instrument-Makers' Charter, The National Exhibition, The Saint Peter's Indulgence and The Kitabkhana.
- **New from the user:** The Leipzig Fairs, The Sinews of War, Numidian Cavalry, The Naphtha-Makers' Charter and The Palladium.
- **Asked for** (*"we need a few more endgame oriented interesting cards"*, on Scientific, Tier IV): see the next section.
- **New texts or numbers:** The Danegeld (250 gold), The Merchant Newsletters, The Garden School, The Balloon Corps, The Burghers' Watch, The Pré Carré, The Commissariat, The Reductions, The Guarantor Powers (a commission now), The Deep Caves, The Apostolic Camera, The Devshirme and The Free Imperial Cities (one word).
- **The Commendams** is a Doctrine now.
- **Claude's change, confirmed:** The Dionysia gives +25% culture, not +15%, because the common Garden School now gives +20% science.
- **Approved:** The Wall Guns, The Field Contributions, The Truce of God, The Excommunications and The Peace of Westphalia.
- **More independent towns:** the ruling is in `docs/flags.md`, "More independent towns".

### Utility and defence, 2026-12-26

The user: *"the decks in tier 3/4 need more utility cards, they're still a bit yield heavy"* and *"i think decks could also use a few defensive options to ward off dominion players"*.

Claude's answer was 16 new cards that add no plain yields. 11 of them defended you. Every deck has at least one utility or defensive card in Tier III and one in Tier IV. Devotion has two more new cards in Tier IV, because you said that its builds feel the weakest.

Three plain yield cards stay out. All were proposals and none was in the game:

- Expansionist: The Paved Streets ("Connected towns gain +4 science and +3 gold.").
- Magisterial: The Public Theatres ("Culture buildings give +4 food and +1 happiness.") and The Grand Stage ("Culture buildings in your capital give +12 culture.").

Nine others were out too, and the user brought them back on 2026-12-27.

"Opens Liturgy" on The Call to Prayer means that the card adds a technology, Liturgy, to your tree. Only a player who holds the card can research it.

### Pool sizes after the rework

Each cell is common / uncommon / rare. The target is 10 / 6 / 2 in Tier III and 6 / 4 / 2 in Tier IV. Tiers 0 to II aim near 60 / 30 / 10 percent. Great Work commissions are outside the targets.

| Pool | 0 | I | II | III | IV | Great Work |
|---|---|---|---|---|---|---|
| Commerce | 6 / 3 / 1 | 8 / 3 / 1 | 9 / 6 / 1 | 11 / 8 / 2 | 7 / 4 / 3 | 1 / 0 / 0 |
| Scientific | 5 / 3 / 1 | 8 / 5 / 1 | 9 / 5 / 1 | 10 / 7 / 1 | 7 / 5 / 3 | 1 / 0 / 0 |
| Expansionist | 6 / 3 / 1 | 10 / 5 / 1 | 9 / 5 / 2 | 10 / 6 / 3 | 7 / 5 / 2 | 1 / 0 / 0 |
| Dominion | 7 / 3 / 1 | 7 / 4 / 1 | 8 / 5 / 1 | 11 / 5 / 3 | 7 / 4 / 3 | 1 / 0 / 0 |
| Devotion | 8 / 2 / 1 | 10 / 5 / 1 | 9 / 5 / 1 | 12 / 5 / 2 | 6 / 6 / 2 | 1 / 0 / 0 |
| Magisterial | 6 / 3 / 1 | 8 / 3 / 2 | 8 / 5 / 1 | 10 / 6 / 3 | 6 / 4 / 2 | 1 / 0 / 0 |
| No deck | 8 / 0 / 0 | 6 / 5 / 0 | 8 / 4 / 0 | 5 / 4 / 2 | 3 / 2 / 4 | 1 / 0 / 0 |
| Shared by two decks | 3 / 0 / 0 | 7 / 8 / 1 | 9 / 22 / 4 | 0 / 13 / 6 | 0 / 6 / 0 | 0 / 0 / 0 |

Most pools are at the target or one or two cards above it. The common cards that came back make Tier III and Tier IV larger, and the shares of the three rarities stay close to 60 / 30 / 10. Commerce and Scientific have three rares in Tier IV. The shared cards are heavy in uncommons in Tier II. The hand rolls the rarity first, so this does not make uncommons more frequent.

### Rules that this list keeps

- A small town has 9 or fewer citizens. A large town has 12 or more. Every deck uses the same two numbers.
- A "celebrating" town is a town with a finished project's effect, which lasts ten turns.
- A yield that grows by a percentage starts in Tier III.
- No new card has a cap. These live cards have a limit today, and they keep it until you say otherwise:
  - The Imperial Highways: "+3% to Great Work points sent by your towns per connected town (at most +45%)."
  - The Brick Kilns: "Gains +1 science and +1 gold for your empire each time you finish a building, at most +20."
  - The Votive Accounts: "Starts at +2 culture and +2 faith for your empire. Gains +1 of each every time you buy something with gold or faith, or start a rite, at most +20."
  - The New Code: "Capturing a city deals you a free Order hand, at most once every ten turns."

## 1a. Power by tier (third version, after your second targets)

Your targets, 2026-12-24:

- First: *"lets target ~4 yields in tier 0, 10 in tier 1, keep tier 2 the same, and then tone down tier 3 and 4"*
- Then: *"lets raise tier 2 to about 18, tier 3 can go up to 65, tier 4 can go up to 200"*

The lists below already hold these numbers. This version reads your number for a tier as the pay of a middle card in an empire that suits it. A common pays less and a rare pays more.

| Tier | An empire makes | A card pays today | Second version | Now | Target: common / uncommon / rare |
|---|---|---|---|---|---|
| 0 | about 40 (measured in October) | 7 | 5 | 7 | 4 / 5 / 8 |
| I | 80 | 6 | 9 for a plain yield card, 7 with every other kind | the same | 10 / 11 / 13 |
| II | 275 | 16 | 13 | 17 | 16 / 22 / 30 |
| III | 1,030 | 93 | 38 | 61 | 45 / 60 / 85 |
| IV | 3,000 and more | 370 | 135 | 188 | 100 / 180 / 300 |

**How the estimate was made.** The recorded test games hold saved positions. For 68 empires in them, the game's own card ledger gave the yields that each live card would add each turn. All six yields count the same. The table shows the pay in an empire that suits the card, near the top of the empires measured. The new pay is today's pay multiplied by the change in the text. Where a card's rule also changed, the new pay is a judgement.

**Limits of the estimate.**

- Bots played all 68 empires, and only one had reached Tier IV. The Tier IV row also uses the largest Tier III empires, so it is the least certain.
- Tier 0 cards were measured on Tier I empires. At Tier 0 the empire is smaller, so they pay less in play.
- The new cards were not measured. Their numbers come from what the 68 empires hold.
- In Tier I, cards that give happiness or authority, and cards that start small and grow, pay fewer yields when drafted. They are why the full Tier I figure is 7.

**What changed since today's game.**

- Tier 0: a middle card pays about the same as today, after your comments. A few cards are lower.
- Tier I: plain yield cards are higher. Cards that pay for every Order, garrison or resource are a little lower, because they already paid 15 or more.
- Tier II: close to today's game. Most cards return to today's number. Three weak ones are higher: The Tax Rolls ("Each town gains +2 gold for every three citizens."), The Tea Horse Road ("Your trade routes give +2 gold and +1 culture for every six hexes they travel.") and The University Roads ("Your trade routes pay their origin +1 science for every two citizens of the origin.").
- Tier III: about a third lower.
- Tier IV: about half.
- The Money Lenders stays as you ruled.
- Governments, beliefs and buildings are not in this pass. Doctrines of Tiers I and II are in section 10.

**Changes in Tier I that follow from the new Tier II.**

- The Peddlers drops to "Each town gains +1 gold, and +1 gold more for every two citizens." With +2 gold it beat The Tax Rolls in Tier II.
- Four cards stay below 10 (The Census, The Livery Halls, The Road Towns and The Royal Estates), because each would match a Tier II card with the same job.

**Your page comments, folded in on 2026-12-24.**

- The Packed Saddles is out. Commission: The Road to Punt takes its place: "Goal: claim three discoveries. Reward: you may run one more trade route."
- Travellers' Letters pays "+2 science for each empire you have met" in your capital.
- The Weights of the Agora pays "+2 gold for each building" in your capital.
- The Counting Boards becomes "Completing a technology grants 15 production in your capital."
- The Hill Schools is out. The Trainers' Charter takes its place, with the Palaestra. A later comment moved it to Tier I and added +2 science.
- The Elders' Lore became The Craftsmen's Lore. The City Engineers has now taken its place.
- The Proceedings gains +3 science for each Symposium held while it is seated.
- The Measurers' Charter is new, with the House of Measures: +5 gold, your gold buys 30% more in its town, and it counts as a science building and a gold building.

**Your second page comments, on Tier 0.**

- Moved to Tier I: The Trainers' Charter, The Transhumance, and The Country Fair, which keeps today's text.
- New: Commission: The Three Shrines ("Goal: build three Shrines. Reward: faith buildings give +1 food and +1 production.") and Commission: The First Embassy ("Goal: meet another empire. Reward: 150 gold.").
- Cut: The Purification and The Prytaneion.
- Not added: a Tier 0 card for faster settlers. The Land Hunger (Tier I) already does that job, and it stays as it is today: "Towns build settlers 50% faster. Your gold buys 50% more settlers."
- Back to the higher number: Sword and Plough, The Calling, The Monument Masons and The Ancestral Hall. For the last three, your comment was "keep as is", which means "do not lower it".
- New number or text: Granary Levies (8 production), The Scribes (now The Barley Rations, "Every town gains +2 food."), The Captured Arms (+1 culture as well), Blood Brothers (a 50% chance), The Oracle's Leave (workers too) and The Twelve Tables (+1 production and +1 gold for each seated card).
- The Temple Workshops (Tier I) rises to "Faith buildings give +2 food and +2 production each." Commission: The Three Shrines pays its old number for good and needs no chair.

**Your third page comments, on Tier I.**

- Cut: The Sky Watchers, The Division of Spoils, The Foreign Gods, The Blessing of the House, The Priest-Astronomers, The Barbarian Frontier, The Temple Guard and The Founding Sacrifice.
- Moved to Tier II: The Waystations and The Incense Road.
- Back to today's text: The Aediles, Martial Law, The Captive Craftsmen and The Gathering Host.
- Higher number: The Metropolis ("Your capital gains +2 food and +2 production for each of your towns of 9 or fewer citizens."), The Encyclopedia (+3 science to start, and +3 each time).
- New text: The Nest Egg, The Surveyors' Charter, The Daughter Towns (six hexes), The Grain Census, The Transhumance, Commission: The Border Watch, The Pacified Marches (no cap), The Sword of State, Field Academies, The Rogations, Commission: The Lectisternium, The Octave and Commission: The Eighth Wonder.
- New rarity: Commission: The Roll of the Senate is a rare.
- The Nest Egg pays +2 culture for each building you have bought, so two later cards rise above it. The Cloth Halls (Tier III) pays +2 science and +1 culture for each, and The Auction Rooms (Tier IV) pays +2 production and +2 culture for each.

**Your first page comments on Tier II.**

- Commission: The Champagne Fairs asks for 100 yields a turn from trade routes, not 80.
- The Army Contractors becomes "Your gold buys 100% more melee units. While this card is seated, units you have bought have +1 movement."
- The Merchant Adventurers becomes "Your trade routes to an independent town you are the patron of pay their origin +3 food and +3 production." It is now an uncommon, so Commerce has no rare of its own in Tier II.

**Your second page comments on Tier II.**

- Cut: The Prize Courts, The Medici Stipends, The Stone Yards, The Training Cadre, The House of Translation and Veteran Colonies.
- New: The Datini Ledgers, The Factors' Reports and The Burghal Hidage.
- Back to today's effect: The Latifundia and The Living Hymnal.
- New text or number: The Tea Horse Road, The Patrons' Quarter, The Monopoly, The Blast Furnaces, The Engineers' Drawings, The Paper-Makers' Charter, The Vici, The Village Headmen, The Colonists, The Daughter Towns, Commission: The Punitive Expedition, Commission: The Winter Quarters, Commission: Take the City, The Soldier-Scholars, Pentecost and The Honoured Dead.
- The Datini Ledgers is the Tier II rare of Commerce.

One card rose earlier, and it keeps the higher number. The Drill Books (Tier II) becomes "Military buildings give +3 science and +2 production."

**The utility cards.** Twelve cards change what you can do instead of adding yields. Ten are Military, because most governments have a Military chair and most decks had little to seat there. Eleven take the place of a plain yield card. The Field Surgeons takes the place that The Training Cadre left.

**Watch in the playtest.**

- Some cards in Tiers III and IV pay well above their target in the largest empires. An example is The Palace Quarter ("The buildings in your capital yield 40% more.") at about 325.
- Yields in Tiers III and IV are lower than today, so the late game is slower. The Projection may start later unless technology costs also fall.

## 2. Commerce

The four builds:

- **Trading posts:** long routes and many different luxuries pay your empire.
- **Luxury estates:** many copies of one luxury, on improved hexes.
- **Market towns:** a few large towns full of gold buildings.
- **The purse:** you buy units and buildings, and each purchase pays again.

**What competes:** Trading posts and luxury estates compete for the same luxuries. One wants you to trade for different ones, and the other wants copies of one. Market towns and the purse compete for gold: one makes it slowly in a town, and the other spends it.

| | 0 | I | II | III | IV |
|---|---|---|---|---|---|
| After (common / uncommon / rare) | 6 / 3 / 1 | 8 / 3 / 1 | 9 / 6 / 1 | 11 / 8 / 2 | 7 / 4 / 3 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (31)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Swiss Contracts | III common | Military | Units you have bought cost no upkeep. | the purse. A utility card. Your comment, 2026-12-26: it stays for now, and you doubt that it is useful | NEW SHAPE: upkeep of a bought unit |
| The Caravan Escorts | I common | Military | Your caravans cannot be plundered, and your trade routes reach 40% further. | trading posts. A utility card | existing |
| The Factors' Reports | II common | Economic | Each town holding your trading post gives you +3 science. | trading posts. Your comment: a new card | existing |
| The Datini Ledgers | II rare | Economic | Gains +2 science and +2 culture in your capital each time you buy something with gold. | the purse. Your comment: a new card that grows with no cap | existing |
| The Bargain Tables | 0 common | Civic | Buying a unit or a building grants 10 culture. | the purse | existing |
| The Cargo Seals | 0 common | Economic | Improved luxury hexes gain +2 gold. | luxury estates | existing |
| Commission: The Road to Punt | 0 common | Wildcard | Goal: claim three discoveries. Reward: you may run one more trade route. | trading posts. Your comment: it replaces The Packed Saddles ("Your trade routes may run 25% further.") | NEW SHAPE: a discovery or a meeting as a goal |
| The Stall Rents | 0 common | Economic | Finishing a building grants 10 gold. | market towns | existing |
| The Clearing of the Groves | 0 uncommon | Economic | Improving a luxury hex grants 25 gold and 10 culture. | luxury estates | existing |
| The Weights of the Agora <!-- was: Your capital gains +1 gold and +1 culture for each building it holds. --> | 0 uncommon | Economic | Your capital gains +2 gold for each building it holds. | market towns | existing |
| The Open Tab | 0 rare | Economic | You may buy with gold you do not have, down to a debt of 100 gold. | the purse | existing |
| The Quartermasters' Contracts | II common | Economic | Buying a building grants its town 25 food and 25 production. | the purse | existing |
| The Merchant Adventurers | II uncommon | Economic | Your trade routes to an independent town you are the patron of pay their origin +3 food and +3 production. | trading posts. Your comment: this text replaces trade routes that start from your trading posts abroad. It breaks no rule, so it is an uncommon and not a rare | NEW SHAPE: envoys and patronage |
| The Caravan Cooks <!-- was: Your trade routes pay their origin +5 food and +5 production. --> | III common | Economic | Your trade routes pay their origin +4 food and +3 production. | trading posts | existing |
| The Damask Looms | III common | Economic | Your empire gains +4 gold and +2 science for each extra copy of a luxury you hold. | luxury estates | existing |
| The Mercers' Chapels | III common | Civic | Gold buildings give +3 culture and +1 happiness. | market towns | existing |
| The Provisioners | III common | Economic | Buying a building grants its town food equal to a fifth of the gold paid. | the purse | existing |
| The Auction Rooms <!-- was: Your capital gains +4 production and +4 culture for each building you have bought. --> | IV common | Economic | Your capital gains +2 production and +2 culture for each building you have bought. | the purse | existing |
| The Company Ships <!-- was: Your trade routes pay +8 gold and +5 culture. --> | IV common | Economic | Your trade routes pay +4 gold and +3 culture. | trading posts | existing |
| The Factors | IV common | Civic | Each town that holds your trading post gives your empire +4 science and +4 food. | trading posts | existing |
| The Joint-Stock Houses <!-- was: Gold buildings give +8 production. --> | IV common | Economic | Gold buildings give +6 production. | market towns | existing |
| The Plantation Isles | IV uncommon | Economic | Your capital gains +4% gold and +4% production for each copy you hold of the luxury you hold most of. | luxury estates | NEW SHAPE: your main luxury |
| The Recruiting Captains | III common | Military | Each of your towns may buy one more military unit each turn. | the purse. A defensive card for your message, 2026-12-26. Your treasury becomes an army in one turn | NEW SHAPE: one more purchase each turn |
| The Merchant Newsletters | III common | Civic | You always see the land within two hexes of every town that holds your trading post. | trading posts. A utility card for your comment, 2026-12-26. You see an army before it reaches you. The Fuggers of Augsburg kept such a news service | NEW SHAPE: sight around your posts |
| The Danegeld | III uncommon | Military | Your towns gain +1 defence for every 250 gold in your treasury. | the purse. Your text, with 250 gold and not 150, 2026-12-27. At 3,000 gold it gives +12, and each purchase makes your towns weaker | NEW SHAPE: town strength from a count |
| The Paiza | III common | Economic | Your trade routes of 12 or more hexes pay +6 gold and +4 science. | trading posts | existing |
| The Sugar Estates | III common | Economic | Improved luxury hexes gain +3 food and +3 production. | luxury estates | existing |
| The Great Estates | IV common | Economic | Improved luxury hexes gain +6 gold and +4 science. | luxury estates | existing |
| The Leipzig Fairs | IV common | Economic | Your trade routes pay +1 gold for every two citizens of the town they go to. | trading posts. Your comment, 2026-12-27: a new card. The name is Claude's. A route to a town of 20 citizens pays +10 gold | NEW SHAPE: a trade route that counts citizens |
| The Sinews of War | IV rare | Military | Your units gain +1 strength for every 1,000 gold in your treasury. | the purse. Your comment, 2026-12-27: a new card. The name is Claude's, from a saying of Cicero about money. You win with the gold that you do not spend | existing |
| Numidian Cavalry | III uncommon | Military | Unlocks Numidian Cavalry: a Horseman with +1 strength for each luxury you hold. | trading posts. Your message, 2026-12-26: Tier III, because the Horseman comes with The Cataphract, a technology of the third age. It is a card of the full set, so it needs no new code | existing |

### Changes (25)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Monopoly <!-- id:theMonopoly --> | III rare → III uncommon | For each luxury that only you hold, every town gains +5 gold and +3 culture. | For each luxury that only you hold, your capital gains +15 gold and +10 culture. | It paid every town. Now it pays one place. Your comment said that +10 gold and +6 culture was too weak, so the number is higher. |
| The Latifundia <!-- id:theLatifundia --> | III uncommon → III rare | Improved luxury hexes pay twice their yields. | The same text. | Your comment: keep the original text. It is a rare, because it doubles every luxury hex. |
| Commission: The Champagne Fairs <!-- id:commissionTheChampagneFairs --> | II uncommon | Goal: have your trade routes pay you 80 yields a turn in total. Reward: you may run 3 more trade routes. | Goal: have your trade routes pay you 100 yields a turn in total. Reward: you may run 3 more trade routes. | Your comment. |
| The Waystations <!-- id:theWaystations --> | I uncommon → II uncommon | Workers may build one waystation in each town, on a road: +2 gold, +1 science and +1 culture. Each of your trade routes that passes it gains the yields of its hex. | The same text. | Your comment. |
| The Nest Egg <!-- id:smallTheNestEgg --> | I common | Your capital gains +1 culture for every 40 gold in your treasury. | Your capital gains +2 culture for each building you have bought. | Saving gold is one rare side road now. This card moves to buying. |
| The Tenant Farms <!-- id:theTenantFarms --> | I uncommon → I common | An improved luxury hex gains +1 gold for each improved hex beside it. | The same text. | A plain support card for estates. The tier needs commons. |
| The Aerarium <!-- id:theAerarium --> | II common | +1 happiness for every 150 gold in your treasury. | Gold buildings give +1 happiness. | It read the treasury. Market towns need happiness to grow. |
| The Merchants' Inns <!-- id:theMerchantsInns --> | II uncommon → II common | Your trade routes to a town that holds your trading post pay +3 gold, and pay their origin +3 production. | The same text. | It supports trading posts and works without them after one route. The tier needs commons. |
| The Putting-Out Houses <!-- id:thePuttingOutHouses --> | II uncommon → II common | Improved luxury hexes gain +1 science for each gold building in their town. | The same text. | It works alone and supports two builds, so it is a common. |
| Civic Receipts <!-- id:smallCivicReceipts --> | III uncommon | Buying a building grants science and culture equal to 15% of the gold or faith paid. | Buying anything with gold or faith grants science and culture equal to 10% of the price. | Your comment, 2026-12-25: every purchase counts, not only buildings, and it stays an uncommon. |
| The Scholars' Roads <!-- id:smallTheScholarsRoads --> | III common | A trade route to a town that holds your trading post pays twice its science and culture. | Your trade routes to a town that holds your trading post pay +2 science and +2 culture. | A doubler becomes a plain number. It no longer needs other route cards first, and it no longer multiplies them. Your ruling, 2026-12-26: +2 and +2, below The Paper Road. You will raise it if it feels weak. |
| The Cloth Halls <!-- id:smallTheClothHalls --> | III rare → III uncommon | Your empire gains +2 science and +2 culture for each building you have bought this game. | Your empire gains +3 science and +2 culture for each building you have bought this game. | Higher number. Your comment, 2026-12-25: it needs to be stronger. It rewards one build and breaks no rule, so it is an uncommon. |
| Money at Work <!-- id:moneyAtWork --> <!-- was: Each town gains +1 science for every 6 gold it makes each turn. --> | IV rare → IV common | Each town gains +1 science for every 4 gold it makes each turn. | Each town gains +1 science for every 12 gold it makes each turn. | Plain and useful to many. A smaller rate suits a common. |
| The Arte di Calimala <!-- id:theArteDiCalimala --> | IV rare → IV uncommon | Your gold buildings count twice for your cards. | Your gold buildings count twice for your cards in your four largest towns. | Your comment, 2026-12-26: one town was too few. It does read every card that pays "gold buildings", such as The Mercers' Chapels and The Joint-Stock Houses. NEW SHAPE: your four largest towns. |
| The Spice Exchange <!-- id:smallTheSpiceExchange --> <!-- was: Your capital gains +4% science and +4% culture for each different luxury you hold. --> | III rare → IV uncommon | Every city gains +2% science and +2% culture for each different luxury you hold. | Your capital gains +5% science and +5% culture for each different luxury you hold. | It paid every town. It is now the late payoff for different luxuries. |
| The World's Fair <!-- id:theWorldsFair --> | IV rare → IV uncommon | Goal: trade with four empires. Reward: your trade routes to other empires pay twice as much. | Goal: trade with four empires. Reward: your trade routes to other empires pay +4 gold, +4 science and +4 culture. | The doubler multiplied every other route card. In your game of 25 December it gave Lorenzo de' Medici most of a runaway. It is a commission that points to one build, so it is an uncommon. |
| Travellers' Letters <!-- id:travellersLetters --> | 0 common | Your capital gains +2 science and +2 culture for each empire you have met. | Your capital gains +2 science for each empire you have met. | Lower number. It keeps its job: trading posts. |
| The Dye Works <!-- id:theDyeWorks --> | I common | Improved luxury hexes gain +2 culture. | Improved luxury hexes gain +2 culture and +1 gold. | Higher number. It keeps its job: luxury estates. |
| The Peddlers <!-- id:thePeddlers --> | I common | Each town gains +1 gold for every two citizens. | Each town gains +1 gold, and +1 gold more for every two citizens. | Higher number. It keeps its job: market towns. |
| The Salt Road <!-- id:theSaltRoad --> | II common | Your trade routes pay their origin +3 food and +2 production. | Your trade routes pay their origin +2 food and +2 production. | Lower number. It keeps its job: trading posts. |
| The Tea Horse Road <!-- id:theTeaHorseRoad --> | II common | Your trade routes give +1 gold and +1 culture for every six hexes they travel. | Your trade routes give +2 gold and +1 culture for every six hexes they travel. | Higher number. It keeps its job: trading posts. |
| The Bills of Exchange <!-- id:theBillsOfExchange --> | III uncommon | Buying anything with gold returns 30% of the gold paid, 5 turns later. | Buying anything with gold returns 25% of the gold paid, 5 turns later. | Lower number. It keeps its job: the purse. |
| The Feitorias <!-- id:theFeitorias --> | III uncommon | Each town holding your trading post gives you +1 science and +1 culture for every two of its citizens. | Each town holding your trading post gives you +1 science and +1 culture for every four of its citizens. | Lower number. It keeps its job: trading posts. |
| The Rialto <!-- id:theRialto --> | III uncommon | Towns with three or more gold buildings gain +25% gold and +25% science. | Towns with three or more gold buildings gain +20% gold and +20% science. | Lower number. Your comment, 2026-12-26: a round number. |
| The Silk Caravans <!-- id:theSilkCaravans --> | III uncommon → III common | Your trade routes pay +1 gold and +1 culture for each different luxury you hold. | Each time one of your trade routes opens a new trading post, gain 150 gold and 150 culture. | It added a little gold to every route. Now you send routes to new towns and not again to the best one. NEW SHAPE: a new trading post. |

### Cuts (10)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Emporia <!-- id:smallTheEmporia --> | I common | Hexes with a resource gain +1 food and +1 gold. | any build. The Caravan Escorts takes its place. |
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

### Keep (18)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| Market Day <!-- id:marketDay --> | 0 common | Your capital gains +1 gold for every citizen. | any build |
| The Pathfinders' Company <!-- id:thePathfindersCompany --> | 0 uncommon | Scouts gain +1 sight and +1 movement. | trading posts |
| Salt Tithes <!-- id:smallCommerceSaltTithes --> | I common | +2 gold and +2 science for each different luxury you have improved. | trading posts |
| The Estate Lands <!-- id:smallTheEstateLands --> | I common | Improving a luxury hex claims the unowned hexes beside it. | luxury estates |
| The Livery Halls <!-- id:theLiveryHalls --> | I common | Gold buildings provide +2 culture. | market towns |
| Commission: The Civic Benefactors <!-- id:commissionTheCivicBenefactors --> | I uncommon | Goal: spend 800 gold buying buildings. Reward: each building you have bought gives +1 food and +1 production. | the purse |
| The First Caravan <!-- id:smallTheFirstCaravan --> | I uncommon | On draft: gain a caravan, and room for one more trade route. | trading posts |
| The Planters' Charter <!-- id:thePlantersCharter --> | I uncommon | Unlocks the Plantation House, a building you buy with gold. The building gives +2 gold on each luxury resource its town owns, and lets you run one more trade route. | luxury estates |
| The Open Market <!-- id:smallCommerceOpenMarket --> | I rare | Your gold buys 25% more. | the purse |
| Commercial Education <!-- id:smallCommercialEducation --> | II common | Gold buildings provide +3 science. | market towns |
| The Monsoon Fleets <!-- id:theMonsoonFleets --> | II common | Your sea trade routes pay +3 gold and +3 science. | trading posts |
| Commission: The Hanse Towns <!-- id:commissionTheHanseTowns --> | II uncommon | Goal: hold a Market in six towns. Reward: a great merchant, and each Market gives +2 culture. | market towns |
| Private Patronage <!-- id:smallPrivatePatronage --> | II uncommon | Buying a building grants every town +2 gold and +2 science for ten turns. | the purse |
| The Entrepôt <!-- id:theEntrepot --> | II uncommon | Improved luxury hexes beside a customs house gain +3 gold and +2 culture. | luxury estates |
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
| After (common / uncommon / rare) | 5 / 3 / 1 | 8 / 5 / 1 | 9 / 5 / 1 | 10 / 7 / 1 | 7 / 5 / 3 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (39)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The City Engineers | I common | Military | Towns build defensive buildings 100% faster. | the arsenal. A utility card | existing |
| The Bronze Smiths | 0 common | Economic | Hexes with a strategic resource gain +1 production and +1 science. | the arsenal | existing |
| The Counting Boards | 0 common | Civic | Completing a technology grants 15 production in your capital. | buildings and wonders. Your comment: it paid 10 science for each finished building | existing |
| The Field Notes | 0 common | Civic | Improving a hex grants 5 science. | charters | existing |
| The Trainers' Charter | I common | Civic | Opens Physical Training, which unlocks the Palaestra, one in each town: +2 happiness, +2 science and +2 scholar renown. It counts as a public work and as a science building. | charters. Your comment: Tier I, with +2 science | existing |
| The Stone Tallies | 0 common | Economic | Mines and quarries gain +1 science. | buildings and wonders | existing |
| The Surveying Tour | 0 uncommon | Civic | Your capital gains +1 science for each different kind of improvement it works. | scholars and academies | existing |
| The Disputations | I common | Civic | A Symposium pays twice its science. *(placeholder)* | scholars and academies | NEW SHAPE: holding a project |
| The Long Walls | I common | Military | Each defensive building gives +2 happiness. *(placeholder)* | the arsenal | existing |
| The Toolmakers' Charter | I common | Economic | Opens Improved Tools: farms, mines and quarries gain +1 food and +1 production. *(your proposal)* | charters | existing |
| The Guild of Builders | I uncommon | Economic | +30% production towards buildings. *(your proposal)* | buildings and wonders | existing |
| The Proceedings | I uncommon | Civic | Gains +3 science in your capital each time one of your towns holds a Symposium while this card is seated. A great scholar's act counts once for each town. *(placeholder)* | scholars and academies. Your comment: it gained +1 | NEW SHAPE: holding a project |
| The Measurers' Charter | I uncommon | Economic | Opens Weights and Measures, which unlocks the House of Measures, one in your empire: +5 gold, and your gold buys 30% more in its town. It counts as a science building and as a gold building. | charters. Your comment: a new card | NEW SHAPE: a building of two kinds |
| The Crowned Poets | II common | Civic | Holding a Symposium also grants culture equal to a quarter of its cost, and the same amount of scholar renown on top of its usual renown. *(placeholder)* | scholars and academies. Your question: yes, this is in addition to the renown that a Symposium already gives | NEW SHAPE: holding a project |
| The Drill Books <!-- was: Military buildings give +3 science. --> | II common | Military | Military buildings give +3 science and +2 production. | the arsenal | existing |
| The Engineers' Drawings | II common | Civic | Towns with an empire building build buildings and wonders 50% faster. | buildings and wonders. Your comment | existing |
| The Mechanical Problems | II common | Economic | Towns that work an Academy gain +4 production. *(placeholder)* | scholars and academies | existing |
| The Reference Shelves | II common | Economic | Science buildings give +2 production and +2 culture. | buildings and wonders | existing |
| The Siege Engineers | II common | Military | Siege and ranged units gain +3 strength. | the arsenal | existing |
| The Painted Porch | II uncommon | Civic | Celebrating towns gain +4 production and +2 culture. *(placeholder)* | scholars and academies | NEW SHAPE: celebrating towns |
| The Wall Wardens | II uncommon | Military | Each defensive building gives +1 science and +1 happiness for each military unit in its town. *(placeholder)* | the arsenal | existing |
| The Wall-Builders' Charter | II uncommon | Civic | Opens Fortification, which unlocks the Bastion: +8 town defence and +2 science, and your units inside its town's borders gain +3 strength. *(placeholder)* | the arsenal | existing |
| The Book of Ingenious Devices | III uncommon | Economic | Academies gain production equal to half their science. *(placeholder)* | scholars and academies | NEW SHAPE: part of one yield as another, on a place |
| The Cabinet of Models | III common | Civic | Your capital gains +5 science and +5 production for each charter technology you know. | charters | existing |
| The Garden School | III common | Civic | Celebrating towns gain +20% science. | scholars and academies | NEW SHAPE: celebrating towns |
| The Charter Library | IV common | Civic | Your capital gains +10 science and +6 culture for each charter technology you know. | charters | existing |
| The Endowed Chairs | IV common | Civic | Each empire building gives its town +12 science and +4 happiness. | buildings and wonders | existing |
| The Polytechnic <!-- was: Military buildings give +8 science and +6 production. --> | IV common | Military | Military buildings give +4 science and +3 production. | the arsenal | existing |
| The Wall Guns | III uncommon | Military | At the end of each turn, each of your towns with walls shoots one enemy unit within two hexes. | the arsenal. A defensive card for your message, 2026-12-26. Towns cannot shoot today | NEW SHAPE: a town that shoots |
| The Balloon Corps | IV common | Military | Your units gain +2 sight and +1 movement. | the arsenal. A utility card with your text, 2026-12-27 | existing |
| The Powder Mills <!-- was: Military and defensive buildings give +4 science and +2 production. --> | III common | Military | Military and defensive buildings give +3 science and +2 production. | the arsenal | existing |
| The Great Laboratory | IV common | Economic | Academies gain +10 production and +6 food. | scholars and academies | existing |
| The Naphtha-Makers' Charter | III common | Military | Opens Naphtha, which unlocks the Naffatun: a Heavy Swordsman that may also attack from two hexes away once every five turns. | charters, the arsenal. Your comment, 2026-12-27: a military charter in place of The Instrument-Makers' Charter. The Naffatun threw pots of burning oil for the caliphs in Baghdad. It opens a technology, as your other charters do, so the cards that count charter technologies count it | NEW SHAPE: a melee unit that sometimes shoots |
| The Registan | IV rare | Economic | Your towns with a wonder of the fourth age gain production equal to their science. | buildings and wonders. Your idea, 2026-12-27: the first version (a wonder also completed every other building its town can build) was too strong and helped a player who was already winning. The payoff is Claude's: the tier has science and happiness for this build, and no production. A town with 120 science gains +120 production, and it can start the next wonder. Claude's reading: the card counts science before The House of Life (your capital gains science equal to half its production), so the two cannot feed each other without end. The game has three wonders of the fourth age today (Notre-Dame, The House of Wisdom and The Alhambra), and one empire can hold each. The three wonders of The House of Salomon count too | NEW SHAPE: a town with a wonder of one age |
| The Bodleian | IV common | Economic | Libraries give +1 science for each building in their town. | buildings and wonders. Claude's proposal, 2026-12-26: it takes the place of The Learned Journals (science buildings give +6 culture). Every building pays here, so a full town is the goal. Eight towns with 15 buildings each give +120 science. This library in Oxford received a copy of every new English book | NEW SHAPE: a building that counts the buildings of its town |
| The Perpetual Secretaries | IV uncommon | Civic | Your Academies count as worked without a citizen. | scholars and academies. Claude's proposal, 2026-12-26: the build has many cards that raise an Academy, and each Academy still takes a citizen. You can now put Academies in small towns and in groups. This was the title of the officer who ran the French academy of sciences | NEW SHAPE: a hex worked without a citizen |
| The Society of Arts | IV uncommon | Economic | Buildings that your charters unlock yield twice as much. | charters. Claude's proposal, 2026-12-26: the build had only cards that count charters. This one pays you for the buildings that you chose. The Scriptorium (+3 science and +2 scholar renown, and +4 science more beside an Academy) and the Great Archive (+5 science for each charter you hold) gain most. This London society gave prizes for inventions | NEW SHAPE: a building that a charter unlocked |
| The Principles of Gunnery | IV uncommon | Military | When your units fight an empire, they gain +1 strength for every two technologies you know and it does not. | the arsenal. Claude's proposal, 2026-12-26: the build's end. Your lead in science wins the war. A lead of ten technologies gives +5. It is named after the book by Benjamin Robins that made gunnery a science | NEW SHAPE: a fight that compares technologies |
| The Woolwich Cadets | IV common | Military | Each time research upgrades one of your units, it gains a rank. | the arsenal. Claude's proposal, 2026-12-26: a reason to learn a military technology while you hold a large army. The Soldier-Scholars (each military unit in your towns gives +2 science for each rank it holds) turns the ranks into science. Woolwich was the first British school for gunners | NEW SHAPE: a rank from an upgrade |

### Changes (18)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Lynx-Eyed Academy <!-- id:theLynxEyedAcademy --> | III uncommon → III common | Goal: hold three Academies. Reward: a great scholar, and Academies gain +5 science and +5 culture. | Goal: hold three Academies. Reward: Academies gain +5 science and +5 culture. | Your comment, 2026-12-26: the yields stay and the free scholar goes. |
| The House of Wisdom <!-- id:commonTheHouseOfWisdom --> | III uncommon | Towns working an Academy build wonders 30% faster. | The same text. | Your comment, 2026-12-25: it is for Scientific only. It was shared with Magisterial. |
| The Paper-Makers' Charter <!-- id:thePaperMakersCharter --> | II common | Opens Papermaking, which unlocks the Scriptorium: +2 science, and +10% science beside an Academy. | Opens Papermaking, which unlocks the Scriptorium: +3 science and +2 scholar renown, and +4 science more if its town has an Academy. | No percentage yields before Tier III. Your comment: the building already gives +2 scholar renown today, and the text now says so. |
| The Blast Furnaces <!-- id:theBlastFurnaces --> | III uncommon → III common | A smelter gains +2 production and +2 science for each mine or quarry beside it. | Strategic resources gain +1 science for each military building in their town. | Your comment: it no longer needs the smelter, which another card opens. |
| The Surveyors' Charter <!-- id:theSurveyorsCharter --> | I common | Opens Surveying: you may build the Aqueduct early, and workers may dig one qanat in each town, on flat land beside a hill or a mountain: +2 food and +1 production, and +1 food more for each hill or mountain beside it. The hexes within one hex of a qanat have fresh water. | Opens Surveying: workers may dig one qanat in each town, on flat land beside a hill or a mountain: +2 food and +2 production, and +1 food more for each hill or mountain beside it. The hexes within one hex of a qanat have fresh water. | Your comment: no early Aqueduct, and +1 production more. |
| The Scribes, renamed The Barley Rations <!-- id:theScribes --> | 0 common | +1 science in every town and +1 science in your capital. | Every town gains +2 food. | Your comment. The old name does not fit food, so the card takes a new one: the first scribes wrote lists of barley rations. |
| The Charter Rolls <!-- id:theCharterRolls --> | I uncommon → I rare | Your drafts contain an additional charter if one is available. | The same text. | It changes how your hands are dealt, so it is a rare. |
| The Royal Charter Commission <!-- id:theRoyalCharterCommission --> | II uncommon → II common | Goal: complete a charter technology. Reward: a great scholar and 100 culture. | The same text. | A short, plain goal for the charter build. The tier needs commons. |
| The Latin Quarter <!-- id:smallTheLatinQuarter --> | III uncommon → III common | Hexes on or beside an Academy gain +2 science and +1 culture. | The same text. | It supports Academies. The tier needs commons. |
| The Nizamiyya <!-- id:theNizamiyya --> | III common | Academies yield 50% more. | Each Academy gives your empire +2 happiness and +1 authority. | The tier had four commons that add yields to Academies. This one lets a scholar's empire hold more towns. |
| The Paper Road <!-- id:thePaperRoad --> | III uncommon | Your Academies gain +1 science for each town that holds your trading post. | Your trade routes to your allies pay +6 science and +4 gold. | Your comment, 2026-12-26. Your ruling, 2026-12-26: +6 and +4, because +3 and +2 paid less than a common. It gives traders a reason to make alliances. New home: Commerce and Scientific. NEW SHAPE: a trade route to an ally. |
| The Royal Academies <!-- id:theRoyalAcademies --> | III rare → III uncommon | +5% production and culture for each empire building you hold. | +4% production and culture for each empire building you hold. | Lower number. It rewards one build and breaks no rule, so it is an uncommon. |
| The Hall of Worthies <!-- id:theHallOfWorthies --> <!-- was: Science buildings yield three times as much in the town that holds the most of them. --> | IV uncommon | Your science buildings yield twice as much. | Science buildings yield twice as much in your four largest towns. | Your text, 2026-12-26. NEW SHAPE: your four largest towns. |
| The Invisible College <!-- id:theInvisibleCollege --> | IV rare → IV uncommon | On draft: choose two great scholars. | The same text. | A large one-time gift, not a broken rule. |
| The Collected Works <!-- id:theCollectedWorks --> | III rare → IV rare | Your great scholars may act twice. | The same text. | It moves up a tier. In Tier III it sat beside two other scholar rares. |
| The Maragha Observatory <!-- id:theMaraghaObservatory --> | IV rare | Your Academies pay twice their yields. | An Academy beside another Academy pays three times its yields. | A doubler for every Academy becomes a reward for where you place them. NEW SHAPE: a multiplier with a limit. |
| The Printers' Charter <!-- id:thePrintersCharter --> | II uncommon | Opens Printing: +2 trade routes, and you may build the Aldine Press, one in your empire: +1 culture for each technology you know. | Opens Printing: +2 trade routes, and you may build the Aldine Press, one in your empire: +1 culture for every two technologies you know. | Lower number. It keeps its job: charters. |
| The Doctorate <!-- id:theDoctorate --> | III common | Gaining a great scholar grants culture equal to eight turns of your culture. | Gaining a great scholar grants culture equal to four turns of your culture. | Lower number. It keeps its job: scholars and academies. Your ruling, 2026-12-26: four turns. It was six in the last version. |

### Cuts (15)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Laboratories <!-- id:theLaboratories --> | III common | Science buildings give +10% production. | You cut it in a page comment. |
| The Elders' Lore <!-- id:theEldersLore --> | I uncommon | Your capital gains +1 science for every two technologies you know. | the arsenal. The City Engineers takes its place. |
| The House of Translation <!-- id:theHouseOfTranslation --> | II uncommon | Your trade routes pay their origin +2 science for each science building there. | You cut it in a page comment. |
| The Sky Watchers <!-- id:theSkyWatchers --> | I common | Completing a technology grants faith equal to a tenth of its cost. | You cut it in a page comment. |
| The Royal Workshops <!-- id:theRoyalWorkshops --> | 0 common | Completing a technology grants 8 production in each of your towns. | You cut it in the workbench. |
| The Curators of Works <!-- id:smallTheCuratorsOfWorks --> | I common | Public works give +1 science and +1 happiness. | Public works belong to the Expansionist, whose Thermae (each public work gives its town +2 science) does this job. |
| The Astronomical Diaries <!-- id:theAstronomicalDiaries --> | I uncommon | Gains +1 science and +1 culture in your capital each time one of your towns grows past eight citizens. | It reads towns growing past eight. That is the Expansionist's work, and it fits neither small nor large towns. |
| The Copyists <!-- id:theCopyists --> | II common | Towns with a Library gain +3 culture. | You cut it in the workbench. |
| The Reading Rooms <!-- id:smallTheReadingRooms --> | II common | Towns with a Library gain +1 happiness for every four citizens. | You cut it in the workbench. |
| The Scribes' Hall <!-- id:smallScientificTheScribesHall --> | II common | Libraries give +3 science. | You cut it in the workbench. |
| The Dedications <!-- id:smallTheDedications --> | II uncommon | Gaining a science building or an empire building grants culture equal to its production cost. | You cut it in the workbench. |
| The Translation Movement <!-- id:theTranslationMovement --> | II uncommon | Technologies of an age before your newest cost you a third less research. | You cut it in the workbench. |
| The Instrument-Makers' Charter <!-- id:stargazersCharter --> | III common | Opens Instrument-Making, which unlocks the Orrery. | Your comment, 2026-12-27: a military charter takes its place, The Naphtha-Makers' Charter. |
| The Great Catalogue <!-- id:theGreatCatalogue --> | IV common | +10% to Great Work points sent by your towns per charter you hold. | It pays only the Great Work, and slowly. The Society of Arts is the payoff for charters now. |
| Commission: The Sum of Knowledge <!-- id:theSumOfKnowledge --> | IV uncommon | Goal: research every technology of the first three ages except charter technologies. Reward: +2 production in your capital per technology you know. | Every Scientific player fulfils the goal without a choice, and the reward is plain production. |

### Keep (16)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| The Clay Map <!-- id:theClayMap --> | 0 uncommon | Scouts gain +1 sight and receive double bonuses from discoveries. | charters |
| The Smelters' Charter <!-- id:theSmeltersCharter --> | 0 uncommon | Opens Smelting: workers may build one smelter in each town: +1 production, and +1 production and +1 science more for each mine or quarry beside it. | charters |
| The House of Life <!-- id:theHouseOfLife --> | 0 rare | Your capital gains science equal to half its production. | buildings and wonders |
| The Royal Estates <!-- id:theRoyalEstates --> | I common | Each empire building gives its town +3 food and +3 production. +50% production towards empire buildings. | buildings and wonders |
| The Scholars' Fame <!-- id:theScholarsFame --> | I common | Completing a technology grants scholar renown equal to a twentieth of its cost. | scholars and academies |
| Commission: The Old Learning <!-- id:theOldLearning --> | I uncommon | Goal: know every technology of the first age. Reward: choose a great scholar. | scholars and academies |
| The Librarians' Charter <!-- id:theLibrariansCharter --> | I uncommon | Opens Cataloguing, which unlocks the Mouseion: +4 scholar renown, and +2 culture for each empire building you hold. | charters |
| The Royal Tutors <!-- id:smallTheRoyalTutors --> | II common | +2 scholar renown each turn for each science building. | scholars and academies |
| The Archivists' Charter <!-- id:theArchivistsCharter --> | II uncommon | Opens Record-Keeping, which unlocks the Great Archive, one in your empire: +5 science for each charter you hold. | charters |
| The Invitations <!-- id:theInvitations --> | II rare | The first time you complete each empire building, gain a great scholar. | buildings and wonders |
| The Old Academy <!-- id:smallTheOldAcademy --> | III common | Academies gain +3 food and +3 production. | scholars and academies |
| The Arsenal <!-- id:theArsenal --> | III uncommon | Military units you gain in a town that works a smelter start as Veterans. | the arsenal |
| The Gunfounders' Charter <!-- id:theGunfoundersCharter --> | III uncommon | Opens Gunfounding, which unlocks the Tophane: its town builds military units 50% faster, with +4 strength. | the arsenal |
| The Lecture Halls <!-- id:smallTheFoundingGift --> | III uncommon | An Academy gains +2 science for each science building in its town. | scholars and academies |
| The Second Seat <!-- id:theSecondSeat --> | III rare | You may build a second copy of all empire buildings, while this is active. | buildings and wonders |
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
| After (common / uncommon / rare) | 6 / 3 / 1 | 10 / 5 / 1 | 9 / 5 / 2 | 10 / 6 / 3 | 7 / 5 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (14)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Décapole | III rare | Economic | Towns of 9 or fewer citizens gain +2 production and +4 gold for each of your towns within six hexes. | new towns. Your comment, 2026-12-26: a new card. It is named after the league of ten neighbouring towns in Alsace. Your ruling, 2026-12-26: +2 and +4, not +4 and +6. Ten small towns with four neighbours each are hard to have, and gold is worth less than production | existing |
| The Border Marches | III common | Military | Enemy units pay 1 more movement for each hex inside your borders. | new towns. A utility card | NEW SHAPE: slow ground inside your borders |
| The Work Gangs | II common | Economic | Workers you gain have two more charges. | worked land. Your comment: two, not one. A utility card | existing |
| The Palisades | I common | Military | Your towns of 9 or fewer citizens gain +10 strength. | new towns. A utility card | existing |
| The Terraced Slopes | II common | Economic | Improved hexes on hills gain +2 production and +1 food. | worked land | existing |
| The Village Headmen | II common | Civic | Towns of 9 or fewer citizens gain +2 science and +3 production. | new towns. Your comment | existing |
| The Water Stairs <!-- was: Each public work gives its town +4 culture and +3 gold. --> | III common | Civic | Each public work gives its town +3 culture and +2 gold. | roads and public works | existing |
| The Great Theatres | IV common | Civic | Towns of 12 or more citizens gain +1 culture for each citizen. | great cities | existing |
| The Improved Estates | IV common | Economic | Unique improvements gain +6 production and +6 science. | worked land | existing |
| The Post Roads <!-- was: Connected towns gain +8 gold and +6 culture. --> | IV common | Economic | Connected towns gain +7 gold and +5 culture. | roads and public works | existing |
| The Settled Frontier <!-- was: Towns of 9 or fewer citizens gain +8 science and +8 production. --> | IV common | Economic | Towns of 9 or fewer citizens gain +7 science and +7 production. | new towns | existing |
| The Burghers' Watch | III common | Military | Your towns gain +1 defence for every two of their citizens. | great cities. A defensive card for your message, 2026-12-26. A tall empire is hard to conquer | NEW SHAPE: town strength from a count |
| The Pré Carré | IV common | Military | Enemy units that end a turn inside your borders take 5 damage. | new towns. A defensive card for your message, 2026-12-26. More land makes a longer road for an invader. It is named after the double line of forts that Vauban built for France | NEW SHAPE: damage inside your borders |
| The Storehouses <!-- was: Improved resource hexes gain +5 production and +3 food. --> | IV common | Economic | Improved resource hexes gain +4 production and +2 food. | worked land | existing |

### Changes (33)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Colonists <!-- id:theColonists --> | II uncommon | Towns of at least six citizens may spend a citizen to raise a settler. | Towns of at least eight citizens may spend a citizen to raise a settler. | Your comment. |
| The Daughter Towns <!-- id:theDaughterTowns --> | I common | Each town gains +1 food and +1 production for each other town of yours within six hexes. | Each town within six hexes of your capital gains +2 food, +2 production and +2 gold. | Your comment. Each town paid for every other town, so the pay grew with the square of your towns. |
| The Vici <!-- id:theVici --> | II uncommon | Your towns of 7 or fewer citizens cost no happiness. | Your towns of 9 or fewer citizens cost half as much happiness. | Your comment. A small town is 9 citizens or fewer in every deck. |
| The Grain Census <!-- id:theGrainCensus --> | I uncommon | Gains +1 production and +1 gold each time a town grows past its largest size. | Gains +1 science and +1 gold each time a town grows past its largest size. | Your comment. |
| The Transhumance <!-- id:theTranshumance --> | 0 common → I common | Pastures and camps gain +1 production and +1 culture. | Pastures and camps gain +2 food and +1 production. | Your comment. |
| The Fish Weirs <!-- id:theFishWeirs --> | 0 common → 0 uncommon | Workers may build one fish weir in each town, on a coast or lake tile beside a sea resource: +3 food and +1 production, and +1 food more for each water tile beside it. | The same text. | It adds a new choice for your workers, so it is an uncommon. |
| The Orchards <!-- id:theOrchards --> | 0 common → 0 uncommon | Workers may plant one orchard in each town, in forest or jungle: +2 food and +2 gold, and +1 gold more for each forest or jungle hex beside it. | The same text. | It adds a new choice for your workers, so it is an uncommon. |
| The Mill Ponds <!-- id:theMillPonds --> | I uncommon → I common | Workers may dig one mill pond in each town, beside a river: +2 food and +2 production. It counts as a public work. | The same text. | It supports two builds and works alone. The tier needs commons. |
| The Royal Post <!-- id:theRoyalPost --> | I uncommon → I common | +1 authority for each connected town. | The same text. | Plain support for connected towns. |
| The Metropolis <!-- id:theMetropolis --> | I uncommon | Your capital gains +2 food and +2 production for each town you hold. | Your capital gains +2 food and +2 production for each of your towns of 9 or fewer citizens. | It paid the same to many towns and to great cities. Now it pays one build. |
| The Harvest Homes <!-- id:theHarvestHomes --> | II uncommon → II common | When a town grows, it gains culture equal to three times its new population. | The same text. | Plain support for growth. The tier needs commons. |
| The Itinerary <!-- id:theItinerary --> <!-- was: Connected towns gain +3 gold and +1 culture. --> | II uncommon → II common | For every two connected towns, each connected town gains +1 gold. | Connected towns gain +3 gold and +2 culture. | Each town paid for every other town. Now each pays for itself. |
| The Public Gardens <!-- id:thePublicGardens --> | II uncommon → II common | Each public work gives +1 happiness. | The same text. | Plain support for public works. The tier needs commons. |
| The Thermae <!-- id:theThermae --> | II uncommon → II common | Each public work gives its town +2 science. | The same text. | Plain support for public works. The tier needs commons. |
| Commission: Marble for Brick <!-- id:commissionMarbleForBrick --> | II rare → II uncommon | Goal: hold 10 public works. Reward: a great engineer, and each public work gives its town +2 culture. | The same text. | A commission that points to one build, so it is an uncommon. |
| The Master Builders <!-- id:theMasterBuilders --> | I uncommon → II rare | You may build a second of each unique improvement in each town. | The same text. | It breaks a rule, so it is a rare. It moves up a tier, when unique improvements are common. |
| The Polders <!-- id:thePolders --> | III uncommon → III common | Workers may build one polder in each town, on a coast tile beside three of your land tiles: +3 food and +2 production, and +1 food more for each farm beside it. | Workers may build one polder in each town, on a coast tile beside two of your land tiles: +3 food and +2 production, and +1 food more for each improved hex beside it. | It read farms. Your comment, 2026-12-26: two land tiles, not three. |
| The Provincial Assemblies <!-- id:theProvincialAssemblies --> <!-- was: Towns of 9 or fewer citizens gain +4 science and +4 culture. --> | III uncommon → III common | Every town gains +1 science and +1 culture for every two towns you hold. | Towns of 9 or fewer citizens gain +4 science and +4 culture. | It paid a count of towns again in every town. Now each town pays for itself. Your comment, 2026-12-26: +4 and +4. |
| The Roman Peace <!-- id:theRomanPeace --> | III uncommon → III common | While you hold eight or more towns, each of your towns gives +1 happiness. | While you hold eight or more towns, each of your towns gives +2 happiness. | Higher number. Your comment, 2026-12-26: +2. |
| Bread and Circuses <!-- id:breadAndCircuses --> | III uncommon | Citizens above ten cost half their happiness. | Citizens above twelve cost half their happiness. | A large town is 12 citizens or more in every deck. |
| The Megalopolis <!-- id:theMegalopolis --> <!-- was: Each town gains +3 science and +3 production for each citizen above twelve. --> | III rare → III uncommon | Each town gains +2 science and +2 production for each citizen above ten. | Each town gains +2 science and +1 production for each citizen above twelve. | A large town is 12 citizens or more. It rewards one build, so it is an uncommon. |
| The Imperial Highways <!-- id:theImperialHighways --> | IV uncommon → IV common | +3% to Great Work points sent by your towns per connected town (at most +45%). | The same text. | Plain support for the Great Work. |
| The Keeps <!-- id:theKeeps --> | IV rare → IV uncommon | Workers may build one Keep in each town. A Keep gains the yields of every tile around it. | The same text. | A new choice for your workers. It rewards well improved land. |
| The Mother City <!-- id:theMotherCity --> | IV rare → IV uncommon | Your capital gains +1 production and +1 culture for each citizen in your connected towns. | Your capital gains +1 production and +1 culture for every three citizens in your connected towns. | Lower number. It rewards one build and breaks no rule, so it is an uncommon. |
| The Water Boards <!-- id:theWaterBoards --> | IV uncommon | Your public works yield twice as much. | Public works yield twice as much in your four largest towns. | Your text, 2026-12-26. NEW SHAPE: your four largest towns. |
| The Lustrum <!-- id:theLustrum --> | IV rare | For your cards, your towns count as having twice their citizens. | While you hold six or fewer towns, your towns count as having twice their citizens for your cards. | The first two builds must exclude each other. NEW SHAPE: a multiplier with a limit. |
| The Municipal Charters <!-- id:theMunicipalCharters --> | IV rare | Each of your towns counts as two towns for your cards. | Your towns of 9 or fewer citizens count as two towns each for your cards. | The first two builds must exclude each other. NEW SHAPE: a multiplier with a limit. |
| Granary Levies <!-- id:expansionistGranaryLevies --> | 0 common | When a city grows in population, gain 15 production | When a city grows in population, gain 8 production | Lower number. It keeps its job: great cities. |
| Sweet Water <!-- id:sweetWater --> | 0 common | Tiles beside a river or lake gain +1 food. | Tiles beside a river or lake in your capital gain +1 food. | Lower number. It keeps its job: great cities. |
| Commission: The Dodecapolis <!-- id:commissionTheDodecapolis --> | III uncommon | Goal: hold ten towns. Reward: every town gains +3 food, +3 production and +3 culture. | Goal: hold ten towns. Reward: every town gains +2 food, +2 production and +3 culture. | Lower number. It keeps its job: new towns. |
| The Book of Settlements <!-- id:smallTheBookOfSettlements --> | III uncommon | +2% production and gold for every town you have founded this game. | Towns you found claim every unowned hex within two hexes of them. | It was a small percentage. Now each new town takes its land at once, before a rival can. NEW SHAPE: land for a new town. |
| The Staple Towns <!-- id:theStapleTowns --> | III uncommon | Connected towns gain +15% to the yield they make most of. | Connected towns gain +9% to the yield they make most of. | Lower number. It keeps its job: roads and public works. |
| The Million City <!-- id:theMillionCity --> | IV uncommon | Towns of twenty or more citizens gain +20% to every yield. | Towns of twenty or more citizens gain +16% to every yield. | Lower number. It keeps its job: great cities. |

### Cuts (14)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Roman Plan <!-- id:theRomanPlan --> | III rare | For your cards, connected towns count as holding each public work your capital holds. | You cut it in a page comment. |
| Old Workings <!-- id:smallOldWorkings --> | II common | Mines, quarries and lumber mills gain +2 production. | worked land. The Work Gangs takes its place. |
| The Centuriation <!-- id:theCenturiationGrid --> | I common | Improved hexes beside a town centre gain +1 food and +1 production. | worked land. The Palisades takes its place. |
| Veteran Colonies <!-- id:veteranColonies --> | II uncommon | A military unit with a rank in one of your towns may retire. The town gains two citizens, and a lasting +4 food and +4 production for each rank the unit holds. | You cut it in a page comment. |
| Smallholdings <!-- id:smallholdings --> | 0 common | Worked farms and pastures gain +1 food and +1 gold. | A farm card. |
| The Three Sisters <!-- id:theThreeSisters --> | I common | Farms beside a plantation or pasture gain +2 food and +2 production. | A farm card, and its condition names three improvements. |
| The Clerks of Works <!-- id:smallTheClerksOfWorks --> | I uncommon | Each public work gives +1 renown toward great engineers each turn. | A second card for public works in a tier that has four. |
| The Land Registry <!-- id:theLandRegistry --> | I uncommon | Gains +2 food and +2 production in your capital each time you build a unique improvement. | The Makers of Land (gains +1 science and +1 culture for every 2 improvements you build) does the same job in the same tier. |
| The Ever-Normal Granaries <!-- id:theEverNormalGranaries --> | II uncommon | Each Granary gives +1 food to every other connected town within six hexes. | Each Granary pays every town near it, so the pay grows with the square of your towns. |
| The Travelling Masons <!-- id:theTravellingMasons --> | II uncommon | Connected towns gain +1 science and +1 production for each different public work within six hexes. | Each public work pays every town near it, so the pay grows with the square of your towns. |
| The Water Tribunal <!-- id:theWaterTribunal --> | II uncommon | Improved hexes gain +1 food in towns with three or more public works. | The Public Works (each public work gives its town +2 food and +2 production) already pays food for the same towns. |
| The Barays <!-- id:theBarays --> | III uncommon | Workers may dig one baray in each town, on flat land beside a river: +2 food, and +2 production for each farm beside it. | A farm card. |
| The Mit'a <!-- id:theMita --> | III uncommon | Needs a levy. A citizen spent on a levy returns to its town twenty turns later. | It pays only a player who holds a levy card, and it counts turns. |
| The Age of Improvement <!-- id:theAgeOfImprovement --> | IV rare | The bonuses your cards give to improved tiles are doubled. This includes Doctrines, wonders and great people. | An unconditional doubler for every improved hex card. |

### Keep (29)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| The Same Track <!-- id:theSameTrack --> | III rare | Each public work also pays its yields to every other connected town within six hexes. | roads and public works |
| Commission: The Three Tribes <!-- id:commissionTheThreeTribes --> | 0 common | Goal: hold three towns. Reward: +3 authority. | new towns |
| The Master of Works <!-- id:theMasterOfWorks --> | 0 common | Towns build public works 100% faster. | roads and public works |
| The Road Home <!-- id:theRoadHome --> | 0 common | Each town you found or capture is joined to your nearest town by road. | roads and public works |
| The Woodwards <!-- id:theWoodwards --> | 0 common | Lumber mills and camps gain +1 production and +1 science. | worked land |
| The Seed Grain <!-- id:smallTheSeedGrain --> | 0 uncommon | Towns you found start with 3 extra hexes. | new towns |
| The Patient Harvest <!-- id:thePatientHarvest --> | 0 rare | Towns keep 30% of their food when they grow. | great cities |
| Levy of the Land <!-- id:levyOfTheLand --> | I common | A town may spend a citizen for production equal to the food it took to grow. Once every five turns. | great cities |
| The Land Hunger <!-- id:theLandHunger --> | I common | Towns build settlers 50% faster. Your gold buys 50% more settlers. | new towns |
| The Public Works <!-- id:thePublicWorks --> | I common | Each public work gives its town +2 food and +2 production. | roads and public works |
| The Road Towns <!-- id:theRoadTowns --> | I common | Connected towns gain +4 production and +1 happiness. | roads and public works |
| The Three-Field System <!-- id:theThreeFieldSystem --> | I common | A town gains +2 production for each different kind of improvement it works. | worked land |
| Outposts <!-- id:outposts --> | I uncommon | Workers may plant one outpost for each town, on an unowned hex within three hexes of its border. It claims its hex and the ring around it. | new towns |
| The Aediles <!-- id:smallTheAediles --> | I uncommon | Gains +2 production and +2 culture in your capital each time you finish a public work. | roads and public works |
| The Makers of Land <!-- id:smallTheMakersOfLand --> | I uncommon | Gains +1 science and +1 culture for every 2 improvements you build. | worked land |
| The Staked Claims <!-- id:theStakedClaims --> | I rare | Each town you found claims every unowned hex within two hexes of it. | new towns |
| The Great Households <!-- id:theGreatHouseholds --> | II common | Each town gains +1 production for every 2 citizens. | great cities |
| The Mansiones <!-- id:theMansiones --> | II common | Connected towns gain +2 culture for each public work. | roads and public works |
| Commission: The Reclaimed Lands <!-- id:smallCommissionTheReclaimedLands --> | II uncommon | Goal: build 8 unique improvements. Reward: unique improvements gain +2 food and +2 production. | worked land |
| The Breadbasket <!-- id:expansionistTheBreadbasket --> | II uncommon | A town told to stop growing adds its food surplus to its production. | great cities |
| The Great Colonies <!-- id:theGreatColonies --> | II rare | Towns you found start with a fourth of the citizens of your largest town. | new towns |
| Commission: The Engineers' Yards <!-- id:theEngineersYards --> | III common | Goal: hold two manufactories. Reward: improvements beside a manufactory gain +3 production. | worked land |
| Commission: The Freedom of the City <!-- id:theFreedomOfTheCity --> | III common | Goal: hold three towns of 15 or more citizens. Reward: each of your towns of 15 or more citizens gains production equal to forty times its population. | great cities |
| Plenty <!-- id:plenty --> | III common | When a town grows, it gains production equal to five times its new population. | great cities |
| The Thousand Villages <!-- id:theThousandVillages --> | III common | +1 culture for every two citizens in your empire. | any build |
| The Cadastre <!-- id:theCadastre --> | III uncommon | Unique improvements gain +2 science, and +1 more for each charter you hold. | worked land |
| The Colonial Charters <!-- id:theColonialCharters --> | III rare | Towns you found start with each public work your capital holds. | new towns |
| The Domesday Survey <!-- id:theDomesdaySurvey --> | IV uncommon | Goal: own 120 hexes and work 40 improved tiles. Reward: each town gains +1 science for each improved tile it works. | worked land |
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
| After (common / uncommon / rare) | 7 / 3 / 1 | 7 / 4 / 1 | 8 / 5 / 1 | 11 / 5 / 3 | 7 / 4 / 3 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (24)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Field Surgeons | II common | Military | Your units heal 10 more each turn outside your borders. | conquest. A utility card | existing |
| The Scouts' Reports | I common | Military | You see every barbarian camp on the map. | campaigns and generals. A utility card | NEW SHAPE: sight of every camp |
| The Burghal Hidage | II uncommon | Military | Each town gains +1 production and +2 gold for every other garrisoned town within six hexes. | Your comment: a new card. New home: Dominion and Expansionist. | NEW SHAPE: garrisoned towns nearby |
| Commission: The First Trophies | 0 common | Wildcard | Goal: kill three units. Reward: military units gain +1 strength. | raiding | existing |
| Commission: The Long Patrol <!-- was: Goal: reveal 150 hexes. Reward: your capital gains +3 science and +3 culture. --> | 0 common | Wildcard | Goal: reveal 150 hexes. Reward: your capital gains +2 science and +2 culture. | campaigns and generals | existing |
| Commission: The Border Watch | I common | Wildcard | Goal: keep four garrisoned units at one time. Reward: your capital gains +5 gold and +5 production. | the garrison state. Your comment: the goal was four units outside your borders | existing |
| Commission: The Punitive Expedition | II common | Wildcard | Goal: pillage six hexes. Reward: pillaging a hex grants 20 science and 20 gold. | raiding. Your comment | existing |
| Commission: The Winter Quarters | II common | Wildcard | Goal: keep a garrison in six towns at one time. Reward: garrisoned towns gain +1 food and +1 production for each rank of their garrison. | the garrison state. Your comment | NEW SHAPE: ranks in a garrison |
| The Triumphal Rolls | II uncommon | Civic | Your capital gains +3 production and +3 culture for each commission you have fulfilled. | campaigns and generals | existing |
| Commission: The Eagles Abroad | III common | Wildcard | Goal: keep eight units outside your borders at one time. Reward: your capital gains +12 gold and +12 culture. | campaigns and generals | NEW SHAPE: units outside your borders |
| Commission: The Tally of Trophies | III common | Wildcard | Goal: kill twelve units. Reward: killing a unit grants 80 gold. | raiding | existing |
| The Burnt Fields | III common | Economic | Pillaging a hex grants 40 science and 40 gold. | raiding | existing |
| The Castle Towns | III common | Civic | Defensive buildings give +4 culture and +2 happiness. | the garrison state | existing |
| The Campaign Ledger <!-- was: Your capital gains +8 science and +8 culture for each commission you have fulfilled. --> | III uncommon | Civic | Your capital gains +5 science and +5 culture for each commission you have fulfilled. | campaigns and generals | existing |
| The Razzia <!-- was: Killing a unit grants science and production equal to five times its strength. --> | III uncommon | Military | Killing a unit grants science and production equal to four times its strength. | raiding | existing |
| Commission: The Last Rampart <!-- was: Goal: keep a garrison in ten towns at one time. Reward: garrisoned towns gain +10 production and +6 culture. --> | IV common | Wildcard | Goal: keep a garrison in ten towns at one time. Reward: garrisoned towns gain +7 production and +5 culture. | the garrison state | existing |
| Commission: The Thousand Banners | IV common | Wildcard | Goal: kill 25 units. Reward: military units gain +3 strength. | raiding | existing |
| The General Quarters | IV common | Economic | Citadels give +12 production and +10 science. | campaigns and generals | existing |
| The Governors | IV common | Economic | Towns you captured gain +12 production and +8 gold. | conquest | existing |
| The Scorched Earth | IV common | Civic | Pillaging a hex grants 100 science and 100 culture. | raiding | existing |
| The Field Contributions | III common | Economic | Your units outside your borders cost no upkeep. | campaigns and generals. A utility card for your comment, 2026-12-26. An army in the field feeds itself, so you keep it there | NEW SHAPE: upkeep read from where a unit stands |
| The Commissariat | IV common | Military | Your units heal 5 more each turn, even when they move or attack. | raiding, campaigns and generals. Your comment, 2026-12-27: +5 health each turn. Claude's reading keeps the first idea too: a unit that moved or attacked heals 5, and a unit that rested heals 5 more than today | NEW SHAPE: healing without rest |
| The Occupation Rolls | III common | Economic | Towns you captured gain +6 production and +4 science. | conquest | existing |
| The Fortress Academies <!-- was: Defensive buildings give +6 science. --> | IV common | Civic | Defensive buildings give +8 science. | the garrison state | existing |

### Changes (22)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| Commission: Take the City <!-- id:dominionTakeTheCity --> | II uncommon | Goal: capture a city of 8 or more citizens. Reward: each city you capture grants 250 science and 250 culture per age. | Goal: capture a city of 8 or more citizens. Reward: each city you capture grants 150 science and 150 culture per age. | Your comment. |
| The Pacified Marches <!-- id:thePacifiedMarches --> | I uncommon | +1 authority and +5 culture for each barbarian camp you have cleared, at most +8 and +40. | +1 authority and +3 culture for each barbarian camp you have cleared. | Your comment: no cap. The culture for each camp is lower, so that the card can grow without a limit. |
| Blood Brothers <!-- id:bloodBrothers --> | 0 rare | A barbarian unit you kill joins your side. | A barbarian unit you kill has a 50% chance to join your side. | Your comment. NEW SHAPE: a chance. |
| The Bards' Praise <!-- id:theBardsPraise --> | 0 common → 0 uncommon | Killing a unit grants culture equal to its strength. | The same text. | It pays for what you do next, so it is an uncommon. |
| The Captured Arms <!-- id:theCapturedArms --> | 0 common → 0 uncommon | +1 science for every unit you have killed this game, no cap. | +1 science and +1 culture for every unit you have killed this game, no cap. | Your comment. It pays for what you do next, so it is an uncommon. |
| The Ver Sacrum <!-- id:dominionTheVerSacrum --> | 0 rare → 0 uncommon | On draft: gain a Settler and a melee unit. | The same text. | A strong gift, but it breaks no rule. |
| Honours of the Legion <!-- id:theWarHallSchools --> | I uncommon → I common | Each time one of your units earns a rank, gain science and culture equal to its strength. | The same text. | Ranks stay as support, so this is a common. |
| The Foederati <!-- id:dominionTheFoederati --> | I uncommon → I common | Clearing a barbarian camp adds 2 citizens to your capital. | The same text. | A plain payment for clearing camps. |
| Conquered Archives <!-- id:conqueredArchives --> | II common | Captured cities gain +5 science and +5 culture, and +5 more of each for each science building they hold. | Captured cities gain +3 science and +3 culture, and +3 more of each for each science building they hold. | Your note in the workbench. |
| Commission: The Chosen Men <!-- id:dominionTheChosenMen --> | III uncommon → III common | Goal: have three units become Elite. Reward: your Elite units gain +1 movement and ignore enemy zone of control. | The same text. | Ranks stay as support, so this is a common. |
| The Castellans <!-- id:dominionTheCastellans --> | III uncommon → III common | Towns gain +6 production for each military and defensive building. | Towns gain +4 production for each military and defensive building. | Lower number. Plain support for the garrison state. The tier needs commons. |
| The Tagmata <!-- id:theTagmata --> | III uncommon → III common | Veteran and Elite units gain +5 strength. | The same text. | Ranks stay as support, so this is a common. |
| Standing Garrisons <!-- id:standingGarrisons --> | III common → III uncommon | Per garrisoned unit, the city gains +12% production and +12% culture. | Towns with a garrison gain +10% production and +10% science. | Your comment, 2026-12-26: clearer, and science in place of culture. It no longer pays more for a second unit. |
| The Limitanei <!-- id:theLimitanei --> | III rare | A garrisoned town works one more hex. | A garrisoned town gains the yields of its best hex twice. | Your comment, 2026-12-26: one more hex had little effect. It doubles, so it stays a rare. The best hex is the worked hex with the most yields. NEW SHAPE: the best hex of a town. |
| The Annexed Provinces <!-- id:dominionTheAnnexedProvinces --> | IV rare → IV uncommon | Each captured city you hold gives +5% science and +5% culture in every city, at most +25%. | Your capital gains +6% science and +6% culture for each captured town you hold. | It paid every town and needed a cap. Now it pays one place. |
| The Grand Army <!-- id:dominionTheGrandArmy --> <!-- was: Your capital gains +8 science and +8 culture for each town with a garrison. --> | IV rare → IV uncommon | Your capital gains +6 science and +6 culture for each military unit you have. | Your capital gains +9 science and +9 culture for each town with a garrison. | It paid for a large army at peace. Now it pays for towns that are guarded. Your ruling, 2026-12-26: +9 and +9 is fine. At +6 and +6 it paid the same as Commission: The Last Rampart, a common. |
| The Marshalate <!-- id:dominionTheMarshalate --> | IV rare → IV uncommon | Your great generals' aura gives +1 more strength for each great general you have gained this game, at most +5. | When one of your great generals acts, all your units also gain +4 strength for three turns. | Your text, 2026-12-26. It rewards generals, so it is an uncommon. NEW SHAPE: strength for all units for a few turns. |
| The Grain Tribute <!-- id:theGrainTribute --> | 0 common | +1 food and +1 production in every city. | +1 production in every city. | Lower number. It keeps its job: any build. |
| The Outriders <!-- id:theOutriders --> | 0 common | Clearing a barbarian camp grants 20 production to every town. | Clearing a barbarian camp grants 15 production to every town. | Lower number. It keeps its job: campaigns and generals. |
| The Watch Fires <!-- id:theWatchFires --> | I common | Each town with a garrison gains +2 science. | Each town with a garrison gains +3 science. | Higher number. It keeps its job: the garrison state. |
| The Regimental Schools <!-- id:theRegimentalSchools --> | III common | Each garrisoned unit gives its town +6 science and +6 production. | Each garrisoned unit gives its town +4 science and +4 production. | Lower number. Your comment, 2026-12-26: the first cut was too large. |
| The Huscarls <!-- id:theHuscarls --> | IV rare | Elite units in a garrison give twice the per-unit garrison bonuses of your other cards. | Elite units pay your garrison bonuses twice. | Your comment, 2026-12-26: you like it, so it stays, with a clearer text. |

### Cuts (11)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Quartermasters <!-- id:dominionTheQuartermasters --> | I common | Worked strategic resources gain +3 food and +3 production. | any build. The Scouts' Reports takes its place. |
| The Training Cadre <!-- id:smallDrillManuals --> | II common | Units gained in a town with a Barracks start as Veterans. | You cut it in a page comment. |
| The Division of Spoils <!-- id:theDivisionOfSpoils --> | I common | Clearing a barbarian camp grants 40 gold and 20 culture. | You cut it in a page comment. |
| The Tropaion <!-- id:theTropaion --> | I uncommon | Your capital gains +1 culture and +1 production for each unit you have killed, at most +15. | The Captured Arms (+1 science and +1 culture for every unit you have killed this game, no cap) does the same job one tier earlier. |
| The Field of Mars <!-- id:dominionTheFieldOfMars --> | II uncommon | Each time you complete a technology, every military unit you have gains 2 experience. | Ranks are support now, and three rank cards stay below Tier IV. |
| The Phalerae <!-- id:thePhalerae --> | II uncommon | Each time one of your units earns a rank, gain science and culture equal to four times its strength. | Honours of the Legion (each time one of your units earns a rank, gain science and culture equal to its strength) does this job. |
| The Victor's Works <!-- id:theVictorsWorks --> | II uncommon | In towns you captured, your gold buys 100% more. | Buying more with gold is Commerce's work. |
| The Veterans' Roll <!-- id:smallTheVeteransRoll --> | III uncommon | +1% science and culture for every rank your units have earned this game, at most +30%. | Ranks are support now, and it pays a percentage of the whole empire. |
| Up Through the Ranks <!-- id:upThroughTheRanks --> | III uncommon | Each time one of your units becomes an Elite, gain 250 renown, favouring great generals. | Ranks are support now, and it needs an army that has fought for a long time. |
| The Sacred Band <!-- id:theSacredBand --> | III rare | When one of your Elite units dies, gain a melee unit in your capital. It starts as a Veteran. | It needs an Elite unit to die, which is rare and not a plan. |
| The Varangian Guard <!-- id:theVarangianGuard --> | IV rare | Elite units may attack twice a turn. | It needs Elite units, and The Companion Cavalry (a unit of yours that kills a unit regains its movement and may attack again) does this job. |

### Keep (26)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| Blooded Spears <!-- id:dominionBloodedSpears --> | 0 common | Military units gain +2 strength. | any build |
| Sword and Plough <!-- id:dominionSwordAndPlough --> | 0 common | Each city with a garrison gains +1 culture and +2 production. | the garrison state |
| The Spear Makers <!-- id:theSpearMakers --> | 0 common | +40% production toward military units. Your gold buys 40% more military units. | any build |
| Commission: Clear the Frontier <!-- id:dominionClearTheFrontier --> | I common | Goal: clear 2 barbarian camps. Reward: choose a great general. | campaigns and generals |
| Martial Law <!-- id:martialLaw --> | I common | Each garrisoned unit grants its city +2 happiness and +4 food. | the garrison state |
| Commission: The First Province <!-- id:dominionTheFirstProvince --> | I uncommon | Goal: capture a town. Reward: towns you captured gain +6 gold and +3 happiness. | conquest |
| The Captive Craftsmen <!-- id:theCaptiveCraftsmen --> | I uncommon | Gains +2 science and +2 production each time you pillage a hex. | raiding |
| The Gathering Host <!-- id:theGatheringHost --> | I uncommon | Gains +1 science and +1 culture each time you gain a military unit. | any build |
| Songs of the Fallen <!-- id:songsOfTheFallen --> | I rare | Killing or losing a unit grants science and culture equal to twice its strength. | raiding |
| Commission: The Citadel Works <!-- id:dominionTheCitadelWorks --> | II common | Goal: hold two citadels. Reward: citadels gain +6 science and +6 general renown. | campaigns and generals |
| Stockpiles <!-- id:stockpiles --> | II common | Cities gain +4 food and +1 happiness per defensive building. | the garrison state |
| The Drill Masters <!-- id:theDrillMasters --> | II common | Garrisoned units gain 1 experience each turn. | the garrison state |
| The General Staff <!-- id:smallDominionTheGeneralStaff --> | II common | Each Barracks gives +5 production and +2 general renown. | campaigns and generals |
| Spoils of War <!-- id:spoilsOfWar --> | II uncommon | Gains +3 gold a turn each time you pillage a hex or plunder a trader, and pays 15 culture each time. | raiding |
| The Castle Demesne <!-- id:smallTheCastleDemesne --> | II uncommon | Citadels give +5 food and +5 production. | campaigns and generals |
| The Grass Crown <!-- id:dominionTheGrassCrown --> | II uncommon | Capturing a city grants 200 renown, favouring great generals, doubled if the city holds a wonder. | conquest |
| War Feeds Itself <!-- id:warFeedsItself --> | II rare | At the end of your turn, each of your units in enemy territory yields you its hex's yields. | raiding |
| Commission: The Victory Mint <!-- id:theVictoryMint --> | III common | Goal: hold three captured towns. Reward: capturing a city grants gold equal to forty times its population. | conquest |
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
- **The common faith:** your own towns follow your religion, and faith buildings raise happiness and authority.

**What competes:** Rites and faith as money compete for the same faith. Spreading and the common faith compete for the same religious units: they go abroad or they stay at home.

| | 0 | I | II | III | IV |
|---|---|---|---|---|---|
| After (common / uncommon / rare) | 8 / 2 / 1 | 10 / 5 / 1 | 9 / 5 / 1 | 12 / 5 / 2 | 6 / 6 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (19)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Book of Hours | III common | Civic | Gains +3 science and +3 culture for your empire each time a town starts a rite. | rites. Your comment, 2026-12-26: a new card. A rite for the whole empire counts once for each town. Your ruling, 2026-12-26: the numbers stay, because the empire-wide rite is what makes the card work | existing |
| The Edict of Thessalonica | II common | Military | Other religions cannot press your towns. | the common faith. I first called it The Defenders of the Faith, but a live card has that name. A utility card | existing |
| Commission: The Three Shrines | 0 common | Wildcard | Goal: build three Shrines. Reward: faith buildings give +1 food and +1 production. | the common faith. Your comment: a new card | existing |
| The Oracle's Leave | 0 rare | Civic | Your capital may buy settlers and workers with faith. | faith as money. Your comment: workers too | existing |
| The Covenant | I rare | Civic | Your towns that follow your religion each use 1 less authority. | the common faith | existing |
| The Canon Law | II common | Civic | +1 authority for every two devout towns you hold. | the common faith | existing |
| The Confessors | II common | Civic | Devout towns gain +2 happiness. | the common faith | existing |
| The Mission Gardens | II common | Economic | Your capital gains +3 food and +3 production for each town abroad that holds your mission. | spreading by missions | NEW SHAPE: missions abroad |
| The Almshouses | III common | Economic | Faith buildings give +4 food and +1 happiness. | the common faith | existing |
| The Mission Presses | III common | Civic | Your empire gains +5 science and +4 gold for each town abroad that holds your mission. | spreading by missions | NEW SHAPE: missions abroad |
| The Bishops' Granges | IV common | Economic | Your empire gains +8 gold and +8 production for each building you have bought with faith. | faith as money. Your comment, 2026-12-26: it needed more. These are Claude's numbers, twice the first ones | existing |
| The Great Synods | IV common | Civic | Devout towns gain +10 culture and +3 happiness. | the common faith | existing |
| The Mission Colleges <!-- was: Your empire gains +10 science for each town abroad that holds your mission. --> | IV common | Civic | Your empire gains +12 science for each town abroad that holds your mission. | spreading by missions | NEW SHAPE: missions abroad |
| The Perpetual Rites <!-- was: Towns keeping a rite gain +10 production and +6 food. --> | IV common | Civic | Towns keeping a rite gain +7 production and +4 food. | rites | existing |
| The Chantry Endowments <!-- was: Gains +4 production and +4 culture in your capital each time you buy something with faith. --> | IV uncommon | Economic | Gains +3 production and +3 culture in your capital each time you buy something with faith. | faith as money | existing |
| The Truce of God | III common | Civic | Towns that keep a rite take half damage. | rites. A defensive card for your message, 2026-12-26. The church forbade fighting on holy days | NEW SHAPE: less damage in a town that keeps a rite |
| The Excommunications | IV uncommon | Civic | While an empire is at war with you, its towns that follow your religion make half as much production. | spreading by missions. A defensive card for your message, 2026-12-26. The towns you converted protect you | NEW SHAPE: an enemy town that follows your religion |
| The Reductions | IV uncommon | Civic | You gain +3 happiness and +1 authority for each foreign town that follows your religion. | spreading by missions. Your comment, 2026-12-27: some use for happiness or authority, because the first version was a trade card. Eight converted towns give +24 happiness and +8 authority, so you can hold more towns of your own. With The Mandate of Heaven, spare points also become science and culture | existing |
| The Churchwardens | III common | Civic | Devout towns gain +6 production and +2 happiness. | the common faith | existing |

### Changes (33)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Great Commission <!-- id:theGreatCommission --> | IV rare | Goal: more than half the world's towns follow your religion. Reward: each town that follows your religion, at home or abroad, gives you +3 science and +3 culture. | Goal: more than half the world's towns follow your religion. Reward: each town that follows your religion, at home or abroad, gives you +6 science and +6 culture. | Higher number. The Mass Baptisms now pays +3 and +3 one tier earlier, so this rare must pay more. Claude's change, not in your comments. |
| Commission: The Mass Baptisms <!-- id:theMassBaptisms --> | III uncommon | Goal: six foreign towns follow your religion. Reward: science and culture equal to twenty times the population of each foreign town that follows your religion. | Goal: six foreign towns follow your religion. Reward: +3 science and +3 culture for each foreign town that follows your religion. | Your comment, 2026-12-26: pay each turn in place of one large payment. |
| The Pilgrim Towns <!-- id:thePilgrimTowns --> | III uncommon → III rare | Holy sites gain +1 production and +1 culture for each town in the world that follows your religion. | The same text. | Your comment, 2026-12-26: a rare. |
| The Cloister <!-- id:smallTheCloister --> | III rare | Towns with an Altar gain science equal to 30% of their faith. | The same text. | Your comment, 2026-12-25: it is for Devotion only. It was shared with Scientific. |
| Pentecost <!-- id:pentecost --> | II rare → II uncommon | When a foreign town turns to your religion, your religion presses every town within four hexes of it. | Your towns gain +1 faith for every 4 points of religious pressure they feel from your religion. | Your comment: the old effect could grow by itself and was not fun to play against. NEW SHAPE: religious pressure. |
| The Octave <!-- id:devotionTheQuietHours --> | I uncommon | Your rites last twice as long. | Your faith buys 100% more rites. | Your comment. |
| Commission: The Lectisternium <!-- id:commissionTheLectisternium --> | I uncommon | Goal: hold a Shrine in three towns. Reward: you may hold one more god. | Goal: hold a Shrine in five towns. Reward: you may hold one more god. | Your comment. |
| The Founding Vows <!-- id:theFoundingVows --> | I uncommon → I common | Goal: start three rites. Reward: 250 faith. | The same text. | A short, plain goal. |
| The Rogations <!-- id:theRogations --> | I uncommon → I common | Gains +1 faith and +1 culture each time a town starts a rite, and again for each ten turns it keeps one. | Gains +2 faith each time a town starts a rite. | Your comment. It also counted the turns that a rite had run. |
| The Sacred Precinct <!-- id:theSacredPrecinct --> | I uncommon → I common | Your capital gains +1 faith and +1 culture for each town you hold. | Your capital gains +2 faith and +1 culture for each town you hold. | Higher number. A plain number for each town. |
| The Fetials <!-- id:theFetials --> | II uncommon → II common | Military units you gain in a town keeping a rite start as Veterans. | The same text. | A plain support card. |
| The Mission <!-- id:theMission --> | II uncommon → II common | Goal: convert two foreign towns. Reward: an Apostle and 300 culture. | The same text. | A plain goal for the missions build. The tier needs commons. |
| The Offering Chests <!-- id:theOfferingChests --> | II rare → II uncommon | Your faith buys 25% more. | The same text. | It changes numbers, not rules, so it is an uncommon. |
| The Call to Prayer <!-- id:theCallToPrayer --> | III uncommon → III common | Opens Liturgy: your holy sites press your religion 6 hexes further. | The same text. | Plain support for holy sites. |
| The Consecration Feast <!-- id:theConsecrationFeast --> | III uncommon → III common | Finishing or buying a faith building grants its town food and culture equal to ten times its population. | The same text. | A plain payment for faith buildings. |
| The Naming Feasts <!-- id:theNamingFeasts --> | III uncommon → III common | Towns keeping a rite gain +1 food for each citizen. | Towns keeping a rite gain +1 food for every two citizens. | Lower number. Plain support for rites. |
| The Psalter <!-- id:thePsalter --> | III uncommon → III common | Each rite a town starts grants science and culture equal to five times the town's population, and again for each ten turns it keeps the rite. | Each rite a town starts grants science and culture equal to five times the town's population. | It counted the turns that a rite had run. |
| The Conversion of Kings <!-- id:theConversionOfKings --> | III rare → III uncommon | Goal: convert a rival's capital. Reward: a Prophet and 1,000 culture. | Goal: convert a rival's capital. Reward: a Prophet and 800 culture. | Lower number. A commission that points to one build, so it is an uncommon. |
| Commission: The Host Restored <!-- id:theHostRestored --> | IV uncommon → IV common | Goal: keep a rite in eight towns at once. Reward: your units heal an additional 20 in your towns. | The same text. | A plain goal for the rites build. |
| The Last Offering <!-- id:theLastOffering --> | IV uncommon → IV common | Your faith buys 50% more Great Work points. | The same text. | Plain support for the Great Work. |
| The Doctors of the Church <!-- id:theDoctorsOfTheChurch --> | IV rare → IV uncommon | Follower beliefs pay 150% more in your towns. | Follower beliefs pay 100% more in your towns. | Lower number. Your comment, 2026-12-26: 100%. It reads beliefs, which you choose, so it is an uncommon. |
| The Prince-Bishops <!-- id:thePrinceBishops --> <!-- was: Faith buildings yield three times as much in devout towns of 12 or more citizens. --> | IV uncommon | Your faith buildings yield twice as much. | Faith buildings yield twice as much in devout towns of 12 or more citizens. | A doubler for every town becomes a reward for a few large ones. NEW SHAPE: a multiplier with a limit. |
| The Jubilee Year <!-- id:theJubileeYear --> <!-- was: Your rites pay twice in towns of 9 or fewer citizens. --> | IV rare | Your rites pay twice. | Your rites pay three times in towns of 9 or fewer citizens. | A doubler for every town becomes the payoff for many small towns. NEW SHAPE: a multiplier with a limit. |
| The Household Gods <!-- id:theHouseholdGods --> | 0 common | +2 faith in every town. | +1 faith in every town. | Lower number. It keeps its job: any build. |
| Lay Offerings <!-- id:smallLayOfferings --> | I common | Pastures, camps and plantations gain +1 faith and +1 food. | Pastures, camps and plantations gain +2 faith and +1 food. | Higher number. It keeps its job: any build. |
| The Hearth Cults <!-- id:theHearthCults --> | I common | Each town gains +1 faith for every three citizens. | Each town gains +1 faith for every two citizens. | Higher number. It keeps its job: any build. |
| The Temple Workshops <!-- id:theWaysideShrines --> | I common | Faith buildings give +1 food and +1 production each. | Faith buildings give +2 food and +2 production each. | Higher number. It keeps its job: the common faith. |
| The Votive Gifts <!-- id:theVotiveGifts --> | I common | Towns keeping a rite gain production equal to half their faith. | Towns keeping a rite gain production equal to their faith. | Higher number. It keeps its job: rites. |
| The Creed <!-- id:theCreed --> | I uncommon | Your capital gains +3 faith and +3 culture for every god and belief you hold. | Your capital gains +2 faith and +2 culture for every god and belief you hold. | Lower number. It keeps its job: the common faith. |
| The Parish Schools <!-- id:theParishSchools --> | II common | Devout towns gain +3 science and +3 culture. | Devout towns gain +3 science and +2 culture. | Lower number. It keeps its job: the common faith. |
| The Cathedral Works <!-- id:theCathedralWorks --> | III common | Cathedrals give +8 science and +2 happiness. | Cathedrals give +6 science and +2 happiness. | Lower number. It keeps its job: the common faith. |
| Commission: The Anointing <!-- id:commissionTheAnointing --> | III uncommon | Goal: start eight rites. Reward: towns keeping a rite gain +15% science and production. | Goal: start twelve rites. Reward: towns keeping a rite gain +12% science and production. | Lower number. Your comment, 2026-12-26: a harder goal, twelve rites. |
| The Settled Faith <!-- id:smallTheSettledFaith --> | III uncommon | Devout towns gain +15% science and culture. | Devout towns gain +12% science and culture. | Lower number. It keeps its job: the common faith. |

### Cuts (14)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Pious Masons <!-- id:thePiousMasons --> | III rare | Towns with a Cathedral may buy a half-built wonder with faith. | You cut it in a page comment. |
| The Rites Commonwealth <!-- id:smallTheRitesCommonwealth --> | III rare | A rite your capital starts is kept by every town you hold. | You cut it, 2026-12-26. The Octave (your faith buys 100% more rites) does nearly the same job as the last version, "Your rites last twice as long." |
| The Temple Herds <!-- id:smallTheTempleHerds --> | II common | Pastures, camps and plantations gain +1 food and +1 production for each building that supplies faith in their town. | faith as money. The Edict of Thessalonica takes its place. |
| The Blessing of the House <!-- id:theBlessingOfTheHouse --> | I common | Finishing a building grants 10 faith. | You cut it in a page comment. |
| The Foreign Gods <!-- id:theForeignGods --> | I common | Your capital gains +2 faith and +1 culture for each empire you have met. | You cut it in a page comment. |
| The Purification <!-- id:thePurification --> | 0 common | Clearing a barbarian camp grants 40 faith. | You cut it in a page comment. |
| The Sacred Fields <!-- id:theSacredFields --> | 0 common | Farms gain +1 faith. | A farm card. |
| The Blessing of the Fields <!-- id:theBlessingOfTheFields --> | I common | Building an improvement grants 6 faith. | A small one-time payment. You also cut The Blessing of the House, which did a like job. |
| The Deep Shrines <!-- id:theDeepShrines --> | I common | Mines and quarries gain +1 faith. | Lay Offerings (pastures, camps and plantations gain +2 faith and +1 food) does the same job in this tier. |
| The Tithe Barns <!-- id:smallTheTitheBarns --> | I common | Cities with a Granary gain +1 faith and +1 production. | Finished commons in this tier are many, and it reads one small building. |
| The Daily Office <!-- id:theDailyOffice --> | I uncommon | Your empire gains +2 faith for each Order you hold. | It reads Orders, which is the Magisterial council. |
| The Offerings of Grain <!-- id:theOfferingsOfGrain --> | I uncommon | Towns gain food equal to half their faith. | One of three cards that turn a town's faith into something else. The Votive Gifts (towns keeping a rite gain production equal to their faith) stays. |
| The Temple Treasury <!-- id:theTempleTreasury --> | I uncommon | Towns gain gold equal to half their faith. | One of three cards that turn a town's faith into something else. You declined the temple treasury as a build. |
| The Chapter Houses <!-- id:theChapterHouses --> | III common | Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each. | Each Cathedral pays every other Cathedral, so the pay grows with the square. |

### Keep (24)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| The Double Feast <!-- id:theDoubleFeast --> | II rare | Your towns may keep two rites at once. | rites. Your question: no, a town with two rites still counts once for cards that read "towns keeping a rite" |
| The Calling <!-- id:theCalling --> | 0 common | Your capital gains +2 faith, and +1 faith more for each point of spare authority. | the common faith |
| The First Offering <!-- id:theFirstOffering --> | 0 common | On draft: gain 20 faith and three free rerolls. | any build |
| The Healer-Priests <!-- id:theHealerPriests --> | 0 common | Your units gain +10 healing per turn in your own territory. | any build |
| The Roadside Altars <!-- id:theRoadsideAltars --> | 0 common | Claiming a discovery grants 15 faith and 15 gold. | any build |
| The Thank-Offerings <!-- id:theThankOfferings --> | 0 common | When a town grows, gain 8 faith. | the common faith |
| The Votive Stones <!-- id:theVotiveStones --> | 0 common | Luxury and bonus resource hexes gain +1 faith. | faith as money |
| The Megaliths <!-- id:theMegaliths --> | 0 uncommon | Workers may raise one stone circle in each town, on flat land: +2 faith and +1 culture, and +1 faith more for each pasture, camp or plantation beside it. | any build |
| The Royal Cult <!-- id:theRoyalCult --> | 0 uncommon | Your capital gains +1 faith for each citizen. | the common faith |
| First Rites <!-- id:devotionFirstRites --> | I common | Shrines give +2 faith and +1 culture. | rites |
| The Pilgrim Staff <!-- id:thePilgrimStaff --> | I common | Spending faith grants culture equal to a fourth of it. | faith as money |
| The Processions <!-- id:theProcessions --> | I common | Towns keeping a rite gain +3 culture. | rites |
| The Hallowed Ground <!-- id:theHallowedGround --> | I uncommon | Towns keeping a rite gain +1 faith on each improved hex. | rites |
| The Temple Scribes <!-- id:theTempleScribes --> | I uncommon | Your capital gains science equal to its faith. | the common faith |
| Consecrated Labor <!-- id:smallConsecratedLabor --> | II common | Towns with a Shrine may buy settlers and workers with faith. | faith as money |
| Mission Houses <!-- id:missionHouses --> | II common | Your missions open in five turns instead of ten, and press 50% harder in foreign towns. | spreading by missions |
| Commission: The Synod <!-- id:commissionTheSynod --> | II uncommon | Goal: hold four devout towns. Reward: your religion may hold one more follower belief. | the common faith |
| The Gifts of the Faithful <!-- id:smallTheGiftsOfTheFaithful --> | II uncommon | Towns with a Shrine may buy culture and faith buildings with faith. | faith as money |
| The Living Hymnal <!-- id:theLivingHymnal --> | II uncommon | Your capital gains +3 science and +3 culture for every town in the world that follows your religion, with no cap. | spreading by missions |
| Temple Estates <!-- id:smallTempleEstates --> | III common | A holy site gains +2 food and +2 production for each improved hex beside it. | any build |
| The Fabric Fund <!-- id:fabricFund --> | III common | Buying a building with faith grants its town production equal to a quarter of the faith paid. | faith as money |
| The Offered Stones <!-- id:theOfferedStones --> | III uncommon | +4 culture for each building you have bought with faith. | faith as money |
| The Year of Release <!-- id:theYearOfRelease --> | IV uncommon | On draft: gain faith equal to ten turns of your faith. | faith as money |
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
| After (common / uncommon / rare) | 6 / 3 / 1 | 8 / 3 / 2 | 8 / 5 / 1 | 10 / 6 / 3 | 6 / 4 / 2 |
| Target | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | near 60 / 30 / 10 percent | 10 / 6 / 2 | 6 / 4 / 2 |

### New cards (31)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Palace Guard | III common | Military | Your towns gain +3 strength for each card you have seated. | the council. A utility card | NEW SHAPE: town strength from a count |
| The Client Levies | II common | Military | Every 15 turns, each town you are the patron of sends you a military unit. | the court. A utility card | NEW SHAPE: patronage |
| The Proxenoi | I common | Civic | Your first envoy in each independent town counts as two. | the court. A utility card | NEW SHAPE: envoys |
| Commission: The First Embassy | 0 common | Wildcard | Goal: meet another empire. Reward: 150 gold. | the court. Your comment: a new card | NEW SHAPE: a discovery or a meeting as a goal |
| The First Colours | 0 common | Civic | Improved resource hexes in your capital gain +1 culture. | great artists | existing |
| The Monument Masons | 0 common | Civic | Monuments give +2 culture. | the great capital | existing |
| The Olive Branch <!-- was: While you are at war with nobody, your capital gains +3 culture and +2 gold. --> | 0 common | Civic | While you are at war with nobody, your capital gains +2 culture and +2 gold. | the court | existing |
| The Reed Pens | 0 common | Economic | Drafting a card grants your capital 20 production. | the council | existing |
| The Ancestral Hall | 0 uncommon | Civic | Your capital gains +1 culture for each building it holds. | the great capital | existing |
| The Court Gifts <!-- was: Completing an independent town's quest grants 40 culture and 40 gold. --> | 0 uncommon | Civic | Completing an independent town's quest grants 30 culture and 30 gold. | the court | NEW SHAPE: a quest completed |
| The Chorus Trainers | I common | Civic | A Festival pays twice its culture. | great artists | NEW SHAPE: holding a project |
| The Guest-Friends | I common | Civic | Your capital gains +3 culture and +3 gold for each empire you are friends with. | the court | NEW SHAPE: friends and allies |
| The Court of Petitions | II common | Civic | Completing an independent town's quest grants 60 renown. | the court | NEW SHAPE: a quest completed |
| The Festival Grounds | II common | Civic | Celebrating towns gain +4 culture and +3 food. | great artists | NEW SHAPE: celebrating towns |
| The Resident Envoys | II uncommon | Civic | Your capital gains +2 culture and +2 science for each envoy you have. | the court | NEW SHAPE: envoys and patronage |
| Embassy Row | III common | Civic | Your capital gains +6 culture and +6 gold for each empire you are friends with. | the court | NEW SHAPE: friends and allies |
| The Painters' Company <!-- was: Celebrating towns gain +8 culture and +4 gold. --> | III common | Civic | Celebrating towns gain +6 culture and +3 gold. | great artists | NEW SHAPE: celebrating towns |
| The Rolls of Precedence | III common | Civic | Your capital gains +3 production and +3 faith for each card you have seated. | the council | existing |
| The Royal Theatre | III common | Civic | Culture buildings in your capital give +5 science and +4 production. | the great capital | existing |
| The Dionysia <!-- was: Celebrating towns gain +20% culture. --> | III uncommon | Civic | Celebrating towns gain +25% culture. | great artists. The user confirmed +25% on 2026-12-26. It was +15%, below the common Garden School (celebrating towns gain +20% science) | NEW SHAPE: celebrating towns |
| The Tribute Bearers <!-- was: Your capital gains +6 science and +6 culture for each independent town you are the patron of. --> | III uncommon | Civic | Your capital gains +8 science and +8 culture for each independent town you are the patron of. | the court | NEW SHAPE: envoys and patronage |
| The Congress of Princes | III uncommon | Civic | Your capital gains science and culture equal to 4% of what each of your allies makes. | the court. Your comment, 2026-12-26: 4%, not 10%. That makes it an uncommon | NEW SHAPE: a share of an ally's yields |
| The Academy of Painting | IV common | Civic | Great-person works gain +8 culture and +6 production. | great artists | existing |
| The Carnival <!-- was: Celebrating towns gain +15 culture and +10 gold. --> | IV common | Civic | Celebrating towns gain +10 culture and +6 gold. | great artists | NEW SHAPE: celebrating towns |
| The Hall of Minutes | IV common | Civic | Your capital gains +6 science and +6 production for each card you have seated. | the council | existing |
| The Palace of Audiences | IV common | Civic | Your capital gains +20 culture and +20 science for each of your allies. | the court | NEW SHAPE: friends and allies |
| The Town Embassies | IV common | Economic | Your capital gains +15 gold and +10 production for each independent town you are the patron of. | the court | NEW SHAPE: envoys and patronage |
| The Crown of Cities | IV uncommon | Civic | Your capital gains +4% culture and +4% production for each culture building and wonder it holds. | the great capital | existing |
| The Grand Alliance | IV rare | Wildcard | Your alliances pay you twice. | the court | NEW SHAPE: alliances that pay twice |
| The Resident Ambassadors | III common | Civic | You see everything that the units and towns of your friends and allies see. | the court. A utility card for your comment, 2026-12-26. Today only a defence alliance shares sight | NEW SHAPE: friends and allies |
| Commission: The Guarantor Powers | IV common | Wildcard | Goal: gain six envoys. Reward: when an empire declares war on you, each independent town you are the patron of sends you two melee units. They cost no upkeep. | the court. Your comment, 2026-12-27: a commission, so that it needs no chair after you fulfil it. The reward is the effect of the first version | NEW SHAPE: envoys and patronage |

### Changes (25)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| Officials by Merit <!-- id:officialsByMerit --> | III rare | Order hands deal two extra cards. You cannot reroll Order hands. | Order hands deal uncommon and rare cards more often. Your rerolls cost twice as much. | Your comment, 2026-12-26. The odds go from 60 / 30 / 10 to 45 / 35 / 20. Your ruling, 2026-12-26: 20% for a rare, and no more, or a player could count on every rare. Free rerolls stay free. NEW SHAPE: the odds of a hand. |
| The Divan <!-- id:magisterialTheDivan --> | III uncommon → III rare | You have one more Economic chair and one more Military chair. | You have one more Economic chair. The card in it pays its yields twice. | Your comment, 2026-12-26. It doubles a card, so it is a rare. The Grand Vizier (the card in your first Economic chair pays its yields twice) stays cut, because this does its job. |
| The Dedication Games <!-- id:theDedicationGames --> | II common | Completing a wonder grants culture equal to five turns of your culture. | Completing a wonder grants culture equal to two turns of your culture. | Lower number. Your ruling, 2026-12-26. In your game this kind of payout grew with your culture, and the culture bought more drafts. |
| Commission: The Eighth Wonder <!-- id:magisterialTheEighthWonder --> | I uncommon | Goal: complete a wonder. Reward: a free great-person draft, and each wonder you hold gives +3 culture. | Goal: complete a wonder. Reward: each wonder you hold gives +5 culture. | Your comment. |
| Commission: The Roll of the Senate <!-- id:magisterialTheRollOfTheSenate --> | I uncommon → I rare | Goal: hold eight Orders. Reward: one more Wildcard chair. | The same text. | Your comment. |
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
| The Seven Sights <!-- id:smallTheSevenSights --> <!-- was: Your capital gains +6% culture and +6% science for each wonder it holds. --> | III uncommon | +3% culture and science for each wonder you hold. | Your capital gains +3% culture and +3% science for each wonder it holds. | It paid the whole empire. Now it pays the one city that holds them. |
| Commission: The Ideal City <!-- id:magisterialTheIdealCity --> | IV rare → IV uncommon | Goal: have one town hold two wonders and work two great-person works. Reward: that town's culture, science and production are doubled. | Goal: have one town hold two wonders and work two great-person works. Reward: that town gains +50% culture, science and production. | Lower number. A commission that points to one build, so it is an uncommon. |
| The Polymath's Study <!-- id:thePolymathsStudy --> <!-- was: Your capital gains +10% science and +10% production for each different deck among the cards you hold. --> | IV rare → IV uncommon | Your towns gain +8% science and production for each different deck among the cards you hold, at most +40%. | Your capital gains +5% science and +5% production for each different deck among the cards you hold. | It paid every town and needed a cap. Now it pays one place. |
| The Processional Way <!-- id:theProcessionalWay --> | IV rare → IV uncommon | Hexes beside two or more great-person works give +10 culture and +10 science. | The same text. | It rewards where you place works, so it is an uncommon. |
| The Heralds <!-- id:magisterialTheHeralds --> | 0 common | Founding a town grants 30 culture. | Founding a town grants 20 culture. | Lower number. It keeps its job: any build. |
| The Twelve Tables <!-- id:magisterialTheTwelveTables --> | 0 rare | Your capital gains +1 production and +1 culture for each card you have seated. | Your capital gains +1 production and +1 gold for each card you have seated. | Lower number. It keeps its job: the council. |
| The Temple of the Muses <!-- id:smallTheTempleOfTheMuses --> | I common | Culture buildings give +2 faith each. | Culture buildings give +3 faith each. | Higher number. It keeps its job: the great capital. |
| The Encyclopedia <!-- id:theEncyclopedia --> | I uncommon | Starts at +4 science for your empire. Gains +4 science every time you gain an Order, complete a wonder or fulfil a commission. | Starts at +3 science for your empire. Gains +3 science every time you gain an Order, complete a wonder or fulfil a commission. | Lower number. It keeps its job: the council. |
| The Boule <!-- id:theBoule --> | III uncommon | +3% science for each card you have seated. | +2% science for each card you have seated. | Lower number. It keeps its job: the council. |

### Cuts (10)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Stelae <!-- id:theStelae --> | I common | Towns with a Monument gain +2 culture and +1 science. | any build. The Proxenoi takes its place. |
| The Prytaneion <!-- id:thePrytaneion --> | 0 uncommon | Each town gains +1 food for each card you have seated. | You cut it in a page comment. |
| The Quarry Gangs <!-- id:smallMagisterialTheQuarryGangs --> | I common | Quarries give +1 production and +1 culture. | Quarries belong to no Magisterial build. |
| The Changing Council <!-- id:theChangingCouncil --> | III rare | Each different Order you seat while this is active adds +2 production and +2 science in your capital. Seating the same Order again adds nothing. Orders are locked for two turns. | It asks you to move cards every two turns, which is a chore. |
| The Golden Age <!-- id:smallTheGoldenAge --> | III rare | Completing a wonder gives your cities +25% production and culture for ten turns. A later one restarts the ten turns. | A percentage for every town that wonder cards can keep on for the rest of the game. |
| The Grand Vizier <!-- id:smallTheGrandVizier --> | III rare | The card in your first Economic chair pays its yields twice. | It repeats whatever card is best. The Privy Council (the cards in your Wildcard chairs pay their yields twice) does this job later. |
| The Wonder Commonwealth <!-- id:theWonderCommonwealth --> | III rare | Towns holding a wonder gain +35% production and food. | The Seven Sights (your capital gains +3% culture and +3% science for each wonder it holds) is the one percentage card for wonders. |
| The Divine Proportion <!-- id:theDivineProportion --> | IV rare | The bonuses your cards give great-person works are doubled. | An unconditional doubler for works. The Processional Way (hexes beside two or more great-person works give +10 culture and +10 science) rewards where you place them. |
| The Immortals <!-- id:theImmortals --> | IV rare | The legacies of your great people count twice. | It leaves the Orders and becomes a Tier IV Doctrine of Magisterial, as you suggested on 2026-12-26. |
| The Second Summons <!-- id:theSecondSummons --> | IV rare | Your great people may act twice. | The Universal Genius (your great people may act, and then still lay their work) does this job. |

### Moves to the no-deck pool (6)

| Card | Tier and rarity | Text | Why |
|---|---|---|---|
| The Honoured Dead <!-- id:theHonouredDead --> | II uncommon | Starts at +6 science and +6 production in your capital. Gains +6 of each every time you gain a great person. | A general great-person card. Your comment: it was +5 of each, and it started at zero. |
| The Friends of Khufu <!-- id:magisterialTheFriendsofKhufu --> | I uncommon | A town building a wonder may spend a citizen for production equal to 25% of the wonder's cost. Once every five turns. | A general wonder card. |
| The Wandering Muse <!-- id:theWanderingMuse --> | I uncommon | On draft: gain a free great-person draft. | A general great-person card. |
| Letters Patent <!-- id:smallLettersPatent --> | III uncommon | Your great people's acts pay double. | A general great-person card. |
| The Universal Genius <!-- id:theUniversalGenius --> | III rare | Your great people may act, and then still lay their work. Each leaves one legacy. | A general great-person card. Your ruling, 2026-12-26: one legacy for each person is right, and that is how it works today. |
| The Nine Jewels <!-- id:magisterialTheNineJewels --> | IV rare | On draft: gain two free great-person drafts. | A general great-person card. |

### Keep (13)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| The Second Reading <!-- id:theSecondReading --> | 0 uncommon | The first reroll of each hand is free. | the council |
| Civic Granaries <!-- id:civicGranaries --> | I common | Culture buildings give +1 food and +2 production each. | the great capital |
| The Cornerstone <!-- id:smallTheCornerstone --> | I common | Towns build wonders, culture buildings and public works 25% faster. | the great capital |
| The Foundation Deposits <!-- id:theFoundationDeposits --> | I common | Finishing a building grants 15 culture. | the great capital |
| The Anteroom <!-- id:theAnteroom --> | I uncommon | Your capital gains +3 culture for each Order you hold but have not seated. | the council |
| The Workshop at Olympia <!-- id:smallTheWorkshopAtOlympia --> | II common | +3 renown a turn for each wonder you hold. | the great capital |
| Commission: The Patron's Gallery <!-- id:magisterialThePatronsGallery --> | II uncommon | Goal: hold three great-person works. Reward: a free great-person draft and 200 culture. | great artists |
| The Senate Charter <!-- id:theSenateCharter --> | II uncommon | Unlocks the Assembly Hall in your capital: one more Wildcard chair and +3 happiness. | the council |
| The Unveiling <!-- id:smallTheUnveiling --> | II uncommon | Completing a wonder deals you a free Order hand. | the great capital |
| The Quarter of Masters <!-- id:smallMagisterialTheQuarterOfMasters --> | III common | A great-person work beside another great-person work gives +4 culture and +4 production. | great artists |
| Magnificence <!-- id:magnificence --> | III rare | You may buy a wonder you are building with culture, one culture for each hammer it still needs. | the great capital |
| The Privy Council <!-- id:thePrivyCouncil --> | IV rare | The cards in your Wildcard chairs pay their yields twice. | the council |
| Commission: The Theatre of the World <!-- id:theTheatreOfTheWorld --> | Great Work common | Goal: hold 20 Orders, seated or not. Reward: a bead, and a great person to call. | the council |

## 8. No deck

Every player can draw these cards. The seven cards that move here are in the lists of Commerce and Magisterial above.

### New cards (7)

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Parish Registers <!-- was: Each town gains +1 science for every three citizens. --> | III common | Civic | Each town gains +2 science for every three citizens. | any empire | existing |
| The Town Wells | III common | Economic | Each town gains +4 food and +2 happiness. | any empire | existing |
| The Great Census <!-- was: Each town gains +1 production for every two citizens. --> | IV common | Economic | Each town gains +1 production for each citizen. | any empire | existing |
| The People's Libraries <!-- was: Each town gains +1 science and +1 culture for every three citizens. --> | IV common | Civic | Each town gains +1 science and +1 culture for every two citizens. | any empire | existing |
| The Year of Games | IV common | Civic | Each town gains +5 happiness and +5 gold. | any empire | existing |
| The Town Watch | II common | Military | Your units gain +5 strength when defending in your territory. | any empire. A defensive card for your message, 2026-12-26. It is a card of the full set, so it needs no new code | existing |
| City Watches | III common | Military | Your towns gain +8 defence. | any empire. A defensive card for your message, 2026-12-26. It is a card of the full set, so it needs no new code | existing |

### Changes (15)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Laurels <!-- id:theLaurels --> | II common | Gaining a great person grants culture equal to five turns of your culture. | Gaining a great person grants culture equal to two turns of your culture. | Lower number. Your ruling, 2026-12-26. In your game this kind of payout grew with your culture, and the culture bought more drafts. |
| The Elders' Council <!-- id:theEldersCouncil --> | I uncommon | Your empire gains +1 science and +1 culture for each Order you hold. | Your capital gains +1 science and +1 production for each Order you hold. | It paid culture, which buys the Orders that it counts. |
| Commission: The Building Programme <!-- id:smallTheBuildingProgramme --> | II uncommon → II common | Goal: finish 12 buildings. Reward: every town gains +3 production. | The same text. | A plain goal for any empire. |
| The Master's Workshop <!-- id:theMastersWorkshop --> | II uncommon → II common | A town that works a great-person work builds buildings 25% faster. | The same text. | A plain support card. |
| The Monument Villages <!-- id:theMonumentVillages --> | II uncommon → II common | Improved hexes in a town that holds a wonder gain +1 production. | The same text. | A plain support card. |
| The Office of Works <!-- id:theOfficeOfWorks --> | III uncommon → III common | On draft: gain a great engineer draft. | The same text. | One draft is a gift, not a plan. |
| The Old Patterns <!-- id:theOldPatterns --> | III uncommon → III common | Towns build buildings of earlier ages 40% faster. Your gold buys 40% more buildings of earlier ages. | The same text. | A plain support card. |
| The Summer Palace <!-- id:smallTheSummerPalace --> | III rare → III uncommon | Cards that pay your capital pay 50% more. | The same text. | It rewards one place, so it is an uncommon. |
| The Good Years <!-- id:theGoodYears --> | IV rare → IV uncommon | Your bonus from spare happiness is doubled. | Your bonus from spare happiness is 50% larger. | Lower number. It rewards spare happiness, so it is an uncommon. |
| The Long Memory <!-- id:theLongMemory --> | IV rare → IV uncommon | Your scalers gain twice as much each time. | The same text. | It rewards cards that grow. It has a direction, but it breaks no rule. |
| The Royal Household <!-- id:theRoyalHousehold --> | 0 common | Your capital gains +3 culture and +2 happiness. | Your capital gains +2 culture and +2 happiness. | Lower number. It keeps its job: any empire. |
| The Tax Rolls <!-- id:theTaxRolls --> | II common | Each town gains +1 gold for every three citizens. | Each town gains +2 gold for every three citizens. | Higher number. It keeps its job: any empire. |
| The Guild Halls <!-- id:theGuildHalls --> | II uncommon | Each town gains +2 production and +2 culture for each different category of building it holds. | Each town gains +1 production for each different category of building it holds. | Lower number. It keeps its job: any empire. |
| The Seat of Empire <!-- id:theSeatOfEmpire --> | III uncommon | Your capital gains +4 science and +4 culture for each wonder and great-person work you hold. | Your capital gains +3 science and +3 culture for each wonder and great-person work you hold. | Lower number. It keeps its job: any empire. |
| The Palace Quarter <!-- id:thePalaceQuarter --> | IV rare | The buildings in your capital yield twice as much. | The buildings in your capital yield 40% more. | Lower number. It keeps its job: any empire. |

### Cuts (4)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Hearth Tax <!-- id:theHearthTax --> | I common | Every town gains +2 gold. | The Census (each town gains +1 gold and +1 culture for every four citizens) does this job and counts something of yours. |
| The Builders' Lodge <!-- id:smallTheBuildersLodge --> | III rare | Orders that add yields to buildings pay double. | An unconditional doubler for every building card. |
| The Personal Union <!-- id:smallThePersonalUnion --> | III rare | Cards that belong to two decks pay 50% more. | It reads how a card is printed, not the map. |
| The Charter of Liberties <!-- id:theCharterOfLiberties --> | IV rare | Your unique improvements pay twice their yields. | An unconditional doubler. The Improved Estates (unique improvements gain +6 production and +6 science) does this job. |

### Keep (23)

| Card | Tier and rarity | Text | Build |
|---|---|---|---|
| Far Runners <!-- id:commonFarRunners --> | 0 common | All your units gain +1 sight. | any empire |
| First Fruits Feasts <!-- id:firstFruitsFeasts --> | 0 common | Improving a resource tile grants 5 culture. | any empire |
| The Home Fields <!-- id:theHomeFields --> | 0 common | Resource tiles in your capital gain +1 food. | any empire |
| The Marchmen <!-- id:theMarchmen --> | 0 common | Your units gain +3 strength against barbarians. | any empire |
| The Palace School <!-- id:thePalaceSchool --> | 0 common | Your capital gains +2 science and +2 culture. | any empire |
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
| The Royal Demesne <!-- id:theRoyalDemesne --> | II uncommon | Improved hexes beside a great-person work gain +2 production and +2 gold. | any empire |
| The Royal Seal <!-- id:theRoyalSeal --> | II uncommon | Fulfilling a commission deals you a free Order hand. | any empire |
| The Sound Coinage <!-- id:theSoundCoinage --> | III uncommon | Your gold and your faith each buy 15% more. | any empire |
| The Great Raising <!-- id:theGreatRaising --> | IV rare | On draft: every town finishes what it is building. Not wonders. | any empire |
| The Twice-Told Charter <!-- id:theTwiceToldCharter --> | IV rare | The lasting rewards of your commissions apply twice. | any empire |
| Commission: The Royal Art <!-- id:theRoyalArt --> | Great Work common | Goal: choose the same element at 2 Great Work stages. Reward: a bead. | any empire |

## 9. Shared by two decks

A player who holds one of the two decks can draw these cards. Two more cards belong here: The Paper Road (in the Scientific list) and The Burghal Hidage (in the Dominion list).

### New cards (10)

Tier IV had one shared card. These five give the pairs of decks a late card each. Every deck now has one or two.

| Card | Tier and rarity | Chair | Full text | Build | Shape |
|---|---|---|---|---|---|
| The Feast of the Muses | III rare | Civic | Your towns celebrate for twice as long. *(placeholder)* | Magisterial and Scientific. great artists, scholars and academies. You asked if Magisterial should share it. Yes: it helps Festivals as much as Symposiums | NEW SHAPE: longer celebrations |
| The École de Mézières | III rare | Economic | Completing a technology grants 40 production to every connected town. | Expansionist and Scientific. roads and public works, buildings and wonders. It takes the place of The Engineers' Corps. Science builds your towns, and roads decide which ones | existing |
| The War Academies | III uncommon | Military | On the turn you complete a technology, pillaging gives you twice as much, healing included. | Dominion and Scientific. raiding, the arsenal. Your comment, 2026-12-26: healing the whole army was much too strong. Now you time a raid to a technology. If the technology comes in at the end of a turn, the next turn counts | NEW SHAPE: pillage on the turn of a technology |
| The Condottieri | IV uncommon | Economic | When a unit you have bought kills a unit, gain gold equal to ten times the strength of the dead unit. | Commerce and Dominion. the purse, raiding | NEW SHAPE: kills by a bought unit |
| The Academy of Secrets | IV uncommon | Civic | A Festival that a town finishes also counts as a Symposium, and a Symposium as a Festival. The town gains the pay of both. | Magisterial and Scientific. great artists, scholars and academies | NEW SHAPE: a project that counts as two |
| The Glebe Lands | IV uncommon | Economic | Towns keeping a rite demand 15% less happiness. | Expansionist and Devotion. great cities, rites. Your text, 2026-12-26 | NEW SHAPE: less happiness demanded, for a kind of town |
| The Grenzers | IV uncommon | Military | Every hex inside your borders counts as a road for your units. | Dominion and Expansionist. the garrison state, roads and public works | NEW SHAPE: roads inside your borders |
| The Ommegang | IV uncommon | Civic | Rites pay twice in celebrating towns. | Magisterial and Devotion. great artists, rites | NEW SHAPE: a multiplier with a limit |
| The Foreign Correspondents | IV uncommon | Civic | +30% science toward a technology that an empire you trade with already knows. | Commerce and Scientific. trading posts, scholars and academies. It takes the place of The Republic of Letters, as you asked. You choose your trade partners for what they know | NEW SHAPE: a technology that a trade partner knows |
| The Palladium | III uncommon | Military | Your towns with a wonder cannot be besieged. | Magisterial and Scientific. the great capital, buildings and wonders. Your text, 2026-12-27, in place of The National Exhibition. The name is Claude's: the statue that kept Troy safe while it stood in the city. A siege stops a town from healing and wears it down each turn. The town can still be attacked | NEW SHAPE: a town that cannot be besieged |

### Changes (16)

| Card | Tier and rarity | Text today | Text proposed | Why |
|---|---|---|---|---|
| The Soldier-Scholars <!-- id:scientificTheSoldierScholars --> | Dominion and Scientific. II uncommon | Each military unit in your towns gives +2 science. | Each military unit in your towns gives +2 science for each rank it holds. | Your comment. NEW SHAPE: ranks in a garrison. |
| The Patrons' Quarter <!-- id:thePatronsQuarter --> | Commerce and Magisterial. II uncommon | Great-person works gain +2 production and +2 culture for each gold building in their town. | Great-person works gain +2 gold and +1 culture for each gold building in their town. | Your comment. |
| The Army Contractors <!-- id:theArmyContractors --> | Commerce and Dominion. II uncommon | Buying a military unit grants its town production equal to a quarter of the gold paid. | Your gold buys 100% more melee units. While this card is seated, units you have bought have +1 movement. | Your comments. NEW SHAPE: a bought unit. |
| Field Academies <!-- id:fieldAcademies --> | Dominion and Scientific. I uncommon | Your first kill each turn grants 25 science for each age you have reached. | Gaining a military unit grants science equal to half its strength. | Your comment. |
| The Sword of State <!-- id:theSwordOfState --> | Dominion and Magisterial. I common | On draft: gain a melee unit. It costs no upkeep. | On draft: gain a melee unit and a ranged unit. They cost no upkeep. | Your comment. |
| The Incense Road <!-- id:smallTheIncenseRoad --> | Commerce and Devotion. I common → II common | Your trade routes to a town that follows your religion pay +3 faith. | The same text. | Your comment. |
| The Country Fair <!-- id:smallTheCountryFair --> | Commerce and Expansionist. 0 common → I common | Luxury resources gain +1 food and +1 production. | The same text. | Your comment. |
| The Assay <!-- id:scientificTheAssay --> | Expansionist and Scientific. I common | Hexes with a strategic resource gain +2 science. | Hexes with a strategic resource gain +2 production and +1 science. | Your note in the workbench. |
| The Golden Milestone <!-- id:theGoldenMilestone --> | Expansionist and Magisterial. II uncommon | Connected towns gain +1 production and +1 culture for each wonder you hold. | Your capital gains +2 production and +2 culture for each connected town. | Each town paid for every wonder. Now it pays one place. |
| The Grain Merchants <!-- id:theGrainMerchants --> | Commerce and Expansionist. II uncommon | Towns gain gold equal to 20% of their food. | Towns gain +1 gold for every five food they make. | The same pay, without a percentage before Tier III. |
| The Cloth Towns <!-- id:theClothTowns --> <!-- was: Gold buildings in towns of 12 or more citizens gain +3 gold and +3 production. --> | Commerce and Expansionist. III uncommon | Gold buildings in towns of ten or more citizens gain +3 gold and +3 production. | Gold buildings in towns of 12 or more citizens gain +4 gold and +2 production. | Your comment, 2026-12-26: +4 and +2. A large town is 12 citizens or more in every deck. |
| The Art Dealers <!-- id:smallTheArtDealers --> | I common | +6 gold for each Economic card seated in your government. | +4 gold for each Economic card seated in your government. | Lower number. It keeps its job: Commerce and Magisterial. |
| The Granary Accounts <!-- id:theGranaryAccounts --> | I common | Towns with a Granary gain +1 science for every three citizens. | Towns with a Granary gain +1 science for every two citizens. | Higher number. It keeps its job: Expansionist and Scientific. |
| The University Roads <!-- id:theUniversityRoads --> | II common | Your trade routes pay their origin +1 science for every four citizens of the origin. | Your trade routes pay their origin +1 science for every two citizens of the origin. | Higher number. It keeps its job: Commerce and Scientific. |
| The Sutlers <!-- id:theSutlers --> | II uncommon | Garrisoned towns gain +1 gold for each citizen. | Garrisoned towns gain +1 gold for every two citizens. | Lower number. It keeps its job: Commerce and Dominion. |
| The Fair Days <!-- id:theFairDays --> | III uncommon | Trade routes from a town keeping a rite pay 50% more. | Trade routes from a town keeping a rite pay 30% more. | Lower number. It keeps its job: Commerce and Devotion. |

### Cuts (17)

| Card | Tier and rarity | Text today | Why |
|---|---|---|---|
| The Monastic University <!-- id:theMonasticUniversity --> | Scientific and Devotion. III rare | Your Holy Sites count as Academies for your cards, and your Academies count as Holy Sites. | You cut it in a page comment: only one pair of decks can use it. |
| The Engineers' Corps <!-- id:theEngineersCorps --> | Expansionist and Scientific. III rare | Your public works count as science buildings for your cards. | You cut it in a page comment and asked for another card in its place. |
| The Military Treatises <!-- id:theMilitaryTreatises --> | Dominion and Scientific. III rare | Your military buildings count as science buildings for your cards. | You cut it in a page comment and asked for another card in its place. |
| The Stone Yards <!-- id:theStoneYards --> | Magisterial and Scientific. II uncommon | Towns that work a quarry build wonders 25% faster. | You cut it in a page comment. |
| The Medici Stipends <!-- id:theMediciStipends --> | Commerce and Scientific. II uncommon | Buying a science building with gold grants science equal to the gold paid. | You cut it in a page comment. |
| The Prize Courts <!-- id:thePrizeCourts --> | Commerce and Dominion. II uncommon | Killing a unit grants gold equal to three times its strength. | You cut it in a page comment. |
| The Founding Sacrifice <!-- id:theFoundingSacrifice --> | Expansionist and Devotion. I common | Founding a town grants 40 faith. | You cut it in a page comment. |
| The Temple Guard <!-- id:theTempleGuard --> | Dominion and Devotion. I common | Each garrisoned unit gives its town +2 faith and +1 culture. | You cut it in a page comment. |
| The Barbarian Frontier <!-- id:theBarbarianFrontier --> | Dominion and Expansionist. I uncommon | Clearing a barbarian camp claims its hex and the unowned hexes around it. | You cut it in a page comment. |
| The Priest-Astronomers <!-- id:thePriestAstronomers --> | Scientific and Devotion. I common | Your capital gains +2 science and +2 faith for each town keeping a rite. | You cut it in a page comment. |
| Illuminated Treatises <!-- id:illuminatedTreatises --> | Magisterial and Scientific. 0 common | Completing a technology grants culture equal to a tenth of its cost. | You cut it in the workbench. |
| The Blessed Forges <!-- id:theBlessedForges --> | Scientific and Devotion. I uncommon | Improved strategic resources gain +1 faith and +1 production. | You cut it in the workbench. |
| The Exchange of Discoveries <!-- id:theExchangeOfDiscoveries --> | Commerce and Scientific. I uncommon | Mines and quarries on a resource gain +2 science. | You cut it in the workbench. |
| The Royal Patents <!-- id:theRoyalPatents --> | Commerce and Scientific. III uncommon | Researching a technology grants 100 gold for each age you have reached. | You cut it in the workbench. |
| The Republic of Letters <!-- id:theRepublicOfLetters --> | Commerce and Scientific. IV uncommon | Your trade routes to other empires pay +6 science and +3 culture. | You asked for another card in its place, 2026-12-26: Tier III already has a good card of this shape, The Paper Road (your trade routes to your allies pay +6 science and +4 gold). |
| The National Exhibition <!-- id:theNationalExhibition --> | Magisterial and Scientific. III rare | Completing an empire building counts as completing a wonder for your cards. | Your comment, 2026-12-27: it does little for a Scientific player. The Palladium takes its place. |
| The Tithe <!-- id:smallCommonTheTithe --> | Commerce and Devotion. III rare | Towns with an Altar gain gold equal to 25% of their faith. | Your comment, 2026-12-27: you cut it. |

### Keep (51)

| Card | Tier and rarity | Text | Decks |
|---|---|---|---|
| Rites of Passage <!-- id:commonRitesOfPassage --> | 0 common | Gaining a military unit grants 12 faith. | Dominion and Devotion |
| The Frontier Militia <!-- id:theFrontierMilitia --> | 0 common | Each town you found starts with a melee unit. | Dominion and Expansionist |
| The Herbalists' Charter <!-- id:theHerbalistsCharter --> | 0 common | Opens Herbals: workers may plant one Physic Garden in each town, on flat land with fresh water: +2 science and +2 happiness, and +1 science more for each forest or jungle hex beside it. | Expansionist and Scientific |
| The Ransoms <!-- id:theRansoms --> | I common | Killing a unit grants gold equal to twice its strength. | Commerce and Dominion |
| The Royal Foundations <!-- id:theRoyalFoundations --> | I common | +2 authority and +3 culture for each empire building you have built. | Expansionist and Scientific |
| Garden Cities <!-- id:smallGardenCities --> | I uncommon | Towns with a Monument gain +1 culture for every two improved tiles they work. | Expansionist and Magisterial |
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
| Commission: The Patrons' Ledger <!-- id:smallThePatronsLedger --> | II uncommon | Goal: spend 1500 gold buying. Reward: buying anything with gold grants renown equal to 10% of the gold paid. | Commerce and Magisterial |
| Looted Art <!-- id:lootedArt --> | II uncommon | Capturing a city grants 50 culture for each wonder and great-person work you hold. | Dominion and Magisterial |
| Pilgrim Markets <!-- id:pilgrimMarkets --> | II uncommon | Trade routes to or from a town that follows your religion gain +3 gold and +3 faith. | Commerce and Devotion |
| Sacred Commissions <!-- id:sacredCommissions --> | II uncommon | Towns with a Holy Site build wonders 30% faster. | Magisterial and Devotion |
| The Caravanserais <!-- id:theCaravanserais --> | II uncommon | Your trade routes pay their origin +2 gold for each public work there. | Commerce and Expansionist |
| The Casting of Lots <!-- id:theCastingOfLots --> | II uncommon | When you reroll a hand, gain 25 renown. | Magisterial and Devotion |
| The Feast of Dedication <!-- id:theFeastOfDedication --> | II uncommon | Completing a wonder grants faith equal to ten turns of your faith. | Magisterial and Devotion |
| The Hanlin Academy <!-- id:magisterialTheHanlinAcademy --> | II uncommon | +20% renown toward scholars. Great-person works give +2 science. | Magisterial and Scientific |
| The Hillforts <!-- id:theHillforts --> | II uncommon | Workers may build one hillfort in each town, on a hill: +2 production, and +1 production more for each farm, pasture or camp beside it. A unit on it gains +5 strength when it defends. | Dominion and Expansionist |
| The Knightly Vows <!-- id:theKnightlyVows --> | II uncommon | Each time one of your units earns a rank, gain faith equal to five times its strength. | Dominion and Devotion |
| The Pilgrim Roads <!-- id:thePilgrimRoads --> | II uncommon | Your towns that follow your religion count as connected for your cards. | Expansionist and Devotion |
| The Praetorians <!-- id:thePraetorians --> | II uncommon | Military units you gain in a town that holds a wonder start as Veterans. | Dominion and Magisterial |
| The Provincial Fair <!-- id:theProvincialFair --> | II uncommon | Towns with a Market gain +2 gold on plantations, camps and pastures. | Commerce and Expansionist |
| The Schoolmen's Charter <!-- id:theSchoolmensCharter --> | II uncommon | Opens Scholasticism, which unlocks the Cathedral School: +2 science for each faith building in its town, doubled while the town keeps a rite. | Scientific and Devotion |
| The Travellers' Road <!-- id:theTravellersRoad --> | II uncommon | Your trade routes to or from a town that holds a wonder pay +4 gold and +4 culture. | Commerce and Magisterial |
| Examinations of State <!-- id:examinationsOfState --> | II rare | Garrisoned towns gain +1 science and +1 culture for every three citizens. | Dominion and Magisterial |
| The Brokers' Redraw <!-- id:theBrokersRedraw --> | II rare | You may reroll any hand with gold. | Commerce and Magisterial |
| The League of Cities <!-- id:theLeagueOfCities --> | II rare | Orders, Doctrines and beliefs that pay your capital also pay your second-largest town. | Commerce and Magisterial |
| The Lodge Books <!-- id:theLodgeBooks --> | II rare | Completing a wonder completes the technology you are researching. | Magisterial and Scientific |
| Carried-Off Scholars <!-- id:carriedOffScholars --> | III uncommon | Capturing a city grants a technology that its owner knows and you do not. If there is none, it grants science equal to thirty times its population. | Dominion and Scientific |
| Professional Soldiers <!-- id:professionalSoldiers --> | III uncommon | Units you purchase gain +3 combat strength. | Commerce and Dominion |
| The Collectors' Cabinets <!-- id:theCollectorsCabinets --> | III uncommon | Great-person works gain +1 culture for each different luxury you hold. | Commerce and Magisterial |
| The Field Mass <!-- id:theFieldMass --> | III uncommon | Capturing a town turns it to your religion. | Dominion and Devotion |
| The Fuggers' Mines <!-- id:theFuggersMines --> | III uncommon | Towns with a Market gain +1 gold and +1 production on mines and quarries. | Commerce and Scientific |
| The Mountain Sluices <!-- id:smallTheMountainSluices --> | III uncommon | Mines and quarries gain +1 production for each mountain, mine or quarry beside them. | Expansionist and Scientific |
| The Pilgrim Shrines <!-- id:thePilgrimShrines --> | III uncommon | Great-person works gain +1 faith and +1 culture for every two towns in the world that follow your religion. | Magisterial and Devotion |
| The Provincial Caravans <!-- id:theProvincialCaravans --> | III uncommon | Your trade routes to towns you captured pay twice as much. | Commerce and Dominion |
| Sacred Patronage <!-- id:sacredPatronage --> | III rare | You may buy a great-person draft with faith, at 5 faith for each point of renown the next great person costs. | Magisterial and Devotion |
| The New Code <!-- id:theNewCode --> | III rare | Capturing a city deals you a free Order hand, at most once every ten turns. | Dominion and Magisterial |
| The Resettlement <!-- id:theResettlement --> | III rare | Towns you captured count as towns you founded for your cards. | Dominion and Expansionist |
| The Temple Banks <!-- id:theTempleBanks --> | III rare | Your faith buildings count as gold buildings for your cards, and your gold buildings count as faith buildings. | Commerce and Devotion |

## 10. Doctrines, Tiers I and II

Status: approved to build. The user, 2026-12-24: *"ok the rest of these seem very fun. Let's add these in and playtest!!"* The user, earlier the same day: *"Could we do a pass on the doctrines now? I'd like to playtest the tier 1/2 changes first before making judgements on 3/4"*. So this section covers Tiers I and II only. Section 11 covers Tiers III and IV.

Of the 51 live Doctrines in these tiers, 22 stay, 19 change and 10 are cut. 19 are new, so there are 60. 19 of the new and changed ones need a new rule in the code. The check read the lists of shapes only, so the builder must confirm each fit.

- **The test** is yours: a Doctrine must be strong enough to build a game around. Each one here names its build.
- **Your direction,** 2026-12-24: *"doctrines are okay to have a drawback (although they dont all need one, probably a minority). Doctrines should be somewhat build defining (breaks a rule, like the peripatetic school), or at least commits the player in a certain direction. We can have a few generic strong doctrines but for the most part, they should be somewhat pointed, and can also require a condition to achieve this."*
- **Commerce and Expansionist** change in three places. The other Doctrines you passed in December stay.
- **Size.** The 48 saved empires in these tiers gave the pay of today's Doctrines that show a yield. In an empire that suits it, the largest in Tier I pays 16 (The Gift of the River), and the largest in Tier II pay about 40 (The Consular Roads, The Georgics, The Magnaura). The new numbers aim at 15 to 20 and 30 to 45. They are judgements, not measurements.

### Commerce Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Karum of Kanesh | I | Keep | For every three trading posts you hold, you may run one more trade route. | The same text. | trading posts | | existing |
| The Apoikia | I | Keep | Your other towns gain +100% production toward gold buildings your capital holds. | The same text. | market towns | | existing |
| The Trapezitai | I | Keep | You may spend gold you do not have, up to 100 gold for each gold building you hold. Your income pays the debt first. | The same text. | the purse | | existing |
| The Laurion Leases | I | Keep | Improved luxury hexes gain +1 gold, and every bonus your cards give to Markets or gold buildings. | The same text. | luxury estates, market towns | | existing |
| The Forbidden Silks | II | Keep | You keep the happiness and the bonus of luxuries you trade away. | The same text. | luxury estates | | existing |
| The Treasury of Persepolis | II | Keep | Every town gains +1 production for every 150 gold in your treasury. | The same text. | the purse | | existing |
| The Flying Money | II | Keep | In towns with a gold building, your gold buys 40% more when buying units and buildings. Your other towns cannot buy them with gold. | The same text. | market towns, the purse | | existing |
| The Sogdian Colonies | II | Change | Each town holding your trading post, at home or abroad, gives you +3 culture and +3 renown, favouring merchants. | You also hold every luxury of a foreign town that holds your trading post. You cannot trade these copies. | trading posts | It only added a yield for each post. Your comment: the copies cannot be traded. | new |
| The Grand Canal | II | Change | Your domestic trade routes supply +1 food for every 2 hexes they travel. | The first domestic trade route from each of your towns does not count toward your limit. | trading posts | It only added food. | new |

### Scientific Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Removal to Xianyang | I | Keep | Your towns grow 30% faster. Settlers cost twice as much. | The same text. | any build | | existing |
| The Workshops of Syracuse | I | Keep | Your military units gain +5 combat strength. They cost 50% more to build and to buy. | The same text. | the arsenal | | existing |
| The Pythagorean Brotherhood | I | Change | +2 science in every city, doubled in cities with a Shrine. | The first time you complete each different building, gain science equal to its production cost. | buildings and wonders | It paid every empire the same, and it asked for a Shrine. Now you build many kinds of building, not many copies of one. | new |
| The Pinakes | I | New | | Completing a charter technology deals you a free Order hand. | charters | You spend science on charters before the main technologies, and you draft more for it. Charters can deal you more charters. | existing |
| The Grove of Academus | I | New | | Towns hold Symposiums 100% faster. | scholars and academies | The Proceedings, The Disputations and The Crowned Poets all pay for Symposiums. You give up buildings to hold them. | new |
| The Jixian Academy | II | Keep | Completing a technology grants culture equal to a fifth of its cost. | The same text. | charters | | existing |
| The Pandidakterion | II | Keep | Hexes with an Academy have double yields, applied after every other change to the hex. | The same text. | scholars and academies | | existing |
| The Peripatetic School | II | Change | Academies gain +2 science and +2 production. Science buildings and wonders give +30% renown. | Your great artists, merchants, engineers and generals also hold a Symposium in every town when they act. | scholars and academies | Today only a great scholar holds a Symposium. | new |
| The Academy of Gondishapur | II | Change | +15% science in every city holding an empire building. +20% production toward empire buildings, except buildings that grant beads. | The first time you complete each empire building, you also complete the technology you are researching. | buildings and wonders | You approved this text. The choice is timing: line up your most expensive technology. | new |
| The Greek Fire | II | New | | The first time you learn each technology that unlocks a military unit, gain that unit. It costs no upkeep. | the arsenal | It makes your question real: military technologies now, or infrastructure technologies first. | new |
| The Hippodamian Plan | II | Cut | Your towns of ten or more citizens ask 30% less happiness. Towns you found cost 1 more authority. | | any build | It was a convenience, and large towns are not one of the four builds. The Greek Fire takes its place. | |

### Expansionist Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| Bound to the Soil | I | Keep | Workers gain +1 charge. Unique improvements gain +2 food and +3 production. | The same text. | worked land | | existing |
| The Gift of the River | I | Keep | Worked tiles beside a river gain +1 food and +1 production. | The same text. | worked land | | existing |
| The Commanderies | I | Keep | Each of your towns costs 1 less authority, minimum one. Your borders grow 30% more slowly. | The same text. | new towns | | existing |
| The Ministry of Works | I | Keep | The first time you hold each kind of public work, gain 100 renown toward great engineers. Public works give twice their renown. | The same text. | roads and public works | | existing |
| The Georgics | II | Keep | Every improved tile gains +1 food and +1 gold. | The same text. | worked land | | existing |
| Empire Without End | II | Keep | Abilities that count towns within a range reach 3 hexes further. Towns within six hexes of your capital gain +3 production and +2 culture. | The same text. | new towns | | existing |
| The Royal Road | II | Keep | Connected towns gain +1 production for each public work in your capital. | The same text. | roads and public works | | existing |
| The Corvée | II | Keep | A levy in one town also pays every connected town within six hexes half as much. | The same text. | great cities, roads and public works | | existing |
| Synoecism | II | Change | Your towns of six or more citizens grow 30% faster. | While you hold six or fewer towns, they grow twice as fast. | great cities | It helped every empire a little. Now it commits you to a few great cities. | existing |

### Dominion Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Steppe Confederacy | I | Keep | +50% production toward mounted units. Mounted units gain +3 strength when attacking a wounded unit. | The same text. | raiding | | existing |
| The Marian Reforms | I | Keep | Your military units cost no upkeep, but your towns build them 25% more slowly. Buying them is unaffected. | The same text. | the garrison state, conquest | | existing |
| The Soldiers' Share | I | Keep | Melee units gain +1 movement and +3 strength. | The same text. | conquest | | existing |
| The Legion Workshops | I | New | | Each garrisoned unit gives its town production equal to a quarter of its strength. | the garrison state | You garrison your best units, not your oldest. It grows as your units do. | new |
| The Cursus Honorum | I | New | | Your Order hands hold a fourth card: a commission of your tier, if one is left. | campaigns and generals | You meet the goals on the map, and their rewards need no chair. | new |
| The Citizen Phalanx | I | Cut | Towns of three or more citizens may spend a citizen to raise a melee unit. It costs no upkeep. | | conquest | A shared card already does this: The Muster of the Fields ("Towns of 5 or more citizens may spend a citizen to raise a melee unit."). The Legion Workshops takes its place. | |
| The Consular Roads | II | Keep | Cities connected to your capital by road and holding a garrison gain +5 science and +5 culture, and are pacified at once. | The same text. | the garrison state, conquest | | existing |
| The Laws of Lord Shang | II | Keep | While a town builds a military unit, its surplus food goes into the unit instead of into growth. | The same text. | conquest | | existing |
| The Plunder Economy | II | Keep | Pillaging a hex yields production equal to 50% of your unit's strength in every city. Your units lose 4 strength when attacking cities. | The same text. | raiding | | existing |
| The Magistri Militum | II | New | | Fulfilling a commission lets you choose a great general. | campaigns and generals | Commissions feed generals, and generals lay citadels, which several cards pay for. | new |
| The Akritai | II | New | | Your units within one hex of your town count as its garrison for your cards. | the garrison state | It breaks the rule of one garrison for each town. Every card that pays for a garrisoned unit pays for each of them. You pay the upkeep. | new |
| Centurions | II | Cut | Each Elite unit gives +3 strength to your units beside it, and costs 1 less upkeep. | | campaigns and generals | You dropped ranks as a build. The Magistri Militum takes its place. | |

### Devotion Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Serapeum | I | Keep | Each of your gods gives twice its effects. | The same text. | any build | | existing |
| The Paean | I | Keep | Your military units gain +1 strength for every god and belief you hold. | The same text. | any build | | existing |
| The Temenos | I | Change | The hexes beside your towns with a Shrine gain +1 food and +1 faith. | You may buy hexes with faith. Each hex you buy with faith gains +1 faith. | faith as money | It only added a yield. | new |
| The Rites of Zhou | I | Change | Each town holding a rite gains +2 food and +2 happiness. | When your capital completes a rite, gain 3 free rerolls. Each time one of your towns completes a rite, gain 10 renown. | rites | Your design. The figure of 10 renown is a first guess. A rite is complete when its ten turns end, and again for each ten turns more. A rite that another rite replaces early is not complete. The capital is one of your towns, so it also pays the renown. | new |
| The Eanna | I | New | | Towns with a Shrine may buy production and gold buildings with faith. | faith as money | Faith becomes a second treasury. Two Tier II cards then add the other kinds of building. | existing |
| The Patrimony of Peter | II | Keep | Your holy city's citizens demand no happiness. | The same text. | the common faith | | existing |
| The Ribats | II | Keep | Military units created in a town following your religion gain +3 strength for good. Conquering a town converts it to your religion. | The same text. | spreading by missions, the common faith | | existing |
| The Seven Councils | II | Keep | Your religion may hold one more follower belief and one more enhancer belief. | The same text. | spreading by missions, the common faith | | existing |
| The Inexhaustible Treasury | II | New | | Spending faith grants gold equal to half of it. | faith as money, rites | Every rite, purchase and reroll pays you back. You spend instead of saving. | existing |
| The Nestorian Missions | II | New | | When one of your missions opens in a foreign town, gain 15 science and 15 culture for each citizen of that town. | spreading by missions | You send missions to the largest foreign towns, which are the hardest to convert. | new |
| The Capitulary of Herstal | II | Cut | Rites cost half as much. | | rites | It is a discount, and a Tier I card does the same job: The Octave ("Your faith buys 100% more rites."). The Inexhaustible Treasury takes its place. | |

### Magisterial Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Arthashastra | I | Keep | You have one more Wildcard chair. The card seated in it counts twice. | The same text. | the council | | existing |
| The Hospitium | I | Keep | The third card in each of your Order hands comes from a deck you do not hold. | The same text. | the council | | existing |
| The Choregia | I | Change | Culture buildings give +3 culture and +2 renown each. | Your towns may buy Festivals with gold. | great artists | It only added a yield. A choregos was a rich citizen who paid for a festival. | new |
| The Periclean Works | I | Change | Each wonder you hold gives +2 production in every town. | Each wonder in your capital gives your capital +3 production and +3 culture. | the great capital | It paid every town, so it was best in a wide empire. The great capital wants the opposite. | existing |
| The Amphictyony | I | New | | Each quest you complete for an independent town gives your capital +3 culture and +3 production. | the court | You explore early and do quests that you would skip. The pay is permanent. | new |
| The Magnaura | II | Keep | Each town gains +2 science for each Civic card you have seated. | The same text. | the council | | existing |
| The Jinshi | II | Keep | You have two more Civic chairs. | The same text. | the council | | existing |
| The Peregrini | II | Change | Great-person works give +1 food and +1 production to every hex beside them. | Your great-person works count as wonders for your cards. | great artists | It only added a small yield. | new |
| The New Rome | II | New | | Culture buildings in your capital count twice for your cards. | the great capital | Every card that pays for a culture building pays double in one place. | new |
| The Heqin | II | New | | You have one more Wildcard chair for each alliance you hold. | the court, the council | Allies become part of your council. An empire at war with everyone gets nothing. | new |
| The Stele of Deeds | II | Cut | You have one more Wildcard chair for every three wonders you hold, at most two more. | | the council | The Jinshi ("You have two more Civic chairs.") already does this job in Tier II. The Heqin takes its place. | |
| The Barmakids | II | Cut | Each great person you have gained gives every town +1 food and +1 production. | | great artists | The Honoured Dead ("Starts at +6 science and +6 production in your capital. Gains +6 of each every time you gain a great person.") has the same job. The New Rome takes its place. | |

## 11. Doctrines, Tiers III and IV

Status: a proposal for review, 2026-12-25. The user: *"i think the tier 0-2 cards feel a lot more fun now. Could you do a proposed set of changes for tiers 3/4 like i did for 0-2?"* Do not build it before the user agrees.

Of the 51 live Doctrines in these tiers, 21 stay, 18 change and 12 are cut. 20 are new, so there are 59. One more new Doctrine, The Attalid Bequest, is for Tier I. 32 of all these new and changed ones need a new rule in the code. The builder must confirm each fit.

- **The test** is the same as in section 10: break a rule, or commit the player to one direction. A plain yield for each of something is not enough.
- **Few plain ones.** The Bardi and Peruzzi, Combined Arms and The Council of Ten stay as the general, strong ones.
- **Few drawbacks.** Of the changed ones, only The Volley Fire has one. Three that stay have one: The Universal Monarchy, Crop Rotation and The Universitas. Scutage and The Sea Ban also take something away.
- **Tier III changes how you play. Tier IV is the payoff.** Two Tier III Doctrines moved to Tier IV for this reason.
- All numbers are judgements, not measurements.

### Commerce Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Colleganza | III | Keep | Each of your trade routes counts as a gold building of its origin town for your cards. | The same text. | trading posts, market towns |  | existing |
| The New Exchange | III | Cut | Each of your towns may hold a second copy of each gold building. |  | market towns | Your comment, 2026-12-26. The Colleganza (each of your trade routes counts as a gold building of its origin town for your cards) still serves market towns. |  |
| The Casa de Contratación | III | Keep | Your capital also gains the yields of your best improved hex of each different luxury. | The same text. | luxury estates |  | existing |
| The Bardi and Peruzzi | III | Keep | Gain science and culture equal to 15% of your gold income. | The same text. | any build | One of the few plain, strong ones. It helps every way to earn gold. | existing |
| The Levant Company | III | New |  | When one of your great merchants acts, you gain a trading post in every town within ten hexes of them. | trading posts | You walk a merchant into the middle of a rival's land. The post cards, such as The Factors' Reports (each town holding your trading post gives you +3 science), then pay for all of those towns. | new |
| The Muda | III | Change | Your trade routes to other empires pay +6 science and +6 culture, and cannot be plundered. | Your trade routes to other empires pay +4 science and +4 culture, and cannot be plundered. | trading posts | Your comment, 2026-12-25: this one is fine, with lower numbers. | existing |
| The Estado da Índia | IV | Change | A trade route establishes your trading post in each town it passes. For every two trading posts you hold, you may run one more trade route. | A trade route establishes your trading post in each town it passes. For every three trading posts you hold, you may run one more trade route. | trading posts | Your comment, 2026-12-26: three posts, not four. Routes make posts and posts make routes. One route for two posts runs away. | existing |
| The Longitude Prize | IV | Keep | You may pay gold to finish the technology you are researching, at 4 gold for each science still needed. | The same text. | the purse |  | existing |
| The Haciendas | IV | Keep | An improved luxury hex also gains the yields of the best hex beside it. | The same text. | luxury estates |  | existing |
| The Sea Ban | IV | Keep | Your domestic routes pay twice as much. You cannot send trade routes to other empires. | The same text. | trading posts | It is the opposite of The Estado da Índia: safe routes at home or many abroad. | existing |
| The Opera del Duomo | IV | Cut | Your gold buys 100% more Great Work points. |  | the purse | It is a percentage on one late purchase, and nothing changes before the Great Work. The Welser House takes its place. |  |
| The Welser House | IV | New |  | Each time you have spent 5,000 gold, gain a great merchant. | the purse, trading posts | Your text, 2026-12-26, in place of The Bourse of Antwerp. You called it a commission that you can fulfil more than once. As a Doctrine it needs no chair and no new kind of commission. | new |

### Scientific Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Universitas | III | Keep | Science buildings in your towns of twelve or more citizens produce twice their yields. In your smaller towns they produce half. | The same text. | buildings and wonders |  | existing |
| The Volley Fire | III | Change | Your archer line may attack twice a turn. These units lose 4 strength when defending against a melee attack. | Your archer line may attack twice a turn. These units take twice as much damage when they defend. | the arsenal | Your comment, 2026-12-25: two attacks need a more serious drawback. | new |
| The Platonic Academy | III | Keep | Your great people of every family found an Academy as their work, in place of their own. | The same text. | scholars and academies |  | existing |
| The Directorate of Arms | III | Change | While no empire you have met knows more technologies than you, your units gain +3 combat strength. | Your units gain +5 strength while no empire you have met knows the technology that unlocks them. | the arsenal | It asked for the most technologies of all, which is not a direction. Now you race to one weapon, strike while you alone have it, and race to the next. | new |
| The Statute of Monopolies | III | New |  | +100% production toward Symposiums and toward buildings that your charters unlock. | charters, scholars and academies | The build had no Doctrine in Tiers III and IV. Your text, 2026-12-25. The first version gave every town these buildings free, which was too strong. | new |
| The Mustansiriya | IV | Change | You may build more than one copy of an empire building, in a city with an Academy. +50% production toward empire buildings, except buildings that grant beads. | You may build more than one copy of an empire building, in a city with an Academy. +50% production toward empire buildings, except buildings that grant beads. | buildings and wonders | It moves to Tier IV. In Tier III it does the same job as the rare Order The Second Seat (you may build a second copy of all empire buildings). You asked if it stops at two copies. It does not: every city with an Academy may hold one copy. That is what makes it more than The Second Seat. | existing |
| The Trace Italienne | IV | Change | Your towns gain +10 defence. Your units gain +4 strength inside your borders and lose 4 strength outside them. | Your towns gain +10 defence. Your units gain +4 strength inside your borders. | the arsenal | Your comment, 2026-12-26: no penalty outside your borders. | existing |
| The Court of Rudolf II | IV | Change | Your capital gains production equal to 10% of your empire's science. | When you complete a technology, every town that works an Academy celebrates a Symposium. | scholars and academies | It turned science into production and asked for nothing. Now a fast researcher with many Academies celebrates all the time. The towns gain the ten-turn effect only, not the science paid at the end of a Symposium, so it cannot feed itself. Your comment, 2026-12-26: cool. | new |
| The Two Capitals | IV | Cut | Your largest town besides your capital also counts as your capital for your cards. Your other towns grow 25% more slowly. |  | any build | The shared Order The League of Cities (Orders, Doctrines and beliefs that pay your capital also pay your second-largest town) already does this job. |  |
| The House of Salomon | IV | New |  | Unlocks three wonders that only you can build: The Athanor of Prague, The Gallery of Inventors and The Deep Caves. | charters, scholars and academies | Your idea, 2026-12-26, in place of The Lunar Society. The Athanor of Prague: "Great Work points that this city makes from science count twice. Grants a bead." The Gallery of Inventors: "On completion: gain 300 culture for each great scholar you have gained this game." The Deep Caves: "This city gains gold equal to the science of its Academies." You changed it on 2026-12-27: production from every Academy was too strong. | new |

Francis Bacon described such a house in 1627.

### Expansionist Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| Crop Rotation | III | Keep | Worked improvements yield twice their own bonus. Worked unimproved tiles yield nothing. | The same text. | worked land |  | existing |
| The Builder Kings | III | Keep | When a great engineer rushes a build, every connected town within six hexes gains the same production. | The same text. | roads and public works |  | existing |
| The Planted Towns | III | Change | Towns you found from now on supply 4 happiness and gain +1 culture for every 3 hexes from your capital. | Your towns of 9 or fewer citizens cost no authority. | new towns | It asked you to found towns late and paid a little for distance. Now it carries an empire of many small towns. | existing |
| The Free Imperial Cities | III | Change | Your towns of ten or more citizens cost no authority. | Your towns of 12 or more citizens gain production equal to half their spare food. | great cities | Your comment, 2026-12-26: a tall empire does not need more authority. A tall town makes much spare food and grows slowly, so now the same food also builds. Your ruling, 2026-12-26: half, because all of it was too strong. Spare food is what is left after the citizens eat. | new |
| All Roads Lead to Rome | III | Cut | Your capital gains +3% production and gold for each connected town. |  | roads and public works | It only added a yield for each town. Two Orders do this job: The Golden Milestone (your capital gains +2 production and +2 culture for each connected town) and The Mother City. |  |
| The Hydraulic Empire | IV | Keep | Worked tiles with fresh water gain +1 food and +1 production for each public work in their town. | The same text. | roads and public works, worked land |  | existing |
| The Cathedral Lodges | IV | Keep | Manufactories and the hexes beside them pay twice their yields. | The same text. | worked land |  | existing |
| The High Towns | IV | Change | Your towns may work mountains. Mountains gain +4 production, and each gives +1 production to the hexes beside it. | Your towns may work mountains. Each mountain pays the yields of a manufactory. | worked land | Your text, 2026-12-26. A manufactory gives +4 production, and two technologies raise it to +8. The reading here is that your cards for manufactories pay the mountains too. | new |
| The Mandarinate | IV | Change | Each point of spare authority gives +1% science and culture. | You have one more Wildcard chair for each town of 25 or more citizens. | great cities | It paid a percentage for authority you did not use. Now great cities fill your council, as the examinations did. Your comment, 2026-12-26: 25, not 20. | new |
| The Inward Roads | IV | Change | Connected towns gain +20% science and culture. | When your capital finishes a building, every connected town of 9 or fewer citizens gains that building. | new towns, roads and public works | It was a plain percentage. Now one strong capital builds up a whole ring of small towns. Empire buildings and wonders do not count. Your comment, 2026-12-26: very strong, and fine in Tier IV. | new |
| The Physiocrats | IV | Cut | Every improved tile gains +2 food, +2 production and +2 gold. |  | worked land | It is a larger copy of The Georgics from Tier II (every improved tile gains +1 food and +1 gold). Worked land keeps three others. |  |

### Dominion Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Universal Monarchy | III | Keep | Towns you capture cost no authority, including those you already hold. Towns you found from now on cost twice as much authority. | The same text. | conquest |  | existing |
| The Strategoi | III | Keep | +30% renown. Citadel yields and your great generals' strength aura are doubled. | The same text. | campaigns and generals |  | existing |
| Combined Arms | III | Keep | Your units gain +3 strength, doubled beside one of your siege units. Siege units beside one of your melee units cannot be attacked in melee. | The same text. | any build | One of the few plain, strong ones. | existing |
| The Prorogation | III | New |  | A commission you fulfil comes back with the number in its goal doubled. Each time you fulfil it, you gain its reward again. | campaigns and generals | Your comment, 2026-12-26: town guns were boring, and you asked for a Doctrine that scales your commissions. Now a small early commission can carry a whole game. A goal without a number, and a Great Work commission, does not come back. Your ruling, 2026-12-26: add it. Rome prolonged a commander's term in this way. | new |
| The Akinji | III | New |  | Your units pillage every enemy hex they enter, at no cost in movement. | raiding | The build had no Doctrine in this tier. A path through a rival's land becomes the plan, and The Horde (pillaging a hex also pillages every enemy improvement beside it) makes it wider. | new |
| The Landsturm | IV | Change | When a war begins, each city of five or more citizens raises a melee unit, at most once every twenty turns. It costs no upkeep. Melee units gain +3 strength, doubled beside a great general. | Every eight turns, gain a melee unit in each of your four largest towns. They cost no upkeep. | the garrison state | Your text, 2026-12-26. No upkeep is Claude's reading of "free". | new |
| The Scourge of God | IV | Change | Units that have pillaged in the last five turns gain +6 strength. Pillaging gives your capital +100% production for five turns, which does not stack. | Units that have pillaged in the last five turns gain +3 strength. Pillaging gives your four largest towns +50% production for five turns, which does not stack. | raiding | Your two comments, 2026-12-26. | new |
| The Marshals of the Empire | IV | New |  | Your great generals' aura gives +4 more strength and reaches one hex further. | campaigns and generals | Your text, 2026-12-26. Generals who stay on the map after a citadel would need orders every turn. | new |
| The Devshirme | IV | New |  | When you capture a town of 12 or more citizens, gain a random card from the decks of the empire that held it. | conquest | Your text, 2026-12-27, which is simpler. Claude's reading: the game gives you the card, and you do not choose from a hand | new |
| The Fortress Empire | IV | Cut | Units gain +5 strength when fortified. Each city gains +5% science and production for each fortified military unit inside its borders, at most +30%. |  | the garrison state | It paid a percentage for units that stand still, and it needed a limit. The Landsturm keeps this build. |  |
| The Pax Ottomana | IV | New |  | While you are at war with nobody, towns you captured gain +50% to every yield. | conquest | Your text, 2026-12-26. You conquer, and then you must stop. | new |

### Devotion Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The House of Worship | III | Keep | Your devout towns may hold all four faith houses: the Mosque, the Wat, the Gurdwara and the Dar-e Mehr. Each is bought with faith. Buildings that supply faith give +1 science and +1 culture. | The same text. | the common faith, faith as money |  | existing |
| The Martyr's Crown | III | Keep | Each of your units that dies in battle presses your religion on every town within three hexes. | The same text. | spreading by missions |  | existing |
| The Imarets | III | Change | Your devout towns grow 25% faster. | Your devout towns with three or more faith buildings demand 30% less happiness. | the common faith | Faster growth was a small help. Your comment, 2026-12-26: 30%, not all of it. | new |
| The Canons of the Holy Sepulchre | III | Change | In towns with a holy site, your faith buys 40% more. | Buildings you buy with faith count as faith buildings for your cards. | faith as money, the common faith | It was a better price. Now a library that you buy with faith is also a church, for every card that pays for faith buildings. | new |
| The Stational Masses | III | New |  | When a town starts a rite, it gains one citizen. | rites | Your comment, 2026-12-26: the first version was weak, and starting rites is not what the build needs. This rewards the faith you spend on rites with people, who then need happiness. Your ruling, 2026-12-26: at the start of a rite, so that longer rites are not a loss. | new |
| Canossa | IV | Change | You and an empire whose capital follows your religion cannot declare war on each other. | An empire whose capital follows your religion cannot declare war on you, and you gain 15% of its science and culture. | spreading by missions | The peace alone was too small. It moves to Tier IV, because converting a capital takes a long time. The other empire loses nothing. Your comment, 2026-12-26: 15%. | new |
| The Apostolic Camera | IV | Change | Your follower beliefs also pay you in every foreign town that follows your religion. | Your religion presses with twice the strength, and your missions take half as long to build. | spreading by missions | Your text, 2026-12-27. The Holy See pays your beliefs, and this one spreads them. | new |
| The Two Sanctuaries | IV | Keep | Hexes with a holy site have double yields, applied after every other change to the hex. | The same text. | the common faith |  | existing |
| The Saint Peter's Indulgence | IV | Cut | +1% to Great Work points sent by your towns per 150 faith you have spent. |  | faith as money, rites | Your comment, 2026-12-27: boring. The Commendams takes its place. |  |
| The Holy See | IV | New |  | Your beliefs pay their yields twice. | any build | Your text, 2026-12-26. Claude's reading is that it covers every belief of yours, the pantheon too. | new |
| The Commendams | IV | New |  | You may buy with faith anything that you may buy with gold. | faith as money | Your comment, 2026-12-27: a Doctrine and not an Order. Faith becomes a second treasury. | existing |
| The Mandate of Heaven | IV | New |  | Gain +1% science and +1% culture for each point of spare happiness and each point of spare authority. | the common faith | Your text, 2026-12-26, with your lower number of the same day. 20 spare points give +20%. | new |

### Magisterial Doctrines

| Doctrine | Tier | Verdict | Today | Proposed | Builds | Why | Rule |
|---|---|---|---|---|---|---|---|
| The Attalid Bequest | I | New |  | When you complete a quest for an independent town you are the patron of, the town joins your empire. | the court | The user, 2026-12-25: a new town in the late game has little effect, so this belongs early. You lose the town's patron bonus and your envoys there, and you pay its authority. The last king of Pergamon left the kingdom to Rome in a will. | new |
| The Council of Ten | III | Keep | You have two more Wildcard chairs. | The same text. | the council | One of the few plain, strong ones. | existing |
| Scutage | III | Keep | Orders you hold but have not seated pay half their yields. You have one fewer Wildcard chair. | The same text. | the council |  | existing |
| The Joyous Entries | III | New |  | Your towns that work a great-person work always celebrate a Festival. | great artists | Today an artist either acts, for a Festival, or lays a work. This joins the two halves of the build. The towns gain the effect only, not the culture paid at the end of a Festival. | new |
| The Bâtiments du Roi | III | New |  | Your capital also builds the second item in its queue, at half speed. | the great capital | The build had no Doctrine in this tier. It breaks the rule of one build for each town, and the queue already exists. Your comment, 2026-12-26: this is really cool. | new |
| The Bureau of Tributaries | III | New |  | When you complete a quest for an independent town, one other independent town you have met also gives you an envoy. The town is random. | the court | Your comment, 2026-12-26: an envoy from every town was broken. The build had no Doctrine in Tiers III and IV. | new |
| The Bourgs | III | Cut | Towns working a great-person work grow 50% faster. |  | great artists | Faster growth is a small help, and it gave no direction. The Joyous Entries takes its place. |  |
| The Carroccio | III | Cut | Your units gain +1 strength for each wonder you hold, at most +8. |  | the great capital | It gave strength to a deck that does not fight, and it needed a limit. The Bâtiments du Roi takes its place. |  |
| The Union of Lublin | IV | Cut | You also gain the abilities of the other two governments of your tier. |  | the council | You cut it in a page comment, 2026-12-26. The Estates General takes its place. |  |
| The Escorial | IV | Keep | Completing a wonder gives you a free great-person draft. | The same text. | the great capital |  | existing |
| The Kitabkhana | IV | Cut | Spending a great person grants 200 renown for each age you have reached. |  | great artists, the great capital | Your comment, 2026-12-27: you cut it. The Immortals (the legacies of your great people count twice) keeps this build. |  |
| The Concert of Europe | IV | New |  | You also gain the patron bonus of every independent town whose patron is your ally. | the court | You want strong allies who win towns of their own. It replaces The Habsburg Marriages, whose idea moved to Tier I. | new |
| The Gobelins | IV | Cut | +10% to Great Work points sent by your towns per hex carrying a great person's work in your borders (at most +50%). |  | great artists | A percentage with a limit, on the Great Work only. The Immortals keeps this build. |  |
| The Estates General | IV | New |  | Take two cards from each Order hand. | the council | It takes the place of The Union of Lublin. With Scutage (Orders you hold but have not seated pay half their yields), every card you take pays. | new |
| The Peace of Westphalia | IV | New |  | Your capital gains +2% to every yield for each envoy you have. | the court | Your comment, 2026-12-26: a Doctrine that rewards all your envoys. | new |
| The Immortals | IV | New |  | The legacies of your great people count twice. | great artists | Your comment, 2026-12-26: it was a rare Order. As a Doctrine it needs no chair, and it doubles something you build all game. | existing |

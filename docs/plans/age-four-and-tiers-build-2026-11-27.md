# Age IV technologies, improvements and card tiers: build spec (2026-11-27)

This is the ruled build spec. The proposal is `docs/plans/age-four-and-tiers-2026-11-27.md`. The user's 28 comments are in `docs/flags.md`, section "Age IV technologies, improvements and card tiers: the user's comments (2026-11-27)". Where this file and the proposal differ, this file is correct.

"Tier N" means band N in the data. The user did not object to that reading.

## 1. The comments, mapped

| # | Comment | Sits on | Ruling |
|---|---|---|---|
| 1 | "good" | E.2, first table, row 1: the Observatory | The proposed Observatory stands: +3 science and +10% science, no mountain line |
| 2 | "we don't need two science buildings of the age ... Let's make this a cultural/economic building" | E.2, first table, row 2: the Printing House | The Printing House stops being a science building |
| 3 | "+10% culture, trade routes leaving this city gain +3 gold and +3 culture." | The same row | This is the new Printing House. See ambiguity A |
| 4 | "remove the +15% production towards units. +4 production, +10% production in its town." | E.2, change table, the Forge row | Forge: +4 production and +10% production in its town. Nothing toward units |
| 5 | "sure" | E.2, change table, "Where the Observatory sits" | The Observatory moves from The Astrolabe to Natural Philosophy |
| 6 | "let's remove the turning heavens ... strong empire buildings that fit the theme and don't award a bead, wdyt?" | E.2, change table, The Turning Heavens row | The Turning Heavens is removed. It does not move to The Astrolabe. The question is answered in section 3 |
| 7 | "great" | E.3, Machinery row | Machinery: Crossbowman, mines +1 production, lumber mills +1 production |
| 8 | "great" | E.3, Natural Philosophy row | Natural Philosophy: Trebuchet, shows Niter, Observatory |
| 9 | "How about: 2 more trade routes, trade routes gain +3 gold. Units move twice as far along roads." | E.3, The Golden Roads row | Ruled as written. See ambiguity B |
| 10 | "good" | E.3, The Counting Houses row | Bank: +4 gold and +20% gold, no route condition |
| 11 | "Should missions appear earlier? Lets try this for now. Keep the missions at half strength ..." | E.3, The Holy Office row | Inquisitor two charges and Apostles +1 charge are built. Missions stay at half strength. See ambiguity C. The question is answered in section 3 |
| 12 | "... a corresponding age 4 empire building that decreases the pressure from roads, trade routes and missions." | The same row | A new request. Section 4 (a) |
| 13 | "A civilization at war with you should also be able to pillage the missions." | The same row | A new request. Section 4 (b) |
| 14 | "great" | E.3, Castellany row | Castellany also gives quarries +1 production |
| 15 | "how about: +3 authority. New cities start with +3 population and +3 hexes." | E.4, the Cartography row of the name table | Geomancy's place becomes Cartography with these three gifts. "Gold buys 50% more hexes" is dropped |
| 16 | "I meant the action, sorry. the current surveying charter is fine." | E.5 | The Survey action is removed. The age II Surveying charter technology, its card and the qanat stay as they are, with no rename |
| 17 to 21 | "great" on each of five rows | M.2, the ladder table | All five steps are approved |
| 22 | "these are good, unless otherwise noted" | L.5, Option 1 heading | The Option 1 table is ruled, with the three exceptions below |
| 23 | "this ones fine" and "ranks are earned slowly" (two comments) | Option 1, The Veterans' Roll row | The Veterans' Roll does not change |
| 24 | "keep this one." | Option 1, The Rogations row | The Rogations does not change. The comment sits on the Today text, so "keep" means keep today's card |
| 25 | "this is fine as is." | Option 1, The Grain Census row | The Grain Census does not change |
| 26 | "are these in the game currently? These are good to move to tier 4" | L.5, Option 3 heading | The move is ruled. See ambiguity D. The question is answered in section 3 |
| 27 | "this one keep in tier 3" | Option 3, The Second Seat row | The Second Seat stays in band 3 |
| 28 | "let's buff this: the bonuses your _cards_ give to improved tiles are doubled. Includes great people and wonders and doctrines." | Option 3, The Age of Improvement row | The card is widened and still moves to band 4. See ambiguity E |
| 29 | "great" | L.5, "What fills tier 3" | The twelve plain band 4 cards move to band 3 |
| 30 | "+4 strength" | That table, The Wooden Walls row | The Wooden Walls: ships gain +4 strength and +1 movement |
| 31 | "do both option 1 and 3." | L.5 heading | Both are built |

The list has 31 lines because three threads hold two comments each or two rulings each. There are 28 threads.

No comment sits on E.4's Survey options. Comment 16 rules the action out. The fate of buried resources is settled by a fact: `data/mapgen.json` `veins.share` is 0, so the map places none today. The Survey action finds nothing in a current game.

### Ambiguities

| | The words | My reading (built) | The other reading |
|---|---|---|---|
| A | "+10% culture, trade routes leaving this city gain +3 gold and +3 culture" | This is the whole building. It loses +2 science, +2 culture, +10% science, +10% production and the pay to routes that end in its town | It keeps the flat +2 culture. Section 5 asks |
| B | "2 more trade routes" | Two routes in total from the technology. Today it gives one | Two more than today, so three |
| C | "Lets try this for now" | It approves the row: Inquisitor two charges, Apostles +1 charge | It answers the user's own question about missions, and the charges are not approved. I think this is unlikely, because the next sentence changes only the mission part of the row |
| D | "These are good to move to tier 4" | The twelve cards I recommended, less The Second Seat: eleven cards. The Money Lenders and The Queen of Cities stay in band 3, as I recommended | All fourteen in the table move, less The Second Seat: thirteen cards. Section 5 asks |
| E | "Includes great people and wonders and doctrines" | The card doubles what Orders, Doctrines, wonders and great people's legacies add to improved tiles. It does not double a tile's own yield or a great-person work's own yield | It also doubles the yield that a great-person work itself gives |

## 2. The build list

### Batch 1: buildings and technologies (data, with doc sync)

| Item | Today | Ruled | Data |
|---|---|---|---|
| Observatory | +2 science. +10% science in its town. +10% more with a mountain in its borders | +3 science. +10% science in its town | `data/buildings.json` `observatory`: `science` 3; delete the second `percentYields` effect |
| Observatory's technology | The Astrolabe | Natural Philosophy | `data/techs.json`: remove from `theAstrolabe.unlocks.buildings`, add to `physics.unlocks.buildings`. Its hammer price falls with the column |
| Printing House | +2 science, +2 culture. +10% science and +10% production in its town. Routes that end in its town pay +2 science and +2 culture | +10% culture in its town. Each trade route that leaves its town pays +3 gold and +3 culture | `printingHouse`: `science` 0, `culture` 0 (ambiguity A), `category` "culture"; effects become one `percentYields` culture 10 scoped to the building, and one `pays` `where: "route"` with `gold: 3, culture: 3` and `origin` scoped to the building (the Caravanserai's shape). `renown.family` becomes "merchant" |
| Forge | +2 production. +15% production toward units | +4 production. +10% production in its town | `forge`: `production` 4; delete `productionBonus`; add `percentYields` production 10 scoped to the building |
| The Turning Heavens | One in your empire, needs a University: +2 science, a bead and a great scholar | Removed | `theTurningHeavens`: `retired: true`, row kept for saves. Remove from `education.unlocks.buildings`. The `theTurningHeavens` row in `data/beads.json` stays for saves |
| The Astrolabe | Three ships, Observatory, Open Ocean | Three ships and Open Ocean | Follows from the rows above |
| Machinery | Crossbowman | Crossbowman. Mines +1 production. Lumber mills +1 production | `data/improvements.json`: `mine.upgrades[0].tech` from `prospecting` to `machinery`; `lumbermill.upgrades` gains `{tech: "machinery", add: {production: 1}}` |
| The Golden Roads (`theSilkRoad`) | One more trade route | Two more trade routes. Each of your trade routes pays +3 gold. Units move twice as far along roads | `techs.json` `theSilkRoad.effects`: `routeRider` `extra: 2`; add `pays` `where: "route"`, `gold: 3`; add `rulePercent` `roadStepCost` −50. All three shapes exist. The Horses resource carries the road rule at −20 |
| Bank | +4 gold. +20% gold if a trade route ends in its town | +4 gold. +20% gold in its town | `bank`: the `percentYields` scope changes from `routeEndsHere` to `hasBuilding: bank` |
| The Holy Office | Inquisitor, one charge | Inquisitor, two charges. Apostles gain +1 charge | `data/units.json` `inquisitor.charges` 2. `theHolyOffice.effects`: `unitStat` `charges` +1 for `class: {type: "apostle"}`, the shape The Wheel uses for workers. It applies to apostles made after the technology |
| Missions | Half a town's strength, 12 hexes | No change | `data/rules.json` `missionStrengthPercent` stays 50 |
| Geomancy (`prospecting`) | Mines +1 production. The Survey action | Renamed **Cartography**. +3 authority. New cities start with +3 population and +3 hexes | `techs.json` `prospecting`: `name`, `glyph`, `flavor`; `effects`: `{kind: "authority", amount: 3}` and `{kind: "foundingRider", population: 3, claims: 3}`. The id, parents, lane and column stay |

Notes for the builder:
- **The founding rider exists.** `foundingRider` (`src/sim/statecraftData.ts`) has `population` and `claims`. `claims` is "extra hexes the new town claims at once, beyond its first ring", each one the hex the border would take next. `foundCityAt` reads both through `cardFoundingRider`. Daughter Cities already carries a `foundingRider` on a technology. So "+3 hexes" is not a new shape.
- It adds to the cards that carry the same rider: The Founders' Rights (+3 authority, cities start with one extra citizen) and The Staked Claims (a new town claims every unowned hex within two hexes).
- Chemistry, the charter technology, keeps `prospecting` as its parent. Nothing moves.
- "Buried antiquities" in `data/discoveries.json` keeps `requiresTech: "prospecting"`. So Cartography also shows that second wave of discoveries on the map, as Geomancy does today. Print it among the node's gifts.
- The fifth age plan approved a flavour line for Geomancy. Cartography needs a new one.
- `docs/tech-tree.md` Part 2 is generated (`TECH_DOC_WRITE=1`). `docs/README.md`, the Compendium text fixtures and the building docs follow.

### Batch 2: the improvement ladder (data)

| Technology | Today | Ruled | Data (`data/improvements.json`) |
|---|---|---|---|
| Siegecraft (age II) | Bowman, Stone Walls, the siege rule | Also quarries +1 production | `quarry.upgrades`: `{tech: "siegecraft", add: {production: 1}}` |
| Iron Working (age III) | Legionary, Spear Wall, The Terracotta Army | Also mines +1 production | `mine.upgrades`: `{tech: "ironWorking", ...}` |
| Engineering (age III) | Aqueduct, Watermill, The Circus Maximus | Also lumber mills +1 production | `lumbermill.upgrades`: `{tech: "engineering", ...}` |
| Machinery (age IV) | Crossbowman | Mines +1 and lumber mills +1 production | Batch 1 |
| Castellany (age IV, `feudalism`) | Pikeman, Castle, Notre-Dame | Also quarries +1 production | `quarry.upgrades`: `{tech: "feudalism", ...}` |

Result by age: mine 1 / 1 / 2 / 3, lumber mill 2 / 2 / 3 / 4, quarry 1 / 2 / 2 / 3. Old Workings (mines, quarries and lumber mills +3 production) keeps its figure. The docs that say "four improvement renewals stay" change to the new count.

### Batch 3: remove the Survey action (code)

The age II Surveying charter technology is not part of this batch. It stays.

What the action touches:

| Area | What is there | What happens |
|---|---|---|
| The command | `prospect` in `src/sim/commands.ts` (the type, two switch arms, the category table, `CommandResult.prospect`) | Removed. An old save that holds the command cannot replay, so this needs one save version step |
| The rule | `prospectError`, `prospectTechError`, `prospectAt` and the "does this empire know a seam is here" reading in `src/sim/improvements.ts` (about lines 1722 to 2000) | Removed |
| Data | `prospect.tech` in `data/improvements.json` | Removed |
| Units | A worker and any explorer (the Scout) may survey (`src/sim/unitData.ts`) | The row leaves the unit sheet. Both units keep every other action |
| Tile fields | `Tile.surveyed` and `Tile.vein` (`src/sim/map.ts`). CLAUDE.md lists both as mutable tile fields | Removed, and CLAUDE.md's list is corrected |
| Map generation | Pass 8 in `src/sim/veins.ts`, `data/mapgen.json` `veins`, `docs/mapgen.md` | `veins.share` is 0 today, so no hex holds a seam. Remove the pass only if the map of every test seed stays the same byte for byte. If not, leave the pass and remove the readers |
| Resources | Rich Ore (`richOre`, a `buried` bonus row: +2 production, +1 gold) | It loses its purpose. Retire the row |
| Bots | 24 references in `src/ai/` (`plan.ts`, `value.ts`, `bot.ts`, `aiConfig.ts`): the bot plans a survey after the reveal | Removed. No knob in `data/ai.json` names it |
| Interface | The Survey row in `src/ui/unitPanel.ts`, and `controls.ts`, `tileReadout.ts`, `techRuleWords.ts` | Removed |
| Board | The survey marks (`src/art/surveyMarks.ts`, `src/flairGallery/marks.ts`) and their readers in `src/render3d/` (`sites3d`, `reveal3d`, `lens3d`, `overlays`, `badges3d`, `paintedWorks`) | The marks lose their purpose and go from the board and the flair gallery |
| Tests | `test/sim/prospect.test.ts`, `test/mapgen/veins.test.ts`, and mentions in about 20 other test files | Replaced or removed with the code |
| Cards | None reads the action. The Prospectors' Notes (Scientific, band 0: building a mine or a quarry grants its town 25 production) is about mines and does not change | No change |
| Leaders | None | No change |

### Batch 4: cards (data in `data/decks/`, then the deck sheets)

**Option 1, the counters.**

| Deck | Card (key) | Today | Ruled | Data |
|---|---|---|---|---|
| Commerce | Names in Stone (`namesInStone`) | +1% science and culture for every 200 gold you have spent buying this game, at most +30% | +1% science and culture for every 400 gold you have spent buying this game | `per` 400, delete `max`, both effects |
| Devotion | The Book of Life (`theBookOfLife`) | +1% science and culture for every 150 faith you have spent this game, at most +30% | +1% science and culture for every 300 faith you have spent this game | `per` 300, delete `max` |
| Commerce | The Spice Exchange (`theSpiceExchange`) | Every city gains +4% science and +4% culture for each different luxury you hold, at most +32% | Every city gains +2% science and +2% culture for each different luxury you hold | `percent` 2, delete `max` |
| Magisterial | The Seven Sights (`theSevenSights`) | +5% culture and science for each wonder you hold, at most +30% | +3% culture and science for each wonder you hold | `percent` 3, delete `max` |
| Expansionist | The Book of Settlements (`theBookOfSettlements`) | +3% production and gold for every town you have founded this game, at most +30% | +2% production and gold for every town you have founded this game | `percent` 2, delete `max` |
| Dominion | Spear-won Land (`spearWonLand`) | +5% production and science for each town you have captured | +3% production and science for each town you have captured | `percent` 3 |
| Scientific | The Round City (`theRoundCity`) | +1% production and culture for each citizen in your capital | +1% production and culture for every two citizens in your capital | add `per` 2 |
| Dominion | The Veterans' Roll (`theVeteransRoll`) | +1% science and culture for every rank your units have earned this game, at most +30% | No change | None |
| Devotion | The Rogations (`theRogations`) | Gains +1 faith and +1 culture each time a town starts a rite, and again for each ten turns it keeps one | No change | None |
| Expansionist | The Grain Census (`theGrainCensus`) | Gains +1 production and +1 gold each time a town grows past its largest size | No change | None |

**Option 3, band 3 to band 4.** Each row changes `band` from 3 to 4.

| Deck | Card (key) | Text |
|---|---|---|
| Common | The Long Memory (`theLongMemory`) | Your scalers gain twice as much each time |
| Common | The Good Years (`theGoodYears`) | Your bonus from spare happiness is doubled |
| Commerce | The Double Entry (`theDoubleEntry`) | Cards that pay when you buy something pay twice |
| Devotion | The Doctors of the Church (`theDoctorsOfTheChurch`) | Follower beliefs pay 150% more in your towns |
| Devotion | The Prince-Bishops (`thePrinceBishops`) | Your faith buildings yield twice as much |
| Dominion | The Huscarls (`theHuscarls`) | Elite units in a garrison give twice the per-unit garrison bonuses of your other cards |
| Dominion | The Companion Cavalry (`dominionTheCompanionCavalry`) | A unit of yours that kills a unit regains its movement and may attack again |
| Expansionist | The Age of Improvement (`theAgeOfImprovement`) | **Changed.** Today: "The bonuses your Orders give to improved tiles are doubled." Ruled: "The bonuses your cards give to improved tiles are doubled. This includes Doctrines, wonders and great people." |
| Expansionist | The Water Boards (`theWaterBoards`) | Your public works yield twice as much |
| Magisterial | The Second Summons (`theSecondSummons`) | Your great people may act twice |
| Magisterial | The Divine Proportion (`theDivineProportion`) | The bonuses your cards give great-person works are doubled |

Stay in band 3: The Second Seat (`theSecondSeat`: you may build a second copy of all empire buildings), by comment 27. The Money Lenders and The Queen of Cities also stay, by my reading of ambiguity D.

The Age of Improvement is a `cardYieldAmplifier` with `on: {test: "improved"}`. The builder must find which of `liveEffects`' sources that amplifier doubles today, and widen it to Orders, Doctrines, wonders and great people's legacies. If that needs a new field on the shape, it is a small engine change and belongs in this batch.

**Band 4 to band 3.** Each row changes `band` from 4 to 3.

| Deck | Card (key) | Text |
|---|---|---|
| Common | The Settled Realm (`theSettledRealm`) | Every town gains +2 happiness |
| Commerce | The Herring Fleets (`theHerringFleets`) | Coast hexes gain +2 culture and +1 production |
| Commerce | The Wooden Walls (`theWoodenWalls`) | **Changed.** Today: ships gain +6 strength and +1 movement. Ruled: ships gain +4 strength and +1 movement (`combatLine.amount` 4) |
| Commerce | The Feitorias (`theFeitorias`) | Each town holding your trading post gives you +1 science and +1 culture for every two of its citizens |
| Devotion | The Chapter Houses (`theChapterHouses`) | Every town with a Cathedral gains +2 science and +2 culture for each Cathedral you hold, at most +12 of each |
| Devotion | The Poor Tables (`thePoorTables`) | +1 happiness for every 20 faith you make each turn |
| Devotion | The Soldiers of God (`theSoldiersOfGod`) | Military units you buy with faith gain +6 strength |
| Devotion | The Commander of the Faithful (`theCommanderOfTheFaithful`) | +3 faith and +3 culture for each point of spare authority |
| Dominion | The Castellans (`dominionTheCastellans`) | Towns gain +6 production for each military and defensive building |
| Expansionist | The Thousand Villages (`theThousandVillages`) | +1 culture for every two citizens in your empire |
| Expansionist | The Philosophers' Peaks (`thePhilosophersPeaks`) | Each town gains +4 science for every mountain in its borders, at most +12 |
| Scientific | The Laboratories (`theLaboratories`) | Science buildings give +10% production |

Eleven go up and twelve come down. Band 3 goes from 134 to 135 live Orders, and band 4 from 56 to 55.

## 3. Answers to the three questions

**"are these in the game currently?"** Yes. All fourteen candidates are live rows in `data/decks/`, in band 3, not retired: The Long Memory, The Good Years, The Double Entry, The Money Lenders, The Doctors of the Church, The Prince-Bishops, The Huscarls, The Companion Cavalry, The Age of Improvement, The Water Boards, The Second Summons, The Divine Proportion, The Second Seat and The Queen of Cities. None is a new card.

**"Should missions appear earlier?"**
- Today a mission has no technology gate of its own. An apostle builds it for one of its two charges, and the empire must have founded a religion.
- The Apostle opens at Theology, the last column of age III (1,150 science). So the first mission comes when Theology is done. In bot games age III runs from about turn 90 to 160.
- My E.3 row did not move or gate missions. It only raised their strength at The Holy Office, and you refused that.
- To make them earlier, the Prophet (age II, The High Temple) could build one. I recommend no for now, because you think missions can be abused.

**"Maybe these become strong empire buildings that fit the theme and don't award a bead, wdyt?"** I agree. A bead from a building is a race that only a science empire wins, and wagers already pay beads to every kind of empire.

What awards a bead today, outside wagers:

| Source | Opened by | Today | The fifth age plan says |
|---|---|---|---|
| Chart the Stars (one in your empire, needs a Library) | Chronology, age II | +2 science, ships and embarked units +1 movement, a bead | Nothing |
| The Turning Heavens (one in your empire, needs a University) | Scholarship, age IV | +2 science, a great scholar, a bead | Nothing |
| The Alchemical Codex (one in your empire, needs an Alchemical Society) | Alchemy | +2 science, all units +6 strength, fortified units heal +5, a bead | "Stays." A rename to "The Book of Fires" is proposed there |
| The Magnum Opus | Alchemy | The golden bead and the win | The Great Work replaces it |
| The technology Alchemy | | A bead to each seat that learns it | "Stays" |

First proposal, one effect each. No name here is used in the fifth age plan.

| Today | Becomes | Opened by | One effect |
|---|---|---|---|
| Chart the Stars | **The Alembic** (the still of every alchemist's bench) | Chronology, needs a Library | Its town gains +1 science for every two citizens. The ship movement goes |
| The Turning Heavens | **Uraniborg** (Tycho Brahe's house of 1576, with an alchemical laboratory under the observatory) | Scholarship, needs a University | Each University you hold gives +3 science |
| The Alchemical Codex | **The Book of Fires** (the fifth age plan's proposed name) | Alchemy, needs an Alchemical Society | Your units gain +6 strength. The healing line and the bead go |

The fifth age plan keeps its own bead sources (Alchemy, The Brazen Head, The Navy Royal, Multiplication and five commissions). If wagers are to be the only source, that plan changes too. Section 5 asks.

## 4. New things the comments ask for

### (a) An age IV empire building against pressure from roads, trade routes and missions

First proposal:

| Name | Opened by | Effect |
|---|---|---|
| **The Consistory** (the church court of Calvin's Geneva, 1541). One in your empire | The Holy Office | Rival religions press your towns 50% less along roads, along trade routes and from missions |

How it sits with the two defences that exist:
- The belief Inquisition: rival religions press your towns at 70% strength (30% less), from every source. Only the founder of that religion has it.
- The Order The Holy Inquisition (Devotion, band 3): rival religions press your towns 80% less, from every source. Only a Devotion seat can draft it.
- The Consistory is narrower and open to everyone. It does not touch the pressure a rival town sends over distance. It stops the three channels that reach far: roads, routes and missions. An empire with no religion can build it.
- The figures add. With the belief, the three channels are 80% less. With the Order, they reach zero, which is the floor.

Engine: the existing rule `rivalPressurePercent` covers all sources at once. This building needs the same rule for each source (road, route, mission). That is a new field on the `pressureRule` shape, so it is a design decision under CLAUDE.md, and it needs your approval before a build.

### (b) An empire at war may pillage a mission

The rule to check against the mission build that is in progress (`src/sim/improvements.ts`, `pillageError`):
- A mission stands on land no empire owns. Today `pillageError` asks about war only when the land has an owner. So on unowned land, any empire's unit may pillage a mission, at peace or at war. Your rule is already true, and it is wider than you asked.
- If an empire's borders grow over the mission, only an empire at war with that land's owner may pillage it. The land's owner cannot pillage its own ground, but its worker can remove the mission.
- A gap: you are at war with the mission's builder, and the mission is now inside a third empire's borders. You may not pillage it unless you are at war with that third empire too.

First proposal:
- On unowned land, a unit may pillage a mission only if its empire is at war with the founder of the mission's religion. Barbarians always may. Pillage at peace is refused, as it is for another empire's farm.
- Inside borders, the land owner's rule stays as it is today.
- The mission's hex stores its religion (`Tile` in `src/sim/map.ts`), and `religionFounder` gives the empire to test.

## 5. What still needs your word

1. **The Printing House's flat yields.** Recommended: keep +2 culture, so a town with no routes still gets something. The spec above builds it with no flat yield until you say.
2. **The Money Lenders** (interest of 4% of your treasury each turn) **and The Queen of Cities** (towns of 15 or more citizens make 50% more food and production). Recommended: both stay in band 3. The other reading moves both to band 4.
3. **The bead buildings.** Recommended: approve The Alembic and Uraniborg now, with no bead. Leave The Alchemical Codex and the bead from Alchemy to the fifth age build, because that plan says both stay.
4. **The Consistory.** Recommended: approve the name, The Holy Office, and 50%, and accept one new field on the pressure rule.
5. **Pillage of a mission at peace.** Recommended: refuse it. Only an empire at war with the religion's founder, and barbarians, may pillage a mission on unowned land.

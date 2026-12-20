# Build list: the Expansionist deck (2026-12-18)

The user approved this build on 2026-12-18: *"You can proceed with the build, 1 renown a turn for great engineers approved, royal post stays at tier 1 approved. subagent is fine"*. The rulings behind every row are in `docs/flags.md`, in the sections dated 2026-12-16 to 2026-12-18 that name the Expansionist deck. This page is the list to build from. If this page and the user's words in `docs/flags.md` disagree, the user's words win.

## Rules for the build

- New and changed Orders go in `data/smallSet.json`. A changed live card is a new row with `replaces`, and the old deck row loses `small`. A cut removes `small` from a deck row, or deletes the row from `data/smallSet.json`.
- Doctrines are edited in `data/decks/expansionist.json`. A retired Doctrine keeps its row with `retired: true`.
- A new effect shape or rule is allowed where a card needs one. Keep each one small, read it in `src/sim/statecraft/evaluator.ts`, and give it a describer line. If a card cannot be built without bending another rule, do not bend it: leave the card out and say so in the report.
- Player-facing text is the text in this page, word for word, except that "joined to your capital by road" becomes "connected" as section 6 says.
- Bots must not crash on any new card. They do not need to play the new rules well.

## 1. Cards that leave the small set

| Card | Id |
|---|---|
| Commission: Break the Sod | `commissionBreakTheSod` |
| The Farming Garrisons | `theFarmingGarrisons` |
| The Ploughmen | `thePloughmen` |
| The Founders' Stores | `theFoundersStores` |
| The Common Granary | `theCommonGranary` |
| The Mill Wheels | `theMillWheels` |
| The Watercourses | `theWatercourses` |
| The Sculpted Landscape | `theSculptedLandscape` |
| Seasonal Levies | `seasonalLevies` |
| Commission: The Measure of the Land | `theMeasureOfTheLand` |
| The College Towns | `theCollegeTowns` |
| Commission: Bread and Water | `commissionBreadAndWater` (Commission: Marble for Brick takes its place) |

## 2. Live cards that change

| Card | Id | Change |
|---|---|---|
| Outposts | `outposts` | Text: "Workers may plant one outpost for each town, on an unowned hex within three hexes of its border. It claims its hex and the ring around it." One outpost for each town, and an outpost counts as a unique improvement. |
| The Polders | `thePolders` | Joins the small set at tier 3, uncommon. Text: "Workers may build one polder in each town, on a coast tile beside three of your land tiles: +3 food and +2 production, and +1 food more for each farm beside it." One in each town. It counts as a unique improvement. It no longer counts as a farm. |
| The Capital's Example | `theCapitalsExample` | 50%, up from 25%: "Your other towns build buildings your capital already has 50% faster." |
| The Mountain Sluices | `theMountainSluices` | Shared with Scientific: `decks` is `['expansionist', 'scientific']`. |
| The Daughter Towns, and the rest | | See section 3. |

## 3. New Orders

All are Expansionist. The "With" column names a second deck where the card is shared.

| Card | Tier | Rarity | Chair | With | Text |
|---|---|---|---|---|---|
| Commission: The Three Tribes | 0 | common | wildcard |  | Goal: hold three towns. Reward: +3 authority. |
| The Fish Weirs | 0 | common | economic |  | Workers may build one fish weir in each town, on a coast or lake tile beside a sea resource: +3 food and +1 production, and +1 food more for each water tile beside it. |
| The Master of Works | 0 | common | economic |  | Towns build public works 100% faster. |
| The Orchards | 0 | common | economic |  | Workers may plant one orchard in each town, in forest or jungle: +2 food and +2 gold, and +1 gold more for each forest or jungle hex beside it. |
| The Transhumance | 0 | common | economic |  | Pastures and camps gain +1 production and +1 culture. |
| The Woodwards | 0 | common | economic |  | Lumber mills and camps gain +1 production and +1 science. |
| The Centuriation | 1 | common | economic |  | Improved hexes beside a town centre gain +1 food and +1 production. |
| The Clerks of Works | 1 | uncommon | civic |  | Each public work gives +1 renown toward great engineers each turn. |
| The Daughter Towns | 1 | common | economic |  | Each town gains +1 food and +1 production for each other town of yours within six hexes. |
| The Land Registry | 1 | uncommon | civic |  | Gains +2 food and +2 production in your capital each time you build a unique improvement. |
| The Master Builders | 1 | uncommon | civic |  | You may build a second of each unique improvement in each town. |
| The Mill Ponds | 1 | uncommon | economic |  | Workers may dig one mill pond in each town, beside a river: +2 food and +2 production. It counts as a public work. |
| The Public Works | 1 | common | economic |  | Each public work gives its town +2 food and +2 production. |
| The Royal Foundations | 1 | common | civic | scientific | +2 authority and +3 culture for each empire building you have built. |
| The Royal Post | 1 | uncommon | civic |  | +1 authority for each connected town. |
| The Three-Field System | 1 | common | economic |  | A town gains +2 production for each different kind of improvement it works. |
| Commission: Marble for Brick | 2 | rare | wildcard |  | Goal: hold 10 public works. Reward: a great engineer, and each public work gives its town +2 culture. |
| The Ever-Normal Granaries | 2 | uncommon | economic |  | Each Granary gives +1 food to every other connected town within six hexes. |
| The Itinerary | 2 | uncommon | economic |  | For every two connected towns, each connected town gains +1 gold. |
| The Public Gardens | 2 | uncommon | civic |  | Each public work gives +1 happiness. |
| The Travelling Masons | 2 | uncommon | civic |  | Connected towns gain +1 science and +1 production for each different public work within six hexes. |
| The Vici | 2 | uncommon | civic |  | Your towns of 7 or fewer citizens cost no happiness. |
| The Water Tribunal | 2 | uncommon | economic |  | Improved hexes gain +1 food in towns with three or more public works. |
| Bread and Circuses | 3 | uncommon | civic |  | Citizens above ten cost half their happiness. |
| Commission: The Dodecapolis | 3 | uncommon | civic |  | Goal: hold ten towns. Reward: every town gains +3 food, +3 production and +3 culture. |
| The Colonial Charters | 3 | rare | economic |  | Towns you found start with each public work your capital holds. |
| The Provincial Assemblies | 3 | uncommon | civic |  | Every town gains +1 science and +1 culture for every two towns you hold. |
| The Roman Peace | 3 | uncommon | civic |  | While you hold eight or more towns, each of your towns gives +1 happiness. |
| The Roman Plan | 3 | rare | civic |  | For your cards, towns joined to your capital by road count as holding each public work your capital holds. |
| The Same Track | 3 | rare | civic |  | Each public work also pays its yields to every other connected town within six hexes. |
| The Staple Towns | 3 | uncommon | economic |  | Connected towns gain +15% to the yield they make most of. |
| The Lustrum | 4 | rare | civic |  | For your cards, your towns count as having twice their citizens. |
| The Million City | 4 | uncommon | economic |  | Towns of twenty or more citizens gain +20% to every yield. |
| The Municipal Charters | 4 | rare | civic |  | Each of your towns counts as two towns for your cards. |

Notes on single cards:

- **The Fish Weirs** and **The Orchards** take the place of The Fish Traps (`theFishTraps`, not in the small set), which opened both improvements with no limit. The fish weir is the `fishTraps` improvement and the orchard is `wildOrchard`. Both become one in each town. A fish weir needs a sea resource on a hex beside it.
- **The Mill Ponds** needs a new improvement, one in each town, beside a river, that counts as a public work for every card and rule that counts public works.
- **The Master Builders:** a town may hold two of each improvement that is one in each town.
- **The Land Registry** and **The Clerks of Works:** the first is a Scaler (the `tally` count), the second pays renown each turn.
- **The Roman Plan:** only for cards. A connected town counts as holding each public work the capital holds. A town that holds the public work itself counts it once.
- **The Same Track:** each public work pays its own yields again to every other connected town within six hexes. It does not copy what cards add to public works.
- **The Ever-Normal Granaries, The Travelling Masons, The Same Track:** the town that receives must be connected. The town that gives does not need to be.
- **The Travelling Masons:** a connected town counts the different kinds of public work in itself and in your other towns within six hexes.
- **The Staple Towns:** the yield a town makes most of is read before this card's own percentage.
- **The Three Tribes, The Dodecapolis, Marble for Brick** are Commissions. Marble for Brick also gives a great engineer.
- **The Royal Foundations** counts empire buildings (the `oncePerEmpire` marker).
- **The Municipal Charters** and **The Lustrum** are "counts twice for your cards" rules, in the manner of The Arte di Calimala (`goldBuildingsCountTwice`). They change what cards count. They do not change what a town or a citizen costs in authority, happiness or food.
- **The Vici, Bread and Circuses, The Roman Peace, The Public Gardens** change happiness. Read `src/sim/meters.ts` for how a town and a citizen cost happiness.
- **The Colonial Charters:** a town you found starts with each public work your capital holds at that moment.

## 4. Doctrines

The Expansionist Doctrines after the build. "Unchanged" means the live row stays as it is.

| Tier | Doctrine | Id | Text |
|---|---|---|---|
| I | The Commanderies | `theCommanderies` | Unchanged. |
| I | The Gift of the River | `theGiftOfTheRiver` | Worked tiles beside a river gain +1 food and +1 production. |
| I | Bound to the Soil | `boundToTheSoil` | Workers gain +1 charge. Unique improvements gain +2 food and +3 production. |
| I | The Ministry of Works (new; first written as The Office of Works, which is a live Order's name) | `theOfficeOfWorksDoctrine` | The first time you hold each kind of public work, gain 100 renown toward great engineers. Public works give twice their renown. |
| II | Synoecism | `synoecism` | Your towns of six or more citizens grow 30% faster. |
| II | The Georgics | `theGeorgics` | Every improved tile gains +1 food and +1 gold. |
| II | Empire Without End (was Tier III) | `empireWithoutEnd` | Abilities that count towns within a range reach 3 hexes further. Towns within six hexes of your capital gain +3 production and +2 culture. |
| II | The Royal Road (new) | | Connected towns gain +1 production for each public work in your capital. |
| II | The Corvée (new) | | A levy in one town also pays every connected town within six hexes half as much. |
| III | Crop Rotation | `cropRotation` | Unchanged. |
| III | The Free Imperial Cities (new) | | Your towns of ten or more citizens cost no authority. |
| III | The Builder Kings | `theBuilderKings` | When a great engineer rushes a build, every connected town within six hexes gains the same production. |
| III | All Roads Lead to Rome | `allRoadsLeadToRome` | Your capital gains +3% production and gold for each connected town. |
| III | The Planted Towns | `thePlantedTowns` | Towns you found from now on supply 4 happiness and gain +1 culture for every 3 hexes from your capital. |
| IV | The Physiocrats | `thePhysiocrats` | Unchanged. |
| IV | The Hydraulic Empire | `theHydraulicEmpire` | Unchanged. |
| IV | The High Towns | `theHighTowns` | Unchanged. |
| IV | The Cathedral Lodges | `theCathedralLodges` | Manufactories and the hexes beside them pay twice their yields. |
| IV | The Mandarinate | `theMandarinate` | Each point of spare authority gives +1% science and culture. |
| IV | The Inward Roads | `theInwardRoads` | Connected towns gain +20% science and culture. |

Retire: The Highland Clans (`theHighlandClans`), The Censors (`theCensors`), The Contented City (`theContentedCity`), The Curator of Waters (`theCuratorOfWaters`), Human Sacrifice (`humanSacrifice`).

Notes:

- **Empire Without End:** the range rule applies to abilities that count or pay towns within a range: The Daughter Towns, The Ever-Normal Granaries, The Travelling Masons, The Same Track, The Builder Kings, The Corvée, and its own second clause. It does not apply to Outposts, The Staked Claims, or anything that claims or places things.
- **The Corvée:** a levy that pays production pays each connected town within six hexes half of that production. A levy that raises a unit or a settler pays nothing more.
- **The Builder Kings:** the production the engineer's act adds to the build is also added to the front build of each connected town within six hexes of that town.
- **The Planted Towns:** only towns founded after the Doctrine is taken.

## 5. Rule changes

- **One in each town.** The fish weir, the orchard, the polder and the outpost join the improvements that are one in each town. Terraces keep no limit (the user, 2026-12-17: *"let's keep it as no limit for now"*). An outpost stands outside the borders, so it counts for the town whose border it is nearest to.
- **The Harbour** becomes a gold building and stops being a public work, as the Lighthouse is. The public works are then the Granary, Aqueduct, Watermill, Garden, Public Bath and Cistern (and The House of Fire where a seat has it).
- **Renown.** Every public work gives renown toward great engineers. The Watermill keeps 2 a turn and the Public Bath keeps 1. The Granary, Aqueduct, Garden and Cistern gain 1 a turn.

## 6. The word "connected"

A **connected town** is a town joined to your capital by road, and the capital itself. Garden Provinces already says "Connected cities". The user ruled on the capital on 2026-12-19: *"The capital should count as a connected town."* (`docs/flags.md`). So every card, Doctrine, belief, legacy and tech effect that pays connected towns pays the capital, and every one that counts them counts it.

- The capital is connected with or without a road.
- The gold ledger does not change. The "City connections" line (`connectedCities`, `roads.ts`) still leaves the capital out, because the capital pays no connection gold.
- The `notConnected` scope still does not admit the capital.
- The Roman Plan lends the capital nothing, so its own public works are not counted twice.
- The cards that pay "every other connected town" (The Same Track, The Ever-Normal Granaries, The Corvée, The Builder Kings) can now pay the capital. A town never pays itself.

- Every live small-set card and every Expansionist Doctrine that says "joined to your capital by road" says "connected" in its place. For example The Road Towns: "Connected towns gain +4 production and +1 happiness."
- The term gets a hover note and a Compendium line, as a keyword does: "A connected town is your capital, or a town joined to your capital by road."
- The Pilgrim Roads keeps its meaning: such towns count as connected for your cards.

## 7. After the build

- Bump the save schema if any state shape changes.
- Do not record the test games. The orchestrator records them after the build is read.
- Update the deck sheet `docs/decks/expansionist.md`, `docs/orders-and-doctrines.md` and `docs/README.md` where a sync test or a count needs it.

## Built (2026-12-18)

Everything on this page is built, and no card was left out. Notes:

- The new Tier I Doctrine is named **The Ministry of Works**, because a live Order is called The Office of Works.
- As first built, the capital was not a connected town. Since the ruling of 2026-12-19 it is one (see section 6).
- The Granary, Aqueduct, Garden and Cistern give their renown through a `renown` effect on the row, not the row's `renown` field, because `buildingUpkeep` charges gold upkeep to rows with that field.
- The six-seat standard recording ends at turn 106 now (one seat completes the Magnum Opus), so its late position moved from turn 107 to turn 101 (`LATE_BOT_TURN` in `test/sim/recordedGameSpecs.ts`).

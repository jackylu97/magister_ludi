# Magister Ludi — the briefing

**Read this first.** It is the whole game in current-state terms: what each rule
*is* today, which doc is its reference, which module is its home, and what is
still open. No history — where a rule came from lives in `docs/history/`, and you
should open that only when you need the *why*.

The engine's hard rules and traps are `CLAUDE.md` (auto-loaded; not repeated
here). The condensed design state is `docs/design-notes.md`. Open rulings are
`docs/flags.md`. The interface's design language is `docs/design-specimen.html`.

---

## The game

A browser Civ V-style 4X. TypeScript + Vite, deterministic simulation, a
procedural toon-shaded 3D diorama, and every balance number in `data/*.json`.

The first four ages are **I Omens · II Heroes · III Empire · IV Cathedrals**.
Age V opens when an empire learns Alchemy or takes a Tier V Order. It adds
the Great Work, three funded stages followed by a seven-turn Projection. Theme: the magister's
study; hermetic, renaissance-punk, "vaguely alternate history". Names are
mythologised, never historically over-specific.

Single-player against bots is the product; hot-seat is the dev harness; netcode
comes after a playable core and a good AI.

Camps unlock with Husbandry. Their resource requirements, yields and charge cost are unchanged.

## Beta difficulty

A game's optional `GameConfig.tier` selects the cumulative rules in
`data/difficulty.json`. A missing tier and zero both use the standard rules.
`Player.isHuman` identifies each human seat. The other real seats are rivals.
Every seat in an Arena or spectator game counts as a rival.

Growth modifiers apply to the food surplus. Production modifiers apply at the
empire percentage stage. Build prices use the same breakdown for the queue and
for purchases priced from production. Order rarity changes the initial weights
before rare-card modifiers.

An age-close wave uses the opening camp sweep's count, spacing, visibility
and world cap. Each new camp needs room for its band. Existing camps remain.
New units first act on the next turn.

## The loop and the turn

- **Turns are simultaneous.** Each player has `turnEnded`; resolution runs when
  all of them have. There is no `currentPlayerIndex`. The UI gates input to
  `localPlayerId`, which is a UI concept and not a rule.
- **Every mutation flows through `applyCommand`** (`src/sim/commands.ts`) or the
  end-of-turn phases it invokes (`src/sim/turn.ts`, a fixed order). Commands are
  plain JSON, carry `playerId`, and validate FULLY before mutating — a rejected
  command leaves the state byte-identical.
- **Determinism is sacred.** Same config + command log ⇒ bit-identical state. A
  save is `{config, log}` and replays; `SCHEMA_VERSION` gates it. Iterate arrays,
  never Map/Set order. Contention resolves by log or sweep order.
- **Phase order** (`turn.ts`) leads with `settleDiplomacy` and runs through
  religion, yields, production, research, renown, `worldClock`, `wagers`,
  `census`, and near the end `chronicle` (one row of figures a turn). `collectYields` prices every city before any bank is touched.
- **Timed effects are comparisons, never countdowns.** `TimedEffect` carries an
  absolute `expiresTurn`; `pruneTimedEffects` is a broom. Seals, stamps and
  purchase marks all work the same way — nothing ticks.
- End Turn is three beats in the UI (marches → turn card → camera), timed by the
  renderer's `pendingAnimationMs()`. `firstBlocker` (`turnBlockers.ts`) is what
  raises a prompt before the turn can end; the HUD bullet below lists the
  passable ones (an idle trader, "Renew rites").

## The map and the starts

Reference: **`docs/mapgen.md`** · data: `data/mapgen.json` · code:
`src/sim/mapgen.ts` and `src/sim/mapgen/`.

- `generateMap(seed, sizeName, overrides?)` is a **pure function of its three
  arguments**. The map is not stored in a save; it is regenerated, so anything
  that made the map is in the config.
- **Nothing may regenerate a tile mid-game.** Features and resources are placed
  once, in `newGame`. The only mutable tile fields include `improvement`, `improvedOn`, `damagedImprovement`, `feature`,
  `discovery`, `road`.
- A pillaged work stops providing yields, resource access and bonuses. Orders
  count the tile as unimproved. Damaged models and ash mark the site. Land
  improvements also show embers on the turn of the raid. Crossed spears mark
  the site on the map. The
  tile panel names the damaged work. A worker
  in its own territory can repair it, including a great person's work or a
  fishing boat. Repair uses the worker's remaining movement and costs no
  charge. It restores the original construction turn. It gives no build
  rewards and restores no road. A new improvement replaces the damaged work.
- Generation is two noise fields plus ordered passes: the pangaea mask and its
  island belt, terrain and hills, forest/jungle and the clearings punched through
  them, lakes, coast, the shelf chains, rivers, floodplains, freshwater, then
  resources. Only rivers and resources roll the map's dice; the woodland pass
  keeps seed-keyed streams of its own so it disturbs neither.
- **Start positions are not a generation pass.** `chooseStartPositions`
  (`startPositions.ts`) derives them from the finished map and rolls nothing.
  Spacing is `spacingFactor × √land`, clamped between a floor and a ceiling; four
  fairness guarantees hold, and a leader's start bias runs in three stages.
- `mapgen.html` is the experimental loop — every tunable, live, with an override
  seam. The doc's tunable tables are sync-tested against the data
  (`test/mapgen/mapgenDocSync.test.ts`).

## Yields — the sequence

Reference: **`docs/yields.md`**, the sequence of record · code: `src/sim/yields/`
(`hex.ts` · `town.ts` · `empire.ts` · `stages.ts`, a one-way chain).

- **Rule 5: a total is the fold of a labelled list**, never computed beside it.
  Three verbs and only three — `explainX` returns the list, `foldX` is its one
  sum, `readX` is the memo and lives in `src/sim/readings.ts` alone
  (`test/sim/verbs.test.ts` is the register).
- **Percentages compound across two stages, never inside one**:
  `(base + flats) × (1 + Σ city%) × (1 + Σ empire%)`. Yields are exact decimals;
  rounding is the surface's.
- Twenty steps: fourteen per town (the centre, the worked hexes, the cards' city
  lines, the luxuries, the specialists, the arriving routes, the palace, the
  buildings, the cards' building shares, the conversions, the percent list, the
  two stages, the unrest gate, then the moves: the food surplus a card moves
  into production, and the production a rite moves into culture) and six per
  empire (the luxuries' empire
  signatures, the caravans abroad, the treasury's ledger, the cards' empire
  payouts, the empire stage, the banks). The order is pinned against the source
  by `test/sim/yieldsDocSync.test.ts`.
- **The unrest gate** (step 13) holds a town in unrest at nothing in production,
  science and culture (`rules.war.unrest.halts`). It runs after both stages,
  because percentages sum inside a stage and could not zero a voice; the city
  panel prints it as one line under the stages.
- **A building's package** (batch R2b, `explainBuildingPackage`): its row,
  its own lines (flat or counted, batch R2d), plus every line a card or a
  luxury puts on it in the town (a line whose scope names it, a line counted
  by its kind, its category or its public-work marker in the town, a luxury's
  helping on its category).
  Every live source counts but a rite.
  - The building shares of step 9 are taken over the package, so a doubler
    on altars doubles "+2 science on altars", and a doubler on the
    Cathedral School doubles its counted science.
  - A building **supplies** a voice when its category is that voice or its
    package pays it (`buildingSupplies`). Every reader of "a building that
    pays X" asks this (batch R2d): the `hasBuildingYielding` scope, the
    `buildingsSupplying` count, a building share's `pays` selector and
    al-Khwārizmī's faith purchase. The old `scienceBuildings` count is
    retired. The bots price a share over the package.
  - "Supplies" is a game term: the describers mark it (`[[concept:supplies|…]]`)
    and the Compendium's Concepts shelf defines it (`concept:supplies`).
- **One-time grants are modifier-immune.** Everything pays through a
  `settle…Windfall`; `windfallPayout` composes base + every rider into one
  printed figure before banking.
- The register at the foot of `docs/yields.md` says where every card kind that
  pays a yield lands. A new kind joins it or the sync test fails.
- **The land cards' ground** (Expansionist batch E3).
  - A hex can carry **lasting marks** (`Tile.marks`, written only by `markHex`).
    What a mark pays, and while what stands on the hex, is
    `rules.improvements.hexMarks`; the hex fold adds it after the works. The
    Raising of the Land and The Coming of the Water write marks through a
    windfall rider's `mark` grant and `markTownLand` (`cities.ts`).
  - A farm can **count as having fresh water** by its empire's law or a work
    beside it (`farmWaterOf`: The Water Courts, along a chain of farms; a
    Qanat, on the hexes beside it). The Irrigation renewal, the farm's
    placement on dry ground and the cards' `freshwater` test read it. The
    Watercourses' one-step relay from a river farm went in batch DS3; the
    card now pays a farm on fresh water.
  - A hex question can ask what the tile alone cannot (`GroundFacts`: the
    empire asking, its farm water, which town centres hold a wonder, and since
    Dominion batch D7 where its fortified military units stand), so two
    tile tests are new: `river` and `wonderTown`. A third, `surfaced`, left
    with the Survey action on 2026-11-27.
  - Since Magisterial batch MG15 a tile test can ask whether a hex's
    great-person work stands on a straight line of works (`workLine`, with a
    `length`): along one hex axis, with no gap, every work in the asking
    empire's borders. `workLinesOf` finds the lines once for the board, in
    tile index order, and remembers them on the economy clock; the test reads
    them through `GroundFacts.workLine`, so the hex fold asks a lookup and
    never a walk (The Processional Way).
  - The Gilded Country adds gold to each tile that already makes at least one gold.
    Its threshold reads the other additive tile lines, including lines from
    cards. Tile percentages apply after the bonus.
  - An Order amplifier with a tile test (`CardYieldAmplifierEffect.on`, The Age
    of Improvement) raises the Orders' hex lines on those hexes only. Since
    Magisterial batch MG10 an amplifier's share of a hex line keeps the line's
    own multipliers (`hexMultipliers`), so a line paid for each neighbour that
    passes a test is raised for each such neighbour (The Divine Proportion on
    The Siting Masters).
- **The works a seated card opens** (Expansionist batch E4).
  - A row marked `unlockedByCard` is open to a seat's workers while a seated
    card names it (`unlocksImprovement`, read by `cardUnlocksImprovement`). A
    work built stays when the card leaves. Three rows: the Keep (`townKeep`,
    The Keeps), the polder (The Polders) and the outpost (Outposts).
  - The Keep is one in each town (`onePerTown`), pays what the hexes around it
    pay (`copiesNeighbours`; `GroundFacts.copiedHexes` finds them: your hexes,
    never a town centre or another Keep), and gives whoever defends its hex
    +5, the citadel's line (`defense`).
  - The polder goes on coast beside three of your land hexes (`landBeside`).
    Since the Expansionist build of 2026-12-18 it is a unique improvement, one
    in each town: +3 food and +2 production, and +1 food for each farm beside
    it. It no longer yields or counts as a farm. The hex stays water.
  - The outpost goes only on unowned wild ground within three hexes of the
    borders (`beyondBorders`). When it is built, it claims its hex and the
    unowned ring around it for the nearest town (`claimsUnowned`,
    `claimGroundForWork` in `improvements.ts`). A town founded on it takes that
    land (`foundCityAt`), and the outpost goes.
  - The fish weir (`fishTraps`), the orchard (`wildOrchard`), the polder and
    the outpost are one in each town (`onePerTown`). An outpost stands outside
    the borders, so the limit counts it for its nearest town (`workClaimant`).
    The Master Builders (`secondUniqueImprovements`) raises the limit to two
    for every such row: `uniqueWorkLimit` and `townWorkCount` in `cities.ts`
    are the one reading, used by the build, the repair, the UI site list and
    the bot.
  - A row may need a hex beside it that passes a tile test (`besideTile`,
    refused in `improvementGroundError`). The fish weir needs a water hex with
    a resource beside it.
  - The mill pond (`millPond`, The Mill Ponds) is a work that counts as a
    public work (`ImprovementDef.publicWork`). The public-work counts
    (`publicWorksInTown`, `publicWorkKindsInTown` in `statecraft/evaluator.ts`)
    read the town's public-work buildings, its mill-pond hexes, and the kinds
    The Roman Plan gives every town. The Harbour stopped being a public work in
    the same build, and is a gold building.
  - The Wide Country's tally is `hexClaimed`: hexes claimed by an outpost, a
    cleared camp or buying. Its reward is D6's citizens to the smallest towns.
- **The Expansionist build of 2026-12-18** (`docs/plans/expansionist-build-2026-12-18.md`)
  added these rules. The cards are in the small set (`data/smallSet.json`).
  - **Connected** is one keyword (`connectedWord()` in `describers.ts`, the
    Compendium's `concept:connected` entry): one of your towns that holds your
    established trading post (the user's ruling of 2026-12-26), and the capital
    itself (2026-12-19). Roads do not decide it. The `connected` scope admits the
    capital first, with or without a post. `connectedCities` (`routes.ts`) leaves
    the capital out, because it pays no connection gold, and the `notConnected` scope still does not admit it.
  - **Counts in range.** A city count may carry `range` (`CardPaysEffect.range`):
    `townsInRange`, `buildingsInRange` and `publicWorkKindsInRange` count the
    town's own and the towns within that many hexes. The `townRangeReach`
    rule (Empire Without End) adds to every range, the `nearCapital` scope
    included (`townRangeReach`, `townsInRange` in `statecraft/evaluator.ts`).
  - **Small towns are paid more** under The Municipal Charters
    (`cardYieldAmplifier` with `reads: 'townCards'`): in a town of 9 or fewer
    real citizens, the flat yields that Orders, Doctrines and commission rewards
    pay to a town are 50% larger. The extra is its own labelled line. Hexes,
    routes, percentages, happiness, authority and strength do not grow.
  - **A citizen counts twice** under The Lustrum (`citizensCountTwice`,
    `cardTownSize`): the population counts and the population scopes. A scope
    with `trueSize` reads the real size.
  - **Citizen relief** (`meterRule` `citizenRelief`, `cardCitizenRelief`,
    read in `meters.ts`): a town gets back a percentage of the happiness its
    citizens cost, for all of them (The Vici, with a scope) or only for those
    above a size (`above`, Bread and Circuses). All reliefs together never pass
    the town's citizen line.
  - **Production for connected neighbours.** `payConnectedNeighbours`
    (`cities.ts`) pays production to each connected town within a range: half
    a levy's production (`levyPaysConnectedNeighbours`, The Corvée Doctrine)
    and the same production as a great engineer's rush
    (`engineerRushPaysConnectedNeighbours`, The Builder Kings). It is entry 38
    of the `refreshCityDerived` register.
  - **Public works shared between connected towns** (`publicWorksPayConnectedNeighbours`, The
    Same Track): a connected town is paid the row yields of the public-work
    buildings of each other town within the range (`sharedWorkLines`, called
    from `explainCardCityYields`).
  - **The capital's public works counted in connected towns**
    (`connectedTownsShareCapitalWorks`, The Roman Plan): for the cards' counts,
    a connected town holds each kind of public work the capital holds
    (`romanPlanKinds`). The capital itself is lent nothing.
  - **The largest voice** (`percentYields` with `yield: 'largest'`, The Staple
    Towns): the percentage lands on the voice the town makes most of, read
    from `explainCity` with both stages applied.
  - **Renown for public works** (`RenownShareRows.publicWork`, The Office of
    Works Doctrine). The Granary, the Aqueduct, the Cistern and the Garden
    (and the Tetzcotzinco, which keeps the Garden's effects) each pay +1
    engineer renown a turn through a `renown` effect on the row, not the
    row's `renown` field. A building with that field pays gold upkeep
    (`buildingUpkeep`), and the build list did not ask for upkeep.
- **What a hex is worth as a place to put a town** is one reading in the same
  three verbs: `explainSite` / `foldSite` (`src/sim/sites.ts`) over the ring's
  hexes through the seat's own eyes, the water, the seams, the coast, the hills
  and how crowded it is, with `readSites` in `readings.ts` the memo that ranks
  the seat's charted, foundable ground. The settler lens's markers, the hover
  card's words and the bot's own settler all read it (`rules.sites` holds the
  ring and the weights; `site.ringRadius` and `site.yieldWeights` left
  `data/ai.json` when it landed, so there is no second weight table).

## Cities, production and purchases

- A city's non-arithmetic self lives in `src/sim/cities.ts` — territory,
  ownership, founding, citizens, growth, borders, the resource clauses, the tile
  purchase. Its arithmetic is `src/sim/yields/`.
- **Production costs are one standard** (**`docs/production-costs.md`**):
  `sizeHammers[size] × columnRate ^ (column − 1)`, floored once, then the
  once-per-empire line and a unit's escalation ladder. A row carries a **size**
  (small/medium/large/wonder; light/line/heavy/engine/settler) and **never a
  figure** — a row with `cost` on it fails a register test. The column reads the
  unlocking tech, or the row's own `column` where the tree names nothing.
  `columnRate` is 1.31. A city project costs a figure by its owner's research
  age (`production.projects.hammersByAge`); the Great Work project keeps a flat
  `cost`.
- **Town buildings for each age** (the user's rulings of 2026-12-21,
  `docs/plans/town-buildings-2026-12-21.md`, schema 286). Each kind of town
  building has a row in most of the first four ages. The rows and their
  technologies are in `docs/tech-tree.md`.
  - New rows: the Well (Mining), the Kiln (Pottery), the Tablet House
    (Writing), the Theater (Rhetoric), the Gymnasium (Mathematics), the Guild
    Hall (Guildhalls), the Temple (Theology) and the Bimaristan (Natural
    Philosophy). The Well and the Bimaristan are public works.
  - Moved rows: the Monument to Calendar, the Library to Chronology (and it is
    now medium, with +1 science for every 4 citizens), the Watermill to
    Irrigation, the Public Bath to Engineering, the Workshop to State
    Workforce, the Armoury to Machinery and the Cathedral to Castellany.
  - **The old Temple row is now the Altar** (id `altar`, The High Temple). It
    keeps its faith, its free reroll and its hold on its town's religion. The
    new Temple row (id `temple`) gives faith and culture and no card names it
    yet. The age 2 culture building is now the **Festival Court** (id
    `festivalCourt`, was the Amphitheater).
  - **No building needs another building.** `BuildingDef.requiresBuilding` and
    its readers are gone. `requiresSite` stays: it is a condition on the town.
  - **A row may count as two kinds** (`BuildingDef.alsoCategory`): the Shrine is
    faith and science, the Gymnasium science and military. Every "is this an X
    building" question asks `isBuildingOfCategory` (`buildingData.ts`), and
    `test/sim/buildingKinds.test.ts` reads the source to keep it the one
    reader. `category` alone files the row (the build list, the city panel, the
    Compendium heading).
  - **A Cathedral needs a town that follows a religion**, of any founder
    (`BuildingDef.requiresReligion`, read in `buildError`). The queue and the
    purchase are refused in other towns. A Cathedral that stands stays, and one
    already in a town's queue stays legal and finishes.
- **Beakers and hammers are committed to the thing they were spent on.** Progress
  is per technology (`Player.techProgress`) and per queue row
  (`City.itemProgress`); switching starts the new thing at nought and the old
  thing is still standing when you come back. Overflow is the opposite rule and
  follows the *queue*.
- **A queue completes as much as it can pay for in one turn** (ruled
  2026-11-23, `docs/flags.md`). `settleProductionQueue` (`cities.ts`) and
  `settleResearchQueue` (`tech.ts`) are loops around the one-row routines
  (`settleProductionPlan`, `settleResearch`). The remainder of each row pays
  for the next row at once.
  - Production stops at a row the basket cannot pay for, at a hold (population,
    resource, no hex for the unit), or at an empty queue. A guard ends the loop after as many steps as the queue had
    rows.
  - Research stops when the pool cannot pay or the queue is empty. With an
    empty queue the pool is kept.
  - The end-of-turn phases and every windfall (`settleProductionWindfall`,
    `settleResearchWindfall`) go through the loops, and both return every
    completion as a list. Each completion is reported.
  - The Common Purse doubles the remainder of the first completion of a
    settlement only.
- **A card's payout fills its bar on the trigger** (ruled 2026-12-25). After
  each accepted command and each end-of-turn phase, `settleFreshPayouts`
  (`freshPayouts.ts`) settles every bar that a card paid into and the trigger
  did not check: food, production, science and culture. Food from a one-time
  grant adds as many citizens as it pays for (`settleGrowthChain`). A town's
  own harvest still adds at most one citizen a turn. The function relies on
  `CardPayout.fresh`, so a new place that pays a card must pay through
  `payWindfallGrants` or call `logCardPayout`.
- **A lost wonder race** pays back, as gold, what each losing town banked
  toward the wonder, at any position of its queue (`refundBeatenWonders`).
  Since Magisterial batch MG9 a town whose owner holds `wonderHammersMoveOn`
  (The Envious Eye) and lost to a rival keeps the hammers toward its new front
  row instead, and settles through `settleProductionWindfall`. A town with an
  empty queue still takes the gold.
- **Five simpler rules** (the user's ruling of 2026-11-23, `docs/flags.md`,
  "Eight simpler rules", items 1, 2, 3, 6 and 8; schema 265). War weariness and
  the one-unit stamp are described below; the other three are:
  - **A hex costs its ring's base times the buyer's age.**
    `rules.cities.tilePurchase.ringBase` is 30, 30, 30 and 60 (the outer ring),
    and the age counts from 1 (`highestAge`). `explainTilePurchase` lists the
    ring's base and what the age adds, then any card or building discount. The
    era term, the rounding and the surcharge for each hex bought before are
    gone. `Player.tilesPurchased` is still counted for the beads and the bots.
  - **Unhappiness slows growth.** Below 0, towns grow 75% slower
    (`meters.growthStifle`). At −10 or below, towns do not grow. The yield
    loss below zero is a slope since 2026-11-25 (see "A meter below zero
    costs a share for each point", below).
    The bonus steps stay (+10% at 5, +20% at 10).
  - **The growth stifle is its own step.** `explainGrowthPercent` sums the
    difficulty, dry-town and card lines, and the happiness stifle (its line
    carries `ownStep`) then multiplies what is left (`foldGrowthFactor`). So a
    dry town (−30%) below zero (−75%) grows at 0.7 × 0.25 of its surplus. The
    city panel prints the stifle as a multiplier ("Happiness ×0.25"). The user
    allowed this one break of the rule that percentages in one stage add.
  - **Debt lowers science and culture by 20%** (`rules.upkeep.debtPercent`,
    was 25%). Units still disband below −10 gold.
- **A meter below zero costs a share for each point** (the user's ruling of
  2026-11-25, `docs/flags.md`, "Deficits of happiness and authority: one slope
  each"; schema 268). `deficitPercent` (`meters.ts`) reads
  `rules.meters.deficit`, and `DEFICIT_YIELDS` says which yields fall:
  - happiness: gold, science, culture and faith fall 2% for each point below
    zero, in the whole empire;
  - authority: production, science and culture fall 4% for each point below
    zero;
  - each loss stops at 75%. A meter at a fraction pays the same fraction of
    the rate, rounded to a tenth of a percent.
  - The loss is one "Happiness" or "Authority" line for each yield at the
    empire stage (`meterEffects`, `empirePercents`), so the city panel, the
    Ledger and the top bar print it. `meters.tiers` holds only the two bonus
    steps now, and the −20% step at −10 is gone on both meters.
  - Unchanged: the growth stifle, the border freeze and the bar on hex
    purchases at any authority deficit, and the bonuses at +5 and +10.
- **Purchases** (`purchase.ts`): `purchaseItem {cityId, item, currency}`, gated by
  `explainPurchaseCost` + `purchaseError`. A row naming its own bank sells only
  there; everything else sells for gold at `goldPerHammer` × the full production
  cost. **A city buys one unit per turn**, in any currency, by one absolute
  stamp (`City.purchasedUnitTurn`; the user's ruling of 2026-11-23, schema
  265). Buildings are uncounted.
  - A purchased unit takes its free city slot. If that slot is full, the
    city needs a legal adjacent tile and must be free of siege. The game
    checks in map neighbour order before payment and applies arrival effects.
  - **A wonder is not for sale** unless one of four lifts opens a bank for it,
    each a clause of the one refusal in `purchaseError`: the Valley of Kings
    in its own town and The Pious Masons for a wonder at least half built
    (faith), The Gilded Scaffold (gold), and since Magisterial batch MG11
    Magnificence (culture, `cultureBuysWonders`). Every other gate still runs.
    Great Work points have a separate purchase in the capital.
  - **Culture is the third bank** (`PurchaseCurrency`, Magisterial batch MG11).
    It buys only the world wonder at the front of a town's queue, under
    Magnificence, and it is the one price that is not the full cost: one
    culture (`production.culturePerHammer`) for each hammer the wonder still
    needs. The banked hammers are used, not passed to the next item. The
    culture comes from the draft pool (`spendCulture`), so it never opens a
    draft. It is not gold or faith spent: no spending record or gold tally
    moves, and the purchase moment fires with no gold on it. The purchase
    riders apply to it as to the other banks. The city panel's price column
    shows a culture cell on that one row (`PRICE_BANKS`, `priceCell.ts`).
- **City projects complete** (the user's rulings of 2026-12-20,
  `docs/plans/city-projects-2026-12-20.md`). Five rows: The Harvest Feast
  (food), The Fair (gold), The Symposium (science), The Festival (culture) and
  The Procession (faith).
  - The cost is the owner's age in `production.projects.hammersByAge`
    (`projectCost`). When the town has paid it, the row leaves the queue like a
    building, and the town may queue it again.
  - On completion (`completeProject`, `cities.ts`) the project pays a burst of
    its yield (cost × the row's `burst.multiple`, floored once, a one-time
    grant that no percentage changes), renown (`renownShare` × cost, toward the
    row's `renownFamily` or none), and a ten-turn effect on the town.
  - The effect is the row's `effects`, hung on `City.timed` as entries that
    name the project (`stampProjectEffect`), so its lines are labelled
    "Project · The Fair". The same project in one town starts its turns again
    and does not stack; different projects add up.
  - A gold spark on your city banner means the city is celebrating. Hover
    over the banner or focus the badge to see each active project and its
    turns left, soonest first. The red gate beside it shows a siege.
    The spark disappears when the last project effect ends.
  - A great person's act holds a project (`holdProject`, `actHolding`;
    section 6 of the plan). The scholar holds The Symposium, the artist The
    Festival and the merchant The Fair, in every town the owner holds. The
    engineer holds The Harvest Feast in the one town its production goes to.
    Each town gets the burst at the owner's cost by age and the ten-turn
    effect, through the same stamp, and no renown. The card boost on an act
    (`greatPersonAct`) raises each burst. The four projects are
    `rules.greatPeople.*Project`.
  - Completion riders and cards do not read projects yet. `completeProject`
    marks the place where a later build announces the completion.
  - The Great Work project does not change: it never completes.
- Buildings' non-yield facts are read in one place, `buildingEffects.ts`.
- **Levies** (`levies.ts`, batch L): `levyCitizen {cityId, use}` spends one of a
  town's citizens. What it buys comes only from held cards (the `levy` effect
  kind, read in `evaluator.ts`): `production` (hammers equal to the food the
  citizen took to grow), `muster` (best melee unit, trained),
  `conscript` (best melee unit, not trained), and since Expansionist batch E1
  `worker` and `settler` (not trained) and `wonder` (that food as hammers, sent
  to the nearest other town with a world wonder at the front of its queue). A
  `science` use (beakers equal to that food) went in batch R1, when The Terraces
  of Moray became a rider on the `levy` moment. Since batch DT19 there is also `rite`
  (Human Sacrifice, in the capital): the command names a rite (`rite`), and
  `sayRiteOverRealm` starts it in every town the seat holds, as the great rite
  does, for the citizen alone, with no faith and no prophet. A rite that acts at
  once is refused (`realmRiteError`, shared with the great rite's gate). A
  card's `after` hangs timed effects
  on the town (Seasonal Levies); `returnsAfter` sends the citizen home later
  (The Mit'a: `CityLevyRecord.returns`, given back by the `levyReturns` phase
  with no growth riders); `noWaitEvery` lifts the wait on some turns of the
  world's calendar (The Slack Season). One levy per town per
  `rules.cities.levy.everyTurns`, shared by every use, from the absolute stamp
  `City.levy.turn`; a card may shorten it for every use (`every`, Human Sacrifice:
  `levyStandingWait`) or for its own use at war, and the shorter applies. The citizen
  leaves through `loseCitizen` (the famine's routine), and `recordLevy` counts
  it (`Player.citizensLevied`, The Labour Rolls). A piece a levy raises carries
  the use as `Unit.levied`, which a stamp or a combat line can narrow to (The
  Trained Bands, Watch and Ward). Cards marked "Needs a levy"
  (`OrderDef.needsLevy`) are dealt only to a seat holding a card that grants a
  levy, Order or Doctrine. Refusals are `levyError`, and `levyLineError` is its
  half with no rite named; the city panel's levy buttons and their confirm are
  `src/ui/levyMenu.ts`, and the rite line's confirm lists the rites. Bots
  levy too: see **The bots**.
- **A town's reach and its mountains** (Expansionist batch E3). How far a
  town's citizens reach is `workRadiusOf`: the rule book's work radius, and one
  ring more under The Common Domain's `widerReach` city rule (towns of ten). It
  bounds the hexes a town works and the hexes it may buy. The Mountain
  Terraces' `workMountains` city rule lets citizens work mountains
  (`isWorkableTile`). A great person's act pays its riders in the town where
  the act landed.
- **How a town places its citizens** (`assignCitizens`): honoured pins first,
  then the best hexes by a sheet, ties to the lower tile index.
  - A town with no focus uses the default sheet, `rules.cities.citizenWeights`,
    read at the owner's age by `citizenWeightsFor`. It weighs all six yields,
    and food counts for less in each later age (the user's ruling of
    2026-11-22; the figures are the bots' `weights` of that day, times five).
  - A focus (food, production, gold) uses its sheet in
    `rules.cities.citizenFocusWeights`, and is refused if it leaves the town
    short of food.
  - A town the default placement leaves short of food swaps hexes toward food
    until it is fed (`feedTown`). Then Avoid growth trims the surplus
    (`capFoodSurplus`). Neither trim moves a pinned hex.
  - Details: `docs/city-screen.md`, "Citizen focus pane".
- **Each hex belongs to one town** (`state.tileOwner`), and a town's citizens
  work only its own hexes inside its reach (`assignableTiles`).
  - **A pin may take a hex** from another town of the same empire (the user's
    ruling of 2026-10-17, `docs/flags.md` (aaaaaaa)). `takeableTiles` is the
    one list: inside the town's reach, owned by another town of the empire,
    workable, not a town's centre, and not a second "at most one per town" work
    for this town (`doubledWork`; The Keeps).
  - `setLockedTiles` checks every pin first. Then `takeTile` moves the hex,
    the losing town drops its pin there, and both towns are re-seated in the
    same command (entry 1 of the mid-turn register).
  - The hex stays with the town that took it when the pin is lifted. The
    automatic assignment, and so the bots, never take a hex.
  - The city screen pins a takeable hex like an own one, and the hover readout
    says "Take from" and the town's name (`takeHint`).
  - Three writers give a hex to a town: `claimTile` (a hex nobody owns),
    `takeTile` (a hex of another town of the same empire) and, since
    Magisterial batch MG16, `seizeTile` (a hex of a rival's town; that town
    drops its pin there). Since tidy batch Z1 the citadel's claim
    (`greatPeople.ts`) and The Encroaching Fields (`runEncroachment`,
    `frontiers.ts`) move hexes through these three writers too.
  - Since Magisterial batch MG16, `expandBorders` ends with
    `pullRivalHexesToWorks` (The Pull of the Masters, the action rule
    `worksPullRivalHexes`). Each holder in `realPlayers` order walks its
    great-person works in tile order, and each work takes the first hex
    beside it, in ring order, that a rival's town owns and does not work,
    that is not a town centre and carries no great-person work, and that lies
    within `cities.claimRadius` of the holder's nearest town, which takes it.
    A hex moves at most once a sweep, so the first holder in that order wins
    a hex two holders reach for. Both towns are re-seated after each take
    (entry 33 of the mid-turn register) and both empires' sight is redrawn.
- **A town's largest size, and three moments** (Expansionist batch E2).
  - `City.largestSize` is the most citizens a town has ever had. It is written
    at the founding and raised by `settleSizeRecord` (`cities.ts`), which
    `settleGrowth` and `settlePopulationWindfall` call after any gain. It never
    falls. Each new size writes the `sizeRecord` tally (The Grain Census) and
    pays the `sizeRecord` windfall occasion with that size (The Freedom of the
    City).
  - The `roadJoinings` phase (`roadJoinings.ts`, before `collectYields`)
    records the first time a town is connected for its owner
    (`City.joinedBy`, written with or without a card) and pays the
    `joinedToCapital` occasion (The Opening of the Roads).
  - The census pays the `census` occasion to every empire still in the game,
    with its citizens (The Tax Rolls). A completion now carries the town's
    population (Scientific's The Dedications). The Topping Out pays each town
    by its own citizens instead (`fromTownPopulation`, Scientific batch S6).
  - A founding rider's `fromLargest` starts a new town at a share of the
    largest town (The Great Colonies). Two counts: `citiesFounded` (The Book
    of Settlements) and `citiesAdmitted`, the towns a scope admits, which a
    production bonus can read (The Land's Great Work, The Great Aqueducts,
    The Imperial Highways).
  - A founding rider's `claimRadius` claims every unowned hex within that
    many hexes of the new town (The Staked Claims, Expansionist batch E4).
  - A founding rider's `unit` raises a unit in the new town, free of upkeep,
    through `raiseFreeUnit` (the shared The Frontier Militia, Expansionist
    batch E5).
- **Other Expansionist batch E5 shapes.** The meter rule `writUncapped` (The
  Sovereign Writ) pays the writ's first bonus rung once for every step of its
  size, with no ceiling (`uncappedTierPercent`, `meters.ts`). The
  `defensiveBuildings` count reads fortifications through `isFortification`
  (`buildingData.ts`; The Burhs). A production bonus marked `defensive` went in
  batch DS3 with The Burhs' second clause. A windfall rider's `inTown` (the town filter of Dominion batch
  D7's disband moment) also reads a great person's act, and a grant's
  `fromTowns` reads the production per turn of the empire's other towns a
  scope admits (The Master of Works); a great person's act carries its town
  as `WindfallOccasionFacts.townId`, the same fact the disband moment fills.
- **Expansionist batch E6 uses Dominion batch D7's shapes.**
  - The Breadbasket is D7's `surplusToProduction` with a new town scope,
    `avoidsGrowth`, which reads the town's Avoid growth tick
    (`City.avoidGrowth`).
  - While a card moves a town's food surplus into production
    (`surplusMoverFor`), `assignCitizens` does not run the avoid-growth cap
    (`capFoodSurplus`), so the town keeps its citizens on its food and the card
    has a surplus to move. This reaches The Laws of Lord Shang too.
  - Veteran Colonies is a rider on D7's `disband` moment (`inTown: true`, a
    military unit). Since batch E10 it grants the town one citizen (the
    `citizens` grant, with no growth riders). It does not read `unitCost`, so
    a unit raised for free gives a citizen too (the user, 2026-10-23). Since
    2026-12-03 only a unit that holds a rank pays (`ranked: true`, read off the
    moment's `ranks`). Disbanding an unranked unit is still allowed and pays
    nothing.

## Units, movement, combat, siege

Reference: **`docs/units.md`** (the roster; generated) and
**`docs/war-diplomacy.md`** §5b (the waterline and the taking of a town).

- **`stepCost(from, to)` is the ONE price of a step.** Four readers — `findPath`,
  `reachableTiles`, `advanceAlongPath`, `pathTurns`. Movement is in fifteenths;
  a road step costs a third by default, and a fifth under the Interior Lines
  Order (`roadStepCost`). Horses take a share off it too. Zone of control
  is a toll, never a lock. Shore crossing is a pair-of-hexes rule; ships are
  exempt. The Woodland Bands' `woodsWalk` rule (Expansionist batch E3) prices
  forest and jungle at the open-ground cost, through `MoveProfile.ignoresWoods`
  in `tileMoveCost`.
- City centers count as paved for movement. A step between a city and a road,
  or between adjacent cities, uses the road price. No road mark is added, and
  city centers have no road maintenance. Foreign-city entry rules still apply.
- A rested unit heals ten health outside its own territory, twenty on an owned
  tile, and thirty in its own city. A besieged city gives only the territory
  bonus. Cards, nearby Keeps and healing rites keep their own lines. The
  unit panel and turn resolution use the same capped list in `healing.ts`.
- **A lake is water like the coast** (the user's ruling of 2026-10-16,
  `docs/flags.md` (wwwwww)). The lake's terrain row is `embarkable`, and
  `openWater` reads that flag in `tileMoveCost`, so all four readers agree:
  - a land piece that may embark (Sailing; soldiers at Wayfinding) may cross a
    lake, and a hull may enter one from a port beside it;
  - a worker lays fish traps on a lake as on the coast, standing on the hex,
    embarked (the Floating Gardens are retired, `docs/flags.md`, "Playtest
    notes and rulings of 2026-11-27", part B);
  - whether a town is coastal is a separate question, and the ruling leaves
    it alone: `isCoastal` asks for a `coast` hex beside the town. A town beside
    only a lake builds no ship and no harbour, and its hex is no port.
- **Three rules about who is in the way** (`docs/flags.md` (ooooo), 2026-09-15),
  all of them inside `stepCost`'s discipline:
  1. **A piece at peace is not a wall.** A hex holding a piece of a seat this
     empire is not at war with — its own included — may be *passed through* with
     the movement to reach a hex beyond it; `canTransit` admits it, `canStopOn`
     refuses it, and the pass costs the ground and nothing more. A hostile piece
     blocks as it always did, and the wild is at war with everybody.
  2. **Zone of control** adds a movement cost near hostile units and cities. The Great Wall reduces an enemy’s movement allowance when it starts a turn in the owner’s territory.
  3. **The swap.** A military piece ordered onto a hex holding one of its own
     seat's military pieces trades places with it: the mover walks its route, the
     sitter walks the reverse, and the order is accepted only if **both** walks
     fit this turn (`planSwap` — never a civilian, never another seat's, both
     landings priced through `stepCost`). It is a `moveUnit` with the friend's
     hex as its target, so the highlight and the reducer agree hex for hex, and
     both pieces spend their movement, break their trench and wake.
- **Landings and detours** (`docs/flags.md` (xxxxxx), 2026-10-17):
  1. A shore step (onto or off the coast or a lake) that spends the whole
     allowance ends the march on the hex it lands on (`endsTheMarch`). So
     `findPath` plans such a step only onto a hex where the piece may stop
     (`canStopOn`). A free landing (Admiralty) does not end the march and is
     not asked.
  2. If the hex a march has to rest on holds a piece that leaves it no room, the
     walk plans a way round to the same goal (`findPathAround`, round every hex
     it has met blocked during that walk) and walks it. A route on dry land goes
     round on dry land. If there is no way round, or the blocked hex is the goal,
     the piece waits with its order, as before. A hostile soldier is still a
     wall, and the walk clears the order.
  3. The result names the cells a detour walked (`CommandResult.reroutes`, from
     a `moveUnit` and from the resolution), and the board slides the piece along
     them. The order left on the unit is the detour's remainder, so the drawn
     route follows it.
  4. The bots step a garrison aside only onto land, bring an idle land piece on
     the water ashore instead of standing it down there (`comeAshore`), and
     never dig in to mend on the water.
- **`arriveOnTile`** (`arrival.ts`) is the one "came to rest here" seam — ruins
  claimed, camps burnt, civilians captured, a march refilled under The King's
  Road. Any new way to move a unit calls it — the swap walks both its pieces
  through `advanceAlongPath`, so both arrivals land there.
- **Combat is flat points on one ledger** (`planCombat`). Terrain, fortification,
  the general's aura, a wall, a melee attack across a river and a land piece's
  shot at a ship all add labelled strength lines. Cards use the same sum.
  Damage is an exponential in the *difference* of two effective strengths, so an
  edge is worth the same multiplier at any rung.
- **Fortify is a flat bonus** (ruled 2026-11-23, `docs/flags.md`, "Eight
  simpler rules"): `rules.combat.fortifyBonus` (+4) from the first turn, and it
  does not grow. `Unit.fortified` is present or absent; there is no turn count
  and no `advanceFortify` phase.
- **A town is attacked in three beats** — walls → garrison → capture, off the
  plan. A **melee** kill on the garrison beat takes the town in the same blow; a
  ranged kill leaves it to be walked into. City strength is the best unit its
  owner could train now; `underSiege` is derived, never stored.
- **A town taken by force enters unrest** (batch WC1, `src/sim/unrest.ts`;
  reference `docs/war-diplomacy.md` §5c). `captureCity` writes `City.unrest`
  (presence is the state) whether the town is kept as a puppet or annexed, and
  for a founder retaking its own town; a town taken again while in unrest starts
  over for its new owner; a town handed over at a treaty table enters none. In
  unrest a town makes no production, science or culture (the unrest gate, yield
  step 13) and its borders do not grow; food, gold, faith and purchases are
  untouched. **Unrest lasts `rules.war.unrest.turns` (3) turns in every town**
  (the user's ruling of 2026-11-23): pacification fills a basket toward that
  target by one each turn, as a labelled list (`explainPacification`) of the
  turn's one line and any card line. A garrison, a great general and the
  Courthouse do not change the length. The `unrest` phase, after
  `resetMovement` and before `wakeSleepers`, fills it and ends the unrest at the
  target. A town still in unrest with no soldier inside counts the turn as
  unguarded. **Rebels are off** (`rebelEveryTurns` 0); with a figure above 0, a
  rebel rises on a free hex beside the town on every such turn that reaches a
  multiple of it. The rebel is a barbarian of the kind a camp there would raise,
  and ordinary from then on. A town in unrest raises no production blocker.
  Every figure is `rules.war.unrest`.
  The town panel shows the bar, the reasons and the turns left; the banner and
  the flag fly a torch (`CityLook.unrest`). Bots keep a soldier in such a town
  (`military.unrestGarrison`), weigh a target's unrest in a declaration
  (`war.unrestDrag`) and raze one they cannot hold (`war.razeUnrestTurns`). At
  the default figures the raze never happens: a town settles in three turns,
  under the six that `razeUnrestTurns` waits out.
  - **Cards that touch unrest** (Dominion batches D3 and D4):
    - The Harrying's pillage puts an ungarrisoned enemy town into unrest
      (`startUnrest`'s second caller).
    - A card can add a line to pacification (`CardRule` `pacificationRate`, The
      Satraps, retired): its +100% makes a garrisoned town settle in two turns.
    - A card can end the unrest at once: in the `unrest` phase for a town its
      scope admits (`CityRuleId` `pacified`, The Consular Roads),
      or at the moment of capture (`ActionRuleId` `pacifyOnCapture`, Pax
      Romana).
    - Every way unrest ends goes through `endUnrest`, which pays the `pacified`
      windfall occasion with the town's population (The Provincial Census).
- **A lost war costs no happiness.** War weariness was removed by the user's
  ruling of 2026-11-23 (`docs/flags.md`, "Eight simpler rules", item 1; schema
  265), with its rules, its happiness line, its courts-screen line, its lesson
  and its Compendium entry.
- **The war losses are still kept** (`src/sim/warLosses.ts`; reference
  `docs/war-diplomacy.md` §6a), because the bots read their recent fighting
  from them (`warOutlook`, `bot.ts`). No rule of the game reads them. Every unit
  an empire loses to another empire (killed, captured, or a caravan plundered)
  and every town taken from it by force is recorded on `Player.warLosses` with
  the turn and the empire that caused it. `recordWarLoss` is the one writer; its
  callers are `applyCombat`, `captureCity` and `arriveOnTile`, pinned by
  `test/sim/warLosses.test.ts`. The barbarians never count, and a town ceded in a
  peace deal is not a loss. The `settleDiplomacy` phase prunes losses older than
  `rules.war.lossWindowTurns` (20).
- **Units earn ranks in combat** (batch WC3, `src/sim/ranks.ts`; reference
  `docs/war-diplomacy.md` §6b). A blow is a fight when it is struck at a unit
  that is not a civilian or at a town whose walls still stand; each side that
  lives through one earns `survive` (1), or `kill` (2) in its place for
  destroying the unit it fought, attacking or defending, and a ranged attacker
  with no counter-blow still survived. `Unit.experience` (presence is the
  state) has one writer, `writeExperience` (`ranks.ts`), behind three callers:
  `awardExperience` at the end of `applyCombat`, `grantExperience` for cards
  (the drill phase, for example) and `raiseToRank` for a starting rank. Each
  returns the ranks reached, and `settleRanksEarned` (`cities.ts`) pays the
  "rank earned" moment and counts `Player.ranksEarned` (batch D1, 2026-10-16).
  Cards read a rank in four places (Dominion batch D2): a combat condition
  (`hasRank`), a `rank` narrowing on a unit stat and on a flag rule, a town
  scope (`garrisonRank`), and an upkeep rebate for each rank (`perRank`). An
  Elite under The Varangian Guard may attack twice a turn, and
  `Unit.firstAttackTurn` holds the turn of its first attack. The rank is derived (`rankOf`), never stored: Veteran from 4,
  Elite from 10, each **one flat strength line** on the ledger on both sides
  ("Veteran +3", "Elite +6", the Elite figure a total) and nothing else.
  Barbarian fights raise experience up to Veteran and no further (a card's grant ignores that cap), barbarian
  units earn none, and a town earns none. Experience stays through an automatic
  upgrade and a change of owner. A card's birth stamp of strength now prints as
  "Training", so "Veteran" means only the rank. Every figure is
  `rules.combat.ranks`. The badge carries a boss at its upper-left corner (one
  chevron or two, `src/art/rankMarks.ts`, the rank a member of `signUnits`), the
  garrison row a chip, the unit panel the rank and an Experience figure, the
  forecast the line, and the Compendium a concept entry.
- **The waterline**: a land piece that closes may not strike a water hex; an
  embarked piece may not strike a ship; a land bow shooting a ship takes a flat
  loss of strength and land siege a flat gain (`rules.naval`); a ship that
  attacks an embarked unit takes no counter-blow. An embarked land unit defends
  at `rules.naval.atSeaPenalty` (−15) unless a light ship shares its hex
  (`seaDefenceLines`). Ships get no bonus for friendly ships beside them: the
  line of battle was removed on 2026-11-23.
- Auto-upgrade (`upgradesTo`) is gated on the strategic resource. A unit whose
  successor the empire could field today is refused by `buildError` and hidden
  from the build list, but a row already queued builds out.
- **The wild never captures.** Barbarian roles derive per turn, never stored; a
  camp's mount follows the age's tier.
- **An empire falls with its last city** (`updateElimination`, `combat.ts`; the
  user, 2026-12-25). Its units join the barbarians where they stand, and its
  traders leave the board. An empire that has never held a city stays in the
  game while it has a unit. The other seats get a notice, and the fallen
  player gets the standings with a defeat line.
- A melee blow on a **laden trader plunders** (bounty to the nearest city), never
  captures.
- **Each war keeps a record** (Dominion batch D6, `wars.ts`): the towns each
  side took by force (`WarState.taken`, written by `captureCity`) and the other
  side's hexes each side pillaged (`WarState.pillaged`, written by
  `payPillage`). `warSpoils` reads what one side won: the towns it still holds,
  their citizens, and its hexes. A signed peace pays each side's `peace`
  riders with it (`settlePeacePair`, after the terms and the close), and the
  end of a war, by peace or by the other empire's destruction
  (`updateElimination`), is the `warEnded` tally.
- **A capture** carries the town's works and wonders (`worksAndWonders`), and
  an Order's capture riders can be scaled (`captureRewards`, Vae Victis).
  Capturing a Projection city breaks the Projection and pays its captor a bead.
  `City.originalCapitalOf` records which empire founded the city as its capital.

## The tech tree and the ages

Reference: **`docs/tech-tree.md`** (Part 2 generated; `TECH_DOC_WRITE=1`) · code:
`src/sim/tech.ts`, `techData.ts`.

- Forty-nine nodes, thirteen columns, ages 12/9/14/14. **A column IS a price** — one
  table, 5 · 11 · 24 · 50 · 100 · 190 · 360 · 650 · 1150 · 1960 · 3250 · 5150 ·
  8000. Every figure is one fitted curve (`ln cost(n) = ln 5 + 0.8084n −
  0.01613n²`, friendly-rounded); retuning is re-fitting two constants, never
  editing a row. It is a taper, not an exponential.
- **Adding a tech is placement, not archaeology**: prereqs choose the column
  (chaining *inside* the age — a cross-age parent buys no depth), and the column
  prices it. **The lanes are the user's drawing** (`row`, `columnShift`); the
  annealer only advises on new nodes.
- Ages follow columns: columns 9–12 are Æra IV. Alchemy takes all five closing
  lines as parents — the sanctioned exception to ≤2 parents.
- `techsGrant` abilities (embark, siege, the great-person gate, the rites); a
  `TechDef` may carry card effects and `paysBead`.
- **Few passive bonuses on technologies** (batch TT1, `docs/flags.md`
  (iiiiiii)). The user ruled that an unlock is obvious and a passive bonus is
  easy to miss, and cut most of them. These ordinary nodes still carry a rule:
  Code of Laws (+3 authority), The Wheel and State Workforce (each gives
  workers an extra charge), Daughter Cities (a founded town starts with a Town
  Charter), Currency (an extra trade route; the ruling of 2026-11-27,
  `docs/flags.md` part G), and, from the age IV build of 2026-11-27
  (`docs/plans/age-four-and-tiers-build-2026-11-27.md`):
  - The Golden Roads: two more trade routes, +3 gold on each of your routes,
    and a road step costs 50% less (`roadStepCost` −50);
  - Cartography (id `prospecting`, formerly Geomancy): +3 authority, and a
    founded town starts with +3 population and claims 3 more hexes
    (`foundingRider`);
  - The Holy Office: apostles made after it gain +1 charge.
- The improvement renewals in `data/improvements.json` are Irrigation,
  Currency (plantations), The Saddle (pastures), and the production ladder of
  2026-11-27: mines +1 at Iron Working and at Machinery, lumber mills +1 at
  Engineering and at Machinery, quarries +1 at Siegecraft and at Castellany.
  The charter technologies keep their own rules.
- **Batch TT2** (`docs/flags.md` (jjjjjjj)). Divine Right left the tree with
  its bonus, and Castellany takes Guildhalls as its parent, so it sits in
  column 9 and costs 1960. The Military Engineers' charter row follows it to
  column 10. The Courthouse moved from Iron Working to The Civil Service, and
  The Civil Service lost its great-person works bonus. The second worker charge
  moved from Bronze Panoply to The Wheel.
- **A kept bonus is the node's headline.** `techGifts` lists the renewals and
  the node's own rules first, so the star chart's hover card, the Compendium
  and `docs/tech-tree.md` lead with them. The node's face in the chart prints
  them first too, above its units and buildings (`techHeadlines`,
  `src/ui/techTree.ts`), worded by `renewalNote` and `techRuleClauses`.
- **Every line the tree prints has one short form** (batch TT3, `docs/flags.md`
  (kkkkkkk)): the subject first, then the figure, with no "gain", "may", "now"
  or full stop ("Workers +1 charge", "Rite: town +10 defence").
  - Rules: `describeTechRules` (`statecraft/describers.ts`) words a node's
    rules through `effectLine`. An Order with the same effect keeps its
    sentence (`describeCard`). Line traits: `describeTraitLines`.
  - Abilities: the row's `summary` in `data/techs.json`. A verb with a
    `concept` field prints its name alone, as a keyword to that Compendium
    page (Siege).
  - The words for renewals and abilities live in `src/ui/techRuleWords.ts`
    (`renewalNote`, `abilityNote`), so the node face, the hover card and the
    Compendium print the same words. `test/ui/techLines.test.ts` holds them.
  - An effect that opens a building or a unit for every town
    (`techUnlockEffects`, Surveying's Aqueduct) is listed by `liveUnlocks` as
    an ordinary unlock, and `techRuleEffects` leaves it out of the rules.
- **The world's age follows the empires** (`worldAge`, `worldClock.ts`). The
  countdown that closes age N starts when any living seat has reached age N + 2,
  or at least half of the living seats have reached age N + 1
  (`rules.wager.leadAges`, `rules.wager.shareOfSeats`). The world moves one age
  a close, each with a full public countdown (`docs/wager.md`, "Rules").
- `researchPlan(player)` = `researching` + `researchQueue` (presence is state),
  written only by `writeResearchPlan` and `promoteResearchQueue`.

## Statecraft — governments, doctrines, orders and wagers

Reference: **`docs/orders-and-doctrines.md`** (the master list, sync-tested) ·
code: `src/sim/statecraft/` (`evaluator.ts` · `describers.ts` · `draft.ts` ·
`council.ts`, the chairs and the slots).

- Culture fills **one** pool (`Player.culturePool` IS the draft basket); border
  culture (`City.culture`) is a separate channel. A draft costs
  `15 × 4^tier`, plus 10% of that for each hand already bought in the tier (`draftCost`).
  A new draft starts its paid reroll count at zero.
  Offers are drawn once and spent by a command; a pick names
  an index. Adopting a government re-seats the council: a card keeps its chair if that chair still fits it, the rest move to free chairs that fit, and a card that fits nowhere returns to the collection with its progress. Seals are absolute turns.
  - **Chairs a Doctrine opens** (batch DT9): `applyChooseDoctrine` calls
    `refitSlots`, so a `slotRider` Doctrine (The Council of Ten) adds its Wildcard
    chairs at once and moves no card. A government's offer card and the bots'
    `adoptionTable` read the chairs the adoption would lay out (`chairLayoutUnder`),
    so they count what the seat's own law adds or closes.
  - **The Forbidden City's chair** (bot batch BP7, schema 243): the wonder's row
    carries a `slotRider`, so whoever holds its town has one more Wildcard chair.
    `realiseItem`, `handOverCity` and `razeCityAt` call `refitSlots` for a town
    holding such a row (`buildingOpensChairs`). A seat that loses the chair is
    seated again by `reseatOrders` (`refitSlots` with `'reseat'`), as an adoption
    seats it; Scutage's closing still returns the card in the closed chair.
  - **A chair that counts twice** (batch DT9, The Arthashastra): a `slotPosition`
    row with `whole: true`. `position: -1` is the last chair of that type.
    The position moves when the council gains or loses a chair.
    `buildLiveEffects` pushes the seated
    card's effects again, right after the seated Orders, under a label of their
    own. `slotRider`, `slotPosition` and `metaRule` are read once.
    `runPeriodicBoons` reads a periodic row off the chair itself, so it multiplies
    by `chairReadingsAt`.
  - **Reading a source again** (batch DT9): the meta rule `godsCountTwice` (The
    Serapeum) pushes each pantheon god again, less its offers. `governmentsOfTier`
    (The Union of Lublin) pushes the other governments of the seat's tier, less
    any `slotRider`, so chairs stay the held government's.
  - **Orders off their chairs** (batch DT11, Scutage): the rule `collectionPays`
    makes `buildLiveEffects` push a labelled copy of each flat or counted line an
    unseated Order pays, at the rule's share (`offTheChairRows`). A share, a meter, a
    cost and a line paid to another empire stay behind, and a charter pays nothing.
    So the collection is law, and `settleCardTaken` announces a card taken. A negative
    `slotRider` closes the last chairs: `chairCount` stops at the government's typed
    chairs, and `refitSlots` returns the card in a chair that closes.
  - **The fit a council grants** (Magisterial batch MG12): `orderFitsSlot` is
    the plain rule, and every reader of a seat's chairs asks `chairFitFor`
    (`statecraft/council.ts`) instead: the slot refusal, the re-seating, the
    council screen, the bots and the card stamp. While a card holding
    `cardsFitAnyChair` sits in a chair (The Mixed Constitution), every card of
    its holder fits every chair, and an adoption re-seats by the fit the old
    council granted. When the fit narrows, the council is re-seated at once by
    the plain rule (`settleCouncilFit`): a card that fits its chair keeps it and
    its seal, the rest move with their seals lifted, and a card that fits no
    free chair returns to the collection. Every writer that can empty a chair
    asks it: the unslot command, a commission leaving,
    an adoption and a council that shrinks. The council screen sends its batch
    so the card goes in first and comes out last (`councilDiff`,
    `statecraftStaging.ts`), and that ordering and the flair gallery are the
    only readers of the plain rule outside the fit's own modules.
- **No levels**: an Order is what its row prints, held once. A hand has two answers:
  take one card or **Reform**. There is no pass.
- **The deal** (2026-12-23): every card of a hand comes from one pool
  (`drawOrderOptions`, `statecraft/draft.ts`): the tier's cards of both of the seat's
  decks, the shared cards that name either deck, and the generic cards. Each card picks a
  rarity first at 60 / 30 / 10 (● common ◆ uncommon ○ rare; `rarityOdds` in
  `data/statecraft.json`), spread over the rarities that the pool holds, and then a card of
  that rarity evenly. A hand can hold no card of one of the two decks. The one exception is
  The Hospitium, whose third card comes from a deck the seat does not hold.
- **Tiers and Reform** (2026-12-23, `docs/plans/draft-reform-2026-12-23.md`):
  `PlayerStatecraft.tier` runs from 0 to 5, and a seat is dealt Orders of that tier only. The
  `reform` command answers an Order hand: the seat takes no card, moves up one tier, and is
  offered that tier's governments. It starts the price again at the new tier's first step,
  four times the last. `tierPicks` counts the hands bought in the tier, and free hands are
  left out. Tier V has no government and keeps the Tier IV price. If the tier has no cards
  left, the seat Reforms from the Council's draft pile for the price of a draft.
  A tier may be at most one above the seat's research age (`meter.tiersAboveAge`).
  Each tier has a price in culture (`meter.upgradePrice`: 75, 300, 1,200, 4,800, 12,000). While a seat pays it
  (`PlayerStatecraft.upgrading`, `settleDeckUpgrade`), its culture buys no hand. The
  interface calls a Reform a deck upgrade.
  `reformError` holds every refusal. The bots compare a Reform now with one after a few
  more hands and with none (`reformPlan`, `docs/bot-priorities.md`). Chairs by tier are the doc's Governments table, sync-tested: 3, 5, 6, 8
  and 11.
- **The twelve governments** (batch G1, 2026-11-10, `docs/flags.md` (hhhhhhh)):
  three at each of tiers 1, 2, 3 and 4, each with a one- or two-clause
  signature (the master list's Governments table). The Aristocracy is the
  current third government at tier 2. Two shapes support these rules:
  - **`cardTypeAmplifier`** (the tier-4 governments): every number a seated
    card of the named type gives is 30% larger, rounded to the nearest whole
    number and at least one larger where the number is one or more
    (`cardTypeRaise`). `cardTypeRaises` says which seated cards it raises, by
    `countedTypeOf`. Each reader takes the rise of each line it prints and adds
    a labelled line of its own: the town and empire yield folds (off the
    snapshot the engines read, so no engine line is raised), the hex lines (not
    the ones paid per neighbour or peak, nor a hex's share), the route lines and
    shares (not one counted by the road's length), the town's percentages on
    yields and production, the combat strength lines, a town's defence, and the
    yield grants and percentages of `windfallPayout` and a periodic boon.
    `CARD_TYPE_RAISED_KINDS` names these kinds; the bots price the rise over
    the same list.
  - **`greatPersonCost`** (the Aristocracy): a card rule on the renown price of
    the next great person, read by `renownThreshold` beside The Peregrini's
    discount.
- **Retired-content cleanup** (merged schema 272, 2026-11-26): retired rows and code
  used only by them are removed. This build requires a fresh game. Current
  Orders and Doctrines live in the deck files. Historical rules remain in git
  and `docs/history/`.
- **Batch DS4** (Commerce's rows of the same spec) changed four readings:
  - three cards read the empire's **gold income** through the `empireYield`
    count (`voice: 'gold'`, the `goldPerTurn` line of `foldEmpireRates`): The
    Nest Egg at the capital, Money at Work in every town, and Bills of
    Exchange as a city percentage. The count is the gold the towns and the
    empire's standing lines make after upkeep, without the cards' empire
    lines, and it answers nothing while the books are being folded
    (`rateDepth`). Since 2026-12-03 Money at Work reads each town's own gold
    instead (`within: 'city'`: that town's `foldCity`, under the same cut);
  - `monopolyLuxuries` counts a luxury the empire holds that no other empire
    holds, with no number of copies (The Monopoly);
  - a route row no longer pays its host: the route reading of
    `CardPaysEffect.payee` and the route fold's `hostGrants` are gone, and a
    town scope `queueHolds` no longer takes `empireBuilding`;
  - `rules.trade.importedLuxuryPercent` is 100, so The Capitulations' loan pays
    as one copy does.
- **Batch DS5** (Devotion's rows of the same spec):
  - removed the empire condition `noReligionFounded`, because The Calling now
    pays +3 faith in the capital with no condition;
  - removed `queueHolds` as an empire condition, because The Tithe of Nations
    lost its Magnum Opus gate. The town scope of the same name stays;
  - dealt two new Tier 0 cards: The Household Gods, and The First Offering,
    the first on-draft grant of faith (`onDraft` `windfall`, `yield: 'faith'`);
  - held The Votive Lamp and The Pilgrim Staff: the game kept no count of
    every building a town finishes, and had no moment at which faith is spent.
    Batch R1 dropped the first and built the second.
- **Batch DS6** (Scientific's rows of the same spec):
  - removed the `buildingCost` card rule and its line in `explainBuildingCost`,
    because The Almanac no longer makes Libraries cheaper;
  - removed the `townCitizensHere` combat count and the bots'
    `score.scientific.inOwnTown` knob, because Casting's Hoplite is a plain +2
    strength. The Maryannu is a plain +2 too, and the Grenadier is +1 for each
    charter technology known, with no flat point;
  - removed the `families` field of the `nearLearning` combat condition, so
    The Strategikon counts only an Academy, and the `standingTurns` field of
    the `hasEmpireBuilding` town scope, with `oldestEmpireBuildingAge`;
  - removed Niter Beds and the two improvement fields only they used,
    `besideImprovement` and `suppliesResource`, with the copies they supplied
    in `cities.ts`. Niter now comes only from a mined seam, and Chemistry opens
    no work;
  - the Bimaristan no longer heals units, and the Aldine Press no longer pays
    its trade routes. Printing gives +2 trade routes (+1 until 2026-12-17);
  - dealt two new Tier 0 cards: The Scribes (+1 science in every town) and The
    Apprentices, a `buildingCompletion` rider of 5 science. That occasion fires
    in `realiseItem` for every building a town gains through it: built,
    bought, granted by a completion or a commission. Since batch R1 the card's
    rider leaves out wonders and the Magnum Opus (`exceptWonders`). The science banks at once and settles at the next research
    step, as The Consecration Feast's does.
- **Batch DS7** (Magisterial's rows of the same spec):
  - removed the town scope `notHasWonder`, because The Cornerstone and The
    Wonder Commonwealth no longer ask for a town with no wonder. A negation
    is still a named member and never a `not` composite (the `CityScope`
    docblock);
  - removed the cap that `max` put on a `pays` row with `basis: 'share'`,
    because The Learned Patron no longer caps its science. `max` still caps
    the helpings of a counted row;
  - Master Masons is one `buildingCompletion` rider of 30 production on a
    culture building, with no `first` ledger, so a culture building built,
    bought or granted pays its town. The `buildingInCity` ledger stays: the
    retired Master Workshops still asks it.
- **Batch DS8** (the four card keywords of the same spec):
  - **Which keyword:** `orderKeyword` (`statecraftData.ts`) reads it off the
    row's data, never its name or text: **Commission** (a `commission` field),
    **Charter** (a `charter` field), **Boon** (`onDraft` grants and no effects)
    and **Scaler** (a `pays` line with `count: 'tally'`, the old "growing
    card"). Doctrines and governments carry none.
  - **On the card:** `describeCard` prints the keyword as the first clause,
    the mark `[[concept:<keyword>|Name]]` (`keywordMark`,
    `CARD_KEYWORD_WORDS`), with `CardClause.keyword` set. The clauses after it
    drop the standing rule: a commission reads "Goal: … Reward: …", a charter
    says what it opens, a Boon reads "On draft: …", and a Scaler reads "Gains …
    each time …" (`scalerWords`, `SCALER_MOMENT_WORDS`). A lasting reward says
    no "for the rest of the game". Every surface prints `describeCard`, so the
    offer hand, the collection, the commission rail's popover and the
    Compendium all show it. The charter's chip ("Charter — takes no chair") is
    gone.
  - **The tooltip:** the keyword's Concepts page (`compendiumText.ts`, anchors
    `concept:commission`, `concept:charter`, `concept:scaler`, `concept:boon`);
    its first paragraph is the rule the hover card shows, on hover every time.
    Keyboard focus on a control that holds a card keyword (a card face is a
    button, so the keyword has no tab stop) shows the keyword's card too
    (`cardKeywordOf` in `keywordCards.ts`, `CARD_KEYWORD_ENTRIES` in
    `keywords.ts`), as does a control's `aria-describedby` target (the rail).
  - **A Scaler's value:** `scalerShape` reads the counted lines and the flat
    lines that are only their starting values; `scalerFigures` (the evaluator)
    is the start plus one gain a helping of the card's tally. The face prints
    it in tabular mono (`scalerFigure.ts`, read by `scalerValue.ts`): the offer
    hand, the collection, and the Compendium's "Value" row (the start).
  - The Long Memory is dealt to seats that own a Scaler. While seated, it doubles
    new tally gains for Scalers in chairs. Counted commissions still gain at
    their usual rate.
  - **A Boon takes no chair** (schema 238): `slotOrderError` refuses it as it
    refuses a charter (`isBoon`), so the council screen, the bots and the End
    Turn pause never offer one a chair.
  - **A strength line says its side:** `combatSideWords` adds "when
    defending" or "when attacking" (The Siege Train's +5 is on defence). The
    luxuries' describer uses it too.
- **Batch R1** (2026-11-11, `docs/flags.md` (jjjjjjj); schema 239) built the
  held cards and three new moments. Each moment is announced in one place and
  read by the one evaluator:
  - **A levy** is the `levy` windfall occasion, paid by `levyAt` through
    `payOccasionRiders` for every use, after the levy has paid. It carries the
    town (`townId`) and the production the levy paid (`production`, a new fact
    and measure): a levy for production here, for the Magnum Opus or for a
    world wonder pays it; a unit, worker, settler or rite pays none. The
    Terraces of Moray grants science equal to half of it (marked "Needs a
    levy"). The `science` levy use lost its last row and is gone.
  - **A purchase with gold** is the `goldPurchase` tally, written once for
    each purchase by `buyWithGold` (`state.ts`): a unit or building at the
    counter, a hex, a trade route hire and a great-person draft. Gold given
    toward a build (`contributeAt`) still calls `spendGold` alone and is not a
    purchase. The Strongbox counts it; the `treasuryHeld` tally, its writer
    `recordTreasuryHeld`, the `minTreasury` field and the bots' forecast row
    are gone.
  - **Faith spent** is the `faithSpent` windfall occasion, paid by
    `spendFaith` (the one subtraction from the faith bank, at all seven places
    faith is spent) with what left the bank (`faith`, a new fact and measure).
    The Pilgrim Staff (Devotion, Tier I) grants culture equal to a fourth of it.
  - **Letters of Credit** also lifts the loss of science and culture down to
    its floor: the arrears line starts below `arrearsFloor` (`upkeep.ts`, the
    card's `cardSpendFloor`), read by `treasuryInArrears`. The bots' debt
    charge on a purchase on credit had nothing left to charge and is gone.
  - **The Apprentices'** rider carries `exceptWonders`: a world wonder and the
    Magnum Opus pay it nothing. **The Scholars' Roads** costs no route
    capacity. **Market Gardens** is Tier II, and **The Country Fair** (shared
    by Expansionist and Commerce, Tier 0: +1 gold on every luxury hex a town
    works) is the pair's early card.
  - **The tier-26 rises** reach happiness (`cardHappiness`,
    `cardBuildingHappiness`), authority (`cardAuthority`), the renown trickle
    (`cardRenownLines`), the renown shares (`cardCityRenownShares`,
    `cardEmpireRenownShares`) and the renown a one-time reward grants
    (`windfallPayout`). Each rise is its own labelled line, and a negative
    figure is not raised. `CARD_TYPE_RAISED_KINDS` adds `happiness`,
    `authority`, `renown` and `cityRenownPercent`.
- **Batch DS9** (the same schema): the Chiefdom's three chairs are all Wildcard
  chairs; a charter technology costs its column's price, as an ordinary one
  does (`rules.research.charterPremiumPercent` and the premium line are gone,
  so the retired The Patent Office's `charterPremium` rule reads nothing); and
  The Second Reading is dealt in Tiers 0 and I (`lastBand`).
- **Doctrines** (`docs/orders-and-doctrines.md` "Doctrines"): cards held for the
  whole game. A Doctrine takes no chair and is `liveEffects`' second source. 103 are
  live and all are dealt: Dominion 13, Expansionist 24, Commerce 19, Scientific 15,
  Magisterial 16 and Devotion 16. The rows live in the deck files' `doctrines` maps
  with `decks` and `band` (the sheet tier). Each deck's sheet lists its rows, and
  `expectSheetDoctrinesMatchData` (`test/sim/decks/sortedSheets.ts`) fails on a live
  row that is off the sheet or a sheet row with no live row.
  - **The offer:** adopting a government opens a Doctrine offer of its tier. Tier 1
    offers the Tier I Doctrines, 2 Tier II, 3 Tier III and 4 Tier IV
    (`governmentTierForDoctrineBand`). The offer is one Doctrine from each of the
    seat's two decks, then a third from either (`drawDoctrineOffer`; interim until
    the user rules the mix), never one already held. An empty bag opens nothing. An
    adoption brings only this offer, with no reward hand of Orders.
  - **Gates:** a row may carry a gate on the offer. `needsTendedWork` asks for a
    tended-work charter (`holdsTendedUnlock`), and `needsReligion` asks for a
    religion held when the offer opens (`heldReligions`, so a captured holy city
    counts). `doctrineBagFor` reads both, so the offer, `doctrineOfferCanOpen` and
    the bots agree. The gate binds the offer only, and the Compendium prints a
    "Needs" row off the field. A redraw is refused when a gate has emptied the bag
    (`rerollError`), because a seat can lose its holy city while an offer waits.
  - **The answer:** the seat takes one (`chooseDoctrine`) or passes
    (`skipDoctrineOffer`), and a waiting offer must be answered before another
    adoption.
  - **Moments and other offers:** an adoption is also a moment the cards pay on
    (`governmentAdopted`, paid by `payOccasionRiders` after the re-seating and the
    Triumph, before the Doctrine draw). A Doctrine offer outside an adoption (a
    wonder's grant, a commission's reward) opens through one helper,
    `openDoctrineOffer` (`cities.ts`), at the current government's tier.
- **`statecraft/evaluator.ts` is the ONLY module switching on `CardEffect.kind`.**
  A new card is a JSON row; a new *shape* is a design decision, and a shape
  declared but never read fails a register test. The eight ways to pay a voice
  are **one `pays` kind** with `where` (city · capital · hex · empire · route) ×
  `basis` (flat · count · mirror · share · rate). The four flag-rule kinds are one
  `rule` kind.
- **Commissions** (`src/sim/commissions.ts`) are quests with a goal and a reward.
  Every open commission in the collection tracks its goal from the draft. It
  takes no chair. The commissions phase checks them in collection order after
  periodic boons. A met goal pays once and enters `commissionsFulfilled`.
  A reward that cannot be delivered waits for a later phase. A goal already
  met at draft also waits for that phase.
  - `openCommissions(sc)` lists active quests. `commissionProgress` supplies
    their counters. `commissionCollection(sc)` supplies seatable cards,
    charters, open commissions and fulfilled commissions for the interface.
  - Counted goals retain progress through government changes. Building goals
    count construction and purchases, but exclude wonders, the Magnum Opus
    and free building grants. The Anteroom excludes commissions and still
    counts held charters.
  - Since Dominion batch D6 a counted goal may have a floor (`minPopulation`,
    `minTownsTaken`, read off the moment's `TallyFacts`) and keeps the towns it
    counted on its tally row (`OrderTally.people`, `.wonders`, `.town`).
  - A reward may read what the goal counted (`fromGoal`), raise a building in
    the town that met it (`building`; the town is `commissionGoalTown`), grant
    citizens (`citizens`, to the capital or the smallest towns), or add
    Wildcard chairs for the rest of the game (`wildcardChairs`, kept on
    `PlayerStatecraft.chairsWon` and counted by `chairCount`).
  - Since Expansionist batch E5 a reward may also pay each town from its own
    figure (`eachTown`, `townFigure`; The Domesday Survey), mark the town that
    met the goal (`markTown`, written on `City.markedBy` by `markGoalTown`, read
    by the `markedBy` town scope; The Heartland), and hand over effects for
    the rest of the game (`lasting`, read by `liveEffects` from the fulfilled
    commissions, its thirteenth source). A reached goal may set a floor on each
    hex it counts (`hexYieldAtLeast`), and a goal one town meets names its town
    in `commissionGoalTown` (`oneTownWorkedHexes`, `bestTownFor`).
  - Since Dominion batch D11 a commission met is a moment (the
    `commissionMet` windfall occasion, paid after the reward through
    `payOccasionRiders`) and a count (`commissionsMet`, the length of
    `commissionsFulfilled`). Both count commissions of every deck. A counted
    goal may also floor the rank reached (`GoalFloor.rank`) or the work a great
    person laid (`GoalFloor.work`), read off `TallyFacts.rank` and
    `.improvement`. An `eachTown` reward with no `fromFigure` pays its `amount`
    flat to each town its `scope` admits. The `garrisonedTowns` figure counts
    the towns the `garrisoned` scope admits.
  - Since Devotion batch DV5 a `citiesAdmitted` goal may set `every`: it
    counts the admitted towns only while the scope admits every town the
    empire holds (Commission: The State Church).
  - Since Magisterial batch MG7 a goal may ask for a council in order (the
    `councilInOrder` figure: every Military, Economic and Civic chair holds a
    card that counts as its type, each occupied chair counted once), and a reward may
    open a Doctrine offer (`doctrineOffer`). While no such offer can open, the
    commission stays open (`commissionRewardWaits`). A non-scholar great-person
    reward also waits while another offer is open, or when neither an offer nor
    additional renown can be granted. Scholar rewards use their existing queue.
  - Since Magisterial batch MG8 a goal may count the families of the
    great-person works on hexes the empire owns (the `workFamilies` figure,
    `workFamiliesHeld`): a Holy Site is the prophet's family, and who laid the
    work does not matter.
  - Since Magisterial batch MG9 a goal may count the great-person works one
    town works, among the towns that hold at least `wondersAtLeast` world
    wonders (the `oneTownWorksWorked` figure). `commissionGoalTown` names the
    first town in founding order that meets both floors (`worksTownFor`), so
    a `markTown` reward marks that town (Commission: The Ideal City).
  - Since Magisterial batch MG15 a goal may count the hexes beside one
    great-person work in the borders that carry a work or a tended work (the
    `worksBesideWork` figure). `commissionGoalHex` names the first such work
    in map order (`gardenWorkFor`), and a reward may give every unowned hex
    within a radius of it to the nearest town (`claimWithin`). The claim goes
    through `claimUnownedBeside` (`cities.ts`), The Landmark Bounds' routine,
    which now takes a radius (Commission: The Paradise Garden).
- **Units a card raises, and the moments it pays on** (Dominion batch D5):
  - A grant can raise the best melee unit (`bestMeleeFor`) or each military
    unit a technology unlocks, in the capital or in each town a scope admits.
    Every such unit is free of upkeep and comes through `realiseItem`, so it
    counts for the `unitGained` tally and pays the riders on gaining a unit.
  - An Order can raise units when it is drafted (`OrderDef.onDraft`,
    `raiseOnDraft`). `raiseFreeUnit` (`cities.ts`) is the one helper, and a
    founding rider can use it too. Since Magisterial batch MG6 an Order can
    also hand over a great person when it is drafted, through
    `grantGreatPersonOffer`: an offer, or the renown for the next one.
  - Since Magisterial batch MG14 an Order can pay yields when it is drafted
    (the `windfall` arm, The Grand Retrospective). Its windfall arms are
    composed once (`onDraftPayout`) and paid through `payWindfallGrants`. The
    Liturgies banks production in every owned town based on its own population
    before any town settles. The Learned Embassy reads the current empire
    science rate before the payment, then settles research as a windfall.
    A grant's count may name the hexes it counts (`GrantCount.tile`). An
    Order can also hand over a random card from a deck the seat does not
    hold (the `foreignCard` arm, The Cabinet of Curiosities;
    `drawForeignCard`, rarity first from `state.rng`).
  - Drafting The Great Raising completes the front unit or ordinary building
    in each owned town. It skips puppets and permits towns in unrest. Units use
    purchase placement. Existing progress on the finished item is spent, and
    normal completion riders apply.
  - Every way a card enters the collection ends in `settleCardTaken`
    (`cities.ts`): what drafting it hands over, the law dropped for a
    charter, and the `cardDrafted` moment last. The pick of an Order hand
    and The Cabinet of Curiosities' card are its two callers.
  - Three moments with no figure of their own are paid by `payOccasionRiders`
    (`cities.ts`): an Order draft passed (`settleOrderSkip`), a town taken by
    force and razed (`razeCityAt`), and a great person gained
    (`settleGreatPersonChoice`). An attack from range was a fourth until
    batch DS2 removed it with the one card that paid on it. Batch R1 added a
    levy (`levyAt`) and faith spent (`spendFaith`), each with a fact the
    riders can scale by.
  - A grant can be paid once for each item a count finds (`perCount`), bank
    science toward the technology of a unit killed (`towardFallenTech`,
    `bankTowardTech`), or open a free Order draft (`freeDraft`,
    `openFreeDraft`) that moves neither the draft count nor the culture. A
    rider can fire at most once in a number of turns (`oncePerTurns`).
    Since Magisterial batch MG10 a rider can fire only when the Order hand on
    the moment cost culture (`paidHand`, read off the `handPrice` fact; The
    Second Sitting).
- **Economy rules and Double Time** (Dominion batch D7):
  - **The surplus moved** is step 14 of a town's yields (`explainSurplusMoved`,
    `yields/town.ts`): a card may move the town's food surplus, as the growth
    channel computes it (`channelSurplus`, `cities.ts`), into production while
    the town builds a row the card names, and `growthSurplus` then banks none
    of it. A deficit is never moved, and a town in unrest moves nothing.
  - A production percentage can join the **empire stage** (`stage: 'empire'`),
    so it multiplies what the town's own bonuses made (The Marian Reforms'
    25% reduction).
  - A hex test asks whether a **fortified military unit** of the empire stands
    on the hex (`fortifiedUnit`), answered through the context's `GroundFacts`;
    the `fortifiedUnits` count counts those units inside a town's borders. A write
    of `Unit.fortified` moves the economy clock, in the writer or in its caller
    (`test/sim/slateRegister.test.ts`). An order to fortify and a step out of a
    trench move it only when the owner's law can read a trench (`lawReadsTrenches`).
  - **Disbanding a unit is a moment** (`disband`, paid in `applyDisbandUnit`):
    it carries the town the unit stood in and the unit's production cost, which
    a unit raised for free does not carry, and a rider can ask for that town
    (`inTown`).
  - **The harvest** (`harvestEnemyHexes`, run in the drill phase): a unit on a
    hex of an empire its owner is at war with yields its owner that hex's
    yields, through `payWindfallGrants`.
  - A camp near the towns of an empire whose law speeds it musters sooner
    (`campMuster`, `musterCamps`). The two war-loss rules
    (`unitLossWeariness`, `townLossWeariness`) left with war weariness on
    2026-11-23: The Glorious Dead keeps only its production for a lost unit,
    and The Funeral Oration (retired) keeps its row with no effects.
  - **Double Time** (`turnEffectRepeats`): an Order's periodic boons, musters,
    drills and harvests happen twice; a Doctrine's do not (the user's ruling of
    2026-10-16). It was dealt in bands 2 and 3 (`OrderDef.lastBand`) until
    batch DS1 retired it. Since batch DS9 The Second Reading is the one dealt
    card with a last band (bands 0 and 1), and the deal
    still reads the field.
- **Shapes that came with Dominion's Doctrines.** `healWithin`, `rankWithin` and
  `noFounding` still work, but no dealt row uses them now.
  - A grant can heal every unit within some hexes of the moment's hex
    (`healWithin`) and raise each fighting unit one rank (`rankWithin`,
    through `raiseToRank`; an Elite gains nothing, and the rank pays
    `settleRanksEarned`). `rallyAround` in the evaluator does both.
  - A grant can hang timed effects on the unit that acted (`actorTimed`,
    written to `Unit.timed`); `pillageAt` is the one seam that does it today.
    A pillage carries the raider's own strength (`pieceStrength`, `combat.ts`).
  - Three behaviour rules: `noFounding` (refused in `foundingError`, and in
    `buildError` for any unit that founds cities, so buying follows),
    `noExperience` (asked in `ranks.ts` by the fight's award and by
    `canEarn`), and `siegeScreened` (refused by `screenError`, `combat.ts`,
    which the tint, the forecast and the reducer all ask).
  - The rule `unitCost` with a unit `class` is a line of `explainUnitCost`, so
    a purchase follows it.
  - A strength line can count the Elites beside a unit (`CombatScale.rank`)
    or the attacks the empire's units have already made this turn on the same
    target (`attacksOnTarget`, read off `Player.strikesThisTurn`, which
    `recordStrike` writes only for an empire whose law counts them). A town is
    one target whatever beat of the assault strikes it.
  - An upkeep surcharge can name a rank (`rank`), and a unit a `free` rebate
    covers pays no surcharge at all (`freeByLaw`).
  - An amplifier can raise a great general's aura (`generalAura`, read in
    `generalAuraLines`), and a hex row can take a share of everything the hex
    pays (`wholePercent`, the hex's last line; see `docs/yields.md`).
    `generalAuraRange` makes the aura reach further.
- **The rules of the Tier IV build** (groups 2 to 6, 2026-12-27):
  - The scope `amongLargest` admits this many of the owner's towns, the largest
    first by real citizens. An equal size goes to the older town.
  - `metaRule` takes a `scope`. Two rows on one town do not add up; the larger
    count applies (The Jubilee Year, The Ommegang).
  - `beliefYieldsCountTwice` (The Holy See) reads the yield clauses of every
    belief of the empire again (`yieldClausesOf`). Happiness, authority and
    strength are not read again.
  - The counts `mostHeldLuxuryCopies`, `projectsHeld` (off
    `Player.projectsHeld`, saved) and `destinationCitizens` (on a route only).
  - `partnerTechScience` (The Foreign Correspondents) and the learning alliance
    add their percentages before `explainTechCost` divides once.
  - `alliancesPayTwice` (The Grand Alliance) doubles what an alliance adds, so a
    mission in a faith ally's town pays three times (`faithAllianceMultiple`).
  - `alliesPatronBonuses` (The Concert of Europe) reads the stored patron of
    each town, so two allies who both hold it do not loop.
  - A `slotRider` can count towns (`count: 'citiesAdmitted'` with `admits`).
  - `pressurePercent` and `missionOpenPercent` (The Apostolic Camera): the first
    raises the sum of a religion's lines once, before the town resists, and does
    not reach pressure pressed at once (`pressLump`).
  - `techStartsSymposium` (The Court of Rudolf II) stamps a Symposium's effect in
    `settleResearch`. The town has not held a project, so nothing else is paid.
  - The grant `completeQueues` (The Registan) writes the towns to
    `PlayerStatecraft.queueFinishes`. `settleFreshPayouts` finishes the items
    after the command or phase, so no settlement runs inside another.
  - `festivalsAndSymposiums` (The Academy of Secrets) makes `completeProject` pay
    two projects. The second report is `ProjectCompletionReport.also`.
  - `spendingCallsMerchants` (The Welser House) reads `Player.goldSpent` against
    `Player.merchantLedger` (saved), in `payMerchantLedgers`.
  - `capitalSharesBuildings` (The Inward Roads) raises the building with
    `addBuilding`, so the towns pay no completion reward and the chain is one step.
  - The grant `cardFromFormerOwner` (The Devshirme) draws from `state.rng` when
    the payout is composed (`drawFormerOwnerCard`).
  - A `periodic` can raise a unit in place of a yield (The Landsturm), and a grant
    can raise `unitCount` units for each item it counts (The Guarantor Powers).
  - A `heal` with `always` is read outside the test of rest (The Commissariat).
  - `bordersWound` (The Pré Carré) runs after the wall guns (`runBorderWounds`)
    and reports on `TurnReport.wallShots` with `border: true`.
  - `bordersAreRoads` (The Grenzers) is `MoveProfile.ownGround`, read by
    `pavedForMovement`, so every reader of `stepCost` sees the same road.
  - `faithfulEnemiesSlow` (The Excommunications) is a line of
    `cityYieldPercents` in the enemy's town, at the empire stage, so it halves
    all that the town makes.
  - `picksPerHand` (The Estates General) keeps the Order hand open:
    `OrderOffer.picksLeft` (saved) counts the cards still to take. The price is
    paid and raised once, a deck upgrade is refused after the first card, and
    `passOrderHand` closes the hand.
  - `faithBuysAsGold` (The Commendams) is read by `faithPaysForGold`. Units,
    buildings, hexes and routes are open to faith at once. Wonders, projects,
    research and great-person offers need the rule that sells them for gold.
    `buyRoute`, `buyResearch` and `purchaseGreatPersonOffer` take an optional
    `currency`; absent means gold.
  - `BuildingDef.cardTech` is a technology that a card-opened building also
    needs. It gives the row its age and cost column, and the tree does not list
    the row (the three wonders of The House of Salomon).
  - `logCardNews` records a card, buildings or units that a card gave
    (`PlayerStatecraft.cardNews`, saved for two turns). `payoutNews.ts` says one
    line for each to its owner: a toast and a line of the chronicle.
- **Five small automatic rules** (Dominion batch D12):
  - **The sight gate.** The three resource tile tests (`hasResource`,
    `resourceKind`, `resource`) answer only for a resource the asking empire
    can see. `GroundFacts.techs` carries the empire's technologies, so a card
    line on a hex, a count of hexes in borders and a scope over worked hexes
    never pay on copper, horses, camels, iron or niter before the technology
    that reveals it. A test with no ground facts reads the tile alone.
  - An amplifier can raise what a pillage pays (`pillageRewards`), narrowed to
    the raider's `class`: every yield of the raid, once, after the riders'
    percentages. A flat amplifier step can be paid once for each item a count
    finds (`perCount`, `max`, read by `cardAmplifierFlat`); the general's aura
    adds it before the share.
  - The `militaryGained` tally counts land military units gained, beside
    `unitGained`, which no card reads now.
  - The `rallyToGeneral` rule (`CardRuleEffect.range`, `cardRallyRange`) puts
    a unit gained beside the owner's great general nearest the town, if he
    stands within the range. `spawnTileFor` asks it first, so a built, bought
    or gifted unit rallies alike, on a hex that claims nothing.
- **Soldiers work hexes** (Dominion batch D13, The Limitanei): the
  `garrisonWorks` city rule (`CardRuleEffect.max`, `cardGarrisonSeats`) adds
  one seat to a town for each combat unit of its owner on the town's hex,
  ships included, up to the cap. `chooseCitizens` adds the seats to the
  citizens' seats, so the soldiers take the hexes after the citizens'. The
  extra hexes eat no food and count as worked hexes for every card. No new
  caller of `assignCitizens`: the seats change at the next assignment.
- **The three drafts and The Upstarts** (Dominion batches D14 and D15):
  - The `shoreRaid` behaviour rule (The Longships): in the `drill` phase,
    after the harvest, `raidFromTheSea` (`improvements.ts`) has each naval
    combat unit of a holder pillage the first enemy improvement on land beside
    it, through `pillageAt`. `cardShoreRaids` says how many hexes: one, or two
    under Double Time. The raids join `TurnReport.pillages`, so the victim's
    toast needs no new code.
  - A `unitStat` line can name `where: 'connectedTown'` (The Relay Stations):
    the unit stands in one of its owner's towns that the `connected` scope
    admits. `fullMovement` reads it, so the allowance refilled in
    `resetMovement` carries it.
  - The `siegeProductionBlock` behaviour rule (Circumvallation) is read in the *rival's*
    town: `explainOpusGate` (`yields/town.ts`), the second gate of step 13 in
    `docs/yields.md`, stops production while
    the town is `underSiege` and a holder that can lay a siege has a
    combat unit beside it (`cardOpusSiegeBy`). The town takes double siege damage. The line names the card, and
    the city panel prints it.
  - The `vsMoreTechs` combat condition (The Upstarts) mirrors `vsFewerTechs`
    through `knowsMoreTechs` (`rivals.ts`), and never holds against the wild.
- **Defer, never bend**: a card whose text needs a missing shape ships deferred
  and annotated, in player-plain prose. This rule repeats across beliefs,
  legacies, wonders and leaders.
- **Wagers**: [the current rules](wager.md) use calibrated milestones. Measurement
  configurations record results without rewards. Configurations without wager
  setup have no wagers. The removed deck and its penalties have no fallback.
  New games from the game page use provisional median-bot marks from
  `data/wagerCalibration.json`. The config stores a copy for replay. The source
  results and the small Age IV sample are documented in
  `docs/plans/age-v-wager-playtest-2026-11-26.md`.
- **The census** (`census.ts`, the `census` phase after `wagers`): every 13 to
  17 turns (`rules.census.min`/`max`), every living seat is ranked on one of
  fifteen kinds (`CENSUS_STATS`). The kind is drawn from `state.rng` and is
  never the kind of the census before. A kind in `rules.census.fromAge` is
  drawn only from that world age on (`currentWorldAge`): Followers from age III.
  The kinds of 2026-11-27 are `cardYields` (the Ledger's Government and Orders
  headings, six yields added), `landHeld` (the commission's `hexesOwned`) and
  `wondersHeld` (`wondersHeldBy`). `censusFigure` is the one switch.
  - The seat at the head earns the `censusLeader` Triumph:
    `rules.census.renown` (5) times the world's age, so 5 in age I and 25 in
    age V. The row's `perWorldAge` marker does it. `awardTriumph` stamps
    `EarnedTriumph.worldAge`, and `earnedTriumphPays` is the one formula that
    `explainRenown`, the Triumph diff and the census scroll read.

### One-time payouts: the record, the tally and the show

- **The record.** Each one-time payout of a card is written on its seat's list, `PlayerStatecraft.payouts` (`src/sim/cardPayouts.ts`): the card, the yield, the amount that was banked, the hex of the occasion, and the town for food and production. Each record has a number that only grows (`seq`). `payWindfallGrants` and `payDuePayments` are the two writers, through `logCardPayout`. The list keeps the current turn only: `pruneCardPayouts` runs once a turn at the head of the `collectYields` phase.
- **What a payout finished.** A payout is `fresh` until its bucket is next settled. The four `settle…Windfall` functions call `settleCardPayouts`, which writes what the settlement finished on the last fresh payout into that bucket: the front of a town's queue, a technology, a draft or a citizen.
- **The tally.** `PlayerStatecraft.grantTallies` holds what each card has paid on occasions, for the whole game. It is apart from `yieldTallies`, which the score reads. `explainCardPaid` adds the two. A seated card on the Council screen shows this total under the pointer ("Paid this game").
- **The ages.** `markAgeTally` writes both tallies down when an empire enters an age (`PlayerStatecraft.ageTallies`). `explainAgePaid` is the difference between two of them. The age plate names the three cards that paid the most in the age that ended, the six yields added as equals.
- **The show.** `src/ui/payoutShow.ts` draws: a copy of the card face at the place of the event counts the payout up, the yield's marks fly to the bank or the town, and a plate says what was finished and which card did it. `src/ui/payoutNews.ts` decides what to draw from the record: at once after the player's own order, and all together at the start of the player's turn (the three largest as cards, the rest as one line). The camera goes to the first town where something was finished. `?payouts` in the address adds a panel of made-up payouts for tuning.
- **Limits.** A card that scales an occasion's own figure by a percentage has no record of its own. A belief or a wonder that pays once is counted in the "more" line and has no card in the show.


## Religion and the clergy

Reference: **`docs/religion-v2.md`** (the machinery) and **`docs/beliefs.md`**
(every row, sync-tested) · code: `src/sim/religion.ts`.

- **Pressure has six sources** (`explainPressure`): the holy site, each city
  that follows, a following capital at twice a town's strength, each following
  city joined by road at any distance, each trade route from a city that
  follows, and each mission. The ruling of 2026-11-23 cut them to three; the
  ruling of 2026-11-27 (`docs/flags.md` part A) restored the roads, doubled the
  capital and added the mission. Since 2026-12-23 a mission stands in a town
  and presses only that town (next bullet). A wonder can add a line. An Altar (the row that
  was called the Temple until 2026-12-21) doubles the pressure of the faith its
  city follows, and other religions press it at full strength. The new Temple
  row does not.
- **A road presses a quarter of a town's strength** (`roadStrengthPercent` 25,
  the user's ruling of 2026-11-27), and the belief The Long Road makes it a
  town's full strength (`pressureRule roadStrengthPercent` +75). The figure is
  kept in quarters of a point (`quarterShareOf`, `religion.ts`), which are
  exact in a JavaScript number, so a line, `City.pressureBank` and the convert
  may hold 0.5. The Spread tab prints the quarter (`signedPressure`); the other
  faith surfaces still round to a whole point.
- **Missions** (2026-12-23, `src/sim/missions.ts` and `missionErrands.ts`): an
  apostle or a prophet is sent to any explored town of an empire you are not at
  war with (`openMission`), and walks there by itself (`Unit.missionTo`). The
  mission (`City.missions`) opens ten turns after it arrives and then presses
  the town by 10 a turn. In a foreign town that follows, it pays its sender 2
  faith, 1 more for every five citizens, and 1 culture. It ends only if the
  town is razed. It replaced Proclaim and the mission on wild land.
- **The Consistory** (age IV empire building, The Holy Office): rival
  religions press the owner's towns 50% less along roads, trade routes and
  missions (`pressureRule rivalPressurePercent` −50 with `sources`, read by
  `cardRivalPressureBySource`). It adds to Inquisition and The Holy
  Inquisition on those lines only, each line floored at nothing, in the one
  "Resisted" line.
- **Missions on the Spread chart**: a small cross beside the town, in the
  religion's colour, and a list of your own missions in the side.
- **The enhancer belief Inquisition** (ruled 2026-11-23, `docs/flags.md`,
  "Follow-ups to the eight simpler rules"): rival religions press the holder's
  towns at 70% strength (`pressureRule rivalPressurePercent` −30, read by
  `rivalShare`), with or without an Altar, in the tide and in every lump. In
  `explainPressure` it is the "Resisted" line, before the Altar's line. Its
  second effect is +1 authority for every two of the holder's cities that
  follow the holder's religion (`pays` count `citiesAdmitted` on
  `ownersFaith`, `per` 2), a labelled line in `explainAuthority`. "Your" is
  the holder of the holy site, as for every enhancer belief. The Order The
  Holy Inquisition's −80% now also applies in the tide in towns with no Altar,
  as its text says; before, the tide applied it only in towns with an Altar.
- **Religion is a tide, not a verb.** A city's religion is derived (the faith
  more than half its citizens follow), never stored. `spreadReligion` measures
  every town against one board, then moves every town; `bankPressure` has exactly
  two callers, the tide and `pressLump`. `pressLump` has exactly three, pinned
  by source in `test/sim/religion.test.ts`: a
  battle rider's lump (`payBattleRiders`, `combat.ts`; The Crusader Orders), a
  founding's lump (`foundCityAt`, `cities.ts`; The Parishes) and a conversion
  moment's lump (`drainConversions`, `religion.ts`; Pentecost). All
  hand a presser down to `payWindfallGrants`, because the evaluator may not
  import `religion.ts`.
- A founding draws one unused name. It prefers the pantheon’s axes, then uses
  the rest of the roster. The cap is ⌈2/3 × real players⌉.
- **The clergy**: the prophet (two charges; founding, a further holy site, or a
  belief takes both; a mission takes one), the apostle
  (two charges; open a mission, heal, place a relic), the inquisitor (purge, plus a
  standing adjacency aura). Rites are city actions. Charge prices are read in one place (`chargeCostOf(state, playerId,
  verb)`), spent in one, refused in one, printed by one. The price takes the
  empire because a card may set it (the `chargePrice` rule, read through
  `cardChargePrice`; Devotion batch DV7): under The Anchorites a further holy
  site costs one charge. Under The Abbeys (`apostlesPlantHolySites`) an
  apostle may raise a further holy site at the same price, for an empire that
  has founded a religion, and the unit sheet shows it the row while the rule
  holds.
- **Rites** are town actions paid for with faith. Each town has one place, or two with The Double Feast. Every live rite lasts ten base turns. The Octave adds 100%, the Chapel in the starting town adds 50%, and Chichen Itza adds 50%. These bonuses add before the game calculates the duration. The great rite starts a rite over the realm (see below), and The Rites Commonwealth lets the capital start one. All towns use the capital’s duration. Each town credits the start and each subsequent tenth turn while the rite remains active.
- The Votive Offering adds production equal to the town’s faith each turn. The Restoring of the Host heals friendly units within three hexes of its town each turn. The Vigil of Arms gives strength to friendly units in range when it starts. Consecration of the Bounds adds culture on resource hexes and speeds up border growth. The Rite of Plenty gives gold per citizen. The Night Watch gives science per citizen, the Rite of Naming gives food per citizen, and Hallowing adds faith on improved hexes.

- **The rite price** (the ruling of 2026-11-26, schema 270). A rite costs a
  flat price for the empire's age, `rite.costByAge` (15, 30, 50, 120 faith in
  ages I to IV). Starting a rite does not raise the next price, and
  `Player.ritesStarted` is gone. `riteCostFor` is the one reading; a `riteCost`
  card (The Capitulary of Herstal, the Great Ziggurat in its town) applies
  inside it, floored once. `ritesAffordable` is the bank over the price. Every
  active rite credits its town and population again on each tenth turn it
  remains active; these credits pay card riders and advance tallies.
- **The great rite** (the same ruling). An empire that holds a holy city
  (`heldReligions`) starts one known rite in every town it owns with the
  command `greatRite {rite}`, and no prophet. It costs
  `rite.greatRitePercentPerTown` (half) of a rite's price for each town, summed
  and floored once (`explainGreatRiteCost`, `foldGreatRiteCost`). The gate is
  `greatRiteGate` (`greatRiteUnavailable`, then `realmRiteError`, then the
  bank). It replaces what each town keeps through `sayRiteOverRealm`, so under
  The Double Feast a free place is used first and the older rite is lost only
  when both places are taken. The prophet's `empireRite` act and command are
  gone. For the Rites tab: `riteCostFor`, `foldGreatRiteCost`,
  `greatRiteGate`, `explainRitePreview` with `riteVoicesByGain`,
  `keptRitesByTown` and `ritesDisplacedBy`, all in `src/sim/religion.ts`
  except the preview (`src/sim/cardImpact.ts`). The bots price it in the faith
  book (`greatRitePlan`, `wants.ts`) and send it from the spend arm; they never
  buy a prophet for it.
- **The faith's reach** (Devotion batch DV5).
  - The `found` occasion carries the citizens the new town is founded with,
    and a grant's `pressure` can be a share of the moment (`fromOccasion`).
    The Parishes presses one convert's price for each citizen, for each
    religion the founder is paid by, so the town follows from its first turn.
  - The behaviour rule `followersShareSight` (The Confessors) makes every town
    of another empire that follows your religion a sight source for you in
    `sightSources` (`visibility.ts`), at the base city sight. It is read
    whenever your visibility is recomputed.
- **A conversion as a moment** (Devotion batch DV6, feature F).
  - The windfall moment `townConverted` is paid to the empire a religion pays
    (`religionFounder`) each time a town it does not hold turns its majority
    to that religion. It carries the town (`townId`), its citizens
    (`population`), and `firsts` with `conversion` the first time the town
    turns to that empire's faith.
  - The moment is queued where the town turns (`noteFirstConversion`) and
    paid when the pressing ends (`drainConversions`): after the tide's sweep,
    or at the end of a lump that is a pressing of its own. The queue is paid
    in the order the towns turned. A lump paid at a moment (Pentecost) joins
    the same queue, so a town it turns is paid in its turn.
  - A town queues the moment at most once a turn for each religion, by an
    absolute turn stamp (`City.convertedOn`), so a chain always ends.
- **The Interdict** uses the `workInterdict` rule. A foreign city that
  follows the holder's religion sends no points from its Great Work project.
  `explainGreatWorkContribution` names the card in its point breakdown.
  The project's selected yield and normal production are spent. Other yields continue.
- **The two largest rule-breakers** (Devotion batch DV8).
  - The action rule `twoRites` (The Double Feast) gives each town of its
    holder two places for rites (`ritePlacesFor`, the one reading).
    `cityRites` lists the rites a town keeps, oldest first; `cityRite` stays
    the reading for "keeps any rite", so the `keepingRite` scope, the
    `citiesKeepingRite` count and The Festival Calendar do not pay twice.
    The rite gate refuses a rite the town already keeps, or a town with no
    free place. A rite over the realm (the great rite) takes a free place, or
    the place of the town's older rite (`ritesDisplacedBy`, which the rite
    preview reads too). With one place every rite is placed as before.
  - The behaviour rule `faithfulKillsConvert` (The Turning of Swords) is read
    in `applyCombat` beside Blood Brothers' `barbarianKillsConvert`. An
    enemy land soldier the holder's attack kills on land that a following
    town owns, outside a town, changes sides through `captureUnit` at full
    health (`cardTurningSides`). It is a capture: no kill or death riders and
    no kill or loss tallies, but the loser's war record counts it. At most
    once a turn for each card (`PlayerStatecraft.sidesTurned`, an absolute
    stamp).
- Who is paid: the pantheon pays the empire that consecrated it; **follower**
  beliefs pay city-locally to whoever owns each following city (a rival's faith
  in your town is a gift); **founder-side** pay follows the holy site's stones;
  **enhancers** bend the tide itself.
- Four follower beliefs open a **faith house** — bought with faith, never built,
  only in a city that follows. They carry the belief keyword **Faith house**
  (batch B1): `beliefKeyword` (`religionData.ts`) reads it off the belief's
  data (an effect unlocking a row `isFaithHouse` answers yes for, read off
  `purchaseOnly`, `purchase.currency` and `followingOnly`), `describeCard`
  prints it first, `CARD_KEYWORD_ENTRIES` gives it the Order keywords' tooltip
  on hover and focus, and `concept:faithHouse` is its Concepts page. The
  belief's own sentence then says only what it opens and what the house gives.
- **The belief update** (batch B1, schema 241,
  `docs/plans/belief-update-2026-11-10.md`). Fourteen gods, four follower and
  four enhancer beliefs pay something new, and the Gurdwara and the Dar-e Mehr
  changed; Patron of Merchants, The Muses and The Alms Box joined. Theocratic Mandate and the consecration The Green Cathedral are
  removed. Feast Days is held: no shape adds a flat number of rite turns in one town. The `periodicOffer` shape and the `founderTrickle`
  amplifier target lost their last rows and are removed, so the religion phase
  is the faith ladder alone (`openFaithLadder`). A purchase rider on a town's
  own cards (The Alms Box) is read when the price is asked in that town
  (`cardPurchaseRiders`). The game prints a belief through `describeCard`,
  never through its `text`; the rites' texts are printed on the city screen's
  rite rows.
- A **reroll** uses the open hand's paid reroll count. Its faith base is 25
  for Orders, 100 for Doctrines and 50 for great people. Each paid reroll of
  that hand doubles the next price. A new hand resets the count. The age
  multipliers are 1, 1, 1.6 and 2.2. Beliefs keep their separate ladder and
  free first reroll. Stock free rerolls do not raise the paid count.
  `explainRerollCost` is the shared price and `rerollError` is the shared gate.
  The Brokers' Redraw permits gold on every hand at three times the faith
  quote. A paid gold reroll counts as a gold purchase. A faith reroll counts
  as faith spent, but not a purchase. Free rerolls count as neither.

## Great people, renown, legacies, Triumphs

Reference: **`docs/great-people.md`** (generated roster, sync-tested).

- **Called, never built or bought.** Renown is one pool, banked in exactly one
  place (`settleRenownWindfall`) and explained as one list. The ladder is
  `floor(75 + 58n + n^2.65)` — the draft ladder's arithmetic, one currency over.
  The linear term is 58 since batch GP1 of 2026-11-12 (it was 180).
- The draw is **weighted and never restricted**: every name of the age is in the
  bag, each family weighted by its share of where the empire's renown came from.
  Names are world-shared and consumed on the pick. The draw spills
  `[age, previous…, next…]`. A spent roster banks rather than blocks.
- **The Renown tab** (batch GP1 of 2026-11-12): the renown figure's hover card
  and the Reliquary show each family's chance for the next offer
  (`greatPersonOdds`, worked out from `greatPersonBag`, the bag the draw reads)
  and the ages in the bag. The renown ledger prints one line for each town
  (`explainRenownByTown`, `src/ui/renownTab.ts`); on the Reliquary the line
  opens to the town's sources.
- A person arrives with **one charge** and two verbs: the **act** pays now
  (the engineer's hammers aged by `actPerTech`; three families hold a city
  project in every town, see the city projects bullet), the
  **work** plants an improvement for good and **opens the seam it covers**.
  Either spends the piece and leaves the **legacy**.
- Legacies are ordinary card effects, `liveEffects`' sixth source. **Revocation
  is marking, never deleting.** Since Magisterial batch MG8 the meta rule
  `legaciesCountTwice` (The Immortals) pushes each live legacy a second time at
  that source, read off the effects already walked (`metaReadings`). The
  counts of people and families do not change.
- Since Magisterial batch MG8, spending a person is a moment the cards pay on
  (`greatPersonSpent`). `spendGreatPerson` pays it once for each person, for
  an act or a work, at the capital, with the work as a fact, after the legacy,
  the tally and the piece's removal. A rider can pay only while one of the
  empire's cities funds the Great Work (`whileFundingGreatWork`, The Last
  Commission). Its points use `addGreatWorkPoints`, not a city production bank.
- Since Magisterial batch MG9 the work-laid moment (`improvementBuilt`, paid by
  `payWorkLaidRiders` for a worker's build and a great person's work) carries
  its hex when the row now stands on it, so a rider's tile test can ask for a
  great-person work there. A grant can give the unowned hexes beside the
  moment's hex to the nearest town (`claimBeside`, `claimUnownedBeside` in
  `cities.ts`, entry 32 of the register of mid-turn yield changes; The
  Landmark Bounds). A combat line can ask for a piece standing on a
  great-person work, whoever owns it (`standingOnWork`; The Custodians).
- Since Magisterial batch MG13 the action rule `actThenWork` (The Universal
  Genius) is read in `greatPersonActAt` as the person acts. While it holds,
  the act pays and the piece stays on the board, marked `Unit.acted`.
  `greatPersonActError` refuses a marked piece a second act, and the work
  spends it, even after the card has left its chair. So the legacy, the
  `greatPersonSpent` tally and the moment still come once, at the work.
- Three card clauses buy a great person (`OFFER_PURCHASES`), all issued from the
  Reliquary's rail.
- **Triumphs**: `Player.triumphs` is append-only and turn-stamped, read by
  diffing. `triumphs.ts` owns the only trigger switch — announced occasions
  against standing counts. `state.contested` keys `(id, age)`, first by log order.

## Trade routes and luxuries

Reference: **`docs/trade.md`** and **`docs/luxuries.md`**.

- A trader is its own stacking-free category, **neither built nor bought**: a
  caravan is hired with the route (`buyRoute`), and `Unit.trade` presence IS the
  route — there is no route register. A cart survives its route and is re-sent
  before a new one is hired. A cart is never asked for orders.
- **The hire price** is `rules.trade.routePriceBase` (75 gold) plus
  `rules.trade.routePricePerRunningRoute` (15 gold) for each route the seat has
  running, then a card's rider as its own line (`explainRoutePrice`, batch
  TR2). An idle cart is not a running route. The
  price no longer follows the Trader row's production cost.
- **A route has no term** (batch TR2). It runs until its owner cancels it, or
  a war, a plunder, a lost town or a ban ends it. There is no renewal and no
  auto-resend. **A cancel waits for the first arrival**: `cancelRouteError`
  refuses it until the caravan has reached its destination once
  (`TradeRoute.reached`, written by `marchOneTrader`; `routeReached` reads it).
  A cancelled route leaves its cart idle. Adopting The Sea Ban or The Inward
  Roads ends the seat's routes abroad at once (`endRoutesBannedAbroad`).
- **A route records the hexes its caravan walks** (`TradeRoute.hexes`, the
  ruling of 2026-12-16): the leg it walks now, written by `writeRouteLeg` at
  the start and at each turn-round. `routeWalk` (`routes.ts`) is the one
  reading, and a preview hands it the path the gate surveyed
  (`routePreviewHexes`). Two things read it: the `routeGarrisons` count (The
  Caravan Guards) and an improvement marked `paysRoutes` (the Waystation),
  which gives each route that passes it the yields of its hex
  (`routeStopLines`). Under The Estado da Índia (the `routesPostInPassedTowns`
  rule) each leg also opens the seat's post in every town whose hex it passes
  (`openPassedPosts`, `trade.ts`); `closePassedPosts` drops an unripe one when
  the route ends, through `closePost`.
- **A grant can be paid later** (`WindfallGrantSpec.afterTurns`, The Bills of
  Exchange): the figure is kept on `Player.duePayments` with the absolute turn
  it falls due, and the `duePayments` phase pays it.
  A trading post is established after ten turns (`rules.trade.postEstablishTurns`; twenty until 2026-12-14).
- **A trading post pays gold** (the user's ruling of 2026-12-07, built on
  2026-12-14). An established post pays its empire `rules.trade.postGold` (1)
  gold a turn, plus `postConnectionPercent` (50) percent of what a city
  connection to a town of that size pays (`postGold`, `routes.ts`). Every post
  pays, in a town of the empire's own or abroad. A war with the host or a
  blockade of the town stops the pay and not the post (`cityPostPays`). A post at
  home pays in the "Connected towns" line of `explainEmpireGold`, with the
  town's connection gold. The posts abroad are the line after it, "Trading posts
  abroad".
- **Where a player sees posts.** The Caravans screen: a lozenge beside the town
  on the chart (gold when established, hollow with the turns left, struck
  when paused), a sentence under each running route and each route on offer, a
  sixth list "New posts", and a third tab "Posts": your own towns first
  (connected, being connected, or not connected with a button that chooses the
  best route), then the posts abroad. A toast says when a post is established
  (`createPostWatcher`, `notifications.ts`), and a press on it opens the
  screen. The city panel's chip says "Connected", "Connected in N
  turns" or "Not connected". The town label on the map has a small stall when
  the town is connected, or when it is another empire's town with your
  established post. A ring fills round it while the post is being established
  (`postMark`, `cityBanners.ts`; the drawing is a placeholder).
- A route is **entirely land or entirely sea**, never mixed; the mode narrows the
  survey. A sea route pays a premium and lays no road.
- What a route pays is read off the **origin's** buildings and paid to the
  **destination**, derived fresh each turn. International routes pay the sender
  flats and the host a gold line; a card's route row may name the **crossing**
  (domestic or international). Route slots fold over building `routeSlots`.
  The figures are flat: the Market and the Lighthouse give 1 each and the
  Caravanserai gives 3, and no building's slots grow with its town. The three
  route wonders (the Colossus, Machu Picchu, the Great Stelae of Aksum) give 2
  each, and Currency gives 1 through its route rider (the rulings of
  2026-11-27, `docs/flags.md` part G). The Karum of Kanesh and The Estado da
  Índia give one slot for each three or two paying posts (a `routeRider`
  counted by `allPostCities`).
- **The Commerce Doctrines of 2026-12-16**
  (`docs/plans/commerce-doctrines-build-2026-12-16.md`). The rules they added:
  - `routesCountAsGoldBuildings` (The Colleganza): each running route a town
    sends counts as one of its gold buildings for the cards
    (`countsAsBuildings`). The purchase rules do not see it (`atTheCounter`).
  - `luxuryHexesTakeBuildingBonuses` (The Laurion Leases): an improved luxury
    hex takes each flat bonus a card gives each gold building or each Market
    of its town (`buildingBonusHexRows`).
  - `capitalTakesBestLuxuryHexes` (The Casa de Contratación): the capital
    gains the yields of the best improved hex of each luxury
    (`capitalLuxuryHexLines`, a step-3 card line).
  - `mountainsAreManufactories` (The High Towns): each mountain in the borders
    pays a Manufactory's yields and counts as one for the owner's cards
    (`GroundFacts.mountainWork`, `worksStandInFor`).
  - `luxuryHexesCopyBestNeighbour` (The Haciendas): an improved luxury hex adds
    the yields of the best hex beside it (`GroundFacts.haciendas`, read in the
    hex fold after the card lines).
  - `buysOnCredit` with a `buildingCategory` (The Trapezitai): the credit is
    counted for each building of that category (`creditOfRow`).
  - `goldBuysResearch` (The Longitude Prize): the `buyResearch` command pays
    gold to finish the current research (`explainResearchPurchase`,
    `researchPurchaseError`, `buyResearchAt` in `tech.ts`). The star chart's
    head carries the button.
  - `secondGoldBuildings` (The New Exchange): a town may raise a second copy
    of a gold building. The copy goes in `City.buildingCopies`
    (`addBuildingCopy`), and `townBuildings` returns it beside the first.
    `secondBuildingCopyOpen` is the one gate the queue, the purchase counter,
    the build list and `settleProduction` ask.
- **Roads**: `Tile.road = builderId`, written only by `layRoad`. Maintenance is
  charged only on roads this empire's traders laid, excluding city centers. Roads do not connect
  towns: a trading post does.
- **The Caravans and Roads screen** (`tradeScreen.ts`, `caravanChart.ts`,
  `tradeScreen.css`; layout C, chosen by the user on 2026-11-26) is a chart of
  towns beside a route book, with a roads strip at the foot:
  - the chart is SVG built from the seat's own chart of the map: explored land
    and water, roads on explored hexes, running routes (laid, still paving, by
    sea), and the towns the seat can name (`townIsCharted`: its own, and every
    town on explored ground, as it is now). The wrap is cut at
    `chartSeam`, so no town of the seat's is split. Wheel, pinch, drag and
    + - 0 zoom and pan; a choice moves the view to it. Names show for the
    capital, the chosen towns, the top five lines, and on hover and focus
    (`placeLabels`). No caravan badges;
  - the look is style A with the gouache planes (ruled 2026-11-26): the sea
    is the dark table, the land a cream plane with a soft shadow, and each
    empire's land the cream mixed toward its banner colour (`planeColour`):
    the seat's own more than half the way and held light and coloured, the
    others three tenths of the way. Towns as wax seals, an inked coast of uneven
    weight with waterlines, a few landmarks from the terrain, and the unknown
    a plain grey lighter than the sea. The outlines are shape 4
    (`chartShape.ts`: a raster of four cells to a hex, blurred, wobbled by the
    renderer's hash, contoured, with towns, roads and land routes guarded),
    cached while the ground is unchanged. Every explored hex shows its owner
    now, in sight or not (`ownershipAsSeen`); an unexplored hex shows none;
  - press a town of yours to make it the origin: the towns it can reach stay
    lit, the rest fade, and a note counts both. Press a lit town, or a line of
    the book, to choose that route;
  - the book has two tabs. "Send a caravan" ranks five kinds (Richest, Feeds a
    town, Connects a town, Science and culture, Foreign partners), several
    candidates each, for the chosen origin only (or for the kind on show from
    every town). A chosen route shows what each end gets, with an end that gets
    nothing left out (`routeEnds`), land or sea, the turns and its road, and
    one Send: the idle caravan, or "Hire and send" with the price on the
    button (one `buyRoute` command). "Running" lists each route with what it
    pays, the turns it has run, its paving and Cancel;
  - **the paving rule**: the road of every running route counts as laid
    (`readRouteNetwork`: each running route's path, the hexes it has still to
    pave, and the towns connected and being connected). "Connects a town" ranks
    only routes, by land or sea, to a town that holds no post of yours yet;
  - the roads strip shows the hexes laid and the road bill;
  - no Deals in force door and no route totals in the head (the user's
    rulings on the second pass). `readRoutes` keeps each offered leg's path
    (`RouteReadingRow.legs`); a leg is the hexes walked, the origin's own hex
    not among them;
  - **the leg surveys are kept** (`src/sim/routeSurveys.ts`, 2026-11-26). The
    reading is still on the revision, but each leg's path and turns are kept
    while nothing a caravan's search reads has changed: each hex's ground,
    paving, foreign town, piece of a seat at war and zone of control
    (`freeStackerGround`, `pathfind.ts`), and the caravan's profile at its
    town. A command that moves only the seat's own pieces, or sends a caravan,
    keeps every survey, so the screen re-reads in tens of milliseconds. On a
    late board the ground changes most turns (barbarians, wars, new road), so
    the first open of a turn still runs the searches. Surveys are kept only
    inside `withFieldsHeld` (the reading, and each bot decision); the reducer
    and the turn's phases always measure. The gate asks its pair clauses once
    for both modes (`gatePair`), and land searches from one town share a failed
    search's proof (`SearchProof`).
- **A luxury's signature is a list** on its row read by ONE evaluator
  (`resourceEffects.ts`). A luxury counts once per kind, not per tile — silver
  and gold break this deliberately in Æra III. Most luxuries have two tiers, the
  second gated on `fromAge: 3`; a locked tier is still shown.
- **Access is `openedResource`**, four clauses in precedence: the reveal tech
  (which binds improvement, city AND yield), a great person's work or a
  unique improvement (`improvesAnyResource`; either one improves whatever
  resource it stands on, and a resource hex does not refuse it), the
  improvement, then a city on the seam. A resource pays only an empire that can
  name it.
- **A road abroad lends no luxury** since batch TT1. The Silk Road's loan, its
  gold on foreign routes, and the Trade screen's loan lines and "New luxuries"
  group are gone with the `routesImportLuxuries` rule. The one loan left is The
  Capitulations' (`postsLendLuxuries`): each foreign town holding the seat's
  paying post lends one kind it holds improved, at
  `rules.trade.importedLuxuryPercent` of a dug seam's pay (`luxuryLoans`,
  `resourceEffects.ts`). The figure is 100 since batch DS4, so a loan pays as
  one copy does.
- **The meters after batch TT1.** Every founded town costs 3 authority, on the
  coast or inland (`rules.meters.authority.coastalCity` is gone). The Civil
  Service, the Assize Court, The Examination Court and The Post Station give no
  authority, and Gracia Mendes Nasi gives 3 (5 after TT1, 3 since batch GP1
  of 2026-11-12). Satrapies and The Civil Service
  give no happiness, and the Public Bath gives 1 in its town while the town is
  connected (the capital always is). Each different luxury still gives 4 happiness, and
  both reward steps for spare happiness stay.

## Leaders

The sixteen leaders and their deck pairs are listed in `docs/leaders.md`. Each
leader has two abilities, one unique unit and one unique building or improvement.
Pachacuti has the Terraces and Cyrus has the Paradise Garden. Eight retired
leaders remain available to load from an older game configuration. The
abilities are ordinary card
effects, live for the seat from the turn it sits down and for the rest of the
game — `liveEffects`' twelfth source, folded and described by the machinery that
folds a doctrine's. The uniques are ordinary roster rows carrying
`unlockedByLeader`, opened by `isUnlocked` for the one seat whose sheet names
them and only once the row's **own technology** has arrived; a row nobody names
is a bench. An improvement unique is the same two questions asked one table over
(`leaderOpensImprovement` + the row's `requiresTech`, through
`improvementLeaderError`), since a work of the ground is not a queue row; a
variant improvement may carry `countsAs`, which is what makes a terrace a farm
wherever the rules read a farm. There is no draft, no offer and no age machinery — the first cut's
deck of twelve cards a figure retired in batch L6a. Leaders also carry **start
biases** (three stages, `startPositions.ts`), a list of **city names**, a pair of
**colours** the board wears and a **people** word ("Inca", "French") for the
sentences that want a nation; all four are tables in `docs/leaders.md`, mirrored
in `data/leaders.json` and held together by sync tests. A seat is **called by its
figure everywhere** — see the surfaces section's `seatName` / `seatPeople` note.

## Independent towns

`docs/plans/independent-towns-2026-12-23.md` is the spec; the rows and numbers
are `data/independents.json`. A game has them when `GameConfig.independents` is
true.

- **Seats.** Each town has its own seat after the barbarian seat, with
  `barbarian: true` (it is no empire, so `realPlayers` leaves it out) and
  `independent: <row id>`. So a war with one town is an ordinary row in
  `GameState.wars`. `isBarbarian()` means the wild only; `isIndependentSeat()`
  means a town.
- **Files.** `independentSeats.ts` places the towns and their garrisons,
  `independents.ts` reads envoys and patronage, `independentTurns.ts` does the
  end of the turn (age, peace, quests, patron) at the start of the
  `commissions` phase.
- **Envoys** are counted fresh by `explainEnvoys`: finished quests, one for a
  trading post, one for the town's religion. `IndependentTown.patron` is stored,
  because a tie keeps the present patron; `settlePatron` is its one writer.
- **Pay.** The envoys' yields and the patron's bonus are card effects, pushed at
  the end of `buildLiveEffects`.
- **War.** `declareWarAt` has a path for a town: no riders, no deals, envoys
  gone. Ten turns without an attack end it. A capture calls `endIndependence`.
- **Bots** (`src/ai/envoys.ts`): an envoy is a term of a route's worth and of a
  mission's. A bot declares on a town only when it has no other war.
- **Interface.** The banner flies the patron's crest and opens the town's sheet
  (`src/ui/townSheet.ts`). Foreign courts lists every met town. The Compendium
  shelf is `town`.

## Friendship and alliances

`docs/plans/alliances-2026-12-23.md` is the spec; the numbers are the `pacts`
block of `data/rules.json`.

- **Files.** `pacts.ts` is a leaf: the register (`GameState.pacts`,
  `GameState.pactProposals`), its readings and the end of a term.
  `pactVerbs.ts` holds the verbs and their gates. `alliancePay.ts` holds the
  trade and culture lines, which `empireStandingLines` adds.
- **Commands.** `proposePact`, `answerPact`, `noticePact`. If both sides ask for
  the same thing, they agree at once. A proposal lapses after `offerTurns`.
- **Friendship.** `declareWarError` refuses a friend. `bordersOpenTo` answers
  true. `settlePacts` renews or ends each term in `settleDiplomacy`.
  `beginProjection` ends every friendship of that empire.
- **Alliances.** Learning is a line of `explainTechCost`. Faith is in
  `missionWage`. Defence is `joinDefence` in `diplomacy.ts` and the ally's own
  sight in `sightSources`. An ally joins only when it could declare that war
  itself, so a friendship or a truce with the attacker keeps it out.
- **Bots** (`src/ai/pacts.ts`) judge a pact by `warLean`; `declarationLean` reads
  0 for a friend. The knobs are the `pacts` group of `data/ai.json`.
- **Interface.** `src/ui/pactCard.ts`, opened from Foreign courts or from a
  proposal by the turn button.

## Barbarians

The wild is a real seat, appended **last** (`seatBarbarians` extends all three
parallel arrays); `realPlayers(state)` is the register of "who counts" for
victory, elimination, meters, blockers and rosters. Camps live in
`GameState.camps`, not on the map. Roles derive per turn. The wild never captures
a city and never captures a unit, and it wears the war-red rim like any enemy.

Camps (batch BR1, `src/sim/barbarians.ts`; the numbers are `rules.barbarians`):

- Camps are founded from `firstCampTurn` (6), `campsPerSpawn` (3) at a time,
  every `campEveryTurns` (3) turns, up to `maxCamps` (24). So the first four
  founding turns are 6, 9, 12 and 15. The cadence was every two turns until
  2026-11-22 (the user: "oh i didn't realize camp sapwns were so quick", then
  "let's make it every 3 turns").
- A new camp starts with one unit (`campStartUnitsMin` and
  `campStartUnitsMax` are both 1 since 2026-11-22; a wider range is a roll on
  `state.rng` made right after `foundCamps` places it). The first unit stands on the camp and digs in. The band does not
  move on the turn it appears: `barbarianTurn` takes its list of units that may
  act before it founds camps.
- Each soldier has one of five jobs, derived each turn by `barbarianRoles` and
  never stored, in this order: escort, warden, guard, thief, raider.
- A camp keeps `maxUnitsPerCamp` (2) guards: the warden on the camp hex and a
  guard, the next nearest soldier within `campUnitRadius`. A guard fights what
  comes near and patrols, and never goes farther from the camp than
  `campUnitRadius`.
- Every other soldier is a raider. It fights an adjacent soldier first.
  Before attacking a city, it selects the visible enemy improvement that it
  can reach this turn for the least movement. The lower tile index breaks a
  tie. If the march uses its last movement, it can pillage on a later turn.
  Otherwise it closes on a visible target within `aggressionRadius`, or
  marches on the nearest town it can reach over land (`raidGoal`).
  The wild leaves a seat with `barbariansPassive` out of its target list.
- **A camp's reach** (the user's ruling of 2026-11-22: "Lets give camps a
  maximum radius of 8 that it will attack"). A raider or a thief chooses a
  town, an improvement or a unit only if it stands within `campAttackRadius`
  (8) of the soldier's camp, and its walks stay inside that circle
  (`campReach`). An adjacent soldier must be inside the circle too. A raider
  with nothing in reach drifts round its camp, within `wanderRadius`. The
  warden and the guards stay closer than that already, so the radius is the
  outer limit of a camp's attacks.
  - A unit's camp is derived each turn, never stored: the nearest camp, if it
    stands within `campAttackRadius` of the unit.
  - A unit with no camp that near (a rebel raised by unrest, or a raider whose
    camp was burnt with no other camp near) has its circle centred on itself.
    It attacks only what is within `campAttackRadius` of where it stands, walks
    without a circle, and with nothing in reach drifts toward the nearest camp.
- A camp musters every `unitEveryTurns` (5) turns, counted from its own
  `foundedTurn`. A camp short of guards musters a guard. A camp with all its
  guards musters a raider, but only while the world holds fewer than
  `raidersPerCamp` raiders for each camp (thieves and escorts count). The
  counts come from the roles (`campCensus`).
- **The muster is a coin** (the user's ruling of 2026-11-22: "spawn a new unit
  with 50% likelihood"). A camp that would train a unit at its muster trains it
  only if `nextInt(state.rng, 0, 100)` is below `musterChancePercent` (50). The
  die is thrown last, after the camp is found due, not full, able to field a
  unit type, and not boxed in, so a camp that would train nothing throws no
  die. At 100 or 0 no die is thrown. A camp gains a unit about every ten turns.
- Difficulty tier 3's wave (`foundAgeCloseCamps`) still raises two units a
  camp. The coin does not touch a new camp's band, and the wave's camps then
  muster and raid by the rules above.

## The endgame

Reference: **`docs/beads.md`** (the model) and **`docs/wager.md`** (how a bead is
earned).

- **A bead comes from a wager kept or from a grant, and from nothing else.** The
  old deeds and their counters are removed. The Compendium lists current grants.
- Age V opens for every empire when one knows Alchemy or takes a Tier V Order.
  `greatWorkOpen` derives this from the state. There is no stored opening flag.
- Each city can run the Great Work project with production, science or culture.
  Its chosen yield funds the empire's bar. Normal production pauses. The capital
  can also buy points with gold or faith through `explainGreatWorkPurchase`.
- Three stages each use `rules.stagePoints` in `data/greatWork.json`. Each stage
  allows one element boon. Repeated elements are allowed. Beads have no cap, and
  each bead adds `pointsPercentPerBead` percent to the points a seat makes.
- Three completed stages and their chosen boons permit Projection in an owned
  city. It needs no beads. `projectionError` checks the command. It lasts seven turns.
- Holding that city at Projection's absolute end turn wins through
  `closeTheGreatWork`. A capture breaks it, pays the captor a bead and leaves
  the former owner's stages and beads intact. A new Projection takes seven turns.
- `greatWorkProgress` supplies public bars, boons and Projection details.
  `greatWorkEvents` supplies stage, start and capture notifications to every seat.
- The old Magnum Opus building is retired. Claude owns the new screens;
  `docs/plans/great-work-build-2026-11-26.md` records their shared interface.
  Basic playtest controls on the Abacus page allow funding, purchases, boon
  choices, free technology choices and Projection. Press `A` to open the page;
  once the fifth age is open, the Great Work band at its foot opens the controls
  on a panel over the page (`src/ui/abacusScreen.ts`).
- **The Opus close** (`src/ui/opusClose.ts`) is what every seat sees then. It
  opens on the **ending page**: one painting over the whole window
  (`endings/win.jpg` for the seat that closed the work, `endings/loss.jpg` for
  the others; `src/ui/endingPaintings.ts`), with the sun or the moon, "The
  Great Work is closed", the winner's name with "wins", and one sentence (the
  standings' own line, `victoryHead`, with the verb "closed"). If the painting
  does not load, the page shows deep lapis (a win) or the dark cloth (a loss)
  behind the same words. The page waits for one of three doors:
  - "See the Abacus" (Enter or Space): the Abacus page, where the golden bead
    lights on the winner's rod and slides home; then the standings rise.
  - "Look at the board" (Escape): the close comes down and the game goes on.
  - "Back to the title": the standings' own path to the landing.
- **The Standings** (`src/ui/victoryScreen.ts`) open with S or the corner
  panel's Standings mark, and are the last page after the Opus close. The
  screen takes the whole window as the dark table, under a painted band (the
  asset key `standings` in `src/ui/screenBands.ts`; a strip of the win ending
  stands in until its painting exists).
  - The main view is one plaque for each empire, in rank order: pennant,
    rank, portrait (the face in the middle of the frame, from
    `LEADER_PORTRAIT_FACES`), name and score.
  - A press on a plaque turns the plaques into rods, one bar of parts for
    each empire, with the pressed empire larger. A press on a part names its
    row and brings that part to the start of every rod.
  - Each part is one line of `explainScore`, except that every line with a
    `voice` marker joins one part, "Cards in play". A rod's length is
    `foldScore`. A press on "Cards in play" names its sum and lists its lines
    that paid points in the line at the foot.
  - The plaques and the rods are the whole screen: no table of every line
    (ruled 2026-11-26). Escape in the rods goes back to the plaques; on the
    plaques it closes the screen.
  - Once the game has ended, the head carries a third door, "The Chronicle".
- **The Chronicle** (`src/ui/chronicleScreen.ts`, approved 2026-11-27) is the
  game's figures turn by turn: one chart, a line for each leader in the banner
  colour, with tabs for the score, towns, beads, wonders and the six yields a
  turn. A triangle on the turn axis marks each census; a diamond and a dot mark
  each wonder and bead on one leader's line. It opens from the Standings' door
  and from the game menu's row, both shown only once `state.winnerId` is set.
  - The figures are `GameState.chronicle` (schema 276): one row a turn, eleven
    whole numbers for each empire still in the game (`CHRONICLE_MEASURES`,
    `src/sim/chronicle.ts`). The `chronicle` phase writes it, after every phase
    that moves a figure and before `wakeSleepers`. No rule reads it, and a
    replay writes the same rows. A state with no list starts one at its next
    turn.
- **The score** (`explainScore`, `src/sim/score.ts`; weights in
  `rules.score`). Eight result lines, then nine lines marked with a `voice`
  (`ScoreVoice`): the six yields the sources in play paid over the game
  (`yieldTallies` and `inPlayYieldTallies`, `perDeckYield`), then renown,
  happiness and authority from the same sources (the ruling of 2026-11-26,
  schema 270). `recordDeckTally` (`ledgerFold.ts`) adds the three once a turn
  from `explainInPlayMeters` to `PlayerStatecraft.inPlayMeterTallies`: renown
  is the trickle paid, and happiness and authority add the level held that
  turn. "Sources in play" is the six tallies' reading (`inPlaySource`): every
  card, and the wonders, empire buildings and chair buildings; never an
  ordinary building, a luxury or the palace. `isYieldVoice` tells the six yields
  from the three. The weights `perInPlayMeter` (renown 0.04, happiness 0.2,
  authority 0.2) are provisional and wait for a measurement in bot games
  (`docs/plans/beta-checklist-2026-11-21.md`). The calibrated wager's score
  metric (`wagerMilestones.ts`) folds the same list, so it counts the three too.

## The bots

Reference: **`docs/bot-priorities.md`** — the spec of record. Code: `src/ai/`.

The combat experiments are on `codex/bot-combat-262` and
`codex/bot-combat-target-262`. The
[combat comparison](audit/bot-combat-results-2026-11-22.md) and
[counter-risk review](audit/bot-counter-risk-2026-11-22.md) record its games,
checks and limits. The [planned-attack review](audit/bot-combat-targets-2026-11-22.md)
checks attacks whose defender, health or strength changed before execution.
Combat quality includes defense, safe positions and
civilian protection. Capture totals alone do not decide whether it is better.
The user approved the per-unit combat policy for playtesting on 2026-11-23.
The [release record](audit/bot-play-release-2026-11-23.md) tracks its integration
and checks on the current gameplay rules.

The shared tactical evaluator compares attack, movement and holding.
The [combat research and plan](audit/bot-combat-research-2026-11-23.md) compares
primary sources with the current code and specifies bounded group planning.
The [implementation and validation record](audit/bot-tactical-planner-2026-11-23.md)
describes the new local planner and its limits. The `tactics.enabled` setting
keeps the original policy available for comparisons. The playtest default
uses `tactics.enabled: 1` and `tactics.perUnit: 1`.
The [combat trade review](audit/bot-combat-trades-2026-11-23.md) checks whether
lost attackers had useful alternatives. It also records the civilian protection
changes. A sacrifice can be useful if it adds damage or advances a city capture.

The bot prices things before it picks them. Each turn it builds a **want book**
(`wants.ts`): one entry per thing a currency could be spent on, each carrying its
cost, its worth (the fold of the simulation's own explainers) and its delay. From
that book it derives a **shadow price** per currency and per constraint, clamped
to a band around the age-banded prior in `data/ai.json`. Long-term goals are
**chains** priced as `payoff_rate × max(0, H − delay) + lumps − Σ invest × price`;
a chain is kept greedily and a challenger must beat it by a switching margin, so
commitment emerges from sunk-cost exclusion and **no goal state is stored**.
Short-term arms keep local scoring and feel the system only through prices.
**Personas** are sparse overrides of the same sheet. Everything prints: every
chain, price and term lands in the candidates' folds, and the fold IS the
computation. **The bot is not a balance instrument** — playtest is the judge; the
arena is for regressions and floors.

**The meters' deficits are priced off the rule** (2026-11-25). A new town is
charged the yields the authority it puts below zero would take every turn,
after the authority of every settler the seat already has. A settler founds
only where the town is worth more than that loss, and waits in a town
otherwise. Below zero, a point of either meter is priced at least at the loss
it causes. The details are in `docs/bot-priorities.md`, "The deficit's price".
A seat with no spare happiness after this turn's growth moves its towns off
the food sheets and holds back growth that would cost more than it brings
(`happinessHoldCommand`, `docs/bot-priorities.md`, "No spare happiness").

**War is its own policy** (`diplomacy.ts` + `campaign.ts`, spec
`docs/war-diplomacy.md` §13–14): a declaration weighs the **fielded** army ratio
— what is spare of the garrisons — against a persona bar, a town in reach, a
strike force, a road, and what the expedition would cost at the walls; a second
war costs a higher bar and a target everybody is already fighting is read at the
army it raised. A war is then fought by a column that masses at a muster before
it pushes, blows that must be favourable (a melee piece never walks into a wall
at a loss — the bows go first), and hurt pieces that walk home. It ends on the
warscore or on **this war's own exchange** — what it has cost against what it has
taken. `warLedger.ts` reads recent, opponent-specific unit and town losses
from the saved war-loss records. Peace decisions use `explainPeaceScore`,
which is the warscore itself since war weariness was removed on 2026-11-23.
Its two weariness weights were also removed. A **wounded veteran**
(batch WC3: a ranked piece below
`military.veteranCautionBelow` of its health) refuses a blow that is not
decisive when the counter could kill it or the blow deals no more than it
takes, whatever the seat's appetite or the siege appetite says.

**The citizen levy** (the bot levy batch, 2026-10-23). A seat whose seated
cards grant a levy spends a citizen when the levy is worth more than the
citizen (`levyDecision`, `bot.ts`). One reading prices a levy for the decision
and for the cards (`explainCitizenLevy`, `value.ts`):

- what the citizen buys: hammers or beakers, the hammers of a piece the seat
  wants now (a soldier while the army or a garrison is short, a worker while a
  town is raising one, a settler while the next town waits on one), or a rite
  (`bestLevyRite`: one town's blessing times the towns with a free place for it;
  the rite price no longer rises, so nothing is taken off for it);
- less the citizen: the food it took to grow it, a small town's premium and,
  taken off, the contentment it stops demanding while the town grows it back;
- plus what the seated cards add to a levy.

The levy cards are priced on the levy rate the seat expects (`levyOutlook`,
knobs `score.citizenLevy`). A seat holding Veteran Colonies retires a soldier
in one of its towns for the citizen, but only while its army stands over what
it wants by a whole soldier and it is at peace (`retireCommand`).

**Routes** (batch TR2, 2026-11-10). A route has no term, so the bot's renewal
arm (Commerce batch T8) and its knob `score.routeLapseMultiple` are gone. The
bot hires a route at the simulation's price (`routePrice`, through `reachOf`),
re-sends an idle cart through the `idleTrader` blocker, and never cancels a
route.

**The apostle's holy sites** (Devotion batch DV9). Under The Abbeys
(`apostlesPlantHolySites`), a bot apostle that cannot leave its relic plants a
further holy site where `plantHolySiteError` allows it, in a town that has no
site yet (`apostleCommand`, `bot.ts`).

## The surfaces

Eight root pages, all named in `vite.config.ts` inputs:

| page | what it is |
|---|---|
| `index.html` | the game |
| `spectate.html` | the bot spectator — every decision with the appraisal's own terms |
| `arena.html` | five headless games, a worker each, averaged per seat; the whole of `data/ai.json` as a **generated** panel (a new knob appears with no page edit, and nothing on that page may name a knob) |
| `compendium.html` | every entry generated from data rows and the sim's own describers; stable `kind:id` anchors; also mounts as the in-game "?" |
| `mapgen.html` | the generator's experimental loop, every tunable live |
| `pieces.html` · `flair.html` | the piece gallery and every drawn mark with live sliders (**a new visual asset joins `flair.html` in the pass that ships it**) |
| `abacus.html` | the bead rods; `?stage=bead`, `screen` or `close` mounts the game's bead page, Abacus screen or Opus close (`&ending=loss` for the loss, `&painting=missing` for the page without its painting, `&hold=1` for the Abacus page held after the bead lands), and `?abacusPlaces=8` cuts 8 places on a rod (look-dev only) |

- `src/render3d/` is the default renderer (Three.js ortho toon diorama,
  procedural primitives only; tunables in `data/view3d.json`). `src/render/` is
  FROZEN 2D — it must keep compiling and gains no features.
- **Fog under the painted look is three pictures, never three opacities**
  (`docs/plans/painted-fog-study.md`, `docs/flags.md` (zzzz)): uncharted ground
  is the chart table — a lit paper plane at the ground datum that takes the
  explored relief's cast shadows and rules its own hexes, and takes the sun's
  shadow but **not its colour**; remembered ground keeps full pigment and full
  geometry and sits in shadow; watched ground is untouched. Ink is discrete (the
  discard reads the nearest-filtered vision channel, so the frontier is a whole
  hex), light is continuous (a second, linearly filtered field, doubled in x so
  the filter blends hexes that are actually neighbours). A register change is
  therefore a **light-texture write** — no geometry, no rebake — and the reveal
  eases over `painted.fog.revealMs` off an absolute stamp, never a countdown.
- **Towns and borders on explored ground show as they are now** (the user's
  ruling of 2026-11-27, `docs/flags.md` part F, after Civilization V). The rule
  is `townKnownTo` (`src/sim/visibility.ts`): a town on a hex the seat has
  explored. In sight or not, it is drawn the same, with no fade and no "last
  seen" mark: a new town appears, a captured town shows its new owner, a razed
  town is gone. Borders on explored ground draw the current owner. Out of sight
  the board hides the pieces, and the banner leaves out the health bar, the
  garrison row and the siege mark; yields and what a rival builds stay hidden.
  The board, the banners, the tile card, the faith card and plates, the faith
  lens, the Spread chart and the Caravans chart all read this rule.
  `GameState.citySightings` is still written but no surface draws from it; it
  feeds only the `sightedCities` count and clause 2 of `hasMetSeat`.
- **The land has two meshes, switched by zoom** (the ground paint texture,
  `src/render3d/groundPaint.js`; `docs/plans/ground-paint-texture-2026-11-18.md`).
  The cut land has every brush patch cut into its triangles; it is drawn at the
  closer zooms, picked by the pointer and cast into the static sun's shadow. The
  plain land is the same hex grid and hill mounds with no patch cut in; it reads
  its paint from one texture over the map, baked on the page from the cut land's
  colours a little each frame after the board's first frame, and is drawn below
  `painted.groundTexture.nearPixels` pixels a hex (kept up to `farPixels`). It
  takes the place of the old far land. The texture holds only paint that never
  changes, so play bakes nothing again: towns, works, borders, roads, rivers and
  fog are geometry, vertex colour or their own layers on both lands. The density
  falls to fit the GPU and `budgetMiB`, and the band falls with it; if the band
  could not cover the far detail band (`painted.lod`), the board keeps the old
  far land. `painted.groundTexture.enabled: false` puts the old far land back.
- **The tile pick reads the ground** (`docs/flags.md` (hhhhhh), R5): the hex
  under the cursor is the hex whose *ground* the cursor points at.
  `installPaintedSurface` (`src/render3d/paintedSurface.ts`) registers the
  board's ground meshes alone and refuses every `paintedPickOnly` prop — a
  summit, a saddle, a foothill's shoulder or talus — so nothing standing on a
  plate can answer for the hex behind it or for the hill it stands on. Units
  keep their own pick (`unitModelPicking.ts`), where a peak still occludes a
  piece hidden behind it and a piece whose head shows is a target. Pinned in
  `test/render/tilePickGround.test.ts` on the shipped sculpts: the
  six-neighbour table at both zooms, the face coverage, the source.
- `src/ui/` is the DOM UI; `controls.ts` drives renderers only through the
  `MapView` interface. A full-screen sheet builds on `modalShell.ts`. Per-game
  screens push their window listeners into `gameDisposers`. Restart and loading
  another game reuse the booted UI: close its screens and clear pending dialogs
  and turn timers, but keep their listeners. Dispose only before replacing the
  screen instances. Statecraft's × and Escape must still work on the first visit
  after Restart, including when leaving commits an Order.
- **The screen registry** (`src/ui/screenRegistry.ts`, batch UX2) decides what
  closes when something opens. Every surface registers once in `main.ts` as a
  card (the HUD's small cards), a screen (anything that covers the window) or
  news (an offer, a Triumph or a bead, the confirm card, the spend ceremony), and
  its open hook calls `screens.opening(name)`. Opening a card or a screen closes
  every other card and screen; raising news closes only the cards; `closeAll` is
  Escape's first layer and the sweep for the title screen and a loaded game; and
  an open screen or news blocks the board's keys. A new surface joins by
  registering, and `test/ui/screenRegistry.test.ts` fails a module built on the
  sheet frame that `main.ts` builds without registering it.
- **The HUD** (batches UX1 and UX3, `docs/plans/hud-empire-panel-spec.md` §2
  to §7). The top bar, left to right: the six yields (each opens the Ledger on
  its own yield, culture included); one meters chip, happiness and authority,
  each half its own button and breakdown card; the turn line in the middle ("Turn 91 ·
  Æra II · 9 left", the age card on hover); the seat strip in hot-seat play
  only; three labelled tabs — Diplomacy (`W`), Trade with the routes figure
  (`E`), and Standings, whose renown figure opens the Reliquary and bead figure
  the Bead Race; then ? and ☰. Below about 1200 px the tabs keep their marks and
  figures and drop their printed names. The Compendium opens from ☰ and the ?
  card, the Abacus from the standings sheet and `A`. The Lens and the chronicle
  (❧) are two small buttons left of End Turn, their cards opening above them.
  End Turn (batch UX4, `ui/endTurnList.ts`) keeps one width and names the first
  thing the turn is waiting on; a vermilion badge counts the rest, and hovering
  or focusing it lists everything (`allBlockers` in `ui/turnBlockers.ts`, which
  walks `firstBlocker`'s clauses in its order), each row going where a press
  would. The last blocker is **"Renew rites"** (batch RT1, `docs/flags.md`
  (jjjjjjj)): a rite in one of the seat's towns ended at the last turn change
  (`ritesEndedAt` in `religion.ts`; a rite that acts at once never counts, nor
  a town that has started another rite). A press opens the faith screen on its
  Rites tab with the keyboard on that town (`openRitesFor`). Closing the faith screen
  answers it for the rest of the turn, whether or not a rite was started:
  `controls.noteFaithScreenClosed` keeps the turn per seat, as view state, and
  passes it as `faithClosedOnTurn`. It is true only on the turn after the rite
  ends, so it never comes back for the same expiry. The bot passes it
  (`answerBlocker` answers `null`), and no rite renews by itself.
  Top-left, the **empire panel** (`ui/empireDrawer.ts`): one button with the
  seat's banner, a research bar and a draft-meter bar with their turns, and a red
  dot on the banner while a card, a charter, a belief or a strategic resource
  with none spare is waiting. Its **drawer** opens to the right. Resting the
  pointer on the panel for 200 ms, or tabbing onto it, opens depth one: the
  research section (opens the star chart; it keeps the old research card's ids,
  which `techTree.ts` still writes) and the culture section (opens Statecraft).
  A click, a tap, Enter or `Q` pins depth two, which adds Faith (`H`), Leader
  (`L`), the age wager and the Supply counts (spare of held, vermilion when none
  is spare; each opens its Compendium entry). A pinned drawer is a card in the
  screen registry; a peek tells the registry nothing. The commission chips sit
  under the panel, one for each open commission held (a commission needs no
  chair), at most four (three on a window under 720 px tall) and then
  "+N more". The dock, the research card and the always-visible resources card
  are gone. `topBar.ts` fills the bar; the comment at the head of the HUD in
  `index.html` lists every surface.
- **The build stamp and Report a problem** (beta checklist row 10). The game
  menu (☰) prints the build under the map and the seed: Build is the short git
  commit, which `vite.config.ts` reads once per build into `__APP_COMMIT__`
  ("dev" when git cannot be asked), and Saves is `SCHEMA_VERSION`
  (`src/ui/buildStamp.ts`). The menu's "Report a problem…" opens a sheet on
  the modal shell (`src/ui/problemReport.ts`) with one note field and two
  buttons. Nothing is sent anywhere.
  - **Save report file** gives one file,
    `magister-ludi-report-<date>-turn<N>.json`: the note, the stamp, the time,
    the user agent and window size, the turn, seat, leader and decks, what was
    on screen (the open surfaces, the last surfaces opened from the screen
    registry's `recent`, the open city, the selected unit, the lens), the last
    uncaught errors (`src/ui/errorLog.ts`: the window's `error` and
    `unhandledrejection` events, never a `console` wrapper) and the save in
    Export's own form. The moment is taken when the sheet opens; the save is
    turned into text in an idle callback, and the button then shows the size.
  - **Copy summary** puts a few plain lines on the clipboard, and selects them
    in a text box where the browser refuses.
  - **A report opens like a save**: `readSaveEnvelope` (`saves.ts`) reads a
    file whose `kind` is `magister-ludi-report` as the save inside it, so Load,
    then Import a file, replays it. No keyboard shortcut: the board's letter
    keys are blocked while a sheet is up, and no free key was obvious.
- **The landing is three screens and one element** (batch L7): `data-step` on
  `#landing` is the whole of the screen state: **title**, **world** and
  **civ**. Nothing routes and no field is rebuilt between steps, which is what
  keeps `currentConfig` byte-identical for the same choices. The step walk, the
  two steps' names ("1 · The world", "2 · Your leader"), the line beside Begin
  (`worldLine`), when a new seed is dealt (`dealsNewSeed`) and the keys are
  `src/ui/landingFlow.ts`.
- **The new game's two setup steps** are W1 and R3 of the mock-ups the user
  approved on 2026-12-02 (`docs/flags.md`, "New game and the leader sheet: the
  second pass is approved"). Both are one dark screen in the same layout: a
  picture window at the left, the choices or the facts at the right, and a
  foot. The styles are `src/ui/newGame.css`.
  - **The world** (`src/ui/worldStep.ts`): the picture window is a rounded
    rectangle at 3:4, not the leader's arch. It shows
    `public/art/splash/world/world.jpg` when `WORLD_PAINTINGS` lists it (a test
    holds the list to the folder), and an engraved stand-in until then (a globe
    and dividers; the prompt is `docs/plans/world-step-art.md`). The choices:
    the map sizes as sheets drawn to scale, the seats stepper with a pennant for
    every seat and "You and five rivals" (`seatsLine`), the Opponent row in a
    game of two seats, the difficulty control, and the seed as a stamp with New
    seed, Copy and Paste a seed. The foot has Back, the mode switch (Single
    player, Hot-seat, Online · soon), the tutorial and suggestions switches and
    "Choose your leader →".
  - **The seed.** A new random seed is dealt each time the player enters the
    world step from the title; Back from the leader step keeps it. Paste a seed
    turns the stamp into a text field, so the page never reads the clipboard;
    `readSeed` refuses a seed that the config's rule (`parseSeed`, then
    `seed | 0`) would change. Copy writes inside the press and selects the
    stamp's text where the browser refuses. `#seed` stays the one place the
    seed lives.
  - **The leader** (`src/ui/leaderStep.ts`): a named list at the left (each
    leader's pennant and full name on one line, Random last), the arched
    portrait in the middle, and the facts in one column at the right: the
    name, the people, the two decks as stacks of cards, the two abilities, and
    the unique unit and building or improvement, each with its figures, its
    first lines and "More on its card", a link to its Compendium page. Random
    is chosen when the step opens and deals a leader by the seed
    (`dealtLeader`); a leader taken by name is kept until another pick. "No
    leader" is not a choice; a config with no leader still works. The arrow
    keys move in the list and Enter begins. The foot repeats the world beside
    Begin.
  - **The shared parts** (`src/ui/leaderCards.ts`, `leaderCards.css`): the
    arch, the pennant (`leaderPennantNode`, the seat's two inks), the deck
    stacks, an ability and a unique. A unique's lines are its own Compendium
    page's (`leaderRowEntry`), without the opening line. The leader plate in
    play uses the same parts.
- **The difficulty tier on the interface** (`src/ui/difficultyTier.ts`,
  2026-11-22; the rules are "Beta difficulty" at the top of this file):
  - **The control** is on the world step: D of the mock-ups of 2026-12-02. Two
    arrows, the tier's name ("Normal" for tier 0, then "Tier N"), a track with
    one mark for each tier, "Tier N adds" with the tier's own rule in full, and
    "With every tier below it" with the lower tiers' short forms. It is built
    from the data sheet alone (`tierLadder`), so twenty tiers need no edit, and
    the lower tiers' list scrolls in its own room when it is long. All tiers
    are open. The track is a slider for the keyboard.
  - **The words** are `RULE_WORDS`: one sentence for each data row, with every
    number read from the row. The data has no player-facing line. A row with
    no sentence shows its key in plain words, and the test fails until it has
    one.
  - **The config.** `currentConfig` spreads `tierConfig(tier)`. Tier 0 writes
    no key, so the default game's config did not change.
  - **The memory.** `readTier`/`writeTier` keep the last tier under the key
    `magisterludi:tier:v1`, in the save storage handle the tutorial uses.
    Restart and "Back to the title" show the same landing, so the chooser
    keeps its tier.
  - **In a game**, every surface reads the state (`tierOf(state)`, where a
    missing tier is 0): the game menu's Difficulty row and its rule list, the
    line "played on" on the Standings and on the Opus close's ending page
    (`playedOnLine`, no line at tier 0), and the problem report (`game.tier`
    in the file, "Difficulty:" in the summary). The menu's list uses the short
    form of each rule (`RULE_SHORT`), one line each, and a press on a row
    opens the full sentence. A row of the Load sheet adds
    "tier N" above tier 0 (`slotSummary`), from the save's label.
  - `test/ui/difficultyTier.test.ts` holds the list against the data.
- **The title step** is frame a8 of the Quiet Table boards (approved
  2026-11-19, `docs/plans/ui-critique-2026-10-16.md`):
  - the painting across the full width of the window, with "Magister Ludi" on
    its sky, a small ornament and the tag line "a game for the ages";
  - the lapis ribbon as the seam (`plateRibbonNode('seam')`, the thin form of
    the plates' ribbon in `src/ui/plateRibbon.ts`);
  - on the paper: one row of plain buttons (New game is the primary, then
    Continue, Load a game, Compendium), the line "Multiplayer and settings
    come later", and the panel of recent worlds (`recentWorlds`, the newest
    four saves, each a leader and a turn; a row loads that world).
  - Its keys are Enter (Continue), N, L and ?. The buttons print N, L and ?.
  - `src/ui/titlePainting.ts` chooses the picture and owns the step's
    stylesheet (`src/ui/titleScreen.css`). The title painting is
    `public/art/splash/title/title.jpg`, listed in `TITLE_PAINTINGS` and
    synced to the folder by a test. Until it exists, the page shows a
    stand-in, the painted town of the earlier banner (`TITLE_STAND_IN`). If no
    picture loads, `data-title-art` on `#landing` becomes `banner` and the
    page shows the earlier banner (`.marquee-poster`) over the same buttons.
  - The flair gallery shows it (`flair.html#title-screen`).
- **A seat is called by its figure** (`docs/flags.md` (ppppp)): `seatName(state,
  id)` and `seatPeople(state, id)` (`src/sim/leaderData.ts`) are the one reading
  — the figure's name where a seat sits under one, the ink's name where it does
  not, and the country word (`LeaderDef.people`) for the sentences that want a
  nation ("at war with the Inca"). Every surface asks the reading and nothing
  prints `Player.name`, which stays what the config wrote — the two stated
  exceptions, both deliberate, are the setup screen's colour swatches and the
  save shelf's own label. Pinned by a source sweep,
  `test/ui/seatNames.test.ts`.
- **The settler lens recommends sites.** With a settler in hand — and in no
  other lens — the top `ui.recommendedSites` hexes of `readSites` wear a staked
  pennant from the tile atlas (`src/art/settleMarks.ts`), never on ground the
  rules refuse a city on and never on a hex the fog view has not charted; the
  sticky info card's Recommended row says why in plain words, out of the same
  reading. Clicking one does nothing a click on the hex would not.
- **The Order card's emblem face** (batch SS10, part 1; the user approved
  "Face 1, the emblem" on 2026-11-17, `docs/plans/ui-critique-2026-10-16.md`;
  the board is `docs/plans/mockups/scholars-study/order-card-faces.html`).
  `src/ui/orderFace.ts` builds the face of an Order or a Doctrine from its row
  and a state object (`where` hand or played, `sealedTurns`, `staged`,
  `liveLine`, `unmet`); `emptyChairFace` draws an empty chair at the same size.
  The flair gallery shows it (`flair.html#order-face`, or
  `flair.html?review=order-face` alone). The orders screen uses it (below).
  - The name is the motto, in IM Fell English small capitals. The deck's suit
    is an engraved device in the type's ink (gilt for a Doctrine). The effect
    is `describeCard`'s clauses in EB Garamond, printed through
    `setDescriptorText`; the keyword clause is a label in the picture's lower
    left corner. The tier is a numeral on a plate at the head.
  - Three readings come from the effect's own structure, as pure functions:
    the **red ink** (`rubricRuns`: a figure as the describers print one, and
    the six yield keys of `CITY_YIELD_KEYS` as words), the **tablet**
    (`firstFigure`: the first figure, with the yield word after it) and the
    **initial** (`effectInitial`: the first letter, none when the effect starts
    with a figure). A card with no figure has no tablet.
  - The rarity is the border: a plain double rule, a hatched band with corner
    flourishes, a gilt band with the sun, the moon and stars; a Doctrine has
    the heaviest gilt frame. The frames are CSS (`src/ui/orderFace.css`) and
    the corner marks are drawn once (`src/art/orderFaceMarks.ts`).
  - One custom property, `--order-face-width`, sizes the face (210px by
    default; the board's 210 × 258 is `21em × 25.8em`). The effect starts at
    13 px on up to five lines and steps down to 11 px, then the picture
    shortens (`fitOrderFace` measures on the page; `estimateOrderFaceFit` is
    the first guess; its measures were set against the page's fit of all 577
    live cards, so it is never larger than the page and calls no live card
    too long). A card that still does not fit is marked `data-overflow`: its
    text is cut with a fade and scrolls inside the card when the card is
    lifted or focused, and nothing spills outside the card. Every live card
    fits today; `test/ui/orderFace.test.ts` keeps the list of those that do
    not, which is empty.
  - The two card faces load with the card's stylesheet (`src/cardFaces.css`,
    imported by `orderFace.css`), from Google's files, under the tokens
    `--face-card-text` and `--face-card-title`. No page head changes.
- **The orders screen** (Statecraft; batch SS10, part 2). The user approved
  the final board on 2026-11-17; the board of record is
  `docs/plans/mockups/scholars-study/orders-screen-final-board.html`, and its
  last section is the build spec. `src/ui/statecraftScreen.ts` builds the
  screen on `modalShell.ts`; its styles are `src/ui/statecraftScreen.css`.
  - The head: the title, the hint, what your cards pay (`foldDeck`, the
    Ledger's deck figure, never a sum of the cards' lines), the count of
    unconfirmed changes, Revert, Confirm and the close button. A refusal
    prints the reducer's own sentence in place of the hint for four seconds,
    in `.wanting`.
  - The cloth holds three parts. The gilt register: the government and each
    Doctrine, laid wide (`registerFaceNode`), each with a live plate. The
    table: one emblem face or empty chair for each chair, six to a row, with
    the chair's tab on its foot (`chairTabNode`); the full face at 7 chairs or
    more, the large face at 6 or fewer. The hand: side by side when it has 12
    cards or fewer and the table is one row, otherwise a rail of card tops.
  - Seating is click then click, or the keyboard: the arrows move, Enter
    picks a card up or puts it down, 1 to 9 play the held card into that
    chair, and Esc puts it back where it came from. The chairs the held card
    fits are ringed "seat here" or "swap"; the rest fade, and their title is
    the reducer's sentence. A swap is a removal and a placement in the same
    chair.
  - The staging is `statecraftStaging.ts`, unchanged: nothing is sent until
    Confirm or until the screen closes, Revert throws the arrangement away,
    and a seat change throws it away. Confirm counts the new cards' figures
    and the head's total up; with less motion they are simply there.
  - What a card says it pays is `src/ui/orderLive.ts`. A card played this
    visit: "awaits your seal: on Confirm", and no figure. A commission: its
    counter. A Scaler: its value. A card that pays each turn or on an
    occasion: its stamp, the occasion with what it has paid so far. A card
    that pays yields but pays nothing now: "+0 now" and the reason. A rule:
    "in force". The figure tablet shows the same live figure
    (`OrderFaceState.tablet`); the hand and the flair gallery fall back to
    `firstFigure`.
  - The reason is `cardIdleReason` (`statecraft/evaluator.ts`): a closed
    empire condition, a kind of town the empire has none of, no trade route
    of the clause's crossing, or no route that starts, ends or touches the
    kind of town the clause names. `idleReasonWords` (`describers.ts`) says
    it, and gives no words when they would carry a figure. The reading gives
    nothing when a paying clause is open or is shut for a reason it cannot
    name. `cardCanPay` tells a card that pays from a rule.
  - Text that does not fit a card never spills outside it: it is cut with a
    fade at the foot, and it scrolls inside the card when the card is lifted
    or has the keyboard's focus.
  - **Three tabs over the hand** (ruled 2026-11-25, `docs/flags.md`;
    `src/ui/statecraftShelf.ts`). The band has the tabs Orders, Commissions
    and Charters, each with its count in tabular mono. They are buttons with
    `aria-pressed`. Each opening of the screen starts on Orders. A commission
    chip on the map opens the screen on Commissions, at that slip.
    - Orders: the fan, with only the cards a chair can take
      (`commissionCollection`'s `seatable`, less the seated cards). A Boon is
      in the binder only.
    - Commissions: a slip for each commission held, open ones first, then met
      ones. A slip shows the goal's measure, "have / need", a thin bar and the
      reward. A met slip is gilt, says "met" and "Reward kept".
    - Charters: a slip for each charter held. A slip shows what the charter
      opens and its kind. It also shows its state: the research
      (`bankedTowardTech` against `techCostFor`), the towns with the building
      or with the improvement on their land, the units of the type, or
      whether the towns can hold the rite.
    - A slip is never dragged or seated. A commission or charter that the seat
      has not seen in its tab puts a dot on the tab, and its slip has a red
      edge and "New" for that visit. What was seen is interface memory only
      (`createSeenRecord`), and a load starts it again.
  - The band also says "H opens it", and the draft pile says how many Orders
    the deck holds, "D opens the binder" (part B). Both layers are drawn by
    `src/ui/ordersLayers.ts` inside the cloth, and Esc closes a layer before
    the sheet. H has the same three tabs: under Orders the whole hand in
    ranks of up to fifteen, where a click picks a card up and closes the view;
    under the other two the slips in a grid. D shows every Order as a full
    face, six to a row, with filters by chair type, deck, rarity and seat, and
    a box that finds a card by its words (`binderAdmits`); a seated card
    carries its chair's number, and a click picks the card up. A click on a
    commission or a charter in the binder goes to its slip.
  - The six moments are `src/ui/ordersMotion.ts`, with the board's timings
    (`ORDERS_MOTION`): a hand card rises 16 px and its full face opens beside
    it; a card picked up with the pointer follows it, tilted 5 degrees; it
    lands in 180 ms on a short arc and widens over the last 80 ms; Confirm
    settles the edge and the art in 120 ms while the figures count up; a
    sealed card shakes; a swapped card slides back to the hand in 180 ms. With
    less motion each has the board's quiet form: no rise and no tilt, a
    cross-fade in place, and no slide.
  - A card whose text is cut lifts on hover or focus after 300 ms: a played
    card at full size lets its text scroll, and a register card opens its
    full Doctrine face under it. The compact forms use the same lift.
  - **Full screen** (part C1; the user, after playing part A: "lets have it
    be full screen like the tech tree screen, the white modal bezels look
    bad"). The overlay covers the whole window, top bar and corner panel
    included, as the star chart's does; the sheet is the cloth, lampblack
    with a gilt rule just inside the window's edge; the head sits on it in
    parchment and gilt. It stays on `modalShell.ts`: the frame sets no size,
    so a full-window sheet keeps `hidden` as the whole state, one `close`,
    the keyboard's return and `dispose`. The H and D layers fill the window
    under the head. The screen draws again when the window changes size.
  - **The layout is the window's** (`ordersLayout`, pure and tested over a
    sweep of window sizes). It picks the largest card form whose table fits
    beside the register and the least hand: the large face (244 by 299) for
    a table of one row, the full face (210 by 258), the compact form (187 by
    180, the picture band 44), then the narrow compact form (145 by 206).
    The height left over goes to the hand: named cards side by side in as
    many ranks as fit, with the name at 11 px or more; else an indexed rank,
    every card in view and its name set down its edge; else the rail of
    card tops. The register and a two-row table share one width, centred on
    the cloth; the hand takes the cloth's width, at most 1640 px.
  - What each window gets, with 11 chairs and 30 in the hand: 1440 by 900,
    the full face and an indexed rank 144 px tall; 1280 by 720, the compact
    form and an indexed rank 136 px tall; 1024 by 768, the narrow form and an
    indexed rank 132 px tall; 1920 by 1080, the full face and two ranks of
    fifteen named cards. With 5 chairs and 2 in the hand at 1440 by 900, the
    large face and the hand side by side at 130 by 202.
  - A compact card has the full face's text sizes; only the card is smaller.
    It lifts to its full face after 300 ms on hover or focus. On a tight
    window the register's government is 200 wide with a 56 px picture, and
    under 1240 wide it is 180 with no picture. A seat can hold six Doctrines
    at most (one at each of the four government tiers, one from a wonder and
    one from a commission); above four they give up their pictures to their
    words.
- **In play** (stage 3 of the Council and In play board,
  `docs/plans/mockups/scholars-study/council-and-in-play/`; back to its
  stacks of cards on 2026-11-29, `docs/flags.md`, "In play: back to the
  stacks of cards"). A read-only full-screen sheet of everything in force for
  the seat. `src/ui/inPlayScreen.ts` builds it on `modalShell.ts`; the pieces
  and their figures are `src/ui/inPlayPieces.ts`; the forms are
  `src/ui/inPlayForms.ts`; the yield preview's reading is
  `src/ui/yieldPreview.ts`.
  - Seven stacks in five columns (`IN_PLAY_COLUMNS`): The council (one edge
    a chair); Wonders, with Charters under it; Beliefs; Legacies, with
    Commissions under it; and Temporary. The government and its Doctrines
    sit in the left column under the leader's crest, as on the Council
    screen. Each stack has its name, its count and its total. The top piece
    wears its own form (the wonder plate, the belief tablet, the legacy's or
    the commission's medal, the charter's deed, the timed tag); every other
    piece is one tucked edge of one width. Past eight edges a "more" edge
    ends the stack; a stack under another shows four. The first stacks'
    heads share one row's height, and the cloth scrolls when a column runs
    past the window's foot. A wonder's picture window is 2:1 on its piece.
  - **The yield preview** (the user's choice of 2026-11-26, kept on
    2026-11-29): every piece at rest shows one headline figure on its pay
    plate, the largest of the six yields it pays (or of happiness, authority
    and renown when it pays none of the six), in tabular mono, whole, 1.2k
    from 1,000, with no plus sign. A thin stripe under it stands for each
    other voice it pays, in the fixed voice order. The government's banner,
    the tucked Doctrines and the crest's abilities wear it too.
  - A click on a stack opens it as a tray of full pieces, and a click on a
    piece in the tray goes to the screen that owns it. Hover or focus on a
    piece shows its full form. The tray and the hover show a piece's text
    and every figure. The tray scrolls when a piece is taller than it.
  - At 1600 px wide and above the type is one step larger (the role tokens),
    and the columns, the edges and the forms are one step wider with it, so
    every piece keeps its shape.
  - **Commissions**: every commission met, the newest first, then every open
    one. A met commission whose reward lasts is a piece; one whose reward
    was paid once shows no figure. An open commission's edge and medal show
    the part of its goal still to do, its count ("have / need") and a thin
    bar of how far it has come.
  - **Charters**: every charter held, with what it opens. Its figure is
    `explainCharterPays` (`src/sim/ledgerFold.ts`), a reading: the lines whose
    handle names the charter's building (in each town that has it, with the
    Ledger's share of the town's stages, and its meter lines) or its
    technology (its card lines, and the buildings only it opens). Those lines
    already count under the Ledger's classes, so the figure is in no sum
    (italic, on a dotted rule): not in its stack's total, not in the totals
    line and not a row of the sheet of sources. A charter that opens an
    improvement, a unit or a rite has no figure. The Statecraft slip shows
    the same figures in place of the count of towns.
  - The pieces are read off the records the rules' walk (`liveEffects`)
    reads. Technologies and resources are never pieces. A follower belief
    pays the towns that follow it and is not a piece. `test/ui/inPlayPieces`
    holds every entry of the walk to a piece or a technology.
  - Every figure is the card stamp's reading (`cardImpact.ts`, the `pieces`
    subject), taken on the books of its two boards. The totals line is the
    books with everything on the screen less the books with none of it. A
    piece's plate rounds against its stack's total; the council's cards
    round against the Council screen's own line.
  - **Renown each turn** is the ninth figure on both screens (stage 7; the
    user, 2026-11-19: "cards should show additional renown that they
    generate"): on the totals lines, after happiness and authority, and on
    every plate that moves it. It is `renownPerTurn` (the fold of
    `explainRenown`'s recurring half, summed over every family) with the
    card or piece, less without it. A one-time grant (a Triumph, a
    completion) is not a rate and is not on it.
  - A total clicked lights the pieces that pay it and opens a sheet of every
    source, ending in what does not come from In play (the Ledger's classes,
    the meter's own lines, or for renown `explainRenown`'s recurring lines by
    the family they favour), so it adds up to the empire's figure. The line
    for everything in play is the head's own figure. The renown sheet ends
    with the whole figure split by family, not added in again.
  - Its doors: the corner panel's fifth mark with the count, the link in the
    Council screen's head, and the I key. A wonder finished or a belief
    chosen since the seat last looked puts a dot on the door and sits on top
    of its stack with a glow until the screen closes; a chosen belief flies
    to the door from the card it was chosen on.
  - **The wonder plate** (`src/ui/wonderPlate.ts`, frame A1): a wonder the
    seat's own town finishes is a full-screen page in the news queue, on the
    age plate's lapis with its gilt frame. Its picture window is exactly
    16:9, the shape of its painting (`docs/splash-art.md`, row 3), filled by
    `wonderWindowNode` from `wonderPicture`. Under it are the name, the town,
    the turn and what it pays each turn; its text stays on In play, so the
    picture keeps its height. The Triumph the wonder earned is one line on
    the plate, its name and its renown, and its own Triumph page does not
    open (`wonderTriumphPairs`); every other Triumph keeps its page, and the
    record, the chronicle line and the renown are unchanged. If the plate
    cannot be shown, the Triumph gets its page. Continue flies the wonder to the
    In play door, and the door's count and dot land with it. The chronicle
    keeps the line; another seat's wonder keeps its toast. A wonder with a
    painting is not on the lapis page: it stands on the ribbon plate (below).
  - **The ribbon plate** (`src/ui/plateRibbon.ts` and `plateRibbon.css`): a
    painting over the dimmed board on a lapis ribbon from edge to edge, with
    a sun and a moon on the band and the words on the painting's foot over a
    dark fade. The arrival is slow (about 1.8 seconds); reduced motion shows
    it at once. The painted wonder plate and the age plate both use it
    through `placeOnRibbon`, so its markup and rules exist once.
  - **The leader plate** ("Your Civ", `src/ui/leaderSheet.ts` and
    `leaderPlate.css`; L2 of the new game mock-ups, 2026-12-02) stands on the
    same ribbon over the dimmed board, behind the empire drawer's Leader row
    and `L`. It is on `modalShell.ts`: the ×, Escape and a press on the ground
    close it. The portrait is on the ribbon with the name on its foot; the two
    abilities are on paper at the left, each with a "This turn" line
    (`foldThisTurn`, the one sum of the ability's lines out of `readEmpire` and
    `readMeter`, or "Nothing yet"); the unique unit and building are on paper at
    the right, each with "You can build it now" or "Opens with …" from
    `isUnlocked` or `improvementOpenTo`; the two decks are under the portrait,
    and "Your next town" is `nextCityName`. It is not a parchment sheet, so it
    does not wear `.statecraft-overlay` and the board keeps moving behind it.
    The parts it shares with the leader step are `leaderCards.ts`.
  - **The age plate** (`src/ui/agePlate.ts`, frame A7 of the Quiet Table
    boards): news when the world's age turns over, in front of the wager
    sheet. It stands on the ribbon with the age's painting
    (`public/art/splash/ages/<set><age>.jpg`). The set (`form`, `still` or
    `abstract`) is one for the whole game, picked by `agePaintingSet` from a
    hash of the game's seed in the UI, never from the sim's random numbers,
    so a loaded game shows the same set (`src/ui/agePaintings.ts`). On the
    foot: the numeral, the name and the line (`agePlateLine`) at the left;
    the seat's deeds in at most two rows and Continue at the right, all inside
    the painting's lower third. A deed that does not fit is not drawn. A
    missing painting, or one that does not load, gives the full-screen lapis
    page. A new game opens on the age I plate once, before the pamphlet and
    the tutorial (`openNewGame` in `main.ts`); a loaded game never shows it.
- **The Council screen's heights** (the user's comments on stage 3): the head
  is taller, the hand shows at most `COUNCIL_FRAME.fanMax` of each card, and
  the height left goes round the government and its chairs
  (`CouncilLayout.spare`). Six chairs or fewer sit in a cluster, three to a
  row, centred in the room right of the government (`COUNCIL_FRAME.cluster`),
  so the cluster sits right of the page's centre. Both sheets close with the
  star chart's "×" (`.tech-close`).
- **The crowded council** (ruled 2026-11-25, `docs/flags.md`). `councilLayout`
  tries the fixed card forms in order: `large` (a window 1600 px wide or more
  only; the face drawn at 236 px in a box 236 to 264 px wide, as the row's
  room allows, `LARGE_CARD`, and 256 px tall), `full`, `mid`, `compact`,
  `narrow`. On a large window the government's column is 224 px wide, or
  162 px beside the compact forms (`COUNCIL_FRAME.governmentLarge`), and the
  hand's cards (240 px), the slips (252 px) and the band's tabs and buttons
  are wider too, so the larger text wraps no sooner (the user, 2026-11-26).
  If none fits, the chairs take the `brief` card: the compact form's 187 px
  width, the card's
  type, its name and what it pays now, and no rule text or picture. Its height
  is computed from the room (`CouncilLayout.card`), at most 180 and at least
  `BRIEF_CARD.least` (96 px). The hand keeps `fanMax` first and gives up height
  down to `fanMin` before the brief card goes under its least height. If even
  then it does not fit, the chairs scroll up and down in the room between the
  head and the band (`CouncilLayout.scroll`, `data-scroll`): a drawn scroll
  bar, the chairs reached by Tab and the arrows, the scroll kept across a
  draw, and a card carried near the room's top or foot scrolls it. The band
  and the hand stay at the window's foot at every size. A brief or compact
  card lifts its full face on hover or focus. Fifteen chairs at 1280 by 720
  take the brief card at 118 px; at 1728 by 1117 the large card.
- **The type scale** (ruled 2026-11-25 and 2026-11-26; `src/style.css`, the
  `:root` block and the media query after it). Two sets of sizes; the
  window's width alone decides (`LARGE_WINDOW_MIN_WIDTH` in
  `councilLayout.ts`, 1600 px).
  - Under 1600 px wide (the defaults): the roles have their sizes from before
    commit 10d51025. Note 11, label 12, interface 13, body 14, name 16,
    heading 20, title 32, display 44 px. The floors are 11 px for any text
    (`--size-floor`) and 12 px for a sentence.
  - At 1600 px wide or more (one media query that sets only the tokens):
    typescale.com's Major Second from a base of 18 px. Note 12.64, label and
    interface 14.22, body 16, name 18, heading 22.78, title 36.49, display
    51.96 px. The floors are 11.24 px for any text and 12.64 px for a
    sentence.
  - The steps `--scale-minus-3` to `--scale-9` are the Major Second
    (`--scale-ratio` 1.125) from `--scale-base`: 16 px in the small set, so
    11.24 to 46.18 px, and 18 px in the large set. A rule that needs a size
    between the roles names a step. The plate size (120 px) stays outside the
    scale.
  - Interface text is set in the tokens; the sizes left in px are a card
    picture's, the pantheon wheel's SVG text, the meter marks of the tight top
    bar, and sizes that already follow the window (`clamp()` with `vh` or
    `vw`). Card faces size their text from the card's width (a 21st of it), so
    the Council's large card, the fan and the whole-hand layer draw a larger
    card on a large window instead.
  - The star chart: under 1600 px wide it shrinks as far as `CHART_SCALE_MIN`
    (0.85) to fit the window, as before 10d51025. On a large window it shrinks
    only as far as keeps its smallest text at 11.24 px (`leastChartScale`),
    and scrolls for the rest.
  - `test/ui/typeScale.test.ts` pins both sets and both floors.
- **A card that acts on another chair** (stage 8; the user, 2026-11-19, on The
  Grand Vizier): the Council screen marks the chair it acts on with an open
  gilt lozenge on the chair's label, and the acting card with a filled one.
  The pair lights while the pointer or the keyboard is on either. A card held
  over the council marks its target with a dashed lozenge. The chairs come
  from `chairsActedOn` (`statecraft/evaluator.ts`), the card's own
  `slotPosition` rows resolved by `chairIndexAtPosition`, as the walk reads
  them; a card's own chair, and a chair the government does not have, are
  never marked.
- **Renown on a card's printed face** (stage 8): the stamp prints renown each
  turn after the yields and the meters, as `RENOWN_FIGURE_GLYPH`
  (`figures.ts`), a private-use character the yield printer draws as the
  laurel. Nothing else in the game prints that character.
- **Quiet Table, build stage 1** (`docs/plans/ui-critique-2026-10-16.md`;
  the board is `docs/plans/mockups/scholars-study/quiet-table-third-pass/`):
  - every parchment sheet's head (`.statecraft-head`) is ruled with ink over
    a gilt hairline, and its × (`.statecraft-close`) is the technology
    screen's control in ink. The Council and In play keep their own dark head;
  - buttons: plain (`.btn`, an ink edge), primary (`.btn-primary`, cinnabar
    with a hard ink shadow), quiet (`.btn-quiet`, the paper's edge);
  - a toast about a held thing leads with a plain seal, a ring and a dot at
    thirteen pixels (`HELD_MARK`, mark kind `held`);
  - the hex card names who holds the hex (`describeOwner`), and says nothing
    of free ground;
  - the caravans' kinds of route are chips (the screen is now the chart and
    the route book, under "Trade routes and luxuries");
  - Declare war is a solid war red button with the blade, and its confirm
    card names what follows (`warConsequences`); Enter does not confirm it;
  - the technology hint is the user's own words, "click a technology to
    research it · shift-click to queue";
  - the corner panel is at least 272 px wide and grows when a figure in its
    row of marks is long (fourth pass, frame 7). Only that row sizes it; the
    open card keeps its closed width, and the commission chips read the drawn
    width (`--empire-corner-w`, written by `empireDrawer.ts`).
- **Empire buildings** (the user, 2026-11-19: "lets label these as empire
  buildings everywhere in the game"). The buildings an empire may normally
  hold only one of are "empire buildings"; "great house" was the old name.
  Which rows count is the row's own mark (`BuildingDef.empireBuilding`,
  `isEmpireBuilding`). The words are `EMPIRE_BUILDING_WORDS` in
  `statecraft/describers.ts`: the technology chart's hover card prints the
  label under the name (a keyword to the Concepts page
  `concept:empireBuilding`) and the node's face fills the building's block;
  each one's Compendium page and the buildings shelf's lead say what one is;
  its In play piece sits in the Wonders stack and says "Empire building,
  with" its town, and its row in the
  city screen's build list carries the small-caps word, as a wonder's does.
- **A unit refused only for want of supply stays in the build list, greyed**
  (the user, 2026-11-19), with the requirement and its counts under it, the
  same counts as the corner panel's Supply section. Every other refusal folds
  into "Not yet" as before. "Only supply" is the sim's answer: `buildError`
  asked again with `ignoreResourceRequirement` (`unitRowGate`), and a town too
  small for the unit is a second bar (`greyedForSupply`, `cityPanel.ts`).
- **Quiet Table, build stage 2: the offers** (`docs/plans/ui-critique-2026-10-16.md`,
  "Quiet Table: build stage 2, the offers"):
  - every offer is one quiet sheet (`offerCard.ts`): the title and the
    offer's facts in a ruled head, "The offer waits. Nothing is spent." and
    the × (View map, Escape too); the reroll at the foot's left with what the
    bank holds, Pass and Take at its right. **A click chooses a card and Take
    takes it**; a number key chooses, Enter on a card takes it;
  - the cards are revealed one by one after a hold on their backs
    (`OFFER_REVEAL` in `cardDeal.ts`: a hold of 300 ms, 260 ms between cards,
    each turn 420 ms). A press or a key during the reveal turns every card up
    and does nothing else; reduced motion shows them face up. The Order draft's
    cards lie on the draft pile's back, the great person offer's on the laurel,
    the government's on the crown (`offerBackNode`);
  - the Order draft draws the Council's engraved face (`orderOfferFace` in
    `offerFaces.ts`), with the stamp's seat at its foot, and no text under it;
  - a great person is drawn as the great person card (`greatPersonCard.ts`)
    on the offer and in the Reliquary: the family's tab, an arched picture
    window of 5:6 (`greatPersonPicture`: a portrait from
    `greatPersonPaintings.ts`, none yet, or the family's emblem), the name, the
    legacy, what the person does when spent (on the offer), the flavour and
    the tier mark. The Reliquary's fan shows the same card as thumbnails, and
    the deed stands under the desk with the count;
  - the Ledger's page heads are ruled the kit's way, and its × is the kit's.
- **Quiet Table, build stage 3** (`docs/plans/ui-critique-2026-10-16.md`,
  "Quiet Table: build stage 3"):
  - **one size of great person card.** Every card on the offer and in the
    Reliquary has one width and one height. The height is measured once from
    the whole live roster, with each family's longest "When spent" line
    (`greatPersonCardHeightEm`, published as `--gp-height`). The name
    wraps, and steps down one size only if it would take a third line
    (`fitGreatPersonCard`). Nothing else shrinks. The Reliquary's desk uses
    the offer card's size;
  - **a quieter great person card** (2026-11-19, after the first portraits):
    one frame, no rules beside the name, no engraving behind the picture, and
    the window a round arch, 5:6, across nearly the full inner width, with one
    thin line in the family's ink. The fallback is the family emblem on a plain
    disc in the same arch. The sun and the moon stay. The flavour line has no
    visible "Flavour" label on this card only; the word stays in the markup,
    hidden from sight, for a screen reader;
  - **one text size in an Order draft.** `fitOrderHand` (`offerFaces.ts`,
    the offer's `fitHand`) gives every card in the hand the smallest step
    any one card needs, so the cards match;
  - **the setup's leader step** is "Choose your leader". Since 2026-12-02 it
    is R3 of the new game mock-ups (see "The new game's two setup steps"
    above);
  - **the faith sheet's head** is the religion's name, with its holy city and
    the number of towns following on one fine line (`faithHeadWords`). With a
    religion founded, the name is a field that sends `renameReligion`. The
    tabs are Rites, Spread, Bonuses (the ruling "Faith sheet, final design",
    2026-11-26). Every tab is the dark table, the whole window
    (`data-faith-tab` on the overlay; the frame's rules are in `ritesTab.css`);
  - **Rites** (`ritesTab.ts`, `ritesTab.css`; the approved mock-up of
    2026-11-25 with the user's comments of 2026-11-26). The head holds the
    religion's name, the tabs, the faith held, what comes in a turn and the
    price of a rite.
    A rail of tablets shows only the rites the empire knows, each with a
    stand-in belief painting (`riteEmblems.ts`, until the rite paintings
    come). The towns stand in a line under the great rite's altar with three
    towns or fewer, and in a ring in founding order with the altar in the
    middle from four (`ringPlan`, `linePlan`; 24 towns fit at 1280 by 720).
    Hold a rite (drag it, press it, or keys 1 to 9) and each free town shows
    one figure from `explainRitePreview`, the three best ringed in gilt. A
    press or a drop on a town sends one `performRite` at once; "Light the
    best N" sends N in rank order and stops at the first refusal
    (`lightBest`); a drop on the altar sends `greatRite`, and the ribbon
    beside the altar shows the price, the kept rites it replaces and the
    total gain first. A refusal is said in the rule's own words in the line
    under the field. The drag is its own (`createRiteDrag`), made once by the
    sheet;
  - **Spread** (`spreadTab.ts`, `spreadTab.css`) is a chart of religious
    pressure with the religious units called on it. Towns are rings at their
    map places: a town of yours has a thick ring in your banner's colour, a
    foreign town a thin ring in its owner's (`readableInk`, the Caravans
    chart's own colour rule, `faithWorld.ts`). The star inside is the majority
    religion, in its founder's colour; a holy city has eight points. A line
    runs from the town the pressure comes from, thicker for more pressure,
    and resting on it shows its parts (`explainPressureBySource`). The land is
    the Caravans chart's hand-drawn outline (`chartShape.ts`), clipped to the
    explored ground. The fog: the towns `chartTowns` shows (every town on
    explored ground, in sight or not), each with its citizens, followers and
    every pressure on it; a line where both ends are on the chart. Units in the field are
    not drawn. The rail lists every unit row faith buys (`railTypes`). Press a
    portrait, then a town of yours: that press sends `purchaseItem`; a town
    that cannot call it is dimmed and says `purchaseError`'s sentence; Escape
    lets go first. A town of yours chosen shows its pressure by source and a
    "call here" chip for each unit. The world's religions table names only
    religions the seat has met, and pressing a row shows only its lines. The
    chart is made once for the sheet; its land is cached while the explored
    ground and the towns are unchanged, its lines and towns are built only
    when what they show changes, and zoom and pan are one transform on one
    layer. Nothing runs while it is idle;
  - **Bonuses** (`bonusesTab.ts`, `bonusesTab.css`) is four figures (towns
    that follow, followers, what your gods and beliefs pay each turn, and
    where the religion stands among all religions by towns, unmet religions
    counted and unnamed), then your gods and your religion's beliefs as
    tablets with In play's foot plate. An empty place is a dashed tablet. The
    next belief is a lit place with one button: "Draw it" sends the prophet's
    `gainBelief`, or "Call a prophet" buys one in the capital. Rites and the
    founder's share are not on this tab. A hover rewrites the line under the
    tablets and nothing else;
  - **the combat forecast** in the hex card labels its sides "You" and
    "Them", with the unit's name under each, and each side's health bar
    under its unit with the health after the blow. The card is wider while
    it shows a forecast, and the strength lines wrap rather than cut.
- **The government banners** (`docs/plans/ui-critique-2026-10-16.md`, "Quiet
  Table, second pass", row 7: "Great, love it"; frames `frame-7-proposed` and
  `frame-7-fallback`, drawn by `gov()` and `gov_fallback()` in
  `docs/plans/mockups/scholars-study/quiet-table-fourth-pass/base.py`; the
  user's comments on the build, 2026-11-20).
  `src/ui/governmentBanner.ts` and `.css` draw a government in two forms:
  - **the row** on the government offer: a 3:1 window (330 by 110), the rules
    through the describers with the figures in mono, and a column with the
    chairs and, under them, the stamp's seat with no label. The seat shows
    nothing until the pick, when the figure lands in it. The offer
    stands the three rows one under another (`Offer.stacked`, laid out by
    `stackedSpread` in `offerCard.ts`; the board's 856 by 130 at 1280 by 720
    and up). Every row in the hand is the tallest one's height
    (`fitGovernmentHand`, `--gov-row-h`), and the rules are one size that
    wraps. The deal, the crown back, choose and Swear, the stamp and the
    `adoptGovernment` command are unchanged; a row turns over about its long
    axis. The foot says in one short line what adopting does;
  - **the seat** on the Council screen: the same window heading a narrow card
    the column's width (200, or 145 on a small window), then the rules, the
    chairs the council has (`slotTypesOf`) and the pay plate
    (`governmentLive`). It is as tall as its content. Its lift shows the same
    card larger. The Doctrines stacked under it are all one size (the user,
    2026-11-20: "keep the cards lower in the stack the same size"): each strip
    is the full width of the column and as tall as the tallest, tucked 4 px
    under the one above. On the Council the
    column never reaches the band over the hand: the room from the card's foot
    to the band's top (`CouncilLayout.bandTop`) sets the step between strips
    (`doctrineStackStep`, `fitDoctrineStack`), and a stack that does not fit
    at 4 px tucks each strip further by one even amount, never past its name
    line, and shows only the names. In the compact column (145) the seat's
    chair words and their label are for a screen reader only, and each strip
    is one fixed 46 px: its name on one line and its figures on one line at
    12 px;
  - **the window** (`governmentPicture`): the government's painting from
    `governmentPaintings.ts` (`public/art/splash/governments/`),
    with the name and the tier on a dark fade at its foot, or the drawn mark:
    the engraved seal with the crown, the name and the tier. Both keep the
    window's size;
  - **the chairs**: one small card shape a chair in its type's ink with the
    type's own mark, grouped by type, and the mix in words.
  The In play screen draws the held government on the same banner, in the
  seat form, with the yield preview on its plate, and lifts it on hover as
  the Council does. The Compendium has no government entry.
- **Foreign courts, the diplomacy screen** (the approved second pass of
  2026-11-26: `docs/flags.md`, "Foreign courts and Caravans: the user's
  comments on the second pass", and the mock-up
  `~/code/webciv-review/screen-flair/courts-caravans-second-pass.html`;
  `src/ui/diplomacyScreen.ts` and `.css`). One sheet on the modal shell that
  takes the whole window as the dark table. The head holds the title, the
  "Deals in force" door with its count, and the ×. Four columns, left to right:
  - **your side**: your portrait, name and gold, then your shelf;
  - **the table**: a ribbon that names the state, the paper, and the controls
    under it;
  - **the leader's side**: their portrait, name, people, where you stand and
    gold, their shelf, and at the foot Declare war, a large plain button that
    raises the game's confirm card (`declareConfirm`: the question, "Your deals
    end, and all caravans return to their sender.", and Keep the peace or
    Declare war, with no list). In a truce it is greyed
    with the reducer's sentence; at war its place says "At war since turn N";
  - **the list of courts** (`courtStrip`): every court this seat has met, a
    court with an offer waiting first, each a face in a circle with its short
    name, one word of where you stand, and a badge for an offer (the envelope
    on purple) or a war. A list box: the arrow keys move (`stripStep`), Enter
    or a press chooses.
  - **The three states** (`tableView`). Their offer: the purple ribbon with a
    gilt edge on a purple ground, two large portraits and no shelves, so you
    answer before you can propose. Accept and Deny are the two largest
    controls (keys A and D); "Change the terms" is a quiet link under Deny that
    denies the offer and copies its terms to your paper. Your proposal: blue,
    with both shelves; Propose is key P. A war: red, with the peace terms.
    The screen opens on the first court with an offer, and a court's offer is
    always on its paper first.
  - **The shelves**: each kind under its own heading with no small text, in
    `SHELF_KINDS`' order: Gold and Other terms side by side, Luxuries,
    Strategic resources, and Towns last, in a peace only. Each shelf scrolls
    by itself. A press or a drag (pointer events, mouse and touch) puts a good
    on the paper; a press again, or a drag off the paper, takes it back. A good
    the reducer refuses is struck, and a press shows `dealSideError`'s
    sentence under its group. Towns are a list with sizes, those taken in this
    war first (`WarState.taken`), largest first, with a field to find a town
    when a side has more than eight.
  - **The paper**: the title, how long it runs (`paperRunsLine`), the
    leader's words, "You give" and their side, and the goods in rows by kind
    (`paperGroups`), with a × and steppers for copies and gold on your own
    paper. Nothing is printed under their offer or your proposal, and the turns
    an offer waits are not printed (the user's comments on the built screen,
    2026-11-26). A paper the reducer would refuse is greyed at Propose with
    the reducer's sentence. A long deal scrolls inside the paper and the
    controls stay in view. "What would make this work?" asks the bot's own
    valuation (`counterTerms`, through `askCounter`) and writes its terms on
    your paper.
  - **A result shows on the paper** with no seals and no struck title: one
    stamped word (Agreed, Denied or Refused), the paper's ground, the goods each side received
    listed under its portrait (they fly there unless motion is reduced), and
    one plain line (`agreedSentence`). The leader's answer is on the paper
    once and nowhere else.
  - **Deals in force** (`dealsInForce`): the accepted deals only, with every
    court, the newest first, each with what flows each way and the turns
    left. One large "Return to offers" button at the bottom right is the way
    back; Escape closes the panel before the sheet.
  - **Strategic resources in an offer** (`strategicChoices`, beta checklist
    row 14; the ruling in `docs/flags.md`, "Three rulings from the Compendium
    review"). Each shelf lists the strategic resources its side holds under
    their own heading, and the other side's list shows only the resources this
    seat can name. A token's figure is the free copies (`lendableCopies`, the
    reading `dealSideError` asks). A token with no free copy is struck, with
    the sim's refusal on hover. A token the receiver cannot use yet (no reveal
    technology) can still be offered, and its hover says so. Unlike a luxury,
    no strategic row is hidden when both sides hold it.
  - **A strategic row carries a number of copies** (the ruling in
    `docs/flags.md`, "Strategic resources are traded in a quantity";
    `DealTerms.strategics` is a list of `{ id, copies }`, `CopyLoan` in
    `deals.ts`). A token that is picked puts `strategicStartCopies` on the
    paper: 4 copies, or every free copy when the side has fewer. The row on
    the paper has a stepper (`copiesStepper`) from 1 to the free copies
    (`stepStrategicCopies`). The paper and Deals in force print the count. A
    luxury row stays at one copy.
- **An offer nobody answers ends** (schema 271; the default in `docs/flags.md`,
  second-pass comments on Foreign courts). A `DealProposal` carries
  `untilTurn`, an absolute turn `rules.war.offerTurns` (10) after it was made.
  The diplomacy phase takes it off at the end of its last turn
  (`endLapsedProposals`) and reports it (`offersEnded`), and the bots count it
  as a refusal: the refusal memory reads it before the turn's last `endTurn`
  (`pendingDealRefusal`, banked by `controls.ts` and the driver).
- **The simpler city screen** (`docs/plans/ui-critique-2026-10-16.md`,
  "City screen: simpler"; the fourth-pass frame is `city4` in
  `docs/plans/mockups/scholars-study/quiet-table-fourth-pass/build.py`). The
  user, on the third pass: "this is too cluttered, could you make it a bit
  simpler and less overwhelming for new players?" The user's comments on the
  built screen (2026-11-20, "The city screen as built") and on its second step
  (2026-11-20, "The city screen, second step") are in it too. All of it is
  `src/ui/cityPanel.ts`:
  - **the panels** are the frame's widths: the town panel 286 px and the work
    panel 400 px. `data/view3d.json`'s `cityFrameBiasPx` (57, half their
    difference) and `cityFrameInsetPx` (742, both widths and the four 14 px
    gutters) keep the framed town centred between them, pinned by
    `test/ui/cityScreen.test.ts`;
  - **the head** is ruled like a sheet head (ink over a gilt hairline): the
    name between ‹ and ›, then Health and Defence, each a small-caps word and
    a larger mono figure in the middle of the head's height (the defence
    ledger is that figure's hover card), what the town is short of (only when
    it is short of something: unrest, siege, starving, unhappy, authority
    overdrawn; no Idle chip), the six yields as a mark and a figure each, and
    the × that leaves the town (Escape too). The banks, the belief badge and
    Size are no longer in the head;
  - **the left panel** keeps growth, borders and the citizens' focus in view.
    The next citizen and the next tile are each meter's hover; where the
    citizens are ("8 on land · 2 specialists · 1 idle") is the Citizens line's
    hover, and an idle citizen also shows beside the count. The four focus
    chips start at the left with a 4 px gap and wrap to a second line rather
    than run past the panel;
  - **the levies** stand under the focus chips whenever the seat's cards grant
    one (`renderLevy`); a town with no levy shows nothing there. There is one
    button a levy line. A press opens a confirm under the buttons
    (`renderLevyConfirm` in `src/ui/levyMenu.ts`) with what the levy gives and
    what it costs in citizens; "Levy" sends the same `levyCitizen` command the
    old menu sent, and the rite line lists the rites instead. Cancel, Escape or
    a press anywhere else shuts the confirm. A line that cannot be chosen is a
    button that does nothing, with the reason as its note, and when no line can
    be chosen the reason is also a line under the buttons;
  - **the fold rows** under them hold the rest: Buildings, Empire buildings,
    Wonders, Specialists, Faith and Trade routes. A town shows a row only when
    it has something in it (`cityFoldRows`); a shut row says one fact ("6",
    "1 ready", "a rite, 9 turns"); one row is open at a time, and the open row
    is the panel's own state, kept when the next town has the same row
    (`keptFold`). In the Buildings, Empire buildings, Wonders and Specialists
    rows each thing is a chip. A building's chip shows its row card
    (`buildingCard` with `standing`: what it pays and its clauses, without the
    "would add" lines) on hover or keyboard focus; a consecration is its own
    chip with the belief's clauses; a family of specialists is a chip with its
    guild bar as the hover, and its Dismiss beside it. The Trade routes row is
    a table: the trading post's chip, the route count and "All routes" on one
    line, then one row a route, where it goes on the left and what it pays on
    the right (`cityRouteRows`' `figures`, the trade sheet's reading), in a
    list that scrolls past 220 px. The Faith row opens on the faith the seat
    holds, what the town follows (the seat's own faith is "your religion"),
    then "Religious followers": every religion in the town with its share,
    yours first, and the ✶ beside your religion's name is the only mark that
    it is yours. The rite the town keeps, the rites it may start and the link
    to the Faith sheet stand under a thin rule and a "Rite" label, and the
    rites fold behind one line when none can be started here;
  - **the work panel** is one panel: what is being built, the queue, the tabs,
    and directly under them the build list (the gear on each row, no
    pictures). Over each price column is its bank's mark and what the seat
    holds; every row has one cell in each column. A price is one chip, its
    figure and mark on one line, centred on its row (`priceCellElement`'s
    `chip` option); a price the bank cannot pay yet is the same chip with its
    figure in red and no "need" line; a dash where the bank does not sell the
    row. There is no "Buy outright" line, no caravans line, no Supply strip and
    no "No Iron spare" chip (a unit with no supply is greyed in the list).
    An item's card, for a row of the queue and of the add list alike, stands
    at the left of the panel, level with its row (`rowCardSpot`), and links
    to the item's Compendium entry ("Compendium entry ›"; Tab on the row
    reaches it; projects have a shelf for this). A building's card lists what
    it does in the Compendium's own reading (`buildingCardClauses`:
    `describeBuildingRow`, then `buildingMarkers`; a register test in
    `test/ui/cityPanelCards.test.ts` walks every live row), then what it
    would pay in this town, each line with its cause (`buildingPayLines`:
    "+3⚙ Smithy · 3 worked hexes with a Mine ...", or "0 now" and the rate);
  - **the foot** carries Buy tiles, its own button at the bottom centre
    (`renderBuyDock`); while it is on, the board caption over it says what the
    treasury holds and why a hex's plate is a dash.
- **A named thing in a describer is a keyword ref** — `[[kind:id|Name]]` via
  `ref()`; a raw `[[` on any surface fails the sweep.
- Player-facing words are plain, numbers never appear in written prose, and
  flavour is always labelled Flavour.
- **Suggestions for what to research and what to build** (the user's rulings
  of 2026-11-26 in `docs/flags.md`):
  - `src/ui/suggestions.ts` reads facts from the seat's own empire and gives
    each suggestion a target, a kind and a reason. The four kinds are Arms,
    Growth, Economy (gold and production) and Learning, each with its own
    colour and shape. The facts: a resource in the seat's land that a
    technology lets a Worker improve; a stronger soldier than the best the
    seat can train; a held charter; a town with no defender and an enemy in
    sight; a resource with no improvement and no Worker; a seated Order that
    pays for a building the town lacks. A reason reads only what the seat can
    see. Names in a reason are keyword refs.
  - The bots' ranking (`src/ai/advisor.ts`, `readSeatRanking`) orders the
    suggestions and decides whether one shows: its target must be in the first
    rows of the bots' table (`data/suggestions.json`, `showRule`). For the
    bots' first choice with no fact, a general fact is tried (a building no
    town has, a wonder). The ranking never writes words. It runs in a worker
    (`suggestionRanker.ts`), once a turn and after a command that changes the
    answer; until it arrives the fixed order is used (Arms, then Growth, then
    the rest), and an answer that arrives waits for the next repaint the
    player causes.
  - At most three on the star chart and two in a town, the strongest whatever
    their kinds, and one offer to buy. Nothing shows when nothing passes.
  - The suggestions hold no ranking of their own. The bots' valuation prices
    the improvements a technology lets a Worker build on the seat's land, so a
    resource fact passes the same show rule as every other fact.
  - The star chart: a badge at a node's top right, the reason first in its
    hover card, and the names in the foot beside the plan (a press adds the
    technology to the plan and shows its card). A town: a badge after a row's
    name, the reason in the row's card at the left of the list, and a badge at
    the top right of a suggested buy button. The marks are in the flair
    gallery.
  - One switch, on for a new browser: on the landing under the tutorial box
    and in the ☰ menu, kept in `localStorage` (`magisterludi:suggestions:v1`).

## Test discipline

- `npm run dev` · `npm run typecheck` · `npm run test` (core) · `npm run build`.
- Tests default to two workers. CLI worker flags can override that limit.
  The full suite starts its two long bot games first.
- The [cleanup audit](audit/retired-content-and-tests-2026-11-25.md) explains
  which tests remain, which were replaced, and what each coverage bucket checks.
- Two tiers: **core** or **slow**; slow lives in `<concern>.slow.test.ts` beside
  its core file, and `test/stress/` is slow wholesale. Slow means slow *by kind*.
  A source-reading register test is always core.
- **Subagents run narrow tests only** — `npx vitest run <your files>`. The
  batch-gate (typecheck + core + build) is the orchestrator's; `npm run test:all`
  is the push-gate.
- Check exit codes, never grep a summary line.
- **A doc table that mirrors data carries a sync test.** The ones that exist
  today: `mapgen.md` · `tech-tree.md` · `units.md` · `orders-and-doctrines.md` ·
  `beliefs.md` · `great-people.md` · `wager.md` · `yields.md` ·
  `production-costs.md` · `religion-v2.md` · `leaders.md`. A row edited in one
  place and not the other fails core.
- Three docs are **generated**: `units.md` (`UNITS_DOC_WRITE=1`),
  `tech-tree.md` Part 2 (`TECH_DOC_WRITE=1`) and `codex.md` (`npm run codex`).
  Never hand-edit a generated region — except a Notes column, which is carried
  through regeneration.

---

## The shelf

**Reference docs** — current state, bulleted, data-pointing:

| doc | what |
|---|---|
| `design-notes.md` | the design ledger, condensed — current state and the standing doctrines |
| `flags.md` | every OPEN ruling, deferred half and live thread |
| `design-specimen.html` | the interface's design language (ink/parchment, the four faces) |
| `yields.md` | the sequence of record — the order every yield is computed in |
| `production-costs.md` | what anything costs to build, in one rule |
| `tech-tree.md` | the tree — determinations plus the generated as-built tables |
| `units.md` | the roster and how a strength is folded (generated) |
| `orders-and-doctrines.md` | the Statecraft master list |
| `wager.md` | milestone wagers, calibration and rewards |
| `beads.md` | the Bead Race model and the Opus door |
| `religion-v2.md` · `beliefs.md` | the machinery, and every belief/rite/consecration as a row |
| `great-people.md` | renown, legacies, Triumphs, and the full roster |
| `trade.md` · `luxuries.md` | caravans, roads, connections; the resource table and its vocabulary |
| `wonders.md` | the wonder framework (rows live in data and the Compendium) |
| `mapgen.md` | the generator, pass by pass, every tunable |
| `bot-priorities.md` | the bot's spec of record |
| `codex.md` | the generated card-pool grid (`npm run codex`; never hand-edit) |

**Live worksheets** — open questions, not yet rules:

| doc | what |
|---|---|
| `war-diplomacy.md` | war and diplomacy; substantially built, still taking rulings |
| `leaders.md` | the six figures and their decks; every figure still the user's |
| `playstyles.md` | wide and tall, every lever, with ▢ for the balance pass |
| `late-game.md` | Æra IV and V — nothing in it is built |
| `themes.md` + `themes/` | the nineteen gameplay themes; the only home for theme rationale |
| `city-screen.md` · `pamphlet.md` | two shipped specs of record, each with a tail still open |
| `art-pass.md` · `splash-art.md` | art direction: a live backlog and the standing refusals |
| `playtest_notes.md` | the user's running playtest diary |
| `card-design.md` | how we design Orders and Doctrines: the rules, the jobs of rarities and tiers, and the lessons from other games. In use since 2026-12-23. It replaces the general card rules in `decks/deck-design.md` |
| `decks/` | the six decks: `deck-design.md` (the goals, the rules and the dated rulings) and one sheet per deck, the spec of record for its cards. Every card of all six is built on branch `decks` (2026-10-26), so each sheet row says `implemented`, or `modify` with the reason. Every Doctrine on a sheet is built and dealt too. `common.md` is the user's proposal of 2026-10-12 for the cards that belong to no deck; the game still deals the older 13. The card-design skill (`.claude/skills/card-design/`) reads them |
| `plans/` | work in progress: the tutorial plan (`tutorial.md`, with `tutorial-research.md`), the interface rework (`hud-ux-decisions.md`, `hud-empire-panel-spec.md`, the city and faith screen plans), the deck measurements and research, each deck's themes pass (`<deck>-themes.md`), build plan with "Built" notes (`<deck>-themes-triage.md`, Scientific's `scientific-build-triage.md`) and first proposal for its Doctrines (`<deck>-doctrines.md`), the Doctrine build plan (`doctrines-build-triage.md`), the tidy-up after the builds (`tidy-2026-10-26.md`), and the plans the code still cites |

**The drawers** — open only for the *why*:

- `history/` — working docs whose rulings are now code: `design-history.md` (the
  unabridged entry ledger, where cited entry numbers resolve), `flags-log.md`
  (every ruling made, item letters kept), `bot-priorities-log.md`,
  `schema-changelog.md`, the batch docs, and `painted-renderer/` (the painted
  renderer's checkpoints).
- `deprecated/` — docs a *later doc* superseded, with the master named beside each.
- `audit/` — finished read-only passes, cited by path from docblocks across the
  tree. History, not current state.

---

## Reading order — what to open for what

| if you are… | read |
|---|---|
| **starting anything** | this file, then `CLAUDE.md` |
| touching a **yield, a cost, a fold** | `yields.md` → `production-costs.md` → `src/sim/yields/` |
| adding or retuning a **card, order, doctrine** | `orders-and-doctrines.md` → `src/sim/statecraft/evaluator.ts` (the one switch) |
| touching **religion** | `religion-v2.md` → `beliefs.md` |
| touching **units or combat** | `units.md` → `war-diplomacy.md` §5b → `src/sim/combat.ts` |
| touching the **tree** | `tech-tree.md` → `src/sim/techData.ts`'s placement docblock |
| touching the **map** | `mapgen.md` → `data/mapgen.json` |
| touching **trade or a resource** | `trade.md` → `luxuries.md` |
| touching **great people or renown** | `great-people.md` |
| touching the **endgame** | `wager.md` → `beads.md` |
| touching the **bot** | `bot-priorities.md` → `src/ai/wants.ts` |
| touching a **screen** | `design-specimen.html` → the page's own entry above |
| asked "**is this open?**" | `flags.md` (A for questions, B for deferred rows, C for threads) |
| asked "**why is it like this?**" | `history/` — and only then |

A doc table that mirrors data is the spec of record for that data: edit the
figure in both places, run the sync test, and the pair stays honest.

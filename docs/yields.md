# Yields — the sequence of record

What this is: **the order every yield in the game is computed in**, step by
step, with what each step reads, what may land there, and whether it adds or
multiplies. Current state; the history is `docs/history/design-history.md` (Entries XVII
and XVIII) and `docs/audit/evaluations.md` §2. The ruling behind this document
is `docs/flags.md` (pp).

The sequence is **one sequence**, run per town and then once per empire, and it
is pinned two ways: `test/sim/yieldsDocSync.test.ts` walks `explainCity`'s and
`explainEmpireLines`'s own source and asserts the steps below appear in this
order, and `test/sim/yieldOrder.test.ts` asserts the boundaries by the numbers
on a real board.

Two doctrines govern the whole of it:

- **Rule 5** — a total is the fold of a labelled list, never computed beside
  it. Every step below is an `explain…` returning a list; its `fold…` twin is
  that list's sum and nothing else.
- **Entry XVII** — percentages compound across two stages, never inside one:
  `(base + flats) × (1 + Σ city%) × (1 + Σ empire%)`, additive within a stage,
  multiplied across the pair, floored nowhere (batch X: yields are exact
  decimals; the rounding is the surface's).

---

## The three verbs

Every exported reading of a yield is **one of three**, and nothing else
(`docs/audit/evaluations.md` §4b step 7; batch E3b). The vocabulary is stated on
`src/sim/readings.ts` and pinned by `test/sim/verbs.test.ts`.

| verb | shape | means |
|---|---|---|
| `explainX(…)` | a labelled **list** | rule 5's list; never a bare number |
| `foldX(…)` | the **one sum** of such a list | taken fresh, every time it is asked |
| `readX(state, …)` | the **memo** | `explain` + `fold`, keyed on a clock ("The two clocks", below), and it lives in `src/sim/readings.ts` alone |

Two stated shapes inside those rules, each because the layer is what it is:

- **`explainCity` returns a record around its list** — the lines, their fold
  (`flats`) and the percent list that is *not* applied to them — because steps
  1–11 produce two artefacts and every caller wants both. Every other `explain…`
  is an array.
- **`foldCity` is the town's total, stages included.** A town's total is staged
  by definition (step 12), so the fold of a town is the flats plus the two
  multiplications, then the unrest gate (step 13), then the moves of step 14
  (the food surplus moved into production, then the production a rite moves
  into culture); a fourth verb for the
  multiplication would be a second place a total could be computed. The bare sum
  of the list, with no stage on it, is `foldCityFlats`, which is what
  `explainCity` fills `flats` with.

### The slate, and the two tenants beneath the verb

The **machinery** the third verb sits on lives in `src/sim/slate.ts`: one
`WeakMap` on the state, one slate in two halves, each thrown away whole when its
own clock moves. `readings.ts` is a tenant of it; so are two readings that
are **not** `read…` verbs and cannot be:

| reading | where | why it is not a `read…` |
|---|---|---|
| `meterEffects` | `meters.ts` | asked from *inside* the pipeline — `empirePercents`, `borderGrowth`, `explainGrowthPercent`, `tilePurchaseError` — by modules that would make a runtime cycle out of importing `readings.ts` |
| `controlledHoldings` | `cities.ts` | the same, and `readings.ts` imports `cities.ts` |

The verb rule is unchanged — every `read…` is still in `readings.ts` and nowhere
else (`test/sim/verbs.test.ts`) — and the memos are still **one** cache with one
lifetime, because they are on the same slate rather than in a second `WeakMap`.

**Nothing is suspended: a write announces itself at the write.** Every mutation
in the reducer and in the phases that changes what a tenant folds calls
`bumpEconomy(state)` on the line it happens.
`test/sim/slateRegister.test.ts` is the register — it sweeps `src/sim` for every
write to such a field and fails unless the enclosing function announces or is
excused by name with the reason — and `setSlateShadow` is the proof: with it on,
every **hit** recomputes and asserts deep equality, naming the bucket, key,
clock, turn and phase when it does not. A bench that pokes the state by hand is a
writer and calls `bumpRevision`, exactly as before.

### The two clocks

`GameState.revision` moves on **every** accepted command, and a seat sends dozens
a turn that move a piece and nothing else. So a tenant now names the clock it is
a reading *of*, and the slate keeps a half per clock:

| tenant | clock | why |
|---|---|---|
| `meterEffects` | economy | walks towns, buildings, luxuries and law — and, through the card evaluator, the garrisons standing in them and the banks behind them |
| `readMeter` | economy | the guide and top bar share each meter's lines, total, gains and costs |
| `controlledHoldings` | economy | walks the ground |
| `readEmpirePercents` | economy | those, plus the treasury |
| `readCity` | economy | a town's list. It can see a piece, and every step it can see announces |
| `readCurrentTown` | economy | the city's list and its total with the current production item. The top bar, city banners and city panel share it. |
| `readEmpire` | economy | that reading summed, with the empire's own lines |
| `readEmpireRates` | economy | the same lists, folded for a question about a rate. For readers at rest; `foldEmpireRates` itself has no memo |
| `readRoutes`, `readSites` | revision | what a seat can reach on the board, which any step can change |

The split is a claim about what each walk can *see*, not a taxonomy of yields.

**An economy walk sees pieces and banks too.** `meters.ts` never opens
`state.units`, but the card evaluator it folds does: The Long Watch pays "+1
happiness for each unit standing in one of your cities" (`count: 'garrison'`) and
Pilgrim Roads "+1 happiness for each 50 banked faith" (`count: 'bankedFaith'`,
with `bankedGold` beside it). So a piece created, killed or taken, and a bank paid
into, are writes the empire walks fold. Every such seam announces, and the register
lists them.

**A step announces only if a reading can tell** (batch P1). These are all the places
a town's list, an empire's lines or its meters read where a piece stands, and
`stepIsSeen` (`movement.ts`) answers for each:

| Reader | What it asks | A step is seen when |
|---|---|---|
| `fortifiedUnits`, `garrisonWatch` counts, `fortifiedUnit` hex test | is a piece dug in | a fortified piece steps, and its owner's law holds such a row (`lawReadsTrenches`) |
| `garrison` count, `garrisoned` and `garrisonRank` scopes | who stands on a town's hex | either hex is a town, and the piece is a soldier |
| `generalPresent` scope | is a great general on a town's hex | either hex is a town, and the piece is a great person |
| upkeep rebate with `where: 'garrison'` | who stands in a town | either hex is a town, and the owner's law holds such a row |
| upkeep rebate or surcharge with `where: 'ownTerritory'` or `'foreignTerritory'` | which side of the border | the step crosses the owner's border, and the owner's law holds such a row (`upkeepAsksWhere`) |
| `cityBlockaded` | a foreign hull in a harbour mouth | the piece blockades |
| `cardOpusSiegeBy`, `siegeField` under `explainOpusGate` | who stands around a besieged town | the piece is a soldier, and an empire holds `siegeProductionBlock` |

Three other writes of a plain order announce for themselves. A road announces when a
laden caravan paved a hex (`advanceAlongPath`). A seat's sight announces when a hex is
newly charted, or the `visibleCamps` count, the `sightedCities` count or `metSeats`
moved (`recomputeMarchSight`). A fortification announces when the owner's law reads
trenches (`applyFortify`). `POSITION_READERS` in `test/sim/slateRegister.test.ts` fails
on a new read of a position, and `test/sim/stepSeen.test.ts` holds each row above to a
card that reads it.

So a plain step, a sleep, an auto-explore and a cancellation leave the economy clock
still, and a seat that gives a hundred plain orders prices its empire once. A walk
inside a phase still announces every step and every sweep of the fog, because a phase
reads remembered answers while it runs and not all its writes announce.

- **The economy clock is not a field of `GameState`.** The state is
  `JSON.stringify`d into every save hash, so a second counter on it would be a
  schema change and a different byte in every snapshot for a key no rule reads.
  It is a `WeakMap` beside the slate — per board, gone with the board. A board
  restored from a save starts at nought against an empty slate: a miss, never a
  stale answer.
- **The register of record is `COMMAND_CLOCKS` in `commands.ts`** — one row per
  `Command['type']`, typed as a `Record` so a new kind fails the typecheck, and
  read out of the source beside the reducer's own switch by
  `test/sim/readings.test.ts`. Five rows are `movement` (`moveUnit`,
  `cancelOrder`, `fortify`, `sleepUnit`, `setAutoExplore`). The `dismissCensus` receipt advances the revision and keeps income readings. All remaining rows use the economy clock. Every end-of-turn phase moves both clocks.
- **`moveUnit` is decided from its result, not from its kind.** A march ends in
  `arriveOnTile` on every step, and arriving is how a ruin is claimed, a camp
  burnt out, a civilian taken and a caravan plundered — each reported in
  `CommandResult`. The rule is the report: a movement command whose result says
  anything beyond `ok` is an economy command, except `reroutes`, which is news for
  the interface and pays nobody. The five `movement` rows are a **floor** rather
  than a promise, because a step a reading can see has already announced itself by
  the time the result is classified.
- **`bumpRevision` moves both clocks** and is what every writer outside
  `applyCommand` calls, benches included. The narrow door (`bumpPiecesOnly`) has
  one caller, holding a command and its result. Wrong in the broad direction is a
  miss; wrong in the narrow one is a stale reading.

---

## The town — `explainCity` → `foldCity`

Fourteen steps. Steps 1–11 are `explainCity`, which returns **flats** and a
**percent list** and applies neither to the other; steps 12 to 14 are
`foldCity`: the two stages, which are the only place in the simulation a yield
meets a percentage, then the gates (unrest, and a siege or an interdict),
then the food surplus a card moves into production, then the production a rite
moves into culture.

| # | Step | Reads | Add / mult | Stage |
|---|---|---|---|---|
| 1 | **The centre** — `foldCentre` (`explainCentreYield`) | the base city yield, plus the town hex's own reading as an *excess* over it | additive | — |
| 2 | **Each worked hex** — `foldTile` (`explainTileYield`) | `city.workedTiles`, each priced through the owner's `cityContext` | additive (with three shares inside it — see below) | — |
| 3 | **The cards' city lines** — `explainCardCityYields` | city pay, including a separate line for each card and wonder when The Spirit Way gives a town a great-person work. Under The Casa de Contratación (`capitalTakesBestLuxuryHexes`), the capital's list also carries the yields of the best improved hex of each luxury (`capitalLuxuryHexLines`). Under The Limitanei (`garrisonedBestHexTwice`), a garrisoned town's list also carries the yields of its best worked hex once more (`garrisonBestHexLine`) | additive | — |
| 4 | **The luxuries' city lines** — `cityResourceYields` | the empire's improved seams | additive | — |
| 5 | **The specialists** — `citySpecialistYields` | the town's guilds (a substitution for a hex left, never a bonus) | additive | — |
| 6 | **The routes arriving** — `cityRouteYields` | Routes pay their normal destination lines and any `payTo: 'origin'` lines in the named town. Route shares, sea bonuses and amplifiers apply before `doubleCapturedDestinationRoutes` doubles the payment to each recipient. A blockade cancels the full payment. The Return Leg (`homeRoutesPayOrigin`) copies the destination payment to the origin through `cityReturnLegYields` | additive | — |
| 7 | **The palace** — `explainPalaceYield` | the seat of government — its coin, and since 2026-09-08 a beaker and a note; empty in every town but one | additive | — |
| 8 | **The buildings** — `explainCityBuildings` | the town's buildings (`townBuildings`: what it built, in build order, then any a card says it holds), plus each row's per-citizen science | additive | — |
| 9 | **The cards' building shares** — `explainCardBuildingYields` | each building's **package** (`explainBuildingPackage`): its row, plus every line a card or a luxury puts on it in this town (see below) | multiplicative *within the step*, lands as a flat | — |
| 10 | **The conversions** — `cardYieldConversions` | the **running flats** of one voice, paid again as another. A row with `fromOthers` reads what other empires make instead (`foreignShares`): The Congress of Princes pays one line for each ally | multiplicative *within the step*, lands as a flat | — |
| 11 | **The percent list** — `cityYieldPercents` (+ `productionModifiers` via `foldCityStages`) | the meter tiers, rival difficulty, the luxuries', the cards', a rival's Excommunications (`cardExcommunicationOn`: production, at the empire stage, while that rival is at war with the owner and the town follows its religion), the arrears | gathered, never applied | city and empire |
| 12 | **The two stages** — `applyStages` (`foldCity`) | step 11's list, folded per voice by `foldStageSums` | multiplicative | city, then empire |
| 13 | **The gates** — `explainUnrestGate`, then `explainOpusGate` (`foldCityAllocation`) | `City.unrest` stops the yields named in `rules.war.unrest.halts`. Circumvallation's `siegeProductionBlock` stops production while a rival besieges the city. Each gate returns labelled lines | holds the affected yield at zero | — |
| 14 | **The surplus moved** — `explainSurplusMoved`, then **the production moved** — `explainProductionMoved` (`foldCity`) | a card that moves the town's food surplus into production while it builds a row the card names (The Laws of Lord Shang, Dominion batch D7), or while its owner has told it to stop growing (The Breadbasket, Expansionist batch E6): the surplus as the growth channel computes it (`channelSurplus`), one labelled line; the food basket gains none of it. A deficit is never moved, and a town whose production a gate of step 13 stops moves nothing. Beside it, `explainSurplusBuilt` pays a share of the same surplus as production and leaves the food where it is (The Free Imperial Cities, `foodSurplusAlsoBuilds`), rounded down, under the same gates. Then the production moved (Devotion batch DV4): while the town keeps a rite that moves its production into culture (the Rite of the Sabbath, `productionMoverFor`), all of its production after the lines above becomes culture, one labelled line, and the basket gains none of it | additive; the surplus moved adds to production, and the production moved takes it all and adds it to culture | — |

### Inside step 2 — the hex

`explainTileYield` is self-contained: a town bonus cannot reach it, which is
what makes the order structural rather than incidental. Its own order is

1. the terrain (`base`);
2. the hill (`override`), then the canopy over it (`override`) — the canopy
   wins because it is the more specific fact;
   - then, under a work that **yields as other ground** (The Polders,
     Expansionist batch E4: `ImprovementDef.yieldsAs`), that ground's yield
     (`override`). The hex stays water for every other rule;
3. the seam, for an empire that can name it (`resourceIsVisibleTo`);
4. the improvement and its renewals — the **works**, whose entries are bracketed
   so a share can be taken of exactly them. A renewal that needs fresh water
   also counts a farm the empire's law waters (`GroundFacts.watered`,
   Expansionist batch E3). A work that yields as another row pays that row's
   yield and its dry renewals only. A work that **copies the hexes around it**
   (The Keeps, Expansionist batch E4: `ImprovementDef.copiesNeighbours`) adds
   to its own line what each hex `GroundFacts.copiedHexes` names pays, read
   with the same context;
   - Philosophy and Education each add 2 to the main yield of the Academy,
     Landmark, Manufactory, Customs House and Citadel when the tile owner knows the technology.
   - under The High Towns (`mountainsAreManufactories`), an owned mountain pays
     the Manufactory's yield and these additions, as lines under the card's name
     (`GroundFacts.mountainWork`). They stand among the works, so (6) raises them;
   - then the hex's **lasting marks** (`Tile.marks`, Expansionist batch E3),
     outside the works' bracket: each pays the rule book's figure
     (`rules.improvements.hexMarks`) while its own condition holds, whoever
     works the hex;
5. the law's `tileYield` lines, in **two passes**: the lines that ask nothing of
   the fold first, then the memo of "what this hex pays" is taken *again*, then
   the lines that pay on what the hex already pays. Both passes walk `ctx.lines`
   in the context's own order; lines sharing a `source` merge at the first
   appearance; a negative voice is clamped against what the **works** still have
   (Ea-nāṣir's rule — the hill and the seam are never taken back). Under The
   Laurion Leases (`luxuryHexesTakeBuildingBonuses`) the lines include, on an
   improved luxury hex, each flat bonus a card gives each gold building or each
   Market of the town (`buildingBonusHexRows`);
   - then, under The Haciendas (`luxuryHexesCopyBestNeighbour`), an improved
     luxury hex adds the yields of the best hex beside it as one more line
     (`GroundFacts.haciendas`). Each neighbour is read with that fact taken
     out, so a copy never copies a copy;
6. the **works percent** — a share of the entries in (4) alone;
7. the **ground percent** (`basePercent`) — a share of the entries before (4);
8. the **whole percent** (`wholePercent`, Dominion batch D8, The Strategoi's
   doubled citadels) — a share of the fold of everything above it, (1) to (7).
   It is the one share that reaches the lines other cards put on the hex. It has
   two passes (batch DT19c): the ordinary whole shares, then the **`appliedLast`**
   ones over the fold with the first pass in it. The Pandidakterion and The Two
   Sanctuaries say "applied after every other change to the hex", so an Academy
   under The Nizamiyya's +50% and The Pandidakterion's doubling pays 3 times, not
   2.5;
9. the **share of one voice paid again as another** (`TileLine.convert`, The Book
   of Ingenious Devices) — taken off the fold of everything above it, (1) to (8),
   and rounded down for each hex. The voice it reads stays. Two such lines read the
   same fold, so neither reads the other.

**Which Ledger class the hex line lands in** (`CityYieldLine.class`) is decided
in `explainCity` off the hex itself, not off the fold: a card's line inside the
fold is lifted out under `classifyCard`'s answer, and what is left is the
**land's** — unless a **great person's work** stands on the hex, in which case
the whole line is the **people's** (`classifyImprovement`, `ledgerClass.ts`; the
user's ruling of 2026-09-10, `docs/flags.md` (eeee)). The whole line and not the
improvement's entries alone, because the hex is one fold in which a hill
*replaces* the grass under it and the improvement's share cannot be taken back
out without a second sum of the remainder. The prophet's holy site carries the
same marker and is **not** a great person's work: it stays with the land.

Each citizen adds 0.25 science to the town before percentages. The Library
adds 3 science and 1 more for every 4 citizens, and the University adds 6
science. The Festival Court adds 4 culture at any population, and the Theater
adds 3 culture and 1 more for every 4 citizens. At ten citizens, the
population, Library and University together supply 13.5 science before other
sources and percentages.

### Inside step 9 — the building shares

Two passes, in `cardBuildingPercents`' own order: the **ordinary** shares, each
over the building's package; then the **`appliedLast`** shares, each over that
base *plus what the ordinary shares just added*. So a doubler doubles what the
Vestry raised rather than racing it. The result is a **flat**, staged at step
12 like the library's own beaker.

**A building's package** (batch R2b, `explainBuildingPackage` and its sum
`foldBuildingPackage`) is its row plus the lines on it in this town:

1. the row (`explainBuildingYield`), with the per-citizen science at the
   town's size;
2. a flat town line whose scope names the building (`hasBuilding`, alone or
   inside an `all`);
3. the building's own flat town line that names no building;
4. a town line counted by the building's kind (`buildingsOfKind`), its
   category (`buildingsOfCategory`) or its public-work marker (`publicWorks`,
   since batch R3) inside the town (`within: 'city'`): one helping on each
   building it counted;
5. the building's own counted line, whatever it counts (batch R2d): the whole
   line, as the town banks it. The Cathedral School's science per building
   that supplies faith, the Bazaar's gold per luxury. A line of item 4 keeps
   that home, so no line has two;
6. a luxury's `buildingCategoryYields` line: one helping on each building of
   the category it names, or on each wonder (`resourceLinesOnBuilding`).

- Each line's scope is asked for the town now. A line that does not hold
  today is not on the building.
- Every live source counts but a rite. A rite's line pays the town and is on
  no building.
- A building the town does not hold carries its row only.
- The lines still bank once, at step 3 (a card) or step 4 (a luxury). The
  package only widens what the share is over.
- A line under an `any` scope, another card's line counted across the empire
  or counting anything else, a mirror and a share are facts about the town and
  are on no building.
- The same package says which buildings **supply** a voice: a building
  supplies a voice when its category is that voice or its package pays it
  (`buildingSupplies`). Since batch R2d every reader of "a building that pays
  X" asks this: the `hasBuildingYielding` scope, the `buildingsSupplying`
  count, the `pays` selector of a building share, and al-Khwārizmī's faith
  purchase. The bots price a share over the package too.
- **The depth guard.** Reading a package can ask `buildingSupplies` again (a
  scope, a share's selector, or an own count of suppliers). The second
  question is answered from the category and the row, so the reading ends.
  A package never reads a share: step 9 takes the shares over the package.

---

## The empire — `explainEmpireLines`

Run once per seat by `collectYields`, **after** every town has been priced.
Additive lines first, in the order the phase has always banked them, then the
stage over their fold, then the banks.

| # | Step | Reads | Add / mult | Stage |
|---|---|---|---|---|
| 15 | **The luxuries' empire signatures** — `empireResourceYields` | the empire's holdings | additive | — |
| 16 | **The caravans abroad** — `senderRouteYields` | routes this seat sent to another empire; the sea premium rides this fold too. Then the missions this seat has in other empires' towns (`explainMissionPay`, one line), and its trade and culture alliances (`explainAlliancePay`, one line each) | additive | — |
| 17 | **The treasury's ledger** — `explainEmpireGold` | connected towns (connection gold and the posts at home), trading posts abroad, maintenance, the levy's surcharge, the charter's rebate, the treaties; every line declares itself **income** or **bill** (`TradeGoldKind`) | additive | — |
| 18 | **The cards' empire payouts** — `explainEmpireCardYields` | the empire-scale card lines; **last**, because a rate conversion reads the rates 15–17 produced. Under the rule `followerBeliefsPayAbroad` (The Apostolic Camera's until 2026-12-27, and no card's now), also what each follower belief's town lines pay in each foreign town that follows a religion this seat holds (`explainFollowerLinesAbroad`), one line for each belief and town, in the four voices an empire banks. A rate row with `fromOthers` reads what other empires make (Canossa): one line for each empire whose capital follows | additive | — |
| 19 | **The empire stage** — `stageEmpireFold`, one reconciliation line a voice. Then what a card takes of the income (`explainEmpireIncomeShares`; The Contented City, batch DT19c), one line for each row, named for the card | the additive fold of 15–18 **minus the bills** (`foldEmpireIncome`) | multiplicative | empire |
| 20 | **The banks** — `foldEmpireLines`, in `collectYields` | the fold of 15–19, plus every town's step-14 total | — | — |

Occasions (`windfallPayout`) pay **outside** all of this: a one-time grant is
modifier-immune, composed base + every rider into one printed figure before
banking (Entry XVIII.5).

---

## Conventions a reader would not guess

- **The hex's two percentages are over subsets, never the hex's total.** The
  works percent reads the improvement and its renewals; the ground percent reads
  the terrain, the hill or canopy, and the seam. The two never overlap and
  neither reaches a card's own line — so two cards cannot pay each other
  interest.
- **The whole percent is the one exception, and it is taken last** (Dominion
  batch D8). It is a share of the hex's whole fold, the card lines and the two
  shares above included, because The Strategoi's "citadel yields are doubled"
  means everything the hex pays. Its riders sum before one multiplication, so
  two whole shares of one pass never pay each other. An `appliedLast` whole share
  is taken over the ordinary ones (batch DT19c), because its card's text says so.
- **Building upkeep rebates appear as separate lines.** A waiver covers buildings
  in its stated research ages. Each building's upkeep can be waived once.
- **Happiness multipliers apply after the tier clamp and fixed increases.** They
  apply only when happiness gives a bonus.
- **A meter below zero lowers yields on a slope** (`deficitPercent`,
  `meterEffects`). Each point of happiness below zero takes 2% of gold,
  science, culture and faith, and each point of authority takes 4% of
  production, science and culture. Each loss stops at 75%. Each is one
  "Happiness" or "Authority" line a voice at the empire stage. Happiness never
  lowers production or food (the user's rulings of 2026-11-23 and 2026-11-25).
- **The growth channel has two steps** (outside `foldCity`;
  `explainGrowthPercent`, folded by `foldGrowthFactor`). The difficulty line,
  the dry-town line and the cards sum into one percentage. Then the happiness
  stifle multiplies what is left, as its own step, so a dry town below zero
  grows at 0.7 × 0.25 of its surplus. The user allowed this one break of the
  rule that percentages in one stage add (2026-11-23).
- **The empire's bills stay outside the empire stage.** Maintenance, the levy's
  surcharge, the charter's rebate and the treaties are costs rather than yields:
  a contented empire earns more from its roads without paying its soldiers less.
  A tribute is what two empires agreed, so a stage would pay one side more than
  the other was charged.
- **The empire stage is `empirePercents` — the meter tiers and the arrears —
  and not a card's `stage: 'empire'` percentage**, which is written about a
  *town* and reaches the empire only through the towns it names. The city stage
  is nought at empire scale by construction: there is no town there to carry
  one. A row marked `empireIncome` is the exception (The Contented City, batch
  DT19c). It also takes its share of the additive fold, minus the bills, as a line
  of its own at step 19. Taken of the fold before the stage, it adds with the
  stage's percentages, as the row's town half does.
- **The conversions read the running flats.** Step 10 takes its share of steps
  1–9 folded — after the building shares, before either stage — and pays it as
  an ordinary flat. It reads the whole harvest, not the surplus: a surplus is
  decided after every percentage, and a card reading it would be reading a
  figure that reads the card back.
- **`appliedLast` shares are taken over the ordinary shares**, within step 9 and
  within the hex's whole percent (step 2). They are the two places a share in this
  pipeline is taken of another share's output, and each is stated on the row
  (`appliedLast`) rather than implied by walk order.
- **The tile lines land in two passes** because a line that pays on what the hex
  *already* pays must see the lines that ask nothing of the fold. One pass left
  the Desert Fathers' faith invisible to The Sacred Ground standing beside it.
  An asking line never sees another asking line's bag, so two of them cannot pay
  each other interest either.
- **Five percentage-like operations run before the two stages** — the works
  percent, the ground percent, the ordinary building shares, the `appliedLast`
  building shares, and the conversions' share of a voice — plus the amplifier's
  percentage on card lines. Each is exact, each is over a named subset, and none
  of them is Entry XVII's staging.
- **Two shares of the same kind sum before one multiplication.** Two cards that
  each say +50% are +100%, never ×2.25 — Entry XVII's discipline read at the
  scale of a hex, a building and a town alike.
- **`toward` is a fact about the pair (town, item).** `productionBonus` joins
  the **city** stage at step 11 for production alone, because a barracks pays a
  share of the hammers behind *a unit* and nothing toward a monument.
- **The centre inherits as an excess.** Step 1 is the base city yield plus
  whatever the town hex's own reading beats it by, per voice — the one line no
  list can share out.
- **The surplus moved comes after the gate** (step 14, Dominion batch D7). It
  reads the town's staged food, so no percentage multiplies the production it
  becomes, and the food basket gains none of it. A town in unrest moves
  nothing: its production is stopped, and its food goes on toward growth.
  While a card moves a town's surplus, the Avoid growth tick does not move the
  town's citizens off food (`assignCitizens`, Expansionist batch E6), so the
  card has a surplus to move.
- **The food a route carries is outside `foldCity`, on the growth channel**
  (batch DT18, The Grand Canal). No step changes. `foldCity` still gives a town
  the food its own land makes, and `growthSurplus` adds the fold of
  `explainFoodCarried` (`cities.ts`) on top: a negative line in the town that
  sends the food, and a positive line in the town that gets it, so the realm's sum
  does not change. Each route carries a share of the origin's `channelSurplus`,
  which never includes a carried line, so two towns sending to each other do not
  chain. A mover wins: a town whose surplus step 14 moves into production sends
  nothing. A blockade at either end stops the food, as it stops what the route
  pays. No percentage multiplies the food a second time, and a deficit at the
  destination is offset by it.
- **The production moved comes last** (step 14's second line, Devotion batch
  DV4, the Rite of the Sabbath). It reads the town's production after the
  gates and after the surplus moved, so a town keeping the rite builds nothing
  at all: food a card moved into production moves on into culture with the
  rest. No percentage multiplies the culture it becomes, because the stages
  are already applied. A town whose production a gate stops has nothing to
  move. A purchase or a production windfall goes into the basket directly and
  never passes through this fold, so the town still gains it. The rule is a
  rite's row and not an Order's, so the reader (`productionMoverFor`) asks the
  empire's law and the rites the town keeps.
- **The unrest gate comes after both stages, and is not a percentage.**
  Percentages sum inside a stage, so a −100% line would only cancel the stage's
  other lines and never the voice. The gate sets the staged figure of each voice
  it names to nothing, after both stages, so that no stage and no card can bring
  the voice back: step 14 moves nothing into a town the gate has stopped. Food,
  gold and faith pass through it untouched. The town's
  list and its percentages above the gate are still its real list, and the city
  panel prints them with the gate's line under them.
- **Circumvallation stops all production during a siege.** At step 13,
  `underSiege` checks the town. `cardOpusSiegeBy` checks that an empire
  with the rule and Siegecraft has a combat unit beside it. The besieger's
  card labels the production line. Step 14 also stops moving food into
  production. The town takes double the normal siege damage.
- **The Interdict blocks Great Work points after the city yield calculation.**
  `explainGreatWorkContribution` calls `cardOpusInterdictBy`. A foreign city
  following the card holder's religion contributes no points. Its chosen yield
  and normal production are still spent by the project. Other yields continue.
  The `workInterdict` rule does not change ordinary production or research.
- **The Return Leg's copy is not a route line** (Commerce batch T3). Step 6
  reads it after the routes arriving: for each domestic route leaving the
  town, the route's own list as its destination receives it (the base, every
  card line, every share, the sea premium, the amplifier and the blockade),
  each line named for the card. It is not in `cityRouteYields`, so no card
  that reads or multiplies a route reaches it and it never travels again.
  It is a flat like the routes
  arriving, so step 12 stages it with the town's percentages. A route to
  another empire is not copied.
- **An Order off its chair pays through its own lines** (batch DT11, Scutage, the
  rule `collectionPays`). `buildLiveEffects` pushes a labelled copy of each row
  `offTheChairRows` admits, at the rule's share: a flat or counted row that pays one
  of the six voices, with no `percent`, `basePercent`, `wholePercent`, `share`,
  `stage` or `payee`. A figure below nought stays behind, because a cost is not a
  yield. So the halved lines land at steps 2, 3, 6, 16 and 18, as the row's own lines
  would, and no reader of `pays` knows the difference. An amplifier reads them,
  because each is still an Order's line. A town's building package reads them too.
- **The gate reaches the town and nothing else.** The empire's own lines (steps
  15–20) belong to the empire, so a card paying science to the empire still pays
  it while one of its towns is in unrest. A conversion (step 10) reads the
  running flats before the gate, so a card paying gold out of a town's
  production still pays it: gold is untouched, which is the rule.

---

## The register — every kind that pays a yield, and where it lands

One row per `CardEffect` kind that can move one of the six voices, and the
step(s) it lands in. A **new kind that pays a yield joins this table or the sync
test fails** — which is the whole point of writing it down.

Since batch **E5** (`docs/audit/e5-yield-shape.md`) eight of those kinds are one:
`pays`, with a `where` (the town · the capital · the hex · the empire · the
route) and a `basis` (a flat bag · per count · a mirror of one shelf · a share of
a voice · a conversion of a rate). So `pays` has **one row per (`where`,
`basis`) pair it is written in**, and the pair is what says where the figure
lands. The `where · basis` cell is blank for the kinds that are still one thing.

| kind | where · basis | steps | additive or multiplicative |
|---|---|---|---|
| `pays` | hex · flat | 2 | additive; `percent`/`basePercent`/`wholePercent` are the hex's three shares, and `perAdjacentMountain` multiplies the **bag** into one line, as `perEndpointLuxury` does on a road; a stated yield threshold reads the other additive hex lines before percentages |
| `pays` | hex · count | 2 | additive. The helpings multiply the **bag** into one line, as `perEndpointLuxury` does on a road. The count is asked of the town working the hex (`scopedCardTileLines`), so two towns pay one row differently: The Hydraulic Empire's public works, The Builder Kings' wonders |
| `pays` | hex · share | 2 | multiplicative within the hex, last of all; lands as a flat, rounded down for each hex (The Book of Ingenious Devices) |
| `pays` | city · flat | 3 | additive |
| `pays` | city · count | 3, 11 | additive at 3; a helping's percentage (a row with `stage`) is gathered at 11 |
| `pays` | capital · count | 3 | additive — once, in one town, because an empire line has no basket for a hammer. Under The Two Capitals, an Order's or a Doctrine's row pays once in each of the two towns `cardCapitalIds` names. Every other such row carries the scope `trueCapital` and stays in one town |
| `pays` | city · mirror | 3 | additive — a voice paid again off one category's buildings |
| `cardYieldAmplifier` | | 2, 3, 10, 11, 18 | Adds to the original card line. The Builders' Lodge selects Order lines that pay from or require buildings. The Summer Palace selects Order and Doctrine lines directed to a capital. A rise on a percentage keeps the original stage. |
| `cardTypeAmplifier` | | 2, 3, 6, 11, 16, 18 | additive: one labelled rise beside each line a selected seated Order prints, at that line's own step (and, for a percentage, at its own stage). The tier-26 governments select an Order type. The Personal Union selects Orders that belong to two decks. Its rise on a one-time reward or a boon is paid through `windfallPayout`, outside this sequence |
| `pays` | route · flat | 6, 16 | additive (arrivals at 6, the caravans abroad at 16); `crossing` narrows a row to one of the two |
| `pays` | route · count | 6, 16 | Multiply the yield bag by the number of helpings. A route can count distance, the gap in technologies with its destination, the sender's technology lead over all known empires, or the origin's population or tiles. An explicit origin payment goes to its city at step 6 on both domestic and international routes. |
| `buildingYieldPercent` | | 9 | multiplicative within the step; lands as a flat |
| `pays` | city · share | 10 | multiplicative within the step; lands as a flat. With `fromOthers` the share is of what other empires make, rounded down for each of them. With `on` it is of the hexes the town works that pass the test, with their card bonuses (The Deep Caves) |
| `percentYields` | | 11, 19 | multiplicative, at whichever stage the row names; a row marked `empireIncome` also takes its share of the empire's income at 19 |
| `productionBonus` | | 11 | multiplicative, production only; the city stage, or the empire stage for a row that names it (The Marian Reforms) |
| `surplusToProduction` | | 14 | additive — the town's food surplus, moved into production after the gate |
| `productionToCulture` | | 14 | additive — the town's production, moved into culture after the gates and the surplus moved (the Rite of the Sabbath) |
| `pays` | empire · flat | 18 | additive; luxury signatures and The Encyclopedia's starting yields |
| `pays` | empire · count | 18, 11 | additive at 18; a helping's percentage (a row with `stage`) is gathered at 11, in every town, since the count is the realm's and reads the same in each |
| `pays` | empire · rate | 18 | additive, off this turn's own rates. With `fromOthers` the rate is what other empires make, before any such share of their own (`foldEmpireOutput`), rounded down for each of them |

### Kinds that move a voice but not through this sequence

Occasions and the treasury's riders. They are named here so that *every* kind
that can move one of the six voices is accounted for in exactly one of the two
lists — the sync test reads both and refuses a kind that is in neither.

`windfallRider` · `periodic` · `foundingRider` · `offerRider` ·
`purchaseRider` · `routeRider` · `upkeepRebate` ·
`renown` · `cityRenownPercent` · `levy` · `harvest`

The cost and payment effects pay through `windfallPayout` or through a cost fold — a one-time
grant is modifier-immune and composed once (Entry XVIII.5), and a keep is a bill
rather than a yield. `renown` and `cityRenownPercent` pay **renown**, which is
not one of the six voices and banks through `settleRenownWindfall`. `levy`
(batch L) pays hammers once, through `settleProductionWindfall`, when a town
spends a citizen; the effects it hangs on the town afterwards are ordinary card
effects that land in the sequence above. `harvest` (Dominion batch D7, War Feeds
Itself) pays the yields of the hexes a unit stands on in enemy territory at the
end of a turn, through `payWindfallGrants`, as a one-time grant does.

Every other `CardEffect` kind moves no voice at all: it is a rule, a stat, a
meter, a stamp, an unlock or an offer. The `siegeProductionBlock` rule
(Circumvallation) stops production at step 13. The `workInterdict` rule
(The Interdict) blocks points in `explainGreatWorkContribution`, after the
city yields have been calculated.
Nine rules pay a voice. `luxuryHexesTakeBuildingBonuses` (The Laurion Leases)
and `luxuryHexesCopyBestNeighbour` (The Haciendas) pay at step 2, inside the
hex. `capitalTakesBestLuxuryHexes` (The Casa de Contratación) and `garrisonedBestHexTwice` (The Limitanei) pay at
step 3. `worksKeepFestival` (The Joyous Entries) puts the Festival's own rows on a
town, and they pay at step 3 as a finished Festival's do. `foodSurplusAlsoBuilds`
(The Free Imperial Cities) pays at step 14.
At step 6, `doubleCapturedDestinationRoutes` doubles the entire route payment when the sender owns the captured destination. `homeRoutesPayOrigin` (The Return Leg, Commerce batch
T3) pays a voice, and it pays at step 6: it copies a home route's pay to the
town it left (`cityReturnLegYields`). `followerBeliefsPayAbroad` (The Apostolic
Camera, batch DT15) pays at step 18: it reads the town lines of a seat's follower
beliefs in the foreign towns that follow, and the town's owner keeps its own pay.
The `rule` kind stays in neither list, because what a rule pays is decided by
its id, and these ids are pinned by the sync test. `collectionPays` (Scutage)
pays nothing itself: it adds copies of `pays`
rows to the law, and each copy lands through the register above, as "Conventions a
reader would not guess" says. The sync test pins that id too.
`routesCountAsGoldBuildings` (The Colleganza) pays nothing itself either: it
raises the count of gold buildings a town's cards read, and the rows that read
the count land where they always do.

---

## Where each layer's source lives

**One file a layer since batch E3b** (`docs/audit/evaluations.md` §4b step 9).
`cities.ts` keeps what a city *is* apart from its arithmetic — territory,
ownership, the resource clauses, founding, citizens, growth, the costs,
production, borders, the purchase of a tile — and the sequence lives under
`src/sim/yields/`.

| layer | module |
|---|---|
| the hex | `explainTileYield` · `src/sim/yields/hex.ts` |
| the town's list | `explainCity` · `src/sim/yields/town.ts` |
| the town's total | `foldCity` → `applyStages`, then `explainUnrestGate` and `explainOpusGate`, then `explainSurplusMoved`, `explainSurplusBuilt` and `explainProductionMoved` · `src/sim/yields/town.ts`, `src/sim/yields/stages.ts` |
| the empire's list | `explainEmpireLines` · `src/sim/yields/empire.ts` |
| the banks | `collectYields` · `src/sim/yields/empire.ts` |
| the two stages | `applyStages`, `foldStageSums` · `src/sim/yields/stages.ts` (the old `modifiers.ts`) |
| the card vocabulary | `statecraft/evaluator.ts` — the one module switching on `CardEffect.kind` |
| the luxuries' vocabulary | `resourceEffects.ts` — the one evaluator of a signature |

`yields/` is a **one-way chain**: hex → town → empire, with `stages.ts` beneath
all three and nothing in the folder importing `readings.ts` (the memos sit above
the layer, never inside it). The edge back to `cities.ts` — for a town's
territory and citizens — is function-level, the documented kind, and
`test/mapgen/moduleCycles.test.ts` loads every file under `src/sim/**` first in
turn to prove it. `collectYields` lives with the empire's list rather than in
`turn.ts` because step 20 *is* the banks; `turn.ts` stays the fixed order of
phases.

## Great Work allocation

The second row of a capital's queue (The Bâtiments du Roi) is not a step.
`secondItemProduction` (`cities.ts`) folds the town at that row and takes a share of
its production, and `collectYields` banks it in the row's own bucket. It changes no
yield of the town.

After step 14, `foldCityAllocation` applies `explainGreatWorkContribution`.
The project sends its selected city yield to the Great Work and stops normal
production. The labelled lines record the selected yield and any production
that is paused. `foldCity` returns the resulting normal yields.
`collectYields` uses the same allocation for the banks and Work points, so it
does not recalculate the city or pay a contributed yield twice.

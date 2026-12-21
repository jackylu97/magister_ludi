# Magister Ludi (repo `magister_ludi`; formerly "WebCiv")

Browser Civ V-style 4X. TypeScript + Vite. Deterministic simulation, procedural
toon-shaded 3D renderer, data-driven balance. **Every live system in one place:
`docs/README.md`** — the briefing, and the first thing to read. Design state:
`docs/design-notes.md`
(condensed; the unabridged entry history is `docs/history/design-history.md` — cited
entry numbers refer to it). Open rulings: `docs/flags.md`
(the log of rulings already made is `docs/history/flags-log.md`).
UI language: `docs/design-specimen.html` (ink/parchment; every number tabular mono).

"Magister Ludi" is the product name; internal code keeps "webciv" in identifiers.
The RNG separator `hashSeed('webciv:gameplay:…')` (`src/sim/state.ts`) must NEVER
be renamed — it would change every seeded outcome. No further rename passes.

## Writing (messages to the user, docs, comments, commit messages, reports)
**Write in plain English.** The user's ruling, 2026-09-17: *"I'm not sure why the
text always comes out in medieval game-voice, but lets just axe that entirely."*
This governs everything we write — docs, docblocks, commit messages, agent
briefs, agent reports, test names, and any new player-facing prose.

- Say what a thing does, plainly. "The register of mid-turn yield mutations"
  becomes "the list of functions that change a city's yields mid-turn".
- No archaic or ornamental vocabulary: no *hence*, *whence*, *thus*, *owed*,
  *sacred*, *the one true X*, *a thing is a thing's*. No inverted word order.
- No em-dash-strung aphorisms standing in for an explanation. One clear
  sentence beats a memorable one.
- Commit messages: a plain summary line, then plain prose about what changed
  and why. Not "the arena keeps sheets — save, load and delete a dial by name".
- Existing files are full of the old voice. **Do not match it.** Rule 6 asks
  for the *why*, not for the register. A rewrite pass over what is already
  written is a separate job the user will schedule; until then, new text is
  plain and old text is left alone.
- Plain does not mean vague or shorter. Keep the precision, the file and
  symbol names, the numbers, and the reasoning. Drop only the costume.

**ASD-STE100 Simplified Technical English is the baseline style, at about
75%.** The user's rulings, 2026-10-16: *"lets try ASD-STE100 moving forward"*,
then *"please keep to ~75% of the standard, as it might be a bit too
stringent"*. It applies to messages to the user and to all the text above. The
user will tell us about more changes to it.
- Keep these rules:
  - short sentences, each with one topic;
  - the active voice;
  - simple, common words, and one word for one thing (never "batch", "pass"
    and "job" for the same thing). Use the game's names (Order, chair,
    Doctrine) and the code's names when you must, and explain a new term the
    first time;
  - a condition at the start of a sentence: "If the test fails, stop.";
  - an instruction as a command, with the most important one first;
  - a vertical list for steps, options and decisions;
  - no idioms, metaphors, slang or em dashes.
- Use these as guides, not hard limits:
  - about 20 words in an instruction and 25 in a description;
  - simple tenses, with "-ing" forms where they read naturally;
  - short paragraphs with one topic;
  - the articles and small words kept, and no chain of more than three nouns.
- Two exceptions: a card's flavour line (always labelled Flavour), and the
  user's own words in quotes.

**Orwell's six rules apply too.** The user, 2026-10-16: *"could you also
incorporate orwell's six rules for writing in your style rules?"* From
"Politics and the English Language" (1946), in short:
1. Do not use a figure of speech that you often see in print.
2. Do not use a long word where a short one will do.
3. If you can cut a word, cut it.
4. Do not use the passive where you can use the active.
5. Do not use a foreign phrase, a scientific word or jargon if an everyday
   word exists.
6. Break any of these rules before you write something awkward.

Where they meet STE: rule 3 cuts padding, not grammar, so keep the articles
and small words that make a sentence clear. Under rule 5, the game's names
(Order, chair, Doctrine) and the code's names are the right words when you
mean those things.

## Spec workflow (how rulings become code)
- A user ruling lands in a FILE before any agent flies: `docs/flags.md` for
  open/resolved rulings, or the system's reference doc. Agent briefs point at
  files; chat paraphrase is never the spec.
- The user's hand-drawn charts are specs of record — agents read the image
  file directly. An ambiguous stroke is a question for the user, not a guess.
- A doc table that mirrors data carries a sync test (the
  `test/sim/statecraftDocSync.test.ts` pattern): doc rows ↔ data rows, retired
  rows excluded. A row edited in one place and not the other fails core.
- Reference docs read as technical documents: bulleted, concise, current-state,
  plain English (see **Writing** above); history lives in
  `docs/history/design-history.md` and git.

## Commands & test discipline
- `npm run dev` · `npm run typecheck` · `npm run test` (core tier) · `npm run build`.
- Two tiers: a test is *core* or *slow*; slow lives in `<concern>.slow.test.ts`
  beside the core file (`test/stress/` is slow wholesale). Slow means slow *by
  kind* — seed/size sweeps, multi-decade pacing sims, byte-for-byte replays —
  even if quick today. A source-reading register test is always core.
- **Subagents run narrow tests only**: `npx vitest run <your test files>` — never
  `npm run test`, never the whole suite. Other agents edit the tree on disjoint
  fences; a broad run sees their half-finished files. A typecheck error in a file
  outside your fence is NOT yours: one line in your report, move on. A subagent's
  done-gate is its own tests green + its own files typechecking.
- The **batch-gate** is the orchestrator's: typecheck + `npm run test` + build per
  settled batch, committed by explicit path. `npm run test:all` (core+slow) is the
  **push-gate** — nothing lands on `main` without it.
- `test:slow` = slow tier alone; `test:sim/mapgen/render/ui` = core per module
  (iteration only, never a done-gate); selection is `TEST_TIER` + one glob in
  `vite.config.ts` — no exclusion list.
- A helper two tiers share lives in a non-test module (`test/<dir>/<concern>Helpers.ts`);
  importing a `.test.ts` file re-registers its tests.
- Check exit codes, never grep a summary line ("Tests" prints on failure too).
- Subagents never commit/push, and never `git stash`/`checkout`/`reset` — other
  agents' uncommitted edits live in the working tree. Kill only processes you
  started, by PID. Never `pkill -f vite`.
- BSD grep treats `src/sim/statecraft/evaluator.ts` as binary — use `grep -a` on it.

## Layout
- `src/sim/` — the game rules. PURE: no DOM, no canvas, no `Math.random()`, no
  clock. All randomness via the seeded `Rng` in `GameState` (`state.rng`).
- `src/sim/yields/` — the sequence of `docs/yields.md`, one file a layer:
  `hex.ts` · `town.ts` · `empire.ts` (the banks with it) · `stages.ts` (Entry
  XVII's two multiplications, the old `modifiers.ts`). A one-way chain, and
  nothing in it imports `readings.ts`.
- `src/sim/statecraft/` — the card system in four: `evaluator.ts` (the one
  switch on `CardEffect.kind`) · `describers.ts` (the words and their tables) ·
  `draft.ts` (ladder, pools, offers, governments) · `council.ts` (the chairs,
  which card fits which chair, the slots, the malices' chairs, re-seating);
  `statecraft.ts` is the index that re-exports all four **by name** (never
  `export *` — a star re-export comes out empty in a cycle).
- `src/render3d/` — default renderer (Three.js ortho toon diorama, procedural
  primitives only). Tunables in `data/view3d.json`.
- `src/render/` — FROZEN 2D renderers. Keep compiling; no new features ever.
- `src/ui/` — DOM UI. `controls.ts` drives renderers only through the `MapView`
  interface (`mapView.ts`).
- `data/*.json` — every balance number, cost, curve, mapping. Code holds
  algorithms, never tuned constants. `docs/mapgen.md` documents `data/mapgen.json`.
- Eight root pages, all named in `vite.config.ts` inputs: the game, `spectate.html`
  (bot spectator: decision feed with the appraisal's own terms), `arena.html`
  (+`src/arenaPage/` — the whole of `data/ai.json` as a GENERATED panel, five
  headless games a worker each, averaged per seat; **a new bot knob must appear
  there with no page edit** — the panel walks the sheet, and nothing on that page
  may name a knob), `pieces.html`,
  `mapgen.html`, `abacus.html`, `flair.html` (+`src/flairGallery/` — every drawn
  mark/flourish with live sliders; **a new visual asset joins it in the same pass
  that ships it**), and `compendium.html` + `src/ui/compendium.ts` — every entry
  generated from data rows and the sim's own describers, never hand-written prose
  about a number; stable `kind:id` anchors; also mounts as the in-game "?" overlay.
- `test/` — split `sim/`, `mapgen/`, `render/`, `ui/`, `stress/`. Never drop
  coverage; reworked tests replace.

## Hard rules
1. Every mutation flows through `applyCommand` (`src/sim/commands.ts`) or the
   end-of-turn phases it invokes (`src/sim/turn.ts`, fixed order). Commands are
   plain JSON, carry `playerId`, validate FULLY before mutating (rejected command
   = state byte-identical). The reducer's switch uses the aliased-discriminant
   exhaustiveness idiom — do not "simplify" it.
2. Determinism is sacred: same config + command log ⇒ bit-identical state. Saves
   are `{config, log}` and replay. Iterate arrays, never Map/Set order, for
   outcomes. Contention resolves by log/sweep order.
3. Turns are SIMULTANEOUS: per-player `turnEnded`; resolution when all end. There
   is no `currentPlayerIndex`. UI gates input to `localPlayerId` (a UI concept).
4. Rendering never touches sim randomness — visual jitter hashes tile coords
   (`hash3`/`hashUnit`).
5. **Explainable yields** (rule 5): any yield source joins its breakdown list;
   totals are the fold of the list — never compute a total beside it.
   `explainTileYield(tile, ctx?)` / `foldTile` in `src/sim/yields/hex.ts`
   (`explainCentreYield`/`foldCentre` for the centre, in `yields/town.ts`).
   `ctx` gates the renewals
   AND the resource reveal; who passes one is the `yieldContextFor` docblock's
   register; an owned tile is always evaluated with its owner's ctx. The ORDER
   the folds compose in is `docs/yields.md` — the sequence of record, sync-tested
   against `explainCity`'s and `explainEmpireLines`'s own source. **Three verbs,
   and only three** (E3b): `explainX` returns a labelled list, `foldX` is its one
   sum, `readX` is the memo and lives in `src/sim/readings.ts` alone; the table
   of what each was called is `docs/history/yields-history.md`, the register is
   `test/sim/verbs.test.ts`.
6. Docblock comments explain *why*, in plain English (see **Writing** at the
   top). Do not copy the ornate voice of the file you are editing.
7. **Player-facing words are plain**: rules stated in a first-time player's terms
   through the word tables in `statecraft/describers.ts`; a data row's `note`/`deferred` is
   player prose with no identifiers; flavour only in `flavor`/`epigram`, always
   labelled Flavour. Numbers never appear in written prose. (Apostrophes inside
   compendiumText's single-quoted strings must be `\'`-escaped.) New prose is
   plain English per **Writing**; `src/ui/compendiumText.ts`'s docblock
   describes the voice much of the existing text was written in, and is history
   rather than a target.

## Traps — sim
- **Mutable tile fields are exactly**: `improvement`, `improvedOn`, `damagedImprovement`, `feature`,
  `discovery`, `road`, `missionFaith`. `discovery` only ever *removed*
  (`claimDiscoveryAt`); `missionFaith` is the religion a mission presses, written and
  cleared only beside `improvement` through `raiseImprovement`/`razeImprovement`; `improvedOn` (D2d, the age stamp) is the turn the work on
  the hex went up, written and cleared **only** beside `improvement` through
  `raiseImprovement`/`razeImprovement` (`map.ts`, the one pair of writers).
  Camps live in `GameState.camps`, not on the map. Features/resources are placed
  only by `generateMap` + `placeResources`, once, in `newGame` — **nothing may
  regenerate a tile mid-game** (`chopErrorAt` guards the canopy-resource case).
  The Survey action, `Tile.vein`, `Tile.surveyed` and the vein pass were removed
  on 2026-11-27. `richOre` is a `buried`-marker bonus row that nothing places.
- **Roads**: `Tile.road = builderId`, written only by `layRoad` (`roads.ts`, a
  leaf — `cities.ts` never imports `trade.ts`; pinned). A road step (both hexes
  paved) costs `MoveProfile.roadStep` inside `stepCost` — fifteenths
  (`MOVEMENT_DENOMINATOR` 15): a third by default, less under a `roadStepCost` rule
  (the Horses resource, the Order Interior Lines and the technology The Golden
  Roads); read in exactly two places (`stepCost`,
  `cheapestStepCostFor`). `roadFree` = a decreed hex (free
  for maintenance count). A trader is its own stacking-free `UnitCategory`;
  `Unit.trade` presence IS the route (no route register). `startRoute` may
  teleport an idle trader to the origin through `arriveOnTile`. A melee blow on
  a trading unit **plunders** (bounty to nearest city), never captures.
- **`explainEmpireGold`** (`empireGold.ts`, leaf) is four lines — City
  connections, Road/Unit/Building maintenance — one fold; a new recurring cost
  joins it, never a second fold. `Unit.freeUpkeep` written only at the five
  free-unit seams. `collectYields` prices every city before any banks.
- **Movement**: `stepCost(from, to)` is the ONE price of a step (takes a
  `MoveProfile`; embarkation is an empire fact; shore crossing is a pair-of-hexes
  rule, ships exempt). Four readers — `findPath`, `reachableTiles`,
  `advanceAlongPath`, `pathTurns` — a fifth caller prices through `stepCost` or
  its highlight lies. Zone of control is a toll (`zocExtraCost`), never a lock;
  `zocField` hoisted once per sweep. `snapMovement` keeps numerators integral.
- **`arriveOnTile`** (`arrival.ts`) is the one "came to rest here" seam (ruins
  claimed, camps burnt, civilians captured, a friendly city refilling a march's
  allowance under The King's Road). Exactly two movers call it —
  `advanceAlongPath` and the melee winner's advance — plus `startRoute`'s
  teleport; any new way to move a unit calls it. Reports out via
  `CommandResult.arrivals`.
- **Units**: `captureUnit` (`state.ts`) is the only owner change. Barbarian roles
  derive per turn (`barbarianRoles`) — never store a role. An order is a waking:
  `orderedUnitId` in `applyCommand` clears `sleeping` (single excused arm:
  `sleepUnit`); `wakeSleepers` runs late and reads the sleeper's own sight.
  `spendLeftoverMovement` sits immediately before `resetMovement` (both halves
  load-bearing); a move ordered at zero movement is accepted as orders.
- **Combat is flat points on one ledger** (`planCombat`): terrain, fortification,
  general aura are labelled strength lines, never multipliers (the only
  percentage of strength left is the cards', through `cardCombatPercent`). A
  melee attack across a river is a flat `riverAttackPenaltyPoints`. City strength = `cityBaseStrength` (best buildable unit);
  max hp = `cityMaxHp` (never compare against `cityBaseHp`). `siegeField` ≠
  `zocField` (Great Wall's `rule: 'borders'` would besiege by nobody); `underSiege`
  derived, never stored. Cities are attacked in three beats (walls → garrison →
  capture off the plan), and a **melee kill on the garrison beat takes the town
  in the same blow** (`capturesCityOnKill`, step 4b of `applyCombat`; a ranged
  kill leaves it to be walked into); `canAdvanceOnto`/`canStopOn` refuse
  foreign city hexes. The waterline (N1, `rules.naval`): a land piece that
  closes may not strike a water hex, an embarked piece may not strike a ship
  (`waterlineError`, one clause for tint/forecast/reducer), a land bow shoots
  a hull at a flat `landRangedVsShipPoints`, land siege at
  `landSiegeVsShipPoints`, and a hull that boards a column takes no
  counter-blow.
  The wild never captures. A unit's escalation ladder is its row's
  (`UnitDef.escalation`, `Player.unitsBuilt`, raised in `realiseItem`, never for
  a free unit). A chop's printed base is `chopBaseFor` (aged before
  `windfallPayout` composes riders).
- **Tile ownership**: `tileOwnerPlayerId` is the coordinate reading (fine from a
  verb); `tileOwnerField(state)` is the sweep reading (hoisted once per sweep, by
  tile index; lifetime one sweep). A map-wide loop asks the field.
- **`realPlayers(state)`** is the register for "who counts" — victory,
  elimination, meters, blockers, seat cycling, rosters (`test/ui/seatRoster.test.ts`
  reads the UI sources). `state.players[id]` lookups fine; sweeps ask
  `realPlayers`. The barbarian seat is appended LAST (`seatBarbarians` extends
  all three parallel arrays); `turnEnded`/`visibility`/`citySightings` assume
  player id === index.
- **Research**: `researchPlan(player)` = `researching` + `researchQueue`
  (presence-is-state); the only writers are `writeResearchPlan` and
  `promoteResearchQueue` (inside `settleResearch`). A non-empty queue always has
  a head — the End Turn blocker relies on it.
- **Timed effects are comparisons, never countdowns**: `TimedEffect` on
  `City.timed`/`Unit.timed`/`Player.timed` carries absolute `expiresTurn`;
  `pruneTimedEffects` is a broom, not a clock. City-scoped readers in
  `statecraft/evaluator.ts` go through `liveCityEffects` (= `liveEffects` + live rites) or
  they silently ignore rites. Same discipline: `SlottedOrder.sealedUntil`,
  `City.purchasedUnitTurns`, the D2d age stamps (`City.buildingTurns` written
  only by `addBuilding`, `Tile.improvedOn`, `TradeRoute.startedTurn` — never
  rewritten by a renewal), seals, stamps — absolute turns, nothing ticks.
- **Purchases**: `purchase.ts` — `purchaseItem {cityId, item, currency}`;
  `explainPurchaseCost` (ordered lines in a bank) + `purchaseError` gate every
  surface. A row naming its own bank (`UnitDef.purchase`) sells only there;
  everything else sells for gold at `goldPerHammer` × FULL production cost.
  Purchases realise through `realiseItem` (the thing-half of `settleProduction`),
  never the basket-half. The authority freeze does not bar a purchase (pinned).
  **A city buys one unit per class per turn**: `City.purchasedUnitTurns` — per
  `UnitPurchaseBucket` (`militaryGold`/`civilianGold`/`faith`, decided by
  `unitPurchaseBucket`: currency first, then `isCivilian`) — absolute stamps.
  Buildings uncounted. Markers not names: `purchase`, `consecrates`,
  `greatWork`, `faithPurchases`, `purges`, `acceptsContributions`,
  `oncePerEmpire`, `awaitsTech` — nothing in `src/sim/` compares a unit type
  against a string name.
- **Resource access** is `openedResource` (`cities.ts`), clauses in precedence:
  reveal tech (binds improvement, city AND yield — see rule 5's ctx), a great
  person's work (access only), the improvement, then a city on the seam. All
  derived, no flags. A resource pays only an empire that can name it
  (`resourceIsVisibleTo` gates label, access, yield); context-less
  `explainTileYield(tile)` is the omniscient reading (mapgen/tests only).
- **A luxury's signature is a list** on its row read by ONE evaluator
  (`resourceEffects.ts`) — nothing else switches on its `effect.kind`. Its
  vocabulary is the cards' where the two mean the same thing (batch H6: the
  yield bag is `CardYieldBag`, the scope is `CityScope` plus `'owner'`, the
  rule union an `Extract<CardRule>`, `happinessTierBoost`/`authority` the card
  interfaces; batch E5: the empire's flat sum is the cards' one `pays` shape at
  `where: 'empire'`, `ResourceEmpirePays`); a luxury is still not a card *class* —
  the file's docblock says why. `citiesOf`/`wondersHeldBy` (`state.ts`) are
  the one town walk every evaluator uses. Effects
  may carry `fromAge`, `perCopy` (silver/gold Æra III only), `scope`
  (`coastal`/`owner`/`capital`), building-category selectors, `renownPerCity`
  (family-less by construction). Adding a shape is a design decision; a luxury
  is a JSON row. `docs/luxuries.md` is the reference.
- **Percentages compound across two stages, never inside one** (Entry XVII):
  every yield percentage lands in `cityYieldPercents` (`yields/town.ts`) with a
  `stage` (city | empire); `applyStages` (`yields/stages.ts`) does
  `(base+flats)×(1+Σcity%)×(1+Σglobal%)`, floored
  once. Growth surplus and border accrual are separate channels. One-time grants
  are modifier-immune (Entry XVIII.5): `windfallPayout` composes base + every
  rider into ONE printed figure before banking; riders on one occasion sum
  before multiplying once.
- **The register of mid-turn yield mutations** — each calls
  `refreshCityDerived(state, city)` (or `refreshTileDerived`) and adds itself to
  this list (the docblock on the helper). `assignCitizens` has exactly two sim
  callers — `collectYields` and the helper (pinned by source): 1 `setLockedTiles`
  · 2 `purchaseTileAt` · 3 production windfalls via `settleProductionWindfall`
  · 4 `buildImprovementAt` · 5 `pillageAt` · 6 `chopFeatureAt` · 7 `foundCityAt`
  · 8 `settleGrowthWindfall` · 9 `settleResearchWindfall` (whole empire) ·
  10 `settleCultureWindfall` (owes nothing; listed for completeness) ·
  11 windfall riders via `payWindfallGrants` (completion riders excepted) ·
  12 `purchaseItemAt` · 13 `settlePopulationWindfall` (fills no bucket) ·
  14 `settleBorderWindfall` · 15 the trade verbs (`startRoute`/`cancelRoute`) ·
  16 `pressLump` · 17 `setCitizenFocus`. The helper's own docblock is the
  register of record and runs to **24** entries — the names above are the first
  seventeen of it, never the whole. Future windfalls join by calling a
  `settle…Windfall`, never by reimplementing a completion.
- **Culture**: `Player.culturePool` IS the draft basket (no second bank);
  border culture (`City.culture`) is a separate channel. Anything paying culture
  calls `settleCultureWindfall`. A draft's size is `explainOfferSize` asked when
  the offer opens (never on sight); offers are drawn once and spent by a command;
  a pick names an index. Adoption re-seats the council (`reseatCouncil`,
  batch C2): every card whose chair still exists and still fits it keeps that
  chair, the rest move to free chairs that fit them, and a card that fits
  nowhere returns to the collection with its progress (the user, 2026-10-16:
  keep as many slots the same as possible); seals are absolute turns.
- **Cards**: `statecraft/evaluator.ts` is the ONLY module switching on
  `CardEffect.kind` (`statecraft.ts` is the index over it, the words, the draft and the council);
  a new card is a JSON row, a new *shape* is a design decision, and a shape
  declared but never read fails the register test. The four flag-rule kinds
  are one `rule` kind (`CardFlagRuleId` = action | behavior | city | zoc,
  batch H6); **the eight ways to pay a voice are one `pays` kind** with two
  dimensions — `where` (city | capital | hex | empire | route) × `basis` (flat |
  count | mirror | share | rate), batch E5, `docs/audit/e5-yield-shape.md`; a
  ninth way to pay is a new `where` or a new `basis`, and which step a pair
  lands at is `docs/yields.md`'s register (one row per pair, sync-tested, and
  the live pairs pinned in `test/sim/statecraft.test.ts`). The moments the world announces are one union in
  `occasions.ts` (beads take it whole, Triumphs an `Extract`) — the windfall,
  tally and order-bead occasions are different questions and stay their own. The fold registry (who folds
  what) is pinned in `test/sim/statecraft.test.ts`. A card whose text needs a
  one-off is **deferred and annotated**, never bent into a near-fit (this rule
  repeats across beliefs, legacies, wonders — always defer, never bend).
  `anyCardDef` in `statecraft/evaluator.ts` spans all card classes (type-only imports both
  ways with `religionData.ts` — keep it that way). Empire conditions evaluate
  ignoring condition-gated effects (`conditionDepth`, the one stated cut).
- **No levels**: an Order is what its row prints, held once (schema 63). A draft
  is take one or **pass** — `skipOrderOffer` spends the hand and raises
  `PlayerStatecraft.orderSkips`, an absolute count zeroed by a pick. The draw is
  rarity first: a rarity is rolled at `rarityOdds` (60 / 30 / 10 in
  `data/statecraft.json`, renormalised over the rarities the bag holds), then a
  card is picked evenly within it, so a lone card of one rarity gets that whole
  share. Each banked skip moves `skipPity` points from common to uncommon and
  rare (`rarityOdds()` in `statecraft/draft.ts`). The doc's ● ◆ ○ column IS the
  field (sync test).
  `retired: true` rows leave every pool, keep the row for saves. Governments:
  tiers ride `tierLadder`; pools via `poolOfGovernment` (current + previous only).
- **Religion**: `bankPressure` has exactly two callers — `spreadReligion` (the
  tide) and `pressLump` (a lump; a proclamation is an instant lump, no pulse, no
  broom) — pinned by source. `pressLump` itself has exactly two: `proclaimAt`
  and `payBattleRiders` (The Crusade's kill, batch E4b — the presser is a
  closure `combat.ts` hands *down* to `payWindfallGrants`, since the evaluator
  may not import `religion.ts`). A city's religion is derived (majority),
  never stored. Follower beliefs apply city-locally to whoever owns the city;
  founder-side pay follows the stones (`religionFounder` = holder of the holy
  site). A follower row paying an empire fails the build. Beliefs/rites are rows
  of the same effect vocabulary read by the same evaluator. **A prophet's acts
  are priced in charges** (`rules.religion.prophetCosts`, batch F2): read in one
  place (`chargeCostOf`), spent in one (`spendCharge(state, unit, verb)`),
  refused in one (`agentProblem`, the verb's own sentence) and printed by one
  (`chargeCostWords`) — founding or a belief takes both charges, a proclamation
  or an empire rite one; the apostle's three acts and the inquisitor's are one
  charge each by construction.
  The augur is **retired** (`data/units.json`): rites are a city's verbs now,
  and `consecrateError`/`consecrateAt` are a deliberately unreachable arm kept
  so the rule is not deleted with the piece.
- **Wonders**: `GameState.wonders` is the register, written by `claimWonder`
  from `realiseItem`. The claim is history; pay follows the stones (holding
  city's `buildings`). "Banked toward it" = the front row or nothing (refund
  `wonderRefundGoldPerHammer` iff front). `wonder` is its own
  `ProductionCategory`; a wonder is never for sale (refused before currency).
  Completion grants realise via ordinary paths, reported as
  `RealisedItem.grants` → `CommandResult.grants`; `done:false` is a real
  outcome. `requiresSite` refused in `buildError` naming the site. A rite's
  hammers completing a wonder carry no toast (known gap).
- **Great people**: called, never built/bought (`greatWork` marker; `Unit.person`
  = who, in the piece fingerprint). Renown is added in ONE place
  (`settleRenownWindfall`); `explainRenown` is its rule-5 list; a spent roster
  banks rather than blocks. The draw is weighted (1000 + feed share), never
  restricted, spills `[age, previous…, next…]`; If another seat took the name,
  `chooseGreatPerson` records a redraw so the save reproduces the offer. The three card
  clauses that buy a great person are `OFFER_PURCHASES` — the Academy's scholar
  draft (`buys`, not currency; charges faith, moves no renown) beside the two
  tier-38 governments' (The Commonwealth's gold, The Magisterium's faith).
  **Both governments are currently unimplemented**: retired since batch C2,
  left for a fifth age the game does not have, so only Commerce's Merchant
  Princes still grants the gold clause — issued by `purchaseGreatPersonOffer` from the rail at
  the foot of the Reliquary (`src/ui/reliquaryScreen.ts`, the only surface that
  constructs it). A work stands anywhere but water/mountain and opens
  the seam it covers ("Iron · academy"); a citadel is a flat defender line.
  Legacies are `liveEffects`' sixth source; revoked by MARKING
  (`LegacyRecord.revoked`, `revokeLegacies` the only writer), never deleting.
- **Projects complete** (2026-12-20, `docs/plans/city-projects-2026-12-20.md`).
  A town pays a project's cost like a building's, and the project then leaves
  the queue; a town may build it again. The cost reads the owner's research
  age (`projectCost`, the table `production.projects.hammersByAge` in
  `data/rules.json`), and no card changes it. `completeProject` (`cities.ts`)
  pays three things: a burst of the project's yield (a multiple of the cost,
  a one-time grant, so no percentage changes it), renown toward one family
  (`renownShare` of the cost), and a ten-turn effect on the town (+3
  happiness and yield for each citizen, an absolute `expiresTurn`). The same
  project in one town starts its ten turns again; different projects add up.
  A scholar's, artist's or merchant's act calls `holdProject` for every town
  the owner has: the burst and the effect, no renown. The Great Work project
  keeps its own flat row and the old rule.
- **Buildings' non-yield facts** read in one place (`buildingEffects.ts`):
  `happiness`, `cityStat`, `cityHp` fold through it as lists; `waters` (the
  town's thirst) and `irrigates` (its *fields'* water, read only where the farm's
  renewal reads the river) are the two markers beside them.
- **Production costs are one standard** (`docs/production-costs.md`, batch P1):
  `sizeHammers[size] × columnRate ^ (column − 1)`, floored once, then the
  once-per-empire line and a unit's escalation ladder. A row carries a **size**
  (`BuildingDef.size`/`UnitDef.size`) and NEVER a figure — a row with `cost` on
  it fails the register test — and the column reads the unlocking tech
  (`worldUnlockTech` counts; floored at 1), or the row's own `column` where the
  tree names nothing. The folds are `explainBuildingCost`/`explainUnitCost`
  (`cities.ts`, ordered lines; `foldUnitCost` sums either), `unitRosterCost` is
  the empire-free reading the Compendium prints, and the doc's size table
  carries a sync test. A project's cost is the age table above, not a size.
- **Triumphs**: `Player.triumphs` append-only, turn-stamped; diffed
  (`triumphMarks`/`triumphsSince`/`triumphsAwarded`), never passed as
  parameters. `triumphs.ts` owns the only trigger switch: announced occasions
  (hooked) vs standing counts (swept in `renown` phase). `state.contested` keys
  `(id, age)`, first by log order, once per era.
- **The tree**: a node's column is `techColumn` (age-banded `techDepth`); **a
  column IS a price** (one tapered table in `tech.ts` — cost(1)=13; the root's
  column is nominal and never paid). Adding a tech is placement, not
  archaeology: prereqs choose the column (chain INSIDE the age — a cross-age
  parent buys no depth), the column prices it, and **the lanes are the user's
  chart** (2026-09-03; the annealer advises on new nodes only; crossings pinned
  as a number, false chains zero, absolute). `techsGrant` abilities
  (`ABILITY_TECH`): embark, siege, the great-person gate, rites. `TechDef` may
  carry card effects (`liveEffects`' tenth source), `paysBead`, `ageEntryDice`.
- **Endgame**: `opusOpen(state)` is DERIVED (any real player holds `alchemy`),
  no stored flag. Opus completion → golden bead → `closeTheGreatWork` →
  `winnerId` = **the builder**; beads gate the door (the threshold in
  `buildError`), never the close. **A bead comes from a wager kept or a grant**
  (Q1, schema 108): feats/quests/endeavours/reckonings are `retired: true` rows
  (bodies kept for saves and the Compendium), there is no `beads` phase, and
  `newGame` shuffles no deck.
- **A runtime import cycle** is caught by `test/mapgen/moduleCycles.test.ts`
  (globs every `src/sim/*.ts` **and `src/sim/*/*.ts`** as an entry).
  `export * from` a module that imports you back comes out **empty** under the
  dev server's module runner — re-export by name, which compiles to a getter. Typecheck does not see one; the
  symptom is "X is not a function" everywhere. A helper two modules need lives
  in a leaf (`roads.ts`, `unitData.ts`, `routes.ts` — the pair resolution a
  card's `routeEndsHere` scope asks — `routeYields.ts`, `empireGold.ts`);
  `capitalCityOf`/`tileOwnerField` live in `state.ts`/`cities.ts` for this
  reason. Function-level cycles (types/constants only at top level) are the
  documented exception — `statecraft/evaluator.ts`, `renown.ts` note theirs, and
  `yields/*.ts` note the edge back to `cities.ts`.
- **Heraldry is config, not state**: `charge` is an uninterpreted string beside
  `color`; fallback `heraldryFor(seatIndex, charge?)`. The charge prints on a
  parchment canton, never straight in seat ink.

## Traps — render & UI
- `MeshToonMaterial` ignores `flatShading` — bake facets into geometry. Fog is
  unusable with the ortho camera.
- **Fingerprints, not rebuilds**: pieces rebuild off `signUnits` (hashes id,
  col, row, hp, ownerId, type, chargesLeft, person, presence-of-trade — a
  source test pins the list; a new visual-affecting unit property is added
  there, deliberately). `CityLook` (`cityLook` in `cities3d.ts`) is the city
  equivalent: exactly two readers (build + `signCities`); a town's era is its
  owner's era. A new visual-affecting city property joins `CityLook` and
  nothing else.
- **The board builds once per game** (only a new map rebuilds it; a shadow
  toggle writes the flag over the painted board it already has,
  `PaintedBoard.setShadows` — the frozen toon board still rebuilds). An
  instance is off for three independent reasons, all bits on the handle
  (`instances.ts`): fog-hidden (`FogView`), suppressed (what's built on the
  hex), veiled (`RevealView`). Drawn iff none set; `restore` returns to what
  the other bits say. The suppression sweep (`clearGround`: cities → decor,
  clearsClutter → clutter, chopped treedCells → decor) is **monotone** — a
  pillaged farm keeps bare ground. The chop reads the board's own memory
  (`BuiltBoard.treedCells`), not the state. New dressing declares
  `suppressible:` on `collector.add` and passes `tile:` or it draws on
  unexplored hexes (`test/render/fog3d.test.ts` audits).
- Fog patches in place (`fog3d.ts`), never rebuilds. Seat-filtered layers
  (units, cities, territory, improvements, sites, lens, walk/death anims)
  rebuild off `FogStats.tiles` in the render loop — a new one joins there, and
  in `loadIcons` if it reads the atlas. `sites3d` has ONE fog rule (the
  improvement rule: ground survives on remembered hexes; camps until seen
  empty); the lens follows it. A layer rebuilt outside `FogView` re-applies the
  wash itself (`ImprovementLayer.paintFog` pattern). Gated-resource props are
  veiled per seat by `RevealView` off `BuiltBoard.resourceCells` (marker, prop,
  yield appear together — pinned).
- The yields lens rebuilds only when a hex's yield can change: the watched
  fingerprints + `MapView.noteStateChanged?()` per accepted command. Never
  per-frame recomputation.
- **"Faint" in the alpha-tested atlas is a colour, never an opacity**
  (`icons.inscriptionColor`). Every tile-atlas mark is path data or text;
  nothing fetched (only the ten badge files remain, Tabler MIT,
  `public/sprites/CREDITS.md`). `TILE_ICON_CELLS` may grow mid-set; consumers
  re-derive via `tileIconRect`; never persist an index.
- Marginalia: `marginaliaWater` (map fact, once) × `FogView.serpentFits` (fog
  fact, per repaint) — two rules, never merged; every instance carries `tile:`.
- A unit piece is three passes (sculpt, outline, x-ray ghost). Each pass is
  drawn as one `InstancedMesh` per wrap copy (x = −W, 0, +W) over one shared
  instance buffer, with a bounding sphere and frustum culling on; the outline
  borrows the sculpt's attributes by reference. Tests count passes with
  `MESHES_PER_PIECE_BUCKET` and read the copies through
  `test/render/unitLayerHelpers.ts`; hide/restore is one buffer write that
  moves all three passes in every copy.
- End Turn is three beats (marches → turn card → camera), timed by the
  renderer's `pendingAnimationMs()` (0 collapses to synchronous).
  `onTurnResolved` (autosave) and `onTurnHandedOver` (card) stay two moments.
- **A full-screen sheet builds on `modalShell.ts`** (batch H5): `hidden` is the
  whole of its state, ×/Escape/a press on the ground arrive at one `close`, the
  keyboard goes back to the trigger, `dispose` unbinds and registers itself in
  `gameDisposers`; it wears `.statecraft-overlay` for the one cap rule. The star
  chart and the Abacus are the two stated exceptions (a measured stage). Eight
  sheets build on it; a ninth does too.
- Per-boot screens push their window listeners into `gameDisposers` (`main.ts`),
  swept before `boot` replaces them (`test/ui/screenLifecycle.test.ts`). Restart
  and load reuse these screens: close them and clear delayed work through
  `suspendGame`, never dispose their handlers. Nothing disposes by name.
  The sticky info card's capture handlers claim nothing while
  hidden/disconnected.
- **A named thing in a describer is a keyword ref**: describers emit
  `[[kind:id|Name]]` via `ref()`; every printed clause goes through
  `setDescriptorText` or `stripRefs`; a raw `[[` on any surface fails the sweep.

## Direction
- Vanilla Civ mechanics first. Single-player-vs-AI + remote multiplayer are the
  product; hot-seat is a dev harness. Netcode after playable core + AI.
- Everything visual is placeholder to be dialed later; art direction is settled
  (toon diorama + specimen language). Do not build parked ideas —
  `docs/flags.md` says what is parked and what is ruled.

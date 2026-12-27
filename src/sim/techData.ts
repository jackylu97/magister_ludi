/**
 * Typed access to `data/techs.json`.
 *
 * The fourth sibling of `terrainData.ts`, `unitData.ts` and `buildingData.ts`:
 * the JSON is the single source of truth for what a technology costs, what it
 * needs first and what it hands over, and this file only types it. No rule in
 * the simulation names a technology; they ask questions of this table instead.
 *
 * A tech is a package, not a gate
 * -------------------------------
 * Per Entry V of the design ledger every node is a *package* of real unlocks
 * with no connective-tissue filler, which is why `unlocks` is the whole of a
 * tech's effect and why there is no "does nothing but lead somewhere" node in
 * the file. A node that unlocked nothing would be a turn spent on a turn.
 *
 * Unlocks are the gate, read backwards
 * ------------------------------------
 * `unlocks` is written forwards — a tech lists what it enables — because that is
 * how a designer thinks about a tree and how the tech screen draws one. The
 * *question* the game asks is the other way round ("may this city build a
 * library?"), so `UNIT_UNLOCK_TECH` / `BUILDING_UNLOCK_TECH` invert the table
 * once, at module load, from the JSON's own order. Inverting rather than
 * duplicating is what keeps a unit from being gated by one tech and advertised
 * by another.
 *
 * Anything not named by *any* tech is ungated and buildable from turn one. That
 * is a deliberate escape hatch rather than an oversight: content lands before
 * its tech does, and a new unit that nobody can build until a data file catches
 * up is a unit nobody will notice is broken. `techDataProblems` reports which
 * ids are in that state so a test can decide whether it is intentional.
 *
 * `unlocks` is no longer the whole of what a node gives
 * ----------------------------------------------------
 * It was, until the Age I rework. Three other tables now name technologies from
 * their own side — a resource's `requiresTech`, an improvement's `requiresTech`
 * and its `upgrades[].tech`, a building's `upgrades[].tech` — so a node like
 * Mining hands over a real gift (the mine) while its `unlocks` block is empty.
 * Entry V's "every node is a package, no connective tissue" is therefore checked
 * against the *whole* gift list by `unlockDataProblems` (`techUnlocks.ts`),
 * which is the module that can see all four tables. This file no longer has an
 * opinion about it, because from here an empty `unlocks` is unreadable.
 *
 * Ages
 * ----
 * `age` is 1, 2, 3 or 4 (Omens, Heroes, Empire, Cathedrals — the tech screen
 * sets them as ÆRA I…IV). Æra V (Magister) is written in `docs/tech-tree.md` and
 * is deliberately **not** in `TECH_AGES` until it has nodes: an age no
 * technology belongs to is a payoff that can never arrive, and `resourceData.ts`
 * is right to refuse a luxury tier gated on one.
 *
 * It is a display and pacing fact rather than a rule: no mechanic reads it,
 * prerequisites do the ordering, and the integrity check only insists that a
 * tech never depends on a *later* age than its own. The chart paints ages as
 * background regions behind whatever columns their techs happen to occupy (see
 * `techAgeBands`) — an age annotates a position, it never sets one.
 *
 * What *is* keyed by it, and moved with the 2026-08-30 renumbering: the unit
 * cost band (`rules.production.unitCostAgeMultiplier`, a fourth rung), a unit's
 * and a building's upkeep, authority capacity per advance, the glass-bead decks
 * (`BeadAge`), the great-person roster (`rosterAgeFor`), a luxury tier's
 * `fromAge`, a windfall rider's `perAge`, the barbarians' median tier and a
 * town's sculpt (clamped at three, which is what the clamp was always for).
 *
 * Where a tech sits on the chart
 * ------------------------------
 * The star chart is a dependency chart that scrolls sideways, so a node's
 * *column* is a fact about the graph and its *row* is a fact about the data:
 *
 *   - column = `techColumn`, which is `techDepth` — the length of the longest
 *     prerequisite chain behind it — re-based so each age owns a disjoint run.
 *     This is derived, never authored, which is what guarantees a chain reads
 *     as a chain — bronze working, iron working, steel march rightward because
 *     each one is strictly deeper than the last, and an edge can never point
 *     backwards.
 *   - `row` is hand-authored in `data/techs.json`. There is no automatic
 *     row-assignment algorithm: a sugiyama-style solver would re-shuffle the
 *     lanes every time a tech was added, and a tree whose shape a player has
 *     learnt is worth more than a tree with two fewer line crossings.
 *
 * The lane principle (re-authored 2026-08-26)
 * -------------------------------------------
 * Hand-laid, but not arbitrary. Four rules, in priority order, and the Age 2–5
 * pass should author new rows the same way:
 *
 *   1. **A lane is a line of work, and the sky is exactly as tall as its widest
 *      column.** `0 … TECH_LANE_LIMIT - 1`, because a chart taller than its
 *      deepest column is height nobody needs. It was five for the deep tree of
 *      2026-08-30, eleven for revision 3's wide one, and is **eight** since the
 *      fold pass of 2026-09-02 — the widest column held seven then, so eight
 *      was the floor and the one spare lane was all the slack the search got.
 *      The timeline pass of the same day narrowed the widest column to **six**,
 *      which leaves two spare lanes rather than one; the cap stayed at eight
 *      because the lane count is also what the *stage* was fitted for and
 *      moving it is a decision about the window, not about the graph.
 *   2. **A tech sits in the lane of the prerequisite whose line it continues.**
 *      Usually the first one listed, which is why `prereqs` order is display
 *      order. Iron Working continues Siegecraft's line; Militant Orders
 *      continues Castellany's.
 *   3. **A tech with two prerequisites in different lanes sits between them**,
 *      so the two connectors fan in symmetrically rather than one running flat
 *      and the other diving. Writing sits between Divination and the Calendar;
 *      The Wheel between Bronzeworking and Stonecraft.
 *   4. **A leaf goes wherever it keeps the fan even.** Raised Fields and The
 *      Saddle hand nothing on, so they are the free pieces that let the rest sit
 *      straight.
 *
 * And one prohibition that outranks a crossing: **never let a connector run flat
 * through a node that is not on the path it joins.** Two techs a lane apart
 * crossing is a line a player can follow with a finger; a line entering one card
 * and leaving the other side reads as a prerequisite that does not exist.
 *
 * What it bought in 2026-08-26: 24 connector crossings → 11, seven lanes → five,
 * and the Age I corner from 7 crossings to **1** — which `chartCrossings` and a
 * brute force over every five-lane arrangement say is the *minimum*: Age I's own
 * subgraph cannot be drawn flat, at any lane count.
 *
 * The tree pass of 2026-08-30 (fifty-three nodes where there were twenty-six)
 * re-laid the rest of the sky under the same four rules, and the honest thing to
 * say about the result is that a chart four times as dense crosses more: the
 * measured figures are in `test/ui/techChart.test.ts`, against a baseline that
 * is the same graph dealt naively into the same lanes. **Zero false chains** is
 * the claim that did not move, and it is the one that outranks a crossing. The
 * counter is here rather than in a test so that a future re-lay can be checked
 * rather than eyeballed.
 *
 * The re-cut of 2026-09-02 (design ledger Entry LVIII, `docs/tree-worksheet.md`
 * revision 3) turned the chart on its side: forty-nine nodes almost all hanging
 * off a **single** prerequisite made a tree that was wide and shallow where the
 * old one was narrow and deep — seven columns instead of twelve, the widest of
 * them holding eleven nodes. That is what put `TECH_LANE_LIMIT` at eleven.
 *
 * **The chain pass of the same day put the depth back** (the user's read of the
 * re-cut: Æra III and Æra IV "are a single vertical row — more of a tree"), and
 * it did it where the shape lives rather than in the lanes. Æra I is the
 * pre-re-cut age again, two-parent gates and all; each late age is chained
 * *inside itself* — Kingship → The Examination Hall → The Qadi's Court →
 * Castellany → Fortification is five columns of one idea — and a **cross-age**
 * parent is deliberately not enough, because every node of an age hanging off
 * the age before it puts the whole age in one column. Fifty nodes, **eleven**
 * columns, and no column holding more than seven.
 *
 * **The fold pass of the same day spent that slack the other way** (the user
 * read Æra II as five technologies on a 1456×827 window, because the other five
 * were under the bottom edge). Eleven lanes was four more than the graph needed,
 * and every one of them was height the player had to travel to. So the budget
 * came down to **eight** — seven for the widest column, one spare for the search
 * — and the whole sky was re-laid into it by the same annealer, on the same
 * three measures. What it cost is a fact worth writing down rather than hiding:
 * **ten crossings became fourteen**, against the same naive baseline of 113, and
 * the lanes read as lines *better* than before (thirty of the thirty-nine nodes
 * that can continue a parent's lane do, where eleven lanes managed twenty-nine).
 * Zero false chains did not move, and Æra I still drew at its then-proven floor
 * of one (tree revision 4 has since taken two of that corner's four gates away,
 * so the floor there is zero now — see below). A tree three lanes shorter that
 * crosses four more times is the trade Civ itself makes: long, not tall.
 *
 * **Eight lanes is shorter, and it is still taller than an 827px window.** That
 * is arithmetic about the *cards*, not about the lay: measured in Chrome at the
 * shipped metrics the stage is 681px and eight lanes of node cards are 1032 with
 * their epigrams dropped, so no arrangement of them fits — the shortest card in
 * the set is 60px and eight of those plus the closed-up gaps already overrun. The
 * chart handles the remainder the way it always has: the packer closes gaps
 * to their minimum and *reports the overrun* rather than drawing off the bottom,
 * which is the whole reason it returns `overflow`. Getting the fold out of the
 * way entirely is a card-metrics pass or a deeper tree, and both are decisions
 * somebody makes rather than something a re-lay can deliver.
 *
 * ~~**A column is roughly a price**~~ — **a column *is* the price** since the
 * timeline pass of 2026-09-02. It used to be an aspiration expressed through
 * prerequisites, with a handful of nodes a dependency dragged out of order
 * pinned as exceptions; now every cost is written from the node's own
 * `techColumn` by one tapered table (the pacing note in `tech.ts` carries the
 * formula and the twelve figures), so the reading holds exactly, in every age,
 * with no exceptions left to pin. There is still no cost term anywhere in the
 * *layout* — the arrow points the other way, from the shape to the price, which
 * is why that pass reshaped the tree before it repriced it.
 *
 * Tree revision 4, the user's own redraw (2026-09-02; this file's shape today)
 * ----------------------------------------------------------------------------
 * Every pass above was an agent re-deriving a shape from a rule. This one is a
 * chart the **user drew by hand** and ratified, and the whole of the job was to
 * transcribe it: fourteen nodes renamed with their ids kept, three ids cut
 * (`ancestorRites`, `chivalry`, `fortification`) and three added (State
 * Workforce, Raised Fields, Militant Orders), and almost every prerequisite
 * re-hung. Fifty nodes still, distributed **12 · 10 · 17 · 11** across the ages
 * where the timeline pass had 12 · 10 · 16 · 12 — Æra III is the age that grew.
 *
 * What the redraw did to the geometry, all of it measured rather than intended:
 *
 *   - **Twelve columns where there were fourteen**, populations
 *     1·4·5·2 / 4·6 / 6·5·6 / 5·3·3. The shortened chart is why the cost ladder
 *     was truncated rather than re-fitted (see `tech.ts`).
 *   - **Two columns hold fewer than three**, and both are named exceptions
 *     rather than a rule that stopped holding: column 0 is Agriculture alone and
 *     always will be, and column 3 is Writing and The Wheel — Æra I's closing
 *     pair, which is exactly what the user's own edge list produces (five nodes
 *     in column 2 fan into two gates). The pin in `test/sim/tech.test.ts` names
 *     both.
 *   - **An edge is shorter than it has ever been**: 57 of the 65 connectors span
 *     one column, four span two, and only four span three or more — Sailing →
 *     Wayfinding, Irrigation → Engineering, Iron Working → Steel and Shipwrights
 *     → The Astrolabe. Each is the spine of a line of work whose next node is
 *     genuinely an age away, and the standing rule is that thematic sensibility
 *     beats crossing-optimal nonsense.
 *
 * **Two edges are the transcriber's and are marked as such**, because the user's
 * list left exactly two pressure points open and asked for at most one move at
 * each. Geomancy's second parent is **Mathematics** rather than Horology, which
 * pulls it back one column and collapses an Æra III closer that would otherwise
 * have held one node; and Militant Orders takes **Steel** as a second parent
 * beside Castellany, which fills a closing column that would otherwise have held
 * two. Neither changes what any node hands over.
 *
 * **Adding a technology later is placement, not archaeology.** Two decisions,
 * in this order:
 *
 *   1. **Its column is chosen by its prerequisites**, because the column *is*
 *      the longest chain behind it. So pick the column the node belongs in
 *      (which also picks its price, off the table), then hang it on a parent
 *      one column to its left inside its own age. A **cross-age** parent buys
 *      no depth of its own — the banding re-bases each age — so a node that
 *      hangs only on the age before it lands in its age's *first* column, and a
 *      whole age hung that way is one column wide. That is the failure this
 *      pass exists to prevent: chain inside the age.
 *   2. **Its lane is the user's chart** (re-authored 2026-09-03): the user
 *      drew the tree by hand and the rows in `data/techs.json` are that
 *      drawing's geography, pinned in `test/ui/techChart.test.ts` (19
 *      crossings, zero false chains — the false-chain rule is still absolute).
 *      The annealer is demoted to advisor: when a NEW node needs a lane, run
 *      the search for a suggestion, then place the node where its line of work
 *      lives and re-pin the crossing count deliberately. The lanes, top to
 *      bottom:
 *
 *        · **0, the faith-and-letters line** — Husbandry, Divination, Epic
 *          Poetry, The High Temple, Rhetoric, Theology, Scholarship, The Holy
 *          Office. The drawing's top edge: omens to inquisition, unbroken.
 *        · **1, the clerks' line** — Fletching, Calendar, Writing, Chronology,
 *          Code of Laws, The Examination Hall, Daughter Cities, Geomancy,
 *          Natural Philosophy, The Astrolabe. Record-keeping widening into
 *          science.
 *        · **2, the measuring line** — Irrigation, Raised Fields, Mathematics,
 *          Horology, Machinery, Steel. Water, number, clockwork, metallurgy.
 *        · **3, the forge line** — Mining, Bronzeworking, The Wheel, Bronze
 *          Panoply, Iron Working, The Saddle, Alchemy.
 *        · **4, the works-and-war line, and the root's own** — Agriculture,
 *          Stonecraft, Siegecraft, Engineering, Militant Orders.
 *        · **5, the state's ladder** — Currency, State Workforce, Satrapies,
 *          Guildhalls, Castellany, Movable Type. Divine Right left this lane in
 *          batch TT2, and Castellany now follows Guildhalls directly.
 *        · **6, Pottery's own lane** — one node; it hands its line to
 *          Stonecraft and Sailing at once and the drawing gives it room.
 *        · **7, the sea line** — Sailing, Wayfinding, Shipwrights, Paper
 *          Money, The Golden Roads, The Counting Houses. Hull to counting
 *          house along the bottom edge, the drawing's other unbroken line.
 *
 * `techDataProblems` insists every tech has a row inside `TECH_LANE_LIMIT` and
 * that no two share a (column, row) cell, which is the whole failure mode
 * hand-authoring has — and the lanes themselves are a searched layout now
 * (crossings, false chains and lane-continuation measured, not eyeballed),
 * written into `data/techs.json` as ordinary authored rows.
 */

import techsJson from '../../data/techs.json';
import { type BuildingId, buildingDef, isBuildingId } from './buildingData';
// Type-only, and it must stay that way in both directions: `statecraftData.ts`
// imports `TechId` from here for `CardId`'s tenth class, and a *value* import
// either way would turn a type cycle into a runtime one. The same bargain
// `religionData.ts` and `beadData.ts` already keep with that file.
import type { CardEffect, OnDraftGrant } from './statecraftData';
// Type-only, and it must stay that way for `buildingData.ts`'s reason exactly:
// `beadData.ts` imports this module for nothing, but it imports `buildingData`
// for values, and a value edge from here would put three tables in one load-time
// cycle. `import type` is erased entirely.
import type { BeadGrantId } from './beadData';
import { type ProjectId, isProjectId } from './projectData';
import { type UnitTypeId, isInUnitLine, isUnitTypeId, unitDef } from './unitData';

export type TechId =
  // Æra I — The Age of Omens
  | 'agriculture'
  | 'husbandry'
  | 'fletching'
  | 'sailing'
  | 'mining'
  | 'earthenware'
  | 'theWheel'
  | 'bronzeWorking'
  | 'stonecraft'
  // Restored on 2026-09-02 (user: "keep what we had before"). It was pruned by
  // the re-cut of the same day, and this is the one id this union has ever
  // handed back — see `SCHEMA_VERSION`'s v44 entry for why a v43 log is still
  // refused rather than quietly replayed against a tree that now has it.
  | 'calendar'
  | 'divination'
  | 'letters'
  // Æra II — The Age of Heroes
  | 'wayfinding'
  | 'siegecraft'
  | 'irrigation'
  | 'kingship'
  | 'epicPoetry'
  // The corvée gangs (tree revision 4, 2026-09-02). One of the three ids the
  // user's redraw added, and the eighth node whose whole gift is a *rule*.
  | 'stateWorkforce'
  | 'theHighTemple'
  | 'theLongCount'
  | 'currency'
  | 'bronzePanoply'
  // Æra III — The Age of Empire
  | 'ironWorking'
  | 'theCataphract'
  | 'mathematics'
  | 'engineering'
  | 'artisanry'
  | 'prospecting'
  | 'philosophy'
  | 'theExaminationHall'
  | 'education'
  | 'theology'
  | 'colonialCharters'
  | 'theImperialPost'
  | 'paperMoney'
  | 'horology'
  | 'shipwrights'
  // The long road east (the user's tree pass of 2026-09-10, `docs/flags.md`
  // (uuu) mark 6). It stands in Raised Fields' slot — the same column, the same
  // lane, the same prerequisite, with Shipwrights still chaining off it — and
  // the terraces are gone with the node that taught them. The **id** is fresh
  // rather than the old one reused, because Floating Gardens were still built
  // then (they were retired on 2026-11-27) and a row called `raisedFields` that
  // unlocked a caravanserai would have been a lie the improvement table went on
  // reading.
  | 'silkRoad'
  // Æra IV — The Age of Cathedrals
  | 'feudalism'
  | 'steel'
  // The knightly orders (tree revision 4). Æra IV's addition, and the home
  // Chivalry's knight and Alhambra moved to when Chivalry was cut.
  | 'militantOrders'
  | 'machinery'
  | 'physics'
  | 'movableType'
  | 'theAstrolabe'
  | 'theSilkRoad'
  | 'banking'
  | 'theHolyOffice'
  | 'alchemy'
  | 'theSecretFire'
  | 'theShewStone'
  | 'thePanacea'
  | 'theArtOfNavigation'
  | 'aquaRegia'
  | 'automata'
  | 'multiplication'
  // The charter technologies (Scientific batch S0). Only a seat that drafted
  // the charter may research one (`TechDef.charter`). Their places are the
  // placeholders of `docs/plans/scientific-build-triage.md` until the user's
  // chart places them.
  | 'smelting'
  | 'astronomy'
  | 'recordKeeping'
  | 'ciphers'
  | 'herbals'
  | 'casting'
  | 'surveying'
  | 'cataloguing'
  | 'optics'
  | 'liturgy'
  // The Schoolmen's Charter (Devotion batch DV2), shared by Devotion and
  // Scientific. A placeholder place beside Medicine until the user's chart
  // places it, as the other charter technologies wait.
  | 'scholasticism'
  | 'papermaking'
  | 'printing'
  | 'mechanics'
  | 'gunfounding'
  | 'chemistry'
  | 'sapping'
  | 'instrumentMaking'
  | 'naphtha'
  // The charters of the deck rework of 2026-12-24, dealt by the small set only.
  | 'physicalTraining'
  | 'improvedTools'
  | 'weightsAndMeasures'
  // `fortification` is the id of a technology the tree re-cut deleted.
  | 'fortificationWorks';

// Cut by tree revision 4 (2026-09-02, the user's redraw), and named here rather
// than silently absent: `ancestorRites`, `chivalry` and `fortification`. The
// Wave-1 precedent — an id leaves the union, the schema bump refuses the logs
// that named it, and their rows were re-homed rather than lost (the great-person
// gate to The High Temple; the knight and the Alhambra to Militant Orders; the
// Great Wall to Satrapies; the bastion to nothing, `awaitsTech`, an Æra V
// candidate). `calendar` was the only id this union had handed back until
// 2026-12-24, when `fortification` returned as a charter technology that opens
// the Bastion.

/**
 * Omens, Heroes, Empire, Cathedrals. The fifth age (Magister) arrives with its
 * own content; nothing here reserves a number for it, because a `TECH_AGES`
 * entry no technology belongs to is a payoff that can never arrive
 * (`resourceData.ts` refuses one, and would be right to).
 */
export type TechAge = 1 | 2 | 3 | 4 | 5;

/**
 * Every age, in order. Written down beside the type because a *value* is what a
 * validator needs: `resourceData.ts` refuses a luxury tier gated on an age no
 * technology has, which would otherwise be a payoff that can never arrive and
 * would fail as silence rather than as an error.
 */
export const TECH_AGES: readonly TechAge[] = [1, 2, 3, 4, 5];

/**
 * **The last age the chart has** — read, never written down as a numeral.
 *
 * Æra V is designed and has no nodes (`docs/tech-tree.md`), so "the last age" is
 * the fourth today and would be the fifth the day a node belongs to one. The
 * four Æra V bead Orders are dealt from it (`OrderDef.fromAge`) and The Great
 * Enquiry counts technologies *of* it, so both halves of that promise move with
 * the chart instead of with a number somebody has to remember to change.
 */
export const LAST_TECH_AGE: TechAge = TECH_AGES[TECH_AGES.length - 1]!;

/**
 * A *verb* a technology hands an empire, as opposed to a thing it may make.
 *
 * The union is the register: an ability is a rule somewhere in the simulation
 * asking `hasAbility`, so a row here with no reader is a promise the game never
 * keeps, and a reader with no row is a rule no node hands over. `ABILITY_TECH`
 * is the inversion `pathfind.ts` and `religion.ts` both ask.
 *
 * **The five rites are abilities** (ledger Entry XXVIII), and that is the key
 * doing exactly the job it was built for: a rite is a *verb* an augur may
 * perform, it has no row in any other table, and hanging it here means the tech
 * screen shows it as a gift the way it shows embarkation. Each id is also the
 * rite's id in `data/religion.json` — one string, one name to get wrong instead
 * of two (`riteAbility`).
 */
export type AbilityId =
  | 'embark'
  | 'riteOfTheHarvest'
  | 'omenReading'
  | 'consecrationOfTheBounds'
  | 'nightWatch'
  | 'blessingOfArms'
  | 'riteOfPlenty'
  // Recasting the Omens and The Preaching stood here until the fewer-things
  // pass (2026-09-06). Their rows are withdrawn rather than deleted
  // (`RiteDef.retired`) so that `anyCardDef` still resolves the id and the
  // Compendium can say the rite was taken out rather than pretend it never
  // stood — not because an old save loads, which no save written before this
  // schema does (`loadGame` tests exact equality). The *abilities* go entirely,
  // because an ability nothing teaches is a gift on a tech card promising a
  // verb no surface offers.
  /**
   * **The great-person offer opens at all** (the tree pass of 2026-08-30).
   *
   * Renown gathers from the first turn — the buildings pay their trickle, a
   * wonder pays its lump — and until an empire keeps the rites nobody answers
   * it. Read in exactly one place, `settleRenownWindfall` (`renown.ts`), which
   * is the one seam an offer is ever opened at, so the gate is a lookup rather
   * than a clause repeated at three call sites.
   */
  | 'ancestorRites'
  /**
   * Soldiers may take to the water. Sailing's `embark` is civilians and the
   * scout; this is the next step of that same rule and is read in the same
   * place (`moveProfile`), which is why it is a second verb rather than a
   * second field on the first.
   */
  | 'militaryEmbark'
  /**
   * An army of yours that surrounds a town **starves** it: the place cannot heal
   * and loses a little health every turn (`siegeField` in `combat.ts`, and
   * nowhere else).
   *
   * The verb rather than the fight, which is the whole of the ruling (Entry
   * LVIII): attacking a city is legal from the first turn, and war before this
   * is a raid — you take a place by storming it or you do not take it. The
   * technology buys the patience.
   */
  | 'siege'
  /**
   * The **next age's glass beads are shown a turn before that age opens**. Read
   * by `beads.ts` and nowhere else.
   */
  | 'theLongCount'
  /**
   * The **deep ocean is crossable** — by a hull, and by anything embarked.
   *
   * `embark`'s widening one sea further out, and read at the same seam
   * (`tileMoveCost`, through `MoveProfile`), so the four readers of `stepCost`
   * inherit it by construction and no highlight can promise a crossing the
   * walk will not make.
   */
  | 'oceanGoing'
  /**
   * Two empires may **write a right of way** into a bargain: open borders, so
   * that soldiers cross a border the peace would otherwise close
   * (`docs/war-diplomacy.md`, section 3).
   *
   * The gate is **mutual** — both empires must hold it, which is the one
   * ability in this block that asks about somebody else's tech list as well as
   * your own — because a treaty is a document and it takes scribes on both
   * sides of the table. Read in exactly one place, `openBordersError`
   * (`diplomacy.ts`), so no rule anywhere names the technology.
   */
  | 'openBorders';

/**
 * **Who gains the verb.** `docs/tech-tree.md` prints it in its table of
 * abilities. The tech card used it for its "… may" headings until batch W1
 * (`docs/flags.md` item (lllllll)); each ability line names its own subject now.
 *
 * A closed union rather than a free string, so a typo in the JSON is a load
 * error. The words are the *bearer* as a player would name them, never a
 * `UnitCategory` or a type id.
 *
 * `empire` is the honest answer for a verb nobody carries — Chronology's faith
 * redraw of an Order draft, the deep ocean opening — and it is what stops those being
 * filed under a piece that has nothing to do with them.
 *
 * `city` identifies rites performed by a town.
 */
export type AbilityBearer =
  | 'worker'
  | 'civilian'
  | 'military'
  | 'city'
  | 'empire';

/** Every bearer word, for the load validator. Iteration order is the union's. */
export const ABILITY_BEARERS: readonly AbilityBearer[] = [
  'worker',
  'civilian',
  'military',
  'city',
  'empire',
];

/** What an ability is *called*, for the surfaces that print it. Flavour only. */
interface AbilityDef {
  name: string;
  /** The mark the star chart centres it on, like a tech's own `glyph`. */
  glyph: string;
  /**
   * Who gains it (`AbilityBearer`).
   *
   * Absent means `worker`, which is what the chop table's entries are — they
   * are abilities with no row in this block at all, so the default has to be
   * the verb a spade gains.
   */
  bearer?: AbilityBearer;
  /**
   * One short line of what it lets an empire do, as the star chart, its hover
   * card and the Compendium's technology page print it beside the name.
   *
   * Batch TT3 (`docs/flags.md` item (kkkkkkk)) gave every line on the tree one
   * form: the subject first, then what changes, with no "gain", "may", "now" or
   * full stop ("Soldiers cross coast and lakes"). A rite's line starts "Rite:"
   * ("Rite: town +10 defence"), because the heading above it names the towns
   * and not the rite. A card that grants a tree verb early (`grantsAbility`)
   * prints this line too, with its first letter made small.
   */
  summary: string;
  /**
   * **The Compendium concept page that holds this verb's rule** (batch TT3):
   * the id after `concept:`. The tree then prints the verb's name alone, as a
   * keyword to that page, and no `summary` beside it. Siege is the one row: the
   * user, 2026-11-11, *"just have it be a keyword 'siege' that's unlocked, that
   * links to a compendium entry"*. The summary still says the rule in
   * `docs/tech-tree.md`'s table of verbs.
   *
   * A string and not a checked id, because the pages are the interface's
   * (`src/ui/compendiumText.ts`) and the simulation may not import them.
   * `test/ui/techLines.test.ts` checks that each one names a real page.
   */
  concept?: string;
  /**
   * **Handed over by a card, never by a node** — the Devotion deck's two
   * card-taught rites (`grantsAbility` on a seated Order). Exempt from the
   * check that some technology hands every verb over.
   */
  byCard?: true;
}

/** What a technology hands over. Every list is optional; at least one is not. */
interface TechUnlocks {
  units?: UnitTypeId[];
  buildings?: BuildingId[];
  /**
   * Repeatable queue items (Entry XXVI). The third `unlocks` key and the same
   * shape as the other two, so a project's gate is edited where a building's
   * is and the inversion below needed one more call rather than a new idea.
   */
  projects?: ProjectId[];
  /**
   * Verbs (`AbilityId`). The fourth key, and the only one whose gift is not a
   * row in some other table: embarkation is a *rule*, so what the tree can name
   * is the rule's id and what says it out loud is `data/techs.json`'s own
   * `abilities` block. Inverted into `ABILITY_TECH` below, exactly as the three
   * above are, so "may this empire embark" is one lookup rather than a tech id
   * spelled into `pathfind.ts`.
   */
  abilities?: AbilityId[];
}

/**
 * **A line trait** (Scientific batch S1): a bonus and an ability that knowing a
 * technology gives every unit of one line. See `TechDef.traits`.
 */
export interface TechTrait {
  /** What the trait is called on the unit card and in the forecast: "Onager". */
  name: string;
  /** The line's first unit. Its members are `unitLine(line)` (`unitData.ts`). */
  line: UnitTypeId;
  /** Card effects, each naming `line` in its `class`. */
  effects: CardEffect[];
}

interface TechDef {
  name: string;
  /**
   * The single character the star chart's dial and node cards centre a tech
   * on — the same role a unit's `glyph` plays on its disc (see
   * `renderUnlocks` in `techTree.ts`). Required and hand-chosen per tech
   * rather than derived, because there is no rule that could pick one.
   */
  glyph: string;
  age: TechAge;
  /**
   * The lane this tech sits in on the star chart, hand-authored: 0 is the top
   * lane. Purely presentational — the column is derived (`techDepth`).
   */
  row: number;
  /** Beakers to complete. Age-banded; see the pacing note in `tech.ts`. */
  cost: number;
  /** Every tech that must already be researched. Order is display order. */
  prereqs: TechId[];
  /**
   * Authored right-shift of the drawn column (default 0, never negative): the
   * node sits this many columns deeper than its longest chain forces. The
   * user's chart aligns related nodes past their chain minimum — Theology
   * beside Horology, the Holy Office in the closers' column — and the shift is
   * how the drawing's alignment is data rather than a second layout engine.
   * Children inherit it through the chain, because the depth below includes it.
   */
  columnShift?: number;
  unlocks: TechUnlocks;
  /**
   * Card effects the empire holds for as long as it holds the technology —
   * `liveEffects`' **tenth** source, "the technologies you hold".
   *
   * The same vocabulary a belief, an Order, a wonder and a great person's
   * legacy are written in, read by the same evaluator (`statecraft.ts` is still
   * the only module that switches on a `CardEffect.kind`), so a node whose gift
   * is a *rule* rather than a thing is a JSON row and not a branch. For
   * example, Code of Laws' extra authority is an `authority` row, and the extra
   * worker charge on The Wheel and State Workforce is a `unitStat` row.
   *
   * A node whose ratified text needs a shape the vocabulary lacks says so in
   * `deferred` and ships the halves it can — the Statecraft rule, for the
   * fourth time.
   */
  effects?: CardEffect[];
  /**
   * **Line traits**: what knowing this technology gives one line of units
   * (Scientific batch S1, `docs/plans/scientific-themes.md` section 3). Only a
   * charter technology carries them today: the Hoplite and the Maryannu on
   * Casting, the Onager and the Repeating Crossbow on Mechanics, the Grenadier
   * on Chemistry and the Galleass on Naval Gunnery.
   *
   * A trait is a name, a line and effects. The effects are ordinary card
   * effects, read by the same evaluator as `effects` above, and each one names
   * the trait's line in its `class` (`UnitFilter.line`), so the piece keeps the
   * trait through every upgrade. `liveEffects` labels each line
   * "<technology> · <trait>", for example "Mechanics · Onager" (reading 23), so
   * the combat forecast names the trait and not only the technology.
   * `test/sim/decks/scientificTraits.test.ts` checks that every effect names
   * its trait's line.
   */
  traits?: TechTrait[];
  /**
   * **Completing this hands the empire a glass bead** — Alchemy's, the closing
   * node of the chart (Entry LVIII, the endgame; the user's ruling: *every*
   * completer, not merely the first).
   *
   * A grant bead (`BeadGrantDef`), which is the class that exists for exactly
   * this: it is once per empire rather than once in the world, so the last node
   * pays whoever reaches it whenever they reach it. Read in one place —
   * `settleResearch` (`tech.ts`), the one research-completion routine — so a
   * node finished by a turn's beakers, by star tablets or by the Great Library
   * pays the same bead by the same line.
   */
  paysBead?: BeadGrantId;
  /** A repeat keeps one known node and records each completion separately. */
  repeatCostMultiplier?: number;
  onComplete?: OnDraftGrant[];
  /** A one-time bead when an owned city reaches this population after research. */
  populationBead?: { population: number; bead: BeadGrantId };
  /** Enemy queues become public without revealing their surrounding tiles. */
  revealsCityQueues?: true;
  projectionCaptureBeads?: number;
  /**
   * **Beads for taking towns** (Aqua Regia, `docs/plans/fifth-age-2026-11-26.md`
   * section 5: "a bead for the first city that you capture, and one for each
   * rival capital").
   *
   * Two grant rows, both paid in `settleCaptureBeads` (`greatWork.ts`), which
   * `captureCity` calls for a town taken by force. A town handed over at a
   * treaty table pays nothing.
   *
   *   - `firstCity` is an ordinary grant, once for each empire, so it is paid
   *     by the first capture after the empire learns the technology.
   *   - `rivalCapital` must be `repeatable`, and it is paid once for each town
   *     that is another empire's original capital (`City.originalCapitalOf`).
   *     So each rival pays it once at most, and a capital that a rival moves
   *     after its first one falls pays nothing. The town's id is kept on the
   *     claim (`BeadClaim.cityId`), so a capital taken, lost and taken again
   *     pays once.
   */
  captureBeads?: { firstCity: BeadGrantId; rivalCapital: BeadGrantId };
  /** One-line epigram for the tech screen. Flavour only. */
  flavor?: string;
  /**
   * What this node's gift needs that the game has not built yet, in a player's
   * words. Printed as an honest caveat, exactly as a card's is.
   */
  deferred?: string[];
  /**
   * What the node's rules mean, in plain words — the Compendium's prose
   * paragraph beneath the rules.
   *
   * **Not the face**, since batch L1 (`docs/audit/legibility.md` §2, reversing
   * half of the 2026-09-03 ruling): a note is hard-rule-7 prose with no numbers
   * in it, and *"every city joined to your capital pays one more gold"* is
   * exactly the sentence a player wanted a rule instead of. The star chart
   * prints the generated clauses; this stands under them in the book, where
   * there is room for the reason as well as the figure.
   */
  note?: string;
  /**
   * **Only a charter opens this technology for research** (Scientific batch
   * S0, `docs/plans/scientific-build-triage.md`).
   *
   * A charter row is not on the sky. It has one ordinary parent and sits one
   * column right of it, inside its own age's columns (reading 19), so its
   * column still sets its price. Its `row` is a lane on the charter shelf, not
   * a lane of the sky. The layout, the age bands, the column count and the
   * lane limit leave it out (`TECH_IDS` holds only the sky's rows).
   *
   * The marker is a copy of a fact the card rows already state
   * (`charteredTechIds` in `statecraftData.ts` reads every charter's
   * `unlocks.tech`). It is here so this file can tell the two kinds of row
   * apart and stay a leaf. `test/sim/charterTechs.test.ts` checks that the
   * marked rows are exactly the ones the charters name.
   */
  charter?: true;
  /**
   * What this node's rule is **called**, where the tech's own name is the wrong
   * word for it (batch L1, §2).
   *
   * A node whose rules run past the star chart's bar prints one named rule — a
   * keyword ref into the Compendium's Rules shelf — and the name is the
   * technology's unless a row says otherwise. Optional, and no row carries one
   * today: it is here so that a node whose *rule* has a name of its own in the
   * fiction ("The King's Road" on a technology called something else) can say
   * so without the describer growing a table of exceptions.
   */
  ruleName?: string;
}

interface TechData {
  techs: Record<TechId, TechDef>;
  /**
   * What each verb is called. A sibling block rather than a row inside `techs`
   * for `improvements.json`'s `chop` reason: an ability is not the same *shape*
   * as a technology — it has no cost, no prereqs and no place on the chart — and
   * filing it as one would have meant four fields nobody could fill in.
   */
  abilities: Record<AbilityId, AbilityDef>;
}

const TECH_DATA: TechData = techsJson as TechData;

/**
 * Every technology row, the charter rows included, in file order.
 *
 * Use this where a question is about any row at all: the unlock tables, the
 * integrity check, the research list and the order of a research plan. Use
 * `TECH_IDS` where the question is about the tree a player sees.
 */
export const ALL_TECH_IDS = Object.keys(TECH_DATA.techs) as TechId[];

const TECH_ROSTER_INDEX = new Map(ALL_TECH_IDS.map((id, index) => [id, index]));

/** Research paths use roster order to break ties between technologies at the same depth. */
export function compareResearchOrder(a: TechId, b: TechId): number {
  return techDepth(a) - techDepth(b) || TECH_ROSTER_INDEX.get(a)! - TECH_ROSTER_INDEX.get(b)!;
}

/**
 * **The sky**: every ordinary technology, in file order, which is the order the
 * star chart lays them out.
 *
 * The charter rows are left out (Scientific batch S0, reading 19). They are not
 * part of the tree every empire climbs: only a seat that drafted the charter
 * may research one, and the chart will draw them on a shelf of their own
 * (batch S10). So the layout, the column count, the age bands, the
 * Compendium's tech shelf and every "the whole tree" reading keep meaning the
 * fifty ordinary rows. `ALL_TECH_IDS` is every row; `CHARTER_TECH_IDS` is the
 * charter rows alone.
 */
export const TECH_IDS = ALL_TECH_IDS.filter((id) => TECH_DATA.techs[id].charter !== true);

/** The charter technologies, in file order. See `TechDef.charter`. */
export const CHARTER_TECH_IDS = ALL_TECH_IDS.filter((id) => TECH_DATA.techs[id].charter === true);

export function techDef(id: TechId): TechDef {
  return TECH_DATA.techs[id];
}

/**
 * Runtime guard. A tech id arrives in a `chooseResearch` command, i.e. from a
 * save file or (eventually) a socket, so it may be any string at all.
 */
export function isTechId(value: unknown): value is TechId {
  return (
    typeof value === 'string' && Object.prototype.hasOwnProperty.call(TECH_DATA.techs, value)
  );
}

/** Is this a charter technology? See `TechDef.charter`. */
export function isCharterTech(id: TechId): boolean {
  return techDef(id).charter === true;
}

/** One line trait that reaches a unit type, with the technology that gives it. */
interface TraitReach {
  tech: TechId;
  trait: TechTrait;
}

/**
 * **The line traits a unit type holds under these technologies** (Scientific
 * batch S1), in the order the technologies are listed and then in row order.
 *
 * A pure reading of the rows: a trait reaches a type when the list holds the
 * technology and the type is a member of the trait's line. `unitTraits`
 * (`tech.ts`) asks it with an owner's `techsResearched`, and `researchSince`
 * asks it twice, once with the technologies of the snapshot, to find the
 * traits a piece gained.
 */
export function traitsReaching(techs: readonly TechId[], type: UnitTypeId): TraitReach[] {
  const reach: TraitReach[] = [];
  for (const tech of techs) {
    if (!isTechId(tech)) continue;
    for (const trait of techDef(tech).traits ?? []) {
      if (isInUnitLine(type, trait.line)) reach.push({ tech, trait });
    }
  }
  return reach;
}

// --- the inverted table -----------------------------------------------------

function invert<T extends string>(pick: (unlocks: TechUnlocks) => T[] | undefined): Map<T, TechId> {
  const index = new Map<T, TechId>();
  // Every row, the charter rows too: a charter technology may open a building
  // that only its holder can build (batch S4), and the gate asks this table.
  for (const id of ALL_TECH_IDS) {
    for (const unlocked of pick(techDef(id).unlocks) ?? []) {
      // First writer wins, and `techDataProblems` reports a second one: two
      // techs unlocking the same thing is a data bug, not a feature.
      if (!index.has(unlocked)) index.set(unlocked, id);
    }
  }
  return index;
}

/** Which tech enables each unit type. Absent means "buildable from turn one". */
export const UNIT_UNLOCK_TECH: ReadonlyMap<UnitTypeId, TechId> = invert(
  (unlocks) => unlocks.units,
);

/** Which tech enables each building. Absent means "buildable from turn one". */
export const BUILDING_UNLOCK_TECH: ReadonlyMap<BuildingId, TechId> = invert(
  (unlocks) => unlocks.buildings,
);

/** The age of the technology that unlocks a building, if it has one. */
export function buildingTechAge(id: BuildingId): TechAge | undefined {
  const tech = BUILDING_UNLOCK_TECH.get(id) ?? buildingDef(id).cardTech;
  return tech === undefined ? undefined : techDef(tech).age;
}

/** A building belongs to the age of the technology that unlocks it. */
export function buildingMatchesAge(id: BuildingId, ownerAge: number, filter: 'newestAge' | 'earlierAges'): boolean {
  const age = buildingTechAge(id);
  return age !== undefined && (filter === 'newestAge' ? age === ownerAge : age < ownerAge);
}

/**
 * Which tech enables each project. Absent would mean "from turn one", and
 * deliberately no row is: a conversion available on turn one is a capital that
 * never has to choose what to do with its hammers.
 */
export const PROJECT_UNLOCK_TECH: ReadonlyMap<ProjectId, TechId> = invert(
  (unlocks) => unlocks.projects,
);

/**
 * What a technology hands over **that still exists** — the unlock lists with
 * every retired unit and building row left out.
 *
 * Display only the available gifts. The underlying data no longer names
 * removed units or buildings. Keep the disabled-row filter for temporary
 * catalog edits, so the tree does not advertise an unavailable item.
 *
 * **A building or unit that the node's own rules open early comes last on the
 * list** (batch TT3, `docs/flags.md` item (kkkkkkk)). Such a node uses an
 * `unlocksBuilding` effect, because the tree's unlock lists give each building
 * one node. No node does this today: Surveying opened the Aqueduct this way
 * until 2026-12-24. To a player it is still a building the node unlocks, so the face, the
 * hover card and the Compendium print it as one, at its price, and not as a
 * rule. `techUnlockEffects` says which effects count.
 */
export function liveUnlocks(id: TechId): {
  units: UnitTypeId[];
  buildings: BuildingId[];
  projects: ProjectId[];
} {
  const { units = [], buildings = [], projects = [] } = techDef(id).unlocks;
  const early = techUnlockEffects(id);
  const earlyUnits = early.flatMap((effect) => (effect.kind === 'unlocksUnit' ? [effect.unit] : []));
  const earlyBuildings = early.flatMap((effect) =>
    effect.kind === 'unlocksBuilding' ? [effect.building] : [],
  );
  return {
    units: [...units, ...earlyUnits.filter((unit) => !units.includes(unit))].filter(
      (unit) => unitDef(unit).retired !== true,
    ),
    buildings: [
      ...buildings,
      ...earlyBuildings.filter((building) => !buildings.includes(building)),
    ].filter((building) => buildingDef(building).retired !== true),
    projects: [...projects],
  };
}

/** A node's effect that opens a building or a unit for every town of the empire. */
type TechUnlockEffect = Extract<CardEffect, { kind: 'unlocksBuilding' | 'unlocksUnit' }>;

/**
 * The node's effects that are **unlocks** rather than rules: an `unlocksBuilding`
 * or `unlocksUnit` effect that names no towns (batch TT3). `liveUnlocks` lists
 * what they open, and `techRuleEffects` leaves them out, so the tree prints the
 * thing once, as an unlock.
 *
 * An effect with a `scope` stays a rule, because it opens the row in some towns
 * only, and an ordinary unlock line could not say which.
 */
export function techUnlockEffects(id: TechId): TechUnlockEffect[] {
  return (techDef(id).effects ?? []).filter(
    (effect): effect is TechUnlockEffect =>
      (effect.kind === 'unlocksBuilding' && effect.scope === undefined) || effect.kind === 'unlocksUnit',
  );
}

/**
 * The node's own **rules**: its effects, less the unlocks (`techUnlockEffects`).
 * These are what the tree prints as rule lines (`techGifts`' `techEffect` gift,
 * `describeTechRules`). The evaluator still reads every effect on the row
 * (`liveEffects`' tenth source): this is a reading for the printed surfaces.
 */
export function techRuleEffects(id: TechId): CardEffect[] {
  const unlocks: readonly CardEffect[] = techUnlockEffects(id);
  return (techDef(id).effects ?? []).filter((effect) => !unlocks.includes(effect));
}

/**
 * Which tech hands over each verb. **The** register for "may this empire do
 * that", and the reason no rule in the simulation names a technology by hand:
 * `hasAbility` (`tech.ts`) is one lookup here plus one `hasTech`, so moving
 * embarkation to a different node is one line of `data/techs.json`.
 *
 * Every `AbilityId` has a row — an ability no node hands over is a rule that can
 * never fire — and `techDataProblems` says so rather than leaving it as silence.
 */
export const ABILITY_TECH: ReadonlyMap<AbilityId, TechId> = invert(
  (unlocks) => unlocks.abilities,
);

/** Every ability id, in the order the table lists them. Iteration order. */
export const ABILITY_IDS = Object.keys(TECH_DATA.abilities) as AbilityId[];

export function abilityDef(id: AbilityId): AbilityDef {
  return TECH_DATA.abilities[id];
}

/**
 * Is this one of the verbs the abilities block names? `isTechId`'s sibling.
 *
 * It exists because a `TechGift` of kind `ability` carries **two tables' ids**:
 * a clearing's is a `FeatureId` and has no row here at all (see `techGifts`),
 * so a surface asking a gift what its row says has to ask this first.
 */
export function isAbilityId(value: unknown): value is AbilityId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(TECH_DATA.abilities, value)
  );
}

/**
 * Does an empire holding these technologies have this verb?
 *
 * **The** rule, and it takes the tech *list* rather than a `GameState` for
 * exactly `resourceIsVisibleTo`'s reason: the only question is "is the gate in
 * hand", and a signature that needed the whole world would drag this table into
 * a cycle with the modules that read it — `pathfind.ts` is downstream of
 * `cities.ts`, which is downstream of `tech.ts`, so the movement evaluator
 * cannot ask a research module anything. `hasAbility` (`tech.ts`) is the
 * state-flavoured wrapper for everyone who is not in that bind.
 */
export function techsGrant(techs: readonly TechId[], ability: AbilityId): boolean {
  const gate = ABILITY_TECH.get(ability);
  return gate !== undefined && techs.includes(gate);
}

// --- the chart's geometry ---------------------------------------------------

/**
 * Longest-prerequisite-chain depth, one entry per tech, relaxed rather than
 * recursed.
 *
 * A depth-first walk would be shorter to write and would stack-overflow on a
 * cyclic file instead of reporting it; this peels the same way `cyclicTechs`
 * does — every pass lifts each tech to one past its deepest prerequisite, and a
 * DAG settles in at most one pass per tech. The bound is therefore also the
 * cycle guard: a cyclic file stops climbing and gets caught by
 * `techDataProblems`, which is the file that is *allowed* to complain.
 */
function computeDepths(): Map<TechId, number> {
  // Every row, so a charter row's depth is one past its parent's and a
  // research plan that ends on one still sorts it after its parent
  // (`researchExpansion`). No ordinary row may name a charter row as a
  // prerequisite (`techDataProblems`), so the sky's depths do not move.
  const depth = new Map<TechId, number>(ALL_TECH_IDS.map((id) => [id, 0]));
  for (let pass = 0; pass < ALL_TECH_IDS.length; pass++) {
    let changed = false;
    for (const id of ALL_TECH_IDS) {
      let want = 0;
      for (const prereq of techDef(id).prereqs) {
        if (!isTechId(prereq)) continue;
        want = Math.max(want, (depth.get(prereq) ?? 0) + 1);
      }
      want += techDef(id).columnShift ?? 0;
      if (want === depth.get(id)) continue;
      depth.set(id, want);
      changed = true;
    }
    if (!changed) break;
  }
  return depth;
}

let depths: Map<TechId, number> | null = null;

/**
 * The chart column a tech belongs in: the length of the longest chain of
 * prerequisites behind it. Roots are 0.
 *
 * This is the one guarantee the drawing code leans on — a prerequisite is
 * always in a strictly earlier column than the tech that needs it — so every
 * connector runs left to right and no edge ever doubles back on itself.
 */
export function techDepth(id: TechId): number {
  depths ??= computeDepths();
  return depths.get(id) ?? 0;
}

/**
 * The column a node is *drawn* in: its dependency depth, re-based so the ages
 * occupy disjoint column ranges (each age's first column follows the previous
 * age's last). `techDepth` alone let the ages overlap — Æra II ran depths 2–5
 * while Æra I ended at 3 — and `techAgeBands`, which labels whole columns,
 * then filed half an age under its neighbours' banners (the user counted five
 * technologies in Æra II on a chart that holds ten). Banding keeps every edge
 * pointing strictly rightward across an age seam even when the raw depths tie,
 * because a child age's first column always follows its parent age's last.
 */
export function techColumn(id: TechId): number {
  const def = techDef(id);
  // **A charter row sits one column right of its one parent** (reading 19).
  // It is said directly rather than through the age bands, because the bands
  // are the sky's and a charter row is not in them. `techDataProblems` checks
  // that the column falls inside the row's own age.
  if (def.charter === true) {
    const parent = def.prereqs[0];
    // A parent that is itself a charter row is a data fault the check reports.
    // It reads as column 0 here, so a loop of two such rows cannot recurse.
    return parent !== undefined && isTechId(parent) && techDef(parent).charter !== true
      ? techColumn(parent) + 1
      : 0;
  }
  ageColumnStarts ??= computeAgeColumnStarts();
  return ageColumnStarts.starts.get(def.age)! + (techDepth(id) - ageColumnStarts.minDepth.get(def.age)!);
}

let ageColumnStarts: { starts: Map<TechAge, number>; minDepth: Map<TechAge, number> } | null = null;

function computeAgeColumnStarts(): { starts: Map<TechAge, number>; minDepth: Map<TechAge, number> } {
  const minDepth = new Map<TechAge, number>();
  const maxDepth = new Map<TechAge, number>();
  for (const id of TECH_IDS) {
    const { age } = techDef(id);
    const depth = techDepth(id);
    minDepth.set(age, Math.min(minDepth.get(age) ?? Infinity, depth));
    maxDepth.set(age, Math.max(maxDepth.get(age) ?? -Infinity, depth));
  }
  const starts = new Map<TechAge, number>();
  let next = 0;
  for (const age of TECH_AGES) {
    if (!minDepth.has(age)) continue;
    starts.set(age, next);
    next += maxDepth.get(age)! - minDepth.get(age)! + 1;
  }
  return { starts, minDepth };
}

/** How many columns the chart is wide. */
export function techColumnCount(): number {
  return TECH_IDS.reduce((widest, id) => Math.max(widest, techColumn(id) + 1), 0);
}

/** How many lanes the chart is deep, from the authored rows. */
export function techRowCount(): number {
  return TECH_IDS.reduce((deepest, id) => Math.max(deepest, techDef(id).row + 1), 0);
}

/**
 * How many lanes the sky is allowed to be: rows `0 … TECH_LANE_LIMIT - 1`.
 *
 * **Eight** since the fold pass of 2026-09-02, and it is a *height* budget
 * rather than a taste. Eleven lanes was slack the search was free to spend, and
 * the user's report is what it cost: on a 1456×827 window Æra II read as five
 * technologies, because the other five were below the fold with the lanes
 * already closed to `LANE_GAP_MIN`. So the budget was cut to what the graph
 * actually needs plus one — the widest column held seven — and the sky is long
 * rather than tall, which is the proportion Civ's own tree is drawn in.
 *
 * Eight was a floor the graph set, not a preference: two techs in one column may
 * not share a lane, so a chart of seven lanes could not draw the widest column
 * at all. **The timeline pass of 2026-09-02 took the widest column down to six**
 * — no column of the reshaped tree holds more than that — so the floor is now
 * six and eight is two lanes of slack for the search. It stayed at eight
 * deliberately: the lane budget is what the stage was measured against, and
 * spending the slack on a shorter sky is a fit decision somebody makes with a
 * window open, not a side effect of a re-shaping.
 *
 * A ninth lane is not forbidden by arithmetic — `techDataProblems` is what
 * forbids it, so that adding one is a decision somebody makes rather than a row
 * somebody types.
 */
export const TECH_LANE_LIMIT = 8;

/** Where a node sits on the chart: its dependency column and its lane. */
export interface ChartCell {
  column: number;
  row: number;
}

/**
 * A chart to count crossings in — the cells, and the connectors between them.
 *
 * Deliberately keyed by plain `string` rather than `TechId`: the point of a
 * layout metric is to compare the layout in the file against ones that are not
 * in the file (the arrangement before a re-lay, a hand-drawn candidate, a
 * deliberately terrible one), and a test cannot build those out of ids the type
 * only admits after they have been shipped.
 */
export interface ChartLayout {
  cells: ReadonlyMap<string, ChartCell>;
  /** One entry per prerequisite edge, prerequisite first. */
  edges: readonly (readonly [string, string])[];
}

/** The chart as `data/techs.json` currently lays it out, or a slice of it. */
export function techChartLayout(includes?: (id: TechId) => boolean): ChartLayout {
  const shown = TECH_IDS.filter((id) => includes?.(id) ?? true);
  const inside = new Set<TechId>(shown);
  const cells = new Map<string, ChartCell>(
    // `techColumn`, not `techDepth`: the metric has to measure the chart that
    // is *drawn*. Since the age banding landed, the two disagree — Æra II runs
    // depths 3–5 where Æra I ends at 3 — so a depth-keyed layout would count
    // crossings between two nodes the chart draws a column apart, and miss the
    // ones it draws on top of each other.
    shown.map((id) => [id, { column: techColumn(id), row: techDef(id).row }]),
  );
  const edges: [string, string][] = [];
  // Iterated over `shown` rather than the map, so the edge list is file order
  // and two runs of this function are byte-identical.
  for (const id of shown) {
    for (const prereq of techDef(id).prereqs) {
      if (inside.has(prereq)) edges.push([prereq, id]);
    }
  }
  return { cells, edges };
}

/** Which side of the line `a`→`b` the point `c` falls on. Zero is *on* it. */
function side(a: ChartCell, b: ChartCell, c: ChartCell): number {
  return (b.column - a.column) * (c.row - a.row) - (b.row - a.row) * (c.column - a.column);
}

/**
 * How many pairs of connectors cross, treating each connector as the straight
 * segment between the two cells it joins.
 *
 * Straight, though the chart draws cubics: the curve is a bezier with horizontal
 * handles between the same two endpoints, so it stays inside the same corridor
 * and crosses the same neighbours — a metric that modelled the curve exactly
 * would answer a different question every time the handle cap was tuned.
 *
 * Only *proper* crossings count: two connectors out of one node, or into one
 * node, meet at that node and are a fan rather than a tangle, so any pair
 * sharing an endpoint is skipped. Everything else is the standard orientation
 * test, which is exact here because every coordinate is a small integer.
 */
export function chartCrossings(layout: ChartLayout): number {
  const at = (id: string): ChartCell | undefined => layout.cells.get(id);
  let crossings = 0;
  for (let i = 0; i < layout.edges.length; i++) {
    const [a1, b1] = layout.edges[i];
    const p1 = at(a1);
    const p2 = at(b1);
    if (!p1 || !p2) continue;
    for (let j = i + 1; j < layout.edges.length; j++) {
      const [a2, b2] = layout.edges[j];
      if (a1 === a2 || a1 === b2 || b1 === a2 || b1 === b2) continue;
      const p3 = at(a2);
      const p4 = at(b2);
      if (!p3 || !p4) continue;
      const d1 = side(p3, p4, p1);
      const d2 = side(p3, p4, p2);
      const d3 = side(p1, p2, p3);
      const d4 = side(p1, p2, p4);
      const straddles =
        ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
      if (straddles) crossings++;
    }
  }
  return crossings;
}

/**
 * Connectors that run flat through a node they have nothing to do with — the
 * one layout fault the lane principle ranks above a crossing, because it draws
 * a prerequisite that does not exist.
 *
 * A pass *is* allowed when the node in the way is genuinely on a path between
 * the two ends: Philosophy → Education runs through Theology, and Philosophy →
 * Drama → Theology → Education is a real chain, so the line reads as the truth.
 * Only flat connectors are examined; a diagonal that clips a card disappears
 * under it and comes out somewhere the eye does not follow.
 */
export function chartFalseChains(layout: ChartLayout): string[] {
  const found: string[] = [];
  const ancestors = new Map<string, Set<string>>();
  const behind = (id: string): Set<string> => {
    const known = ancestors.get(id);
    if (known) return known;
    const all = new Set<string>();
    ancestors.set(id, all);
    for (const [from, to] of layout.edges) {
      if (to !== id) continue;
      all.add(from);
      for (const older of behind(from)) all.add(older);
    }
    return all;
  };

  for (const [from, to] of layout.edges) {
    const start = layout.cells.get(from);
    const end = layout.cells.get(to);
    if (!start || !end || start.row !== end.row) continue;
    const low = Math.min(start.column, end.column);
    const high = Math.max(start.column, end.column);
    for (const [id, cell] of layout.cells) {
      if (id === from || id === to) continue;
      if (cell.row !== start.row || cell.column <= low || cell.column >= high) continue;
      if (behind(id).has(from) && behind(to).has(id)) continue;
      found.push(`${from} → ${to} runs through ${id}`);
    }
  }
  return found;
}

/**
 * The cost of the cheapest technology of an age that has a prerequisite: the
 * first technology an empire can buy there. The root is left out because its
 * price is nominal and never paid, and a charter technology because its column
 * price is not what an empire pays. An age with no such row reads the age
 * before it. A ruin's science reads this (`discoveries.ts`).
 */
export function firstTechCostOfAge(age: number): number {
  for (let at = Math.max(1, Math.floor(age)); at >= 1; at--) {
    let cheapest = Infinity;
    for (const id of TECH_IDS) {
      const def = techDef(id);
      if (def.age !== at || def.charter === true || def.prereqs.length === 0) continue;
      if (def.repeatCostMultiplier !== undefined) continue;
      cheapest = Math.min(cheapest, def.cost);
    }
    if (cheapest !== Infinity) return cheapest;
  }
  return 0;
}

/**
 * The age an empire holding these technologies has *reached*: the highest age
 * any of them belongs to.
 *
 * **The** age derivation, and there is deliberately only one. An age was pure
 * chart furniture until Milestone 10 — `techAgeBands` paints numerals behind
 * columns — and authority capacity needs the same fact about a *player*, so it
 * is written here, over the list of technologies, rather than a second time
 * beside the meter. Its one caller is `agesAdvanced` (`meters.ts`), which counts
 * *advances* (`age − 1`) because Entry I prices the advance and not the age
 * every game begins standing in; anything else that ever needs a player's age
 * asks this, with `Player.techsResearched`.
 *
 * The highest rather than the deepest: a player who has skipped ahead into a
 * Classical node has reached the Classical age whatever else they left behind,
 * which is the reading a player would give it looking at their own tree. Ages
 * therefore only ever climb — `techsResearched` is append-only, and the tech
 * table forbids a prerequisite from a later age than its dependent.
 */
export function highestAge(techs: readonly TechId[]): TechAge {
  const held = HIGHEST_AGES.get(techs);
  if (held !== undefined && held.length === techs.length) return held.age;
  let highest: TechAge = 1;
  for (const id of techs) {
    if (!isTechId(id)) continue;
    const { age, charter } = techDef(id);
    // **A charter technology does not move an empire's age** (Scientific batch
    // S0, reading 1). Gunfounding learned early would otherwise move the
    // seat's age, the world clock and the age-entry bead, all off a path no
    // other empire may take.
    if (charter === true) continue;
    if (age > highest) highest = age;
  }
  HIGHEST_AGES.set(techs, { length: techs.length, age: highest });
  return highest;
}

/**
 * The answer for each list of technologies, because a luxury's every line asks it and
 * each ask walked the whole list. It lasts as long as the array does, and the length
 * is checked because a list only ever grows, so a list of the same length is the same
 * list. Only overwriting an entry in place would make it wrong, and nothing does.
 */
const HIGHEST_AGES = new WeakMap<readonly TechId[], { length: number; age: TechAge }>();

/**
 * An age as its numeral — `1` → `"I"`, `4` → `"IV"`.
 *
 * Written here, beside `TechAge`, because four ledger lines in `src/sim/` quote
 * an era in words (`explainUnitCost`'s band, `explainAuthority`'s advance, a
 * windfall rider's era note, a luxury tier's `ageLabel`) and all four spelled it
 * `'I'.repeat(age)` — which was exactly right for three ages and prints
 * **IIII** for the fourth. One derivation, so a fifth age is one table entry and
 * not four bugs. The interface has its own (`eraWord` in `figures.ts`) because
 * it prefixes the word *Æra*; the two agree by construction on the numeral.
 */
const ROMAN: readonly (readonly [number, string])[] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export function eraNumeral(age: number): string {
  let left = Math.max(1, Math.round(age));
  let out = '';
  for (const [value, mark] of ROMAN) {
    while (left >= value) {
      out += mark;
      left -= value;
    }
  }
  return out;
}

/** A run of columns painted with one age's numeral. `to` is inclusive. */
export interface TechAgeBand {
  age: TechAge;
  from: number;
  to: number;
}

/**
 * The columns each age owns, as contiguous runs.
 *
 * Ages and depths disagree at the seams — The Wheel is Ancient but sits as deep
 * as three Classical techs — so a band cannot simply be "the columns this age's
 * techs occupy" without overlapping its neighbours. Each column instead takes
 * the age *most* of its techs belong to (ties to the earlier age, so a seam
 * column stays with the age it grew out of), the result is forced to never run
 * backwards, and equal neighbours merge. The bands that come out are therefore
 * always contiguous, in order, and cover every column exactly once — which is
 * what lets the chart paint them as background regions.
 */
export function techAgeBands(): TechAgeBand[] {
  // Exact by construction since the column banding: every age owns a disjoint
  // run of columns, so a band is simply the min and max column its techs hold —
  // no more majority vote over a shared column, which is what once filed half
  // of Æra II under its neighbours' banners.
  const bands: TechAgeBand[] = [];
  for (const age of TECH_AGES) {
    let from = Infinity;
    let to = -Infinity;
    for (const id of TECH_IDS) {
      if (techDef(id).age !== age) continue;
      const column = techColumn(id);
      from = Math.min(from, column);
      to = Math.max(to, column);
    }
    if (from <= to) bands.push({ age, from, to });
  }
  return bands;
}

// --- integrity --------------------------------------------------------------

/**
 * Every way `data/techs.json` can be wrong, as human-readable lines. Empty means
 * consistent.
 *
 * The sibling of `manifestProblems` in `src/render/spriteManifest.ts`, and here
 * for the same reason: a tree with a cycle, a dangling prerequisite or an unlock
 * naming a unit that does not exist is a data mistake that would otherwise
 * surface as a tech nobody can research, ten turns into somebody's game.
 */
export function techDataProblems(): string[] {
  const problems: string[] = [];

  for (const id of ALL_TECH_IDS) {
    const def = techDef(id);
    if (!TECH_AGES.includes(def.age)) {
      problems.push(
        `tech "${id}" has age ${String(def.age)}, which is not one of ${TECH_AGES.join(', ')}`,
      );
    }
    if (!(def.cost > 0)) problems.push(`tech "${id}" costs ${String(def.cost)} beakers`);
    // The dial and the node card both centre on this character; a tech
    // without one would draw an empty circle where the glyph belongs.
    if (typeof def.glyph !== 'string' || def.glyph.length === 0) {
      problems.push(`tech "${id}" has no glyph`);
    }
    // The chart cannot place a tech without a lane, and two techs in one cell
    // would draw one on top of the other — both are silent on screen, so they
    // are loud here.
    if (!Number.isInteger(def.row) || def.row < 0) {
      problems.push(`tech "${id}" has row ${String(def.row)}, which is not a lane number`);
    } else if (def.row >= TECH_LANE_LIMIT && def.charter !== true) {
      // The sky's height budget. A charter row's lane is a lane of the
      // charter shelf, which this budget does not cover (reading 19).
      // The height budget, enforced where the rest of the file's hand-authoring
      // faults are. See `TECH_LANE_LIMIT`: a sixth lane is a decision, not a
      // typo, and this is where somebody has to come and make it.
      problems.push(
        `tech "${id}" sits in lane ${def.row}, past the ${TECH_LANE_LIMIT}-lane chart (0…${TECH_LANE_LIMIT - 1})`,
      );
    }

    for (const prereq of def.prereqs) {
      if (!isTechId(prereq)) {
        problems.push(`tech "${id}" requires "${prereq}", which is not a tech`);
        continue;
      }
      if (techDef(prereq).age > def.age) {
        problems.push(`tech "${id}" (age ${def.age}) requires a tech from age ${techDef(prereq).age}`);
      }
      // No row may stand behind a charter row. An ordinary node behind one
      // would be a node only the charter's holder could ever reach, and no
      // card may depend on a charter technology (ruling (qqqqqq) 11).
      if (techDef(prereq).charter === true) {
        problems.push(`tech "${id}" requires the charter technology "${prereq}"`);
      }
    }
    if (def.charter === true) problems.push(...charterPlacementProblems(id));
    // A trait names its line by the line's first unit (Scientific batch S1).
    // A misspelt id would be a trait that reaches no piece, which is silent on
    // screen, so it is reported here.
    for (const trait of def.traits ?? []) {
      if (!isUnitTypeId(trait.line)) {
        problems.push(`tech "${id}" gives the trait "${trait.name}" to "${trait.line}", which is not a unit`);
      }
    }

    // Whether a node hands over *anything* is `unlockDataProblems`'s question
    // now: three other tables gate on a technology and none of them is visible
    // from here. See the docblock.
    const units = def.unlocks.units ?? [];
    const buildings = def.unlocks.buildings ?? [];
    for (const unit of units) {
      if (!isUnitTypeId(unit)) problems.push(`tech "${id}" unlocks unit "${unit}", which does not exist`);
      else if (UNIT_UNLOCK_TECH.get(unit) !== id) {
        problems.push(`unit "${unit}" is unlocked by both "${UNIT_UNLOCK_TECH.get(unit)}" and "${id}"`);
      }
    }
    for (const building of buildings) {
      if (!isBuildingId(building)) {
        problems.push(`tech "${id}" unlocks building "${building}", which does not exist`);
      } else if (BUILDING_UNLOCK_TECH.get(building) !== id) {
        problems.push(
          `building "${building}" is unlocked by both "${BUILDING_UNLOCK_TECH.get(building)}" and "${id}"`,
        );
      }
    }
    for (const project of def.unlocks.projects ?? []) {
      if (!isProjectId(project)) {
        problems.push(`tech "${id}" unlocks project "${project}", which does not exist`);
      } else if (PROJECT_UNLOCK_TECH.get(project) !== id) {
        problems.push(
          `project "${project}" is unlocked by both "${PROJECT_UNLOCK_TECH.get(project)}" and "${id}"`,
        );
      }
    }
    for (const ability of def.unlocks.abilities ?? []) {
      if (!Object.prototype.hasOwnProperty.call(TECH_DATA.abilities, ability)) {
        problems.push(`tech "${id}" unlocks ability "${ability}", which the table does not name`);
      } else if (ABILITY_TECH.get(ability) !== id) {
        problems.push(
          `ability "${ability}" is unlocked by both "${ABILITY_TECH.get(ability)}" and "${id}"`,
        );
      }
    }
  }

  // An ability nothing hands over is a rule that can never fire, which is
  // exactly the quiet-nothing the rest of this function refuses.
  for (const ability of ABILITY_IDS) {
    if (!ABILITY_TECH.has(ability) && abilityDef(ability).byCard !== true) {
      problems.push(`ability "${ability}" is handed over by no technology`);
    }
    const def = abilityDef(ability);
    if (typeof def.glyph !== 'string' || def.glyph.length === 0) {
      problems.push(`ability "${ability}" has no glyph`);
    }
    // A bearer word nobody can read is a heading that silently falls back to the
    // spade — which is exactly the mislabelling the field was added to fix.
    if (def.bearer !== undefined && !ABILITY_BEARERS.includes(def.bearer)) {
      problems.push(`ability "${ability}" is borne by unknown "${String(def.bearer)}"`);
    }
  }

  for (const id of cyclicTechs()) problems.push(`tech "${id}" is part of a prerequisite cycle`);

  // The sky and the charter shelf are two fields, each with its own lanes, so
  // a cell is checked against the rows of its own field only.
  for (const field of [TECH_IDS, CHARTER_TECH_IDS]) {
    const occupied = new Map<string, TechId>();
    for (const id of field) {
      // The *drawn* cell (`techColumn`), for `techChartLayout`'s reason: two
      // techs at one depth in different ages sit in different columns and do not
      // collide, and two at different depths in one column would.
      const cell = `${techColumn(id)},${techDef(id).row}`;
      const sitting = occupied.get(cell);
      if (sitting !== undefined) {
        problems.push(`techs "${sitting}" and "${id}" both sit at chart cell (${cell})`);
        continue;
      }
      occupied.set(cell, id);
    }
  }
  return problems;
}

/**
 * **Where a charter row may stand** (Scientific batch S0, reading 19): one
 * ordinary parent, one column right of it, and inside its own age's columns.
 *
 * The rule is what keeps "a column is a price" true for a row the sky does not
 * draw. Its column is its parent's plus one (`techColumn`), so its `cost` is
 * pinned to that column's price like any other row's, and the premium is a
 * line of the price list rather than a second figure on the row
 * (`explainTechCost`, reading 13). Staying inside its own age keeps the age
 * bands honest: a charter row never sits under another age's banner.
 */
function charterPlacementProblems(id: TechId): string[] {
  const def = techDef(id);
  const problems: string[] = [];
  if (def.prereqs.length !== 1) {
    problems.push(`charter technology "${id}" has ${def.prereqs.length} parents; it needs exactly one`);
    return problems;
  }
  const parent = def.prereqs[0]!;
  if (!isTechId(parent)) return problems;
  if (techDef(parent).charter === true) return problems;
  if (def.columnShift !== undefined && def.columnShift !== 0) {
    problems.push(`charter technology "${id}" carries a column shift; it sits one column right of its parent`);
  }
  const column = techColumn(id);
  const band = techAgeBands().find((entry) => entry.age === def.age);
  if (band === undefined || column < band.from || column > band.to) {
    problems.push(
      `charter technology "${id}" sits in column ${column}, outside the columns of age ${def.age}`,
    );
  }
  return problems;
}

/**
 * Techs that can never be researched because their prerequisites eventually
 * depend on them. A Kahn-style peel: whatever is left when nothing more can be
 * satisfied is exactly the cyclic remainder.
 */
function cyclicTechs(): TechId[] {
  const settled = new Set<TechId>();
  let progress = true;
  while (progress) {
    progress = false;
    for (const id of ALL_TECH_IDS) {
      if (settled.has(id)) continue;
      const ready = techDef(id).prereqs.every((prereq) => settled.has(prereq));
      if (!ready) continue;
      settled.add(id);
      progress = true;
    }
  }
  return ALL_TECH_IDS.filter((id) => !settled.has(id));
}

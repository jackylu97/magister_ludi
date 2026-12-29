/**
 * **The register of announced writes** — batch M3 (`docs/flags.md` item (ggg),
 * the M3 paragraph; `src/sim/slate.ts`, "the bump moves to the mutation").
 *
 * Batches M1 and M2 kept the slate honest by **suspending** it: `applyCommand`
 * and each end-of-turn phase opened a write window, and inside one every tenant
 * computed fresh. Measured, that window was where the time went — 57,000 asks a
 * 150-turn game, 8% of the clock, and 99.8% of them answering with the value the
 * ask before them had computed. M3 closes the window and replaces it with one
 * rule: **a write announces itself at the write**.
 *
 * A rule like that is worth exactly what a test of it is worth, and this is that
 * test. It reads `src/sim` for every mutation of a field a slate tenant folds
 * and requires the function it sits in to be one of two things: a function that
 * announces (`bumpEconomy` / `bumpRevision` in its own body), or a row of
 * `EXCUSED` with the reason written down. **A new unannounced write fails core
 * the day it is written.**
 *
 * ---
 *
 * **How the field list was derived, and why it is this list.**
 *
 * The slate has five tenants. Three of them — `readCity`, `readEmpire`,
 * `readEmpirePercents` — live in `readings.ts`, and **no module in `src/sim`
 * imports `readings.ts`**: it cannot, because that is the runtime cycle
 * `test/mapgen/moduleCycles.test.ts` gates. So those three can only ever be
 * asked at rest, from `src/ui` and `src/ai`, where the command's and the phase's
 * own `bumpRevision` has answered for them since batch E2 and still does. The
 * claim is pinned below rather than asserted in prose. Since batch P1 they and
 * `readEmpireRates` sit on the economy clock, which a plain order does not move, so
 * `POSITION_READERS` below lists what can see a piece's position under them.
 *
 * That leaves the two tenants the simulation asks *of itself*, mid-write:
 *
 *   · **`meterEffects`** (`meters.ts`) — the fold of `explainHappiness` and
 *     `explainAuthority`. Between them they read: the empire's luxuries
 *     (`controlledHoldings`, below), its law (`liveEffects` — the government,
 *     Doctrines, slotted Orders, the Orders off their chairs under Scutage,
 *     pantheon beliefs, the wonders and one-of-a-kind rows its towns hold, legacies, what the realm is carrying that runs out,
 *     the caps its beads pay, its technologies, and the religions whose holy
 *     city it holds), the city-local half of that law (`cityLocalEffects` — a
 *     town's rites and its followers' beliefs), every owned town's `buildings`,
 *     `population`, `puppet`, `captured`, `name` and centre hex, and the ages
 *     it has advanced (`techsResearched`). From batch WC2 until war weariness
 *     was removed (2026-11-23) it also read the war losses
 *     (`Player.warLosses`); no tenant reads them now, so they are not a row.
 *   · **the pieces**, and this is the correction batch M3 made to M2's table.
 *     M2 put `meterEffects` on a clock a march could not move, on the claim that
 *     `meters.ts` never opens `state.units`. It does not — but the *card
 *     evaluator* it folds does: The Long Watch pays "+1 happiness for each unit
 *     standing in one of your cities" (`pays` at `where: 'empire'`, `count:
 *     'garrison'`), so a piece created, killed, taken or **moved** changes an
 *     empire's contentment. The shadow run found it on turn 117 of a bot game
 *     (a bought spearman, the count 8 → 9); every seam that writes a unit's
 *     existence, owner or position announces, and `docs/bot-priorities.md` has
 *     the finding.
 *   · **the banks and the camps**, the shadow run's second finding. The card
 *     evaluator's `count` vocabulary reads `Player.gold` and `Player.faithPool`
 *     (`bankedGold`, `bankedFaith` — Pilgrim Roads pays "+1 happiness for each
 *     50 banked faith"), the camps an empire can see (`visibleCamps`) and the
 *     hexes its citizens work (`workedHills`). So a treasury banked, a camp
 *     raised or burnt and a sight refreshed are all writes of this kind. Found
 *     on turn 110 of a bot game, inside `collectYields`' own banking loop.
 *   · **`controlledHoldings`** (`cities.ts`) — the ground: `state.tileOwner`
 *     against `state.cities`' owners, each owned tile's `improvement` (through
 *     `openedResource`, whose other clauses are a reveal technology and a town
 *     standing on the seam), and what a bargain lent away or lent in
 *     (`state.deals`).
 *
 * Every field named there is a row of `WRITES` below. Three of them are worth
 * saying out loud because they are not obvious:
 *
 *   · **`state.turn`** — a deal, a rite and a seal all expire by *comparison*
 *     against it (CLAUDE.md: "timed effects are comparisons, never countdowns"),
 *     so the clock ticking changes what an empire holds with nothing else on the
 *     board different;
 *   · **`City.workedTiles`** — an empire-wide card clause may count worked
 *     hexes, so a reassignment is a write of this kind. It is also the one
 *     write in the game made every turn on every town with the same answer, so
 *     `assignCitizens` announces **only when the citizens actually moved**;
 *   · **`Religion.name` and a town's name** — they are printed *in* the lines
 *     `explainHappiness` returns, and hard rule 5 says the list is the reading.
 *     A rename moves no number and still changes the answer.
 *
 * **The lesson both corrections teach**: the field list is not "what
 * `meters.ts` reads", it is what the whole fold reaches — and the fold goes
 * through the card evaluator, whose `count` vocabulary can read almost anything
 * on the board. So **a new `count` kind is a new row of this register**, and the
 * shape of the check is the one that catches it: the sweep is broad, the
 * exclusions are named, and the shadow run (`test/slateShadow.ts`) is what
 * proves the list complete on the boards the suite actually plays.
 *
 * **An announcement goes after the write it announces.** One line early is an
 * answer taken again one line too early — `advanceAlongPath` writes the piece's
 * hex and then calls `arriveOnTile`, which asks the meters.
 *
 * Excluded, with the reason: **test files** (a bench that pokes the state by
 * hand is a writer and calls `bumpRevision`, which is the contract stated on
 * `GameState.revision` since batch E2 and unchanged by this batch) and
 * **`src/sim/mapgen`** together with `newGame`'s own board-building, which run
 * before any tenant exists and before any board has a slate.
 *
 * Core tier: a source-reading register test is always core (CLAUDE.md).
 */

import { describe, expect, it } from 'vitest';

/**
 * The sources, read as text — `verbs.test.ts`' idiom and for its reason: a name
 * is a fact about the file, and a test that imported the module would be asking
 * the runtime about a question the source answers. A **glob** rather than a
 * list, so a file added under `src/sim` tomorrow is governed the day it exists;
 * `mapgen/` is excluded in the filter below, with the reason in the docblock.
 */
const SOURCES = {
  ...import.meta.glob('../../src/sim/*.ts', { eager: true, query: '?raw', import: 'default' }),
  ...import.meta.glob('../../src/sim/yields/*.ts', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
  ...import.meta.glob('../../src/sim/statecraft/*.ts', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
} as Record<string, string>;

/** `path → source`, `mapgen/` and the tests excluded, in a stable order. */
function simFiles(): { path: string; file: string; text: string }[] {
  return Object.entries(SOURCES)
    .filter(([path]) => !path.includes('/mapgen/') && !path.endsWith('.test.ts'))
    .map(([path, text]) => ({
      path: path.replace('../../', ''),
      file: path.slice(path.lastIndexOf('/') + 1),
      text,
    }))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
}

/**
 * The writes, one row a field a tenant folds. The pattern is deliberately
 * *broad* — `.population +=` matches a report entry's field as well as a town's
 * — because a register that narrowed its patterns to what it already knew about
 * would stop catching the thing it is for. What the breadth costs is a handful
 * of rows in `EXCUSED`, each naming the object it actually writes.
 */
const WRITES: { field: string; pattern: RegExp }[] = [
  { field: 'tileOwner', pattern: /state\.tileOwner\[[^\]]*\]\s*=[^=]/ },
  { field: 'improvement', pattern: /\.improvement\s*=[^=]|delete\s+\w+(\.\w+)*\.improvement/ },
  { field: 'cities', pattern: /state\.cities\.(push|splice)\(|state\.cities\s*=[^=]/ },
  { field: 'ownerId', pattern: /\.ownerId\s*=[^=]/ },
  { field: 'population', pattern: /\.population\s*(=[^=]|\+=|-=)/ },
  { field: 'puppet', pattern: /\.puppet\s*=[^=]|delete\s+\w+(\.\w+)*\.puppet/ },
  { field: 'captured', pattern: /\.captured\s*=[^=]|delete\s+\w+(\.\w+)*\.captured/ },
  { field: 'buildings', pattern: /\.buildings\.(push|splice)\(|\.buildings\s*=[^=]/ },
  // The New Exchange (the Commerce Doctrines of 2026-12-16): a second copy of a
  // gold building, which `townBuildings` returns beside the first.
  { field: 'buildingCopies', pattern: /\.buildingCopies\s*(=[^=]|\?\?=)/ },
  { field: 'techs', pattern: /\.techsResearched\.(push|splice)\(|\.techsResearched\s*=[^=]/ },
  { field: 'slots', pattern: /\.slots\[[^\]]*\]\s*=[^=]|\.slots\s*=[^=]|\.slots\.(push|splice)\(/ },
  { field: 'government', pattern: /\.government\s*=[^=]/ },
  { field: 'doctrines', pattern: /\.doctrines\.(push|splice)\(|\.doctrines\s*=[^=]/ },
  {
    field: 'beliefs',
    pattern:
      /\.beliefs\.(push|splice)\(|\.beliefs\s*=[^=]|\.pantheon\s*=[^=]|\.follower\.(push|splice)\(|\.enhancer\.(push|splice)\(/,
  },
  { field: 'religions', pattern: /state\.religions\.(push|splice)\(|\breligion\.name\s*=[^=]/ },
  { field: 'legacies', pattern: /\.legacies\.(push|splice)\(|\.revoked\s*=[^=]/ },
  { field: 'timed', pattern: /\.timed\s*=[^=]|\.timed\.(push|splice)\(|delete\s+\w+(\.\w+)*\.timed/ },
  { field: 'beads', pattern: /\.beads\.(push|splice)\(/ },
  { field: 'wonders', pattern: /state\.wonders\.(push|splice)\(/ },
  { field: 'deals', pattern: /state\.deals\.(push|splice)\(|state\.deals\s*=[^=]/ },
  { field: 'turn', pattern: /state\.turn\s*(=[^=]|\+=|\+\+)/ },
  { field: 'workedTiles', pattern: /\.workedTiles\s*=[^=]|\.workedTiles\.(push|splice)\(/ },
  { field: 'banks', pattern: /\.(gold|faithPool|sciencePool|culturePool)\s*(=[^=]|\+=|-=)/ },
  { field: 'sight', pattern: /state\.visibility\s*=[^=]|grid\[[^\]]*\]\s*=[^=]/ },
  { field: 'camps', pattern: /state\.camps\.(push|splice)\(|state\.camps\s*=[^=]/ },
  { field: 'units', pattern: /state\.units\.(push|splice)\(|state\.units\s*=[^=]/ },
  { field: 'position', pattern: /\.(col|row)\s*=\s*(?!\{)[^=]/ },
  {
    field: 'followers',
    pattern:
      /\.followers\s*=[^=]|delete\s+\w+(\.\w+)*\.followers|\bfollowers\[[^\]]*\]\s*=[^=]|delete\s+followers\[/,
  },
  // Batch WC2 had a row here for the war losses (`Player.warLosses`). War
  // weariness was removed on 2026-11-23, and no tenant reads the list now.
  // Dominion batch D1: the ranks an empire's units have earned, which the
  // `ranksEarned` count reads. A new count kind is a new row of this register.
  { field: 'ranksEarned', pattern: /\.ranksEarned\s*(=[^=]|\+=)/ },
  // Dominion batch D2: a unit's experience, which The Fabricae's town scope
  // (`garrisonRank`) reads. A scope can reach the meters, so a write announces.
  { field: 'experience', pattern: /\.experience\s*=[^=]/ },
  // Dominion batch D3: the hexes an empire has pillaged, which The Sagas'
  // `hexesPillaged` count reads.
  { field: 'hexesPillaged', pattern: /\.hexesPillaged\s*(=[^=]|\+=)/ },
  // Dominion batch D4: three lifetime records that counts read. The Captured
  // Arms reads `enemiesKilled`, The Hall of the Slain `unitsLost` and
  // Spear-won Land `citiesCaptured`.
  { field: 'enemiesKilled', pattern: /\.enemiesKilled\s*(=[^=]|\+=)/ },
  { field: 'unitsLost', pattern: /\.unitsLost\s*(=[^=]|\+=)/ },
  { field: 'citiesCaptured', pattern: /\.citiesCaptured\s*(=[^=]|\+=)/ },
  // Expansionist batch E1: the citizens an empire has spent on levies, which
  // The Labour Rolls' `citizensLevied` count reads.
  { field: 'citizensLevied', pattern: /\.citizensLevied\s*(=[^=]|\+=)/ },
  // Dominion batch D5: the great people an empire has gained, in all and by
  // family, which the `greatPeopleGained` count reads (The Mural Crown).
  {
    field: 'greatPeople',
    pattern: /\.greatPeopleRecruited\s*(=[^=]|\+=)|\.greatPeopleByFamily\s*=[^=]/,
  },
  // Doctrine batch DT13: the censuses taken, which The Censors' `censusesLed`
  // count reads. `runCensus` is its one writer.
  { field: 'censusTaken', pattern: /\.taken\.push\(/ },
  // Expansionist batch E2: the towns an empire has founded, which The Book of
  // Settlements' `citiesFounded` count reads. `establishTown` is its one writer.
  { field: 'citiesFounded', pattern: /\.citiesFounded\s*(=[^=]|\+=)/ },
  // Dominion batch D7: a unit's fortification, which the `fortifiedUnits`
  // count (The Fortress Empire) and the `fortifiedUnit` hex test (The Farming
  // Garrisons, The Castra) read.
  {
    field: 'fortified',
    pattern: /\.fortified\s*=[^=]|delete\s+\w+(\.\w+)*\.fortified\b/,
  },
  // Dominion batch D7: the empires a seat has met, which The Defiant Kingdom's
  // condition (`rivalHoldsMoreTowns`) reads. `recordMeetings` writes it through
  // a local name, `met`.
  { field: 'metSeats', pattern: /\.metSeats\.(push|splice)\(|\bmet\.push\(/ },
  // Expansionist batch E5: the commissions that marked a town, which the
  // `markedBy` town scope reads (The Heartland). `markGoalTown` is its one writer.
  { field: 'markedBy', pattern: /\.markedBy\s*=[^=]|\.markedBy\.(push|splice)\(/ },
  // Devotion batch DV3: the faith an empire has spent, which The Book of
  // Life's `faithSpent` count reads. `spendFaith` is its one writer.
  { field: 'faithSpent', pattern: /\.faithSpent\s*(=[^=]|\+=)/ },
  // Batch DT11: the collection, which the law reads under Scutage, because an
  // Order off its chair pays part of its yields.
  { field: 'orders', pattern: /\.orders\.(push|splice)\(|\.orders\s*=[^=]/ },
  // Batch P1: a road, which the maintenance bill, the connected towns, the
  // `roadHexes` count and the `road` hex test read. A town's list and the empire's
  // lines are on the economy clock now, so a road is a field this register governs.
  {
    field: 'road',
    pattern: /\.road\s*=[^=]|delete\s+\w+(\.\w+)*\.road\b|\.roadFree\s*=[^=]|delete\s+\w+(\.\w+)*\.roadFree/,
  },
  // Batch P2 governed a route's term here (`TradeRoute.expiresTurn`, written by a
  // renewal). Batch TR2 took the term out of the game, so the row is gone.
];

/** How a function says "the world moved under the empire walks". */
const ANNOUNCEMENTS = ['bumpEconomy(', 'bumpRevision('];

/**
 * **The announcing functions** — every one of them holds a write above and an
 * announcement in its own body, and the second claim below pins both halves.
 *
 * Keyed `file#function`, which is what a failure names, so a new seam reads its
 * own fix off the message.
 */
const ANNOUNCING = new Set([
  // The independent towns (2026-12-23): a garrison renewed, an age, and a capture.
  'independentSeats.ts#placeGarrison',
  'independentTurns.ts#raiseTown',
  'independents.ts#endIndependence',
  'beads.ts#awardBead',
  // Batch P2, then TR2: a route the march ends under a ban leaves the routes The
  // Silk Road's loans read, and a phase may read them next. The march announces
  // it, as it once announced a renewal.
  'turn.ts#marchOneTrader',
  // Doctrine batch DT13: a census taken moves The Censors' happiness.
  'census.ts#runCensus',
  'trade.ts#settleTraderPlunder',
  'tech.ts#upgradeOne',
  'religion.ts#payRiteBuildings',
  'religion.ts#settleReroll',
  'empire.ts#collectYields',
  'draft.ts#settleDraft',
  // A paid deck upgrade opens its tier (2026-12-26).
  'draft.ts#settleDeckUpgrade',
  'draft.ts#reformAt',
  // Magisterial batch MG12: a council re-seated where it stands once the card
  // that let every card fit every chair has left.
  'council.ts#settleCouncilFit',
  // L3a: a chair opened or closed by the law itself (The King's Friends). An
  // Order's lines come and go with the chair it sits in, which is the third
  // source of the walk, so the write announces on the line it happens.
  'council.ts#refitSlots',
  // Bot batch BP7: a council that loses the Forbidden City's chair, seated again
  // as an adoption seats it. The same chairs the third source reads.
  'council.ts#reseatClosedChairs',
  // Batch C: a met commission leaves its chair, which is the third source of
  // the walk, so the phase announces on the line it empties the chair.
  'commissions.ts#runCommissions',
  'discoveries.ts#payDiscovery',
  'diplomacy.ts#payLump',
  'cities.ts#refundBeatenWonders',
  // All grants that finish current research cover its remaining cost here.
  'tech.ts#completeCurrentResearch',
  // The Longitude Prize: gold buys the rest of the current research, and the
  // pool is raised to the node's cost before the research settles.
  'tech.ts#buyResearchAt',
  // The city projects of 2026-12-20: a finished project banks its burst, and
  // its effect is hung on the town's timed list.
  'cities.ts#bankProjectBurst',
  'cities.ts#stampProjectEffect',
  'camps.ts#removeCampAt',
  'visibility.ts#recomputeVisibility',
  'camps.ts#settleCampBounty',
  'barbarians.ts#placeCampBand',
  'cities.ts#assignCitizens',
  'cities.ts#claimTile',
  'cities.ts#establishTown',
  // Expansionist batch E4: a town founded on an outpost takes the outpost's
  // land from the town that held it. It writes the owner array and announces.
  // The Encroaching Fields (`runEncroachment`) stood here too until tidy batch
  // Z1 moved it onto `seizeTile`, which announces for it.
  'cities.ts#takeOutpostLand',
  // The take (`docs/flags.md` (aaaaaaa)): a pin moves a hex from one town of
  // the empire to another. It writes the owner array and announces.
  'cities.ts#takeTile',
  // Magisterial batch MG16, The Pull of the Masters: a hex moves from a
  // rival's town to the holder's nearest town. It writes the owner array and
  // announces. Since tidy batch Z1 the citadel's claim (`claimAround`) also
  // writes through `claimTile`, `takeTile` and `seizeTile`, and left this list.
  'cities.ts#seizeTile',
  // Expansionist batch E5: a commission marks the town that met its goal.
  'commissions.ts#markGoalTown',
  // Batch L: famine and a levy both take a citizen through `loseCitizen`.
  'cities.ts#loseCitizen',
  // Batch L: Seasonal Levies hangs timed effects on the town that levied.
  'cities.ts#hangAftermaths',
  'cities.ts#realiseItem',
  'cities.ts#settleGrowth',
  'cities.ts#settlePopulationWindfall',
  'combat.ts#handOverCity',
  'commands.ts#applyEndTurn',
  'deals.ts#cancelDealsBetween',
  'deals.ts#openDeal',
  'deals.ts#pruneDeals',
  'diplomacy.ts#annexCityAt',
  'diplomacy.ts#razeCityAt',
  'draft.ts#adoptGovernmentAt',
  'council.ts#slotOrderAt',
  'evaluator.ts#payWindfallGrants',
  'evaluator.ts#payDuePayments',
  'greatPeople.ts#greatPersonWorkAt',
  'greatPeople.ts#revokeLegacies',
  'greatPeople.ts#spendGreatPerson',
  'greatPeople.ts#stampTimed',
  'improvements.ts#buildImprovementAt',
  'improvements.ts#pillageAt',
  'improvements.ts#removeImprovementAt',
  'improvements.ts#repairImprovementAt',
  'religion.ts#clearCityRite',
  'religion.ts#foundReligion',
  'religion.ts#placeRelicAt',
  'religion.ts#plantHolySiteAt',
  'religion.ts#renameReligionAt',
  'religion.ts#settleBeliefChoice',
  'religion.ts#stampRite',
  'religion.ts#sweep',
  'combat.ts#applyCombat',
  'commands.ts#applyStartRoute',
  'diplomacy.ts#expelFrom',
  'movement.ts#advanceAlongPath',
  'state.ts#captureUnit',
  // **The one subtraction that spends a player's gold** (batch GP2): the coin
  // out of the treasury, the almoner's ledger raised, and the banks announced,
  // in one place. `purchaseTileAt` (`cities.ts`) and `applyBuyRoute`
  // (`commands.ts`) were on this list until they were routed through it and now
  // hold no bank write of their own — a seam that moves a bank through the one
  // subtraction is announced by the subtraction, which is the whole point of
  // having one.
  'state.ts#spendGold',
  // **Its twin for faith** (Devotion batch DV3): the faith out of the bank and
  // `Player.faithSpent` raised, in one place. The seven places that spend faith
  // go through it, so six of them (`openFaithLadder`, `performRiteAt`,
  // `greatRiteAt`, `chargeBank`, `purchaseItemAt` and `contributeAt`) left this
  // list: they no longer write a bank of their own. `settleReroll` stays,
  // because its gold arm still writes the treasury.
  'state.ts#spendFaith',
  // **And for culture** (Magisterial batch MG11): Magnificence buys a wonder
  // with culture from the draft pool, and `purchaseItemAt` spends it here.
  'state.ts#spendCulture',
  // Dominion batch D1: the one writer of `Player.ranksEarned`, which the
  // `ranksEarned` count reads.
  'cities.ts#settleRanksEarned',
  // Dominion batch D2: the one writer of `Unit.experience`, which a town scope
  // reads since The Fabricae (`garrisonRank`).
  'ranks.ts#writeExperience',
  // Dominion batch D3: what one pillaged hex pays, split out of `pillageAt` so
  // The Horde's extra hexes are paid the same way. It banks the salvage and is
  // the one writer of `Player.hexesPillaged`, which The Sagas' count reads.
  'improvements.ts#payPillage',
  // Dominion batch D4: the two writers of the records the new counts read.
  // `tallyFall` writes `unitsLost` and `enemiesKilled`; `captureCity` writes
  // `citiesCaptured`.
  'combat.ts#tallyFall',
  'combat.ts#captureCity',
  // Expansionist batch E1: `recordLevy` is the one writer of
  // `Player.citizensLevied`, which The Labour Rolls' count reads. The levy verb
  // banked The Terraces of Moray's science itself until batch R1, when the card
  // became a rider on the levy moment, banked by `payOccasionRiders`.
  'levies.ts#recordLevy',
  'levies.ts#levyAt',
  // Dominion batch D5: the one writer of the great-people records the
  // `greatPeopleGained` count reads, and the one routine that banks science
  // toward a technology that is not the one under research (Copying the
  // Enemy).
  'greatPeople.ts#settleGreatPersonChoice',
  'state.ts#bankTowardTech',
  'state.ts#claimWonder',
  'state.ts#createCity',
  'state.ts#createUnit',
  'state.ts#removeUnit',
  'tech.ts#settleResearch',
  // Dominion batch D7: the two writers of `Unit.fortified` that hold the
  // state: a unit told to fortify, and the wild's warden digging in. A third,
  // `advanceFortify`, raised a turn count until the bonus became flat
  // (2026-11-23).
  'commands.ts#applyFortify',
  'barbarians.ts#digIn',
]);

/**
 * **The excused, each with the reason it is excused.** Three kinds, and no
 * fourth: a write to something that is not the board, a write to a field no
 * economy-clock tenant folds, and a helper that is deliberately free of the
 * state whose callers announce instead (named, so the pair can be checked).
 */
const EXCUSED = new Map<string, string>([
  ['independentSeats.ts#seatTown', 'builds the board inside `newGame`, before any tenant exists'],
  ['ledgerFold.ts#nonDeckSources', 'The Ledger adds signed gold payments to a fresh set of source rows.'],
  ['religion.ts#forecastTide', 'The forecast grows a copy of the town and converts only the copied followers and pressure bank.'],
  ['cardImpact.ts#ghostPair', 'The card preview copies the council slots before changing its own board.'],
  // Batch P3: these two folds name the six voices rather than walk a key list.
  ['hex.ts#foldTileLines', 'writes the fold’s own local total, a new object on each ask, and never a bank'],
  ['town.ts#foldCityFlats', 'writes the fold’s own local total, a new object on each ask, and never a bank'],
  [
    'wagers.ts#runWagers',
    'writes the turn report, not the board — the old `beads` phase’s excuse one phase up: a kept wager’s beads land through `awardBead`, which announces, and everything else this phase writes (`Player.wagerTotals`, `Player.wager`, `WagerDeal.claimed`) is a running total or an absolute stamp no tenant folds a yield from',
  ],
  [
    'state.ts#aimResearchAt',
    'moves beakers between `Player.sciencePool` and the bucket `Player.techProgress` parks them in (batch S2, schema 111) — the empire’s total does not change, and every caller announces anyway: the reducer’s own clock for the two research commands, and `settleResearch` for the promotion',
  ],
  [
    'turn.ts#runEndOfTurn',
    'writes the turn report, not the board — the bead diff, already announced by `awardBead`',
  ],
  [
    'cities.ts#payImmediateGrants',
    'adds the draft penalty to the payout. payWindfallGrants writes the player effect and advances the economy clock',
  ],
  [
    'evaluator.ts#windfallPayout',
    'builds a payout descriptor; `payWindfallGrants` is what hangs it on the realm',
  ],
  [
    'commissions.ts#payCommission',
    'builds a payout descriptor for a commission’s reward; `payWindfallGrants` is what hangs it on the realm, and it announces',
  ],
  [
    'evaluator.ts#cardFoundingRider',
    'builds a rider descriptor; `establishTown` sets the population and buildings',
  ],
  [
    'cities.ts#writeAssignment',
    'assignCitizens’ own half — its only callers are that function and the two trims beneath it (`feedTown`, `capFoodSurplus`), and it announces once, after comparing',
  ],
  [
    'cities.ts#capFoodSurplus',
    'called only by `assignCitizens`, before its comparison — see that function',
  ],
  [
    'cities.ts#feedTown',
    'called only by `assignCitizens`, before its comparison, as `capFoodSurplus` is. See that function',
  ],
  [
    'improvements.ts#hangOnRaider',
    'writes `Unit.timed` (Dominion batch D8, The Scourge of God) — a piece’s own card effects, which only the combat ledger reads, as `hangLandfall` above',
  ],
  [
    'resourceEffects.ts#foldResourceYields',
    'sums a line’s gold into a local total — an arithmetic accumulator, not a bank',
  ],
  [
    'routeYields.ts#foldRouteYield',
    'sums a route line into a local total — an accumulator, not a bank',
  ],
  [
    'hex.ts#explainTileYield',
    'merges one hex’s gold into the line it is building — an accumulator, not a bank',
  ],
  [
    'town.ts#explainBuildingPreview',
    'writes a preview line’s gold — a quote for a panel, and no board state at all',
  ],
  [
    'visibility.ts#resetVisibility',
    'blanks every grid and then calls `recomputeAllVisibility`, which announces once a seat — a new world rather than a write inside one',
  ],
  [
    'pathfind.ts#pathTurnMarks',
    'writes a path *cell*, not a piece — the order a unit is under, which no tenant folds',
  ],
  // --- D2d's three mechanism helpers -----------------------------------------
  //
  // Each is a *pair of fields written together* lifted out of the seams that
  // used to write them one line apart (`Tile.improvement` with its age,
  // `City.buildings` with its), so the write moved and the announcement did not.
  // Every caller of all three announces on the line it used to — which is the
  // same excuse `writeAssignment` and `convertCitizen` carry, and the reason
  // these are rows here rather than a `bumpEconomy` inside a leaf that has no
  // `GameState` to bump.
  [
    'map.ts#raiseImprovement',
    'writes `Tile.improvement` and its age stamp together — this module holds no `GameState` to announce with, and its three callers do it on the very line they always did: `buildImprovementAt`, `greatPersonWorkAt` and `plantHolySiteAt`',
  ],
  [
    'map.ts#razeImprovement',
    '`raiseImprovement` the other way round, and the same excuse: `removeImprovementAt` and `pillageAt` announce where they always did',
  ],
  [
    'state.ts#addBuildingCopy',
    'writes `City.buildingCopies` (The New Exchange); its one caller, `realiseItem`, announces on the line it always did, as for `addBuilding`',
  ],
  [
    'state.ts#addBuilding',
    'writes `City.buildings` and its turn stamp together — the one seam stones join a town by, and all three of its callers announce on the line they always did: `realiseItem`, `establishTown` and `placeRelicAt`',
  ],
  [
    'state.ts#convertCitizen',
    'deliberately free of the state (it is shared with the tide, whose towns are plain `City`); its callers announce — `pressLump` and `spreadReligion` (`religion.ts`), on the converts',
  ],
  [
    'state.ts#unconvertCitizen',
    'free of the state, as above; `purgeAt` announces on the citizens it unmakes',
  ],
  [
    'cities.ts#growCities',
    'writes the famine report entry’s `population`, not a town’s; the town gets smaller in `loseCitizen`, which announces (batch L)',
  ],
  [
    'state.ts#shrinkFollowers',
    'free of the state, as above; `loseCitizen` announces on the famine or the levy that called it',
  ],
  [
    'council.ts#unslotOrderAt',
    'a fact about a player and takes no state; `applyUnslotOrder` (`commands.ts`) announces beside it',
  ],
  [
    'draft.ts#settleDoctrineChoice',
    'takes no state, as above; `applyChooseDoctrine` (`commands.ts`) announces beside it',
  ],
  [
    'draft.ts#addToCollection',
    'takes no state; `settleCardTaken` (`cities.ts`) is the next line in both of its callers, and it announces first',
  ],
  [
    'council.ts#reseatCouncil',
    'takes no state and writes the council it is handed (batch C2): `adoptGovernmentAt` announces after it on the live seat, and `cardImpact.ts` hands it a ghost seat that no tenant reads',
  ],
  // Dominion batch D7.
  // Batch P1.
  [
    'roads.ts#layRoad',
    'takes a tile and no state; its callers announce: a plain order’s walk after the arrival that paved (`advanceAlongPath`), a phase’s walk on the next step and when the phase ends, and `foundCityAt` in `recomputeVisibility`, after the Founders’ Road',
  ],
  [
    'visibility.ts#sweepSight',
    'writes the grid for its two callers and answers what changed: `recomputeVisibility` announces every sweep, and `recomputeMarchSight` announces when a card could tell',
  ],
  [
    'state.ts#breakFortify',
    'takes no state; each of its three callers announces in its own body: `advanceAlongPath` on the step, `captureUnit` on the change of owner, and `applyCombat` on the fight',
  ],
  [
    'visibility.ts#recordMeetings',
    'called only by `sweepSight`; `recomputeVisibility` and `recomputeMarchSight` announce a new meeting after it returns',
  ],
]);

/** One write the sweep found. */
interface Site {
  file: string;
  fn: string;
  line: number;
  field: string;
  text: string;
}

const FUNCTION_START =
  /^(?:export\s+)?(?:async\s+)?function\s+(\w+)|^(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s*)?\(/;

/** The sweep: every write, with the top-level function it sits in. */
function writeSites(): Site[] {
  const found: Site[] = [];
  for (const { file, text } of simFiles()) {
    const lines = text.split('\n');
    for (const [index, raw] of lines.entries()) {
      const code = raw.split('//')[0]!;
      if (code.trim().startsWith('*')) continue;
      const field = WRITES.find((row) => row.pattern.test(code))?.field;
      if (field === undefined) continue;
      let fn = '(top level)';
      for (let back = index; back >= 0; back--) {
        const match = FUNCTION_START.exec(lines[back]!);
        if (match) {
          fn = match[1] ?? match[2] ?? fn;
          break;
        }
      }
      found.push({ file, fn, line: index + 1, field, text: raw.trim() });
    }
  }
  return found;
}

/** The body of one top-level function: its own line to the next one's. */
function bodyOf(file: string, fn: string): string | null {
  const source = simFiles().find((row) => row.file === file);
  if (source === undefined) return null;
  const lines = source.text.split('\n');
  let start = -1;
  for (const [index, line] of lines.entries()) {
    const match = FUNCTION_START.exec(line);
    if (!match) continue;
    if ((match[1] ?? match[2]) === fn) {
      start = index;
      continue;
    }
    if (start >= 0) return lines.slice(start, index).join('\n');
  }
  return start >= 0 ? lines.slice(start).join('\n') : null;
}

/**
 * **Every read of a piece's position in the card evaluator and the yield layers**,
 * with what makes it safe (batch P1).
 *
 * `readCity`, `readEmpire`, `readEmpireRates` and the bot's `townFolds` grid sit on
 * the economy clock, and a plain step leaves that clock still. So a new read of where
 * a piece stands, under those readings, is a stale yield unless `stepIsSeen`
 * (`movement.ts`) announces the step it can see. Each row names the clause of
 * `stepIsSeen` that covers it, or says why the function is not under a reading.
 *
 * The list was derived by walking the call graph from `explainCity`, `foldCity`,
 * `foldEmpireRates`, `explainEmpireLines`, `empirePercents`, `meterEffects`,
 * `controlledHoldings`, `liveEffects` and `turnsToBuild`, with the type checker
 * naming every read of a `Unit` field. `combat.ts#siegeField` is the one reader
 * outside these files, under `explainOpusGate`, and clause 5 covers it.
 */
const POSITION_READERS = new Map<string, string>([
  ['blockade.ts#cityBlockaded', 'clause 4: the piece blockades'],
  ['evaluator.ts#fortifiedHexTest', 'clause 1: a fortified piece that steps leaves its trench'],
  ['evaluator.ts#rawCountOf', 'clause 1: the `fortifiedUnits` count, for the same reason'],
  ['evaluator.ts#generalPresent', 'clause 2: a town’s own hex'],
  ['evaluator.ts#garrisonOf', 'clause 2: a town’s own hex'],
  ['evaluator.ts#townBesideUnit', 'clause 6: a soldier beside a town, for a seat that holds The Akritai'],
  ['evaluator.ts#rebateReaches', 'clauses 2 and 3: `where` asks the gate or the border'],
  ['evaluator.ts#combatUnitBeside', 'clause 5: a soldier while an empire holds `siegeProductionBlock`'],
  // Under no town's list, empire's lines or meters: the call graph does not reach
  // them. Each answers a question about a fight, a piece's own stat, or a grant being
  // paid, and none of those is folded into a yield.
  ['evaluator.ts#combatConditionHolds', 'not under a reading: the combat ledger'],
  ['evaluator.ts#adjacentFriendlies', 'not under a reading: the combat ledger'],
  ['evaluator.ts#besideGreatGeneral', 'not under a reading: the combat ledger'],
  ['evaluator.ts#besideMatching', 'not under a reading: the combat ledger'],
  ['evaluator.ts#nearLearning', 'not under a reading: the combat ledger'],
  ['evaluator.ts#combatScaleCount', 'The Fyrd reads the yield of the tile occupied by the unit in combat.'],
  ['evaluator.ts#cardUnitStat', 'not under a reading: a piece’s own stat, not a yield'],
  ['evaluator.ts#escortAt', 'not under a reading: a founding rider’s condition'],
  ['evaluator.ts#harvestEnemyHexes', 'not under a reading: a grant being paid, which announces'],
  ['evaluator.ts#nearbyHealingTargets', 'The healing grant and its preview read the positions of injured units. Yield calculations do not call it.'],
  ['evaluator.ts#rallyAround', 'not under a reading: a grant being paid, which announces'],
  ['evaluator.ts#unitIdsNearGenerals', 'not under a reading: a grant being paid, which announces'],
]);

describe('the register of what can see a piece', () => {
  /** The files a town's list and an empire's lines are folded in. */
  const FOLDING_FILES =
    /\/(evaluator|describers|draft|hex|town|empire|stages|blockade|routeYields|routes|routeImports|upkeep|empireGold|resourceEffects|meters|buildingEffects|roads|readings)\.ts$/;
  /** A read of a position off a name a piece goes by. */
  const READS_POSITION = /\b(unit|other|piece|ship|hull|garrison|soldier|general)\.(col|row)\b/;

  function positionSites(): string[] {
    const found = new Set<string>();
    for (const { path, file, text } of simFiles()) {
      if (!FOLDING_FILES.test(`/${path.split('/').pop()}`)) continue;
      const lines = text.split('\n');
      for (const [index, raw] of lines.entries()) {
        const code = raw.split('//')[0]!;
        if (code.trim().startsWith('*')) continue;
        if (!READS_POSITION.test(code)) continue;
        // `unit.col = ` would be a write, which the register above governs.
        let fn = '(top level)';
        for (let back = index; back >= 0; back--) {
          const match = FUNCTION_START.exec(lines[back]!);
          if (match) {
            fn = match[1] ?? match[2] ?? fn;
            break;
          }
        }
        found.add(`${file}#${fn}`);
      }
    }
    return [...found].sort();
  }

  it('names every function that reads where a piece stands', () => {
    const sites = positionSites();
    expect(sites.length).toBeGreaterThan(5);
    // A new name here is a question: can a town's list, an empire's lines or the
    // meters reach this function? If so, `stepIsSeen` must announce the step it can
    // see, and the row names the clause. If not, the row says why not.
    expect(sites.filter((site) => !POSITION_READERS.has(site))).toEqual([]);
  });

  it('keeps no row for a function that stopped reading one', () => {
    const sites = new Set(positionSites());
    expect([...POSITION_READERS.keys()].filter((key) => !sites.has(key))).toEqual([]);
  });

  it('keeps `siegeField` under the Opus gate and nowhere else in the yields', () => {
    // The one reader outside the files above. If a second yield reader asks it,
    // clause 5 of `stepIsSeen` no longer covers it, because that clause depends on
    // a seat holding `siegeProductionBlock`.
    for (const { file, text } of simFiles()) {
      if (!/^(town|empire|hex|stages|evaluator|describers|draft)\.ts$/.test(file)) continue;
      const askers = text.split('\n').filter((line) => /\bsiegeField\(/.test(line.split('//')[0]!));
      const trimmed = askers.filter((line) => !line.trim().startsWith('*'));
      if (file === 'town.ts') expect(trimmed.length, file).toBe(1);
      else expect(trimmed.length, file).toBe(0);
    }
  });

  it('keeps every count that names a garrison asking the one sweep', () => {
    // Clause 2 rests on `garrisonOf` asking who stands on a town's own hex.
    const evaluator = simFiles().find((row) => row.file === 'evaluator.ts')!.text;
    expect(bodyOf('evaluator.ts', 'garrisonOf')).toContain('unit.col !== city.col');
    expect(evaluator).toContain('return garrisonOf(state, city).length > 0;');
  });

  it('announces a step only through its one test', () => {
    // The register above sees a `bumpEconomy(` in `advanceAlongPath` and is content.
    // This holds the other half: it is the test that decides, and only for a plain
    // order. A walk inside a phase announces every step.
    const walk = bodyOf('movement.ts', 'advanceAlongPath')!;
    expect(walk).toContain('const seen = !plainOrder || stepIsSeen(state, unit, from, tile);');
    // Each visible change announces after both writes and before arrival reads the meters.
    for (const call of ['bumpEconomy(state);', 'bumpCityGate(state, seen.cityId, unit.ownerId, seen.entering)']) {
      expect(walk.indexOf(call)).toBeGreaterThan(walk.indexOf('breakFortify(unit);'));
      expect(walk.indexOf(call)).toBeLessThan(walk.indexOf('arriveOnTile('));
    }
    expect(walk).toContain('if (seen === true)');
    expect(walk).toContain('else if (seen)');
    // A road is the arrival's own write, and the order announces it after the arrival.
    expect(walk).toContain('if (plainOrder && unpaved && tile.road !== undefined) bumpEconomy(state);');
    expect(walk.indexOf('tile.road !== undefined) bumpEconomy')).toBeGreaterThan(walk.indexOf('arriveOnTile('));
  });

  it('keeps the quiet door to the two walks a command takes', () => {
    // A phase reads remembered answers while it runs, and not all its writes
    // announce, so only `applyMoveUnit` and `swapPlaces` may walk quietly.
    const callers: string[] = [];
    for (const { file, text } of simFiles()) {
      for (const line of text.split('\n')) {
        const code = line.split('//')[0]!;
        if (code.trim().startsWith('*') || !/\badvanceAlongPath\(/.test(code)) continue;
        if (/\bexport function\b/.test(code)) continue;
        if (/,\s*true\s*\)/.test(code)) callers.push(file);
      }
    }
    expect(callers.sort()).toEqual(['commands.ts', 'movement.ts', 'movement.ts']);
    const commands = simFiles().find((row) => row.file === 'commands.ts')!.text;
    // A march, the walk a mission begins with, and a swap of places.
    expect(commands.match(/recomputeMarchSight\(/g)?.length).toBe(3);
    expect(bodyOf('visibility.ts', 'recomputeVisibility')).toContain('bumpEconomy(state);');
  });

  it('holds the four readings on the economy clock, with what they stand on', () => {
    const readings = simFiles().find((row) => row.file === 'readings.ts')!.text;
    expect(readings).toContain("slateMemo(state, 'economy', 'towns', String(city.id)");
    expect(readings).toContain("slateMemo(state, 'economy', 'empires', String(playerId)");
    expect(readings).toContain("slateMemo(state, 'economy', 'rates', String(playerId)");
    expect(readings).toContain("slateMemo(state, 'economy', 'percents', String(playerId)");
  });

  it('keeps `foldEmpireRates` itself free of a memo, for the callers inside a write', () => {
    // `windfallPayout`, `runCensus` and the `empireYield` count ask from
    // inside a handler or a phase, and the count asks under a recursion cut.
    expect(bodyOf('empire.ts', 'foldEmpireRates')).not.toContain('slateMemo');
  });
});

describe('the register of announced writes', () => {
  it('finds the writes it is a register of', () => {
    // Not vacuous: the sweep has to be reading the tree it thinks it is.
    const sites = writeSites();
    expect(sites.length).toBeGreaterThan(50);
    expect(new Set(sites.map((site) => site.field)).size).toBe(WRITES.length);
  });

  it('has every write inside a function that announces, or excused by name', () => {
    const orphans = writeSites()
      .filter((site) => {
        const key = `${site.file}#${site.fn}`;
        return !ANNOUNCING.has(key) && !EXCUSED.has(key);
      })
      .map((site) => `${site.file}:${site.line} (${site.fn}, ${site.field}) — ${site.text}`);
    // The failure message *is* the fix: either the function announces
    // (`bumpEconomy(state)` on the line the write happens — see `slate.ts`), or
    // it joins `EXCUSED` with the reason no tenant folds what it wrote.
    expect(orphans).toEqual([]);
  });

  it('holds every announcing function to actually announcing', () => {
    // The other direction: a list that named a function which had stopped
    // announcing would pass the claim above and be worth nothing.
    const silent: string[] = [];
    for (const key of ANNOUNCING) {
      const [file, fn] = key.split('#') as [string, string];
      const body = bodyOf(file, fn);
      if (body === null) {
        silent.push(`${key} — no such function any more`);
        continue;
      }
      if (!ANNOUNCEMENTS.some((call) => body.includes(call))) silent.push(`${key} — no bump`);
    }
    expect(silent).toEqual([]);
  });

  it('keeps every excused row pointing at a write that still exists', () => {
    const sites = writeSites();
    const stale = [...EXCUSED.keys()].filter(
      (key) => !sites.some((site) => `${site.file}#${site.fn}` === key),
    );
    expect(stale).toEqual([]);
  });

  it('gives every excused row a reason', () => {
    for (const [key, why] of EXCUSED) {
      expect(why.length, key).toBeGreaterThan(20);
    }
  });

  it('holds the three readings out of reach of the reducer', () => {
    // The argument the field list rests on: `readCity`, `readEmpire` and
    // `readEmpirePercents` cannot be asked from inside a write. Nearly nothing
    // in `src/sim` may even import the file they live in — that is the runtime
    // cycle `test/mapgen/moduleCycles.test.ts` gates — and the **one** module
    // that does, `cardImpact.ts`, sits above the reducer rather than in it: it
    // is a reading for a card face, and nothing in `src/sim` imports it back. So
    // the three readings are asked at rest, from `src/ui` and `src/ai`, where
    // the command's and the phase's own bump is the whole of their subscription.
    const importers = simFiles()
      .filter((row) => row.file !== 'readings.ts')
      .filter((row) => /from '\.{1,2}\/(\.\.\/)?readings'/.test(row.text))
      .map((row) => row.file);
    // Three since batch G2, and the other two keep the argument rather than
    // bending it. `ledgerFold.ts` is the Ledger's class fold lifted out of the
    // screen (`docs/wager.md` §8): it is a *reading* above the pipeline that
    // nothing in `src/sim` imports back except the one phase below it, and it
    // writes nothing at all. `wagers.ts` asks it once a turn from the `wagers`
    // phase — the one place in the simulation a `read…` is asked from inside a
    // phase — and does so **at rest**: the reading is taken before the phase's
    // own writes, and what the phase writes (a running total, a stake, a claim)
    // is folded by no tenant, which is exactly the excuse its row in `EXCUSED`
    // gives. A yield read here can never be stale, because nothing here moves a
    // yield.
    // Milestone checks run after a command publishes its revision, at the end of
    // map setup, or at the wager phase. Each bead grant publishes its own economy change.
    // `chronicle.ts` (schema 276) asks `readEmpireRates` once a turn from the
    // `chronicle` phase, on the `wagers` phase's terms: every phase above it has
    // announced its writes, so the reading is fresh, and the one thing the phase
    // writes (`GameState.chronicle`) is folded by no tenant and read by no rule.
    expect(importers).toEqual(['cardImpact.ts', 'chronicle.ts', 'ledgerFold.ts', 'wagerMilestones.ts']);

    // And it is a leaf of the simulation: no module in `src/sim` reaches it, so
    // no handler and no phase can ask a `read…` verb through it.
    const reached = simFiles()
      .filter((row) => row.file !== 'cardImpact.ts')
      .filter((row) => /from '\.{1,2}\/(\.\.\/)?cardImpact'/.test(row.text))
      .map((row) => row.file);
    expect(reached).toEqual([]);
  });

  it('keeps the slate free of a write window', () => {
    // M3's own claim, read off the source: the tenants are asked inside a phase
    // and outside one alike, so nothing in `slateMemo` may skip the slate.
    const slate = simFiles().find((row) => row.file === 'slate.ts')!.text;
    expect(slate).toContain('export function setSlateShadow');
    expect(slate).toContain('export function setSlatePhase');
  });
});

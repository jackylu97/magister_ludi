import { type ResourceId } from './resourceData';
import { seatIndependents } from './independentSeats';
import { type IndependentId } from './independentData';
import type { GreatWorkProgress, GreatWorkEvent, WorkYield } from './greatWorkData';
import type { ChronicleRow } from './chronicle';
import { addWagerCount, wagerSetupCopy, type WagerSetup, type WagerBook } from './wagerMilestoneData';
import { collectMilestoneAwards } from './wagers';
import { openMilestoneAge } from './wagerMilestones';
/**
 * The whole game in one plain, serializable object.
 *
 * `GameState` is data only — no classes, no methods, no references to anything
 * outside itself. Everything it holds survives `JSON.stringify` unchanged
 * (see `snapshotState` in `game.ts`), which is what makes save files, replays,
 * network sync and debugging dumps all the same problem.
 *
 * Determinism
 * -----------
 * The generator is stored *in* the state (`state.rng`), so a roll is a state
 * mutation like any other and two runs of the same command log stay in lockstep.
 * Nothing in the simulation may call `Math.random()` or read the clock.
 *
 * The map is generated from `config.seed` directly, but gameplay must not roll
 * the same numbers the terrain did: `state.rng` is a *separate stream* derived
 * from the same seed through `hashSeed` (see `deriveGameplayRng`). Same seed,
 * same map, uncorrelated gameplay rolls.
 *
 * Entity ids
 * ----------
 * Units and cities are allocated ids from `nextEntityId`, a plain counter, so
 * ids depend only on the order commands were applied — never on insertion order
 * of a Map or the address of an object. Ids are unique across *all* entity
 * kinds, which keeps "selected thing" references unambiguous later.
 *
 * Ordering
 * --------
 * Anything that affects the outcome iterates an array. `players`, `units` and
 * `cities` are arrays and their order is part of the state.
 *
 * Simultaneous turns
 * ------------------
 * There is no "current player". Every player acts inside one shared turn window
 * and the turn resolves when the last of them has ended it, so the only turn
 * state is *who is finished*: `turnEnded`, a boolean per player. That is a set
 * in spirit, but it is an array because a `Set` does not survive
 * `JSON.stringify` and this state has to.
 *
 * Why tile ownership lives here and not on the map
 * ------------------------------------------------
 * `tileOwner` is a parallel array over `map.tiles`, not a field on `Tile`, and
 * that is the point: `GameMap` is *generation output*. It is a pure function of
 * the seed and the size, `newGame` rebuilds it rather than storing it, and
 * `replay` relies on that — a save file carries a seed, not four thousand tiles.
 * The moment a border expansion wrote into a tile, the map would stop being
 * reproducible from its seed and would have to be serialised in full.
 *
 * Keeping it parallel also keeps the fast path fast: ownership changes once or
 * twice per turn per city and is read constantly, so it wants to be a flat array
 * indexed exactly like `map.tiles` (`row * width + col`, via `tileIndex`). It
 * holds *city* ids rather than player ids because a tile belongs to a city — the
 * player is one lookup away and would otherwise be duplicated state that could
 * disagree with itself.
 */

import { isDifficultyTier } from './difficulty';
import { type BuildingId, isWonder } from "./buildingData";
import { type BeadCardId, type BeadFamily, type BeadKind } from "./beadData";
import type { ProjectId } from "./projectData";
import type { DiscoveryId, DiscoveryKind } from "./discoveryData";
import {
  FAMILIES,
  SPECIALIST_FAMILIES,
  type Family,
  type GreatPersonId,
  type SpecialistFamily,
} from "./greatPeopleData";
import type { TriumphId } from "./triumphData";
// The economy clock lives beside the slate rather than on the state (batch M2,
// `slate.ts`). That file is a true leaf — a type-only import of `GameState` and
// no runtime edge at all — so this edge cannot make a cycle from here either.
import { bumpCitizenFocus, bumpEconomy } from "./slate";
import type { GameMap } from "./map";
import { generateMap, getMapSize } from "./mapgen";
import { type LeaderId, isLeaderId, leaderDecks } from "./leaderData";
import { type MapgenOverrides, resolveMapgenConfig } from "./mapgenData";
import {
  type BeliefId,
  type ConsecrationId,
  type PlayerPantheon,
  type RiteId,
  newPlayerPantheon,
} from "./religionData";
import { type Rng, hashSeed, makeRng, nextInt } from "./rng";
import { type CitizenFocus, RULES } from "./rulesData";
// Type-only, and deliberately: `wars.ts` imports *values* from this module, so
// an ordinary import here would be a runtime cycle. Nothing runs across this
// arrow — the two shapes are declarations — which is the documented exception
// (`statecraft.ts`/`religionData.ts` keep the same bargain).
import type { Truce, WarState } from "./wars";
// `deals.ts` keeps the same bargain, and for the same reason: it imports values
// from this module, so the two shapes it names here arrive type-only.
import type { DealProposal, DealState } from "./deals";
import type { Pact, PactProposal } from "./pacts";
import {
  type PlayerStatecraft,
  newPlayerStatecraft,
  recordScalingOccasion,
} from './statecraft/draft';
import { cardBirthTimedEffects, cardExtraCharges, cardUnitStamp } from './statecraft/evaluator';
import { refitSlots } from './statecraft/council';
// The faith-spent moment's riders (batch R1). A function-level cycle, as the
// `resourceEffects.ts` import below already is: `cities.ts` imports this
// module, and nothing here reads it while modules load.
import { payOccasionRiders } from "./cities";
// A value import as well as the types: `statecraftData.ts` is a runtime leaf
// (the JSON and its vocabulary) and imports this module not at all.
import {
  type CardEffect,
  type CardYieldBag,
  type CardId,
  type DeckId,
  type FirstKind,
  type LevyUse,
  type OrderId,
  WORLD_FIRST_KINDS,
  isDeckId,
} from "./statecraftData";
import { chooseStartPositionsFor, planStartingUnits } from "./startPositions";
import type { TechId } from "./techData";
import {
  type UnitStamp,
  type UnitTypeId,
  unitDef,
  unitMaxHp,
} from "./unitData";
// The empire's live share of a piece's maximum health — iron's ten points (R2).
import { unitHealthBonus } from "./resourceEffects";
import {
  type CitySighting,
  newVisibilityGrid,
  recomputeAllVisibility,
  recomputeVisibility,
  recomputeVisibilityFor,
} from "./visibility";

/**
 * Bumped whenever the shape of `GameState`, `GameConfig` or the command log
 * changes incompatibly. Save files carry it so `loadGame` can refuse a file it
 * would silently misread.
 *
 * The long tail, entries 3 through v221, is history and lives in
 * `docs/history/schema-changelog.md`. None of those saves loads against this
 * build (`loadGame` tests the schema for exact equality), so what they record
 * is *why* each bump happened rather than how to read an old file; the recent
 * entries stay here because the next bump is written by whoever reads them.
 *
 * v222 (branch `decks`; batch DT17, `docs/plans/doctrines-build-triage.md`): **The Two
 * Capitals.** No field joins the state. The rules that change:
 *
 *   · The Two Capitals is dealt;
 *   · the behaviour rule `secondCapital` adds the seat's largest other town to
 *     `cardCapitalIds`, derived on every ask. The `capital` and `notCapital` scopes, the
 *     `where: 'capital'` checks and the `capitalPopulation` count read it;
 *   · only an Order or a Doctrine reaches the second town. Every other row names the new
 *     scope `trueCapital`. It gives the same answer as `capital` for a seat without the
 *     rule, so those rows do not change for anyone else.
 *
 * **A v221 save is refused and does not replay.** These seats' Doctrine bags change,
 * so their draws move. The branch migrates nothing, for the reason given under v119
 * in `docs/history/schema-changelog.md`.
 *
 * v223 (branch `decks`; batch DT18, `docs/plans/doctrines-build-triage.md`): **The Grand
 * Canal.** No field joins the state. The rules that change:
 *
 *   · The Grand Canal is dealt;
 *   · the behaviour rule `routesCarrySurplus` has each domestic route carry a share of
 *     its origin's surplus food to its destination. `explainFoodCarried` (`cities.ts`)
 *     lists the food, and `growthSurplus` adds the fold of that list.
 *
 * **A v222 save is refused and does not replay.** These seats' Doctrine bags change,
 * so their draws move. The branch migrates nothing, for the reason given under v119
 * in `docs/history/schema-changelog.md`.
 *
 * v224 (branch `decks`; batch DT19, `docs/plans/doctrines-build-triage.md`): **Human
 * Sacrifice.** No field joins the state. `LevyCitizenCommand` gains an optional `rite`.
 * The rules that change:
 *
 *   · Human Sacrifice is dealt, so all 24 Expansionist Doctrines are;
 *   · a `levy` row's `every` shortens the wait between levies for every use;
 *   · the levy use `rite` starts a known rite in every town the seat holds, for the
 *     citizen alone (`sayRiteOverRealm`, split out of `empireRiteAt`);
 *   · a Doctrine that grants a levy opens the cards marked "Needs a levy".
 *
 * **A v223 save is refused and does not replay.** These seats' Doctrine bags change,
 * so their draws move. The branch migrates nothing, for the reason given under v119
 * in `docs/history/schema-changelog.md`.
 *
 * v225 (branch `decks`; batch DT19c, `docs/plans/doctrines-build-triage.md`): **the
 * build made to match the printed text.** No field joins the state. The rules that
 * change:
 *
 *   · The Contented City halves the empire's own gold income as well as each town's
 *     (`empireIncome`, `explainEmpireIncomeShares`), and the bills stay whole;
 *   · The Mandarinate and Synoecism charge the capital;
 *   · The Highland Clans and The Delian League discount every town on their ground
 *     through `cityCost`, down to nothing (`noMinimum`), so a captured town, a puppet
 *     and a coastal town on hills gain;
 *   · The Pandidakterion and The Two Sanctuaries double a hex after its other whole
 *     shares (`appliedLast` on a hex row);
 *   · The Seven Councils' room counts for the religion its holder founded, whoever
 *     holds the holy city;
 *   · The Arthashastra's chair is the last Wildcard chair that no malice holds.
 *
 * **A v224 save is refused and does not replay.** The fold of a turn changes for a
 * seat holding these rows, so the branch migrates nothing, for the reason given under
 * v119 in `docs/history/schema-changelog.md`.
 *
 * v226 (branch `decks`; batch DT20, `docs/plans/doctrines-build-triage.md`): **The
 * King's Roads counts the gold the treasury receives.** No field joins the state. Under
 * The Contented City the wager's count reads the connections line after the halving
 * (`connectionGoldPaid`), so a seat holding both gains half as fast.
 *
 * **A v225 save is refused and does not replay,** because a wager held under that
 * Doctrine can now end differently. The branch migrates nothing, for the reason given
 * under v119 in `docs/history/schema-changelog.md`.
 *
 * v227 (branch `decks`; batch TR1, `docs/flags.md` (ggggggg), the user's ruling of
 * 2026-11-10): **fewer trade route rules.** No field joins the state. The rules that
 * change, all in `data/buildings.json`:
 *
 *   · the Market gives 1 trade route at any town size, and the Caravanserai gives 3;
 *   · the Lighthouse gives 1 trade route, and the Harbour gives none;
 *   · the Funduq keeps its 1 and no longer grows with its town;
 *   · `BuildingDef.routeSlotsPerPopulation` is gone, so no building's route capacity
 *     grows with its town.
 *
 * **A v226 save is refused and does not replay.** An empire's route capacity changes,
 * so a logged route can be refused, or a refused one accepted, and the trade a seat
 * runs changes from the first Market. The branch migrates nothing, for the reason given
 * under v119 in `docs/history/schema-changelog.md`.
 *
 * v228 (branch `decks`; batch DS1, `docs/plans/deck-simplification-2026-11-10.md`,
 * `docs/flags.md` (hhhhhhh), the user's ruling of 2026-11-10): **fewer Orders.** No field
 * joins the state. The rules that change, all in `data/decks/*.json`:
 *
 *   · 146 Order rows are retired: 129 of the six decks' own rows and 17 shared rows in
 *     `common.json`. Each keeps its text and effects, so a seat that holds one keeps it;
 *   · 14 Order rows move to another tier. Their text and effects do not change;
 *   · Double Time is retired, so no card is dealt in two tiers.
 *
 * **A v227 save is refused and does not replay.** A seat's pool of Orders changes at every
 * tier, so the hands a logged game drew are dealt differently. The branch migrates
 * nothing, for the reason given under v119 in `docs/history/schema-changelog.md`.
 *
 * v229 (branch `decks`; batch TR2, `docs/flags.md` (ggggggg), the user's ruling of
 * 2026-11-10): **a trade route has no term.** The changes:
 *
 *   · `TradeRoute.expiresTurn` and `TradeRoute.autoResend` leave the state, and
 *     `TradeRoute.reached` joins it. A route runs until its owner cancels it, or until a
 *     war, a plunder or a lost town ends it;
 *   · the `setAutoResend` command is gone from the union, so a v228 log that carries one
 *     names a verb this build does not know;
 *   · `cancelRoute` is refused until the caravan has reached its destination once
 *     (`cancelRouteError`, `trade.ts`);
 *   · the hire price is `rules.trade.routePriceBase` (75 gold) plus
 *     `rules.trade.routePricePerRunningRoute` (15 gold) for each route the seat has
 *     running, and a card's rider after that. It no longer follows the Trader row's
 *     production cost. `rules.trade.routeTurns` and `routePriceMultiplier` are gone;
 *   · a commercial post still takes twenty turns, now under
 *     `rules.trade.postEstablishTurns`;
 *   · adopting The Sea Ban or The Inward Roads ends the seat's routes abroad at once,
 *     and the march ends any route abroad of a seat under either one;
 *   · the `routeTerm` card rule is gone. Its one row, Venture Routes (retired), holds
 *     that clause as deferred.
 *
 * **A v228 save is refused and does not replay.** A logged route is priced, cancelled
 * and ended differently. The branch migrates nothing, for the reason given under v119
 * in `docs/history/schema-changelog.md`.
 *
 * v230 (branch `decks`; batch TT1, `docs/flags.md` (iiiiiii), the user's ruling of
 * 2026-11-10): **less authority and happiness from the tech tree, and fewer passive
 * bonuses on technologies.** No field joins or leaves the state. The rules that change:
 *
 *   · a coastal town costs as much authority as any founded town.
 *     `rules.meters.authority.coastalCity` and the `coastalCityCost` card rule are gone;
 *   · The Civil Service gives no authority and no earlier reward steps. It keeps its
 *     pay on great-person works for now (a reading in the same item). The Assize Court, The Examination Court and The Post Station
 *     give no authority. Gracia Mendes Nasi gives 5 authority, not 8;
 *   · Satrapies gives no happiness and no gold. The Silk Road lends no luxury and pays
 *     no gold on foreign routes, and the `routesImportLuxuries` rule is gone. The Public
 *     Bath gives 1 happiness, not 2;
 *   · these technology bonuses are cut: Siegecraft's town defence, Epic Poetry's
 *     culture when a unit falls, Chronology's renown and the culture on its
 *     plantations, State Workforce's cheaper workers, The Saddle's pay for pillaging,
 *     Daughter Cities' cheaper settlers and its pay on home routes, Guildhalls' wonder
 *     bonuses, Horology's science, Geomancy's extra pay on a mine with a resource, The
 *     Golden Roads' gold for each luxury (the `perEndpointLuxury` field is gone),
 *     Machinery's cheaper road step, Castellany's defence against ranged units and
 *     Steel's extra movement;
 *   · Movable Type's science and production move onto the Printing House, for the
 *     town that holds it. Bronze Panoply gives workers an extra charge.
 *
 * **A v229 save is refused and does not replay.** A logged game's yields, meters, costs
 * and moves come out differently from the first technology that changed. The branch
 * migrates nothing, for the reason given under v119 in
 * `docs/history/schema-changelog.md`.
 *
 * v231 (branch `decks`; batch G1, `docs/flags.md` (hhhhhhh), the user's ruling of
 * 2026-11-10): **twelve reworked governments.** No field joins or leaves the state.
 * The rules that change:
 *
 *   · each government at tiers 4, 10, 18 and 26 has a new signature of one or two
 *     clauses, and the tier-10 governments have new chair mixes;
 *   · tier 10 has six chairs, so the chair counts by tier are 3, 5, 6, 8 and 11;
 *   · the Aristocracy replaces Theocracy at tier 10. The Theocracy row is retired and
 *     kept as it was;
 *   · the tier-26 governments raise the seated cards of one type by 30%
 *     (`cardTypeAmplifier`, a new effect shape), and the Aristocracy cuts the renown
 *     price of a great person (`greatPersonCost`, a new card rule).
 *
 * **A v230 save is refused and does not replay.** A logged adoption seats a different
 * council and pays different yields. The branch migrates nothing, for the reason given
 * under v119 in `docs/history/schema-changelog.md`.
 *
 * v232 (branch `decks`; batch DS2, `docs/flags.md` (hhhhhhh), the user's ruling of
 * 2026-11-10): **simpler Dominion Orders.** No field joins or leaves the state. The
 * rules that change:
 *
 *   · 34 Dominion Orders and 15 shared Orders that Dominion holds with another deck
 *     have new text. Most of the simplified ones lose a clause, and some numbers
 *     change (`docs/plans/deck-simplification-2026-11-10.md`);
 *   · ten cards have a new effect, among them The General Staff, The Longbowmen,
 *     The Siege Train, The Mural Crown and The Grand Army;
 *   · four effect shapes that no row uses now are removed: the `rangedAttack`
 *     occasion, the `unmoved` and `standingInOwnTown` combat conditions, and the
 *     `ageAtMost` unit filter.
 *
 * **A v231 save is refused and does not replay.** A logged game with one of these cards
 * seated pays different yields and fights with different strengths. The branch
 * migrates nothing, for the reason given under v119 in
 * `docs/history/schema-changelog.md`.
 *
 * v233 (branch `decks`; batch DS3, `docs/flags.md` (hhhhhhh), the user's ruling of
 * 2026-11-10): **simpler Expansionist Orders.** No field joins or leaves the state.
 * The rules that change:
 *
 *   · 37 Expansionist Orders and 6 shared Orders that Expansionist holds with
 *     Commerce, Devotion or Magisterial have new text
 *     (`docs/plans/deck-simplification-2026-11-10.md`). The Terraces of Moray keeps
 *     its old row, because its new text needs a shape the game does not have;
 *   · 24 of them have a new or shorter effect. Among them: Commission: Break the
 *     Sod's reward is +1 food on farms, The Watercourses pays irrigated farms with
 *     no relay, Market Gardens pays every hex with a road, and the Keep gives no
 *     strength to the units on it;
 *   · five effect shapes that no row uses now are removed: the `standingIn` combat
 *     condition, the `riverFarmsWater` rule, the `defensive` production bonus, the
 *     `turns` of a `workAge` effect, and the `levied` narrowing on an upkeep rebate.
 *
 * **A v232 save is refused and does not replay.** A logged game with one of these cards
 * seated pays different yields and fights with different strengths. The branch
 * migrates nothing, for the reason given under v119 in
 * `docs/history/schema-changelog.md`.
 *
 * v234 (branch `decks`; batch DS4, `docs/flags.md` (hhhhhhh), the user's ruling of
 * 2026-11-10): **simpler Commerce Orders.** No field joins or leaves the state.
 * The rules that change:
 *
 *   · 31 Commerce Orders and 7 shared Orders that Commerce holds with Devotion,
 *     Scientific or Magisterial have new text
 *     (`docs/plans/deck-simplification-2026-11-10.md`). Letters of Credit and The
 *     Strongbox keep their old rows, because their new texts need rules the game
 *     does not have;
 *   · two new Tier 0 Orders are dealt: The Pack Trail (+2 gold on each trade
 *     route) and The First Caravan (a caravan when drafted). They change what a
 *     Commerce seat's first hands can draw;
 *   · 26 rows have a new or shorter effect. Among them: The Nest Egg, Bills of
 *     Exchange and Money at Work read the gold the empire makes each turn instead
 *     of the treasury, The Monopoly counts a luxury held by you alone with no
 *     number of copies, and The Capitulations' loan pays as a whole copy
 *     (`rules.trade.importedLuxuryPercent` is 100);
 *   · two readings that no row uses now are removed: a route row's `payee: 'host'`
 *     (the route fold's host grant), and the `empireBuilding` narrowing on the
 *     `queueHolds` town scope.
 *
 * **A v233 save is refused and does not replay.** A logged game with one of these cards
 * seated pays different yields, and a Commerce seat's draws move. The branch
 * migrates nothing, for the reason given under v119 in
 * `docs/history/schema-changelog.md`.
 *
 * v235 (branch `decks`; batch DS5, `docs/flags.md` (hhhhhhh), the user's ruling of
 * 2026-11-10): **simpler Devotion Orders.** No field joins or leaves the state.
 * The rules that change:
 *
 *   · 25 Devotion Orders and 6 shared Orders that Devotion holds with Scientific
 *     or Magisterial have new text
 *     (`docs/plans/deck-simplification-2026-11-10.md`). The Votive Lamp and The
 *     Pilgrim Staff are not added, because their texts need a count and a moment
 *     the game does not have;
 *   · two new Tier 0 Orders are dealt: The Household Gods (+2 faith in every
 *     town) and The First Offering (25 faith when drafted). They change what a
 *     Devotion seat's first hands can draw;
 *   · 16 rows have a new or shorter effect. Among them: The Calling pays +3 faith
 *     in the capital with no condition, The Tithe of Nations pays for every two
 *     following citizens with no Magnum Opus condition, The Holy Inquisition no
 *     longer turns back rival pressure, and Sacred Patronage no longer pays faith
 *     for a great person spent;
 *   · two empire conditions that no row uses now are removed: `noReligionFounded`
 *     and `queueHolds`. The `queueHolds` town scope stays.
 *
 * **A v234 save is refused and does not replay.** A logged game with one of these cards
 * seated pays different yields, and a Devotion seat's draws move. The branch
 * migrates nothing, for the reason given under v119 in
 * `docs/history/schema-changelog.md`.
 *
 * v236 (branch `decks`; batch DS6, `docs/flags.md` (hhhhhhh), the user's ruling of
 * 2026-11-10): **simpler Scientific Orders.** No field joins or leaves the state.
 * The rules that change:
 *
 *   · 30 Scientific Orders and 2 shared Orders that Scientific holds with
 *     Magisterial have new text (`docs/plans/deck-simplification-2026-11-10.md`).
 *     The charters' texts start with the keyword "Charter.";
 *   · two new Tier 0 Orders are dealt: The Scribes (+1 science in every town)
 *     and The Apprentices (5 science for each building finished). They change
 *     what a Scientific seat's first hands can draw;
 *   · 16 rows have a new or shorter effect. Among them: The Almanac no longer
 *     makes Libraries cheaper, The Forward Plans opens the University in any
 *     town, The Strategikon counts only an Academy, and Illuminated Treatises
 *     pays each building on its own;
 *   · the rows the charters open change too. Casting's two traits are each a
 *     plain +2 strength, the Grenadier is +1 for each charter technology known,
 *     the Bimaristan no longer heals units, and the Aldine Press no longer pays
 *     its trade routes. Niter Beds are removed, so Chemistry opens no work;
 *   · six shapes that no row uses now are removed: the `buildingCost` rule,
 *     the `townCitizensHere` combat count, the `families` of the `nearLearning`
 *     condition, the `standingTurns` of the `hasEmpireBuilding` scope, and the
 *     improvement fields `besideImprovement` and `suppliesResource`.
 *
 * **A v235 save is refused and does not replay.** A logged game with one of these cards
 * seated pays different yields, a save with Niter Beds on the board names a work
 * that no longer exists, and a Scientific seat's draws move. The branch migrates
 * nothing, for the reason given under v119 in `docs/history/schema-changelog.md`.
 *
 * v237 (branch `decks`; batch DS7, `docs/flags.md` (hhhhhhh), the user's ruling of
 * 2026-11-10): **simpler Magisterial Orders.** No field joins or leaves the state.
 * The rules that change:
 *
 *   · 23 Magisterial Orders have new text
 *     (`docs/plans/deck-simplification-2026-11-10.md`). A commission's text reads
 *     "Goal: … Reward: …", and a boon's text starts with the keyword "Boon.";
 *   · 8 rows have a new or shorter effect. Master Masons grants 30 production for
 *     each culture building finished, however it was finished, and no longer
 *     speeds Monuments. The Cornerstone gives +20% toward wonders in every town.
 *     The Guild of Masons gives +30% and costs no gold. The Laureate pays no
 *     renown. The Honoured Dead and The Learned Patron have no cap. The Wonder
 *     Commonwealth gives +35% production and food, and no culture. The Workshop
 *     at Olympia gives +3 renown a turn for each wonder;
 *   · two shapes that no row uses now are removed: the `notHasWonder` scope, and
 *     the `max` cap on a `pays` row with `basis: 'share'`.
 *
 * **A v236 save is refused and does not replay.** A logged game with one of these
 * cards seated pays different yields. The branch migrates nothing, for the reason
 * given under v119 in `docs/history/schema-changelog.md`.
 *
 * v238 (branch `decks`; batch DS8, `docs/flags.md` (hhhhhhh), the user's ruling of
 * 2026-11-10): **the card keywords.** No field joins or leaves the state. One rule
 * changes: a Boon (an Order whose whole effect is a grant paid when it is drafted,
 * `isBoon`) can no longer be seated. `slotOrderError` refuses it, as it refuses a
 * charter, so the game agrees with the keyword's rule that a Boon needs no chair.
 * Seated, a Boon did nothing, so no yield changes; but a bot or a player could
 * seat one before, and a log that did so is now refused at that command.
 *
 * **A v237 save is refused and does not replay.** The branch migrates nothing, for
 * the reason given under v119 in `docs/history/schema-changelog.md`.
 *
 * v239 (branch `decks`; batches R1 and DS9, `docs/flags.md` (jjjjjjj) and
 * (hhhhhhh), the user's rulings of 2026-11-10 and 2026-11-11): **three new
 * moments, the held cards, and the rules outside the cards.** No field joins the
 * state. What changes:
 *
 *   · three moments: a levy (the `levy` windfall occasion, with the production
 *     it paid), a purchase with gold (the `goldPurchase` tally, written by
 *     `buyWithGold`) and faith spent (the `faithSpent` windfall occasion, from
 *     `spendFaith`). The `treasuryHeld` tally and its once-a-turn writer are
 *     gone, and so is the `science` levy use, so a log that levied for science
 *     is refused at that command;
 *   · cards: The Terraces of Moray, The Strongbox, Letters of Credit (no loss of
 *     science or culture above its floor), The Apprentices (no wonders), The
 *     Scholars' Roads (no lost routes), Market Gardens (Tier II), and two new
 *     rows, The Country Fair and The Pilgrim Staff;
 *   · a tier-26 government also raises the happiness, authority and renown a
 *     seated card of its type gives;
 *   · the Chiefdom's three chairs are Wildcard chairs, a charter technology
 *     costs its column's price (`rules.research.charterPremiumPercent` is
 *     gone), and The Second Reading is dealt in Tier 0 and in Tier I.
 *
 * Every one of these moves what a logged game deals, seats, pays or charges.
 *
 * **A v238 save is refused and does not replay.** The branch migrates nothing, for
 * the reason given under v119 in `docs/history/schema-changelog.md`.
 *
 * v240 (branch `decks`; batches TT2 and RT1, `docs/flags.md` (jjjjjjj), the
 * user's rulings of 2026-11-11): **three technology changes, and a prompt to
 * renew rites.** No field joins or leaves the state. What changes:
 *
 *   · Divine Right (`theQadisCourt`) leaves the tree, with its one bonus (a
 *     captured town cost one less authority). The id leaves `TechId`, so a log
 *     that researched it is refused. Castellany now has Guildhalls as its
 *     parent, so it moves from column 10 to column 9 and costs 1960, not 3250.
 *     The Military Architecture charter row moves with it, from column 11 to
 *     column 10 (3250, not 5150), and to shelf lane 2;
 *   · the Courthouse moves from Iron Working to The Civil Service, so it costs
 *     303 production, not 231. The Civil Service no longer pays +1 food and +1
 *     production on a great person's work;
 *   · the second extra worker charge moves from Bronze Panoply to The Wheel;
 *   · End Turn can show "Renew rites" when a rite in one of the seat's towns
 *     has just ended. This is a reading of the interface only: it asks
 *     `ritesEndedAt` (`religion.ts`), which reads the entries already in
 *     `City.timed`, and the interface keeps the fact that the player closed the
 *     faith screen. No outcome turns on it.
 *
 * The first three move what a logged game researches, builds and pays.
 *
 * **A v239 save is refused and does not replay.** The branch migrates nothing, for
 * the reason given under v119 in `docs/history/schema-changelog.md`.
 *
 * v241 (branch `decks`; batch B1, `docs/flags.md` (jjjjjjj), the spec
 * `docs/plans/belief-update-2026-11-10.md`): **the belief update.** No field
 * joins or leaves the state. What changes:
 *
 *   · fourteen gods, four follower beliefs and four enhancer beliefs change
 *     what they pay, and three new rows join the pools: the gods Patron of
 *     Merchants and The Muses, and the follower belief The Alms Box. A belief
 *     hand is drawn from a larger pool, so a logged game's draws move;
 *   · Theocratic Mandate leaves the enhancer pool, and The Green Cathedral
 *     leaves the cathedral's roll, which now draws one of five patrons. Both
 *     rows stay in the table, so an id in a game still resolves;
 *   · the Gurdwara pays +1 science for every 3 citizens in place of +2 science,
 *     and the Dar-e Mehr pays +25% faith in its town and no flat faith;
 *   · the religion phase deals only the faith ladder's hand. The
 *     `periodicOffer` shape (Keeper of the Calendar's discovery hand) and the
 *     `founderTrickle` amplifier target (Apostles' doubling) lost their last
 *     rows and are removed;
 *   · a purchase rider on a town's own cards (a follower belief) now applies to
 *     a price asked in that town (The Alms Box).
 *
 * The texts of the rites and the words on the belief cards change too, and no
 * outcome turns on them.
 *
 * **A v240 save is refused and does not replay.** The branch migrates nothing, for
 * the reason given under v119 in `docs/history/schema-changelog.md`.
 *
 * v242 (branch `decks`; bot pass 3, batch BP2, `docs/flags.md` (ooooooo) B9):
 * **a record of every unit gained.** One field joins the player:
 * `Player.unitsGained`, the units of each type that `realiseItem` has brought
 * into being (trained, bought, granted free or levied). It is written beside
 * the `unitGained` tally and only ever raised. It is optional and absent until
 * the first unit, so a new game's players are unchanged.
 *
 * No rule reads it, so no outcome of a logged game moves. The bots read it for
 * how fast a seat raises units, in place of `unitsBuilt`, which counts only
 * the settler and the worker. A bot game therefore plays differently from
 * v241.
 *
 * **A v241 save is refused and does not replay.** The branch migrates nothing, for
 * the reason given under v119 in `docs/history/schema-changelog.md`.
 *
 * v243 (branch `decks`; bot pass 3, batch BP7, `docs/flags.md` (ooooooo) P9):
 * **the Forbidden City's chair.** No field joins the state. The rule that changes:
 * the Forbidden City's row carries a `slotRider` in place of its deferred line, so
 * whoever holds its town has one more Wildcard chair. The chair opens when the
 * wonder is finished (`realiseItem`), moves when the town changes hands
 * (`handOverCity`) and closes when the town is razed (`razeCityAt`). A council
 * that loses the chair is seated again as an adoption seats it.
 *
 * **A v242 save is refused and does not replay.** A seat that held the wonder now
 * has one more chair, so its council and everything it pays move. The branch
 * migrates nothing, for the reason given under v119 in
 * `docs/history/schema-changelog.md`.
 *
 * v244 (branch `decks`; bot batch BP13c, `docs/flags.md`, the bullet "A borrowed
 * luxury cannot be lent on. Ruled 2026-11-17"): **an empire lends only the copies
 * it owns.** No field joins or leaves the state. The rule that changes: the deal
 * gate (`dealSideError`) asks `lendableCopies` (`cities.ts`), the empire's own
 * copies that are not lent already, in place of `availableCopies`, which counts
 * the copies lent to it. A borrowed copy can be used and not lent, so a proposal
 * or a signature that lends one is now refused.
 *
 * **A v243 save is refused and does not replay.** A log that lent on a borrowed
 * copy is refused at that command, and a bot that wrote such a paper writes
 * another. The branch migrates nothing, for the reason given under v119 in
 * `docs/history/schema-changelog.md`.
 *
 * v245 (branch `decks`; the world clock batch, `docs/flags.md`, "Age turn-over:
 * a missing plate, the abacus motion, and a faster clock", the bullet "The clock
 * turns over sooner"): **the world's age turns over sooner.** No field joins or
 * leaves the state; two keys join `rules.wager` (`leadAges`, `shareOfSeats`).
 * The rule that changes: the countdown that closes an age starts when one living
 * seat is two ages past it, or when at least half of the living seats are one
 * age past it (`worldAge`, `worldClock.ts`). Before, it started when the floored
 * mean of every living seat's age passed it.
 *
 * **A v244 save is refused and does not replay.** Its ages would close on
 * different turns, so its wagers would be dealt and judged on different turns.
 * The branch migrates nothing, for the reason given under v119 in
 * `docs/history/schema-changelog.md`.
 *
 * v246 changes the generic Order pool. A saved draft pick stores the index of
 * the card in the offer. Replaying a v245 log could pick a different Order.
 *
 * v247 records the original work when a raid damages it. A v246 raid removed
 * the work permanently, so its command log would replay to a different state.
 *
 * v248 changes the Dominion and Magisterial draft pools and the rules for
 * wonders and council chairs. A v247 log can select a different card at the
 * same offer index and produce different yields from the same wonder.
 *
 * v249 changes the religion name draw, roster offers, Great Work yields and
 * the placement of purchased units. Old command logs use different outcomes.
 *
 * v250 changes Commerce offers and purchase prices, lumber mill yields and
 * the sites that can take a terrace. Replaying an older game would change its outcome.
 *
 * v251 changes citizen and building yields and the production prices of units.
 * Gold purchases of Great People now require the recruitment ability.
 *
 * v252 changes combat strength across a river and at sea (`docs/flags.md`, the
 * rulings of 2026-11-21). A melee attack across a river costs a flat 3 points,
 * not 20% of the attacker's strength. A land bow that shoots a ship has a flat
 * −6 and a land siege engine a flat +6, not −50% and +50%. A ship that attacks
 * an embarked unit takes no counter-blow, and no die is thrown for it. No field
 * joins or leaves the state. A v251 log replays to different fights.
 *
 * v253 adds the "fortify until healed" order (`docs/flags.md`, the rulings of
 * 2026-11-21). The `fortify` command takes an optional `untilHealed: true`, and
 * `Unit.untilHealed` joins the state. A v252 log has neither, so it replays to
 * the same board; the version moves because a v253 log does not load in an
 * older build. Nothing is migrated.
 *
 * v255 makes a plain fortified unit ask for orders again when an enemy soldier
 * comes into its sight or attacks it (`docs/flags.md`, "Rulings before the
 * beta"). `Unit.untilHealed` ('waiting' | 'woken') becomes `Unit.dugIn`
 * ('untilHealed' | 'awake'), because a plain fortified unit can now be awake,
 * and `Unit.enemyInSight` joins the state. A v254 log replays to a board with
 * these marks on it, so the saved state differs. Nothing is migrated.
 *
 * v257 changes how every town places its citizens (the user's ruling of
 * 2026-11-22, `docs/plans/beta-checklist-2026-11-21.md` section B2). The
 * default sheet weighs all six yields, and its weights change with the
 * owner's age (`rules.cities.citizenWeights`). The focus sheets give science,
 * culture and faith a small weight, and a town that the default sheet leaves
 * short of food swaps hexes toward food (`feedTown`). No field joins or
 * leaves the state. A v256 log replays to different worked hexes, so every
 * later outcome can differ. Nothing is migrated.
 */
// Version 254 changes the draft pools, purchase prices, ship placement and combat outcomes.
// Version 255 wakes a plain fortified unit for an enemy in sight; see above.
// Version 256: the Scientific and Devotion decks change seeded offers, research and rites.
// Version 257 changes where citizens work; see above.
// Version 258 changes the first-age build list, research order and culture from combat losses.
// A tier changes combat, production, camp placement and Order draws during replay.
// Version 261 changes rested healing at home and movement through city centers.
// Version 262: a barbarian camp starts with one unit (the user's ruling of 2026-11-22).
// In the same version and from the same day's rulings: a camp's muster trains a
// unit only on a 50% roll (`musterChancePercent`), a camp's raiders and thieves
// attack only within `campAttackRadius` (8) of their camp, and camps are founded
// every three turns instead of every two (`campEveryTurns`). Nothing was released
// between these changes, so they share the version.
// Version 263: a queue completes every row and technology its basket or pool pays for in one turn.
// Version 264: unrest lasts three turns in every town, and no rebels rise (the user's ruling of 2026-11-23).
// Version 265: five of the user's simpler rules of 2026-11-23 (`docs/flags.md`,
// "Eight simpler rules", items 1, 2, 3, 6 and 8). War weariness is gone. A
// happiness deficit slows growth by 75%, and at −10 or below stops it and
// lowers production, science and culture by 20%. A hex costs its ring's base
// times the buyer's age. Debt lowers science and culture by 20%. A town buys
// one unit a turn in any currency: `City.purchasedUnitTurns` (a stamp for each
// of three classes) becomes `City.purchasedUnitTurn` (one turn number). A v264
// log replays to a different state. Nothing is migrated.
// Version 266: a strategic resource in a deal carries a number of copies (the
// user's ruling of 2026-11-23, `docs/flags.md`, "Strategic resources are traded
// in a quantity"). `DealTerms.strategics` changes from a list of ids, one copy
// each, to a list of `{ id, copies }` rows (`CopyLoan`, `deals.ts`). A v265 log
// names strategic loans in the old shape, which the deal gate now refuses.
// Nothing is migrated.
// Version 267 records lifetime In play yields and optional wager milestones.
// Version 268: a meter below zero costs a share for each point (the user's
// ruling of 2026-11-25, `docs/flags.md`, "Deficits of happiness and authority:
// one slope each"). Each point of happiness below zero lowers gold, science,
// culture and faith by 2%, and each point of authority lowers production,
// science and culture by 4%, each up to 75% (`rules.meters.deficit`). The −20%
// step at −10 is gone on both meters. No field joins or leaves the state. A
// v267 log replays to different yields. Nothing is migrated.
// Version 269: commissions work from the collection, rerolls reset per hand,
// and the November synergy cards change saved command outcomes.
// Version 270: two rulings of 2026-11-26 (`docs/flags.md`, "The score" and
// "Rite prices"). A rite costs a flat price for the empire's age (15, 30, 50,
// 120 faith), so `Player.ritesStarted` leaves the state. The great rite
// (command `greatRite`) starts one rite in every town of an empire that holds a
// holy city, for half a rite's price a town, with no prophet; the prophet's
// `empireRite` act and command are gone. `PlayerStatecraft.inPlayMeterTallies`
// joins the state: the renown, happiness and authority that sources in play
// gave, summed once a turn, which the score reads. A v269 log replays to
// different rite prices and bot choices. Nothing is migrated.
// Version 271: an offer that nobody answers ends after `rules.war.offerTurns`
// (10) turns and counts as a refusal (the default in `docs/flags.md`, "Foreign
// courts and Caravans: the user's comments on the second pass"). Each
// `DealProposal` carries `untilTurn`, an absolute turn, and the diplomacy
// phase takes the offer off at the end of its last turn (`endLapsedProposals`).
// A v270 log replays to different offers and bot choices. Nothing is migrated.
// Version 272 also removes retired content and its saved state. Start a fresh game.
// Version 273: the religion rulings of 2026-11-27 (`docs/flags.md`, "Playtest
// notes and rulings of 2026-11-27", part A). An apostle may raise a mission
// (command `buildMission`) on land no empire owns, and `Tile.missionFaith`
// joins the state: the religion the mission presses, written and cleared only
// beside `Tile.improvement` by `raiseImprovement` and `razeImprovement`. A
// following capital presses at twice a town's strength, and a following town
// joined by road presses again. A v272 log replays to different pressure and
// bot choices. Nothing is migrated.
// Version 273 also carries parts B and G of the same rulings: no worker may
// build Floating Gardens (the row is `retired`; a garden on the board stays),
// Currency grants one trade route, and the Colossus, Machu Picchu and the
// Great Stelae of Aksum grant two each. No field joins the state.
// Version 274 combines those rules with Age V, the Great Work and calibrated
// wagers. Both development branches used 273, so neither format may load here.
// Version 275: the Survey action is removed (the user's ruling of 2026-11-27,
// `docs/plans/age-four-and-tiers-build-2026-11-27.md`, batch 3). The command
// `prospect` is gone, and `Tile.vein`, `Tile.surveyed` and `Tile.surfacedBy`
// leave the state. A v274 save does not load here. Start a new game. The same
// version carries the rest of that build's rows: the age IV buildings and
// technologies, the production ladder of improvements, the three alchemy
// buildings that replace the bead buildings, and the card tiers.
// Version 276: `GameState.chronicle` joins the state (the user's ruling of
// 2026-11-27, `docs/flags.md`, "Ledger and Census, final design"). A new phase
// at the end of each turn, `chronicle` (`src/sim/chronicle.ts`), adds one row:
// eleven whole numbers for each empire still in the game. No rule reads it, so
// a v275 log replays to the same outcomes, with the rows added. The version
// moves because the phase raises the revision once more each turn. The field
// is optional: a state with no list starts one at its next turn.
// Version 277: the last two age V technologies (the user's ruling of
// 2026-11-27, `docs/flags.md`, "age 5 beads yes"). Aqua Regia opens the
// Basilisk and the Arquebusier and pays a bead for the first city an empire
// captures after it and one for each rival's original capital. Automata opens
// Leonardo's Knight (bought with gold only, no upkeep) and The Brazen Head (an
// empire building that pays a bead). The Trebuchet and the Hwacha now upgrade to
// the Basilisk, and the Fire Lance to the Arquebusier. `BeadClaim.cityId` joins the state:
// the town whose capture paid a rival capital's bead, absent on every other
// claim. A v276 log replays to different upgrades, city strengths and bot
// choices. Nothing is migrated.
// Version 278: the census kinds (the user's ruling of 2026-11-27, `docs/flags.md`,
// "The census kinds"). The `beads` census is gone. The `followers` census is
// drawn only from world age III on (`rules.census.fromAge`). Three kinds join:
// `cardYields` (the yields the seat's government, Doctrines and Orders pay it
// a turn), `landHeld` (hexes its towns own) and `wondersHeld`. The leader's
// Triumph pays five renown times the world's age, and `EarnedTriumph.worldAge`
// joins the state on that row. A v277 save does not load here: its census
// register may name `beads`, and its log replays to different census kinds and
// renown. Start a new game. Nothing is migrated.
// Version 279: the first round of balance changes (the user's rulings of
// 2026-12-03, `docs/flags.md`, "Balance, first round"). Twenty-three card,
// leader and building rows change their figures or rules. `OrderTally.seen`
// joins the state for The Changing Council. A v278 log replays to different
// yields and bot choices. Nothing is migrated.
// Version 280: the Orrery (the user's ruling of 2026-12-03, the last line of
// `docs/flags.md`'s first balance round). It gives +3 science, +2 renown
// toward great scholars and +10% science; only the +10% doubles when its town
// owns a mountain hex. The mountain-gated science and renown lines are gone. A
// v279 log replays to different yields and renown. Nothing is migrated.
// Version 281: wagers are tracks and beads have no cap (the user's rulings of
// 2026-12-15, `docs/flags.md`). A wager pick names a metric and no mark, each
// mark reached pays one bead, `awardBead` no longer stops at seven, Projection
// asks for no beads, and each bead adds to Great Work points. A v280 log
// replays to different beads and bot choices. Nothing is migrated.
// Version 282: a trade route records the hexes its caravan walks
// (`TradeRoute.hexes`, the user's ruling of 2026-12-16, `docs/flags.md`), and
// the Commerce notes of that date change the small set and the Shrine. A v281
// log replays to different yields and bot choices. Nothing is migrated.
// Version 283: each one-time payout of a card is recorded for the screen and
// added to a lifetime tally, and both tallies are written down at each new age
// (`cardPayouts.ts`, the user's ruling of 2026-12-16, `docs/flags.md`). The
// new fields are on `PlayerStatecraft`. Nothing is migrated.
// Version 284: the Commerce Doctrines are rebuilt to the build list of
// 2026-12-16 (`docs/plans/commerce-doctrines-build-2026-12-16.md`). Eight
// Doctrines are new, eight change, and three are retired. `City.buildingCopies`
// joins the state for The New Exchange, and the `buyResearch` command joins
// the log for The Longitude Prize. A v283 log replays to different yields and
// bot choices. Nothing is migrated.
// Version 285: city projects complete (the user's rulings of 2026-12-20,
// `docs/plans/city-projects-2026-12-20.md`). Tithes, Scholarship and Pageants
// are replaced by five projects, one for each yield except production. A
// project costs a figure by its owner's age, leaves the queue when it is paid,
// and pays a burst of its yield, renown and a ten-turn effect on its town. The
// scholar's, artist's and merchant's acts hold a project in every town in
// place of turns of income, and the engineer's holds one in its town. No field
// joins the state, but a v284 log names project ids this build does not know
// and replays to different yields. Nothing is migrated.
// Version 286: town buildings for each age (the user's rulings of 2026-12-21,
// `docs/plans/town-buildings-2026-12-21.md`). Seven buildings are new, seven
// move to other technologies, the old Temple row is now the Altar (id `altar`)
// and a new Temple row opens at Theology. The Amphitheater row is now the
// Festival Court (id `festivalCourt`). No building needs another building,
// the Shrine and the Gymnasium count as two kinds, and a Cathedral needs a
// town that follows a religion. A v285 log names a `temple` that is now a
// different building and an `amphitheater` that no longer exists, and
// replays to different yields. Nothing is migrated.
// Version 287. A government milestone replaces the regular Order hand.
// Earlier logs picked an extra card and used different random draws.
// Version 288. A Reform opens the next tier, and the draft count no longer does
// (`docs/plans/draft-reform-2026-12-23.md`). Draft prices changed, so an earlier
// log deals different hands.
// Version 289. A hand is dealt from one pool, and Pass is gone (the user,
// 2026-12-23, `docs/plans/draft-reform-2026-12-23.md`). The command
// `skipOrderOffer` and the field `PlayerStatecraft.orderSkips` are removed, and
// `OrderOffer.positions` with them. An earlier log deals different hands and may
// hold a command this build does not know. Start a new game. Nothing is migrated.
// Version 290. A mission stands in a town (`City.missions`), an apostle walks to
// it by itself (`Unit.missionTo`), and Proclaim is gone
// (`docs/plans/missions-2026-12-23.md`). The command `openMission` replaces
// `proclaim` and `buildMission`, and `Tile.missionFaith` is removed. Start a new
// game. Nothing is migrated.
// Version 291. Independent towns (`docs/plans/independent-towns-2026-12-23.md`).
// `GameConfig.independents` places them, each has a seat of its own
// (`Player.independent`), and `GameState.independents` holds their quests and
// patrons. Start a new game. Nothing is migrated.
// Version 292. Friendship and alliances (`docs/plans/alliances-2026-12-23.md`):
// `GameState.pacts` and `GameState.pactProposals`. Start a new game. Nothing is
// migrated.
// Version 293. The deck rework of Tiers 0 to II
// (`docs/plans/deck-rework-build-2026-12-24.md`). The pools and the Doctrines
// changed, so an earlier log deals different hands. New fields:
// `Player.questsCompleted`, `Unit.bought`, `Tile.boughtWithFaith` and
// `IndependentTown.nextLevyTurn`. Start a new game. Nothing is migrated.
// Version 294. The League of Cities and The Two Capitals also pay a belief that
// pays the capital (the user, 2026-12-25). An earlier log replays to different
// yields. Start a new game. Nothing is migrated.
// Version 295. Thirteen stronger Devotion and Commerce cards for Tiers 0 to II
// (`docs/flags.md`, "Devotion and Commerce buffs"). An earlier log replays to
// different yields. Start a new game. Nothing is migrated.
// Version 296. The Captured Arms pays double, and a barbarian that joins under
// Blood Brothers counts as a kill and may also join after it attacks you (the
// user, 2026-12-25). An earlier log replays differently. Start a new game.
// Nothing is migrated.
// Version 297. An empire falls with its last city, and its units join the
// barbarians (the user, 2026-12-25). Games started from the court setup now
// have independent towns. Start a new game. Nothing is migrated.
// Version 298. A card's one-time payout fills its bar on the trigger (the user,
// 2026-12-25): every bar is settled after each command and each phase, and food
// adds as many citizens as it pays for. An earlier log replays differently.
// Start a new game. Nothing is migrated.
// Version 299. A connected town is a town that holds its owner's established
// trading post; roads do not decide it (the user, 2026-12-26). The Road Home
// gives each founded town a post, and a captured town gets nothing. An earlier
// log replays differently. Start a new game. Nothing is migrated.
// Version 300. A Reform may open a tier at most one above the seat's research
// age (the user, 2026-12-26). An earlier log can hold a Reform that is now
// refused. Start a new game. Nothing is migrated.
// Version 301. Tiers III, IV and V have a price in culture
// (`meter.upgradePrice`), and a seat that pays it is dealt no hand for culture
// (the user, 2026-12-26). New field: `PlayerStatecraft.upgrading`. An earlier log
// replays differently. Start a new game. Nothing is migrated.
// Version 302. Tiers I and II have a price in culture too (the user, 2026-12-27),
// and the Tier III cards of `docs/plans/tier-three-build-2026-12-27.md` are dealt.
// New fields: `Unit.lastShotTurn`, `City.purchasedExtraTurn`, `City.joined` and
// `Player.technologyTurn`. `PlayerStatecraft.commissionsFulfilled` may hold one
// commission more than once, and a fulfilled commission keeps no tally.
// An earlier log replays differently. Start a new game. Nothing is migrated.
// Version 303. The Tier IV cards of `docs/plans/tier-four-build-2026-12-27.md` are
// dealt. New fields: `Player.projectsHeld`, `Player.merchantLedger`,
// `PlayerStatecraft.cardNews`, `PlayerStatecraft.queueFinishes` and
// `OrderOffer.picksLeft`. New command: `passOrderHand`. The commands `buyRoute`,
// `buyResearch` and `purchaseGreatPersonOffer` may name a `currency`.
// An earlier log replays differently. Start a new game. Nothing is migrated.
// Version 304. Ninety Orders change chair type. An older log can seat an Order
// in a chair it no longer fits or apply a different government bonus.
// Start a new game. Nothing is migrated.
export const SCHEMA_VERSION = 304;

/**
 * One effect that expires on a city or a unit
 * (ledger Entry XXVIII).
 *
 * **The whole subsystem is this type plus one comparison.** `expiresTurn` is an
 * absolute turn and the reading is `state.turn < expiresTurn`; nothing anywhere
 * decrements anything. That is `SlottedOrder.sealedUntil`'s lesson taken as a
 * rule: a countdown is state that has to be ticked, a phase that ticks it is a
 * phase that can be skipped, run twice or run in the wrong order, and a turn
 * number is *compared* instead of maintained. `pruneTimedEffects` (`turn.ts`)
 * exists only to stop dead paper accumulating in a save — deleting nothing would
 * change no outcome, which is exactly the property that makes it safe.
 *
 * `effect` is an ordinary `CardEffect` and is read by the **same evaluators**
 * that read a slotted Order's: a timed city percentage joins `foldCityStages`, a
 * timed strength line joins `planCombat`'s list, a timed border percentage joins
 * the borders channel, a timed tile line joins `explainTileYield`'s. There is no
 * second interpretation of a card effect anywhere in the game, and a rite is not
 * about to be the first (see `statecraft.ts`, `liveCityEffects`).
 *
 * `card` is the rite it came from, so the line labels itself off the one table
 * — "Rite · Omen Reading (12 turns left)" — and a saved game carries a name
 * rather than a sentence.
 */
export interface TimedEffect {
  /** A town can change hands while the benefit still belongs to the player who paid for it. */
  beneficiaryId?: number;
  /** A rite counts again at fixed intervals measured from this turn. */
  /** Each town that gave a unit this rite and the turn it started. */
  riteSources?: { cityId: number; started: number }[];
  realmRite?: true;
  startedTurn?: number;
  /** The rite (a `CardId`, see `statecraftData.ts`) that stamped this. */
  card: CardId;
  effect: CardEffect;
  /** Live while `state.turn < expiresTurn`. Never a countdown. */
  expiresTurn: number;
}

// --- players ----------------------------------------------------------------

/** What the caller asks for; `newGame` turns each spec into a `Player`. */
export interface PlayerSpec {
  name: string;
  /** CSS colour string. The simulation never interprets it; the UI does. */
  color: string;
  /**
   * The seat's **second** ink — the device and the trim, where `color` is the
   * field (batch H7, `docs/flags.md` (oooo)).
   *
   * `charge`'s sibling in every respect, and deliberately so: a CSS string the
   * simulation never interprets, **config** rather than state, written only when
   * it is named. A seat under a figure takes the figure's pair
   * (`LeaderColors`, copied on at the table by `seatLeaders`); a plain seat
   * carries the palette's ink here and **no key at all** there, and every
   * surface falls back through the one door that decides it (`seatInks` in
   * `src/art/seatInks.ts`).
   *
   * **No schema bump**, and the argument is `charge`'s exactly: `normalizeConfig`
   * writes the key only when it is there, so a roster from before the pair
   * existed normalises byte-identically, and nothing in `src/sim/` reads the
   * field, so no outcome can turn on it.
   */
  secondary?: string;
  /**
   * The seat's heraldic charge — a crescent, a stag, a key — as a plain string.
   * The simulation never interprets it; the renderer and the interface do (see
   * `src/art/heraldryMarks.ts`, which owns the twelve ids and the drawings).
   *
   * `color`'s sibling in every respect, and deliberately so. It is **config**,
   * which is what makes it replay-safe: a save is `{config, log}`, so a game
   * reloaded a year later flies the banners it was started with rather than
   * whatever the fallback order happens to be by then.
   *
   * Optional, and absent means *by seat order* (`heraldryFor`) exactly as an
   * unrecognised colour means by seat order. That is what let heraldry arrive
   * without a line changing in setup, and it is why **no schema bump** was
   * needed: `normalizeConfig` writes the key only when it is there, so a config
   * that never heard of charges normalises byte-identically to one from before
   * they existed — and nothing in `src/sim/` reads the field, so no outcome can
   * turn on it.
   */
  charge?: string;
  /**
   * Which way a seat *nobody is sitting in* plays — `'wide'`, `'tall'`,
   * `'zealot'`, `'warmonger'`, or absent for the balanced default.
   *
   * `charge`'s sibling in every respect, and for `charge`'s reasons. It is
   * **config**, so a game saved today replays a year from now with the same
   * seats playing the same way rather than whatever the default has become; it
   * is an **uninterpreted string** here, because the simulation must never read
   * it — the roster of personas lives in `data/ai.json` and is `src/ai/`'s
   * business alone (`aiConfigFor`).
   *
   * **No schema bump**, and the argument is exact: a persona drives the *bot*,
   * not the reducer, and an old save replays its command log without ever
   * running one. `normalizeConfig` writes the key only when it is there, so a
   * config that never heard of personas normalises byte-identically to one from
   * before they existed.
   */
  persona?: string;
  /**
   * The **figure** in this chair — `'pachacuti'`, `'mithridates'`, … — or absent
   * for a seat under nobody.
   *
   * `charge`'s and `persona`'s sibling in shape and its opposite in one respect
   * that has to be said out loud: this one **is read by the generator**. A
   * leader carries a start bias (`data/leaders.json`, `leaderData.ts`), and the
   * three stages of it decide where the seat stands, what the scatter puts near
   * it and what the fairness pass furnishes it with — see `docs/flags.md`
   * (cccc). So a roster's figures are an input to the *map*, exactly as the
   * seed and the override sheet are.
   *
   * That is replay-safe for the same reason those two are, and only because of
   * it: the world is generated from the config, a save is `{config, log}`, and
   * the roster is in the config. **No schema bump**, and the argument is exact —
   * `normalizeConfig` writes the key only when it is there, a config that never
   * heard of leaders normalises byte-identically to one from before they
   * existed, and a leaderless roster generates the map it always generated (see
   * `chooseStartPositionsFor` and `placeResources`, both of which take the
   * untouched path when nobody is seated).
   *
   * Refused by `validateConfig` when it names a figure the sheet does not
   * carry, rather than ignored: a leader that quietly did nothing would be a
   * player who chose Modu and got somebody else's steppe.
   */
  leader?: LeaderId;
  /**
   * **The decks this seat draws from**, or absent to take the figure's own
   * (`leaderDecks`: the row's two, or all six for the rainbow and for a seat
   * under nobody). The decks rework's one config override (D1a: *"config may
   * override per seat; default from the leader"*), so a harness or a test may
   * seat a plain chair under any pair without naming a figure.
   *
   * Read by `newGame` alone, into `Player.decks`; the map never asks. Refused
   * by `validateConfig` when it names a deck the six do not include, or names
   * one twice, or names none at all — a seat with no deck would draft from the
   * commons alone for a whole game. Written by `normalizeConfig` only when it
   * is named, `leader`'s rule, so a config that never heard of decks
   * normalises byte-identically.
   */
  decks?: DeckId[];
  /** Defaults to false — the caller decides who sits at the keyboard. */
  isHuman?: boolean;
}

/**
 * One great person this empire has spent, and whether their legacy still speaks.
 *
 * **A legacy is history, and history is never deleted** (the 2026-08-28 ruling
 * that revoked the "nothing revokes a legacy" trap). Three ratified rows lose
 * their ability on an occasion — Archimedes when an enemy walks into his city,
 * Hypatia the first turn the realm turns ugly, Boudica when her age closes — and
 * the mechanism is a *mark*, not a splice: the record stays in spend order, the
 * roll of who served this empire stays exactly what it was, and only
 * `liveEffects` stops reading a revoked row.
 *
 * `age` is the empire's era at the moment the person was spent, and it is here
 * for exactly one revocation: "only during the age she was recruited in" is a
 * comparison against a stamp, in the `TimedEffect` tradition — an absolute
 * number, compared, never a counter anything has to tick.
 */
interface LegacyRecord {
  id: GreatPersonId;
  /** The empire's era (`highestAge`) when this person was spent. */
  age: number;
  /**
   * Present once the occasion on the row has happened. **Never removed** — the
   * key is the whole of the mechanism, and a legacy that came back would be a
   * fourth state nothing in the design asks for.
   */
  revoked?: true;
}

export interface Player {
  /** Endgame points and choices. Absent until this player contributes. */
  work?: GreatWorkProgress;
  /** Stable id, equal to the player's index in `GameState.players`. */
  id: number;
  name: string;
  color: string;
  /**
   * The seat's second ink, copied from its spec. Absent means *the board's own
   * ink* — see `PlayerSpec.secondary`, and `seatInks`, which is the one place
   * that fallback is decided.
   *
   * Uninterpreted here for `color`'s reason, and it must stay that way.
   */
  secondary?: string;
  /**
   * The seat's heraldic charge, copied from its spec. Absent means *by seat
   * order* — see `PlayerSpec.charge`, which carries the whole argument.
   *
   * Uninterpreted here for `color`'s reason, and it must stay that way: the day
   * a rule reads this field it stops being decoration and starts being a schema
   * bump.
   */
  charge?: string;
  /**
   * The seat's bot persona, copied from its spec. Absent means balanced — see
   * `PlayerSpec.persona`, which carries the whole argument.
   *
   * Uninterpreted here for `charge`'s reason, and it must stay that way: the day
   * a *rule* reads this field the bot stops being a reader of the state and
   * starts being part of it, and that is a schema bump.
   */
  persona?: string;
  isHuman: boolean;
  /** Treasury. Every city's gold lands here; nothing spends it yet. */
  gold: number;
  /**
   * Science banked toward the current technology. A pool rather than a per-turn
   * rate because research is bought, not rented.
   *
   * Since schema 111 it is the **current technology's bucket** and not a pool
   * that follows the aim: what is in here belongs to `researching`, and the
   * moment the aim moves it is parked in `techProgress` under the technology it
   * was spent on (`aimResearchAt`, the one seam). An empire that has aimed at
   * nothing banks here too — beakers with no name on them yet — and those join
   * whatever is chosen next, which is what they always did.
   *
   * See the model note in `tech.ts`.
   */
  sciencePool: number;
  /**
   * **Beakers committed to a technology the empire is not aimed at** — the rest
   * of schema 111's answer to *"swapping to a different tech shouldn't allow
   * you to keep your technology progress on the new tech"* (`docs/flags.md`
   * (www)).
   *
   * Progress is kept with the thing it was spent on rather than lost: a seat
   * that puts Bronzeworking down at forty beakers to answer a war finds forty
   * beakers still standing there when it comes back. `sciencePool` is the
   * current aim's bucket and this is every other bucket, so between them they
   * are "progress per technology" and no beaker is in two places at once.
   *
   * Presence is the state and the key is **deleted** rather than zeroed, which
   * is `researchQueue`'s convention and is here for its reasons: an empire that
   * never switched serialises exactly as it did before the field existed, and a
   * completed technology's bucket is swept the moment it lands rather than
   * lingering as a bank nobody can ever spend. Written by `aimResearchAt`,
   * `settleResearch` and `bankTowardTech` (Dominion batch D5, Copying the
   * Enemy) and nowhere else; read through `bankedTowardTech`.
   */
  techProgress?: Partial<Record<TechId, number>>;
  /**
   * Culture banked toward the next Statecraft draft — and **the basket itself**,
   * not a running total beside one (see `PlayerStatecraft`, which deliberately
   * has no basket field of its own).
   *
   * Spent by the `statecraft` phase, which deducts the draft's cost and leaves
   * the overflow here toward the next one. Border culture is a **separate
   * channel** (`City.culture`) and is not touched: one turn's culture fills a
   * city's border basket and this pool in parallel, exactly as it did before
   * anything spent either.
   */
  culturePool: number;
  /**
   * Faith banked by every temple hill, incense grove and jade seam the empire
   * works — and **spent on augurs** (ledger Entry XXVIII).
   *
   * It shipped as a deliberate half-system: faith is a *tile* yield in the
   * ratified luxury table — incense pays it where it grows, jade pays it out of
   * the rock — so either the algebra carried it or four rows shipped with their
   * signature quietly deleted. The pool filled, the top bar showed it, and the
   * hover said out loud that the faithful were gathering and their purpose came
   * later. That was an honest empty room; a number that silently did nothing
   * would not have been.
   *
   * The room is furnished now. `purchaseUnit` charges this pool through
   * `explainPurchaseCost` (`religion.ts`), which is the only thing that spends
   * it — augurs, and nothing else, because "keep faith legible" is the design
   * (`docs/deprecated/religion.md`). The hover's note is *gone* rather than reworded,
   * exactly as it promised.
   *
   * A pool rather than a rate, exactly as `sciencePool` and `culturePool` are:
   * what spends it spends a bank, not an income.
   */
  faithPool: number;
  /**
   * The technology `sciencePool` is currently aimed at, or `null` when the
   * player has not chosen one. Set by the `chooseResearch` command and cleared
   * by `advanceResearch` the moment the tech completes.
   */
  researching: TechId | null;
  /**
   * What this player has lined up **after** `researching`, in the order it will
   * be learnt. Absent means nothing is queued.
   *
   * Presence is the state, which is `Unit.path`'s convention and is here for the
   * same two reasons: an empire that never queued anything serialises exactly as
   * it did before this field existed, and a state that reaches this build with
   * no key at all reads as an empty queue rather than as a crash. Every read goes
   * through `researchPlan` (`tech.ts`), which is where the `?? []` lives.
   *
   * The head is deliberately **not** in here. `researching` is still the whole of
   * "what the beakers are aimed at" — switching is still free and lossless, the
   * pool is still the progress — and this is only what follows, so nothing that
   * asked `researching` before has to learn a second question. The invariant that
   * makes the End Turn blocker still correct is the other half of that split: a
   * non-empty queue always has a head, because the only two writers
   * (`writeResearchPlan` and `promoteResearchQueue`) fill `researching` from the
   * front of the plan and delete this key the moment nothing is left behind it.
   */
  researchQueue?: TechId[];
  /**
   * Technologies this player holds, in the order they completed.
   *
   * On the player rather than in a parallel array on the state, unlike
   * `turnEnded`: this is a fact *about a player* that outlives every turn, and
   * an array indexed by id would be a second length invariant to keep in step
   * (see the `turnEnded` trap in CLAUDE.md). An array rather than a `Set`
   * because the state has to survive `JSON.stringify`, and because iteration
   * order that is part of the state is iteration order a replay reproduces.
   *
   * Seeded from `rules.research.startingTechs`, so a new city can build
   * something on turn one.
   */
  techsResearched: TechId[];
  /**
   * **The turn in which this empire's newest technology counts as completed**,
   * or absent before its first (The War Academies). Written only by
   * `settleResearch` (`tech.ts`). A technology completed during a turn is stamped
   * with that turn. One completed while the turn ends is stamped with the next
   * turn, the first in which the player can use it.
   */
  technologyTurn?: number;
  researchRepeats?: Partial<Record<TechId, number>>;
  techOffers?: { source: CardId; options: TechId[] }[];
  /**
   * Every seat this empire has **met**, in seat order — and it is a memory, not
   * a reading of the board (user, 2026-09-04: *"meeting should be permanent, and
   * only need to sight a unit or tile the player owns once"*; schema 64).
   *
   * This is the field `hasMetSeat`'s docblock said would have to exist. Meeting
   * was derived from four things the board still draws, and the honest gap in
   * that reading was written down beside it: nothing remembers a column that
   * walked past a scout and walked away, so a meeting made by a fleeting
   * sighting *lapsed* with the sighting. A meeting is not the kind of fact that
   * can be un-happened, so it is stored.
   *
   * **Sorted ascending, and an array rather than a `Set`** — `techsResearched`'
   * two reasons exactly: the state has to survive `JSON.stringify`, and an
   * order that is part of the state is an order a replay has to reproduce. Sorted
   * rather than in the order the meetings happened, because two seats met on one
   * sweep would otherwise serialise in the order the sweep happened to visit
   * them.
   *
   * **Written in one place** — `recordMeetings` (`visibility.ts`), off the same
   * `lit` set the fog and the city memory are folded from, so a meeting happens
   * exactly when a seat can *see* something: a piece of theirs, or ground their
   * towns own. Every mover already ends inside a recompute, so there is no seam
   * to remember to hook.
   *
   * **The wild is never met and never meets.** It is a seat, and it is nobody's
   * acquaintance: `realPlayers` keeps it off every roster a screen draws, so a
   * stored meeting with it would be a row nothing prints and a fact nothing
   * asks. `hasMetSeat`'s live clauses still answer for a barbarian under your
   * eye, which is what the combat forecast wants; this register simply never
   * grows for it, on either side.
   *
   * Nothing ever removes an id. That is the whole of the ruling.
   */
  metSeats: number[];
  /**
   * How many of each escalating unit type — settler and worker, today — this
   * player has *completed from production or bought*, keyed by `UnitTypeId`.
   * The multiplier in `explainUnitCost` (`cities.ts`), one ladder per type
   * rather than one shared ladder (schema 31; the settler-only reading was
   * `Player.settlersBuilt`, a single counter).
   *
   * Presence is the state, exactly as `Unit.path` and `researchQueue` are: a
   * type never built has no key rather than a zero, so an empire that has
   * founded no city and trained no worker serialises as it did before either
   * type could escalate.
   *
   * "Built" is meant strictly, and the two exclusions are the rule rather than
   * an oversight. The settler a player opens the game holding was never paid
   * for, so it does not make the next one dearer; a unit taken off a rival on
   * the battlefield was paid for by *them*, and capturing one is already its
   * own kind of expensive — captured units never reach this counter because
   * `captureUnit` never calls `realiseItem`. `realiseItem` is the *only* place
   * any key here climbs, for both a completion and a purchase, and it skips a
   * free grant (`options.free`) for the same reason a capture is skipped: a
   * gift was not *built*.
   *
   * On the player rather than derived from the board because it can never be
   * derived: a settler is *consumed* when it founds, so counting the ones
   * standing around would price the fourth city like the first.
   */
  unitsBuilt: Partial<Record<UnitTypeId, number>>;
  /**
   * **How many units of each type this player has ever gained**, keyed by
   * `UnitTypeId` (bot pass 3, batch BP2; `docs/flags.md` (ooooooo) B9).
   *
   * One for each unit `realiseItem` (`cities.ts`) brings into being: trained,
   * bought, granted free, or levied as a conscript. This is the moment the
   * `unitGained` tally counts, so the two agree. A unit taken from another
   * empire, a great person and the units a player starts with do not pass
   * through `realiseItem`, so they do not count.
   *
   * It is not `unitsBuilt`. That field counts only the types that carry an
   * escalation ladder (the settler and the worker), and only the ones paid
   * for, because it sets their price. No price reads this field. The bots read
   * it for how fast a seat raises units of a kind (a card that pays when a
   * soldier is trained, the warscore's losses), which `unitsBuilt` cannot
   * answer: it never counts a soldier.
   *
   * Stored, because a unit that has died, been disbanded or founded a town is
   * gone from the board. Written only in `realiseItem`, and only ever raised.
   * Absent until the first unit, and a type never gained has no key, so a
   * player that has gained nothing serialises as it did before the field
   * existed.
   */
  unitsGained?: Partial<Record<UnitTypeId, number>>;
  /**
   * How many tiles this player has ever bought with gold (`purchaseTile`).
   *
   * A lifetime count that the beads and the bots read. It no longer raises the
   * price of a hex: the surcharge for each hex bought before was removed by the
   * user's ruling of 2026-11-23 (`docs/flags.md`, "Eight simpler rules"). Kept
   * on the player for `unitsBuilt`'s reason — it can never be derived from
   * the board, because a bought tile is indistinguishable from a tile culture
   * claimed the moment the gold has left the treasury.
   *
   * Nothing lowers it. Losing the ground does not refund the habit.
   */
  tilesPurchased: number;
  /**
   * How many barbarian camps this player has ever **burnt out**
   * (`arriveOnTile`, the one seam that clears one).
   *
   * `tilesPurchased`' twin one verb over, and it is on the player for that
   * counter's reason exactly: it can never be derived from the board, because a
   * cleared camp leaves *nothing behind* — that is what clearing one means. The
   * board can answer "how many camps still stand" (`visibleCamps`) and "how many
   * have I found" (`discoveredCamps`, off the monotone fog); only a record can
   * answer "how many did I ride down".
   *
   * Nothing lowers it. The Last Hunt is a tally of a life's work, and a hunt
   * that stopped counting when the steppe emptied would be a card that punishes
   * finishing the job.
   */
  campsCleared: number;
  /**
   * **Every coin this empire has spent buying something** — the almoner's
   * ledger, and `CountKind`'s `goldSpent` (Cosimo de' Medici, batch GP2).
   *
   * `tilesPurchased`' and `campsCleared`' third, and on the player for their
   * reason exactly: it can never be derived from the board. A treasury says what
   * is *in* it; nothing anywhere says what has gone out of it, and coin that has
   * been spent leaves no wheat field and no scorched camp behind to count.
   *
   * **A player's own act, for a thing.** Written at the five seams where gold
   * leaves the treasury because somebody chose to buy something — `purchaseItemAt`
   * and `contributeAt` (`purchase.ts`), `purchaseTileAt` (`cities.ts`),
   * `applyBuyRoute` (`commands.ts`) and the gold arm of `chargeBank`
   * (`greatPeople.ts`) — all of them through `spendGold`, which is the one
   * subtraction that raises it. Since batch R1 every one of them but
   * `contributeAt` goes through `buyWithGold`, which also writes the
   * `goldPurchase` moment. Two `gold -=` are deliberately **not** among
   * them: an army's retooling (`upgradeUnits`, `tech.ts`) is upkeep and nobody
   * pressed a button for it, and a lump across the diplomacy table
   * (`payLump`, `diplomacy.ts`) is a transfer between treasuries rather than a
   * purchase — the coin is still in the world. Maintenance and arrears never
   * touch the treasury field at all; they are lines of `explainEmpireGold`.
   *
   * Not `TallyOccasion`'s `goldSpent`, which writes the same moment down for a
   * different holder: a tally belongs to a **card in a chair** and grows only
   * while it sits there, so a legacy — which sits in no chair — could never read
   * one. Two records of one moment, each answering the question its own holder
   * can ask, and the two seams that keep both do it side by side.
   *
   * Nothing lowers it. A refund is not a thing, and an empire that sold its
   * habit back would be an empire the card stopped paying.
   */
  goldSpent: number;
  /**
   * **The count The Welser House keeps** (`spendingCallsMerchants`): `from` is
   * `goldSpent` when the rule first held, and `called` is the number of great
   * merchants it has called since. Present only while the rule holds, so a
   * Doctrine left and taken again starts a new count. `payMerchantLedgers`
   * (`freshPayouts.ts`) is the only writer.
   */
  merchantLedger?: { from: number; called: number };
  /** City projects finished by this empire's towns. Absent before the first. An independent town's quest counts it. */
  projectsCompleted?: number;
  /**
   * How many times this empire has held each city project since the start of the
   * game: a project a town finished, and one a great person's act held in a
   * town, once for each town. Written by `announceProjectHeld` alone. Absent
   * before the first. The Annals of the School reads it.
   */
  projectsHeld?: Partial<Record<ProjectId, number>>;
  /**
   * Independent towns' quests completed in this game, over every town. Absent
   * before the first. Written by `runQuest` alone, and nothing lowers it.
   */
  questsCompleted?: number;
  /** Purchases still count after their town changes hands. */
  buildingsBoughtWithGold?: number;
  buildingsBoughtWithFaith?: number;
  /**
   * **Every point of faith this empire has spent** (Devotion batch DV3, The
   * Book of Life; `CountKind`'s `faithSpent`). The twin of `goldSpent` for the
   * other bank, and on the player for the same reason: faith that has been
   * spent leaves nothing on the board to count.
   *
   * Raised only by `spendFaith`, which is the one subtraction from
   * `faithPool`. The triage's reading 13 counts every place faith leaves the
   * bank, and there are seven: the gods the ladder buys (`openFaithLadder`),
   * a reroll (`settleReroll`), a town's rite and the great rite
   * (`performRiteAt`, `greatRiteAt`), a great-person draft bought with faith
   * (`chargeBank`), and a purchase or a contribution to a build
   * (`purchaseItemAt`, `contributeAt`). The record takes what actually left
   * the bank, so a rite or a reroll that the bank could not fully cover
   * counts only what was paid.
   *
   * Present from turn one, at nought, as `goldSpent` is. Nothing lowers it.
   */
  faithSpent: number;
  /**
   * True once this player holds no units and no cities. They are out.
   *
   * A flag rather than a removal from `players`, and that is load-bearing: the
   * `turnEnded` array is indexed by player id and player id *is* the index (see
   * the trap in CLAUDE.md), so splicing a player out would renumber everybody
   * after them and silently reattribute every command in the log. An eliminated
   * seat therefore stays in the array, keeps its id, and is simply finished
   * forever — `clearTurnEnded` re-raises its flag every turn, so it never blocks
   * a resolution and never gets another window to act in.
   *
   * Set by `updateElimination` (`combat.ts`), which runs both inside the attack
   * that caused it — so a turn cannot deadlock waiting for a player who was
   * wiped out mid-window — and as a turn phase.
   */
  eliminated: boolean;
  /**
   * True for **the wild** — the one appended seat that owns every camp and every
   * raider, and is nobody's opponent in the sense the rest of this file means.
   *
   * A seat rather than an ownerless unit, and that is the whole design (ledger
   * Entry XX). Every rule in this simulation is written in terms of a `Player`:
   * combat asks whose unit it is, stacking asks whose category is on the hex,
   * visibility keeps a grid per player id, `attackTargetAt` reads `ownerId !==
   * ownerId`. Ownerless barbarians would have meant a second answer to each of
   * those, which is the thing rule 5 forbids one grade up. So the wild is a
   * player, and the *exclusions* are written down once instead.
   *
   * It is **appended last**, after the opening rosters are seated, so player id
   * is still the player's index (the trap in CLAUDE.md) and every real seat keeps
   * the id it would have had in a game with no barbarians at all. Its flag is
   * always present, like `eliminated` and unlike `pendingDiscovery`, because
   * "is this seat the wild" is a fact about every player rather than a state some
   * of them are in.
   *
   * What it is excluded from, and where each exclusion is written:
   *   · the turn — `clearTurnEnded` re-raises its flag every turn, exactly as it
   *     does for an eliminated seat, so nothing ever waits for the wild;
   *   · victory and elimination — `updateElimination` skips it, so a solo game
   *     against barbarians is not won the moment their last camp falls;
   *   · research — `advanceResearch` skips it: the wild does not learn, it
   *     inherits (see `barbarianTier` in `barbarians.ts`);
   *   · the meters, the seat cycle and the End Turn blockers — all interface, all
   *     asked of `realPlayers`.
   * What it is emphatically *not* excluded from is combat, movement, stacking and
   * fog. Those are the rules it exists to be inside.
   */
  barbarian: boolean;
  /**
   * The independent town this seat stands for, or absent. Such a seat also has
   * `barbarian: true`, which means "not an empire" wherever a sweep asks it:
   * it is in no roster, scores nothing, researches nothing and never holds up
   * the turn. `isBarbarian` answers for the raiders alone.
   */
  independent?: IndependentId;
  /**
   * A claimed ruin or village whose boon has not been chosen yet, or the key is
   * **absent** — which it is for every player almost all of the time.
   *
   * Presence *is* "this empire owes the game a decision", which is `Unit.path`'s
   * convention and is here for the same reason: a player who has never found a
   * ruin and one who has just spent its offer must serialise identically.
   *
   * Written by `claimDiscoveryAt` the moment a unit steps onto a site, and
   * cleared by the `chooseDiscovery` command. The offer is stored rather than
   * re-rolled on demand because it is a **draw**: rolling it when the card opens
   * would make the options a function of when somebody looked at a screen, and
   * under simultaneous turns two seats look at different times. Both halves are
   * in the log — the movement that claimed it and the pick that spent it — so a
   * replay deals the same three cards and takes the same one.
   */
  pendingDiscovery?: DiscoveryOffer;
  /**
   * Everything Statecraft knows about this empire: its tier, its government, its
   * Orders and where they are slotted, its Doctrines, and any offer outstanding
   * (ledger Entry XV and XV.b; the shape and every rule are in `statecraft.ts`).
   *
   * **Always present**, like `techsResearched` and unlike `pendingDiscovery`:
   * every seat has a government and a slot spread from turn one, so this is a
   * fact about a player rather than a state some of them are in. The wild gets
   * one too — a `Player` is a `Player`, and giving the seat a chiefdom costs one
   * object and spares every reader an `undefined` check. Nothing ever fills it:
   * the phase skips the wild exactly as `advanceResearch` does.
   *
   * A nested object rather than eight fields, because it is one subject with one
   * lifecycle — created whole, replaced wholesale on adoption, and read all at
   * once by one screen.
   */
  statecraft: PlayerStatecraft;
  /**
   * The empire's native cults: which gods it has consecrated, and any belief
   * offer outstanding (ledger Entry XXVIII; the shape and every rule are in
   * `religionData.ts` and `religion.ts`).
   *
   * **Always present**, like `statecraft` and for its reason: every seat has a
   * pantheon from turn one, empty though it is, so this is a fact about a player
   * rather than a state some of them are in. The wild gets one too and nothing
   * ever fills it — the phases skip it exactly as `advanceResearch` does.
   */
  pantheon: PlayerPantheon;
  /**
   * How many prophets this player has ever **bought with faith**.
   *
   * Stored separately because prophet prices depend on earlier purchases,
   * including prophets that have since spent their charges. `purchasesMade`
   * in `purchase.ts` reads it when pricing the next one.
   */
  prophetsPurchased: number;
  /**
   * Renown banked toward the next great person — **the fifth Entry XVIII
   * bucket**, and the basket itself (`docs/great-people.md`).
   *
   * `culturePool`'s twin one currency over, and deliberately the same shape: a
   * *pool*, not a rate, filled by buildings and wonders a turn at a time and by
   * Triumphs in lumps, and spent by `settleRenownWindfall` (`renown.ts`) the
   * instant it covers the ladder. There is no second bank anywhere and there
   * must never be — a second answer to "how close am I to a recruitment" is two
   * answers that disagree the first time a windfall pays one of them.
   *
   * The overflow stays here toward the next name, exactly as the culture pool's
   * does.
   */
  renownPool: number;
  /**
   * How much renown each family has *fed this empire*, ever — the record the
   * offer is weighted by.
   *
   * Not a second pool: nothing is ever spent out of it and nothing is ever
   * subtracted. It is a **history**, and it exists because the draw has to be
   * able to say "an empire of libraries is offered scholars" without any rule
   * saying so. Ever, rather than this-turn, so a library torn down by a
   * conqueror does not un-teach the empire what it was.
   *
   * Always present with all five keys, like `techsResearched` and unlike
   * `greatPersonOffer`: every seat has a feed record from turn one, empty though
   * it is, so this is a fact about a player rather than a state some of them are
   * in. A record rather than five fields because it is read all at once by one
   * weighting and by one hover.
   */
  renownByFamily: Record<Family, number>;
  /**
   * The great people this empire has **spent**, in the order they were spent —
   * and therefore the legacies reaching it (*they served you; their legacy
   * remains*).
   *
   * `liveEffects`' **sixth source** (`statecraft.ts`): each record is looked up
   * through `anyCardDef` and its `legacy` walked exactly as a belief's effects
   * are — **unless it has been revoked**, which is one filter in that walk and
   * the only reading of `LegacyRecord.revoked` anywhere. Nothing else in the
   * game reads this list for its effects; `greatPeopleEarned` reads it for a
   * *count*, and a revoked legacy still counts, because The Empire's line says
   * "earned this game" and a general who is no longer heeded was still earned.
   *
   * An array in spend order, for `techsResearched`' reason: iteration order that
   * is part of the state is iteration order a replay reproduces, and a ledger
   * that reshuffled itself would look wrong for no reason.
   */
  legacies: LegacyRecord[];
  /**
   * Blessings and **bills** hanging on the empire itself, each until an absolute
   * turn. `City.timed` and `Unit.timed`'s third holder.
   *
   * Crassus' is the first and says why the holder had to exist: "−1 happiness
   * for 10 turns after every purchase" is a fact about the *realm's* mood, and
   * hanging it on the town that happened to buy the granary would have been a
   * quieter, wrong rule. Everything else about it is the other two holders'
   * exactly — absolute expiry, ordinary `CardEffect`s, the same evaluator, the
   * same broom (`pruneTimedEffects`), the key deleted when the list empties so
   * an empire that has paid its debts serialises like one that never bought
   * anything.
   */
  timed?: TimedEffect[];
  /**
   * **Grants a card has promised for a later turn** (`WindfallGrantSpec`'s
   * `afterTurns`): the figure, the bank it goes to, and the absolute turn it
   * falls due. Written by `payWindfallGrants` and paid and removed by
   * `payDuePayments` (the `duePayments` phase). Nothing counts down. The key is
   * absent when nothing is due.
   */
  duePayments?: { turn: number; yield: 'gold' | 'science' | 'culture' | 'faith'; amount: number; card: string }[];
  /**
   * The Triumphs this empire has earned, in the order it earned them.
   *
   * Append-only and stamped with the turn, which is what makes the *news* a
   * diff rather than a sink threaded through nine mechanisms: what a command
   * awarded is the slice past the length it started at (`triumphsAwarded` in
   * `triumphs.ts`), and what a resolution awarded is the same slice taken across
   * every seat. `arriveOnTile` reports rather than announces; this is the same
   * idea for a thing that happens in ten places instead of two.
   *
   * It is also the **register of what has been earned**, which is how `once` and
   * `perAge` are enforced — see `awardTriumph`.
   */
  triumphs: EarnedTriumph[];
  /**
   * How many great people this empire has ever **recruited** — the ladder in
   * `renownThreshold` (`renown.ts`).
   *
   * Stored on the player, like `unitsBuilt`,
   * for their reason exactly: a recruited person is *consumed* by its act or its
   * work, so counting the ones standing around would price the fourth like the
   * first. `legacies.length` is deliberately not the counter either — a person
   * is recruited when it is picked and leaves its legacy only when it is spent,
   * and an empire holding an unspent great person has already paid for it.
   *
   * Nothing lowers it.
   */
  greatPeopleRecruited: number;
  /**
   * **What a laid work takes off this empire's next great person, as a percentage**
   * (batch DT16, The Peregrini). Presence is the state. It is written in one place,
   * `greatPersonWorkAt`, while the `workCheapensPerson` rule holds. A later work
   * overwrites it, so two works before the next person still give one discount. It
   * is deleted in one place, `settleGreatPersonChoice`, beside the count above, so
   * the next person spends it however that person was called. `renownThreshold`
   * reads it.
   *
   * It is stored because the discount is an event already over: the work that earned
   * it may have been razed since, and the card may be gone, and the price still holds.
   */
  personDiscount?: number;
  /**
   * **How many great people of each family this empire has gained** (Dominion
   * batch D5): The Mural Crown's count of great generals (`CountKind`'s
   * `greatPeopleGained`).
   *
   * `greatPeopleRecruited` split by family. It is written in one place,
   * `settleGreatPersonChoice` (`greatPeople.ts`), beside that counter, and
   * only ever raised. A family appears the first time one of it is gained, and
   * the field is absent until the first great person.
   */
  greatPeopleByFamily?: Partial<Record<Family, number>>;
  /**
   * The names a filled renown bucket is offering, or the key is **absent** —
   * which it is for every player almost all of the time.
   *
   * Presence *is* "this empire owes the game a decision", which is
   * `pendingDiscovery`'s convention and is here for its reason: a player who has
   * never filled the bucket and one who has just spent an offer must serialise
   * identically. Blocks End Turn (`greatPersonBlocker`).
   *
   * Drawn once, at the moment the bucket filled, and spent by an ordinary
   * command naming an **index** — Entry XV's doctrine for the fifth time. An
   * offer rolled on sight would make the deal a function of when somebody looked
   * at a screen, and under simultaneous turns two seats look at different times.
   */
  greatPersonOffer?: GreatPersonOffer;
  /**
   * Every bead this empire has clacked onto the Abacus, **in the order they
   * were earned** (design ledger Entry VI, `docs/beads.md`).
   *
   * `Player.triumphs`' discipline one system up and for its reasons exactly:
   * append-only and turn-stamped, so what a command earned is the slice past
   * the length it started at and no seam had to grow a parameter to say so; and
   * it is the register of what this seat holds, which is what the threshold
   * counts. Nothing ever removes an entry — a bead once clacked is clacked.
   *
   * Contention between *seats* is settled elsewhere: `GameState.beads.claimed`
   * is the world's register, because almost every bead is a first-in-the-world.
   */
  beads: EarnedBead[];
  /**
   * Cities this empire **founded itself**, ever. The Founder's count.
   *
   * On the player rather than derived from the board, and that is the whole
   * point of the counter: `state.cities` cannot say who founded a town (a
   * capture rewrites `ownerId`, and `City.captured` is sticky the other way), so
   * "eight cities of your own" is a fact only a counter can keep. Nothing lowers
   * it — a city lost was still a city founded.
   */
  citiesFounded: number;
  /** Cities taken by force, ever. `citiesFounded`' twin. Nothing lowers it. */
  citiesCaptured: number;
  /**
   * Rivals' pieces this empire has killed, and its own that have fallen.
   *
   * Two lifetime counts, written at the two seams in `applyCombat` where a piece
   * leaves the board, and never anywhere else: a capture is not a kill (the wild
   * that converts a defender takes no entry), and the wild's own losses are not
   * a rival's — The Field of Glory asks for the *exchange* against other
   * empires, which is what makes it a card about choosing your ground rather
   * than about farming camps.
   */
  unitsKilled: number;
  unitsLost: number;
  /**
   * **How many ranks this empire's units have ever earned** (Dominion batch
   * D1): The Veterans' Roll's count (`CountKind`'s `ranksEarned`).
   *
   * One for each rank, however it was earned: in a fight, at a drill, at a
   * founding (The Armed Colony) or by a unit gained already holding one. A unit
   * that goes from no rank to Elite counts two. Written in one place,
   * `settleRanksEarned` (`cities.ts`), and only ever raised.
   *
   * Stored rather than derived because a rank leaves the board with the unit
   * that held it. Absent until the first rank, so an empire whose units have
   * earned none serialises the way it did before the field existed.
   */
  ranksEarned?: number;
  /**
   * **How many hexes this empire's units have ever pillaged** (Dominion batch
   * D3): The Sagas' count (`CountKind`'s `hexesPillaged`).
   *
   * One for each hex torn up, so a raid that also burns the works beside it
   * (The Horde) counts every hex it burnt. Written in one place, `payPillage`
   * (`improvements.ts`), which only `pillageAt` calls; only for an empire (the
   * wild keeps no record), and only ever raised. Stored because a burnt farm
   * leaves nothing on the board to count, and absent until the first pillage.
   */
  hexesPillaged?: number;
  /**
   * **How many citizens this empire has ever spent on levies** (Expansionist
   * batch E1): The Labour Rolls' count (`CountKind`'s `citizensLevied`).
   *
   * One for each levy, whatever it bought. Written in one place, `recordLevy`
   * (`levies.ts`), which only `levyAt` calls, and only ever raised. Stored
   * because a spent citizen leaves nothing on the board to count, and absent
   * until the first levy.
   */
  citizensLevied?: number;
  /**
   * **Production kept for this empire's Magnum Opus** (Dominion batch D6,
   * Spolia: "if you have not begun one, the production is kept until you
   * do"). A grant sent to the Opus (`WindfallGrantSpec.toOpus`) lands here
   * when no town of this empire is raising it, and `releaseOpusBank`
   * (`cities.ts`) moves it into the town raising the Opus at the start of the
   * production phase. Absent when nothing is kept.
   */
  opusBank?: number;
  /**
   * **The attacks this empire's units made this turn**, one entry per attack,
   * each the entity id of the piece or town attacked (Dominion batch D8,
   * Weight of Numbers: "+3 strength for each attack your units have already
   * made on the same target this turn"). Units and towns take their ids from
   * one counter, so an id names one thing.
   *
   * Written only by `recordStrike` (`combat.ts`), after each attack, and only
   * for an empire whose law counts these attacks (`CombatScaleCount`'s
   * `attacksOnTarget`). `turn` is the turn the entries belong to: a list from
   * an earlier turn counts nothing, and the next attack starts it again, so
   * nothing counts down. Absent until the first such attack.
   */
  strikesThisTurn?: { turn: number; targets: number[] };
  /**
   * **How many units this empire's units have killed in the game, barbarians
   * included** (Dominion batch D4): The Captured Arms' count (`CountKind`'s
   * `enemiesKilled`, the triage's reading 7).
   *
   * `unitsKilled` leaves out the wild, for The Field of Glory's reason. This
   * record counts every kill, so a Tier 0 card pays from the first camp's
   * raiders. It is written in one place, `tallyFall` (`combat.ts`), and only
   * for an empire: the wild keeps no such record. It is only ever raised, and
   * it is absent until the first kill.
   */
  enemiesKilled?: number;
  /**
   * **The losses this empire has suffered to other empires in war**, oldest
   * first (batch WC2, `docs/flags.md` (rrrrrr) part 2; `src/sim/warLosses.ts`).
   * No rule of the game reads it. The bots read their recent fighting from it
   * (`warOutlook`, `src/ai/bot.ts`). War weariness read it until the user
   * removed weariness on 2026-11-23.
   *
   * One record per unit another empire destroyed or captured, and one per town
   * another empire took by force. Each record carries the turn it happened on
   * and who did it. The list is only appended to, and only by `recordWarLoss`;
   * readers count the records whose turn is inside the loss window
   * (`rules.war.lossWindowTurns`), so nothing here counts down.
   * `pruneWarLosses` deletes records that have left the window, which changes no
   * reading.
   *
   * Stored rather than derived because a loss leaves nothing on the board: a
   * dead unit is gone, and a captured town looks the same as any other town of
   * its new owner. `unitsLost` above is not enough either, because it counts
   * losses to the barbarians, does not say which empire caused them, and never
   * forgets.
   *
   * Absent until the first loss, and deleted again when the broom empties it,
   * so an empire that has lost nothing to another empire serialises the way it
   * did before the field existed.
   */
  warLosses?: WarLoss[];
  /**
   * **The figure this seat plays**, or absent for a seat that named none.
   *
   * The runtime copy of `PlayerSpec.leader`, written once in `newGame` and never
   * again: a leader is chosen at the table and does not change hands. It is on
   * the `Player` as well as on the spec because the *map* reads the spec (the
   * three stages run before there is a state at all) and the *rules* read the
   * seat — `liveEffects` asks it once per law, and a walk over `state.players`
   * should not have to go back to the config to find out who is sitting there.
   *
   * Presence-is-state, exactly as `charge` and `persona` are: a seat with no
   * figure has no key, so a leaderless game serialises byte for byte as a game
   * from before leaders existed.
   */
  leader?: LeaderId;
  /**
   * **The decks this seat drafts from** (the decks rework, D1a; schema 119) —
   * the figure's two, all six for the rainbow and for a seat under nobody, or
   * whatever `PlayerSpec.decks` named. Written once in `newGame` and never
   * again: a seat's decks are fixed for the game (*"no chosen secondary
   * attributes"*, the design doc's structure paragraph), and mid-game pool
   * expansion is held out of D1 by the user.
   *
   * Always present, never optional, and on the wild too (empty): every reader
   * indexes a seat without asking which kind it is. The seat pool is
   * `deckPoolOf` (`statecraft/draft.ts`), which is this list against every
   * row's `OrderDef.decks`.
   */
  decks: DeckId[];
  /**
   * **The technologies a charter has opened for this seat** (schema 119) —
   * the research gate's list (`researchError`, `tech.ts`): a node a charter
   * names is researchable by a seat whose list names it and by nobody else.
   *
   * A **list of ids** rather than a flag per charter, for `legacies`' reason:
   * it is the register of what has been granted, so a second charter naming a
   * technology needs no second field, and iteration order that is part of the
   * state is iteration order a replay reproduces. Grows in exactly one place
   * (`applyCharter`, on the pick) and nothing ever removes an entry — a charter
   * is a grant, and a grant taken back would be a research plan pulled out
   * from under the seat. Always present, never optional.
   */
  charteredTechs: TechId[];
  /**
   * **The buildings a charter has opened for this seat** — `charteredTechs`'
   * sibling, read by `cardUnlocksBuilding` (`statecraft/evaluator.ts`), which
   * is the one place the existing `unlockedByCard` seam asks whether the
   * empire's cards open a row. A chartered row is buildable and purchasable
   * on the terms every card-opened row is, and costs what it costs.
   */
  charteredBuildings: BuildingId[];
  /**
   * **The rites a charter has made learnable** — the third sibling, read by
   * `hasAbility` (`tech.ts`) through each rite's own ability id, so a chartered
   * rite is known on exactly the terms a technology's rite is known.
   */
  charteredRites: RiteId[];
  /**
   * **The turn of the last census this seat has looked at** (`docs/wager.md`
   * §10, batch C1). Absent means none, which is what a fresh empire has read.
   *
   * The census sheet is an End Turn blocker that is *dismissed* rather than
   * chosen, so something has to remember that this seat has seen it — and the
   * two obvious places are both wrong. A view-layer flag would be forgotten on
   * a reload and put the sheet back up over a census a decade old; a boolean on
   * the register would be one flag for a world of seats. So it is an **absolute
   * turn on the seat**, written by the `dismissCensus` command, in the register
   * `SlottedOrder.sealedUntil` and every other timed fact in this game keep: the
   * blocker is the comparison `censusSeen < the last census's turn`, and nothing
   * anywhere clears it.
   *
   * It is a *command* rather than an interface's memory for the reason
   * `Unit.sleeping` is: a replay must reach the same board, a bot answers the
   * same blocker through the same door, and a save that came back with the sheet
   * still up would be a save that had forgotten a player had read it.
   */
  censusSeen?: number;
}

/**
 * One bead, earned. See `Player.beads`.
 *
 * `EarnedTriumph`'s shape one system up: **what**, **which class of card**,
 * **which family's rod it lands on**, and **when**. The name, the text and the
 * boon are the catalogue's business and history does not restate a table — but
 * the family is on the record rather than looked up, because the Abacus counts
 * rods and a card retuned from culture to science must not silently move a bead
 * an empire already owns.
 */
export interface EarnedBead {
  id: BeadCardId;
  kind: BeadKind;
  family: BeadFamily;
  /** `state.turn` it was earned on. What makes the news a diff. */
  turn: number;
}

/**
 * One bead claimed **by the world**, and who took it. See `GameState.beads`.
 *
 * `ContestedTriumph`'s twin, and keyed the same way for its reason: nearly every
 * bead is a first-in-the-world, and the pair `(id, age)` is the key because a
 * feat may be once per game (`age: 0`) or once per age of the world's clock.
 */
interface BeadClaim {
  id: BeadCardId;
  age: number;
  playerId: number;
  turn: number;
  /**
   * The town whose capture paid this bead, or the key is **absent** on every
   * other claim (schema 277). Only a rival's capital (Aqua Regia's
   * `captureBeads.rivalCapital`) writes it. That row repeats, and this id is
   * what keeps it to once for each town, so a capital taken, lost and taken
   * again pays once. Presence is the state.
   */
  cityId?: number;
}

/*
 * `BeadCard` — one card on the table, face up or face down — stood here and is
 * **gone** (batch Q1, schema 108). It was Entry VI's drafting model, and the
 * model went with the deeds it dealt: the wager is what an age asks now, and a
 * wager is not a card somebody turns over.
 */

/**
 * **An age's close, decided** (batch G1, `docs/wager.md` §1).
 *
 * `age` is the age that is closing — the age the world is in until `turn`
 * arrives — and `turn` is the absolute turn it closes on. Both halves are
 * load-bearing: the turn alone would not say what it is the end of, and the age
 * alone would be a countdown somebody had to tick.
 *
 * The whole subsystem is this pair plus two comparisons (`worldClock.ts`),
 * which is `TimedEffect`'s lesson taken a second time: an absolute turn is
 * *compared*, never maintained.
 */
interface AgeClose {
  age: number;
  turn: number;
}

/** One seat's line in a census. See `CensusRecord.rows`. */
export interface CensusRow {
  playerId: number;
  /** What this empire read on the census's figure, in that figure's own units. */
  figure: number;
}

/**
 * **One census** — the world measured on one figure, and everybody's place in
 * it (`docs/wager.md` §10/§11, batch C1).
 *
 * Written once, on the turn it is taken, and never touched again: it is history
 * in `Player.triumphs`' sense, which is what lets the Abacus print the last one
 * without a second store and what lets a save carry every census a game ever
 * took at a few dozen bytes apiece.
 */
export interface CensusRecord {
  /** The absolute turn it was taken on. The blocker's own comparison. */
  turn: number;
  /**
   * Which figure was measured — a `CensusStat`, kept as a string.
   *
   * `WagerDeal.dealt`'s bargain exactly: the union lives in `census.ts` and this
   * module may not import it (the runtime cycle), so the state carries the word
   * and `isCensusStat` narrows it back at every reader. A row whose stat has
   * been cut from the list since is a census the sheet skips rather than throws
   * over.
   */
  stat: string;
  /**
   * Every real seat, **ranked** — highest figure first, ties by seat order.
   *
   * The ranking is stored rather than re-derived because a census is a
   * measurement *of a moment*: re-sorting it later against a board that has
   * moved would be a different census wearing this one's turn number.
   */
  rows: CensusRow[];
  /**
   * The seat at the head of the ranking, or `null` when the census named
   * nobody.
   *
   * A tie for first **is** a leader — the lower seat id, which is the tie-break
   * every sweep in this game uses. What is not a leader is a head row reading
   * **nought**: leading the world at nothing is not a deed, so a census taken
   * before anybody has any of the thing it measured pays nobody.
   */
  leaderId: number | null;
  /**
   * The great person who took it, by name — **flavour, and unlabelled**.
   *
   * A name drawn from the roster's live rows off `state.rng`, so a seed is a
   * calendar down to who signed the page. It carries no rule at all: the person
   * is not recruited, not spent and not on anybody's roster, and the mock's own
   * mark of 2026-09-09 says the masthead prints the name with no "flavour" tag
   * beside it.
   */
  taker: string;
}

/**
 * **The census register** — when the next one falls, and every one already
 * taken (`docs/wager.md` §10/§11, batch C1).
 *
 * `nextTurn` is an **absolute turn**, not a countdown: it is drawn at `newGame`
 * and again at every census (`state.turn + a gap in [min, max]`), and the phase
 * asks `state.turn >= nextTurn`. The `TimedEffect` discipline — nothing ticks,
 * so no phase can be skipped, run twice or run in the wrong order and change
 * when the world is measured.
 *
 * `taken` is append-only, `GameState.wagers`' discipline one system over: the
 * last row *is* what the Abacus prints, so there is no second store and no
 * "current census" field to fall out of step with the list.
 */
interface CensusRegister {
  nextTurn: number;
  taken: CensusRecord[];
}

/**
 * The Bead Race's whole world state (design ledger Entry VI) — **one field**.
 *
 *   · `claimed` — the world's register. **The** place contention is settled, so
 *     "the first seat by log and sweep order" is a property of the order things
 *     were applied in rather than of a check somebody could forget.
 *
 * It held four until batch Q1, and the other three were the deal: `decks` (each
 * age's cards in a seeded order, drawn once in `newGame`), `hands` (what was on
 * the table) and `streaks` (how many turns running each seat had held each
 * streak deed's count). The feats, endeavours and quests they served are retired
 * — the wager is what an age asks now — so the three are deleted rather than
 * left empty: a field nothing writes is a question somebody will one day try to
 * answer. What is left is the register, which every bead still writes: a grant
 * is claimed once per empire and a wager's four rows are claimed every time they
 * are kept.
 *
 * There was a fifth until batch G1: `worldAge`, a **stored** clock raised to the
 * highest age any real seat had reached. That was the first-seat rule, and it
 * lived here because the Bead Race was the only system that asked. It is gone —
 * the world's age is derived (`worldClock.ts`) off one absolute
 * stamp on the state itself (`GameState.ageClose`), because a clock several
 * systems read is not one system's field, and a *stored* age is a second answer
 * to a question the technology lists already answer.
 *
 * A plain array, never a `Map` or a `Set`: it is iterated for an outcome, and an
 * outcome that depends on iteration order must depend on an order the state
 * itself carries.
 */
interface BeadTable {
  claimed: BeadClaim[];
}

/**
 * One Triumph, earned. See `Player.triumphs`.
 *
 * Three facts and no more: **what**, **when**, and — for the scopes that are
 * counted per era — **which age it was earned in**. Everything else a surface
 * could want is on the row (`triumphData.ts`), because a triumph's name and what
 * it paid are the table's business and history does not restate a table.
 */
export interface EarnedTriumph {
  id: TriumphId;
  /** `state.turn` it was earned on. What makes the news a diff. */
  turn: number;
  /**
   * The empire's age at the moment it was earned, on a `perAge` or `contested`
   * row and absent on the others.
   *
   * Absent rather than zero on a `once` row, so a save from a game with no
   * per-age triumphs in it serialises as small as it reads.
   */
  age?: number;
  /**
   * The age the world was in (`currentWorldAge`) when it was earned, on a row
   * that pays for each age of the world (`TriumphDef.perWorldAge`, the census's
   * row) and absent on the others. `earnedTriumphPays` multiplies by it, so
   * the figure printed later is the figure that was paid.
   */
  worldAge?: number;
}

/**
 * The names a renown bucket dealt, in draw order.
 *
 * `DiscoveryOffer`'s shape minus the site — a great person arrives in the
 * capital, so there is no hex to carry — and `OrderOffer`'s rule: a pick is an
 * **index**, never an id, because an index can only ever name something the
 * player was actually dealt.
 */
export interface GreatPersonOffer {
  /** A forced replacement keeps the extra choice the player earned on this hand. */
  widenedOnReroll?: true;
  options: GreatPersonId[];
  /**
   * The family this hand was **narrowed to** when it was dealt, and absent —
   * which is every hand but one — for a draft from the whole roster.
   *
   * Written by `drawGreatPersonOffer` and read by exactly one thing: the reroll
   * (schema 85), which deals the hand again *as what it was dealt as*. The
   * Academy's scholar draft is bought narrow (`OFFER_PURCHASES`), and a reroll
   * that dealt the whole roster back would be handing the player something other
   * than the thing they paid for.
   *
   * Absent rather than a widening flag, so a game with no such row serialises
   * exactly as it did before this field existed.
   */
  family?: Family;
  /**
   * **This hand has already had its free redraw** — the Rihla's stamp (batch
   * L6a, `CardActionRule` `rerollOffers`). Presence is the state and it dies
   * with the offer, which is what makes the waiver one per *draft* rather than
   * one per game; a seat without the rule never writes it.
   */
  rerolled?: true;
  /** A new draft starts at the base price. Only paid rerolls raise it. */
  paidRerolls?: number;
}

/**
 * Three boons drawn from the pool, and where they were found.
 *
 * The **first** of Entry XV's draft shape to exist in the game: offers generated
 * from `state.rng` and stored, a pick that is an ordinary command, and a refusal
 * that leaves the state byte-identical. Statecraft's card draft inherits this
 * shape rather than inventing a second one — which is why the offer carries an
 * ordered list of ids and an index is what spends it, and not, say, the id itself
 * (an id would let a client name a card it was never dealt).
 *
 * The site is carried because two of the three effect shapes need it: a free unit
 * stands *here*, and the nearest owned city is nearest *to here*. Reading it off
 * the claiming unit instead would have been wrong the moment that unit moved on,
 * or died, before the player chose.
 */
export interface DiscoveryOffer {
  /** The claimant's reward stays fixed while the offer is open. */
  doubleReward?: true;
  /** Which kind of site this was. Flavour on the card; the draw's weights read it. */
  kind: DiscoveryKind;
  /** Where it stood. See the docblock for why this is on the offer. */
  col: number;
  row: number;
  /** The options, in draw order. `chooseDiscovery` names one by index. */
  options: DiscoveryId[];
}

/**
 * A barbarian camp: a hex the wild musters out of.
 *
 * State, not board. Camps are the one thing in this pass that is *not* a tile
 * field, and the split is deliberate: `Tile.discovery` is generation output that
 * play consumes, so it belongs to the map the seed produced, while a camp is
 * founded mid-game by a turn phase and has a history (when it appeared, which is
 * what its muster cadence counts from). Putting it on the tile would have made
 * the map carry state the seed never produced; putting it here keeps
 * `GameState.camps` an ordinary array that iterates in a fixed order like every
 * other outcome-bearing list in this state.
 */
export interface BarbarianCamp {
  col: number;
  row: number;
  /** The turn it was founded. Its muster cadence counts from this. */
  foundedTurn: number;
}

// --- entities ---------------------------------------------------------------

/**
 * A unit on the board.
 *
 * Position is offset `(col, row)` to match `Tile`, not axial: it is what the map
 * is indexed by, so no conversion sits between a unit and the tile it stands on.
 * `col` is always canonical (wrapped into `[0, width)`).
 *
 * `path` is the *remaining* waypoints of a multi-turn move order, first step
 * first, and is absent — the key deleted, not an empty array — whenever the unit
 * is idle. Keeping the shape of an idle unit identical however it became idle is
 * what lets `snapshotState` be compared byte for byte.
 */
export interface Unit {
  id: number;
  ownerId: number;
  type: UnitTypeId;
  col: number;
  row: number;
  hp: number;
  /** Movement points left this turn. Refilled by the `resetMovement` phase. */
  movesLeft: number;
  /**
   * True once this unit has attacked this turn. Cleared by `resetMovement`
   * alongside the movement allowance, because they are the same allowance: one
   * attack per unit per turn, exactly as Civ V has it.
   *
   * Always present rather than optional, unlike `path` and `fortified`. It
   * is a fact about every unit on every turn — a warrior that has not attacked
   * has *not attacked*, which is a real state and not an absent one — and the
   * healing rule reads it on every unit in the game every turn.
   */
  hasAttacked: boolean;
  /**
   * **The turn this unit made the first of two attacks** — The Varangian
   * Guard's Elites, which may attack twice a turn (Dominion batch D2,
   * `BehaviorRuleId`'s `secondAttack`).
   *
   * The first attack leaves `hasAttacked` unset and writes the turn here; an
   * attack made while this equals `state.turn` is the second, and ends the turn
   * as any attack does. It is an absolute turn compared against `state.turn`,
   * never a countdown, so nothing resets it and a stale value from an earlier
   * turn simply means the next attack is a first again.
   *
   * Written in one place, `applyCombat`, and only for a piece the rule is true
   * of, so it is absent in every game without the card. Not in the piece
   * fingerprint (`signUnits`): nothing about it is drawn.
   */
  firstAttackTurn?: number;
  /**
   * **The turn this piece last attacked from a distance**, for a piece whose row
   * has a `timedShot` (the Naffatun), or absent when it never has. An absolute
   * turn compared against `state.turn` (`timedShotReady`, `combat.ts`), so
   * nothing counts down. Written only by `applyCombat`.
   */
  lastShotTurn?: number;
  /**
   * **Which levy raised this piece**, or the key is **absent** on a piece no
   * levy raised (Expansionist batch E1). Two cards read it: The Trained Bands'
   * Veteran start (`CardUnitStampEffect.levied`, asked at the birth) and The
   * General Levy's free upkeep inside your borders
   * (`CardUpkeepRebateEffect.levied`, asked every turn the payroll is drawn).
   * Written only by `createUnit`, when the levy names it through
   * `RealiseOptions.levied`, and never changed after. Not in the piece
   * fingerprint (`signUnits`): nothing about it is drawn.
   */
  levied?: LevyUse;
  /**
   * This empire bought the unit, with gold or with faith. Written once by
   * `createUnit`, kept through an upgrade, and cleared by `captureUnit`,
   * because a captor bought nothing. The key is absent on every other unit.
   * The Army Contractors reads it (`CardUnitStatEffect.bought`). Nothing about
   * it is drawn, so it is not in the piece fingerprint.
   */
  bought?: true;
  /**
   * The rest of a march this unit has been ordered on, or the key is **absent**
   * when it is standing where it was put. Presence is the state, like
   * `sleeping`'s and `fortified`'s.
   *
   * Walked at the **end** of a turn, on the points that turn granted
   * (`spendLeftoverMovement` in `turn.ts`, and only there since 2026-09-08 —
   * `docs/flags.md` (bbb)). So a piece under orders opens its owner's next turn
   * standing where it stopped, holding a full allowance and still carrying what
   * is left of the route: the order is kept, and the player may change it.
   */
  path?: { col: number; row: number }[];
  /**
   * This unit is fortified, or the key is absent when it is not.
   *
   * Presence *is* the fortified state, which is `path`'s convention (see its
   * docblock) and it is here for the same reason: a unit that has never dug in
   * and a unit that has just been shaken out of a trench must serialise
   * identically, or two states that are the same game would not compare equal.
   *
   * There is no turn count. The bonus is a flat `combat.fortifyBonus` from the
   * first turn and does not grow (the user's ruling of 2026-11-23), so a unit
   * is fortified or it is not. The field was `fortifiedTurns`, a count raised
   * each turn by a phase, until then.
   */
  fortified?: true;
  /**
   * Improvement charges this unit has left, or the key is **absent** on
   * everything that never had any.
   *
   * Presence *is* "this is a builder", which is `path`'s and `fortified`'s
   * convention and is here for the third time for the same reason: a warrior
   * and a worker must serialise differently in kind rather than by a zero, or a
   * state that gave every soldier `chargesLeft: 0` would be a state claiming
   * fifteen unit types are builders whose tools happen to be worn out.
   *
   * Initialised from `UnitDef.charges` by `createUnit`, so there is exactly one
   * place a charge count comes into existence and no creation path can forget.
   * Spent by the `buildImprovement` command, one improvement's `chargeCost` at a
   * time; a unit that reaches zero is *removed* rather than left standing empty,
   * so the value is always at least one while the unit is on the board.
   *
   * A captured worker keeps whatever is left of it (design ledger, M7): capture
   * changes `ownerId` and touches nothing else, so this needs no rule of its own.
   */
  chargesLeft?: number;
  /**
   * This unit has been told to sleep, or the key is **absent** when it has not.
   *
   * Presence is the state, which is `path`'s, `fortified`'s and
   * `chargesLeft`' convention and is here for the fourth time for the same
   * reason: a unit that has never slept and a unit just shaken awake must
   * serialise identically, or two states that are the same game would not
   * compare equal.
   *
   * What it means, and what it deliberately does not. Sleep is a *civilian's*
   * fortify: the cheapest possible standing order, given to a worker with
   * nothing to build or a settler waiting on an escort, and its whole content is
   * "stop asking me about this piece". It costs nothing, spends nothing, and
   * changes no rule — a sleeping unit defends, is captured, is seen and heals
   * exactly as it did awake. The only thing that reads it is
   * `unitAwaitsOrders` (`sim/units.ts`), which is the whole point: End Turn
   * stops nagging, and the post-resolution camera stops flying to it.
   *
   * Two things end it, and they are opposite in kind. **An order** — any
   * command at all that names this unit clears the flag, because telling a piece
   * to do something is telling it to wake up, and a second verb for "wake" would
   * be a verb whose only use is undoing a typo. **Enemies** — the `wakeSleepers`
   * phase clears it when a foreign combatant is inside this unit's own sight at
   * the end of a resolution, which is the reason sleep is safe to use at all:
   * a worker left asleep on the frontier is not a worker the player forgot.
   */
  sleeping?: boolean;
  /**
   * What a dug-in unit does about orders, or the key is **absent** for a plain
   * fortified unit that is quiet (and for every unit not dug in). It is only
   * ever present beside `fortified`.
   *
   *   · `'untilHealed'`: told to fortify until healed. The unit is quiet while
   *     it heals and wakes at full health. The `fortify` command writes it
   *     (`untilHealed: true`).
   *   · `'awake'`: the unit woke. It is still dug in and keeps its fortify
   *     bonus, but it asks for orders again (`unitAwaitsOrders`) until it is
   *     given one.
   *
   * Why a field of its own and not a value of `sleeping`: a dug-in unit can be
   * awake, and a field named `sleeping` cannot say that. A quiet fortified unit
   * (`fortified` alone) never asks for orders, so the awake state needs a
   * mark of its own. It was `untilHealed: 'waiting' | 'woken'` at schema 253
   * and 254, when only that order could wake.
   *
   * What makes a dug-in unit `'awake'` (the rulings of 2026-11-21):
   *
   *   · full health, for `'untilHealed'` only (`wakeSleepers`, `turn.ts`);
   *   · a foreign soldier coming into its own sight, for any dug-in unit, once
   *     a threat (`wakeSleepers`; see `enemyInSight` for "once");
   *   · an attack on it (`applyCombat`, `combat.ts`).
   *
   * What deletes the key: any accepted order that names the unit, other than
   * `fortify` (`applyCommand`'s seam, as for `sleeping`); a plain `fortify`,
   * which keeps the trench and makes the unit quiet; and `breakFortify`, with
   * the trench, when the unit moves, attacks or changes owner.
   *
   * Presence is the state, and nothing counts down.
   */
  dugIn?: 'untilHealed' | 'awake';
  /**
   * A foreign soldier was inside this dug-in unit's own sight when it last
   * looked, or the key is **absent**. It makes the enemy wake one alert per
   * threat, not a nag each turn.
   *
   * The enemy wake (`wakeSleepers`) fires only for a dug-in unit without this
   * mark, and writes it. The mark stays while any foreign soldier is in sight,
   * and the phase deletes it at the end of a turn on which none is. The
   * `fortify` command writes it when an enemy is in sight as the order is
   * given, so a unit told to fortify again in front of an enemy stays quiet
   * until its sight is clear and an enemy next enters it. Sleep has no such
   * rule: a sleeper with an enemy in sight is woken at every turn's end.
   *
   * Only on a dug-in unit; `breakFortify` deletes it with the trench.
   */
  enemyInSight?: true;
  /**
   * Effects that run out — a Blessing of Arms on this piece — or the key is
   * **absent**, which it is for every unit almost all of the time.
   *
   * Presence is the state, which is `path`'s, `fortified`'s, `chargesLeft`'s
   * and `sleeping`'s convention and is here for the fifth time for the same
   * reason: a warrior that was never blessed and one whose blessing has been
   * swept away must serialise identically. See `TimedEffect` for why an expiry
   * is an absolute turn and never a countdown.
   *
   * A captured unit keeps them, exactly as it keeps its charges: capture moves
   * `ownerId` and touches nothing else, and a blessing is on the piece.
   */
  timed?: TimedEffect[];
  /**
   * **Which** great person this piece is, or the key is **absent** on every
   * ordinary unit — which is all of them but a handful in a whole game.
   *
   * Presence is the state, which is `path`'s, `fortified`'s, `chargesLeft`'s,
   * `sleeping`'s and `timed`'s convention and is here for the sixth time for the
   * same reason: a warrior and Archimedes must serialise differently in kind.
   *
   * It is deliberately *not* how the rules ask "is this a great person" — that
   * is `UnitDef.greatWork`, a fact about the **type**, exactly as `consecrates`
   * is for the augur and `foundsCity` for the settler. This says *who*, which is
   * what the family verb and the legacy need: `greatPersonAct` reads the family
   * off it, and spending the piece pushes this id onto `Player.legacies`.
   *
   * A captured great person keeps it, exactly as a captured worker keeps its
   * charges — capture moves `ownerId` and touches nothing else about what the
   * piece *is*, so a stolen Imhotep leaves his legacy to his captor.
   *
   * **The renderer's fingerprint must learn it.** Piece visuals rebuild off a
   * hash of `(id, col, row, hp, ownerId)` (the trap in CLAUDE.md); a great
   * person that ought to look like Archimedes rather than like a settler is a
   * visual-affecting unit property, and the render pass adds it there.
   */
  person?: GreatPersonId;
  /**
   * **This great person has acted and is still on the board** (Magisterial
   * batch MG13, The Universal Genius; the triage's reading 23), or the key is
   * absent. Absent on every other piece, and on every great person that has
   * not acted, so a state with no such card in it serialises as it did before
   * this field existed.
   *
   * Written in one place, `greatPersonActAt` (`greatPeople.ts`), when the
   * person acts while its owner holds the `actThenWork` rule: the act pays
   * and the piece stays. It is never cleared, because the piece leaves the
   * board when it lays its work. Read in one place, `greatPersonActError`,
   * which refuses a second act. The work does not read it: a person lays its
   * work whether or not it has acted, and the work spends it.
   *
   * A field of its own, not `chargesLeft`. A great person's charge is never
   * counted down (either verb removes the piece whole), and a charge count
   * that could reach zero on a piece still standing would break the rule
   * that a piece with no charges left is gone. A card can also raise the
   * charges a piece is born with (`cardExtraCharges`), so "one charge left"
   * would not mean "has not acted".
   *
   * A captured person keeps it, as it keeps `person`: capture changes the
   * owner and nothing else. Not in the piece fingerprint (`signUnits`):
   * nothing about it is drawn. The unit panel shows it through the Act row's
   * refusal.
   */
  acted?: true;
  /** Uses already granted before this person is spent. */
  extraUsesTaken?: number;
  /**
   * The trade route this piece is **carrying**, or the key is **absent** on
   * every unit that is not on the road — which is all of them but a handful.
   *
   * Presence is the state, which is `path`'s, `fortified`'s, `chargesLeft`'s,
   * `sleeping`'s, `timed`'s and `person`'s convention and is here for the
   * seventh time for the same reason: a trader idling at home and one that has
   * never been sent must serialise identically, or two states that are the same
   * game would not compare equal.
   *
   * **The route is the piece.** There is deliberately no `GameState.routes`
   * register: the caravan *is* the route, so a route ends when the trader dies
   * with no bookkeeping anywhere, a plundered route is a dead unit, and "how
   * many routes do I run" is a count of units rather than a list that could
   * disagree with the board. That is the one structural decision the design doc
   * left open, and it is settled this way because every other shape needs a rule
   * for what happens to the register when the piece is killed.
   *
   * It is a fact about the **piece** and not about the type: whether a unit *may*
   * carry one is `UnitDef.trades`, which is the same two-fields-two-questions
   * split `greatWork` and `person` make.
   */
  trade?: TradeRoute;
  /**
   * This empire never paid for this piece, so it pays no maintenance on it —
   * or the key is **absent**, which it is for every unit that was built, bought
   * or seated at the start.
   *
   * Presence is the state, which is `path`'s, `fortified`'s, `chargesLeft`'s,
   * `sleeping`'s, `timed`'s, `person`'s and `trade`'s convention and is here for
   * the eighth time for the same reason: a warrior a city built and a warrior a
   * wonder handed over must serialise differently in kind rather than by a
   * `false`, or a game with no gifts in it would not compare equal to itself
   * before this field existed.
   *
   * The writers are:
   *
   *   1. `captureUnit`, for captured units.
   *   2. `realiseItem` with `free: true`, for windfall grants, building gifts,
   *      recruited great people, copied units and levies that grant free upkeep.
   *   3. `claimDiscoveryAt`, for a ruin's escort.
   *
   * A **completion** of a queued unit and a **purchase** deliberately do not
   * write it: those are pieces an empire paid for, and they go on the payroll
   * like everything else. That split is the whole reason `realiseItem` takes the
   * flag rather than deriving it — the one routine serves both.
   *
   * A captured piece keeps it, exactly as it keeps its charges and its
   * blessings: `captureUnit` sets it *because* changing hands is one of the
   * occasions, not as an exception to "capture touches nothing else".
   */
  freeUpkeep?: true;
  /**
   * **This piece holds no strategic copy** (Scientific batch S9, The Model
   * Army; the triage's reading 42), or the key is absent.
   *
   * Written in one place, `upgradeUnits` (`tech.ts`), when research upgrades
   * the piece past a resource gate its owner's law lifts
   * (`upgradeIgnoresResource`). The copies walk (`resolveCommitments`,
   * `cities.ts`) skips it, as it skips a free unit, so the piece takes no
   * copy now and none when the resource arrives. It is kept for the life of
   * the piece, through later upgrades and a change of owner. Presence is the
   * state, `freeUpkeep`'s convention.
   */
  unsupplied?: true;
  /**
   * **Gold a turn the town that raised this piece forgives it**, or the key is
   * absent — which it is for every unit not born under an Imperial Throne
   * (`BuildingDef.unitUpkeepRebate`, `docs/history/tech-gifts.md` §7).
   *
   * `freeUpkeep`'s **partial** cousin and deliberately a number rather than a
   * second flag: that one says the empire never paid for the piece at all and is
   * written at the named seams above, and this says the empire paid for it in a town
   * that keeps its own soldiers cheaply. A flag would have made the Throne a way
   * to field a free army; a number is a discount a ledger can print.
   *
   * Presence is the state, `freeUpkeep`'s convention for the tenth time: a
   * warrior raised before the Throne stood and one raised after it must
   * serialise differently in kind, and a game with no Throne in it serialises
   * exactly as it did before this field existed.
   *
   * **Written in one place**, `realiseItem` (`cities.ts`), off the buildings
   * standing in the town at the moment the piece is raised — a completion and a
   * purchase both, because both are pieces the town made. It is never rewritten:
   * the stamp is a fact about a *moment*, exactly as `unitStamp` is, so a Throne
   * razed next year does not put the legion back on full pay and a captured
   * piece carries its birthplace's bargain to its new flag.
   *
   * Read in one place, `explainUnitUpkeepRebate` (`upkeep.ts`), as a labelled
   * give-back line — never subtracted from the gross, so the creditors' sweep
   * (`disbandCandidate`) still picks the dearest piece by what it truly costs.
   */
  upkeepRebate?: number;
  /**
   * What this empire's **law** was worth to this piece on the day it was made —
   * or the key is **absent**, which it is for every unit born under a council
   * that had stamped nothing.
   *
   * Presence is the state, which is `path`'s, `fortified`'s, `chargesLeft`'s,
   * `sleeping`'s, `timed`'s, `person`'s, `trade`'s and `freeUpkeep`'s convention
   * and is here for the ninth time for the same reason: a warrior raised before
   * The Muster Roll and one raised after it must serialise differently in kind,
   * and a game with no such card in it must serialise exactly as it did before
   * this field existed.
   *
   * **Written at the birth by `createUnit`**, from `cardUnitStamp`, so a
   * completion, a purchase, a wonder's grant, a ruin's escort and a great
   * person's arrival are all stamped by one line, exactly as they are all
   * charged by one line. Two other places add to it, and only add: `realiseItem`
   * (`cities.ts`), for a row that mirrors another, and `upgradeUnits` (`tech.ts`),
   * for The Nassau Reforms (batch DT14). The stamp is a record of what happened
   * to the piece, so a card unslotted next year takes nothing back from the levy
   * it raised, and a captured piece keeps its old empire's stamp the way it keeps
   * its charges.
   *
   * The two readings are `unitMaxHp` and `unitStampStrength` (`unitData.ts`),
   * which is where the field's docblock lives. It is deliberately **not** in the
   * piece fingerprint: nothing it changes is drawn.
   */
  stamp?: UnitStamp;
  /**
   * This piece has been told to seek out unexplored land on its own, or the
   * key is **absent** when it is under its own orders.
   *
   * Presence is the state — `path`'s convention, here for the tenth time and
   * for the same reason: a warrior that never ranged ahead and one called back
   * to the colours must serialise identically.
   *
   * What it means: the `marchExplorers` phase (`turn.ts`) aims the piece at
   * `exploreTarget` (`explore.ts`) whenever it stands without a path, and
   * deletes the key — reporting it (`TurnReport.exploreEnded`) — the turn
   * nothing within reach would show it anything new. Three things end it, and
   * they are the sleep flag's endings one field over: **any other accepted
   * order naming the unit** clears it in `applyCommand`'s one seam (never per
   * handler), `cancelOrder` is the plain "never mind", and the search running
   * dry ends it from inside the resolution. Only `setAutoExplore` writes it.
   *
   * **The renderer's fingerprint hashes it** (`signUnits`): an exploring piece
   * takes the routed caravan's wash — busy, not orderable — so presence
   * changes what is drawn on a piece that has not moved, which is
   * `Unit.trade`'s case exactly.
   */
  autoExplore?: true;
  /**
   * The town this apostle or prophet is walking to, to open a mission there, or
   * the key is absent. The unit marches by itself and opens the mission when it
   * stands beside the town (`missionErrands.ts`). Any other accepted order ends
   * the errand, in `applyCommand`'s one seam, as it ends `autoExplore`.
   */
  missionTo?: number;
  /**
   * **The experience this unit has earned in combat** (batch WC3,
   * `docs/flags.md` (rrrrrr) part 3), or the key is absent until it earns any.
   *
   * A unit's rank is read from this number every time it is needed
   * (`rankOf`, `src/sim/ranks.ts`) and is never stored, the way a barbarian's
   * role is derived each turn. Each rank adds one flat strength line on the
   * combat ledger and does nothing else.
   *
   * Written only by `awardExperience` (`ranks.ts`), which `applyCombat` calls
   * once for each side of a fight that lives through it. Absent until the first
   * award, so a unit that has never fought serialises exactly as it did before
   * the field existed.
   *
   * It stays with the piece: an automatic upgrade changes the unit's type in
   * place (`applyUpgrade`, `tech.ts`), and a change of owner (`captureUnit`)
   * changes only the owner, so a barbarian that joins under Blood Brothers keeps
   * whatever it had. The renderer hashes the rank, not this number, into the
   * piece fingerprint (`signUnits`), because only a change of rank changes what
   * is drawn.
   */
  experience?: number;
}

/**
 * A live trade route, as it sits on the caravan carrying it (`Unit.trade`).
 *
 * A few facts and no more: the two ends, when it opened, which way the piece is
 * walking, whether it has reached the far town yet, and the mode. What the route
 * *pays* is nowhere here — it is derived every turn
 * from the two cities as they stand (`explainRouteYield` in `routeYields.ts`), so a
 * destination that finishes a library raises the route the next turn and a
 * destination that is captured stops paying its old owner. A snapshot of the
 * buildings at send time would be a second ledger.
 *
 * **A route has no term** (batch TR2, the user's ruling of 2026-11-10,
 * `docs/flags.md` (ggggggg)). It runs until its owner cancels it, or until a
 * war between the two ends, a plunder or a lost town ends it. The expiry turn
 * and the auto-resend flag that this shape carried until schema 228 are gone.
 */
export interface TradeRoute {
  /** The city the caravan set out from. **The city the route pays.** */
  from: number;
  /** The partner. Its buildings and people are what the route is worth. */
  to: number;
  /**
   * **The turn this route opened**, and the whole of "how long has this road
   * been running" (batch D2d, the age stamp).
   *
   * An **absolute** turn, read as `state.turn - startedTurn`, never decremented
   * and never swept.
   *
   * Everything that ends a route (a cancellation, a plunder, a partner lost to
   * war or to a border) destroys `Unit.trade` itself, and the next caravan sent
   * down the same road is a new route with a new date. So the continuity resets
   * the design doc names (`docs/six-decks-first-cut.md`, "Maturity is a
   * relationship") come from the shape and need no rule of their own.
   *
   * **Two things the doc asks for that this does not do**: a manual re-hire
   * within two turns does not inherit the old road's progress (the doc's grace
   * window), and a blockade does not pause the count. The number here is the
   * caravan's own unbroken run, which is what a card that pays "a road kept up"
   * prints.
   *
   * **Optional**, `sea`'s convention on this shape: there is exactly one place
   * a route comes into existence (`startRouteAt`) and it always writes this, so
   * every route on a board has a date. The key is optional so that a route
   * *assembled by hand* (a test fixture, a scenario) is still a legal route.
   * Absent is read as "cannot be shown to have run long enough", never as zero.
   */
  startedTurn?: number;
  /**
   * True while the caravan is walking *toward* `to`, false while it is walking
   * home. Flipped by `marchTraders` the turn it arrives, which is what makes the
   * piece shuttle rather than teleport — and what makes a road get walked in
   * both directions.
   */
  outbound: boolean;
  /**
   * True once the caravan has **reached the destination town**, or the key is
   * **absent** before that (batch TR2: *"routes can only be cancelled after
   * they've completed one trip to the destination city"*).
   *
   * Written once, by `marchOneTrader` (`turn.ts`), on the resolution that turns
   * the caravan round at `to`, and never cleared. `outbound` cannot answer the
   * question alone, because it is true again on every later trip out.
   * `routeReached` (`trade.ts`) is the one reading, and `cancelRouteError` asks
   * it. Presence is the state, `sea`'s convention.
   *
   * Not drawn: the piece fingerprint (`signUnits`) hashes only whether a route
   * is present, and this changes nothing on the board.
   */
  reached?: true;
  /**
   * True when this route is run **by sea**, or the key is **absent** when it is
   * run by land (the user's ruling, 2026-09-03: *"trade routes should stay
   * entirely either land only routes or water only routes"*).
   *
   * Presence is the state — `Unit.path`'s convention — and the absent half is
   * land on purpose: every route that existed before the ruling was a land route
   * and every route in a world with no coast still is, so a land route
   * serialises exactly as it always did.
   *
   * What it changes is two things and no more: the caravan is pathed with the
   * water-confined profile on every leg (`routeProfile`, `trade.ts`, read again
   * by `marchTraders` when it turns the piece around), and it **lays no road**
   * anywhere, harbours included (`layRoadUnder`, `roads.ts`). What a route pays
   * is untouched — a cargo is a cargo whichever way it travelled.
   */
  sea?: true;
  /**
   * **The hexes of the leg the caravan walks now**, as tile indices
   * (`tileIndex`): the hex it set out from, then each hex of its path (the
   * user's ruling of 2026-12-16: a route records its path so that a card can
   * pay for what the route passes).
   *
   * Written in one place, `writeRouteLeg` (`trade.ts`), each time a leg is
   * pathed: at the start of the route and at each turn-round. The outbound leg
   * and the leg home can differ, so the list is the latest leg and not the
   * union. `routeWalk` (`routes.ts`) is the one reading.
   *
   * Optional for `startedTurn`'s reason: a route assembled by hand in a test is
   * still a legal route. Absent is read as the two towns alone.
   */
  hexes?: number[];
}

/**
 * One entry in a city's production queue. Plain data, so it survives a save.
 *
 * A discriminated union rather than `{ kind, id: string }`: `kind` and `id` are
 * not independent — a `'unit'` item's id is a `UnitTypeId` and nothing else —
 * and writing that down means every consumer narrows for free instead of
 * casting. It stays two flat fields so it serialises as an ordinary object.
 */
export type QueueItem =
  | { kind: "unit"; id: UnitTypeId }
  | { kind: "building"; id: BuildingId }
  | { kind: "project"; id: ProjectId; workYield?: WorkYield };

/**
 * The three kinds of row a queue holds, for the gates that ask one question of
 * all of them (`buildError`, `isUnlocked`, `gatingTech` in `tech.ts`).
 *
 * Deliberately *not* the same type as `ProductionCategory` (`buildingData.ts`),
 * which is what a production bonus may name and stops at unit/building. No
 * production bonus names a city project: a project's cost is the age table in
 * `data/rules.json`, and no card or building changes it in this build.
 */
export type QueueKind = QueueItem["kind"];

/**
 * A city.
 *
 * Position is offset `(col, row)` exactly as a unit's is, so the tile a city
 * stands on needs no conversion. `name` is stored rather than derived because a
 * player will eventually rename one, and because deriving it from an index into
 * the rules list would silently rename every city when that list is retuned.
 *
 * The three baskets are all "progress toward the next thing", all in the units
 * of the thing that fills them, and all kept rather than reset when the thing
 * completes — the remainder is overflow and belongs to the next item:
 *
 *   foodBasket    food toward the next population point (`growCities`)
 *   hammerBasket  production toward the front of the queue (`advanceProduction`);
 *                 since schema 111 the front row's own bucket, with every other
 *                 row's parked beside it in `itemProgress`
 *   culture       culture toward the next border tile (`expandBorders`)
 *
 * `culture` is the city's *unspent* culture, not its lifetime total; the running
 * total the player accumulates is `Player.culturePool`, which the same yield
 * feeds in parallel. `tilesClaimed` counts expansions rather than owned tiles,
 * because it is the input to the cost curve and the free ring a city is founded
 * with must not make the second tile expensive.
 *
 * `workedTiles` is derived state — `assignCitizens` recomputes it from scratch
 * every `collectYields` — but it is stored anyway: the UI draws it, and a value
 * the player can see is a value that has to survive a save.
 *
 * `lockedTiles` is the opposite: pure player intent, never derived, and the one
 * input `assignCitizens` cannot recompute. See `setLockedTiles` in `commands.ts`
 * and the assignment rules in `cities.ts`.
 */

/**
 * The banks a purchase is paid from: the treasury, the faith pool and, since
 * Magisterial batch MG11, the culture pool, from which Magnificence buys the
 * world wonder at the front of a town's queue.
 *
 * Declared here beside `City` rather than in `purchase.ts` because
 * `City.buildingBanks` records which bank paid for a building, and
 * `purchase.ts` imports this module: an import the other way would be the
 * runtime cycle `moduleCycles.test.ts` exists to catch. `purchase.ts`
 * re-exports it by name, so every caller still imports it from there.
 */
export type PurchaseCurrency = 'faith' | 'gold' | 'culture';

/**
 * One empire's commercial post in one town (batch D2e) — the per-empire half of
 * a trading post, which `City.tradingPost` could never be because both ends of
 * a route write the same flag.
 *
 * **A date, not a flag**, and that is the whole of the record. An empire's post
 * ripens after twenty turns of unbroken trading presence here
 * (`rules.trade.postEstablishTurns`, the "normal twenty-turn term" the design calls
 * for), so what has to be stored is when the presence started; whether it has
 * ripened yet is a subtraction anybody can do. `TimedEffect.expiresTurn`'s
 * discipline exactly — an absolute turn, compared and never counted down — and
 * the reason a post needs no sweep and no phase of its own.
 *
 * `since` moves in one direction only, and only while the post is still unripe:
 * the two writers in `trade.ts` add a record when an empire's first caravan
 * reaches the town and drop an unripe one when that empire's last route to the
 * town ends. Once a post is established the record is never touched again —
 * which is what makes "going to war does not remove these posts" true without a
 * clause anywhere saying so.
 */
export interface Mission {
  /** The empire that sent it, and the one it pays. A player id. */
  by: number;
  /** The religion it presses. */
  religion: ReligionId;
  /**
   * The absolute turn it opens on. Before that it presses nothing and pays
   * nothing. Written once, when the preacher arrives.
   */
  opensTurn: number;
}

/**
 * What an independent town asks of one player. `had` is the count when the
 * quest was shown, so only what the player does afterwards meets it.
 */
export type TownQuest =
  | { kind: 'camp'; col: number; row: number; had: number }
  | { kind: 'route' }
  | { kind: 'tech'; tech: TechId }
  | { kind: 'building'; building: BuildingId }
  | { kind: 'wonder'; had: number }
  | { kind: 'project'; had: number }
  | { kind: 'greatPerson'; had: number }
  | { kind: 'luxury'; resource: ResourceId };

/** One player's standing in one independent town. Written from the turn they meet. */
export interface IndependentCourt {
  by: number;
  /**
   * Quests finished here. Each is an envoy for the rest of the game, unless the
   * player attacks the town. The envoy that The Bureau of Tributaries adds is
   * counted here too.
   */
  quests: number;
  quest?: TownQuest;
  /** The absolute turn the next quest may be shown on, after one is finished. */
  nextQuestTurn?: number;
  /** The absolute turn this player last struck the town. Read only while the two are at war. */
  attackedTurn?: number;
}

/** A town that belongs to nobody (`independents.ts`). Its row in the data gives its name, yield and bonus. */
export interface IndependentTown {
  /** The seat that owns the town and its two units. A player id. */
  seat: number;
  cityId: number;
  row: IndependentId;
  /** The age its size and its garrison were last set for. */
  age: number;
  /** The player who holds the town's bonus. Stored, because on a tie the present patron stays. */
  patron?: number;
  /**
   * The absolute turn this town next sends its patron a unit (The Client
   * Levies). Absent while its patron holds no such card. Written by
   * `sendClientLevy`, and cleared by `settlePatron` when the patron changes.
   */
  nextLevyTurn?: number;
  /** One entry for each player who has met the town, in seat order. */
  courts: IndependentCourt[];
}

export interface CommercialPost {
  /** Whose post it is. A player id, never an index into anything. */
  by: number;
  /**
   * The absolute turn this empire's unbroken trading presence in the town
   * began — the turn its first still-running route here opened.
   *
   * A post written established by a reward (`writeEstablishedPost`,
   * `posts.ts`) is dated more than a full post term before the turn it was
   * written, so it is established from that turn on. The date can be below zero.
   */
  since: number;
}

export interface City {
  id: number;
  ownerId: number;
  name: string;
  col: number;
  row: number;
  population: number;
  /**
   * Hit points, out of `combat.cityBaseHp`. A city is a defender like any other
   * piece: it is shot at, it is stormed, and it heals `combat.cityHealPerTurn`
   * every turn in the `healCities` phase.
   *
   * A city is never destroyed by damage — ranged fire floors it at 1 (the Civ
   * rule: bombardment softens, infantry takes) and a melee blow that would empty
   * it captures it instead, restoring `combat.cityCaptureHpFraction` of the
   * maximum under its new owner. So `hp` is always in `[1, cityMaxHp(city)]`.
   */
  hp: number;
  /** Food banked toward the next population point. May go negative: starvation. */
  foodBasket: number;
  /** Culture banked toward the next border tile. See the docblock. */
  culture: number;
  /** How many tiles this city has claimed by expansion. Drives the cost curve. */
  tilesClaimed: number;
  /** Completed buildings, in the order they finished. At most one of each. */
  buildings: BuildingId[];
  /**
   * **The second copies this town holds**, in the order they finished, or
   * absent when it holds none (The New Exchange, the Commerce Doctrines of
   * 2026-12-16: "each of your towns may hold a second copy of each gold
   * building"). Each id is also in `buildings`, and appears here at most once.
   *
   * A list of its own rather than a second entry in `buildings`, because that
   * list is "at most one of each" and many readers rely on it: the build list,
   * the stamps in `buildingTurns`, the score and the triumphs. The readers of
   * what a building *does* ask `townBuildings` (`statecraft/evaluator.ts`),
   * which returns these beside the first copies, so a copy pays its yields,
   * counts as a building of its category and costs its upkeep
   * (`explainBuildingUpkeep`). `addBuildingCopy` is the one writer. A copy is
   * never removed, as a building is never removed.
   */
  buildingCopies?: BuildingId[];
  /**
   * **The turn each of those buildings joined this town**, or the key is
   * **absent** on a town that has raised nothing (batch D2d, the age stamp).
   *
   * `Tile.improvedOn` one scale up and the same discipline: an **absolute** turn
   * compared against `state.turn`, never a countdown — `TimedEffect.expiresTurn`'s
   * rule, `SlottedOrder.sealedUntil`'s and `purchasedUnitTurn`'s below. Nothing
   * decrements it and no phase sweeps it; the whole reading is
   * `state.turn - buildingTurns[id] >= turns`, which is what lets a card say "a
   * Library that has stood twenty turns" without anything anywhere ticking.
   *
   * Keyed by `BuildingId` beside `buildings` rather than folded into it, because
   * that list is *order* and this is *date*: a list of pairs would have broken
   * every reader of a town's shelf, and a parallel array would have been a second
   * thing to keep in step. Nothing iterates this object for an outcome — every
   * sweep walks `buildings` (completion order) and looks a turn up by id, which
   * is the determinism rule read for an object, exactly as `followers` reads it.
   *
   * **"Placed" is the turn the stones topped out in *this* town**, whichever way
   * they got there: a building completed, a building bought at the till and a
   * relic laid by an apostle are all "the town now has the thing", and
   * `addBuilding` is the one seam all three go through. A **captured** town keeps
   * its stamps untouched, exactly as it keeps the buildings themselves — pay
   * follows the stones, and a conqueror who takes a town with a century-old
   * library has taken a century-old library. A town founded with a card's free
   * Monument is stamped with its founding turn, which is the turn that Monument
   * went up.
   *
   * There is no entry for a building that is not in `buildings`, and nothing ever
   * removes one: a building is never demolished in this game, and a town that is
   * razed takes its whole record with it.
   */
  buildingTurns?: Partial<Record<BuildingId, number>>;
  buildingRelics?: { card: CardId; source: string; building: BuildingId; count: number; science: number; culture: number }[];
  /**
   * **Which bank paid for each of those buildings**, for the ones somebody
   * bought — or the key is absent on a town that has bought none (batch C8).
   *
   * `buildingTurns`' companion, written in the same line of `addBuilding` and
   * for the same reason that field exists: a fact about how a building arrived
   * that cannot be worked out afterwards. A turn after the stones are up, a
   * bought library and a built one are the same library — so the till has to say
   * so at the moment it rings, or nothing can ever say so again.
   *
   * **Absence means nobody bought it.** A row completed in the queue, a card's
   * grant, a founding law's free Monument and an apostle's relic all leave no
   * entry, which is the honest record and is also the shape every town saved
   * before this field already has.
   *
   * Keyed by `BuildingId` beside the shelf, exactly as the dates are, and for
   * the same reason: the list is order, this is provenance, and nothing iterates
   * this object for an outcome. Nothing removes an entry, because nothing
   * demolishes a building; a captured town keeps its record along with its
   * stones, so a bought library goes on paying its captor.
   *
   * The one reader is `buildingBank` below.
   */
  buildingBanks?: Partial<Record<BuildingId, PurchaseCurrency>>;
  /**
   * True once this city has been taken by force, ever.
   *
   * The one thing about a city that cannot be recomputed from the board, which
   * is why it is stored rather than derived: a captured town keeps its
   * buildings, its people and its ground, and by the turn after the fight there
   * is nothing left to distinguish it from one somebody built. The authority
   * meter needs exactly that distinction — a seized city costs 3 where a founded
   * one costs 2 (design ledger, Entry XIV.D.2) — so `captureCity` in `combat.ts`
   * raises this and nothing ever lowers it.
   *
   * *Ever*, and that is the design: a city that has changed hands is a seized
   * city thereafter, including for the empire that founded it and won it back.
   * Conquest is meant to self-throttle, and a war of reconquest is still a war.
   * It also means a captured capital is no longer anybody's capital — see
   * `capitalCityOf` in `cities.ts`, which seats the palace in the oldest city
   * its owner actually founded.
   */
  captured: boolean;
  /**
   * **This town joined its empire of its own will** (The Attalid Bequest), or
   * absent. Presence is the state, and nothing clears it. The town counts as one
   * that was never taken by force. The one thing the mark changes is the
   * capital: a town that joined is the capital only of an empire that holds no
   * town it founded, as a captured town is (`capitalCityOf`). It needs a mark
   * because an independent town is older than every capital.
   */
  joined?: true;
  /**
   * The absolute turn this town last changed hands by force, or absent for a
   * town nobody has taken (`docs/wager.md` §3b, The Taken Town).
   *
   * `captured` is sticky and says *whether ever*; this says *when last*, which
   * is the only reading that can answer "taken this age and still held" without
   * a per-age counter to reset. Written where the flag is (`captureCity`), an
   * absolute stamp compared and never ticked, and kept on a town retaken by its
   * founder for `captured`'s own reason — the fact happened.
   */
  capturedOn?: number;
  /**
   * True while this town is a **puppet** — taken by force and not yet annexed
   * (`docs/war-diplomacy.md`, 9b; Civ V's rule).
   *
   * The key is **absent** for every town that is not one, which is every town
   * anybody founded and every conquest its captor has annexed: presence is the
   * state, so a game with no puppets in it serialises exactly as one from
   * before the field existed. `captureCity` writes it and `annexCity` deletes
   * it, and those are the only two.
   *
   * It is a second field beside `captured` rather than a reading of it because
   * they say different things and both are needed: `captured` is *sticky and
   * forever* — a town that has changed hands is a seized town for the rest of
   * the game, including for the empire that founded it and won it back — while
   * this is a **standing arrangement** the captor may end at any time and never
   * resume. What a puppet is worth is two readings and no more: it asks its
   * captor less writ (`cityAuthorityCost`) and its citizens ask for less
   * contentment (`explainHappiness`), both off `rules.war`.
   *
   * A puppet's production queue is deliberately **not** refused by the reducer.
   * The town is uncontrollable from the *interface* (the city panel locks it),
   * because under the ruling a puppet builds what the seat's own appraisal
   * picks — issued as ordinary logged commands by whichever client drives the
   * seat — and a reducer that refused them would be refusing the mechanism.
   */
  puppet?: true;
  /**
   * The town's **unrest**, or the key is **absent** for every town that is not
   * in it (batch WC1, `docs/flags.md` (rrrrrr) part 1).
   *
   * A town taken by force enters unrest whether it is kept as a puppet or
   * annexed, and so does a town retaken by the empire that founded it.
   * `captureCity` writes a fresh record on every capture, so a town taken again
   * while still in unrest starts over for its new owner. Annexing a puppet
   * leaves the record alone, and a town handed over at a treaty table is not
   * taken by force, so the handover neither starts nor ends one.
   *
   * While the record stands the town makes none of the yields
   * `rules.war.unrest.halts` names (the unrest gate, `docs/yields.md` step 13)
   * and its borders do not grow. The `unrest` phase (`runUnrest`,
   * `src/sim/unrest.ts`) fills `progress` each turn and deletes the record when
   * it reaches `target`.
   *
   * Presence is the state, `puppet`'s rule: a game in which nobody has taken a
   * town serialises exactly as one from before the field existed.
   */
  unrest?: CityUnrest;
  /**
   * True once this town has been somebody's **seat of government** — written at
   * the moment it is taken from an empire whose capital it was.
   *
   * The one thing about a captured capital that cannot be recomputed
   * afterwards, and it is here for `captured`'s exact reason: `capitalCityOf`
   * is derived and prefers a town its owner actually *founded*, so the instant
   * a palace changes hands nothing on the board says it was ever one. Razing
   * reads it — a capital is never razeable (the orchestrator's default, ruled
   * 2026-09-03) — and nothing else does.
   *
   * Absent on every ordinary town, presence-is-the-state, and never cleared: a
   * palace pulled down is still a palace that stood.
   *
   * **Read by the bead alone since 2026-09-15** (`capitalCaptured`); razing
   * reads `originalCapital` below. The user's ruling (`docs/flags.md` (ggggg)):
   * a capital *re-seated* after the first fell is a capital `capitalCityOf`
   * names and this flag records, but pulling it down is not the sacrilege the
   * rule is about — and refusing it meant that a warlord taking an empire's
   * towns in order could never raze any of them.
   */
  wasCapital?: true;
  /**
   * True on the first town an empire ever founded — its **original seat of
   * government** — written once at founding (`createCity`) and never cleared,
   * whoever holds it since.
   *
   * Stored rather than derived, for `wasCapital`'s reason turned around: once
   * the palace changes hands nothing on the board says which of an empire's
   * founded towns was the first, because `capitalCityOf` reads the *current*
   * seat and the original may be three owners away by then. Razing reads it
   * (a founding capital is never pulled down, by anyone, ever); nothing else
   * does. Presence-is-the-state.
   */
  originalCapital?: true;
  /**
   * **Whose original capital this town is** (Dominion batch D6): the empire
   * that founded it as its first town. Written beside `originalCapital` in
   * `createCity` and never changed, so it is present exactly where that flag
   * is. Two commissions read it: Commission: Hold the Capitals counts only
   * other empires' original capitals, and Commission: The Captured Marvel
   * counts a captured town only if it was another empire's original capital.
   */
  originalCapitalOf?: number;
  /**
   * **The turn this town was founded** (batch DT1). Written once, in `createCity`,
   * and kept through every change of owner. An absolute turn, compared and never
   * ticked. The `foundedSince` scope reads it, for The Universal Monarchy's
   * "towns you found from now on".
   */
  foundedTurn: number;
  /** Production queue, front first. Replaced wholesale by `setCityProduction`. */
  queue: QueueItem[];
  /**
   * Production banked toward the front of the queue.
   *
   * Since schema 111 it is the **front row's bucket** and not a basket that
   * follows whatever is put in front of it: re-heading a queue parks what is in
   * here under the row it was spent on (`reaimProduction`, the one seam) and
   * loads whatever that row had banked. A town with an empty queue banks here
   * too, and those unaimed hammers pay for the next thing queued exactly as
   * they always did.
   */
  hammerBasket: number;
  /**
   * **Hammers committed to a queue row that is not at the front** — schema
   * 111's other half (`docs/flags.md` (www)), keyed by the row's own
   * `queueItemKey` ("building:granary", "unit:archer", "project:fair").
   *
   * `hammerBasket` is the front row's bucket and this is every other bucket, so
   * between them they are "progress per queue item". A town three turns into a
   * granary that is told to raise spearmen instead keeps the granary's three
   * turns, and a project put aside keeps its own in the same way.
   *
   * Presence is the state and a key is **deleted** rather than zeroed, for
   * `techProgress`' reasons exactly. Overflow is deliberately *not* in here: what
   * is left in the basket after a thing completes was never spent toward that
   * thing, so it follows the queue to whatever comes up next.
   */
  itemProgress?: Record<string, number>;
  /** Tiles the citizens work, excluding the free centre. Sorted by tile index. */
  workedTiles: { col: number; row: number }[];
  /**
   * Tiles the player has pinned a citizen to, in the order they pinned them.
   * `assignCitizens` works these first and fills the rest by score. Player
   * intent, not derived state: order is preserved exactly as sent, and an entry
   * that is not currently workable is ignored rather than dropped.
   */
  lockedTiles: { col: number; row: number }[];
  /**
   * What this town's people are being placed **for**, or the key is **absent** —
   * which it is for every town until somebody says otherwise, and absent means
   * `'default'`: the balanced ordering the game has always used.
   *
   * `lockedTiles`' sibling one grade coarser, and player intent in exactly its
   * sense: a pin says *this hex*, a focus says *this kind of hex*, and neither
   * can be recomputed from the board. Presence is the state (`tradingPost`'s
   * rule): there is no `'default'` written anywhere, so a saved town that was
   * never told anything serialises as it always did.
   *
   * A pin outranks it — see `chooseCitizens`, which seats every honoured lock
   * before the focus sorts what is left — and a focus never starves a town:
   * `assignCitizens` puts the balanced sheet back when the focused one would
   * leave the citizens short. **Cleared when the town changes hands**
   * (`handOverCity`), with the queue and the pins: it is the old owner's
   * arrangement, and a puppet takes no focus at all until it is annexed.
   */
  focus?: CitizenFocus;
  /**
   * True when this town has been told to **stop growing** — to work its ground
   * for anything but the bushels that would fill the basket — or the key is
   * absent, which it is for every town nobody has said it about.
   *
   * A second field rather than a fourth focus, because it is a different kind of
   * instruction: a focus says which yield to prefer, and this says what the food
   * *surplus* may be (nothing). The two compose — a town may avoid growth while
   * chasing hammers — and neither may starve the place: the cap is applied by
   * swapping worked hexes down while the harvest still feeds the citizens, and
   * `capFoodSurplus` stops the moment the next swap would not (`cities.ts`).
   * While a card moves the town's food surplus into production (The
   * Breadbasket, Expansionist batch E6), the cap does not run: the surplus goes
   * into production instead, and the basket still gains nothing
   * (`assignCitizens`).
   */
  avoidGrowth?: true;
  /**
   * Effects that run out — an Omen Reading on this town's scribes, a
   * Consecration of its bounds — or the key is **absent**, which it is for every
   * city almost all of the time.
   *
   * `Unit.timed`'s twin, same convention and same reason. A **captured** city
   * keeps them, and that is deliberate rather than an omission: a rite was
   * performed on the *place*, and the conqueror inherits the walls, the granary
   * and the calendar together. Its effects then pay their new owner, because
   * every reader asks the city's owner for the empire half and the city itself
   * for this half.
   */
  timed?: TimedEffect[];
  /**
   * True once a caravan has ever set out from this town or arrived at it, or the
   * key is **absent** on a town no route has touched.
   *
   * **History, and it is never cleared** — the same kind of fact `captured` is,
   * and stored for the same reason: a post is a thing that *happened* to a
   * place, and by the turn after the route ends there is nothing on the board
   * left to derive it from. A captured town keeps its post, exactly as it keeps
   * its granary.
   *
   * What it buys is **range**: each post among a proposed route's two endpoints
   * is worth `rules.trade.postRangeTurns` more turns of march
   * (`routeStartable`), which is the user's ruling — the first caravan to a
   * town is the expensive one and every one after it reaches further. Nothing
   * else reads it.
   */
  tradingPost?: boolean;
  /**
   * Which empires keep a commercial post in this town, or the key is **absent**
   * on a town no caravan has traded with (batch D2e).
   *
   * `tradingPost` beside it answers a different question and keeps answering it:
   * that flag is about the *place* — has any route ever touched this town — and
   * it buys route range for whoever sends the next caravan. This list is about
   * *whose*, which is the thing five Commerce cards ask and the flag cannot say.
   * Both stay, because "a town on the trade network" and "my house stands here"
   * are two facts and a card wants the second.
   *
   * One record per empire, appended in the order the presences began, and read
   * by index nowhere — so the order is stable under replay and never an outcome.
   * There are three writers: `openPost` and `closePost` (`trade.ts`), and
   * `writeEstablishedPost` (`posts.ts`).
   */
  posts?: CommercialPost[];
  /**
   * The missions in this town, at most one of each religion, or the key is
   * **absent** on a town with none (`docs/plans/missions-2026-12-23.md`). In the
   * order the preachers arrived. A mission stays when the town changes hands, and
   * goes only with the town. The one writer is `placeMission`
   * (`missionErrands.ts`).
   */
  missions?: Mission[];
  /**
   * The turn this town last bought a unit, in any currency, or the key is
   * **absent** on a town that never has (user, 2026-08-28 playtest: "cities can
   * only purchase a single unit per turn"; and the ruling of 2026-11-23,
   * `docs/flags.md`, "Eight simpler rules": "One bought unit each turn").
   *
   * One number for the town. From 2026-09-02 to schema 264 it was a record with
   * one stamp for each of three classes (military units for gold, civilian units
   * for gold, and units for faith), so a town could buy one of each in a turn.
   *
   * An **absolute** turn compared against `state.turn`, never a countdown —
   * `TimedEffect`'s rule and `SlottedOrder.sealedUntil`'s, applied to the
   * shortest-lived fact in the game. The whole reading is
   * `city.purchasedUnitTurn === state.turn`, so nothing decrements it, no phase
   * clears it and the value is *already* meaningless the moment the turn rolls
   * over. That is what makes the rule safe under simultaneous turns: there is no
   * moment in the pipeline where it has to have been reset.
   *
   * **Units only.** A treasury that can turn coin into a garrison as fast as it
   * can click is the thing the note is about; a town that buys a granary and a
   * library on the same afternoon has bought two things it then has to feed.
   * Written by `purchaseItemAt` and read by `purchaseError`, and by nothing
   * else in the simulation.
   */
  purchasedUnitTurn?: number;
  /**
   * **The turn this town last used the extra military purchase** that The
   * Recruiting Captains gives it, or absent when it never has. A second stamp
   * beside `purchasedUnitTurn`, read and written in the same two places. A
   * military unit uses this one first, so a town may buy a soldier and a settler
   * in either order.
   */
  purchasedExtraTurn?: number;
  /**
   * How many of this town's citizens follow each religion, or the key is
   * **absent** on a town nobody has preached to — which is every town for most
   * of a game.
   *
   * **Civ V's citizen model, and the whole of "a city follows a religion"**
   * (user, 2026-08-27): a religion does not take a town, it takes people in it
   * one at a time, and the town follows the one more than half its citizens
   * do (`cityReligion`). Everything else — the banner, the founder's trickle,
   * what a follower belief pays — is derived from that one count.
   *
   * The rest of the population follows nothing, and that is a *derivation*
   * rather than a stored figure: `population` minus the sum here. A second
   * count of the unconverted would be a second answer, and the first thing it
   * would do is disagree the turn a citizen was born.
   *
   * Keyed by `ReligionId`, which is a number, so a serialised town reads
   * `{"0": 3}`; nothing iterates this object for an outcome — every sweep walks
   * `GameState.religions` (founding order) and looks a count up by id, which is
   * the determinism rule read for an object.
   *
   * A **captured** town keeps its followers, exactly as it keeps its granary and
   * its blessings: a conquest changes whose town it is, not what the people in
   * it believe.
   */
  followers?: Partial<Record<ReligionId, number>>;
  /**
   * Faith banked toward the *next* convert, per religion, or the key is
   * **absent** — which it is for every town nothing is pressing on.
   *
   * The one thing about the tide that has to be stored: pressure is recomputed
   * from the board every turn (`explainPressure`), but *how close the next
   * citizen is to turning* is history, and a game that recomputed it would
   * convert a town the instant a holy site went up or never at all. Every
   * `rules.religion.pressurePerConvert` in here buys one citizen and is spent;
   * the remainder carries, exactly as a food basket's does.
   *
   * **Two routines fill it and they share one converter** (`bankPressure`,
   * `religion.ts`): the `spreadReligion` phase (the tide), and `pressLump`,
   * which presses a lump at once. A lump comes from a card's grant at a moment (The Crusade's
   * kill, The Parishes' founding, Pentecost's conversion).
   */
  pressureBank?: Partial<Record<ReligionId, number>>;
  /**
   * **The last turn this town turned to each religion as a foreign town**, or
   * the key is absent for a religion it never turned to that way (Devotion
   * batch DV6, the `townConverted` moment; the triage's reading 4).
   *
   * "Foreign" means the town was not held by the empire the religion pays
   * (`religionFounder`). Each entry is an absolute turn compared with
   * `state.turn`, never a countdown: the moment is queued only when the entry
   * for that religion is not this turn. So a town pays the moment at most
   * once a turn for each religion, and a chain of moments, where two empires'
   * lumps turn the same towns back and forth, always ends.
   *
   * Written only by `noteFirstConversion` (`religion.ts`), whether or not any
   * card rides the moment, so a card seated later reads the same world. Keyed
   * by `ReligionId`, as `followers` is, and nothing iterates it: the one
   * reading looks one religion up. A captured town keeps it.
   */
  convertedOn?: Partial<Record<ReligionId, number>>;
  /**
   * How many of this town's citizens have left the fields for each trade
   * (ledger Entry XLVIII), zero for every family in a town with no guild — which
   * is every town for the first stretch of a game.
   *
   * **Written in full rather than by presence**, which is the one place this
   * town breaks with `followers` and `pressureBank` beside it, and the reason is
   * that a specialist count is *arithmetic* and not an event: `population −
   * specialists` is the number of citizens `assignCitizens` seats on hexes, and
   * it is asked of every city on every pass over the map. Four zeros in a
   * serialised town are cheaper than an optional lookup in the innermost loop
   * the simulation has, and a field that is always there can never be the reason
   * a sweep forgot to ask.
   *
   * A **captured** town keeps its guilds, exactly as it keeps its granary and
   * its followers: a conquest changes whose town it is, not what its people do
   * for a living.
   */
  specialists: Record<SpecialistFamily, number>;
  /**
   * Renown banked toward this town's **next** specialist — the guild bar.
   *
   * `foodBasket`'s shape one currency over, and it carries for the same reason:
   * the threshold is spent and the remainder stays, so a town does not lose the
   * overflow it earned on the turn a guild formed. It is filled by the `guilds`
   * phase alone (`guilds.ts`) and emptied to zero by exactly one other thing —
   * `dismissSpecialist`, where the restart *is* the price of the verb.
   *
   * The empire's renown pool is untouched by all of this: the bar is a second
   * reading of the same trickle, never a diversion of it. A library pays its
   * owner one renown toward a great person **and** one into the bar of the town
   * it stands in.
   */
  guildBasket: number;
  /**
   * The patron this town's cathedral was dedicated to, or the key is **absent**
   * — which it is for every town that has not finished one, which is most of
   * them for most of a game (design ledger Entry LV).
   *
   * **Presence is the state**, `tradingPost`'s rule and `Unit.trade`'s: there is
   * no "unconsecrated" value and nothing to clear. It is written in exactly one
   * place (`realiseItem`, when a completed row carries `BuildingDef.consecrated`)
   * and read in exactly one (`liveCityEffects`' consecration source), so the
   * dedication and what it pays cannot drift.
   *
   * It is **rolled, not chosen** — one draw off `state.rng` at the moment the
   * stones are topped out — and it therefore replays: a save is `{config, log}`,
   * the same commands reach the same completion in the same order, and the
   * generator is at the same point when they do.
   *
   * A **captured** town keeps its dedication, exactly as it keeps its granary,
   * its followers and its blessings: a conquest changes whose town it is, not
   * which saint the masons carved over the door. What the patron pays therefore
   * follows the stones, which is the wonders framework's rule one scale down.
   */
  consecration?: ConsecrationId;
  /**
   * When this town last spent a citizen on a levy, or the key is **absent** on a
   * town that never has (batch L, `levies.ts`).
   *
   * Absolute turns compared against `state.turn`, never countdowns. `turn` is
   * the last levy of any kind, which is what the shared waiting period reads.
   * `after` holds, per card, the turn that card last hung its effects on this
   * town (Seasonal Levies' "at most once every twenty turns"). Written only by
   * `levyAt`. A captured town keeps it, like everything else that happened to
   * the place.
   */
  levy?: CityLevyRecord;
  /**
   * **The most citizens this town has ever had** (Expansionist batch E2), for
   * The Grain Census and The Freedom of the City.
   *
   * Written when the town is founded (`foundCityAt`, the founding size) and
   * raised only by `settleSizeRecord` (`cities.ts`), which growth and every
   * population grant call. It never falls: a famine or a levy takes a citizen
   * and leaves the record where it was, so a town that regrows that citizen
   * has not grown past its record. A captured town keeps it. Absent on a town
   * made without `foundCityAt` (a test's town), and then `settleSizeRecord`
   * reads the population before the gain as the record.
   */
  largestSize?: number;
  /**
   * **The empires this town has been connected for**, in the order it happened
   * (Expansionist batch E2, The Opening of the Roads).
   *
   * Written only by the `roadJoinings` phase (`roadJoinings.ts`). The first
   * time the town is connected while an empire holds it (the town holds that
   * empire's established trading post), the owner's id is added and the
   * `joinedToCapital` occasion pays. The id is added whether or not the owner
   * holds a card that pays, so a card seated later pays only for towns connected
   * after it. It is a list rather than one id, so a town that changes hands can
   * pay its new owner once, and a town that comes back to an owner it already
   * paid pays nothing again. Absent until the first time.
   */
  joinedBy?: number[];
  /**
   * **The commissions that marked this town**, each with the empire that held
   * the town when its goal was met (Expansionist batch E5, The Heartland).
   *
   * Written only by `markGoalTown` (`commissions.ts`), when a reward's
   * `markTown` is paid. The `markedBy` town scope admits the town while the
   * empire named holds it, so a town that changes hands loses the mark's
   * effects for its new owner (the triage's reading 40). Absent until the
   * first mark.
   */
  markedBy?: { card: OrderId; owner: number }[];
  /** A town keeps the yield it earned on each capture, including after a transfer. */
  captureGrants?: { card: CardId; yields: CardYieldBag }[];
}

/** See `City.levy`. */
interface CityLevyRecord {
  /** A card can spend a citizen and stamp its aftermath before the first levy. */
  turn?: number;
  after?: Partial<Record<CardId, number>>;
  /**
   * **Citizens due home** from earlier levies, for The Mit'a (Expansionist
   * batch E1). Each entry is the absolute turn the citizen returns on and the empire
   * that levied it, oldest first. Written by `levyAt`; read and emptied by the
   * `levyReturns` phase, which gives a citizen back when its turn comes. An
   * entry whose empire no longer holds the town is dropped, so a captured town
   * gives its new owner nothing. Absent when nobody is due.
   */
  returns?: { turn: number; ownerId: number }[];
}

/**
 * One town's unrest: how much pacification it needs, how much it has, and how
 * many turns it has spent with no soldier of its owner inside. See `City.unrest`.
 *
 * Two of the three are counts rather than turns, and neither is a countdown.
 * `progress` is a basket, filled like a food basket and compared against
 * `target`. `unguarded` counts the turns that qualified, so the rebel cadence
 * counts such turns however they are spread out; a turn with a garrison in the
 * town adds nothing to it and takes nothing from it. Rebels are off by default
 * (`rules.war.unrest.rebelEveryTurns` is 0), and the count is still kept.
 */
interface CityUnrest {
  /**
   * Pacification needed to end the unrest: `rules.war.unrest.turns`, read at
   * the moment the town was taken. It is the same for every town now. It stays
   * on the record, as it was when the target depended on the town's size, so
   * the panel's bar and the phase compare `progress` against the record alone.
   */
  target: number;
  /** Pacification banked so far. Unrest ends the turn this reaches `target`. */
  progress: number;
  /**
   * Turns this unrest has ended with no military unit of the town's owner
   * standing in it. A rebel rises on each turn that takes this to a multiple of
   * `rules.war.unrest.rebelEveryTurns`.
   */
  unguarded: number;
}

/** What a war loss was: a unit destroyed or captured, or a town taken by force. */
export type WarLossKind = 'unit' | 'town';

/**
 * One loss an empire suffered to another empire. See `Player.warLosses`.
 *
 * The record says what was lost and not what it costs. A loss costs no
 * happiness since war weariness was removed (2026-11-23).
 */
export interface WarLoss {
  /** `state.turn` when the loss happened. Compared against the window. */
  turn: number;
  /** The empire that destroyed, captured or took it. Never the barbarians. */
  by: number;
  kind: WarLossKind;
}

/**
 * A religion's id: its **index in `GameState.religions`**, which is founding
 * order.
 *
 * A number rather than a string for the reason `City.id` is one — it is handed
 * out by the register that holds the thing — and founding order rather than a
 * counter because the register is an array and the array *is* the order. Every
 * tie in the whole subsystem ("the religion with the fewest followers, ties by
 * religion id order") is broken by it, so it has to be an order the state
 * carries and not one an object's keys happen to produce.
 */
export type ReligionId = number;

/**
 * One religion, founded by one empire's prophet, followed by whoever the tide
 * reaches.
 *
 * **Identity is the pantheon**: the beliefs the founder had consecrated at the
 * moment of founding are copied here. Their axes guide the name draw.
 * They are a *snapshot* rather than a live reading of
 * `Player.pantheon`, because a religion outlives the moment — an empire that
 * consecrates a fourth god afterwards has not renamed its faith.
 *
 * `follower` and `enhancer` are drafted beliefs from two pools of their own
 * (`data/religion.json`), written in the ordinary card vocabulary and read by
 * the ordinary evaluator. Who they pay is the whole design (user, 2026-08-28,
 * correcting the 08-27 reading): a **follower** belief applies *city-locally*,
 * in every town that follows this faith and to whoever owns that town, and an
 * **enhancer** bends the tide for the empire that holds the **holy city**.
 *
 * `founderId` is **history and a fallback, not the payee.** Who a religion pays
 * is `religionFounder` (`statecraft.ts`) — the owner of the city whose
 * territory holds `holySite`, so a captured holy city moves the trickle and the
 * enhancers with it. The founding empire's *pantheon* is untouched by any of
 * that: a pantheon is native to the empire that consecrated it (the 2026-08-26
 * ruling) and is read off `Player.pantheon`, never off this row.
 */
export interface Religion {
  id: ReligionId;
  /**
   * The empire whose prophet founded it. Never changes; nothing may found
   * twice — and it is what `religionFounder` falls back to when the stones are
   * gone (pillaged, or standing on ground nobody owns).
   */
  founderId: number;
  /** The founder can rename the faith after the name draw. */
  name: string;
  /** The founder's gods at the moment of founding. Identity, never redrafted. */
  pantheon: BeliefId[];
  /** Drafted from the follower pool. Applies in every city that follows. */
  follower: BeliefId[];
  /**
   * Drafted from the enhancer pool at Theology. Bends the tide, and pays the
   * holy city's owner.
   *
   * A **list**, because `pools.enhancerSlots` is two: the scalar this field
   * used to be silently overwrote the first pick the moment a prophet spent a
   * second charge on the pool. `follower`'s shape, for `follower`'s reason.
   */
  enhancer: BeliefId[];
  foundedTurn: number;
  /**
   * The hex the **first** holy site went up on, or absent for a religion
   * founded before schema 29.
   *
   * The anchor of "who does this faith pay": the holy city is the town whose
   * territory holds this hex, and `religionFounder` reads it off the board
   * every time rather than storing an owner that a conquest would make stale.
   * A later site is an ordinary improvement and never moves this.
   */
  holySite?: { col: number; row: number };
}

/**
 * The religion this empire **founded**, or `undefined`.
 *
 * **The** reading of "my religion", and the whole of "one religion per empire,
 * ever" (user, 2026-08-27): the register is swept for a row naming this seat,
 * so there is no flag on the player that could disagree with it and no way to
 * hold two. A walk of a list that never exceeds a handful of rows.
 */
export function foundedReligion(
  state: GameState,
  playerId: number,
): Religion | undefined {
  for (const religion of state.religions) {
    if (religion.founderId === playerId) return religion;
  }
  return undefined;
}

/**
 * Which religion more than half of this town's citizens follow, or `null`.
 *
 * **The** reading, and it is derived rather than stored (`cityReligion` is asked
 * of a town, never written to it) — the `barbarianRoles` discipline applied to a
 * banner. A town split three ways follows nothing, which is what "the old gods"
 * means: below a majority the place has a mosque, a shrine and an argument.
 *
 * `state.religions` order is not needed here because a strict majority can only
 * ever be one religion, so there is no tie to break.
 */
export function cityReligion(city: City): ReligionId | null {
  const followers = city.followers;
  if (!followers) return null;
  const half = city.population / 2;
  for (const [key, count] of Object.entries(followers)) {
    if ((count ?? 0) > half) return Number(key);
  }
  return null;
}

/** How many of this town's citizens follow one religion. Zero when none do. */
export function followerCount(city: City, religion: ReligionId): number {
  return city.followers?.[religion] ?? 0;
}

/** Citizens of this town who follow nothing at all. Never negative. */
export function unconvertedCitizens(city: City): number {
  let followed = 0;
  for (const count of Object.values(city.followers ?? {}))
    followed += count ?? 0;
  return Math.max(0, city.population - followed);
}

/**
 * Moves **one** citizen onto a religion, taking them from the unconverted first
 * and otherwise from the religion with the fewest followers.
 *
 * The order is the ruling (user, 2026-08-27) and it is what makes a young faith
 * spread through a town before it starts prising people off an older one. The
 * tie among equally small religions is broken by **id order**, which is founding
 * order — an order the state carries (see `ReligionId`).
 *
 * `order` is the world's religions in founding order; the caller hands it in
 * because it is the state's array and this function may not reach for the state.
 * Answers whether anybody actually moved: a town every one of whose citizens
 * already follows this religion has nobody left to give.
 */
export function convertCitizen(
  city: City,
  to: ReligionId,
  order: readonly ReligionId[],
): boolean {
  const followers = city.followers ?? {};
  if (unconvertedCitizens(city) <= 0) {
    let from: ReligionId | null = null;
    let fewest = 0;
    for (const id of order) {
      if (id === to) continue;
      const held = followers[id] ?? 0;
      if (held <= 0) continue;
      if (from === null || held < fewest) {
        from = id;
        fewest = held;
      }
    }
    if (from === null) return false;
    const left = (followers[from] ?? 0) - 1;
    if (left <= 0) delete followers[from];
    else followers[from] = left;
  }
  followers[to] = (followers[to] ?? 0) + 1;
  city.followers = followers;
  return true;
}

/**
 * Takes one citizen **off one named religion** and leaves them following
 * nothing. Answers whether anybody actually stopped.
 *
 * `convertCitizen`'s inverse, and the Purge's half of it (`purgePressure`,
 * `religion.ts`, ledger Entry LVIII): an inquisitor unmakes belief rather than
 * preaching, so the citizen goes to *nobody* and no second faith is chosen here.
 * That is what keeps the Purge and the Preaching two verbs instead of one verb
 * with a sign.
 *
 * It is here rather than in `religion.ts` because `City.followers` has exactly
 * three writers and they live together — this, `convertCitizen` and
 * `shrinkFollowers` — which is the same discipline `captureUnit` keeps for
 * `Unit.ownerId`. The key is deleted when a congregation empties and the map
 * itself when the last key goes, so a town nobody follows serialises exactly
 * like one nobody ever preached to.
 */
export function unconvertCitizen(city: City, from: ReligionId): boolean {
  const followers = city.followers;
  if (!followers) return false;
  const held = followers[from] ?? 0;
  if (held <= 0) return false;
  const left = held - 1;
  if (left <= 0) delete followers[from];
  else followers[from] = left;
  if (Object.keys(followers).length === 0) delete city.followers;
  return true;
}

/**
 * Takes one citizen away from the religion with the **most** followers — what a
 * town losing a mouth does to its congregations.
 *
 * The mirror of `convertCitizen`'s rule and deliberately not its inverse: a
 * famine takes from the largest congregation because that is where most of the
 * town is, and taking from the smallest would let a starving city quietly purge
 * a rival faith. Ties by id order, which is founding order.
 *
 * The key is **deleted** when a congregation empties, so a town nobody follows
 * any more serialises exactly like one nobody ever preached to.
 */
export function shrinkFollowers(
  city: City,
  order: readonly ReligionId[],
): void {
  if (unconvertedCitizens(city) > 0) return;
  const followers = city.followers;
  if (!followers) return;
  let largest: ReligionId | null = null;
  let most = 0;
  for (const id of order) {
    const held = followers[id] ?? 0;
    if (held <= 0) continue;
    if (largest === null || held > most) {
      largest = id;
      most = held;
    }
  }
  if (largest === null) return;
  const left = most - 1;
  if (left <= 0) delete followers[largest];
  else followers[largest] = left;
  if (Object.keys(followers).length === 0) delete city.followers;
}

/**
 * One wonder, claimed. See `GameState.wonders`.
 *
 * Four facts and no more: **what** was built, **where** it stands, **who** built
 * it and **when**. Everything else a surface could want — the wonder's name, its
 * yields, its effects — is on the building row, and everything about who holds
 * it *now* is on the city. This is the history, and history does not change.
 *
 * `{ cityId, playerId, building }` is deliberately the shape a future `triumphs`
 * evaluator reads to pay renown on a completion (`docs/great-people.md`): the
 * seam is the report `realiseItem` already returns, so great people join by
 * reading it rather than by growing a hook inside the completion routine.
 */
interface WonderClaim {
  building: BuildingId;
  /** The city it stands in, at the moment it was finished. */
  cityId: number;
  /** The empire that finished it. Not necessarily the one that holds it now. */
  playerId: number;
  /** `state.turn` when it completed. */
  turn: number;
}

/**
 * One contested Triumph, claimed. See `GameState.contested`.
 *
 * `WonderClaim`'s shape one register over, and for its reason: **what** was
 * claimed, **who** claimed it, and **when** — plus the `age` it was claimed in,
 * because a contested row is contested once per era and the pair `(id, age)` is
 * the key. This is history, and history does not change.
 */
interface ContestedTriumph {
  id: TriumphId;
  /** The empire that got there first. */
  playerId: number;
  /** The age it was claimed in. The other half of the uniqueness key. */
  age: number;
  /** `state.turn` when it was claimed. */
  turn: number;
}

/**
 * One thing done **for the first time**. See `GameState.firsts` and `markFirst`.
 *
 * `ContestedTriumph`'s shape one register over and for its reason exactly: what
 * was first, who was first, and when. This is history, and history does not
 * change — nothing edits a row here and nothing ever deletes one.
 */
interface FirstRecord {
  /** Which ledger. See `FirstKind`. */
  kind: FirstKind;
  /**
   * What was first, in that ledger's own key — a town's id, a building's id, a
   * town's id and a shelf. A **string**, because the ledgers key on different
   * things and a union of five key shapes would be five readers of one list.
   * `firstKey` is the one place a key is spelt, so nothing anywhere else builds
   * one by hand.
   */
  key: string;
  /**
   * The empire that got there first. On a **world** ledger (`techWorld`) this is
   * the only empire the record will ever name; on the rest it is the owner of
   * the record, and a second empire writes a row of its own.
   */
  playerId: number;
  /** `state.turn` when it was written. A stamp, never a countdown. */
  turn: number;
}

/**
 * **The Closed Book's record** (Scientific batch S9): the empire that
 * completed the Opus's technology first while holding the card, the turn it
 * did, and the absolute turn the door opens again. See `GameState.closedBook`.
 */
interface ClosedBookRecord {
  playerId: number;
  /** `state.turn` when the technology was completed. */
  turn: number;
  /** The first turn on which other empires may begin the Opus again. */
  until: number;
}

/**
 * The key one first-of-a-kind record is filed under. **The one place a key is
 * spelt**, so the seam that writes a record and the count that reads one cannot
 * disagree about what "the same thing" means.
 *
 * The separator is a character no id carries, which is what keeps a two-part key
 * unambiguous: a town's id and a shelf are `"3|culture"`, and nothing can spell
 * that pair two ways.
 */
export function firstKey(...parts: (string | number)[]): string {
  return parts.join('|');
}

/**
 * The **last part** of a first-of-a-kind key — the building a `buildingInCity`
 * record is about, and nothing else today.
 *
 * `firstKey`'s inverse and here beside it for that function's reason exactly:
 * the separator is spelt once, so a reader that needs the row back out of a key
 * does not spell it a second time. A one-part key answers itself.
 */
export function firstKeyTail(key: string): string {
  const cut = key.lastIndexOf('|');
  return cut < 0 ? key : key.slice(cut + 1);
}

/**
 * **Writes down that this happened first, and answers whether it did.** The one
 * writer of `GameState.firsts`.
 *
 * Every first is a **contention**, and this is where the contention is settled:
 * the row is appended iff no row already matches, so "first" is a property of
 * *the order the seams ran in* rather than of a check somebody could forget —
 * `GameState.contested`' own argument, one register over. That order is the
 * codebase's standing one and it is worth naming: commands resolve in **log
 * order** within a turn, and the end-of-turn phases sweep **`realPlayers` order,
 * then each player's own arrays**, so two empires finishing one technology on
 * one turn are separated by the seat order the research phase already walks.
 * Nothing here breaks a tie by chance and nothing reads a Map.
 *
 * A **world** ledger (`WORLD_FIRST_KINDS`) matches on the kind and the key
 * alone, so the second empire to finish Bronze Working writes nothing and is
 * told so. Every other ledger matches on the empire too: a town's first
 * Monument is that empire's record, and a conqueror who takes the town has not
 * raised anything.
 *
 * Answers **true only for the empire that wrote the row**, which is exactly what
 * a rider asks (`CardWindfallRiderEffect.first`). A repeat answers false and
 * leaves the ledger byte-identical, which is what makes calling it from a seam
 * safe however many times that seam runs.
 */
export function markFirst(
  state: GameState,
  playerId: number,
  kind: FirstKind,
  key: string,
): boolean {
  const world = WORLD_FIRST_KINDS.includes(kind);
  for (const record of state.firsts) {
    if (record.kind !== kind || record.key !== key) continue;
    if (world || record.playerId === playerId) return false;
  }
  state.firsts.push({ kind, key, playerId, turn: state.turn });
  return true;
}

/**
 * How many rows of one ledger this empire has written, optionally narrowed by a
 * predicate on the key.
 *
 * The reading `CountKind`'s `firstBuildingsInCity` and `firstConversions` take.
 * The narrowing is a **predicate the caller supplies** rather than a shape of
 * key spelt here, because what a key means is a question about the ledger and
 * only its own readers know the answer: the buildings ledger keys on a town and
 * a row, and "how many of them are culture buildings" is a question for whoever
 * can ask `buildingDef`, which this module deliberately cannot.
 *
 * An array walk in the list's own order, which is the order the records were
 * written — a count is order-blind, but the shape of the loop is what the next
 * reader copies (CLAUDE.md's iteration rule).
 */
export function countFirsts(
  state: GameState,
  playerId: number,
  kind: FirstKind,
  keyMatches?: (key: string) => boolean,
): number {
  let total = 0;
  for (const record of state.firsts) {
    if (record.kind !== kind || record.playerId !== playerId) continue;
    if (keyMatches !== undefined && !keyMatches(record.key)) continue;
    total += 1;
  }
  return total;
}

/**
 * A feed record with every family at nothing — the shape `Player.renownByFamily`
 * is created with, in **one place**, so that every seat's record serialises with
 * the same five keys in the same order.
 */
export function emptyRenownFeed(): Record<Family, number> {
  const feed = {} as Record<Family, number>;
  for (const family of FAMILIES) feed[family] = 0;
  return feed;
}

// --- state ------------------------------------------------------------------

export interface GameConfig {
  wagerSetup?: WagerSetup;
  /** A missing tier and tier zero both use the standard rules. */
  tier?: number;
  /** Numeric seed; use `hashSeed` to turn a word into one. */
  seed: number;
  /** Size key from `data/mapgen.json`. */
  sizeName: string;
  players: PlayerSpec[];
  /**
   * A sparse edit of `data/mapgen.json` for this game's map, or absent — which
   * it is for every ordinary game.
   *
   * It lives **here**, in the config, and that is the whole design. The
   * generator reads module-level data, so the only other way to try a different
   * `mountainShare` would be to write into `MAPGEN_CONFIG` — and a mutated
   * module table breaks the one promise the save format rests on, that
   * `{config, log}` replays to the same world. With the sheet in the config it
   * still does: the config *is* every number the map was made from.
   *
   * Validated by `resolveMapgenConfig`, which throws on an unknown key rather
   * than ignoring it. Written today only by the mapgen inspection page's tuning
   * panel; the game itself never sets one.
   */
  mapgenOverrides?: MapgenOverrides;
  /**
   * Whether this world has barbarians in it. **Absent means no.**
   *
   * A world option, in the config, for `mapgenOverrides`' exact reason: the
   * config *is* every input the world was made from, and a save is `{config,
   * log}`. A flag anywhere else — a module constant, a runtime toggle — would
   * mean two games with the same config replaying to different states, which is
   * the one promise this whole architecture rests on.
   *
   * Off unless asked, and the game asks (`main.ts` sets it on every new game).
   * The default is the quiet world rather than the loud one because the loud one
   * cannot be opted out of by anything that never heard of it: a fixture, an
   * inspection page, a pacing measurement or a test written before Entry XX
   * would otherwise silently acquire a raider in turn thirty of a run it was
   * counting hammers in. A player who wants the wild gets it from the new-game
   * screen; everything else gets the world it always had.
   */
  barbarians?: boolean;
  /**
   * Place independent towns, about 1.6 for each player
   * (`docs/plans/independent-towns-2026-12-23.md`). Off unless asked, for
   * `barbarians`' reason, and the game asks.
   */
  independents?: boolean;
  /**
   * Deal only the cards of the small playtest set (`OrderDef.small`). Absent
   * means the full decks. It is in the config so that a save replays to the
   * same hands. The lists are `docs/plans/small-decks-lists-2026-12-13.md`.
   */
  smallDecks?: boolean;
}

export interface GameState {
  /** Public endgame history, used to report command and turn events. */
  greatWorkEvents?: GreatWorkEvent[];
  wagerBook?: WagerBook;
  /** Copied from `GameConfig.smallDecks` at new game, and written only when on. Read by the deal gate in `statecraft/draft.ts`. */
  smallDecks?: true;
  /** Fixed when the game is created. The selected rules apply to the configured seats. */
  tier?: number;
  schemaVersion: number;
  /** 1-based; `data/rules.json` sets the starting value. */
  turn: number;
  /**
   * **How many times the world has moved** — the key every derived reading is
   * remembered under (`docs/audit/evaluations.md` §2b, §3c; batch E2).
   *
   * Nought in `newGame`, raised by `applyCommand` on every command it *accepts*
   * and once by each end-of-turn phase after that phase has run. Those are the
   * only two ways the simulation moves at all, so a counter that follows them
   * is the answer to "has anything changed since I last asked" — and because
   * both sites are inside the replay, a save that replays reaches the same
   * counter as the game it was saved from. It is state and not a module
   * variable for that reason exactly: a number two games in one process shared
   * would be a memo of the other board.
   *
   * **It is not a clock and it is not a turn.** Nothing compares two revisions
   * for size, nothing does arithmetic on one; the only question ever asked of it
   * is whether it is the same integer it was, which is what makes a memo keyed
   * on it a two-integer compare rather than a walk of everything a seat holds
   * (`liveReading`, `statecraft.ts`, was O(every card, building, bead and tech)
   * per ask).
   *
   * Its guarantee is stated at command and phase granularity and no finer: a
   * reading taken *inside* a handler, between the mutation and the bump, is a
   * reading of a world in the middle of moving. Nothing in the simulation does
   * that on purpose — a reader is a reader and a writer is a writer — and
   * `bumpRevision` is exported so that a test which pokes the state by hand can
   * say so the way a command would.
   *
   * **There is a second clock, and it is deliberately not here** (batch M2,
   * `slate.ts`, "The two clocks"). This counter moves on *every* accepted
   * command, which is right for a town's own list — one hull moved into a
   * harbour mouth changes what a port makes — and far too blunt for the empire's
   * happiness walk, which no step can reach. The coarser *economy* clock beside
   * it moves only where a write could change those, and it lives in a `WeakMap`
   * rather than on this object precisely because this object is stringified into
   * every save hash: it is a cache key no rule reads, and a field would make it
   * a schema.
   */
  revision: number;
  /** The one and only gameplay generator. Advanced by mutation. */
  rng: Rng;
  /** Next id handed to a unit or city. See the module docblock. */
  nextEntityId: number;
  players: Player[];
  /**
   * Who has ended the current turn, indexed by player id — which is the player's
   * index in `players`, so this array is exactly as long as that one.
   *
   * All false at the start of every turn. The `endTurn` command sets one flag;
   * setting the last outstanding flag resolves the turn and clears them all.
   * Read it through `hasEndedTurn` / `allTurnsEnded` rather than indexing it.
   */
  turnEnded: boolean[];
  map: GameMap;
  units: Unit[];
  cities: City[];
  /**
   * Who owns each tile, as a *city* id, indexed exactly like `map.tiles`
   * (`tileIndex(map, col, row)`). `null` is unclaimed. See the module docblock
   * for why this is here and not on the tile.
   */
  tileOwner: (number | null)[];
  /**
   * What each player can see, as one grid per player id — so
   * `visibility[playerId][tileIndex(map, col, row)]` is 0 hidden, 1 explored,
   * 2 visible. See `visibility.ts` for the model and `newVisibilityGrid` for
   * the shape.
   *
   * Parallel arrays over `map.tiles`, exactly like `tileOwner`, and here for the
   * same three reasons: the map is generation output that a save does not carry,
   * this is read constantly and written rarely, and a flat array indexed the way
   * every other tile lookup is indexed cannot fall out of step with the board.
   *
   * Indexed by player *id*, which is the player's index in `players` (see the
   * `turnEnded` trap in CLAUDE.md) — the same assumption that array already
   * makes, and it will be revisited in the same breath if players ever become
   * removable.
   *
   * Plain integer arrays rather than a packed string or a bitfield. A standard
   * map is 4,160 tiles, so four seats cost about 33 kB of JSON — measured, not
   * guessed — and a packed representation would buy back a rounding error at the
   * price of making every state dump unreadable by eye.
   */
  visibility: number[][];
  /**
   * What each player *remembers* of the cities they have seen, one list per
   * player id, sorted by city id.
   *
   * The other half of `explored`: terrain is static, so a remembered tile can
   * simply be drawn, but a city is a thing that was there — it has a name and a
   * flag and both can change while nobody is watching. This is the minimum that
   * lets an unwatched site keep a (dimmed) banner instead of a blank hex. See
   * `CitySighting` in `visibility.ts` for why it is deliberately not richer.
   */
  citySightings: CitySighting[][];
  /**
   * Every barbarian camp standing on the board, in founding order.
   *
   * An array on the state rather than a flag on a tile — see `BarbarianCamp` for
   * why — and in founding order rather than map order, because that is the order
   * they *muster* in and an outcome that depends on iteration order must depend
   * on an order the state itself carries. Empty in a world with no barbarians in
   * it, which is every world whose config did not ask for them.
   */
  camps: BarbarianCamp[];
  /**
   * The towns that still belong to nobody, in the order they were placed, or
   * absent in a game without them. A town that falls leaves the list.
   */
  independents?: IndependentTown[];
  /**
   * Every wonder that has been built, **in the order they were claimed**.
   *
   * The whole of "one per world": there is no flag on a building, no counter on
   * a player and no second register anywhere — a wonder is claimed iff there is
   * a row here naming it, and `buildError` (`tech.ts`) refuses the second empire
   * to reach for it in a sentence read off this row. Written in exactly one
   * place, `claimWonder`, called from exactly one place, `realiseItem`
   * (`cities.ts`) — the same discipline `captureUnit` keeps for a change of
   * ownership.
   *
   * An **array in claim order** rather than a `Record<BuildingId, …>`, and for
   * `GameState.camps`' stated reason: an outcome that depends on iteration
   * order must depend on an order the state itself carries, and "the order they
   * were finished" is a fact a chronicle wants anyway. It is short — twenty-odd
   * rows in a whole game — so the linear lookup below costs nothing.
   *
   * It is deliberately a record of the *claim* and not of where the wonder
   * stands today. A captured wonder pays its captor (the effects are read off
   * the holding city's `buildings`, like every other building), while this row
   * keeps saying who first raised it and when — which is the shape the future
   * `triumphs` evaluator reads to pay renown (`docs/great-people.md`).
   */
  wonders: WonderClaim[];
  /**
   * Every great person any empire has recruited, **in the order they were
   * picked** — the world's consumed roster.
   *
   * `GameState.wonders`' twin one table over, and the whole of "only one empire
   * ever has Archimedes": a name is spent iff there is an entry here, the draw
   * subtracts this list from the age's roster, and `greatPersonChoiceError`
   * refuses the *second* pick of a name a faster seat took in the same window.
   * Written in exactly one place, `settleGreatPersonChoice` (`greatPeople.ts`).
   *
   * An **array in pick order** rather than a set, for `camps`' stated reason: an
   * outcome that depends on iteration order must depend on an order the state
   * itself carries. It is short — a dozen rows in a whole game — so the linear
   * lookup costs nothing.
   *
   * It deliberately does **not** record who took each name. Who holds a legacy
   * is `Player.legacies`, and who is holding an unspent piece is the board; a
   * third answer here would be a third thing to keep in step.
   */
  recruited: GreatPersonId[];
  /**
   * The contested Triumphs, and who took each — **in claim order**.
   *
   * A contested triumph is the world's, not a seat's (Entry V's feats): the
   * first empire into an era earns First Light and nobody else ever can, in that
   * era. This is that register, and it is the *only* place contention is
   * settled — `awardTriumph` refuses a row whose `(id, age)` is already here, so
   * "first by log and sweep order" is a property of the order commands were
   * applied in rather than of a check somebody could forget to run.
   *
   * An array rather than a `Record<TriumphId, playerId>` because the key is a
   * *pair* (a contested row is claimed once per age) and because claim order is
   * a fact a chronicle wants anyway — `GameState.wonders`' argument exactly.
   */
  contested: ContestedTriumph[];
  /**
   * **What was done first** — one append-only row per ledger and key, in the
   * order the world wrote them (batch D2c, `FirstKind`).
   *
   * `contested`' twin one system over: that register settles which empire
   * reached an era first and this settles which reached a shelf, a roof, a
   * congregation or a technology first. It is on the **world** rather than on
   * the player for the one reading that has to be the world's — `techWorld`,
   * where being first means being before *everybody* — and keeping the empires'
   * own ledgers beside it is what stops there being two lists with one rule.
   *
   * Written in exactly one place (`markFirst`) and never edited, never pruned,
   * never ticked: a record is a fact with a turn on it, which is the discipline
   * every stamp in this game keeps. An array in write order for `camps`' stated
   * reason — every outcome that depends on an order depends on one the state
   * itself carries.
   */
  firsts: FirstRecord[];
  /**
   * **The Closed Book's record** (Scientific batch S9; the triage's reading
   * 50), or the key is absent, which it is in almost every game.
   *
   * Written once, in `settleResearch` (`tech.ts`), when an empire completes the
   * technology that opens the Magnum Opus before any other empire while its
   * law holds the `closedBook` rule. `until` is an absolute turn, the
   * discipline every timed effect keeps: `buildError` refuses the Opus to every
   * other empire that does not know that technology while `state.turn` is
   * below it. Nothing ticks it and nothing clears it; it simply stops
   * refusing. A world first is marked once, so the record is written at most
   * once a game.
   */
  closedBook?: ClosedBookRecord;
  /**
   * Every religion that has been founded, **in founding order** — which is also
   * what a `ReligionId` is.
   *
   * `GameState.wonders`' twin one system over, and the register in the same
   * sense: a religion exists iff there is a row here, an empire has founded one
   * iff a row names it, and how many the world may hold at all
   * (`rules.religion.maxReligions`, two thirds of the real seats rounded up) is
   * a count of this array. Written in exactly one place, `foundReligion`
   * (`religion.ts`), from exactly one verb.
   *
   * An **array in founding order** rather than a record, for `camps`' stated
   * reason: every tie in the spread ("the religion with the fewest followers,
   * ties by id") is broken by an order, and it has to be an order the state
   * itself carries.
   */
  religions: Religion[];
  /**
   * Every live war, one row per pair, in declaration order
   * (`docs/war-diplomacy.md`, section 1).
   *
   * `GameState.wonders`' twin one system over and the register in the same
   * sense: two empires are at war iff there is a row here naming them, and
   * every gate in the simulation — the combat planner, the raid, the border —
   * asks one reader (`atWar`, `wars.ts`) rather than keeping an opinion. The
   * wild is **never** in it; see that module's docblock for why a barbarian
   * needs no row to fight.
   *
   * An **array in declaration order** rather than a record keyed by pair, for
   * `camps`' stated reason: an outcome that depends on iteration order must
   * depend on an order the state itself carries. It is short — a handful of
   * rows in a whole game — so the linear lookup costs nothing.
   */
  wars: WarState[];
  /**
   * Every truce still standing: this pair may not go to war again until the
   * turn named on the row.
   *
   * `wars`' opposite number and a separate array for the plainest reason — a
   * truce exists exactly when a war does not, so one row could never carry
   * both. The expiry is **absolute** and nothing ticks it (the timed-effect
   * rule); `pruneTruces` is a broom.
   */
  truces: Truce[];
  /**
   * Every bargain two empires have signed and that has not run out
   * (`docs/war-diplomacy.md`, section 7; `deals.ts`).
   *
   * `wars`' third sibling and the register in the same sense: an empire lends a
   * luxury, pays a tribute or opens a border iff there is a row here saying so,
   * and the three readers — `openedResource`, `explainEmpireGold`,
   * `closedBordersFor` — each ask one function rather than keeping an opinion.
   * Unlike a war there may be **several** rows for one pair, each with its own
   * absolute expiry, so an array in signing order rather than a record keyed by
   * pair; the ordering is `camps`' argument exactly.
   *
   * Only signed bargains are here. A proposal nobody has answered lives in
   * `dealProposals`, and the two are separate arrays precisely so that no
   * reading of this one has to remember to filter.
   */
  deals: DealState[];
  /**
   * Bargains one empire has put to another and nobody has signed.
   *
   * `deals`' antechamber, in **log order**, which is the order a contention
   * resolves by: two proposals accepted in the same window resolve in the order
   * their acceptances were logged, and nothing about a proposal's own age is
   * ever read for an outcome. A declaration between the pair sweeps theirs away
   * (`cancelDealsBetween`) for the reason a war takes its peace offers with it.
   */
  dealProposals: DealProposal[];
  /** The friendships in force, each with its alliance if it has one (`pacts.ts`). */
  pacts: Pact[];
  /** Friendships and alliances asked for and not answered yet. */
  pactProposals: PactProposal[];
  /**
   * The Bead Race — the decks, the hands, the world's register and its clock.
   * See `BeadTable`, and design ledger Entry VI for why there is one victory
   * condition rather than four.
   */
  beads: BeadTable;
  /**
   * **The world's clock, and the only thing about it the state carries**
   * (batch G1, `docs/wager.md` §1 and §8).
   *
   * One absolute stamp — the age that is closing and the turn it closes on —
   * overwritten each time a close is decided. Both of the numbers a surface
   * asks for are folds of it and neither is stored: `worldAge` is the world's
   * *progress* (the latest age the board has moved into) and
   * `currentWorldAge` is the age the world is *in*. See `worldClock.ts`,
   * which is the whole of the reading and states the rule.
   *
   * Absent means **no age has closed yet**, which is presence-is-state in the
   * `researchPlan` sense rather than a flag: a world in its first age has no
   * countdown to have started it (§1), and a save written before this batch
   * loads as exactly that.
   *
   * It replaced `BeadTable.worldAge`, a *stored* clock raised by `Math.max`
   * over the seats — the first-seat rule, and a second answer to a question the
   * technology lists already answer.
   */
  ageClose?: AgeClose;
  /**
   * **The census** — when the world is next measured, and every measurement it
   * has taken (`docs/wager.md` §10/§11, batch C1). See `CensusRegister`.
   *
   * One field rather than two on purpose: the next turn and the history are the
   * same subject with the same lifecycle, written in the same breath by the same
   * phase — the census is taken, the record is appended, the next turn is drawn
   * — and a screen that wants the last one wants the register anyway.
   */
  census: CensusRegister;
  /**
   * **The chronicle**: one row for each turn that has ended, oldest first. Each
   * row holds eleven whole numbers for every empire still in the game (the
   * score, the six yields a turn, towns, citizens, beads and wonders). The end
   * of a game draws them as a chart (`src/ui/chronicleScreen.ts`).
   *
   * Written in one place, the `chronicle` phase (`recordChronicle`,
   * `chronicle.ts`), and read by no rule. Optional because a state made before
   * schema 276 has no list: the writer starts one at the next turn, so such a
   * game shows the chronicle from that turn on.
   */
  chronicle?: ChronicleRow[];
  /**
   * The winner, once there is one; `null` while the game is live.
   *
   * **One field, two ways to reach it** (Entry VI.3): the last empire standing
   * (`updateElimination`, `combat.ts`) and the Great Work closing
   * (`closeTheGreatWork`, `beads.ts`, which names the empire that raised it).
   * Whichever comes first writes it, and neither ever clears a winner the other
   * named — a game that has been won stays won.
   *
   * There used to be a third: the first empire to `BEAD_RULES.threshold` beads
   * won outright in the `beads` phase. That reading is **retired** (schema 64) —
   * the threshold opens the Magnum Opus now, and the Opus closes the game. The
   * close used to count the rods and break a tie for the builder; since schema
   * 69 it simply names the builder, and the beads are a door rather than a
   * tally.
   *
   * It is a *record*, not a gate: the reducer keeps accepting commands after it
   * is set, because refusing them would mean a replay of a finished game
   * diverges from the game it replays. The interface is what stops.
   */
  winnerId: number | null;
}

// --- construction -----------------------------------------------------------

/**
 * Canonicalises a config so that two configs that mean the same game *are* the
 * same object: the seed is coerced to a 32-bit integer (the generators do this
 * anyway) and player specs are copied with defaults filled in.
 *
 * `createGame` stores the normalised form, so a save file never round-trips a
 * value the simulation would have reinterpreted.
 */
export function normalizeConfig(config: GameConfig): GameConfig {
  const normalized: GameConfig = {
    seed: config.seed | 0,
    sizeName: config.sizeName,
    players: config.players.map((spec) => {
      const player: PlayerSpec = {
        name: spec.name,
        color: spec.color,
        isHuman: spec.isHuman ?? false,
      };
      // Written only when it is named, exactly as `barbarians` and the mapgen
      // sheet are: a seat that took its charge by seat order normalises to *no*
      // key at all and is byte-identical to a spec from before heraldry existed.
      if (spec.charge !== undefined) player.charge = spec.charge;
      // The second ink, on exactly the same terms and for the same reason: a
      // plain seat writes no key, so a roster from before the pair existed
      // normalises byte-identically (`PlayerSpec.secondary`).
      if (spec.secondary !== undefined) player.secondary = spec.secondary;
      // The persona, on exactly the same terms: written only when it is named,
      // so a roster from before personas existed normalises byte-identically.
      if (spec.persona !== undefined) player.persona = spec.persona;
      // And the figure, on the same terms again — which is what keeps a
      // leaderless roster's map the map it always was. See `PlayerSpec.leader`.
      if (spec.leader !== undefined) player.leader = spec.leader;
      // And the decks, on the same terms: a copy rather than an alias, so a
      // caller that keeps editing its own list cannot rewrite a game's seat.
      if (spec.decks !== undefined) player.decks = [...spec.decks];
      return player;
    }),
  };
  // The override sheet is copied through JSON for the same reason the player
  // specs are copied at all — the config is the save file and a caller that
  // keeps editing the object it handed in must not be able to rewrite a game's
  // map. The round trip also drops any `undefined` a partial was spread from,
  // so an empty sheet normalises to *no* sheet and the game is byte-identical
  // to one that never had the field.
  if (
    config.mapgenOverrides &&
    Object.keys(config.mapgenOverrides).length > 0
  ) {
    const copied = JSON.parse(
      JSON.stringify(config.mapgenOverrides),
    ) as MapgenOverrides;
    if (Object.keys(copied).length > 0) normalized.mapgenOverrides = copied;
  }
  // Written only when it is on, exactly as the override sheet is: a quiet world
  // normalises to *no* key at all and is byte-identical to a config from before
  // the wild existed. `false` and absent are the same world and must serialise
  // the same way.
  if (config.barbarians === true) normalized.barbarians = true;
  if (config.independents === true) normalized.independents = true;
  if (config.smallDecks === true) normalized.smallDecks = true;
  if (config.tier !== undefined) {
    if (!isDifficultyTier(config.tier)) throw new Error(`Unknown difficulty tier ${String(config.tier)}`);
    if (config.tier > 0) normalized.tier = config.tier;
  }
  if (config.wagerSetup !== undefined) normalized.wagerSetup = wagerSetupCopy(config.wagerSetup);
  return normalized;
}

/**
 * The gameplay generator for a seed: a stream deliberately unrelated to the one
 * `generateMap` runs. Hashing a labelled string is the same trick used for word
 * seeds, and it is stable across platforms because it is pure integer math.
 */
export function deriveGameplayRng(seed: number): Rng {
  return makeRng(hashSeed(`webciv:gameplay:${seed | 0}`));
}

function validateConfig(config: GameConfig): void {
  const { minPlayers, maxPlayers } = RULES.game;
  if (config.players.length < minPlayers) {
    throw new Error(`A game needs at least ${minPlayers} player(s)`);
  }
  if (config.players.length > maxPlayers) {
    throw new Error(`A game supports at most ${maxPlayers} players`);
  }
  // Throws with the list of known sizes if the key is bad.
  getMapSize(config.sizeName);
  // Throws on an unknown key or a mistyped value, *before* a tile is drawn — a
  // bad sheet is a bad config, not a map that quietly ignored half of it.
  resolveMapgenConfig(config.mapgenOverrides);
  // The same rule for a seat's figure, and for the same reason one step in: a
  // leader biases the map (`PlayerSpec.leader`), so an id the sheet does not
  // carry is a config that would have generated a world nobody asked for.
  for (const spec of config.players) {
    if (spec.leader !== undefined && !isLeaderId(spec.leader)) {
      throw new Error(`Unknown leader "${spec.leader}"`);
    }
    // The decks, refused on the same terms (`PlayerSpec.decks`): a name off
    // the six, a deck named twice, or no deck at all is a seat that would draft
    // a game nobody asked for.
    if (spec.decks !== undefined) {
      if (!Array.isArray(spec.decks) || spec.decks.length === 0) {
        throw new Error(`Seat "${spec.name}" names no deck at all`);
      }
      for (const deck of spec.decks) {
        if (!isDeckId(deck)) throw new Error(`Unknown deck "${String(deck)}"`);
      }
      if (new Set(spec.decks).size !== spec.decks.length) {
        throw new Error(`Seat "${spec.name}" names a deck twice`);
      }
    }
  }
}

/**
 * A fresh Bead Race: an empty register, and nothing else.
 *
 * **It rolled nothing since batch Q1, and that is the whole change.** It used to
 * be the one place a deck was ordered — two ages' endeavours and quests shuffled
 * together with four reckonings drawn from the pool of eight, off the config's
 * own generator, so that a seed *was* a deal and every seat looked at the same
 * table. The deeds are retired and there is no deal, so the function takes no
 * generator: the rolls it spent are the reason a v106 log does not replay
 * (`SCHEMA_VERSION`).
 *
 * No clock here since batch G1 either. The world begins in its first age because
 * nothing has closed one yet (`GameState.ageClose` absent), which is a fact about
 * the calendar rather than about anything this function builds.
 */
function newBeadTable(): BeadTable {
  return { claimed: [] };
}

/**
 * **How many turns until the next census** — one roll, uniform over
 * `[rules.census.min, rules.census.max]` inclusive (`docs/wager.md` §11).
 *
 * It lives here rather than in `census.ts` because `newGame` draws the first
 * one and `state.ts` may not import the phase that draws the rest — the runtime
 * cycle every helper in this file is placed against. `census.ts` reads it back
 * from here, so there is exactly one expression in the game for "how long until
 * the world is measured again" and a seed is a calendar on both sides of it.
 *
 * `nextInt`'s upper bound is exclusive and this rule's is not, which is the
 * `+ 1`: the user's ruling says *thirteen to seventeen*, and seventeen is a gap
 * the world can actually draw.
 */
export function drawCensusInterval(rng: Rng): number {
  const min = Math.max(1, Math.floor(RULES.census.min));
  const max = Math.max(min, Math.floor(RULES.census.max));
  return nextInt(rng, min, max + 1);
}

/**
 * The world's opening census register: nothing measured yet, and the first
 * measurement already on the calendar.
 *
 * Drawn **after** the two decks are shuffled (see the call site), so a game's
 * opening hands are exactly the hands they were before this batch and only the
 * draws downstream of the first census move.
 */
function newCensusRegister(rng: Rng, startingTurn: number): CensusRegister {
  return { nextTurn: startingTurn + drawCensusInterval(rng), taken: [] };
}

/**
 * Builds the initial state. Deterministic in `config` alone: the same config
 * always produces a byte-identical state.
 */
export function newGame(config: GameConfig): GameState {
  const normalized = normalizeConfig(config);
  validateConfig(normalized);

  // The roster is a **fourth input to the map**: a seat's figure biases where it
  // stands and what grows there (`PlayerSpec.leader`, the three stages). A
  // roster with no figures in it generates the map it always generated.
  const map = generateMap(
    normalized.seed,
    normalized.sizeName,
    normalized.mapgenOverrides,
    normalized.players,
  );
  // Named before the state is built, because the two decks are shuffled off it
  // (see `newBeadTable`) and the state literal below cannot refer to itself.
  const rng = deriveGameplayRng(normalized.seed);
  const state: GameState = {
    schemaVersion: SCHEMA_VERSION,
    ...(normalized.wagerSetup && { wagerBook: { setup: normalized.wagerSetup, ages: [] } }),
    ...(normalized.tier === undefined ? {} : { tier: normalized.tier }),
    ...(normalized.smallDecks === true ? { smallDecks: true as const } : {}),
    turn: RULES.game.startingTurn,
    // Nought, and the first accepted command makes it one. See `GameState.revision`.
    revision: 0,
    rng,
    nextEntityId: RULES.game.firstEntityId,
    players: normalized.players.map((spec, index) => ({
      id: index,
      name: spec.name,
      color: spec.color,
      // Spread rather than assigned, so a seat with no charge has no key — the
      // same shape `normalizeConfig` just produced, and the reason a state from
      // a charge-less config serialises identically to one from before the field.
      ...(spec.charge === undefined ? {} : { charge: spec.charge }),
      // The second ink, on exactly the same terms: presence is the state, so a
      // seat that named none has no key and a game with no figures in its
      // roster serialises exactly as it did before the pair existed.
      ...(spec.secondary === undefined ? {} : { secondary: spec.secondary }),
      ...(spec.persona === undefined ? {} : { persona: spec.persona }),
      // The figure, on exactly the same terms and for the same reason: a seat
      // that named none has no key, so a leaderless game is byte-identical to a
      // game from before leaders existed (pinned, `test/sim/leaders.test.ts`).
      ...(spec.leader === undefined ? {} : { leader: spec.leader }),
      // **The seat's decks, fixed for the game** (D1a): the config's own list
      // if it named one, else the figure's — and all six for a seat under
      // nobody (`leaderDecks` states why). Copied, never aliased.
      decks: spec.decks === undefined ? leaderDecks(spec.leader) : [...spec.decks],
      // Nothing chartered yet: the three lists grow on a charter's pick and
      // nowhere else (`applyCharter`). Fresh every time, for `techsResearched`'s
      // reason.
      charteredTechs: [],
      charteredBuildings: [],
      charteredRites: [],
      isHuman: spec.isHuman ?? false,
      gold: 0,
      sciencePool: 0,
      culturePool: 0,
      faithPool: 0,
      researching: null,
      // Copied, never aliased: the rules are shared by every player and by every
      // game in the process, and a player who researched something must not
      // write it into the rule book.
      techsResearched: [...RULES.research.startingTechs],
      // Nobody has met anybody on turn one — the opening rosters are seated
      // after this literal, and the first recompute below is what introduces
      // two empires that started in sight of each other.
      metSeats: [],
      // Presence is the state (see the field's docblock): nobody has built a
      // settler or a worker yet, so the empty object is the opening kit, same
      // as a fresh `researchQueue`-less player.
      unitsBuilt: {},
      tilesPurchased: 0,
      campsCleared: 0,
      goldSpent: 0,
      faithSpent: 0,
      eliminated: false,
      barbarian: false,
      // Fresh every time rather than a shared literal, for `techsResearched`'s
      // reason exactly: a player who drafts a card must not write it into
      // everybody else's collection.
      statecraft: newPlayerStatecraft(),
      // The same argument one system over: a player who consecrates a god must
      // not write it into everybody else's pantheon.
      pantheon: newPlayerPantheon(),
      prophetsPurchased: 0,
      renownPool: 0,
      // Fresh every time rather than a shared literal, for `techsResearched`'s
      // reason exactly: a player whose libraries feed the scholars must not
      // write that into everybody else's history.
      renownByFamily: emptyRenownFeed(),
      legacies: [],
      triumphs: [],
      greatPeopleRecruited: 0,
      // Fresh every time rather than a shared literal, for `techsResearched`'s
      // reason: an empire that clacks a bead must not write it onto every rod
      // in the world.
      beads: [],
      citiesFounded: 0,
      citiesCaptured: 0,
      unitsKilled: 0,
      unitsLost: 0,
    })),
    turnEnded: normalized.players.map(() => false),
    map,
    units: [],
    cities: [],
    // One slot per tile, all unclaimed. Sized once, here, so every later access
    // is a plain indexed read that cannot be out of range.
    tileOwner: new Array<number | null>(map.tiles.length).fill(null),
    // One grid per seat, all blank. Sized here for the reason `tileOwner` is:
    // every later access is a plain indexed read that cannot be out of range.
    visibility: normalized.players.map(() =>
      newVisibilityGrid(map.tiles.length),
    ),
    citySightings: normalized.players.map(() => []),
    camps: [],
    // Nothing has been built yet, which is what an empty claim register means.
    wonders: [],
    // Nobody has been recruited and nothing has been claimed, which is what two
    // empty registers mean.
    recruited: [],
    contested: [],
    // Nothing has been done yet, so nothing has been done first.
    firsts: [],
    // Nobody has founded anything, which is what an empty register means.
    religions: [],
    // Nobody is at war and nobody owes anybody peace. Two empty registers, and
    // a world that never fights serialises with both of them empty forever.
    wars: [],
    truces: [],
    deals: [],
    dealProposals: [],
    pacts: [],
    pactProposals: [],
    // Bead grants use no shuffled deck, so this starts without an RNG draw.
    beads: newBeadTable(),
    // **The first census is on the calendar before the first piece is placed**
    // (batch C1), and it is drawn *here* — after the decks above — so the
    // opening hands are unmoved and only what follows the first census shifts.
    census: newCensusRegister(rng, RULES.game.startingTurn),
    // No turn has ended, so the chronicle has no rows.
    chronicle: [],
    winnerId: null,
  };
  placeStartingUnits(state, normalized.players);
  // **The council is fitted to the law once the law exists.** Each seat's
  // Statecraft was built to the chiefdom's bare spread by `newPlayerStatecraft`,
  // which holds no state and cannot read a figure's abilities — and a figure
  // whose ability opens a chair (Ibn Battuta's `slotRider`) is in the law from
  // this moment, not from the first adoption. So this is the one seam that
  // grants a `slotRider` under a standing reign (`refitSlots`' register), and it
  // runs before the wild is seated because the wild's chiefdom is nobody's to
  // widen.
  for (const player of state.players) refitSlots(state, player);
  // The wild is seated **after** the opening rosters, and that ordering is the
  // whole of why player id is still the player's index: `placeStartingUnits`
  // asks `chooseStartPositions` for `state.players.length` sites, so a seat
  // appended before it would have claimed a start of its own and shifted
  // nobody's — but seated *nothing*, leaving an ownerIndex the roster never
  // filled. Appended here it costs the real seats nothing at all.
  if (normalized.barbarians === true) seatBarbarians(state);
  // After the wild, so the wild's seat keeps the id it has in a game without towns.
  if (normalized.independents === true) {
    seatIndependents(state, chooseStartPositionsFor(state.map, normalized.players), state.rng);
  }
  // The opening scouting report. `createUnit` has already refreshed each seat as
  // its pieces landed, but a seat whose roster is empty — a scenario, a future
  // spectator — would otherwise start with no grid computed at all, and a state
  // that is only correct when somebody owns something is a state waiting to be
  // wrong.
  recomputeAllVisibility(state);
  if (state.wagerBook) {
    openMilestoneAge(state, 1);
    collectMilestoneAwards(state, []);
  }
  return state;
}

/**
 * Seats every player's opening roster. Deterministic in the map and the rules
 * alone (see `startPositions.ts`), so it rolls no dice and needs no log entry —
 * a replay reproduces the same starts from the config.
 */
function placeStartingUnits(state: GameState, seats: readonly PlayerSpec[]): void {
  // The seats' own sites, scored each by its own figure's bias — and exactly the
  // sites `placeResources` guaranteed food, luxuries and strategics at, because
  // both ask the same pure function the same question (`chooseStartPositionsFor`,
  // `startPositions.ts`). A leaderless roster takes the unbiased chooser
  // untouched, which is what keeps every start of every seed where it was.
  const starts = chooseStartPositionsFor(state.map, seats);
  for (const placement of planStartingUnits(
    state.map,
    starts,
    RULES.startingUnits,
  )) {
    const player = state.players[placement.ownerIndex];
    if (!player) continue;
    createUnit(
      state,
      player.id,
      placement.unitType,
      placement.col,
      placement.row,
    );
  }
}

/**
 * Appends the wild, with everything a seat needs and nothing a nation does.
 *
 * Every parallel-array-over-players in the state is extended in the same breath,
 * which is the point of doing it in one function: `turnEnded`, `visibility` and
 * `citySightings` are all indexed by player id (see their docblocks and the trap
 * in CLAUDE.md), so a seat added without all three would be a seat whose fog grid
 * is `undefined` the first time anything asks what it can see.
 *
 * Its flag goes up **already finished**. A seat that never ends its turn would
 * deadlock every resolution, and `clearTurnEnded` re-raises it every turn
 * thereafter — the same one line that keeps an eliminated empire finished, which
 * is exactly the right precedent: both are seats the turn must never wait for.
 *
 * It is named rather than numbered because the name reaches the player: a combat
 * forecast says who is being fought.
 */
function seatBarbarians(state: GameState): void {
  seatOutsider(state, "Barbarians", "#7a1f2b");
}

/**
 * Appends a seat that is not an empire: the wild, or one independent town. The
 * two differ in what the caller writes on the seat afterwards.
 */
export function seatOutsider(state: GameState, name: string, color: string): Player {
  const player: Player = {
    id: state.players.length,
    name,
    // The simulation never interprets a colour (see `PlayerSpec`); the diorama
    // maps this one onto `palette.wildRed` in `data/view3d.json`, and every
    // panel that prints a seat's ink — a camp's banner, the info card, the
    // spectator's feed — reads the same string. The wild used to be raven, with
    // its red spent on a rim, and the rim was close enough to the crimson seat
    // to be read as another empire's (user, 2026-09-08). The red is the *base*
    // now and the rim is nobody's; changing the value here is a config change
    // and moves no outcome, because nothing in `src/sim/` ever reads it.
    color,
    isHuman: false,
    gold: 0,
    sciencePool: 0,
    culturePool: 0,
    faithPool: 0,
    researching: null,
    // **Empty**, and not the opening kit. The wild does not research and does not
    // begin holding anything; what it can field is read off the *real* empires
    // every time it musters (`barbarianTier`), so a starting-tech list here would
    // be a second, stale answer to the same question.
    techsResearched: [],
    // **Empty forever.** The wild meets nobody and nobody meets the wild (see
    // the field's docblock); present so every reader may index a seat without
    // asking which kind it is, exactly as `beads` and `renownPool` are.
    metSeats: [],
    unitsBuilt: {},
    tilesPurchased: 0,
    campsCleared: 0,
    goldSpent: 0,
    faithSpent: 0,
    eliminated: false,
    barbarian: true,
    // **No decks and nothing chartered, ever**: the wild drafts nothing
    // (`runStatecraft` skips it), so its pool is empty by construction. Present
    // so that every reader may index a seat without asking which kind it is.
    decks: [],
    charteredTechs: [],
    charteredBuildings: [],
    charteredRites: [],
    // A chiefdom the wild will never leave. Present so that every reader may
    // index a seat without asking which kind it is; filled by nothing, because
    // `runStatecraft` skips the wild the way `advanceResearch` does.
    statecraft: newPlayerStatecraft(),
    pantheon: newPlayerPantheon(),
    prophetsPurchased: 0,
    // Present so every reader may index a seat without asking which kind it is,
    // and filled by nothing: the renown phase skips the wild the way
    // `advanceResearch` does. The wild has no screen to be offered a name on.
    renownPool: 0,
    renownByFamily: emptyRenownFeed(),
    legacies: [],
    triumphs: [],
    greatPeopleRecruited: 0,
    // Present so every reader may index a seat without asking which kind it is,
    // and filled by nothing: the `beads` phase skips the wild the way the renown
    // phase does. The wild has no Abacus and nothing to win.
    beads: [],
    citiesFounded: 0,
    citiesCaptured: 0,
    unitsKilled: 0,
    unitsLost: 0,
  };
  state.players.push(player);
  state.turnEnded.push(true);
  state.visibility.push(newVisibilityGrid(state.map.tiles.length));
  state.citySightings.push([]);
  return player;
}

// --- accessors --------------------------------------------------------------

/** Hands out the next entity id. The only place ids are minted. */
export function allocateEntityId(state: GameState): number {
  const id = state.nextEntityId;
  state.nextEntityId = id + 1;
  return id;
}

/**
 * Mints a unit at full health and full movement and appends it to `state.units`.
 *
 * The low-level constructor: it validates nothing. Callers own the rules —
 * `spawnUnit` in `commands.ts` checks terrain and stacking first, and
 * `placeStartingUnits` gets legal positions from `startPositions.ts`. Keeping it
 * here rather than in `units.ts` avoids an import cycle with the id allocator
 * and keeps every field of a `Unit` written in exactly one place, which is what
 * makes the serialised key order stable.
 */
export function createUnit(
  state: GameState,
  ownerId: number,
  type: UnitTypeId,
  col: number,
  row: number,
  person?: GreatPersonId,
  /**
   * A stamp the **caller** is handing this one piece, on top of whatever the
   * empire's law stamps on everything — The Levée en Masse's point of movement
   * for the levy it musters (`CardPeriodicMusterEffect.stamp`).
   *
   * Passed *in* rather than written on afterwards, and that is the whole reason
   * it is a parameter: this routine writes `Unit.stamp` at the birth, and the health a
   * piece is born at is read off the stamp two lines below — a warrior stamped
   * after the literal would be a veteran who starts wounded. Summed with the
   * law's rather than replacing it, so a conscript raised under The Muster Roll
   * carries both marks.
   */
  gift?: UnitStamp,
  /**
   * **Which bank paid for this piece**, where one did — Mercenaries' hired
   * sword (`CardUnitStampEffect.bought`).
   *
   * `gift`'s neighbour and the same argument for a parameter: it cannot be
   * derived from anything this routine can see (the roster row, the town and the
   * hex are identical whether a warrior was mustered or bought), and the module
   * that *does* know may not read the cards back — `statecraft/evaluator.ts` is
   * the only switch on a `CardEffect.kind`. So the fact travels down from
   * `purchaseItemAt` through `RealiseOptions.bought` and is handed to
   * `cardUnitStamp` here. Absent is a birth nobody paid a till for, which is
   * every completion, every grant and every escort out of a ruin.
   */
  bought?: PurchaseCurrency,
  /**
   * **Which levy raised this piece**, where one did (Expansionist batch E1).
   * `bought`'s neighbour and the same argument for a parameter: only the levy
   * knows it. Handed to `cardUnitStamp`, so a stamp narrowed to levied pieces
   * reaches this one, and written as `Unit.levied`. Absent is every birth no
   * levy made.
   */
  levied?: LevyUse,
  /**
   * **The town that raised this piece**, where the caller knows it (batch DT14,
   * S16): `realiseItem` and `payGrants`. A unit raised while the town's own hex is
   * full stands beside the town, and the hex alone would say it has no town, so a
   * row scoped to the town would miss it. Absent, the town is whichever stands on
   * the birth hex, if any.
   */
  bornIn?: City,
): Unit {
  const def = unitDef(type);
  // **The stamp is decided before the piece exists**, because the maximum it is
  // born at is the roster's plus its own (`unitMaxHp`) — a warrior minted at the
  // sheet's 100 and stamped to 110 a line later would be a veteran who starts
  // wounded. The Muster Roll, Drums of War; see `cardUnitStamp`, the one reader
  // of the shape, and `Unit.stamp`, where presence is the state.
  // The birth hex travels with it since the Terracotta Army: a stamp may name
  // the town that raised the piece, and this is the one place a piece comes into
  // existence — so "built in this city" is asked exactly where it can be
  // answered. A creation on open ground has no town and a scoped stamp is silent
  // there, unless the caller names the town that raised it (`bornIn`); see
  // `CardUnitStampEffect.scope`.
  const stamp = cardUnitStamp(state, ownerId, { col, row }, type, bought, levied, bornIn);
  // **What the law hangs on the piece for a while** (Commerce batch T6,
  // Mercenary Contracts' twenty turns without upkeep). Read here, beside the
  // stamp and narrowed the same way, because this is the one place a piece
  // comes into existence and the bank that paid is known only here. Each entry
  // carries an absolute expiry; see `cardBirthTimedEffects`.
  const hung = cardBirthTimedEffects(state, ownerId, { col, row }, type, bought, levied, bornIn);
  // The caller's own mark, folded into the law's before anything is read off it:
  // one field, one writer, and a piece that is a veteran twice over carries the
  // sum. Voice by voice, because a mark on a levy and a mark on the whole army
  // are two reasons for the same point.
  if (gift !== undefined) {
    if (gift.hp !== undefined) stamp.hp = (stamp.hp ?? 0) + gift.hp;
    if (gift.strength !== undefined)
      stamp.strength = (stamp.strength ?? 0) + gift.strength;
    if (gift.movement !== undefined)
      stamp.movement = (stamp.movement ?? 0) + gift.movement;
  }
  const stamped = Object.keys(stamp).length > 0;
  const unit: Unit = {
    id: allocateEntityId(state),
    ownerId,
    type,
    col,
    row,
    // The empire's own share rides in beside the stamp (batch R2): a swordsman
    // raised while its empire controls iron is born at the higher figure, not
    // ten points wounded. `unitMaxHp` refuses it for a civilian, so a settler is
    // still born at the roster's number.
    hp: unitMaxHp({ type, ...(stamped ? { stamp } : {}) }, unitHealthBonus(state, ownerId)),
    // "Full movement" is the roster's plus the piece's own stamp, for the
    // health's reason exactly (`unitMaxHp`): a conscript minted at the sheet's
    // two points and stamped to three a line later would be born a third of a
    // turn tired, and `isRested` — which compares the purse against
    // `fullMovement` — would refuse to heal it on the turn it mustered. The
    // empire's *law* is deliberately not read here: a card's movement bonus has
    // always landed at the next refill, and a stamp is not a card.
    movesLeft: def.movement + (stamp.movement ?? 0),
    hasAttacked: false,
  };
  // Written after the literal and only when the type declares charges, so a
  // soldier's serialised shape is byte-for-byte what it was before builders
  // existed. See `Unit.chargesLeft` for why presence is the marker.
  // Tinkers' Guild, and it is applied **at birth** rather than on read, which is
  // what the card's own text asks for: "workers are built with +1 charge". A
  // charge is spent, so a bonus computed on read would hand the extra charge
  // back every time the card was re-slotted and take it away mid-job when it
  // came out. Floored at 1, because a builder with no charges is not a builder.
  // The birth hex travels with the question, because a card may ask *which town
  // raised this piece* — Cuius Regio's augurs are charged by the faith of the
  // city they were trained in. It is the hex and not a city id: `createUnit` has
  // never known about towns, and the one reader resolves the town from the hex
  // (`cardExtraCharges`), so a piece born in the wild simply admits no scoped
  // line.
  if (def.charges !== undefined) {
    unit.chargesLeft = Math.max(
      1,
      def.charges + cardExtraCharges(state, ownerId, type, { col, row }),
    );
  }
  // Written **here**, after the literal and only when a caller named one, for
  // `chargesLeft`'s reason exactly: every field of a `Unit` is written in one
  // place, which is what keeps the serialised key order stable, and an ordinary
  // warrior's shape is byte-for-byte what it was before great people existed.
  // Exactly one caller passes it — `settleGreatPersonChoice` (`greatPeople.ts`).
  if (person !== undefined) unit.person = person;
  // Written after the literal and only when the council had stamped something,
  // for `chargesLeft`' reason exactly: a game with no such card in it serialises
  // byte-for-byte as it did before this field existed.
  if (stamped) unit.stamp = stamp;
  // The levy that raised it, written last and only when there was one, for the
  // same reason (Expansionist batch E1). See `Unit.levied`.
  if (levied !== undefined) unit.levied = levied;
  if (bought !== undefined) unit.bought = true;
  // The timed effects the law hung on it at birth, written only when there are
  // some, for the same reason (Commerce batch T6). See `Unit.timed`.
  if (hung.length > 0) unit.timed = hung;
  state.units.push(unit);
  // **A piece standing in a town is a line of the empire's contentment** (batch
  // M3, `slate.ts`): The Long Watch pays "+1 happiness for each unit standing in
  // one of your cities" — `pays` at `where: 'empire'`, `count: 'garrison'` — so
  // where a piece *is* reaches `explainHappiness` through the card evaluator.
  // That is the correction batch M3's shadow run found in M2's table, and it is
  // why every seam that creates, removes or takes a piece announces, and a step
  // that a reading can see (`stepIsSeen`, `movement.ts`).
  bumpEconomy(state);
  // A new pair of eyes opens here, whoever asked for them: the `spawnUnit`
  // command, a city finishing production, a scenario seating an opening roster.
  // Refreshing in the constructor rather than at each of those call sites is the
  // same argument `breakFortify` makes from inside `advanceAlongPath` — there is
  // exactly one place a unit comes into existence, so there is exactly one place
  // that can forget.
  recomputeVisibility(state, ownerId);
  return unit;
}

/**
 * Takes a unit off the board. Returns false when there was no such unit.
 *
 * The counterpart of `createUnit` and, like it, a low-level operation that
 * validates nothing: the only caller today is `foundCity`, which spends a
 * settler. Ids are never reused, so nothing that remembered this one can be
 * fooled into finding a different unit later — it simply stops resolving.
 */
export function removeUnit(state: GameState, unitId: number): boolean {
  const index = state.units.findIndex((unit) => unit.id === unitId);
  if (index < 0) return false;
  const ownerId = state.units[index]!.ownerId;
  state.units.splice(index, 1);
  // `createUnit`'s announcement, the other way round — see it for the garrison
  // The Long Watch counts (batch M3, `slate.ts`).
  bumpEconomy(state);
  // The counterpart of the refresh in `createUnit`, and it has to be read off
  // the unit *before* the splice: a piece that dies is a piece whose owner stops
  // seeing the ground around it, and by the time this returns there is nothing
  // left to ask whose it was.
  recomputeVisibility(state, ownerId);
  return true;
}

/**
 * Shakes a unit out of its trench. Returns whether it was in one.
 *
 * The key is *deleted* rather than set false, because presence is the state
 * (see `Unit.fortified`) and a unit that never fortified must serialise
 * identically to one that just stopped.
 *
 * It lives here, beside the other three one-line facts about a unit's existence,
 * rather than in `combat.ts` where it was written, because `captureUnit` below
 * needs it and `captureUnit` has to sit under every module that can transfer a
 * piece — `arrival.ts` among them, which `combat.ts` imports. `combat.ts`
 * re-exports it, so every caller that has always asked combat about its own
 * posture rule goes on asking combat; the rule itself is unchanged and still has
 * exactly the callers it had (`movement.ts` when a unit's position changes,
 * `applyCombat` when it attacks, and now a change of owner).
 */
export function breakFortify(unit: Unit): boolean {
  if (unit.fortified === undefined) return false;
  delete unit.fortified;
  // What the unit does about orders, and what it last saw, live in the trench.
  // Without a trench neither is left (see `Unit.dugIn`, `Unit.enemyInSight`).
  delete unit.dugIn;
  delete unit.enemyInSight;
  return true;
}

/**
 * Wakes a dug-in unit: `dugIn` becomes `'awake'`. Returns whether it changed.
 *
 * The unit stays dug in and keeps its fortify bonus. The only change is that
 * it asks for orders again (`unitAwaitsOrders`). `wakeUnit`'s sibling, for a
 * soldier's trench rather than a civilian's sleep. A unit that is not dug in,
 * or is already awake, is left alone. Its callers are the three reasons a
 * dug-in unit wakes: full health after "fortify until healed" and an enemy
 * soldier coming into its sight (`wakeSleepers`, `turn.ts`), and an attack on
 * it (`applyCombat`, `combat.ts`).
 */
export function wakeInTrench(unit: Unit): boolean {
  if (unit.fortified === undefined || unit.dugIn === 'awake') return false;
  unit.dugIn = 'awake';
  return true;
}

/**
 * Wakes a sleeping unit. Returns whether it was asleep.
 *
 * `breakFortify`'s sibling in every respect — the key is *deleted* rather than
 * set false, because presence is the state (see `Unit.sleeping`) and a unit that
 * has never slept must serialise identically to one just woken — and it lives
 * here for the same reason: it is a one-line fact about a piece's posture that
 * more than one occasion reaches, and the occasions must not each own a copy.
 *
 * The occasions, and they are the whole rule:
 *
 *   1. **any command that names the unit** (`commands.ts`, `wakeActorUnit`) —
 *      an order is a waking, so there is no separate "wake" verb to forget to
 *      send;
 *   2. **`wakeSleepers`** (`turn.ts`), when a foreign combatant is inside the
 *      sleeper's own sight at the end of a resolution;
 *   3. **`captureUnit`** below, because the sleep was somebody else's decision
 *      about somebody else's piece, exactly as the trench was.
 */
export function wakeUnit(unit: Unit): boolean {
  if (unit.sleeping === undefined) return false;
  delete unit.sleeping;
  return true;
}

/**
 * A unit changes hands: the **one** implementation of capture.
 *
 * The third low-level fact about a piece's existence, beside `createUnit` and
 * `removeUnit`, and here for their reason: there is exactly one way a unit comes
 * into the world, one way it leaves it, and — as of the wild's raiding — more
 * than one *occasion* on which it changes owner, so there had better be one
 * place that knows what changing owner means.
 *
 * The three occasions, all of them this function:
 *
 *   1. a melee blow that takes a hex holding only civilians — resolved as an advance, so the hand-over is `arriveOnTile`'s (`applyCombat` — the rule players have
 *      always had, and the rule a barbarian thief steals by, unchanged);
 *   2. the ground under a civilian being taken — a melee winner advancing onto
 *      the hex its kill emptied (`arriveOnTile`);
 *   3. that same advance onto a **barbarian camp**, which frees the laborers the
 *      wild had walked back to it (`arriveOnTile` again, and the reason the two
 *      are one call site rather than two rules).
 *
 * What it does, and why each line: the new owner, obviously; **no movement left
 * this turn**, because a piece that has just been dragged across a hex line has
 * not been marching for its new owner; **no orders**, because the waypoints were
 * the *previous* owner's plan and a captured settler walking back to its old
 * capital would be absurd; out of any trench, because the trench was dug by
 * somebody else's army; and **awake**, for the trench's reason exactly — the
 * sleep was the previous owner's decision that this piece could be left alone,
 * and it is the first thing the new owner needs asked about. Everything else it
 * keeps — hit points, and a worker's
 * `chargesLeft` above all (design ledger, M7): capture changes hands and nothing
 * else about what the piece *is*.
 *
 * Both empires' maps are redrawn, which is what makes the two new occasions cost
 * their callers nothing: a piece that changes hands is a pair of eyes closing on
 * one side and opening on the other, and this is the only place that knows both
 * ids at once.
 *
 * **A trader never reaches here** (the trade pass). A laden caravan caught by a
 * soldier is *plundered* — destroyed, and its cargo paid to the killer's nearest
 * city — rather than taken, so both call sites above ask `trades` first and
 * neither this function nor its rules learnt a thing about routes. That is the
 * shape a fourth occasion should copy: the exception belongs to the occasion,
 * never to the change of hands.
 */
/**
 * **The one subtraction that spends a player's gold on something** — the coin
 * out of the treasury and the almoner's ledger raised, together.
 *
 * A seam rather than five copies of two lines, for the reason `captureUnit`
 * below is one: the pair is a *rule* ("what leaves the purse is written down"),
 * and five places each remembering to write it down is five places one of them
 * can forget. It is here in `state.ts` because the five callers live in four
 * modules that do not import one another, and because the fields are this file's.
 *
 * `bumpEconomy` rides with it: the banks are a line of the meters (batch M3), so
 * every seam that moves the treasury already announced it and now announces it
 * in one place.
 *
 * **Only a purchase**, and the register of what that means is on
 * `Player.goldSpent` — the two `gold -=` that stay outside this function are
 * named there, with the reason each is not spending. A caller with a figure it
 * does not want written down subtracts for itself and says why.
 *
 * Since batch R1 four of the five seams call `buyWithGold` below, which calls
 * this and also writes the moment of a purchase with gold. Gold given toward a
 * build (`contributeAt`) still calls this alone.
 */
export function spendGold(
  state: GameState,
  player: Player,
  amount: number,
): void {
  player.gold -= amount;
  // The ledger takes what actually left. A refund is not a thing and a negative
  // price is not a purchase, so nothing here can lower the record.
  if (amount > 0) player.goldSpent += amount;
  bumpEconomy(state);
}

/**
 * **A purchase made with gold** (batch R1; the user's ruling of 2026-11-11,
 * `docs/flags.md` item (jjjjjjj): "one moment fires for each purchase made
 * with gold, of any kind"). The coin leaves through `spendGold`, and the
 * `goldPurchase` moment is written once, for whichever seated Order watches
 * it (The Strongbox). This is the one place the moment is announced.
 *
 * Five callers, one for each thing gold can buy outright: a unit or a
 * building at a town's purchase counter (`purchaseItemAt`), a hex
 * (`purchaseTileAt`), a trade route hire (`applyBuyRoute`), a great-person
 * draft (`chargeBank`) and the rest of a technology under The Longitude
 * Prize (`buyResearchAt`, `tech.ts`). Gold given toward a build (`contributeAt`) buys
 * nothing outright, so it calls `spendGold` alone.
 *
 * A purchase whose price is nought spends nothing and is still a purchase, so
 * the moment is written whatever the price.
 */
export function buyWithGold(state: GameState, player: Player, amount: number, rerollPurchase = false): void {
  spendGold(state, player, amount);
  addWagerCount(state, player.id, 'purchases', amount);
  recordScalingOccasion(state, player.id, 'goldPurchase', 1, rerollPurchase ? { rerollPurchase: true } : undefined);
}

/** Faith purchases count once. Rerolls and contributions only spend faith. */
export function buyWithFaith(state: GameState, player: Player, amount: number, clampAtZero = false): void {
  const before = player.faithPool;
  spendFaith(state, player, amount, clampAtZero, 'purchase');
  addWagerCount(state, player.id, 'purchases', before - player.faithPool);
  recordScalingOccasion(state, player.id, 'faithPurchase');
}

/**
 * **The one subtraction that spends a player's faith** (Devotion batch DV3):
 * the faith out of the bank and `Player.faithSpent` raised, together. It is
 * `spendGold`'s twin, and it is one function for the same reason: seven places
 * spend faith, and seven copies of the record would be seven chances to forget
 * it. The list of the seven is on `Player.faithSpent`.
 *
 * `clampAtZero` keeps the bank from going below zero, which is what the rites,
 * the rerolls and the ladder have always done. The record then counts only
 * what the bank held, because that is what actually left it. The other callers
 * check the price against the bank before they spend, so they subtract the
 * price as it is.
 *
 * `bumpEconomy` rides with it, as it does with `spendGold`: the banks are a
 * line of the meters (batch M3).
 *
 * Since batch R1 it also announces the `faithSpent` windfall occasion, with
 * the faith paid, so a card can pay at the moment faith is spent (The Pilgrim
 * Staff). The riders pay after the bank has moved.
 */
export function spendFaith(
  state: GameState,
  player: Player,
  amount: number,
  clampAtZero = false,
  purpose?: 'purchase',
): void {
  const before = player.faithPool;
  const paid = clampAtZero ? Math.min(amount, Math.max(0, before)) : amount;
  player.faithPool = clampAtZero ? Math.max(0, before - amount) : before - amount;
  // A refund and a negative price are not spending, so nothing here can lower
  // the record.
  if (paid > 0) player.faithSpent += paid;
  bumpEconomy(state);
  // **The faith-spent moment** (batch R1, The Pilgrim Staff), announced here
  // and nowhere else, with what actually left the bank. Its riders pay at the
  // capital and settle at once, as every moment with no figure of its own does
  // (`payOccasionRiders`). A spend of nothing is no moment.
  if (paid > 0) {
    payOccasionRiders(state, player, 'faithSpent', undefined, { faith: paid, purchase: purpose === 'purchase' });
  }
}

/**
 * **The one subtraction that spends culture from the draft pool** (Magisterial
 * batch MG11, Magnificence: culture buys the world wonder at the front of a
 * town's queue). `spendFaith`'s sibling. `Player.culturePool` is the draft's
 * own pool, so what is spent here is culture the next Order hand no longer
 * has. Spending only lowers the pool, so it can never open a draft.
 *
 * No record is raised. The triage's reading 36 says a purchase with culture is
 * not gold or faith spent, and no card counts culture spent.
 *
 * `bumpEconomy` rides with it, as it does with `spendGold`: the banks are a
 * line of the meters (`slateRegister.test.ts`).
 */
export function spendCulture(state: GameState, player: Player, amount: number): void {
  player.culturePool -= amount;
  bumpEconomy(state);
}

export function captureUnit(
  state: GameState,
  unit: Unit,
  ownerId: number,
): void {
  const before = unit.ownerId;
  unit.ownerId = ownerId;
  // A garrison that changed sides is two empires' contentment — `createUnit`'s
  // announcement, made once for the pair (batch M3, `slate.ts`).
  bumpEconomy(state);
  unit.movesLeft = 0;
  delete unit.path;
  delete unit.missionTo;
  breakFortify(unit);
  wakeUnit(unit);
  // **Off the payroll, for ever** (the maintenance ruling, 2026-08-28). A piece
  // that changed hands was never paid for by the empire holding it, so it costs
  // that empire nothing to keep — and the mark stays if it changes hands again,
  // because it was never bought by anybody who has it now. Written here for the
  // reason everything else in this function is written here: there is exactly
  // one place that knows a unit has changed owner, and a maintenance rule that
  // asked each *occasion* to remember would be a rule the fourth occasion forgets.
  unit.freeUpkeep = true;
  delete unit.bought;
  if (before !== ownerId) recomputeVisibilityFor(state, [before, ownerId]);
}

/**
 * Mints an empty city and appends it to `state.cities`.
 *
 * The sibling of `createUnit`, here for the same three reasons: it needs the id
 * allocator, every field of a `City` is written in exactly one place (which is
 * what keeps the serialised key order stable), and keeping it out of `cities.ts`
 * avoids an import cycle.
 *
 * Like `createUnit` it validates nothing and claims nothing — the rules live in
 * the `foundCity` command, and the opening territory is claimed by `foundCityAt`
 * in `cities.ts`. A city minted here owns no tiles and works none.
 */
export function createCity(
  state: GameState,
  ownerId: number,
  name: string,
  col: number,
  row: number,
): City {
  const city: City = {
    id: allocateEntityId(state),
    ownerId,
    name,
    col,
    row,
    population: 1,
    hp: RULES.combat.cityBaseHp,
    foodBasket: 0,
    culture: 0,
    tilesClaimed: 0,
    buildings: [],
    // Founded, by definition: this is the only way a city comes into existence,
    // and the only thing that raises the flag is a fight (see `captureCity`).
    captured: false,
    foundedTurn: state.turn,
    queue: [],
    hammerBasket: 0,
    workedTiles: [],
    lockedTiles: [],
    // Written in full — see `City.specialists`. A fresh object every time, for
    // the reason every table accessor in this game builds one: a shared record
    // summed into by one town would give every other town its guilds.
    specialists: newCitySpecialists(),
    guildBasket: 0,
  };
  // **The first town an empire founds is its original seat**, and the fact is
  // written here because this is the one moment it can be known: the seat is
  // "the first city in founding order" only until that city is taken, and the
  // raze rule needs the answer long after (`City.originalCapital`).
  if (!state.cities.some((other) => other.ownerId === ownerId)) {
    city.originalCapital = true;
    city.originalCapitalOf = ownerId;
  }
  state.cities.push(city);
  // **A town on the board is a line in three walks** (batch M3, `slate.ts`):
  // the authority it costs, the citizens it charges to happiness, and the ground
  // `controlledHoldings` reads through `tileOwnerField`, which is a map of city
  // ids. Announced here, at the one place a city comes into existence.
  bumpEconomy(state);
  return city;
}

/** A town with nobody in the trades yet. The one place the zeros are written. */
function newCitySpecialists(): Record<SpecialistFamily, number> {
  const counts = {} as Record<SpecialistFamily, number>;
  for (const family of SPECIALIST_FAMILIES) counts[family] = 0;
  return counts;
}

/**
 * **The town now has this building, and remembers the turn it did** — the one
 * writer of `City.buildings` and of `City.buildingTurns` beside it (batch D2d).
 *
 * `raiseImprovement`'s bargain one scale up (`map.ts`): a shelf and a date that
 * must never be written apart, said once here rather than as two lines at each
 * of the three seams that put stones in a town — a completed or bought row
 * (`realiseItem`), a founding law's free Monument (`foundCityAt`) and an
 * apostle's relic (`placeRelicAt`). Any fourth way a building ever joins a town
 * comes through here, and that is the whole rule.
 *
 * **Idempotent by the shelf**: a town that already holds the row is left exactly
 * as it was, stamp included, which is the reading the founding rider already
 * took and the only honest one — a Monument that has stood fifty turns does not
 * become new because a second law would have granted it.
 *
 * Answers whether anything was written, for a caller that wants to know.
 */
export function addBuilding(
  state: GameState,
  city: City,
  building: BuildingId,
  /**
   * **Which bank paid**, where a till rang (batch C8). Absent is every other way
   * stones arrive — a completion, a card's grant, a founding Monument, a relic —
   * and writes no entry at all.
   *
   * A parameter for `RealiseOptions.bought`'s stated reason: nothing this
   * function can see distinguishes a bought building from a built one, so the
   * only place the fact exists is the caller that took the money.
   */
  bought?: PurchaseCurrency,
): boolean {
  if (city.buildings.includes(building)) return false;
  city.buildings.push(building);
  // Presence is the state and the record is built on demand, `itemProgress`'
  // convention: a town that has raised nothing serialises exactly as one from
  // before the field existed.
  (city.buildingTurns ??= {})[building] = state.turn;
  // The same convention for the bank, one step stricter: a town that has bought
  // nothing carries no object either, so the common case adds nothing to a save.
  if (bought !== undefined) (city.buildingBanks ??= {})[building] = bought;
  return true;
}

/**
 * **Puts a second copy of a building in this town** (The New Exchange,
 * `City.buildingCopies`). The one writer of that list. The caller,
 * `realiseItem`, has asked `secondBuildingCopyOpen`. Writes nothing and
 * answers `false` when the town does not hold the first copy or already holds
 * the second, so it is idempotent as `addBuilding` is. The first copy's stamp
 * and bank stay as they are: a card that asks how long a building has stood
 * reads the first copy.
 */
export function addBuildingCopy(city: City, building: BuildingId): boolean {
  if (!city.buildings.includes(building)) return false;
  if (city.buildingCopies?.includes(building) === true) return false;
  (city.buildingCopies ??= []).push(building);
  return true;
}

/**
 * **Which bank paid for this building in this town**, or `undefined` where
 * nobody bought it — the one reading of `City.buildingBanks` (batch C8).
 *
 * `buildingAge`'s twin, and `undefined` means the same kind of thing it means
 * there: not "this was free", but "this town cannot show that anyone bought it".
 * A building the town does not hold answers `undefined` too, so a caller never
 * has to check the shelf first.
 */
export function buildingBank(
  city: City,
  building: BuildingId,
): PurchaseCurrency | undefined {
  if (!city.buildings.includes(building)) return undefined;
  return city.buildingBanks?.[building];
}

/**
 * **How many turns this building has stood in this town**, or `undefined` where
 * the town does not hold it or holds it with no stamp.
 *
 * `improvementAge`'s twin (`map.ts`) and the one reading of `City.buildingTurns`:
 * a subtraction against `state.turn`, so nothing ticks. `undefined` rather than
 * zero for a stamp-less row, so every caller reads "cannot be shown to be old
 * enough" rather than "new".
 */
export function buildingAge(
  state: GameState,
  city: City,
  building: BuildingId,
): number | undefined {
  if (!city.buildings.includes(building)) return undefined;
  const raised = city.buildingTurns?.[building];
  if (raised === undefined) return undefined;
  return state.turn - raised;
}

/**
 * The claim on a wonder, or `undefined` while it is still unbuilt.
 *
 * **The** question, asked by everything that has an opinion about wonders: the
 * build gate, the purchase gate, the panel's greyed row and the sculpt. A linear
 * scan of a list that holds at most one row per wonder in the game — see
 * `GameState.wonders` for why an array is the right shape here.
 */
export function wonderClaim(
  state: GameState,
  building: BuildingId,
): WonderClaim | undefined {
  for (const claim of state.wonders) {
    if (claim.building === building) return claim;
  }
  return undefined;
}

/**
 * Records a wonder as built. **The one place `state.wonders` is written**, and
 * it is `createCity`'s neighbour for that reason.
 *
 * Deliberately not idempotent and deliberately not a validator: it appends. The
 * rule that there is only ever one row per wonder lives at the gate
 * (`buildError`) and in the sweep that empties every other queue of it the
 * instant this is called (`refundBeatenWonders`), which is what makes "the first
 * city in the sweep wins" a property of the completion routine rather than of a
 * check somebody could forget to run.
 */
export function claimWonder(
  state: GameState,
  building: BuildingId,
  city: City,
): WonderClaim {
  const claim: WonderClaim = {
    building,
    cityId: city.id,
    playerId: city.ownerId,
    turn: state.turn,
  };
  state.wonders.push(claim);
  // The register is history and the *effects* follow the stones, so this line
  // changes no meter by itself — but `liveEffects` guards its wonder sweep on
  // `state.wonders.length`, so the first claim in a game opens a source that was
  // closed a moment ago. Announced for that clause (batch M3, `slate.ts`).
  bumpEconomy(state);
  return claim;
}

// --- the revision -----------------------------------------------------------

/**
 * **The world moved** — the one writer of `GameState.revision`, and the broad
 * announcement of the two (batch M2).
 *
 * Two callers in the simulation and they are the whole contract: `applyCommand`
 * after a command it accepted, and `runEndOfTurn` after each phase in the fixed
 * order. Everything else that would like to say "the board is different now"
 * says it by being one of those two, because a third bump site is a third place
 * to forget — and a memo trusting a counter nobody raised is the one failure
 * this whole scheme can cause.
 *
 * A test that pokes the state by hand — slots a card, revokes a legacy, moves
 * the turn on — is doing by hand what a command does, and calls this for the
 * same reason a command does. That is not a leak in the design; it is the
 * design said out loud: **a writer moves the state and the revision moves with
 * it**, and the readings follow without being told (`docs/audit/evaluations.md`
 * §2b).
 *
 * **It moves the economy clock too**, and that is why it is the one to reach
 * for. Batch M2 put a coarser second counter beside the revision (`slate.ts`,
 * "The two clocks") so that a scout's step stops throwing away the empire's
 * happiness walk; this function is the announcement that says *the world moved*
 * and nothing about how much of it, which is exactly what a bench poking the
 * state by hand means by it. Saying the narrower thing is `bumpPiecesOnly`, and
 * it has exactly one caller.
 */
export function bumpRevision(state: GameState, cause?: 'citizenFocus'): void {
  state.revision += 1;
  if (cause === 'citizenFocus') bumpCitizenFocus(state);
  else bumpEconomy(state);
}

// --- sunk progress (schema 111) ---------------------------------------------

/**
 * The key a queue row banks its hammers under — `"building:granary"`,
 * `"unit:archer"`, `"project:fair"`.
 *
 * A row is a `kind` and an `id` and nothing else, so the two spelled out with a
 * colon between them is the whole identity of the thing being built. It lives
 * here, beside `QueueItem` itself, because every module that re-heads a queue
 * needs it and `state.ts` is the leaf all of them already import — a helper in
 * `cities.ts` would be an import edge from `combat.ts` to buy two words.
 *
 * `kind` is a closed union and an `id` is an identifier, so the pair cannot
 * collide across kinds and the key is stable across saves.
 */
export function queueItemKey(item: QueueItem): string {
  return `${item.kind}:${item.id}`;
}

/**
 * Beakers this empire has banked toward `techId` — the current aim's own
 * bucket, or the one parked under its name.
 *
 * **The** reading of "how far along is that technology", and the one place
 * `techProgress`' absence turns into nought, so a state from before the field
 * reads as an empire that has never switched rather than as a crash.
 */
export function bankedTowardTech(player: Player, techId: TechId): number {
  if (player.researching === techId) return player.sciencePool;
  return player.techProgress?.[techId] ?? 0;
}

/**
 * Hammers this town has banked toward `item` — the front row's own basket, or
 * the one parked under its key.
 *
 * `bankedTowardTech`'s twin, and it takes the **item** rather than a queue
 * index for the reason the estimates take one: the panel asks this of a row it
 * is drawing, and a row's progress is a fact about the row and not about where
 * it happens to be standing this turn. A row at the front is the basket by
 * definition, which is why the front is asked first.
 */
export function bankedTowardItem(city: City, item: QueueItem): number {
  const front = city.queue[0];
  if (front && front.kind === item.kind && front.id === item.id) return city.hammerBasket;
  return city.itemProgress?.[queueItemKey(item)] ?? 0;
}

/**
 * The key the town's basket is aimed at right now, or `null` for an empty
 * queue — read *before* a queue is touched and handed to `reaimProduction`
 * after.
 */
export function frontKey(city: City): string | null {
  const front = city.queue[0];
  return front ? queueItemKey(front) : null;
}

/**
 * Forgets what was banked toward a row that has left this town's queue for
 * good and cannot come back — a building already standing, a wonder the world
 * has given to somebody else.
 *
 * A bucket under a row nothing can ever re-queue is hammers no town can ever
 * spend, and the two seams that produce one (`planProduction`'s `drop`,
 * `refundBeatenWonders`) each say out loud why the row is gone. Everything else
 * that leaves a queue may be queued again, and its bucket waits for it.
 */
export function forgetItemProgress(city: City, item: QueueItem): void {
  parkHammers(city, queueItemKey(item), 0);
}

/** Parks `amount` under `key`, deleting the key rather than banking nothing. */
function parkHammers(city: City, key: string, amount: number): void {
  if (amount > 0) {
    if (!city.itemProgress) city.itemProgress = {};
    city.itemProgress[key] = amount;
    return;
  }
  if (city.itemProgress) {
    delete city.itemProgress[key];
    if (Object.keys(city.itemProgress).length === 0) delete city.itemProgress;
  }
}

/**
 * **Adds production to the bucket of a row behind the front** (The Bâtiments du
 * Roi). The row takes it with it when it reaches the front, as any bucket does.
 */
export function bankBehindFront(city: City, item: QueueItem, amount: number): void {
  const key = queueItemKey(item);
  if (amount > 0) parkHammers(city, key, (city.itemProgress?.[key] ?? 0) + amount);
}

/** Takes what is banked under `key` out of the parking, or nought. */
function unparkHammers(city: City, key: string | null): number {
  if (key === null || !city.itemProgress) return 0;
  const banked = city.itemProgress[key] ?? 0;
  delete city.itemProgress[key];
  if (Object.keys(city.itemProgress).length === 0) delete city.itemProgress;
  return banked;
}

/**
 * **The one seam a city's hammers change hands at** (schema 111).
 *
 * Called *after* a queue has moved, with the key that was at the front
 * *before* it moved, and it reconciles the basket with the row now standing
 * there. Two rules, and each is the user's ruling read at one of the two
 * moments a queue can change:
 *
 *   · a **switch** (`kept: true`) — the old row is still owed hammers, so what
 *     is in the basket is *its* progress and is parked under its name. The new
 *     front starts at whatever it had banked, which is nought the first time
 *     and everything it had the second.
 *   · a **completion** (`kept: false`) — a thing finished, was bought, or was
 *     dropped as unbuildable, so nothing is owed it. What is in the basket is
 *     overflow, it was never spent toward that row, and it follows the *queue*
 *     to whatever came up — which is exactly what overflow has always done.
 *
 * A front that did not move is a no-op, which is what makes it safe to call
 * from every seam rather than only from the ones that might have moved it: The
 * Standing Levy's jump splices a unit out of the middle and leaves the head
 * alone, and this says so by saying nothing.
 *
 * `before` is `null` for a queue that was empty, and then the basket's unaimed
 * hammers carry into the new front on top of whatever it had — a town that
 * banked while it had nothing to build has not spent those hammers on anything
 * yet, so there is nothing to keep them with.
 */
export function reaimProduction(city: City, before: string | null, kept: boolean): void {
  const front = city.queue[0];
  const after = front ? queueItemKey(front) : null;
  if (before === after) {
    // Two rows of the same item: the first is gone and the second stands in its
    // place, with what the capital built toward it (The Bâtiments du Roi).
    if (!kept) city.hammerBasket += unparkHammers(city, after);
    return;
  }
  if (before !== null && kept) {
    // On top of what a second row of the same item holds under the same key.
    parkHammers(city, before, city.hammerBasket + (city.itemProgress?.[before] ?? 0));
    city.hammerBasket = 0;
  }
  city.hammerBasket += unparkHammers(city, after);
}

/**
 * **The one seam an empire's beakers change hands at** (schema 111) — points
 * `sciencePool` at `next`, parking what it holds under the technology it was
 * aimed at.
 *
 * `reaimProduction`'s twin one bucket over, and it takes the same two readings
 * of the same ruling: an aim that *moves* leaves its beakers behind under the
 * old node's name, and an empire aiming from nothing (a fresh game, and the
 * instant after a completion, when what is in the pool is overflow) carries
 * what it holds into the new node on top of whatever that node had banked.
 *
 * The two writers of `researching` — `writeResearchPlan` and
 * `promoteResearchQueue`, both in `tech.ts` — go through here, which is the
 * whole of the invariant: there is no other way to move the aim, so there is no
 * way to strand a bucket or to spend one twice.
 *
 * It announces nothing, and takes no state so that it cannot: the empire's total
 * beakers do not move here — one bucket is emptied into another — and every
 * caller announces anyway (`applyCommand`'s own clock for the two commands,
 * `settleResearch` for the promotion). See its row in `slateRegister.test.ts`.
 */
export function aimResearchAt(player: Player, next: TechId | null): void {
  const before = player.researching;
  if (before === next) return;
  if (before !== null) {
    if (player.sciencePool > 0) {
      if (!player.techProgress) player.techProgress = {};
      player.techProgress[before] = player.sciencePool;
    }
    player.sciencePool = 0;
  }
  player.researching = next;
  if (next !== null && player.techProgress) {
    player.sciencePool += player.techProgress[next] ?? 0;
    delete player.techProgress[next];
    if (Object.keys(player.techProgress).length === 0) delete player.techProgress;
  }
}

/**
 * **Banks beakers toward one technology** (Dominion batch D5, Copying the
 * Enemy): into the pool when it is the current aim, and into that
 * technology's own bucket (`techProgress`) otherwise, so the beakers wait for
 * the empire to aim at it. A technology already learnt banks nothing. The
 * caller settles research, as every windfall that pays science does.
 */
export function bankTowardTech(
  state: GameState,
  player: Player,
  techId: TechId,
  amount: number,
): void {
  if (amount <= 0 || player.techsResearched.includes(techId)) return;
  addWagerCount(state, player.id, 'scienceCulture', amount);
  if (player.researching === techId) {
    player.sciencePool += amount;
  } else {
    if (!player.techProgress) player.techProgress = {};
    player.techProgress[techId] = (player.techProgress[techId] ?? 0) + amount;
  }
  // The banks are a line of the meters (`collectYields`, batch M3).
  bumpEconomy(state);
}

/**
 * Forgets what was banked toward `techId` — called the instant it is learnt.
 *
 * A bucket under a technology the empire already holds is beakers nobody can
 * ever spend, and it would come back as a windfall the day a Great Library
 * grant handed the node over while a bucket sat under it. Swept rather than
 * refunded: the beakers were spent on the thing, and the thing arrived.
 */
export function clearTechProgress(player: Player, techId: TechId): void {
  if (!player.techProgress) return;
  delete player.techProgress[techId];
  if (Object.keys(player.techProgress).length === 0) delete player.techProgress;
}

/**
 * **Only the pieces moved** — the revision, and not the economy clock beside it.
 *
 * `applyCommand`'s narrow door and nowhere else's (batch M2). A seat sends
 * dozens of commands a turn that move a piece and nothing else — a step, a
 * fortification, a unit put to sleep — and under one counter every one of them
 * threw away the empire's holdings and meters, which no step can reach. Which
 * commands may come through here is a **register** rather than a judgement made
 * at the call site: `COMMAND_CLOCKS` in `commands.ts`, one row per
 * `Command['type']`, with the arrival's own outcome deciding the one kind whose
 * answer is not a property of its kind.
 *
 * Deliberately not exported to the benches: a hand that pokes the state knows it
 * moved the world and cannot know it moved nothing else, so it calls
 * `bumpRevision` and is merely slower than it had to be. Wrong in that direction
 * is a miss; wrong in the other is a stale answer.
 */
export function bumpPiecesOnly(state: GameState): void {
  state.revision += 1;
}

// --- turn status ------------------------------------------------------------

/**
 * Has this player finished the current turn?
 *
 * Answers false for an id that is not a player's, which is deliberate: callers
 * that care whether the player exists at all ask `playerById`, and this stays a
 * question about the turn rather than a second, weaker existence check.
 */
export function hasEndedTurn(state: GameState, playerId: number): boolean {
  return state.turnEnded[playerId] === true;
}

/**
 * Is every seat finished? The condition the `endTurn` handler resolves the turn
 * on.
 *
 * It iterates `players`, not `turnEnded`, so a hand-edited save with a short or
 * over-long flag array cannot make an unfinished turn look finished. A game with
 * no players is never "all ended" — there is nothing to end.
 */
export function allTurnsEnded(state: GameState): boolean {
  if (state.players.length === 0) return false;
  for (const player of state.players) {
    if (!hasEndedTurn(state, player.id)) return false;
  }
  return true;
}

/**
 * Reopens every seat. Called once per turn, as the turn rolls over.
 *
 * Every seat *that is still in the game*: an eliminated player's flag is raised
 * again rather than cleared, so a wiped-out empire is permanently finished and
 * `allTurnsEnded` never waits for it. That is the whole of the "their turnEnded
 * is auto-true each turn" rule, written in the one place turn flags are reset —
 * so there is nothing for a later phase to forget.
 */
export function clearTurnEnded(state: GameState): void {
  // The wild joins the eliminated on the right-hand side of this line, and that
  // is the whole of "barbarians are auto-ended every turn": both are seats that
  // will never send an `endTurn`, so both are re-raised here rather than given a
  // rule of their own somewhere a later phase could forget it.
  for (const player of state.players) {
    state.turnEnded[player.id] = player.eliminated || player.barbarian;
  }
}

/**
 * Every seat that is somebody's empire — the roster with the wild left out.
 *
 * **The** register for "who counts": victory, the meters, the seat cycle, the
 * blockers, the median-tech tier the wild itself musters against, and every
 * report that says how the game is going all ask this rather than filtering
 * `state.players` themselves. One implementation, because the failure mode of a
 * second one is silent — a solo game that declares victory the moment the last
 * camp falls, or a happiness ledger with a line for the raiders.
 *
 * **The interface's rosters ask it too**, and they were the ones that had been
 * missed: the top-bar seat strip, the status line's waiting list, the Abacus's
 * rods and the hot-seat cycle all draw one row per seat, and every one of them
 * drew a row for the wild — a "Barbarians ✓" chip in the top bar of every solo
 * game, and a scoring rod for the weather. Anything with the shape "one thing
 * per player" belongs here whether it is a rule or a chip, which is what makes
 * a future seat kind that should not be listed (a city-state) an edit to this
 * one filter rather than an audit of two directories. The register of them is
 * `renderSeats`' docblock in `main.ts`; `test/ui/seatRoster.test.ts` reads the
 * sources and fails on a hand-rolled roster filter, because the failure mode of
 * a missed surface is a chip nobody notices for a milestone.
 *
 * In `state.players` order, which is the order everything else walks players in,
 * and it is a plain filter rather than a cached list because the roster is tiny
 * and a cache would be one more thing that can disagree with the array.
 */
export function realPlayers(state: GameState): Player[] {
  return state.players.filter((player) => !player.barbarian);
}

/** The wild's seat, or `undefined` in a world that has none. An independent town is not the wild. */
export function barbarianPlayer(state: GameState): Player | undefined {
  for (const player of state.players) {
    if (player.barbarian && player.independent === undefined) return player;
  }
  return undefined;
}

/** Is this id the wild's? False for an id that names nobody. */
export function isBarbarian(state: GameState, playerId: number): boolean {
  const player = playerById(state, playerId);
  return player?.barbarian === true && player.independent === undefined;
}

/** Is this the seat of an independent town? False for an id that names nobody. */
export function isIndependentSeat(state: GameState, playerId: number): boolean {
  return playerById(state, playerId)?.independent !== undefined;
}

/**
 * A seat's id is its index in every game `newGame` builds, so that slot answers
 * almost every ask. The scan stays for a fixture whose ids do not line up.
 */
export function playerById(state: GameState, id: number): Player | undefined {
  const seated = state.players[id];
  if (seated !== undefined && seated.id === id) return seated;
  for (const player of state.players) {
    if (player.id === id) return player;
  }
  return undefined;
}

export function unitById(state: GameState, id: number): Unit | undefined {
  for (const unit of state.units) {
    if (unit.id === id) return unit;
  }
  return undefined;
}

export function cityById(state: GameState, id: number): City | undefined {
  for (const city of state.cities) {
    if (city.id === id) return city;
  }
  return undefined;
}

// --- the roster, read the two ways a sweep asks for it -----------------------

/**
 * Two readings of `state.cities` that live **here** rather than in `cities.ts`,
 * beside `cityById` and for its reason (2026-08-28).
 *
 * Both are pure functions of the roster and the parallel arrays this module
 * declares — no yields, no citizens, no queue — so neither ever needed the city
 * rules, and having them in `cities.ts` was what forced `empireGold.ts`' flood
 * fill to import the largest module in the simulation to find a capital. Moving
 * them made that file a leaf. `cities.ts` re-exports both, so every caller that
 * already asks it keeps asking it: this is a change of *home*, not of address.
 */

/**
 * Which of a player's cities is the capital: the oldest one they *founded*, or —
 * for an empire that owns nothing but conquest — the oldest one they hold.
 *
 * There was no capital in this game before Milestone 10, so this is the rule
 * being written rather than one being read, and it is written in one place so
 * that everything that ever asks (the palace's happiness, the palace's
 * authority capacity, the one city that costs no authority, the root of the
 * road connection fill) asks the same function.
 *
 * Oldest is `state.cities` order, which is founding order, which is id order:
 * ids are minted by a counter (see `state.ts`), so "the first city in the array"
 * is a fact about the state and not about the wall clock. Nothing is stored,
 * because nothing has to be — the answer is a pure function of the board, and a
 * stored `isCapital` would be a second thing to keep in step the day a city
 * changes hands.
 *
 * The founded-first rule is what makes a conquered palace mean something: take
 * an empire's first city and its capital moves to the oldest town it built for
 * itself, which is Civ's rule and the intuitive one. `captured` is sticky (see
 * its docblock), so a capital lost and won back does not resume the palace — the
 * empire has a new seat of government, and the old one is a prize.
 *
 * `undefined` for a player with no cities at all, which is every player on turn
 * one: a palace nobody has built supplies nothing, and the meters say so.
 */
export function capitalCityOf(
  state: GameState,
  playerId: number,
): City | undefined {
  let fallback: City | undefined;
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    if (!city.captured && city.joined !== true) return city;
    fallback ??= city;
  }
  return fallback;
}

/**
 * **The towns this empire holds**, in `state.cities` order — which is founding
 * order, which is part of the state.
 *
 * Beside `capitalCityOf` because it is the same register read one question
 * wider, and here rather than in any of its callers because it had **four**
 * implementations before batch H6: `beads.ts` and `triumphs.ts` each kept a
 * private `citiesOf`, `statecraft.ts` kept a private `cityCount` that was this
 * loop with a counter instead of a list, and `resourceEffects.ts` kept a fifth
 * with a coastal filter on it. Two of them fed counts that two evaluators both
 * had to answer (`countOf`'s `cities` and `beadCount`'s `cities`), which is the
 * shape of duplication H6 is for: not two vocabularies, one reading written
 * out four times.
 *
 * A fresh array every call, because a caller that filtered a shared one would be
 * filtering the board.
 */
export function citiesOf(state: GameState, playerId: number): City[] {
  const held: City[] = [];
  for (const city of state.cities) {
    if (city.ownerId === playerId) held.push(city);
  }
  return held;
}

/**
 * **How many wonders stand in this empire's towns.**
 *
 * `citiesOf`'s reason exactly: `beadCount`'s `wondersHeld` and `countOf`'s
 * `wonders` were the same three nested loops in two files, and a wonder counted
 * one way for a feat and another for a card would be the kind of drift no test
 * asks about. A wonder is one per world, so the empire's own towns are the whole
 * of the question — and a captured wonder joins this count the turn the town
 * changes hands, which is the wonders framework's own rule (what a wonder *pays*
 * follows the stones).
 *
 * `age` narrows it to the wonders of one era, which is a bead's question and not
 * a card's; the era of a wonder is the tree's to answer, so the caller hands in
 * the reading rather than this leaf importing the tree. Absent counts them all.
 */
export function wondersHeldBy(
  state: GameState,
  playerId: number,
  ageOf?: (id: BuildingId) => number,
  age?: number,
): number {
  let held = 0;
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    for (const id of city.buildings) {
      if (!isWonder(id)) continue;
      if (age !== undefined && ageOf !== undefined && ageOf(id) !== age)
        continue;
      held += 1;
    }
  }
  return held;
}

/**
 * **How many Orders this empire has sitting in a chair.**
 *
 * The council, and the third reading two evaluators both kept (`countOf`'s
 * `slottedOrders`, `beadCount`'s). A card in the hand is not a law of the realm,
 * which is the whole of what a slot means — and it counted the *levels* of those
 * cards until the levelling ruling of 2026-09-04 emptied the word of meaning, so
 * a full council is a count of chairs.
 */
export function slottedOrderCount(state: GameState, playerId: number): number {
  const sc = playerById(state, playerId)?.statecraft;
  if (!sc) return 0;
  let filled = 0;
  for (const slotted of sc.slots) {
    if (slotted !== null) filled += 1;
  }
  return filled;
}

/**
 * Who owns each hex, read by **tile index** — the sweep's shape of the question
 * `tileOwnerPlayerId` answers by coordinate.
 *
 * `state.tileOwner` is a parallel array over `state.map.tiles` (`row * width +
 * col`, see the state's own docblock), so a loop that already holds an index
 * holds the answer's address too. `tileOwnerPlayerId` cannot know that: given a
 * col and a row it must wrap the column, find the tile, index the array, and
 * then scan `state.cities` for the city's owner — the right answer for a caller
 * that has coordinates and nothing else, and the wrong one four thousand times
 * in a row. That per-hex cost was 85% of end-of-turn resolution on a forty-city
 * empire, because the resource sweeps in `cities.ts` run about a thousand times
 * a turn.
 *
 * So the work is turned round: one pass over the *cities* — forty of them, not
 * four thousand hexes — into an id→owner lookup, and the sweep reads ownership
 * positionally. Unclaimed is the common answer and costs one array read.
 *
 * The `Map` is a **lookup, never an iteration**: nothing walks it, so no outcome
 * can depend on its order, and every list these sweeps produce still comes out
 * in `state.map.tiles` order exactly as before. A stale city id resolves to
 * `null`, which is what `cityById(...)?.ownerId ?? null` already said. See
 * `zocField` (`pathfind.ts`) for the same bargain one system over: a fact about
 * the whole sweep, resolved once, instead of re-derived per step.
 */
export interface TileOwnerField {
  /** The player owning the hex at this tile index, or `null` for unclaimed. */
  at(index: number): number | null;
}

/**
 * Hoists the owner reading for **one sweep**. See `TileOwnerField`.
 *
 * "One sweep" is the whole of its lifetime and it is not a soft rule: the
 * id→owner half is resolved here and now, so a field that outlived the loop that
 * built it would keep answering with a city list the state has moved past — a
 * town founded or captured since would read as unowned or as its old seat.
 * Nothing in the simulation holds one past its loop, and nothing should start
 * to: hoisting is cheap (one pass over `state.cities`) precisely so that the
 * answer to "is this still current" can always be "it was built this instant".
 */
export function tileOwnerField(state: GameState): TileOwnerField {
  const owners = new Map<number, number>();
  for (const city of state.cities) owners.set(city.id, city.ownerId);
  return {
    at(index: number): number | null {
      const cityId = state.tileOwner[index];
      if (cityId === null || cityId === undefined) return null;
      return owners.get(cityId) ?? null;
    },
  };
}
